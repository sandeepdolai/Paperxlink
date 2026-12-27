// View state belongs to the sheet. Only artwork and style values go in the draft.
globalThis.createIconEditor = function(api){
 const model=PaperStishIcon, $=id=>document.getElementById(id), esc=api.escape;
 const tabs=['Source','Crop','Size','Shape','Color','Adjust','Background','Border','Shadow','Position','Motion','Opacity','Styles'];
 const root=document.createElement('section');
 root.id='ix';root.hidden=true;root.setAttribute('aria-label','Icon and photo editor');
 $('sheet').append(root);
 let target=null,tab='Source',collection=null,clipboard=null,drag=null,serial=0;
 const state=()=>api.state(), social=()=>target?.type==='soc';
 const rows=()=>social()?state().socials:state().links;
 const current=()=>target&&rows()?.find(x=>x.id===target.id);
 const settings=x=>model.normalize(x.iconStyle,social()?state().el?.socials?.sz||22:32);
 const saved=()=>Array.isArray(state().savedIcons)?state().savedIcons:[];
 const names={upload:'Upload photo',logo:'Custom icon',library:'Icon Library',stickers:'Stickers',media:'Media Library',website:'Website icon',saved:'Saved icons',remove:'Remove icon'};
 const paths={
  upload:'M4 5h16v14H4z M4 16l5-5 4 4 3-3 4 4 M15 9h.01',
  logo:'M12 16V3m-5 5 5-5 5 5M4 14v5a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5',
  library:'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM17 14v6m-3-3h6',
  stickers:'M21 13V9a6 6 0 0 0-6-6H9a6 6 0 0 0-6 6v6a6 6 0 0 0 6 6h4l8-8ZM13 21v-4a4 4 0 0 1 4-4h4M8 9h.01M14 9h.01M8 13q1 1 2 1',
  media:'M3 7h7l2 2h9v10H3zM5 4h6l2 2h6',
  website:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM3 12h18M12 3q-8 9 0 18 8-9 0-18',
  saved:'M6 4h12v17l-6-4-6 4z',remove:'M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
  reset:'M4 10a8 8 0 1 1 1 7 M4 4v6h6',back:'M15 5l-7 7 7 7',check:'M5 12l5 5 9-10'
 };
 const glyph=k=>'<svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" stroke-width="1.75" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[k]+'"/></svg>';
 const button=(action,label,attrs='')=>'<button type="button" data-ix-action="'+action+'" '+attrs+'>'+label+'</button>';
 const symbol=(key,d)=>'<button type="button" class="ix-reset" data-ix-reset="'+key+'" aria-label="Reset '+d+'">'+glyph('reset')+'</button>';
 const cap=s=>s.charAt(0).toUpperCase()+s.slice(1);
 const empty=s=>'<p class="ix-note">'+s+'</p>';
 function media(){
  const s=state(),out=new Set(),add=v=>{if(model.raster(v))out.add(v)};
  [s.image,s.logo,s.wall?.img].forEach(add);
  for(const v of [...s.links,...(s.socials||[]),...(s.blocks||[]),...(s.stickers||[]),...(s.alexandrite?.items||[]),...saved()]){
   [v.icon,v.thumb,v.img,v.src,v.diskArt,v.iconBackground].forEach(add);
   if(Array.isArray(v.books))for(const book of v.books){add(book.cover);add(book.spine)}
  }
  for(const product of api.products()||[])for(const p of product.photos||[])add(p.src);
  return [...out];
 }
 function thumb(x,limit){
  if(x.iconOff||x.ip==='none')return glyph('upload');
  const d=settings(x),scale=limit/Math.max(d.width,d.height);
  return '<i class="ix-mini" style="transform:scale('+scale+')">'+api.draw({...x,ip:'left',iconStyle:{...d,offsetX:0,offsetY:0,motion:'none'}})+'</i>';
 }
 function gallery(){
  const stickers=collection==='stickers',book=collection==='saved';
  const list=stickers?api.stickers():book?saved():media();
  return '<div class="ix-sub">'+button('up',glyph('back')+' Back')+'<strong>'+(book?'Saved icons':stickers?'Stickers':collection==='wall'?'Background image':'Profile media')+'</strong></div>'+
    (!list.length?empty(book?'Save an icon from Source to reuse it here.':'Upload a photo first. Images from this profile will appear here.'):'<div class="ix-grid">'+list.map((v,i)=>{
     const name=stickers?v.name:(book?'Saved icon ':'Image ')+(i+1);
     const art=book?thumb(v,34):'<img alt="" loading="lazy" src="'+esc(stickers?v.src:v)+'">';
     return '<div>'+button('pick',art,'aria-label="'+esc(name)+'" data-index="'+i+'"')+(book?button('forget','Remove','data-index="'+i+'" aria-label="Remove saved icon '+(i+1)+'"'):'')+'</div>';
    }).join('')+'</div>');
 }
 function controls(x){
  if(collection)return gallery();
  const d=settings(x),group=items=>'<div class="ix-group">'+items.join('')+'</div>';
  const choose=(key,values=model.options[key],active=d[key])=>group(values.map(v=>{
   const [value,label]=Array.isArray(v)?v:[v,cap(v)];
   return button('choice',label,'data-key="'+key+'" data-value="'+value+'" aria-pressed="'+(value===active)+'"');
  }));
  const toggle=(k,l)=>button('toggle',l,'data-key="'+k+'" aria-pressed="'+d[k]+'"');
  const range=(k,l,u='%',step=1)=>{
   const [min,max]=model.ranges[k],value=d[k];
   return '<div class="ix-row"><label for="ix-'+k+'">'+l+'</label><output for="ix-'+k+'">'+format(k,value,u)+'</output>'+symbol(k,l)+'</div>'+
    '<input class="rng" type="range" id="ix-'+k+'" data-ix-field="'+k+'" data-unit="'+u+'" min="'+min+'" max="'+max+'" step="'+step+'" value="'+value+'" style="--p:'+(value-min)*100/(max-min)+'%">';
  };
  const color=(k,l)=>'<div class="ix-row"><label for="ix-'+k+'">'+l+'</label><input aria-label="'+l+' hex" data-ix-hex="'+k+'" value="'+d[k]+'" maxlength="7" spellcheck="false"><input type="color" id="ix-'+k+'" data-ix-field="'+k+'" value="'+d[k]+'">'+symbol(k,l)+'</div>';
  const ink=(a,b,c,mode)=>mode==='gradient'?color(a,'Start color')+color(b,'End color')+range(c,'Angle','°'):color(a,'Color');
  switch(tab){
   case 'Source':return '<div class="ix-sources">'+Object.keys(names).map(k=>button(k,glyph(k)+names[k])).join('')+'</div>'+
    group([button('save',glyph('saved')+' Save for reuse',x.iconOff||x.ip==='none'?'disabled':''),button('automatic','Automatic')])+
    empty('JPEG, PNG, GIF or WebP. Originals stay in your draft. Edited photos publish as still images.');
   case 'Crop':return '<div class="ix-crop" aria-label="Drag to position artwork"><div id="ix-canvas">'+thumb(x,102)+'</div></div>'+
    choose('fit',[['cover','Fill'],['contain','Fit']])+range('zoom','Zoom')+
    group([toggle('flipX','Flip horizontal'),toggle('flipY','Flip vertical')])+range('rotation','Rotation','°')+range('panX','Pan X')+range('panY','Pan Y');
   case 'Size':return group([toggle('locked',d.locked?'Ratio locked':'Lock ratio')])+range('width','Width','px')+range('height','Height','px')+range('padding','Padding');
   case 'Shape':return choose('shape',[['square','Square'],['round','Rounded'],['circle','Circle']],d.radius===0?'square':d.radius===50&&d.width===d.height?'circle':d.radius===16?'round':'')+range('radius','Corner radius');
   case 'Color':return choose('color')+(d.color==='original'?empty('Keep the original colors or apply a solid or gradient tint.'):ink('ink','ink2','angle',d.color)+range('tint','Tint strength'));
   case 'Adjust':return range('brightness','Brightness')+range('contrast','Contrast')+range('saturation','Saturation')+range('blur','Blur','px');
   case 'Background':return choose('background',[['clear','Clear'],['solid','Solid'],['gradient','Gradient'],['image','Image']])+
    (d.background==='image'?group([button('background',glyph('upload')+' Upload'),button('wall',glyph('media')+' Media')])+(x.iconBackground?button('clearWall','Remove image'):empty('Choose a background photo.')):d.background==='clear'?'':ink('paper','paper2','bgAngle',d.background));
   case 'Border':return choose('edge')+range('border','Thickness','px')+color('line','Border color');
   case 'Shadow':return group([toggle('shadow',d.shadow?'Shadow on':'Add shadow')])+(d.shadow?color('shade','Shadow color')+range('strength','Opacity')+range('softness','Blur','px')+range('spread','Spread','px')+range('shadowX','Horizontal','px')+range('shadowY','Vertical','px'):'');
   case 'Position':return (social()?'':choose('position',['left','top','right'],x.ip||state().iconPos||'left'))+range('offsetX','Horizontal','px')+range('offsetY','Vertical','px');
   case 'Motion':return choose('motion')+(d.motion==='none'?'':range('speed','Duration','s')+empty('Visitors who prefer reduced motion see a still icon.'));
   case 'Opacity':return range('opacity','Opacity');
   case 'Styles':return '<div class="ix-sources">'+button('copy','Copy style')+button('paste','Paste style',clipboard?'':'disabled')+button('apply','Apply to all '+(social()?'socials':'links'))+button('reset','Reset style')+'</div>'+empty('Styles include the frame, background, crop and effects. Each link keeps its own artwork and destination.');
  }
 }
 function format(k,v,u){return (k==='speed'?(v/10).toFixed(1):v)+u}
 function paint(keep=false){
  const x=current();if(!x)return close();
  const y=keep?$('ix-body')?.scrollTop:0;
  const prior=root.querySelector('.ix-tabs')?.scrollLeft||0;
  root.innerHTML='<div class="ix-head"><div id="ix-sample">'+thumb(x,33)+'</div><strong>Icon &amp; photo</strong>'+button('done','Done')+'</div>'+
   '<div class="ix-tabs" role="group" aria-label="Editing tools">'+tabs.map(t=>button('tab',t,'data-tool="'+t+'" aria-pressed="'+(t===tab)+'"')).join('')+'</div>'+
   '<div id="ix-body">'+controls(x)+'</div>';
  const rail=root.querySelector('.ix-tabs'),active=rail.querySelector('[aria-pressed=true]');
  rail.scrollLeft=prior;
  if(active.offsetLeft<rail.scrollLeft+10||active.offsetLeft+active.offsetWidth>rail.scrollLeft+rail.clientWidth-10)
   rail.scrollLeft=active.offsetLeft-(rail.clientWidth-active.offsetWidth)/2;
  $('ix-body').scrollTop=y||0;
 }
 function close(){
  serial++;target=collection=drag=null;
  root.hidden=true;root.replaceChildren();$('sheet').classList.remove('ix-open');
  api.dismissLibrary();
 }
 // Scroll only the preview, accounting for the mobile card's scale and the sheet.
 function reveal(){
  const row=current();if(!row)return;
  const sc=$('scroll'),el=sc.querySelector(social()?'[data-social-id="'+row.id+'"]':'[data-lid="'+row.id+'"]');
  if(!el||!el.getClientRects().length)return;
  const frame=sc.getBoundingClientRect(),sheet=$('sheet').getBoundingClientRect(),rect=el.getBoundingClientRect();
  const bottom=sheet.right>frame.left&&sheet.left<frame.right?Math.min(frame.bottom,sheet.top):frame.bottom;
  if(rect.top>=frame.top+16&&rect.bottom<=bottom-20)return;
  const dy=rect.top+rect.height/2-(frame.top+bottom)/2;
  sc.scrollTop+=dy*sc.clientWidth/Math.max(1,frame.width);
 }
 $('sheet').addEventListener('transitionend',e=>{if(e.target===$('sheet')&&target)reveal()});
 window.addEventListener('resize',()=>{if(target)requestAnimationFrame(reveal)});
 function open(type,id,tool='Source'){
  close();target={type,id};tab=tool;api.checkpoint();
  root.hidden=false;$('sheet').classList.add('ix-open');paint();
  root.querySelector('[data-ix-action="done"]')?.focus({preventScroll:true});reveal();
 }
 function replaceSource(x,data){
  if(data.ip==='none')delete data.ip;
  Object.assign(x,{icon:'',ie:'',ik:'',psBrand:'',iconSticker:'',iconAuto:false,iconOff:false},data);
  if(!social()&&(x.ip||state().iconPos)==='none')x.ip='left';
  if(!x.iconStyle){
   x.iconStyle=settings(x);
   if(!data.icon&&!data.iconSticker)x.iconStyle.radius=0;
  }
 }
 function commit(keep=false){api.update();paint(keep);reveal()}
 function applyArtwork(data,tool){
  const x=current();if(!x)return;
  replaceSource(x,data);
  collection=null;tab=tool||'Source';commit();
 }
 function updateFrame(x){
  const node=api.node(x,social());
  if(node)node.innerHTML=api.draw(x);
  $('ix-sample').innerHTML=thumb(x,33);
  if($('ix-canvas'))$('ix-canvas').innerHTML=thumb(x,102);
 }
 function field(x,k,v){
  const d=settings(x);
  if(d.locked&&['width','height'].includes(k)){
   const other=k==='width'?'height':'width';
   const ratio=Number(x.iconRatio)||d.width/d.height;
   d[other]=Math.max(12,Math.min(112,Math.round(k==='width'?v/ratio:v*ratio)));
   v=Math.max(12,Math.min(112,Math.round(k==='width'?d[other]*ratio:d[other]/ratio)));
  }
  d[k]=v;x.iconStyle=model.normalize(d);
 }
 function reflect(x){
  const d=settings(x);
  for(const el of root.querySelectorAll('[data-ix-field]')){
   const k=el.dataset.ixField,v=d[k];el.value=v;
   if(el.type==='range'){
    el.style.setProperty('--p',(v-el.min)*100/(el.max-el.min)+'%');
    el.previousElementSibling.querySelector('output').textContent=format(k,v,el.dataset.unit);
   }else el.parentElement.querySelector('[data-ix-hex]').value=v;
  }
  updateFrame(x);
 }
 let queued=0;
 function schedule(x){
  if(!queued)queued=requestAnimationFrame(()=>{queued=0;if(current()===x)reflect(x)});
 }
 function finish(){
  if(!target)return;
  api.update();reveal();
 }
 root.addEventListener('input',e=>{
  const el=e.target,x=current(),k=el.dataset.ixField||el.dataset.ixHex;
  if(!k||!x)return;
  if(el.dataset.ixHex&&!/^#[a-f0-9]{6}$/i.test(el.value))return;
  field(x,k,el.type==='range'?+el.value:el.value);
  schedule(x);
 });
 root.addEventListener('change',e=>{
  if(e.target.dataset.ixHex||e.target.dataset.ixField){reflect(current());finish()}
 });
 root.addEventListener('pointerdown',e=>{
  const area=e.target.closest('.ix-crop');if(!area||!e.isPrimary)return;
  const d=settings(current());
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,d};
  area.setPointerCapture(e.pointerId);
 });
 root.addEventListener('pointermove',e=>{
  if(!drag||e.pointerId!==drag.id)return;
  const {d,x,y}=drag,scale=Math.max(d.width,d.height)/102*100/(1-d.padding/50);
  const row=current();
  field(row,'panX',d.panX+(e.clientX-x)*scale/d.width);
  field(row,'panY',d.panY+(e.clientY-y)*scale/d.height);
  schedule(row);
 });
 const endDrag=e=>{if(drag&&drag.id===e.pointerId){drag=null;finish()}};
 for(const name of ['pointerup','pointercancel','lostpointercapture'])root.addEventListener(name,endDrag);
 const file=document.createElement('input');file.type='file';file.accept='image/png,image/jpeg,image/webp,image/gif';file.hidden=true;file.id='ix-upload';document.body.append(file);
 let dest;
 file.onchange=()=>{
  const f=file.files[0],x=current(),kind=dest,key=++serial;file.value='';
  if(!f||!x)return;
  api.read(f,async src=>{
   if(key!==serial||current()!==x)return;
   api.busy(1);
   try{
    const image=new Image();image.src=src;
    await image.decode();
   }catch{
    if(key===serial&&current()===x)api.toast('Could not open this image. Choose another file.');
    return;
   }finally{api.busy(-1)}
   if(key!==serial||current()!==x)return;
   if(kind==='background'){x.iconBackground=src;field(x,'background','image');commit()}
   else{
    const replacing=!!x.iconStyle;
    replaceSource(x,{icon:src});
    if(!replacing)field(x,'fit',kind==='logo'?'contain':'cover');
    tab='Crop';commit();
   }
  });
 };
 async function website(x){
  const host=model.domain(x.url);
  if(!host){api.toast('Enter a website URL first.');return}
  if(model.brand(x.url)){applyArtwork({iconAuto:true});return}
  if(!confirm('Look up the website icon for '+host+'? Only the domain will be sent to Google.'))return;
  const key=++serial;api.busy(1);
  try{
   const r=await fetch('/api/link-icon?domain='+encodeURIComponent(host),{signal:AbortSignal.timeout(6500)});
   if(!r.ok)throw Error();
   const {icon}=await r.json();if(!model.raster(icon))throw Error();
   if(key===serial&&current()===x)applyArtwork({icon});
  }catch{if(key===serial)api.toast('No website icon found. Choose an icon or photo.')}
  finally{api.busy(-1)}
 }
 function style(x){return {iconStyle:settings(x),iconBackground:x.iconBackground||'',iconRatio:x.iconRatio||0,...(social()?{}:{ip:x.ip||state().iconPos||'left'})}}
 function record(x){
  const {icon,ie,ik,psBrand,iconSticker,iconAuto}=x;
  return {icon,ie,ik,psBrand,iconSticker,iconAuto,...style(x)};
 }
 root.addEventListener('click',e=>{
  const b=e.target.closest('button'),x=current();if(!b||!x)return;
  const {ixAction:a,key,value,tool,index,ixReset}=b.dataset;
  const d=settings(x);serial++;
  if(ixReset){field(x,ixReset,settings({})[ixReset]);return commit(true)}
  if(a==='done'){const back=social()?'sico':'lico';close();api.back();$('sb').querySelector('[data-act="'+back+'"]')?.focus({preventScroll:true});return}
  if(a==='tab'){tab=tool;collection=null;paint();root.querySelector('[data-tool="'+tool+'"]').focus({preventScroll:true});return}
  if(a==='library')return api.library(target.type,target.id);
  if(a==='website')return website(x);
  if(['upload','logo','background'].includes(a)){dest=a;file.click();return}
  if(['media','wall','stickers','saved'].includes(a)){collection=a;return paint()}
  if(a==='up'){collection=null;return paint()}
  if(a==='pick'){
   if(collection==='stickers')return applyArtwork({iconSticker:api.stickers()[index].id});
   if(collection==='saved')return applyArtwork(structuredClone(saved()[index]));
   const src=media()[index];if(!src)return;
   if(collection!=='wall')return applyArtwork({icon:src},'Crop');
   collection=null;x.iconBackground=src;field(x,'background','image');
  }else if(a==='forget'){saved().splice(+index,1)}
  else if(a==='automatic')return applyArtwork({iconAuto:true});
  else if(a==='clearWall'){delete x.iconBackground;field(x,'background','clear')}
  else if(a==='remove'){
   for(const k of ['icon','ie','ik','psBrand','iconSticker','iconAuto'])delete x[k];
   if(social()){x.iconOff=true}else x.ip='none';
  }else if(a==='save'){
   const entry=record(x);
   if(!x.icon&&!x.ik&&!x.ie&&!x.psBrand&&!x.iconSticker){
    entry.psBrand=model.brand(x.url)||x.key||x.type;
    entry.iconAuto=false;
   }
   state().savedIcons=[entry,...saved().filter(v=>JSON.stringify(v)!==JSON.stringify(entry))];
   api.toast('Added to saved icons');
  }else if(a==='copy'){clipboard=style(x);api.toast('Style copied');return paint(true)}
  else if(a==='paste'||a==='apply'){
   const src=a==='paste'?clipboard:style(x);
   if(!src)return;
   for(const row of a==='paste'?[x]:rows()){
    const next=structuredClone(src);
    if(social()||row.ip==='none'||next.ip==='none')delete next.ip;
    Object.assign(row,next);
   }
   api.toast(a==='paste'?'Style pasted':'Style applied');
  }else if(a==='reset'){delete x.iconStyle;delete x.iconBackground;delete x.iconRatio;if(x.ip!=='none')delete x.ip}
  else if(a==='toggle'){
   if(key==='locked')x.iconRatio=d.width/d.height;
   field(x,key,!d[key]);
  }else if(a==='choice'){
   if(key==='shape'){
    d.radius=value==='square'?0:value==='circle'?50:16;
    if(value==='circle'){d.height=d.width;x.iconRatio=1;d.locked=true}
    x.iconStyle=d;
   }else if(key==='position')x.ip=value;
   else{
    if(key==='color'&&d.color==='original'&&x.icon)d.tint=42;
    if(key==='edge'&&!d.border)d.border=2;
    d[key]=value;x.iconStyle=d;
   }
  }else return;
  commit(true);
 });
 document.addEventListener('keydown',e=>{
  if(e.key!=='Escape'||!target)return;
  if(!$('icpk').hidden){$('icx').click();return}
  if(collection){collection=null;paint()}else root.querySelector('[data-ix-action="done"]').click();
 });
 return {open,close,paint,active:()=>!!target,resume:()=>target&&{...target,tab},replaceSource};
};
