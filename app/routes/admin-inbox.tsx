import {useState} from "react";
import type { Route } from "./+types/admin-inbox";
import { ConnectPhone } from "../modules/capture/ConnectPhone";
import { cloudflareContext } from "../shared/cloudflare-context";
import {requireAdminPage,privateHeaders} from "../modules/activities/admin.server";
import {AdminShell} from "../modules/activities/AdminShell";
import {adminApi,errorMessage} from "../modules/activities/admin-client";
import {privateClips,siteOptions} from "../modules/capture/library.server";
import {clipKey,displayRef,fileURL,filterClips,type ClipView,type Note,type LinkOption} from "../modules/capture/library";
import "./admin-inbox.css";
export const headers=privateHeaders;
export function meta(){return [{title:"采集箱｜CMI Community"}]}
export async function loader({request,context}:Route.LoaderArgs){
 const {env,ctx}=context.get(cloudflareContext);
 const actor=await requireAdminPage(request,env,ctx);
 const [items,options]=await Promise.all([privateClips(env,actor.userId),siteOptions(env)]);
 return {items,options,environment:env.APP_ENV};
}
const clean=(s:string)=>s.toLocaleLowerCase().replace(/\s+/g,"");
function toggle(xs:string[],v:string){return xs.includes(v)?xs.filter(x=>x!==v):[...xs,v]}
function EditCard({clip,choices,done,cancel}:{clip:ClipView;choices:Map<string,LinkOption>;done:(item:ClipView)=>void;cancel:()=>void}){
 const [draft,setDraft]=useState<Note>(clip.data);
 const [q,search]=useState(""),[kind,setKind]=useState("栏目"),[problem,report]=useState(""),[busy,lock]=useState(false);
 const list=[...choices.values()].filter(x=>x.kind===kind&&clean(x.title+" "+(x.detail??"")).includes(clean(q)));
 const patch=(data:Partial<Note>)=>setDraft(prev=>({...prev,...data}));
 const pick=(key:string)=>patch({refs:toggle(draft.refs,key)});
 async function save(){
   lock(true);report("");
   try{done(await adminApi<ClipView>("/api/v1/admin/studio/clips",{method:"PUT",body:JSON.stringify({id:clip.id,source:clip.source,revision:clip.revision,data:draft})}))}
   catch(e){report(errorMessage(e))}finally{lock(false)}
 }
 return <section className="capture-edit" aria-label="编辑素材">
 <label>素材标题<input value={draft.title} maxLength={300} placeholder="给这组素材起个名字" onChange={e=>patch({title:e.target.value})}/></label>
 <label>附注<textarea rows={2} maxLength={4000} value={draft.note} onChange={e=>patch({note:e.target.value})}/></label>
 <label>正文与备忘录<textarea rows={4} maxLength={50000} value={draft.text} onChange={e=>patch({text:e.target.value})}/></label>
 <strong>同时关联多个栏目、活动或地点</strong>
 <div className="capture-tags">{draft.refs.map(k=><button key={k} onClick={()=>pick(k)}>{displayRef(k,choices)} ×</button>)}</div>
 <div className="capture-toolbar">
 <select aria-label="关联类型" value={kind} onChange={e=>{setKind(e.target.value);search("")}}>{[...new Set(["栏目","活动","非正式活动","地点",...[...choices.values()].map(x=>x.kind)])].map(x=><option key={x}>{x}</option>)}</select>
 <input placeholder={kind==="非正式活动"?"填写场次名称或查找已有场次":"在这类内容里搜索"} value={q} onChange={e=>search(e.target.value)}/>
 {kind==="非正式活动"&&q.trim()&&q.trim().length<=120&&!draft.refs.includes("informal:"+q.trim())&&<button onClick={()=>{pick("informal:"+q.trim());search("")}}>添加场次</button>}
 </div>
 <div className="capture-options">{list.map(o=><button key={o.key} aria-pressed={draft.refs.includes(o.key)} onClick={()=>pick(o.key)}>{draft.refs.includes(o.key)?"✓ ":"＋ "}{o.title}<small>{o.detail}</small></button>)}
 {!list.length&&kind!=="非正式活动"&&<small>没有匹配项</small>}</div>
 <label className="capture-archive"><input type="checkbox" checked={draft.archived} onChange={e=>patch({archived:e.target.checked})}/> 已归档，仍可搜索与引用</label>
 {problem&&<p role="alert">{problem}</p>}
 <div className="capture-toolbar"><button disabled={busy} className="event-admin__primary" onClick={save}>保存修改</button><button disabled={busy} onClick={cancel}>取消</button></div>
 </section>
}
export default function AdminInbox({loaderData}:Route.ComponentProps){
 const [items,setItems]=useState<ClipView[]>(loaderData.items),[q,search]=useState(""),[status,setStatus]=useState("全部");
 const [options,setOptions]=useState(loaderData.options),[selected,select]=useState<string[]>([]),[editing,edit]=useState(""),[busy,lock]=useState(false),[msg,report]=useState(""),[limit,more]=useState(20);
 const byKey=new Map<string,LinkOption>(options.map(x=>[x.key,x]));
 const counts=new Map<string,number>();
 for(const c of items)for(const k of c.data.refs){
  counts.set(k,(counts.get(k)??0)+1);
  if(k.startsWith("informal:"))byKey.set(k,{kind:"非正式活动",key:k,title:k.slice(9)});
 }
 const visible=filterClips(items,q,selected,byKey).filter(c=>status==="全部"||(status==="待整理"&&!c.data.archived)||(status==="已归档"&&c.data.archived)||(status==="已引用"&&!!c.usage.length));
 async function refresh(){lock(true);report("");try{
  const data=await adminApi<{clips:ClipView[];options:LinkOption[]}>("/api/v1/admin/studio/library");
  setItems(data.clips);setOptions(data.options);report("素材已更新");
 }catch(e){report(errorMessage(e))}finally{lock(false)}}
 return <AdminShell title="采集箱" environment={loaderData.environment}>
  <section className="capture-view">
   <header><p>仅自己可见 · {items.length} 条剪藏 · {items.reduce((n,c)=>n+c.files.length,0)} 件附件</p>
   <div className="capture-toolbar"><a href="/admin/studio">去编辑中心 ↗</a><a href="/admin/photos">整理照片</a><a href="/admin/api-keys">管理授权</a></div></header>
   <div className="capture-toolbar">
    <button disabled={busy||!!editing} onClick={refresh}>{busy?"正在刷新…":"刷新素材"}</button>
    <input type="search" aria-label="搜索全部素材" placeholder="搜索标题、原文、备注或文件" disabled={!!editing} value={q} onChange={e=>search(e.target.value)}/>
    <select aria-label="整理状态" value={status} disabled={!!editing} onChange={e=>setStatus(e.target.value)}>{["全部","待整理","已归档","已引用"].map(s=><option key={s}>{s}</option>)}</select>
    <select aria-label="按关联筛选" value="" disabled={!!editing} onChange={e=>{if(e.target.value)select(toggle(selected,e.target.value))}}><option value="">按栏目、活动、地点筛选</option>{[...counts].map(([key,n])=><option key={key} value={key}>{byKey.get(key)?.kind} · {displayRef(key,byKey)} ({n})</option>)}</select>
   </div>
   <div className="capture-tags">{selected.map(k=><button key={k} disabled={!!editing} onClick={()=>select(toggle(selected,k))}>{displayRef(k,byKey)} ×</button>)}</div>
   <ConnectPhone/>{msg&&<p role="status">{msg}</p>}
   {!visible.length&&<p>{items.length?"没有匹配的素材":"还没有素材。请连接拾页后从相册分享。"}</p>}
   {visible.slice(0,limit).map(c=><article key={clipKey(c)}>
    <header><time>{new Date(c.received).toLocaleString("zh-CN",{timeZone:"Asia/Bangkok",hour12:false})} · {c.data.archived?"已归档":"待整理"}</time>
    <div className="capture-toolbar"><a href={"/admin/studio?clip="+encodeURIComponent(clipKey(c))}>引用到文稿 ↗</a><button disabled={!!editing} onClick={()=>{edit(clipKey(c));report("")}}>编辑与归类</button></div></header>
    {editing===clipKey(c)?<EditCard clip={c} choices={byKey} cancel={()=>edit("")} done={next=>{setItems(prev=>prev.map(x=>clipKey(x)===clipKey(next)?next:x));edit("");report("已保存，手机原始记录保留。")}}/>:<>
    <div className="capture-tags">{c.data.refs.map(k=><button key={k} disabled={!!editing} onClick={()=>select(toggle(selected,k))}>{displayRef(k,byKey)}</button>)}</div>
    {c.data.title&&<h2>{c.data.title}</h2>}
    {c.data.note&&<h2 className="capture-memo">{c.data.note}</h2>}{c.data.text&&<p className="capture-text">{c.data.text}</p>}
    {!!c.usage.length&&<p>引用文稿 · {c.usage.join("、")}</p>}
    {(c.data.note!==c.original.note||c.data.text!==c.original.text)&&<details><summary>查看手机原始记录</summary><p className="capture-text">{c.original.note}{"\n"}{c.original.text}</p></details>}
    </>}
    {!!c.files.length&&<div className="capture-files">{c.files.map((f,i)=><figure key={i}>
     <a download={f.name} href={fileURL(c,i)}>{f.mime==="image/jpeg"&&<img alt={f.name} src={fileURL(c,i)} loading="lazy"/>}<span>{f.name} ↓</span></a>
     <figcaption>{f.capturedAt}{f.latitude!==undefined&&f.longitude!==undefined&&<details><summary>拍摄位置</summary>{f.latitude}, {f.longitude}</details>}</figcaption>
    </figure>)}</div>}
   </article>)}
   {visible.length>limit&&<button onClick={()=>more(limit+20)}>继续查看 · 还有 {visible.length-limit} 条</button>}
  </section>
 </AdminShell>
}
