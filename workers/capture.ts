import { captureCatalog } from "../app/modules/capture/catalog.server";
import { manifestSchema, type Manifest } from "../app/modules/capture/contract";
import { authenticateIntegration, requireEventAdmin, requirePermission, integrationWriteGuard, sha256, type IntegrationKey } from "./integration-auth";
import { HttpError, apiError, json, methodNotAllowed, isHttpError } from "./lib/http";

async function validateTags(env:CloudflareEnv, m:Manifest) {
  if (!m.relations?.length && !m.container && !m.category && !m.seriesId && !m.eventId) return;
  const catalog = await captureCatalog(env);
  if (!catalog.archiveAvailable && m.eventId?.startsWith("archive:"))
    throw new HttpError(503,"ARCHIVE_UNAVAILABLE","历史目录暂不可用，请稍后重试。");
  if(m.relations?.length){
    const ids=new Set([...catalog.series.map(x=>"series:"+x.id),...catalog.events.map(x=>"event:"+x.id),...catalog.categories.map(x=>"category:"+x),...catalog.containers.map(x=>"type:"+x.id)]);
    if(m.relations.some(key=>!ids.has(key)&&!/^informal:.{1,120}$/.test(key)))
      throw new HttpError(422,"TAG_CHANGED","请刷新目录后重新选择关联项。");
  }
  const e = catalog.events.find(x => x.id === m.eventId);
  if ((m.seriesId && !catalog.series.some(s => s.id === m.seriesId)) ||
    (m.eventId && (!e || (m.seriesId && m.seriesId !== e.seriesId) || (m.category && m.category !== e.category))) ||
    (m.container && !catalog.containers.some(c => c.id === m.container)) ||
    (m.category && !catalog.categories.includes(m.category)))
    throw new HttpError(422,"TAG_CHANGED","目录已更新，请核对栏目、类别和期次。");
}

async function receive(request:Request, env:CloudflareEnv, key:IntegrationKey, id:string, slot:number) {
  requirePermission(key,"inbox:write");
  const size = Number(request.headers.get("content-length"));
  if (!Number.isSafeInteger(size) || size < 1 || size > 17*1024*1024)
    throw new HttpError(413,"SIZE","请提交带长度的单个附件。");
  if (!/^multipart\/form-data;/i.test(request.headers.get("content-type") ?? ""))
    throw new HttpError(415,"TYPE","需要 multipart 数据。");
  const form = await request.formData().catch(() => null);
  const raw = form?.get("manifest");
  if (!form || typeof raw !== "string" || new TextEncoder().encode(raw).length>192*1024 ||
      form.getAll("manifest").length !== 1 || form.getAll("asset").length > 1) return apiError(400,"MANIFEST","素材清单格式不正确。");
  let value:unknown;
  try { value = JSON.parse(raw); } catch { return apiError(400,"MANIFEST","无效清单。"); }
  const parsed = manifestSchema.safeParse(value);
  if (!parsed.success || parsed.data.id !== id || slot >= Math.max(1,parsed.data.files.length))
    return apiError(422,"INVALID_INPUT","请检查剪藏内容与附件。");
  const m=parsed.data, f=m.files[slot], file=form.get("asset");
  const manifest=JSON.stringify(m), digest=await sha256(manifest);
  const ids=[key.userId,key.source,id];
  const read = () => env.DB.prepare("SELECT digest FROM capture_inbox WHERE owner=? AND source=? AND clip_id=?")
    .bind(...ids).first<{digest:string}>();
  const old=await read();
  if (old && old.digest!==digest) return apiError(409,"CONFLICT","该剪藏已存在且内容不同。");
  if (!old) await validateTags(env,m);
  let objectKey:string|null = null;
  if (f) {
    if (!env.EVENT_MEDIA) throw new HttpError(503,"STORAGE","私有存储不可用。");
    if (!file || typeof file==="string" || file.size!==f.bytes) return apiError(422,"ASSET","文件长度不符。");
    const bytes = await file.arrayBuffer();
    if (await sha256(bytes) !== f.sha256) return apiError(422,"CHECKSUM","文件校验失败。");
    if (f.mime.startsWith("image/")) {
      const b=new Uint8Array(bytes);
      if (f.mime!=="image/jpeg" || b.length>1000000 || b[0]!==255 || b[1]!==216 || b[2]!==255 ||
        b[b.length-2]!==255 || b[b.length-1]!==217) return apiError(422,"JPEG","请提交压缩的 JPEG 副本。");
    }
    objectKey="capture-private/v1/"+await sha256(key.userId)+"/"+key.source+"/"+f.sha256;
    await env.EVENT_MEDIA.put(objectKey,bytes,{httpMetadata:{contentType:"application/octet-stream"}});
  } else if (file) return apiError(400,"ASSET","不接受未声明的文件。");
  const guard=integrationWriteGuard(key);
  await env.DB.batch([
    env.DB.prepare("INSERT OR IGNORE INTO capture_inbox(owner,source,clip_id,manifest,digest,expected) SELECT ?,?,?,?,?,? WHERE "+guard.sql)
      .bind(...ids,manifest,digest,Math.max(m.files.length,1),...guard.bindings),
    env.DB.prepare("INSERT OR IGNORE INTO capture_parts(owner,source,clip_id,slot,object_key,key_id) SELECT owner,source,clip_id,?,?,? FROM capture_inbox WHERE owner=? AND source=? AND clip_id=? AND digest=? AND "+guard.sql)
      .bind(slot,objectKey,key.id,...ids,digest,...guard.bindings)
  ]);
  const receipt=await env.DB.prepare("SELECT i.digest FROM capture_inbox i JOIN capture_parts p USING(owner,source,clip_id) WHERE i.owner=? AND i.source=? AND i.clip_id=? AND p.slot=? AND "+guard.sql)
    .bind(...ids,slot,...guard.bindings).first<{digest:string}>();
  if (!receipt) return apiError(403,"REVOKED","授权已失效。");
  if (receipt.digest!==digest) return apiError(409,"CONFLICT","素材冲突。");
  return json({version:1,id,slot,stored:true});
}

export async function handleCapture(request:Request,env:CloudflareEnv,ctx:ExecutionContext):Promise<Response|null>{
  const path=new URL(request.url).pathname;
  const client=path.match(/^\/api\/v1\/integrations\/([a-z0-9][a-z0-9-]{1,63})\/inbox\/(?:catalog|([0-9a-f-]{36})\/([0-9]{1,2}))$/);
  const admin=path.match(/^\/api\/v1\/admin\/inbox\/([a-z0-9-]{2,64})\/([0-9a-f-]{36})\/([0-9]{1,2})$/);
  if (!client && !admin) return null;
  try {
    if (client) {
      const key=await authenticateIntegration(request,env,client[1]);
      if (key.scope.type!=="inbox") return apiError(403,"SCOPE","需要独立采集权限。");
      if (client[2]) return request.method==="PUT" ? await receive(request,env,key,client[2],Number(client[3])) : methodNotAllowed(["PUT"]);
      if (request.method!=="GET") return methodNotAllowed(["GET"]);
      requirePermission(key,"inbox:catalog");
      return json(await captureCatalog(env));
    }
    if (!admin || request.method!=="GET") return methodNotAllowed(["GET"]);
    const actor=await requireEventAdmin(request,env,ctx);
    const row=await env.DB.prepare("SELECT p.object_key,i.manifest FROM capture_parts p JOIN capture_inbox i USING(owner,source,clip_id) WHERE p.owner=? AND p.source=? AND p.clip_id=? AND p.slot=?")
      .bind(actor.userId,admin[1],admin[2],Number(admin[3])).first<{object_key:string|null;manifest:string}>();
    const f=row && (JSON.parse(row.manifest) as Manifest).files[Number(admin[3])];
    const object=row?.object_key && await env.EVENT_MEDIA?.get(row.object_key);
    if (!object || !f) return apiError(404,"MISSING","未找到附件。");
    const image=f.mime==="image/jpeg";
    return new Response(object.body,{headers:{
      "Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff","Content-Security-Policy":"default-src 'none'; sandbox",
      "Content-Type": image ? "image/jpeg" : "application/octet-stream",
      "Content-Disposition":(image ? "inline" : "attachment")+"; filename*=UTF-8''"+encodeURIComponent(f.name)
    }});
  } catch (error) {
    if (isHttpError(error)) return apiError(error.status,error.code,error.message);
    return apiError(500,"CAPTURE_ERROR","暂时无法处理素材，请重试。");
  }
}
