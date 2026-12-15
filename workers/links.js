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
 const photo=a.querySelector('img.th,img.ps-cover'),icon=a.querySelector('.pic');
 const title=a.querySelector(':scope > span:not(.end)');
 if(photo&&icon&&title){
  title.prepend(icon);
  Object.assign(title.style,{display:'flex',alignItems:'center',gap:'8px',justifyContent:'center'});
  const glyph=icon.querySelector('svg,img');
  if(glyph)Object.assign(glyph.style,{width:'22px',height:'22px'});
 }
 if(x.psLayout==='compact'){
  Object.assign(a.style,{display:'flex',flexDirection:'row',height:'auto',minHeight:'46px',gap:'10px',padding:'8px 16px',fontSize:'15px',justifyContent:'flex-start',aspectRatio:'auto'});
  for(const el of a.querySelectorAll('.pic svg,img'))Object.assign(el.style,{width:'27px',height:'27px',borderRadius:'6px',objectFit:'cover'});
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

// Runs inside publicationSnapshot only. A detached copy includes future scheduled
// links so the public RPC can select the correct ones on each page load.
function captureScheduledLinks(){
 const original=S.links,windows=new Map();
 try{
  S.links=original.map(x=>{
   if(x.hide||(!x.from&&!x.to))return x;
   // UTC is only a numeric encoding for these wall-clock fields. Keep the
   // widest possible interval in the RPC, then select for the incoming region.
   const clock=value=>/^\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d(\.\d+)?)?$/.test(value)?Date.parse(value+'Z'):NaN;
   const start=x.from?clock(x.from):0;
   const end=x.to?clock(x.to):8640000000000000;
   if(!Number.isFinite(start)||!Number.isFinite(end)||end<=start)throw Error('Check the schedule for '+x.label+'.');
   if(end+12*3600000<=Date.now())return {...x,hide:true};
   windows.set(String(x.id),[Math.max(0,start),end]);
   return {...x,from:'',to:''};
  });
  renderPage();
  const page=$('page').cloneNode(false),scroll=$('scroll').cloneNode(true);
  scroll.querySelectorAll('a[data-lid]').forEach(a=>{
   const times=windows.get(a.dataset.lid),row=a.closest('li');
   if(!times||!row)return;
   const interval=[Math.max(0,times[0]-14*3600000),Math.min(8640000000000000,times[1]+12*3600000)];
   row.classList.add('ps-clock-'+times.join('-'));
   row.style.setProperty('display','none','important');
   row.before(document.createComment('ps-time'),document.createComment('window:'+interval.join(':')));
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
  if(x.thumb&&(x.ie||x.icon||x.ik||x.psBrand)&&x.ip!=='none'){
   const icon=document.createElement('i');icon.className='pic';icon.innerHTML=iconOf(x);a.prepend(icon);
  }
  (${styleLink.toString()})(a,x);
 });
`+apply)
 .replaceAll('P[it.key||it.type]', 'P[it.psBrand||it.key||it.type]')
 .replace('<div class="lbl">Show from</div>', '<p class="sub">Schedule uses each visitor’s local time.</p><div class="lbl">Show from</div>')
 .replace('now>new Date(l.to)', 'now>=new Date(l.to)')
 .replace(anchor,()=> '  /* PaperStish publication windows */\n  const {page,scroll}=('+captureScheduledLinks.toString()+')();')
  .replace(question,question+"'+(S.links.some(x=>!x.hide&&(x.from||x.to))?' Scheduled links use each visitor’s local time.':'')+'");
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
