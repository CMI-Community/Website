import places from "../places/places.json";
import type { Manifest } from "./contract";
import { captureCatalog, containersFor } from "./catalog.server";
import { clipKey, initialRefs, type Note, type ClipView, type LinkOption } from "./library";
import { z } from "zod";
import { HttpError } from "../../../workers/lib/http";

export async function siteOptions(env:CloudflareEnv, supplemental=false):Promise<LinkOption[]> {
 const [cat,photos,blogs,entries,locations]=await Promise.all([
  supplemental?env.DB.prepare("SELECT DISTINCT type FROM content_entries ORDER BY type").all<{type:string}>().then(rows=>({series:[],events:[],categories:[],containers:containersFor(rows.results)})):captureCatalog(env),
  supplemental?Promise.resolve({results:[]}):env.DB.prepare("SELECT id,alt,status FROM community_photos ORDER BY created_at DESC").all<{id:string;alt:string;status:string}>(),
  supplemental?Promise.resolve({results:[]}):env.DB.prepare("SELECT id, json_extract(draft_json,'$.title') title FROM blog_posts ORDER BY updated_at DESC").all<{id:string;title:string}>(),
  env.DB.prepare("SELECT id,type,title,summary FROM content_entries WHERE type!='event' OR NOT EXISTS (SELECT 1 FROM event_details WHERE content_id=content_entries.id) ORDER BY updated_at DESC").all<{id:string;type:string;title:string;summary:string}>(),
  env.DB.prepare("SELECT DISTINCT trim(location) place FROM event_details WHERE trim(location)!='' ORDER BY place").all<{place:string}>()
 ]);
 const series=new Map(cat.series.map(x=>[x.id,x.name]));
 return [
  ...cat.series.map(s=>({key:"series:"+s.id,kind:"栏目",title:s.name})),
  ...cat.events.map(e=>({key:"event:"+e.id,kind:"活动",title:e.name,detail:[e.date,e.category,series.get(e.seriesId??"")].filter(Boolean).join(" · ")})),
  ...photos.results.map(p=>({key:"photo:"+p.id,kind:"照片",title:p.alt||"未命名照片",detail:p.status==="published"?"图库 · 已公开":"图库 · 未公开",image:"/api/v1/admin/photos/"+encodeURIComponent(p.id)+"/image"})),
  ...places.map(p=>({key:"place:"+p.id,kind:"地点",title:p.title,detail:"清迈地图",href:"https://www.google.com/maps/search/?api=1&query="+encodeURIComponent(p.title)+"&query_place_id="+encodeURIComponent(p.placeId||"")})),
  ...locations.results.map(p=>({key:"location:"+p.place,kind:"地点",title:p.place,detail:"活动地点"})),
  ...blogs.results.map(p=>({key:"blog:"+p.id,kind:"博客",title:p.title||"未命名文章"})),
  ...entries.results.map(p=>({key:"entry:"+p.id,kind:cat.containers.find(x=>x.id===p.type)?.name??p.type,title:p.title,detail:p.summary||""})),
  ...cat.categories.map(c=>({key:"category:"+c,kind:"类别",title:c})),
  ...cat.containers.map(c=>({key:"type:"+c.id,kind:"内容类型",title:c.name})),
 ];
}
export async function privateClips(env:CloudflareEnv,owner:string):Promise<ClipView[]> {
 const [rows,docs]=await Promise.all([
 env.DB.prepare(`SELECT i.source,i.manifest,i.received_at,n.body,n.revision
 FROM capture_inbox i LEFT JOIN capture_notes n USING(owner,source,clip_id)
 WHERE i.owner=? AND i.expected=(SELECT count(*) FROM capture_parts p WHERE p.owner=i.owner AND p.source=i.source AND p.clip_id=i.clip_id)
 ORDER BY i.received_at DESC, i.clip_id`).bind(owner).all<{source:string;manifest:string;received_at:string;body:string|null;revision:number|null}>(),
 env.DB.prepare(`SELECT json_extract(body,'$.title') title, json_extract(body,'$.sources') refs FROM studio_items WHERE owner=? AND kind='doc'`).bind(owner).all<{title:string;refs:string}>()
 ]);
 const uses=new Map<string,string[]>();
 for(const d of docs.results) for(const ref of JSON.parse(d.refs||"[]") as string[]) if(ref.startsWith("clip:")) {
   const k=ref.split(":").slice(0,3).join(":");
   uses.set(k,[...new Set([...(uses.get(k)??[]),d.title||"未命名文稿"])]);
 }
 return rows.results.map(r=>{
   const m=JSON.parse(r.manifest) as Manifest;
   const data:Note=r.body ? JSON.parse(r.body) : {title:"",note:m.note,text:m.text,archived:false,refs:initialRefs(m),review:{}};
   return {id:m.id,source:r.source,received:r.received_at,files:m.files,data,original:{note:m.note,text:m.text},revision:r.revision??0,usage:uses.get(clipKey({source:r.source,id:m.id}))??[]};
 });
}
const noteSchema=z.object({
 title:z.string().max(300),text:z.string().max(50000),note:z.string().max(4000),archived:z.boolean(),
 refs:z.array(z.string().min(1).max(600)).max(100),
 review:z.record(z.string().regex(/^(?:[0-9]|[1-4][0-9])$/),z.enum(["keep","draft"]))
}).strict();
export async function editClip(env:CloudflareEnv, owner:string, value:unknown) {
 const {source,id,data,revision}=z.object({source:z.string().max(64),id:z.string().uuid(),data:noteSchema,revision:z.number().int().nonnegative()}).strict().parse(value);
 const current=(await privateClips(env,owner)).find(c=>c.id===id&&c.source===source);
 if(!current) throw new HttpError(404,"MISSING","未找到剪藏");
 if(current.revision!==revision)throw new HttpError(409,"CHANGED","素材已在别处修改，请刷新后重试。");
 const known=new Set([...current.data.refs,...(await siteOptions(env)).map(o=>o.key)]);
 if(data.refs.some(r=>!known.has(r)&&!/^informal:.{1,120}$/.test(r))||Object.keys(data.review).some(k=>current.files[Number(k)]?.mime!=="image/jpeg"))
  throw new HttpError(422,"REFERENCES","关联项已改变，请刷新目录。");
 data.refs=[...new Set(data.refs)];
 const params=[JSON.stringify(data),new Date().toISOString(),owner,source,id];
 const result=revision===0
  ? await env.DB.prepare("INSERT OR IGNORE INTO capture_notes(body,updated,owner,source,clip_id) VALUES(?,?,?,?,?)").bind(...params).run()
  : await env.DB.prepare("UPDATE capture_notes SET body=?,updated=?,revision=revision+1 WHERE owner=? AND source=? AND clip_id=? AND revision=?").bind(...params,revision).run();
 if(result.meta.changes!==1) throw new HttpError(409,"CHANGED","素材已在别处修改，请刷新后重试。");
 return {...current,data,revision:revision+1};
}
