import test from 'node:test';
import assert from 'node:assert/strict';
import {shouldTrack,dimensions,trafficSource,signClick,readClick,clickResponse} from '../workers/public-analytics.js';
const request=headers=>new Request('https://paperstish.online/test',{headers:{'User-Agent':'Mozilla/5.0 (iPhone) Mobile Safari',...headers}});
test('tracking respects opt-outs, crawlers and speculative navigation',()=>{
 assert.equal(shouldTrack(request({})),true);
 for(const headers of [{'Sec-GPC':'1'},{DNT:'1'},{'User-Agent':'Googlebot'},{'Sec-Purpose':'prefetch'}])assert.equal(shouldTrack(request(headers)),false);
 assert.equal(shouldTrack(new Request('https://paperstish.online/test',{method:'HEAD'})),false);
});
test('only coarse dimensions and allowlisted source labels are returned',()=>{
 assert.deepEqual(dimensions(request({Referer:'https://l.instagram.com/?secret=discard'})),{source:'Instagram',country:'XX',device:'Mobile'});
 assert.equal(trafficSource('https://instagram.com.evil.example/path?x=secret'),'Other website');
 assert.equal(trafficSource(''),'Direct / unknown');
});
test('click links authenticate the destination and reject tampering',async()=>{
 const secret='test-only-secret';
 const data={url:'https://example.com/',slug:'creator',visit:'visit',key:'link:1',label:'Test',at:Date.now()};
 const token=await signClick(secret,data);
 assert.deepEqual(await readClick(secret,token),data);
 assert.equal(await readClick('wrong',token),null);
 assert.equal(await readClick(secret,'a'+token),null);
 assert.equal(await readClick(secret,await signClick(secret,{...data,url:'javascript:alert(1)'})),null);
 const response=await clickResponse(request({'Sec-GPC':'1'}),{},secret,token);
 assert.equal(response.status,302);
 assert.equal(response.headers.get('Location'),data.url);
});

import {visitorDigest,beginVisit} from '../workers/public-analytics.js';
test('visitor estimates are stable only for matching profile and browser details',async()=>{
 const digest=(slug,headers={},secret='key')=>visitorDigest(request({'CF-Connecting-IP':'192.0.2.1',...headers}),secret,slug);
 const hash=await digest('one');
 assert.match(hash,/^[A-Za-z0-9_-]{43}$/);
 assert.equal(hash,await digest('one',{Referer:'https://example.com/'}));
 assert.notEqual(hash,await digest('two'));
 assert.notEqual(hash,await digest('one',{'User-Agent':'Other browser'}));
 assert.notEqual(hash,await digest('one',{},'new key'));
 assert.equal(null,await digest('one',{DNT:'1'}));
 assert.equal(null,await digest('one',{'Sec-GPC':'1'}));
 assert.equal(null,await visitorDigest(request({}),'key','one'));
});
test('ingestion and signed links never forward private visitor details to the browser',async t=>{
 let body;
 t.mock.method(globalThis,'fetch',async (url,options)=>{body=JSON.parse(options.body);return Response.json(true)});
 const visit=await beginVisit(request({'CF-Connecting-IP':'192.0.2.5'}),{url:'https://example.org',key:'key'},'secret','one');
 assert.match(body.p_visitor,/^[a-zA-Z0-9_-]{43}$/);
 assert.doesNotMatch(JSON.stringify(body),/192\.0\.2\.5|Mozilla/);
 assert.deepEqual(Object.keys(visit).sort(),['at','slug','visit']);
});

import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
test('CSV preserves Unicode, quotes, line breaks and missing estimates, and neutralizes formulas',()=>{
 const source=readFileSync(new URL('../assets/js/dashboard.js',import.meta.url),'utf8');
 const csv=runInNewContext('('+source.slice(source.indexOf('function analyticsCSV('),source.indexOf('const exportButton='))+')');
 const data={views:3,unique_visitors:2,measured_views:3,clicks:2,clicked_visits:1,
  daily:[{day:'2026-12-12',views:3,clicks:2,unique_visitors:null,measured_views:0}],
  sources:[{label:'Instagram',count:3}],countries:[{label:'IN',count:3}],devices:[{label:'Mobile',count:3}]};
 const report=csv(data,[{label:'  =1+2',count:1},{label:'গান, "one"\ntwo',count:1}]);
 assert.ok(report.startsWith('\uFEFF'));
 assert.ok(report.includes('"3","2","3","2","1","33.3"'));
 assert.ok(report.includes('"Daily (UTC)","2026-12-12","3","","0","2"'));
 assert.ok(report.includes('"\'  =1+2"'));
 assert.ok(report.includes('"গান, ""one""\ntwo"'));
 for(const label of ['Instagram','IN','Mobile'])assert.ok(report.includes(label));
});
