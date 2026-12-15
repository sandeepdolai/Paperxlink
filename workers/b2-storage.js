// B2 native API v4. No credentials, tokens, or provider responses leave the Worker.
const AUTH='https://api.backblazeb2.com/b2api/v4/b2_authorize_account';
export const MAX_MEDIA_BYTES=10*1024*1024;
const required=['readFiles','writeFiles','deleteFiles','listFiles'];
const allowedName=/^(?:published|diagnostics)\/[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_.-]+)+$/;
const mimeTypes=new Set(['image/jpeg','image/png','image/webp','image/gif','font/ttf','font/otf','font/woff','font/woff2','application/octet-stream']);
export class StorageError extends Error{
 constructor(operation,status=503){super('Storage operation failed: '+operation);this.name='StorageError';this.operation=operation;this.status=status}
}
function endpoint(raw){
 let u;try{u=new URL(raw)}catch{throw new StorageError('endpoint')}
 if(u.protocol!=='https:'||!u.hostname.endsWith('.backblazeb2.com')||u.username||u.password||u.port||u.search||u.hash)throw new StorageError('endpoint');
 return u;
}
function base(raw){const u=endpoint(raw);if(u.pathname!=='/')throw new StorageError('endpoint');return u.origin}
function validName(name){
 if(typeof name!=='string'||name.length>500||!allowedName.test(name)||name.split('/').some(s=>s==='.'||s==='..'))throw new StorageError('object name',400);
 return name;
}
const hex=b=>Array.from(new Uint8Array(b),v=>v.toString(16).padStart(2,'0')).join('');
export async function hashBytes(bytes,algorithm='SHA-256'){return hex(await crypto.subtle.digest(algorithm,bytes))}
export function createB2(env,fetcher=fetch){
 let authPromise;
 async function request(url,options,operation){
  let r;try{r=await fetcher(url,{...options,redirect:'error',signal:AbortSignal.timeout(15000)})}catch{throw new StorageError(operation)}
  if(!r.ok)throw new StorageError(operation,r.status);
  return r;
 }
 async function json(url,options,operation){
  const r=await request(url,options,operation);try{return await r.json()}catch{throw new StorageError(operation)}
 }
 async function authorize(){
  if(!env.B2_KEY_ID||!env.B2_APPLICATION_KEY||!env.B2_BUCKET||!env.B2_ENDPOINT)throw new StorageError('configuration');
  const s3=new URL(/^https:\/\//.test(env.B2_ENDPOINT)?env.B2_ENDPOINT:'https://'+env.B2_ENDPOINT);
  if(!/^s3\.[a-z0-9-]+\.backblazeb2\.com$/.test(s3.hostname)||s3.protocol!=='https:'||s3.username||s3.password||s3.port||s3.search||s3.hash||s3.pathname!=='/')throw new StorageError('configuration');
  if(!/^[a-zA-Z0-9-]{6,50}$/.test(env.B2_BUCKET))throw new StorageError('configuration');
  const data=await json(AUTH,{method:'GET',headers:{Authorization:'Basic '+btoa(env.B2_KEY_ID+':'+env.B2_APPLICATION_KEY)}},'authorize');
  const api=data.apiInfo?.storageApi, allowed=api?.allowed;
  const buckets=allowed?.buckets;
  // Deliberately reject master/all-bucket keys and keys with an unknown scope.
  const bucket=Array.isArray(buckets)&&buckets.length===1&&buckets[0].name===env.B2_BUCKET?buckets[0]:null;
  if(!bucket?.id||typeof data.authorizationToken!=='string'||!required.every(c=>allowed.capabilities?.includes(c)))throw new StorageError('bucket permissions',403);
  if(allowed.namePrefix)throw new StorageError('unsupported key prefix',403);
  return {token:data.authorizationToken,bucketId:bucket.id,api:base(api.apiUrl),download:base(api.downloadUrl)};
 }
 function session(){return authPromise??=(authorize().catch(e=>{authPromise=undefined;throw e}))}
 async function call(name,body){
  const a=await session();
  return json(a.api+'/b2api/v4/'+name,{method:'POST',headers:{Authorization:a.token,'Content-Type':'application/json'},body:JSON.stringify(body)},name);
 }
 async function upload(name,bytes,type){
  validName(name);
  if(!(bytes instanceof Uint8Array)||!bytes.length||bytes.length>MAX_MEDIA_BYTES||!mimeTypes.has(type))throw new StorageError('upload validation',400);
  const a=await session(),sha1=await hashBytes(bytes,'SHA-1');
  const url=await call('b2_get_upload_url',{bucketId:a.bucketId});
  const target=endpoint(url.uploadUrl);
  if(!target.pathname.startsWith('/b2api/v4/b2_upload_file/')||typeof url.authorizationToken!=='string'||url.bucketId!==a.bucketId)throw new StorageError('upload URL');
  const uploaded=await json(target.href,{method:'POST',headers:{Authorization:url.authorizationToken,'X-Bz-File-Name':encodeURIComponent(name),'X-Bz-Content-Sha1':sha1,'Content-Type':type,'Content-Length':String(bytes.length)},body:bytes},'upload');
  if(uploaded.fileName!==name||uploaded.bucketId!==a.bucketId||uploaded.contentSha1!==sha1||uploaded.contentLength!==bytes.length||typeof uploaded.fileId!=='string')throw new StorageError('upload integrity');
  return {name,id:uploaded.fileId,bytes:bytes.length,type,sha256:await hashBytes(bytes)};
 }
 async function download(ref){
  validName(ref.name);
  if(typeof ref.id!=='string'||!ref.id||!Number.isSafeInteger(ref.bytes)||ref.bytes<1||ref.bytes>MAX_MEDIA_BYTES||!mimeTypes.has(ref.type)||!/^[a-f0-9]{64}$/.test(ref.sha256))throw new StorageError('download validation',400);
  const a=await session(),u=new URL(a.download+'/b2api/v4/b2_download_file_by_id');u.searchParams.set('fileId',ref.id);
  const response=await request(u.href,{method:'GET',headers:{Authorization:a.token}},'download');
  if(response.headers.get('X-Bz-File-Id')!==ref.id||decodeURIComponent(response.headers.get('X-Bz-File-Name')||'')!==ref.name||Number(response.headers.get('Content-Length'))!==ref.bytes)throw new StorageError('download metadata');
  const bytes=new Uint8Array(await response.arrayBuffer());
  if(bytes.length!==ref.bytes||await hashBytes(bytes)!==ref.sha256)throw new StorageError('download integrity');
  return bytes;
 }
 async function remove(ref){
  validName(ref.name);
  if(typeof ref.id!=='string'||!ref.id)throw new StorageError('delete validation',400);
  const result=await call('b2_delete_file_version',{fileName:ref.name,fileId:ref.id});
  if(result.fileName!==ref.name||result.fileId!==ref.id)throw new StorageError('delete verification');
 }
 async function versions(prefix,cursor={}){
  if(typeof prefix!=='string'||!prefix.startsWith('published/')&&!prefix.startsWith('diagnostics/')||prefix.length>500)throw new StorageError('list validation',400);
  const a=await session(),r=await call('b2_list_file_versions',{bucketId:a.bucketId,prefix,maxFileCount:100,...(cursor.startFileName?{startFileName:cursor.startFileName,startFileId:cursor.startFileId}: {})});
  if(!Array.isArray(r.files)||r.files.some(f=>!f.fileName?.startsWith(prefix)))throw new StorageError('list response');
  return {files:r.files.map(f=>({name:f.fileName,id:f.fileId,bytes:f.contentLength,uploadedAt:f.uploadTimestamp,action:f.action})),next:r.nextFileName?{startFileName:r.nextFileName,startFileId:r.nextFileId}:null};
 }
 return Object.freeze({authorize:async()=>{await session();return true},upload,download,remove,versions});
}
export async function storageSmokeTest(store){
 const name='diagnostics/connection/'+crypto.randomUUID()+'.bin',bytes=new TextEncoder().encode('PaperStish B2 connection test');
 let ref;const checks={authorization:false,upload:false,download:false,deletion:false};
 try{
  await store.authorize();checks.authorization=true;
  ref=await store.upload(name,bytes,'application/octet-stream');checks.upload=true;
  const got=await store.download(ref);checks.download=await hashBytes(got)===await hashBytes(bytes);
  if(!checks.download)throw new StorageError('smoke integrity');
 }finally{
  if(ref){await store.remove(ref);const remaining=await store.versions(name);checks.deletion=!remaining.files.some(f=>f.id===ref.id);if(!checks.deletion)throw new StorageError('smoke cleanup')}
 }
 return checks;
}
