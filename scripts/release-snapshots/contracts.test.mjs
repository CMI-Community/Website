import { readFileSync } from "node:fs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { allowed, inspectHome, matrix, origin, plan } from "./cases.mjs";
import { checkDeployment, matchTag, sameDeployment } from "./deployment.mjs";
import { catalogue } from "./catalogue.mjs";
import { previewKey } from "./preview.mjs";

const sha = "a".repeat(40);

test("discover only published series, paginated stories and events, with no offsite link traversal", async () => {
  const marker = '<script src="/assets/manifest-test.js"></script>';
  const inputs = {
    "/map": '<a href="/map/118"><h2>清迈甜品</h2></a><a href="/map/118#comments">留言</a><a href="/map/../admin">skip</a>',
    "/blog": '<a href="/b/22"><h2>散文</h2></a><a href="/blog?page=2">下一页</a>',
    "/blog?page=2": '<a href="/b/23">文字</a><a href="/admin/blog">private</a>',
    "/series": '<a href="/series/my-group"><h2>读书会</h2></a><a href="https://other.example.com/series/test">skip</a><a href="/series/../admin">skip</a>',
    "/api/v1/events": JSON.stringify({events:[{publicUrl:"/events/short-slug",title:"活动"}]}),
  };
  const load = async path => path.startsWith("/api") ? inputs[path] : marker + inputs[path];
  const result = matrix(await catalogue({manifest:"manifest-test.js",versions:true,map:true},load)).cases;
  for(const path of ["/b/22","/b/23","/series/my-group","/events/short-slug","/blog?page=2","/versions","/map","/map?lang=en","/map/118","/search","/search?lang=en"]) {
    assert.deepEqual(result.find(c=>c.route===path).viewports,["mobile-390","desktop-1280"]);
  }
  assert.equal(result.some(c=>/private|\/admin|\/series\/test/.test(c.route)),false);
  assert.equal(new Set(result.map(c=>c.id)).size,result.length);
  const samples = await catalogue({manifest:"manifest-test.js",event:"/events/short-slug"},load);
  assert.ok(matrix(samples).cases.find(c=>c.id==="event").viewports.includes("mobile-320"));
  assert.ok(!allowed(origin+"/api/v1/admin/session","GET"));
  await assert.rejects(catalogue({manifest:"manifest-different.js"},load));
  inputs["/api/v1/events"] = JSON.stringify({events:[{publicUrl:"/admin"}]});
  await assert.rejects(catalogue({manifest:"manifest-test.js"},load));
});

test("unreviewed windows, individual photographs and admin paths stay out of previews",()=>{
  for(const id of ["wechat","photo-open","admin","../../file","new-private-page"])assert.equal(previewKey(id),false);
  for(const id of ["home","versions","map","map-en","search","place-118","article-22","series-7da7a17f7ceab1ac"])assert.ok(previewKey(id));
});
const deploy = { environment: "production", id: 4, sha };
const status = { state: "success", log_url: "https://github.com/CMI-Community/Website/actions/runs/12/job/17" };

test("match the successful production job, not main or a prior run of the same SHA", () => {
  assert.equal(checkDeployment(deploy, status, sha, "12").deploymentId, 4);
  assert.throws(() => checkDeployment({ ...deploy, environment: "staging" }, status));
  for (const state of ["waiting", "failure", "in_progress", "inactive"]) {
    assert.throws(() => checkDeployment(deploy, { ...status, state }));
  }
  assert.throws(() => checkDeployment(deploy, status, sha, "1"));
  assert.throws(() => checkDeployment(deploy, status, "b".repeat(40), "12"));
  const before = checkDeployment(deploy, status);
  assert.ok(sameDeployment(before, { ...before }));
  assert.ok(!sameDeployment(before, { ...before, deploymentId: 5 }));
  assert.ok(!sameDeployment(before, { ...before, deployedAt: "later" }));
});

test("attach a release only by matching runtime commit", () => {
  const tags = [{ name: "v0.9.4", commit: { sha } }];
  assert.equal(matchTag(tags, sha), "v0.9.4");
  assert.match(matchTag(tags, "b".repeat(40)), /^unversioned-b+$/);
  assert.throws(() => inspectHome("Maintenance"));
  assert.equal(inspectHome('/assets/manifest-aBc_0-D.js').manifest, "manifest-aBc_0-D.js");
});

test("freeze distinct cases at phone and desktop widths with a strict read boundary", () => {
  const pages = plan("/events/" + "b".repeat(36));
  const { cases } = matrix(pages);
  assert.equal(new Set(cases.map(c => c.id)).size, cases.length);
  assert.deepEqual(cases.filter(c => c.route.startsWith("/new-year/")).map(c => c.route),
    ["/new-year/2026", "/new-year/2026?lang=en", "/new-year/2026?page=letter", "/new-year/2026?screen=fire", "/new-year/2026", "/new-year/2026?screen=welcome", "/new-year/2026?screen=schedule", "/new-year/2026?screen=cinema", "/new-year/2026?screen=clock"]);
  assert.ok(pages.some(p => p.url.endsWith("/new-year/2026#letter") && p.views.some(v => v.id === "nye-post")));
  for (const page of pages) assert.ok(allowed(page.url, "GET"));
  for (const c of cases) assert.ok(c.viewports.length >= 2);
  const workshop = pages.find(p => p.views.some(v => v.id === "workshop"));
  assert.equal(workshop.views[0].selector, "main #visit h2");
  assert.equal(workshop.length, "full");
  assert.deepEqual(workshop.views[0].widths, [390, 1280, 320]);
  for (const id of ["home", "english", "blog", "series", "site-tools"]) {
    assert.deepEqual(cases.find(c => c.id === id).viewports, ["mobile-390", "desktop-1280", "mobile-320", "desktop-1440"]);
  }
  for (const path of ["/admin", "/admin/photos", "/api/admin/keys", "/api/auth", "/api/v1/nye", "/api/v1/nye/history", "/api/v1/nye/roster"]) {
    assert.equal(allowed(origin + path, "GET"), false);
  }
  assert.equal(allowed(origin + "/", "POST"), false);
  assert.equal(allowed("https://invalid.example.com/", "GET"), false);
  const [first] = JSON.parse(readFileSync(new URL("../../app/modules/places/places.json", import.meta.url), "utf8"));
  assert.ok(allowed(first.photo, "GET"));
  assert.ok(!allowed(first.photo + "?not-on-list", "GET"));
  assert.ok(!allowed(first.photo, "POST"));
  assert.ok(inspectHome('/assets/manifest-abc.js <a href="/map?lang=en">Map</a>').map);
});

test("only production triggers automatic snapshots and GitHub artifacts hold only ciphertext", () => {
  const read = file => readFileSync(new URL("../../.github/workflows/" + file, import.meta.url), "utf8");
  assert.match(read("deploy.yml"), /snapshots:\s+needs: production/);
  const wf = read("release-snapshots.yml");
  assert.match(wf, /workflow_dispatch:/);
  assert.doesNotMatch(wf, /secrets\.|environment: production|deploy:production|contents: write|deployments: write/);
  assert.equal(wf.split("actions/upload-artifact@").length, 2);
  assert.ok(wf.indexOf("publish.mjs") > wf.indexOf("steps.shoot.outputs.complete"));
  assert.match(wf, /inputs\.published_sha != '' \|\| inputs\.repair_history == true/);
  assert.match(wf, /path: .*\/snapshots\.zip\.age\n/);
  assert.match(readFileSync(new URL("recipient.txt", import.meta.url), "utf8"), /^age1[a-z0-9]+\s*$/);
});

import { describe, makeEntry, releaseChanges } from "./publish.mjs";
test("automatic public copy includes each deployed change once without old release records",()=>{
  const files=["app/routes/blog-index.tsx","docs/releases/v0.9.6.md","scripts/release-snapshots/publish.mjs"];
  const commits=[
    {sha:"old",parent:"base",message:"Merge pull request #93 from team/notes\n\n登记旧版首页与截图"},
    {sha:"topic",parent:"old",message:"试排新封面"},
    {sha:"feature",parent:"old",message:"Merge pull request #94 from team/blog\n\n博客换上横版封面"},
    {sha:"head",parent:"feature",message:"调整截图脚本"},
  ];
  const paths={"commits/old":[files[1]],"commits/feature":[files[0]],"commits/head":[files[2]]};
  const delta=releaseChanges("base","head",path=>path.startsWith("compare/")?{files,commits}:paths[path]);
  assert.deepEqual(delta.files,[files[0]]);
  assert.deepEqual(describe(delta).zh,["博客更新","博客换上横版封面"]);
  assert.equal(describe(delta).focus,"blog");
  const unavailable=releaseChanges("base","head",path=>{
    if (path.startsWith("compare/")) return {files,commits};
    throw Error("metadata unavailable");
  });
  assert.deepEqual(describe(unavailable).zh,["博客更新"]);
  assert.deepEqual(describe(releaseChanges("base","head",()=>({files:files.slice(1),commits}))).zh,["官网维护更新"]);
  assert.deepEqual(describe(releaseChanges("base","head",()=>({files,commits:[]}))).zh.slice(1),["恢复先前发布的官网版本。"]);
});
test("a single squash or merge uses its public subject without a per-commit lookup",()=>{
  const result=releaseChanges("base","head",path=>{
    assert.equal(path,"compare/base...head");
    return {files:["app/modules/welcome/Welcome.tsx"], commits:[{sha:"head",parent:"base",message:"feat: 首页新增社区地图 (#94)"}]};
  });
  assert.deepEqual(describe(result).zh,["首页更新","首页新增社区地图"]);
});
test("visitor notes use the actual change range, safe titles and a page that exists",()=>{
  const notes=describe({files:["docs/releases/v0.9.4.md","app/routes/blog-index.tsx"],
    messages:["Merge pull request #123 from team/topic\n\n优化博客封面", "docs: release record","email test@example.com"]});
  assert.deepEqual(notes.zh,["博客更新","优化博客封面"]);
  const pictures=[390,1080].map(w=>({key:"home",w}));
  const item=makeEntry({deploymentId:42,deployedAt:"2026-12-24T18:00Z"},pictures,notes);
  assert.equal(item.date,"2026-12-25");
  assert.equal(item.version,"#42");
  assert.equal(item.focus,"home");
  assert.deepEqual(describe({},{changes:"版本记录 | 增加按页筛选"}).zh,["版本记录","增加按页筛选"]);
  assert.throws(()=>makeEntry({deploymentId:1,deployedAt:"2026-12-24T18:00Z"},[],notes));
});
test("every public route family must be considered by the capture catalogue",()=>{
  const routes=readFileSync(new URL("../../app/routes.ts",import.meta.url),"utf8");
  const publicRoutes=Array.from(routes.matchAll(/route\("([^"]+)"/g),m=>m[1]).filter(path=>!path.startsWith("admin/"));
  const mapped=["map","map/:id","search","tools","versions","new-year/2026","events/:id","series","series/:slug","blog","b/:shortId","archive/posters",
    "programs/:slug","project/*","en/project/*","th/project/*","privacy","contact","cooperation"];
  const aliases=["blog/:slug","en/*"];
  assert.deepEqual(publicRoutes.filter(path=>![...mapped,...aliases].includes(path)),[]);
});
