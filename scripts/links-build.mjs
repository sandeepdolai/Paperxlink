import {readFileSync} from 'node:fs';
import {styleLink} from '../workers/links.js';
const source=file=>readFileSync(new URL(file,import.meta.url),'utf8');
export function linksBundle(){
 const js=source('./links-manager.js'),css=source('./links-manager.css');
 // Bundle the very same artwork, pack definitions and search aliases as the visual editor.
 const editor=source('../assets/js/profile-editor.js');
 function section(start,end){
  const i=editor.indexOf(start),j=editor.indexOf(end,i);
  if(i<0||j<i)throw Error('Icon library definition changed: '+start);
  return editor.slice(i,j);
 }
 const library=section("const A='fill=", 'const href=l=>')+
  section('const IC={','const PL=t=>')+section('const IC_PACKS=','let icT=null');
 return '\n/* PaperStish link manager */\n'+js.replace('/* manager css */',()=>JSON.stringify(css))
  .replace('/* editor library */',()=>library+'\n'+styleLink.toString());
}
