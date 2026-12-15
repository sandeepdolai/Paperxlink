const panelText="\nlet psDomainVersion=0;\nfunction psDomainNext(){return psDomain()}\nasync function psDomainRequest(action,args={}){\n const cloud=window.PaperStishCloud;\n if(!cloud?.auth)throw Error('Sign in to PaperStish to manage your domain.');\n const {data,error}=await cloud.auth.getSession();\n if(error||!data.session||data.session.user.id!==cloud.owner)throw Error('Sign in again to manage this domain.');\n const result=await fetch('/api/domains',{method:'POST',credentials:'omit',cache:'no-store',redirect:'error',\n  headers:{Authorization:'Bearer '+data.session.access_token,'Content-Type':'application/json'},\n  body:JSON.stringify({action,profile:cloud.profileId||null,...args}),signal:AbortSignal.timeout(35000)});\n const body=await result.json();\n if(!result.ok)throw Error(body.error||'Please retry.');\n return body.domain;\n}\nfunction psDomain(){\n psHead('Custom Domain','link','Settings','domain',false);\n const body=$('#panelBody'),version=++psDomainVersion;\n body.innerHTML='<div data-domain-panel style=\"overflow-wrap:anywhere;padding-bottom:30px\" aria-live=\"polite\">Checking your domain…</div>';\n const panel=body.firstElementChild;\n let domain=null,busy=false,mode='www',input='',timer;\n const current=()=>panel.isConnected&&version===psDomainVersion;\n const action=(name,label)=>'<button type=\"button\" class=\"ps-domain-continue\" data-domain-action=\"'+name+'\">'+label+'</button>';\n const hint=text=>'<p class=\"ps-detailtext\" style=\"line-height:1.45;margin:8px 0\">'+text+'</p>';\n const status='<div data-domain-error role=\"alert\" style=\"margin:10px 0;font-size:14px\"></div>';\n const hero=content=>'<div class=\"ps-domain-hero\" style=\"height:auto;min-height:96px;padding:16px 0;background:#f5f5f5\"><label class=\"ps-address\" style=\"background:#fff;color:#161616;width:90%;height:auto;min-height:48px;justify-content:center;padding:12px 16px;border:1px solid #dedede\"><style>[data-domain-panel] #psDomainName{color:#161616}[data-domain-panel] #psDomainName::placeholder{color:#666}[data-domain-panel] button:disabled{opacity:.65}</style>'+icon('lock')+content+'</label></div>';\n const card=(title,content)=>'<div class=\"ps-domain-card\"><strong>'+title+'</strong>'+content+'</div>';\n function entry(){\n  panel.innerHTML=hero('<input id=\"psDomainName\" placeholder=\"'+(mode!=='custom'?'yourname.com':'links.yourname.com')+'\" aria-label=\"Domain name\" autocomplete=\"off\" autocapitalize=\"none\" inputmode=\"url\" spellcheck=\"false\" maxlength=\"250\" value=\"'+esc(input)+'\">')+\n   '<div class=\"ps-domain-tabs\">'+[['root','Root domain'],['www','www'],['custom','Subdomain']].map(([key,label])=>'<button type=\"button\" data-domain-mode=\"'+key+'\" aria-pressed=\"'+(key===mode)+'\" class=\"'+(mode===key?'on':'')+'\">'+label+'</button>').join('')+'</div>'+\n   (mode==='root'?card('Use yourname.com',hint('Show your published profile without www. You need DNS access and an HTTPS host that supports external rewrites, such as Vercel.')+\n    hint('First verify a TXT record. Then add a rewrite for the homepage. Publishing it replaces the current homepage and keeps the address in the browser.')):card('Manual DNS',hint(mode==='www'?'Enter your domain, with or without www. Your public address will start with www.':'Enter the full address, such as links.yourname.com. Your main website stays where it is.')+\n   hint('Publish your profile first. You’ll need access to your domain’s DNS settings to add a TXT record and a CNAME.')))+\n   (mode==='www'?card('Visitors who skip www',hint('Once www is live, set up HTTPS forwarding at your domain provider. This step is optional and replaces the site at the root address.')):'')+\n   status+action('start','Continue '+icon('arrow'));\n }\n function record(type,name,value,first='Name',second='Value'){\n  const line=(label,text)=>'<div style=\"margin-top:10px;font-size:13px\">'+label+'<div style=\"display:flex;align-items:center;gap:8px\"><code style=\"flex:1;min-width:0;font-size:14px;user-select:all\">'+esc(text)+'</code><button type=\"button\" style=\"min-height:40px;font-weight:600\" aria-label=\"Copy '+type+' '+label+'\" data-domain-copy=\"'+esc(text)+'\">Copy</button></div></div>';\n  return card(type,line(first,name)+line(second,value));\n }\n function rootSetup(d){\n  const txt=record('TXT',d.txtName,d.txtValue)+hint('If your DNS provider appends your domain, use <b>_paperstish</b> as the name.');\n  if(d.state==='pending')return txt;\n  const host=esc(d.hostname);\n  return record('HTTPS rewrite','/',d.target,'Exact path','Destination')+\n   hint('Match only <b>'+host+'</b> and the exact path <b>/</b>. Choose an external rewrite. Keep query strings and response headers. Use a public site and exclude login cookies and authorization headers. Disable caching and remove any redirect to www.')+\n   '<details style=\"padding:10px 0\"><summary style=\"cursor:pointer;font-weight:600\">Set up on Vercel</summary>'+\n   hint('Open the project serving '+host+'. In CDN → Routing Rules, select Add Rule. Choose Exact match for / and set the host condition to '+host+'.')+\n   hint('Select Rewrite, paste the destination, then Save and Publish. This replaces your homepage. Return here to check the connection.')+'</details>'+txt;\n }\n function render(){\n  clearTimeout(timer);\n  if(!domain)return entry();\n  const d=domain,root=d.delivery==='rewrite',h=esc(d.hostname),active=d.state==='connected',pending=d.state==='pending',removing=d.state==='removing';\n  const title=removing?'Disconnecting':active?(d.username?'Connected':'Profile unpublished'):pending||d.reason==='txt'?'Verify ownership':d.reason==='dns'?'Check your DNS':root?'Set up the homepage':'Waiting for DNS and HTTPS';\n  const message=removing?'Your profile has stopped serving on this address. Retry to finish removing the connection.':\n   active?(d.username?'This address shows @'+esc(d.username)+(root?'. Keep the TXT record and rewrite in place.':'. Keep both DNS records in place.'):'Publish this profile again to show it here.'):\n   pending||d.reason==='txt'?'Add this TXT record at your DNS provider. Keep it in place so we can recheck ownership. DNS changes can take time.':\n   root?'Your TXT record matched. Add the rewrite at your host and check that HTTPS works. A redirect to www will prevent verification.':\n   'Point the CNAME to PaperStish and turn off proxying. Check for conflicting records at this exact address. We’ll keep checking while HTTPS is issued.';\n  panel.innerHTML=hero('<span style=\"min-width:0;overflow-wrap:anywhere\">'+h+'</span>')+\n   card(title,hint(message)+(active&&d.username?'<a href=\"https://'+h+'/\" target=\"_blank\" rel=\"noopener noreferrer\" style=\"text-decoration:underline\">View profile ↗</a>':''))+\n   (removing?'':(active?'<details><summary style=\"padding:12px 0;cursor:pointer\">Connection settings</summary>':'')+\n    (root?rootSetup(d):record('TXT',d.txtName,d.txtValue)+(pending?'':record('CNAME',d.hostname,d.target))+\n    hint('If your provider adds the domain automatically, enter only the part before it. For example, use <b>_paperstish.www</b> and <b>www</b> for www.yourname.com.'))+(active?'</details>':''))+\n   (active&&h.startsWith('www.')?card('Forward '+h.slice(4),hint('Optional. At your provider, set a permanent HTTPS redirect from <b>https://'+h.slice(4)+'</b> to <b>https://'+h+'</b>. Only do this if you want to replace the root website. Check both addresses after saving.')):'')+\n   status+action('check',removing?'Retry removal':pending?'Verify ownership':active?'Check connection':root?'Check rewrite and HTTPS':'Check DNS and HTTPS')+\n   (removing?'':'<button type=\"button\" style=\"width:100%;min-height:48px;color:#b42318;font-weight:600\" data-domain-action=\"disconnect\">'+(pending?'Cancel setup':'Disconnect domain')+'</button>');\n  if(!active&&!pending&&!removing)timer=setTimeout(()=>{if(current()&&!busy&&!document.hidden)run('status')},30000);\n }\n async function run(name){\n  if(busy||!current())return;\n  const args={};\n  if(name==='start'){\n   const field=panel.querySelector('input');\n   input=field.value.trim().toLowerCase().replace(/^https?:\\/\\//,'').replace(/\\/?$/,'').replace(/\\.$/,'');\n   if(mode==='root'){\n    if(input.startsWith('www.')){panel.querySelector('[role=alert]').textContent='Remove www or choose the www tab.';field.focus();return}\n    args.root=true;\n   }\n   args.hostname=mode==='www'&&!input.startsWith('www.')?'www.'+input:input;\n   if(!input||(!args.root&&args.hostname.split('.').length<3)||!/^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\\.){1,}[a-z]{2,63}$/.test(args.hostname)){\n    panel.querySelector('[role=alert]').textContent='Enter a valid domain without a path or port.';field.focus();return;\n   }\n  }\n  if(name==='disconnect'&&!confirm('Remove '+domain.hostname+' from this profile? Remove the matching DNS records and any homepage rewrite at your provider.'))return;\n  if(domain)args.id=domain.id;\n  busy=true;\n  const button=panel.querySelector('[data-domain-action=\"'+name+'\"]'),label=button?.innerHTML;\n  if(button)button.textContent='Checking…';\n  panel.querySelectorAll('button,input').forEach(el=>el.disabled=true);\n  try{\n   const result=await psDomainRequest(name,args);\n   if(!current())return;\n   domain=result;\n   render();\n   if(name==='disconnect'&&!domain)panel.querySelector('[role=alert]').textContent='Disconnected. Remove the matching DNS records and any homepage rewrite.';\n   if(name==='check'&&domain?.state==='pending')panel.querySelector('[role=alert]').textContent='TXT record not found yet. Check the name and value, then try again in a few minutes.';\n  }catch(e){\n   if(!current())return;\n   const message=e instanceof TypeError||e.name==='TimeoutError'?'Could not connect. Please try again.':e.message;\n   if(!panel.querySelector('[role=alert]'))panel.innerHTML=status+action('status','Retry');\n   panel.querySelector('[role=alert]').textContent=message;\n   if(button)button.innerHTML=label;\n  }finally{busy=false;panel.querySelectorAll('button,input').forEach(el=>el.disabled=false)}\n }\n panel.addEventListener('click',async e=>{\n  const b=e.target.closest('button');if(!b||busy)return;\n  const d=b.dataset;\n  if(d.domainMode){mode=d.domainMode;input=panel.querySelector('input').value;entry()}\n  if(d.domainAction)await run(d.domainAction);\n  if(d.domainCopy){\n   try{await navigator.clipboard.writeText(d.domainCopy);b.textContent='Copied';setTimeout(()=>b.textContent='Copy',1500)}\n   catch{panel.querySelector('[role=alert]').textContent='Select the record text to copy it.'}\n  }\n });\n panel.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.id==='psDomainName'){e.preventDefault();run('start')}});\n run('status');\n}\n";
import {servePublication} from './gateway.js';
// Separate Worker. Only the two routes in docs/custom-domains.md pass through here.
const site='https://paperstish.online';
const target='paperstish-domains.pages.dev';
const uuid=/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;
const reply=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
const fail=(status,message)=>{throw Object.assign(new Error(message),{publicStatus:status})};
export function validHost(h,root=false){
 return typeof h==='string' && h.length<=241 && (root?!h.startsWith('www.'):h.split('.').length>=3) &&
  !/^(co|com|net|org|gov|edu|ac)\.[a-z]{2}$/.test(h) && /^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.){1,}[a-z]{2,63}$/.test(h)
  && !/(^|\.)(paperstish\.online|pages\.dev|workers\.dev|localhost|local|internal|test|example|invalid|onion)$/.test(h)
  && (root||!/^[^.]+\.(co|com|net|org|gov|edu|ac)\.[a-z]{2}$/.test(h));
}
async function db(env,action,args={},authorization){
 const headers={apikey:env.PUBLIC_KEY,'Content-Type':'application/json'};
 if(authorization)headers.Authorization=authorization;
 const r=await fetch(env.DB_URL+'/rest/v1/rpc/domain_command',{method:'POST',redirect:'manual',headers,
  body:JSON.stringify({p_key:env.DOMAIN_KEY,p_action:action,...args}),signal:AbortSignal.timeout(7000)});
 if(r.status===401||r.status===403)fail(401,'Sign in again to manage this domain.');
 if(r.status===409)fail(409,'This connection has changed or belongs to another profile. Refresh and try again.');
 if(r.status===422)fail(422,'Publish this profile before connecting a domain.');
 if(r.status===429)fail(429,'A check just ran. Please wait a few seconds.');
 if(!r.ok)throw Error('Domain database '+r.status);
 return r.json();
}
export async function proof(row){
 const name='_paperstish.'+row.hostname;
 const r=await fetch('https://cloudflare-dns.com/dns-query?type=TXT&name='+encodeURIComponent(name),
  {headers:{Accept:'application/dns-json'},redirect:'manual',signal:AbortSignal.timeout(6000)});
 if(!r.ok)throw Error('DNS lookup failed');
 const dns=await r.json();
 if(![0,3].includes(dns.Status))throw Error('DNS temporarily unavailable');
 return dns.Status===0 && !!dns.Answer?.some(a=>a.type===16 && a.name.toLowerCase().replace(/\.$/,'')===name &&
  a.data.replace(/^"|"$/g,'')==='paperstish='+row.challenge);
}
// The customer keeps their HTTPS host and rewrites only / to this connection's URL.
// Check the public homepage only after its TXT proof. Never forward login data or follow redirects.
export async function rewriteReady(row){
 if(!validHost(row.hostname,true)||!uuid.test(row.id))return false;
 const nonce=crypto.randomUUID();
 try{
  const response=await fetch('https://'+row.hostname+'/?__ps_route='+nonce,{
   method:'GET',redirect:'manual',cache:'no-store',headers:{'Accept':'text/plain','DNT':'1'},
   signal:AbortSignal.timeout(6000)});
  if(response.body)response.body.cancel().catch(()=>{});
  return response.status===200&&response.headers.get('X-PaperStish-Route')===row.id+'.'+nonce;
 }catch{return false}
}
async function rootPage(request,env,url){
 const id=url.pathname.slice('/api/domains/root/'.length);
 if(!uuid.test(id))return reply({error:'Unknown connection'},404);
 if(!['GET','HEAD'].includes(request.method))return reply({error:'Method not allowed'},405);
 const lookup=()=>db(env,'root_lookup',{p_id:id});
 const link=await lookup();
 if(!link)return reply({error:'No active connection'},404);
 const nonce=url.searchParams.get('__ps_route');
 if(uuid.test(nonce))return new Response('PaperStish domain check',{headers:{
  'Content-Type':'text/plain','Cache-Control':'no-store','X-Robots-Tag':'noindex',
  'X-PaperStish-Route':id+'.'+nonce}});
 return servePublication(request,async()=> (await lookup())?.profile,link.profile);
}
async function pages(env,host,method='GET'){
 const root='https://api.cloudflare.com/client/v4/accounts/'+env.ACCOUNT+'/pages/projects/paperstish-domains/domains';
 const r=await fetch(root+(method==='POST'?'':'/'+encodeURIComponent(host)),{
  method,headers:{Authorization:'Bearer '+env.PAGES_TOKEN,'Content-Type':'application/json'},
  body:method==='POST'?JSON.stringify({name:host}):method==='PATCH'?'{}':undefined,
  redirect:'manual',signal:AbortSignal.timeout(8000)});
 const data=await r.json();
 if(r.status===404 && ['GET','DELETE'].includes(method))return null;
 if(!r.ok||!data.success)throw Error('Pages '+method+' '+r.status+' '+data.errors?.[0]?.code);
 return data.result;
}
export async function reconcile(env,row){
 if(!row)return null;
 const update=op=>db(env,op,{p_id:row.id,p_lease:row.lease});
 try{
  if(row.state==='removing'){
   if(row.delivery!=='rewrite')await pages(env,row.hostname,'DELETE');
   return await update('remove');
  }
  if(!await proof(row))return {...await update('pause'),reason:'txt'};
  if(row.state==='pending')row=await update('reserve');
  if(row.delivery==='rewrite'){
   const ready=await rewriteReady(row);
   return {...await update(ready?'activate':'pause'),reason:ready?null:'rewrite'};
  }
  let info=await pages(env,row.hostname);
  if(!info)info=await pages(env,row.hostname,'POST');
  else if(['blocked','error','deactivated'].includes(info.status)||info.validation_data?.status==='error')
   info=await pages(env,row.hostname,'PATCH');
  const ready=info?.name===row.hostname&&info.status==='active';
  const blocked=info?.validation_data?.status==='error'||['blocked','error'].includes(info?.status);
  return {...await update(ready?'activate':'pause'),reason:ready?null:blocked?'dns':'tls'};
 }catch(e){
  await update('release').catch(()=>{});
  if(e.publicStatus)throw e;
  console.warn('Domain check deferred',e.message?.match(/^(Pages \w+ \d+ \d+|DNS [a-z ]+|Domain database \d+)$/)?.[0]||'network');
  fail(503,'Could not finish verification. Your settings are saved. Please retry.');
 }
}
function view(row){
 if(!row)return {domain:null};
 const {id,hostname,state,username,challenge,reason,delivery}=row;
 return {domain:{id,hostname,state,username,reason,txtName:'_paperstish.'+hostname,txtValue:'paperstish='+challenge,delivery,
  target:delivery==='rewrite'?site+'/api/domains/root/'+id:target}};
}
export async function manage(request,env){
 const auth=request.headers.get('Authorization');
 if(!/^Bearer [\w.-]+$/.test(auth||''))fail(401,'Sign in to manage a domain.');
 if(request.headers.get('Origin')!==site||!request.headers.get('Content-Type')?.startsWith('application/json'))fail(403,'Use your PaperStish dashboard.');
 if(+request.headers.get('Content-Length')>2048)fail(400,'Invalid request.');
 const body=await request.json().catch(()=>null);
 if(!body||!['status','start','check','disconnect'].includes(body.action))fail(400,'Invalid action.');
 const {action,profile=null,hostname,id}=body;
 if(profile!==null&&(typeof profile!=='string'||!uuid.test(profile)))fail(400,'Choose a profile.');
 let args={p_profile:profile};
 if(action==='start'){
  if(body.root===true){
   if(!validHost(hostname,true))fail(400,'Enter your root domain without www, such as yourname.com.');
  }else if(!validHost(hostname))fail(400,'Enter a www address or a subdomain you own.');
  args.p_host=hostname;
 }
 const check=action==='check'||action==='disconnect';
 if(check){
  if(typeof id!=='string'||!uuid.test(id))fail(400,'Reload the connection.');
  args.p_id=id;
 }
 const operation=action==='check'?'lock':action==='start'&&body.root===true?'start_root':action;
 const row=await db(env,operation,args,auth);
 return reply(view(check?await reconcile(env,row):row));
}
// The original Worker remains the source of the dashboard until its next asset build.
const linksPanel=null;
const billingPanel=null;
export function insertBilling(source,panel=billingPanel){
 if(!panel||source.includes('// Account-scoped subscription overview.'))return source;
 const start=source.indexOf('// Product catalog mirrors');
 const end=source.indexOf('// Account identity is read',start);
 if(start<0||end<=start||!source.slice(start,end).includes('function psSubscriptionInfo()'))return source;
 return source.slice(0,start)+panel+source.slice(end);
}
export async function dashboard(request,env){
 const res=await fetch(site+'/assets/js/dashboard.js',{redirect:'manual'});
 if(!res.ok)return res;
 const original=insertBilling(await res.text());
 const old=original.indexOf('const psMethods=');
 const start=old>=0?old:original.indexOf('let psDomainVersion=');
 const end=original.indexOf('// Profile settings use',start);
 const patched=start>=0&&end>start&&original.slice(start,end).includes('function psDomainNext()');
 const base=patched?original.slice(0,start)+panelText+'\n'+original.slice(end):original;
 const js=linksPanel&&!base.includes('/* PaperStish link manager */')?base+linksPanel:base;
 return new Response(request.method==='HEAD'?null:js,{headers:{'Content-Type':'application/javascript; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-PaperStish-Domain-Panel':patched?'overlay':js.includes('function psDomainRequest(')?'built':'unchanged'}});
}
export default {
 async fetch(request,env){
  const u=new URL(request.url);
  try{
   if(u.origin!==site)return reply({error:'Unknown origin'},404);
   if(u.pathname==='/assets/js/dashboard.js'&&['GET','HEAD'].includes(request.method))return await dashboard(request,env);
   if(u.pathname.startsWith('/api/domains/root/'))return await rootPage(request,env,u);
   if(u.pathname!=='/api/domains')return reply({error:'Unknown endpoint'},404);
   if(request.method!=='POST')return reply({error:'Method not allowed'},405);
   return await manage(request,env);
  }catch(e){return reply({error:e.publicStatus?e.message:'Domain service temporarily unavailable.'},e.publicStatus||503)}
 },
 async scheduled(event,env){
  const ids=await db(env,'queue');
  for(const id of ids){
   try{await reconcile(env,await db(env,'refresh',{p_id:id}))}
   catch(e){console.warn('Domain refresh deferred',e.publicStatus||503)}
  }
 }
};
