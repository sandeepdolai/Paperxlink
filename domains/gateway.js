// Pages advanced mode. This origin only serves a published profile at /.
const origin='https://paperstish.online';
const message=(s,status=404)=>new Response(s,{status,headers:{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store','X-Robots-Tag':'noindex'}});
async function resolve(host,env){
 const r=await fetch(env.DB_URL+'/rest/v1/rpc/resolve_custom_domain',{
  method:'POST',headers:{apikey:env.PUBLIC_KEY,'Content-Type':'application/json'},
  body:JSON.stringify({p_host:host}),redirect:'manual',signal:AbortSignal.timeout(6500)});
 if(!r.ok)throw Error('Lookup unavailable');
 return r.json();
}
export default {async fetch(request,env){
 const url=new URL(request.url);
 if(!['GET','HEAD'].includes(request.method))return message('Method not allowed.',405);
 if(url.pathname!=='/'||url.hostname.endsWith('.pages.dev'))return message('Page not found.');
 if(url.protocol==='http:'){url.protocol='https:';return Response.redirect(url.href,308)}
 return servePublication(request,()=>resolve(url.hostname,env));
}};

export async function servePublication(request,lookup,initial){
 try{
  const row=initial===undefined?await lookup():initial;
  if(!row||!/^[a-z0-9_-]{3,30}$/.test(row.username))return message('No published profile connected to this domain.');
  const headers=new Headers();
  for(const h of ['User-Agent','Referer','DNT','Sec-GPC','Purpose','Sec-Purpose']){
   if(request.headers.has(h))headers.set(h,request.headers.get(h));
  }
  const zone=(new URL(request.url).hostname===new URL(origin).hostname&&request.headers.get('x-vercel-ip-timezone'))||request.cf?.timezone;
  if(zone)headers.set('X-PaperStish-Visitor-Zone',zone);
  const page=await fetch(origin+'/'+row.username,{method:request.method,headers,redirect:'manual',cache:'no-store',signal:AbortSignal.timeout(12000)});
  const policy=page.headers.get('Content-Security-Policy')||'';
  if(page.status===404)return message('This profile is not published.');
  if(page.status!==200||!page.headers.get('Content-Type')?.startsWith('text/html')||
     !policy.includes('sandbox')||!policy.includes("script-src 'none'"))throw Error('Invalid profile response');
  const latest=await lookup();
  if(latest?.username!==row.username||latest.published_at!==row.published_at)return message('This profile has changed. Please refresh.',409);
  const out=new Headers({'Cache-Control':'no-store','Content-Security-Policy':policy});
  for(const h of ['Content-Type','Permissions-Policy','Referrer-Policy','X-Content-Type-Options','X-Frame-Options']){
   if(page.headers.has(h))out.set(h,page.headers.get(h));
  }
  return localize(new Response(page.body,{headers:out}),zone);
 }catch{return message('This profile is temporarily unavailable.',503)}
}

// Encode the wall clock as a number comparable to datetime-local fields.
// Formatting the instant in the visitor's IANA zone handles seasonal changes
// and fractional offsets without gathering coordinates or setting cookies.
export function visitorClock(zone,instant=Date.now()){
 try{
  if(!zone||zone.length>80)return instant;
  const parts=new Intl.DateTimeFormat('en-GB',{
   timeZone:zone,year:'numeric',month:'numeric',day:'numeric',hour:'numeric',
   minute:'numeric',second:'numeric',hourCycle:'h23'
  }).formatToParts(instant);
  const t=Object.fromEntries(parts.map(({type,value})=>[type,Number(value)]));
  return Date.UTC(t.year,t.month-1,t.day,t.hour,t.minute,t.second,instant%1000);
 }catch{return instant}
}
export function clockRule(now){
 return {element(el){
  const classes=(el.getAttribute('class')||'').split(/\s+/);
  const marker=classes.find(c=>c.startsWith('ps-clock-'));
  const range=/^ps-clock-(\d{1,16})-(\d{1,16})$/.exec(marker||'');
  if(!range||now<Number(range[1])||now>=Number(range[2])){el.remove();return}
  el.setAttribute('class',classes.filter(c=>c!==marker).join(' '));
  const style=(el.getAttribute('style')||'').replace(/(?:^|;)\s*display:\s*none\s*!important\s*;?\s*$/i,'');
  if(style)el.setAttribute('style',style);else el.removeAttribute('style');
 }};
}
export function localize(page,zone){
 if(typeof HTMLRewriter==='undefined'||!page.body||!page.ok||!page.headers.get('Content-Security-Policy')?.includes("script-src 'none'"))return page;
 const response=new HTMLRewriter().on('li[class*="ps-clock-"]',clockRule(visitorClock(zone))).transform(page);
 response.headers.set('Cache-Control','private, no-store');
 return response;
}
