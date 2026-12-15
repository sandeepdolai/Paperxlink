import {linksBundle} from './links-build.mjs';
// Package the temporary overlays for the current hosted static build.
// The next full site deploy also includes these changes directly.
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {join} from 'node:path';
const dir=process.argv[2];
if(!dir)throw Error('Specify an output directory outside dist');
await mkdir(dir,{recursive:true});
const page=await readFile('dist/assets/subscription/index.html','utf8');
if(!page.includes('id="screen-plans"')||!page.includes('id="ps-preloader"'))throw Error('Build first');
const dashboard=await readFile('dist/assets/js/dashboard.js','utf8');
const start=dashboard.indexOf('// Account-scoped subscription overview.');
const end=dashboard.indexOf('// Account identity is read',start);
if(start<0||end<start)throw Error('Missing billing panel');
const service=await readFile('domains/service.js','utf8');
const hook='const billingPanel=null;';
if(!service.includes(hook))throw Error('Missing dashboard hook');
await writeFile(join(dir,'service.js'),service.replace('const linksPanel=null;',()=>'const linksPanel='+JSON.stringify(linksBundle())+';').replace(hook,()=>'const billingPanel='+JSON.stringify(dashboard.slice(start,end))+';'));
await writeFile(join(dir,'gateway.js'),await readFile('domains/gateway.js'));
const worker=await readFile('workers/subscriptions.js','utf8');
await writeFile(join(dir,'subscriptions.js'),'const page='+JSON.stringify(page)+';\n'+worker);
const clock=await readFile('workers/visitor-clock.js','utf8');
await writeFile(join(dir,'visitor-clock.js'),clock.replace('../domains/gateway.js','./gateway.js'));
await writeFile(join(dir,'links.js'),await readFile('workers/links.js'));
