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
/* Append-only font IDs. The legacy IDs 0–5 must never change. */
const FONT_ROWS=[["DM Sans","Modern","google",[400,500,600,700]],["Manrope","Modern","google",[400,500,600,700]],["Poppins","Modern","google",[400,500,600,700]],["Montserrat","Modern","google",[400,500,600,700]],["Outfit","Modern","google",[400,500,600,700]],["Figtree","Modern","google",[400,500,600,700]],["Plus Jakarta Sans","Modern","google",[400,500,600,700]],["Urbanist","Modern","google",[400,500,600,700]],["Sora","Modern","google",[400,500,600,700]],["Lato","Modern","google",[400,700]],["Satoshi","Modern","fontshare",[400,500,600,700]],["Instrument Sans","Modern","google",[400,500,600,700]],["Geist","Modern","google",[400,500,600,700]],["Switzer","Modern","fontshare",[400,500,600,700]],["Inter","Modern","google",[400,500,600,700]],["Archivo","Modern","google",[400,500,600,700]],["Cabinet Grotesk","Modern","fontshare",[400,500,600,700]],["Cal Sans","Modern","google",[400]],["Karla","Modern","google",[400,500,600,700]],["Source Sans 3","Modern","google",[400,500,600,700]],["Lexend","Modern","google",[400,500,600,700]],["Playfair Display","Serif & editorial","google",[400,500,600,700]],["Cormorant Garamond","Serif & editorial","google",[400,500,600,700]],["Bodoni Moda","Serif & editorial","google",[400,500,600,700]],["Cinzel","Serif & editorial","google",[400,500,600,700]],["Libre Baskerville","Serif & editorial","google",[400,500,600,700]],["Lora","Serif & editorial","google",[400,500,600,700]],["Prata","Serif & editorial","google",[400]],["DM Serif Display","Serif & editorial","google",[400]],["Marcellus","Serif & editorial","google",[400]],["Instrument Serif","Serif & editorial","google",[400]],["EB Garamond","Serif & editorial","google",[400,500,600,700]],["Cormorant","Serif & editorial","google",[400,500,600,700]],["Crimson Pro","Serif & editorial","google",[400,500,600,700]],["Libre Caslon Text","Serif & editorial","google",[400,700]],["Newsreader","Serif & editorial","google",[400,500,600,700]],["Merriweather","Serif & editorial","google",[400,500,600,700]],["Source Serif 4","Serif & editorial","google",[400,500,600,700]],["Alegreya","Serif & editorial","google",[400,500,600,700]],["Anton","Display","google",[400]],["Bebas Neue","Display","google",[400]],["Oswald","Display","google",[400,500,600,700]],["Barlow Condensed","Display","google",[400,500,600,700]],["Archivo Black","Display","google",[400]],["Unbounded","Display","google",[400,500,600,700]],["Syne","Display","google",[400,500,600,700]],["Russo One","Display","google",[400]],["Anybody","Display","google",[400,500,600,700]],["Alfa Slab One","Display","google",[400]],["Clash Display","Display","fontshare",[400,500,600,700]],["Abril Fatface","Display","google",[400]],["UnifrakturMaguntia","Display","google",[400]],["Caveat","Handwritten","google",[400,500,600,700]],["Dancing Script","Handwritten","google",[400,500,600,700]],["Great Vibes","Handwritten","google",[400]],["Allura","Handwritten","google",[400]],["Sacramento","Handwritten","google",[400]],["Pacifico","Handwritten","google",[400]],["Satisfy","Handwritten","google",[400]],["Parisienne","Handwritten","google",[400]],["Kalam","Handwritten","google",[400,700]],["Indie Flower","Handwritten","google",[400]],["Quicksand","Rounded","google",[400,500,600,700]],["Nunito","Rounded","google",[400,500,600,700]],["Comfortaa","Rounded","google",[400,500,600,700]],["Fredoka","Rounded","google",[400,500,600,700]],["Rubik","Rounded","google",[400,500,600,700]],["Space Mono","Monospace","google",[400,700]],["JetBrains Mono","Monospace","google",[400,500,600,700]],["Press Start 2P","Monospace","google",[400]],["Fira Code","Monospace","google",[400,500,600,700]],["IBM Plex Mono","Monospace","google",[400,500,600,700]]];
const fontCatalog=Object.freeze(FONT_ROWS.map(([name,category,provider,weights],i)=>Object.freeze({id:i+6,name,category,provider,weights:Object.freeze(weights),css:"'"+name+"',"+(category==='Serif & editorial'?'Georgia,serif':category==='Handwritten'?'cursive':category==='Monospace'?'monospace':'sans-serif')})));
const fontEntry=id=>fontCatalog.find(f=>f.id===Number(id));
const fontByName=name=>fontCatalog.find(f=>f.name===name);
function fontUrl(id){
 const f=fontEntry(id);if(!f)return null;
 if(f.provider==='fontshare')return 'https://api.fontshare.com/v2/css?f[]='+f.name.toLowerCase().replace(/ /g,'-')+'@'+f.weights.join(',')+'&display=swap';
 return 'https://fonts.googleapis.com/css2?family='+encodeURIComponent(f.name).replace(/%20/g,'+')+(f.weights.length===1?'':':wght@'+f.weights.join(';'))+'&display=swap';
}
const fontLoads=new Map();
function loadFont(id){
 const f=fontEntry(id);if(!f||!root.document)return Promise.resolve(false);
 if(fontLoads.has(f.id))return fontLoads.get(f.id);
 const promise=new Promise(resolve=>{
  const link=root.document.createElement('link');link.rel='stylesheet';link.href=fontUrl(f.id);link.referrerPolicy='no-referrer';
  link.onload=async()=>{try{const faces=await root.document.fonts.load('400 24px "'+f.name+'"','Aa');resolve(faces.length>0)}catch{resolve(false)}};
  link.onerror=()=>resolve(false);root.document.head.append(link);
 });
 fontLoads.set(f.id,promise);return promise;
}
root.PaperStishFonts=Object.freeze({catalog:fontCatalog,entry:fontEntry,byName:fontByName,url:fontUrl,load:loadFont});
const fonts=['Arial','Georgia','Trebuchet MS','Courier New','Arial Black','UserFont',...fontCatalog.map(f=>f.name)];
const backgrounds={sky:'assets/images/dashboard-8.jpg',mountain:'assets/images/dashboard-2.jpg',ocean:'assets/images/dashboard-3.jpg'};
// One representation for music in the dashboard, editor, offline export and public snapshot.
const vinylOptions=Object.freeze({
 musicStyle:[['vinyl','Music disk'],['link','Simple link']],
 sleeveShape:[['square','Square'],['rounded','Rounded'],['circle','Circle'],['disk','Disk only']],
 diskMode:[['label','Center label'],['picture','Full disk'],['black','Black']],
 spinSpeed:[['normal','Normal'],['slow','Slow'],['fast','Fast']]
});
function musicFields(row,previous={}){
 const result={};
 for(const [key,options] of Object.entries(vinylOptions)){
  const val=row[key]??previous[key];
  result[key]=options.some(([v])=>v===val)?val:key==='musicStyle'?'link':options[0][0];
 }
 for(const key of ['thumb','diskArt'])result[key]=safeImage(row[key]??previous[key]);
 result.sub=String(row.sub??previous.sub??'');
 return result;
}
function vinyl(row,artOnly=false){
 const m=musicFields(row);
 const escape=s=>String(s||'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
 // Use only uploaded raster data for CSS. The cover is stored once even when it is also the label.
 const art=s=>s.startsWith('data:image/')?s:'';
 const sleeve=m.sleeveShape!=='disk', cover=art(m.thumb);
 const disk=m.diskMode==='black'?'':art(m.diskArt)||cover;
 const vars=[];
 if(sleeve&&cover)vars.push('--hv-cover:url('+cover+')');
 if(disk)vars.push('--hv-art:'+(sleeve&&cover===disk?'var(--hv-cover)':'url('+disk+')'));
 const title=escape(row.title),artist=escape(m.sub);
 let url='';
 try{const u=new URL(row.url??row.value);if(['https:','http:'].includes(u.protocol)&&!u.username&&!u.password)url=escape(u.href)}catch{}
 const text=artOnly?'':`${title||url?`<strong>${title||'Listen now'}</strong>`:''}${artist?`<small>${artist}</small>`:''}`;
 const caption=text&&url?`<a class="hv-track" href="${url}" target="_blank" rel="noopener noreferrer">${text}<span aria-hidden="true">↗</span></a>`:text?`<div class="hv-track">${text}</div>`:'';
 return `<div class="ps-record hv-${m.sleeveShape} hv-${m.diskMode} hv-${m.spinSpeed}">
  <label class="hv-control">
   <input type="checkbox" class="hv-toggle" aria-label="Spin record${title?' · '+title:''}">
   <span class="hybrid-vinyl" style="${vars.join(';')}" aria-hidden="true">
    <span class="hv-disk-wrap"><span class="hv-disk-rotor">${disk?'<span class="hv-art"></span>':''}</span></span>
    ${sleeve?'<span class="hv-sleeve"><span class="hv-sleeve-overlay"></span></span>':''}
   </span>
   <span class="hv-motion" aria-hidden="true"><span>Spin</span><span>Pause</span></span>
  </label>${caption}</div>`;
}
const blockKinds={Text:'text',Image:'image',Video:'video',Music:'music',Product:'productLink','Embed link':'webLink'};
const blockTypes={text:'Text',image:'Image',video:'Video',music:'Music',productLink:'Product',webLink:'Embed link'};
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
 if(changed('shopCard')&&obj(d.shopCard))e.shopCard=copy(d.shopCard);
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
   if(kind==='music')Object.assign(b,musicFields(x,p));
   if(kind==='text')b.body=x.value||'';else if(kind==='image'){b.img=safeImage(x.value);b.cap=b.title;delete b.title;}else b.url=x.value||'';return b;});
  // Keep editor-only dividers, countdowns and other blocks in their existing positions.
  const remaining=new Map(mapped.map(b=>[b.id,b]));
  e.blocks=list(e.blocks).flatMap(b=>{
   if(!Object.hasOwn(blockTypes,b.kind))return [b];
   const item=remaining.get(b.id);
   remaining.delete(b.id);
   return item?[item]:[];
  }).concat([...remaining.values()]);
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
 if(changed('shopCard')){if(obj(e.shopCard))d.shopCard=copy(e.shopCard);else delete d.shopCard;}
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
  const mapped=e.blocks.filter(b=>blockTypes[b.kind]).map(b=>({...previous.get(b.id),...(b.kind==='music'?musicFields(b):{}),_psId:b.id,type:blockTypes[b.kind],title:b.kind==='image'?(b.cap??b.title??''):b.title||'',value:b.kind==='text'?b.body||'':b.kind==='image'?b.img||'':b.url||''}));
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
// Older dashboards saved these links without creating the corresponding editor blocks.
function restoreContentLinks(rec){
 const blocks=list(rec.editor.blocks);
 const used=new Set(blocks.map(b=>b.id));
 for(const c of list(rec.dashboard.content)){
  if(!['Product','Embed link'].includes(c.type))continue;
  const kind=blockKinds[c.type];
  if(blocks.some(b=>b.kind===kind&&b.id===c._psId))continue;
  if(!Number.isSafeInteger(c._psId)||c._psId<=0||used.has(c._psId))c._psId=nextId(used);
  used.add(c._psId);
  blocks.push({kind,id:c._psId,title:c.title||'',url:c.value||'',at:list(rec.editor.links).length});
 }
 rec.editor.blocks=blocks;
}
function open(view){
 const r=load();restoreContentLinks(r);const state=copy(r[view]);
 // Backfill stable keys for existing products. The first dashboard save
 // persists these before any reordering. New products use independent UUIDs.
 if(view==='dashboard')list(state.shop?.products).forEach((item,i)=>{
  if(!/^([a-f0-9-]{36}|legacy-\d+)$/.test(item.id))item.id='legacy-'+i;
 });
 return {revision:r.revision,state};
}
function save(view,state,revision){
 if(!['dashboard','editor'].includes(view)||!obj(state))throw new Error('Invalid project update');
 const r=load();
 if(r.revision!==revision)throw new Error('This profile changed in another tab. Reload before saving; your changes have not been saved.');
 restoreContentLinks(r);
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
// Built-in portraits use ordinary asset references in the existing image fields.
// No gender inference, duplicate uploads, or schema migration.
const portraits=Object.freeze([
 Object.freeze({label:'Male avatar',path:'assets/images/avatar-portrait-male.webp',hero:'assets/images/avatar-hero-male.webp'}),
 Object.freeze({label:'Female avatar',path:'assets/images/avatar-portrait-female.webp',hero:'assets/images/avatar-hero-female.webp'})
]);
const isPortrait=path=>portraits.some(p=>p.path===path);
function avatar(image){
 const photo=safeImage(image)||portraits[0].path;
 return photo.startsWith('assets/images/')&&root.document?.baseURI?new URL(photo,root.document.baseURI).href:photo;
}
// Resolve the wide artwork only for a built-in photo. Store the original selection.
function heroPortrait(image){
 const preset=portraits.find(p=>p.path===(image||portraits[0].path));
 return preset?avatar(preset.hero):'';
}

// Use the shelf's own width as 100 units, just like the renderer's cqw values.
// Leave 3 units per edge. A page must fit even if its thinnest book opens.
function shelfPages(depths){
 const n=depths.length,plans=Array(n+1);
 plans[n]={count:0,cost:0};
 for(let i=n-1;i>=0;i--){
  let closed=0,extra=0;
  for(let j=i;j<n;j++){
   const depth=Math.min(15,Math.max(6,Number(depths[j])||8));
   closed+=depth+(j===i?0:2.3);
   extra=Math.max(extra,37.72-.72*depth,38-.66*depth);
   if(closed+extra>94)break;
   // Minimize page count, then balance unused space to avoid a lonely last book.
   const rest=plans[j+1],count=rest.count+1,cost=rest.cost+(94-closed-extra)**2;
   if(!plans[i]||count<plans[i].count||(count===plans[i].count&&cost<=plans[i].cost)){
    plans[i]={count,cost,end:j+1};
   }
  }
 }
 const pages=[];
 for(let i=0;i<n;i=plans[i].end)pages.push([i,plans[i].end]);
 return pages;
}
function shelfMarkup(uuid,depths,slots){
 const pages=shelfPages(depths);
 if(pages.length<2||!/^[a-f0-9-]{36}$/.test(uuid))return slots.join('');
 const id=i=>'ps-shelf-'+uuid+'-'+i;
 const step=(target,label,glyph)=>target<0||target>=pages.length
  ?'<span class="ax-shelf-end" aria-hidden="true">'+glyph+'</span>'
  :`<a class="ax-shelf-step" href="#${id(target)}" aria-label="${label} books">${glyph}</a>`;
 return pages.map(([from,to],i)=>`<div class="ax-shelf-page" id="${id(i)}">
  <div class="ax-book-row">${slots.slice(from,to).join('')}</div>
  <div class="ax-shelf-nav">${step(i-1,'Previous','‹')}<span aria-label="Page ${i+1} of ${pages.length}">${i+1} / ${pages.length}</span>${step(i+1,'Next','›')}</div>
 </div>`).join('');
}

root.PaperStishProject=Object.freeze({shelfPages,shelfMarkup,key:KEY,open,save,connect,vinyl,vinylOptions,musicFields,avatar,heroPortrait,portraits,isPortrait,defaults:view=>copy(view==='dashboard'?D:E)});
})(globalThis);
