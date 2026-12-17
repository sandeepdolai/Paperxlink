import test from 'node:test';
import assert from 'node:assert/strict';
import gateway from '../domains/gateway.js';
import api,{validHost,proof} from '../domains/service.js';

test('registration accepts subdomains and rejects unsafe or bare names',()=>{
 for(const name of ['www.example.org','links.site.co.uk']) assert.equal(validHost(name),true);
 for(const name of ['example.org','site.co.uk','evil.pages.dev','sub.paperstish.online','www.site.net/path','user@www.site.org','www..eg.com','www.127.0.0.1']) assert.equal(validHost(name),false);
});
test('dashboard rejects unauthenticated domain management',async()=>{
 const res=await api.fetch(new Request('https://paperstish.online/api/domains',{method:'POST'}),{});
 assert.equal(res.status,401);
});
test('ownership requires the correct TXT record at the exact hostname',async t=>{
 const row={hostname:'www.example.org',challenge:'unique'};
 let record={type:16,name:'_paperstish.www.example.org.',data:'"paperstish=unique"'};
 t.mock.method(globalThis,'fetch',async()=>Response.json({Status:0,Answer:[record]}));
 assert.equal(await proof(row),true);
 record.data='"paperstish=other"';
 assert.equal(await proof(row),false);
 record.data='"paperstish=unique"';record.name='_paperstish.example.org';
 assert.equal(await proof(row),false);
});
test('gateway serves only the current publication and strips cookies',async t=>{
 const env={DB_URL:'https://db.example',PUBLIC_KEY:'public'};
 const req=new Request('https://www.example.org/',{headers:{cookie:'private=1',authorization:'Bearer test'}});
 let row=null,swap=false;
 t.mock.method(globalThis,'fetch',async (url,init)=>{
  if(url.startsWith(env.DB_URL))return Response.json(row);
  assert.equal(url,'https://paperstish.online/creator');
  assert.equal(init.headers.has('authorization')||init.headers.has('cookie'),false);
  if(swap)row=null;
  return new Response('Public profile',{headers:{'Content-Type':'text/html','Set-Cookie':'x=private','Content-Security-Policy':"sandbox; script-src 'none'"}});
 });
 assert.equal((await gateway.fetch(req,env)).status,404);
 row={username:'creator',published_at:'today'};
 const result=await gateway.fetch(req,env);
 assert.equal(result.status,200);
 assert.equal(result.headers.get('set-cookie'),null);
 assert.equal(await result.text(),'Public profile');
 swap=true;
 assert.equal((await gateway.fetch(req,env)).status,409);
 assert.equal((await gateway.fetch(new Request('https://www.example.org/home'),env)).status,404);
});

test('root addresses require explicit rewrite mode and a valid external host',()=>{
 for(const h of ['example.org','example.co.uk','memorableday.in'])assert.equal(validHost(h,true),true);
 for(const h of ['www.example.org','co.uk','paperstish.online','api.paperstish.online','https://example.org','example.org:8080','127.0.0.1','example.org/path'])assert.equal(validHost(h,true),false);
});
test('root setup requires proof, a real rewrite and the same current publication',async t=>{
 const env={DB_URL:'https://db.example',PUBLIC_KEY:'public',DOMAIN_KEY:'test-key'};
 const id='321a0a00-0000-4000-8000-000000000001';
 const hostname='creator.org';
 const row={hostname,id,challenge:'unit',delivery:'rewrite',state:'pending',username:'creator'};
 const site='https://paperstish.online';
 const endpoint=site+'/api/domains/root/'+id;
 let txt=false,route='redirect',connected=false,removed=false,rendered=0;
 const call=async (action,data={})=>{
  const r=await api.fetch(new Request(site+'/api/domains',{method:'POST',headers:{'Content-Type':'application/json',Origin:site,Authorization:'Bearer example'},body:JSON.stringify({action,...data})}),env);
  assert.equal(r.status,200);return (await r.json()).domain;
 };
 t.mock.method(globalThis,'fetch',async (url,init)=>{
  const u=new URL(url);
  if(u.origin===env.DB_URL){
   const {p_action:act,p_id}=JSON.parse(init.body);
   if(act==='start_root')return Response.json(row);
   assert.equal(p_id,id);
   if(act==='root_lookup')return Response.json(removed||row.state==='pending'?null:{hostname,profile:connected?{username:'creator',published_at:'now'}:null});
   if(act==='reserve')row.state='reserved';
   if(act==='activate'){connected=true;row.state='connected'}
   if(act==='disconnect')row.state='removing';
   if(act==='remove'){removed=true;return Response.json(null)}
   return Response.json(row);
  }
  if(u.hostname==='cloudflare-dns.com')return Response.json({Status:0,Answer:txt?[{name:'_paperstish.creator.org.',type:16,data:'paperstish=unit'}]:[]});
  if(u.hostname===hostname){
   assert.ok(txt);assert.equal(init.redirect,'manual');assert.equal(u.protocol,'https:');
   if(route==='redirect')return Response.redirect('https://www.creator.org/');
   if(route==='stale')return new Response('',{headers:{'X-PaperStish-Route':id+'.old'}});
   return api.fetch(new Request(endpoint+u.search),env);
  }
  assert.equal(url,site+'/creator');
  assert.equal(init.headers.has('cookie')||init.headers.has('authorization'),false);
  rendered++;
  return new Response('Published profile',{headers:{'Content-Type':'text/html','Content-Security-Policy':"sandbox; script-src 'none'"}});
 });
 const visit=()=>api.fetch(new Request(endpoint,{headers:{cookie:'secret',authorization:'private'}}),env);
 assert.equal((await call('start',{hostname,root:true})).target,endpoint);
 assert.equal((await call('check',{id})).reason,'txt');
 assert.equal((await visit()).status,404);
 txt=true;
 assert.equal((await call('check',{id})).state,'reserved');
 route='stale';
 assert.equal((await call('check',{id})).state,'reserved');
 assert.equal((await visit()).status,404);
 route='rewrite';
 assert.equal((await call('check',{id})).state,'connected');
 assert.equal(await (await visit()).text(),'Published profile');
 assert.equal(rendered,1);
 await call('disconnect',{id});
 assert.equal((await visit()).status,404);
});
