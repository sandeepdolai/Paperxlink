// A creator initiates the lookup. Do not forward the browser's cookies, referrer,
// full URL or URL parameters and never connect directly to a submitted host.
export async function websiteIcon(request,lookup=fetch){
 const domain=new URL(request.url).searchParams.get('domain')||'';
 if(request.method!=='GET')return new Response(null,{status:405});
 if(domain.length>253||!/^(?:[a-z0-9][a-z0-9-]{0,62}\.)+[a-z]{2,63}$/.test(domain)||/\.(local|internal|localhost|lan|test|invalid|example|onion)$/.test(domain))
  return new Response(null,{status:400});
 const url=new URL('https://www.google.com/s2/favicons');
 url.searchParams.set('domain',domain);url.searchParams.set('sz','128');
 const options={redirect:'manual',signal:AbortSignal.timeout(5000)};
 try{
  let r=await lookup(url.href,options);
  if([301,302,303,307,308].includes(r.status)){
   const target=new URL(r.headers.get('location'));
   if(target.protocol!=='https:'||target.port||target.username||target.password||!/^t[0-3]\.gstatic\.com$/.test(target.hostname)||target.pathname!=='/faviconV2')throw Error();
   r=await lookup(target.href,options);
  }
  const mime=r.headers.get('content-type')?.split(';')[0];
  if(!r.ok||!['image/png','image/jpeg','image/webp','image/gif'].includes(mime)||!r.body)throw Error();
  const reader=r.body.getReader();let binary='';
  for(;;){
   const {value,done}=await reader.read();if(done)break;
   if(binary.length+value.length>262144){await reader.cancel();throw Error()}
   for(let i=0;i<value.length;i+=8192)binary+=String.fromCharCode(...value.subarray(i,i+8192));
  }
  if(!binary)throw Error();
  return Response.json({icon:'data:'+mime+';base64,'+btoa(binary)},{headers:{'Cache-Control':'public, max-age=86400'}});
 }catch{return new Response(null,{status:404})}
}
