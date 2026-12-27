// One renderer for the editor, dashboard preview and scriptless public snapshots.
// Bound all draft values before interpolating them into CSS.
globalThis.PaperStishIcon = (() => {
 const ranges = {
  width:[12,112,32], height:[12,112,32], padding:[0,40,0], radius:[0,50,16],
  zoom:[25,400,100], panX:[-100,100,0], panY:[-100,100,0], rotation:[-180,180,0],
  brightness:[0,200,100], contrast:[0,200,100], saturation:[0,250,100], blur:[0,12,0],
  opacity:[0,100,100], tint:[0,100,100], angle:[0,360,135], bgAngle:[0,360,135],
  border:[0,12,0], shadowX:[-40,40,0], shadowY:[-40,40,4], softness:[0,40,10],
  spread:[-10,24,0], strength:[0,100,32], offsetX:[-60,60,0], offsetY:[-60,60,0],
  speed:[5,100,24]
 };
 const colors={ink:'#2762ee',ink2:'#ec56ae',paper:'#ffffff',paper2:'#80baff',line:'#ffffff',shade:'#000000'};
 const options={
  fit:['cover','contain'], color:['original','solid','gradient'], background:['clear','solid','gradient','image'],
  edge:['solid','dashed','dotted','double'], motion:['none','pulse','bounce','spin','float']
 };
 const raster = src => typeof src==='string' && /^data:image\/(?:png|jpeg|gif|webp);base64,[a-z0-9+/]+=*$/i.test(src);
 function normalize(input={},size=32){
  const s=input||{}, out={};
  size=Number.isFinite(size)?Math.min(112,Math.max(12,size)):32;
  for(const [k,[lo,hi,d]] of Object.entries(ranges)){
   const n=s[k];out[k]=Number.isFinite(n)?Math.min(hi,Math.max(lo,Math.round(n))):(['width','height'].includes(k)?size:d);
  }
  for(const [k,d] of Object.entries(colors))out[k]=/^#[0-9a-f]{6}$/i.test(String(s[k]))?String(s[k]):d;
  for(const [k,values] of Object.entries(options))out[k]=values.includes(s[k])?s[k]:values[0];
  for(const k of ['flipX','flipY','shadow','locked'])out[k]=s[k]===true;
  return out;
 }
 function domain(value){
  try{
   const raw=String(value||'').trim();
   if(!raw||raw.includes('@'))return '';
   const u=new URL(/^[a-z]+:/i.test(raw)?raw:'https://'+raw);
   const h=u.hostname.toLowerCase().replace(/^www\./,'');
   return /^https?:$/.test(u.protocol)&&h.length<=253&&/^(?:[a-z0-9][a-z0-9-]*\.)+[a-z]{2,63}$/.test(h)?h:'';
  }catch{return ''}
 }
 const brands={'instagram.com':'instagram','youtube.com':'youtube','youtu.be':'youtube','spotify.com':'spotify','tiktok.com':'tiktok','x.com':'x','twitter.com':'x'};
 function brand(url){
  const h=domain(url);
  return brands[Object.keys(brands).find(k=>h===k||h.endsWith('.'+k))]||'';
 }
 // Export only the visible pixels of an edited raster. Work on the detached
 // publication copy so saving, undo and the original private media stay intact.
 function pan(d,photo){
  const crop=photo&&d.fit==='cover';
  const shift=crop?Math.max(0,(d.zoom-100)/200):1;
  return {x:50-(crop?d.panX/2:0),y:50-(crop?d.panY/2:0),dx:d.panX*shift,dy:d.panY*shift};
 }
 async function tile(src,d,wall){
  const img=new Image();img.src=src;
  try{await img.decode()}catch{throw Error('An icon photo could not load. Replace it and try publishing again.')}
  const canvas=document.createElement('canvas');
  const w=canvas.width=d.width*4,h=canvas.height=d.height*4;
  const ctx=canvas.getContext('2d');
  if(!ctx)throw Error('Could not prepare this icon. Please try again.');
  const corner=d.radius/100;
  ctx.beginPath();
  if(ctx.roundRect)ctx.roundRect(0,0,w,h,{x:w*corner,y:h*corner});
  else ctx.rect(0,0,w,h);
  ctx.clip();
  const inset=wall?0:d.padding/100;
  const a=w*(1-2*inset),b=h*(1-2*inset),pos=wall?{dx:0,dy:0,x:50,y:50}:pan(d,true);
  ctx.translate(w/2+a*pos.dx/100,h/2+b*pos.dy/100);
  if(!wall){
   ctx.rotate(d.rotation*Math.PI/180);
   ctx.scale((d.flipX?-1:1)*d.zoom/100,(d.flipY?-1:1)*d.zoom/100);
  }
  ctx.translate(-a/2,-b/2);ctx.beginPath();ctx.rect(0,0,a,b);ctx.clip();
  const fit=wall||d.fit==='cover'?Math.max:Math.min;
  const scale=fit(a/img.naturalWidth,b/img.naturalHeight),iw=img.naturalWidth*scale,ih=img.naturalHeight*scale;
  ctx.drawImage(img,(a-iw)*pos.x/100,(b-ih)*pos.y/100,iw,ih);
  const data=canvas.toDataURL('image/webp',.94);
  canvas.width=canvas.height=0;
  if(!raster(data))throw Error('Could not prepare the public icon.');
  return data;
 }
 async function publish(page,meta){
  for(const frame of page.querySelectorAll('.ix-frame[data-ix-crop]')){
   const d=normalize(JSON.parse(frame.dataset.ixCrop));
   delete frame.dataset.ixCrop;
   const wall=frame.querySelector('.ix-wall'),img=frame.querySelector('.ix-art>img');
   if(wall&&raster(wall.src))wall.src=await tile(wall.src,d,true);
   if(!img||!raster(img.src))continue;
   img.src=await tile(img.src,d,false);
   img.style.objectPosition='center';
   frame.querySelector('.ix-inset').style.inset='0';
   frame.querySelector('.ix-art').style.transform='none';
   const wash=frame.querySelector('.ix-wash');
   if(wash){
    const mask='url("'+img.src+'") center / 100% 100% no-repeat';
    wash.style.cssText='background:'+wash.style.background+';opacity:'+wash.style.opacity;
    wash.style.webkitMask=mask;wash.style.mask=mask;
   }
  }
  return {...meta,markup:page.outerHTML};
 }
 // The frame and its contents transform independently. Never rewrite the original photo.
 function draw(row,art,size=32){
  if(!row.iconStyle||!art)return art;
  const d=normalize(row.iconStyle,size);
  const photo=raster(row.icon),pos=pan(d,photo);
  const position=pos.x+'% '+pos.y+'%';
  if(photo)art=art.replace('<img ','<img style="object-position:'+position+'" ');
  const gradient=(a,b,r)=>'linear-gradient('+r+'deg,'+a+','+b+')';
  const paper=d.background==='solid'?d.paper:d.background==='gradient'?gradient(d.paper,d.paper2,d.bgAngle):'transparent';
  const backdrop=d.background==='image'&&raster(row.iconBackground)?'<img class="ix-wall" alt="" src="'+row.iconBackground+'">':'';
  const color=d.color==='gradient'?gradient(d.ink,d.ink2,d.angle):d.ink;
  const shadow=d.shadow?[d.shadowX+'px',d.shadowY+'px',d.softness+'px',d.spread+'px',d.shade+Math.round(d.strength*2.55).toString(16).padStart(2,'0')].join(' '):'none';
  const vector=art.startsWith('<svg');
  // Use the outline of a built-in symbol as an alpha mask. Photos use a color wash.
  let layer='';
  if(d.color!=='original'){
   if(vector){
    const svg=art.replace('<svg ','<svg xmlns="http://www.w3.org/2000/svg" ').replaceAll('currentColor','black').replaceAll('var(--cut)','transparent');
    const mask='url(data:image/svg+xml,'+encodeURIComponent(svg).replaceAll('(','%28').replaceAll(')','%29').replaceAll("'","%27")+') center / contain no-repeat';
    layer='<i class="ix-wash" style="background:'+color+';opacity:'+d.tint/100+';-webkit-mask:'+mask+';mask:'+mask+'"></i>';
   }else if(art.startsWith('<img')){
    const src=art.match(/src="([^"]+)"/)?.[1];
    if(raster(src)||src?.startsWith('data:image/svg+xml,')){
     const mask='url(&quot;'+src+'&quot;) '+position+' / '+d.fit+' no-repeat';
     layer='<i class="ix-wash" style="background:'+color+';opacity:'+d.tint/100+';-webkit-mask:'+mask+';mask:'+mask+'"></i>';
    }
   }else layer='<i class="ix-wash" style="background:'+color+';opacity:'+d.tint/100+';mix-blend-mode:color"></i>';
  }
  const filter='brightness('+d.brightness+'%) contrast('+d.contrast+'%) saturate('+d.saturation+'%) blur('+d.blur+'px)';
  const border=Math.min(d.border,Math.floor(Math.min(d.width,d.height)/2)-1);
  const move='translate('+pos.dx+'%,'+pos.dy+'%) rotate('+d.rotation+'deg) scale('+(d.flipX?-1:1)*d.zoom/100+','+(d.flipY?-1:1)*d.zoom/100+')';
  const frame='width:'+d.width+'px;height:'+d.height+'px;--ix-fit:'+d.fit+';--ix-emoji:'+Math.min(d.width,d.height)*.88*(1-d.padding/50)+'px;border-radius:'+d.radius+'%;opacity:'+d.opacity/100+';left:'+d.offsetX+'px;top:'+d.offsetY+'px;box-shadow:'+shadow+';background:'+paper+';--ix-speed:'+d.speed/10+'s';
  const crop=photo||backdrop?' data-ix-crop="'+JSON.stringify(d).replaceAll('"','&quot;')+'"':'';
  return '<i aria-hidden="true"'+crop+' class="ix-frame ix-'+d.motion+'" style="'+frame+'">'+backdrop+
    '<i class="ix-inset" style="inset:'+d.padding+'%"><i class="ix-art" style="transform:'+move+';filter:'+filter+'">'+art+layer+'</i></i>'+
    (border?'<i class="ix-edge" style="border:'+border+'px '+d.edge+' '+d.line+'"></i>':'')+'</i>';
 }
 return Object.freeze({normalize,draw,ranges,colors,options,raster,brand,domain,publish});
})();
