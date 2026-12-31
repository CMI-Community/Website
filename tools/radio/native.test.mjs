import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {setTimeout as delay} from 'node:timers/promises';
import {fileURLToPath} from 'node:url';
import {test} from 'node:test';
import {build} from 'esbuild';
import {Miniflare} from 'miniflare';

test('native publishing, public listeners and the legacy encoder share the right channel',async t=>{
  const origin='https://cmi.community';
  const secret=randomBytes(32).toString('hex');
  const admin={authorization:'Bearer '+secret};
  const compiled=await build({entryPoints:[fileURLToPath(new URL('index.mjs',import.meta.url))],format:'esm',bundle:true,external:['cloudflare:workers'],loader:{'.txt':'text'},write:false});
  const mf=new Miniflare({modules:true,script:compiled.outputFiles[0].text,compatibilityDate:'2026-08-01',bindings:{STUDIO_KEY:secret},durableObjects:{
    CHANNEL:{className:'RadioChannel',useSQLite:true},LIBRARY:{className:'RadioLibrary',useSQLite:true},TAPES:{className:'FieldRecording',useSQLite:true}
  }});
  t.after(()=>mf.dispose());
  const get=(path,headers={})=>mf.dispatchFetch(origin+path,{headers});
  const field=(cmd,body,headers)=>mf.dispatchFetch(origin+'/radio/studio/api/'+cmd,{method:'POST',headers:{'content-type':'application/json',...headers},body:JSON.stringify(body)});
  const standard={origin,'x-cmi-field':'1'};
  async function enroll(scope){
    const invite=await field('invite',{scope},admin);
    const pair=await field('pair',{code:(await invite.json()).code},standard);
    assert.equal(pair.status,200);
    return {...standard,cookie:pair.headers.get('set-cookie').split(';')[0]};
  }
  const owner=await enroll('owner');
  const qa=await enroll('qa');
  const show={key:'dojo',title:'线路测试',host:'CMI',desc:'线路检查',lang:'中文',consent:true,visibility:'public',audience:'cmi.community'};
  async function start(headers,changes={}){
    const r=await field('start',{...show,...changes},headers);
    assert.equal(r.status,201);
    return (await r.json()).id;
  }
  assert.equal((await field('start',show,standard)).status,401);
  assert.equal((await field('start',{...show,audience:'staging.cmi.community'},owner)).status,422);
  assert.equal((await field('start',{...show,visibility:undefined},owner)).status,422);
  const ownerID=await start(owner);
  const qaID=await start(qa);
  const backup=await start(owner,{visibility:'archive'});
  const legacy=await mf.dispatchFetch(origin+'/radio/push/dojo/start',{method:'POST',headers:{...admin,'content-type':'application/json'},body:JSON.stringify(show)});
  assert.equal(legacy.status,409);
  const now=async (headers={})=>(await (await get('/radio/now',headers)).json()).find(c=>c.key==='dojo');
  assert.equal((await now()).state,'buffering');
  assert.equal((await field(qaID+'/info',{},owner)).status,404);

  // Valid ADTS headers suffice to exercise the ingest and public transport contract.
  const part=n=>Buffer.concat(Array(188-n%2).fill(Buffer.from([0xff,0xf1,0x4c,0x40,0x01,0x1f,0xfc,0])));
  for(let n=0;n<3;n++){
    if(n)await delay(4000);
    for(const [id,auth] of [[ownerID,owner],[qaID,qa]]){
      const r=await mf.dispatchFetch(origin+'/radio/studio/api/'+id+'/part/'+n,{method:'PUT',headers:{...auth,'content-type':'audio/aac'},body:part(n)});
      assert.equal(r.status,200);
      assert.deepEqual(await r.json(),{next:n+1,live:true});
    }
  }
  assert.equal((await now()).id,ownerID);
  assert.equal((await now({...admin,'x-cmi-rehearsal':'1'})).id,qaID);
  const privatePart=await mf.dispatchFetch(origin+'/radio/studio/api/'+backup+'/part/0',{method:'PUT',headers:{...owner,'content-type':'audio/aac'},body:part(0)});
  assert.deepEqual(await privatePart.json(),{next:1,live:false});
  assert.equal((await field(backup+'/mute',{},owner)).status,200);
  assert.equal((await field(backup+'/finish',{},owner)).status,200);
  assert.equal((await now()).id,ownerID);
  assert.equal((await get('/radio/live/dojo/'+backup+'/index.m3u8')).status,410);
  assert.equal((await get('/radio/studio/api/'+backup+'/audio.m4a',owner)).status,200);
  const publicURL='/radio/live/dojo/'+ownerID+'/';
  assert.match(await (await get(publicURL+'index.m3u8')).text(),/2\.aac/);
  assert.equal((await get(publicURL+'2.aac')).status,200);
  assert.equal((await get('/radio/live/dojo/'+qaID+'/index.m3u8')).status,410);
  assert.equal((await field(qaID+'/cut',{},qa)).status,200);
  assert.equal((await now()).id,ownerID);
  assert.equal((await field(ownerID+'/finish',{},owner)).status,200);
  assert.equal((await now()).state,'offline');
  assert.equal((await get('/radio/studio/api/'+ownerID+'/audio.m4a')).status,401);
  assert.equal((await get('/radio/studio/api/'+ownerID+'/audio.m4a',owner)).status,200);
});
