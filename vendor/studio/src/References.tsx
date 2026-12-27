import {useEffect,useState} from 'react'
import {toast} from 'sonner'
import type {Editor} from '@tiptap/react'
import {api,err} from './studio'
import {Dialog} from './ui'
import {fromText} from './formats'
import type {Studio} from './useStudio'
import './references.css'
type Item={key:string;kind:string;title:string;detail?:string;image?:string;href?:string}
type Clip={source:string;id:string;files:{mime:string;name:string}[];data:{title:string;refs:string[];note:string;text:string;archived:boolean}}
function searchText(value:string){return value.toLocaleLowerCase().replace(/\s+/g,'')}
export function References({s,editor,close}:{s:Studio;editor:Editor|null;close:()=>void}){
 const [source,setSource]=useState<{options:Item[];clips:Clip[]}>()
 const [pin,setPin]=useState(new URLSearchParams(location.search).get('clip')||'')
 const [query,setQuery]=useState(''),[kind,setKind]=useState('采集箱'),[limit,setLimit]=useState(36),[failure,setFailure]=useState('')
 useEffect(()=>{let active=true;api<{options:Item[];clips:Clip[]}>('/api/v1/admin/studio/library').then(data=>{if(active)setSource(data)}).catch(e=>setFailure(e.message));return()=>{active=false}},[])
 const names=new Map(source?.options.map(o=>[o.key,o.title]))
 const assets:Item[]=[]
 for(const c of source?.clips??[]){
  const k='clip:'+c.source+':'+c.id
  if(pin && pin!==k)continue
  const tags=c.data.refs.map(x=>names.get(x)||x.replace(/^informal:/,'')).join(' · ')
  const name=c.data.title||c.data.note||c.data.text||c.files[0]?.name||'剪藏'
  const detail=(c.data.archived?'已归档 · ':'')+tags+' '+name
  if(c.data.note)assets.push({kind:'备注',key:k+':note',title:c.data.note,detail:tags})
  if(c.data.text)assets.push({kind:'原文',key:k+':text',title:c.data.text,detail:tags})
  c.files.forEach((f,i)=>{if(f.mime==='image/jpeg')assets.push({kind:'采集照片',title:f.name,key:k+':'+i,detail,image:'/api/v1/admin/inbox/'+c.source+'/'+c.id+'/'+i})})
 }
 const rows=[...assets,...(source?.options??[])]
 const ids=s.doc?.sources??[]
 const choices=['采集箱','已引用',...new Set(rows.map(x=>x.kind)),'全部']
 const view=rows.filter(x=>(kind==='全部'||kind===x.kind||(kind==='采集箱'&&x.key.startsWith('clip:'))||(kind==='已引用'&&ids.includes(x.key)))&&searchText([x.title,x.detail].join(' ')).includes(searchText(query)))
 async function pick(x:Item,how:'link'|'insert'|'remove'){
  const node=document.createElement(x.image?'img':x.href?'a':'p')
  if(x.image){node.setAttribute('src',x.image);node.setAttribute('alt',x.title)}
  else {node.textContent=x.title;if(x.href)node.setAttribute('href',x.href)}
  const html=x.image||x.href?node.outerHTML:fromText(x.title)
  if(!s.doc){
    await s.create({title:(x.image?'':x.title).slice(0,70),html,sources:[x.key]})
    if(s.curr.current)close()
    return
  }
  if(how==='insert'){
   if(!editor||editor.isDestroyed||!editor.chain().focus().insertContent(html).run()){toast.error('请先选择正文插入位置');return}
  }
  s.patch({sources:how==='remove'?ids.filter(key=>key!==x.key):[...new Set([...ids,x.key])]})
  toast.success(how==='insert'?'已插入正文并关联来源':how==='remove'?'已解除关联，保留正文':'已关联文稿')
 }
 return <Dialog title="引用素材" close={close} large>
 <div className="studio-refs">
  <div className="ref-tools"><input aria-label="搜索官网和剪藏" placeholder="搜索备注、栏目、活动、图片或地点" value={query} onChange={e=>{setQuery(e.target.value);setLimit(36)}}/>
   <a href="/admin/inbox" target="_blank" rel="noreferrer">整理采集箱 ↗</a></div>
  <div className="ref-types">{pin&&<button onClick={()=>setPin("")}>清除指定剪藏 ×</button>}{choices.map(x=><button key={x} aria-pressed={x===kind} onClick={()=>{setKind(x);setLimit(36)}}>{x}</button>)}</div>
  <div className="ref-list" key={kind+query}>
   {!source?<p role="status">{failure||'正在读取后台目录…'}</p>:!view.length?<p>这里还没有匹配的素材。换个分类或关键词试试。</p>:null}
   {view.slice(0,limit).map(x=><article key={x.key}>
    {x.image&&<img loading="lazy" alt="" src={x.image.replace(/^(\/api\/v1\/admin\/photos\/[^/]+)\/image$/,'$1/preview')}/>}
    <div><small>{x.kind}{ids.includes(x.key)?' · 已引用':''}</small><strong>{x.title}</strong><p>{x.detail}</p></div>
    <div className="ref-use"><button className="btn primary" onClick={()=>pick(x,'insert').catch(err)}>{s.doc?'插入正文':'用它起稿'}</button>
     {s.doc&&<button className="btn" onClick={()=>pick(x,ids.includes(x.key)?'remove':'link').catch(err)}>{ids.includes(x.key)?'解除关联':'只关联'}</button>}</div>
   </article>)}
   {view.length>limit&&<button className="btn" onClick={()=>setLimit(n=>n+36)}>继续查看 · 还有 {view.length-limit} 项</button>}
  </div>
 </div><footer><small>引用保留来源。插入的文字可以独立修改，私有照片仅在登录后读取。</small><button className="btn" onClick={close}>完成</button></footer>
 </Dialog>
}
