import { beforeEach, describe, expect, it, vi } from "vitest";
import { acceptRelease, isPublisher } from "../workers/release-upload";
import { readPublished, record, prepend, prefix } from "../workers/release-index";

const active = {sha:"a".repeat(40),run:"2468"};
const base = "CMI-Community/Website/.github/workflows/";
const claims = {repository:"CMI-Community/Website",repository_id:"1255821287",repository_owner_id:"261988426",
  ref:"refs/heads/main",sha:active.sha,run_id:active.run,event_name:"workflow_dispatch",runner_environment:"github-hosted",
  workflow_ref:base+"deploy.yml@refs/heads/main",workflow_sha:active.sha,job_workflow_sha:active.sha,
  job_workflow_ref:base+"release-snapshots.yml@refs/heads/main"};
vi.mock("jose",()=>({createRemoteJWKSet:()=>null,jwtVerify:async(token:string)=>{
  if(token!=="synthetic")throw Error("incorrect identity");
  return {payload:claims};
}}));
const entry=record.parse({stamp:"d66",date:"2026-12-25",version:"v0.9.7",focus:"home",zh:["版本记录"],en:["Version history"],
  pictures:[390,1080].map(w=>({key:"home",title:"首页",w,h:800,file:"a".repeat(32)+".webp"}))});
function memory(){
  const store = new Map<string,string>();
  const bucket = {
    get:async (name:string)=>store.has(name)?{etag:"current",json:async()=>JSON.parse(store.get(name)!)}:null,
    put:async (name:string,data:string)=>{store.set(name,data);return {etag:"next"};},
  } as unknown as R2Bucket;
  return {store,bucket};
}
describe("release history",()=>{
  beforeEach(()=>{
    vi.stubEnv("VITE_RELEASE_SHA",active.sha);
    vi.stubEnv("VITE_RELEASE_RUN",active.run);
  });
  it("binds a publication to the intended repository, workflow, ref, run and live commit",()=>{
    expect(isPublisher(claims,active)).toBe(true);
    for(const key of Object.keys(claims)) expect(isPublisher({...claims,[key]:"other"},active),key).toBe(false);
    expect(isPublisher({...claims,workflow_ref:claims.job_workflow_ref,run_id:"different"},active)).toBe(true);
  });
  it("preserves old screenshots, rejects unknown fields and ignores duplicate publications",async()=>{
    const {bucket}=memory();
    expect(await readPublished(bucket)).toEqual([]);
    expect(record.safeParse({...entry,sourceZip:"raw"}).success).toBe(false);
    expect(record.safeParse({...entry,pictures:[...entry.pictures,{...entry.pictures[0],file:"../key"}]}).success).toBe(false);
    expect(await prepend(bucket,entry)).toBe("published");
    expect(await prepend(bucket,{...entry,version:"v0.0.0"})).toBe("already-published");
    await prepend(bucket,{...entry,stamp:"d67"});
    expect(await readPublished(bucket)).toEqual([{...entry,stamp:"d67"},entry]);
  });
  it("publishes just validated WebP images and the final release, using a simulated identity and storage",async()=>{
    const {store,bucket}=memory();
    const env={MEDIA:bucket,APP_ENV:"production"} as CloudflareEnv;
    const post=(body:FormData|string,sha=active.sha,token="synthetic")=>acceptRelease(new Request("https://cmi.community/api/release-visuals",{
      method:"POST",body,headers:{"Authorization":"Bearer "+token,"X-Release-Sha":sha,"Content-Length":"1024",
        ...(typeof body==="string"?{"Content-Type":"application/json"}:{})}
    }),env);
    const data=JSON.stringify(entry);
    expect((await post(data,active.sha,"invalid")).status).toBe(401);
    expect((await post(data,"mismatch")).status).toBe(403);
    const form=new FormData();
    const blob=new Blob(["RIFF0000WEBP000000000000"],{type:"image/webp"});
    form.append("abcdef",blob,"test.webp");
    expect((await post(form)).status).toBe(400);
    expect(store.size).toBe(0);
    const digest=await crypto.subtle.digest("SHA-256",await blob.arrayBuffer());
    const file=Buffer.from(digest).toString("hex").slice(0,32)+".webp";
    form.delete("abcdef");form.append(file,blob,file);
    expect((await post(form)).status).toBe(200);
    expect(store.has(prefix+file)).toBe(true);
    expect(await readPublished(bucket)).toEqual([]);
    expect((await post(data)).status).toBe(200);
    expect(await readPublished(bucket)).toEqual([entry]);
  });
});
