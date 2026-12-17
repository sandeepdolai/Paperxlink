// Requests carry only public platform IDs, never a pasted URL, credentials or query string.
function provider(params){
 const id=params.get('id')||'',kind=params.get('kind')||'';
 switch(params.get('provider')){
 case 'youtube':
  if(/^[\w-]{11}$/.test(id))return {
   api:'https://www.youtube.com/oembed?format=json&url='+encodeURIComponent('https://www.youtube.com/watch?v='+id),
   fallback:'https://i.ytimg.com/vi/'+id+'/hqdefault.jpg',
   hosts:['i.ytimg.com','img.youtube.com']
  };
  break;
 case 'vimeo':
  if(/^\d{5,14}$/.test(id))return {
   api:'https://vimeo.com/api/oembed.json?width=480&url='+encodeURIComponent('https://vimeo.com/'+id),
   hosts:['i.vimeocdn.com']
  };
  break;
 case 'spotify':
  if(/^(track|album|playlist|episode|show|artist)$/.test(kind)&&/^[a-zA-Z0-9]{22}$/.test(id))return {
   api:'https://open.spotify.com/oembed?url='+encodeURIComponent('https://open.spotify.com/'+kind+'/'+id),
   hosts:['i.scdn.co','image-cdn-ak.spotifycdn.com','image-cdn-fa.spotifycdn.com','mosaic.scdn.co']
  };
 }
}
async function bytes(response,max){
 if(response.status>=300||!response.ok||!response.body||Number(response.headers.get('content-length'))>max)throw Error('Provider unavailable');
 const reader=response.body.getReader(),buffer=new Uint8Array(max);
 let pos=0;
 for(;;){
  const {value,done}=await reader.read();
  if(done)return buffer.subarray(0,pos);
  if(pos+value.length>max){await reader.cancel();throw Error('Image too large')}
  buffer.set(value,pos);pos+=value.length;
 }
}
async function info(source){
 let data={},thumb='';
 const read=url=>fetch(url,{redirect:'manual',signal:AbortSignal.timeout(1450),cf:{cacheTtlByStatus:{'200-299':3600},cacheEverything:true}});
 try{
  data=JSON.parse(new TextDecoder().decode(await bytes(await read(source.api),65536)))||{};
 }catch{/* Fall back to the available artwork and local platform label. */}
 try{
  const u=new URL(data.thumbnail_url||source.fallback);
  if(u.protocol==='https:'&&!u.port&&!u.username&&!u.password&&source.hosts.includes(u.hostname)){
   const res=await read(u.href),type=res.headers.get('content-type')?.split(';')[0];
   if(/^image\/(jpeg|png|webp)$/.test(type)){
    const raw=await bytes(res,350000);
    let bin='';
    for(let i=0;i<raw.length;i+=8192)bin+=String.fromCharCode(...raw.subarray(i,i+8192));
    if(bin)thumb='data:'+type+';base64,'+btoa(bin);
   }
  }
 }catch{/* Optional thumbnail. */}
 const title=typeof data.title==='string'?data.title.trim().slice(0,160):'';
 return Response.json({title,thumb},{headers:{'Cache-Control':title||thumb?'public, max-age=3600':'no-store'}});
}

// Shared across the small preview, visual editor and scriptless publication.
export function styleLink(a,x){
 if(x.iconStyle&&a.querySelector('.pic')){
  a.classList.add('ix-styled');
  if(x.ip==='right')a.classList.add('ip-right');
  if(x.ip==='top')a.classList.add('ip-top');
 }
 const photo=a.querySelector('img.th,img.ps-cover'),icon=a.querySelector('.pic');
 const title=a.querySelector(':scope > span:not(.end)');
 if(photo&&icon&&title){
  title.prepend(icon);
  Object.assign(title.style,{display:'flex',alignItems:'center',gap:'8px',justifyContent:'center'});
  const glyph=icon.querySelector('svg,img');
  if(glyph&&!x.iconStyle)Object.assign(glyph.style,{width:'22px',height:'22px'});
 }
 if(x.psLayout==='compact'){
  Object.assign(a.style,{display:'flex',flexDirection:'row',height:'auto',minHeight:'46px',gap:'10px',padding:'8px 16px',fontSize:'15px',justifyContent:'flex-start',aspectRatio:'auto'});
  for(const el of a.querySelectorAll(x.iconStyle?'img.th,img.ps-cover':'.pic svg,img'))Object.assign(el.style,{width:'27px',height:'27px',borderRadius:'6px',objectFit:'cover'});
 }
 if(x.psLayout==='cover'){
  Object.assign(a.style,{display:'flex',flexDirection:'row',alignItems:'flex-end',justifyContent:'flex-start',height:'auto',minHeight:'175px',position:'relative',isolation:'isolate',overflow:'hidden',borderRadius:x.r||'20px',padding:'18px',color:'#fff',gap:'10px',background:'#3b4051',aspectRatio:'auto'});
  if(photo)Object.assign(photo.style,{position:'absolute',inset:'0',width:'100%',height:'100%',borderRadius:'0',objectFit:'cover',zIndex:'-2'});
  const shade=document.createElement('i');
  shade.setAttribute('aria-hidden','true');
  Object.assign(shade.style,{position:'absolute',inset:'0',background:'linear-gradient(transparent,rgba(0,0,0,.78))',pointerEvents:'none',zIndex:'-1'});
  a.prepend(shade);
  if(title)Object.assign(title.style,{fontWeight:'650',textAlign:'left',justifyContent:'flex-start'});
 }
}

// Shared verbatim by both editors. Keep the creator's calendar values and
// IANA zone in the private draft. Only UTC instants reach the public RPC.
export function createLinkClock(){
 const device=Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC';
 const zone=x=>x.psTimeZone||device;
 const cache=new Map();
 function instant(raw,tz){
  const key=tz+'|'+raw;
  if(cache.has(key))return cache.get(key);
  if(!/^\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d(\.\d{1,3})?)?$/.test(raw))throw Error('Enter a valid date and time.');
  const wall=Date.parse(raw+'Z');
  if(!Number.isFinite(wall)||new Date(wall).toISOString().slice(0,16)!==raw.slice(0,16))throw Error('Enter a valid date and time.');
  let format;
  try{
   format=new Intl.DateTimeFormat('en-GB',{timeZone:tz,year:'numeric',month:'numeric',day:'numeric',hour:'numeric',minute:'numeric',second:'numeric',hourCycle:'h23'});
  }catch{throw Error('Check your time zone. Clear both dates to use this device’s time zone.')}
  function at(ms){
   const p=Object.fromEntries(format.formatToParts(ms).map(({type,value})=>[type,Number(value)]));
   return Date.UTC(p.year,p.month-1,p.day,p.hour,p.minute,p.second,new Date(ms).getUTCMilliseconds());
  }
  // Check both offsets around a clock transition, then round-trip to reject
  // skipped local times. Use the earlier occurrence of a repeated time.
  const offsets=new Set([-36,0,36].map(h=>{
   const sample=wall+h*3600000;
   return at(sample)-sample;
  }));
  const matches=[...offsets].map(offset=>wall-offset).filter(ms=>at(ms)===wall);
  if(!matches.length)throw Error('That time does not exist in '+tz+'. Choose another time.');
  const result={ms:Math.min(...matches),repeated:matches.length>1};
  if(cache.size>=256)cache.clear();
  cache.set(key,result);
  return result;
 }
 function range(x){
  const tz=zone(x);
  const start=x.from?instant(x.from,tz):{ms:0};
  const end=x.to?instant(x.to,tz):{ms:8640000000000000};
  if(end.ms<=start.ms)throw Error('The end must be after the start.');
  return {start:start.ms,end:end.ms,repeated:start.repeated||end.repeated};
 }
 function status(x,now=Date.now()){
  if(!x.from&&!x.to)return '';
  try{
   const {start,end}=range(x);
   return now<start?'Scheduled':now>=end?'Expired':'';
  }catch{return 'Check schedule'}
 }
 function pin(x){
  if(!x.from&&!x.to)delete x.psTimeZone;
  else if(!x.psTimeZone)x.psTimeZone=device;
  return x;
 }
 function note(x){
  const name=String(zone(x)).replaceAll('_',' ');
  let text='Times are in '+name+'. Everyone sees the link at the same moment worldwide.';
  try{if(range(x).repeated)text+=' A repeated time uses its first occurrence.'}
  catch(error){text+=' '+error.message}
  return text;
 }
 function validate(links){
  for(const x of links){
   if(!x.from&&!x.to)continue;
   if(!x.hide){
    try{range(x)}catch(error){throw Error((x.label||'Link')+' — '+error.message)}
   }
   pin(x);
  }
 }
 function confirmation(links){
  const zones=[...new Set(links.filter(x=>!x.hide&&(x.from||x.to)).map(zone))];
  return zones.length?' Scheduled links use '+zones.join(', ').replaceAll('_',' ')+'. Each link opens and closes at the same moment worldwide.':'';
 }
 return {zone,range,status,pin,note,validate,confirmation};
}

// Runs inside publicationSnapshot only. A detached copy includes future scheduled
// links so the public RPC can select the correct ones on each page load.
function captureScheduledLinks(){
 const original=S.links,windows=new Map();
 try{
  S.links=original.map(x=>{
   if(x.hide||(!x.from&&!x.to))return x;
   const {start,end}=psClock.range(x);
   if(end<=Date.now())return {...x,hide:true};
   windows.set(String(x.id),[Math.max(0,start),end]);
   return {...x,from:'',to:''};
  });
  renderPage();
  const page=$('page').cloneNode(false),scroll=$('scroll').cloneNode(true);
  scroll.querySelectorAll('a[data-lid]').forEach(a=>{
   const times=windows.get(a.dataset.lid),row=a.closest('li');
   if(!times||!row)return;
   row.before(document.createComment('ps-time'),document.createComment('window:'+times.join(':')));
   row.after(document.createComment('ps-time'));
  });
  return {page,scroll};
 }finally{S.links=original}
}
// Included only in the advanced editor. Preserve the original feat flag for
// profiles saved before Compact and Cover were introduced.
function linkLayouts(link){
 const selected=['cover','compact'].includes(link.psLayout)?link.psLayout:link.feat?'featured':'classic';
 const options=[
  ['classic','Classic','Icon and title side by side.', '<rect x="1" y="7" width="54" height="22" rx="6"/><circle cx="12" cy="18" r="5"/><path d="M22 18h23"/>'],
  ['compact','Compact','A shorter button for a longer list.', '<rect x="1" y="11" width="54" height="14" rx="5"/><circle cx="12" cy="18" r="3"/><path d="M22 18h23"/>'],
  ['featured','Featured','A large image or icon above the title.', '<rect x="1" y="1" width="54" height="34" rx="6"/><rect x="6" y="5" width="44" height="18" rx="3"/><path d="M17 29h22"/>'],
  ['cover','Cover','The title sits over the photo or a dark background.', '<rect x="1" y="1" width="54" height="34" rx="6"/><path d="M6 20l10-8 7 5 12-10 15 13" fill="none" opacity=".55"/><path d="M8 28h24"/>']
 ];
 return '<div class="lbl">Link layout</div><div role="group" aria-label="Link layout" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,110px),1fr));gap:7px">'+options.map(([key,name,,drawing])=>
  '<button type="button" class="btng" data-act="lfeat" data-v="'+key+'" aria-pressed="'+(key===selected)+'" style="display:grid;place-items:center;gap:5px;min-width:0;height:auto;padding:9px 4px;border-radius:12px;'+(selected===key?'box-shadow:inset 0 0 0 2px currentColor;':'')+'"><svg aria-hidden="true" width="52" height="34" viewBox="0 0 56 36" fill="currentColor" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">'+drawing.replace('<rect ','<rect opacity=".22" ')+'</svg>'+name+'</button>'
 ).join('')+'</div><p class="sub" style="margin:8px 0 14px">'+options.find(([key])=>key===selected)[2]+'</p>';
}
function linkBrands(q,it){
 if(icT?.t==='soc'||icMode!=='all'||icPack)return '';
 const keys=Object.keys(P).filter(k=>(P[k][0]+' social platform '+(k==='x'?'twitter':'')).toLowerCase().includes(q));
 if(!keys.length)return '';
 return '<div class="ps-sk-actions"><strong>Platforms</strong><button type="button" data-link-icon="">Use automatic icon</button></div><div class="ps-sk-grid">'+
 keys.map(k=>'<div class="ps-sk-tile ps-ic-tile"><button type="button" aria-label="'+esc(P[k][0])+'" title="'+esc(P[k][0])+'" data-link-icon="'+k+'" aria-pressed="'+(it.psBrand===k&&!it.ik&&!it.ie&&!it.icon)+'">'+P[k][1]+'</button></div>').join('')+'</div>';
}
function changeLinkIcon(key){
 if(icT?.t==='soc'||(key&&!Object.hasOwn(P,key)))return;
 icSet(it=>{it.icon='';it.ik='';it.ie='';it.psBrand=key;if(key&&(!it.ip||it.ip==='none'))it.ip='left'},true);
 $('icg').innerHTML=icGrid(icQuery,icItem()||{});
}
function withLinkDesign(src){
 const toggle='<div class="fr"><span>Featured (large card)</span>${tog(!!l.feat,\'lfeat\',\'Featured\')}</div>';
 if(!src.includes(toggle)||!src.includes('const icGrid=(q,it)=>{'))throw Error('Link style panel changed');
 return src
 .replace(toggle,()=>'${('+linkLayouts.toString()+')(l)}')
 .replace("else if(a==='lfeat')l.feat=!l.feat;", "else if(a==='lfeat'){l.psLayout=['compact','cover'].includes(v)?v:'';l.feat=['featured','cover'].includes(v);}")
 .replace("else{delete l.bg;", "else{delete l.psLayout;delete l.bg;")
 .replaceAll("'bg','tx','r','fx','feat','al'", "'bg','tx','r','fx','feat','psLayout','al'")
 .replace('if(!items.length)return',()=> 'const brands=('+linkBrands.toString()+')(q,it);if(!items.length&&brands)return brands;if(!items.length)return')
 .replace("return q||icPack||icMode==='starred'?grid(items):groups", "return q||icPack||icMode==='starred'?brands+grid(items):brands+groups")
 .replace('if(t.dataset.ict){',()=> "if(t.hasAttribute('data-link-icon'))return ("+changeLinkIcon.toString()+")(t.dataset.linkIcon);if(t.dataset.ict){")
 .replace('it.ik=t.dataset.ik;', "it.psBrand='';it.ik=t.dataset.ik;if(!it.ip||it.ip==='none')it.ip='left';")
 .replace('it.ie=t.dataset.ie;', "it.psBrand='';it.ik='';it.ie=t.dataset.ie;if(!it.ip||it.ip==='none')it.ip='left';")
 .replace('it.icon=d;it.ie=', "it.psBrand='';it.ik='';if(!it.ip||it.ip==='none')it.ip='left';it.icon=d;it.ie=");
}
export function integrateEditor(js){
 if(js.includes('/* PaperStish publication windows */'))return js;
 const anchor="  renderPage();\n  const page=$('page').cloneNode(false), scroll=$('scroll').cloneNode(true);";
 const question='Check that you are not sharing private information.';
 if(!js.includes(anchor)||!js.includes(question))throw Error('Unrecognized editor source');
 const apply=" sc.scrollTop=y;skRender();";
 if(!js.includes(apply))throw Error('Missing link renderer');
 return withLinkDesign(js).replace(apply,()=>` const psRows=new Map(S.links.map(x=>[String(x.id),x]));
 sc.querySelectorAll('a.pl[data-lid]').forEach(a=>{
  const x=psRows.get(a.dataset.lid);
  if(!x)return;
  if(x.thumb&&(x.ie||x.icon||x.ik||x.psBrand||x.iconAuto||x.iconSticker||x.iconStyle)&&(x.ip||S.iconPos)!=='none'){
   const icon=document.createElement('i');icon.className='pic';icon.innerHTML=iconOf(x);a.prepend(icon);
  }
  (${styleLink.toString()})(a,x);
 });
`+apply)
 .replaceAll('P[it.key||it.type]', 'P[it.psBrand||it.key||it.type]')
 .replace('const snap=()=>JSON.stringify(S);',()=> 'const psClock=('+createLinkClock.toString()+')();\nconst snap=()=>JSON.stringify(S);')
 .replace("l.from&&now<new Date(l.from).getTime()?'Scheduled':(l.to&&now>new Date(l.to).getTime()?'Expired':'')","psClock.status(l,now)")
 .replace('<div class="lbl">Show from</div>',()=>'<p class="sub" data-ps-zone>${esc(psClock.note(l))}</p><div class="lbl">Show from</div>')
 .replaceAll('value="${l.from||\'\'}"',()=> 'value="${esc(l.from||\'\')}"')
 .replaceAll('value="${l.to||\'\'}"',()=> 'value="${esc(l.to||\'\')}"')
 .replace('S.links[i][t.dataset.f]=t.value;light()',()=>`S.links[i][t.dataset.f]=t.value;
 if(['from','to'].includes(t.dataset.f)){
  const x=psClock.pin(S.links[i]),hint=t.closest('.lk')?.querySelector('[data-ps-zone]');
  if(hint)hint.textContent=psClock.note(x);
 }
 light()`)
 .replace("try{const p=await PaperStishProject.save('editor',S,projectRevision);","try{psClock.validate(S.links);const p=await PaperStishProject.save('editor',S,projectRevision);")
 .replace(anchor,()=> '  /* PaperStish publication windows */\n  const {page,scroll}=('+captureScheduledLinks.toString()+')();')
  .replace(question,question+"'+psClock.confirmation(S.links)+'");
}
export default {
 async fetch(request){
  const url=new URL(request.url);
  if(url.hostname!=='paperstish.online')return new Response(null,{status:404});
  if(url.pathname==='/assets/js/profile-editor.js'&&['GET','HEAD'].includes(request.method)){
   const res=await fetch(url.origin+url.pathname,{redirect:'manual'});
   if(!res.ok)return res;
   const src=await res.text();
   let js=src;
   try{js=integrateEditor(src)}catch{console.error('Unexpected profile editor version')}
   return new Response(request.method==='HEAD'?null:js,{headers:{'Content-Type':'application/javascript; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
  }
  if(url.pathname!=='/api/link-info')return fetch(request);
  if(request.method!=='GET')return new Response(null,{status:405});
  const source=provider(url.searchParams);
  if(!source)return Response.json({error:'Unsupported media ID'},{status:400});
  return info(source);
 }
};
