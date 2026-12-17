async function exportStyles(){
 const styles=await Promise.all(['design-system.css','dashboard.css','shop.css'].map(async file=>{
  const response=await fetch(new URL('assets/css/'+file,document.baseURI));
  if(!response.ok)throw new Error('Stylesheet unavailable');
  return response.text();
 }));
 return styles.join('\n');
}
function accountKey(key){if(!window.PaperStishCloud)return key;const id=PaperStishCloud.profileId;return window.paperStishConfig.url+':'+PaperStishCloud.owner+':'+(id&&['paperstish-domain-draft'].includes(key)?id+':':'')+key}
async function inlineExportAssets(html){
 for(const {path,hero} of PaperStishProject.portraits){
  for(const asset of [path,hero])html=html.split(new URL(asset,document.baseURI).href).join(asset);
 }
 for(const name of ['hybrid-vinyl.webp','dashboard-1.jpg','dashboard-2.jpg','dashboard-3.jpg','dashboard-4.jpg','dashboard-5.jpg','dashboard-6.jpg','dashboard-7.jpg','dashboard-8.jpg','paperstish-feather.svg','auth-1.webp','auth-2.webp','auth-3.webp','auth-4.webp','auth-5.webp']){const path='assets/images/'+name;html=html.split(new URL(path,document.baseURI).href).join(path);}
 const pattern=/(?:\.\.\/images\/|assets\/images\/)[a-z0-9-]+\.(?:jpg|png|webp|gif|svg)/g;
 const paths=[...new Set(html.match(pattern)||[])];
 const pairs=await Promise.all(paths.map(async path=>{
  const local=path.startsWith('../images/')?'assets/'+path.slice(3):path;
  const response=await fetch(new URL(local,document.baseURI));
  if(!response.ok)throw new Error('Export asset unavailable: '+local);
  const blob=await response.blob();
  const data=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(reader.error);reader.readAsDataURL(blob)});
  return [path,data];
 }));
 const map=new Map(pairs);return html.replace(pattern,path=>map.get(path)||path);
}

const paths={shop:'<path d="M5 7h14l1.4 12.3A1.5 1.5 0 0 1 19 21H5a1.5 1.5 0 0 1-1.4-1.7L5 7Z"/><path d="M8.5 9V6a3.5 3.5 0 0 1 7 0v3"/>',back:'<path d="M20 12H4m7-7-7 7 7 7"/>',home:'<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>',layers:'<path d="m12 2 10 5-10 5L2 7zM2 12l10 5 10-5M2 17l10 5 10-5"/>',chart:'<path d="M4 20v-6m6 6V9m6 11V5m5 15V2"/>',user:'<circle cx="12" cy="7" r="4"/><path d="M3 22v-3a9 9 0 0 1 18 0v3"/>',undo:'<path d="m9 5-6 6 6 6M3 11h12a6 6 0 0 1 6 6"/>',redo:'<path d="m15 5 6 6-6 6m6-6H9a6 6 0 0 0-6 6"/>',eye:'<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',check:'<path d="m4 12 5 5L20 6"/>',external:'<path d="M13 3h8v8m0-8L10 14m8-1v7a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h7"/>',link:'<path d="M10 13a5 5 0 0 0 7 0l4-4a5 5 0 0 0-7-7l-2 2M14 11a5 5 0 0 0-7 0l-4 4a5 5 0 0 0 7 7l2-2"/>',palette:'<path d="M12 3a9 9 0 1 0 0 18h2a2 2 0 0 0 1-4 1 1 0 0 1 1-2h2a4 4 0 0 0 4-4c0-5-5-8-10-8z"/><circle cx="7" cy="10" r=".8"/><circle cx="11" cy="6.5" r=".8"/><circle cx="16" cy="8" r=".8"/>',type:'<path d="M2 19 8 5l6 14M4 15h8m10 4v-6a4 4 0 1 0-4 4h4m0 0v2"/>',button:'<rect x="2" y="5" width="20" height="14" rx="4"/>',spark:'<path d="m10 2 2.5 6.5L19 11l-6.5 2.5L10 20l-2.5-6.5L1 11l6.5-2.5zM20 2v6m-3-3h6m-3 11v5m-2.5-2.5h5"/>',chevron:'<path d="m9 5 7 7-7 7"/>',arrow:'<path d="M3 12h17m-6-6 6 6-6 6"/>',play:'<path d="m8 4 14 8-14 8z"/>',youtube:'<rect x="2" y="5" width="20" height="14" rx="4" fill="currentColor" stroke="none"/><path d="m10 9 5 3-5 3z" fill="#6d6e7b" stroke="none"/>',spotify:'<circle cx="12" cy="12" r="10" fill="currentColor" stroke="none"/><path d="M6 9c5-1.5 9-.5 12 1M7 13c4-1 7-.5 10 1M8 16c3-.5 5 0 7 1" stroke="#777786" stroke-width="1.5"/>',instagram:'<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17" cy="7" r="1" fill="currentColor"/>',twitter:'<path d="M3 3h5l13 18h-5zM21 3 3 21"/>',more:'<circle cx="5" cy="12" r="1.5" fill="currentColor"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/><circle cx="19" cy="12" r="1.5" fill="currentColor"/>',x:'<path d="m6 6 12 12M18 6 6 18"/>',plus:'<path d="M12 4v16M4 12h16"/>',trash:'<path d="M3 6h18M9 6V3h6v3m4 0-1 15H6L5 6M10 10v7m4-7v7"/>',up:'<path d="m5 14 7-7 7 7"/>',down:'<path d="m5 10 7 7 7-7"/>',globe:'<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a16 16 0 0 1 0 20 16 16 0 0 1 0-20"/>',copy:'<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M16 8V3H3v13h5"/>'};paths.edit='<path d="m15 4 5 5M4 20l4.5-1 12-12a2 2 0 0 0-4-4l-12 12z"/>';paths.share='<path d="M12 15V2m-5 5 5-5 5 5M7 9H4v13h16V9h-3"/>';const icon=n=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[n]||paths.link}</svg>`;const $=s=>document.querySelector(s);const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));const clone=o=>JSON.parse(JSON.stringify(o));let state=PaperStishProject.defaults('dashboard'),history=[],future=[],draft,section;let projectRevision=0;try{const p=PaperStishProject.open('dashboard');state=p.state;projectRevision=p.revision}catch(error){console.error(error)};const assets={sky:'assets/images/dashboard-8.jpg',mountain:'assets/images/dashboard-2.jpg',ocean:'assets/images/dashboard-3.jpg'};let savedDashboard=clone(state),pendingAvatarReads=0,storageFailed=false,dashboardSaving=false;const dashboardDirty=()=>JSON.stringify(state)!==JSON.stringify(savedDashboard);async function persist(next=state){if(pendingAvatarReads){notify('Finish loading your selected image before saving.');return false}dashboardSaving=true;try{const p=await PaperStishProject.save('dashboard',next,projectRevision);state=p.state;savedDashboard=clone(state);projectRevision=p.revision;storageFailed=false;if(p.recovered){location.reload();return false}return true}catch(error){storageFailed=true;notify(error.message||'Could not save profile.');return false}finally{dashboardSaving=false}}async function commit(s){const before=clone(savedDashboard);if(!await persist(s))return false;history.push(before);future=[];render();return true}function notify(t){if(['Changes saved','Photo selected'].includes(t))return;const e=$(screenMode==='editor'?'#editorMessage':'#pageMessage');e.textContent=t;e.classList.remove('hidden')}function safeUrl(v){try{const u=new URL(v);return ['http:','https:'].includes(u.protocol)?u.href:'#'}catch{return '#'}}function safeImage(v){if(typeof v==='string'&&/^(data:image\/(png|jpeg|webp|gif);base64,|https?:\/\/)/i.test(v))return v;if(typeof v==='string'&&/^assets\/images\/[a-z0-9-]+\.(jpg|png|webp|gif)$/i.test(v))return new URL(v,document.baseURI).href;return 'data:image/svg+xml;base64,'+btoa('<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 24 24"><rect width="24" height="24" fill="#eeeff1"/><g fill="none" stroke="#777" stroke-width="1.4">'+paths.user+'</g></svg>')}function bg(s){if(s.background==='custom'&&s.editorWall){const w=s.editorWall,hex=x=>typeof x==='string'&&/^#[a-f0-9]{6}$/i.test(x)?x:'#111111',a=hex(w.a),b=hex(w.b||w.a);if(w.type==='image'&&w.img){const image=safeImage(w.img);return `linear-gradient(#0004,#0004),url('${image}')`}if(w.type==='gradient')return `linear-gradient(160deg,${a},${b})`;return a}return s.background==='neutral'?'linear-gradient(#202020,#202020)':assets[s.background]?`url('${new URL(assets[s.background],document.baseURI).href}')`:s.background==='dark'?'linear-gradient(#1a1a22,#363c51)':s.background==='light'?'linear-gradient(#bbc2d0,#a28e96)':'linear-gradient(#657387,#a57b86)'}
let profileAccent,photoLayout='avatar';
try {
 const editor=PaperStishProject.open('editor').state;
 profileAccent=editor.btn;
 if(['large','hero'].includes(editor.layout))photoLayout=editor.layout;
} catch(error){console.error(error)}
function publicPage(s,scope='ps-preview'){const wide=photoLayout==='hero'&&PaperStishProject.heroPortrait(s.avatar);let linkBg=s.style==='solid'?s.color:s.style==='outline'?'transparent':s.style==='gradient'?'linear-gradient(110deg,#ffffff30,#ffc6bd50)':'#ffffff28';let radius=s.shape==='square'?'8px':s.shape==='rounded'?'15px':'30px';let fontEntry=globalThis.PaperStishFonts?.byName(s.font);if(fontEntry)PaperStishFonts.load(fontEntry.id);let font=fontEntry?.name||(['Georgia','Times New Roman','Arial','Verdana','Trebuchet MS','Courier New'].includes(s.font)?s.font:'Georgia');let socials=Object.entries(s.socials||{}).filter(([k,v])=>safeUrl(v)!=='#').map(([k,v])=>`<a href="${esc(safeUrl(v))}" target="_blank" rel="noopener" aria-label="${esc(k)}">${icon(k)}</a>`).join('');let links=s.links.filter(l=>l.on&&safeUrl(l.url)!=='#').map(l=>`<a class="public-link" href="${esc(safeUrl(l.url))}" target="_blank" rel="noopener">${icon(l.icon)}<span>${esc(l.title)}</span><span class="end">${icon('arrow')}</span></a>`).join('');let content=(Array.isArray(s.content)?s.content:[]).map(contentPreview).join('');return `<article class="public" data-photo-layout="${photoLayout}" data-animation="${esc(s.animation)}" data-layout="${esc(s.layout)}" style="--public-bg:${esc(bg(s))};--profile-font:'${esc(font)}';--link-radius:${radius};--link-bg:${esc(linkBg)};--link-text:${/^#[a-f0-9]{6}$/i.test(s.textColor)?s.textColor:'#ffffff'}"><button class="public-more" data-action="share" aria-label="Share">${icon('more')}</button><img class="p-avatar${wide?' ps-wide-portrait':''}" src="${esc(wide||PaperStishProject.avatar(s.avatar,s.name))}" alt="Profile photo"><h2>${esc(s.name)}</h2><p class="bio">${esc(s.bio)}</p><div class="socials">${socials}</div>${PaperStishShop.profile(s.shop,'<div class="public-links">'+links+'</div><div class="public-content">'+content+'</div>',scope,!!(links||content),profileAccent,{preview:s.shopCard||{}},s.textColor)}</article>`}let currentView='Home',screenMode='main',returnStack=[];
const dashboardRoutes={'/home':'Home','/home/my-page':'My Page','/home/analytics':'Analytics','/home/settings':'Account'};
const settingsRouteBase='/home/settings';
const settingsRoutes=Object.freeze({"/home/settings/account":"profile","/home/settings/security":"ps-security","/home/settings/subscription":"subscription","/home/settings/subscription-info":"ps-subscription-info","/home/settings/profiles":"ps-profiles","/home/settings/create-profile":"ps-create-profile","/home/settings/domain":"domain","/home/settings/qr-code":"ps-qr","/home/settings/embed":"ps-embed","/home/settings/appearance":"ps-appearance","/home/settings/language":"ps-language","/home/settings/support":"ps-support","/home/settings/privacy":"ps-privacy","/home/settings/terms":"ps-terms"});
const subscriptionRoute=settingsRouteBase+'/subscription';
const settingsSectionRoutes=Object.fromEntries(Object.entries(settingsRoutes).map(([route,key])=>[key,route]));
let restoringDashboardRoute=true, returningDashboardRoute=false;
function dashboardRoute(mode=screenMode){
 if(document.getElementById('ps-subscription-dialog')?.open)return subscriptionRoute;
 if(mode==='editor'){
  if(section==='profile'&&returnStack.some(p=>p.section==='account'))return settingsSectionRoutes.profile;
  if(section==='domain-next')return settingsSectionRoutes.domain;
  if(['ps-manage-profile','ps-profile-operation'].includes(section))return settingsSectionRoutes['ps-profiles'];
  if(section!=='profile'&&Object.hasOwn(settingsSectionRoutes,section))return settingsSectionRoutes[section];
  if(section==='account'||section?.startsWith('ps-'))return settingsRouteBase;
 }
 return currentView==='Analytics'?'/home/analytics':currentView==='My Page'?'/home/my-page':'/home';
}
function syncDashboardRoute(mode){
 if(!window.paperStishConfig?.cleanRoutes||restoringDashboardRoute)return;
 const route=dashboardRoute(mode), current=location.pathname;
 if(current===route)return;
 if(returningDashboardRoute&&window.history.state?.psFrom===route){window.history.back();return;}
 window.history[returningDashboardRoute?'replaceState':'pushState'](returningDashboardRoute?null:{psFrom:current},'',route);
}
function restoreDashboardRoute(route){
 restoringDashboardRoute=true;
 try{
  document.getElementById('ps-subscription-dialog')?.psDismiss?.(false);
  if(Object.hasOwn(settingsRoutes,route)){
   screenMode='main';currentView='Home';section=undefined;draft=undefined;
   go('Account');
   const target=settingsRoutes[route];
   if(target==='subscription'){
    const parent=window.history.state?.psFrom;
    if(parent===settingsSectionRoutes['ps-subscription-info'])openPanel('ps-subscription-info');
    psOpenSubscription();
   }else openPanel(target);
  }else{
   if(route===settingsRouteBase){screenMode='main';currentView='Home';section=undefined;draft=undefined}
   go(dashboardRoutes[route]||'Home');
  }
  const canonical=dashboardRoute();
  if(location.pathname!==canonical)window.history.replaceState(null,'',canonical);
 }finally{restoringDashboardRoute=false}
}

function clearMessages(){for(const id of ['editorMessage','pageMessage']){$('#'+id).textContent='';$('#'+id).classList.add('hidden')}}
function displayScreen(mode){screenMode=mode;syncDashboardRoute(mode);document.body.dataset.screen=mode;$('#homeDashboard').classList.toggle('hidden',mode!=='main'||currentView!=='Home');$('#myPageView').classList.toggle('hidden',mode!=='main'||currentView!=='My Page');$('#analyticsView').classList.toggle('hidden',mode!=='main'||currentView!=='Analytics');$('#editor').classList.toggle('hidden',mode!=='editor');$('#previewView').classList.toggle('hidden',mode!=='preview');const active=mode==='editor'&&dashboardRoute(mode).startsWith(settingsRouteBase)?'Account':mode==='editor'&&section!=='more'?'My Page':currentView;document.querySelectorAll('nav [data-nav]').forEach(b=>{b.classList.toggle('active',b.dataset.nav===active);b.setAttribute('aria-current',b.dataset.nav===active?'page':'false')});document.title=(mode==='editor'?$('#panelTitle').textContent:mode==='preview'?'Preview':currentView)+' · PaperStish';clearMessages();window.scrollTo(0,0)}
function go(n){returnStack=[];draft=undefined;section=undefined;if(n==='Account'){currentView='Home';openPanel('account');return}currentView=n;displayScreen('main');if(n==='Analytics')renderAnalytics();else if(n==='Home')loadHomeViews()}
function rememberScreen(){returnStack.push({mode:screenMode,view:currentView,section,draft:draft?clone(draft):undefined})}
function backScreen(){const prev=returnStack.pop();if(!prev){go('My Page');return}currentView=prev.view;section=prev.section;draft=prev.draft;if(prev.mode==='editor'){$('#parentTitle').textContent=section==='domain'?'Settings':section==='account'||section==='more'?currentView:'My Page';renderPanel();}displayScreen(prev.mode);if(prev.mode==='main'&&currentView==='Analytics')renderAnalytics()}
const shortcuts=[['link','Links','links'],['shop','Shop','shop']];$('#homeShortcuts').innerHTML=shortcuts.map(([i,l,k])=>`<button class="home-shortcut" data-open="${k}" aria-label="${l}" title="${l}">${icon(i)}<span>${l}</span></button>`).join('');const actions=()=>`<button class="action dark" onclick="location.href=window.paperStishConfig?.cleanRoutes?'/home/editor':'profile-editor.html'">Edit</button><button class="action icon" data-action="undo" aria-label="Undo">${icon('undo')}</button><button class="action icon" data-action="redo" aria-label="Redo">${icon('redo')}</button><span class="spacer"></span><button class="action hidden" data-action="cancel-dashboard">Cancel</button><button class="action dark hidden" data-action="save-dashboard">Save</button><button class="action" data-action="preview">${icon('eye')}Preview</button><button class="action dark" data-action="publish">${icon('check')}Publish</button>`;$('#desktopActions').innerHTML=$('#mobileActions').innerHTML=actions();const art={shop:'<div class="art"></div>',links:`<div class="art link-art">${[1,2].map(()=>`<div class="art-pill">${icon('link')}<i></i></div>`).join('')}</div>`,content:`<div class="art media-art"><span class="photo one"></span><span class="photo two"></span><span class="photo three">${icon('play')}</span></div>`,design:`<div class="art design-art"><span class="photo one"></span><span class="photo two"></span><span class="photo three"></span></div>`,typography:'<div class="art type-art">Aa</div>',buttons:`<div class="art buttons-art"><div class="sample-button">${icon('arrow')}</div><div class="sample-button light">${icon('arrow')}</div></div>`,animations:'<div class="art anim-art"><i class="sheet"></i><i class="sheet"></i><i class="sheet"></i><i class="sheet"></i></div>'};$('#tiles').innerHTML=[['links','link','Links'],['shop','shop','Shop']].map(([k,i,n])=>`<button class="tile" data-open="${k}"><span class="tile-label">${icon(i)}${n}<span class="arrow">${icon('chevron')}</span></span>${art[k]}</button>`).join('');document.querySelectorAll('[data-icon]').forEach(e=>e.innerHTML=icon(e.dataset.icon));function render(){$('#homeName').textContent=state.name||'My page';$('#homeAddress').textContent=window.PaperStishCloud?'Private cloud draft':'Local draft';const photo=PaperStishProject.avatar(state.avatar,state.name);document.documentElement.style.setProperty('--avatar',`url("${photo}")`);$('#accountThumb').src=photo;$('#idName').textContent=state.name||'My page';$('#idAddress').textContent=window.PaperStishCloud?'Private cloud draft':'Local draft';$('#livePreview').innerHTML=publicPage(state,'ps-mini');document.querySelectorAll('[data-action=undo]').forEach(e=>e.disabled=!history.length);document.querySelectorAll('[data-action=redo]').forEach(e=>e.disabled=!future.length);document.querySelectorAll('[data-action=save-dashboard],[data-action=cancel-dashboard]').forEach(e=>e.classList.toggle('hidden',!dashboardDirty()))}const field=(label,key,value,type='text')=>`<label class="field">${label}<input data-field="${key}" type="${type}" value="${esc(value)}"></label>`;const choices=(key,opts,sel)=>`<div class="choice-grid">${opts.map(([v,l,extra])=>`<button class="choice ${v===sel?'selected':''}" data-choice="${key}" data-value="${esc(v)}">${extra||''}${esc(l)}</button>`).join('')}</div>`;function openPanel(k){if(k==='analytics'){go('Analytics');return}rememberScreen();section=k;draft=clone(state);$('#parentTitle').textContent=k==='domain'?'Settings':k==='account'||k==='more'||k==='shop'?currentView:'My Page';renderPanel();displayScreen('editor')}function renderPanel(){const titles={shop:'Shop',profile:'Profile',links:'Links',content:'Content',design:'Design',typography:'Typography',buttons:'Buttons',animations:'Animations',home:'Home',analytics:'Analytics',account:'Account',domain:'Custom Domain',more:'More'};$('#panelTitle').textContent=titles[section];let h='';switch(section){case 'shop':h=PaperStishShop.manager(draft.shop);break;case 'profile':h=field('Name','name',draft.name)+field('Username','username',draft.username)+`<label class="field">Bio<textarea data-field="bio">${esc(draft.bio)}</textarea></label><label class="field">Profile photo<input type="file" accept="image/png,image/jpeg,image/webp,image/gif" id="avatarUpload"></label><h3 class="section-label">Social links</h3>`+Object.entries(draft.socials).map(([k,v])=>field(k,'social.'+k,v,'url')).join('');break;case 'links':h=draft.links.map((l,i)=>`<div class="edit-row"><strong>${esc(l.title||'New link')}</strong><div class="row-tools"><label class="toggle"><input type="checkbox" data-link="${i}" data-key="on" ${l.on?'checked':''}>Visible</label><button data-move="${i}" data-dir="-1" aria-label="Move up">${icon('up')}</button><button data-move="${i}" data-dir="1" aria-label="Move down">${icon('down')}</button><button data-remove="${i}" aria-label="Delete">${icon('trash')}</button></div><label class="field">Label<input data-link="${i}" data-key="title" value="${esc(l.title)}"></label><label class="field">URL<input type="url" data-link="${i}" data-key="url" value="${esc(l.url)}"></label><label class="field">Icon<select data-link="${i}" data-key="icon">${['link','youtube','spotify','instagram','twitter','globe'].map(v=>`<option ${v===l.icon?'selected':''}>${v}</option>`).join('')}</select></label></div>`).join('')+`<button class="action dark" data-action="add-link">${icon('plus')}Add link</button>`;break;case 'content':h=draft.content.map((c,i)=>`<div class="edit-row"><strong>${esc(c.type)}</strong><button data-remove-content="${i}" aria-label="Remove">${icon('trash')}</button><label class="field">Title<input data-content="${i}" data-key="title" value="${esc(c.title||'')}"></label><label class="field">${c.type==='Text'?'Text':'URL'}<textarea data-content="${i}" data-key="value">${esc(c.value||'')}</textarea></label></div>`).join('')+`<h3 class="section-label">Add content</h3><div class="choice-grid">${['Image','Video','Music','Text','Product','Embed link'].map(x=>`<button class="choice" data-add-content="${x}">${x}</button>`).join('')}</div>`;break;case 'design':h='<h3 class="section-label">Backgrounds</h3>'+choices('background',[['sky','Dusk','<span class="wall" style="width:100%;background-image:var(--sky)"></span>'],['mountain','Mountain','<span class="wall" style="width:100%;background-image:var(--mountain)"></span>'],['ocean','Ocean','<span class="wall" style="width:100%;background-image:var(--ocean)"></span>'],['dark','Midnight'],['light','Mist']],draft.background)+'<h3 class="section-label">Layout</h3>'+choices('layout',[['stack','Stack'],['grid','Grid'],['list','List']],draft.layout);break;case 'typography':h='<h3 class="section-label">Font family</h3>'+choices('font',['Georgia','Times New Roman','Arial','Verdana','Trebuchet MS','Courier New'].map(f=>[f,f,`<span style="font:32px '${f}'">Aa</span>`]),draft.font);break;case 'buttons':h='<h3 class="section-label">Button style</h3>'+choices('style',[['glass','Glass'],['solid','Solid'],['outline','Outline'],['gradient','Gradient']],draft.style)+'<h3 class="section-label">Shape</h3>'+choices('shape',[['pill','Pill'],['rounded','Rounded'],['square','Square']],draft.shape)+field('Fill color','color',draft.color,'color')+field('Label color','textColor',draft.textColor,'color');break;case 'animations':h=choices('animation',[['none','None'],['fade','Fade'],['rise','Slide up'],['pop','Scale']],draft.animation);break;case 'more':h=`<button class="settings-row" data-open="design">Design ${icon('chevron')}</button><button class="settings-row" data-open="profile">Profile ${icon('chevron')}</button><button class="settings-row" data-open="domain">Custom domain ${icon('chevron')}</button><button class="settings-row" data-action="share">Sharing status ${icon('copy')}</button>`;break;case 'home':h=`<div class="settings-row"><strong>${esc(state.name)}</strong><button class="action" data-action="preview">Preview</button></div><button class="action dark" data-nav="My Page">Edit page</button><button class="action" data-action="share">${icon('external')}Sharing status</button>`;break;case 'account':h=`<button class="settings-row" data-open="profile">Profile ${icon('chevron')}</button><button class="settings-row" data-open="domain">Custom domain ${icon('chevron')}</button>`;break;case 'domain':h=field('Domain','domain',draft.domain)+`${choices('domainMethod',[['automatic','Automatic'],['manual','Manual DNS'],['nameservers','Nameservers']],draft.domainMethod)}`;break;}$('#panelBody').innerHTML=h;if(section==='shop'){
 $('#panelBody').prepend(studioTabs());
 PaperStishShop.bind($('#panelBody'),draft,renderPanel);
 $('#parentTitle').textContent=currentView;
}$('.screen-footer').classList.toggle('hidden',['home','analytics','account','more'].includes(section));$('.screen-footer [data-action=draft-preview]').classList.toggle('hidden',section==='domain')}function showPreview(s=state){rememberScreen();$('#fullPreview').innerHTML=publicPage(s);displayScreen('preview')}function validate(){if(draft.username&&!/^[a-z0-9_-]{3,30}$/i.test(draft.username)){notify('Use 3–30 letters, numbers, underscores or hyphens in the username.');return false}for(const l of draft.links){if(l.on&&(!l.title.trim()||safeUrl(l.url)==='#')){notify('Each visible link needs a label and valid HTTPS or HTTP URL.');return false}}if(draft.domain&&!/^(?:[a-z0-9-]+\.)+[a-z]{2,}$/i.test(draft.domain)){notify('Enter a domain without https:// or a path.');return false}return true}document.addEventListener('input',e=>{const t=e.target;if(t.dataset.field&&draft){let k=t.dataset.field;if(k.startsWith('social.'))draft.socials[k.split('.')[1]]=t.value;else draft[k]=t.value}if(t.dataset.link!==undefined&&draft){draft.links[+t.dataset.link][t.dataset.key]=t.type==='checkbox'?t.checked:t.value}if(t.dataset.content!==undefined&&draft)draft.content[+t.dataset.content][t.dataset.key]=t.value});document.addEventListener('change',e=>{if(e.target.id==='avatarUpload'&&e.target.files[0]){const file=e.target.files[0];if(!/^image\/(png|jpeg|webp|gif)$/.test(file.type)){notify('Choose a supported image.');return}if(file.size>10485760){notify('This image exceeds the current 10 MB file limit.');return}const target=draft,reader=new FileReader();pendingAvatarReads++;reader.onload=()=>{try{if(draft!==target)return;draft.avatar=reader.result;if(section==='profile'&&$('.pf-avatar'))renderPanel();notify('Photo selected')}finally{pendingAvatarReads--}};reader.onerror=reader.onabort=()=>{pendingAvatarReads--;notify('Could not read this image. Try again.')};reader.readAsDataURL(file)}});document.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;if(b.hasAttribute('data-avatar-preset')){if(!draft||section!=='profile'||pendingAvatarReads)return;const choice=b.dataset.avatarPreset;if(choice&&!PaperStishProject.isPortrait(choice))return;draft.avatar=choice;renderPanel();return}if(b.dataset.open){openPanel(b.dataset.open);return}if(b.dataset.nav){go(b.dataset.nav);return}if(b.dataset.choice){draft[b.dataset.choice]=b.dataset.value;renderPanel();return}if(b.dataset.remove!==undefined){draft.links.splice(+b.dataset.remove,1);renderPanel();return}if(b.dataset.removeContent!==undefined){draft.content.splice(+b.dataset.removeContent,1);renderPanel();return}if(b.dataset.addContent){draft.content.push({type:b.dataset.addContent,title:'',value:''});renderPanel();return}if(b.dataset.move!==undefined){const i=+b.dataset.move,j=i+(+b.dataset.dir);if(j>=0&&j<draft.links.length)[draft.links[i],draft.links[j]]=[draft.links[j],draft.links[i]];renderPanel();return}switch(b.dataset.action){case 'close':case 'cancel':if(section==='shop'&&JSON.stringify(draft)!==JSON.stringify(state)&&!confirm('Discard unsaved Shop changes?'))break;backScreen();break;case 'save':if(validate()&&await commit(draft)){draft=clone(state);backScreen()}break;case 'add-link':draft.links.push({title:'New link',url:'',icon:'link',on:true});renderPanel();break;case 'undo':if(history.length){future.push(clone(state));state=clone(history.pop());render()}break;case 'redo':if(future.length){history.push(clone(state));state=clone(future.pop());render()}break;case 'save-dashboard':if(await commit(state)){render()}break;case 'cancel-dashboard':state=clone(savedDashboard);history=[];future=[];render();break;case 'preview':showPreview();break;case 'draft-preview':showPreview(section==='shop'&&draft.shop?{...draft,shop:{...draft.shop,first:true}}:draft);break;case 'close-preview':backScreen();break;case 'publish':{if(dashboardDirty()){notify('Save your changes before publishing.');break}if(window.PaperStishCloud?.publication){location.href=window.paperStishConfig?.cleanRoutes?'/home/editor?publish=1':'profile-editor.html?publish=1';break}try{const exportCss=await exportStyles();let html='<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+esc(state.name||'My page')+'</title><style>'+exportCss+'body{background:#272a38}.public{max-width:600px;margin:auto;min-height:100dvh;border-radius:0;padding:64px 24px}.public-more{display:none}</style></head><body>'+publicPage(state)+'</body></html>';html=await inlineExportAssets(html);const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([html],{type:'text/html'}));a.download=(state.username||'paperstish-page')+'.html';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);if(storageFailed)notify('Device storage unavailable. Changes are in memory only.')}catch(error){notify('Could not export page. Please retry.');console.error(error)}break}case 'share':{if(window.PaperStishCloud?.publication){if(dashboardDirty()){notify('Save your changes before opening publication settings.');break}location.href=window.paperStishConfig?.cleanRoutes?'/home/editor?publish=1':'profile-editor.html?publish=1';break}notify('This private draft has no public link. You can export it from My Page.');break}}});let analyticsData=null, analyticsRequest=0;
const analyticsNumber=n=>Number(n||0).toLocaleString();
const analyticsMetric=()=>$('#analyticsView .analytics-chart [aria-pressed="true"]').dataset.analyticsTab;
const analyticsVisitor=()=>document.querySelector('[data-analytics-tab="devices"]').getAttribute('aria-pressed')==='true'?'devices':'countries';
function analyticsBreakdown(rows,total,country=false){
 if(!rows?.length)return '<div class="analytics-empty">No data yet</div>';
 const regions=country&&typeof Intl.DisplayNames==='function'?new Intl.DisplayNames(['en'],{type:'region'}):null;
 return rows.map(row=>{
  const pct=total?Math.round(100*row.count/total):0;
  let label=row.label;
  if(country){if(label==='XX')label='Unknown';else try{label=regions?.of(label)||label}catch{}}
  return '<div class="analytics-breakdown-row"><span>'+esc(label)+'</span><b>'+analyticsNumber(row.count)+'</b><small>'+pct+'%</small><div class="analytics-breakdown-track"><i style="width:'+Math.min(100,Math.max(0,pct))+'%"></i></div></div>';
 }).join('');
}
let homeViewsRequest=0;
function showHomeViews(views){
 const label=$('.home-stat-number');
 if(!label||!Number.isFinite(views))return;
 label.textContent=analyticsNumber(views);
 label.setAttribute('aria-label',label.textContent+' views in the last 7 days');
}
async function loadHomeViews(){
 if(!window.PaperStishCloud?.analytics)return;
 const request=++homeViewsRequest;
 try{
  const data=await PaperStishCloud.analytics(7);
  if(request===homeViewsRequest)showHomeViews(data.views);
 }catch{/* Keep the most recent confirmed total. */}
}
function analyticsLinksFor(data){
 const byKey=new Map((data.links||[]).map(row=>[row.key,row]));
 const links=state.links.filter(l=>l.on).map(l=>{const k='link:'+l._psId;const tracked=byKey.get(k);byKey.delete(k);return {label:l.title,count:tracked?.count||0,icon:l.icon||'link'}});
 for(const row of byKey.values())links.push({label:row.label||'Published link',count:row.count,icon:'link'});
 links.sort((a,b)=>b.count-a.count);
 return links;
}
function drawAnalytics(){
 const data=analyticsData;if(!data)return;
 const totals=[analyticsNumber(data.views),data.unique_visitors==null?'—':analyticsNumber(data.unique_visitors),analyticsNumber(data.clicks),data.views?(100*data.clicked_visits/data.views).toFixed(1)+'%':'0%'];
 document.querySelectorAll('#analyticsView .analytics-metric b').forEach((el,i)=>el.textContent=totals[i]);
 $('#clickedVisits').textContent=analyticsNumber(data.clicked_visits)+(data.clicked_visits===1?' clicked visit':' clicked visits');
 const metric=analyticsMetric(),daily=data.daily||[],values=daily.map(d=>Number(d[metric])||0);
 const caption=metric==='unique_visitors'?'estimated visitors':metric;
 const plot=$('#analyticsPlot'),max=Math.max(1,...values);
 if(!values.some(n=>n>0))plot.textContent=metric==='unique_visitors'?'No visitor estimates yet':metric==='views'?'No page views yet':'No link clicks yet';
 else{
  const points=values.map((v,i)=>[12+i*296/Math.max(1,values.length-1),134-112*v/max]);
  const line=points.map(p=>p.join(',')).join(' ');
  plot.innerHTML='<svg class="analytics-real-chart" viewBox="0 0 320 148" preserveAspectRatio="none" role="img" aria-label="'+esc(caption+' by day, UTC')+'"><polygon points="12,134 '+line+' 308,134" fill="#2762EE" opacity=".09"/><polyline points="'+line+'" fill="none" stroke="#2762EE" stroke-width="2.5" vector-effect="non-scaling-stroke" stroke-linejoin="round" stroke-linecap="round"/><line class="ps-chart-crosshair" x1="308" x2="308" y1="8" y2="134" stroke="#2762EE" stroke-dasharray="3 4"/><circle class="ps-chart-dot" cx="'+points.at(-1)[0]+'" cy="'+points.at(-1)[1]+'" r="4" fill="#2762EE" stroke="white" stroke-width="2"/></svg><div class="analytics-chart-value" aria-live="polite"></div>';
  const svg=plot.querySelector('svg'),label=plot.querySelector('.analytics-chart-value');
  const show=i=>{const point=points[i];const cross=svg.querySelector('.ps-chart-crosshair'),dot=svg.querySelector('.ps-chart-dot');cross.setAttribute('x1',point[0]);cross.setAttribute('x2',point[0]);dot.setAttribute('cx',point[0]);dot.setAttribute('cy',point[1]);label.textContent=daily[i].day+' · '+(daily[i][metric]==null?'Unavailable':analyticsNumber(values[i])+' '+(values[i]===1?caption.slice(0,-1):caption))};
  show(values.length-1);
  svg.addEventListener('pointermove',event=>{const rect=svg.getBoundingClientRect();const i=Math.round(((event.clientX-rect.left)/rect.width*320-12)/296*(values.length-1));show(Math.max(0,Math.min(values.length-1,i)))});
  svg.setAttribute('tabindex','0');let index=values.length-1;
  svg.addEventListener('keydown',event=>{if(!['ArrowLeft','ArrowRight'].includes(event.key))return;event.preventDefault();index=Math.max(0,Math.min(values.length-1,index+(event.key==='ArrowLeft'?-1:1)));show(index)});
 }
 const format=d=>new Date(d+'T00:00:00Z').toLocaleDateString('en-US',{month:'short',day:'numeric',timeZone:'UTC'});
 if(daily.length)$('#analyticsAxis').innerHTML=Array.from({length:5},(_,i)=>'<span>'+format(daily[Math.round((daily.length-1)*i/4)].day)+'</span>').join('');
 const links=analyticsLinksFor(data);
 $('#analyticsLinks').innerHTML=links.length?links.map(l=>'<div class="analytics-link">'+icon(l.icon)+'<span>'+esc(l.label)+'</span><span class="link-metric">'+analyticsNumber(l.count)+'</span></div>').join(''):'<div class="analytics-empty">No links yet</div>';
 const source=$('#analyticsSources');source.innerHTML=analyticsBreakdown(data.sources,data.views);
 $('#analyticsVisitors').innerHTML=analyticsBreakdown(data[analyticsVisitor()],data.views,analyticsVisitor()==='countries');
}
function analyticsCSV(data,links){
 const rows=[['Section','Label','Page views','Estimated unique visitors','Measured views','Link clicks','Clicked visits','CTR (%)'],
  ['Summary',data.daily[0].day+' to '+data.daily.at(-1).day+' UTC',data.views,data.unique_visitors,data.measured_views,data.clicks,data.clicked_visits,data.views?(100*data.clicked_visits/data.views).toFixed(1):0]];
 for(const d of data.daily)rows.push(['Daily (UTC)',d.day,d.views,d.unique_visitors,d.measured_views,d.clicks]);
 for(const l of links)rows.push(['Link',l.label,'','','',l.count]);
 for(const [key,name] of [['sources','Source'],['countries','Country'],['devices','Device']]){
  for(const r of data[key])rows.push([name,r.label,r.count]);
 }
 const cell=value=>{
  let text=String(value??'');
  if(/^[\s\u0000-\u001f]*[=+@\-＝＋＠－]|^[\t\r\n]/u.test(text))text="'"+text;
  return '"'+text.replaceAll('"','""')+'"';
 };
 return '\uFEFF'+rows.map(row=>Array.from({length:8},(_,i)=>cell(row[i])).join(',')).join('\r\n')+'\r\n';
}
const exportButton=$('#analyticsExport');
exportButton.addEventListener('click',()=>{
 const data=analyticsData;
 if(!data||exportButton.disabled)return;
 const blob=new Blob([analyticsCSV(data,analyticsLinksFor(data))],{type:'text/csv;charset=utf-8'});
 const link=document.createElement('a');
 link.href=URL.createObjectURL(blob);
 link.download='paperstish-'+data.daily[0].day+'-to-'+data.daily.at(-1).day+'.csv';
 document.body.append(link);link.click();link.remove();
 setTimeout(()=>URL.revokeObjectURL(link.href),60000);
});
let analyticsTimer,analyticsPending=false;
function analyticsVisible(){
 return !document.hidden&&!!document.querySelector('#analyticsView:not(.hidden)');
}
function refreshAnalytics(){
 clearTimeout(analyticsTimer);
 if(analyticsVisible()&&!analyticsPending&&window.PaperStishCloud?.analytics)void renderAnalytics(true);
}
document.addEventListener('visibilitychange',refreshAnalytics);
window.addEventListener('online',refreshAnalytics);
window.addEventListener('pageshow',event=>{if(event.persisted)refreshAnalytics()});
async function renderAnalytics(background=false){
 clearTimeout(analyticsTimer);
 const request=++analyticsRequest;
 const days=Number($('#analyticsRange').value);
 if(!window.PaperStishCloud?.analytics){
  $('#analyticsLinks').innerHTML=state.links.filter(l=>l.on).map(l=>'<div class="analytics-link">'+icon(l.icon||'link')+'<span>'+esc(l.title)+'</span><span class="link-metric">—</span></div>').join('')||'<div class="analytics-empty">No links yet</div>';
  const format=d=>d.toLocaleDateString('en-US',{month:'short',day:'numeric'});
  $('#analyticsAxis').innerHTML=Array.from({length:5},(_,i)=>{const d=new Date();d.setDate(d.getDate()-Math.round((days-1)*(4-i)/4));return '<span>'+format(d)+'</span>'}).join('');
  return;
 }
 const status=$('#analyticsStatus');
 analyticsPending=true;
 if(!background||!analyticsData){
  analyticsData=null;
  exportButton.disabled=true;
  $('#clickedVisits').textContent='';
  document.querySelectorAll('#analyticsView .analytics-metric b').forEach(el=>el.textContent='—');
  $('#analyticsPlot').textContent='Loading analytics…';$('#analyticsAxis').replaceChildren();
  $('#analyticsLinks').textContent='Loading…';$('#analyticsSources').textContent='Loading…';$('#analyticsVisitors').textContent='Loading…';
  status.textContent='';
 }
 try{
  const data=await PaperStishCloud.analytics(days);
  if(request!==analyticsRequest)return;
  if(!data||!Array.isArray(data.daily)||data.daily.length!==days)throw Error('Invalid analytics response');
  if(JSON.stringify(data)!==JSON.stringify(analyticsData)){
   analyticsData=data;
   drawAnalytics();
  }
  if(days===7){++homeViewsRequest;showHomeViews(data.views)}
  exportButton.disabled=false;
  const time=new Date().toLocaleTimeString([],{hour:'2-digit',minute:'2-digit',second:'2-digit'});
  status.textContent=data.views?'Updated '+time:'No visits yet';
  const cadence=document.createElement('span');
  cadence.textContent='Refreshes every 30s';
  status.append(cadence);
  if(data.measured_views<data.views)status.append(' · Visitor estimate covers '+analyticsNumber(data.measured_views)+' of '+analyticsNumber(data.views)+' views');
 }catch{
  if(request!==analyticsRequest)return;
  if(!analyticsData){
   $('#analyticsPlot').textContent='Analytics unavailable';$('#analyticsLinks').textContent='—';$('#analyticsSources').textContent='—';$('#analyticsVisitors').textContent='—';
  }
  status.textContent=analyticsData?'Showing last results. Refresh failed. ':'Could not load analytics. ';
  const retry=document.createElement('button');retry.type='button';retry.textContent='Retry';retry.onclick=refreshAnalytics;status.append(retry);
 }finally{
  if(request===analyticsRequest){
   analyticsPending=false;
   if(analyticsVisible())analyticsTimer=setTimeout(refreshAnalytics,30000);
  }
 }
}
$('#analyticsRange').addEventListener('change',()=>renderAnalytics());
document.querySelectorAll('[data-analytics-tab]').forEach(b=>b.addEventListener('click',()=>{
 b.parentElement.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));
 if(analyticsData){drawAnalytics();return}
 if(!window.PaperStishCloud?.analytics){const k=b.dataset.analyticsTab;if(k==='views'||k==='clicks'||k==='unique_visitors')$('#analyticsPlot').textContent='No '+(k==='unique_visitors'?'visitor':k)+' data yet';else $('#analyticsVisitors').textContent=k==='countries'?'No country data':'No device data'}
}));

paths.image='<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8" cy="8" r="1.5"/><path d="m3 17 5-5 4 4 4-5 5 6"/>';paths.music='<path d="M9 18V5l12-3v13M9 9l12-3"/><ellipse cx="6" cy="18" rx="3" ry="2"/><ellipse cx="18" cy="15" rx="3" ry="2"/>';paths.bag='<rect x="4" y="7" width="16" height="14" rx="3"/><path d="M8 8V5a4 4 0 0 1 8 0v3"/>';paths.grid='<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>';paths.sliders='<path d="M3 6h6m4 0h8M3 12h12m4 0h2M3 18h3m4 0h11"/><circle cx="11" cy="6" r="2"/><circle cx="17" cy="12" r="2"/><circle cx="8" cy="18" r="2"/>';paths.sort='<path d="M7 21V3m-5 5 5-5 5 5m5-5v18m-5-5 5 5 5-5"/>';
let contentFilter='All',linkCategory='links',linkOrder=false,detail=null,expandedDesign='';const origRenderPanel=renderPanel,origOpenPanel=openPanel,origBackScreen=backScreen;
const refTabs=(items,selected,kind)=>`<div class="ref-tabs">${items.map(([label,i,key])=>`<button class="${label===selected?'on':''}" data-${kind}="${key||label}" ${label===selected?'aria-pressed="true"':''}>${i?icon(i):''}${label}</button>`).join('')}</div>`;
const refAdd=(label,action)=>`<button class="ref-add" data-ref="${action}"><span>${icon('plus')}</span>${label}</button>`;
const refNav=()=>`<nav class="ref-editor-nav">${[['Design','home','design'],['Links','layers','links'],['Content','layers','content'],['Typography','type','typography'],['Animations','spark','animations']].map(([l,i,k])=>`<button data-ref-screen="${k}" class="${k===section?'on':''}">${i==='type'?'<span style="font:22px Georgia">Aa</span>':icon(i)}${l}</button>`).join('')}</nav>`;
function brandIcon(k){let i=icon(k);if(k==='youtube')i=i.replace('#6d6e7b','#ffffff');if(k==='spotify')i=i.replace('#777786','#ffffff');return `<span class="ref-brandicon ${esc(k)}">${k==='instagram'?`<i>${i}</i>`:i}</span>`}
function refHeading(title,i){$('#panelTitle').innerHTML=icon(i)+esc(title);$('#parentTitle').textContent='My Page';$('#editor').dataset.reference=section;$('#editor').querySelector('.screen-back .ref-more')?.remove();$('#editor').querySelector('.screen-back').insertAdjacentHTML('beforeend',`<button class="ref-more" data-ref="more" aria-label="More">${icon('more')}</button>`)}
const refSave=async()=>{if(!validate()||!await commit(draft))return false;draft=clone(state);return true};
const libraryTypes={
 Image:['image','Image','Upload a file or import a URL'],
 Video:['play','Video','Link to a video'],
 Music:['music','Music','Customize a vinyl disk or add a link'],
 Product:['bag','Product link','Open a product page'],
 Text:['type','Text','Write a note or heading'],
 'Embed link':['link','Web link','Open another website']
};
const libraryTabs={
 gallery:['Gallery','image',['Image'],'No images yet'],
 media:['Media','play',['Video','Music'],'No media yet'],
 more:['More','layers',['Product','Text','Embed link'],'No content yet']
};
function contentPreview(c){
 if(c.type==='Music'&&c.musicStyle==='vinyl')return PaperStishProject.vinyl(c);
 const title=esc(c.title);
 if(c.type==='Image')return c.value?`<figure><img alt="${title}" src="${esc(safeImage(c.value))}">${title?`<figcaption>${title}</figcaption>`:''}</figure>`:'';
 if(c.type==='Text')return `<p>${title?`<strong>${title}</strong><br>`:''}${esc(c.value).replace(/\n/g,'<br>')}</p>`;
 const url=safeUrl(c.value);
 if(url==='#')return '';
 const [glyph,label]=libraryTypes[c.type]||libraryTypes['Embed link'];
 return `<a class="public-link" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${icon(glyph)}<span>${title||esc(label)}</span>${icon('external')}</a>`;
}
function renderCollection(key,types,tabs){
 const [name,glyph,,empty]=libraryTabs[key]||['Content','layers',null,'No content yet'];
 refHeading(name,glyph);
 $('#editor').dataset.reference='library';
 const items=draft.content.map((c,index)=>({...c,index})).filter(c=>types.includes(c.type));
 const add=types.map(type=>{
  const [symbol,label,hint]=libraryTypes[type];
  return `<button class="card-action ps-add-entry" data-ref-content="${type}" data-index="-1">
   <span class="ps-entry-icon">${icon(symbol)}</span><span><strong>Add ${label.toLowerCase()}</strong><small>${hint}</small></span>${icon('plus')}</button>`;
 }).join('');
 const rows=items.map(c=>{
  const [symbol,label]=libraryTypes[c.type];
  const image=c.type==='Image', text=c.type==='Text';
  const caption=c.title|| (text?c.value:label);
  const vinyl=c.type==='Music'&&c.musicStyle==='vinyl';
  const sub=vinyl?(c.sub||'Music disk'):image?'Image':text?(c.title?c.value:'Text'):c.value;
  return `<button class="ps-entry-row" data-ref-content="${c.type}" data-index="${c.index}" aria-label="Edit ${esc(caption)}">
   ${image||vinyl?`<img src="${esc(safeImage(vinyl?(c.thumb||c.diskArt||'assets/images/hybrid-vinyl.webp'):c.value))}" alt="">`:`<span class="ps-entry-icon">${icon(symbol)}</span>`}
   <span><strong>${esc(caption)}</strong><small>${esc(sub)}</small></span>${icon('chevron')}</button>`;
 }).join('');
 $('#panelBody').innerHTML=tabs+`<section class="ps-library lm">
  <div class="lm-top lm-line lm-between"><div><strong role="status" class="ps-draft-state">${projectRevision?'Draft saved':'Private draft'}</strong>
  <small>${window.PaperStishCloud?'Publish to update your public page.':'Saved on this device'}</small></div>
  <div class="lm-line"><button class="lm-soft" data-action="draft-preview">${icon('eye')} Preview</button>
  <button class="lm-dark" data-library-editor>${window.PaperStishCloud?.publication?'Publish changes':'Open editor'}</button></div></div>
  <div class="lm-grid"><div><div class="ps-entry-actions">${add}</div>
  <h2 class="ps-entry-title">In this draft <span>${items.length}</span></h2>
  <div class="ref-contentgrid ps-entry-list">${rows||`<div class="ps-no-entries">${icon(glyph)}<strong>${empty}</strong></div>`}</div></div>
  <aside class="lm-preview"><div class="phone">${publicPage(draft,'ps-library-preview')}</div><p class="lm-hint">Draft preview</p></aside></div></section>`;
 $('[data-library-editor]').onclick=()=>{
  if(dashboardDirty()){notify('Save your changes before publishing.');return}
  location.href=window.PaperStishCloud?.publication?(window.paperStishConfig?.cleanRoutes?'/home/editor?publish=1':'profile-editor.html?publish=1'):'profile-editor.html';
 };
}
function renderContent(){
 const filters={All:Object.keys(libraryTypes),Media:['Image','Video'],Music:['Music'],Products:['Product'],More:['Text','Embed link']};
 renderCollection('content',filters[contentFilter],refTabs([['All','image'],['Media','play'],['Music','music'],['Products','bag'],['More','grid']],contentFilter,'content-filter'));
}
function contentAddress(value){
 const url=safeUrl(value);
 if(url==='#'||new URL(url).username||new URL(url).password)throw Error('Enter a valid URL starting with https:// or http://.');
 return url;
}
async function readGalleryImage(file){
 if(!/^image\/(jpeg|png|webp|gif)$/i.test(file.type))throw Error('Choose a JPEG, PNG, WebP or GIF image.');
 if(file.size>10485760)throw Error('Choose an image up to 10 MB.');
 const data=await new Promise((resolve,reject)=>{
  const reader=new FileReader();
  reader.onload=()=>resolve(reader.result);
  reader.onerror=reader.onabort=()=>reject(Error('Could not read this file.'));
  reader.readAsDataURL(file);
 });
 const image=new Image();
 image.src=data;
 try{await image.decode()}catch{throw Error('This file could not be opened as an image.')}
 return data;
}
async function importGalleryImage(value){
 const url=contentAddress(value);
 let file;
 try{
  const response=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(15000)});
  if(!response.ok)throw Error();
  if(Number(response.headers.get('content-length'))>10485760)throw Error();
  file=await response.blob();
 }catch{throw Error('Unable to import this image. Upload the original file instead (up to 10 MB).')}
 return readGalleryImage(file);
}
function musicControls(){
 const group=(field,label)=>`<div class="hv-options" role="group" aria-label="${label}">${PaperStishProject.vinylOptions[field].map(([value,name])=>
  `<button type="button" data-music-field="${field}" data-option="${value}">${name}</button>`).join('')}</div>`;
 const file=(key,name)=>`<div class="hv-upload">
  <label><span>${icon('image')}</span><b>${name}</b><input type="file" aria-label="${name}" data-art="${key}" accept="image/jpeg,image/png,image/gif,image/webp"></label>
  <button type="button" data-clear-art="${key}" hidden aria-label="Remove ${name.toLowerCase()}">${icon('x')}</button></div>`;
 return `${group('musicStyle','Music style')}
  <div class="hv-custom">
   <div class="hv-demo"></div>
   <div class="hv-files">${file('thumb','Cover')}${file('diskArt','Disk image')}</div>
   <small class="hv-file-note"></small>
   <b>Cover shape</b>${group('sleeveShape','Cover shape')}
   <b>Disk artwork</b>${group('diskMode','Disk artwork')}
   <b>Spin speed</b>${group('spinSpeed','Spin speed')}
  </div>`;
}
function bindMusic(form,music,lock,error){
 const preview=form.querySelector('.hv-demo');
 function paint(){
  const vinyl=music.musicStyle==='vinyl';
  form.querySelector('.hv-custom').hidden=!vinyl;
  form.querySelector('.hv-optional').hidden=!vinyl;
  for(const b of form.querySelectorAll('[data-music-field]'))b.setAttribute('aria-pressed',music[b.dataset.musicField]===b.dataset.option);
  const playing=preview.querySelector('.hv-toggle')?.checked;
  preview.innerHTML=vinyl?PaperStishProject.vinyl(music,true):'';
  if(playing&&vinyl)preview.querySelector('.hv-toggle').checked=true;
  for(const el of form.querySelectorAll('[data-art]')){
   const key=el.dataset.art,art=music[key];
   el.parentElement.querySelector('span').innerHTML=art?`<img src="${esc(safeImage(art))}" alt="">`:icon('image');
   form.querySelector('[data-clear-art="'+key+'"]').hidden=!art;
  }
  form.querySelector('.hv-file-note').textContent=music.diskMode==='black'?'Black vinyl hides the disk image.':music.diskArt?'The disk uses its own image.':'The disk uses your cover until you add a disk image.';
 }
 for(const b of form.querySelectorAll('[data-music-field]'))b.onclick=()=>{
  music[b.dataset.musicField]=b.dataset.option;paint();
 };
 for(const b of form.querySelectorAll('[data-clear-art]'))b.onclick=()=>{music[b.dataset.clearArt]='';paint()};
 for(const input of form.querySelectorAll('[data-art]'))input.onchange=async()=>{
  const file=input.files[0];if(!file)return;
  error.textContent='';lock(true);
  try{
   music[input.dataset.art]=await readGalleryImage(file);
   if(input.dataset.art==='diskArt'&&music.diskMode==='black')music.diskMode='label';
   paint();
  }catch(e){error.textContent=e.message}
  finally{input.value='';lock(false)}
 };
 paint();
}
function editEntry(type,index){
 const music=type==='Music'?PaperStishProject.musicFields(draft.content[index]||{musicStyle:'vinyl'}):null;
 const target=draft,existing=target.content[index],image=type==='Image',text=type==='Text';
 const [,label]=libraryTypes[type];
 const dialog=document.createElement('dialog');
 dialog.className='ps-entry-dialog'+(music?' ps-music-dialog':'');
 dialog.setAttribute('aria-labelledby','ps-entry-heading');
 const original=existing?.value||'';
 const fileSource=image&&/^(data:image\/|assets\/images\/)/i.test(original);
 let photo=fileSource?original:'',busy=false;
 dialog.innerHTML=`<form novalidate>
  <header><h2 id="ps-entry-heading">${existing?'Edit':'Add'} ${label.toLowerCase()}</h2><button type="button" data-dismiss aria-label="Close">${icon('x')}</button></header>
  ${music?musicControls():''}
  ${image?`<label class="ps-photo-input"><img alt="Selected image" hidden><span>${icon('image')} <b>Choose image</b></span><input type="file" accept="image/jpeg,image/png,image/gif,image/webp" aria-label="Choose image"></label>
  <small>JPEG, PNG, GIF or WebP · Up to 10 MB</small>`:''}
  <label>${image?'Caption':'Title'} <small>(optional)</small><input id="refLabel" value="${esc(existing?.title)}"></label>
  ${music?`<label>Artist <small>(optional)</small><input id="hvArtist" value="${esc(music.sub)}"></label>`:''}
  <label>${text?'Text':image?'Or import an image URL':label.replace(/ link$/,'')+' URL'}${music?' <small class="hv-optional">(optional)</small>':''}
  ${text?`<textarea rows="5" id="refUrl">${esc(original)}</textarea>`:`<input id="refUrl" type="url" inputmode="url" placeholder="https://" autocomplete="off" value="${fileSource?'':esc(original)}">`}</label>
  <p role="alert"></p>
  <footer>${existing?`<button type="button" data-remove-entry>${icon('trash')} Delete</button>`:''}
   <button type="submit" data-ref="save-detail">Save to draft</button></footer></form>`;
 document.body.append(dialog);
 const form=dialog.querySelector('form'), field=form.querySelector('#refUrl'), error=form.querySelector('[role=alert]');
 const close=()=>{if(!busy)dialog.close()};
 dialog.addEventListener('close',()=>dialog.remove(),{once:true});
 dialog.addEventListener('cancel',e=>{if(busy)e.preventDefault()});
 form.querySelector('[data-dismiss]').onclick=close;
 const lock=on=>{
  busy=on;
  form.querySelectorAll('button,input,textarea').forEach(el=>el.disabled=on);
  form.querySelector('[type=submit]').textContent=on?'Working…':'Save to draft';
 };
 if(music)bindMusic(form,music,lock,error);
 if(image){
  const input=form.querySelector('[type=file]'), thumb=form.querySelector('img');
  const show=src=>{
   thumb.hidden=!src;
   if(src)thumb.src=safeImage(src);else thumb.removeAttribute('src');
   form.querySelector('b').textContent=src?'Change image':'Choose image';
  };
  show(photo||original);
  input.onchange=async()=>{
   const file=input.files[0];if(!file)return;
   error.textContent='';lock(true);
   try{photo=await readGalleryImage(file);field.value='';show(photo)}
   catch(e){error.textContent=e.message}
   finally{input.value='';lock(false)}
  };
  field.oninput=()=>show(field.value.trim()?'':photo);
 }
 async function update(remove){
  if(busy||target!==draft)return;
  error.textContent='';lock(true);
  try{
   const content=target.content.slice();
   if(remove)content.splice(index,1);
   else{
    const title=form.querySelector('#refLabel').value.trim();
    let value=field.value.trim();
    if(image)value=value?await importGalleryImage(value):photo;
    else if(music&&music.musicStyle==='vinyl'){
     if(value)value=contentAddress(value);
    }else if(!text)value=contentAddress(value);
    if(!value&&music?.musicStyle!=='vinyl')throw Error(image?'Choose an image or paste its URL.':'Enter some text.');
    const item={...existing,type,title,value};
    if(music)Object.assign(item,music,{sub:form.querySelector('#hvArtist').value.trim()});
    if(existing)content[index]=item;else content.push(item);
   }
   if(target!==draft||!dialog.open)return;
   clearMessages();
   if(!validate()||!await commit({...target,content}))throw Error($('#editorMessage').textContent||'Could not save your draft. Please retry.');
   dialog.close();
   if(target!==draft)return;
   draft=clone(state);renderPanel();clearMessages();
   const status=$('.ps-draft-state');
   if(status)status.textContent=remove?'Removed from draft':'Draft saved';
  }catch(e){error.textContent=e.message}
  finally{lock(false)}
 }
 form.onsubmit=e=>{e.preventDefault();void update(false)};
 if(existing)form.querySelector('[data-remove-entry]').onclick=()=>{if(confirm('Remove this item from your draft?'))void update(true)};
 dialog.showModal();
}

function renderLinks(){
 if(linkCategory!=='links'){
  const [name,,types]=libraryTabs[linkCategory];
  const tabs=refTabs([['Links','','links'],['Gallery','image','gallery'],['Media','play','media'],['More','layers','more']],name,'link-tab');
  return renderCollection(linkCategory,types,tabs);
 }
 refHeading('Links','link');
 $('#panelBody').innerHTML=refTabs([['Links','','links'],['Gallery','image','gallery'],['Media','play','media'],['More','layers','more']],'Links','link-tab')+refAdd('Add Link','addlink')+`<div class="ref-list ${linkOrder?'ref-order':''}">${draft.links.map((l,i)=>`<div class="ref-linkrow" draggable="true" data-drag-index="${i}"><span class="ref-drag" aria-hidden="true">⠿</span>${brandIcon(l.icon||'link')}<button class="ref-linktext" data-ref-link="${i}"><strong>${esc(l.title||'New link')}</strong><small>${esc(l.url.replace(/^https?:\/\//,'').replace(/\/$/,''))}</small></button>${linkOrder?`<button class="ref-dots" data-ref-move="${i}" data-dir="-1" aria-label="Move up">${icon('up')}</button><button class="ref-dots" data-ref-move="${i}" data-dir="1" aria-label="Move down">${icon('down')}</button>`:`<button class="ref-switch" role="switch" aria-label="Show ${esc(l.title)}" aria-checked="${!!l.on}" data-ref-toggle="${i}"></button><button class="ref-dots" data-ref-link="${i}" aria-label="Edit ${esc(l.title)}">${icon('more')}</button>`}</div>`).join('')}</div><div class="ref-bottom"><button class="ref-square" data-ref="linksettings" aria-label="Link settings">${icon('sliders')}</button><button class="dark" data-ref="addlink">${icon('plus')}Add Link</button><button class="ref-square" data-ref="reorder" aria-label="Reorder links" aria-pressed="${linkOrder}">${icon('sort')}</button></div>`}
const tick=()=>`<span class="ref-selected">${icon('check')}</span>`;const themeOptions=[['white','#ffffff'],['black','linear-gradient(#383838,#090909)'],['dusk','linear-gradient(#435a80,#f9b3b2)'],['green','linear-gradient(135deg,#24705b,#073529)'],['purple','linear-gradient(#59468c,#332751)'],['rose','linear-gradient(135deg,#442b43,#b7616e)']];const themeColors={white:'#ffffff',black:'#131313',dusk:'#786a91',green:'#164f3d',purple:'#42316a',rose:'#8d4560'};
function refHead(title,key){return `<div class="ref-sectionhead"><h2>${title}</h2><button data-ref-view="${key}">${expandedDesign===key?'Back':'View all'}${icon('arrow')}</button></div>`}
function refDesignPreview(){let links=draft.links.filter(l=>l.on).slice(0,3);return `<div class="ref-designpreview" style="background-image:linear-gradient(0deg,#18203078,#30334420),${esc(bg(draft))}"><div class="ref-designidentity"><img src="${esc(PaperStishProject.avatar(draft.avatar,draft.name))}" alt=""><div><strong>${esc(draft.name)}</strong><em>${esc(draft.bio)}</em></div></div><div class="ref-designlinks">${links.map(l=>`<span style="${draft.style==='solid'?`background:${esc(/^#[0-9a-f]{6}$/i.test(draft.color)?draft.color:'#ffffff')};color:${esc(/^#[0-9a-f]{6}$/i.test(draft.textColor)?draft.textColor:'#ffffff')}`:''}">${icon(l.icon)}${esc(l.title)}${icon('arrow')}</span>`).join('')}</div></div>`}
const wallOptions=[['neutral','linear-gradient(#202020,#202020)'],['mountain','var(--mountain)'],['sky','var(--sky)'],['ocean','var(--ocean)'],['light','linear-gradient(130deg,#f5f5f5 20%,#bfc1c0 48%,#fff 57%,#d8d9d9 70%,#fff 90%)'],['dark','linear-gradient(135deg,#020a18,#192d48)']];
function renderDesign(){refHeading('Design','palette');let rows={themes:refHead('Themes','themes')+`<div class="ref-designrow">${themeOptions.map(([k,c])=>`<button class="ref-theme" style="background:${c};${k==='white'?'border:1px solid #ddd':''}" data-ref-theme="${k}" aria-label="${k} theme">${(draft.theme||'white')===k?tick():''}</button>`).join('')}</div>`,backgrounds:refHead('Backgrounds','backgrounds')+`<div class="ref-designrow">${wallOptions.map(([k,c])=>`<button class="ref-wall" style="background-image:${c}" data-choice="background" data-value="${k}" aria-label="${k} background">${draft.background===k&&expandedDesign?tick():''}</button>`).join('')}</div>`,buttons:refHead('Buttons','buttons')+`<div class="ref-designrow">${[['solid','black'],['solid','white'],['glass','glass']].map(([k,c])=>`<button class="ref-style ${c}" data-ref-style="${c}" aria-label="${c} buttons"><span>Link ${icon('arrow')}</span></button>`).join('')}</div>`,layouts:refHead('Layouts','layouts')+`<div class="ref-designrow">${['stack','grid','media','social','mosaic'].map(k=>`<button class="ref-layout ${k} ${draft.layout===k?'active':''}" data-choice="layout" data-value="${k}" aria-label="${k} layout">${'<i></i>'.repeat(6)}${draft.layout===k?tick():''}</button>`).join('')}</div>`};$('#panelBody').innerHTML=refDesignPreview()+refTabs([['Design','palette','design'],['Typography','type','typography'],['Layout','layers','layout'],['Animation','spark','animations']],'Design','design-tab')+(expandedDesign?rows[expandedDesign]:Object.values(rows).join(''));$('.screen-footer').classList.remove('hidden');$('.screen-footer [data-action=draft-preview]').classList.remove('hidden')}
function renderDetail(){const d=detail;refHeading(d.title,d.kind==='link'?'link':'layers');$('#editor').dataset.reference='detail';let html='';if(d.kind==='link'){let l=d.index<0?d.value:draft.links[d.index];html=`<div class="ref-form"><label class="field">Label<input id="refLabel" value="${esc(l.title)}"></label><label class="field">URL<input id="refUrl" type="url" value="${esc(l.url)}"></label><label class="field">Icon<select id="refIcon">${['link','youtube','spotify','instagram','twitter','globe'].map(k=>`<option ${l.icon===k?'selected':''}>${k}</option>`).join('')}</select></label></div><div class="ref-detailactions">${d.index>=0?'<button class="action" data-ref="delete-detail">Delete</button>':''}<button class="action dark" data-ref="save-detail">Save</button></div>`}else{html=`<div class="ref-list">${[['links','Links'],['content','Content'],['design','Design'],['typography','Typography'],['buttons','Buttons'],['animations','Animations']].map(([k,l])=>`<button class="settings-row" data-ref-screen="${k}">${l}${icon('chevron')}</button>`).join('')}</div>`}$('#panelBody').innerHTML=html}
renderPanel=function(){const ed=$('#editor');delete ed.dataset.reference;ed.querySelector('.ref-more')?.remove();if(detail&&['links','content','design'].includes(section)){renderDetail();return}if(section==='links'){renderLinks();$('.screen-footer').classList.remove('hidden');return}if(section==='content'){renderContent();$('.screen-footer').classList.remove('hidden');return}if(section==='design'){renderDesign();return}origRenderPanel()};
function studioTabs(){
 const tabs=document.createElement('div');
 tabs.className='ps-studio-tabs';
 tabs.innerHTML='<h2>Shop</h2>';
 return tabs;
}
openPanel=function(k){detail=null;expandedDesign='';contentFilter='All';linkOrder=false;origOpenPanel(k)};
async function refSwitch(k){if(k===section){detail=null;expandedDesign='';renderPanel();return}detail=null;expandedDesign='';section=k;renderPanel();displayScreen('editor')}
backScreen=function(){if(detail){detail=null;renderPanel();clearMessages();window.scrollTo(0,0);return}origBackScreen()};
function detailOpen(d){detail=d;renderPanel();window.scrollTo(0,0)}
document.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b||b.closest('.ps-entry-dialog'))return;const a=b.dataset;let handled=true;if(a.refScreen){refSwitch(a.refScreen)}else if(a.linkTab){linkCategory=a.linkTab;detail=null;renderPanel()}else if(a.contentFilter){contentFilter=a.contentFilter;renderPanel()}else if(a.designTab){if(a.designTab==='layout'){exSwitch('layout')}else refSwitch(a.designTab)}else if(a.refView){if(a.refView==='buttons'){refSwitch('buttons')}else if(a.refView==='layouts'){exSwitch('layout')}else{expandedDesign=expandedDesign===a.refView?'':a.refView;renderPanel()}}else if(a.refTheme){draft.theme=a.refTheme;draft.color=themeColors[a.refTheme];draft.style='solid';draft.textColor=a.refTheme==='white'?'#111111':'#ffffff';renderPanel()}else if(a.refStyle){draft.style=a.refStyle==='glass'?'glass':'solid';draft.color=a.refStyle==='white'?'#ffffff':'#171717';draft.textColor=a.refStyle==='white'?'#111111':'#ffffff';renderPanel()}else if(a.refToggle!==undefined){draft.links[+a.refToggle].on=!draft.links[+a.refToggle].on;renderPanel()}else if(a.refMove!==undefined){let i=+a.refMove,j=i+ +a.dir;if(j>=0&&j<draft.links.length){[draft.links[i],draft.links[j]]=[draft.links[j],draft.links[i]];renderPanel()}}else if(a.refLink!==undefined){detailOpen({kind:'link',title:'Edit Link',index:+a.refLink})}else if(a.refContent){editEntry(a.refContent,+a.index)}else if(a.ref){switch(a.ref){case 'addlink':detailOpen({kind:'link',title:'Add Link',index:-1,value:{title:'',url:'',icon:'link',on:true}});break;case 'more':detailOpen({kind:'more',title:'More'});break;case 'linksettings':refSwitch('buttons');break;case 'reorder':linkOrder=!linkOrder;renderPanel();break;case 'save-detail':{let label=$('#refLabel').value.trim(),value=$('#refUrl').value.trim();if(detail.kind==='link'&&(!label||safeUrl(value)==='#')){notify('Enter a label and valid URL.');break}let arr=draft.links;let item={title:label,url:value,icon:$('#refIcon').value,on:detail.index<0?true:arr[detail.index].on};const before=arr.slice();if(detail.index<0)arr.push(item);else arr[detail.index]={...arr[detail.index],...item};if(!await refSave()){arr.splice(0,arr.length,...before);break}detail=null;renderPanel();clearMessages();break}case 'delete-detail':{const arr=draft.links;arr.splice(detail.index,1);detail=null;renderPanel();break}default:handled=false}}else handled=false;if(handled){e.preventDefault();e.stopImmediatePropagation()}},true);
let dragIndex=null;document.addEventListener('dragstart',e=>{let r=e.target.closest('[data-drag-index]');if(r){dragIndex=+r.dataset.dragIndex;e.dataTransfer.setData('text/plain',String(dragIndex));e.dataTransfer.effectAllowed='move'}});document.addEventListener('dragover',e=>{if(dragIndex!==null&&e.target.closest('[data-drag-index]'))e.preventDefault()});document.addEventListener('drop',async e=>{let r=e.target.closest('[data-drag-index]');if(r&&dragIndex!==null&&section==='links'){e.preventDefault();let j=+r.dataset.dragIndex;draft.links.splice(j,0,draft.links.splice(dragIndex,1)[0]);dragIndex=null;renderPanel()}});document.addEventListener('dragend',()=>dragIndex=null);

Object.assign(paths,{gear:'<path d="m10 2-.7 3-2 .9-2.7-1.6L2 7l1.6 2.7-.9 2L0 12l2.7 1 .9 2L2 18l2.6 2.6 2.7-1.6 2 .9.7 3h4l.7-3 2-.9 2.7 1.6L22 18l-1.6-3 .9-2L24 12l-2.7-.3-.9-2L22 7l-2.6-2.7-2.7 1.6-2-.9-.7-3z"/><circle cx="12" cy="12" r="4"/>',shield:'<path d="m12 2 9 4v6c0 5-4 8-9 10-5-2-9-5-9-10V6z"/><path d="m8 12 3 3 5-6"/>',qr:'<rect x="3" y="3" width="6" height="6" rx="1"/><rect x="15" y="3" width="6" height="6" rx="1"/><rect x="3" y="15" width="6" height="6" rx="1"/><path d="M14 14h3v3h4v4m-7 0v-3m7-4v-1"/>',code:'<path d="m8 6-6 6 6 6m8-12 6 6-6 6m-2-15-4 18"/>',bell:'<path d="M4 17h16l-2-3V9a6 6 0 0 0-12 0v5zM10 20a2 2 0 0 0 4 0"/>',moon:'<path d="M21 15A9 9 0 0 1 9 3a9 9 0 1 0 12 12z"/>',help:'<circle cx="12" cy="12" r="10"/><path d="M9 9a3 3 0 1 1 5 2.2c-2 1.3-2 2.1-2 3M12 18h.01"/>',file:'<path d="M5 2h9l5 5v15H5zM14 2v6h5M8 13h8m-8 4h8"/>',logout:'<path d="M10 3H3v18h7m-2-9h14m-5-5 5 5-5 5"/>',lock:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V6a4 4 0 0 1 8 0v4M12 14v3"/>',bolt:'<path d="m13 2-10 12h8l-1 8 11-13h-8z"/>',server:'<rect x="3" y="3" width="18" height="7" rx="2"/><rect x="3" y="14" width="18" height="7" rx="2"/><path d="M17 6.5h.01M17 17.5h.01"/>',scope:'<rect x="9" y="2" width="6" height="5" rx="1"/><rect x="2" y="16" width="6" height="5" rx="1"/><rect x="16" y="16" width="6" height="5" rx="1"/><path d="M12 7v5H5v4m7-4h7v4"/>',calendar:'<rect x="3" y="5" width="18" height="17" rx="2"/><path d="M7 2v6m10-6v6M3 10h18"/>',people:'<circle cx="9" cy="7" r="3"/><path d="M2 21v-3a7 7 0 0 1 14 0v3M16 4a3 3 0 0 1 0 6m2 3a5 5 0 0 1 4 5v3"/>',cursor:'<path d="m4 2 15 12-7 1-3 7z"/>',percent:'<circle cx="6" cy="6" r="3"/><circle cx="18" cy="18" r="3"/><path d="M20 4 4 20"/>'});
const psPreviousRender=renderPanel,psPreviousDisplay=displayScreen;
paths.billingCard='<rect x="2" y="5" width="20" height="14" rx="3"/><path d="M2 10h20M6 15h4"/>';
paths.billingReceipt='<path d="M5 3l3 2 4-2 4 2 3-2v18l-3-2-4 2-4-2-3 2zM9 9h6m-6 4h6"/>';
const psSettingsPages={subscription:['Subscription','billingCard'],'subscription-info':['Subscription Information','billingReceipt'],security:['Security','shield'],profiles:['My Profiles','layers'],'create-profile':['Create New Profile','plus'],qr:['QR Code','qr'],embed:['Embed','code'],appearance:['Appearance','moon'],language:['Language','globe'],support:['Help & Support','help'],privacy:['Privacy Policy','file'],terms:['Terms of Service','shield'],signout:['Sign Out','logout']};
let psNotifications=true;try{psNotifications=localStorage.getItem(accountKey('paperstish-notifications'))!=='false'}catch{}
function psStore(){try{localStorage.setItem(accountKey('paperstish-notifications'),String(psNotifications))}catch{}}
function psHead(title,i,parent,mode,more=true){refHeading(title,i);$('#parentTitle').textContent=parent;$('#editor').dataset.reference=mode;if(!more)$('#editor .ref-more')?.remove()}
function psRow(label,i,key,tail=''){return `<button class="ps-settings-row" data-ps-page="${key}">${icon(i)}<span>${label}</span>${tail}${icon('chevron')}</button>`}
function psGroup(title,rows){return `<section class="ps-settings-group"><h2>${title}</h2><div class="ps-settings-list">${rows}</div></section>`}
function psSettings(){psHead('Settings','gear','My Page','account');const more=$('#editor .ref-more'); if(more){more.removeAttribute('data-ref');more.setAttribute('data-ps-page','settings-menu');}$('#panelBody').innerHTML=`<div class="ps-settings-hero"><img src="${esc(PaperStishProject.avatar(state.avatar,state.name))}" alt=""><div><strong>${esc(state.name)}</strong><em>${esc(state.bio)}</em></div><button data-open="profile">${icon('edit')}Edit</button></div>`+psGroup('Account',psRow('Account Details','user','profile')+psRow('Security','shield','security')+psRow('Subscription','billingCard','subscription')+psRow('Subscription Information','billingReceipt','subscription-info')+psRow('My Profiles','layers','profiles')+psRow('Create New Profile','plus','create-profile'))+psGroup('Page',psRow('Custom Domain','link','domain')+psRow('QR Code','qr','qr')+psRow('Embed','code','embed'))+psGroup('App',`<div class="ps-settings-row">${icon('bell')}<span>Notifications</span><button class="ref-switch" role="switch" aria-label="Notifications" aria-checked="${psNotifications}" data-ps-notify></button></div>`+psRow('Appearance','moon','appearance','<span class="ps-settings-value">Light</span>')+psRow('Language','globe','language','<span class="ps-settings-value">English</span>'))+psGroup('Support',psRow('Help & Support','help','support')+psRow('Privacy Policy','file','privacy')+psRow('Terms of Service','shield','terms'))+`<button class="ps-signout" data-ps-page="signout">${icon('logout')}Sign Out</button>`}
// Custom domain panel
let psDomainVersion=0;
function psDomainNext(){return psDomain()}
async function psDomainRequest(action,args={}){
 const cloud=window.PaperStishCloud;
 if(!cloud?.auth)throw Error('Sign in to PaperStish to manage your domain.');
 const {data,error}=await cloud.auth.getSession();
 if(error||!data.session||data.session.user.id!==cloud.owner)throw Error('Sign in again to manage this domain.');
 const result=await fetch('/api/domains',{method:'POST',credentials:'omit',cache:'no-store',redirect:'error',
  headers:{Authorization:'Bearer '+data.session.access_token,'Content-Type':'application/json'},
  body:JSON.stringify({action,profile:cloud.profileId||null,...args}),signal:AbortSignal.timeout(35000)});
 const body=await result.json();
 if(!result.ok)throw Error(body.error||'Please retry.');
 return body.domain;
}
function psDomain(){
 psHead('Custom Domain','link','Settings','domain',false);
 const body=$('#panelBody'),version=++psDomainVersion;
 body.innerHTML='<div data-domain-panel style="overflow-wrap:anywhere;padding-bottom:30px" aria-live="polite">Checking your domain…</div>';
 const panel=body.firstElementChild;
 let domain=null,busy=false,mode='www',input='',timer;
 const current=()=>panel.isConnected&&version===psDomainVersion;
 const action=(name,label)=>'<button type="button" class="ps-domain-continue" data-domain-action="'+name+'">'+label+'</button>';
 const hint=text=>'<p class="ps-detailtext" style="line-height:1.45;margin:8px 0">'+text+'</p>';
 const status='<div data-domain-error role="alert" style="margin:10px 0;font-size:14px"></div>';
 const hero=content=>'<div class="ps-domain-hero" style="height:auto;min-height:96px;padding:16px 0;background:#f5f5f5"><label class="ps-address" style="background:#fff;color:#161616;width:90%;height:auto;min-height:48px;justify-content:center;padding:12px 16px;border:1px solid #dedede"><style>[data-domain-panel] #psDomainName{color:#161616}[data-domain-panel] #psDomainName::placeholder{color:#666}[data-domain-panel] button:disabled{opacity:.65}</style>'+icon('lock')+content+'</label></div>';
 const card=(title,content)=>'<div class="ps-domain-card"><strong>'+title+'</strong>'+content+'</div>';
 function entry(){
  panel.innerHTML=hero('<input id="psDomainName" placeholder="'+(mode!=='custom'?'yourname.com':'links.yourname.com')+'" aria-label="Domain name" autocomplete="off" autocapitalize="none" inputmode="url" spellcheck="false" maxlength="250" value="'+esc(input)+'">')+
   '<div class="ps-domain-tabs">'+[['root','Root domain'],['www','www'],['custom','Subdomain']].map(([key,label])=>'<button type="button" data-domain-mode="'+key+'" aria-pressed="'+(key===mode)+'" class="'+(mode===key?'on':'')+'">'+label+'</button>').join('')+'</div>'+
   (mode==='root'?card('Use yourname.com',hint('Show your published profile without www. You need DNS access and an HTTPS host that supports external rewrites, such as Vercel.')+
    hint('First verify a TXT record. Then add a rewrite for the homepage. Publishing it replaces the current homepage and keeps the address in the browser.')):card('Manual DNS',hint(mode==='www'?'Enter your domain, with or without www. Your public address will start with www.':'Enter the full address, such as links.yourname.com. Your main website stays where it is.')+
   hint('Publish your profile first. You’ll need access to your domain’s DNS settings to add a TXT record and a CNAME.')))+
   (mode==='www'?card('Visitors who skip www',hint('Once www is live, set up HTTPS forwarding at your domain provider. This step is optional and replaces the site at the root address.')):'')+
   status+action('start','Continue '+icon('arrow'));
 }
 function record(type,name,value,first='Name',second='Value'){
  const line=(label,text)=>'<div style="margin-top:10px;font-size:13px">'+label+'<div style="display:flex;align-items:center;gap:8px"><code style="flex:1;min-width:0;font-size:14px;user-select:all">'+esc(text)+'</code><button type="button" style="min-height:40px;font-weight:600" aria-label="Copy '+type+' '+label+'" data-domain-copy="'+esc(text)+'">Copy</button></div></div>';
  return card(type,line(first,name)+line(second,value));
 }
 function rootSetup(d){
  const txt=record('TXT',d.txtName,d.txtValue)+hint('If your DNS provider appends your domain, use <b>_paperstish</b> as the name.');
  if(d.state==='pending')return txt;
  const host=esc(d.hostname);
  return record('HTTPS rewrite','/',d.target,'Exact path','Destination')+
   hint('Match only <b>'+host+'</b> and the exact path <b>/</b>. Choose an external rewrite. Keep query strings and response headers. Use a public site and exclude login cookies and authorization headers. Disable caching and remove any redirect to www.')+
   '<details style="padding:10px 0"><summary style="cursor:pointer;font-weight:600">Set up on Vercel</summary>'+
   hint('Open the project serving '+host+'. In CDN → Routing Rules, select Add Rule. Choose Exact match for / and set the host condition to '+host+'.')+
   hint('Select Rewrite, paste the destination, then Save and Publish. This replaces your homepage. Return here to check the connection.')+'</details>'+txt;
 }
 function render(){
  clearTimeout(timer);
  if(!domain)return entry();
  const d=domain,root=d.delivery==='rewrite',h=esc(d.hostname),active=d.state==='connected',pending=d.state==='pending',removing=d.state==='removing';
  const title=removing?'Disconnecting':active?(d.username?'Connected':'Profile unpublished'):pending||d.reason==='txt'?'Verify ownership':d.reason==='dns'?'Check your DNS':root?'Set up the homepage':'Waiting for DNS and HTTPS';
  const message=removing?'Your profile has stopped serving on this address. Retry to finish removing the connection.':
   active?(d.username?'This address shows @'+esc(d.username)+(root?'. Keep the TXT record and rewrite in place.':'. Keep both DNS records in place.'):'Publish this profile again to show it here.'):
   pending||d.reason==='txt'?'Add this TXT record at your DNS provider. Keep it in place so we can recheck ownership. DNS changes can take time.':
   root?'Your TXT record matched. Add the rewrite at your host and check that HTTPS works. A redirect to www will prevent verification.':
   'Point the CNAME to PaperStish and turn off proxying. Check for conflicting records at this exact address. We’ll keep checking while HTTPS is issued.';
  panel.innerHTML=hero('<span style="min-width:0;overflow-wrap:anywhere">'+h+'</span>')+
   card(title,hint(message)+(active&&d.username?'<a href="https://'+h+'/" target="_blank" rel="noopener noreferrer" style="text-decoration:underline">View profile ↗</a>':''))+
   (removing?'':(active?'<details><summary style="padding:12px 0;cursor:pointer">Connection settings</summary>':'')+
    (root?rootSetup(d):record('TXT',d.txtName,d.txtValue)+(pending?'':record('CNAME',d.hostname,d.target))+
    hint('If your provider adds the domain automatically, enter only the part before it. For example, use <b>_paperstish.www</b> and <b>www</b> for www.yourname.com.'))+(active?'</details>':''))+
   (active&&h.startsWith('www.')?card('Forward '+h.slice(4),hint('Optional. At your provider, set a permanent HTTPS redirect from <b>https://'+h.slice(4)+'</b> to <b>https://'+h+'</b>. Only do this if you want to replace the root website. Check both addresses after saving.')):'')+
   status+action('check',removing?'Retry removal':pending?'Verify ownership':active?'Check connection':root?'Check rewrite and HTTPS':'Check DNS and HTTPS')+
   (removing?'':'<button type="button" style="width:100%;min-height:48px;color:#b42318;font-weight:600" data-domain-action="disconnect">'+(pending?'Cancel setup':'Disconnect domain')+'</button>');
  if(!active&&!pending&&!removing)timer=setTimeout(()=>{if(current()&&!busy&&!document.hidden)run('status')},30000);
 }
 async function run(name){
  if(busy||!current())return;
  const args={};
  if(name==='start'){
   const field=panel.querySelector('input');
   input=field.value.trim().toLowerCase().replace(/^https?:\/\//,'').replace(/\/?$/,'').replace(/\.$/,'');
   if(mode==='root'){
    if(input.startsWith('www.')){panel.querySelector('[role=alert]').textContent='Remove www or choose the www tab.';field.focus();return}
    args.root=true;
   }
   args.hostname=mode==='www'&&!input.startsWith('www.')?'www.'+input:input;
   if(!input||(!args.root&&args.hostname.split('.').length<3)||!/^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.){1,}[a-z]{2,63}$/.test(args.hostname)){
    panel.querySelector('[role=alert]').textContent='Enter a valid domain without a path or port.';field.focus();return;
   }
  }
  if(name==='disconnect'&&!confirm('Remove '+domain.hostname+' from this profile? Remove the matching DNS records and any homepage rewrite at your provider.'))return;
  if(domain)args.id=domain.id;
  busy=true;
  const button=panel.querySelector('[data-domain-action="'+name+'"]'),label=button?.innerHTML;
  if(button)button.textContent='Checking…';
  panel.querySelectorAll('button,input').forEach(el=>el.disabled=true);
  try{
   const result=await psDomainRequest(name,args);
   if(!current())return;
   domain=result;
   render();
   if(name==='disconnect'&&!domain)panel.querySelector('[role=alert]').textContent='Disconnected. Remove the matching DNS records and any homepage rewrite.';
   if(name==='check'&&domain?.state==='pending')panel.querySelector('[role=alert]').textContent='TXT record not found yet. Check the name and value, then try again in a few minutes.';
  }catch(e){
   if(!current())return;
   const message=e instanceof TypeError||e.name==='TimeoutError'?'Could not connect. Please try again.':e.message;
   if(!panel.querySelector('[role=alert]'))panel.innerHTML=status+action('status','Retry');
   panel.querySelector('[role=alert]').textContent=message;
   if(button)button.innerHTML=label;
  }finally{busy=false;panel.querySelectorAll('button,input').forEach(el=>el.disabled=false)}
 }
 panel.addEventListener('click',async e=>{
  const b=e.target.closest('button');if(!b||busy)return;
  const d=b.dataset;
  if(d.domainMode){mode=d.domainMode;input=panel.querySelector('input').value;entry()}
  if(d.domainAction)await run(d.domainAction);
  if(d.domainCopy){
   try{await navigator.clipboard.writeText(d.domainCopy);b.textContent='Copied';setTimeout(()=>b.textContent='Copy',1500)}
   catch{panel.querySelector('[role=alert]').textContent='Select the record text to copy it.'}
  }
 });
 panel.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.id==='psDomainName'){e.preventDefault();run('start')}});
 run('status');
}
// Profile settings use the existing settings heading, navigation and typography.
let psProfilesCache=null;
function psProfiles(){
 psHead('My Profiles','layers','Settings','settings-detail',false);
 const body=$('#panelBody'), api=window.PaperStishCloud?.profiles;
 body.innerHTML='<div class="ps-profile-page"><p class="ps-profile-note">Manage your private profiles.</p><div class="ps-profile-list" aria-live="polite"></div><button class="ps-profile-create" data-ps-page="create-profile">'+icon('plus')+' Create New Profile</button></div>';
 const list=body.querySelector('.ps-profile-list');
 if(!api){list.innerHTML='<p class="ps-profile-note">Sign in to manage cloud profiles.</p><a class="ps-profile-signin" href="auth.html">Go to sign in</a>';return;}

 let rows=psProfilesCache||[], selecting=false;
 function showRows(){
  list.setAttribute('aria-busy','false');
  list.innerHTML=rows.map(row=>{
   const active=(row.profile_id??null)===(PaperStishCloud.profileId??null), id=row.profile_id||'default';
   const name=row.label||row.name||'My page';
   const sub=[row.label&&row.name&&row.label!==row.name?row.name:'',row.username?'@'+row.username:'Private draft'].filter(Boolean).join(' · ');
   return '<div class="ps-profile-entry"><button type="button" class="ps-profile-row" data-profile-select="'+esc(id)+'" '+(active?'aria-current="true" disabled':'')+'><span class="ps-profile-avatar"><img alt="" src="'+esc(PaperStishProject.avatar(active?state.avatar:PaperStishProject.isPortrait(row.avatar)?row.avatar:''))+'"></span><span class="ps-profile-info"><strong>'+esc(name)+'</strong><small>'+esc(sub)+'</small></span>'+(active?'<span class="ps-profile-active">'+icon('check')+' Active</span>':icon('chevron'))+'</button><button type="button" class="ps-profile-menu" data-profile-menu="'+esc(id)+'" aria-label="Manage '+esc(name)+'">'+icon('more')+'</button></div>';
  }).join('');

 }
 if(psProfilesCache)showRows();else{
  list.setAttribute('aria-busy','true');
  list.innerHTML='<div aria-hidden="true" class="ps-profile-loading-delayed">'+Array.from({length:3},()=>'<div class="ps-sk-row"><span class="ps-skeleton"></span><div><span class="ps-skeleton"></span><span class="ps-skeleton"></span></div></div>').join('')+'</div>';
  setTimeout(()=>list.querySelector('.ps-profile-loading-delayed')?.classList.remove('ps-profile-loading-delayed'),150);
 }
  list.addEventListener('click',async event=>{
   const menu=event.target.closest('[data-profile-menu]');
   if(menu){const row=rows.find(x=>(x.profile_id||'default')===menu.dataset.profileMenu);if(row)psProfileManage(row);return}
   const button=event.target.closest('[data-profile-select]');if(!button||button.disabled||selecting)return;
   selecting=true;
   const buttons=[...list.querySelectorAll('button:not(:disabled)')];buttons.forEach(b=>b.disabled=true);
   try{await api.select(button.dataset.profileSelect==='default'?null:button.dataset.profileSelect)}
   catch(err){selecting=false;buttons.forEach(b=>b.disabled=false);notify(err.message||'Could not switch profiles.')}
  });

 api.list().then(latest=>{
  if(!list.isConnected)return;
  psProfilesCache=latest;
  if(selecting)return;
  if(JSON.stringify(latest)!==JSON.stringify(rows)||list.getAttribute('aria-busy')==='true'){rows=latest;showRows()}
 }).catch(err=>{
  if(!list.isConnected)return;
  list.setAttribute('aria-busy','false');
  if(psProfilesCache){notify('Showing your last loaded profiles. Reopen to retry.');return;}
  list.innerHTML='<p class="ps-profile-note">'+esc(err.message||'Could not load profiles.')+'</p><button class="ps-profile-signin" data-ps-page="profiles">Try again</button>';
 });
}
let psManagedProfile=null,psProfileOperation='';
function psProfileManage(row){psManagedProfile=row;openPanel('ps-manage-profile')}
function psManageProfile(){
 const row=psManagedProfile;
 if(!row)return psProfiles();
 psHead('Manage Profile','layers','My Profiles','settings-detail',false);
 const name=row.label||row.name||'My page';
 $('#panelBody').innerHTML='<div class="ps-profile-page"><div class="ps-profile-summary"><strong>'+esc(name)+'</strong><p class="ps-profile-note">'+esc(row.username?'@'+row.username:'Private draft')+'</p></div><div class="ps-profile-manage-actions">'+(row.profile_id?'<button data-profile-op="rename">'+icon('edit')+'<span>Rename</span>'+icon('chevron')+'</button>':'<p class="ps-profile-note">Your original profile is protected. Edit its display name in Account Details.</p>')+(row.revision?'<button data-profile-op="duplicate">'+icon('copy')+'<span>Duplicate</span>'+icon('chevron')+'</button>':'<p class="ps-profile-note">Save your original profile before duplicating it.</p>')+(row.profile_id?'<button class="ps-profile-danger" data-profile-op="delete">'+icon('trash')+'<span>Delete Profile</span>'+icon('chevron')+'</button>':'')+'</div></div>';
 $('#panelBody').querySelectorAll('[data-profile-op]').forEach(b=>b.addEventListener('click',()=>{psProfileOperation=b.dataset.profileOp;openPanel('ps-profile-operation')}));
}
function psManageOperation(){
 const row=psManagedProfile, op=psProfileOperation, api=window.PaperStishCloud?.profiles;
 if(!row||!api||!['rename','duplicate','delete'].includes(op))return psProfiles();
 const name=row.label||row.name||'My page', deleting=op==='delete', duplicating=op==='duplicate';
 const title=deleting?'Delete Profile':duplicating?'Duplicate Profile':'Rename Profile';
 psHead(title,deleting?'trash':duplicating?'copy':'edit','Manage Profile','settings-detail',false);
 const body=$('#panelBody');
 body.innerHTML='<form class="ps-profile-page ps-profile-form">'+(deleting?'<p>Delete <strong>'+esc(name)+'</strong>?</p><p class="ps-profile-note">This permanently removes this private profile and its saved design and links. Other profiles will not be affected.</p>': '<label class="field">Profile label<input name="label" required maxlength="80" value="'+esc(duplicating?(name.slice(0,75)+' copy'):name)+'"></label><p class="ps-profile-note">'+(duplicating?'The copied profile will have its own design and links, but no username or domain.':'This changes the name in My Profiles, not the display name on your page.')+'</p>')+'<p class="ps-profile-error" role="status" hidden></p><button type="submit" class="ps-profile-create'+(deleting?' ps-profile-delete':'')+'">'+title+'</button><button type="button" class="ps-profile-signin" data-action="close">Cancel</button></form>';
 const form=body.querySelector('form'), button=form.querySelector('[type=submit]'), message=form.querySelector('[role=status]');
 let busy=false, attempt=null;
 form.addEventListener('submit',async event=>{
  event.preventDefault();if(busy)return;
  const label=deleting?'':form.elements.label.value.trim();
  if(!deleting&&!label){message.textContent='Enter a profile label.';message.hidden=false;return}
  if(!attempt||attempt.label!==label)attempt={label,id:crypto.randomUUID()};
  busy=true;button.disabled=true;message.hidden=true;const input=form.querySelector('input');if(input)input.disabled=true;
  try{
   if(deleting){await api.remove(row.profile_id,row.revision);if(PaperStishCloud.profileId===row.profile_id){await api.select(null);return}}
   else if(duplicating){const id=await api.duplicate(row.profile_id,attempt.id,label);await api.select(id);return}
   else await api.rename(row.profile_id,label);
   psProfilesCache=null;
   if(form.isConnected){section='ps-profiles';returnStack=returnStack.filter(x=>!['ps-profiles','ps-manage-profile','ps-profile-operation'].includes(x.section));renderPanel();displayScreen('editor')}
  }catch(err){message.textContent=err.message||'Could not complete this operation. Reopen My Profiles to refresh.';message.hidden=false;button.disabled=false;if(input)input.disabled=false;busy=false}
 });
}
function psCreateProfile(){
 psHead('Create New Profile','plus','Settings','settings-detail',false);
 const api=window.PaperStishCloud?.profiles;
 const body=$('#panelBody');
 body.innerHTML='<form class="ps-profile-page ps-profile-form"><label class="field">Profile name<input name="name" required maxlength="80" placeholder="Profile name" autocomplete="off"></label><label class="field">Username<input name="username" required minlength="3" maxlength="30" pattern="[a-z0-9_\\-]{3,30}" placeholder="username" autocomplete="off" autocapitalize="none" spellcheck="false"></label><p class="ps-profile-note">Your username is reserved as soon as you create this profile, even before publishing.</p><p class="ps-profile-note" data-username-status aria-live="polite"></p><p class="ps-profile-error" role="status" hidden></p><button type="submit" class="ps-profile-create">Create Profile</button>'+(api?'':'<p class="ps-profile-note">Sign in to create a cloud profile.</p><a class="ps-profile-signin" href="auth.html">Go to sign in</a>')+'</form>';
 const form=body.querySelector('form'), button=form.querySelector('[type=submit]'), message=form.querySelector('[role=status]');
 if(!api){button.disabled=true;return}
 let attempt=null, busy=false, usernameTimer, usernameVersion=0;
 const usernameStatus=form.querySelector('[data-username-status]');
 form.elements.username.addEventListener('input',()=>{
  clearTimeout(usernameTimer);
  const version=++usernameVersion, value=form.elements.username.value.trim().toLowerCase();
  usernameStatus.textContent='';
  if(!/^[a-z0-9_-]{3,30}$/.test(value))return;
  usernameStatus.textContent='Checking username…';
  usernameTimer=setTimeout(async()=>{
   try{const free=await api.usernameAvailable(value);if(version===usernameVersion&&form.isConnected)usernameStatus.textContent=free?'Username available':'Username unavailable'}
   catch{if(version===usernameVersion&&form.isConnected)usernameStatus.textContent='Availability will be checked when you create the profile.'}
  },300);
 });
 form.addEventListener('submit',async event=>{
  event.preventDefault();if(busy)return;
  const name=form.elements.name.value.trim(), username=form.elements.username.value.trim().toLowerCase();
  if(!name||!/^[a-z0-9_-]{3,30}$/.test(username)){message.textContent='Enter a profile name and a valid username.';message.hidden=false;return;}
  if(!attempt||attempt.name!==name||attempt.username!==username)attempt={name,username,id:crypto.randomUUID()};
  busy=true;message.hidden=true;button.disabled=true;button.textContent='Creating…';
  const inputs=[...form.querySelectorAll('input')];inputs.forEach(i=>i.disabled=true);
  try{await api.create(attempt.id,name,username);await api.select(attempt.id)}
  catch(err){message.textContent=err.message||'Could not create your profile. Try again.';message.hidden=false;inputs.forEach(i=>i.disabled=false);button.disabled=false;button.textContent='Create Profile';busy=false}
 });
}

// Account-scoped subscription overview. No tokens enter the plans iframe.
async function psReadBilling(){
 const config=window.paperStishConfig,cloud=window.PaperStishCloud;
 if(!config&&!cloud)return {preview:true,plan:'Free',status:'free',payments:[]};
 const {data,error}=await cloud.auth.getSession();
 if(error||!data.session||data.session.user.id!==cloud.owner)throw Error('Session changed');
 const response=await fetch(config.url+'/rest/v1/rpc/billing_overview',{
  method:'POST',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(9000),
  headers:{apikey:config.key,Authorization:'Bearer '+data.session.access_token,'Content-Type':'application/json'},body:'{}'
 });
 if(!response.ok)throw Error('Billing unavailable');
 const result=await response.json();
 if(!Array.isArray(result?.payments)||window.PaperStishCloud?.owner!==data.session.user.id||
    !['free','active','ending','ended','past_due','unconfirmed'].includes(result.status)||
    ![null,'Free','Starter','Plus','Studio'].includes(result.plan))throw Error('Invalid billing response');
 return result;
}
function psOpenSubscription(){
 const existing=document.getElementById('ps-subscription-dialog');
 if(existing){existing.querySelector('iframe').focus();return}
 const focus=document.activeElement, dialog=document.createElement('dialog');
 const parentRoute=dashboardRoute();
 dialog.id='ps-subscription-dialog';dialog.setAttribute('aria-label','PaperStish subscription plans');
 const frame=document.createElement('iframe');
 frame.title='PaperStish Plus — Upgrade & Plans';
 frame.setAttribute('sandbox','allow-scripts');
 frame.src=new URL('assets/subscription/index.html',document.baseURI).href;
 const billing=psReadBilling().catch(()=>null);
 frame.addEventListener('load',async()=>{
  const result=await billing;
  if(frame.isConnected&&result?.plan&&!result.preview)frame.contentWindow.postMessage({type:'paperstish:billing-plan',plan:result.plan},'*');
 },{once:true});
 dialog.append(frame);document.body.append(dialog);
 let dismissed=false;
 const dismiss=(navigate=true)=>{
  if(dismissed)return;
  dismissed=true;
  window.removeEventListener('message',receive);
  dialog.remove();if(focus?.isConnected)focus.focus();
  if(navigate&&window.paperStishConfig?.cleanRoutes&&location.pathname===subscriptionRoute){
   if(window.history.state?.psFrom===parentRoute&&parentRoute!==subscriptionRoute)window.history.back();
   else window.history.replaceState(null,'',parentRoute);
  }
 };
 dialog.psDismiss=dismiss;
 const receive=event=>{
  if(event.source===frame.contentWindow&&event.origin==='null'&&event.data?.type==='paperstish:close-subscription')dismiss();
 };
 window.addEventListener('message',receive);
 dialog.addEventListener('cancel',event=>{event.preventDefault();dismiss()});
 dialog.addEventListener('close',()=>dismiss(),{once:true});
 dialog.showModal();syncDashboardRoute(screenMode);
}
function psSubscription(){psOpenSubscription()}
paths.billingCrown='<path d="M3 9l5 4 4-6 4 6 5-4-3 11H6zM12 2v2M4 3l2 3m14-3-2 3"/>';
paths.billingCalendar='<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 11h18"/>';
paths.billingStatus='<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>';
async function psSubscriptionInfo(){
 psHead('Subscription Information','billingReceipt','Settings','settings-detail',false);
 const el=document.createElement('section');
 el.className='ps-subscription ps-billing-info';
 el.setAttribute('aria-label','Subscription information');
 $('#panelBody').replaceChildren(el);
 const view='<button type="button" class="ps-sub-link" data-ps-page="subscription">View plans</button>';
 el.innerHTML='<p role="status">Checking your subscription…</p>'+view;
 try{
  const state=await psReadBilling();
  if(!el.isConnected)return;
  const {plan,status,payments}=state;
  const date=value=>new Date(value).toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'});
  const labels={active:'Active',ending:'Ends this period',ended:'Paid plan ended',past_due:'Payment overdue',unconfirmed:'Renewal unconfirmed',free:'Active'};
  const row=(i,label,value)=>'<div class="ps-billing-row"><dt>'+icon(i)+'<span>'+esc(label)+'</span></dt><dd>'+esc(value)+'</dd></div>';
  const headline=state.preview?'Free plan preview':plan?'You’re on '+plan:'Check your billing status';
  const note=state.preview?'Sign in on PaperStish to see your billing information.':
   plan==='Free'?'No recurring charges right now.':status==='active'?'Renews on '+date(state.period_end)+'.':
   status==='ending'?'Access ends on '+date(state.period_end)+'.':'Check your latest payment with Dodo Payments.';
  const features=['Link page editor','Custom fonts and colors','Profile publishing','Link analytics'];
  const included=plan==='Free'?'<details class="ps-included"><summary>What’s included</summary><ul>'+
   features.map(f=>'<li>'+icon('check')+'<span>'+esc(f)+'</span></li>').join('')+'</ul></details>':'';
  const summary='<div class="ps-billing-summary"><div class="ps-billing-art" aria-hidden="true">'+icon('billingCrown')+
   '</div><div class="ps-billing-copy"><span class="ps-plan-tag">'+esc(state.preview?'Preview':plan?plan+' plan':labels[status])+'</span><h2>'+
   esc(headline)+'</h2><p>'+esc(note)+'</p>'+view+included+'</div></div>';
  if(state.preview){el.innerHTML=summary;return}
  const overview=[['layers','Current plan',plan||'Unconfirmed'],['billingStatus','Status',labels[status]],
   ['billingCalendar',status==='active'?'Renewal':status==='free'?'Renewal':'Period end',state.period_end?date(state.period_end):'—'],
   ['billingCard','Payment provider',status==='free'?'—':'Dodo Payments']];
  if(state.verified_at)overview.push(['billingCalendar','Last verified',date(state.verified_at)]);
  const history=payments.length?'<dl>'+payments.map(p=>row('billingReceipt',date(p.paid_at),
   (p.amount_paise/100).toLocaleString('en-IN',{style:'currency',currency:'INR'})+' · '+p.status)).join('')+'</dl>':
   '<div class="ps-billing-empty"><span class="ps-billing-empty-icon">'+icon('billingReceipt')+'</span><strong>No payments yet</strong></div>';
  const manage=plan==='Free'?'There’s no paid subscription to cancel.':'Use the link in your Dodo Payments email to manage billing or cancel your subscription.';
  el.innerHTML=summary+'<section class="ps-billing-section"><h2>Billing overview</h2><dl>'+overview.map(args=>row(...args)).join('')+
   '</dl></section><section class="ps-billing-section"><h2>'+(payments.length===25?'Last 25 payments':'Payment history')+'</h2>'+history+
   '</section><section class="ps-billing-section"><h2>Manage subscription</h2><div class="ps-billing-manage">'+icon('billingCard')+'<p>'+manage+'</p></div></section>';
 }catch{
  if(!el.isConnected)return;
  el.innerHTML='<p role="alert">We couldn’t load your plan or payment history. Check your connection and try again.</p><button class="ps-sub-link" type="button">Try again</button>'+view;
  el.querySelector('button').onclick=psSubscriptionInfo;
 }
}
// Account identity is read from the authenticated server, never from the public profile draft.
async function psVerifiedUser(){
 const cloud=window.PaperStishCloud;
 if(!cloud?.auth)throw new Error('Sign in to manage your account.');
 const {data,error}=await cloud.auth.getUser();
 if(error)throw error;
 if(!data?.user||data.user.id!==cloud.owner)throw new Error('Your session changed. Sign in again.');
 return data.user;
}
function psAccountIdentity(){
 const body=$('#panelBody');
 if(!window.PaperStishCloud?.auth||body.querySelector('[data-account-identity]'))return;
 const box=document.createElement('section');box.className='ps-account-identity';box.setAttribute('data-account-identity','');
 box.innerHTML='<h2>Sign-in account</h2><p role="status">Loading account details…</p><dl hidden></dl><button type="button" class="ps-account-action" hidden>Retry</button>';
 body.prepend(box);const status=box.querySelector('[role=status]'),dl=box.querySelector('dl'),retry=box.querySelector('button');
 async function load(){retry.hidden=true;dl.hidden=true;status.hidden=false;status.textContent='Loading account details…';
  try{const user=await psVerifiedUser();if(!box.isConnected)return;const rows=[['Email',user.email||'Not provided'],['Email verification',user.email_confirmed_at?'Verified':'Not verified'],['Sign-in methods',(user.app_metadata?.providers||[]).map(x=>x==='email'?'Email':x==='google'?'Google':x==='apple'?'Apple':x).join(', ')||'Not available']];dl.innerHTML=rows.map(([k,v])=>'<div><dt>'+esc(k)+'</dt><dd>'+esc(v)+'</dd></div>').join('');dl.hidden=false;status.hidden=true}
  catch{if(box.isConnected){status.textContent='Could not load account details.';retry.hidden=false}}
 }
 retry.onclick=load;void load();
}
// Display password controls only when the current verified session used a password.
async function psSignInMethod(body,user,auth){
 const providers=Array.isArray(user.app_metadata?.providers)?user.app_metadata.providers:[];
 const names=providers.map(p=>p==='google'?'Google':p==='apple'?'Apple':p==='email'?'Email':p);
 const box=document.createElement('section');box.className='ps-account-identity';box.setAttribute('data-signin-method','');
 box.innerHTML='<h2>Sign-in method</h2><p data-method-summary role="status">Checking your sign-in method…</p>';
 body.insertBefore(box,body.querySelector('[data-security-controls]'));
 const summary=box.querySelector('[data-method-summary]');
 try{
  const {data,error}=await auth.mfa.getAuthenticatorAssuranceLevel();
  if(error)throw error;
  if(!box.isConnected)return;
  const methods=(data?.currentAuthenticationMethods||[]).map(m=>typeof m==='string'?m:m.method);
  if(methods.includes('password')&&providers.includes('email')){
   summary.textContent='Email and password';
   const button=document.createElement('button');button.type='button';button.className='ps-account-action';button.textContent='Reset password';button.setAttribute('data-password-reset','');
   const detail=document.createElement('div');detail.hidden=true;
   detail.innerHTML='<p>To reset your password, sign out, open Log in and select Forgot password? Your account email will receive a verification code.</p><button type="button" class="ps-account-action" data-ps-page="signout">Sign out to reset password</button><button type="button" class="ps-account-action" data-reset-cancel>Cancel</button>';
   button.onclick=()=>{detail.hidden=false;button.hidden=true;detail.querySelector('button').focus()};
   detail.querySelector('[data-reset-cancel]').onclick=()=>{detail.hidden=true;button.hidden=false;button.focus()};
   box.append(button,detail);
  }else if(methods.includes('oauth')&&providers.some(p=>p==='google'||p==='apple')){
   summary.textContent=names.filter(n=>n==='Google'||n==='Apple').join(' / ')+' — no separate PaperStish password required.';
  }else if(methods.some(m=>['otp','magiclink','email/signup'].includes(m))){
   summary.textContent='Email verification code — no password required.';
  }else{summary.textContent=(names.join(', ')||'Sign-in method unavailable')+'. Password settings are available after signing in with a password.'}
 }catch{if(box.isConnected)summary.textContent='Could not verify your sign-in method. Reopen Security to retry.'}
}
function psSecurity(){
 psHead('Security','shield','Settings','settings-detail',false);
 const body=$('#panelBody'),cloud=window.PaperStishCloud;
 body.innerHTML='<section class="ps-account-identity"><h2>Account security</h2><p data-security-status role="status">'+(cloud?'Checking your account…':'Sign in to manage account security.')+'</p><dl data-security-info hidden></dl><button type="button" class="ps-account-action" data-security-retry hidden>Retry</button></section><section class="ps-account-identity" data-security-controls hidden><h2>Sessions</h2><p>Sign out other devices and browsers while keeping this session active.</p><button type="button" class="ps-account-action ps-account-danger" data-security-others>Sign out other sessions</button><div data-security-confirm hidden><p>Revoke the other sessions? Other devices may remain active until their existing access tokens expire.</p><button type="button" class="ps-account-action ps-account-danger" data-security-revoke>Confirm sign out</button><button type="button" class="ps-account-action" data-security-cancel>Cancel</button></div><p data-security-result role="status" hidden></p></section>';
 if(!cloud?.auth)return;
 const status=body.querySelector('[data-security-status]'),info=body.querySelector('[data-security-info]'),controls=body.querySelector('[data-security-controls]'),retry=body.querySelector('[data-security-retry]'),result=body.querySelector('[data-security-result]'),confirm=body.querySelector('[data-security-confirm]'),revoke=body.querySelector('[data-security-revoke]'),start=body.querySelector('[data-security-others]'),cancel=body.querySelector('[data-security-cancel]');
 let busy=false;
 async function load(){retry.hidden=true;info.hidden=true;controls.hidden=true;status.hidden=false;status.textContent='Checking your account…';
  try{const user=await psVerifiedUser();if(!status.isConnected)return;const date=user.last_sign_in_at?new Date(user.last_sign_in_at):null;const last=date&&!isNaN(date.getTime())?date.toLocaleString():'Not available';info.innerHTML=[['Session','Signed in'],['Email verification',user.email_confirmed_at?'Verified':'Not verified'],['Last sign-in',last]].map(([k,v])=>'<div><dt>'+esc(k)+'</dt><dd>'+esc(v)+'</dd></div>').join('');info.hidden=false;controls.hidden=false;status.hidden=true;void psSignInMethod(body,user,cloud.auth)}
  catch{if(status.isConnected){status.textContent='Could not verify your account. Retry when connected.';retry.hidden=false}}
 }
 retry.onclick=load;start.onclick=()=>{result.hidden=true;confirm.hidden=false;start.hidden=true;revoke.focus()};cancel.onclick=()=>{confirm.hidden=true;start.hidden=false;start.focus()};
 revoke.onclick=async()=>{if(busy)return;busy=true;revoke.disabled=cancel.disabled=true;result.hidden=true;try{await psVerifiedUser();const {error}=await cloud.auth.signOut({scope:'others'});if(error)throw error;confirm.hidden=true;start.hidden=false;result.textContent='Other sessions have been revoked. This session is still active.'}catch{result.textContent='Could not sign out other sessions. Try again.'}finally{busy=false;revoke.disabled=cancel.disabled=false;result.hidden=false}};
 void load();
}
function psQR(){
 psHead('QR Code','qr','Settings','settings-detail',false);
 const body=$('#panelBody'),api=window.PaperStishCloud?.publication;
 body.innerHTML='<section class="ps-qr-page" aria-label="Profile QR code"><div class="ps-qr-card"><div class="ps-qr-preview" data-qr-preview hidden></div><h2 data-qr-heading>Your profile QR code</h2><p data-qr-status role="status">Checking publication status…</p><a data-qr-link target="_blank" rel="noopener noreferrer" hidden></a></div><div class="ps-qr-actions" data-qr-actions hidden><button type="button" class="ps-qr-primary" data-qr-png>Download PNG</button><button type="button" class="ps-qr-secondary" data-qr-svg>Download SVG</button><button type="button" class="ps-qr-secondary" data-qr-copy>Copy link</button></div><button type="button" class="ps-qr-primary" data-qr-publish hidden>Publish your profile</button><button type="button" class="ps-qr-secondary" data-qr-refresh hidden>Refresh status</button><p data-qr-feedback role="status"></p></section>';
 const root=body.querySelector('.ps-qr-page'),find=s=>root.querySelector(s),preview=find('[data-qr-preview]'),status=find('[data-qr-status]'),link=find('[data-qr-link]'),actions=find('[data-qr-actions]'),publish=find('[data-qr-publish]'),refresh=find('[data-qr-refresh]'),feedback=find('[data-qr-feedback]');
 let cells=null,url='',slug='',generation=0;
 function reset(){cells=null;url='';slug='';preview.replaceChildren();preview.hidden=true;actions.hidden=true;link.hidden=true;link.removeAttribute('href');link.textContent='';publish.hidden=true;feedback.textContent=''}
 async function load(){
  const token=++generation;reset();refresh.hidden=true;
  if(!api||!window.paperStishConfig?.cleanRoutes){status.textContent='Sign in on the hosted PaperStish website to generate a QR code for your published profile.';return}
  status.textContent='Checking publication status…';
  try{
   const current=await api.status();if(!root.isConnected||token!==generation)return;
   refresh.hidden=false;
   if(!current){status.textContent='Your profile is private. Publish it before creating a shareable QR code.';publish.hidden=false;return}
   if(typeof current.username!=='string'||!/^[a-z0-9_-]{3,30}$/.test(current.username))throw Error('Invalid published username');
   slug=current.username;url=location.origin+'/'+slug;cells=PaperStishQR.matrix(url);
   preview.innerHTML=PaperStishQR.svg(cells);preview.setAttribute('role','img');preview.setAttribute('aria-label','QR code for '+url);preview.hidden=false;
   link.href=url;link.textContent=url;link.hidden=false;actions.hidden=false;status.textContent='Scan to open your published profile.';
  }catch(error){if(!root.isConnected||token!==generation)return;reset();refresh.hidden=false;status.textContent='Could not load your published profile. Refresh status to try again.'}
 }
 function download(blob,extension){
  const href=URL.createObjectURL(blob),a=document.createElement('a');a.href=href;a.download='paperstish-'+slug+'-qr.'+extension;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(href),30000);
 }
 find('[data-qr-svg]').onclick=()=>{if(cells){download(new Blob([PaperStishQR.svg(cells)],{type:'image/svg+xml'}),'svg');feedback.textContent='SVG ready.'}};
 find('[data-qr-png]').onclick=()=>{
  if(!cells)return;const token=generation;
  try{PaperStishQR.canvas(cells).toBlob(blob=>{if(!root.isConnected||token!==generation)return;if(!blob){feedback.textContent='Could not create PNG. Try again.';return}download(blob,'png');feedback.textContent='PNG ready.'},'image/png')}catch{feedback.textContent='Could not create PNG. Try again.'}
 };
 find('[data-qr-copy]').onclick=async()=>{try{await navigator.clipboard.writeText(url);feedback.textContent='Link copied.'}catch{feedback.textContent='Select the public link above to copy it.'}};
 publish.onclick=()=>{if(dashboardDirty()){notify('Save your changes before publishing.');return}location.href='/home/editor?publish=1'};
 refresh.onclick=load;void load();
}
function psDetail(k){if(k==='qr')return psQR();if(k==='security')return psSecurity();if(k==='subscription')return psSubscription();if(k==='subscription-info')return psSubscriptionInfo();if(k==='profiles')return psProfiles();if(k==='manage-profile')return psManageProfile();if(k==='profile-operation')return psManageOperation();if(k==='create-profile')return psCreateProfile();let [title,i]=psSettingsPages[k]||['Settings','gear'];psHead(title,i,'Settings','settings-detail',false);let h='';const msg={security:window.PaperStishCloud?'You are signed in to PaperStish.':'Authentication is not connected in this frontend.',qr:'A published page URL is needed before creating a shareable QR code.',embed:'Publish your page to obtain a working embed URL.',appearance:'Light is the current appearance.',language:'English is the currently available language.',support:'A support contact has not been configured.',privacy:'The production privacy policy has not been supplied.',terms:'The production terms of service have not been supplied.',signout:'There is no authenticated session in this local frontend.'};h=`<div class="ps-domain-card"><p class="ps-detailtext">${msg[k]||'Account settings'}</p></div>`;if(k==='settings-menu')h=psGroup('Settings',psRow('Account Details','user','profile')+psRow('Custom Domain','link','domain'));$('#panelBody').innerHTML=h}
renderPanel=function(){if(section==='account')return psSettings();if(section==='domain')return psDomain();if(section==='domain-next')return psDomainNext();if(section?.startsWith('ps-'))return psDetail(section.slice(3));return psPreviousRender()};
displayScreen=function(mode){psPreviousDisplay(mode);document.body.dataset.psSpecial=mode==='main'&&currentView==='Analytics'?'analytics':mode==='editor'?(section?.startsWith('ps-')?'settings-detail':section||''):''};
document.addEventListener('click',e=>{let b=e.target.closest('button');if(!b)return;let d=b.dataset;let handled=true;if(d.psPage==='signout'&&window.PaperStishCloud){PaperStishCloud.auth.signOut({scope:'local'}).then(({error})=>{if(error)notify(error.message)})}else if(d.psPage){if(d.psPage==='subscription')psOpenSubscription();else if(['profile','domain'].includes(d.psPage))openPanel(d.psPage);else openPanel('ps-'+d.psPage)}else if(d.psNotify!==undefined){psNotifications=!psNotifications;psStore();psSettings()}else handled=false;if(handled){e.preventDefault();e.stopImmediatePropagation()}},true);

// Dedicated reference editors. No overlay UI.
const extraScreens=['typography','animations','layout'];
const fontRows=[['Araboto','Bold','Georgia,serif','serif',700],['New York','Regular','"New York",Georgia,serif','serif',400],['SF Pro','Semibold','-apple-system,BlinkMacSystemFont,"Segoe UI",Arial,sans-serif','sans',600],['Playfair Display','Italic','"Playfair Display",Georgia,serif','serif',400],['Manrope','Medium','Manrope,Arial,sans-serif','sans',500]];
const allowed=(x,arr,d)=>arr.includes(x)?x:d;
const fontInfo=s=>fontRows.find(r=>r[0]===s.font)||fontRows[0];
const weightOf=s=>allowed(+s.fontWeight,[400,500,600,700],fontInfo(s)[4]);
const num=(x,min,max,def)=>Number.isFinite(+x)?Math.min(max,Math.max(min,+x)):def;
const fontCSS=s=>`--chosen-font:${fontInfo(s)[2]};--chosen-weight:${weightOf(s)};--chosen-size:${num(s.fontSize,12,42,20)}pt;--chosen-spacing:${num(s.fontSpacing,-1,5,0)}px;--chosen-case:${allowed(s.fontCase,['none','uppercase','lowercase','capitalize'],'none')};--chosen-italic:${s.fontStyle==='italic'||(!s.fontStyle&&s.font==='Playfair Display')?'italic':'normal'}`;
const animOptions=[['none','None','⊘'],['fade','Fade',''],['rise','Slide Up','↑'],['down','Slide Down','↓'],['left','Slide Left','←'],['right','Slide Right','→'],['pop','Scale',''],['bounce','Bounce','']];
const animModes=['Enter','Hover','Scroll','Loop'];
const animKey=m=>m==='Enter'?'animation':'animation'+m;
let typeTab='Fonts',fontFilter='all',animTab='Enter',animFilter='all';
const animVars=s=>`--motion-distance:${num(s.animationIntensity,0,100,70)*.45}px;--motion-scale:${1-num(s.animationIntensity,0,100,70)*.004};--motion-time:${({Slow:1.2,Normal:.65,Fast:.3})[s.animationSpeed]||.65}s;`+animModes.map(m=>`--motion-${m.toLowerCase()}:ps-${allowed(s[animKey(m)],animOptions.map(a=>a[0]),'none')}`).join(';');
const animationAttrs=s=>animModes.map(m=>`data-motion-${m.toLowerCase()}="${allowed(s[animKey(m)],animOptions.map(a=>a[0]),'none')}"`).join(' ');
const extraPublic=publicPage;
publicPage=function(s,scope){let html=extraPublic(s,scope);return html.replace('<article class="public"','<article class="public ps-enhanced" '+animationAttrs(s)).replace('style="--public-bg:',`style="${esc(fontCSS(s)+';'+animVars(s))};--public-bg:`)};
function extraHero(center=false){let links=draft.links.filter(l=>l.on).slice(0,3);return `<div class="ex-hero ${center?'center':''}" style="background-image:linear-gradient(0deg,#18203078,#30334420),${esc(bg(draft))};${esc(fontCSS(draft)+';'+animVars(draft))}" ${animationAttrs(draft)}><div class="ex-identity"><img src="${esc(PaperStishProject.avatar(draft.avatar,draft.name))}" alt=""><div><strong>${esc(draft.name)}</strong><em>${esc(draft.bio)}</em></div></div>${center?`<div class="ex-hero-links">${links.map(l=>`<span>${icon(l.icon)}${esc(l.title)}${icon('arrow')}</span>`).join('')}</div>`:''}</div>`}
function exHead(title,i){refHeading(title,i);$('#editor').dataset.reference=section;const more=$('#editor .ref-more');more?.removeAttribute('data-ref');more?.setAttribute('data-ex-more','');const footer=$('.screen-footer');footer.classList.remove('hidden');footer.querySelector('[data-action=draft-preview]').classList.remove('hidden')}
function exSeg(items,sel,key){return `<div class="ex-seg">${items.map(([v,l])=>`<button data-ex-${key}="${v}" class="${String(sel)===String(v)?'on':''}" aria-pressed="${String(sel)===String(v)}">${l}</button>`).join('')}</div>`}
function exRange(k,label,v,min,max,step,suffix){return `<div class="ex-control"><strong>${label}</strong><div class="ex-range"><input type="range" aria-label="${label}" data-ex-range="${k}" min="${min}" max="${max}" step="${step}" value="${v}"><output>${v}${suffix}</output></div></div>`}
function exType(){exHead('Typography','type');const rows=fontRows.filter(r=>fontFilter==='all'||r[3]===fontFilter);let pane='';if(typeTab==='Fonts')pane=`<div class="ex-title"><h2>Font Family</h2><select aria-label="Font category" data-ex-filter="font"><option value="all" ${fontFilter==='all'?'selected':''}>All Fonts</option><option value="serif" ${fontFilter==='serif'?'selected':''}>Serif</option><option value="sans" ${fontFilter==='sans'?'selected':''}>Sans Serif</option></select></div><div class="ex-fonts">${rows.map(r=>`<button class="ex-font ${fontInfo(draft)[0]===r[0]?'selected':''}" data-ex-font="${r[0]}" aria-pressed="${fontInfo(draft)[0]===r[0]}"><span><b style="font-family:${esc(r[2])};font-weight:${r[4]};font-style:${r[1]==='Italic'?'italic':'normal'}">${r[0]}</b><small>${r[0]} ${r[1]}</small></span><i>${fontInfo(draft)[0]===r[0]?icon('check'):''}</i></button>`).join('')}</div>`;else if(typeTab==='Style')pane=`<div class="ex-title"><h2>Style</h2></div>${exSeg([['normal','Normal'],['italic','Italic']],draft.fontStyle||'normal','fontstyle')}`;else if(typeTab==='Spacing')pane=exRange('fontSpacing','Letter spacing',num(draft.fontSpacing,-1,5,0),-1,5,.5,' px');else pane=`<div class="ex-title"><h2>Case</h2></div>${exSeg([['none','Original'],['uppercase','UPPER'],['lowercase','lower'],['capitalize','Title']],draft.fontCase||'none','fontcase')}`;$('#panelBody').innerHTML=extraHero()+refTabs([['Fonts','type','Fonts'],['Style','layers','Style'],['Spacing','','Spacing'],['Case','type','Case']],typeTab,'ex-type')+pane+`<div class="ex-controls"><div class="ex-control"><strong>Weight</strong>${exSeg([[400,'Regular'],[500,'Medium'],[600,'Semibold'],[700,'Bold']],weightOf(draft),'weight')}</div>${exRange('fontSize','Size',num(draft.fontSize,12,42,20),12,42,1,' pt')}</div>`}
function exAnimations(){exHead('Animations','spark');const key=animKey(animTab),sel=draft[key]||'none';const opts=animOptions.filter(a=>animFilter==='all'||(animFilter==='motion'?['rise','down','left','right','bounce','pop'].includes(a[0]):['none','fade'].includes(a[0])));$('#panelBody').innerHTML=extraHero(true)+refTabs([['Enter','spark','Enter'],['Hover','cursor','Hover'],['Scroll','','Scroll'],['Loop','copy','Loop']],animTab,'ex-animtab')+`<div class="ex-title"><h2>${animTab} Animation</h2><select aria-label="Animation filter" data-ex-filter="animation"><option value="all" ${animFilter==='all'?'selected':''}>All</option><option value="motion" ${animFilter==='motion'?'selected':''}>Motion</option><option value="subtle" ${animFilter==='subtle'?'selected':''}>Subtle</option></select></div><div class="ex-animations">${opts.map(([k,l,a])=>`<button class="ex-animation ${sel===k?'selected':''}" data-ex-animation="${k}" aria-pressed="${sel===k}">${sel===k?'<i class="ex-tick">'+icon('check')+'</i>':''}<span class="ex-motion ${k}"><i></i><b>${a}</b></span>${l}</button>`).join('')}</div><div class="ex-controls">${exRange('animationIntensity','Intensity',num(draft.animationIntensity,0,100,70),0,100,1,'%')}<div class="ex-control"><strong>Speed</strong>${exSeg([['Slow','Slow'],['Normal','Normal'],['Fast','Fast']],draft.animationSpeed||'Normal','speed')}</div></div>`}
const layoutOptions=[['stack','Stack','sky'],['grid','Grid','mountain'],['media','Image links','light'],['list','List','sky'],['grouped','Grouped','dark'],['social','Social','ocean']];
function exLayout(){exHead('Layout','layers');const links=draft.links.filter(l=>l.on).slice(0,4);const socials=Object.keys(draft.socials||{}).filter(k=>safeUrl(draft.socials[k])!=='#');$('#panelBody').innerHTML=refTabs([['Design','palette','design'],['Typography','type','typography'],['Layout','layers','layout'],['Animation','spark','animations']],'Layout','ex-page')+`<div class="ex-title"><h2>Choose a layout</h2><small>6 layouts</small></div><div class="ex-layouts">${layoutOptions.map(([k,l,wall])=>`<button class="ex-layout ${k} ${draft.layout===k?'selected':''}" data-ex-layout="${k}" aria-label="${l} layout" aria-pressed="${draft.layout===k}" style="background-image:linear-gradient(180deg,#25324755,#181d3377),${esc(bg({...draft,background:wall}))}">${draft.layout===k?'<i class="ex-tick">'+icon('check')+'</i>':''}<img src="${esc(PaperStishProject.avatar(draft.avatar,draft.name))}" alt=""><strong>${esc(draft.name)}</strong><em>${esc(draft.bio)}</em>${['stack','grid','social'].includes(k)?`<span class="ex-mini-social">${socials.map(i=>`<i>${icon(i)}</i>`).join('')}</span>`:''}${k==='social'?`<span class="ex-mini-links"><span>${icon('link')}All Links${icon('arrow')}</span></span>`:k==='grid'?'':`<span class="ex-mini-links">${links.map((v,i)=>`<span ${k==='media'?`style="background-image:linear-gradient(#0002,#0004),${esc(bg({...draft,background:['sky','ocean','light','mountain'][i]}))}"`:''}>${icon(v.icon)}<b>${esc(v.title)}</b>${icon('arrow')}</span>`).join('')}</span>`}</button>`).join('')}</div>`}
const exPrevRender=renderPanel;renderPanel=function(){if(section==='typography')return exType();if(section==='animations')return exAnimations();if(section==='layout')return exLayout();return exPrevRender()};
async function exSwitch(k){if(k===section)return;detail=null;expandedDesign='';section=k;renderPanel();displayScreen('editor')}
const exOldOpen=openPanel;openPanel=function(k){if(k==='typography'){typeTab='Fonts';fontFilter='all'}if(k==='animations'){animTab='Enter';animFilter='all'}exOldOpen(k)};
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const a=b.dataset;let handled=true;if(a.designTab==='layout'||a.refView==='layouts'){exSwitch('layout')}else if(a.exPage)exSwitch(a.exPage);else if(a.exType){typeTab=a.exType;exType()}else if(a.exFont){draft.font=a.exFont;draft.fontWeight=fontInfo(draft)[4];draft.fontStyle=fontInfo(draft)[1]==='Italic'?'italic':'normal';exType()}else if(a.exWeight){draft.fontWeight=+a.exWeight;exType()}else if(a.exFontstyle){draft.fontStyle=a.exFontstyle;exType()}else if(a.exFontcase){draft.fontCase=a.exFontcase;exType()}else if(a.exAnimtab){animTab=a.exAnimtab;animFilter='all';exAnimations()}else if(a.exAnimation){draft[animKey(animTab)]=a.exAnimation;exAnimations();const h=$('.ex-hero');h?.classList.add('ex-demonstrate');h?.style.setProperty('--demo-motion','ps-'+a.exAnimation)}else if(a.exSpeed){draft.animationSpeed=a.exSpeed;exAnimations()}else if(a.exLayout){draft.layout=a.exLayout;exLayout()}else if(a.exMore!==undefined){openPanel('more')}else handled=false;if(handled){e.preventDefault();e.stopImmediatePropagation()}},true);
document.addEventListener('change',e=>{if(e.target.dataset.exFilter==='font'){fontFilter=e.target.value;exType()}if(e.target.dataset.exFilter==='animation'){animFilter=e.target.value;exAnimations()}});
document.addEventListener('input',e=>{const t=e.target,k=t.dataset.exRange;if(!k||!draft)return;draft[k]=+t.value;t.nextElementSibling.textContent=t.value+({fontSize:' pt',fontSpacing:' px',animationIntensity:'%'})[k];const h=$('.ex-hero');if(h){const s=document.createElement('span');s.style.cssText=fontCSS(draft)+';'+animVars(draft);for(const x of s.style)h.style.setProperty(x,s.style.getPropertyValue(x))}});


const btStyles=[['glass','Frosted white'],['solid','Solid'],['liquid','Liquid glass'],['outline','Outline'],['gradient','Gradient']];
const btColors=[['#ffffff','White'],['#191919','Black'],['#929494','Gray'],['#f4c9cc','Pink'],['#d8c6ec','Lilac'],['#8da4c0','Blue'],['#174e40','Green'],['#51447d','Purple']];
const btHex=(v,d='#ffffff')=>/^#[a-f0-9]{6}$/i.test(v||'')?v.toLowerCase():d;
const btStyle=s=>allowed(s.style,btStyles.map(x=>x[0]),'glass');
const btSize=s=>allowed(s.buttonSize,['S','M','L'],'M');
function btVars(s){let st=btStyle(s),c=btHex(s.color),text=btHex(s.textColor),radius=({pill:'32px',rounded:'13px',square:'6px'})[s.shape]||'32px';let fill=st==='solid'?c:st==='outline'?'transparent':st==='gradient'?`linear-gradient(120deg,#495575aa,${c}99,#f4acb6b0)`:st==='liquid'?`linear-gradient(135deg,${c}44,${c}12,${c}40)`:`linear-gradient(140deg,${c}30,${c}18)`;let border=st==='outline'?`1px solid ${c}`:st==='solid'?'1px solid transparent':'1px solid #ffffff45';let shadow=st==='liquid'?'inset 0 0 7px 2px #ffffff66,0 3px 9px #0002':st==='glass'?'inset 0 1px 6px #ffffff22,0 2px 6px #0002':'none';let size=btSize(s);return `--bt-bg:${fill};--bt-text:${text};--bt-radius:${radius};--bt-border:${border};--bt-shadow:${shadow};--bt-height:${({S:38,M:49,L:62})[size]}px;--bt-fontsize:${({S:12,M:14,L:16})[size]}px`}
const btOldPublic=publicPage;publicPage=function(s,scope){return btOldPublic(s,scope).replace('class="public ps-enhanced"',`class="public ps-enhanced bt-public" data-bt-icons="${s.buttonIcons===false?'off':'on'}" data-bt-arrows="${s.buttonArrows===false?'off':'on'}"`).replace('style="--chosen-font:',`style="${esc(btVars(s))};--chosen-font:`)};
let btTab='Design',btCustom=false,btAll=false;
function btTick(){return `<i class="bt-check">${icon('check')}</i>`}
function btHero(){let links=draft.links.filter(l=>l.on).slice(0,3);return `<div class="bt-hero" style="background-image:linear-gradient(0deg,#151b2a88,#34364900),${draft.background==='sky'?'var(--bt-sky)':esc(bg(draft))};${esc(fontCSS(draft))};${esc(btVars(draft))}"><div class="ex-identity"><img src="${esc(PaperStishProject.avatar(draft.avatar,draft.name))}" alt=""><div><strong>${esc(draft.name)}</strong><em>${esc(draft.bio)}</em></div></div><div class="bt-links">${links.map(l=>`<div class="bt-previewlink" data-size="${btSize(draft)}">${draft.buttonIcons===false?'':icon(l.icon==='link'?'globe':l.icon)}<span>${esc(l.title)}</span>${draft.buttonArrows===false?'':icon('arrow')}</div>`).join('')}</div></div>`}
const btTitle=(t,more=false)=>`<div class="bt-title"><h2>${t}</h2>${more?`<button data-bt-all>${btAll?'Back':'View all'} ${icon('arrow')}</button>`:''}</div>`;
function btDesign(){let c=btHex(draft.color),shape=allowed(draft.shape,['pill','rounded','square'],'pill');let styles=`<div class="bt-section">${btTitle('Button Style',true)}<div class="bt-styles">${btStyles.map(([k,l])=>`<button class="bt-style ${k} ${btStyle(draft)===k?'selected':''}" data-bt-style="${k}" aria-label="${l}" aria-pressed="${btStyle(draft)===k}">${btStyle(draft)===k?btTick():''}</button>`).join('')}</div></div>`;if(btAll)return styles+`<div class="bt-editrows">${btStyles.map(([k,l])=>`<button class="bt-option" data-bt-style="${k}">${l} ${btStyle(draft)===k?icon('check'):''}</button>`).join('')}</div>`;return styles+`<div class="bt-section">${btTitle('Color')}<div class="bt-colors">${btColors.map(([v,l])=>`<button class="bt-color" style="--swatch:${v};--swatch-check:${['#191919','#174e40','#51447d'].includes(v)?'white':'#111'}" data-bt-color="${v}" aria-label="${l}" aria-pressed="${c===v}">${c===v?icon('check'):''}</button>`).join('')}<button class="bt-color custom" data-bt-custom aria-label="Custom color" aria-pressed="${btCustom}">${btColors.some(x=>x[0]===c)?'':icon('check')}</button></div>${btCustom?`<div class="bt-custom-field"><input id="btCustomHex" aria-label="Hex color" value="${c}" maxlength="7" placeholder="#ffffff"><button data-bt-apply>Apply</button></div>`:''}</div><div class="bt-duo"><div>${btTitle('Shape')}<div class="bt-shapes">${['pill','rounded','square'].map(k=>`<button class="bt-shape ${k} ${shape===k?'selected':''}" data-bt-shape="${k}" aria-label="${k}" aria-pressed="${shape===k}">${shape===k?btTick():''}</button>`).join('')}</div></div><div>${btTitle('Size')}<div class="bt-size">${['S','M','L'].map(k=>`<button class="${btSize(draft)===k?'on':''}" data-bt-size="${k}" aria-pressed="${btSize(draft)===k}">${k}</button>`).join('')}</div></div></div><div class="bt-section">${btTitle('Button Options')}<div class="bt-options"><button class="bt-option" data-bt-tab="Icon">${icon('image')}Icon ${icon('chevron')}</button><button class="bt-option" data-bt-tab="Label">${icon('type')}Label ${icon('chevron')}</button><button class="bt-option" data-bt-animations>${icon('spark')}Animation ${icon('chevron')}</button></div></div>`}
function btEdit(){let k=btTab;let top=k==='Icon'?`<div class="bt-section">${btTitle('Icons')}${exSeg([['on','Show'],['off','Hide']],draft.buttonIcons===false?'off':'on','bticons')}</div>`:k==='Actions'?`<div class="bt-section">${btTitle('Arrows')}${exSeg([['on','Show'],['off','Hide']],draft.buttonArrows===false?'off':'on','btarrows')}</div>`:'';let links=draft.links.map((l,i)=>`<div class="bt-editrow">${brandIcon(l.icon||'link')}<div class="bt-target">${k==='Icon'?`<label>${esc(l.title)}<select data-bt-link="${i}" data-bt-key="icon">${['link','youtube','spotify','instagram','twitter','globe'].map(v=>`<option value="${v}" ${v===l.icon?'selected':''}>${v==='twitter'?'X':v[0].toUpperCase()+v.slice(1)}</option>`).join('')}</select></label>`:k==='Label'?`<label>Label<input data-bt-link="${i}" data-bt-key="title" value="${esc(l.title)}"></label>`:`<label>${esc(l.title)}<input type="url" data-bt-link="${i}" data-bt-key="url" value="${esc(l.url)}"></label>`}</div></div>`).join('');return top+`<div class="bt-editrows">${links}</div>`}
function btRender(){exHead('Buttons','link');$('#panelBody').innerHTML=refTabs([['Design','button','Design'],['Icon','image','Icon'],['Label','type','Label'],['Actions','link','Actions']],btTab,'bt-tab')+btHero()+(btTab==='Design'?btDesign():btEdit())}
const btOldRender=renderPanel;renderPanel=function(){if(section==='buttons')return btRender();return btOldRender()};
const btOpen=openPanel;openPanel=function(k){if(k==='buttons'){btTab='Design';btAll=false;btCustom=false}return btOpen(k)};
function btSetColor(c){draft.color=c;if(btStyle(draft)==='solid'){let n=parseInt(c.slice(1),16),r=(n>>16)&255,g=(n>>8)&255,b=n&255;draft.textColor=(r*.299+g*.587+b*.114)>160?'#111111':'#ffffff'}else draft.textColor='#ffffff'}
document.addEventListener('click',e=>{let b=e.target.closest('button');if(!b||section!=='buttons'||screenMode!=='editor')return;let a=b.dataset,handled=true;if(a.btTab){btTab=a.btTab;btAll=false}else if(a.btStyle){draft.style=a.btStyle;if(a.btStyle==='solid'&&btHex(draft.color)==='#ffffff')draft.color='#191919';btSetColor(btHex(draft.color));}else if(a.btColor){btSetColor(a.btColor);btCustom=false}else if(a.btCustom!==undefined){btCustom=!btCustom}else if(a.btApply!==undefined){let c=$('#btCustomHex').value.trim();if(!/^#[a-f0-9]{6}$/i.test(c)){notify('Enter a six-digit hex color.');e.stopImmediatePropagation();return}btSetColor(c.toLowerCase());btCustom=false;clearMessages()}else if(a.btShape){draft.shape=a.btShape}else if(a.btSize){draft.buttonSize=a.btSize}else if(a.btAll!==undefined){btAll=!btAll}else if(a.exBticons){draft.buttonIcons=a.exBticons==='on'}else if(a.exBtarrows){draft.buttonArrows=a.exBtarrows==='on'}else if(a.btAnimations!==undefined){e.stopImmediatePropagation();exSwitch('animations');return}else handled=false;if(handled){e.preventDefault();e.stopImmediatePropagation();btRender()}},true);
document.addEventListener('input',e=>{let t=e.target;if(section!=='buttons'||!draft||t.dataset.btLink===undefined)return;let l=draft.links[+t.dataset.btLink];if(!l)return;l[t.dataset.btKey]=t.value;let h=$('.bt-hero');if(h)h.outerHTML=btHero()});

const pfPrevious=renderPanel;renderPanel=function(){if(section!=='profile'){document.querySelector('.pf-done')?.remove();return pfPrevious()}const ed=$('#editor');ed.dataset.reference='profile';ed.querySelector('.ref-more')?.remove();ed.querySelector('.pf-done')?.remove();$('#parentTitle').textContent='My Page';$('#panelTitle').textContent='Profile';ed.querySelector('.screen-back').insertAdjacentHTML('beforeend','<button class="pf-done" data-action="save">Done</button>');$('#panelBody').innerHTML=`<label class="pf-photo"><span class="pf-avatar">${icon('user')}</span><span>Edit photo</span><input hidden type="file" id="avatarUpload" accept="image/png,image/jpeg,image/webp,image/gif"></label><div class="ps-portrait-picker" role="group" aria-label="Choose an avatar"><span class="ps-portrait-title">Default avatars</span><div class="ps-portrait-options">${PaperStishProject.portraits.map(p=>`<button type="button" data-avatar-preset="${p.path}" aria-pressed="${(draft.avatar||PaperStishProject.portraits[0].path)===p.path}"><img src="${p.path}" alt=""><span>${p.label}</span></button>`).join('')}</div>${draft.avatar?'<button type="button" class="ps-portrait-remove" data-avatar-preset="">Remove photo</button>':''}</div><div class="pf-fields"><label>Name<input data-field="name" value="${esc(draft.name)}"></label><label>Bio<textarea data-field="bio" rows="2">${esc(draft.bio)}</textarea></label></div><div class="pf-address">${icon('link')}<label>Username<input id="pfUsername" aria-label="Username" value="${esc(draft.username)}" spellcheck="false" autocapitalize="none"></label><button data-pf-focus aria-label="Edit username">${icon('chevron')}</button></div><button class="pf-save" data-action="save">${icon('check')} Save</button>`;{$('.pf-avatar').innerHTML=`<img alt="Profile photo" src="${esc(PaperStishProject.avatar(draft.avatar,draft.name))}">`}psAccountIdentity()};
document.addEventListener('input',e=>{if(e.target.id==='pfUsername'&&draft)draft.username=e.target.value;});document.addEventListener('click',e=>{if(e.target.closest('[data-pf-focus]')){$('#pfUsername').focus();$('#pfUsername').setSelectionRange(18,$('#pfUsername').value.length)}});
// Refresh only a clean dashboard view. In-flight saves and local edits keep their original revision.
if(window.PaperStishCloud){
 PaperStishCloud.acceptDashboardRefresh=(row,apply)=>{
  const nextRevision=row?.revision??0;
  if(nextRevision===projectRevision)return;
  if(dashboardSaving||pendingAvatarReads||dashboardDirty()||screenMode!=='main'||draft)return;
  apply();const p=PaperStishProject.open('dashboard');
  state=p.state;savedDashboard=clone(state);projectRevision=p.revision;history=[];future=[];
  render();if(currentView==='Analytics')renderAnalytics();
 };
 PaperStishCloud.dashboardConnection=connected=>{
  const note=$('#pageMessage');
  if(!note)return;
  if(!connected&&screenMode==='main'){
   note.dataset.cloudOffline='true';note.textContent='Showing your last saved page. Reconnecting when available.';note.classList.remove('hidden');
  }else if(connected&&note.dataset.cloudOffline){
   delete note.dataset.cloudOffline;note.textContent='';note.classList.add('hidden');
  }
 };
}
const settingsBack=backScreen;
backScreen=function(){
 const route=dashboardRoute();
 returningDashboardRoute=route.startsWith(settingsRouteBase+'/');
 try{return settingsBack()}finally{
  // Settings overview is not an editable draft. Do not retain the snapshot
  // that preceded a successful Account Details save when history restores it.
  if(screenMode==='editor'&&section==='account')draft=clone(state);
  returningDashboardRoute=false;
 }
};
render();const initialRoute=location.pathname.replace(/\/$/,'');
if(window.paperStishConfig?.cleanRoutes)restoreDashboardRoute(initialRoute);
else{go(({'my-page':'My Page','analytics':'Analytics','settings':'Account'}[new URLSearchParams(location.search).get('view')]||'Home'));restoringDashboardRoute=false}
window.addEventListener('popstate',()=>{
 if(!window.paperStishConfig?.cleanRoutes)return;
 const route=location.pathname.replace(/\/$/,'');
 if(!Object.hasOwn(dashboardRoutes,route)&&!Object.hasOwn(settingsRoutes,route))return;
 if(pendingAvatarReads||dashboardDirty()||(draft&&JSON.stringify(draft)!==JSON.stringify(state))){
  if(!confirm('Leave this section without saving changes?')){window.history.pushState(null,'',dashboardRoute());return}
 }
 restoreDashboardRoute(route);
});
window.addEventListener('beforeunload',event=>{if(pendingAvatarReads||dashboardDirty()||(draft&&JSON.stringify(draft)!==JSON.stringify(state))){event.preventDefault();event.returnValue=''}});window.addEventListener('pageshow',event=>{if(event.persisted&&!window.PaperStishCloud&&!dashboardDirty())location.reload()});window.addEventListener('storage',event=>{if(event.key===PaperStishProject.key){if(screenMode==='main')location.reload();else notify('Profile changed in another tab. Save is blocked until you reload.')}});
