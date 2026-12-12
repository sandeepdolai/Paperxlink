import {readFile,writeFile,mkdtemp,rm} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import path from 'node:path';
// Compile the approved prototype at build time. No remote executable script
// is loaded by the browser or given access to the PaperStish session.
export async function compileSubscription(output){
 const target=path.join(output,'assets/subscription/index.html');
 const source=await readFile(target,'utf8');
 const temp=await mkdtemp(path.join(tmpdir(),'paperstish-plans-'));
 try{
  const input=path.join(temp,'input.css'),css=path.join(temp,'compiled.css'),config=path.join(temp,'tailwind.config.cjs');
  await writeFile(input,'@tailwind base;\n@tailwind components;\n@tailwind utilities;\n');
  await writeFile(config,"module.exports = { theme: { extend: { fontFamily: { sans: ['Inter','-apple-system','BlinkMacSystemFont','Segoe UI','sans-serif'], display: ['Plus Jakarta Sans','Inter','sans-serif'] }, colors: {brandBlue:'#2762EE',brandBlueDark:'#1D50CC',brandSky:'#DCEAFF',brandSkyTint:'#F2F7FF',brandGreen:'#43E660',inkPrimary:'#0A0B0D',inkMuted:'#5C6661'} } } };\n");
  execFileSync(process.platform==='win32'?'npx.cmd':'npx',['--yes','--package=tailwindcss@3.4.17','tailwindcss','-c',config,'-i',input,'-o',css,'--content',target,'--minify'],{stdio:'inherit',timeout:180000});
  const styles=await readFile(css,'utf8');
  if(styles.length<5000||!styles.includes('.flex'))throw new Error('Subscription CSS compilation failed');
  await writeFile(target,source.replace('<!-- PS_COMPILED_TAILWIND -->',()=>'<style id="ps-compiled-tailwind">'+styles+'</style>'));
 } finally {await rm(temp,{recursive:true,force:true})}
}
