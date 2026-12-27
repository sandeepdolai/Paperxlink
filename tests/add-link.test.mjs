import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import worker from '../workers/public-profile.js';
import '../assets/js/add-link.js';
const {parse,lookups,build}=globalThis.PaperStishAddLink;
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');

test('Add link accepts bare domains, full web URLs and email, preserving destinations',()=>{
 assert.equal(parse('  example.org/press-kit?ref=home#intro ').url,'https://example.org/press-kit?ref=home#intro');
 assert.equal(parse('http://www.example.org/press-kit?ref=home').title,'Press kit');
 assert.equal(parse('example.org/?token=private').title,'example.org');
 assert.equal(parse('example.org:8443/shop').url,'https://example.org:8443/shop');
 assert.equal(parse('hello+press@example.org').url,'mailto:hello+press@example.org');
 assert.equal(parse('mailto:info@example.org').type,'email');
 assert.deepEqual(lookups(parse('hi@example.org')),[]);
});

test('Add link rejects invalid and credential-bearing addresses',()=>{
 for(const value of ['','  ','example','not a link','//example.org','javascript:alert(1)','javascript://example.org',
  'https://user:pass@example.org','http://bad-.example.org','https://','file:///tmp/a',
  'data:text/plain,hi','https://example.org/\\foo','mailto:bad','https://example.org/'+'z'.repeat(4100)]){
  assert.equal(parse(value),null,value.slice(0,100));
 }
});

test('built-in platform icons are detected by hostname, including mobile and short links',()=>{
 for(const [url,key,title] of [
  ['m.youtube.com/watch?v=abcdefghijk','youtube','YouTube'],['youtu.be/abcdefghijk','youtube','YouTube'],
  ['instagram.com/artist','instagram','Instagram'],['open.spotify.com','spotify','Spotify'],
  ['tiktok.com/@creator','tiktok','TikTok'],['twitter.com/name','x','X'],['www.github.com/owner','website','GitHub']
 ]){
  const item=parse(url);
  assert.equal(item.type,key);
  assert.equal(item.title,title);
 }
 assert.equal(parse('youtube.com.example.org/watch?v=abcdefghijk').type,'website');
 assert.equal(parse('notinstagram.com').type,'website');
});

test('lookups only use provider IDs and public hostnames, never the pasted query string',()=>{
 for(const url of ['youtu.be/abcdefghijk?si=secret','youtube.com/shorts/abcdefghijk?token=secret','youtube.com/watch?v=abcdefghijk&list=secret']){
  assert.deepEqual(lookups(parse(url)),['/api/link-info?provider=youtube&id=abcdefghijk']);
 }
 assert.deepEqual(lookups(parse('open.spotify.com/intl-us/album/1234567890123456789012?si=secret')),
  ['/api/link-info?provider=spotify&kind=album&id=1234567890123456789012']);
 assert.deepEqual(lookups(parse('vimeo.com/1234567')) ,['/api/link-info?provider=vimeo&id=1234567','/api/link-icon?domain=vimeo.com']);
 assert.deepEqual(lookups(parse('example.org/private?key=secret')),['/api/link-icon?domain=example.org']);
 assert.deepEqual(lookups(parse('youtube.com/watch?v=short')),[]);
 for(const local of ['127.0.0.1','example.local','sample.internal'])assert.deepEqual(lookups(parse(local)),[]);
});

test('the deployed worker routes supported metadata through its fixed provider endpoint',async t=>{
 const urls=[];
 t.mock.method(globalThis,'fetch',async url=>{
  urls.push(String(url));
  return Response.json({title:'  Track title  '});
 });
 const res=await worker.fetch(new Request('https://paperstish.online/api/link-info?provider=spotify&kind=track&id=1234567890123456789012'));
 assert.equal((await res.json()).title,'Track title');
 assert.equal(urls.length,1);
 assert.equal(new URL(urls[0]).hostname,'open.spotify.com');
 const invalid=await worker.fetch(new Request('https://paperstish.online/api/link-info?provider=website&id=example.org'));
 assert.equal(invalid.status,400);
 assert.equal(urls.length,1);
});

test('the composer only returns editable link fields and respects explicit icon choices',()=>{
 const item=parse('instagram.com/artist');
 assert.equal(build(item,' ','auto','',{}),null);
 assert.equal(build(null,'Title','auto','',{}),null);
 const custom=build(item,'  Follow me  ','star','999px',{bg:'#000000',tx:'#ffffff'});
 assert.deepEqual(custom,{type:'instagram',url:item.url,label:'Follow me',hide:false,ik:'star',r:'999px',bg:'#000000',tx:'#ffffff'});
 assert.equal(build(item,'Profile','none','',{}).ip,'none');
 assert.equal(build(item,'Profile','auto','',{}).iconAuto,true);
 assert.equal(build(item,'Profile','link','',{},'none').ip,'left');
 assert.equal(build({...item,icon:'photo'},'Profile','link','',{}).icon,undefined);
});

test('the existing canvas, quick add and Links sheet all open the same composer',()=>{
 const js=read('assets/js/profile-editor.js');
 assert.match(js,/closest\('\.addpill'\)\)addLink\(\)/);
 assert.match(js,/if\(a==='ladd'\)return addLink\(\)/);
 assert.match(js,/if\(v==='link'\)return addLink\(\)/);
 assert.doesNotMatch(js,/label:'New link',url:''/);
 const html=read('profile-editor.html');
 assert.equal(html.match(/id="addLinkDialog"/g)?.length,1);
 assert.equal(html.match(/Add to page/g)?.length,1);
 assert.ok(html.indexOf('assets/js/add-link.js')<html.indexOf('assets/js/profile-editor.js'));
});
