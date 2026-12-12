/* Single versioned browser-local project record. Classic script, also testable in a VM. */
(function(root){
'use strict';
const KEY='paperstish-project-v1', LEGACY_D='paperstish-v1', LEGACY_E='profile-editor-v2';
const D={"name":"","username":"","bio":"","avatar":"","background":"neutral","font":"Georgia","style":"glass","shape":"pill","color":"#ffffff","textColor":"#ffffff","animation":"none","layout":"stack","links":[],"content":[],"socials":{},"domain":"","domainMethod":"automatic"};
const E={"tc":"","altFont":false,"tfont":1,"titleStyle":"text","logo":"","hideFooter":false,"fine":{},"listLayout":"list","cfont":"","soc":{},"socOn":true,"socStyle":"both","el":{},"blocks":[],"css":"","cssOn":true,"tr":{},"canvas":{"on":false},"banner":{"on":false,"text":"","bg":"#ffd9b0","fg":"#2d1106"},"set":{"slug":"","title":"","desc":"","domain":"","noindex":false},"id":"midnight","n":"Midnight","wall":{"type":"solid","a":"#202020"},"font":0,"btnStyle":"glass","shape":"26px","btn":"#ffffff","bt":"#000000","pt":"#ffffff","layout":"hero","theme":"midnight","image":"","name":"","bio":"","ns":"40px","anim":"fade","fx":"none","links":[]};
const copy=x=>JSON.parse(JSON.stringify(x));
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const obj=x=>x&&typeof x==='object'&&!Array.isArray(x);
const list=x=>Array.isArray(x)?x:[];
const fonts=['Arial','Georgia','Trebuchet MS','Courier New','Arial Black','UserFont'];
const backgrounds={sky:'assets/images/dashboard-8.jpg',mountain:'assets/images/dashboard-2.jpg',ocean:'assets/images/dashboard-3.jpg'};
const blockKinds={Text:'text',Image:'image',Video:'video',Music:'music'};
const blockTypes={text:'Text',image:'Image',video:'Video',music:'Music'};
function read(key){const raw=root.localStorage.getItem(key);if(raw===null)return null;const x=JSON.parse(raw);if(!obj(x))throw new Error('Invalid stored project data: '+key);return x}
function legacy(key){try{return read(key)}catch{return null}}
function nextId(used){let id=1;while(used.has(id))id++;used.add(id);return id}
function normalizeIds(rows,field,existing=[]){
 const used=new Set([...rows,...existing].map(x=>Number(x[field])).filter(x=>Number.isSafeInteger(x)&&x>0));
 const seen=new Set();return rows.map(x=>{let id=Number(x[field]);if(!Number.isSafeInteger(id)||id<=0||seen.has(id))id=nextId(used);seen.add(id);return {...x,[field]:id}});
}
function safeImage(x){return typeof x==='string'&&(/^(?:data:image\/(?:png|jpeg|webp|gif);base64,[a-z0-9+/=]+|assets\/images\/[a-z0-9-]+\.(?:jpg|png|webp|gif))$/i.test(x)||/^https?:\/\/[^\s"'<>\\]+$/i.test(x))?x:''}
function color(x,f){return typeof x==='string'&&/^#[a-f0-9]{6}$/i.test(x)?x:f}
function socialKey(k){return k==='twitter'?'x':k}
function dashboardKey(k){return k==='x'?'twitter':k}
function applyD(rec,old,force){
 const d=rec.dashboard,e=rec.editor;
 const changed=k=>force||!same(d[k],old[k]);
 if(changed('name'))e.name=d.name;
 if(changed('bio'))e.bio=d.bio;
 if(changed('avatar'))e.image=safeImage(d.avatar);
 if(changed('username'))e.set={...e.set,slug:d.username};
 if(changed('domain'))e.set={...e.set,domain:d.domain};
 if(changed('links')){
  d.links=normalizeIds(list(d.links),'_psId',list(e.links).map(x=>({_psId:x.id})));
  const prev=new Map(list(e.links).map(x=>[x.id,x]));
  e.links=d.links.map(x=>{const p=prev.get(x._psId)||{};const icon=x.icon||'link';const oldRow=list(old.links).find(y=>y._psId===x._psId);const changedIcon=!oldRow||oldRow.icon!==icon;const type=icon==='twitter'?'x':icon==='link'?'custom':icon;
   return {...p,id:x._psId,label:x.title||'',url:x.url||'',hide:x.on===false,type:changedIcon?type:(p.type||type),...(changedIcon?{icon:'',ie:'',ik:icon==='link'?'link':''}:{})};
  });
 }
 if(changed('socials')){
  const oldRows=list(e.socials), existing=new Map(oldRows.map(x=>[x._psKey||dashboardKey(x.key),x]));
  const mapped=Object.entries(obj(d.socials)?d.socials:{}).filter(([k])=>!['__proto__','prototype','constructor'].includes(k)).map(([k,url])=>{const p=existing.get(k)||{};return {...p,_psKey:k,key:p.key||socialKey(k),name:p.name||k,url:typeof url==='string'?url:'',icon:p.icon||''}});
  e.socials=normalizeIds(mapped,'id',oldRows);
 }
 if(changed('content')){
  d.content=normalizeIds(list(d.content),'_psId',list(e.blocks).map(x=>({_psId:x.id})));
  const previous=new Map(list(e.blocks).map(x=>[x.id,x]));
  const mapped=d.content.filter(x=>blockKinds[x.type]).map(x=>{const p=previous.get(x._psId)||{};const kind=blockKinds[x.type];const b={...p,id:x._psId,kind,at:p.at??e.links.length,title:x.title||''};
   if(kind==='text')b.body=x.value||'';else if(kind==='image')b.img=safeImage(x.value);else b.url=x.value||'';return b;});
  const extras=list(e.blocks).filter(b=>!blockTypes[b.kind]);
  e.blocks=[...mapped,...extras];
 }
 if(changed('style'))e.btnStyle=['solid','outline','glass'].includes(d.style)?d.style:'glass';
 if(changed('shape'))e.shape=({pill:'999px',rounded:'26px',square:'8px'})[d.shape]||e.shape;
 if(changed('color'))e.btn=color(d.color,e.btn);
 if(changed('textColor'))e.bt=color(d.textColor,e.bt);
 if(changed('font')){const n=fonts.indexOf(d.font);if(n>=0)e.font=n;else if(d.font==='Times New Roman')e.font=1;else if(d.font==='Verdana')e.font=0}
 if(changed('animation'))e.anim=({rise:'slide',slide:'slide',none:'none',fade:'fade',pop:'pop'})[d.animation]||e.anim;
 if(changed('layout'))e.listLayout=d.layout==='grid'?'grid':'list';
 if(changed('background')){if(d.background==='neutral')e.wall={type:'solid',a:'#202020'};else if(backgrounds[d.background])e.wall={type:'image',a:'#000000',img:backgrounds[d.background]};else if(d.background==='dark')e.wall={type:'gradient',a:'#1a1a22',b:'#363c51'};else if(d.background==='light')e.wall={type:'gradient',a:'#bbc2d0',b:'#a28e96'};}
 if(['style','shape','color','textColor','font','background'].some(changed))e.theme='custom';
}
function applyE(rec,old,force){
 const e=rec.editor,d=rec.dashboard;
 const changed=k=>force||!same(e[k],old[k]);
 if(changed('name'))d.name=e.name;
 if(changed('bio'))d.bio=e.bio;
 if(changed('image'))d.avatar=safeImage(e.image);
 if(changed('set')){d.username=e.set?.slug??d.username;d.domain=e.set?.domain||'';}
 if(changed('links')){
  e.links=normalizeIds(list(e.links),'id');
  const prev=new Map(list(d.links).map(x=>[x._psId,x]));
  d.links=e.links.map(x=>({...prev.get(x.id),_psId:x.id,title:x.label||'',url:x.url||'',on:!x.hide,icon:x.type==='x'?'twitter':x.type==='custom'?(x.ik||'link'):(x.type||'link')}));
 }
 if(changed('socials')){
  e.socials=normalizeIds(list(e.socials),'id');
  const seen=new Set(),mapped=[];
  for(const s of e.socials){let k=s._psKey||dashboardKey(s.key||'custom');if(['__proto__','prototype','constructor'].includes(k)||seen.has(k))k='custom-'+s.id;seen.add(k);s._psKey=k;mapped.push([k,s.url||'']);}
  d.socials=Object.fromEntries(mapped);
 }
 if(changed('blocks')){
  e.blocks=normalizeIds(list(e.blocks),'id');
  const previous=new Map(list(d.content).map(x=>[x._psId,x]));
  const mapped=e.blocks.filter(b=>blockTypes[b.kind]).map(b=>({...previous.get(b.id),_psId:b.id,type:blockTypes[b.kind],title:b.title||b.cap||'',value:b.kind==='text'?b.body||'':b.kind==='image'?b.img||'':b.url||''}));
  d.content=[...mapped,...list(d.content).filter(x=>!blockKinds[x.type])];
 }
 if(changed('btnStyle'))d.style=e.btnStyle;
 if(changed('shape'))d.shape=({'999px':'pill','26px':'rounded','8px':'square'})[e.shape]||d.shape;
 if(changed('btn'))d.color=color(e.btn,d.color);
 if(changed('bt'))d.textColor=color(e.bt,d.textColor);
 if(changed('font'))d.font=fonts[e.font]||d.font;
 if(changed('anim'))d.animation=e.anim==='slide'?'rise':e.anim;
 if(changed('listLayout'))d.layout=e.listLayout==='grid'?'grid':'list';
 if(changed('wall')){d.editorWall=copy(e.wall);d.background=e.wall?.type==='solid'&&e.wall.a==='#202020'?'neutral':Object.keys(backgrounds).find(k=>backgrounds[k]===e.wall?.img)||'custom';}
}
function initial(a=legacy(LEGACY_D),b=legacy(LEGACY_E)){
 const rec={schema:1,revision:0,dashboard:{...copy(D),...(a||{})},editor:{...copy(E),...(b||{})}};
 rec.editor.set={...copy(E.set),...(rec.editor.set||{})};
 rec.dashboard.links=normalizeIds(list(rec.dashboard.links),'_psId');
 rec.dashboard.content=normalizeIds(list(rec.dashboard.content),'_psId');
 if(b){
  // The richer editor is the authority for common fields if both old records exist.
  // Old keys remain untouched for recovery, including conflicting dashboard values.
  applyE(rec,{},true);
 }else applyD(rec,{},true);
 return rec;
}
let cloudRecord, cloudWrite, saving=false;
function connect(row, writer){
 if(typeof writer!=='function')throw new Error('Missing cloud writer');
 if(row && (!Number.isSafeInteger(row.revision)||row.revision<1||row.document?.schema!==1||
    !obj(row.document.dashboard)||!obj(row.document.editor)))throw new Error('Unsupported cloud draft');
 cloudRecord=row?{...copy(row.document),revision:row.revision}:initial(null,null);
 cloudWrite=writer;
}
function load(){
 if(cloudWrite)return copy(cloudRecord);
 const rec=read(KEY);
 if(!rec)return initial();
 if(rec.schema!==1||!Number.isInteger(rec.revision)||!obj(rec.dashboard)||!obj(rec.editor))throw new Error('Unsupported project data; existing data has not been overwritten.');
 return rec;
}
function open(view){const r=load();return {revision:r.revision,state:copy(r[view])}}
function save(view,state,revision){
 if(!['dashboard','editor'].includes(view)||!obj(state))throw new Error('Invalid project update');
 const r=load();
 if(r.revision!==revision)throw new Error('This profile changed in another tab. Reload before saving; your changes have not been saved.');
 const old=copy(r[view]);r[view]=copy(state);
 if(view==='dashboard')applyD(r,old,false);else applyE(r,old,false);
 if(cloudWrite){
  if(saving)throw new Error('A save is already in progress.');
  saving=true;
  const document={schema:1,dashboard:r.dashboard,editor:r.editor};
  const base={schema:1,dashboard:cloudRecord.dashboard,editor:cloudRecord.editor};
  return Promise.resolve().then(()=>cloudWrite(revision,document,base)).then(next=>{
   if(obj(next)){
    if(!Number.isSafeInteger(next.revision)||next.revision<=revision||next.document?.schema!==1||
       !obj(next.document.dashboard)||!obj(next.document.editor))throw new Error('Unexpected recovered draft');
    cloudRecord={...copy(next.document),revision:next.revision};
    return {...open(view),recovered:true};
   }
   if(!Number.isSafeInteger(next)||next!==revision+1)throw new Error('Unexpected cloud revision');
   r.revision=next;cloudRecord=r;
   return {revision:next,state:copy(r[view])};
  }).finally(()=>{saving=false});
 }
 if(same(old,r[view])&&root.localStorage.getItem(KEY)!==null)return {revision:r.revision,state:copy(r[view])};
 r.revision++;
 root.localStorage.setItem(KEY,JSON.stringify(r));
 return {revision:r.revision,state:copy(r[view])};
}
// Derived avatars are presentation only: never written into draft fields or uploaded.
function avatarInitials(name){
 const words=String(name??'').trim().split(/\s+/u).filter(word=>/[\p{L}\p{N}]/u.test(word));
 const initial=word=>{
  const first=word.match(/[\p{L}\p{N}]/u);
  if(!first)return '';
  const rest=word.slice(first.index);
  const grapheme=typeof Intl.Segmenter==='function'
   ?new Intl.Segmenter(undefined,{granularity:'grapheme'}).segment(rest)[Symbol.iterator]().next().value.segment
   :Array.from(rest)[0];
  return grapheme.toUpperCase();
 };
 return words.length?initial(words[0])+(words.length>1?initial(words[words.length-1]):''):'';
}
function avatar(image,name){
 const photo=safeImage(image);
 if(photo)return photo;
 const initials=avatarInitials(name);
 const escapeXML=value=>value.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
 const art=initials
  ?'<text x="64" y="64" dy=".34em" text-anchor="middle" font-family="Arial,sans-serif" font-size="'+(Array.from(initials).length>2?36:46)+'" font-weight="500" fill="#353537">'+escapeXML(initials)+'</text>'
  :'<circle cx="64" cy="45" r="19" fill="#929398"/><path d="M17 119v-5c0-26 21-44 47-44s47 18 47 44v5z" fill="#929398"/>';
 const svg='<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128"><rect width="128" height="128" fill="#e5e5e7"/>'+art+'</svg>';
 return 'data:image/svg+xml,'+encodeURIComponent(svg).replace(/['()]/g,c=>'%'+c.charCodeAt(0).toString(16).toUpperCase());
}
root.PaperStishProject=Object.freeze({key:KEY,open,save,connect,avatar,avatarInitials,defaults:view=>copy(view==='dashboard'?D:E)});
})(globalThis);
