import test from 'node:test';
import assert from 'node:assert/strict';
import {createMediaEngine,createSupabaseMediaAdapter,mediaPath,publicMediaPath} from '../workers/media-storage.js';
const owner='11111111-1111-4111-8111-111111111111',other='22222222-2222-4222-8222-222222222222';
const data=new Uint8Array([1,2,3,4]),type='image/png';
import {hashBytes} from '../workers/b2-storage.js';
function fixture({conflict=false,corrupt=false}={}){
 const rows=new Map(),source=new Map(),target=new Map();
 function adapter(map,bad=false){return {async upload(name,bytes,type){map.set(name,bytes.slice());return {name,id:name,type,bytes:bytes.length,sha256:await hashBytes(bytes)}},async download(ref){const b=map.get(ref.name)?.slice();if(!b)throw Error('missing');if(bad)b[0]^=1;return b}}}
 const catalog={async insert(r){rows.set(r.id,structuredClone(r))},async get(o,id){return rows.get(id)?.owner===o?structuredClone(rows.get(id)):null},async compareAndSwap(o,id,rev,next){const row=rows.get(id);if(conflict||row?.owner!==o||row.revision!==rev)return false;rows.set(id,structuredClone(next));return true}};
 const providers={supabase:adapter(source),backblaze:adapter(target,corrupt)};
 return {source,target,rows,catalog,providers,engine:createMediaEngine({providers,catalog,enabled:['supabase','backblaze']})};
}
test('migration preserves public asset identity, verifies destination and keeps source',async()=>{
 const f=fixture(),row=await f.engine.create(owner,data,type),url=publicMediaPath(row.id);
 const result=await f.engine.migrate(owner,row.id,'backblaze');
 assert.equal(result.record.id,row.id);assert.equal(publicMediaPath(result.record.id),url);
 assert.equal(result.record.location.provider,'backblaze');assert.equal(result.record.revision,2);
 assert.ok(f.source.has(row.location.name));assert.deepEqual((await f.engine.read(owner,row.id)).bytes,data);
 assert.equal((await f.engine.migrate(owner,row.id,'backblaze')).changed,false);
});
test('failed verification and conflicting migration leave original pointer and bytes intact',async()=>{
 for(const opts of [{corrupt:true},{conflict:true}]){
  const f=fixture(opts),row=await f.engine.create(owner,data,type);
  await assert.rejects(f.engine.migrate(owner,row.id,'backblaze'));
  assert.equal(f.rows.get(row.id).location.provider,'supabase');assert.deepEqual((await f.engine.read(owner,row.id)).bytes,data);
 }
});
test('provider disabled by default and cross-account read denied',async()=>{
 const f=fixture(),engine=createMediaEngine({providers:f.providers,catalog:f.catalog});
 const row=await engine.create(owner,data,type);
 await assert.rejects(engine.read(other,row.id),/not found/);
 await assert.rejects(engine.migrate(owner,row.id,'backblaze'),/not enabled/);
 assert.equal(f.target.size,0);
 assert.throws(()=>mediaPath('../a',row.id,row.location.version,type));
});
test('Supabase adapter uses private immutable objects and verifies bytes',async()=>{
 const calls=[],hash=await hashBytes(data),name=mediaPath(owner,other,'33333333-3333-4333-8333-333333333333',type);
 const a=createSupabaseMediaAdapter({url:'https://fixture.supabase.co',apiKey:'fixture-public',accessToken:'fixture-session',fetcher:async(url,o)=>{calls.push({url,o});return o.method==='POST'?Response.json({}):new Response(data)}});
 const r=await a.upload(name,data,type);assert.equal(r.sha256,hash);assert.deepEqual(await a.download(r),data);
 assert.match(calls[1].url,/object\/authenticated\/published-media\/published\//);assert.equal(calls[0].o.headers['x-upsert'],'false');
 assert.equal(calls[0].o.redirect,'error');await assert.rejects(a.download({...r,sha256:'0'.repeat(64)}),/integrity/);
});
