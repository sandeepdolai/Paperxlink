import {test} from 'node:test';
import assert from 'node:assert/strict';
import '../assets/js/icon-design.js';
import {websiteIcon} from '../workers/link-icon.js';
const I=globalThis.PaperStishIcon;

test('icon styles are bounded and cannot inject CSS or load remote backgrounds',()=>{
 const html=I.draw({iconStyle:{padding:400,width:900,opacity:0,background:'image',ink:'red;display:none',motion:'"><script>',line:'red;position:fixed'},iconBackground:'https://example.net/pixel'},'<svg></svg>');
 assert.match(html,/width:112px/);assert.match(html,/inset:40%/);assert.match(html,/opacity:0/);
 assert.doesNotMatch(html,/script|display:none|fixed|example.net/);
 assert.equal(I.draw({},'original'),'original');
});
test('custom artwork preserves the original, crops inside the frame and emits scriptless effects',()=>{
 const src='data:image/png;base64,iVBORw0KGgo=';
 const opts={icon:src,iconBackground:src,iconStyle:{color:'gradient',background:'image',zoom:160,flipX:true,rotation:90,motion:'float'}};
 const old=structuredClone(opts);
 const html=I.draw(opts,'<img src="'+src+'">');
 assert.deepEqual(opts,old);
 assert.match(html,/ix-float/);assert.match(html,/rotate\(90deg\) scale\(-1.6,1.6\)/);
 assert.match(html,/linear-gradient/);assert.match(html,/ix-wall/);
 assert.equal(I.brand('https://www.youtube.com/watch?v=1'),'youtube');
 assert.equal(I.brand('https://notyoutube.com'),'');
 assert.equal(I.domain('https://person:pass@example.org/private'),'');
});
test('website icon lookup only passes a hostname to a fixed provider and rejects redirects off provider',async()=>{
 const request=h=>new Request('https://paperstish.online/api/link-icon?domain='+encodeURIComponent(h));
 for(const host of ['127.0.0.1','bad/thing','bad.com?token=secret','https://example.com','home.local']){
  assert.equal((await websiteIcon(request(host),()=>assert.fail())).status,400);
 }
 let calls=0;
 const r=await websiteIcon(request('example.org'),async(url,opts)=>{
  calls++;assert.equal(url,'https://www.google.com/s2/favicons?domain=example.org&sz=128');assert.equal(opts.redirect,'manual');
  return Response.redirect('https://example.org/icon.png');
 });
 assert.equal(r.status,404);assert.equal(calls,1);
 const ok=await websiteIcon(request('example.org'),async()=>new Response('ok',{headers:{'Content-Type':'image/png'}}));
 assert.equal((await ok.json()).icon,'data:image/png;base64,b2s=');
});
