import {DurableObject} from 'cloudflare:workers';
import {checkData} from './packing.mjs';
import {cat,m4a,splitADTS} from './audio.mjs';

const seconds=n=>Math.round(n*1024*1000/48000)/1000;
const now=()=>Date.now(),DAY=86400000;
const random=()=>crypto.randomUUID().replaceAll('-','');
const sessionTTL=90*DAY;
export const library=(env,name)=>env.LIBRARY.getByName(name);
const channels=['talk','dojo'];
const meta=(s)=>({id:s.id,key:s.key,show:s.show,started:s.started,stage:s.stage,reason:s.reason,seconds:seconds(s.frames),next:s.next,done:s.done,rev:s.rev});
const encode=bytes=>{
 let b='';for(let i=0;i<bytes.length;i+=8192)b+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(b)
};
export const digest=async v=>encode(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(v))));
export const channel=(env,scope,key)=>env.CHANNEL.getByName((scope==='qa'?'check/':'live/')+key);
export class RadioLibrary extends DurableObject{
 constructor(ctx,env){
  super(ctx,env);this.sql=ctx.storage.sql;
  this.sql.exec('CREATE TABLE IF NOT EXISTS access(code TEXT PRIMARY KEY, kind TEXT, scope TEXT, expiry INTEGER); CREATE TABLE IF NOT EXISTS books(id TEXT PRIMARY KEY, stamp INTEGER, rev INTEGER, meta TEXT)');
 }
 invite(code,scope){
  const expiry=now()+7*DAY;
  this.sql.exec('DELETE FROM access WHERE expiry<=? OR (kind=? AND scope=?)',now(),'invite',scope);
  this.sql.exec('INSERT INTO access VALUES(?,?,?,?)',code,'invite',scope,expiry);return expiry
 }
 redeem(code,hash){
  const row=this.sql.exec("SELECT scope FROM access WHERE code=? AND kind='invite' AND expiry>?",code,now()).toArray()[0];
  if(!row)return null;
  this.ctx.storage.transactionSync(()=>{
   this.sql.exec('DELETE FROM access WHERE code=?',code);
   this.sql.exec('INSERT INTO access VALUES(?,?,?,?)',hash,'device',row.scope,now()+sessionTTL)
  });
  return row.scope
 }
 auth(hash){return this.sql.exec("SELECT scope FROM access WHERE code=? AND kind='device' AND expiry>?",hash,now()).toArray()[0]?.scope??null}
 revoke(scope){this.sql.exec('DELETE FROM access WHERE scope=?',scope)}
 logout(hash){this.sql.exec('DELETE FROM access WHERE code=?',hash)}
 index(obj){
  this.sql.exec('INSERT INTO books VALUES(?,?,?,?) ON CONFLICT(id) DO UPDATE SET rev=excluded.rev,meta=excluded.meta WHERE excluded.rev>=books.rev',obj.id,obj.started,obj.rev,JSON.stringify(obj))
 }
 list(before){return this.sql.exec('SELECT meta FROM books WHERE stamp<? ORDER BY stamp DESC LIMIT 40',before).toArray().map(x=>JSON.parse(x.meta))}
}
function range(h,size){
 if(!h)return [0,size-1];
 const m=h.match(/^bytes=(\d*)-(\d*)$/);if(!m||(!m[1]&&!m[2]))return null;
 let i=m[1]?+m[1]:Math.max(0,size-Number(m[2])),j=m[1]&&m[2]?Math.min(+m[2],size-1):size-1;
 return Number.isSafeInteger(i)&&Number.isSafeInteger(j)&&i<=j&&i<size?[i,j]:null
}
export class FieldRecording extends DurableObject{
 constructor(ctx,env){
  super(ctx,env);this.sql=ctx.storage.sql;this.store=ctx.storage;
  this.sql.exec('CREATE TABLE IF NOT EXISTS document(k TEXT PRIMARY KEY,v TEXT NOT NULL); CREATE TABLE IF NOT EXISTS parts(n INTEGER PRIMARY KEY, pos INTEGER UNIQUE, firstFrame INTEGER, adts BLOB, sizes BLOB); CREATE TABLE IF NOT EXISTS transcripts(n INTEGER PRIMARY KEY, result TEXT NOT NULL); CREATE TABLE IF NOT EXISTS prefix(n INTEGER PRIMARY KEY, content BLOB)');
 }
 get(k){const x=this.sql.exec('SELECT v FROM document WHERE k=?',k).toArray()[0];return x?JSON.parse(x.v):null}
 save(k,v){this.sql.exec('INSERT OR REPLACE INTO document VALUES(?,?)',k,JSON.stringify(v))}
 write(s){s.rev++;this.save('s',s)}
 sync(s){return library(this.env,'shelf/'+s.scope).index(meta(s))}
 async begin({scope,key,id,show,archiveOnly=false}){
  if(!channels.includes(key)||this.get('s'))throw Error('invalid session');
  const s={scope,key,id,show,archiveOnly,lost:archiveOnly,started:now(),last:now(),next:0,frames:0,size:0,done:0,stage:'recording',rev:0,tries:0};
  this.write(s);await this.store.setAlarm(s.last+60000);await this.sync(s);return meta(s)
 }
 info(){
  const s=this.get('s');if(!s)return null;
  const results=this.sql.exec('SELECT result FROM transcripts ORDER BY n').toArray().map(v=>JSON.parse(v.result));
  return {...meta(s),marks:this.get('marks')||[],edits:this.get('edits'),results,canPlay:!!s.header,issue:s.issue}
 }
 mark(item){
  const s=this.get('s');if(!s||!Number.isFinite(item?.t)||item.t<0||item.t>21600||typeof item.note!=='string'||item.note.length>180)return false;
  const marks=this.get('marks')||[];if(marks.length>=600)return false;
  if(!marks.some(m=>m.t===item.t&&m.note===item.note))this.save('marks',marks.concat({t:item.t,note:item.note.trim()}));
  return true
 }
 edit(edit){
  if(!this.get('s')||typeof edit?.summary!=='string'||edit.summary.length>14000||edit.tags!=null&&(typeof edit.tags!=='string'||edit.tags.length>800)||!Array.isArray(edit.selected)||edit.selected.some(i=>!Number.isInteger(i)||i<0)||!edit.lines||typeof edit.lines!=='object'||Object.entries(edit.lines).some(([k,v])=>!/^\d{1,6}$/.test(k)||typeof v!=='string'||v.length>6000))return 422;
  if((this.get('edits')?.version||0)!==edit.version)return 409;
  const updated={summary:edit.summary,tags:edit.tags,lines:edit.lines,selected:edit.selected,version:edit.version+1,at:now()};
  this.store.transactionSync(()=>{
   this.save('edits-v'+updated.version,updated);
   this.save('edits',updated)
  });return 200
 }
 async ingest(n,bytes,tail,backup){
  const s=this.get('s');if(!s)return {error:404};
  if(n<s.next){
   const prev=new Uint8Array(this.sql.exec('SELECT adts FROM parts WHERE n=?',n).one().adts);
   if(bytes.length!==prev.length||!bytes.every((v,i)=>prev[i]===v))return {error:409};
  }else{
   if(n!==s.next||s.tail||n>=5400||s.closed&&s.reason!=='timeout')return {error:409,next:s.next};
   let frames;try{frames=checkData(bytes,n,tail)}catch{return {error:422}}
   const {sizes,bytes:raw}=splitADTS(bytes);
   this.store.transactionSync(()=>{
    this.sql.exec('INSERT INTO parts VALUES(?,?,?,?,?)',n,s.size,s.frames,bytes.buffer,sizes.buffer);
    if(s.closed){s.closed=false;s.lost=true;s.stage='recording';s.header=0}
    if(backup)s.lost=true;
    s.frames+=frames;s.next++;s.tail=tail;s.size+=raw.length;s.last=now();this.write(s)
   });
   if(s.lost||s.next===1||s.next%10===0)await this.store.setAlarm(s.last+60000);
   if(s.next===1||s.next%8===0)this.ctx.waitUntil(this.sync(s));
  }
  if(s.lost||backup||s.closed)return {next:s.next,live:false};
  const stub=channel(this.env,s.scope,s.key);
  const resp=await stub.fetch('https://internal/'+s.id+'/'+n,{method:'PUT',body:bytes,headers:{tail:tail?'1':'0'}});
  if(resp.status===429||resp.status>=500)return {error:resp.status};
  if(!resp.ok){
   const v=this.get('s');v.lost=true;this.write(v);return {next:v.next,live:false}
  }
  return {next:s.next,live:true}
 }
 header(s){
  const sizes=this.sql.exec('SELECT sizes FROM parts ORDER BY n').toArray().map(r=>new Uint8Array(r.sizes));
  const content=m4a(cat(...sizes),s.size);this.sql.exec('DELETE FROM prefix');
  for(let i=0;i<content.length;i+=262144)this.sql.exec('INSERT INTO prefix VALUES(?,?)',i,content.slice(i,i+262144).buffer);
  s.header=content.length
 }
 async mute(){
  const s=this.get('s');if(!s)return false;
  if(s.archiveOnly)return true;
  if(!s.lost&&!s.closed){s.lost=true;this.write(s)}
  const response=await channel(this.env,s.scope,s.key).fetch('https://internal/'+s.id+'/cut',{method:'POST'});
  return response.ok||response.status===410
 }
 async close(reason){
  const s=this.get('s');if(!s)return null;
  if(!s.closed){
   this.store.transactionSync(()=>{
    s.closed=true;s.reason=reason;s.stage=s.next?'queued':'empty';s.tries=0;
    if(s.next)this.header(s);this.write(s)
   });
   await this.store.setAlarm(now()+1600);
  }
  if(!s.archiveOnly){
   const r=await channel(this.env,s.scope,s.key).fetch('https://internal/'+s.id+'/'+(reason==='cut'?'cut':'finish'),{method:'POST'});
   if(!r.ok&&r.status!==410)throw Error('stop failed');
  }
  await this.sync(s);return meta(s)
 }
 async retry(){
  const s=this.get('s');if(!s||!s.closed||s.stage!=='failed')return false;
  s.tries=0;s.issue=null;s.stage='queued';this.write(s);await this.store.setAlarm(now()+500);await this.sync(s);return true
 }
 async alarm(){
  const s=this.get('s');if(!s)return;
  if(!s.closed){
   if(s.last+60000>now()){await this.store.setAlarm(s.last+60000);return}
   await this.close('timeout');return
  }
  if(s.done>=s.next||s.stage==='failed'){await this.sync(s);return}
  const batch=this.sql.exec('SELECT n,firstFrame,adts FROM parts WHERE n>=? ORDER BY n LIMIT 15',s.done).toArray();
  const start=seconds(batch[0].firstFrame),end=seconds(this.sql.exec('SELECT firstFrame FROM parts WHERE n=?',s.done+batch.length).toArray()[0]?.firstFrame??s.frames);
  const params={audio:encode(cat(...batch.map(p=>new Uint8Array(p.adts)))),task:'transcribe',vad_filter:true,condition_on_previous_text:false};
  const lang={'中文':'zh','English':'en','ไทย':'th'}[s.show.lang];if(lang)params.language=lang;
  s.stage='transcribing';this.write(s);
  await this.store.setAlarm(now()+120000);
  await this.sync(s);
  let result;
  try{
   const ai=await this.env.AI.run('@cf/openai/whisper-large-v3-turbo',params);
   if(typeof ai?.text!=='string')throw Error('no text in ASR response');
   const clamp=t=>Math.max(start,Math.min(end,Math.round((start+Number(t))*1000)/1000));
   const lines=(ai.segments||[]).filter(q=>typeof q.text==='string'&&Number.isFinite(q.start)&&Number.isFinite(q.end)).map(q=>({start:clamp(q.start),end:clamp(q.end),text:q.text.trim()})).filter(q=>q.text&&q.end>q.start);
   if(!lines.length&&ai.text.trim())lines.push({start,end,text:ai.text.trim()});
   result={start,end,text:ai.text,segments:lines,source:(ai.segments||[]).map(({text,start,end})=>({text,start,end})),vtt:ai.vtt||''}
  }catch(e){
   const o=this.get('s');if(o.rev!==s.rev)return;
   o.tries++;o.stage=o.tries>=4?'failed':'queued';
   o.issue='语音识别暂时不可用，已经保存录音。'+(o.stage==='failed'?'可稍后重试。':'正在重试。');
   this.write(o);if(o.stage==='failed')await this.store.deleteAlarm();else await this.store.setAlarm(now()+3000*2**o.tries);
   await this.sync(o);return
  }
  const current=this.get('s');if(current.rev!==s.rev)return;
  this.store.transactionSync(()=>{
   this.sql.exec('INSERT OR REPLACE INTO transcripts VALUES(?,?)',s.done,JSON.stringify(result));
   s.done+=batch.length;s.tries=0;s.issue=null;s.stage=s.done>=s.next?'ready':'transcribing';this.write(s)
  });
  if(s.stage==='ready')await this.store.deleteAlarm();else await this.store.setAlarm(now()+1400);
  await this.sync(s)
 }
 clip(start,end,headOnly){
  const s=this.get('s');
  if(!s?.header)return new Response(null,{status:404});
  if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<0||end<=start||end-start>70000||end>seconds(s.frames)*1000+1)return new Response(null,{status:416});
  // Cut on AAC frame boundaries, leaving 250ms of context on both sides.
  const lo=Math.max(0,Math.floor((start-250)*48/1024)),hi=Math.min(s.frames,Math.ceil((end+250)*48/1024));
  const rows=this.sql.exec('SELECT firstFrame,adts FROM parts WHERE n>=? AND n<=? ORDER BY n',Math.max(0,Math.floor(lo/187.5)-1),Math.ceil(hi/187.5));
  const parts=[],sizes=[];
  for(const row of rows){
   const packet=splitADTS(new Uint8Array(row.adts));
   const a=Math.max(0,lo-row.firstFrame),b=Math.min(packet.sizes.length/4,hi-row.firstFrame);
   if(b<=a)continue;
   const view=new DataView(packet.sizes.buffer);
   let pos=0,last=0;
   for(let i=0;i<b;i++){last+=view.getUint32(4*i);if(i<a)pos=last}
   parts.push(packet.bytes.subarray(pos,last));sizes.push(packet.sizes.subarray(a*4,b*4))
  }
  const data=cat(...parts),audio=cat(m4a(cat(...sizes),data.length),data);
  return new Response(headOnly?null:audio,{headers:{'Content-Type':'audio/mp4','Cache-Control':'private, no-store','Cross-Origin-Resource-Policy':'same-origin','X-Content-Type-Options':'nosniff','Content-Disposition':'attachment; filename="CMI-'+s.started+'-'+start+'-'+end+'.m4a"'}})
 }
 file(rangeHeader,download,headOnly){
  const s=this.get('s');if(!s?.header)return new Response(null,{status:404});
  const length=s.size+s.header,span=range(rangeHeader,length);
  const headers={'Content-Type':'audio/mp4','Cache-Control':'private, no-store','Accept-Ranges':'bytes','Cross-Origin-Resource-Policy':'same-origin','X-Content-Type-Options':'nosniff','Content-Disposition':(download?'attachment':'inline')+'; filename="CMI-'+s.key+'-'+s.started+'.m4a"'};
  if(!span)return new Response(null,{status:416,headers:{...headers,'Content-Range':'bytes */'+length}});
  let [i,end]=span;headers['Content-Length']=String(end-i+1);if(rangeHeader)headers['Content-Range']='bytes '+i+'-'+end+'/'+length;
  const sql=this.sql;
  const stream=headOnly?null:new ReadableStream({pull(ctrl){
   if(i>end){ctrl.close();return}
   let data,pos;
   if(i<s.header){
    const row=sql.exec('SELECT n,content FROM prefix WHERE n<=? ORDER BY n DESC LIMIT 1',i).one();
    data=new Uint8Array(row.content);pos=row.n;
   }else{
    const row=sql.exec('SELECT pos,adts FROM parts WHERE pos<=? ORDER BY pos DESC LIMIT 1',i-s.header).one();
    data=splitADTS(new Uint8Array(row.adts)).bytes;pos=s.header+row.pos
   }
   const piece=data.slice(i-pos,end+1-pos);if(!piece.length)throw Error('incomplete data');ctrl.enqueue(piece);i+=piece.length
  }});
  return new Response(stream,{status:rangeHeader?206:200,headers})
 }
}
