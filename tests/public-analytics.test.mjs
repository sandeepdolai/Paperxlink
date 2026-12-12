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
