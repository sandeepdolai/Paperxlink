import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile,stat,readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { Script } from 'node:vm';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { dashboardNavMarkup, loadingShell } from '../scripts/loading-shell.mjs';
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
  for(const ref of refs.filter(local))await exists(path.resolve(dist,path.dirname(page),ref));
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
   assert.equal(html.replace(/<style id="ps-compiled-tailwind">[\s\S]*?<\/style>/,'<!-- PS_COMPILED_TAILWIND -->'),source);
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

test('original subscription artwork and isolated preview survive build; no simulated payment',async()=>{
 const html=await read('assets/subscription/index.html');
 assert.match(html,/data:image\/jpeg;base64,[A-Za-z0-9+/=]{49608}"/);
 assert.match(html,/id="ps-compiled-tailwind"/);
 assert.match(html,/Coming soon/);
 assert.match(html,/script-src 'unsafe-inline'/);
 assert.match(html,/connect-src 'none'/);
 assert.doesNotMatch(html,/cdn\.tailwindcss\.com|WELCOME10|state\.subscribedPlan|Confirming payment|Pay &amp; subscribe/);
 const scripts=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
 assert.equal(scripts.length,1);
 assert.doesNotThrow(()=>new Script(scripts[0][1]));
 assert.match(await read('assets/js/dashboard.js'),/frame\.setAttribute\('sandbox','allow-scripts'\)/);
});
