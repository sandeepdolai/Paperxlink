import test from 'node:test';
import assert from 'node:assert/strict';
import {createB2,hashBytes,storageSmokeTest,StorageError,MAX_MEDIA_BYTES} from '../workers/b2-storage.js';
const env={B2_KEY_ID:'test-id',B2_APPLICATION_KEY:'test-secret',B2_BUCKET:'paperstish-media',B2_ENDPOINT:'s3.us-west-004.backblazeb2.com'};
function fake({scope=true,corrupt=false,missingPermission=false,unsafeUpload=false}={}){
 let stored=null,removed=false;const calls=[];
 const json=x=>Response.json(x);
 const fetcher=async(url,o)=>{
  const u=new URL(url);calls.push({url:u.pathname,method:o.method,headers:o.headers});
  if(u.pathname.endsWith('b2_authorize_account'))return json({authorizationToken:'session',apiInfo:{storageApi:{apiUrl:'https://api001.backblazeb2.com',downloadUrl:'https://f001.backblazeb2.com',allowed:{buckets:scope?[{id:'bucket-id',name:'paperstish-media'}]:null,capabilities:['readFiles','writeFiles','listFiles',...(missingPermission?[]:['deleteFiles'])],namePrefix:null}}}});
  assert.equal(o.redirect,'error');
  if(u.pathname.endsWith('b2_get_upload_url'))return json({bucketId:'bucket-id',uploadUrl:unsafeUpload?'https://attacker.invalid/b2api/v4/b2_upload_file/x':'https://pod-001.backblazeb2.com/b2api/v4/b2_upload_file/x',authorizationToken:'upload'});
  if(u.pathname.includes('/b2_upload_file/')){
   assert.equal(o.headers.Authorization,'upload');assert.equal(o.headers['X-Bz-Content-Sha1'],await hashBytes(o.body,'SHA-1'));
   stored={fileName:decodeURIComponent(o.headers['X-Bz-File-Name']),fileId:'test-version',bucketId:'bucket-id',contentSha1:o.headers['X-Bz-Content-Sha1'],contentLength:o.body.length,body:o.body};
   return json({...stored,body:undefined});
  }
  if(u.pathname.endsWith('b2_download_file_by_id')){
   assert.equal(u.searchParams.get('fileId'),stored.fileId);assert.equal(o.headers.Authorization,'session');
   const body=stored.body.slice();if(corrupt)body[0]^=1;
   return new Response(body,{headers:{'X-Bz-File-Id':stored.fileId,'X-Bz-File-Name':encodeURIComponent(stored.fileName),'Content-Length':String(body.length)}});
  }
  if(u.pathname.endsWith('b2_delete_file_version')){const b=JSON.parse(o.body);assert.equal(b.fileName,stored.fileName);assert.equal(b.fileId,stored.fileId);removed=true;return json(b)}
  if(u.pathname.endsWith('b2_list_file_versions'))return json({files:removed?[]:[stored],nextFileName:null});
  throw Error('Unexpected request');
 };
 return {store:createB2(env,fetcher),calls,get removed(){return removed}};
}
test('authorizes a single bucket, uploads, verifies exact bytes, deletes exact version and verifies cleanup',async()=>{
 const f=fake();assert.deepEqual(await storageSmokeTest(f.store),{authorization:true,upload:true,download:true,deletion:true});assert.ok(f.removed);assert.equal(f.calls.filter(c=>c.url.endsWith('b2_authorize_account')).length,1);
});
test('rejects overbroad or incomplete application keys',async()=>{for(const options of [{scope:false},{missingPermission:true}])await assert.rejects(fake(options).store.authorize(),e=>e instanceof StorageError&&e.status===403)});
test('rejects untrusted upload origins without forwarding upload token',async()=>{const f=fake({unsafeUpload:true});await assert.rejects(f.store.upload('published/a/file.png',new Uint8Array([1]),'image/png'),/endpoint/);assert.equal(f.calls.length,2)});
test('verifies digest and cleans up exact test version after corrupt download',async()=>{const f=fake({corrupt:true});await assert.rejects(storageSmokeTest(f.store),/download integrity/);assert.ok(f.removed)});
test('rejects traversal, oversize and unsafe content before network access',async()=>{const f=fake();for(const [name,bytes,type] of [['published/../file.png',new Uint8Array([1]),'image/png'],['published/a/file.html',new Uint8Array([1]),'text/html'],['published/a/file.png',new Uint8Array(MAX_MEDIA_BYTES+1),'image/png']])await assert.rejects(f.store.upload(name,bytes,type));assert.equal(f.calls.length,0)});
