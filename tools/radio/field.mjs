import {channel,digest,library} from './recording.mjs';
const prefix='/radio/studio',cookieName='__Host-cmi_field';
const secure={'Cache-Control':'private, no-store','Cross-Origin-Resource-Policy':'same-origin','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex, nofollow, noarchive','Permissions-Policy':'microphone=(self), camera=(), geolocation=(), screen-wake-lock=(self)','Content-Security-Policy':"default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' blob:; connect-src 'self'; media-src 'self' blob:; object-src 'none'; frame-ancestors 'none'; form-action 'none'; base-uri 'none'"};
const json=(obj,status=200,headers={})=>Response.json(obj,{status,headers:{...secure,...headers}});
const fail=n=>json({error:n},n);
const cookies=(token,days=90)=>({'Set-Cookie':cookieName+'='+token+'; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age='+86400*days});
const rnd=()=>crypto.randomUUID().replaceAll('-','');
async function readBody(req,limit,raw=false){
 if(+(req.headers.get('content-length')||0)>limit)throw 413;
 const bytes=new Uint8Array(limit);let len=0;
 if(req.body)for await(const part of req.body){
  if(len+part.length>limit)throw 413;
  bytes.set(part,len);len+=part.length
 }
 if(raw)return bytes.slice(0,len);
 if(!len)return {};
 if(!req.headers.get('content-type')?.startsWith('application/json'))throw 415;
 try{return JSON.parse(new TextDecoder().decode(bytes.subarray(0,len)))??{}}catch{throw 400}
}
export async function field(req,env,admin){
 const url=new URL(req.url),path=url.pathname.slice(prefix.length);
 const read=['GET','HEAD'].includes(req.method);
 if(!path.startsWith('/api/'))return fail(404);
 const cmd=path.slice(5),auth=library(env,'auth');
 if(cmd==='invite'||cmd==='revoke'){
  if(!admin||req.headers.has('origin')||req.method!=='POST')return fail(403);
  const scope=(await readBody(req,200)).scope;if(!['owner','qa'].includes(scope))return fail(422);
  if(cmd==='revoke'){await auth.revoke(scope);return json({ok:true})}
  const code=rnd().slice(0,24);
  const expires=await auth.invite(await digest(code),scope);
  return json({code,expires})
 }
 const file=cmd.match(/^([a-f0-9]{32})\/(audio|clip)\.m4a$/);
 if(file){
  if(!read||req.headers.has('origin')&&req.headers.get('origin')!==url.origin||req.headers.get('sec-fetch-site')==='cross-site')return fail(403)
 }else if(req.headers.get('x-cmi-field')!=='1'||req.method!=='POST'&&req.method!=='PUT'||req.headers.get('origin')!==url.origin)return fail(403);
 if(cmd==='pair'&&req.method==='POST'){
  const code=String((await readBody(req,200)).code||'').replace(/[-\s]/g,'').toLowerCase();
  if(!/^[a-f0-9]{24}$/.test(code))return fail(422);
  const token=rnd()+rnd(),scope=await auth.redeem(await digest(code),await digest(token));
  return scope?json({scope},200,cookies(token)):fail(401)
 }
 const m=(req.headers.get('cookie')||'').match(/(?:^|;\s*)__Host-cmi_field=([a-f0-9]{64})(?:;|$)/);
 if(!m)return fail(401);
 const hash=await digest(m[1]),scope=await auth.auth(hash);if(!scope)return fail(401);
 const book=library(env,'shelf/'+scope),rec=id=>env.TAPES.getByName(scope+'/'+id);
 if(file?.[2]==='clip')return rec(file[1]).clip(Number(url.searchParams.get('from')),Number(url.searchParams.get('to')),req.method==='HEAD');
 if(file)return rec(file[1]).file(req.headers.get('range'),url.searchParams.has('download'),req.method==='HEAD');
 if(cmd==='me')return json({scope});
 if(cmd==='logout'){await auth.logout(hash);return json({ok:true},200,cookies('',0))}
 if(cmd==='list'){const b=await readBody(req,128);return json(await book.list(Number.isSafeInteger(b.before)?b.before:Date.now()+60000))}
 if(cmd==='start'&&req.method==='POST'){
  const o=await readBody(req,2048);
  if(!['talk','dojo'].includes(o.key)||o.consent!==true||!['中文','English','ไทย','自动识别'].includes(o.lang))return fail(422);
  if(o.audience!==url.hostname||!['public','archive'].includes(o.visibility))return fail(422);
  const show={};
  for(const [key,limit] of Object.entries({title:60,host:36,desc:145,lang:16})){
   const value=o[key];
   if(typeof value!=='string'||!value.trim()||value.length>limit||/[\x00-\x1f]/.test(value))return fail(422);
   show[key]=value.trim();
  }
  if(o.visibility==='archive'){
   const id=rnd();
   return json(await rec(id).begin({scope,id,key:o.key,show,archiveOnly:true}),201);
  }
  const stub=channel(env,scope,o.key);
  const resp=await stub.fetch('https://internal/start',{method:'POST',body:JSON.stringify({...show,consent:true})});
  if(!resp.ok)return fail(resp.status);
  const {id}=await resp.json();
  try{return json(await rec(id).begin({scope,id,key:o.key,show}),201)}
  catch{await stub.fetch('https://internal/'+id+'/cut',{method:'POST'});return fail(503)}
 }
 const route=cmd.match(/^([a-f0-9]{32})\/(info|finish|mute|cut|mark|edit|retry|part\/(?:0|[1-9]\d{0,3}))$/);
 if(!route)return fail(404);
 const [,id,op]=route,session=rec(id);
 if(op.startsWith('part/')){
  if(req.method!=='PUT'||req.headers.get('content-type')!=='audio/aac')return fail(415);
  const result=await session.ingest(Number(op.slice(5)),await readBody(req,65536,true),req.headers.get('x-final-piece')==='1',req.headers.get('x-archive-only')==='1');
  return json(result,result.error||200)
 }
 if(req.method!=='POST')return fail(405);
 if(op==='info'){const v=await session.info();return v?json(v):fail(404)}
 if(op==='mute')return await session.mute()?json({ok:true}):fail(404);
 if(op==='mark')return await session.mark(await readBody(req,1400))?json({ok:true}):fail(422);
 if(op==='edit'){const status=await session.edit(await readBody(req,300000));return status===200?json({ok:true}):fail(status)}
 if(op==='retry')return await session.retry()?json({ok:true}):fail(409);
 const result=await session.close(op);return result?json(result):fail(404)
}
