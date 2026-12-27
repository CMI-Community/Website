import { useRef, useState } from "react";
import { adminApi, errorMessage } from "../activities/admin-client";
import {clipKey,fileURL,type ClipView} from "./library";
import "./review.css";

export function usePhotoReview(initial:ClipView[]){
 const [clips,setClips]=useState<ClipView[]>(initial), [message,say]=useState("");
 const state=useRef(initial),originals=useRef(new WeakMap<File,{key:string;slot:number}>()),pending=useRef(Promise.resolve());
 const [loading,load]=useState(false),[mode,switchMode]=useState("pending");
 function mark(key:string,slot:number,decision:"keep"|"draft"|undefined,photo?:string){
  pending.current=pending.current.then(async()=>{
   const c=state.current.find(c=>clipKey(c)===key);if(!c)return;
   const review={...c.data.review};if(decision)review[slot]=decision;else delete review[slot];
   const refs=photo?[...new Set([...c.data.refs,"photo:"+photo])]:c.data.refs;
   const updated=await adminApi<ClipView>("/api/v1/admin/studio/clips",{method:"PUT",body:JSON.stringify({id:c.id,source:c.source,revision:c.revision,data:{...c.data,refs,review}})});
   state.current=state.current.map(x=>clipKey(x)===key?updated:x);setClips(state.current);
  }).catch(e=>say((photo?"图库已保存，待处理标记未更新。":"")+errorMessage(e)));
 }
 function saved(file:File|undefined,photo:string){
   const origin=file&&originals.current.get(file);
   if(origin)mark(origin.key,origin.slot,"draft",photo);
 }
 async function take(c:ClipView,slot:number,add:(files:File[])=>void){
   load(true);say("");
   try{
    const r=await fetch(fileURL(c,slot),{cache:"no-store",redirect:"error"});
    if(!r.ok||!r.headers.get("Content-Type")?.startsWith("image/jpeg"))throw new Error("无法读取该照片，请检查登录状态。");
    const file=new File([await r.blob()],c.files[slot].name,{type:"image/jpeg"});
    originals.current.set(file,{key:clipKey(c),slot});
    add([file]);say("已送入下方编辑区。请填写照片说明，保持草稿状态并保存。");
   }catch(e){say(errorMessage(e))}finally{load(false)}
 }
 return {clips,message,loading,mode,switchMode,saved,take,mark};
}
export function PhotoReview({review:r,add,locked,files}:{review:ReturnType<typeof usePhotoReview>;add:(files:File[])=>void;locked:boolean;files:File[]}) {
 const [limit,more]=useState(12);
 const entries=r.clips.flatMap(c=>c.files.flatMap((f,i)=>f.mime==="image/jpeg"?[{c,i,f,decision:c.data.review[i]}]:[]));
 if(!entries.length)return null;
 const visible=entries.filter(e=>r.mode==="pending"?!e.decision:e.decision===r.mode);
 return <details className="phone-review">
  <summary>采集箱 · {entries.filter(x=>!x.decision).length} 张照片待处理</summary>
  <p>这些照片已在私有素材库。加入编辑区后仍要单独保存，默认存为图库草稿。</p>
  <div className="photo-tabs">{[["pending","待处理"],["keep","仅留素材库"],["draft","已存入图库"]].map(([id,name])=><button type="button" key={id} aria-pressed={r.mode===id} onClick={()=>r.switchMode(id)}>{name}</button>)}</div>
  {r.message&&<p role="status">{r.message}</p>}
  {!visible.length&&<p>这个分组暂时没有照片。</p>}
  <div className="phone-files">{visible.slice(0,limit).map(({c,i,f,decision})=><article key={fileURL(c,i)}>
    <img alt={f.name} src={fileURL(c,i)} loading="lazy"/><p>{c.data.title||c.data.note||c.data.text||f.name}</p>
    {!decision?<><button type="button" disabled={locked||r.loading||files.some(x=>x.name===f.name&&x.size===f.bytes)} onClick={()=>r.take(c,i,add)}>加入编辑区</button>
    <button disabled={locked||r.loading} type="button" onClick={()=>r.mark(clipKey(c),i,"keep")}>仅留素材库</button></>:decision==="keep"?<button type="button" onClick={()=>r.mark(clipKey(c),i,undefined)}>放回待处理</button>:<small>已登记 · 发布状态以图库为准</small>}
  </article>)}</div>
  {visible.length>limit&&<button type="button" onClick={()=>more(x=>x+12)}>查看更多</button>}
 </details>
}
