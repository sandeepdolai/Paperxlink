// Preserve the existing immutable draft keys and owner-scoped Supabase
// requests. This adapter uses the authenticated session, never a service key.
globalThis.createPaperStishDraftTransport=function(owner,authorizedFetch){
 if(!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(owner)||typeof authorizedFetch!=='function')throw Error('Invalid draft storage session');
 return Object.freeze({
  provider:'supabase',
  request(name,options={}){
   if(typeof name!=='string'||! /^[a-f0-9]{64}(?:\.[1-9][0-9]{0,8})?\.(jpg|png|gif|webp|ttf|otf|woff|woff2)$/.test(name))throw Error('Invalid draft media key');
   const method=options.method||'GET';
   if(!['GET','POST'].includes(method))throw Error('Unsupported draft media operation');
   return authorizedFetch('/storage/v1/object/'+(method==='GET'?'authenticated/':'')+'draft-assets/'+owner+'/'+name,options);
  }
 });
};
