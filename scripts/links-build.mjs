import {readFileSync} from 'node:fs';
const source=file=>readFileSync(new URL(file,import.meta.url),'utf8');
export function linksBundle(){
 const js=source('./links-manager.js'),css=source('./links-manager.css');
 return '\n/* PaperStish link manager */\n'+js.replace('/* manager css */',()=>JSON.stringify(css));
}
