import {integrateEditor} from '../workers/links.js';
import {linksBundle} from './links-build.mjs';
import { cp, mkdir, rm, stat, writeFile, readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { configureCloud } from './cloud-build.mjs';
import { dashboardNavMarkup } from './loading-shell.mjs';
import { compileSubscription } from './subscription-build.mjs';
const root = fileURLToPath(new URL('../', import.meta.url));
const output = path.join(root, 'dist');
const pages = ['index.html','auth.html','profile-editor.html'];
const dirs = ['assets/css','assets/js','assets/images'];
for (const p of [...pages,...dirs]) await stat(path.join(root,p));
await rm(output,{recursive:true,force:true});
await mkdir(output,{recursive:true});
for (const p of [...pages,'assets']) await cp(path.join(root,p),path.join(output,p),{recursive:true});
const dashboardPath = path.join(output,'index.html');
const dashboard = await readFile(dashboardPath,'utf8');
await writeFile(dashboardPath,dashboard.replace(/(<nav\b[^>]*id="(?:desktopNav|mobileNav)"[^>]*>)<\/nav>/g,'$1'+dashboardNavMarkup(process.env.PAPERSTISH_CLEAN_ROUTES==='1')+'</nav>'));
const dashboardScript=path.join(output,'assets/js/dashboard.js');
const editorScript=path.join(output,'assets/js/profile-editor.js');
await writeFile(editorScript,integrateEditor(await readFile(editorScript,'utf8')));
await writeFile(dashboardScript,await readFile(dashboardScript,'utf8')+linksBundle());
await compileSubscription(output);
await configureCloud(output, pages);
if (process.env.PAPERSTISH_CLEAN_ROUTES === '1') {
  await writeFile(path.join(output, '_redirects'), [
  // Serve the public page without starting the dashboard or opening a session.
  '/ /assets/landing/index.html 200',
  '/index.html/editor /home/editor 302',
  '/subscription /assets/subscription/index.html 200',
  '/subscription/ /assets/subscription/index.html 200',
  '/home /index.html 200',
  '/home/ /index.html 200',
  '/home/editor /profile-editor.html 200',
  '/home/editor/ /profile-editor.html 200',
  '/home/analytics /index.html 200',
  '/home/analytics/ /index.html 200',
  '/home/settings /index.html 200',
  '/home/settings/ /index.html 200',
  '/home/settings/account /index.html 200',
  '/home/settings/account/ /index.html 200',
  '/home/settings/security /index.html 200',
  '/home/settings/security/ /index.html 200',
  '/home/settings/subscription /index.html 200',
  '/home/settings/subscription/ /index.html 200',
  '/home/settings/subscription-info /index.html 200',
  '/home/settings/subscription-info/ /index.html 200',
  '/home/settings/profiles /index.html 200',
  '/home/settings/profiles/ /index.html 200',
  '/home/settings/create-profile /index.html 200',
  '/home/settings/create-profile/ /index.html 200',
  '/home/settings/domain /index.html 200',
  '/home/settings/domain/ /index.html 200',
  '/home/settings/qr-code /index.html 200',
  '/home/settings/qr-code/ /index.html 200',
  '/home/settings/embed /index.html 200',
  '/home/settings/embed/ /index.html 200',
  '/home/settings/appearance /index.html 200',
  '/home/settings/appearance/ /index.html 200',
  '/home/settings/language /index.html 200',
  '/home/settings/language/ /index.html 200',
  '/home/settings/support /index.html 200',
  '/home/settings/support/ /index.html 200',
  '/home/settings/privacy /index.html 200',
  '/home/settings/privacy/ /index.html 200',
  '/home/settings/terms /index.html 200',
  '/home/settings/terms/ /index.html 200',
  '/home/my-page /index.html 200',
  '/home/my-page/ /index.html 200',
  '/login /auth.html 200',
  '/login/ /auth.html 200',
  '/signup /auth.html 200',
  '/signup/ /auth.html 200',
  ''
].join('\n'));
}
async function walk(dir) {
 const result=[];
 for(const e of await readdir(dir,{withFileTypes:true})){
  const p=path.join(dir,e.name);
  if(e.isDirectory()) result.push(...await walk(p));
  else if(e.isFile()) result.push(p);
  else throw new Error('Unexpected build entry: '+p);
 }
 return result;
}
const manifest={};
for(const p of (await walk(output)).sort()){
 const b=await readFile(p);
 manifest[path.relative(output,p).split(path.sep).join('/')]={bytes:b.length,sha256:createHash('sha256').update(b).digest('hex')};
}
await writeFile(path.join(output,'build-manifest.json'),JSON.stringify(manifest,null,2)+'\n');
console.log('Built '+Object.keys(manifest).length+' files in dist/ ('+Object.values(manifest).reduce((n,f)=>n+f.bytes,0)+' bytes).');
