import {readFileSync} from 'node:fs';
import {styleLink,createLinkClock} from '../workers/links.js';
const source=file=>readFileSync(new URL(file,import.meta.url),'utf8');
export function linksBundle(){
 const js=source('./links-manager.js'),css=source('./links-manager.css');
 // Use editor artwork for the read-only preview, without the picker or search index.
 const design=source('../assets/js/icon-design.js');
 const frame=source('../assets/css/profile-editor.css').split('/* Icon artwork */')[1].split('/* Icon controls */')[0];
 const editor=source('../assets/js/profile-editor.js');
 function section(start,end){
  const i=editor.indexOf(start),j=editor.indexOf(end,i);
  if(i<0||j<i)throw Error('Icon library definition changed: '+start);
  return editor.slice(i,j);
 }
 const library=section("const A='fill=", 'const href=l=>')+
  section('const IC={','const ICN=')+section('const svgI=','const PL=t=>')+section('const SK_ART=','let skSelected=');
 return '\n/* PaperStish link manager */\n'+js.replace('/* manager css */',()=>JSON.stringify(css+frame))
  .replace('/* schedule clock */',()=> 'const psClock=('+createLinkClock.toString()+')();')
  .replace('/* editor library */',()=>design+'\n'+library+'\n'+styleLink.toString());
}
