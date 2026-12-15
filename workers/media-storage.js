// Server-side provider-independent media storage. Provider identifiers and
// credentials never appear in public profile URLs. The catalog is the authority.
import {hashBytes,MAX_MEDIA_BYTES,createB2} from './b2-storage.js';
const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const TYPES=Object.freeze({'image/jpeg':'jpg','image/png':'png','image/gif':'gif','image/webp':'webp','font/ttf':'ttf','font/otf':'otf','font/woff':'woff','font/woff2':'woff2'});
const PROVIDERS=new Set(['supabase','backblaze']);
const validHash=h=>typeof h==='string'&&/^[a-f0-9]{64}$/.test(h);
const validUUID=v=>typeof v==='string'&&UUID.test(v);
const equal=(a,b)=>a.provider===b.provider&&a.name===b.name&&a.id===b.id;
export function mediaPath(owner,assetId,version,type){
 if(!validUUID(owner)||!validUUID(assetId)||!validUUID(version)||!Object.hasOwn(TYPES,type))throw Error('Invalid media identity');
 return 'published/'+owner.toLowerCase()+'/'+assetId.toLowerCase()+'/'+version.toLowerCase()+'.'+TYPES[type];
}
export function publicMediaPath(assetId){
 if(!validUUID(assetId))throw Error('Invalid media identity');
 return '/api/media/'+assetId.toLowerCase();
}
function validateRecord(record){
 if(!record||!validUUID(record.id)||!validUUID(record.owner)||!Number.isSafeInteger(record.revision)||record.revision<1||!Number.isSafeInteger(record.bytes)||record.bytes<1||record.bytes>MAX_MEDIA_BYTES||!validHash(record.sha256)||!Object.hasOwn(TYPES,record.type))throw Error('Invalid media record');
 const p=record.location;
 if(!p||!PROVIDERS.has(p.provider)||!validUUID(p.version)||p.name!==mediaPath(record.owner,record.id,p.version,record.type)||typeof p.id!=='string'||!p.id||p.bytes!==record.bytes||p.sha256!==record.sha256||p.type!==record.type)throw Error('Invalid media location');
 return record;
}
async function verifiedBytes(bytes,record){
 if(!(bytes instanceof Uint8Array)||bytes.length!==record.bytes||await hashBytes(bytes)!==record.sha256)throw Error('Media integrity check failed');
 return bytes;
}
export function createMediaEngine({providers,catalog,writeProvider='supabase',enabled=['supabase'],uuid=()=>crypto.randomUUID()}){
 const active=new Set(enabled);
 function adapter(name){
  if(!active.has(name)||!PROVIDERS.has(name)||!providers[name])throw Error('Storage provider is not enabled');
  return providers[name];
 }
 // The catalog must implement atomic insert and compare-and-swap, scoped
 // to the authenticated owner. It must enforce quotas transactionally.
 async function create(owner,bytes,type){
  if(!validUUID(owner)||!Object.hasOwn(TYPES,type)||!(bytes instanceof Uint8Array)||bytes.length<1||bytes.length>MAX_MEDIA_BYTES)throw Error('Invalid media upload');
  const id=uuid(),version=uuid(),sha256=await hashBytes(bytes);
  const p=adapter(writeProvider),name=mediaPath(owner,id,version,type);
  const uploaded=await p.upload(name,bytes,type);
  const record=validateRecord({id,owner,revision:1,bytes:bytes.length,sha256,type,location:{...uploaded,provider:writeProvider,version}});
  await verifiedBytes(await p.download(record.location),record);
  // Never delete on an ambiguous catalog failure: a committed operation might
  // have lost its response. Reconciliation must consult authoritative state.
  await catalog.insert(record);
  return record;
 }
 async function read(owner,id){
  if(!validUUID(owner)||!validUUID(id))throw Error('Invalid media identity');
  const row=await catalog.get(owner,id);
  if(!row||row.owner!==owner||row.id!==id)throw Error('Media not found');
  validateRecord(row);
  return {record:row,bytes:await verifiedBytes(await adapter(row.location.provider).download(row.location),row)};
 }
 async function migrate(owner,id,destination){
  const {record:source,bytes}=await read(owner,id);
  if(source.location.provider===destination)return {record:source,changed:false};
  const target=adapter(destination),version=uuid();
  const name=mediaPath(owner,id,version,source.type);
  const uploaded=await target.upload(name,bytes,source.type);
  const next=validateRecord({...source,revision:source.revision+1,location:{...uploaded,provider:destination,version}});
  await verifiedBytes(await target.download(next.location),source);
  // The source remains readable through every failure. CAS must compare both
  // owner and revision, then update the location in one database transaction.
  const committed=await catalog.compareAndSwap(owner,id,source.revision,next);
  if(committed!==true)throw Error('Media changed during migration; original retained');
  return {record:next,changed:true,retainedSource:source.location};
 }
 // No cleanup API here: deletion requires a durable retirement queue and
 // reference checks, including published revisions and in-flight requests.
 return Object.freeze({create,read,migrate});
}
export function createBackblazeMediaAdapter(env,fetcher=fetch){
 const b2=createB2(env,fetcher);
 return Object.freeze({upload:b2.upload,download:b2.download});
}
export function createSupabaseMediaAdapter({url,apiKey,accessToken,bucket='published-media',fetcher=fetch}){
 const origin=new URL(url);
 if(origin.protocol!=='https:'||! /^[a-z0-9-]+\.supabase\.co$/.test(origin.hostname)||origin.href!==origin.origin+'/'||!apiKey||!accessToken||bucket!=='published-media')throw Error('Invalid Supabase media configuration');
 const safe=/^published\/[a-f0-9-]{36}\/[a-f0-9-]{36}\/[a-f0-9-]{36}\.(jpg|png|gif|webp|ttf|otf|woff|woff2)$/;
 function path(name,reading){
  if(!safe.test(name))throw Error('Invalid media object');
  return origin.origin+'/storage/v1/object/'+(reading?'authenticated/':'')+bucket+'/'+name;
 }
 async function request(name,reading,options={}){
  const r=await fetcher(path(name,reading),{...options,headers:{apikey:apiKey,Authorization:'Bearer '+accessToken,...options.headers},redirect:'error',cache:'no-store',signal:AbortSignal.timeout(15000)});
  if(!r.ok)throw Error('Supabase media request failed ('+r.status+')');
  return r;
 }
 return Object.freeze({
  async upload(name,bytes,type){
   if(!Object.hasOwn(TYPES,type)||!name.endsWith('.'+TYPES[type])||!(bytes instanceof Uint8Array)||bytes.length<1||bytes.length>MAX_MEDIA_BYTES)throw Error('Invalid media upload');
   await request(name,false,{method:'POST',headers:{'Content-Type':type,'x-upsert':'false','Cache-Control':'no-cache'},body:bytes});
   return {name,id:name,bytes:bytes.length,type,sha256:await hashBytes(bytes)};
  },
  async download(ref){
   if(ref.id!==ref.name||!Number.isSafeInteger(ref.bytes)||ref.bytes<1||ref.bytes>MAX_MEDIA_BYTES||!validHash(ref.sha256))throw Error('Invalid media reference');
   const r=await request(ref.name,true,{method:'GET'});
   const length=r.headers.get('Content-Length');
   if(length!==null&&Number(length)!==ref.bytes)throw Error('Media size mismatch');
   const reader=r.body?.getReader();if(!reader)throw Error('Media body unavailable');
   const bytes=new Uint8Array(ref.bytes);let offset=0;
   try{for(;;){const {done,value}=await reader.read();if(done)break;if(offset+value.length>bytes.length)throw Error('Media size mismatch');bytes.set(value,offset);offset+=value.length}}finally{await reader.cancel().catch(()=>{})}
   if(offset!==bytes.length||await hashBytes(bytes)!==ref.sha256)throw Error('Media integrity check failed');
   return bytes;
  }
 });
}
