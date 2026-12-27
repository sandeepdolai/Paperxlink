// Cookie-free collection on the public route. Only the server can sign a
// click destination or authorize ingestion. No IP address or UA is stored.
const encoder=new TextEncoder(),decoder=new TextDecoder();
const b64=bytes=>btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const unb64=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(s.length/4)*4,'=')),c=>c.charCodeAt(0));
const keyFor=secret=>crypto.subtle.importKey('raw',encoder.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign','verify']);
export function shouldTrack(request){
 const h=request.headers;
 if(request.method!=='GET'||h.get('Sec-GPC')==='1'||h.get('DNT')==='1')return false;
 if(/prefetch|prerender|preview/i.test((h.get('Purpose')||'')+' '+(h.get('Sec-Purpose')||'')))return false;
 const ua=h.get('User-Agent')||'';
 return !!ua&&!/bot|crawler|spider|slurp|facebookexternalhit|WhatsApp|curl|wget|headless|preview|monitor/i.test(ua);
}
export function trafficSource(referrer){
 if(!referrer)return 'Direct / unknown';
 try{
 const h=new URL(referrer).hostname.toLowerCase();
 const hosts=[['Instagram',['instagram.com']],['Facebook',['facebook.com','fb.com']],['YouTube',['youtube.com','youtu.be']],['Google',['google.com','google.co.in']],['TikTok',['tiktok.com']],['X',['x.com','twitter.com','t.co']],['LinkedIn',['linkedin.com']]];
 for(const [name,domains] of hosts)if(domains.some(d=>h===d||h.endsWith('.'+d)))return name;
 return 'Other website';
 }catch{return 'Direct / unknown'}
}
export function dimensions(request){
 const ua=request.headers.get('User-Agent')||'';
 const country=String(request.cf?.country||'XX').toUpperCase();
 return {source:trafficSource(request.headers.get('Referer')),country:/^[A-Z]{2}$/.test(country)?country:'XX',device:!ua?'Unknown':/iPad|Tablet|Android(?!.*Mobile)/i.test(ua)?'Tablet':/Mobile|iPhone|Android/i.test(ua)?'Mobile':'Desktop'};
}
export async function signClick(secret,payload){
 const body=b64(encoder.encode(JSON.stringify(payload)));
 const sig=await crypto.subtle.sign('HMAC',await keyFor(secret),encoder.encode(body));
 return body+'.'+b64(new Uint8Array(sig));
}
export async function readClick(secret,token){
 if(!secret||token.length>8192||!/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token))return null;
 try{
  const [body,sig]=token.split('.');
  if(!await crypto.subtle.verify('HMAC',await keyFor(secret),unb64(sig),encoder.encode(body)))return null;
  const data=JSON.parse(decoder.decode(unb64(body)));
  if(!data||typeof data.url!=='string'||typeof data.slug!=='string'||typeof data.visit!=='string'||typeof data.key!=='string'||typeof data.label!=='string'||!Number.isFinite(data.at))return null;
  const dest=new URL(data.url);
  if(!['http:','https:'].includes(dest.protocol)||dest.username||dest.password)return null;
  return data;
 }catch{return null}
}
export async function analyticsRPC(config,secret,name,args){
 if(!secret)return false;
 const headers={apikey:config.key,'Content-Type':'application/json'};
 if(config.key.split('.').length===3)headers.Authorization='Bearer '+config.key;
 const response=await fetch(config.url+'/rest/v1/rpc/'+name,{method:'POST',headers,body:JSON.stringify({p_token:secret,...args}),signal:AbortSignal.timeout(2200)});
 if(!response.ok)throw Error('Analytics request failed: '+response.status);
 return response.json();
}
// The edge supplies the address. Never forward it, the raw browser string or
// the resulting private digest to a click URL, client or application log.
export async function visitorDigest(request,secret,slug){
 const address=request.headers.get('CF-Connecting-IP');
 if(!address||!secret||!shouldTrack(request))return null;
 const input=JSON.stringify(['visitor-v1',slug,address,request.headers.get('User-Agent')]);
 const hash=await crypto.subtle.sign('HMAC',await keyFor(secret),encoder.encode(input));
 return b64(new Uint8Array(hash));
}
export async function beginVisit(request,config,secret,slug){
 if(!secret||!shouldTrack(request))return null;
 const visit=crypto.randomUUID(),d=dimensions(request);
 try{
  const digest=await visitorDigest(request,secret,slug);
  const ok=await analyticsRPC(config,secret,'record_analytics_view',{p_visitor:digest,p_slug:slug,p_visit:visit,p_source:d.source,p_country:d.country,p_device:d.device});
  return ok?{slug,visit,at:Date.now()}:null;
 }catch{console.warn('Public analytics unavailable');return null}
}
export async function clickResponse(request,config,secret,token,ctx){
 const data=await readClick(secret,token);
 const headers={'Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'};
 if(!data)return new Response('Invalid link.',{status:404,headers});
 if(shouldTrack(request)&&Date.now()-data.at>=0&&Date.now()-data.at<86400000){
  const work=analyticsRPC(config,secret,'record_analytics_click',{p_slug:data.slug,p_visit:data.visit,p_link_key:data.key,p_label:data.label}).catch(()=>console.warn('Click analytics unavailable'));
  if(ctx?.waitUntil)ctx.waitUntil(work);else await work;
 }
 return new Response(null,{status:302,headers:{...headers,Location:data.url}});
}
