import { useState } from "react";
import { useRevalidator } from "react-router";
import { ConnectPhone } from "../modules/capture/ConnectPhone";
import type { Route } from "./+types/admin-inbox";
import { cloudflareContext } from "../shared/cloudflare-context";
import { requireAdminPage, privateHeaders } from "../modules/activities/admin.server";
import { AdminShell } from "../modules/activities/AdminShell";
import { captureCatalog } from "../modules/capture/catalog.server";
import type { Manifest } from "../modules/capture/contract";
import "./admin-inbox.css";

export const headers = privateHeaders;
export function meta() { return [{title:"采集箱｜CMI Community"}]; }
export async function loader({request,context}:Route.LoaderArgs) {
  const {env,ctx}=context.get(cloudflareContext);
  const actor=await requireAdminPage(request,env,ctx);
  const offset=Number(new URL(request.url).searchParams.get("offset")) || 0;
  const start=Number.isSafeInteger(offset) && offset>=0 ? offset : 0;
  const [catalog,rows]=await Promise.all([captureCatalog(env),env.DB.prepare(
    "SELECT i.source,i.manifest,i.received_at FROM capture_inbox i WHERE i.owner=? AND i.expected=(SELECT count(*) FROM capture_parts p WHERE p.owner=i.owner AND p.clip_id=i.clip_id AND p.source=i.source) ORDER BY i.received_at DESC, i.clip_id LIMIT 21 OFFSET ?"
  ).bind(actor.userId,start).all<{source:string;manifest:string;received_at:string}>()]);
  return {environment:env.APP_ENV,start,more:rows.results.length>20,items:rows.results.slice(0,20).map(row=>{
    const m=JSON.parse(row.manifest) as Manifest;
    const labels=[catalog.containers.find(c=>c.id===m.container)?.name,m.category,
      catalog.series.find(s=>s.id===m.seriesId)?.name,catalog.events.find(e=>e.id===m.eventId)?.name].filter(Boolean);
    return {m,labels,source:row.source};
  })};
}
export default function AdminInbox({loaderData:{items,environment,start,more}}:Route.ComponentProps) {
  const [q,setQ]=useState("");
  const refresher=useRevalidator();
  const shown=items.filter(x=>[...x.labels,x.m.text,x.m.note,...x.m.files.map(f=>f.name)].join(" ").toLowerCase().includes(q.trim().toLowerCase()));
  return <AdminShell title="采集箱" environment={environment}>
    <section className="capture-view">
      <p>这里只显示你收齐的素材。照片和备注不会自动发布到官网。</p>
      <header>
        <div className="capture-toolbar">
          <button type="button" disabled={refresher.state!=="idle"} onClick={()=>void refresher.revalidate()}>{refresher.state==="idle" ? "刷新素材" : "正在刷新…"}</button>
          <a href="/admin/api-keys">管理授权</a>
        </div>
        <input type="search" placeholder="搜索本页的备注、活动或文件" aria-label="搜索本页" value={q} onChange={e=>setQ(e.target.value)}/></header>
      <ConnectPhone />
      {shown.length===0 && <p>{items.length ? "没有匹配的素材" : "还没有素材。连接拾页后，从相册分享至 CMI 社区，等手机显示「已入库」后刷新。"}</p>}
      {shown.map(({m,labels,source})=> <article key={source+m.id}>
        <header><strong>{labels.join(" / ") || "未分类"}</strong>
        <time dateTime={m.createdAt}>{new Date(m.createdAt).toLocaleString("zh-CN",{timeZone:"Asia/Bangkok",hour12:false})} · {source}</time></header>
        {m.note && <h2>{m.note}</h2>}{m.text && <p>{m.text}</p>}
        {!!m.files.length && <div className="capture-files">{m.files.map((f,i)=>{
          const url="/api/v1/admin/inbox/"+source+"/"+m.id+"/"+i;
          return <figure key={i}><a href={url} download={f.name}>
            {f.mime==="image/jpeg" && <img loading="lazy" alt={f.name} src={url}/>}
            <span>{f.name} ↓</span></a>
            <figcaption>{f.capturedAt} {f.latitude!==undefined && f.longitude!==undefined && <details><summary>拍摄位置</summary>{f.latitude}, {f.longitude}</details>}</figcaption>
          </figure>;
        })}</div>}
      </article>)}
      <nav>{start>0 && <a href={"?offset="+Math.max(start-20,0)}>上一页</a>} {more && <a href={"?offset="+(start+20)}>下一页</a>}</nav>
    </section>
  </AdminShell>;
}
