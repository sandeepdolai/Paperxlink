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
