import test from 'node:test';
import assert from 'node:assert/strict';
import worker,{fitSavedShelves,profileSlug,outboundUrl,renderDocument} from '../workers/public-profile.js';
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

test('flat, scaled and paged shelves upgrade to full-size scrolling, without a new publication or scripts',()=>{
 const uuid='12345678-1234-1234-1234-123456789012';
 const row=n=>'<div class="ax-volumes" role="radiogroup">'+Array.from({length:n},(_,i)=>
  '<label class="ax-book" style="--book-color:#fff;--depth:8cqw"><input class="ax-book-choice" type="radio" name="ps-shelf-'+uuid+'" aria-label="Book '+(i+1)+'"><span>Book '+(i+1)+'</span></label>').join('')+'</div>';
 const labels=row(12).match(/<label[^]*?<\/label>/g);
 const page=i=>`<div class="ax-shelf-page" id="ps-shelf-${uuid}-${i}">
   <div class="ax-book-row">${labels.slice(i*6,i*6+6).join('')}</div>
   <div class="ax-shelf-nav"><a class="ax-shelf-step" href="#ps-shelf-${uuid}-1">Next</a></div>
 </div>`;
 const paged='<div class="ax-volumes" role="radiogroup">'+page(0)+page(1)+'</div>';
 const old=row(17)+paged+'<p>After</p>'+row(3),out=fitSavedShelves(old);
 assert.equal(out.match(/class="ax-rail ax-cells-9"/g).length,2);
 assert.equal(out.match(/class="ax-book"/g).length,32);
 assert.ok(out.endsWith('<p>After</p>'+row(3)));
 const scaled='<div class="ax-volumes" role="radiogroup"><div class="ax-fit" style="width:65.97880%"><div class="ax-book-row" style="gap:1.25cqw">'+labels.join('')+'</div></div></div>';
 assert.equal(fitSavedShelves(scaled),fitSavedShelves(row(12)));
 assert.equal(fitSavedShelves(scaled.replace('gap:1.25cqw','gap: 1.25cqw;')),fitSavedShelves(row(12)));
 assert.equal(fitSavedShelves(paged),fitSavedShelves(row(12)));
 assert.doesNotMatch(out,/<script|onclick|ax-shelf-nav|ax-shelf-page|href=/);
 assert.equal(fitSavedShelves(out),out);
 assert.equal(fitSavedShelves('<div class="ax-volumes">Other</div>'),'<div class="ax-volumes">Other</div>');
});
