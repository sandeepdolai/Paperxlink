// Run only against the disposable Supabase stack used by CI.
import {execFileSync} from 'node:child_process';
import {randomBytes,createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import service from '../domains/service.js';

const cfg=JSON.parse(execFileSync('supabase',['status','-o','json'],{encoding:'utf8'}));
const origin=new URL(cfg.API_URL);
assert.ok(['127.0.0.1','localhost'].includes(origin.hostname));
const env={DB_URL:origin.origin,PUBLIC_KEY:cfg.ANON_KEY,DOMAIN_KEY:randomBytes(32).toString('hex'),ACCOUNT:'local',PAGES_TOKEN:'test-only'};
const digest=createHash('sha256').update(env.DOMAIN_KEY).digest('hex');
const sql=statement=>execFileSync('docker',['exec','-i','supabase_db_paperstish','psql','-U','postgres','-d','postgres','-v','ON_ERROR_STOP=1'],{input:statement});
sql("insert into paperstish_private.domain_service_key(digest) values(decode('"+digest+"','hex'));");
const real=globalThis.fetch;
async function api(path,data,key=env.PUBLIC_KEY,jwt=key){
 const r=await real(env.DB_URL+path,{method:'POST',redirect:'error',headers:{apikey:key,Authorization:'Bearer '+jwt,'Content-Type':'application/json'},body:JSON.stringify(data)});
 assert.ok(r.ok,path+' returned '+r.status);
 return r.json();
}
async function newUser(){
 const credentials={email:'domain-'+randomBytes(8).toString('hex')+'@example.com',password:randomBytes(24).toString('hex')};
 await api('/auth/v1/admin/users',{...credentials,email_confirm:true},cfg.SERVICE_ROLE_KEY);
 const session=await api('/auth/v1/token?grant_type=password',credentials);
 assert.ok(session.access_token);
 return session.access_token;
}
let firstRevision;
const [a,b]=await Promise.all([newUser(),newUser()]);
const host='www.creator.example.org';
let txt=null,remote=null,created=0;
globalThis.fetch=async(url,init)=>{
 const u=new URL(url);
 if(u.origin===origin.origin)return real(url,init);
 if(u.hostname==='cloudflare-dns.com'){
  assert.equal(u.searchParams.get('name'),'_paperstish.'+host);
  return Response.json({Status:0,Answer:txt?[{name:'_paperstish.'+host+'.',type:16,data:JSON.stringify(txt)}]:[]});
 }
 assert.equal(u.hostname,'api.cloudflare.com');
 if(init.method==='POST'){assert.equal(JSON.parse(init.body).name,host);created++;remote={name:host,status:'pending'}}
 if(init.method==='DELETE'){remote=null;return Response.json({success:true,result:null})}
 return Response.json({success:!!remote,result:remote},{status:remote?200:404});
};
const rpc=(name,args,jwt)=>api('/rest/v1/rpc/'+name,args,env.PUBLIC_KEY,jwt);
// Use the same two disposable dashboard accounts to test the billing RPC.
const owner=JSON.parse(Buffer.from(a.split('.')[1],'base64url')).sub;
assert.match(owner,/^[0-9a-f-]{36}$/i);
const billing='billing_overview';
assert.equal((await rpc(billing,{},a)).plan,'Free');
sql(`insert into paperstish_private.account_subscription(owner_id,plan,status,period_end)
 values ('${owner}','Plus','active',now()+interval '1 month');
 insert into paperstish_private.account_payment values ('ci-payment','${owner}',now(),65000,'paid');`);
const paid=await rpc(billing,{},a);
assert.equal(paid.plan,'Plus');
assert.equal(paid.payments[0].amount_paise,65000);
const otherBilling=await rpc(billing,{},b);
assert.equal(otherBilling.plan,'Free');
assert.deepEqual(otherBilling.payments,[]);
await assert.rejects(rpc(billing,{},env.PUBLIC_KEY),/returned (401|403|404)/);
sql(`update paperstish_private.account_subscription set period_end=now()-interval '1 hour' where owner_id='${owner}'`);
assert.equal((await rpc(billing,{},a)).plan,null);
sql(`update paperstish_private.account_subscription set status='ending' where owner_id='${owner}'`);
assert.equal((await rpc(billing,{},a)).plan,'Free');

async function command(token,action,args={},expected=200){
 const res=await service.fetch(new Request('https://paperstish.online/api/domains',{method:'POST',headers:{Origin:'https://paperstish.online',Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({action,...args})}),env);
 const data=await res.json();
 assert.equal(res.status,expected,action+' returned '+res.status+' '+(data.error||''));
 return data.domain;
}
const lookup=()=>rpc('resolve_custom_domain',{p_host:host});
await command(a,'start',{hostname:host},422);
for(const [token,username] of [[a,'owner-test'],[b,'other-test']]){
 const rev=await rpc('save_profile_draft',{p_expected_revision:0,p_document:{schema:1,dashboard:{username,links:[]},editor:{links:[]}}},token);
 if(token===a)firstRevision=rev;
 await rpc('publish_profile',{p_profile_id:null,p_expected_revision:rev,p_snapshot:{markup:'<main>QA</main>',title:'QA',css:'',font:'',noindex:true}},token);
}
const row=await command(a,'start',{hostname:host});
const id=row.id;
assert.equal(row.state,'pending');
assert.equal((await command(a,'status')).id,id);
assert.equal(await command(b,'status'),null);
assert.equal(await lookup(),null);
txt='paperstish=incorrect';
assert.equal((await command(a,'check',{id})).reason,'txt');
assert.equal(created,0);
await command(a,'check',{id},429);
const advance=()=>sql("update paperstish_private.custom_domains set checked_at=now()-interval '20 seconds';");
advance();
txt=row.txtValue;
assert.equal((await command(a,'check',{id})).state,'reserved');
assert.equal(created,1);
assert.equal(await lookup(),null);
remote.status='active';
advance();
assert.equal((await command(a,'check',{id})).state,'connected');
assert.equal((await lookup()).username,'owner-test');
const other=await command(b,'start',{hostname:host});
await command(b,'disconnect',{id},409);
txt=other.txtValue;
await command(b,'check',{id:other.id},409);
assert.equal((await lookup()).username,'owner-test');
await command(b,'disconnect',{id:other.id});
await rpc('unpublish_profile',{p_profile_id:null},a);
assert.equal(await lookup(),null);
await command(a,'disconnect',{id});
assert.equal(await command(a,'status'),null);
assert.equal(remote,null);
console.log('PASS: two authenticated users, publish gate, TXT check, throttling, TLS gate, isolated claims, unpublish, disconnect.');

// Same signed-in user and database, with a simulated customer HTTPS reverse proxy.
await rpc('publish_profile',{p_profile_id:null,p_expected_revision:firstRevision,p_snapshot:{markup:'<main>QA</main>',title:'QA',css:'',font:'',noindex:true}},a);
const apex='creator.org';
const root=await command(a,'start',{root:true,hostname:apex});
assert.equal(root.delivery,'rewrite');
assert.equal(root.txtName,'_paperstish.creator.org');
const rootVisit=()=>service.fetch(new Request(root.target),env);
assert.equal((await rootVisit()).status,404);
let rewrite=false;
globalThis.fetch=async(url,init)=>{
 const u=new URL(url);
 if(u.origin===origin.origin)return real(url,init);
 if(u.hostname==='cloudflare-dns.com'){
  assert.equal(u.searchParams.get('name'),root.txtName);
  return Response.json({Status:0,Answer:[{name:root.txtName+'.',type:16,data:JSON.stringify(root.txtValue)}]});
 }
 if(u.hostname===apex){
  if(!rewrite)return Response.redirect('https://www.creator.org/');
  return service.fetch(new Request(root.target+u.search),env);
 }
 assert.equal(url,'https://paperstish.online/owner-test');
 return new Response('Root test',{headers:{'Content-Type':'text/html','Content-Security-Policy':"sandbox; script-src 'none'"}});
};
assert.equal((await command(a,'check',{id:root.id})).state,'reserved');
assert.equal((await rootVisit()).status,404);
// A caller with no connection receives an empty result. The owner's row is unchanged.
assert.equal(await command(b,'disconnect',{id:root.id}),null);
assert.equal((await command(a,'status')).state,'reserved');
const secondRoot=await command(b,'start',{root:true,hostname:apex});
await command(b,'disconnect',{id:root.id},409);
assert.equal((await command(a,'status')).id,root.id);
await command(b,'disconnect',{id:secondRoot.id});
rewrite=true;
advance();
assert.equal((await command(a,'check',{id:root.id})).state,'connected');
assert.equal(await (await rootVisit()).text(),'Root test');
await rpc('unpublish_profile',{p_profile_id:null},a);
assert.equal((await rootVisit()).status,404);
await command(a,'disconnect',{id:root.id});
assert.equal((await rootVisit()).status,404);
console.log('PASS: root verification, redirect rejection, ownership, rewrite, unpublish and disconnect.');
