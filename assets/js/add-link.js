// A temporary composer. The editor owns history, persistence and publication.
globalThis.PaperStishAddLink = (() => {
 'use strict';
 const providers = [
  ['youtube.com','YouTube','youtube'],['youtu.be','YouTube','youtube'],
  ['youtube-nocookie.com','YouTube','youtube'],['instagram.com','Instagram','instagram'],
  ['spotify.com','Spotify','spotify'],['tiktok.com','TikTok','tiktok'],
  ['twitter.com','X','x'],['x.com','X','x'],['vimeo.com','Vimeo'],
  ['github.com','GitHub'],['facebook.com','Facebook'],['linkedin.com','LinkedIn'],
  ['soundcloud.com','SoundCloud'],['music.apple.com','Apple Music'],['twitch.tv','Twitch'],
  ['pinterest.com','Pinterest'],['threads.net','Threads'],['threads.com','Threads'],
  ['substack.com','Substack'],['whatsapp.com','WhatsApp'],['wa.me','WhatsApp'],
  ['discord.gg','Discord'],['discord.com','Discord'],['patreon.com','Patreon']
 ];
 function parse(raw){
  const value=raw.trim();
  if(!value||value.length>4096||/[\s<>"\\\u0000-\u001f\u007f]/.test(value))return null;
  if(/^mailto:/i.test(value)||/^[^:/@]+@[^/@]+$/.test(value)){
   const mail=value.replace(/^mailto:/i,'');
   if(!/^[\w.+-]+@(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,63}$/i.test(mail))return null;
   return {url:'mailto:'+mail,type:'email',platform:'Email',title:'Email'};
  }
  const protocol=/^https?:\/\//i.test(value);
  if(!protocol&&(/^[a-z][\w+.-]*:/i.test(value)&&!/^[-\w.]+\.[a-z]+:\d+(?:[/?#]|$)/i.test(value)))return null;
  if(/^[/?#]/.test(value.replace(/^https?:\/\//i,'')))return null;
  let u;
  try{u=new URL(protocol?value:'https://'+value)}catch{return null}
  if(!/^https?:$/.test(u.protocol)||u.username||u.password||u.href.length>4096||
    u.hostname.length>253||!u.hostname.includes('.')||
    !u.hostname.split('.').every(part=>/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(part))||
    !/^(?:[a-z]{2,63}|xn--[a-z0-9-]+|\d+)$/i.test(u.hostname.split('.').pop()))return null;
  const host=u.hostname.replace(/^www\./,'');
  const match=providers.find(([base])=>host===base||host.endsWith('.'+base));
  const [,platform=host,type='website']=match||[];
  const parts=u.pathname.split('/').filter(Boolean);
  let title=platform;
  if(!match&&parts.length){
   let last=parts.at(-1).replace(/\.(?:html?|pdf|md|php)$/i,'');
   try{last=decodeURIComponent(last)}catch{last=''}
   // Suggest readable slugs, never query parameters, long IDs or download keys.
   if(last.length<=64&&/^\p{L}[\p{L} _-]+$/u.test(last)&&!/^index$/i.test(last)&&!/[a-zA-Z]{22}/.test(last)){
    title=last.replace(/[_ -]+/g,' ').trim().replace(/^\p{L}/u,c=>c.toUpperCase());
   }
  }
  let media;
  if(type==='youtube'){
   const id=host==='youtu.be'?parts[0]:['shorts','live','embed'].includes(parts[0])?parts[1]:u.searchParams.get('v');
   if(/^[\w-]{11}$/.test(id||''))media={provider:'youtube',id};
  }else if(type==='spotify'){
   const [kind,id]=parts.filter(p=>!/^intl-[a-z]{2}$/i.test(p));
   if(/^(track|album|playlist|artist|episode|show)$/.test(kind)&&/^[a-zA-Z0-9]{22}$/.test(id||''))media={provider:'spotify',kind,id};
  }else if(platform==='Vimeo'){
   const id=parts[0]==='video'?parts[1]:parts[0];
   if(/^\d{5,14}$/.test(id||''))media={provider:'vimeo',id};
  }
  return {url:u.href,host,type,platform,title:title.slice(0,160),media};
 }

 function lookups(item){
  const requests=[];
  if(item.media)requests.push('/api/link-info?'+new URLSearchParams(item.media));
  if(item.type==='website'&&/\.[a-z]{2,63}$/.test(item.host)&&
    !/\.(?:local|internal|localhost|lan|test|invalid|example|onion)$/.test(item.host)){
   requests.push('/api/link-icon?domain='+encodeURIComponent(item.host));
  }
  return requests;
 }

 function build(item,title,art,shape,colors,position){
  if(!item||!title.trim())return null;
  const link={url:item.url,type:item.type,label:title.trim().slice(0,160),hide:false};
  if(shape)link.r=shape;
  if(colors.bg)link.bg=colors.bg;
  if(colors.tx)link.tx=colors.tx;
  if(art==='none')link.ip='none';
  else{
   if(position==='none')link.ip='left';
   if(art==='star'||art==='link')link.ik=art;
   else if(item.icon)link.icon=item.icon;
   else if(item.type!=='email')link.iconAuto=true;
  }
  return link;
 }

 function mount(dialog,{iconOf,insert}){
  const $=s=>dialog.querySelector(s);
  const form=$('form'),url=$('#alUrl'),title=$('#alTitle'),fields=$('#alFields');
  const status=$('#alStatus'),add=$('[type=submit]'),preview=$('.al-button');
  const details=$('details'),controls=form.elements;
  let item,page,manual,colors,timer,request,committed;
  const radio=name=>controls.namedItem(name);
  function resetAppearance(){
   colors={};radio('art').value='auto';radio('shape').value='';
   radio('bg').value=page.btn||'#ffffff';radio('tx').value=page.bt||'#000000';
  }
  const draft=()=>build(item,title.value,radio('art').value,radio('shape').value,colors,page.iconPos);
  function paint(){
   const row=draft();
   add.disabled=!row||committed;
   fields.hidden=!item;
   if(!item)return;
   const sample=row||build(item,item.title,radio('art').value,radio('shape').value,colors,page.iconPos);
   const art=preview.querySelector('i');
   art.hidden=sample.ip==='none';
   art.innerHTML=art.hidden?'':iconOf(sample);
   preview.querySelector('span').textContent=title.value.trim();
   const bg=sample.bg||page.btn;
   preview.style.background=bg;
   preview.style.color=sample.tx||page.bt;
   preview.style.setProperty('--cut',bg);
   preview.style.borderRadius=sample.r||(page.fine?.rad!=null?page.fine.rad+'px':page.shape);
   preview.dataset.position=sample.ip||page.iconPos||'left';
   preview.dataset.align=page.btnAlign||'left';
  }
  function stop(){
   clearTimeout(timer);
   request?.abort();
   request=null;
  }
  async function enrich(target){
   const paths=lookups(target);
   if(!paths.length||!globalThis.paperStishConfig?.cleanRoutes)return;
   const controller=request=new AbortController();
   const timeout=setTimeout(()=>controller.abort(),4100);
   status.textContent=target.platform+' · Getting link details…';
   await Promise.all(paths.map(async path=>{
    try{
     const res=await fetch(path,{credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal:controller.signal});
     if(!res.ok)return;
     const data=await res.json();
     if(item!==target||!dialog.open||committed||controller.signal.aborted)return;
     if(path.startsWith('/api/link-info?')&&typeof data.title==='string'&&data.title.trim()&&!manual){
      title.value=data.title.trim().slice(0,160);
     }
     if(path.startsWith('/api/link-icon?')&&PaperStishIcon.raster(data.icon)&&data.icon.length<=350000)target.icon=data.icon;
     paint();
    }catch{/* The local title and icon remain usable when a provider is offline. */}
   }));
   clearTimeout(timeout);
   if(item===target&&dialog.open&&!committed)status.textContent=target.platform;
  }
  function detect(){
   stop();
   const raw=url.value.trim();
   item=parse(raw);
   if(!manual||!raw){title.value=item?.title||'';manual=false}
   url.setAttribute('aria-invalid',String(!!raw&&!item));
   status.textContent=item?item.platform:raw?'Enter a valid website or email address.':'';
   paint();
   if(item){
    const target=item;
    timer=setTimeout(()=>{if(dialog.open&&target===item)void enrich(target)},350);
   }
  }
  url.addEventListener('input',detect);
  title.addEventListener('input',()=>{manual=true;paint()});
  details.addEventListener('input',event=>{
   const c=event.target;
   if(c.type==='color')colors[c.name]=c.value;
   paint();
  });
  $('[data-reset]').onclick=()=>{resetAppearance();paint()};
  function cancel(){
   stop();item=null;dialog.close();
  }
  for(const b of dialog.querySelectorAll('[data-cancel]'))b.onclick=cancel;
  dialog.addEventListener('cancel',()=>{stop();item=null});
  form.addEventListener('submit',event=>{
   event.preventDefault();
   if(!dialog.open||committed||!item)return;
   const link=draft();
   if(!link)return;
   committed=true;stop();dialog.close();item=null;
   insert(link);
  });
  return {open(state){
   if(dialog.open)return;
   page=state;committed=false;manual=false;
   form.reset();resetAppearance();details.open=false;
   url.value='';detect();
   dialog.showModal();$('.al-body').scrollTop=0;
   url.focus({preventScroll:true});
  }};
 }
 return Object.freeze({parse,lookups,build,mount});
})();
