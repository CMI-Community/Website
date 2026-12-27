import { studioCatalog } from "../app/modules/capture/studio-catalog.server";
import { z } from "zod";
import { HttpError, apiError, isHttpError, json, parseJson } from "./lib/http";
import { requireEventAdmin, requireSameOrigin, sha256 } from "./integration-auth";
import { editClip, privateClips } from "../app/modules/capture/library.server";

const root="/api/v1/admin/studio";
const label=z.string().max(500);
const bounded=z.string().max(750000);
const fields=z.object({
 title:label.default(""),html:bounded.default("<p></p>"),raw:bounded.default(""),cover:z.string().max(2048).default(""),
 kind:label.default("博客"),status:label.default("草稿"),collection:label.default(""),
 tags:z.array(label).max(160).default([]),channels:z.array(label).max(12).default([]),
 sources:z.array(z.string().max(1024)).max(800).default([]),
 variants:z.record(z.enum(["wechat","blog","xhs","substack","markdown"]),z.object({
 title:label,html:bounded,baseRevision:z.number().int(),cover:z.string().max(2048).optional(),
 tags:z.array(label).max(160).optional(),ai:z.boolean().optional(),aiArtwork:z.boolean().optional(),
 alternatives:z.array(label).max(10).optional(),coverLine:label.optional(),artwork:z.string().max(2048).optional(),
 imageNote:z.string().max(5000).optional(),check:z.string().max(5000).optional()
 })).optional()
});
const stamp=z.object({revision:z.number().int().positive()});
const asset=z.object({title:label,kind:label,html:bounded.default(""),url:z.string().max(4096).default("")});
const now=()=>new Date().toISOString();
const packed=(x:unknown)=>{
 const s=JSON.stringify(x);
 if(new TextEncoder().encode(s).length>1500000)throw new HttpError(413,"SIZE","文稿超过 1.5 MB，请精简源码或分篇保存。");
 return s;
};
const missing=()=>new HttpError(404,"MISSING","未找到该项目。");
const changed=()=>new HttpError(409,"REVISION","该文稿已有新版本，请先另存副本。");
function shell(){
 return new Response(`<!doctype html><html lang="zh-CN"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>编辑中心 · CMI Studio</title><link rel="stylesheet" href="/studio-assets/style.css?v=0141"><script type="module" src="/studio-assets/studio.js?v=0141"></script></head><body><div id="root"></div></body></html>`,{headers:{
 "Content-Type":"text/html;charset=UTF-8","Cache-Control":"private,no-store","X-Robots-Tag":"noindex, nofollow","Referrer-Policy":"no-referrer",
 "Content-Security-Policy":"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self' blob: data:; frame-ancestors 'none'; base-uri 'none'; object-src 'none'; form-action 'none'"
 }});
}
type Row={body:string};
type Draft=z.infer<typeof fields>&{id:string;revision:number;createdAt:string;updatedAt:string};
const formats={"image/jpeg":[255,216,255],"image/png":[137,80,78,71,13,10,26,10],"image/gif":[71,73,70,56],"image/webp":[82,73,70,70]};
async function work(req:Request,env:CloudflareEnv,ctx:ExecutionContext){
 const path=new URL(req.url).pathname;
 requireSameOrigin(req);
 const admin=await requireEventAdmin(req,env,ctx);
 const owner=admin.userId,db=env.DB;
 const get=req.method==="GET",post=req.method==="POST",put=req.method==="PUT";
 if(path==="/admin/studio"&&get)return shell();
 const sub=path.slice(root.length);
 if(sub==="/library"&&get){
  const [catalog,clips]=await Promise.all([studioCatalog(env),privateClips(env,owner)]);
  return json({...catalog,clips,schema:2},{headers:{"Cache-Control":"private, no-store"}});
 }
 if(sub==="/clips"&&put)return json(await editClip(env,owner,await parseJson(req)));
 if(sub==="/spaces"){
  if(get){
   const rows=await db.prepare("SELECT body FROM studio_items WHERE owner=? AND kind='space' ORDER BY updated DESC").bind(owner).all<Row>();
   return json([{id:"personal",name:"我的工作区",seeded:true},...rows.results.map(x=>JSON.parse(x.body))]);
  }
  if(post){
   const {name}=z.object({name:z.string().trim().min(1).max(100)}).parse(await parseJson(req));
   const id=crypto.randomUUID(),data={name,id,seeded:true};
   await db.prepare("INSERT INTO studio_items(owner,space,kind,id,body,updated) VALUES(?,?,'space',?,?,?)").bind(owner,id,id,packed(data),now()).run();
   return json(data);
  }
 }
 const match=sub.match(/^\/spaces\/([\w-]+)\/(assets|docs|files)(?:\/([\w-]+))?(?:\/(versions|restore))?$/);
 if(!match)throw missing();
 const [,space,section,id,action]=match;
 const item=(kind:string,key:string)=>db.prepare("SELECT body FROM studio_items WHERE owner=? AND space=? AND kind=? AND id=?").bind(owner,space,kind,key).first<Row>();
 if(space!=="personal"&&!await item("space",space))throw missing();
 const insert=(kind:string,key:string,data:unknown,parent="")=>db.prepare("INSERT INTO studio_items(owner,space,kind,id,parent,body,updated) VALUES(?,?,?,?,?,?,?)").bind(owner,space,kind,key,parent,packed(data),now());
 if(section==="files"){
  if(!env.EVENT_MEDIA)throw new HttpError(503,"STORAGE","私有存储暂不可用。");
  if(post&&!id){
   const mime=(req.headers.get("content-type")??"").split(";")[0];
   const bytes=Number(req.headers.get("content-length"));
   if(!Object.hasOwn(formats,mime)||!(bytes>0&&bytes<=12*1024*1024))throw new HttpError(413,"IMAGE","仅接收 12MB 以内的 JPEG、PNG、WebP 或 GIF 图片。");
   const content=new Uint8Array(await req.arrayBuffer());
   if(content.length!==bytes||!formats[mime as keyof typeof formats].every((b,i)=>content[i]===b)||(mime==="image/webp"&&new TextDecoder().decode(content.slice(8,12))!=="WEBP"))throw new HttpError(422,"IMAGE","无法识别图片。");
   const file=crypto.randomUUID(),key="studio-private/v1/"+await sha256(owner)+"/"+space+"/"+file;
   await env.EVENT_MEDIA.put(key,content,{httpMetadata:{contentType:"application/octet-stream"}});
   await insert("file",file,{key,mime}).run();
   return json({url:root+"/spaces/"+space+"/files/"+file});
  }
  if(get&&id&&!action){
   const row=await item("file",id);if(!row)throw missing();
   const {key,mime}=JSON.parse(row.body);
   const obj=await env.EVENT_MEDIA.get(key);if(!obj)throw missing();
   return new Response(obj.body,{headers:{"Content-Type":mime,"X-Content-Type-Options":"nosniff","Cache-Control":"private, no-store","Content-Security-Policy":"default-src 'none'; sandbox"}});
  }
  throw missing();
 }
 if(!id){
  if(get){
   const projection=section==="docs"?"json_remove(body,'$.raw','$.html','$.variants')":"body";
   const rows=await db.prepare("SELECT "+projection+" AS body FROM studio_items WHERE owner=? AND space=? AND kind=? ORDER BY updated DESC").bind(owner,space,section==="docs"?"doc":"asset").all<Row>();
   return json(rows.results.map(x=>JSON.parse(x.body)));
  }
  if(post){
   const raw=await parseJson(req);
   const time=now(),key=crypto.randomUUID();
   const data=section==="docs"?{...fields.parse(raw),id:key,createdAt:time,updatedAt:time,revision:1}:{...asset.parse(raw),id:key,createdAt:time};
   await insert(section==="docs"?"doc":"asset",key,data).run();
   return json(data);
  }
 }
 if(section!=="docs"||!id)throw missing();
 const row=await item("doc",id);if(!row)throw missing();
 const doc=JSON.parse(row.body) as Draft;
 if(get&&!action)return json(doc);
 if(get&&action==="versions"){
  const list=await db.prepare("SELECT body FROM studio_items WHERE owner=? AND space=? AND kind='version' AND parent=? ORDER BY updated DESC").bind(owner,space,id).all<Row>();
  return json(list.results.map(r=>JSON.parse(r.body)));
 }
 const input=await parseJson(req);
 if(stamp.parse(input).revision!==doc.revision)throw changed();
 const version=(name:string)=>({id:crypto.randomUUID(),createdAt:now(),label:name||"版本 "+doc.revision,doc});
 if(post&&action==="versions"){
   const v=version(z.object({label}).parse(input).label);
   await insert("version",v.id,v,id).run();return json(v);
 }
 if((post&&action==="restore")||(put&&!action)){
  let next=input;
  if(action){
    const restore=await db.prepare("SELECT body FROM studio_items WHERE owner=? AND space=? AND kind='version' AND id=? AND parent=?").bind(owner,space,z.object({versionId:label}).parse(input).versionId,id).first<Row>();
    if(!restore)throw missing();
    next=JSON.parse(restore.body).doc;
  }
  const saved={...fields.parse(next),id,createdAt:doc.createdAt,updatedAt:now(),revision:doc.revision+1};
  const update=db.prepare("UPDATE studio_items SET body=?,revision=revision+1,updated=? WHERE owner=? AND space=? AND kind='doc' AND id=? AND revision=?").bind(packed(saved),saved.updatedAt,owner,space,id,doc.revision);
  const before=version("恢复前 · 版本 "+doc.revision);
  const result=action? (await db.batch([update,db.prepare("INSERT INTO studio_items(owner,space,kind,id,parent,body,updated) SELECT ?,?,'version',?,?,?,? WHERE changes()=1").bind(owner,space,before.id,id,packed(before),now())]))[0]:await update.run();
  if(!result.meta.changes)throw changed();
  return json(saved);
 }
 throw missing();
}
export async function handleStudio(req:Request,env:CloudflareEnv,ctx:ExecutionContext){
 try{return await work(req,env,ctx)}
 catch(e){
  if(isHttpError(e)){
   if(new URL(req.url).pathname==="/admin/studio"&&[401,403].includes(e.status))return Response.redirect(new URL("/admin/login",req.url).href,302);
   return apiError(e.status,e.code,e.message);
  }
  if(e instanceof z.ZodError)return apiError(422,"INVALID","内容过长或格式不符，请检查后重试。");
  return apiError(500,"STUDIO_ERROR","暂时无法访问工作区，请稍后再试。");
 }
}
