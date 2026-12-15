import {integrateEditor} from '../workers/links.js';
import {linksBundle} from '../scripts/links-build.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile,stat,readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { Script } from 'node:vm';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { dashboardNavMarkup, loadingShell } from '../scripts/loading-shell.mjs';
import { integrateSubscription } from '../scripts/subscription-build.mjs';
import { skeletonCSS, skeletonHTML, skeletonJS } from '../scripts/subscription-loader.mjs';
const root=fileURLToPath(new URL('../',import.meta.url));
const dist=path.join(root,'dist');
const pages=['index.html','auth.html','profile-editor.html'];
const read=p=>readFile(path.join(dist,p),'utf8');
const local=p=>!(/^(?:[a-z]+:|\/\/|#)/i.test(p));
async function exists(p){assert.ok((await stat(p)).isFile(),p)}
test('all three entry points have valid local stylesheet and script references',async()=>{
 for(const page of pages){
  const html=await read(page);
  const refs=[...html.matchAll(/<(?:script|link|img)\b[^>]*?\b(?:src|href)=["']([^"']+)["']/gi)].map(m=>m[1]);
  assert.ok(refs.some(x=>x.endsWith('.js')));
  assert.ok(refs.some(x=>x.endsWith('.css')));
  for(const ref of refs.filter(local))await exists(path.resolve(dist,path.dirname(page),ref.split(/[?#]/,1)[0]));
 }
});
test('CSS image resources resolve relative to stylesheets',async()=>{
 for(const name of await readdir(path.join(dist,'assets/css'))){
  const rel='assets/css/'+name;
  const css=await read(rel);
  for(const m of css.matchAll(/url\(\s*["']?([^"'\s)]+)["']?\s*\)/gi)){
   if(local(m[1])&&!m[1].startsWith('var('))await exists(path.resolve(dist,path.dirname(rel),m[1]));
  }
 }
});
test('all first-party scripts parse and their static image references exist',async()=>{
 for(const name of await readdir(path.join(dist,'assets/js'))){
  const rel='assets/js/'+name;
  const js=await read(rel);
  assert.doesNotThrow(()=>new Script(js,{filename:rel}));
  for(const m of js.matchAll(/assets\/images\/[a-z0-9-]+\.(?:jpg|png|webp|gif)/g))await exists(path.join(dist,m[0]));
 }
});
test('manifest matches production files and copied source bytes',async()=>{
 const manifest=JSON.parse(await read('build-manifest.json'));
 for(const page of pages)assert.ok(manifest[page]);
 for(const [p,expected] of Object.entries(manifest)){
  const b=await readFile(path.join(dist,p));
  const configured=!!process.env.PAPERSTISH_SUPABASE_URL;
  if(configured && pages.includes(p)){
   const html=b.toString('utf8');
   assert.ok(html.includes('src="assets/js/cloud-session.js"'),p);
   for(const script of html.match(/data-scripts="([^"]+)"/)[1].split(' '))await exists(path.join(dist,script));
  }else if(p==='assets/subscription/index.html'){
   const source=await readFile(path.join(root,p),'utf8');
   const html=b.toString('utf8');
   assert.match(html,/<style id="ps-compiled-tailwind">/);
   const css=html.match(/<style id="ps-compiled-tailwind">([\s\S]*?)<\/style>/)[1];
   assert.equal(html,integrateSubscription(source,css));
   assert.equal(createHash('sha256').update(source).digest('hex'),'67095b9c5d8034d5f488c3bf38b8db486c0b22190ed1fcd14a848a3d5430196c');
  }else if(p==='assets/js/profile-editor.js'){
   assert.equal(b.toString('utf8'),integrateEditor(await readFile(path.join(root,p),'utf8')));
  }else if(p==='assets/js/dashboard.js'){
   assert.equal(b.toString('utf8'),await readFile(path.join(root,p),'utf8')+linksBundle());
  }else if(p==='index.html'){
   const source=await readFile(path.join(root,p),'utf8');
   const expected=source.replace(/(<nav\b[^>]*id="(?:desktopNav|mobileNav)"[^>]*>)<\/nav>/g,'$1'+dashboardNavMarkup(process.env.PAPERSTISH_CLEAN_ROUTES==='1')+'</nav>');
   assert.equal(b.toString('utf8'),expected,p);
  }else if(!(configured && p.startsWith('assets/cloud/')) && p!=='_redirects'){
   assert.deepEqual(await readFile(path.join(root,p)),b,p);
  }
  assert.equal(b.length,expected.bytes);
  assert.equal(createHash('sha256').update(b).digest('hex'),expected.sha256);
 }
});

test('standalone profile editor never receives the dashboard skeleton',async()=>{
 assert.equal(loadingShell('profile-editor.html',true),'');
 const editor=await read('profile-editor.html');
 assert.doesNotMatch(editor,/id="ps-boot"|data-ps-loading|assets\/css\/skeleton\.css/);
 const dashboard=loadingShell('index.html',true);
 assert.match(dashboard,/data-ps-pending/);
 assert.match(dashboard,/setTimeout\(/);
 assert.match(dashboard,/,150\)/);
});

test('uploaded subscription source and artwork are exact; checkout remains isolated',async()=>{
 const html=await read('assets/subscription/index.html');
 const source=await readFile(path.join(root,'assets/subscription/index.html'),'utf8');
 const images=x=>[...x.matchAll(/data:image\/jpeg;base64,[A-Za-z0-9+/=]+/g)].map(m=>m[0]);
 assert.equal(images(source).length,13);
 assert.deepEqual(images(html),images(source));
 assert.match(html,/id="ps-compiled-tailwind"/);
 assert.match(html,/The link in bio trusted by/);
 const captions=[...html.matchAll(/^ +(\/[\w-]+[^\n]*)$/gm)].map(match=>match[1]);
 const handles=['/marcus','/sora','/devon','/kai'];
 assert.deepEqual(captions,[...handles,...handles]);
 assert.doesNotMatch(html,/marquee-toggle|Pause animation|Athlete · Example/);
 assert.match(html,/connect-src 'none'/);
 assert.match(html,/window.PAPERSTISH_BILLING=\{products:\{\}/);
 assert.match(html,/if \(false && params.get\('upgrade'\) === 'success'\)/);
 assert.doesNotMatch(html,/<script src="https:\/\//);
 const scripts=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
 assert.equal(scripts.length,3);
 for(const script of scripts)assert.doesNotThrow(()=>new Script(script[1]));
 assert.match(await read('assets/js/dashboard.js'),/frame\.setAttribute\('sandbox','allow-scripts'\)/);
});

test('subscription skeleton is inline before artwork, with exact supplied styles and markup',async()=>{
 const html=await read('assets/subscription/index.html');
 const source=await readFile(path.join(root,'assets/subscription/index.html'),'utf8');
 assert.ok(html.includes('<style id="ps-skeleton-style">'+skeletonCSS+'</style>'));
 assert.ok(html.includes('<body class="ps-loading">\n'+skeletonHTML));
 assert.ok(html.indexOf('id="ps-preloader"')<html.indexOf('id="appShell"'));
 assert.ok(html.indexOf('setTimeout(dismissInitialLoad, 4000)')<html.indexOf('id="appShell"'));
 assert.match(html,/const minDisplayMs = 680/);
 assert.match(html,/showLoader: showPreloader,\s*hideLoader: dismissPreloader/);
 assert.match(html,/rel="stylesheet" media="print" onload="this.media='all'"/);
 assert.ok(html.includes('windowLoaded.then('));
 assert.match(html,/if \(!initialLoadDone\) dismissPreloader\(\)/);
 assert.match(html,/id="appShell" inert/);
});
