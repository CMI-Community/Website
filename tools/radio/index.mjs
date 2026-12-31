import { DurableObject } from 'cloudflare:workers';
import {field} from './field.mjs';
import {channel as radioChannel} from './recording.mjs';
export {FieldRecording, RadioLibrary} from './recording.mjs';
import { packed, playlist } from './packing.mjs';
import page from './static/index.txt';
import style from './static/style.txt';
import client from './static/client.txt';
import hls from './static/hls.txt';
import license from './static/hls.LICENSE.txt';
const host='cmi.community';
const headers={
  'Cache-Control':'private, no-store, max-age=0',
  'X-Robots-Tag':'noindex, noarchive',
  'X-Content-Type-Options':'nosniff',
  'Referrer-Policy':'no-referrer',
  'Cross-Origin-Resource-Policy':'same-origin',
  'Permissions-Policy':'microphone=(), camera=(), geolocation=()',
  'Content-Security-Policy':"default-src 'self'; media-src 'self' blob:; object-src 'none'; frame-ancestors 'self'; base-uri 'none'; form-action 'none'"
};
function reply(body=null,code=200,type='text/plain; charset=utf-8',extra={}){
  return new Response(body,{status:code,headers:{...headers,'Content-Type':type,...extra}});
}
const json=(o,status=200)=>reply(JSON.stringify(o),status,'application/json; charset=utf-8');
function authorised(req,env) {
  if(!/^[0-9a-f]{64}$/.test(env.STUDIO_KEY||''))return false;
  const encode=s=>new TextEncoder().encode(s);
  const a=encode(req.headers.get('authorization')||''),b=encode('Bearer '+env.STUDIO_KEY);
  return a.length===b.length&&crypto.subtle.timingSafeEqual(a,b);
}
const pathKey=/^\/radio\/(live|push)\/(talk|dojo)\/(start|[0-9a-f]{32}\/(?:index\.m3u8|\d{1,5}\.aac|finish|cut|\d{1,5}))$/;
const mime='text/javascript; charset=utf-8';
const files=new Map([
  ['/radio',[page,'text/html; charset=utf-8']],['/radio/',[page,'text/html; charset=utf-8']],
  ['/radio/mini',['<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="/radio/style.css"><script defer src="/radio/client.js"></script></head><body class="tiny"><div id="rows"></div><audio id="a" playsinline preload="none"></audio></body></html>','text/html; charset=utf-8']],
  ['/radio/style.css',[style,'text/css; charset=utf-8']],['/radio/client.js',[client,mime]],
  ['/radio/hls.js',[hls,mime]],['/radio/hls.LICENSE',[license,'text/plain; charset=utf-8']]
]);
export default {
  async fetch(req,env) {
    const u=new URL(req.url), p=u.pathname;
    if(u.protocol!=='https:'||u.hostname!==host)return reply(null,404);
    if(p.startsWith('/radio/studio/api/')){
      try{return await field(req,env,authorised(req,env))}
      catch(error){return json({error:'暂时无法处理'},Number.isInteger(error)?error:503)}
    }
    const read=req.method==='GET'||req.method==='HEAD';
    // A private rehearsal uses distinct objects. Both reads and writes require
    // device authentication. Never accept a query parameter as a capability.
    const rehearsal=req.headers.has('x-cmi-rehearsal');
    if(rehearsal&&!authorised(req,env))return reply(null,403);
    const channel=k=>radioChannel(env,rehearsal?'qa':'owner',k);
    if(read&&files.has(p)){
      const [content,type]=files.get(p);
      const cache=/\.(js|css)$/.test(p)?{'Cache-Control':'public, max-age=60'}:{};
      if(p==='/radio'||p==='/radio/')cache['X-Robots-Tag']='index, follow';
      return reply(req.method==='HEAD'?null:content,200,type,cache);
    }
    if(read&&p==='/radio/now'){
      const stations=await Promise.all(['talk','dojo'].map(async key=>{
        try {return {key,...await channel(key).nowPlaying()}} catch {return {key,state:'error'}}
      }));
      return json(stations);
    }
    const m=p.match(pathKey);
    if(!m)return reply(null,404);
    const [,mode,key,op]=m;
    let upload;
    if(mode==='push'){
      if(!authorised(req,env))return reply(null,403);
      if(req.headers.has('origin'))return reply(null,403);
      const meta=op==='start',control=meta||/\/(finish|cut)$/.test(op);
      if(req.method!==(control?'POST':'PUT')||op.includes('.'))return reply(null,405);
      const size=Number(req.headers.get('content-length')||0);
      if(!Number.isSafeInteger(size)||size<0||size>(meta?2048:control?0:65536))return reply(null,413);
      if(!control&&req.headers.get('content-type')!=='audio/aac')return reply(null,415);
      if(meta&&req.headers.get('content-type')!=='application/json')return reply(null,415);
      const max=meta?2048:control?0:65536;
      if(req.body){
        const buf=new Uint8Array(max);let n=0;
        for await(const bytes of req.body){
          if(n+bytes.length>max)return reply(null,413);
          buf.set(bytes,n);n+=bytes.length;
        }
        upload=buf.slice(0,n);
      }
    } else if(!read||!op.includes('.'))return reply(null,405);
    // Never forward the device credential, cookies or arbitrary client headers to storage.
    const opts={method:req.method,headers:{range:req.headers.get('range')||'',tail:req.headers.get('x-final-piece')==='1'?'1':'0'}};
    if(upload)opts.body=upload;
    return channel(key).fetch('https://internal/'+op,opts);
  }
};
function status(s,t) {
  if(!s||s.finished||t-s.last>=(s.next?12000:24000)||t-s.started>21600000)return 'offline';
  if(s.next-(s.tail?1:0)<3)return 'buffering';
  return t-s.last>=8000?'interrupted':'live';
}
function media(req,bytes) {
  const range=req.headers.get('range'),size=bytes.byteLength;
  const extra={'Accept-Ranges':'bytes'};
  let start=0,end=size-1;
  if(range){
    const m=range.match(/^bytes=(\d+)-(\d*)$/);
    if(!m||+m[1]>=size||(m[2]&&+m[2]<+m[1]))return reply(null,416,'audio/aac',{'Content-Range':'bytes */'+size});
    start=Number(m[1]);if(m[2])end=Math.min(end,Number(m[2]));
    extra['Content-Range']='bytes '+start+'-'+end+'/'+size;
  }
  return reply(req.method==='HEAD'?null:bytes.slice(start,end+1),range?206:200,'audio/aac',{...extra,'Content-Length':String(end-start+1)});
}
export class RadioChannel extends DurableObject {
  constructor(ctx,env) {
    super(ctx,env);
    this.store=ctx.storage;this.sql=ctx.storage.sql;
    this.sql.exec('CREATE TABLE IF NOT EXISTS radio (id INTEGER PRIMARY KEY, data TEXT NOT NULL); CREATE TABLE IF NOT EXISTS pieces(seq INTEGER PRIMARY KEY, duration REAL NOT NULL, audio BLOB NOT NULL)');
  }
  read(){const r=this.sql.exec('SELECT data FROM radio WHERE id=1').toArray()[0];return r?JSON.parse(r.data):null}
  write(s){this.sql.exec('INSERT OR REPLACE INTO radio VALUES (1,?)',JSON.stringify(s))}
  erase(){this.sql.exec('DELETE FROM pieces; DELETE FROM radio')}
  async alarm(){
    const s=this.read();if(!s)return;
    const limit=s.last+90000;
    if(Date.now()<limit)await this.store.setAlarm(limit);
    else this.erase();
  }
  async nowPlaying(){
    const s=this.read(),state=status(s,Date.now());
    if(!['live','interrupted'].includes(state))return {state};
    return {state,id:s.id,...s.show,started:s.started};
  }
  async fetch(req) {
    const [id,op]=new URL(req.url).pathname.slice(1).split('/');
    const body=req.method==='PUT'?new Uint8Array(await req.arrayBuffer()):null;
    const info=id==='start'?await req.json().catch(()=>null):null;
    const s=this.read(),t=Date.now(),state=status(s,t);
    if(id==='start'){
      if(state!=='offline')return reply(null,409);
      const show={};
      for(const [k,max] of Object.entries({title:60,host:36,desc:145,lang:16})){
        const v=info?.[k];
        if(typeof v!=='string'||v.length>max||!v.trim()||/[\u0000-\u001F]/.test(v))return reply(null,422);
        show[k]=v.trim();
      }
      if(info.consent!==true)return reply(null,422);
      const session={id:crypto.randomUUID().replaceAll('-',''),show,started:t,last:t,next:0};
      this.store.transactionSync(()=>{this.erase();this.write(session)});
      await this.store.setAlarm(t+90000);
      return json({id:session.id},201);
    }
    if(!s||s.id!==id)return reply(null,410);
    if(op==='cut'){this.erase();return reply(null,204)}
    if(op==='finish'){
      if(!s.finished&&state!=='offline'&&state!=='buffering'){s.finished=true;s.last=t;this.write(s)}
      else if(!s.finished)this.erase();
      return reply(null,204);
    }
    if(body){
      if(state==='offline')return reply(null,410);
      const seq=Number(op);
      if(seq===s.next-1){
        let part;
        try{part=packed(body,seq,req.headers.get('tail')==='1')}catch{return reply(null,422)}
        const bytes=new Uint8Array(this.sql.exec('SELECT audio FROM pieces WHERE seq=?',seq).one().audio);
        return reply(null,bytes.length===part.data.length&&part.data.every((v,i)=>bytes[i]===v)?200:409);
      }
      if(s.tail)return reply(null,410);
      if(seq!==s.next)return reply(null,409);
      if(t-s.started<seq*4000-1500)return reply(null,429);
      let part;
      const tail=req.headers.get('tail')==='1';
      try{part=packed(body,seq,tail)}catch{return reply(null,422)}
      if(tail)s.tail=true;
      this.store.transactionSync(()=>{
        this.sql.exec('INSERT INTO pieces VALUES(?,?,?)',seq,part.duration,part.data.buffer);
        this.sql.exec('DELETE FROM pieces WHERE seq<=?',seq-20);
        s.next++;s.last=t;this.write(s);
      });
      return reply(null,201);
    }
    if(s.finished?t-s.last>60000:!['live','interrupted'].includes(state))return reply(null,410);
    if(op==='index.m3u8'){
      const list=this.sql.exec('SELECT seq,duration FROM pieces WHERE seq>=? ORDER BY seq',s.next-8).toArray();
      return reply(playlist(list)+(s.finished?'#EXT-X-ENDLIST\n':''),200,'application/vnd.apple.mpegurl');
    }
    const seg=this.sql.exec('SELECT audio FROM pieces WHERE seq=?',Number(op.split('.')[0])).toArray()[0];
    return seg?media(req,seg.audio):reply(null,404);
  }
}
