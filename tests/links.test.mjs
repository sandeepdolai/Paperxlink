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

import {clockRule,visitorClock} from '../domains/gateway.js';
test('one instant follows the calendar and local time in every visitor region',()=>{
 const now=Date.parse('2026-12-15T03:30:00Z');
 for(const [zone,time] of [
  ['Asia/Kolkata','15T09:00'],['Asia/Kathmandu','15T09:15'],
  ['America/New_York','14T22:30'],['Pacific/Kiritimati','15T17:30'],
  ['Pacific/Pago_Pago','14T16:30'],['Australia/Adelaide','15T14:00'],
  ['Etc/GMT+12','14T15:30'],['UTC','15T03:30'],['invalid','15T03:30']
 ])assert.equal(visitorClock(zone,now),Date.parse('2026-12-'+time+':00Z'),zone);
 assert.equal(visitorClock(null,now),now);
 for(const zone of Intl.supportedValuesOf('timeZone'))assert.ok(Number.isFinite(visitorClock(zone,now)));
});
test('spring and autumn clock changes are evaluated in the visitor region',()=>{
 const check=(at,want)=>assert.equal(visitorClock('America/New_York',Date.parse(at+'Z')),Date.parse(want+'Z'));
 check('2026-03-08T06:59','2026-03-08T01:59');
 check('2026-03-08T07:00','2026-03-08T03:00');
 check('2026-11-01T05:59','2026-11-01T01:59');
 check('2026-11-01T06:00','2026-11-01T01:00');
});
test('the edge omits link HTML before the local opening and at the local closing',()=>{
 function row(at,marker='ps-clock-100-200'){
  let attrs={class:'stg '+marker,style:'width: 80%; display: none !important;'};
  clockRule(at).element({getAttribute:k=>attrs[k],setAttribute:(k,v)=>attrs[k]=v,remove:()=>attrs=null});
  return attrs;
 }
 assert.deepEqual(row(100),{class:'stg',style:'width: 80%'});
 assert.equal(row(99),null);
 assert.equal(row(200),null);
 assert.equal(row(120,'ps-clock-X'),null);
});
