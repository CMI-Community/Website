import {privateClips,editClip,siteOptions} from "../app/modules/capture/library.server";
import {filterClips} from "../app/modules/capture/library";
/// <reference types="@cloudflare/workers-types" />
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { handleCapture } from "../workers/capture";
import { parseKeyInput,sha256 } from "../workers/integration-auth";
function databaseAdapter(sqlite: DatabaseSync): D1Database {
  class Statement {
    constructor(
      readonly sql: string,
      readonly values: SQLInputValue[] = [],
    ) {}
    bind(...values: SQLInputValue[]) {
      return new Statement(this.sql, values);
    }
    async first<T>() {
      return (sqlite.prepare(this.sql).get(...this.values) as T) ?? null;
    }
    async all<T>() {
      return {
        results: sqlite.prepare(this.sql).all(...this.values) as T[],
        success: true,
      };
    }
    async run() {
      return {
        success: true,
        meta: sqlite.prepare(this.sql).run(...this.values),
      };
    }
  }
  return {
    prepare: (sql: string) => new Statement(sql),
    batch: async (statements: Statement[]) => {
      sqlite.exec("BEGIN");
      try {
        const results = [];
        for (const statement of statements) results.push(await statement.run());
        sqlite.exec("COMMIT");
        return results;
      } catch (error) {
        sqlite.exec("ROLLBACK");
        throw error;
      }
    },
  } as unknown as D1Database;
}

let sqlite:DatabaseSync;
let env:CloudflareEnv;
const ctx={} as ExecutionContext;
const token="cmi_evt_"+"X".repeat(43);
const id="a2f569bb-bc86-413f-a160-ac6c90c67336";
const body={version:1,id,createdAt:"2026-12-27T00:00:00Z",text:"合成测试",note:"测试",files:[]};
const base="https://unit.invalid/api/v1/integrations/link-inbox/inbox/";
const headers={authorization:"Bearer "+token};
const upload=async (m:unknown,slot=0,file?:string)=>{
  const data=new FormData(); data.set("manifest",JSON.stringify(m));
  if (file!==undefined) data.append("asset",new Blob([file]),"x.txt");
  return handleCapture(new Request(base+id+"/"+slot,{method:"PUT",headers:{...headers,"content-length":"850"},body:data}),env,ctx);
};
beforeEach(async ()=>{
  sqlite=new DatabaseSync(":memory:");
  for (const name of readdirSync("migrations").filter(x=>x.endsWith(".sql")).sort())
    sqlite.exec(readFileSync("migrations/"+name,"utf8"));
  sqlite.exec("INSERT INTO auth_users(id,name,email,emailVerified,createdAt,updatedAt) VALUES('test','Test','admin@example.com',1,0,0); INSERT INTO user_roles(user_id,role) VALUES('test','admin'); INSERT INTO community_series(id,name,slug,created_at,updated_at) VALUES('kitchen','测试食堂','test','2026','2026');");
  sqlite.prepare("INSERT INTO integration_api_keys(id,name,token_hash,token_prefix,source,permissions_json,scope_json,epoch,created_by,created_at,expires_at) VALUES('key','Demo',?,'test','link-inbox',?,?,'local-v1','test','2026','2099-01-01T00:00:00.000Z')").run(await sha256(token),JSON.stringify(["inbox:catalog","inbox:write"]),JSON.stringify({type:"inbox"}));
  env={APP_ENV:"development",DB:databaseAdapter(sqlite),EVENT_ADMIN_EMAIL:"admin@example.com",
    MEDIA:{get:async()=>({json:async()=>[{id:"old",series:{name:"测试食堂",issue:3},title:"测试期次",category:"聚餐"}]})},
    EVENT_MEDIA:{put:async()=>({})}} as unknown as CloudflareEnv;
});
afterEach(()=>sqlite.close());
describe("private capture",()=>{
  it("separates rights and scopes",()=>{
    const spec={name:"Phone",source:"link-inbox",permissions:["inbox:catalog","inbox:write"],scope:{type:"inbox"}};
    expect(parseKeyInput(spec).scope.type).toBe("inbox");
    expect(()=>parseKeyInput({...spec,permissions:[...spec.permissions,"photos:write"]})).toThrow();
    expect(()=>parseKeyInput({...spec,scope:{type:"source"}})).toThrow();
    expect(()=>parseKeyInput({...spec,permissions:["events:write"]})).toThrow();
  });
  it("denies anonymous, wrong source, gallery and revoked grants",async()=>{
    expect((await handleCapture(new Request(base+"catalog"),env,ctx))?.status).toBe(401);
    expect((await handleCapture(new Request(base.replace("link-inbox","other")+"catalog",{headers}),env,ctx))?.status).toBe(403);
    sqlite.prepare("UPDATE integration_api_keys SET scope_json=?").run('{"type":"photos"}');
    expect((await upload(body))?.status).toBe(403);
    sqlite.exec("UPDATE integration_api_keys SET revoked_at='2026'");
    expect((await upload(body))?.status).toBe(401);
  });
  it("returns all series and pairs archive events, rejects wrong labels and publication",async()=>{
    const r=await handleCapture(new Request(base+"catalog",{headers}),env,ctx);
    expect(r?.status).toBe(200);
    expect(await r?.json()).toMatchObject({series:expect.arrayContaining([expect.objectContaining({id:"kitchen"}),expect.objectContaining({id:"program:ai-3d"})]),events:expect.arrayContaining([expect.objectContaining({id:"archive:old",seriesId:"kitchen",issue:3})])});
    expect((await upload({...body,seriesId:"bad"}))?.status).toBe(422);
    expect((await upload({...body,status:"published"}))?.status).toBe(422);
    expect((await upload({...body,eventId:"archive:old",category:"另一类别"}))?.status).toBe(422);
    expect((await upload({...body,eventId:"archive:old",seriesId:"kitchen"}))?.status).toBe(200);
  });
  it("deduplicates a note and refuses a changed replay",async()=>{
    expect(await (await upload(body))?.json()).toMatchObject({stored:true,id,slot:0});
    expect((await upload(body))?.status).toBe(200);
    expect((await upload({...body,text:"changed"}))?.status).toBe(409);
    expect(sqlite.prepare("SELECT count(*) n FROM capture_parts").get()).toMatchObject({n:1});
    expect(sqlite.prepare("SELECT count(*) n FROM community_photos").get()).toMatchObject({n:0});
  });
  it("accepts out of order parts, retries only failed parts, checks bytes",async()=>{
    const f={name:"a.txt",mime:"text/plain",bytes:3,sha256:await sha256("abc")};
    const data={...body,files:[f,{...f,name:"b.txt"}]};
    expect((await upload(data,1,"bad"))?.status).toBe(422);
    expect((await upload(data,1,"abc"))?.status).toBe(200);
    expect((await upload(data,1,"abc"))?.status).toBe(200);
    expect(sqlite.prepare("SELECT count(*) n FROM capture_parts").get()).toMatchObject({n:1});
    expect((await upload(data,0,"abc"))?.status).toBe(200);
    expect(sqlite.prepare("SELECT count(*) n FROM capture_parts").get()).toMatchObject({n:2});
    expect(sqlite.prepare("SELECT count(*) n FROM capture_inbox").get()).toMatchObject({n:1});
  });
  it.skipIf(!process.env.SWIFT_FIXTURE)("stores all 50 Swift parts, even with identical JPEGs and different locations", async () => {
    const input = process.env.SWIFT_FIXTURE;
    let batchId = "";
    for (let index = 49; index >= 0; index--) {
      const bytes = readFileSync(input + "/batch-" + index + ".bin");
      const contentType = "multipart/form-data; boundary=batch-test";
      const form = await new Response(new Uint8Array(bytes), {headers: {"content-type": contentType}}).formData();
      const m = JSON.parse(String(form.get("manifest")));
      expect(m.files[index].latitude).toBe(index);
      if (!batchId) batchId = m.id;
      const result = await handleCapture(new Request(base + batchId + "/" + index, {
        method: "PUT",
        headers: {...headers, "content-type": contentType, "content-length": String(bytes.byteLength)},
        body: new Uint8Array(bytes)
      }), env, ctx);
      expect(result?.status).toBe(200);
      expect(await result?.json()).toEqual({version:1, id:batchId, stored:true, slot:index});
    }
    expect(sqlite.prepare("SELECT count(*) n FROM capture_parts").get()).toMatchObject({n:50});
    expect(sqlite.prepare("SELECT expected FROM capture_inbox").get()).toMatchObject({expected:50});
  });
  it.skipIf(!process.env.SWIFT_FIXTURE)("validates real multipart bodies produced by Swift when supplied",async()=>{
    const folder=process.env.SWIFT_FIXTURE;
    const b=readFileSync(folder+"/body.bin");
    const r=await handleCapture(new Request(base+id+"/0",{method:"PUT",headers:{...headers,"content-type":"multipart/form-data; boundary=swift-test","content-length":String(b.byteLength)},body:new Uint8Array(b)}),env,ctx);
    expect(r?.status).toBe(200);
    expect(await r?.json()).toEqual({version:1,id,stored:true,slot:0});
    expect(sqlite.prepare("SELECT json_extract(manifest,'$.files[0].latitude') lat FROM capture_inbox").get()).toMatchObject({lat:18.75});
  });
});

it("keeps multi-direction tags and editorial changes private across phone retries",async()=>{
 const input={...body,relations:["series:program:ai-3d","series:kitchen","event:archive:old","informal:周末小聚"]};
 expect((await upload(input))?.status).toBe(200);
 const original=(await privateClips(env,"test"))[0];
 expect(original.data.refs).toEqual(input.relations);
 expect(await privateClips(env,"foreign")).toEqual([]);
 const next={source:original.source,id,revision:0,data:{...original.data,title:"新标题",text:"整理稿",archived:true,refs:[...input.relations,"place:1"]}};
 await expect(editClip(env,"foreign",next)).rejects.toMatchObject({status:404});
 await editClip(env,"test",next);
 await expect(editClip(env,"test",next)).rejects.toMatchObject({status:409});
 expect((await upload(input))?.status).toBe(200);
 const list=await privateClips(env,"test");
 expect(list[0].original.text).toBe(body.text);
 expect(list[0].data.text).toBe("整理稿");
 const index=new Map((await siteOptions(env)).map(o=>[o.key,o]));
 expect(filterClips(list,"合成测试",["place:1","series:program:ai-3d"],index)).toHaveLength(1);
 expect(filterClips(list,"",["series:missing"],index)).toHaveLength(0);
 expect(sqlite.prepare("SELECT count(*) n FROM community_photos").get()).toMatchObject({n:0});
});

it("keeps original and website URLs distinct in Studio without widening phone permissions",async()=>{
  const {studioCatalog}=await import("../app/modules/capture/studio-catalog.server");
  const original="https://mp.weixin.qq.com/s/fixture";
  sqlite.prepare("INSERT INTO blog_posts(id,slug,draft_json,draft_source_url,created_at,updated_at) VALUES (?,?,?,?,?,?)").run("article","demo",JSON.stringify({title:"草稿",summary:"内部简介",seriesIds:["kitchen"]}),original,"2026","2026");
  const catalog=await studioCatalog(env);
  expect(catalog.options.find(x=>x.key==="blog:article")).toMatchObject({status:"draft",title:"草稿",href:original,related:["series:kitchen"]});
  expect(catalog.options.find(x=>x.key==="blog:article")?.page).toBeUndefined();
  expect(catalog.options.find(x=>x.key==="series:kitchen")?.page).toBeUndefined();
  expect(catalog.options.find(x=>x.key==="series:program:ai-3d")?.page).toBe("https://cmi.community/programs/ai-3d");
  expect(catalog.options.some(x=>x.kind==="活动"&&x.href?.startsWith("https://mp.weixin.qq.com/s/")&&x.page?.includes("/events/")&&x.image?.startsWith("/api/v1/admin/media/"))).toBe(true);
  const phone=await handleCapture(new Request(base+"catalog",{headers}),env,ctx);
  const content=await phone!.text();
  expect(content).not.toContain(original);
  expect(content).not.toContain("/api/v1/admin/");
});
