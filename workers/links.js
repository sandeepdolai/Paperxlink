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

// Runs inside publicationSnapshot only. A detached copy includes future scheduled
// links so the public RPC can select the correct ones on each page load.
function captureScheduledLinks(){
 const original=S.links,windows=new Map();
 try{
  S.links=original.map(x=>{
   if(x.hide||(!x.from&&!x.to))return x;
   const start=x.from?new Date(x.from).getTime():0;
   const end=x.to?new Date(x.to).getTime():8640000000000000;
   if(!Number.isFinite(start)||!Number.isFinite(end)||end<=start)throw Error('Check the schedule for '+x.label+'.');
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
export function integrateEditor(js){
 if(js.includes('/* PaperStish publication windows */'))return js;
 const anchor="  renderPage();\n  const page=$('page').cloneNode(false), scroll=$('scroll').cloneNode(true);";
 const question='Check that you are not sharing private information.';
 if(!js.includes(anchor)||!js.includes(question))throw Error('Unrecognized editor source');
 return js.replace(anchor,()=> '  /* PaperStish publication windows */\n  const {page,scroll}=('+captureScheduledLinks.toString()+')();')
  .replace(question,question+"'+(S.links.some(x=>!x.hide&&(x.from||x.to))?' Scheduled links will follow the dates in '+Intl.DateTimeFormat().resolvedOptions().timeZone+'.':'')+'");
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
