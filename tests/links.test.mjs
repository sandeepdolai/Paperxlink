import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import worker,{integrateEditor} from '../workers/links.js';
const request=params=>worker.fetch(new Request('https://paperstish.online/api/link-info?'+params));
test('media lookups accept only provider IDs and bounded images from the matching CDN',async t=>{
 const got=[];
 let image='https://i.ytimg.com/vi/abcdefghijk/hqdefault.jpg';
 t.mock.method(globalThis,'fetch',async(url,options)=>{
  assert.equal(options.redirect,'manual');
  got.push(url);
  if(url===image)return new Response('example',{headers:{'content-type':'image/jpeg'}});
  return Response.json({title:'  Sample  ',thumbnail_url:image});
 });
 for(const args of ['provider=other','provider=youtube&id=example.com/','provider=vimeo&id=123','provider=spotify&kind=../x&id=1234567890123456789012']){
  assert.equal((await request(args)).status,400);
 }
 assert.equal(got.length,0);
 const youtube=await request('provider=youtube&id=abcdefghijk&url=https://example.com');
 assert.deepEqual(await youtube.json(),{title:'Sample',thumb:'data:image/jpeg;base64,ZXhhbXBsZQ=='});
 assert.equal(got.length,2);
 assert.ok(!got[0].includes('example.com'));
 image='https://i.vimeocdn.com.example.com/a.png';
 assert.equal((await (await request('provider=vimeo&id=1234567')).json()).thumb,'');
 assert.equal(got.length,3);
 image='https://i.scdn.co/image/test';
 assert.ok((await (await request('provider=spotify&kind=album&id=1234567890123456789012')).json()).thumb);
 assert.equal(got.length,5);
});
test('metadata failures still allow adding the URL',async t=>{
 t.mock.method(globalThis,'fetch',async()=>{throw Error('offline')});
 assert.deepEqual(await (await request('provider=youtube&id=abcdefghijk')).json(),{title:'',thumb:''});
});
test('publication hook is idempotent and guards against changing an unrelated build',()=>{
 const src=readFileSync('assets/js/profile-editor.js','utf8');
 const updated=integrateEditor(src);
 assert.notEqual(updated,src);
 assert.ok(integrateEditor(updated)===updated);
 assert.throws(()=>integrateEditor('something else'));
 new Function(updated);
});
