import { readFileSync } from 'node:fs';
import { readFile,writeFile } from 'node:fs/promises';
import path from 'node:path';
import { addSubscriptionLoader } from './subscription-loader.mjs';

// Keep the uploaded design intact. Reuse its artwork and prices without
// exposing the dormant checkout SDK, demo endorsements or URL success state.
export function integrateSubscription(source){
 const hero=source.match(/data:image\/jpeg;base64,[A-Za-z0-9+/=]+/)?.[0];
 if(!hero)throw new Error('Missing subscription artwork');
 const prices=['starter','plus','studio'].map(id=>{
  const section=source.split("id: '"+id+"',")[1]?.split('savePercent:')[0];
  const monthly=Number(section?.match(/monthlyPrice: (\d+),/)?.[1]);
  const annual=12*Number(section?.match(/annualMonthlyPrice: (\d+),/)?.[1]);
  if(!(monthly>0 && annual>0 && annual<monthly*12))throw new Error('Invalid pricing for '+id);
  return [monthly,annual];
 });
 const view=readFileSync(new URL('./subscription-view.html',import.meta.url),'utf8');
 return addSubscriptionLoader(view.replace('{{HERO}}',hero).replace('{{PRICES}}',JSON.stringify(prices)));
}
export async function compileSubscription(output){
 const target=path.join(output,'assets/subscription/index.html');
 await writeFile(target,integrateSubscription(await readFile(target,'utf8')));
}
