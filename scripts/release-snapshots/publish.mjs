import { execFileSync } from "node:child_process";
import { readFile, appendFile } from "node:fs/promises";
import { setTimeout as wait } from "node:timers/promises";
import { pathToFileURL } from "node:url";
import { previews } from "./preview.mjs";

const endpoint = "https://cmi.community/api/release-visuals";
const out = "output/public-versions";
const api = (path, filter) => JSON.parse(execFileSync("gh", ["api","repos/CMI-Community/Website/" + path,"--jq",filter],
  {encoding:"utf8",timeout:45000,maxBuffer:4*1024*1024,stdio:["ignore","pipe","pipe"]}));

// A publisher may supply visitor-facing text, or use public merge titles and
// the actual paths changed since the last successful production deployment.
const areas = [
  [/routes\/map\.|modules\/places\//,"map","社区地图","Community map"],
  [/versions|release-snapshots/,"versions","版本记录","Version history"],
  [/blog|blog-/,"blog","博客","Blog"],
  [/contact|socials/,"contact","联系与加群","Contact"],
  [/series/,"series","系列栏目","Series"],
  [/photo/,"photos","照片馆","Photo gallery"],
  [/poster/,"posters","海报馆","Poster gallery"],
  [/event|activit/,"events","活动","Events"],
  [/directory|tools/,"site-tools","工具目录","Tools"],
  [/navigation|trail|interaction/,"menu","菜单与页面跳转","Navigation"],
  [/home|welcome|brand/,"home","首页","Homepage"],
];
const safe = v => v && v.length<=280 && !/https?:|@|(?:\d[ -]?){10,}|gh[pousr]_|[a-f0-9]{32}|[\u0000-\u001f]/i.test(v);
const copy = v => (v||"").split(/\||\r?\n/).map(t=>t.trim()).filter(safe).slice(0,30);
const docs = /^(docs|test|chore|ci)(\(.+?\))?:|release record|record .*rollout|发布记录|发布凭证|归档记录|补录/i;
const runtime = path => /^(?:app|public|workers|shared|migrations)\//.test(path) && !/\.(?:md|test\.[cm]?[jt]sx?)$/i.test(path);

// Compare final runtime paths. Follow main's first parent so an integrated
// change contributes its public title once, without the branch's work log.
export function releaseChanges(base, head, read = api) {
  const delta = read("compare/"+base+"..."+head,
    "{files:[.files[]?.filename],commits:[.commits[]?|{sha,parent:.parents[0].sha,message:.commit.message}]}");
  if (!delta.commits.length) return {messages:["恢复先前发布的官网版本。"]};
  const files = delta.files.filter(runtime);
  if (!files.length) return {files, messages:[]};
  const commits = new Map(delta.commits.map(c => [c.sha,c]));
  const messages = [];
  for (let c=commits.get(head), n=0; c && n<30; c=commits.get(c.parent), n++) {
    // A docs-only merge can have a title that sounds like a product change.
    // If metadata is unavailable, keep the area summary and omit unverified text.
    let paths = files;
    if (c.parent !== base || c.sha !== head) {
      try { paths = read("commits/"+c.sha,"[.files[]?.filename]"); }
      catch { break; }
    }
    if (paths.some(path => files.includes(path))) messages.unshift(c.message);
  }
  return {files,messages};
}
export function describe({files=[], messages=[]}, options={}) {
  const found = areas.filter(([match])=>files.some(f=>!/^docs\/|^tests\/|\.md$/.test(f)&&match.test(f.toLowerCase())));
  const sections = found.slice(0,4);
  const titles = messages.map(m=>{
    const [title,...rest] = m.split(/\r?\n/);
    const t = /^Merge pull request #/.test(title) ? rest.find(v=>v.trim()) : title;
    return t?.replace(/^(feat|fix|refactor|perf)(\(.+?\))?:\s*/i,"").replace(/\s*\(#\d+\)$/,"").trim();
  }).filter(t=>safe(t)&&!docs.test(t)&&!/^Merge (branch|remote|commit)/.test(t));
  const body = [...new Set(titles)].slice(-25);
  const zh = copy(options.changes), en = copy(options.changesEn);
  const label = sections.map(x=>x[2]).join("、"), english = sections.map(x=>x[3]).join(", ");
  return {
    focus: options.focus || sections[0]?.[1] || "home",
    zh: zh.length ? zh : [label ? label+"更新" : "官网维护更新",...body],
    en: en.length ? en : [english ? "Updates to "+english : "Website maintenance",...(zh.length?zh:body)],
  };
}
function comparison(target) {
  const releases=api("deployments?environment=production&per_page=50","map({id,sha})");
  if (releases[0]?.id!==target.deploymentId) throw Error("Production changed");
  for(const r of releases.slice(1)) {
    if(!api("deployments/"+r.id+"/statuses?per_page=30",'map(select(.state=="success")) | length')) continue;
    if(r.sha===target.sha) return {messages:["重新发布同一版本，页面内容沿用上一版。"]};
    return releaseChanges(r.sha, target.sha);
  }
  throw Error("No verified base for public release notes");
}
export function makeEntry(target, pictures, notes, version) {
  const tag = /^v\d+\.\d+\.\d+(?:-[\w.-]+)?$/;
  const label = [target.version,version].find(v=>v&&v.length<=55&&tag.test(v))||"#"+target.deploymentId;
  const date = new Date(Date.parse(target.deployedAt)+7*3600000).toISOString().slice(0,10);
  if(![390,1080].every(w=>pictures.some(p=>p.key==="home"&&p.w===w))) throw Error("No complete homepage");
  return {stamp:"d"+target.deploymentId,version:label,date,...notes,
    focus:pictures.some(p=>p.key===notes.focus)?notes.focus:"home",pictures};
}

let identity, refresh=0;
async function send(body,sha) {
  for(let i=0;i<4;i++){
    try {
      if(!identity||Date.now()>refresh){
        const url=new URL(process.env.ACTIONS_ID_TOKEN_REQUEST_URL);
        url.searchParams.set("audience",endpoint);
        const r=await fetch(url,{redirect:"error",headers:{Authorization:"Bearer "+process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN},signal:AbortSignal.timeout(20000)});
        if(!r.ok) throw Error("No workflow identity");
        identity=(await r.json()).value;
        if(!identity) throw Error("Empty workflow identity");
        refresh=Date.now()+120000;
      }
      const headers={Authorization:"Bearer "+identity,"X-Release-Sha":sha};
      if(typeof body==="string")headers["Content-Type"]="application/json";
      const res=await fetch(endpoint,{method:"POST",headers,body,redirect:"error",signal:AbortSignal.timeout(50000)});
      if(res.ok)return await res.text();
      if(res.status===401)identity=null;
      console.warn("Publication response",res.status);
    } catch { /* leave any credentials and signed URLs out of logs */ }
    await wait(2500*(i+1));
  }
  throw Error("Could not publish previews. Use the standalone repair after checking the production job.");
}
async function run(){
  const target=JSON.parse(await readFile("output/production-target.json"));
  const env=process.env;
  const {pictures,sha,deployment}=await previews("output/package",out,{repair:target.manual});
  if (target.sha!==sha||target.deploymentId!==deployment||(!target.manual&&sha!==env.GITHUB_SHA))throw Error("Wrong runtime");
  const notes=describe(copy(env.RELEASE_CHANGES).length?{}:comparison(target),
    {changes:env.RELEASE_CHANGES,changesEn:env.RELEASE_CHANGES_EN,focus:env.RELEASE_FOCUS});
  const entry=makeEntry(target,pictures,notes,env.RELEASE_VERSION);
  const files=[...new Set(pictures.map(p=>p.file))];
  console.log("Preparing",entry.version,files.length,"WebP images");
  while(files.length){
    const form=new FormData();
    for(const name of files.splice(0,8)){
      form.append(name,new Blob([await readFile(out+"/"+name)],{type:"image/webp"}),name);
    }
    if(await send(form,sha)!=="ready")throw Error("Image batch rejected");
  }
  execFileSync(process.execPath,["scripts/release-snapshots/deployment.mjs","verify"],{stdio:"inherit"});
  const result=await send(JSON.stringify(entry),sha);
  if(!["published","already-published"].includes(result))throw Error("No publication confirmation");
  for(let n=0;n<6;n++){
    const page=await fetch("https://cmi.community/versions",{cache:"no-store",signal:AbortSignal.timeout(30000)});
    if(page.ok&&(await page.text()).includes('id="release-'+entry.stamp+'"')){
      const report="Version history · "+entry.version+" · "+pictures.length+" views · "+result;
      if(env.GITHUB_STEP_SUMMARY)await appendFile(env.GITHUB_STEP_SUMMARY,"\n"+report+"\n");
      console.log(report);return;
    }
    await wait(5000);
  }
  throw Error("Public timeline did not confirm this production entry");
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await run();
