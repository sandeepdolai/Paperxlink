// The build injects the same static page for both entry points.
export default {
 async fetch(request){
  const path=new URL(request.url).pathname;
  if(!['/subscription','/subscription/','/assets/subscription/index.html','/assets/subscription/','/assets/subscription'].includes(path))return fetch(request);
  if(!['GET','HEAD'].includes(request.method))return new Response(null,{status:405,headers:{Allow:'GET, HEAD'}});
  return new Response(request.method==='HEAD'?null:page,{headers:{
   'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-cache',
   'Content-Security-Policy':"frame-ancestors 'self'",'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'
  }});
 }
};
