;(()=>{
'use strict';
const styles=document.createElement('style');
styles.textContent=/* manager css */;
document.head.append(styles);
const svg={
 drag:'<path d="M9 5h.01M15 5h.01M9 12h.01M15 12h.01M9 19h.01M15 19h.01" stroke-width="3.5"/>',
 copy:'<rect x="8" y="8" width="13" height="13" rx="3"/><path d="M15 5V3H5a2 2 0 0 0-2 2v10h2"/>',
 edit:'<path d="m4 16 13-13 4 4L8 20l-5 1zM14 6l4 4"/>',
 out:'<path d="M13 4h7v7m0-7L9 15M9 5H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/>',
 count:'<path d="M5 20v-7m7 7V4m7 16V9" stroke-width="2.5"/>',
 up:'<path d="m6 11 6-6 6 6M12 5v14"/>',down:'<path d="m6 13 6 6 6-6M12 19V5"/>',
 archive:'<rect x="3" y="3" width="18" height="5" rx="1"/><path d="M5 8v12h14V8m-10 5h6"/>'
};
const pic=k=>Object.hasOwn(svg,k)?'<svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+svg[k]+'</svg>':icon(k);
const platforms={youtube:'YouTube',instagram:'Instagram',spotify:'Spotify',tiktok:'TikTok',x:'X',website:'Website',email:'Email'};
const hosts={'youtube.com':'youtube','youtu.be':'youtube','instagram.com':'instagram','spotify.com':'spotify','tiktok.com':'tiktok','x.com':'x','twitter.com':'x','soundcloud.com':'SoundCloud','vimeo.com':'Vimeo','github.com':'GitHub','facebook.com':'Facebook','linkedin.com':'LinkedIn'};
const address=(raw,email=false)=>{
 const value=String(raw||'').trim();
 if(!value||/[\s<>"\\]/.test(value)||value.length>4096)return null;
 if(email||/^mailto:/i.test(value)||/^[^:/@]+@[^/@]+$/.test(value)){
  const mail=value.replace(/^mailto:/i,'');
  return /^[^@?#:]+@[^@?#:]+\.[^@?#:]+$/.test(mail)?{url:'mailto:'+mail,type:'email',title:'Email',host:mail}:null;
 }
 try{
  const u=new URL(/^https?:\/\//i.test(value)?value:'https://'+value);
  if(!u.hostname.split('.').every(part=>/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(part))||!u.hostname.includes('.')||u.username||u.password||!/^https?:$/.test(u.protocol)||/^[^/]+:(?!\d+($|\/))/.test(value)&&!/^https?:\/\//i.test(value))return null;
  const host=u.hostname.replace(/^www\./,'');
  const provider=Object.keys(hosts).find(x=>host===x||host.endsWith('.'+x));
  const key=hosts[provider], type=Object.hasOwn(platforms,key)?key:'website';
  return {url:u.href,host,title:platforms[key]||key||host,type};
 }catch{return null}
};
const cover=x=>typeof x==='string'&&/^data:image\/(?:png|jpeg|webp|gif);base64,[a-zA-Z0-9+/=]+$/.test(x)?x:'';
const archived=x=>x.psArchived===true&&x.hide;
const phase=x=>archived(x)?'Archived':x.hide?'Hidden':!address(x.url,x.type==='email')?'Check URL':
 x.from&&Date.now()<new Date(x.from).getTime()?'Scheduled':x.to&&Date.now()>=new Date(x.to).getTime()?'Expired':'Visible';
const label=x=>x.label||address(x.url)?.title||'Untitled link';
const newId=()=>{let id;do{id=crypto.getRandomValues(new Uint32Array(1))[0]}while(!id||rows.some(x=>x.id===id));return id};
const store=()=>PaperStishProject.open('editor');
const originalPage=publicPage;
let rows=[],active=null,wasChanged=false,archive=false,app=null,lastStatus='',writing=false,editing=null,stats=null,publication,drag=null,timer,flashTimer;
const current=()=>app?.isConnected&&section==='links'&&linkCategory==='links'&&screenMode==='editor';
const byId=id=>rows.find(x=>x.id===id);
const find=s=>app?.querySelector(s);
const viewRows=()=>rows.map(x=>editing?.id===x.id?editing:x);
const image=x=>cover(x.thumb)||cover(x.icon);
const art=x=>'<span class="lm-art" aria-hidden="true">'+(image(x)?'<img src="'+image(x)+'" alt="">':pic(({youtube:'youtube',instagram:'instagram',spotify:'spotify',x:'twitter',email:'mail'})[x.type]||'link'))+'</span>';
const previewPage=(s,scope,links)=>{
 const map=new Map(links.map(x=>[x.id,x]));
 const shown=[];
 const normalized={...s,links:s.links.flatMap(d=>{
  const x=map.get(d._psId);
  if(!x){if(d.on&&safeUrl(d.url)!=='#')shown.push(null);return [d]}
  if(phase(x)!=='Visible')return [];
  const target=address(x.url,x.type==='email');
  shown.push([x,target.url]);
  return [{...d,on:true,title:label(x),url:target.url.startsWith('mailto:')?location.origin:target.url}];
 })};
 const template=document.createElement('template');
 template.innerHTML=originalPage(normalized,scope);
 template.content.querySelectorAll('.public-links .public-link').forEach((a,i)=>{
  const pair=shown[i];if(!pair)return;
  const [x,url]=pair;a.href=url;
  if(x.feat)a.classList.add('ps-featured');
  if(image(x)){
   const img=document.createElement('img');img.className='ps-cover';img.alt='';img.src=image(x);
   a.querySelector('svg')?.remove();a.prepend(img);
  }
 });
 return template.innerHTML;
};
publicPage=function(s,scope){
 const live=store();
 if(live.revision!==projectRevision||JSON.stringify(s.links)!==JSON.stringify(savedDashboard.links))return originalPage(s,scope);
 return previewPage(s,scope,live.state.links);
};
function preview(){
 const el=find('.lm-preview .phone');
 if(!el)return;
 const scroll=el.querySelector('.public')?.scrollTop||0;
 el.innerHTML=previewPage(draft,'ps-links-preview',viewRows());
 const page=el.querySelector('.public');if(page)page.scrollTop=scroll;
}
function message(text){
 const el=find('.lm-msg');if(el)el.textContent=text;
}
function updateStatus(text){
 if(text!==undefined)lastStatus=text;
 const el=find('[data-lm-status]');if(!el)return;
 el.textContent=lastStatus;
 const sub=find('[data-lm-sub]');
 sub.textContent=!window.PaperStishCloud?'Saved on this device':publication===undefined?'Publish to update your public page':
  !publication?'Private until you publish':publication.revision===projectRevision?'Published at /'+publication.username:'Earlier version live at /'+publication.username;
}
function flash(text){
 clearTimeout(flashTimer);updateStatus(text);
 flashTimer=setTimeout(()=>{if(!writing&&!wasChanged)updateStatus('Draft saved')},2500);
}
async function save(next,notice='Draft saved',options={}){
 if(writing)return false;
 const record=store();
 if(dashboardDirty()||record.revision!==projectRevision||JSON.stringify(draft)!==JSON.stringify(state)){
  updateStatus('Not saved');
  message('Your draft changed. Reload before saving to protect your other edits.');return false;
 }
 writing=dashboardSaving=true;
 updateStatus('Saving…');message('');
 const root=app,focus=options.keepOpen&&root.contains(document.activeElement)?document.activeElement:null;
 const pos=focus?.selectionStart,end=focus?.selectionEnd;
 root.inert=true;
 try{
  const saved=await PaperStishProject.save('editor',{...record.state,links:clone(next)},projectRevision);
  if(saved.recovered){writing=wasChanged=false;location.reload();return false}
  const dashboard=PaperStishProject.open('dashboard');
  state=dashboard.state;savedDashboard=clone(state);projectRevision=dashboard.revision;
  history.length=0;future.length=0;
  rows=clone(saved.state.links);draft=clone(state);
  render();
  wasChanged=false;
  if(options.keepOpen){editing=clone(byId(active))}
  else{active=null;editing=null}
  if(options.added){const input=find('[name="newlink"]');if(input)input.value=''}
  if(!options.keepOpen)paint();
  else{refreshCard(active);preview()}
  clearMessages();flash(notice);
  return true;
 }catch(error){
  updateStatus('Not saved');
  const problem=error.message||'Save failed. Try again.';
  if(find('.lm-error'))find('.lm-error').textContent=problem;
  else message(problem);
  return false;
 }finally{
  writing=dashboardSaving=false;root.inert=false;
  if(focus?.isConnected&&current()){
   focus.focus({preventScroll:true});
   if(pos!=null)focus.setSelectionRange(pos,end);
  }
 }
}
function counts(x){
 const value=stats?.get('link:'+x.id);
 return stats?Number(value||0).toLocaleString()+' click'+(value===1?'':'s')+' · 30d':'';
}
function meta(x){
 const c=counts(x);
 return (c?pic('count')+esc(c)+' · ':'')+esc(phase(x))+(x.feat?' · Featured':'');
}
const tool=(k,text,disabled=false)=>'<button type="button" data-lm="'+k+'" aria-label="'+text+'" title="'+text+'" '+(disabled?'disabled':'')+'>'+pic(k)+'</button>';
function card(x,index,size){
 const id=x.id,editingNow=id===active;
 const url=address(x.url,x.type==='email')?.url;
 const trash=archived(x);
 return '<article class="lm-card" data-row="'+id+'"><div class="lm-line lm-main">'+
 (trash?'':'<button class="lm-drag" data-lm="drag" aria-label="Drag to reorder or use arrow keys">'+pic('drag')+'</button>')+
 '<button class="lm-edit" data-lm="edit" '+(trash?'disabled':'data-ref-link="'+index+'"')+' aria-expanded="'+editingNow+'">'+art(x)+
 '<span class="lm-copy"><strong>'+esc(label(x))+'</strong><small>'+esc(x.url?.replace(/^(https?:\/\/|mailto:)/i,'')||'Missing URL')+'</small></span></button>'+
 (trash?'<button data-lm="restore">Restore</button>':'<button class="lm-toggle" role="switch" aria-checked="'+!x.hide+'" aria-label="Show '+esc(label(x))+'" data-lm="toggle"></button>')+
 '</div><div class="lm-line lm-tools"><span class="lm-meta">'+meta(x)+'</span>'+
 (trash?'<button data-lm="delete">Delete forever</button>':
 (url?'<a href="'+esc(url)+'" target="_blank" rel="noopener noreferrer" title="Open link" aria-label="Open link">'+pic('out')+'</a>':'')+
 tool('edit','Edit link')+tool('copy','Duplicate link')+(size>1?tool('up','Move up',!index)+tool('down','Move down',index===size-1):'')+tool('archive','Archive link'))+
 '</div>'+(editingNow?form(editing):'')+'</article>';
}
function form(x){
 const type=x.type||'custom';
 const options=Object.entries({...platforms,custom:'Link'});
 if(!options.some(([k])=>k===type))options.push([type,'Original']);
 return '<form class="lm-form" novalidate><label>Title<input id="refLabel" name="label" value="'+esc(x.label)+'" maxlength="160" placeholder="Link title"></label>'+
 '<label>URL<input id="refUrl" name="url" inputmode="url" autocapitalize="off" autocomplete="off" spellcheck="false" value="'+esc(x.url)+'"></label>'+
 '<div class="lm-pair"><label>Icon<select name="type">'+options.map(([k,l])=>'<option value="'+esc(k)+'" '+(k===type?'selected':'')+'>'+l+'</option>').join('')+'</select></label>'+
 '<label>Layout<select name="feat"><option value="classic">Classic</option><option value="featured" '+(x.feat?'selected':'')+'>Featured</option></select></label></div>'+
 '<div class="lm-line lm-actions"><input type="file" accept="image/jpeg,image/webp,image/png" hidden name="file"><button type="button" class="lm-soft" data-lm="upload">'+pic('image')+' Thumbnail</button><button type="button" data-lm="remove" '+(x.thumb?'':'hidden')+'>Remove</button></div>'+
 '<details '+(x.from||x.to?'open':'')+'><summary>Schedule</summary><div class="lm-pair"><label>Show from<input type="datetime-local" name="from" value="'+esc(x.from)+'"></label><label>Hide after<input type="datetime-local" name="to" value="'+esc(x.to)+'"></label></div>'+
 '<div class="lm-hint">Times use '+esc(Intl.DateTimeFormat().resolvedOptions().timeZone)+'. Publish changes to activate the schedule.</div></details>'+
 '<span class="lm-error" role="alert"></span><div class="lm-line lm-between"><button type="button" data-lm="done">Close</button><button class="lm-dark" data-ref="save-detail" data-lm="save" type="submit">Done</button></div></form>';
}
function paint(){
 if(!app?.isConnected)return;
 const list=rows.filter(x=>archived(x)===archive);
 const archivedCount=rows.filter(archived).length;
 find('.lm-labels').innerHTML='<span>'+(archive?'Archived':'Links')+' ('+list.length+')</span><button data-lm="archive-tab">'+(archive?'Back to links':pic('archive')+' Archive ('+archivedCount+')')+'</button>';
 find('.lm-list').innerHTML=list.length?list.map((x,i)=>card(x,i,list.length)).join(''):
 '<div class="lm-blank">'+pic(archive?'archive':'link')+'<strong>'+(archive?'No archived links':'Add your first link')+'</strong><p>'+(archive?'Links you archive will appear here.':'Paste a website, video or social profile above. You can edit its title and image after adding it.')+'</p></div>';
 find('.lm-compose').hidden=archive;
 preview();updateStatus();
}
function refreshCard(id){
 const el=find('[data-row="'+id+'"]');
 const x=editing?.id===id?editing:byId(id);
 if(!el||!x)return;
 el.querySelector('.lm-meta').innerHTML=meta(x);
 el.querySelector('strong').textContent=label(x);
 el.querySelector('small').textContent=(x.url||'').replace(/^(https?:\/\/|mailto:)/i,'');
 el.querySelector('.lm-art').outerHTML=art(x);
 const anchor=el.querySelector('a');
 if(anchor){const u=address(x.url,x.type==='email');anchor.hidden=!u;if(u)anchor.href=u.url}
}
function valid(){
 const u=address(editing.url,editing.type==='email');
 if(!u)return 'Enter a valid website or email address.';
 if(!editing.label?.trim())return 'Add a title for this link.';
 if(editing.from&&editing.to&&editing.from>=editing.to)return 'The end must be after the start.';
 return '';
}
async function finish(keepOpen=false){
 clearTimeout(timer);
 if(writing)return false;
 if(!editing)return true;
 if(!wasChanged){
  if(!keepOpen){editing=null;active=null;paint()}
  return true;
 }
 const error=valid();
 find('.lm-error').textContent=error;
 if(error){updateStatus('Check your changes');return false}
 const clean={...editing,label:editing.label.trim(),url:address(editing.url,editing.type==='email').url};
 return save(rows.map(x=>x.id===active?clean:x),'Draft saved',{keepOpen});
}
function changed(){
 wasChanged=true;updateStatus('Editing draft');
 find('.lm-error').textContent='';
 refreshCard(active);preview();
 clearTimeout(timer);
 timer=setTimeout(()=>{if(current()&&wasChanged&&!writing)void finish(true)},950);
}
async function add(input){
 const item=address(input.value);
 if(!item){message('Paste a website such as example.com or an email address.');input.focus();return}
 if(!await finish())return;
 const id=newId();
 const x={id,type:item.type,label:item.title,url:item.url,hide:false};
 const target=metadataTarget(item);
 if(target){
  const root=app;updateStatus('Finding link details…');root.inert=true;writing=true;
  try{
   const r=await fetch('/api/link-info?'+new URLSearchParams(target),{signal:AbortSignal.timeout(3500),credentials:'omit',redirect:'error'});
   if(r.ok){
    const data=await r.json();
    if(typeof data.title==='string'&&data.title.trim())x.label=data.title.trim().slice(0,160);
    if(cover(data.thumb))x.thumb=data.thumb;
   }
  }catch{/* Provider offline. The editable platform label is still useful. */}
  finally{root.inert=false;writing=false}
  if(root!==app||!current())return;
 }
 if(await save([...rows,x],'Link added to draft',{added:true})){
  const title=find('[data-row="'+id+'"] .lm-edit');
  title?.focus({preventScroll:true});title?.scrollIntoView({block:'nearest'});
 }
}
function metadataTarget(item){
 if(!window.paperStishConfig?.cleanRoutes||item.type==='email')return null;
 const u=new URL(item.url),p=u.pathname.split('/').filter(Boolean);
 if(item.type==='youtube'){
  const id=item.host==='youtu.be'?p[0]:u.searchParams.get('v')||(['shorts','embed','live'].includes(p[0])?p[1]:'');
  if(/^[\w-]{11}$/.test(id||''))return {provider:'youtube',id};
 }
 if(item.type==='spotify'&&/^(track|album|playlist|episode|show|artist)$/.test(p[0])&&/^[a-zA-Z0-9]{22}$/.test(p[1]))return {provider:'spotify',kind:p[0],id:p[1]};
 if(item.host==='vimeo.com'&&/^\d{5,14}$/.test(p[0]))return {provider:'vimeo',id:p[0]};
 return null;
}
async function upload(file){
 if(!file)return;
 clearTimeout(timer);
 const root=app;
 writing=true;root.inert=true;
 try{
  if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>10*1024*1024)throw Error();
  const bitmap=await createImageBitmap(file);
  const canvas=document.createElement('canvas'),scale=Math.min(1,850/Math.max(bitmap.width,bitmap.height));
  canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
  canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close();
  editing.thumb=canvas.toDataURL('image/webp',.87);
  find('[data-lm="remove"]').hidden=false;
  changed();
 }catch{find('.lm-error').textContent='Choose a JPG, PNG or WebP image up to 10 MB.'}
 finally{writing=false;root.inert=false}
}
async function move(id,to){
 if(!await finish())return;
 const a=rows.findIndex(x=>x.id===id),b=rows.findIndex(x=>x.id===to);
 if(a<0||b<0||a===b)return;
 const next=rows.slice();next.splice(b,0,...next.splice(a,1));
 if(await save(next,'Order saved'))find('[data-row="'+id+'"] .lm-drag')?.focus({preventScroll:true});
}
async function action(key,id){
 if(writing)return;
 if(key==='drag')return;
 if(key==='upload'){find('[name=file]').click();return}
 if(key==='remove'){editing.thumb='';find('[data-lm=remove]').hidden=true;changed();return}
 if(key==='save'||key==='done'){
  if(!await finish()&&key==='done'&&confirm('Discard your unsaved changes to this link?')){
   clearTimeout(timer);editing=null;active=null;wasChanged=false;paint();updateStatus('Draft unchanged');
  }
  return;
 }
 const prev=active;
 if(!await finish())return;
 if(key==='preview'){showPreview(draft);return}
 if(key==='publish'){
  if(window.PaperStishCloud?.publication){
   if(!state.username?.trim()){
    message('Set a username in the visual editor before publishing.');
    if(!confirm('Open the visual editor to set your username?'))return;
    location.href=window.paperStishConfig?.cleanRoutes?'/home/editor':'profile-editor.html';return;
   }
   location.href=window.paperStishConfig?.cleanRoutes?'/home/editor?publish=1':'profile-editor.html?publish=1';
  }else location.href=new URL('profile-editor.html',document.baseURI).href;
  return;
 }
 if(key==='archive-tab'){archive=!archive;paint();return}
 const x=byId(id);if(!x)return;
 const next=clone(rows),item=next.find(r=>r.id===id);
 switch(key){
 case 'edit':
  if(prev===id)return;
  active=id;editing=clone(x);paint();
  find('#refLabel').focus({preventScroll:true});find('.lm-form').scrollIntoView({block:'nearest'});break;
 case 'toggle':
  if(x.hide&&!address(x.url,x.type==='email')){message('Edit this link and add a valid URL before showing it.');return}
  item.hide=!item.hide;await save(next,item.hide?'Hidden in draft':'Visible in draft');break;
 case 'copy':
  next.splice(next.indexOf(item)+1,0,{...item,id:newId(),label:label(item)+' (copy)',hide:true});
  await save(next,'Duplicated as a hidden link');break;
 case 'archive':item.psArchived=true;item.hide=true;await save(next,'Moved to archive');break;
 case 'restore':delete item.psArchived;item.hide=true;await save(next,'Restored as a hidden link');break;
 case 'delete':
  if(confirm('Permanently delete “'+label(x)+'” from your draft?'))await save(next.filter(row=>row.id!==id),'Deleted from draft');
  break;
 case 'up':case 'down':{
  const visible=rows.filter(r=>!archived(r)),to=visible[visible.indexOf(x)+(key==='up'?-1:1)];
  if(to)await move(id,to.id);
  break;
 }
 }
}
function bind(root){
 root.addEventListener('submit',e=>{
  e.preventDefault();
  if(!writing)void (e.target.matches('.lm-compose')?add(e.target.elements.newlink):finish());
 });
 root.addEventListener('input',e=>{
  const t=e.target;
  if(t.name==='newlink'){message('');return}
  if(!editing||!t.closest('.lm-form')||!['label','url','feat','type','from','to'].includes(t.name))return;
  if(t.name==='url'&&!editing.icon&&!editing.ie&&!editing.ik){
   const before=address(editing.url),after=address(t.value);
   if(after&&(!before||before.type===editing.type||editing.type==='email')&&after.type!==editing.type){
    editing.type=after.type;find('[name=type]').value=after.type;
   }
  }
  if(t.name==='type'){
   editing.icon='';editing.ie='';editing.ik=t.value==='custom'?'link':'';
  }
  editing[t.name]=t.name==='feat'?t.value==='featured':t.value;
  changed();
 });
 root.addEventListener('change',e=>{if(e.target.name==='file')void upload(e.target.files[0])});
 root.addEventListener('keydown',e=>{
  if(e.target.matches('.lm-drag')&&['ArrowUp','ArrowDown'].includes(e.key)){
   e.preventDefault();e.stopPropagation();void action(e.key==='ArrowUp'?'up':'down',Number(e.target.closest('[data-row]').dataset.row));
  }
 });
 root.addEventListener('pointerdown',e=>{
  const handle=e.target.closest('.lm-drag');if(!handle||writing||editing||e.button!==0)return;
  handle.setPointerCapture(e.pointerId);
  drag={handle,card:handle.closest('[data-row]'),y:e.clientY,over:null};
 });
 root.addEventListener('pointermove',e=>{
  if(!drag||!drag.handle.hasPointerCapture(e.pointerId)||Math.abs(e.clientY-drag.y)<6)return;
  drag.card.classList.add('lm-moving');
  drag.over?.classList.remove('lm-target');
  drag.over=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-row]');
  if(drag.over!==drag.card)drag.over?.classList.add('lm-target');
  if(e.clientY<65||e.clientY>innerHeight-65)window.scrollBy(0,e.clientY<65?-14:14);
 });
 function release(e){
  if(!drag)return;
  drag.card.classList.remove('lm-moving');drag.over?.classList.remove('lm-target');
  const {card,over}=drag;drag=null;
  if(e.type==='pointerup'&&over&&over!==card)void move(Number(card.dataset.row),Number(over.dataset.row));
 }
 root.addEventListener('pointerup',release);root.addEventListener('pointercancel',release);
}
function mount(){
 clearTimeout(timer);clearTimeout(flashTimer);
 rows=store().state.links;
 active=editing=drag=null;archive=wasChanged=false;
 stats=null;publication=undefined;
 refHeading('Links','link');
 $('#editor').dataset.reference='linkmanager';
 $('#editor').querySelector('.pf-done')?.remove();
 $('#panelBody').innerHTML=refTabs([['Links','','links'],['Gallery','image','gallery'],['Media','play','media'],['More','layers','more']],'Links','link-tab')+
 '<section class="lm"><div class="lm-line lm-top lm-between"><div><strong role="status" data-lm-status></strong><small data-lm-sub></small></div>'+
 '<div class="lm-line"><button data-lm="preview" class="lm-soft">'+pic('eye')+' Preview</button><button data-lm="publish" class="lm-dark">'+
 (window.PaperStishCloud?.publication?'Publish changes':'Open editor')+'</button></div></div>'+
 '<div class="lm-grid"><div><form novalidate class="lm-line lm-compose">'+pic('link')+
 '<input name="newlink" aria-label="Link address" autocomplete="off" autocapitalize="none" spellcheck="false" inputmode="url" placeholder="Paste a URL" maxlength="4096">'+
 '<button class="lm-dark" type="submit">'+pic('plus')+' Add link</button></form>'+
 '<div role="alert" class="lm-msg"></div><div class="lm-line lm-between lm-labels"></div><div class="lm-list"></div></div>'+
 '<aside class="lm-preview"><div class="phone"></div><p class="lm-hint">Draft preview</p></aside></div></section>';
 app=$('#panelBody .lm');
 const root=app;
 bind(root);
 lastStatus=projectRevision?'Draft saved':'Private draft';paint();
 const cloud=window.PaperStishCloud;
 if(cloud?.analytics)Promise.resolve().then(()=>cloud.analytics(30)).then(data=>{
  if(app!==root||!Array.isArray(data?.links))return;
  stats=new Map(data.links.map(row=>[row.key,Number(row.count)||0]));
  for(const el of root.querySelectorAll('[data-row]')){
   const x=byId(Number(el.dataset.row));if(x)el.querySelector('.lm-meta').innerHTML=meta(x);
  }
 }).catch(()=>{});
 if(cloud?.publication)Promise.resolve().then(()=>cloud.publication.status()).then(x=>{
  if(app!==root)return;
  publication=x||null;updateStatus();
 }).catch(()=>{if(app===root)find('[data-lm-sub]').textContent='Could not check publication status.'});
}
// Other dashboard forms must not revalidate existing editor rows as HTTP-only links.
// Preserve validation for newly added or changed dashboard links.
const previousValidate=validate;
validate=function(){
 if(!draft?.links)return previousValidate();
 const original=draft.links;
 const existing=new Map(savedDashboard.links.map(x=>[x._psId,x]));
 try{
  draft.links=original.filter(x=>{
   const old=existing.get(x._psId);
   return !old||old.title!==x.title||old.url!==x.url||old.on!==x.on;
  });
  return previousValidate();
 }finally{draft.links=original}
};
const previousOpen=openPanel;
openPanel=function(k){
 if(k==='links')linkCategory='links';
 return previousOpen(k);
};
const previousRender=renderPanel;
renderPanel=function(){
 if(section==='links'&&linkCategory==='links'&&!detail)return mount();
 return previousRender();
};
// Capture these controls before the legacy Links and detail-form handlers.
window.addEventListener('click',event=>{
 if(!current()){
  if(section==='links'&&screenMode==='editor'&&event.target.closest('[data-link-tab="links"]')&&JSON.stringify(draft)!==JSON.stringify(state)){
   event.preventDefault();event.stopImmediatePropagation();
   if(!writing)void refSave().then(ok=>{if(ok){linkCategory='links';detail=null;renderPanel()}});
  }
  return;
 }
 const b=event.target.closest('button');if(!b)return;
 if(app.contains(b)){
  if(!b.dataset.lm)return;
  event.preventDefault();event.stopImmediatePropagation();
  void action(b.dataset.lm,Number(b.closest('[data-row]')?.dataset.row));return;
 }
 if(writing){event.preventDefault();event.stopImmediatePropagation();return}
 if(!wasChanged)return;
 event.preventDefault();event.stopImmediatePropagation();
 void finish().then(ok=>{if(ok&&b.isConnected)b.click()});
},true);
window.addEventListener('popstate',e=>{
 if(!window.paperStishConfig?.cleanRoutes||!current()||(!writing&&!wasChanged))return;
 e.stopImmediatePropagation();
 const route=location.pathname;
 window.history.pushState(null,'',dashboardRoute());
 if(!writing)void finish().then(ok=>{if(ok&&route!==location.pathname)window.history.back()});
},true);
window.addEventListener('beforeunload',e=>{
 if(writing||wasChanged){e.preventDefault();e.returnValue=''}
});
render();
})();
