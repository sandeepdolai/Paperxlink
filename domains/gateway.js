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
  return new Response(page.body,{headers:out});
 }catch{return message('This profile is temporarily unavailable.',503)}
}
