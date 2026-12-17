import {readFile,writeFile,mkdtemp,rm} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import path from 'node:path';
import { addSubscriptionLoader } from './subscription-loader.mjs';

const tailwindTag='<script src="https://cdn.tailwindcss.com/3.4.17"></script>';
const dodoTag='<script src="https://cdn.jsdelivr.net/npm/dodopayments-checkout@2.0.0/dist/index.js" defer></script>';
// Restore the responsive direction that Tailwind's runtime applied after the
// original stylesheet. Build-time compilation put the utility before .screen.
const responsiveFix='<style id="ps-responsive-integration">@media(min-width:768px){#screen-upgrade.active{display:grid;grid-template-columns:minmax(0,44fr) minmax(0,56fr);align-items:stretch}#screen-upgrade.active>div:first-child{width:100%;min-width:0}#screen-upgrade.active>div:nth-child(2){width:100%;min-width:0}#screen-upgrade.active>div:nth-child(2)>div{min-width:0;overflow-wrap:break-word}}@media(min-width:768px) and (max-height:850px){body{justify-content:flex-start}}</style>';
const configPattern=/<script>\s*tailwind\.config\s*=\s*([\s\S]*?);\s*<\/script>/;
const host='<script>window.PAPERSTISH_BILLING={products:{},onClose:function(){if(window.parent!==window)window.parent.postMessage({type:"paperstish:close-subscription"},"*");else window.location.href="/home/settings";}};window.addEventListener("message",function(event){if(window.parent===window||event.source!==window.parent||event.data?.type!=="paperstish:billing-plan")return;const plan=event.data.plan;if(["Starter","Plus","Studio"].includes(plan))window.PaperStishUpgrade?.setUser({currentPlan:plan.toLowerCase()})});</script>';
const policy='<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; style-src \'unsafe-inline\' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src data:; connect-src \'none\'; base-uri \'none\'; form-action \'none\'">';
// Temporary pause for both checkout buttons. Remove this transform when checkout opens.
function pauseCheckout(source){
 return source
 .replace('id="btn-get-started"', 'id="btn-get-started" disabled')
 .replace(/getStartedBtn\.disabled = (?:loading|isSame);/g,'getStartedBtn.disabled = true;')
 .replaceAll('Get started','Soon')
 .replace('id="btn-subscribe-pro"', 'id="btn-subscribe-pro" disabled')
 .replace(/subscribeProBtn\.disabled = (?:loading|currentPlan === 'plus');/g,'subscribeProBtn.disabled = true;')
 .replaceAll('Subscribe to Plus','Soon');
}
// Preserve the uploaded file. Apply display and host changes to the served copy.
export function integrateSubscription(source,styles){
 for(const anchor of [tailwindTag,dodoTag,"if (params.get('upgrade') === 'success') {","<head>"])if(!source.includes(anchor))throw new Error('Subscription source mismatch: '+anchor);
 if(!configPattern.test(source))throw new Error('Missing original Tailwind configuration');
 return addSubscriptionLoader(pauseCheckout(source)
 // Both copies of the scrolling photo strip show handles only.
 .replace(/^( +\/[\w-]+) · (?:Athlete|Creator|Musician|Founder)$/gm,'$1')
 .replace(tailwindTag,()=>'<style id="ps-compiled-tailwind">'+styles+'</style>')
 .replace(dodoTag,'')
 .replace(configPattern,'')
 .replace('</head>',()=>responsiveFix+'</head>')
 .replace('<head>','<head>'+policy+host)
 .replace("if (params.get('upgrade') === 'success') {","if (false && params.get('upgrade') === 'success') {"));
}
export async function compileSubscription(output){
 const target=path.join(output,'assets/subscription/index.html');
 const source=await readFile(target,'utf8');
 const configMatch=source.match(configPattern);
 if(!configMatch)throw new Error('Missing Tailwind configuration');
 const temp=await mkdtemp(path.join(tmpdir(),'paperstish-plans-'));
 try{
  const input=path.join(temp,'input.css'),css=path.join(temp,'compiled.css'),config=path.join(temp,'tailwind.config.cjs');
  await writeFile(input,'@tailwind base;\n@tailwind components;\n@tailwind utilities;\n');
  await writeFile(config,'module.exports = '+configMatch[1]+';\n');
  execFileSync(process.platform==='win32'?'npx.cmd':'npx',['--yes','--package=tailwindcss@3.4.17','tailwindcss','-c',config,'-i',input,'-o',css,'--content',target,'--minify'],{stdio:'inherit',timeout:180000});
  const styles=await readFile(css,'utf8');
  if(styles.length<5000||!styles.includes('.flex'))throw new Error('Subscription CSS compilation failed');
  await writeFile(target,integrateSubscription(source,styles));
 } finally {await rm(temp,{recursive:true,force:true})}
}
