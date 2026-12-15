import test from 'node:test';
import assert from 'node:assert/strict';
import worker,{profileSlug,outboundUrl,renderDocument} from '../workers/public-profile.js';
test('public usernames never shadow authenticated routes or assets',()=>{
 for(const route of ['/home','/home/settings','/assets','/assets/images/logo.png','/login','/api','/index.html','/a','/a%2fb'])assert.equal(profileSlug(route),null,route);
 assert.equal(profileSlug('/Creator-Example/'),'creator-example');
});
test('public links reject executable and credential-bearing schemes',()=>{
 for(const raw of ['javascript:alert(1)','data:text/html,hi','https://user:pass@example.com','//example.com'])assert.equal(outboundUrl(raw),null);
 assert.equal(outboundUrl('https://example.com'),'https://example.com/');
 assert.equal(outboundUrl('mailto:example@example.com'),'mailto:example@example.com');
});
test('public document escapes metadata and prevents style-tag breakout',()=>{
 const html=renderDocument({title:'<script>alert(1)</script>',css:'</style><script>alert(1)</script>',font:'bad',noindex:true},'<main id="page"><div id="scroll">Hello</div></main>','https://paperstish.online');
 assert.match(html,/&lt;script&gt;/);
 assert.doesNotMatch(html,/<script>/);
 assert.match(html,/noindex,nofollow/);
 assert.match(html,/profile-editor\.css/);
});
test('non-profile routes continue to use the existing assets binding',async()=>{
 const request=new Request('https://paperstish.online/home/settings');
 const res=await worker.fetch(request,{ASSETS:{fetch:r=>{assert.equal(r,request);return new Response('existing app')}}});
 assert.equal(await res.text(),'existing app');
});

test('published profiles load only known selected hosted font families',()=>{const html=renderDocument({title:'Example'},'<main data-font-ids="6,16,999"></main>','https://paperstish.online');assert.match(html,/fonts\.googleapis\.com\/css2\?family=DM\+Sans/);assert.match(html,/api\.fontshare\.com\/v2\/css\?f\[\]=satoshi/);assert.doesNotMatch(html,/family=999/);assert.doesNotMatch(html,/<script/);});

test('subscription page takes priority only for its reserved path',async()=>{
 for(const suffix of ['/subscription','/subscription/','/subscription?upgrade=success']){
  const res=await worker.fetch(new Request('https://paperstish.online'+suffix),{ASSETS:{fetch:r=>new Response(r.url)}});
  assert.equal(await res.text(),'https://paperstish.online/assets/subscription/index.html');
 }
 assert.equal(profileSlug('/subscription'),null);
 assert.equal(profileSlug('/subscription-team'),'subscription-team');
});
