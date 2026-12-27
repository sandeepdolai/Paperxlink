import {websiteIcon} from './link-icon.js';
import linkInfo from './links.js';
import {beginVisit,signClick,clickResponse,analyticsRPC} from './public-analytics.js';
import '../assets/js/project-store.js';
// Public pages are separate from the signed-in application. The response is
// always scriptless and sandboxed, including if a malicious publisher supplies
// HTML directly to the RPC. Never execute uploaded markup on the app origin.
const reserved=new Set(['admin','api','app','assets','auth','callback','dashboard','editor','help','home','index','login','logout','my-page','pricing','privacy','profile','profile-editor','register','resources','settings','signin','signup','static','subscription','support','terms','www']);
const tags=new Set('div main section article span p a img h1 h2 h3 h4 h5 h6 ul ol li b i u strong em br hr small blockquote code pre figure figcaption label input button svg g path rect circle ellipse line polyline polygon text defs lineargradient radialgradient stop use title desc'.split(' '));
const attrs=new Set('id class style title alt role width height viewbox xmlns d x y x1 x2 y1 y2 cx cy r rx ry points fill stroke stroke-width stroke-linecap stroke-linejoin stroke-dasharray fill-rule clip-rule opacity transform text-anchor font-size font-weight font-family offset stop-color stop-opacity gradientunits gradienttransform fx fy data-lid data-bid data-cid data-sticker-id data-font-ids data-analytics-label'.split(' '));
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function profileSlug(pathname){
 const m=/^\/([a-z0-9_-]{3,30})\/?$/i.exec(pathname);
 const slug=m?.[1].toLowerCase();
 return slug&&!reserved.has(slug)?slug:null;
}
export function outboundUrl(raw){
 try{const u=new URL(raw);if(['http:','https:','mailto:','tel:'].includes(u.protocol)&&!u.username&&!u.password)return u.href}catch{}
 return null;
}
function imageUrl(raw,origin){
 if(/^data:image\/(?:png|jpeg|gif|webp|svg\+xml)[;,]/i.test(raw))return raw;
 try{const u=new URL(raw,origin+'/');if(u.origin===origin&&/^\/assets\/images\/[a-z0-9-]+\.(?:jpg|png|webp|gif)$/i.test(u.pathname)&&!u.search&&!u.hash)return u.href}catch{}
 return null;
}
function publicHeaders(origin){
 return {'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store',
 'Content-Security-Policy':"sandbox allow-popups allow-popups-to-escape-sandbox; default-src 'none'; script-src 'none'; style-src 'unsafe-inline' "+origin+"/assets/css/ https://fonts.googleapis.com https://api.fontshare.com; img-src data: "+origin+"/assets/images/; font-src data: https://fonts.gstatic.com https://cdn.fontshare.com; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
 'Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Permissions-Policy':'camera=(), microphone=(), geolocation=()'};
}
function errorPage(origin,status,message){
 return new Response('<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>PaperStish</title><body style="font:16px system-ui,sans-serif;margin:0;min-height:100vh;display:grid;place-items:center;background:#fff;color:#202020"><main style="padding:24px;text-align:center"><h1 style="font-size:24px">'+esc(message)+'</h1><p>PaperStish</p></main></body></html>',{status,headers:publicHeaders(origin)});
}
function cleanCss(s){return String(s||'').replace(/</g,'\\3c ')}
// Normalize old flat, scaled and paged shelves before sanitization. Only consume
// complete rows in the known snapshot format. Never change stored profiles.
export function fitSavedShelves(markup){
 const marker='<div class="ax-volumes"';
 if(!markup.includes(marker))return markup;
 const chunks=markup.split(marker);
 for(let i=1;i<chunks.length;i++){
  const chunk=chunks[i],start=chunk.indexOf('>')+1;
  if(!start)continue;
  let pos=start;
  const rows=[];
  const pageStart=/\s*<div class="ax-shelf-page" id="ps-shelf-[a-f0-9-]{36}-\d+">\s*<div class="ax-book-row">/y;
  const navStart=/<\/div>\s*<div class="ax-shelf-nav">/y;
  const pageEnd=/<\/div>\s*<\/div>/y;
  while(true){
   pageStart.lastIndex=pos;
   if(!pageStart.test(chunk))break;
   const from=pageStart.lastIndex,to=chunk.indexOf('</div>',from);
   if(to<0)break;
   navStart.lastIndex=to;
   if(!navStart.test(chunk))break;
   const end=chunk.indexOf('</div>',navStart.lastIndex);
   if(end<0)break;
   pageEnd.lastIndex=end;
   if(!pageEnd.test(chunk))break;
   rows.push(chunk.slice(from,to));
   pos=pageEnd.lastIndex;
  }
  const fitted=/<div class="ax-fit" style="width:\s*[\d.]+%;?">\s*<div class="ax-book-row" style="gap:\s*[\d.]+cqw;?">/y;
  fitted.lastIndex=start;
  if(!rows.length&&fitted.test(chunk)){
   const end=chunk.indexOf('</div>',fitted.lastIndex);
   if(end<0)continue;
   pageEnd.lastIndex=end;
   if(!pageEnd.test(chunk))continue;
   rows.push(chunk.slice(fitted.lastIndex,end));
   pos=pageEnd.lastIndex;
  }
  if(!rows.length){
   pos=chunk.indexOf('</div>',start);
   if(pos<start)continue;
   rows.push(chunk.slice(start,pos));
  }
  if(!chunk.startsWith('</div>',pos))continue;
  const body=rows.join('');
  if(!body.trimStart().startsWith('<label class="ax-book"'))continue;
  const labels=body.split('</label>');
  if(labels.pop().trim()||labels.some(s=>!s.trimStart().startsWith('<label class="ax-book"')))continue;
  const depths=labels.map(s=>Number(s.match(/--depth:\s*([0-9.]+)cqw/)?.[1]));
  if(!depths.every(Number.isFinite))continue;
  const row=globalThis.PaperStishProject.shelfMarkup(depths,labels.map(s=>s+'</label>'));
  chunks[i]=chunk.slice(0,start)+row+chunk.slice(pos);
 }
 return chunks.join(marker);
}

async function safeMarkup(markup,origin,visit,secret){
 let ordinal=0;
 const rewritten=new HTMLRewriter().on('*',{async element(e){
  const tag=e.tagName.toLowerCase();
  if(!tags.has(tag)){e.remove();return}
  // Only scriptless view selectors and unnamed vinyl controls, never text fields.
  if(tag==='input'){
   const store=e.getAttribute('type')==='radio'&&e.getAttribute('name')==='ps-store';
   const spin=e.getAttribute('type')==='checkbox'&&e.getAttribute('class')==='hv-toggle'&&!e.getAttribute('name');
   const book=e.getAttribute('type')==='radio'&&e.getAttribute('class')==='ax-book-choice'&&/^ps-shelf-[a-f0-9-]{36}$/.test(e.getAttribute('name')||'');
   if(!store&&!spin&&!book){e.remove();return}
  }
  for(const [name] of Array.from(e.attributes)){
   const key=name.toLowerCase();
   if(tag==='input'&&['type','name','checked'].includes(key))continue;
   if(tag==='label'&&key==='for'){
    const classes=e.getAttribute('class')?.split(/\s+/)||[],target=e.getAttribute(name);
    if((classes.includes('ps-showcase')&&['ps-store-view-Shop','ps-store-view-Catalog'].includes(target))||(classes.includes('ps-catalog-back')&&target==='ps-store-view-Shop'))continue;
   }
   if(tag==='button'&&key==='popovertarget'&&/^ps-store-item-\d+$/.test(e.getAttribute(name)))continue;
   if(tag==='section'&&key==='popover'&&e.getAttribute(name)==='auto')continue;
   if(!attrs.has(key)&&!/^aria-(?:label|hidden)$/.test(key)&&!(tag==='a'&&key==='href')&&!(tag==='img'&&key==='src'))e.removeAttribute(name);
  }
  if(tag==='a'){
   const href=e.getAttribute('href')||'';
   const url=outboundUrl(href);
   if(url){
    let href=url;
    if(visit&&/^https?:/i.test(url)&&url.length<=2048){
     const id=e.getAttribute('data-lid'), n=++ordinal;
     const key=id&&/^[0-9]+$/.test(id)?'link:'+id:'outbound:'+n;
     const label=(e.getAttribute('data-analytics-label')||e.getAttribute('aria-label')||new URL(url).hostname).slice(0,160);
     try{href=origin+'/api/public-click/'+await signClick(secret,{...visit,key,label,url})}catch{}
    }
    e.removeAttribute('data-analytics-label');
    e.setAttribute('href',href);e.setAttribute('target','_blank');e.setAttribute('rel','noopener noreferrer nofollow ugc')
   }
   else e.removeAttribute('href');
  }
  if(tag==='img'){
   const url=imageUrl(e.getAttribute('src')||'',origin);
   if(url)e.setAttribute('src',url);else e.removeAttribute('src');
  }
 }}).transform(new Response(fitSavedShelves(markup),{headers:{'Content-Type':'text/html'}}));
 return rewritten.text();
}
async function configFor(request,env){
 const res=await env.ASSETS.fetch(new Request(new URL('/assets/cloud/config.js',request.url)));
 if(!res.ok)throw Error('Public profile configuration unavailable');
 const raw=await res.text();
 const match=/^window\.paperStishConfig = (\{.*\});\s*$/.exec(raw);
 if(!match)throw Error('Invalid configuration');
 const config=JSON.parse(match[1]);
 if(!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(config.url)||typeof config.key!=='string')throw Error('Invalid public API configuration');
 return config;
}
export function renderDocument(snapshot,markup,origin){
 const font=/^data:(?:font\/(?:woff2?|ttf|otf)|application\/(?:font-woff|octet-stream|x-font-ttf|x-font-opentype));base64,[a-z0-9+/=]+$/i.test(snapshot.font||'')?'@font-face{font-family:UserFont;src:url("'+snapshot.font+'")}':'';
 const ids=(String(markup).match(/data-font-ids="([0-9,]{1,60})"/)?.[1]||'').split(',').filter(Boolean).slice(0,5);
 const fontLinks=[...new Set(ids)].map(id=>globalThis.PaperStishFonts.url(id)).filter(Boolean).map(url=>'<link rel="stylesheet" referrerpolicy="no-referrer" href="'+esc(url)+'">').join('');
 const css='html,body{height:auto;min-height:100%;overflow:auto;background:#202020}body{display:block;margin:0}body.public-profile #page{position:relative;inset:auto;width:100%;max-width:none;min-height:100dvh;height:auto;border-radius:0;margin:0;box-shadow:none;transform:none}body.public-profile #scroll{width:100%;max-width:600px;min-height:100dvh;height:auto;margin:0 auto;overflow:visible;position:relative;padding-bottom:40px;container-type:inline-size}body.public-profile #scroll .stg{cursor:default}body.public-profile #scroll a{cursor:pointer}';
 return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><meta name="robots" content="'+(snapshot.noindex?'noindex,nofollow':'index,follow')+'"><title>'+esc(snapshot.title||'PaperStish profile')+'</title><link rel="icon" type="image/svg+xml" href="'+origin+'/assets/images/paperstish-feather.svg"><link rel="stylesheet" href="'+origin+'/assets/css/design-system.css"><link rel="stylesheet" href="'+origin+'/assets/css/profile-editor.css"><link rel="stylesheet" href="'+origin+'/assets/css/shop.css">'+fontLinks+'<style>'+font+css+cleanCss(snapshot.css)+'</style></head><body class="preview public-profile">'+markup+'</body></html>';
}
export default {async scheduled(event,env,ctx){
 if(!env.PS_ANALYTICS_SECRET)return;
 const request=new Request('https://paperstish.online/');
 ctx.waitUntil(configFor(request,env).then(cfg=>analyticsRPC(cfg,env.PS_ANALYTICS_SECRET,'prune_analytics',{})).catch(()=>console.warn('Analytics retention cleanup failed')));
},async fetch(request,env,ctx){
 const url=new URL(request.url),slug=profileSlug(url.pathname);
 if(url.pathname==='/api/link-icon')return websiteIcon(request);
 if(url.pathname==='/api/link-info')return linkInfo.fetch(request);
 if(url.pathname.startsWith('/api/public-click/')){
  if(!['GET','HEAD'].includes(request.method))return new Response('Method not allowed',{status:405,headers:{Allow:'GET, HEAD'}});
  try{return await clickResponse(request,await configFor(request,env),env.PS_ANALYTICS_SECRET,url.pathname.slice('/api/public-click/'.length),ctx)}catch{return new Response('Link temporarily unavailable',{status:503})}
 }
 if(url.pathname==='/subscription'||url.pathname==='/subscription/'){
  return env.ASSETS.fetch(new Request(new URL('/assets/subscription/index.html',url),request));
 }
 if(!slug)return env.ASSETS.fetch(request);
 if(!['GET','HEAD'].includes(request.method))return new Response('Method not allowed',{status:405,headers:{Allow:'GET, HEAD'}});
 try{
  const cfg=await configFor(request,env);
  const result=await fetch(cfg.url+'/rest/v1/rpc/get_published_profile',{method:'POST',headers:{apikey:cfg.key,'Content-Type':'application/json'},body:JSON.stringify({p_username:slug})});
  if(!result.ok)throw Error('Publication lookup failed');
  const snapshot=await result.json();
  if(!snapshot)return errorPage(url.origin,404,'This profile is not published.');
  if(typeof snapshot.markup!=='string'||snapshot.markup.length>25165824)throw Error('Invalid snapshot');
  const visit=await beginVisit(request,cfg,env.PS_ANALYTICS_SECRET,slug);
  const markup=await safeMarkup(snapshot.markup,url.origin,visit,env.PS_ANALYTICS_SECRET);
  return new Response(request.method==='HEAD'?null:renderDocument(snapshot,markup,url.origin),{headers:publicHeaders(url.origin)});
 }catch(error){console.error('Public profile unavailable',String(error));return errorPage(url.origin,503,'This profile is temporarily unavailable.')}
}};
