import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import worker,{integrateEditor,createLinkClock} from '../workers/links.js';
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

test('09:00 is resolved in the specific creator zone, including midnight crossings',()=>{
 const clock=createLinkClock();
 const user={from:'2026-12-15T09:00'};
 for(const [tz,utc] of [
  ['Asia/Kolkata','15T03:30'],['Asia/Kathmandu','15T03:15'],['Asia/Tokyo','15T00:00'],
  ['America/New_York','15T14:00'],['Europe/London','15T09:00'],['Pacific/Kiritimati','14T19:00'],
  ['Australia/Adelaide','14T22:30'],['Pacific/Pago_Pago','15T20:00']
 ])assert.equal(clock.range({...user,psTimeZone:tz}).start,Date.parse('2026-12-'+utc+'Z'),tz);
 for(const psTimeZone of Intl.supportedValuesOf('timeZone')){
  const {start}=clock.range({...user,psTimeZone});
  const local=new Intl.DateTimeFormat('en-GB',{timeZone:psTimeZone,day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(start);
  assert.match(local,/15\/12.*09:00/,psTimeZone);
 }
});
test('start inclusive, end exclusive and persisted zone wins over the current device',()=>{
 const clock=createLinkClock(),x={from:'2027-07-09T09:00',to:'2027-07-09T10:00',psTimeZone:'America/New_York'};
 clock.pin(x);
 const {start,end}=clock.range(x);
 assert.equal(start,Date.parse('2027-07-09T13:00Z'));
 assert.equal(end,Date.parse('2027-07-09T14:00Z'));
 assert.equal(clock.status(x,start-1),'Scheduled');
 assert.equal(clock.status(x,start),'');
 assert.equal(clock.status(x,end-1),'');
 assert.equal(clock.status(x,end),'Expired');
 x.from=x.to='';
 clock.pin(x);
 assert.equal(x.psTimeZone,undefined);
});
test('daylight saving gaps are rejected and repeats use the earlier occurrence',()=>{
 const clock=createLinkClock(),from=value=>clock.range({from:value,psTimeZone:'America/New_York'});
 assert.throws(()=>from('2027-03-14T02:30'),/does not exist/);
 assert.equal(from('2027-11-07T01:30').start,Date.parse('2027-11-07T05:30Z'));
 assert.equal(from('2027-11-07T01:30').repeated,true);
 assert.throws(()=>from('2027-02-30T11:20'),/valid date/);
 assert.throws(()=>clock.range({from:'2027-01-01T01:00',psTimeZone:'invalid'}),/time zone/);
 assert.throws(()=>clock.range({from:'2027-01-01T01:00',to:'2027-01-01T00:00'}),/end must be after/);
});
