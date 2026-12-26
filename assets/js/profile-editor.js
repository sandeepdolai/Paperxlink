function accountKey(key){if(!window.PaperStishCloud)return key;const id=PaperStishCloud.profileId;return window.paperStishConfig.url+':'+PaperStishCloud.owner+':'+(id&&['pe-clicks','pe-versions'].includes(key)?id+':':'')+key}

(()=>{
const KEY='profile-editor-v2',$=id=>document.getElementById(id);
const FONTS=[["Sans","Montserrat,'Segoe UI',system-ui,sans-serif"],["Serif","Georgia,'Times New Roman',serif"],["Rounded","'Trebuchet MS','Segoe UI',sans-serif"],["Mono","ui-monospace,Menlo,Consolas,monospace"],["Bold","'Arial Black',Impact,sans-serif"],["Custom","'UserFont',sans-serif"],...(globalThis.PaperStishFonts?.catalog||[]).map(f=>[f.name,f.css])];
const SOLID=['#000000','#ffffff','#f2f0ea','#1f3d2b','#0f2a4a','#4a1d3d','#ffcf5c','#ff5d73'];
const GRAD=[['#2a2a2e','#000000'],['#0f4c5c','#5fb0b7'],['#ff7e5f','#7b2ff7'],['#1f3d2b','#0b1d12'],['#efe6ff','#d6c8ff'],['#f9d423','#ff4e50'],['#0f2027','#2c5364'],['#ee9ca7','#ffdde1']];
const COLS=['#ffffff','#000000','#f5c542','#ff5d73','#5b3df5','#2dd4bf','#22c55e','#94a3b8'];
const THEMES=[
 {id:'rose',n:'Rose',wall:{type:'gradient',a:'#ffe3ec',b:'#ffc2d6'},font:1,btnStyle:'solid',shape:'999px',btn:'#8c1d40',bt:'#ffffff',pt:'#5a1228',layout:'avatar'},
 {id:'sage',n:'Sage',wall:{type:'solid',a:'#dfe7dc'},font:1,btnStyle:'outline',shape:'26px',btn:'#3d5a40',bt:'#3d5a40',pt:'#2c3f2e',layout:'avatar'},
 {id:'peach',n:'Peach',wall:{type:'gradient',a:'#ffd8b8',b:'#ffb3a0'},font:2,btnStyle:'solid',shape:'26px',btn:'#ffffff',bt:'#7a2e1a',pt:'#5b1f10',layout:'large'},
 {id:'mint',n:'Mint',wall:{type:'gradient',a:'#c9f2e3',b:'#7fd8c4'},font:0,btnStyle:'glass',shape:'26px',btn:'#0b4d40',bt:'#0b4d40',pt:'#07372d',layout:'avatar'},
 {id:'slate',n:'Slate',wall:{type:'gradient',a:'#2b3340',b:'#141a22'},font:0,btnStyle:'glass',shape:'26px',btn:'#cfd8e6',bt:'#141a22',pt:'#e8eef7',layout:'avatar'},
 {id:'mono',n:'Mono',wall:{type:'solid',a:'#ffffff'},font:3,btnStyle:'outline',shape:'8px',btn:'#111111',bt:'#111111',pt:'#111111',layout:'avatar'},
 {id:'sand',n:'Sand',wall:{type:'solid',a:'#efe6d6'},font:1,btnStyle:'outline',shape:'999px',btn:'#6b4f2a',bt:'#ffffff',pt:'#4a3519',layout:'avatar'},
 {id:'cloud',n:'Cloud',wall:{type:'gradient',a:'#e6f3ff',b:'#bcdcff'},font:2,btnStyle:'glass',shape:'999px',btn:'#1a4a7a',bt:'#1a4a7a',pt:'#12385e',layout:'large'},
 {id:'lemon',n:'Lemon',wall:{type:'solid',a:'#ffe94d'},font:4,btnStyle:'solid',shape:'8px',btn:'#111111',bt:'#ffe94d',pt:'#111111',layout:'avatar'},
 {id:'cocoa',n:'Cocoa',wall:{type:'gradient',a:'#3b2417',b:'#1f120b'},font:1,btnStyle:'solid',shape:'26px',btn:'#f2e2cc',bt:'#3b2417',pt:'#f5e9d8',layout:'avatar'},
 {id:'ice',n:'Ice',wall:{type:'gradient',a:'#ffffff',b:'#d6ecff'},font:0,btnStyle:'outline',shape:'26px',btn:'#2a7ab8',bt:'#2a7ab8',pt:'#123a5c',layout:'avatar'},
 {id:'ruby',n:'Ruby',wall:{type:'gradient',a:'#7a0e22',b:'#2a0610'},font:0,btnStyle:'glass',shape:'26px',btn:'#ffffff',bt:'#7a0e22',pt:'#ffe9ee',layout:'avatar'},
 {id:'neon',n:'Neon',cur:true,fx:'glow',wall:{type:'gradient',a:'#0a0a24',b:'#2a0a4a',dir:'radial'},font:0,btnStyle:'glass',shape:'999px',btn:'#ff2bd6',bt:'#ffffff',pt:'#eaffff',layout:'avatar'},
 {id:'aurora',n:'Aurora',cur:true,wall:{type:'blur',a:'#0f766e',b:'#7c3aed'},font:0,btnStyle:'glass',shape:'26px',btn:'#ffffff',bt:'#111111',pt:'#ffffff',layout:'large'},
 {id:'retro',n:'Retro',cur:true,wall:{type:'pattern',pat:'dots',a:'#f2c879'},font:4,btnStyle:'solid',shape:'8px',btn:'#e4572e',bt:'#ffffff',pt:'#2b1b0e',layout:'avatar'},
 {id:'candy',n:'Candy',cur:true,wall:{type:'pattern',pat:'grid',a:'#ffa6d2'},font:2,btnStyle:'solid',shape:'999px',btn:'#ffffff',bt:'#d6247f',pt:'#ffffff',layout:'avatar'},
 {id:'ink',n:'Ink',cur:true,wall:{type:'gradient',a:'#0a1020',b:'#04060d'},font:1,btnStyle:'outline',shape:'8px',btn:'#d4af37',bt:'#d4af37',pt:'#f3e6c0',layout:'large'},
 {id:'sunrise',n:'Sunrise',cur:true,wall:{type:'gradient',a:'#ff9a3c',b:'#ffd86b'},font:2,btnStyle:'solid',shape:'999px',btn:'#ffffff',bt:'#7a3a00',pt:'#4a2200',layout:'avatar'},
 {id:'berry',n:'Berry',cur:true,wall:{type:'gradient',a:'#4a0f5c',b:'#c2186b'},font:0,btnStyle:'glass',shape:'26px',btn:'#ffffff',bt:'#4a0f5c',pt:'#ffffff',layout:'large'},
 {id:'terminal',n:'Terminal',cur:true,wall:{type:'solid',a:'#050805'},font:3,btnStyle:'outline',shape:'8px',btn:'#35ff6a',bt:'#35ff6a',pt:'#35ff6a',layout:'avatar'},
 {id:'glacier',n:'Glacier',cur:true,wall:{type:'blur',a:'#a5d8ff',b:'#e0c3fc'},font:0,btnStyle:'glass',shape:'26px',btn:'#1d3557',bt:'#1d3557',pt:'#14213d',layout:'avatar'},
 {id:'dusk',n:'Dusk',cur:true,wall:{type:'gradient',a:'#1e1b4b',b:'#be5a83'},font:0,btnStyle:'glass',shape:'999px',btn:'#ffffff',bt:'#1e1b4b',pt:'#ffffff',layout:'avatar'},
 
 {id:'midnight',n:'Midnight',wall:{type:'gradient',a:'#2a2a2e',b:'#000000'},font:0,btnStyle:'glass',shape:'26px',btn:'#ffffff',bt:'#000000',pt:'#ffffff',layout:'hero'},
 {id:'paper',n:'Paper',wall:{type:'solid',a:'#f2f0ea'},font:1,btnStyle:'solid',shape:'999px',btn:'#111111',bt:'#ffffff',pt:'#111111',layout:'avatar'},
 {id:'ocean',n:'Ocean',wall:{type:'gradient',a:'#0f4c5c',b:'#5fb0b7'},font:2,btnStyle:'glass',shape:'26px',btn:'#ffffff',bt:'#0f4c5c',pt:'#ffffff',layout:'large'},
 {id:'sunset',n:'Sunset',wall:{type:'gradient',a:'#ff7e5f',b:'#7b2ff7'},font:0,btnStyle:'solid',shape:'999px',btn:'#ffffff',bt:'#2a1450',pt:'#ffffff',layout:'avatar'},
 {id:'forest',n:'Forest',wall:{type:'gradient',a:'#1f3d2b',b:'#0b1d12'},font:1,btnStyle:'outline',shape:'8px',btn:'#d9f2c2',bt:'#12301d',pt:'#e8f7d8',layout:'large'},
 {id:'agate',n:'Agate',cur:true,wall:{type:'gradient',a:'#0b6b66',b:'#2a9d8f'},font:0,btnStyle:'solid',shape:'999px',btn:'#aaff00',bt:'#0b2a28',pt:'#b6ff2e',layout:'avatar'},
 {id:'air',n:'Air',cur:true,wall:{type:'solid',a:'#eceef2'},font:0,btnStyle:'solid',shape:'26px',btn:'#ffffff',bt:'#111111',pt:'#111111',layout:'avatar'},
 {id:'astrid',n:'Astrid',cur:true,wall:{type:'gradient',a:'#1a1d23',b:'#07080a'},font:0,btnStyle:'glass',shape:'26px',btn:'#ffffff',bt:'#000000',pt:'#ffffff',layout:'large'},
 {id:'violet',n:'Violet',cur:true,wall:{type:'solid',a:'#7b2ff7'},font:2,btnStyle:'solid',shape:'999px',btn:'#ffffff',bt:'#4a1aa8',pt:'#ffffff',layout:'avatar'},
 {id:'lilac',n:'Lilac',wall:{type:'gradient',a:'#efe6ff',b:'#d6c8ff'},font:2,btnStyle:'solid',shape:'26px',btn:'#5b3df5',bt:'#ffffff',pt:'#20134d',layout:'avatar'}];
let S=PaperStishProject.defaults('editor');
let projectRevision=0;try{const p=PaperStishProject.open('editor');S=p.state;projectRevision=p.revision}catch(error){console.error(error)}
S=Object.assign({tc:'',altFont:false,tfont:1,titleStyle:'text',logo:'',hideFooter:false,fine:{},listLayout:'list',cfont:'',soc:{},socOn:true,socStyle:'both',el:{},blocks:[],css:'',cssOn:true,tr:{},canvas:{on:false},banner:{on:false,text:'',bg:'#ffd9b0',fg:'#2d1106'},set:{slug:'',title:'',desc:'',domain:'',noindex:false}},S);
S.anim=S.anim||'fade';S.fx=S.fx||'none';let playIn=true;
const save=()=>queue();
// Keep one copy of each original for all undo steps, even when its style
// or image is shared between many links. These tokens never leave this tab.
const iconHistory=new Map(),iconOriginals=new Map();
function historyField(key,value){
 if((key!=='icon'&&key!=='iconBackground')||typeof value!=='string'||!value.startsWith('data:image/'))return value;
 if(!iconHistory.has(value)){
  const id='local-icon:'+crypto.randomUUID();
  iconHistory.set(value,id);iconOriginals.set(id,value);
 }
 return iconHistory.get(value);
}
function historyValue(key,value){
 return key==='icon'||key==='iconBackground'?iconOriginals.get(value)??value:value;
}
const snap=()=>JSON.stringify(S,historyField);
let hist=[snap()],hi=0,savedSnap=hist[0],ht;
function draftControl(changed, revision, busy, failed) {
 if (busy) return ['busy','Saving…','Saving draft',true];
 if (failed) return ['failed','Retry','Could not save. Try again.',false];
 if (!changed && revision>0) return ['saved','Saved','Draft saved',true];
 return ['ready','Save',changed?'Unsaved changes':'New draft',false];
}
let saveFailed=false;
function btns(){
 const now=snap(),changed=now!==savedSnap;
 $('undo').disabled=editorSaving || (hi===0 && now===hist[0]);
 $('redo').disabled=editorSaving || hi>=hist.length-1 || now!==hist[hi];
 document.body.classList.toggle('dirty',changed);
 const [status,label,note,disabled]=draftControl(changed,projectRevision,editorSaving,saveFailed && (changed||!projectRevision));
 const saveButton=$('save');
 saveButton.disabled=disabled;
 saveButton.dataset.state=status;
 saveButton.setAttribute('aria-label',status==='ready'?'Save draft':status==='failed'?'Retry saving draft':note);
 saveButton.title=disabled?note:'Save draft';
 if($('saveText').textContent!==label)$('saveText').textContent=label;
 if($('studioStatus').textContent!==note)$('studioStatus').textContent=note;
 const discard=$('sb').querySelector('[data-act="discard"]');
 if(discard)discard.disabled=!changed||editorSaving;
}
function pushHist(){const j=snap();if(j===hist[hi]){btns();return}hist=hist.slice(0,hi+1);hist.push(j);if(hist.length>100)hist.shift();hi=hist.length-1;btns()}
function queue(){clearTimeout(ht);ht=setTimeout(pushHist,450);btns()}
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const A='fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"';
const P={
 instagram:['Instagram','<svg viewBox="0 0 24 24" '+A+'><rect x="2.5" y="2.5" width="19" height="19" rx="5.5"/><circle cx="12" cy="12" r="4.2"/><circle cx="17.5" cy="6.5" r="1.1" fill="currentColor"/></svg>'],
 spotify:['Spotify','<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="12" fill="currentColor"/><g fill="none" stroke="var(--cut)" stroke-linecap="round"><path d="M5.5 8.6c4-1.2 8.6-.8 12.5 1" stroke-width="2.1"/><path d="M6.2 12.6c3.4-.9 7-.6 10 1" stroke-width="1.8"/><path d="M7 16.4c2.7-.6 5.5-.4 8 .8" stroke-width="1.6"/></g></svg>'],
 youtube:['YouTube','<svg viewBox="0 0 24 24"><rect x="0.5" y="4" width="23" height="16" rx="5" fill="currentColor"/><path d="M10 8.8l5.5 3.2-5.5 3.2z" fill="var(--cut)"/></svg>'],
 tiktok:['TikTok','<svg viewBox="0 0 24 24" '+A+'><path d="M14 3v11.5a3.5 3.5 0 1 1-3.5-3.5M14 3c.4 2.6 2 4.2 5 4.4"/></svg>'],
 x:['X','<svg viewBox="0 0 24 24" '+A+'><path d="M4 4l16 16M20 4L4 20"/></svg>'],
 website:['Website','<svg viewBox="0 0 24 24" '+A+'><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/></svg>'],
 email:['Email','<svg viewBox="0 0 24 24" '+A+'><rect x="3" y="5" width="18" height="14" rx="3"/><path d="M3.5 7l8.5 6 8.5-6"/></svg>']};
const href=l=>{const u=(l.url||'').trim();if(!u)return '#';if(l.type==='email'&&!/^mailto:/i.test(u))return 'mailto:'+u;return /^(https?:|mailto:)/i.test(u)?u:'https://'+u};
const lighten=h=>{const n=parseInt(h.slice(1),16),f=c=>Math.round(c+(255-c)*.55).toString(16).padStart(2,'0');return '#'+f(n>>16)+f((n>>8)&255)+f(n&255)};
const wallCss=w=>{const a=w.a||'#000000',b=w.b||a;
 if(w.type==='image'&&w.img)return `linear-gradient(rgba(0,0,0,.25),rgba(0,0,0,.25)),url('${w.img}') center/cover`;
 if(w.type==='gradient'){const st=w.c?[a,b,w.c]:[a,b];return w.dir==='radial'?`radial-gradient(circle at 50% 30%,${st.slice().reverse().join(',')})`:`linear-gradient(${w.dir==='angle'?(w.ang!=null?w.ang:160)+'deg':w.dir==='down'?'to bottom':w.dir==='up'?'to top':'160deg'},${st.join(',')})`}
 if(w.type==='blur')return `radial-gradient(circle at 18% 14%,${a} 0,transparent 60%),radial-gradient(circle at 86% 82%,${b} 0,transparent 60%),color-mix(in srgb,${a} 50%,${b})`;
 if(w.type==='pattern')return w.pat==='dots'?`radial-gradient(rgba(255,255,255,.4) 2px,transparent 2.5px) 0 0/24px 24px,${a}`:`linear-gradient(rgba(255,255,255,.3) 1.5px,transparent 1.5px) 0 0/30px 30px,linear-gradient(90deg,rgba(255,255,255,.3) 1.5px,transparent 1.5px) 0 0/30px 30px,${a}`;
 return a};
const NOISE="url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.8' numOctaves='2'/><feColorMatrix values='0 0 0 0 .5 0 0 0 0 .5 0 0 0 0 .5 0 0 0 .3 0'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>\")";
const wallFull=w=>w.noise&&w.type!=='image'?NOISE+','+wallCss(w):wallCss(w);
const fontCss=i=>{if(Number(i)>=6)globalThis.PaperStishFonts?.load(i);return FONTS[i]?.[1]||FONTS[0][1]};
let clicks={},versions=[],countMode=false,openL=null,pendingThumb=null;
try{clicks=JSON.parse(localStorage.getItem(accountKey('pe-clicks'))||'{}')}catch(e){}
try{versions=JSON.parse(localStorage.getItem(accountKey('pe-versions'))||'[]')}catch(e){}
const saveClicks=()=>{try{localStorage.setItem(accountKey('pe-clicks'),JSON.stringify(clicks))}catch(e){}};
function addVersion(name){const c=JSON.parse(snap());delete c.savedIcons;
 for(const item of [...c.links,...(c.socials||[])]){
  if(item.icon?.startsWith('local-icon:'))item.icon='';
  delete item.iconBackground;
 }
 c.stickers=[];c.image='';c.logo='';c.cfont='';if(c.wall)c.wall.img='';c.links.forEach(l=>l.thumb='');(c.blocks||[]).forEach(b=>{b.img='';b.thumb=''});
 versions.unshift({name:name||'Version',t:Date.now(),s:c});versions=versions.slice(0,20);
 for(let n=0;n<8;n++){try{localStorage.setItem(accountKey('pe-versions'),JSON.stringify(versions));return}catch(e){versions.pop()}}}
function restoreVersion(i){const v=versions[i];if(!v)return;const cur=S,n=JSON.parse(JSON.stringify(v.s));n.image=cur.image;n.logo=cur.logo;n.cfont=cur.cfont;n.stickers=cur.stickers||[];n.savedIcons=cur.savedIcons||[];
 for(const kind of ['links','socials'])for(const row of n[kind]||[]){
  const old=cur[kind]?.find(o=>o.id===row.id);
  if(old?.iconBackground)row.iconBackground=old.iconBackground;
  if(old?.icon&&!row.ik&&!row.ie&&!row.psBrand&&!row.iconSticker&&!row.iconAuto)row.icon=old.icon;
 }
 if(n.wall&&n.wall.type==='image')n.wall.img=(cur.wall&&cur.wall.img)||'';n.links.forEach(l=>{const o=cur.links.find(x=>x.id===l.id);l.thumb=o?o.thumb||'':''});(n.blocks||[]).forEach(b=>{const o=(cur.blocks||[]).find(x=>x.id===b.id);if(o){b.img=o.img;b.thumb=o.thumb}});S=n}
async function regFont(){if(!S.cfont)return;try{const ff=new FontFace('UserFont','url('+S.cfont+')');await ff.load();document.fonts.add(ff);renderPage()}catch(e){toast('Could not load that font')}}
const NAMES=['Instagram','TikTok','YouTube','X (Twitter)','Facebook','LinkedIn','Snapchat','Pinterest','Reddit','Twitch','Discord','Telegram','WhatsApp','Threads','Bluesky','Mastodon','Spotify','Apple Music','SoundCloud','Bandcamp','Deezer','Tidal','Amazon Music','YouTube Music','GitHub','GitLab','Dribbble','Behance','Figma','Medium','Substack','Patreon','Ko-fi','Buy Me a Coffee','PayPal','Cash App','Venmo','Shopify','Etsy','Amazon','eBay','Gumroad','Notion','Signal','LINE','WeChat','KakaoTalk','VK','Weibo','Tumblr','Flickr','Vimeo','Kick','Rumble','Goodreads','Letterboxd','Steam','Xbox','PlayStation','Roblox','Strava','Calendly','Zoom','Slack','Product Hunt','Stack Overflow','Quora','Yelp','Airbnb','Website','Email','Phone','Location'];
const CAT=NAMES.map(n=>[n==='X (Twitter)'?'x':n.toLowerCase().replace(/[^a-z0-9]/g,''),n]);
const initials=n=>{const w=String(n).replace(/[^A-Za-z0-9 ]/g,' ').trim().split(/\s+/).filter(Boolean);return (w.length>1?w[0][0]+w[1][0]:(w[0]||'?').slice(0,2)).toUpperCase()};
const mono=n=>`<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10.5" fill="none" stroke="currentColor" stroke-width="2"/><text x="12" y="15.6" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor" font-family="system-ui,sans-serif">${esc(initials(n))}</text></svg>`;
const GEN={phone:'<svg viewBox="0 0 24 24" '+A+'><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A15 15 0 0 1 3 6a2 2 0 0 1 2-2z"/></svg>',location:'<svg viewBox="0 0 24 24" '+A+'><path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/></svg>',custom:'<svg viewBox="0 0 24 24" '+A+'><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/></svg>'};
const iconFor=it=>it.icon?`<img class="simg" src="${it.icon}" alt="">`:(P[it.key]?P[it.key][1]:(GEN[it.key]||mono(it.name||it.key)));
const hrefS=it=>{const u=(it.url||'').trim();if(!u)return '#';if(it.key==='email'&&!/^mailto:/i.test(u))return 'mailto:'+u;if(it.key==='phone'&&!/^tel:/i.test(u))return 'tel:'+u.replace(/\s/g,'');return /^(https?:|mailto:|tel:)/i.test(u)?u:'https://'+u};
const resHtml=q=>{q=(q||'').toLowerCase().trim();const L=CAT.filter(c=>!q||c[1].toLowerCase().includes(q));return (!q||'custom link'.includes(q)?`<button class="pgb" data-act="scustom"><span class="mi">${GEN.custom}</span>Custom link</button>`:'')+L.map(c=>`<button class="pgb" data-act="spick" data-v="${c[0]}"><span class="mi">${iconFor({key:c[0],name:c[1]})}</span>${esc(c[1])}</button>`).join('')||'<p class="sub">No match. Try Custom link.</p>'};
const IC={link:'<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',globe:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',mail:'<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M3.5 7l8.5 6 8.5-6"/>',phone:'<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A15 15 0 0 1 3 6a2 2 0 0 1 2-2z"/>',pin:'<path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>',chat:'<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/>',camera:'<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',image:'<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="1.6"/><path d="M4 18l5-5 4 4 3-3 4 4"/>',video:'<rect x="3" y="6" width="13" height="12" rx="3"/><path d="M16 10l5-3v10l-5-3"/>',play:'<circle cx="12" cy="12" r="9"/><path d="M10 8.5l6 3.5-6 3.5z"/>',music:'<path d="M9 18V6l11-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>',headphones:'<path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect x="3" y="14" width="4" height="6" rx="1.5"/><rect x="17" y="14" width="4" height="6" rx="1.5"/>',mic:'<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',book:'<path d="M5 4h10a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M5 17a3 3 0 0 1 3-3h10"/>',pen:'<path d="M4 20l1-4L16 5l3 3L8 19z"/>',bag:'<path d="M5 8h14l-1 12H6z"/><path d="M9 8a3 3 0 0 1 6 0"/>',cart:'<circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M3 4h3l2.5 11h10L21 7H7"/>',tag:'<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1.3"/>',gift:'<rect x="3" y="9" width="18" height="12" rx="2"/><path d="M12 9v12M3 13h18M12 9C9 9 8 5 10 4s3 3 2 5zM12 9c3 0 4-4 2-5s-3 3-2 5z"/>',heart:'<path d="M12 20s-8-5-8-11a4.5 4.5 0 0 1 8-2.5A4.5 4.5 0 0 1 20 9c0 6-8 11-8 11z"/>',star:'<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',flame:'<path d="M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-6 1-9z"/>',bolt:'<path d="M13 2L5 14h6l-1 8 8-12h-6z"/>',sparkles:'<path d="M10 4l1.8 5.2L17 11l-5.2 1.8L10 18l-1.8-5.2L3 11l5.2-1.8z"/><path d="M19 3v4M17 5h4"/>',calendar:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>',clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',user:'<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>',people:'<circle cx="9" cy="8" r="3.5"/><path d="M2 20c.8-3.5 3.5-5 7-5s6.2 1.5 7 5M16 5a3.5 3.5 0 0 1 0 7M18 15c2 .5 3.5 2 4 5"/>',work:'<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 13h18"/>',code:'<path d="M8 8l-5 4 5 4M16 8l5 4-5 4M14 5l-4 14"/>',game:'<rect x="2" y="7" width="20" height="11" rx="5"/><path d="M7 10v5M4.5 12.5h5M15.5 11h.01M18 14h.01"/>',trophy:'<path d="M7 4h10v5a5 5 0 0 1-10 0zM7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4M12 14v4M8 21h8"/>',coffee:'<path d="M4 9h13v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM17 10h2a2.5 2.5 0 0 1 0 5h-2M8 3v3M12 3v3"/>',food:'<path d="M6 3v8a3 3 0 0 0 3 3v7M9 3v6M12 3v8a3 3 0 0 1-3 3M17 3c-2 2-2 6 0 8v10"/>',send:'<path d="M21 3L3 11l7 3 3 7z"/>',home:'<path d="M4 11l8-7 8 7v9H5z"/><path d="M10 20v-6h4v6"/>',shield:'<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>',lock:'<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',key:'<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M16 7l3 3"/>',rocket:'<path d="M5 19c0-3 1-5 3-6l5-5c3-3 6-4 8-4 0 2-1 5-4 8l-5 5c-1 2-3 3-6 3zM9 15l-4 4"/>',bell:'<path d="M6 17V11a6 6 0 0 1 12 0v6l2 2H4zM10 21a2 2 0 0 0 4 0"/>',flag:'<path d="M5 21V4M5 4h12l-2 4 2 4H5"/>',cloud:'<path d="M7 18a4 4 0 0 1 0-8 5.5 5.5 0 0 1 10.5 1.5A3.5 3.5 0 0 1 17 18z"/>',sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>',moon:'<path d="M20 14A8 8 0 0 1 10 4a8 8 0 1 0 10 10z"/>',leaf:'<path d="M5 19C5 10 10 5 20 4c0 10-5 15-14 15zM5 19l8-8"/>',paw:'<circle cx="7" cy="9" r="1.8"/><circle cx="12" cy="6.5" r="1.8"/><circle cx="17" cy="9" r="1.8"/><path d="M12 12c-3 0-5 3-4.5 5s2.5 2 4.5 2 4 0 4.5-2S15 12 12 12z"/>',dollar:'<circle cx="12" cy="12" r="9"/><path d="M14.5 9a2.5 2.5 0 0 0-2.5-1.5c-1.5 0-2.5.8-2.5 2s1 1.6 2.5 2 2.5.8 2.5 2-1 2-2.5 2A2.7 2.7 0 0 1 9.5 15M12 6v1.5M12 16.5V18"/>',card:'<rect x="3" y="6" width="18" height="13" rx="3"/><path d="M3 10h18"/>',download:'<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>',share:'<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 10.6l6.8-4M8.6 13.4l6.8 4"/>',feed:'<path d="M5 5a14 14 0 0 1 14 14M5 11a8 8 0 0 1 8 8"/><circle cx="6" cy="18" r="1.5"/>',hash:'<path d="M5 9h15M4 15h15M10 4L8 20M16 4l-2 16"/>',at:'<circle cx="12" cy="12" r="4"/><path d="M16 8v5a3 3 0 0 0 6 0v-1a10 10 0 1 0-4 8"/>'};
const ICN=Object.keys(IC).map(k=>[k,k.charAt(0).toUpperCase()+k.slice(1)]);
const EMO=['🔥','✨','💖','🎵','📸','🎮','🛍️','💼','📚','🌍','🍕','☕','⭐','🎁','📍','🎬','📝','💬','🏆','🌱','🐾','✈️','🚀','💎','🎨','📺','🎧','🤝','💌','🔔','🌙','☀️'];
const svgI=p=>`<svg viewBox="0 0 24 24" ${A}>${p}</svg>`;
const PL=t=>P[t]||['Link',GEN.custom];
function iconOf(it){
 if(it.iconOff)return '';
 const sticker=skMap.get(it.iconSticker);
 const key=(it.iconAuto&&PaperStishIcon.brand(it.url))||it.psBrand||it.key||it.type;
 const src=sticker?.src||(PaperStishIcon.raster(it.icon)?it.icon:'');
 const art=src?'<img class="simg" src="'+esc(src)+'" alt="">':
   it.ie?'<span class="emo">'+esc(it.ie)+'</span>':
   Object.hasOwn(IC,it.ik)?svgI(IC[it.ik]):Object.hasOwn(P,key)?P[key][1]:
   key==='custom'?GEN.custom:mono(it.name||it.label||'?');
 return PaperStishIcon.draw(it,art,it.key?EV('socials','sz')||22:32);
}
const IC_PACKS=[
 ['Communication','link globe mail phone pin chat send share feed hash at'],
 ['Media & creativity','camera image video play music headphones mic book pen'],
 ['Shopping & business','bag cart tag gift work dollar card download'],
 ['Lifestyle','heart star flame bolt sparkles coffee food home leaf paw sun moon cloud'],
 ['People & productivity','calendar clock user people code game trophy shield lock key rocket bell flag']
].map(([name,keys])=>[name,keys.split(' ')]);
const IC_ALIASES={globe:'website web internet',mail:'email envelope',pin:'location map',chat:'message conversation',bag:'shopping store',cart:'shopping trolley',work:'business briefcase',dollar:'money payment',card:'credit debit payment',feed:'rss',pen:'write pencil',people:'group team',flame:'fire',bolt:'lightning',sparkles:'magic',paw:'animal pet',rocket:'launch',at:'mention',hash:'hashtag',play:'media movie',headphones:'audio headset'};
let icT=null,icTab='icons',icMode='all',icPack='',icQuery='';
const icStars=()=>Array.isArray(S.starredIcons)?S.starredIcons.filter(k=>Object.hasOwn(IC,k)):[];
const icItem=()=>icT&&(icT.t==='soc'?(S.socials||[]).find(x=>x.id==icT.id):S.links.find(x=>x.id==icT.id));
const icGrid=(q,it)=>{
 q=(q||'').trim().toLowerCase();const stars=new Set(icStars());
 const nameOf=k=>ICN.find(c=>c[0]===k)?.[1]||k;
 const tile=k=>`<div class="ps-sk-tile ps-ic-tile"><button type="button" data-ik="${k}" aria-label="${nameOf(k)}" title="${nameOf(k)}" aria-pressed="${it.ik===k&&!it.icon&&!it.ie}">${svgI(IC[k])}</button><button type="button" class="ps-sk-star" data-ic-star="${k}" aria-label="${stars.has(k)?'Unstar ':'Star '}${nameOf(k)}" aria-pressed="${stars.has(k)}">${stars.has(k)?'★':'☆'}</button></div>`;
 const groups=IC_PACKS.map(([name,keys])=>[name,keys.filter(k=>Object.hasOwn(IC,k)&&(!icPack||name===icPack)&&(icMode!=='starred'||stars.has(k))&&(!q||(name+' '+nameOf(k)+' '+(IC_ALIASES[k]||'')).toLowerCase().includes(q)))]);
 const items=groups.flatMap(([,keys])=>keys);
 if(!items.length)return '<p class="ps-sk-empty">'+(icMode==='starred'&&!q?'No starred icons yet.':'No matching icons.')+'</p>';
 const grid=keys=>'<div class="ps-sk-grid">'+keys.map(tile).join('')+'</div>';
 return q||icPack||icMode==='starred'?grid(items):groups.filter(([,keys])=>keys.length).map(([name,keys])=>`<section class="ps-sk-pack"><button type="button" class="ps-sk-pack-title" data-ic-pack="${esc(name)}">${esc(name)} <span>›</span></button>${grid(keys.slice(0,5))}</section>`).join('');
};
function icRender(){const it=icItem();if(!it){closeIc();return}
 [].forEach.call($('icpk').querySelectorAll('[data-ict]'),b=>b.setAttribute('aria-pressed',b.dataset.ict===icTab));
 $('icbody').innerHTML=icTab==='icons'?`<div class="ps-sk-search"><input id="icq" type="search" placeholder="Search icons" aria-label="Search icons" value="${esc(icQuery)}" autocomplete="off"></div><div class="ps-sk-tabs"><button type="button" data-ic-mode="all" aria-pressed="${icMode==='all'}">All icons</button><button type="button" data-ic-mode="starred" aria-pressed="${icMode==='starred'}">Starred</button></div>${icPack?`<div class="ps-sk-actions"><button type="button" class="ps-sk-back" data-ic-pack="">‹ All categories</button><strong>${esc(icPack)}</strong></div>`:''}<div id="icg">${icGrid(icQuery,it)}</div>`:
  icTab==='emoji'?`<div class="ps-sk-search"><input id="iem" type="text" placeholder="Paste or type any emoji" value="${esc(it.ie||'')}" aria-label="Emoji" autocomplete="off"></div><div class="eg">${EMO.map(e=>`<button type="button" data-ie="${e}" aria-pressed="${it.ie===e&&!it.icon}">${e}</button>`).join('')}</div>`:
  `<div class="ps-sk-actions"><button type="button" data-icu="1">${it.icon?'Change image':'＋ Upload image'}</button>${it.icon?'<button type="button" data-icr="1">Remove</button>':''}</div><p class="ps-sk-empty">Use your own logo or picture. Square images work best.</p>`;}
function openIcons(t,id){$('icpk').querySelector('.cpbox')?.classList.add('ps-icon-library');icT={t:t,id:id};icTab='icons';icMode='all';icPack='';icQuery='';$('icpk').hidden=false;icRender();$('icbody').scrollTop=0}
function closeIc(){
 $('icpk').hidden=true;icT=null;
 if(iconEditor.active()){iconEditor.paint();$('ix').querySelector('[data-ix-action="library"]')?.focus({preventScroll:true})}
 else refresh();
}
function icSet(fn,keep){
 const it=icItem();if(!it)return;
 iconEditor.replaceSource(it,{});fn(it);
 if(!it.icon&&!it.ie&&!it.ik&&!it.psBrand)it.iconAuto=true;
 save();renderPage();if(!keep)icRender();
}
let socPick=false,pendingSoc=null;
if(!S.socials){S.socials=[];Object.keys(S.soc||{}).forEach(k=>{if(S.soc[k])S.socials.push({id:Date.now()+S.socials.length,key:k,name:(P[k]?P[k][0]:k),url:S.soc[k],icon:''})})}
const sld=(label,attr,val,min,max,u)=>`<div class="fr" style="margin:14px 0 6px"><span>${label}</span><small style="margin:0">${val}${u}</small></div><input type="range" class="rng" ${attr} data-u="${u}" min="${min}" max="${max}" value="${val}" style="--p:${(val-min)/(max-min)*100}%" aria-label="${label}">`;
const rngUpd=t=>{const mn=+t.min,mx=+t.max;t.style.setProperty('--p',((+t.value-mn)/(mx-mn)*100)+'%');const sm=t.previousElementSibling&&t.previousElementSibling.querySelector('small');if(sm)sm.textContent=t.value+(t.dataset.u||'')};
const getP=(o,p)=>p.split('.').reduce((a,k)=>a==null?a:a[k],o);
const setP=(o,p,v)=>{const a=p.split('.');let c=o;for(let i=0;i<a.length-1;i++){c[a[i]]=c[a[i]]||{};c=c[a[i]]}c[a[a.length-1]]=v};
let openE=null,openB=null,pendingBlk=null;
const ELS={
 name:['Name',[['c','color','Color'],['fs','sl','Size',16,90,'px'],['fw','seg','Weight',[['400','Regular'],['600','Semi'],['800','Bold']]],['ff','font','Font'],['ls','sl','Letter spacing',-4,10,'px'],['pt','sl','Space above',0,80,'px'],['pb','sl','Space below',0,80,'px']]],
 bio:['Bio',[['c','color','Color'],['fs','sl','Size',11,30,'px'],['ff','font','Font'],['lh','sl','Line height',100,220,'%'],['op','sl','Opacity',20,100,'%'],['pt','sl','Space above',0,80,'px'],['pb','sl','Space below',0,80,'px']]],
 avatar:['Avatar',[['r','sl','Roundness',0,50,'%'],['bw','sl','Border width',0,12,'px'],['bc','color','Border color'],['sh','sl','Shadow',0,50,'px']]],
 socials:['Social icons',[['c','color','Color'],['sz','sl','Icon size',18,56,'px'],['gp','sl','Gap',4,40,'px']]],
 banner:['Banner',[['fs','sl','Text size',11,24,'px'],['r','sl','Corner radius',0,40,'px'],['mt','sl','Space above',0,60,'px']]]};
const EDEF={'name.fs':()=>fv('nsz'),'name.fw':700,'name.ls':0,'name.pt':0,'name.pb':0,'bio.fs':17,'bio.lh':145,'bio.op':80,'bio.pt':0,'bio.pb':0,'avatar.r':50,'avatar.bw':0,'avatar.sh':0,'socials.sz':26,'socials.gp':12,'banner.fs':14,'banner.r':16,'banner.mt':18};
const ED=(e,k)=>{const d=EDEF[e+'.'+k];return typeof d==='function'?d():d};
const EDc=(e,k)=>e==='name'?(S.tc||S.pt):e==='avatar'?'#ffffff':S.pt;
const EV=(e,k)=>S.el&&S.el[e]&&S.el[e][k]!=null&&S.el[e][k]!==''?S.el[e][k]:null;
const ctl=(e,c)=>{const [k,t,l,a,b,u]=c;
 if(t==='color')return cprow(l,'el:'+e+':'+k,EV(e,k)||EDc(e,k));
 if(t==='sl')return sld(l,`data-esl="${e}:${k}"`,EV(e,k)!=null?EV(e,k):ED(e,k),a,b,u);
 if(t==='seg')return `<div class="lbl">${l}</div><div class="seg">${a.map(([v,n])=>`<button ${pr(String(EV(e,k)!=null?EV(e,k):ED(e,k))===v)} data-act="esg" data-e="${e}" data-k="${k}" data-v="${v}">${n}</button>`).join('')}</div>`;
 const cur=EV(e,k);return `<div class="lbl">${l}</div><select data-ef="${e}:${k}"><option value="">Page font</option>${FONTS.map((f,i)=>i===5&&!S.cfont?'':`<option value="${i}" ${cur===i?'selected':''}>${esc(f[0])}</option>`).join('')}</select>`};
const BK=[['text','Text'],['image','Image'],['divider','Divider'],['spacer','Spacer'],['countdown','Countdown'],['duo','2 buttons'],['video','Video'],['music','Music'],['productLink','Product link'],['webLink','Web link'],['html','HTML / Embed']];
const BKI={text:'T',image:'▣',divider:'—',spacer:'↕',countdown:'⏱',duo:'▭▭',video:'▶',music:'♪',productLink:'↗',webLink:'↗',html:'‹›'};
const BDEF={text:()=>({title:'',body:'',align:'center'}),image:()=>({r:20,img:'',link:'',cap:''}),divider:()=>({style:'line'}),spacer:()=>({h:32}),countdown:()=>({title:'',to:''}),duo:()=>({a:{label:'',url:''},b:{label:'',url:''}}),video:()=>({title:'',sub:'',url:'',thumb:''}),music:()=>({title:'',sub:'',url:'',thumb:'',musicStyle:'vinyl'}),productLink:()=>({title:'',url:''}),webLink:()=>({title:'',url:''}),html:()=>({code:''})};
const blk=b=>{const tag=u=>u?`href="${esc(hrefS({url:u}))}" target="_blank" rel="noopener"`:'';
 if(b.kind==='music'&&b.musicStyle==='vinyl')return PaperStishProject.vinyl(b);
 if(b.kind==='text')return `<div class="blk btxt" style="text-align:${b.align||'center'}">${b.title?`<h3>${esc(b.title)}</h3>`:''}<p>${esc(b.body||'').replace(/\n/g,'<br>')}</p></div>`;
 if(b.kind==='productLink'||b.kind==='webLink'){
  const title=b.title||(b.kind==='productLink'?'Product link':'Web link');
  return `<a class="blk pl" ${tag(b.url)}><span>${esc(title)}</span><span aria-hidden="true">↗</span></a>`;
 }
 if(b.kind==='image'){const rr=(b.r!=null?b.r:20)+'px',im=b.img?`<img src="${esc(b.img)}" alt="${esc(b.cap||b.title||'')}" style="border-radius:${rr}">`:`<div class="bph" style="border-radius:${rr}">Add an image</div>`;return `<div class="blk bimg">${b.link&&b.img?`<a ${tag(b.link)}>${im}</a>`:im}${(b.cap??b.title)?`<small>${esc(b.cap??b.title)}</small>`:''}</div>`}
 if(b.kind==='divider')return `<div class="blk bdiv ${b.style||'line'}" style="--dc:${b.c||'currentColor'}"></div>`;
 if(b.kind==='spacer')return `<div class="blk" style="height:${b.h||24}px"></div>`;
 if(b.kind==='countdown')return `<div class="blk bcd" ${b.to?`data-t="${new Date(b.to).getTime()}"`:''}><small>${esc(b.title||'Countdown')}</small><div class="cdv">--</div></div>`;
 if(b.kind==='html'){const h=sanitize(b.code||'');return `<div class="blk bhtml">${h||'<div class="bph">Paste HTML or embed code</div>'}</div>`}
 if(b.kind==='duo')return `<div class="blk bduo">${['a','b'].map(k=>{const x=b[k]||{};return `<a class="pl" ${tag(x.url)}><span>${esc(x.label||'Button')}</span></a>`}).join('')}</div>`;
 return `<a class="blk bmed pl" ${tag(b.url)}><div class="bmt" style="${b.thumb?`background-image:url('${b.thumb}')`:''}"><i>▶</i></div><div class="bmi"><b>${esc(b.title||(b.kind==='video'?'Watch video':'Listen now'))}</b><small>${esc(b.sub||'')}</small></div></a>`};
const tickCd=()=>document.querySelectorAll('.bcd[data-t]').forEach(el=>{const d=+el.dataset.t-Date.now(),v=el.querySelector('.cdv');if(!v)return;if(!(d>0)){v.textContent='Live now';return}const q=Math.floor(d/1000),dd=Math.floor(q/86400),h=String(Math.floor(q%86400/3600)).padStart(2,'0'),m=String(Math.floor(q%3600/60)).padStart(2,'0'),ss=String(q%60).padStart(2,'0');v.textContent=(dd?dd+'d ':'')+h+':'+m+':'+ss});
setInterval(tickCd,1000);
const OKT=new Set(['div','span','p','a','img','h1','h2','h3','h4','h5','h6','ul','ol','li','b','i','u','strong','em','br','hr','small','section','article','blockquote','code','pre','button','figure','figcaption','table','thead','tbody','tr','td','th','svg','path','circle','rect','line','g','polyline','polygon','ellipse','iframe']);
const OKA=new Set(['href','target','rel','src','alt','title','class','style','width','height','colspan','rowspan','viewbox','fill','stroke','stroke-width','stroke-linecap','stroke-linejoin','d','cx','cy','r','rx','ry','x','y','x1','x2','y1','y2','points','transform','xmlns','allow','allowfullscreen','loading','frameborder','aria-label','role']);
const OKH=/^(www\.)?(youtube\.com|youtube-nocookie\.com)$|^player\.vimeo\.com$|^open\.spotify\.com$|^w\.soundcloud\.com$|^www\.google\.com$|^calendly\.com$|^embed\.music\.apple\.com$|^bandcamp\.com$/;
function sanitize(html){const doc=new DOMParser().parseFromString('<body>'+html+'</body>','text/html');
 const walk=n=>{[].slice.call(n.children).forEach(el=>{const t=el.tagName.toLowerCase();
  if(!OKT.has(t)){el.remove();return}
  [].slice.call(el.attributes).forEach(a=>{const k=a.name.toLowerCase(),v=a.value;
   if(!OKA.has(k)||k.indexOf('on')===0){el.removeAttribute(a.name);return}
   if(k==='href'&&!/^(https?:|mailto:|tel:)/i.test(v))el.removeAttribute(a.name);
   if(k==='src'&&t!=='iframe'&&!/^(data:image\/|https:)/i.test(v))el.removeAttribute(a.name);
   if(k==='style')el.setAttribute('style',v.replace(/url\([^)]*\)/gi,'').replace(/expression\s*\([^)]*\)/gi,'').replace(/position\s*:\s*(fixed|sticky)/gi,''))});
  if(t==='iframe'){let ok=false;try{const u=new URL(el.getAttribute('src')||'');ok=u.protocol==='https:'&&OKH.test(u.hostname)}catch(e){}if(!ok){el.remove();return}
   el.setAttribute('sandbox','allow-scripts allow-same-origin allow-popups allow-presentation');el.setAttribute('referrerpolicy','no-referrer');el.setAttribute('loading','lazy')}
  if(t==='a'){el.setAttribute('target','_blank');el.setAttribute('rel','noopener nofollow')}
  walk(el)})};
 walk(doc.body);return doc.body.innerHTML}
let cssKey='',cssOut='';
function scopeCss(txt){if(txt===cssKey)return cssOut;cssKey=txt;cssOut='';if(!txt.trim())return '';
 try{const sh=new CSSStyleSheet();sh.replaceSync(String(txt).slice(0,8000));
  const walk=rules=>{let o='';for(const r of rules){if(r.selectorText!==undefined&&r.style){const sel=r.selectorText.split(',').map(x=>{x=x.trim().replace(/^(:root|html|body)\b/,'').trim();return x?'#page '+x:'#page'}).join(',');o+=sel+'{'+r.style.cssText+'}'}
   else if(r.conditionText!==undefined&&r.cssRules&&r.constructor.name==='CSSMediaRule')o+='@media '+r.conditionText+'{'+walk(r.cssRules)+'}';else if(r.constructor.name==='CSSKeyframesRule')o+=r.cssText}return o};
  cssOut=walk(sh.cssRules).replace(/url\(\s*['"]?\s*(https?:)?\/\//gi,'url(about:blank#').replace(/expression\s*\(/gi,'')}catch(e){cssOut=''}return cssOut}
const ucss=document.createElement('style');document.head.appendChild(ucss);
const applyCss=()=>{ucss.textContent=S.cssOn!==false?scopeCss(S.css||''):''};
const CSSX=[['Glow buttons','.pl{box-shadow:0 0 24px rgba(138,91,246,.6)!important}'],['Big name','.nm{font-size:56px!important}'],['Dashed buttons','.pl{border:2px dashed currentColor!important;background:transparent!important}'],['Wide letters','.nm,.bio{letter-spacing:2px}'],['Hover zoom','.pl{transition:transform .2s}\n.pl:hover{transform:scale(1.04)}']];
let selC=null,cvOn=false,preview=false;
// ALEXANDRITE_CORE_START
// Separate layout overrides and standalone elements. Classic data is never replaced.
const AX_LIMITS=Object.freeze({x:[-200,200,0],y:[-1000,5000,0],s:[20,300,100],r:[-180,180,0],opacity:[0,100,100],z:[-20,100,0],w:[5,100,50],h:[3,200,20]});
function axNumber(key,value){const [min,max,def]=AX_LIMITS[key];return typeof value==='number'&&Number.isFinite(value)?Math.min(max,Math.max(min,value)):def}
function axClean(t={}){return Object.fromEntries(Object.keys(AX_LIMITS).map(k=>[k,axNumber(k,t?.[k])]))}
function axNew(){return {version:1,enabled:false,snap:true,positions:{},items:[],height:100}}
function axResolved(t={},variant='base'){return variant==='wide'?{...t,...(t?.wide||{})}:t}
function axExtent(items=[],height=100,variant='base'){return Math.min(5500,Math.max(100,Math.min(5000,Number(height)||100),...items.filter(i=>i&&axResolved(i,variant).hidden!==true).map(i=>{const p=axClean(axResolved(i,variant));const h=i.kind==='vinyl'?p.w*(i.sleeveShape==='disk'?1:.58)+(i.title||i.url||i.sub?24:0):i.kind==='bookshelf'?p.w*.75:p.h;return Math.max(0,p.y)+h*p.s/100+20}))) }
function axImageSource(src){return typeof src==='string'&&/^data:image\/(png|jpeg|gif|webp);base64,[a-z0-9+/=]+$/i.test(src)&&src.length<=13981100?src:''}
function axMode(state,enabled){const prev=state.alexandrite?.version===1?state.alexandrite:axNew();return {...state,alexandrite:{...prev,enabled:!!enabled}}}
function axSafeLink(value){try{const u=new URL(String(value||''));return ['http:','https:','mailto:','tel:'].includes(u.protocol)&&!u.username&&!u.password?u.href:''}catch{return ''}}
function axColor(value,fallback){return typeof value==='string'&&/^#[0-9a-f]{6}$/i.test(value)?value:fallback}
// ALEXANDRITE_CORE_END
let axSelected=null,axVariant='base';
const axActive=()=>S.alexandrite?.version===1&&S.alexandrite.enabled===true;
// Closing the mobile sheet leaves the canvas active. Other tools own their
// gestures while open, and the visitor preview never edits the layout.
const axEdit=()=>axActive()&&!preview&&(tab===null||tab==='layout');
const axItems=()=>S.alexandrite?.version===1&&Array.isArray(S.alexandrite.items)?S.alexandrite.items:[];
// The content inspector belongs to both modes. Only Alexandrite can drag
// and resize layers or edit their responsive coordinates.
const axContentEdit=()=>!preview&&tab==='layout'&&!!axItem(axSelected);
const axPositions=()=>S.alexandrite?.positions||{};
const axItem=id=>axItems().find(a=>a?.id===id);
const axValidId=id=>typeof id==='string'&&/^(?:av|hero|nm|bio|socs|banner|link:[0-9]+|blk:[0-9]+|ax:[a-f0-9-]{36})$/.test(id);
const axLabel=id=>axItem(id)?.label||({av:'Profile image',hero:'Cover image',nm:'Name or logo',bio:'Biography',socs:'Social icons',banner:'Announcement'})[id]||cname(id);
function axRecord(id,create=false){
 if(!axValidId(id))return null;
 const item=axItem(id);
 if(item)return item;
 if(!create)return Object.hasOwn(axPositions(),id)?axPositions()[id]:null;
 const a=S.alexandrite;if(!a.positions||typeof a.positions!=='object'||Array.isArray(a.positions))a.positions={};
 if(!Object.hasOwn(a.positions,id))a.positions[id]={};
 return a.positions[id];
}
function axEditRecord(id){const root=axRecord(id,true);if(!root)return null;if(axVariant==='base')return root;if(!root.wide||typeof root.wide!=='object'||Array.isArray(root.wide))root.wide={};return root.wide}
function axTargets(){return [...$('scroll').querySelectorAll('[data-ax-id]')].filter(el=>axValidId(el.dataset.axId))}
function axMark(){
 const sc=$('scroll');sc.classList.toggle('ps-ax-editing',axEdit());sc.classList.toggle('ps-ax-edit-wide',axEdit()&&axVariant==='wide');sc.classList.toggle('ps-ax-edit-base',axEdit()&&axVariant==='base');
 sc.querySelectorAll('.ps-ax-handle').forEach(el=>el.remove());
 axTargets().forEach(el=>{const selected=(axEdit()||axContentEdit())&&el.dataset.axId===(canvasPick?canvasPick.id:axSelected);el.classList.toggle('ps-ax-selected',selected);
 if(selected&&axEdit()&&getComputedStyle(el).display!=='none'){if(getComputedStyle(el).position==='static')el.style.position='relative';const handle=document.createElement('span');handle.className='ps-ax-handle';handle.dataset.axResize='';handle.setAttribute('aria-hidden','true');el.append(handle)}});
}
function axApply(el,t,standalone=false){
 if(!t)return;el.classList.add('ps-ax-positioned');
 const naturalDisplay=el.style.getPropertyValue('--ax-natural-display')||getComputedStyle(el).display,naturalOpacity=el.style.getPropertyValue('--ax-natural-opacity')||getComputedStyle(el).opacity;
 el.style.setProperty('--ax-natural-display',naturalDisplay);el.style.setProperty('--ax-natural-opacity',naturalOpacity);
 const legacy=S.tr?.[el.dataset.axId],lx=Number(legacy?.x)||0,ly=Number(legacy?.y)||0,lr=Number(legacy?.r)||0,ls=(Number(legacy?.s)||100)/100;
 for(const variant of ['base','wide']){
  const v=axResolved(t,variant),p=axClean(v),prefix='--ax-'+variant+'-';
  const values={x:standalone?p.x+'cqw':'calc('+lx+'px + '+p.x+'cqw)',y:standalone?p.y+'cqw':'calc('+ly+'px + '+p.y+'cqw)',w:p.w+'cqw',h:p.h+'cqw',scale:String((standalone?1:ls)*p.s/100),rotate:((standalone?0:lr)+p.r)+'deg',opacity:standalone||Object.hasOwn(v,'opacity')?String(p.opacity/100):naturalOpacity,z:Object.hasOwn(v,'z')?String(p.z):'auto',display:v.hidden===true?'none':naturalDisplay};
  for(const [k,value] of Object.entries(values))el.style.setProperty(prefix+k,value);
 }
 if(!axActive()){
  // Retain intentional visibility, appearance and dimensions. Never copy
  // free placement into the structured layout or write back to the draft.
  el.style.display='var(--ax-live-display)';
  el.style.opacity='var(--ax-live-opacity)';
  if(standalone){
   el.style.position='relative';
   el.style.width='var(--ax-live-w)';
   el.style.minHeight='var(--ax-live-h)';
   if(el.matches('.ps-ax-image,.ps-ax-shape'))el.style.height='var(--ax-live-h)';
  }
  return;
 }
 if(standalone){el.style.left='var(--ax-live-x)';el.style.top='var(--ax-live-y)';el.style.width='var(--ax-live-w)';el.style.minHeight='var(--ax-live-h)';if(el.classList.contains('ps-ax-image')||el.classList.contains('ps-ax-shape'))el.style.height='var(--ax-live-h)';el.style.translate='none'}
 else el.style.translate='var(--ax-live-x) var(--ax-live-y)';
 el.style.scale='var(--ax-live-scale)';el.style.rotate='var(--ax-live-rotate)';el.style.opacity='var(--ax-live-opacity)';el.style.display='var(--ax-live-display)';if(getComputedStyle(el).position==='static')el.style.position='relative';el.style.zIndex='var(--ax-live-z)';
}
// One set of items feeds both layouts, separate from the link list.
const axObjects={vinyl:'Music disk',bookshelf:'Bookshelf'};
const axIsObject=item=>!!item&&Object.hasOwn(axObjects,item.kind);
const axBook=()=>({title:'',cover:'',spine:'',color:'#9b372d',depth:8});
const axBooks=item=>Array.isArray(item.books)?item.books.filter(book=>book&&typeof book==='object'):[];
const axBookIndex=item=>Math.max(0,Math.min(axBooks(item).length-1,Number.isInteger(item.activeBook)?item.activeBook:0));
function axLibrary(){
 return `<div class="lbl ax-objects-label">Objects</div>
 <div class="ax-objects">
  <button type="button" data-ax-add="vinyl"><span class="ax-mini-vinyl" aria-hidden="true"></span><span>Music disk</span><i aria-hidden="true">+</i></button>
  <button type="button" data-ax-add="bookshelf"><span class="ax-mini-books" aria-hidden="true"><i></i><i></i><i></i><i></i></span><span>Bookshelf</span><i aria-hidden="true">+</i></button>
 </div>`;
}
// Optional illustrations from Favorite Books. Only their keys are saved.
const axBookExamples=[
 {"template": "grid", "title": "Grid Systems", "color": "#a93e2b", "art": "<span class=\"built-cover cov-grid\"><span class=\"line-top\"><strong class=\"ax-h2\">Grid systems</strong><strong class=\"ax-h3\">Raster systeme</strong></span><span class=\"meta\">Josef M&uuml;ller-Brockmann<br />in graphic design</span></span>"},
 {"template": "kinfolk", "title": "Kinfolk Entrepreneur", "color": "#b8b4ab", "art": "<span class=\"built-cover cov-kinfolk\"><span><span class=\"k-the\">THE</span><span class=\"k-title\">KINFOLK</span><span class=\"k-sub\">ENTREPRENEUR</span></span><span class=\"k-art\"><svg viewBox=\"0 0 80 120\" width=\"74%\" height=\"74%\" aria-hidden=\"true\"><circle cx=\"42\" cy=\"24\" r=\"7\" fill=\"#232220\" /><path d=\"M36 35 L48 35 L52 68 L34 68 Z\" fill=\"#232220\" /><path d=\"M36 37 L24 58 L28 60 L37 44\" fill=\"#232220\" /><path d=\"M47 37 L57 56 L53 59 L45 45\" fill=\"#232220\" /><path d=\"M36 67 L25 104 L31 105 L41 72\" fill=\"#232220\" /><path d=\"M44 67 L58 98 L52 101 L41 72\" fill=\"#232220\" /><ellipse cx=\"42\" cy=\"108\" rx=\"22\" ry=\"3.5\" fill=\"rgba(0,0,0,0.12)\" /></svg></span><span class=\"k-foot\">IDEAS FOR MEANINGFUL WORK</span></span>"},
 {"template": "jony", "title": "Genius Behind Apple", "color": "#242426", "art": "<span class=\"built-cover cov-jony\"><span class=\"j-portrait\" aria-hidden=\"true\"></span><span class=\"j-bestseller\">New York Times Bestseller</span><span class=\"j-name\">Jony Ive</span><span class=\"j-desc\">The Genius Behind Apple's Greatest Products</span><span class=\"j-author\">Leander Kahney</span></span>"},
 {"template": "iconbook", "title": "App Icon Book", "color": "#c6c7ca", "art": "<span class=\"built-cover cov-icon\"><span class=\"squircle\"></span><span><span class=\"i-the\">The iOS</span><span class=\"i-title\">APP ICON BOOK</span><span class=\"i-author\">Michael Flarup</span></span></span>"},
 {"template": "ux", "title": "Principles of UX", "color": "#1d1c1f", "art": "<span class=\"built-cover cov-ux\"><span class=\"ux-title\">Universal<br />Principles<br />of UX</span><span class=\"ux-grid\" aria-hidden=\"true\"><span class=\"ux-box\"><span class=\"ux-bar\"></span><span class=\"ux-bar short\"></span></span><span class=\"ux-box\"><span class=\"ux-bar short\"></span><span class=\"ux-bar\"></span></span><span class=\"ux-box\"><span class=\"ux-bar\"></span><span class=\"ux-bar\"></span></span><span class=\"ux-box\"><span class=\"ux-bar short\"></span><span class=\"ux-bar short\"></span></span></span><span class=\"ux-foot\">100 Timeless Strategies</span></span>"},
 {"template": "howto", "title": "How To", "color": "#b9b8b4", "art": "<span class=\"built-cover cov-howto\"><span class=\"h-big\">How<br />to</span><span class=\"h-copy\">use graphic design to sell things, explain things, make things look better, make people laugh, make people cry, and (every once in a while) change the world</span><span class=\"h-author\">Michael Bierut</span></span>"}
];
// The public document uses native radio controls and CSS for all book turns.
let axAudio;
function axTurnSound(){
 if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 try{
  const Audio=window.AudioContext||window.webkitAudioContext;
  if(!Audio)return;
  const ctx=axAudio??=new Audio();
  if(ctx.state==='suspended')ctx.resume().catch(()=>{});
  const now=ctx.currentTime,duration=.09,buffer=ctx.createBuffer(1,Math.floor(ctx.sampleRate*duration),ctx.sampleRate);
  const wave=buffer.getChannelData(0);
  for(let i=0;i<wave.length;i++)wave[i]=(Math.random()*2-1)*Math.sin(i/wave.length*Math.PI)*.16;
  const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain();
  source.buffer=buffer;filter.type='lowpass';
  filter.frequency.setValueAtTime(920,now);filter.frequency.exponentialRampToValueAtTime(340,now+duration);
  gain.gain.setValueAtTime(.18,now);gain.gain.exponentialRampToValueAtTime(.001,now+duration);
  source.connect(filter).connect(gain).connect(ctx.destination);source.start();
 }catch{/* A browser can disable audio. The shelf still works. */}
}
const axBookReads=new WeakMap();
function axBookFileTitle(name){
 return name.replace(/\.[^.]+$/,'').replace(/[_-]+/g,' ').trim().slice(0,100);
}
async function axSpineColor(src){
 const image=new Image();image.src=src;await image.decode();
 const canvas=document.createElement('canvas');canvas.width=24;canvas.height=36;
 const ctx=canvas.getContext('2d');ctx.drawImage(image,0,0,24,36);
 const pixels=ctx.getImageData(0,4,5,28).data,channels=[0,0,0];
 let weight=0;
 for(let i=0;i<pixels.length;i+=4){
  const alpha=pixels[i+3];weight+=alpha;
  for(let c=0;c<3;c++)channels[c]+=pixels[i+c]*alpha;
 }
 return weight?'#'+channels.map(v=>Math.round(v/weight).toString(16).padStart(2,'0')).join(''):'#262628';
}
function axBookUpload(item,key,file){
 const add=key==='newBook',book=add?axBook():axArtwork(item,key);
 if(!book)return;
 const field=add?'cover':key,reads=axBookReads.get(book)||{},request=Symbol();
 reads[field]=request;axBookReads.set(book,reads);
 const fresh=()=>axItem(item.id)===item&&reads[field]===request&&(add||item.books.includes(book));
 readOriginalImage(file,async src=>{
  if(!fresh()||!axImageSource(src))return;
  pendingMediaReads++;
  try{
   let color;
   if(field==='cover')color=await axSpineColor(src);
   else{const image=new Image();image.src=src;await image.decode()}
   if(!fresh())return;
   clearTimeout(ht);pushHist();
   book[field]=src;
   if(field==='cover'){
    if(!book.title&&!book.template)book.title=axBookFileTitle(file.name);
    if(!book.manualColor)book.color=color;
    book.sampledColor=color;
    delete book.template;
   }
   if(add){item.books.push(book);item.activeBook=item.books.length-1;axTurnSound()}
   refresh();pushHist();
  }catch{toast('Could not load the book image. Try a different file.')}
  finally{pendingMediaReads--}
 });
}
function axShelf(item){
 const selected=axBookIndex(item),books=axBooks(item);
 const face=(src,content)=>axImageSource(src)?`<img src="${src}" alt="" draggable="false">`:content;
 return `<div class="ax-shelf ax-shelf-3d">${item.title?`<div class="ax-shelf-name">${esc(item.title)}</div>`:''}
 <div class="ax-volumes" role="radiogroup" aria-label="${esc(item.title||'Bookshelf')}">${PaperStishProject.shelfMarkup(books.map(b=>b.depth),books.map((book,i)=>{
  const title=esc(book.title||'Book '+(i+1)),color=axColor(book.color,'#9b372d');
  const depth=Math.min(15,Math.max(6,Number(book.depth)||8));
  const ink=(parseInt(color.slice(1,3),16)*299+parseInt(color.slice(3,5),16)*587+parseInt(color.slice(5),16)*114)>142000?'#181816':'#f4f4f0';
  const example=axBookExamples.find(x=>x.template===book.template&&x.title===book.title);
  return `<label class="ax-book" style="--book-color:${color};--book-ink:${ink};--depth:${depth}cqw">
   <input class="ax-book-choice" type="radio" name="ps-shelf-${item.id.slice(3)}" aria-label="${title}" ${i===selected?'checked':''}>
   <span class="ax-volume" aria-hidden="true">
    <span class="ax-binding">${face(book.spine,`<b>${title}</b>`)}</span>
    <span class="ax-jacket">${face(book.cover,example?example.art:`<b>${title}</b>`)}</span>
    <span class="ax-page-edge"></span><span class="ax-page-top"></span><span class="ax-back-cover"></span>
   </span>
  </label>`;
 }))}</div></div>`;
}
function axSelectBook(item,index,fromCanvas=false){
 if(!item.books[index])return;
 if(index!==item.activeBook){item.activeBook=index;axTurnSound();save()}
 const el=axTargets().find(row=>row.dataset.axId===item.id);
 const input=el?.querySelectorAll('.ax-book-choice')[index];
 if(input){input.checked=true;axRevealBook(input)}
 if(fromCanvas&&(tab!=='layout'||axSelected!==item.id))return;
 if(tab===null)return axSelect(item.id);
 const scroll=$('sb').scrollTop;
 openSheet('layout',true);$('sb').scrollTop=scroll;
}
// Follow only the edge that needs room. Keep the other books still in
// the viewport while their widths change, and hand scrolling back to CSS.
const axBookFrames=new WeakMap();
function axRevealBook(input,initial=false){
 const rail=input?.closest('.ax-rail');
 if(!rail)return;
 const book=input.parentElement;
 cancelAnimationFrame(axBookFrames.get(rail));
 const motion=!initial&&!matchMedia('(prefers-reduced-motion: reduce)').matches;
 const start=performance.now();
 rail.classList.add('ax-turning');
 function follow(){
  if(!rail.isConnected)return;
  const style=getComputedStyle(book);
  const left=book.offsetLeft-parseFloat(style.marginLeft);
  const room=motion?parseFloat(getComputedStyle(input).scrollMarginRight)||0:0;
  const right=book.offsetLeft+book.offsetWidth+Math.max(room,parseFloat(style.marginRight));
  if(left<rail.scrollLeft-1)rail.scrollLeft=left;
  else if(right>rail.scrollLeft+rail.clientWidth+1)rail.scrollLeft=right-rail.clientWidth;
  if(motion&&performance.now()-start<650&&input.checked){
   axBookFrames.set(rail,requestAnimationFrame(follow));
  }else{
   axBookFrames.delete(rail);
   rail.classList.remove('ax-turning');
  }
 }
 follow();
}
function axSlotIndex(slot){
 return Array.from(slot.closest('.ax-volumes').querySelectorAll('.ax-book')).indexOf(slot);
}
function axBookAction(item,action){
 const books=item.books,i=axBookIndex(item),book=books[i];
 if(/^\d+$/.test(action))return axSelectBook(item,Number(action));
 clearTimeout(ht);pushHist();
 let next=i;
 if(action==='add'){books.push(axBook());next=books.length-1}
 else if(action==='examples'){
  if(books.length===1&&!book.title&&!book.cover&&!book.spine&&!book.manualColor&&!book.template&&book.depth===8)books.pop();
  next=books.length;
  books.push(...axBookExamples.map(({title,color,template})=>({...axBook(),title,color,template})));
 }
 else if(action==='match'&&book.sampledColor){book.color=book.sampledColor;book.manualColor=false}
 else if(action==='remove'&&books.length>1){books.splice(i,1);next=Math.min(i,books.length-1)}
 else if(action==='left'||action==='right'){
  next=i+(action==='left'?-1:1);if(!books[next])return;
  [books[i],books[next]]=[books[next],books[i]];
 }else return;
 if(next!==i)axTurnSound();
 item.activeBook=next;refresh();pushHist();
}

function axObjectPanel(item){
 const field=(key,label,value,placeholder='')=>`<label class="ax-obj-field">${label}<input type="${key==='url'?'url':'text'}" class="field" data-ax-field="${key}" value="${esc(value||'')}" maxlength="${key==='url'?2048:100}" placeholder="${esc(placeholder)}"></label>`;
 const upload=(key,title,src)=>`<div class="ax-art-picker"><label>${axImageSource(src)?`<img src="${src}" alt="">`:'<span aria-hidden="true">+</span>'}<b>${title}</b>
 <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" aria-label="${title}" data-ax-art="${key}"></label>
 ${src?`<button type="button" data-ax-clear="${key}" aria-label="Remove ${title.toLowerCase()}">×</button>`:''}</div>`;
 const options=(key,title)=>`<div class="lbl">${title}</div><div class="ax-object-options" role="group" aria-label="${title}">${PaperStishProject.vinylOptions[key].map(([value,label])=>`<button type="button" data-ax-choice="${key}" data-value="${value}" aria-pressed="${item[key]===value}">${label}</button>`).join('')}</div>`;
 const tip='<p class="sub">'+(axActive()?'Drag to move. Resize with the blue corner. ':'')+(item.kind==='vinyl'?'Tap the disk in Preview to spin it.':'Tap a spine to turn a book. The sound plays in the editor and Preview only.')+'</p>';
 const color=`<div class="fr"><span>Text color</span><input type="color" aria-label="Text color" data-ax-field="color" value="${axColor(item.color,'#ffffff')}"></div>`;
 if(item.kind==='vinyl')return {
  Music:field('title','Song title',item.title,'Optional')+field('sub','Artist',item.sub,'Optional')+field('url','Music link',item.url,'https://'),
  Cover:`<div class="ax-art-grid">${upload('thumb','Cover',item.thumb)}${upload('diskArt','Disk image',item.diskArt)}</div>
   <p class="sub">${item.diskMode==='black'?'Black vinyl hides the disk artwork.':item.diskArt?'The disk has its own artwork.':'The disk uses the cover until you add a disk image.'}</p>`,
  Shape:options('sleeveShape','Cover shape')+options('diskMode','Disk artwork')+color,
  Motion:options('spinSpeed','Spin speed')+tip
 };
 const books=axBooks(item),i=axBookIndex(item),book=books[i]||axBook();
 return {
  Books:field('bookTitle','Book title',book.title,'Book '+(i+1))+`
   <div class="ax-book-list">${books.map((b,j)=>`<button type="button" data-ax-book="${j}" aria-pressed="${i===j}" aria-label="Edit book ${j+1}">${j+1}</button>`).join('')}</div>
   <div class="ax-shelf-tools">
    <button type="button" data-ax-book="add">+ Add book</button>
    <label class="ax-import-book">+ Add book with cover<input type="file" data-ax-art="newBook" aria-label="Add book with cover" accept="image/jpeg,image/png,image/webp,image/gif"></label>
    ${books.some(b=>b.template)?'':'<button type="button" data-ax-book="examples">Add 6 example books</button>'}
   </div>
   <div class="ps-ax-actions"><button type="button" class="btng" data-ax-book="left" ${!i?'disabled':''}>Move left</button><button type="button" class="btng" data-ax-book="right" ${i>=books.length-1?'disabled':''}>Move right</button><button type="button" class="btng" data-ax-book="remove" ${books.length<=1?'disabled':''}>Remove book</button></div>
   ${field('title','Shelf title',item.title,'Optional')}${tip}`,
  Covers:`<div class="ax-art-grid">${upload('cover','Front cover',book.cover)}${upload('spine','Spine',book.spine)}</div>`,
  Style:`<div class="fr"><span>Binding color</span>${book.sampledColor?'<button type="button" class="btng" data-ax-book="match">Match cover</button>':''}<input type="color" aria-label="Binding color" data-ax-field="binding" value="${axColor(book.color,'#9b372d')}"></div>
   ${sld('Thickness','data-ax-field="depth"',book.depth,6,15,'%')}${color}`
 };
}
function axArtwork(item,key){
 if(item?.kind==='vinyl'&&['thumb','diskArt'].includes(key))return item;
 if(item?.kind==='bookshelf'&&['cover','spine'].includes(key))return axBooks(item)[axBookIndex(item)];
}

function axRender(){
 const sc=$('scroll');sc.classList.remove('ps-ax-editing','ps-ax-edit-wide','ps-ax-edit-base','ps-ax-page','ps-ax-full','ps-ax-classic');sc.style.removeProperty('container-type');for(const k of ['--ax-base-height','--ax-wide-height'])sc.style.removeProperty(k);
 const free=axActive();
 if(!free&&!axItems().length&&!Object.keys(axPositions()).length)return;
 sc.style.containerType='inline-size';
 sc.classList.add(free?'ps-ax-page':'ps-ax-classic');
 sc.classList.toggle('ps-ax-full',free&&S.alexandrite.fullWidth===true);
 for(const el of sc.querySelectorAll('[data-cid]')){
  const id=el.dataset.cid;if(!axValidId(id)||getComputedStyle(el).display==='none')continue;if(free)el.dataset.axId=id;const t=axRecord(id);if(t)axApply(el,t);
 }
 for(const item of axItems().slice(0,150)){
  if(!axValidId(item?.id)||!item.id.startsWith('ax:')||(!axIsObject(item)&&!['text','shape','button','image'].includes(item.kind)))continue;
  const el=document.createElement(item.kind==='button'?'a':'div');el.className='ps-ax-element ps-ax-'+item.kind;el.dataset.axId=item.id;
  el.style.position='absolute';el.style.boxSizing='border-box';el.style.display='flex';el.style.alignItems='center';el.style.justifyContent=item.kind==='text'?'flex-start':'center';el.style.overflowWrap='anywhere';el.style.whiteSpace='pre-wrap';el.style.textDecoration='none';el.style.color=axColor(item.color,'#ffffff');el.style.backgroundColor=axColor(item.fill,['text','image'].includes(item.kind)?'#000000':'#333333');if(['text','image'].includes(item.kind)&&!item.fill)el.style.backgroundColor='transparent';
  el.style.borderRadius=Math.max(0,Math.min(100,Number(item.radius)||0))+'px';el.style.fontSize=Math.max(10,Math.min(100,Number(item.fontSize)||24))+'px';el.style.fontWeight=String([400,500,600,700,800].includes(item.weight)?item.weight:600);el.style.textAlign=item.kind==='text'?'left':'center';
  if(axIsObject(item)){
   el.style.backgroundColor='transparent';el.style.whiteSpace='normal';el.style.fontSize='16px';
   el.innerHTML=item.kind==='vinyl'?PaperStishProject.vinyl(item):axShelf(item);
  }
  else if(item.kind==='image'){const src=axImageSource(item.src);if(!src)continue;const img=document.createElement('img');img.src=src;img.alt=String(item.alt||'').slice(0,160);img.draggable=false;img.style.width='100%';img.style.height='100%';img.style.objectFit='contain';img.style.borderRadius='inherit';el.append(img)}
  else if(item.kind!=='shape')el.textContent=String(item.text||'').slice(0,2000);
  if(item.kind==='button'){const url=axSafeLink(item.url);if(url){el.href=url;el.target='_blank';el.rel='noopener noreferrer'}}
  itemAppearance(item,el);sc.append(el);axApply(el,item,true);
  if(item.kind==='bookshelf')axRevealBook(el.querySelector('.ax-book-choice:checked'),true);

 }
 if(!free){axMark();return}
 const extent=document.createElement('div');extent.className='ps-ax-extent';extent.setAttribute('aria-hidden','true');
 const a=S.alexandrite,b=axExtent(axItems(),a.height,'base'),w=axExtent(axItems(),a.wideHeight??a.height,'wide');sc.style.setProperty('--ax-base-height',b/100);sc.style.setProperty('--ax-wide-height',w/100);sc.append(extent);axMark();
}
function axModePicker(){
 return '<div class="lbl">Layout mode</div><div class="ps-ax-mode"><button type="button" data-ax-mode="classic" aria-pressed="'+!axActive()+'"><b>Classic</b><small>Structured layout</small></button><button type="button" data-ax-mode="alexandrite" aria-pressed="'+axActive()+'"><b>Alexandrite</b><small>Free placement &amp; layers</small></button></div>';
}
function axModeControls(){
 if(axContentEdit()||axEdit()&&axSelected&&axTargets().some(el=>el.dataset.axId===axSelected))return axControls();
 return axModePicker()+(axActive()?axControls():'<p class="sub">'+(axItems().length?'Double-tap an item to edit it. Your Alexandrite positions are saved.':'Both layouts share the same content.')+'</p>');
}
function axControls(){
 const rows=axTargets(),id=axSelected,root=id?axRecord(id):null,t=axResolved(root||{},axVariant),item=id?axItem(id):null,p=axClean(t);
 const range=(k,label,unit)=>{if(!axActive())return '';const [min,max]=AX_LIMITS[k];return sld(label,'data-ax-range="'+k+'"',p[k],min,max,unit)};
 const layerList=rows.length?rows.map(el=>{const k=el.dataset.axId,rec=axRecord(k);return '<button type="button" data-ax-select="'+esc(k)+'" aria-pressed="'+(id===k)+'"><span>'+esc(axLabel(k))+'</span><small>'+ (axResolved(rec||{},axVariant).hidden?'Hidden':axItem(k)?'Element':'Classic')+'</small></button>'}).join(''):'<p class="sub">Add your first element.</p>';
 if(!id||!rows.some(el=>el.dataset.axId===id))return axLibrary()+'<div class="fr"><span>Full-width published canvas</span><button type="button" class="tg2" data-ax-op="full-width" aria-label="Full-width canvas" aria-pressed="'+(S.alexandrite.fullWidth===true)+'"></button></div>'+sld('Minimum page length','data-ax-page-height',Number(axVariant==='wide'?(S.alexandrite.wideHeight??S.alexandrite.height??100):(S.alexandrite.height??100)),100,2000,'%')+'<div class="lbl">Add independent elements</div><div class="ps-ax-actions"><button type="button" class="btng" data-ax-add="text">+ Text</button><button type="button" class="btng" data-ax-add="shape">+ Shape</button><button type="button" class="btng" data-ax-add="button">+ Button</button><button type="button" class="btng" data-ax-add="image">+ Image</button><button type="button" class="btng" data-go="blocks">Images &amp; blocks</button><button type="button" class="btng" data-go="stickers">Stickers</button><button type="button" class="btng" data-go="links">Links &amp; icons</button></div><div class="fr"><span>Snap to grid</span><button type="button" class="tg2" data-ax-op="snap" aria-label="Snap to grid" aria-pressed="'+(S.alexandrite.snap!==false)+'"></button></div><div class="lbl">Layers</div><div class="ps-ax-layers">' +layerList+'</div>';
 const variant='<div class="lbl">Responsive placement</div><div class="seg"><button type="button" data-ax-variant="base" aria-pressed="'+(axVariant==='base')+'">Base / phone</button><button type="button" data-ax-variant="wide" aria-pressed="'+(axVariant==='wide')+'">Wide (600px+)</button></div><p class="sub">Wide placement inherits base until edited. Content is shared.</p>';
 const placement=axActive()?variant+(item?range('w','Width','%')+(axIsObject(item)?'':range('h','Minimum height','%')):'')+
  range('x',item?'Horizontal position':'Horizontal offset','%')+range('y',item?'Vertical position':'Vertical offset','%')+range('s','Scale','%')+range('r','Rotation','°')+range('opacity','Opacity','%')+range('z','Layer','')+
  '<div class="ps-ax-actions"><button type="button" class="btng" data-ax-op="hide">'+(t?.hidden?'Show':'Hide')+'</button><button type="button" class="btng" data-ax-op="front">Bring forward</button><button type="button" class="btng" data-ax-op="back">Send backward</button>'+(item?'<button type="button" class="btng" data-ax-op="duplicate">Duplicate</button><button type="button" class="btng" data-ax-op="delete">Delete</button>':'<button type="button" class="btng" data-ax-op="reset">Reset position</button>')+'</div>':'';
 const sections=axIsObject(item)?axObjectPanel(item):{};
 if(item&&!axIsObject(item)){
  const content=(!['shape','image'].includes(item.kind)?'<textarea class="field" data-ax-field="text" aria-label="Element text">'+esc(item.text||'')+'</textarea>':'')+(item.kind==='button'?'<input type="url" data-ax-field="url" value="'+esc(item.url||'')+'" placeholder="https://example.com" aria-label="Button destination">':'')+(item.kind==='image'?'<input type="text" data-ax-field="alt" maxlength="160" value="'+esc(item.alt||'')+'" placeholder="Image description" aria-label="Image description"><button type="button" class="btng" data-ax-op="replace-image">Replace original image</button>':'');
  if(content)sections.Content=content;
  if(item.kind==='text')sections.Font=itemFont(item)+'<div class="fr"><span>Font size</span><input type="number" min="10" max="100" data-ax-field="fontSize" value="'+(Number(item.fontSize)||24)+'" aria-label="Font size"></div>';
  sections.Style='<div class="fr"><span>Fill</span><input type="color" data-ax-field="fill" value="'+axColor(item.fill,'#000000')+'"></div><div class="fr"><span>Text color</span><input type="color" data-ax-field="color" value="'+axColor(item.color,'#ffffff')+'"></div>'+
  (item.kind==='button'?'<div class="fr"><span>Font size</span><input type="number" min="10" max="100" data-ax-field="fontSize" value="'+(Number(item.fontSize)||24)+'" aria-label="Font size"></div>':'')+'<div class="fr"><span>Corner radius</span><input type="number" min="0" max="100" data-ax-field="radius" value="'+(Number(item.radius)||0)+'" aria-label="Corner radius"></div>';
 }
 if(['text','image'].includes(item?.kind))sections.Effects=effectsFor(item);
 sections.Layout=placement+axModePicker();
 let title=axLabel(id);
 let pager=item?pages(axItems().filter(x=>x.kind===item.kind),item,'element',next=>{
  axSelect(next.id);axRevealObject($('scroll'),next.id);
 }):null;
 if(item?.kind==='bookshelf'){
  const books=axBooks(item),i=axBookIndex(item);
  title=books[i]?.title||'Book '+(i+1);
  pager=pages(books,books[i],'book',(_,index)=>axSelectBook(item,index));
 }
 return '<div class="ax-inspector">'+inspect('ax-'+(item?.kind||'layer'),title,sections,'objects',pager)+'</div>';
}
function axSelect(id){
 axSelected=id;axMark();
 if(tab===null)syncDelete();
 if(tab==='layout'){
  openSheet('layout',true);
  if(axIsObject(axItem(id)))$('sb').scrollTop=0;
 }
}
// Start in the first clear space at or below the visible part of the canvas.
function axObjectStart(sc,w,kind){
 const frame=sc.getBoundingClientRect(),width=Math.max(1,sc.clientWidth),scale=frame.width/width||1;
 const height=width*w/100*(kind==='vinyl'?.6:.67),gap=28;
 let y=sc.scrollTop+gap;
 const occupied=[...axTargets(),...sc.querySelectorAll('.addrow,.pls')].map(el=>el.getBoundingClientRect()).filter(r=>r.height&&r.width).sort((a,b)=>a.top-b.top);
 for(const rect of occupied){
  const top=(rect.top-frame.top)/scale+sc.scrollTop;
  if(top>=y+height+gap)break;
  y=Math.max(y,top+rect.height/scale+gap);
 }
 return axNumber('y',Math.ceil(y/width*100));
}
function axRevealObject(sc,id){
 const el=axTargets().find(row=>row.dataset.axId===id);
 if(!el||!el.getClientRects().length)return;
 const frame=sc.getBoundingClientRect(),rect=el.getBoundingClientRect(),sheet=$('sheet').getBoundingClientRect();
 const bottom=sheet.right>frame.left&&sheet.left<frame.right?Math.min(frame.bottom,sheet.top):frame.bottom;
 const delta=Math.min(rect.top-frame.top-28,rect.bottom-bottom+28);
 if(delta>0||rect.top<frame.top)sc.scrollTop+=(delta>0?delta:rect.top-frame.top-28)*sc.clientWidth/Math.max(1,frame.width);
}
function axAdd(kind,src=''){
 if((!Object.hasOwn(axObjects,kind)&&!['text','shape','button','image'].includes(kind))||axItems().length>=150){toast('Element limit reached.');return}
 const sc=$('scroll'),width=Math.max(sc.clientWidth,1);
 const id='ax:'+crypto.randomUUID(),item={id,kind,label:({text:'Text',shape:'Shape',button:'Button',image:'Image'})[kind],text:kind==='text'?'Your text':kind==='button'?'Explore':'',url:'',x:10,y:Math.round((sc.scrollTop+60)/width*100),w:80,h:kind==='image'?40:kind==='shape'?25:12,s:100,r:0,opacity:100,z:10,color:'#ffffff',fill:['text','image'].includes(kind)?'':'#333333',radius:kind==='button'?12:0,fontSize:kind==='text'?28:18};
 if(axIsObject(item)){
  const w=kind==='vinyl'?68:84;
  Object.assign(item,{label:axObjects[kind],title:'',x:(100-w)/2,y:axObjectStart(sc,w,kind),w,h:3,fill:'',z:Math.min(100,1+Math.max(9,...axItems().map(t=>axNumber('z',t.z))))});
  if(kind==='vinyl')Object.assign(item,PaperStishProject.musicFields({musicStyle:'vinyl'}));
  else Object.assign(item,{title:'Favorite Books',books:[axBook()],activeBook:0});
 }
 if(kind==='image'){if(!axImageSource(src))return;item.src=src;item.alt=''}S.alexandrite.items=axItems().concat(item);axSelected=id;refresh();if(axIsObject(item)){$('sb').scrollTop=0;axRevealObject(sc,id)}
}
function axSetMode(enabled){
 if(axActive()===enabled)return;
 clearTimeout(ht);pushHist();
 const selected=axItem(axSelected)?.id||null;
 S=axMode(S,enabled);cvOn=false;selC=null;axSelected=selected;playIn=false;
 refresh();pushHist();
 if(selected)axRevealObject($('scroll'),selected);
}
// A selection belongs to one active editing surface. Never fall back to another panel.
let selectedRow=null;
// Canvas taps are independent of the panel being edited. Pointer capture
// can retarget a click (e.g. from an individual social icon to its row).
let canvasPick=null,lastTap=null,press=null;
function canvasTarget(node){
 const el=node.closest('.ps-sticker-edit,[data-social-id],[data-cid],.ps-ax-element,.ps-showcase');
 if(!el)return null;
 const d=el.dataset;
 const id=d.stickerId?'sticker:'+d.stickerId:d.socialId?'social:'+d.socialId:d.cid||d.axId||'shop-card';
 return {el,id};
}
function pickCanvas(target){
 canvasPick=target;
 if(tab===null)axSelected=target?.el.dataset.axId||target?.el.closest('[data-ax-id]')?.dataset.axId||null;
 axMark();syncDelete();
}
function resetTaps(){
 canvasPick=null;lastTap=null;press=null;
}
function editCanvas({el,id}){
 if(id.startsWith('sticker:'))return selectItem('stickers',el.dataset.stickerId);
 if(id.startsWith('social:'))return selectItem('socials',+el.dataset.socialId);
 if(id.startsWith('link:'))return showLink(+id.slice(5));
 if(id.startsWith('blk:'))return selectItem('blocks',+id.slice(4));
 if(axItem(id)){axSelected=id;return openSheet('layout')}
 if(['av','hero','nm','bio'].includes(id))return selectItem('header',null,['nm','bio'].includes(id)?'Details':'Photo');
 if(id==='socs')return openSheet('socials');
 if(id==='banner')return openSheet('banner');
 if(id==='shop-card'){
  shopCardOpen=true;shopView='Shop';openSheet('links');
  const card=$('sb').querySelector('.ps-shop-style');
  if(card)$('sb').scrollTop=Math.max(0,card.offsetTop-30);
 }
}
function bindCanvasTaps(sc){
 document.addEventListener('pointerdown',e=>{
  if(!e.isPrimary){if(press)press.skip=true;lastTap=null;return}
  press=null;
  if(preview||!sc.contains(e.target)||e.button!==0){
   lastTap=null;
   if(canvasPick&&$('sheet').contains(e.target))pickCanvas(null);
   return;
  }
  const target=canvasTarget(e.target);
  if(target?.id!==lastTap?.id)lastTap=null;
  if(!target)return;
  press={target,x:e.clientX,y:e.clientY,pointer:e.pointerId,skip:!!e.target.closest('[data-ax-resize]')};
 },true);
 const rejectDrag=e=>{
  if(press?.pointer!==e.pointerId)return;
  if(e.type==='pointercancel'||Math.hypot(e.clientX-press.x,e.clientY-press.y)>10){
   press.skip=true;lastTap=null;
  }
 };
 sc.addEventListener('pointermove',rejectDrag,true);
 sc.addEventListener('pointerup',rejectDrag,true);
 sc.addEventListener('pointercancel',rejectDrag,true);
 sc.addEventListener('click',e=>{
  if(preview||!$('cpk').hidden||!$('icpk').hidden)return;
  const start=press;
  press=null;
  const target=start?.target||canvasTarget(e.target);
  if(!target){
   if(canvasPick)pickCanvas(null);
   return;
  }
  if(countMode&&target.id.startsWith('link:'))return;
  // Let the radio change event turn a book without opening the inspector.
  if(!e.target.matches('.ax-book-choice'))e.preventDefault();
  e.stopImmediatePropagation();
  if(start?.skip||!target.el.isConnected){lastTap=null;return}
  const {id}=target,now=e.timeStamp;
  const twice=lastTap?.id===id&&now-lastTap.time<=400&&
   Math.hypot(e.clientX-lastTap.x,e.clientY-lastTap.y)<=28;
  // Keyboard and assistive activation have no pointer click count.
  if(twice||(!start&&e.detail===0&&e.isTrusted&&!e.pointerType))return editCanvas(target);
  lastTap={id,time:now,x:e.clientX,y:e.clientY};
  pickCanvas(target);
 },true);
}

function deleteTarget(){
 if(preview)return null;
 if(canvasPick?canvasPick.id.startsWith('sticker:'):tab==='stickers'&&skMode==='edit'){
  const item=canvasPick?skList().find(x=>x.id===canvasPick.el.dataset.stickerId):skCurrent();
  return item&&!item.locked?{list:skList(),item,label:'sticker',sticker:true}:null;
 }
 const id=canvasPick?.id||(axEdit()||axContentEdit()?axSelected:tab==='canvas'&&cvOn?selC:selectedRow);
 if(!id)return null;
 if((canvasPick||axEdit()||axContentEdit())&&axItem(id)){
  const item=axItem(id);
  return {list:axItems(),item,id,label:(axObjects[item.kind]||item.kind).toLowerCase()};
 }
 const [type,key]=id.split(':');
 const list=type==='link'?S.links:type==='blk'?S.blocks:null;
 const item=list?.find(row=>String(row.id)===key);
 if(!item)return null;
 return {list,item,id,label:type==='link'?'link':'content block'};
}
function syncDelete(){
 const button=$('deleteSelected'),target=deleteTarget();
 button.hidden=!target;
 button.title=target?'Delete selected '+target.label:'Delete selected item';
 button.setAttribute('aria-label',button.title);
 for(const el of document.querySelectorAll('.ps-row-selected'))el.classList.remove('ps-row-selected');
 if(canvasPick&&!preview){
  if(!canvasPick.el.classList.contains('ps-ax-selected'))canvasPick.el.classList.add('ps-row-selected');
  return;
 }
 if(tab==='socials'&&openSocial!==null&&!preview){
  for(const el of $('scroll').querySelectorAll('[data-social-id]'))if(el.dataset.socialId===String(openSocial))el.classList.add('ps-row-selected');
 }
 if(!selectedRow||!target||target.id!==selectedRow)return;
 for(const el of $('scroll').querySelectorAll('[data-cid]'))if(el.dataset.cid===selectedRow)el.classList.add('ps-row-selected');
 for(const el of $('sb').querySelectorAll('.lk'))if(rowId(el)===selectedRow)el.classList.add('ps-row-selected');
}
function rowId(el){
 if(tab==='links'&&el?.dataset.id)return 'link:'+el.dataset.id;
 if(tab==='blocks'&&el?.dataset.bid)return 'blk:'+el.dataset.bid;
 return null;
}
function selectRow(e){
 if(tab!=='blocks'||openB!==null)return;
 selectedRow=rowId(e.target.closest('.lk'));
 syncDelete();
}
$('sb').addEventListener('pointerdown',selectRow,true);
$('sb').addEventListener('focusin',selectRow);
function deleteSelection(){
 const target=deleteTarget();
 if(!target||editorSaving)return;
 if(pendingMediaReads){toast('Finish loading your files first.');return}
 const {list,item,id,sticker}=target,index=list.indexOf(item);
 if(index<0)return;
 // Commit any edits still inside the typing debounce window before removing the item.
 clearTimeout(ht);pushHist();
 resetTaps();list.splice(index,1);
 if(sticker){skSelected=null;skMode='layers'}
 else{
  if(id.startsWith('link:')&&openL===item.id)openL=null;
  if(id.startsWith('blk:')&&openB===item.id)openB=null;
  if(S.tr)delete S.tr[id];
  if(S.alexandrite?.positions)delete S.alexandrite.positions[id];
  selectedRow=null;axSelected=null;selC=null;
 }
 pushHist();renderPage();
 if(tab)openSheet(tab,true);
 toast('Deleted. Tap Undo to restore.');
 $('undo').focus({preventScroll:true});
}
$('deleteSelected').addEventListener('click',deleteSelection);

function axBind(){
 bindCanvasTaps($('scroll'));
 bindStickerGestures($('scroll'));
 $('axShortcut')?.addEventListener('click',event=>{
  axSelected=null;openSheet('layout');
  axSetMode(true);
  if(event.detail===0)$('sb').querySelector('[data-ax-mode="alexandrite"]')?.focus({preventScroll:true});
 });
 const panel=$('sb'),sc=$('scroll'),input=document.createElement('input');input.type='file';input.id='psAxImageInput';input.hidden=true;input.accept='image/png,image/jpeg,image/gif,image/webp';document.body.append(input);let replacing=null;
 input.addEventListener('change',()=>{const file=input.files[0],id=replacing;input.value='';replacing=null;if(!file)return;readOriginalImage(file,src=>{if(id){const item=axItem(id);if(item&&item.kind==='image'){item.src=src;refresh()}}else if(axActive())axAdd('image',src)})});
 panel.addEventListener('change',e=>{
  const key=e.target.dataset.axArt;if(!key||!axContentEdit())return;
  const file=e.target.files[0],item=axItem(axSelected),target=axArtwork(item,key);
  e.target.value='';
  if(file&&item?.kind==='bookshelf'&&['newBook','cover','spine'].includes(key))return axBookUpload(item,key,file);
  if(!file||!target)return;
  readOriginalImage(file,src=>{
   if(axItem(item.id)!==item||!axImageSource(src))return;
   target[key]=src;
   if(key==='diskArt'&&item.diskMode==='black')item.diskMode='label';
   refresh();
  });
 });
 panel.addEventListener('click',e=>{
  const obj=e.target.closest('[data-ax-choice],[data-ax-clear],[data-ax-book]');
  if(obj&&axContentEdit()){
   const item=axItem(axSelected),{axChoice:key,value,axClear,axBook}=obj.dataset;
   if(!axIsObject(item))return;
   if(axBook&&item.kind==='bookshelf')return axBookAction(item,axBook);
   if(axClear){const dest=axArtwork(item,axClear);if(dest){
    const reads=axBookReads.get(dest);if(reads)delete reads[axClear];
    dest[axClear]='';
    if(axClear==='cover')delete dest.sampledColor;
   }}
   else if(item.kind==='vinyl'&&Object.hasOwn(PaperStishProject.vinylOptions,key)&&PaperStishProject.vinylOptions[key].some(([v])=>v===value))item[key]=value;
   return refresh();
  }
  const b=e.target.closest('[data-ax-mode],[data-ax-select],[data-ax-add],[data-ax-op],[data-ax-variant]');if(!b)return;
  if(b.dataset.axMode)return axSetMode(b.dataset.axMode==='alexandrite');
  if(b.dataset.axOp==='library'){axSelected=null;axMark();return openSheet('layout',true)}
  if(b.dataset.axOp==='replace-image'&&axContentEdit()&&axItem(axSelected)?.kind==='image'){replacing=axSelected;return input.click()}
  if(!axActive())return;
  if(b.dataset.axVariant){axVariant=b.dataset.axVariant==='wide'?'wide':'base';axMark();return openSheet('layout',true)}
  if(b.dataset.axSelect)return axSelect(b.dataset.axSelect);
  if(b.dataset.axAdd==='image'){replacing=null;return input.click()}
  if(b.dataset.axAdd)return axAdd(b.dataset.axAdd);
  const op=b.dataset.axOp;
  if(op==='snap'){S.alexandrite.snap=S.alexandrite.snap===false;return refresh()}
  if(op==='full-width'){S.alexandrite.fullWidth=!S.alexandrite.fullWidth;return refresh()}
  if(op==='delete')return deleteSelection();
  const root=axRecord(axSelected,true);if(!root)return;const current=axResolved(root,axVariant),t=axEditRecord(axSelected);
  if(op==='hide')t.hidden=!current.hidden;
  else if(op==='front')t.z=axNumber('z',(current.z||0)+1);
  else if(op==='back')t.z=axNumber('z',(current.z||0)-1);
  else if(op==='reset'){if(axVariant==='wide')delete root.wide;else delete S.alexandrite.positions[axSelected]}
  else if(op==='duplicate'&&axItem(axSelected)&&axItems().length<150){const copy={...structuredClone(root),id:'ax:'+crypto.randomUUID(),x:axNumber('x',(root.x||0)+4),y:axNumber('y',(root.y||0)+4)};S.alexandrite.items=axItems().concat(copy);axSelected=copy.id}
  refresh();
 });
 panel.addEventListener('input',e=>{
  const f=e.target,k=f.dataset.axRange,field=f.dataset.axField;if(!axEdit()&&!(field&&axContentEdit()))return;if(f.hasAttribute('data-ax-page-height')){S.alexandrite[axVariant==='wide'?'wideHeight':'height']=Math.min(2000,Math.max(100,Number(f.value)||100));rngUpd(f);return light()}if(!k&&!field)return;
  const t=axRecord(axSelected,true);if(!t)return;
  if(k&&Object.hasOwn(AX_LIMITS,k)){axEditRecord(axSelected)[k]=axNumber(k,Number(f.value));rngUpd(f)}
  if(field&&axItem(axSelected)){
   if(axIsObject(t)&&['title','sub'].includes(field))t[field]=f.value.slice(0,100);
   else if(t.kind==='bookshelf'&&['bookTitle','binding','depth'].includes(field)){
    const book=axBooks(t)[axBookIndex(t)];if(!book)return;
    if(field==='bookTitle'){book.title=f.value.slice(0,100);$('st').textContent=book.title||'Book '+(axBookIndex(t)+1)}
    if(field==='binding'){book.color=axColor(f.value,'#9b372d');book.manualColor=true}
    if(field==='depth'){book.depth=Number(f.value);rngUpd(f)}
   }
   else if(['text','url','alt'].includes(field))t[field]=f.value.slice(0,field==='text'?2000:field==='alt'?160:2048);
   else if(['fill','color'].includes(field))t[field]=axColor(f.value,'#000000');
   else if(field==='radius')t.radius=Math.max(0,Math.min(100,Number(f.value)||0));
   else if(field==='fontSize')t.fontSize=Math.max(10,Math.min(100,Number(f.value)||24));
  }
  light();
 });
 sc.addEventListener('pointerdown',e=>{
  if(!axEdit()||e.button!==0||!e.isPrimary)return;
  const el=e.target.closest('[data-ax-id]');if(!el)return;
  if(e.pointerType!=='mouse'&&e.target.closest('.ax-rail .ax-book'))return;
  const slot=e.target.closest('.ax-shelf-3d .ax-book');
  const id=el.dataset.axId;if(!axValidId(id))return;const resizing=!!e.target.closest('[data-ax-resize]');
  e.preventDefault();e.stopImmediatePropagation();pickCanvas(press?.target||{el,id});
  const initial=axClean(axResolved(axRecord(id)||{},axVariant)),sx=e.clientX,sy=e.clientY,scale=Math.max(sc.getBoundingClientRect().width,1),pointer=e.pointerId;
  let moved=false;
  try{el.setPointerCapture(pointer)}catch{}
  const move=ev=>{if(ev.pointerId!==pointer)return;const dx=ev.clientX-sx,dy=ev.clientY-sy;if(!moved&&Math.abs(dx)+Math.abs(dy)<5)return;moved=true;const t=axEditRecord(id),snap=S.alexandrite.snap!==false?1:0.1;
   if(resizing&&axIsObject(axItem(id))){
    const angle=initial.r*Math.PI/180;
    const delta=(dx*Math.cos(angle)+dy*Math.sin(angle))*100/scale;
    const width=axNumber('w',Math.round(initial.w+delta*100/initial.s));
    t.w=width;
    t.x=axNumber('x',initial.x+(width-initial.w)*(Math.cos(angle)*initial.s/100-1)/2);
   }
   else if(resizing){if(axItem(id)){t.w=axNumber('w',Math.round(initial.w+dx/scale*100));t.h=axNumber('h',Math.round(initial.h+dy/scale*100))}else t.s=axNumber('s',Math.round(initial.s+dx/scale*150))}
   else{t.x=axNumber('x',Math.round((initial.x+dx/scale*100)/snap)*snap);t.y=axNumber('y',Math.round((initial.y+dy/scale*100)/snap)*snap)}axApply(el,axRecord(id),!!axItem(id));
  };
  const end=ev=>{
   if(ev.pointerId!==pointer)return;
   el.removeEventListener('pointermove',move);el.removeEventListener('pointerup',end);el.removeEventListener('pointercancel',end);
   // A short drag can finish before the browser delivers the last move.
   if(ev.type==='pointerup')move(ev);
   if(moved){
    if(press)press.skip=true;lastTap=null;canvasPick=null;
    if(tab===null)axSelected=id;save();renderPage();
    if(tab==='layout'&&axSelected===id)axSelect(id);
   }else if(slot&&ev.type==='pointerup'&&axItem(id)?.kind==='bookshelf'){
    const i=axSlotIndex(slot);
    if(i>=0&&i!==axBookIndex(axItem(id)))axSelectBook(axItem(id),i,true);
   }
  };
  el.addEventListener('pointermove',move);el.addEventListener('pointerup',end);el.addEventListener('pointercancel',end);
 },true);
 sc.addEventListener('change',e=>{
  if(!e.target.matches('.ax-book-choice'))return;
  if(preview){axTurnSound();axRevealBook(e.target);return}
  const item=axItem(e.target.closest('[data-ax-id]')?.dataset.axId);
  if(item?.kind==='bookshelf')axSelectBook(item,axSlotIndex(e.target.parentElement),true);
 });
 sc.addEventListener('click',e=>{
  if(e.target===sc&&!preview){
   if((axEdit()||axContentEdit())&&axSelected)axSelect(null);
   else if(tab==='stickers'&&skSelected){skSelected=null;skMode='layers';openSheet(tab,true)}
   else if(cvOn&&selC){selC=null;renderPage();openSheet(tab,true)}
   else if(selectedRow){selectedRow=null;syncDelete()}
  }
 },true);
}

const liSty=l=>{if((S.listLayout||'list')!=='list')return '';const w=l.w||100,ja=l.ja||'center';if(w>=100)return '';return ` style="width:${w}%;${ja==='left'?'margin-right:auto':ja==='right'?'margin-left:auto':'margin:0 auto'}"`};
const cname=id=>({av:'Avatar',hero:'Cover image',nm:'Name',bio:'Bio',socs:'Social icons',banner:'Banner'})[id]||(id.indexOf('link:')===0?'Link: '+(((S.links.find(l=>l.id==id.slice(5)))||{}).label||''):(id.indexOf('blk:')===0?'Block':id));
function tagCanvas(){const sc=$('scroll'),T=S.tr||{};
 const tag=(el,id)=>{if(!el)return;el.dataset.cid=id;const t=T[id];if(t){el.style.translate=(t.x||0)+'px '+(t.y||0)+'px';el.style.rotate=(t.r||0)+'deg';el.style.scale=String((t.s||100)/100)}else{el.style.translate='';el.style.rotate='';el.style.scale=''}if(!preview&&id===selC)el.classList.add('sel')};
 tag(sc.querySelector('.hero'),'hero');tag(sc.querySelector('.av'),'av');tag(sc.querySelector('.nm'),'nm');tag(sc.querySelector('.bio'),'bio');tag(sc.querySelector('.socs'),'socs');tag(sc.querySelector('.banner'),'banner');
 sc.querySelectorAll('li[data-bid]').forEach(li=>tag(li,'blk:'+li.dataset.bid));
 sc.querySelectorAll('a[data-lid]').forEach(a=>tag(a.closest('li'),'link:'+a.dataset.lid))}
const FD={bw:0,gap:14,h:70,rad:null,fs:20,sh:0,pad:20,av:120,nsz:40};
const fv=k=>{const F=S.fine||{};if(k==='rad')return F.rad!=null?F.rad:(S.shape==='999px'?44:parseInt(S.shape));if(k==='nsz')return F.nsz||parseInt(S.ns);return F[k]!=null?F[k]:FD[k]};
const SL={bw:['Border width',0,8],gap:['Spacing between links',4,40],h:['Button height',44,120],rad:['Corner radius',0,44],fs:['Text size',13,28],sh:['Shadow',0,40],pad:['Side margin',8,40],av:['Avatar size',72,200],nsz:['Name size',24,80]};
const slider=k=>{const [n,mn,mx]=SL[k],v=fv(k);return `<div class="fr" style="margin:16px 0 8px"><span>${n}</span><small style="margin:0" id="sv_${k}">${v}px</small></div><input type="range" class="rng" data-sl="${k}" min="${mn}" max="${mx}" value="${v}" style="--p:${(v-mn)/(mx-mn)*100}%" aria-label="${n}">`};
const FOOT='';
const hex=v=>/^#[0-9a-f]{6}$/i.test(v)?v:'#000000';
const cprow=(n,k,v)=>{v=hex(v);return `<div class="fr"><span>${n}</span><button class="cp" data-pick="${k}" data-title="${n}" aria-label="${n}: ${v}"><b style="background:${v}"></b><span>${v.toUpperCase()}</span></button></div>`};
const tog=(on,act,l)=>`<button class="tg2" aria-pressed="${on}" data-act="${act}" aria-label="${l}"></button>`;
let tab=null,tt='c';const DICE='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="8" cy="8" r="1.2" fill="currentColor"/><circle cx="16" cy="8" r="1.2" fill="currentColor"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/><circle cx="8" cy="16" r="1.2" fill="currentColor"/><circle cx="16" cy="16" r="1.2" fill="currentColor"/></svg>',BRUSH='<svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="#9a9a9f" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M20 4c-5 2-9 6-10 10l2 2c4-1 8-5 10-10zM9.5 14.5C7 14.5 6 16 6 18c0 1-1 2-2 2 3 1 7 0 7-3"/></svg>';
const NAV=[['header','Profile'],['links','Links'],['add','Add'],['design','Design'],['stickers','Stickers'],['more','More']];
const studioPaths={
 header:'M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1',
 links:'M10 14a4.5 4.5 0 0 0 6.4 0l3.2-3.2a4.5 4.5 0 0 0-6.4-6.4L11.5 6M14 10a4.5 4.5 0 0 0-6.4 0l-3.2 3.2a4.5 4.5 0 0 0 6.4 6.4l1.7-1.6',
 design:'M12 3a9 9 0 1 0 0 18c3 0 0-4 3-4h2a4 4 0 0 0 4-4c0-6-4.5-10-9-10ZM7.5 11v.4M10 7.5v.4M15 8v.4M17.5 12v.4',
 add:'M12 4v16M4 12h16',stickers:'M14 21H7a4 4 0 0 1-4-4V7a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4v7zM14 21v-5a2 2 0 0 1 2-2h5',
 more:'M4 12h.3M12 12h.3M20 12h.3', find:'M16 16l5 5M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0',
 theme:'M3 4h18v16H3zM3 10h18M10 10v10',style:'M4 6h5m4 0h7M4 18h9m4 0h3M13 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0M17 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
 wallpaper:'M3 4h18v16H3zM3 17l6-6 4 4 3-3 5 5M15 8h.2',colors:'M12 3C8 8 5 11 5 14a7 7 0 1 0 14 0c0-3-3-6-7-11ZM9 14q0 2 2 3',
 text:'M4 7V4h16v3M12 4v16M8 20h8',buttons:'M8 6h8a6 6 0 0 1 0 12H8A6 6 0 0 1 8 6ZM10 12h4',
 layout:'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',motion:'M7 4l13 8-13 8Z',
 blocks:'M3 7l9-4 9 4-9 4zM3 12l9 4 9-4M3 17l9 4 9-4',socials:'M9 7a3 3 0 1 1-6 0 3 3 0 1 1 6 0M3 20v-3a4 4 0 0 1 8 0v3M15 5a3 3 0 0 1 0 6M15 14a5 5 0 0 1 5 5',
 banner:'M4 20V3m0 2c5-4 10 4 16 0v10c-6 4-11-4-16 0',canvas:'M12 2v20M2 12h20M9 5l3-3 3 3M9 19l3 3 3-3M5 9l-3 3 3 3M19 9l3 3-3 3',
 code:'M7 6l-6 6 6 6M17 6l6 6-6 6M14 3l-4 18',footer:'M3 4h18v16H3zM3 14h18',stats:'M4 20V9m8 11V3m8 17v-6',
 history:'M3 4v6h6M3 10a9 9 0 1 1 2 8M12 7v5l3 2',settings:'M12 2l9 5v10l-9 5-9-5V7zM16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
 countdown:'M12 7v5l4 2M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0',music:'M9 17V6l11-2v11M9 17a3 3 0 1 1-6 0 3 3 0 1 1 6 0M20 15a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 arrow:'M9 5l7 7-7 7',shuffle:'M3 6h2c6 0 8 12 14 12h2m-3-3 3 3-3 3M3 18h2c2 0 3-1 4-3m6-6c1-2 2-3 4-3h2m-3-3 3 3-3 3',
 discard:'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7'
};
const studioIcon=k=>`<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="${k==='more'?3.4:1.75}" stroke-linecap="round" stroke-linejoin="round"><path d="${studioPaths[k]}"/></svg>`;
const GROUPS={add:{label:'Add',keys:['links','blocks','socials','banner']},design:{label:'Design',keys:['theme','header','style','wallpaper','colors','text','buttons','layout','motion']},more:{label:'More',keys:['canvas','code','footer','stats','history','settings']}};
const groupOf=k=>{for(const h in GROUPS)if(GROUPS[h].keys.includes(k))return {hub:h,label:GROUPS[h].label,keys:GROUPS[h].keys};return null};
const navOn=k=>{if(!tab)return false;if(tab==='links'||tab==='header')return tab===k;if(tab==='find')return k==='more';if(tab===k)return true;const g=groupOf(tab);return !!(g&&g.hub===k)};
const TABS=[['stickers','Stickers'],['links','Links'],['blocks','Blocks'],['theme','Theme'],['header','Profile'],['style','Style'],['wallpaper','Wallpaper'],['colors','Colors'],['text','Text'],['buttons','Buttons'],['layout','Layout'],['canvas','Canvas'],['motion','Motion'],['code','Code'],['socials','Socials'],['banner','Banner'],['footer','Footer'],['stats','Test clicks'],['history','History'],['settings','Settings']];
let tm;function toast(m){const t=$('toast');t.textContent=m;t.classList.add('on');clearTimeout(tm);tm=setTimeout(()=>t.classList.remove('on'),1800)}

// Original, scalable sticker artwork. Only IDs (not copies of built-in images) are saved.
const SK_ART=[
['sparkle','Silver sparkles','Chrome','<path fill="url(#metal)" stroke="#555" d="M47 3Q49 43 83 48Q49 52 47 91Q43 52 9 48Q43 44 47 3Z"/><path fill="#222" d="M83 3Q84 16 96 17Q84 19 83 31Q81 19 69 17Q81 16 83 3Z"/>'],
['heart','Liquid heart','Chrome','<path fill="url(#metal)" stroke="#333" stroke-width="2" d="M50 91C38 76 5 58 7 30C9 6 39 4 50 26C61 4 91 6 93 30C95 58 62 76 50 91Z"/><path fill="none" stroke="#fff" stroke-width="3" d="M17 31C18 16 34 15 44 32M59 28Q79 9 84 32"/>'],
['star','Chrome star','Chrome','<path fill="url(#metal)" stroke="#333" stroke-width="2" d="M50 4L62 35 96 37 70 60 79 94 50 73 21 94 30 60 4 37 38 35Z"/><path fill="none" stroke="#eee" stroke-width="2" d="M50 4V54L96 37M50 54L79 94M50 54L21 94M50 54L4 37"/>'],
['orbit','Star orbit','Y2K Gothic','<ellipse cx="50" cy="51" rx="44" ry="18" transform="rotate(-27 50 51)" fill="none" stroke="#171717" stroke-width="3"/><path fill="#171717" d="M76 7Q77 23 92 25Q77 27 76 43Q74 27 59 25Q74 23 76 7ZM25 61Q26 74 39 76Q26 78 25 91Q23 78 10 76Q23 74 25 61Z"/>'],
['cross','Ornate cross','Y2K Gothic','<path fill="url(#metal)" stroke="#111" stroke-width="1.6" d="M50 2L59 15 54 23 55 36 70 36 79 26 96 45 79 57 70 49 55 49 55 77 63 87 50 98 37 87 45 77 45 49 30 49 21 57 4 45 21 26 30 36 45 36 46 23 41 15Z"/><path fill="none" stroke="#fff" d="M50 12V88M17 44H83"/>'],
['lace','Gothic corner','Y2K Gothic','<g fill="none" stroke="#171717" stroke-width="2"><path d="M5 6Q22 33 39 7Q58 32 77 6Q94 19 94 48Q73 64 94 81M8 15Q47 3 84 15V92M12 9Q12 41 40 22Q54 5 32 7Q5 13 22 38Q45 50 57 17M82 24Q49 29 64 52Q86 64 84 43Q68 32 68 65Q74 91 87 71"/><path d="M15 22V70M34 25V48M59 18V35M85 50V97"/><circle cx="15" cy="73" r="3"/><circle cx="34" cy="51" r="2"/><circle cx="85" cy="94" r="2"/></g>'],
['pixel','Pixel heart','Y2K Gothic','<path fill="#171717" d="M10 20H20V10H40V20H60V10H80V20H90V50H80V60H70V70H60V80H50V90H40V80H30V70H20V60H10Z"/><path fill="#fff" d="M20 30V20H40V30H60V20H80V50H70V60H60V70H50V80H40V70H30V60H20Z"/>'],
['crack','Cracked glass','Y2K Gothic','<g stroke="#555" stroke-width=".9" fill="none"><path d="M49 49L7 3M49 49L60 0M49 49L99 16M49 49L100 70M49 49L63 99M49 49L0 87M49 49L0 41M49 49L21 99M49 49L88 99M49 49L29 0"/><path d="M32 32L53 27 75 39 74 55 62 70 39 66 25 54ZM17 17L58 14 88 32 88 60 72 87 30 80 11 50Z"/></g>'],
['bow','Pink satin bow','Bows','<path fill="url(#pink)" stroke="#a75178" d="M48 44Q14 8 5 23L8 68Q28 75 48 56L22 96 42 86 50 59 65 91 86 94 56 54Q82 74 94 63L96 24Q87 7 54 44Z"/><rect x="43" y="40" width="14" height="20" rx="5" fill="#e79bb9" stroke="#ab547d"/><path fill="none" stroke="#fff" opacity=".7" d="M13 28Q31 35 43 47M58 46Q75 28 88 28"/>'],
['silverbow','Silver ribbon','Bows','<path fill="url(#metal)" stroke="#333" d="M48 43Q14 9 6 25L9 67Q29 71 48 56L23 94 43 82 51 58 64 88 85 93 57 54Q80 71 93 63L95 25Q87 11 54 43Z"/><rect x="43" y="39" width="15" height="21" rx="5" fill="url(#metal)" stroke="#555"/>'],
['butterfly','Monarch butterfly','Nature','<g fill="#e5a6bd" stroke="#171717" stroke-width="2"><path d="M48 49C28 1 2 3 6 31Q7 53 33 61Q7 62 14 84Q34 99 48 59Z"/><path d="M52 49C72 1 98 3 94 31Q93 53 67 61Q93 62 86 84Q66 99 52 59Z"/><path fill="#222" d="M48 42Q50 34 52 42L54 74Q50 83 46 74Z"/><path fill="none" d="M48 42L40 28M52 42L60 28M9 21L47 52 18 78M91 21L53 52 82 78M8 40L45 55 27 88M92 40L55 55 73 88"/></g>'],
['daisy','Daisy','Nature','<g fill="#fffdf4" stroke="#c7c7b7">'+Array.from({length:10},(_,i)=>'<ellipse cx="50" cy="23" rx="12" ry="22" transform="rotate('+(i*36)+' 50 50)"/>').join('')+'</g><circle cx="50" cy="50" r="14" fill="#e5b72f" stroke="#af8229"/>'],
['flower','Pink blossom','Nature','<g fill="#f4b9d1" stroke="#db88ae">'+Array.from({length:5},(_,i)=>'<ellipse cx="50" cy="30" rx="23" ry="26" transform="rotate('+(i*72)+' 50 50)"/>').join('')+'</g><circle cx="50" cy="50" r="11" fill="#f8e293"/><g stroke="#a44770"><path d="M50 38V62M38 50H62M41 41L59 59M59 41L41 59"/></g>'],
['leaf','Botanical sprig','Nature','<path stroke="#496442" stroke-width="3" fill="none" d="M27 96Q57 49 75 4"/><g fill="#7c9b65" stroke="#496442"><path d="M52 54Q3 49 13 19Q44 16 52 54ZM58 45Q94 41 94 13Q65 6 58 45ZM38 77Q0 76 5 49Q33 46 38 77ZM44 69Q83 70 91 45Q61 35 44 69Z"/></g>'],
['arrow','Curved arrow','Doodles','<path fill="none" stroke="#171717" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" d="M8 78Q20 25 91 23M65 9L91 23 72 43"/>'],
['sketchheart','Ink heart','Doodles','<path fill="none" stroke="#171717" stroke-width="5" stroke-linecap="round" d="M49 88Q3 56 10 30Q20 5 50 30Q77 5 89 27Q104 55 49 88Z"/>'],
['scribble','Scribbled star','Doodles','<path fill="none" stroke="#171717" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" d="M49 5L77 95 4 36 96 37 20 95 49 5 70 88 12 40 87 40"/>'],
['smile','Smiley','Doodles','<circle cx="50" cy="50" r="43" fill="#ffe75b" stroke="#111" stroke-width="4"/><path fill="#fff" stroke="#111" stroke-width="3" d="M16 43Q17 21 32 21Q47 21 46 43ZM54 43Q54 21 69 21Q84 21 84 43Z"/><circle cx="37" cy="30" r="6"/><circle cx="74" cy="30" r="6"/><path d="M20 56H80Q74 84 50 85Q26 84 20 56Z" fill="#7c163e" stroke="#111" stroke-width="3"/><path fill="#f49ec5" d="M39 80Q54 61 68 76Q54 88 39 80Z"/>'],
['paper','Torn paper','Vintage','<path fill="#e8dcc3" stroke="#b8ab97" d="M7 19L15 13 21 20 32 14 47 20 57 13 67 20 88 16 95 29 89 40 95 52 89 64 95 77 81 85 71 79 58 86 43 80 29 85 17 79 5 82 10 68 4 55 10 42 4 29Z"/><path stroke="#c6baa4" stroke-width="1" d="M12 35L86 31M15 58L91 54"/>'],
['stamp','Postage stamp','Vintage','<rect x="6" y="12" width="88" height="76" rx="4" fill="#f2e5d4" stroke="#736a5d" stroke-width="5" stroke-dasharray="2 4"/><rect x="15" y="21" width="70" height="58" fill="#b1c2aa" stroke="#655c4d"/><path fill="#657d67" d="M16 78L34 44 49 60 65 35 84 78Z"/><circle fill="#f7d881" cx="70" cy="31" r="8"/>'],
['follow','Follow','Creator essentials','<path fill="#eaaad6" stroke="#201b26" stroke-width="3" d="M5 39L18 21 85 14 96 36 87 70 21 88 4 67Z"/><text x="50" y="58" font-size="19" font-weight="900" font-family="Arial,sans-serif" text-anchor="middle" fill="#201b26" transform="rotate(-8 50 50)">FOLLOW</text>'],
['subscribe','Subscribe','Creator essentials','<rect x="3" y="29" width="94" height="42" rx="18" fill="#f4b5c8" stroke="#211b25" stroke-width="3"/><text x="50" y="55" font-size="13" font-weight="900" font-family="Arial,sans-serif" text-anchor="middle">SUBSCRIBE</text>'],
['comment','Comment','Creator essentials','<path fill="#f4a9c9" stroke="#211b25" stroke-width="3" d="M11 16H89Q97 16 97 25V68Q97 77 89 77H53L31 94 34 77H11Q3 77 3 68V25Q3 16 11 16Z"/><g fill="#a62454"><circle cx="27" cy="46" r="7"/><circle cx="50" cy="46" r="7"/><circle cx="73" cy="46" r="7"/></g>'],
['new','New video','Creator essentials','<path fill="#f9a4c8" stroke="#221e2b" stroke-width="3" d="M50 3L61 17 78 7 81 27 97 32 87 49 98 65 79 71 77 92 59 84 50 98 38 83 19 92 19 72 3 66 13 50 2 34 21 27 22 8 39 18Z"/><g font-family="Arial,sans-serif" font-weight="900" text-anchor="middle" fill="#251e2b"><text x="50" y="43" font-size="21">NEW</text><text x="50" y="65" font-size="19">VIDEO</text></g>']
];
const SK_PACKS=['Y2K Gothic','Chrome','Bows','Nature','Doodles','Vintage','Creator essentials'];
const skMap=new Map(SK_ART.map(([id,name,pack,art])=>[id,{id,name,pack,src:'data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="metal" x2="1" y2="1"><stop stop-color="#fff"/><stop offset=".22" stop-color="#777"/><stop offset=".43" stop-color="#eaeaea"/><stop offset=".58" stop-color="#424242"/><stop offset=".8" stop-color="#eee"/><stop offset="1" stop-color="#888"/></linearGradient><linearGradient id="pink" x2="1" y2="1"><stop stop-color="#fde6ed"/><stop offset=".45" stop-color="#c96193"/><stop offset=".7" stop-color="#f9c4d8"/><stop offset="1" stop-color="#a83e6d"/></linearGradient></defs>'+art+'</svg>')}]));
let skSelected=null,skMode='all',skQuery='',skPack='';
const skList=()=>Array.isArray(S.stickers)?S.stickers:[];
const skCurrent=()=>skList().find(x=>x.id===skSelected);
const skClamp=(v,min,max,fallback)=>Number.isFinite(Number(v))?Math.min(max,Math.max(min,Number(v))):fallback;
const skSource=x=>skMap.get(x.asset)?.src||(/^data:image\/(?:jpeg|png|gif|webp);base64,[a-z0-9+/=]+$/i.test(x.src||'')?x.src:'');
const skName=x=>skMap.get(x.asset)?.name||'Uploaded sticker';
const skStars=()=>Array.isArray(S.starredStickers)?S.starredStickers:[];
function skPlace(el,x,width){
 el.style.left=skClamp(x.x,0,100,50)+'%';el.style.top=(skClamp(x.y,0,4000,25)/100*width)+'px';el.style.width=skClamp(x.size,8,85,22)+'%';el.style.opacity=skClamp(x.opacity,0,100,100)/100;
 el.style.transform='translate(-50%,-50%) rotate('+skClamp(x.rotation,-180,180,0)+'deg) scaleX('+(x.flip?-1:1)+')';
}
function skRender(){
 const sc=$('scroll');sc.querySelectorAll('.ps-sticker').forEach(el=>el.remove());
 skList().forEach((x,i)=>{const src=skSource(x);if(!src)return;
 const el=document.createElement('img');el.className='ps-sticker';el.src=src;el.alt=skName(x);el.draggable=false;el.dataset.stickerId=x.id;
 skPlace(el,x,sc.clientWidth);el.style.zIndex=String(2+i);if(!preview&&tab==='stickers'&&skSelected===x.id)el.classList.add('ps-sticker-selected');
 if(!preview){el.tabIndex=0;el.setAttribute('role','button');el.setAttribute('aria-label','Select '+skName(x));el.classList.add('ps-sticker-edit');}
 sc.append(el);
 });
}
function skAdd(asset,src=''){
 if(skList().length>=60){toast('Up to 60 stickers per profile.');return}
 const sc=$('scroll'),x={id:crypto.randomUUID(),asset,src,x:50,y:Math.max(12,Math.min(4000,(sc.scrollTop+Math.min(sc.clientHeight*.23,130))/Math.max(sc.clientWidth,1)*100)),size:22,rotation:0,opacity:100,flip:false,locked:false};
 if(!Array.isArray(S.stickers))S.stickers=[];S.stickers.push(x);skSelected=x.id;skMode='edit';refresh();
}
function skGrid(){
 const q=skQuery.trim().toLowerCase(),stars=new Set(skStars());
 const items=[...skMap.values()].filter(x=>(skMode!=='starred'||stars.has(x.id))&&(!skPack||x.pack===skPack)&&(!q||(x.name+' '+x.pack).toLowerCase().includes(q)));
 const tile=x=>'<div class="ps-sk-tile"><button type="button" data-sk-add="'+x.id+'" aria-label="Add '+esc(x.name)+'"><img src="'+esc(x.src)+'" alt="'+esc(x.name)+'"></button><button type="button" class="ps-sk-star" data-sk-star="'+x.id+'" aria-label="'+(stars.has(x.id)?'Unstar ':'Star ')+esc(x.name)+'" aria-pressed="'+stars.has(x.id)+'">'+(stars.has(x.id)?'★':'☆')+'</button></div>';
 if(!items.length)return '<p class="ps-sk-empty">No matching stickers.</p>';
 return (q||skPack||skMode==='starred')?'<div class="ps-sk-grid">'+items.map(tile).join('')+'</div>':SK_PACKS.map(p=>'<section class="ps-sk-pack"><button class="ps-sk-pack-title" data-sk-pack="'+esc(p)+'">'+esc(p)+' <span>›</span></button><div class="ps-sk-grid">'+items.filter(x=>x.pack===p).map(tile).join('')+'</div></section>').join('');
}
function skSheet(){
 const x=skCurrent();if(skMode==='edit'&&x)return stickerPanel(x);
 if(skMode==='layers')return ['Stickers','<div class="ps-sk-actions"><button data-sk-mode="all">‹ Library</button></div><div class="ps-sk-layers">'+(skList().length?[...skList()].reverse().map(x=>'<button data-sk-select="'+esc(x.id)+'"><img src="'+esc(skSource(x))+'" alt=""><span>'+esc(skName(x))+(x.locked?' · Locked':'')+'</span><span>›</span></button>').join(''):'<p class="ps-sk-empty">No stickers on this page yet.</p>')+'</div>'];
 return ['Stickers','<div class="ps-sk-search"><input type="search" id="skQuery" placeholder="Search stickers" aria-label="Search stickers" value="'+esc(skQuery)+'"></div><div class="ps-sk-tabs"><button data-sk-mode="all" aria-pressed="'+(skMode==='all')+'">All stickers</button><button data-sk-mode="starred" aria-pressed="'+(skMode==='starred')+'">Starred</button></div><div class="ps-sk-actions"><button data-sk-op="upload">＋ Upload sticker</button><button data-sk-mode="layers">Layers ('+skList().length+')</button></div>'+(skPack?'<button class="ps-sk-back" data-sk-pack="">‹ All packs</button>':'')+'<div id="skResults">'+skGrid()+'</div>'];
}

const profileShop=PaperStishProject.open('dashboard').state.shop;
let shopCardOpen=false,shopView=null;
const hasShopCard=()=>profileShop?.enabled!==false&&(profileShop?.products||[]).some(p=>!p.hidden);
const shopCardState=()=>S.shopCard||(S.shopCard={});
function renderPage(){
 if(canvasPick&&canvasPick.el.isConnected)canvasPick=null;
 const pg=$('page'),sc=$('scroll'),y=sc.scrollTop;
 pg.style.background=wallFull(S.wall);
 pg.style.setProperty('--pt',S.pt);pg.style.setProperty('--btn',S.btn);pg.style.setProperty('--bt',S.bt);
 const F=S.fine||{};pg.style.setProperty('--r',F.rad!=null?F.rad+'px':S.shape);pg.style.setProperty('--gap',(F.gap??14)+'px');pg.style.setProperty('--h',(F.h??70)+'px');pg.style.setProperty('--fs',(F.fs??20)+'px');pg.style.setProperty('--pad',(F.pad??20)+'px');pg.style.setProperty('--av',(F.av??120)+'px');pg.style.setProperty('--ns',F.nsz?F.nsz+'px':S.ns);const shv=F.sh||0;pg.style.setProperty('--sh2',shv?`0 ${Math.round(shv/3)}px ${shv}px ${F.shc||'rgba(0,0,0,.35)'}`:'0 0 #0000');pg.style.setProperty('--bw',(F.bw||0)+'px');pg.style.setProperty('--bc',F.bc||S.btn);
 const sv=(n,v)=>v==null?pg.style.removeProperty(n):pg.style.setProperty(n,v),px=(e,k)=>EV(e,k)!=null?EV(e,k)+'px':null;
 sv('--nm-c',EV('name','c'));sv('--nm-fs',px('name','fs'));sv('--nm-fw',EV('name','fw'));sv('--nm-ff',EV('name','ff')!=null?fontCss(EV('name','ff')):null);sv('--nm-ls',px('name','ls'));sv('--nm-pt',px('name','pt'));sv('--nm-pb',px('name','pb'));
 sv('--bio-c',EV('bio','c'));sv('--bio-fs',px('bio','fs'));sv('--bio-ff',EV('bio','ff')!=null?fontCss(EV('bio','ff')):null);sv('--bio-lh',EV('bio','lh')!=null?EV('bio','lh')/100:null);sv('--bio-op',EV('bio','op')!=null?EV('bio','op')/100:null);sv('--bio-pt',px('bio','pt'));sv('--bio-pb',px('bio','pb'));
 sv('--av-r',EV('avatar','r')!=null?EV('avatar','r')+'%':null);sv('--av-bw',px('avatar','bw'));sv('--av-bc',EV('avatar','bc'));sv('--av-sh',EV('avatar','sh')?`0 ${Math.round(EV('avatar','sh')/3)}px ${EV('avatar','sh')}px rgba(0,0,0,.4)`:null);
 sv('--soc-c',EV('socials','c'));sv('--soc-sz',px('socials','sz'));sv('--soc-gp',px('socials','gp'));sv('--bn-fs',px('banner','fs'));sv('--bn-r',px('banner','r'));sv('--bn-mt',px('banner','mt'));pg.style.setProperty('--font',fontCss(S.font));sv('--button-ff',S.buttonFont!=null?fontCss(S.buttonFont):null);pg.style.setProperty('--tc',S.tc||S.pt);pg.style.setProperty('--tf',S.altFont?fontCss(S.tfont):'inherit');
 pg.className='card '+S.btnStyle+' lay-'+S.layout+' an-'+S.anim+' fx-'+S.fx+(S.fine&&S.fine.bw>0?' bd':'')+(cvOn&&!preview?' canvas-on':'')+(S.hideLogo?' no-logo':'')+(S.hideShare?' no-share':'')+(playIn?' play':'');
 const wide=S.layout==='hero'&&PaperStishProject.heroPortrait(S.image);
 const avatar=wide||PaperStishProject.avatar(S.image,S.name);
 // Render one photo so the editor, visitor preview and published snapshot share its crop.
 const photoClass=wide?'hero ps-wide-portrait':S.layout==='hero'?'hero':'av';
const now=Date.now(),N=S.links.length,bAt=i=>(S.blocks||[]).filter(b=>Math.min(b.at||0,N)===i).map(b=>`<li class="stg wide" data-open="blocks" data-bid="${b.id}">${blk(b)}</li>`).join(''),items=bAt(0)+S.links.map((l,li)=>{const d=PL(l.type),st=l.hide?'Hidden':l.from&&now<new Date(l.from).getTime()?'Scheduled':(l.to&&now>new Date(l.to).getTime()?'Expired':'');
 if(preview&&(st||!l.url?.trim()))return bAt(li+1);const sty=(l.bg?`background:${l.bg};--cut:${l.bg};`:'')+(l.tx?`color:${l.tx};`:'')+(l.r?`border-radius:${l.r};`:'');
 return `<li class="stg"${liSty(l)}><a class="pl${l.feat?' feat':''} al-${l.al||S.btnAlign||'left'} ip-${l.ip||S.iconPos||'left'}${l.fx?' lfx-'+l.fx:''}${st?' dim':''}" style="${sty}" href="${esc(href(l))}" target="_blank" rel="noopener" data-open="links" data-lid="${l.id}">${l.thumb?`<img class="th" src="${l.thumb}" alt="">`:(l.ip||S.iconPos)==='none'?'':`<i class="pic">${iconOf(l)}</i>`}<span>${esc(l.label||d[0])}</span>${l.badge?`<em class="bdg" style="background:${l.bc||'#8a5bf6'}">${esc(l.badge)}</em>`:''}${st?`<em class="sch">${st}</em>`:''}</a></li>`+bAt(li+1)}).join('');
 sc.innerHTML=`<div class="${photoClass} stg ps-header-photo" data-open="header"><img src="${esc(avatar)}" alt="" draggable="false"></div>
 ${S.titleStyle==='logo'&&S.logo?`<div class="nm stg logo" data-open="header"><img src="${S.logo}" alt="${esc(S.name)}"></div>`:`<h1 class="nm stg" data-open="header">${esc(S.name||(preview?'':'Your name'))}</h1>`}<p class="bio stg" data-open="header">${esc(S.bio)}</p>${(()=>{const ic=S.socOn!==false?(S.socials||[]).filter(x=>x.url||!preview).map(x=>{const st=S.socStyle||'both',nm=esc(x.name||'');return `<a class="soc ${x.iconOff?"names":st}${x.url?'':' nourl'}" target="_blank" rel="noopener" href="${esc(hrefS(x))}" data-open="socials" ${preview?'':`data-social-id="${x.id}"`} aria-label="${nm||'Link'}" style="--cut:${S.wall.a}">${st==='names'||x.iconOff?'':'<i class="ix-social">'+iconOf(x)+'</i>'}${(st!=='icons'||x.iconOff)&&(nm||x.iconOff)?`<span>${nm||"Link"}</span>`:''}</a>`}).join(''):'';const bn=S.banner;return (ic?`<div class="socs stg">${ic}</div>`:'')+(bn&&bn.on&&bn.text?`<div class="banner stg" data-open="banner" style="background:${bn.bg};color:${bn.fg}">${esc(bn.text)}</div>`:'')})()}
 ${preview?'':'<div class="addrow stg"><button class="addpill" data-open="links">+ Add link</button></div>'}
 ${PaperStishShop.profile(profileShop,items?`<ul class="pls ${S.listLayout||'list'}">${items}</ul>`:axItems().length?'':'<p class="empty">No links yet</p>','ps-store',!!items,S.btn,{preview:S.shopCard||{},active:shopView},S.bt)}${S.hideFooter?'':FOOT}`;
 const blockMap=new Map((S.blocks||[]).map(b=>[String(b.id),b]));
 for(const el of sc.querySelectorAll('li[data-bid]')){
  const block=blockMap.get(el.dataset.bid);
  if(block)itemAppearance(block,el.querySelector('.blk'));
 }
 sc.scrollTop=y;skRender();tickCd();tagCanvas();axRender();applyCss();if(axActive()||axItems().length)sc.scrollTop=y;syncBar();let n=0;sc.querySelectorAll('.stg').forEach(el=>{if(el.offsetParent!==null)el.style.setProperty('--d',(n++*80)+'ms')});playIn=false;renderTb();
}
function renderTb(){
 syncDelete();
 const gem=$('axShortcut');
 if(gem){
  gem.dataset.active=String(axActive());
  gem.setAttribute('aria-expanded',String(tab==='layout'&&axActive()));
  gem.title=axActive()?'Open Alexandrite tools':'Open Alexandrite';
  gem.setAttribute('aria-label',gem.title);
 }
 // Keep the same buttons and keyboard focus across canvas repaints.
 const tools=$('tb');
 if(!tools.childElementCount)tools.innerHTML=NAV.map(([k,n])=>
  `<button type="button" data-tab="${k}" aria-controls="sheet"><span class="tile">${studioIcon(k)}</span>${n}</button>`).join('');
 for(const b of tools.children)b.setAttribute('aria-pressed',String(navOn(b.dataset.tab)));
}
const pr=(on)=>`aria-pressed="${on}"`;
const swatches=(list,cur,act,k)=>list.map(c=>`<button class="sw" style="background:${c}" ${pr(cur.toLowerCase()===c)} data-act="${act}" data-k="${k||''}" data-v="${c}" aria-label="${c}"></button>`).join('');
let fontQuery='',fontCategory='All',fontMode='all',fontLimit=12,fontTarget='page';
const fontStars=()=>Array.isArray(S.starredFonts)?S.starredFonts:[];
const currentFont=()=>fontTarget==='title'?(EV('name','ff')??(S.altFont?S.tfont:S.font)):fontTarget==='bio'?(EV('bio','ff')??S.font):fontTarget==='buttons'?(S.buttonFont??S.font):S.font;
const fontOptions=()=>FONTS.map((f,i)=>({id:i,name:f[0],category:globalThis.PaperStishFonts?.entry(i)?.category||(i===5?'Uploaded':'Classic')})).filter(f=>f.id!==5||S.cfont);
function fontResults(){
 const q=fontQuery.trim().toLowerCase(),stars=new Set(fontStars());
 const rows=fontOptions().filter(f=>(fontCategory==='All'||f.category===fontCategory)&&(fontMode==='all'||(fontMode==='starred'?stars.has(f.id):f.id===5))&&(!q||(f.name+' '+f.category).toLowerCase().includes(q)));
 const selected=Number(currentFont()),visible=rows.slice(0,fontLimit);
 return (visible.length?'<div class="ps-font-grid">'+visible.map(f=>`<div class="ps-font-tile"><button type="button" data-font-choice="${f.id}" aria-label="Select ${esc(f.name)}" aria-pressed="${selected===f.id}"><span class="ps-font-sample" style="font-family:${esc(fontCss(f.id))}">Aa</span><span>${esc(f.name)}</span><small data-font-status="${f.id}"></small></button><button type="button" data-font-star="${f.id}" aria-label="${stars.has(f.id)?'Unstar ':'Star '}${esc(f.name)}" aria-pressed="${stars.has(f.id)}">${stars.has(f.id)?'★':'☆'}</button></div>`).join('')+'</div>':'<p class="ps-font-empty">No fonts found.</p>')+(rows.length>fontLimit?`<button type="button" class="ps-font-more" data-font-more>Show more (${rows.length-fontLimit})</button>`:'');
}
function checkFontPreviews(){document.querySelectorAll('[data-font-status]').forEach(el=>{const id=Number(el.dataset.fontStatus);if(id>=6)globalThis.PaperStishFonts?.load(id).then(ok=>{if(el.isConnected&&!ok)el.textContent='Preview unavailable'})})}
function fontLibrary(){
 const cats=['All',...new Set(fontOptions().map(f=>f.category))];
 return `<div class="ps-font-library"><div class="fr"><span>Apply font to</span><select class="field" data-font-target aria-label="Apply font to">${[['page','Whole page'],['title','Title'],['bio','Bio'],['buttons','Buttons']].map(([v,n])=>`<option value="${v}" ${fontTarget===v?'selected':''}>${n}</option>`).join('')}</select></div><div class="ps-font-current">Selected: <strong>${esc(FONTS[currentFont()]?.[0]||'Sans')}</strong></div><input class="field" id="psFontSearch" type="search" placeholder="Search fonts" aria-label="Search fonts" value="${esc(fontQuery)}"><div class="seg ps-font-tabs">${[['all','All fonts'],['starred','Starred'],['uploaded','Uploaded']].map(([v,n])=>`<button type="button" data-font-mode="${v}" aria-pressed="${fontMode===v}">${n}</button>`).join('')}</div><select class="field" data-font-category aria-label="Font category">${cats.map(c=>`<option ${fontCategory===c?'selected':''}>${esc(c)}</option>`).join('')}</select><div id="psFontResults">${fontResults()}</div><button class="btng" data-act="upfont">${S.cfont?'Replace custom font':'Upload your own font'}</button></div>`;
}
function setLibraryFont(id){
 if(!FONTS[id]||(id===5&&!S.cfont))return;
 if(fontTarget==='page')S.font=id;
 else if(fontTarget==='buttons')S.buttonFont=id;
 else{const k=fontTarget==='title'?'name':'bio';S.el=S.el||{};S.el[k]=S.el[k]||{};S.el[k].ff=id}
 S.theme='custom';refresh();
}
function redrawFonts(){const el=$('psFontResults');if(el){el.innerHTML=fontResults();checkFontPreviews()}}
// Only the selected link has a form. Keep navigation out of the saved draft.
const linkSections=['Link','Style','Layout','More'];
let linkSection='Link',linkListScroll=0,linkTools=false;
const linkArrow=next=>`<svg aria-hidden="true" viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${next?'m9 6 6 6-6 6':'m15 6-6 6 6 6'}"/></svg>`;
const linkName=l=>l.label||l.url||PL(l.type)[0];
function linkListItem(l){
 const status=l.hide?'Hidden':!l.url?.trim()?'Draft':typeof psClock!=='undefined'?psClock.status(l,Date.now()):l.from&&Date.now()<new Date(l.from)?'Scheduled':l.to&&Date.now()>new Date(l.to)?'Expired':'';
 return `<div class="lk link-summary" data-id="${l.id}">
  <span class="dh" data-drag aria-label="Drag to reorder"><svg width="16" height="22" viewBox="0 0 16 22" fill="currentColor" aria-hidden="true">${[4,11,18].map(y=>`<circle cx="5" cy="${y}" r="1.55"/><circle cx="11" cy="${y}" r="1.55"/>`).join('')}</svg></span>
  <button type="button" data-edit-link="${l.id}" aria-label="Edit ${esc(linkName(l))}">
   <span class="icb" aria-hidden="true">${iconOf(l)}</span>
   <span class="link-copy"><strong>${esc(linkName(l))}</strong><small>${esc(l.url||'Add a URL')}</small></span>
   ${status?`<span class="link-state">${status}</span>`:''}${linkArrow(true)}
  </button></div>`;
}
function showLink(id,section='Link'){
 if(tab==='links'&&openL===null)linkListScroll=$('sb').scrollTop;
 else if(tab!=='links')linkListScroll=0;
 openL=id;linkSection=section;
 openSheet('links',true);
}
function linkHeader(index){
 const st=$('st'),detail=index>=0;
 $('sheet').classList.toggle('link-focused',detail);
 $('sheet').querySelectorAll('.link-back,.link-pages').forEach(el=>el.remove());
 if(!detail)return;
 st.insertAdjacentHTML('beforebegin',`<button type="button" class="link-back" data-link-nav="back" aria-label="Back to links">${linkArrow(false)}</button>`);
 st.insertAdjacentHTML('afterend',`<div class="link-pages">
  <button type="button" data-link-nav="previous" aria-label="Previous link" ${index===0?'disabled':''}>${linkArrow(false)}</button>
  <span aria-live="polite">${index+1} / ${S.links.length}</span>
  <button type="button" data-link-nav="next" aria-label="Next link" ${index===S.links.length-1?'disabled':''}>${linkArrow(true)}</button></div>`);
 $('qs').innerHTML=linkSections.map(name=>`<button type="button" data-link-section="${name}" ${pr(linkSection===name)}>${name}</button>`).join('');
 $('qs').scrollLeft=0;
}
$('sheet').addEventListener('click',e=>{
 const b=e.target.closest('[data-edit-link],[data-link-nav],[data-link-section],[data-link-tools]');
 if(!b||tab!=='links')return;
 const {editLink,linkNav,linkSection:section}=b.dataset;
 if(editLink)return showLink(+editLink);
 if(b.hasAttribute('data-link-tools')){
  linkTools=!linkTools;openSheet('links',true);
  $('sb').querySelector('[data-link-tools]').focus({preventScroll:true});return;
 }
 if(linkNav==='back'){
  const id=openL;
  openSheet('links');$('sb').scrollTop=linkListScroll;
  const row=$('sb').querySelector('[data-edit-link="'+id+'"]');
  row?.focus({preventScroll:true});row?.scrollIntoView({block:'nearest'});return;
 }
 if(section&&linkSections.includes(section)){
  showLink(openL,section);
  $('qs').querySelector('[aria-pressed=true]').focus({preventScroll:true});return;
 }
 const next=S.links[S.links.findIndex(l=>l.id===openL)+(linkNav==='next'?1:-1)];
 if(next){
  showLink(next.id,linkSection);
  $('sheet').querySelector('[data-link-nav="'+linkNav+'"]:not(:disabled)')?.focus({preventScroll:true});
 }
});
function addLink(){
 const id=Date.now();
 S.links.push({id,type:'custom',ik:'link',label:'',url:''});
 save();renderPage();showLink(id);
 $('sb').querySelector('[data-f=label]').select();
}


// Per-element appearance. Only use values from the editor's font catalog
// and fixed CSS presets, including when displaying imported profiles.
const textEffects={None:'none',Shadow:'0 2px 5px #0007',Glow:'0 0 10px currentColor'};
const imageEffects={Original:'none',Mono:'grayscale(1)',Warm:'sepia(.36)',Vivid:'saturate(1.45)'};
function itemAppearance(item,element){
 if(!element)return;
 if(item.kind==='text'){
  if(Number.isInteger(item.fontId)&&FONTS[item.fontId])element.style.fontFamily=fontCss(item.fontId);
  if(Object.hasOwn(textEffects,item.effect))element.style.textShadow=textEffects[item.effect];
  if(item.textColor)element.style.color=axColor(item.textColor,'inherit');
 }else if(item.kind==='image'&&Object.hasOwn(imageEffects,item.effect)){
  const image=element.querySelector('img');if(image)image.style.filter=imageEffects[item.effect];
 }
}
function itemFont(item){
 return `<label class="lbl" for="itemFont">Font</label>
 <select id="itemFont" class="field" data-item-font><option value="">Page font</option>
 ${FONTS.map(([name],i)=>i===5&&!S.cfont?'':`<option value="${i}" ${item.fontId===i?'selected':''}>${esc(name)}</option>`).join('')}</select>`;
}
function effectsFor(item){
 const keys=Object.keys(item.kind==='text'?textEffects:imageEffects);
 return `<div class="lbl">${item.kind==='text'?'Text effect':'Image filter'}</div><div class="seg">${keys.map(key=>`<button type="button" data-item-effect="${key}" ${pr((item.effect||keys[0])===key)}>${key}</button>`).join('')}</div>`;
}
function focusedItem(){
 if(tab==='blocks')return (S.blocks||[]).find(item=>item.id===openB);
 if(tab==='layout')return axItem(axSelected);
}
$('sb').addEventListener('change',e=>{
 if(!e.target.hasAttribute('data-item-font'))return;
 const item=focusedItem(),v=e.target.value;
 if(item?.kind!=='text')return;
 if(v==='')delete item.fontId;else if(FONTS[+v])item.fontId=+v;
 light();
});
$('sb').addEventListener('click',e=>{
 const button=e.target.closest('[data-item-effect]');if(!button)return;
 const item=focusedItem(),key=button.dataset.itemEffect;
 if(item&&Object.hasOwn(item.kind==='text'?textEffects:imageEffects,key)){
  item.effect=key;refresh();
 }
});

// Keep the current editor and subsection out of profile data and undo history.
let panel=null,openSocial=null;
function inspect(key,title,sections,back,pager=null){
 const names=Object.keys(sections);
 const active=panel?.key===key&&names.includes(panel.active)?panel.active:names[0];
 panel={key,title,names,active,back,pager};
 return sections[active];
}
function pages(list,item,noun,select){
 const index=list.indexOf(item);
 if(index<0||list.length<2)return null;
 return {index,total:list.length,noun,move:step=>{
  const next=list[index+step];if(next)select(next,index+step);
 }};
}
function mountInspector(){
 if(!panel?.names){panel=null;return}
 const {title,names,active,back,pager}=panel;
 const st=$('st'),qs=$('qs');
 const current=$('sb').querySelector('.ax-book-list [aria-pressed=true]');
 if(current){
  const row=current.parentElement;
  row.scrollLeft=current.offsetLeft-(row.clientWidth-current.offsetWidth)/2;
 }
 $('sheet').classList.add('link-focused');st.textContent=title;
 if(panel.key!=='header')st.insertAdjacentHTML('beforebegin',`<button type="button" class="link-back" data-panel-nav="back" aria-label="Back to ${back}" ${back==='objects'?'data-ax-op="library"':''}>${linkArrow(false)}</button>`);
 if(pager){
  const {index,total,noun}=pager;
  st.insertAdjacentHTML('afterend',`<div class="link-pages">
  <button type="button" data-panel-nav="previous" aria-label="Previous ${noun}" ${!index?'disabled':''}>${linkArrow(false)}</button>
  <span aria-live="polite">${index+1} / ${total}</span>
  <button type="button" data-panel-nav="next" aria-label="Next ${noun}" ${index===total-1?'disabled':''}>${linkArrow(true)}</button></div>`);
 }
 qs.innerHTML=names.map(n=>`<button type="button" data-panel-section="${n}" ${pr(active===n)}>${n}</button>`).join('');
 qs.style.display=names.length>1?'':'none';qs.scrollLeft=0;
}
function selectItem(k,id,active){
 if(k==='blocks')openB=id;
 if(k==='socials')openSocial=id;
 if(k==='stickers'){skMode='edit';skSelected=id}
 if(k==='style')openE=id;
 panel=active?{key:k,active}:null;
 openSheet(k,true);
}
$('sheet').addEventListener('click',e=>{
 const b=e.target.closest('[data-panel-nav],[data-panel-section],[data-panel-item]');
 if(!b)return;
 const {panelNav:nav,panelSection:section,panelItem:id}=b.dataset;
 if(id!==undefined)return selectItem(tab,Number(id));
 if(!panel)return;
 if(nav==='back'){
  if(panel.back==='objects'){axSelected=null;return openSheet('layout')}
  if(panel.back==='stickers'){skSelected=null;skMode='layers'}
  return openSheet(panel.back);
 }
 if(section){
  panel.active=section;openSheet(tab,true);
 }else if(nav&&panel.pager){
  panel.pager.move(nav==='next'?1:-1);
  $('sb').scrollTop=0;
 }
 const sel=section?'[aria-pressed=true]':'[data-panel-nav="'+nav+'"]:not(:disabled)';
 ($(section?'qs':'sheet').querySelector(sel)||$('qs').querySelector('[aria-pressed=true]'))?.focus({preventScroll:true});
});
function rowSummary(id,title,detail,icon){
 return `<div class="lk link-summary panel-row"><button type="button" data-panel-item="${id}">
  <span class="icb" aria-hidden="true">${icon}</span><span class="link-copy"><strong>${esc(title)}</strong><small>${esc(detail)}</small></span>${linkArrow(true)}</button></div>`;
}
function fineStyle(key){
 const [name,options]=ELS[key];
 return options.map(c=>ctl(key,c)).join('')+`<div class="row"><button class="btng" data-act="ereset" data-v="${key}">Reset ${name.toLowerCase()}</button></div>`;
}
function socialPanel(){
 const list=S.socials||[],item=list.find(x=>x.id===openSocial);
 const display=`<div class="fr"><span>Show social icons</span>${tog(S.socOn!==false,'socon','Social icons')}</div>
 <div class="lbl">Show as</div><div class="seg">${[['icons','Icons'],['both','Icons + names'],['names','Names']].map(([v,n])=>`<button ${pr((S.socStyle||'both')===v)} data-act="socst" data-v="${v}">${n}</button>`).join('')}</div>`;
 if(!item){
  openSocial=null;
  return ['Socials',`<div class="link-bar"><button class="btnp" data-act="sadd">+ Add social</button></div>`+
   list.map(x=>rowSummary(x.id,x.name||'Social link',x.url||'Add a URL',iconOf(x))).join('')+
   `<details class="panel-more"><summary>All social icons</summary>${display}${fineStyle('socials')}</details>`];
 }
 const account=`<label class="lbl" for="social-name">Name</label><input id="social-name" class="field" data-sn="${item.id}" value="${esc(item.name||'')}" placeholder="Name" maxlength="24">
 <label class="lbl" for="social-url">URL</label><input id="social-url" class="field" type="url" data-su="${item.id}" value="${esc(item.url||'')}" placeholder="https://" autocapitalize="none">
 <p class="sub" data-social-hint ${item.url?'hidden':''}>Add a URL to show this icon on your page.</p>
 <button type="button" class="btng panel-remove" data-act="sdel">Delete social link</button>`;
 const icon=`<button class="btng panel-icon" data-act="sico"><span class="icb">${iconOf(item)}</span>Change icon ${linkArrow(true)}</button>`;
 const shared='<p class="sub">Applies to all social icons.</p>';
 const content=inspect('socials',item.name||'Social link',{Account:account,Icon:icon,Style:shared+fineStyle('socials'),Layout:shared+display},'socials',
  pages(list,item,'social link',next=>selectItem('socials',next.id,panel.active)));
 return ['Socials',`<div class="panel-form" data-sid="${item.id}">${content}</div>`];
}
function stickerPanel(x){
 const range=(n,k,min,max,u,initial)=>{
  const v=skClamp(x[k],min,max,initial);
  return `<label class="ps-sk-range">${n} <output>${v}${u}</output><input type="range" data-sk-range="${k}" min="${min}" max="${max}" value="${v}" aria-label="${n}"></label>`;
 };
 const tools=entries=>`<div class="ps-sk-tools">${entries.map(([k,n])=>`<button data-sk-op="${k}">${n}</button>`).join('')}</div>`;
 const content=inspect('stickers',skName(x),{
  Sticker:`<div class="ps-sk-selected"><img src="${esc(skSource(x))}" alt=""><div><strong>${esc(skName(x))}</strong><small>${x.locked?'Locked':'Drag to move. Pinch to resize or twist to rotate.'}</small></div></div>`+
   tools([['duplicate','Duplicate'],['lock',x.locked?'Unlock':'Lock'],['delete','Delete']])+'<div class="ps-sk-actions"><button data-sk-mode="all">‹ Library</button><button data-sk-mode="layers">Layers</button></div>',
  Size:range('Size','size',8,85,'%',22)+range('Rotation','rotation',-180,180,'°',0),
  Effects:range('Opacity','opacity',0,100,'%',100)+tools([['flip','Flip']]),
  Position:x.locked?tools([['lock','Unlock']]):range('Horizontal','x',0,100,'%',50)+range('Vertical','y',0,4000,'%',25)+tools([['forward','Bring forward'],['backward','Send backward']])
 },'stickers',pages(skList(),x,'sticker',next=>selectItem('stickers',next.id,panel.active)));
 return ['Stickers',content];
}

const SHEETS={
 stickers:skSheet,
 theme:()=>{const RR={'8px':'4px','26px':'9px','999px':'99px'};
  const tile=t=>{const on=S.theme===t.id,ps=t.btnStyle==='solid'?`background:${t.btn}`:t.btnStyle==='glass'?`background:${t.btn}59;border:1px solid ${t.btn}99`:`border:1.5px solid ${t.btn}`,rr=RR[t.shape]||'9px';
   return `<button class="thm" ${pr(on)} data-act="theme" data-v="${t.id}"><span class="tt" style="background:${wallCss(t.wall)}"><b style="color:${t.pt};font-family:${fontCss(t.font)}">Aa</b><i class="p1" style="${ps};border-radius:${rr}"></i><i class="p2" style="${ps};border-radius:${rr}"></i>${on?'<u class="ck">✓</u>':(t.cur?'<u class="bolt">⚡</u>':'')}</span>${t.n}</button>`};
  const custom=`<button class="thm" ${pr(S.theme==='custom')} data-act="custom"><span class="tt" style="background:#232325;display:grid;place-items:center">${BRUSH}</span>Custom</button>`;
  const list=ordThemes().filter(t=>(tt==='c'?!t.cur:!!t.cur)&&(tmood==='all'||themeMood(t)===tmood));
  return ['Theme',`<div class="tabs" role="tablist"><button role="tab" aria-selected="${tt==='c'}" data-act="ttab" data-v="c">Customizable</button><button role="tab" aria-selected="${tt==='u'}" data-act="ttab" data-v="u">Curated</button></div><button class="shuf" data-act="shuffle">${DICE}Shuffle</button><div class="qs2" style="margin:0 0 14px">${[['all','All'],['light','Light'],['dark','Dark'],['bold','Bold']].map(([v,n])=>`<button ${pr(tmood===v)} data-act="tmood" data-v="${v}">${n}</button>`).join('')}</div><div class="tg">${tt==='c'?custom:''}${list.map(tile).join('')}</div>${list.length?'':'<p class="sub">No themes in this mood here. Try All.</p>'}`]},
 header:()=>{const wide=PaperStishProject.heroPortrait(S.image);const bg=`background-image:url('${esc(PaperStishProject.avatar(S.image,S.name))}')`;const tabs=[['avatar','Classic'],['large','Large'],['hero','Hero']];
  const IMG='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="1.6"/><path d="M4 18l5-5 4 4 3-3 4 4"/></svg>';
  const fields=`<div class="studio-details">
   <button type="button" class="studio-photo" data-panel-section="Photo">
    <img alt="" src="${esc(PaperStishProject.avatar(S.image))}" referrerpolicy="no-referrer">
    <span><b>Profile photo</b><small>Change image</small></span>${studioIcon('arrow')}</button>
   <label for="inm">Display name</label>
   <input class="field" type="text" id="inm" maxlength="40" value="${esc(S.name)}" placeholder="Your name" autocomplete="off">
   <label for="ibio">Bio <span id="bioMeter">${(S.bio||'').length} / 160</span></label>
   <textarea class="field" id="ibio" maxlength="160" placeholder="Tell visitors about yourself">${esc(S.bio)}</textarea>
   <label for="profileSlug">Page address</label>
   <div class="studio-address"><span>paperstish.online/</span><input id="profileSlug" data-set="slug" value="${esc(S.set?.slug||'')}" maxlength="30" autocapitalize="none" autocomplete="off" spellcheck="false" placeholder="username"></div>
   <button type="button" class="studio-social" data-go="socials">${studioIcon('socials')}Social icons${studioIcon('arrow')}</button>
  </div>`;
  const photo=`
  <div class="fr"><span>Profile image</span><button class="pimg" data-act="upimg" aria-label="Change profile image" style="${bg}"><em>✎</em></button></div>
  ${S.image?'<button class="btng" data-act="rmimg">Remove image</button>':''}
  <div class="lbl">Default avatars</div><div class="ps-portrait-options" role="group" aria-label="Choose an avatar">${PaperStishProject.portraits.map(p=>`<button type="button" data-act="portrait" data-v="${p.path}" aria-pressed="${(S.image||PaperStishProject.portraits[0].path)===p.path}"><img src="${p.path}" alt=""><span>${p.label}</span></button>`).join('')}</div>
  `;
  const layout=`<div class="lbl">Layout</div><div class="hs ps-photo-layouts"  role="group" aria-label="Profile picture layout">${tabs.map(([v,n])=>`<button class="bx" ${pr(S.layout===v)} data-act="layout" data-v="${v}"><i class="lp ${v}${v==='hero'&&wide?' ps-wide-portrait':''}" style="${v==='hero'&&wide?`background-image:url('${esc(wide)}')`:bg}"></i>${n}</button>`).join('')}</div>
  `;
  const style=`<div class="lbl">Title style</div><div class="two"><button class="bx big" ${pr(S.titleStyle==='text')} data-act="tstyle" data-v="text"><b style="font-size:24px;font-weight:400">Aa</b>Text</button><button class="bx big" ${pr(S.titleStyle==='logo')} data-act="tstyle" data-v="logo">${IMG}Logo</button></div>
  ${S.titleStyle==='logo'?`<div class="row" style="margin-top:12px"><button class="btnp" data-act="uplogo">${S.logo?'Change logo':'Upload logo'}</button></div>`:''}
  <div class="fr"><div>Alternative title font<small>Matches page font by default</small></div>${tog(S.altFont,'altfont','Alternative title font')}</div>
  ${S.altFont?`<select class="field" data-font-title aria-label="Title font">${FONTS.map((f,k)=>k===5&&!S.cfont?'':`<option value="${k}" ${S.tfont===k?'selected':''}>${esc(f[0])}</option>`).join('')}</select>`:''}
  ${cprow('Title color','tc',S.tc||S.pt)}`;
  return ['Profile',inspect('header','Profile',{Details:fields,Photo:photo,Layout:layout,Style:style},'design')]},
 wallpaper:()=>{const w=S.wall,t=w.type,gm=w.gm||'custom',b=w.b||w.a;
  const types=[['solid','Fill'],['gradient','Gradient'],['blur','Blur'],['pattern','Pattern'],['image','Image']];
  const prev=k=>k==='image'&&!w.img?'#1b1b1d':wallCss(Object.assign({},w,{type:k,b:b}));
  const ARR=d=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  const noise=`<div class="fr"><div>Noise<small>Adds a subtle, grainy texture</small></div>${tog(!!w.noise,'noise','Noise')}</div>`;
  let body='';
  if(t==='solid')body=cprow('Background color','wa',w.a);
  else if(t==='gradient')body=`<div class="lbl">Gradient style</div><div class="two">${[['custom','Custom'],['pre','Pre-made']].map(([v,n])=>`<button class="bx big" ${pr(gm===v)} data-act="gm" data-v="${v}">${n}</button>`).join('')}</div>`+
   (gm==='custom'?cprow('Gradient color','wa',w.a)+cprow('Second color','wb',b)+`<div class="fr"><span>Third color</span>${tog(!!w.c,'wc3','Third color')}</div>`+(w.c?cprow('Third color','wc',w.c):'')+`<div class="lbl">Gradient direction</div><div class="sub">How the colors transition</div><div class="two">${[['up','Linear up','<path d="M12 20V5M6 11l6-6 6 6"/>'],['down','Linear down','<path d="M12 4v15M6 13l6 6 6-6"/>'],['radial','Radial','<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3.5"/>'],['angle','Angle','<path d="M5 19L19 5M9 5h10v10"/>']].map(([v,n,d])=>`<button class="bx big" ${pr((w.dir||'up')===v)} data-act="gdir" data-v="${v}">${ARR(d)}${n}</button>`).join('')}</div>`+(w.dir==='angle'?sld('Angle','data-wang',w.ang!=null?w.ang:160,0,360,'°'):'')+noise
   :`<div class="hs" style="margin-top:12px">${GRAD.map(g=>`<button class="bx" ${pr(w.a===g[0]&&w.b===g[1])} data-act="wgrad" data-a="${g[0]}" data-b="${g[1]}" aria-label="Gradient"><i style="background:linear-gradient(160deg,${g[0]},${g[1]})"></i></button>`).join('')}</div>`);
  else if(t==='blur')body=cprow('First color','wa',w.a)+cprow('Second color','wb',b)+noise;
  else if(t==='pattern')body=`<div class="lbl">Pattern</div><div class="two">${[['grid','Grid'],['dots','Dots']].map(([v,n])=>`<button class="bx big" ${pr((w.pat||'grid')===v)} data-act="pat" data-v="${v}">${n}</button>`).join('')}</div>`+cprow('Background color','wa',w.a);
  else body=`<div class="lbl">Picture</div><div class="row"><button class="btnp" data-act="upwall">${w.img?'Change image':'Upload image'}</button></div>`;
  const sections={};
  for(const [name,keys] of Object.entries({Color:['solid'],Image:['image'],Gradient:['gradient'],Effects:['blur','pattern']})){
   const choose=`<div class="two">${types.filter(([key])=>keys.includes(key)).map(([k,n])=>`<button class="bx" ${pr(t===k)} data-act="wtype" data-v="${k}"><i style="background:${prev(k)}"></i>${n}</button>`).join('')}</div>`;
   sections[name]=(keys.includes(t)&&keys.length===1?'':name==='Image'&&!w.img?'<button class="btnp" data-act="upwall">Upload image</button>':choose)+(keys.includes(t)?body:'');
   if(!panel&&keys.includes(t))panel={key:'wallpaper',active:name};
  }
  return ['Wallpaper',inspect('wallpaper','Background',sections,'design')]},
 text:()=>['Text',inspect('text','Text',{Font:fontLibrary(),Size:`<div class="lbl">Name size</div><div class="seg">${[['30px','Small'],['40px','Medium'],['52px','Large']].map(([v,n])=>`<button ${pr(S.ns===v)} data-act="ns" data-v="${v}">${n}</button>`).join('')}</div>`},'design')],
 buttons:()=>['Buttons',`${cprow('Button color','btn',S.btn)}${cprow('Button text color','bt',S.bt)}<div class="lbl">Style</div><div class="seg">${[['solid','Solid'],['glass','Glass'],['outline','Outline']].map(([v,n])=>`<button ${pr(S.btnStyle===v)} data-act="bstyle" data-v="${v}">${n}</button>`).join('')}</div>
  <div class="lbl">Shape</div><div class="seg">${[['8px','Square'],['26px','Rounded'],['999px','Pill']].map(([v,n])=>`<button ${pr(S.shape===v)} data-act="shape" data-v="${v}">${n}</button>`).join('')}</div>`],
 motion:()=>['Motion',`<div class="lbl">Entrance</div><div class="seg">${[['none','None'],['fade','Fade'],['pop','Pop'],['slide','Slide']].map(([v,n])=>`<button ${pr(S.anim===v)} data-act="anim" data-v="${v}">${n}</button>`).join('')}</div><div class="lbl">Button effect</div><div class="seg">${[['none','None'],['pulse','Pulse'],['shake','Shake'],['glow','Glow']].map(([v,n])=>`<button ${pr(S.fx===v)} data-act="fx" data-v="${v}">${n}</button>`).join('')}</div><div class="lbl"></div><button class="btnp" data-act="replay">Replay entrance</button>`],
 colors:()=>['Colors',[['Background','wa',S.wall.a],['Page text','pt',S.pt],['Title','tc',S.tc||S.pt],['Buttons','btn',S.btn],['Button text','bt',S.bt]].map(([n,k,v])=>cprow(n,k,v)).join('')],
 footer:()=>['Footer',`<p class="sub">Visitors see a small sign-up bar at the bottom of your page, and a “Made with” line when they tap share.</p><div class="fr"><div>Hide sign-up bar<small>The “Try for free!” bar</small></div>${tog(!!S.hideBar,'hidebar','Hide sign-up bar')}</div><div class="fr"><div>Hide footer<small>The “Made with” line in the share sheet</small></div>${tog(S.hideFooter,'hidefooter','Hide footer')}</div><div class="fr"><div>Hide corner logo<small>The logo at the top left</small></div>${tog(!!S.hideLogo,'hidelogo','Hide corner logo')}</div><div class="fr"><div>Hide share button<small>The share icon at the top right</small></div>${tog(!!S.hideShare,'hideshare','Hide share button')}</div>`],
 socials:socialPanel,
 banner:()=>{const b=S.banner||{};return ['Banner',inspect('banner','Banner',{Message:`<div class="fr"><div>Show banner<small>A short announcement below your bio</small></div>${tog(!!b.on,'bnon','Show banner')}</div><div class="lbl">Message</div><input class="field" type="text" id="bntext" maxlength="90" value="${esc(b.text||'')}" placeholder="New drop this Friday">`,Style:`${cprow('Banner color','bnbg',b.bg||'#ffd9b0')}${cprow('Text color','bnfg',b.fg||'#2d1106')}`+fineStyle('banner')},'add')]},
 settings:()=>{const t=S.set||{},f=(k,l,ph)=>`<div class="lbl">${l}</div><input class="field" type="text" data-set="${k}" value="${esc(t[k]||'')}" placeholder="${ph}" autocapitalize="none" autocomplete="off">`;
  return ['Settings',`<div class="lbl">Page username</div><div class="addr"><input class="field" type="text" data-set="slug" value="${esc(t.slug||'')}" maxlength="30" placeholder="username" autocapitalize="none" autocomplete="off"></div>${f('title','Page title','My links')}${f('desc','Description','Shown in search results')}${f('domain','Custom domain','links.yourname.com')}<p class="sub" style="margin-top:8px">Domains connect when pages are published.</p><div class="fr"><span>Hide from search engines</span>${tog(!!t.noindex,'noidx','Hide from search engines')}</div><div class="row"><button class="btnp" data-act="copylink">Sharing status</button></div>`]},
 style:()=>{
  const keys=Object.keys(ELS);
  if(keys.includes(openE)){
   const sections={};
   for(const c of ELS[openE][1]){
    const name=['ff','fw','fs','ls','lh'].includes(c[0])?'Font':['pt','pb','mt','gp'].includes(c[0])?'Spacing':'Style';
    sections[name]=(sections[name]||'')+ctl(openE,c);
   }
   sections.Reset=`<button class="btng" data-act="ereset" data-v="${openE}">Reset ${ELS[openE][0]}</button>`;
   return ['Style',inspect('style',ELS[openE][0],sections,'style',pages(keys,openE,'element',next=>selectItem('style',next)))];
  }
  return ['Style',keys.map(e=>`<div class="lk link-summary panel-row"><button data-act="eopen" data-v="${e}"><span class="link-copy"><strong>${ELS[e][0]}</strong></span>${linkArrow(true)}</button></div>`).join('')];
 },
 blocks:()=>{const N=S.links.length,atOpts=`<option value="0">Top (above links)</option>`+S.links.map((l,i)=>`<option value="${i+1}">After ${esc(l.label||PL(l.type)[0])}</option>`).join('');
  const list=S.blocks||[];
  const card=b=>{const nm=(BK.find(x=>x[0]===b.kind)||[0,b.kind])[1],at=Math.min(b.at||0,N);
   const F=(f,l,ph,ty)=>`<div class="lbl">${l}</div><input class="field" type="${ty||'text'}" data-bf="${b.id}:${f}" value="${esc(getP(b,f)||'')}" placeholder="${ph||''}" autocomplete="off" autocapitalize="none">`;
   const SG=(f,arr)=>`<div class="seg">${arr.map(([v,n])=>`<button ${pr((b[f]||arr[0][0])===v)} data-act="bseg" data-f="${f}" data-v="${v}">${n}</button>`).join('')}</div>`;
   const UP=(f,t)=>`<div class="lbl">${t}</div><div class="row"><button class="btnp" data-act="bimg" data-f="${f}">${b[f]?'Change image':'Upload image'}</button>${b[f]?`<button class="btng" data-act="bimgrm" data-f="${f}">Remove</button>`:''}</div>`;
   let body='',sections={};
   if(b.kind==='text'){body=F('title','Title','Heading')+`<div class="lbl">Text</div><textarea class="field" data-bf="${b.id}:body">${esc(b.body||'')}</textarea>`;sections.Style=`<div class="lbl">Alignment</div>`+SG('align',[['left','Left'],['center','Center'],['right','Right']]);
   }else if(b.kind==='image'){body=UP('img','Picture')+F('link','Link (optional)','https://')+F('cap','Caption','');sections.Style=sld('Corner radius',`data-bs="${b.id}:r"`,b.r!=null?b.r:20,0,48,'px');
   }else if(b.kind==='divider')body=`<div class="lbl">Style</div>`+SG('style',[['line','Line'],['dots','Dots'],['fade','Fade']])+cprow('Color','bc:'+b.id,b.c||S.pt);
   else if(b.kind==='spacer')body=sld('Height',`data-bs="${b.id}:h"`,b.h||32,8,160,'px');
   else if(b.kind==='countdown')body=F('title','Title','Launching soon')+F('to','Ends at','','datetime-local');
   else if(b.kind==='duo')body=F('a.label','Left button','Button one')+F('a.url','Left link','https://')+F('b.label','Right button','Button two')+F('b.url','Right link','https://');
   else if(b.kind==='html')body=`<div class="lbl">HTML or embed code</div><textarea class="field mono" data-bf="${b.id}:code" spellcheck="false" placeholder="<iframe src=&quot;https://...&quot;></iframe>">${esc(b.code||'')}</textarea><p class="sub">Embeds from YouTube, Vimeo, Spotify, SoundCloud, Maps and Calendly are allowed. Scripts and other code are removed for safety.</p>`;
   else if(b.kind==='webLink'||b.kind==='productLink')body=F('title','Title','')+F('url','URL','https://');
   else if(b.kind==='music'){
    const options=PaperStishProject.vinylOptions;
    const style=b.musicStyle==='vinyl';
    const control=(key,title)=>`<div class="lbl">${title}</div>`+SG(key,options[key]);
    body=SG('musicStyle',[...options.musicStyle].reverse())+F('title','Title','')+F('sub','Artist or note','')+F('url',style?'Music link (optional)':'Music link','https://');
    sections.Cover=style?PaperStishProject.vinyl(b,true)+UP('thumb','Cover')+UP('diskArt','Disk image')+
      '<p class="sub">The disk uses the cover until you add a disk image.</p>':UP('thumb','Thumbnail');
    if(style){sections.Shape=control('sleeveShape','Cover shape')+control('diskMode','Disk artwork');sections.Motion=control('spinSpeed','Spin speed')}
   }
   else body=F('title','Title','')+F('sub',b.kind==='video'?'Subtitle':'Artist or note','')+F('url',b.kind==='video'?'Video link':'Music link','https://')+UP('thumb','Thumbnail');
   if(b.kind==='text'){
    sections={Font:itemFont(b),...sections};
    sections.Style+=`<label class="fr">Text color<input type="color" data-bf="${b.id}:textColor" value="${axColor(b.textColor,axColor(S.pt,'#ffffff'))}"></label>`;
   }
   if(['text','image'].includes(b.kind))sections.Effects=effectsFor(b);
   const place=`<div class="lbl">Place</div><select data-bat="${b.id}">${atOpts.replace(`value="${at}"`,`value="${at}" selected`)}</select>
    <div class="row"><button class="btng" data-act="bdup">Duplicate</button></div>`;
   const peers=list.filter(x=>x.kind===b.kind);
   const tabs={[({music:'Music',image:'Image',text:'Text',duo:'Links'})[b.kind]||'Content']:body,...sections,Layout:place};
   const html=inspect('block-'+b.kind,b.title||b.cap||nm,tabs,'blocks',pages(peers,b,b.kind==='image'?'image':'block',next=>{
    openB=next.id;openSheet('blocks',true);
   }));
   return `<div class="lk link-form panel-form" data-bid="${b.id}">${html}</div>`;
  };
  const active=list.find(b=>b.id===openB);
  if(active)return ['Blocks',card(active)];
  const add=`<div class="mg">${BK.map(([k,n])=>`<button class="mgb" data-act="badd" data-v="${k}"><span>${BKI[k]}</span>${n}</button>`).join('')}</div>`;
  return ['Blocks',(list.length?`<details class="panel-more"><summary>+ Add a block</summary>${add}</details>`:add)+list.map(b=>{
   const nm=BK.find(x=>x[0]===b.kind)?.[1]||'Block';
   const src=b.kind==='image'?b.img:b.thumb;
   return rowSummary(b.id,b.title||b.cap||b.body||nm,b.url||b.link||nm,src?`<img src="${esc(src)}" alt="">`:BKI[b.kind]||'');
  }).join('')];
 },
 canvas:()=>{const on=cvOn,id=selC,t=(S.tr||{})[id]||{x:0,y:0,s:100,r:0};
  return ['Canvas',`<div class="fr"><div>Free move<small>Drag any element anywhere</small></div>${tog(on,'cvon','Free move')}</div>`+(on?`<div class="fr"><div>Snap to grid<small>Moves in steps of 8px</small></div>${tog(!!(S.canvas&&S.canvas.snap),'cvsnap','Snap to grid')}</div>`:'')+(on?(id?`<div class="lbl">Selected: ${esc(cname(id))}</div>${sld('Left / right','data-tr="x"',t.x||0,-300,300,'px')}${sld('Up / down','data-tr="y"',t.y||0,-400,400,'px')}${sld('Size','data-tr="s"',t.s||100,20,300,'%')}${sld('Rotate','data-tr="r"',t.r||0,-180,180,'°')}<div class="lbl">Nudge</div><div class="nudge">${[['◀','x:-4'],['▲','y:-4'],['▼','y:4'],['▶','x:4']].map(([ic,v])=>`<button class="btng" data-act="trn" data-v="${v}">${ic}</button>`).join('')}</div><div class="chips" style="margin-top:14px"><button class="chip2" data-act="trx">Center horizontally</button><button class="chip2" data-act="try">Reset up/down</button><button class="chip2" data-act="trs">Reset size</button><button class="chip2" data-act="trr">Reset rotation</button></div><div class="row" style="margin-top:14px"><button class="btng" data-act="trreset">Reset this element</button></div>`:`<p class="sub">Tap an element on your profile to select it. Then drag it, or use the sliders for exact control.</p>`)+`<div class="row" style="margin-top:14px"><button class="btng" data-act="trall">Reset all positions</button></div>`:`<p class="sub">Turn on Free move to place elements anywhere. Scrolling still works on empty space.</p>`)]},
 code:()=>['Code',`<div class="fr"><div>Custom CSS<small>Style anything on your page</small></div>${tog(S.cssOn!==false,'csson','Custom CSS')}</div><textarea class="field mono cssbox" id="cssta" spellcheck="false" autocapitalize="none" placeholder=".pl{letter-spacing:.5px}">${esc(S.css||'')}</textarea><p class="sub" id="csstat">${cssStat()}</p><div class="lbl">Handy selectors</div><div class="chips">${['.nm','.bio','.av','.pl','.pls li','.socs','.soc','.banner','.hero','.blk','.ft'].map(c=>`<button class="chip2" data-act="cssins" data-v="${c}">${c}</button>`).join('')}</div><div class="lbl">Examples</div><div class="chips">${CSSX.map((x,i)=>`<button class="chip2" data-act="cssex" data-v="${i}">${x[0]}</button>`).join('')}</div><p class="sub" style="margin-top:12px">Your CSS only affects your page, never the editor. Remote images and @import are removed.</p>`],
 design:()=>['Design',hubCards(GROUPS.design.keys)],
 add:()=>['Add',`<div class="studio-add">${[
   ['link','Link','links'],['text','Text','text'],['image','Image','wallpaper'],['video','Video','motion'],
   ['social','Social icon','socials'],['banner','Banner','banner'],['countdown','Countdown','countdown'],['music','Music','music']
  ].map(([k,n,ic])=>`<button type="button" data-act="qadd" data-v="${k}">${studioIcon(ic)}${n}</button>`).join('')}</div><div class="lbl">Manage content</div>${hubCards(GROUPS.add.keys)}`],
 more:()=>['More',`<button type="button" class="studio-search" data-go="find">${studioIcon('find')}Find a setting</button>
  ${hubCards(GROUPS.more.keys)}
  <div class="lbl">Quick actions</div>
  <div class="studio-tools">
   <button type="button" data-act="shuffle">${studioIcon('shuffle')}Shuffle theme</button>
   <button type="button" data-act="discard" ${snap()===savedSnap?'disabled':''}>${studioIcon('discard')}Discard changes</button>
  </div>`],
 find:()=>['Find a setting',`<input class="field" aria-label="Search editor settings" id="fq" type="search" placeholder="Search colors, fonts, layout…" autocomplete="off" autocapitalize="none"><div class="fres" id="fres">${findHtml('')}</div>`],
 links:()=>{
  const SEG=(arr,cur,act)=>`<div class="seg">${arr.map(([v,n])=>`<button ${pr((cur||'')===v)} data-act="${act}" data-v="${v}">${n}</button>`).join('')}</div>`;
  const l=S.links.find(link=>link.id===openL);
  if(l){
   let panel;
   if(linkSection==='Link')panel=`<div class="link-title-row">
    <button class="icb" data-act="lico" aria-label="Choose icon">${iconOf(l)}</button>
    <input type="text" data-f="label" placeholder="Button text" value="${esc(l.label||'')}" aria-label="Button text">
   </div>
   <input type="url" data-f="url" placeholder="${l.type==='email'?'you@example.com':'https://'}" value="${esc(l.url||'')}" aria-label="Link address" autocapitalize="none">
   <div class="fr"><span>Show on page</span>${tog(!l.hide,'lhide','Show on page')}</div>
   <div class="clk">${clicks[l.id]||0} clicks</div>`;
   else if(linkSection==='Style')panel=`${cprow('Button color','lbg:'+l.id,l.bg||S.btn)}${cprow('Text color','ltx:'+l.id,l.tx||S.bt)}
  <div class="lbl">Shape</div>${SEG([['','Default'],['8px','Square'],['26px','Rounded'],['999px','Pill']],l.r,'lshape')}
  <div class="lbl">Effect</div>${SEG([['','None'],['pulse','Pulse'],['shake','Shake'],['glow','Glow']],l.fx,'lfx')}
  <div class="lbl">Badge</div>${SEG([['','None'],['New','New'],['Hot','Hot'],['Sale','Sale'],['Live','Live']],l.badge,'lbadge')}
  <input class="field" type="text" data-f="badge" value="${esc(l.badge||'')}" aria-label="Custom badge" placeholder="Or write your own" maxlength="12" style="margin-top:10px">${cprow('Badge color','lbc:'+l.id,l.bc||'#8a5bf6')}`;
   else if(linkSection==='Layout')panel=`
  <div class="fr"><span>Featured (large card)</span>${tog(!!l.feat,'lfeat','Featured')}</div>
  <div class="lbl">Thumbnail</div><div class="row"><button class="btnp" data-act="lthumb">${l.thumb?'Change image':'Upload image'}</button>${l.thumb?'<button class="btng" data-act="lthumbrm">Remove</button>':''}</div>
  ${sld('Button width',`data-ls="${l.id}:w"`,l.w||100,30,100,'%')}${(l.w&&l.w<100)?`<div class="lbl">Button position</div>${SEG([['left','Left'],['center','Center'],['right','Right']],l.ja||'center','lja')}`:''}
  <div class="lbl">Text align</div>${SEG([['','Default'],['left','Left'],['center','Center'],['right','Right']],l.al,'lal')}
  <div class="lbl">Icon position</div>${SEG([['','Default'],['left','Left'],['top','Top'],['right','Right'],['none','Hidden']],l.ip,'lip')}`;
   else panel=`
  <div class="lbl">Show from</div><input class="field" type="datetime-local" data-f="from" value="${esc(l.from||'')}" aria-label="Show from">
  <div class="lbl">Hide after</div><input class="field" type="datetime-local" data-f="to" value="${esc(l.to||'')}" aria-label="Hide after">
   <div class="lbl">Actions</div><div class="link-actions">
   <button class="btng" data-act="ldup">Duplicate</button><button class="btng" data-act="ltop">Move to top</button>
   <button class="btng" data-act="lposreset">Reset position</button><button class="btng" data-act="lreset">Reset style</button>
   <button class="btng" data-act="lapply">Apply style to all links</button></div>`;
   return [linkName(l),`<div class="lk link-form" data-id="${l.id}">${panel}</div>`];
  }
  const sc=S.shopCard||{}, scseg=(a,k,def)=>`<div class="seg">${a.map(([v,n])=>`<button ${pr((sc[k]??def)===v)} data-sc-key="${k}" data-sc-value="${v}">${n}</button>`).join('')}</div>`;
  const shopControls=hasShopCard()? `<div class="lk ps-shop-style"><div class="t"><b style="flex:1">Shop card</b><button class="cdot" data-pick="sc:bg" data-title="Shop card color" style="background:${sc.bg||S.btn}" aria-label="Shop card color"></button><button class="cdot" data-pick="sc:tx" data-title="Shop card text color" style="background:${sc.bg||S.btn};color:${PaperStishShop.previewText(sc,S.btn,S.bt)}" aria-label="Shop card text color">A</button><button class="sm w" data-sc-open aria-pressed="${shopCardOpen}">Style</button></div><input type="text" data-sc-title maxlength="100" aria-label="Shop card title" value="${esc(sc.title??'Shop our work')}">${shopCardOpen?`<div class="lsp">${cprow('Button color','sc:bg',sc.bg||S.btn)}${cprow('Text color','sc:tx',PaperStishShop.previewText(sc,S.btn,S.bt))}<div class="lbl">Style</div>${scseg([['solid','Solid'],['glass','Glass'],['outline','Outline']],'mode','solid')}<div class="lbl">Effect</div>${scseg([['none','None'],['pulse','Pulse'],['shake','Shake'],['glow','Glow']],'fx','none')}${sld('Corner radius','data-sc-range="rad"',sc.rad??24,0,48,'px')}${sld('Border width','data-sc-range="bw"',sc.bw??(sc.mode==='outline'?1:0),0,8,'px')}${cprow('Border color','sc:bc',sc.bc||sc.bg||S.btn)}${sld('Shadow','data-sc-range="sh"',sc.sh??0,0,40,'px')}${cprow('Shadow color','sc:shc',sc.shc||'#000000')}${sld('Button width','data-sc-range="w"',sc.w??100,40,100,'%')}${sld('Opacity','data-sc-range="op"',sc.op??100,20,100,'%')}<div class="lbl">Button position</div>${scseg([['left','Left'],['center','Center'],['right','Right']],'ja','center')}<div class="chips" style="margin-top:14px"><button class="btng" data-sc-reset>Reset style</button></div></div>`:''}</div>`:'';
  return ['Links',`<div class="link-bar">
   <button class="btnp" data-act="ladd"><svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M9 3v12M3 9h12"/></svg>Add link</button>
   <button type="button" data-link-tools aria-label="All link settings" aria-expanded="${linkTools}" aria-controls="linkTools"><svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-linecap="round" stroke-width="1.8"><path d="M3 7h3m6 0h9M3 17h9m6 0h3"/><circle cx="9" cy="7" r="3"/><circle cx="15" cy="17" r="3"/></svg></button>
  </div><div id="linkTools" ${linkTools?'':'hidden'}><div class="lbl">All links</div>
   ${cprow('Button color','btn',S.btn)}${cprow('Text color','bt',S.bt)}
   <div class="link-actions"><button class="btng" data-act="lsort">Sort A–Z</button><button class="btng" data-act="lrev">Reverse</button><button class="btng" data-act="lresetall">Reset all styles</button><button class="btng" data-act="lposall">Reset all positions</button></div></div>
   <div class="lks">${S.links.map(linkListItem).join('')}</div>${shopControls}`]},
 layout:()=>{const main=axModeControls();return ['Layout',main+(panel?.names?'':`<details class="panel-more"><summary>Shared layout settings</summary><div class="lbl">Link layout</div><div class="two">${[['list','List'],['grid','Grid'],['cards','Cards']].map(([v,n])=>`<button class="bx big" ${pr((S.listLayout||'list')===v)} data-act="llay" data-v="${v}">${n}</button>`).join('')}</div><div class="lbl">Link text alignment</div><div class="seg">${[['left','Left'],['center','Center'],['right','Right']].map(([v,n])=>`<button ${pr((S.btnAlign||'left')===v)} data-act="galign" data-v="${v}">${n}</button>`).join('')}</div><div class="lbl">Icon position</div><div class="seg">${[['left','Left'],['right','Right'],['none','Hidden']].map(([v,n])=>`<button ${pr((S.iconPos||'left')===v)} data-act="gicon" data-v="${v}">${n}</button>`).join('')}</div><div class="lbl">Fine controls</div>${Object.keys(SL).map(slider).join('')}${cprow('Border color','fbc',(S.fine&&S.fine.bc)||S.btn)}${cprow('Shadow color','fsc',(S.fine&&S.fine.shc)||'#000000')}<div class="row" style="margin-top:18px"><button class="btng" data-act="fineReset">Reset all controls</button></div></details>`)]},
 stats:()=>{const tot=S.links.reduce((a,l)=>a+(clicks[l.id]||0),0),mx=Math.max(1,...S.links.map(l=>clicks[l.id]||0));
  return ['Test clicks',`<div class="fr"><div>Count taps in preview<small>Tap links on your profile to simulate visits</small></div>${tog(countMode,'ccount','Count taps')}</div><div class="big">${tot}<small>total clicks</small></div>${S.links.map(l=>`<div class="bar"><div class="bt"><span>${esc(l.label||PL(l.type)[0])}</span><b>${clicks[l.id]||0}</b></div><i style="width:${(clicks[l.id]||0)/mx*100}%"></i></div>`).join('')}<div class="row" style="margin-top:16px"><button class="btng" data-act="creset">Reset counts</button></div><p class="sub" style="margin-top:12px">Counts here are a preview. Real visitor counts come when pages are published.</p>`]},
 history:()=>['History',`<div class="row"><input class="field" type="text" id="vname" placeholder="Version name" maxlength="30" style="flex:1"><button class="btnp" data-act="vsave">Save version</button></div><p class="sub" style="margin-top:12px">Undo steps back through your last 100 changes. Saved versions stay on this device.</p>${versions.length?versions.map((v,k)=>`<div class="vr"><div><b>${esc(v.name)}</b><small>${new Date(v.t).toLocaleString()}</small></div><button class="btng" data-act="vrestore" data-v="${k}">Restore</button><button class="sm" data-act="vdel" data-v="${k}" aria-label="Delete version">✕</button></div>`).join(''):'<p class="sub">No saved versions yet. Every Save adds one.</p>'}`]
};
function openSheet(k,keep){
 if(iconEditor.active())iconEditor.close();
 if(k!=='canvas'||tab!==k)resetTaps();
 if(!keep)panel=null;
 if(!keep||k!=='blocks')openB=null;
 if(!keep||k!=='socials')openSocial=null;
 if(!keep||k!=='style')openE=null;
 if(k==='blocks'){
  if(!(S.blocks||[]).some(b=>b.id===openB))openB=null;
  selectedRow=openB===null?null:'blk:'+openB;
 }

 if(k!=='blocks'&&(!keep||k!==tab))selectedRow=null;
 if(k!=='links'||!keep){openL=null;linkSection='Link';linkTools=false}
 const linkIndex=k==='links'?S.links.findIndex(l=>l.id===openL):-1;
 if(linkIndex>=0)selectedRow='link:'+openL;
 else if(openL!==null){openL=null;selectedRow=null}
 if(k!=='layout')axSelected=null;
 if(k!=='stickers'&&tab==='stickers'){skSelected=null;skMode='all'}
 tab=k;$('sheet').dataset.tool=k;$('sheet').classList.toggle('ps-sticker-sheet',k==='stickers');$('stage').classList.toggle('ps-sticker-open',k==='stickers');skRender();if(k==='theme'&&!keep)themeOrder=null;if(k!=='canvas'&&cvOn){cvOn=false;selC=null;renderPage()}$('sb').scrollTop=0;if(k!=='socials')socPick=false;if(panel)panel={key:panel.key,active:panel.active};const [t,h]=SHEETS[k]();$('st').textContent=t;$('sb').innerHTML=h;if(k==='text')checkFontPreviews();$('sheet').classList.add('show');$('stage').classList.add('open');
 const g=groupOf(k),nm={};TABS.forEach(t=>{nm[t[0]]=t[1]});$('qs').style.display=g?'':'none';$('coach').hidden=true;
 if(g){$('qs').innerHTML=`<button class="back" data-go="${g.hub}">‹ ${g.label}</button>`+g.keys.map(q=>`<button data-go="${q}" aria-pressed="${q===k}">${nm[q]}</button>`).join('');const a=$('qs').querySelector('[aria-pressed="true"]');if(a)$('qs').scrollLeft=Math.max(0,a.offsetLeft-90)}
 linkHeader(linkIndex);mountInspector();renderTb();axMark();
 $('tb').inert=!DESK();
 if(k==='find'&&!keep)$('fq').focus({preventScroll:true});
}
$('qs').addEventListener('click',e=>{const b=e.target.closest('[data-go]');if(b)openSheet(b.dataset.go)});
$('sb').addEventListener('click',e=>{const g=e.target.closest('[data-go]');if(g)openSheet(g.dataset.go)});
axBind();
const DESK=()=>window.matchMedia('(min-width:820px)').matches;
function closeSheet(keepSelection=false){
 if(iconEditor.active())iconEditor.close();
 resetTaps();
 // Dismissing the tools keeps the current handle, including a selected link or block.
 const current=keepSelection&&axActive()?(axSelected||selectedRow):null;
 axSelected=current&&axTargets().some(el=>el.dataset.axId===current)?current:null;
 selectedRow=null;skSelected=null;if(skMode==='edit')skMode='all';if(cvOn){cvOn=false;selC=null;renderPage()}tab=null;axMark();/* Keep the outgoing sheet appearance until the next panel opens. */$('stage').classList.remove('ps-sticker-open');skRender();$('sheet').classList.remove('show');$('stage').classList.remove('open');renderTb();$('tb').inert=false;
}
const refresh=()=>{save();renderPage();if(tab){
 const st=$('sb').scrollTop,old=panel;
 const details=[...$('sb').querySelectorAll('details')].map(d=>d.open);
 openSheet(tab,true);
 if(old?.key===panel?.key&&old?.active===panel?.active){
  $('sb').querySelectorAll('details').forEach((d,i)=>d.open=!!details[i]);
  $('sb').scrollTop=st;
 }
}};
const light=()=>{save();renderPage()};
const iconEditor=createIconEditor({
 state:()=>S,escape:esc,draw:iconOf,library:openIcons,toast,
 products:()=>profileShop?.products,stickers:()=>[...skMap.values()],
 dismissLibrary(){icT=null;$('icpk').hidden=true},
 node(x,soc){return $('scroll').querySelector(soc?'[data-social-id="'+x.id+'"] .ix-social':'[data-lid="'+x.id+'"] .pic')},
 checkpoint(){clearTimeout(ht);pushHist()},
 update(){clearTimeout(ht);pushHist();renderPage()},
 back(){openSheet(tab,true)},
 read:readOriginalImage,busy:n=>pendingMediaReads+=n
});

// Read the original bytes; no canvas re-encoding, resize, or quality reduction.
let pendingMediaReads=0;
function readOriginalImage(f,cb){
 if(!/^image\/(jpeg|png|gif|webp)$/.test(f.type)){toast('Choose a JPEG, PNG, GIF or WebP image.');return}
 if(f.size>10485760){toast('This image exceeds the current 10 MB file limit.');return}
 const r=new FileReader();pendingMediaReads++;
 r.onload=()=>{try{cb(r.result)}finally{pendingMediaReads--}};
 r.onerror=r.onabort=()=>{pendingMediaReads--;toast('Could not read this image. Try again.')};
 r.readAsDataURL(f);
}

const skInput=document.createElement('input');skInput.type='file';skInput.id='psStickerImageInput';skInput.accept='image/png,image/jpeg,image/gif,image/webp';skInput.hidden=true;document.body.append(skInput);
skInput.addEventListener('change',()=>{const f=skInput.files[0];skInput.value='';if(f)readOriginalImage(f,src=>skAdd('',src))});
$('sb').addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;const d=b.dataset;
 if(d.skAdd){skAdd(d.skAdd);return}
 if(d.skStar){const stars=new Set(skStars());stars.has(d.skStar)?stars.delete(d.skStar):stars.add(d.skStar);S.starredStickers=[...stars];save();$('skResults').innerHTML=skGrid();return}
 if(d.skPack!==undefined){skPack=d.skPack;openSheet('stickers',true);return}
 if(d.skMode){skSelected=null;skMode=d.skMode;skPack='';skQuery='';openSheet('stickers',true);return}
 if(d.skSelect){skSelected=d.skSelect;skMode='edit';openSheet('stickers',true);return}
 if(d.skOp==='upload'){skInput.click();return}
 const x=skCurrent();if(!x||!d.skOp)return;const list=skList(),i=list.indexOf(x);
 if(d.skOp==='delete'){if(x.locked)return toast('Unlock the sticker first.');return deleteSelection()}
 else if(d.skOp==='duplicate'){if(list.length>=60){toast('Up to 60 stickers per profile.');return}const copy={...x,id:crypto.randomUUID(),x:Math.min(95,x.x+5),y:Math.min(4000,x.y+5),locked:false};list.push(copy);skSelected=copy.id}
 else if(d.skOp==='flip')x.flip=!x.flip;
 else if(d.skOp==='lock')x.locked=!x.locked;
 else if(d.skOp==='forward'&&i<list.length-1)[list[i],list[i+1]]=[list[i+1],list[i]];
 else if(d.skOp==='backward'&&i>0)[list[i],list[i-1]]=[list[i-1],list[i]];
 refresh();
});
$('sb').addEventListener('input',e=>{const t=e.target;if(t.id==='skQuery'){skQuery=t.value;$('skResults').innerHTML=skGrid();return}if(t.dataset.skRange){const x=skCurrent();if(!x)return;x[t.dataset.skRange]=Number(t.value);t.parentNode.querySelector('output').textContent=t.value+ (t.dataset.skRange==='rotation'?'°':'%');save();skRender()}});
// Grab the sticker with the first finger. A second finger anywhere on the
// profile can join, including when the artwork is too small for both.
function bindStickerGestures(sc){
 let active=null;
 const point=e=>({x:e.clientX,y:e.clientY});
 function pair(points){
  const [a,b]=points.values();
  if(!b)return {...a,distance:1,angle:0};
  return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,
   distance:Math.max(1,Math.hypot(b.x-a.x,b.y-a.y)),angle:Math.atan2(b.y-a.y,b.x-a.x)};
 }
 function rebase(g){
  g.start=pair(g.points);g.base={...g.pose};
 }
 function skipTap(){
  if(press)press.skip=true;
  lastTap=null;
 }
 function capture(e){
  e.preventDefault();e.stopImmediatePropagation();
  active.points.set(e.pointerId,point(e));
  rebase(active);
  try{active.el.setPointerCapture(e.pointerId)}catch{}
 }
 sc.addEventListener('pointerdown',e=>{
  if(preview||e.button!==0)return;
  if(active){
   if(!e.isPrimary&&e.pointerType==='touch'&&active.touch&&active.points.size===1){
    skipTap();capture(e);
   }
   return;
  }
  if(!e.isPrimary)return;
  const el=e.target.closest('.ps-sticker-edit');
  if(!el)return;
  const item=skList().find(a=>a.id===el.dataset.stickerId);
  if(!item)return;
  pickCanvas(canvasTarget(el));
  if(item.locked)return;
  const rect=sc.getBoundingClientRect(),width=Math.max(1,rect.width);
  const initial={x:skClamp(item.x,0,100,50),y:skClamp(item.y,0,4000,25),
    size:skClamp(item.size,8,85,22),rotation:skClamp(item.rotation,-180,180,0)};
  active={el,item,initial,pose:initial,points:new Map(),width,unit:sc.clientWidth/100,
    left:rect.left,top:rect.top-sc.scrollTop*width/Math.max(1,sc.clientWidth),
    touch:e.pointerType==='touch',moved:false};
  capture(e);
 },true);
 function move(e){
  const g=active;
  if(!g?.points.has(e.pointerId))return;
  if(preview||g.item.locked||!g.el.isConnected)return cancel();
  g.points.set(e.pointerId,point(e));
  const now=pair(g.points),a=g.start,b=g.base;
  if(!g.moved&&g.points.size===1&&Math.hypot(now.x-a.x,now.y-a.y)<3)return;
  if(!g.moved){skipTap();g.moved=true}
  // Rotate and scale the sticker center around the fingers' midpoint, keeping
  // the grabbed part under the fingers even for an off-center pinch.
  const delta=now.angle-a.angle;
  const size=skClamp(b.size*now.distance/a.distance,8,85,b.size);
  const scale=size/b.size,c=Math.cos(delta)*scale,s=Math.sin(delta)*scale;
  const u=g.width/100;
  const dx=g.left+b.x*u-a.x,dy=g.top+b.y*u-a.y;
  const x=skClamp((now.x+c*dx-s*dy-g.left)/u,0,100,b.x);
  const y=skClamp((now.y+s*dx+c*dy-g.top)/u,0,4000,b.y);
  const rotation=delta===0?b.rotation:((b.rotation+delta*180/Math.PI+540)%360)-180;
  g.pose={x,y,size,rotation};
  const start=g.initial;
  g.el.style.transform='translate('+(x-start.x)*g.unit+'px,'+(y-start.y)*g.unit+'px) translate(-50%,-50%) rotate('+rotation+'deg) scale('+(size/start.size)+') scaleX('+(g.item.flip?-1:1)+')';
 }
 function cancel(){
  const g=active;if(!g)return;
  active=null;skipTap();
  if(g.el.isConnected)skPlace(g.el,g.item,sc.clientWidth);
  for(const id of g.points.keys())if(g.el.hasPointerCapture(id))g.el.releasePointerCapture(id);
 }
 function end(e){
  const g=active;
  if(!g?.points.has(e.pointerId))return;
  if(e.type!=='pointerup')return cancel();
  move(e);
  if(!active)return;
  g.points.delete(e.pointerId);
  if(g.points.size){rebase(g);return}
  active=null;
  if(!g.moved)return;
  skipTap();
  clearTimeout(ht);pushHist();
  for(const [key,value] of Object.entries(g.pose)){
   if(Math.abs(value-g.initial[key])>0.0001)g.item[key]=Math.round(value*1000)/1000;
  }
  skPlace(g.el,g.item,sc.clientWidth);
  pushHist();
  if(tab==='stickers'&&skSelected===g.item.id){
   for(const field of $('sb').querySelectorAll('[data-sk-range]')){
    const key=field.dataset.skRange;if(!(key in g.pose))continue;
    field.value=g.pose[key];
    field.parentElement.querySelector('output').textContent=field.value+(key==='rotation'?'°':'%');
   }
  }
 }
 window.addEventListener('pointermove',move,true);
 for(const name of ['pointerup','pointercancel','lostpointercapture'])window.addEventListener(name,end,true);
 window.addEventListener('blur',cancel);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)cancel()});
 sc.addEventListener('touchmove',e=>{
  if(active?.touch&&e.touches.length>1&&e.cancelable)e.preventDefault();
 },{passive:false});
}
$('scroll').addEventListener('keydown',e=>{
 if(preview||e.repeat||!['Enter',' '].includes(e.key)||e.target.matches('.ax-book-choice'))return;
 const target=canvasTarget(e.target);
 if(!target)return;
 e.preventDefault();editCanvas(target);
});
window.addEventListener('resize',()=>skRender());

$('f1').onchange=e=>{const f=e.target.files[0];if(f)readOriginalImage(f,d=>{S.image=d;refresh();e.target.value=''})};
$('f2').onchange=e=>{const f=e.target.files[0];if(f)readOriginalImage(f,d=>{S.wall={type:'image',a:S.wall.a||'#000',b:S.wall.b||'#000',img:d};refresh();e.target.value=''})};

$('f3').onchange=e=>{const f=e.target.files[0];if(f)readOriginalImage(f,d=>{S.logo=d;S.titleStyle='logo';refresh();e.target.value=''})};
$('f4').onchange=e=>{const f=e.target.files[0];if(f)readOriginalImage(f,d=>{const l=S.links.find(x=>x.id===pendingThumb);if(l){l.thumb=d;refresh()}e.target.value=''})};
$('scroll').addEventListener('pointerdown',e=>{if(preview||!cvOn)return;const el=e.target.closest('[data-cid]');if(!el)return;e.preventDefault();selC=el.dataset.cid;
 document.querySelectorAll('#scroll .sel').forEach(x=>x.classList.remove('sel'));el.classList.add('sel');
 const id=selC,k=$('page').getBoundingClientRect().width/$('page').offsetWidth||1,sx=e.clientX,sy=e.clientY,t0={x:((S.tr&&S.tr[id])||{}).x||0,y:((S.tr&&S.tr[id])||{}).y||0};let moved=false;
 try{el.setPointerCapture(e.pointerId)}catch(er){}
 const mv=ev=>{if(!moved&&Math.abs(ev.clientX-sx)+Math.abs(ev.clientY-sy)<4)return;moved=true;S.tr=S.tr||{};const t=S.tr[id]=S.tr[id]||{x:0,y:0,s:100,r:0};t.x=Math.round((t0.x||0)+(ev.clientX-sx)/k);t.y=Math.round((t0.y||0)+(ev.clientY-sy)/k);if(S.canvas&&S.canvas.snap){t.x=Math.round(t.x/8)*8;t.y=Math.round(t.y/8)*8}el.style.translate=t.x+'px '+t.y+'px'};
 const up=()=>{el.removeEventListener('pointermove',mv);el.removeEventListener('pointerup',up);el.removeEventListener('pointercancel',up);if(moved){if(press)press.skip=true;lastTap=null;save()}if(tab==='canvas')openSheet('canvas')};
 el.addEventListener('pointermove',mv);el.addEventListener('pointerup',up);el.addEventListener('pointercancel',up);if(tab==='canvas')openSheet('canvas')});
$('f7').onchange=e=>{
 const file=e.target.files[0],dest=pendingBlk;
 e.target.value='';pendingBlk=null;
 if(file&&dest)readOriginalImage(file,d=>{
  const b=(S.blocks||[]).find(x=>x.id===dest.id);
  if(!b)return;
  b[dest.f]=d;
  if(dest.f==='diskArt'&&b.diskMode==='black')b.diskMode='label';
  refresh();
 });
};
$('sb').addEventListener('change',e=>{const t=e.target;if(t.dataset.bat){const b=(S.blocks||[]).find(x=>x.id==t.dataset.bat);if(b){b.at=+t.value;refresh()}}else if(t.dataset.ls){refresh()}else if(t.dataset.ef){const a=t.dataset.ef.split(':');S.el=S.el||{};S.el[a[0]]=S.el[a[0]]||{};if(t.value==='')delete S.el[a[0]][a[1]];else S.el[a[0]][a[1]]=+t.value;refresh()}});
$('f6').onchange=e=>{
 const f=e.target.files[0],destination=icItem();e.target.value='';
 if(f&&destination)readOriginalImage(f,d=>{if(icItem()===destination)icSet(it=>{it.icon=d;it.ie=''})});
};
$('icpk').addEventListener('click',e=>{const t=e.target.closest('button');if(!t)return;
 if(t.dataset.ict){icTab=t.dataset.ict;icRender();$('icbody').scrollTop=0;return}
 if(t.hasAttribute('data-ic-mode')){icMode=t.dataset.icMode;icPack='';icRender();$('icbody').scrollTop=0;return}
 if(t.hasAttribute('data-ic-pack')){icPack=t.dataset.icPack;icQuery='';icRender();$('icbody').scrollTop=0;return}
 if(t.dataset.icStar&&Object.hasOwn(IC,t.dataset.icStar)){const stars=new Set(icStars());stars.has(t.dataset.icStar)?stars.delete(t.dataset.icStar):stars.add(t.dataset.icStar);S.starredIcons=[...stars];save();$('icg').innerHTML=icGrid(icQuery,icItem()||{});return}
 if(t.id==='icx')return closeIc();
 if(t.dataset.ik&&Object.hasOwn(IC,t.dataset.ik)){icSet(it=>{it.ik=t.dataset.ik;it.ie='';it.icon=''},true);$('icg').innerHTML=icGrid(icQuery,icItem()||{});return}
 if(t.dataset.ie)return icSet(it=>{it.ie=t.dataset.ie;it.icon=''});
 if(t.dataset.icu)return $('f6').click();
 if(t.dataset.icr)return icSet(it=>{it.icon=''})});
$('icpk').addEventListener('input',e=>{const t=e.target;if(t.id==='icq'){icQuery=t.value;const it=icItem();$('icg').innerHTML=icGrid(icQuery,it||{})}
 else if(t.id==='iem'){const v=t.value.trim();let g=v;try{g=[...new Intl.Segmenter().segment(v)].slice(0,1).map(x=>x.segment).join('')}catch(er){g=Array.from(v).slice(0,2).join('')}icSet(it=>{it.ie=g;if(g)it.icon=''},true)}});
$('f5').onchange=e=>{const f=e.target.files[0];if(!f)return;if(f.size>1500000){toast('Font is too large (max 1.5 MB)');return}const r=new FileReader();pendingMediaReads++;r.onload=()=>{try{S.cfont=r.result;S.font=5;S.theme='custom';regFont();refresh()}finally{pendingMediaReads--}};r.onerror=r.onabort=()=>{pendingMediaReads--;toast('Could not read this font.')};r.readAsDataURL(f);e.target.value=''};
$('sb').addEventListener('pointerdown',e=>{const h=e.target.closest('[data-drag]');if(!h)return;e.preventDefault();const card=h.closest('.lk'),startY=e.clientY;h.setPointerCapture(e.pointerId);card.style.position='relative';card.style.zIndex=5;card.style.opacity='.85';card.style.transition='none';
 const mv=ev=>{card.style.transform='translateY('+(ev.clientY-startY)+'px)'};
 const up=ev=>{h.removeEventListener('pointermove',mv);h.removeEventListener('pointerup',up);h.removeEventListener('pointercancel',up);const others=[].filter.call(card.parentNode.children,c=>c!==card);
  let idx=0;others.forEach(c=>{const r=c.getBoundingClientRect();if(ev.clientY>r.top+r.height/2)idx++});
  const from=S.links.findIndex(l=>l.id===+card.dataset.id);if(from<0)return refresh();const [m]=S.links.splice(from,1);S.links.splice(idx,0,m);refresh()};
 h.addEventListener('pointermove',mv);h.addEventListener('pointerup',up);h.addEventListener('pointercancel',up)});
$('tb').onclick=e=>{const b=e.target.closest('button');if(!b)return;const k=b.dataset.tab;
 if(tab===k)closeSheet(true);
 else {openSheet(k);if(!DESK()||e.detail===0)$('st').focus({preventScroll:true})}};

let leavingEditor=false,editorSaving=false;
function leaveEditor(){leavingEditor=true;location.href=window.paperStishConfig?.cleanRoutes?'/home':'./'}
function showLeaveNotice(){
 if(editorSaving)return;
 if(!pendingMediaReads&&snap()===savedSnap){leaveEditor();return}
 let dialog=$('psLeaveNotice');
 if(!dialog){
  dialog=document.createElement('dialog');dialog.id='psLeaveNotice';dialog.setAttribute('aria-labelledby','psLeaveTitle');dialog.setAttribute('aria-describedby','psLeaveDescription');
  dialog.innerHTML='<div class="ps-leave-top"><svg class="ps-leave-warning" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7.5v5"/><circle cx="12" cy="16.5" r=".75" fill="currentColor" stroke="none"/></svg><button type="button" data-leave="stay" aria-label="Keep editing" autofocus><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button></div><h2 id="psLeaveTitle">Unsaved changes</h2><p id="psLeaveDescription">Your changes will be lost if you leave without saving.</p><p id="psLeaveError" role="alert" hidden></p><div class="ps-leave-actions"><button type="button" data-leave="discard">Discard</button><button type="button" data-leave="save">Save &amp; leave</button></div>';
  document.body.append(dialog);
  dialog.addEventListener('cancel',e=>{if(editorSaving)e.preventDefault()});
  dialog.addEventListener('click',async e=>{
   const action=e.target.closest('[data-leave]')?.dataset.leave;
   if(!action||editorSaving)return;
   if(action==='stay'){dialog.close();return}
   if(action==='discard'){leaveEditor();return}
   const error=$('psLeaveError');error.hidden=true;
   if(pendingMediaReads){error.textContent='Your files are still loading. Try again when they finish.';error.hidden=false;return}
   const buttons=[...dialog.querySelectorAll('button')],primary=dialog.querySelector('[data-leave=save]');
   buttons.forEach(b=>b.disabled=true);primary.textContent='Saving…';
   try{if(await persistEditor())leaveEditor();else{error.textContent='Could not save your changes. Keep editing or try again.';error.hidden=false}}
   finally{buttons.forEach(b=>b.disabled=false);primary.textContent='Save & leave'}
  });
 }
 $('psLeaveError').hidden=true;
 if(!dialog.open)dialog.showModal();
}
$('sx').onclick=()=>{
 const opener=$('tb').querySelector('[aria-pressed=true]');
 closeSheet(true);opener?.focus({preventScroll:true});
};$('back').onclick=showLeaveNotice;
$('scroll').addEventListener('change',e=>{if(e.target.matches('.ps-tabs input,.ps-catalog-radio'))shopView=e.target.id.split('-').pop()});
$('scroll').onclick=e=>{if(e.target.closest('.ps-showcase,.ps-tabs,.ps-catalog,.ps-about'))return;if(preview){const a=e.target.closest('a');if(!a)return;const h=a.getAttribute('href')||'#';if(h==='#'){e.preventDefault();return}if(a.dataset.lid){clicks[a.dataset.lid]=(clicks[a.dataset.lid]||0)+1;saveClicks()}return}e.preventDefault();if(cvOn)return;if(!$('cpk').hidden||!$('icpk').hidden)return;const la=e.target.closest('[data-lid]');
 if(la&&countMode){clicks[la.dataset.lid]=(clicks[la.dataset.lid]||0)+1;saveClicks();toast('+1 click');if(tab==='stats')openSheet('stats');return}
 if(e.target.closest('.addpill'))openSheet('links')};
function applyTheme(id){const t=THEMES.find(x=>x.id===id);S=Object.assign(S,JSON.parse(JSON.stringify(t)),{theme:id});delete S.n;delete S.cur;delete S.id;S.tc='';if(!t.fx)S.fx='none'}
function shuffle(){const o=THEMES.filter(t=>t.id!==S.theme),t=o[Math.floor(Math.random()*o.length)];applyTheme(t.id);playIn=true;refresh();toast('Applied '+t.n)}
const fi=el=>{const c=el.closest('.lk');if(!c)return -1;const id=+c.dataset.id;return S.links.findIndex(l=>l.id===id)};
$('sb').addEventListener('click',e=>{const b=e.target.closest('[data-act]');if(!b)return;const a=b.dataset.act,v=b.dataset.v;
 if(a==='discard')return discardEdits();
 if(a==='upimg')return $('f1').click();if(a==='upwall')return $('f2').click();
 if(a==='theme'){applyTheme(v);playIn=true}else if(a==='layout'){
  if(!['avatar','large','hero'].includes(v))return;
  $('scroll').scrollTop=0;
  if(S.layout===v)return;
  clearTimeout(ht);pushHist();S.layout=v;refresh();pushHist();
  if(e.detail===0)$('sb').querySelector('[data-act="layout"][data-v="'+v+'"]')?.focus({preventScroll:true});
  return;
 }else if(a==='portrait'){if(!PaperStishProject.isPortrait(v))return;S.image=v}else if(a==='rmimg')S.image='';
 else if(a==='wtype'){S.wall.type=v;if(!S.wall.b)S.wall.b=S.wall.a;if(v==='gradient'&&S.wall.b===S.wall.a)S.wall.b=lighten(S.wall.a)}
 else if(a==='wsolid')S.wall={type:'solid',a:v};else if(a==='wgrad')S.wall={type:'gradient',a:b.dataset.a,b:b.dataset.b};
 else if(a==='font')S.font=+v;else if(a==='ns')S.ns=v;else if(a==='bstyle')S.btnStyle=v;else if(a==='shape'){S.shape=v;S.fine=S.fine||{};S.fine.rad=null}
 else if(a==='anim'){S.anim=v;playIn=true}else if(a==='fx')S.fx=v;else if(a==='replay')playIn=true;
 else if(a==='ttab')tt=v;else if(a==='tmood')tmood=v;else if(a==='shuffle'){shuffle();return}else if(a==='custom')S.theme='custom';
 else if(a==='gm')S.wall.gm=v;else if(a==='gdir')S.wall.dir=v;else if(a==='noise')S.wall.noise=!S.wall.noise;else if(a==='pat')S.wall.pat=v;
 else if(a==='tstyle')S.titleStyle=v;else if(a==='altfont')S.altFont=!S.altFont;else if(a==='tfont')S.tfont=+v;else if(a==='hidefooter')S.hideFooter=!S.hideFooter;else if(a==='uplogo')return $('f3').click();
 else if(['lshape','lfx','lfeat','lthumb','lthumbrm','lreset'].includes(a)){const i=fi(b);if(i<0)return;const l=S.links[i];
  if(a==='lshape')l.r=v;else if(a==='lfx')l.fx=v;else if(a==='lfeat')l.feat=!l.feat;else if(a==='lthumb'){pendingThumb=l.id;return $('f4').click()}else if(a==='lthumbrm')l.thumb='';else{delete l.bg;delete l.tx;l.r='';l.fx='';l.feat=false}}
 else if(a==='llay')S.listLayout=v;else if(a==='fineReset')S.fine={};else if(a==='upfont')return $('f5').click();
 else if(a==='ccount')countMode=!countMode;else if(a==='creset'){clicks={};saveClicks()}
 else if(a==='vsave'){addVersion(($('vname')&&$('vname').value.trim())||'Version '+(versions.length+1));toast('Version saved')}
 else if(a==='vrestore'){restoreVersion(+v);toast('Version restored')}else if(a==='vdel'){versions.splice(+v,1);try{localStorage.setItem(accountKey('pe-versions'),JSON.stringify(versions))}catch(er){}}
 else if(a==='bnon')S.banner.on=!S.banner.on;else if(a==='socon')S.socOn=S.socOn===false;else if(a==='noidx'){S.set=S.set||{};S.set.noindex=!S.set.noindex}
 else if(a==='copylink'){openV();return}
 else if(a==='sadd'){const id=Date.now();S.socials=S.socials||[];S.socials.push({id:id,key:'custom',name:'',url:'',icon:'',ik:'link'});openSocial=id;panel=null}
 else if(a==='ladd')return addLink();
 else if(a==='lico'){const i=fi(b);if(i<0)return;iconEditor.open('link',S.links[i].id);return}
 else if(a==='sico'){const c=b.closest('[data-sid]');if(!c)return;iconEditor.open('soc',+c.dataset.sid);return}
 else if(a==='spick'||a==='scustom'){const key=a==='scustom'?'custom':v,nm=a==='scustom'?'Link':(CAT.find(c=>c[0]===key)||[0,key])[1];S.socials=S.socials||[];S.socials.push({id:Date.now(),key:key,name:nm,url:'',icon:''});socPick=false}
 else if(a==='sdel'||a==='sicon'||a==='siconrm'){const c=b.closest('[data-sid]'),it=c&&(S.socials||[]).find(x=>x.id==c.dataset.sid);if(!it)return;if(a==='sdel')S.socials=S.socials.filter(x=>x!==it);else if(a==='siconrm')it.icon='';else{pendingSoc=it.id;return $('f6').click()}}
 else if(a==='eopen')openE=openE===v?null:v;
 else if(a==='esg'){S.el=S.el||{};const e=b.dataset.e;S.el[e]=S.el[e]||{};S.el[e][b.dataset.k]=b.dataset.v}
 else if(a==='ereset'){if(S.el)delete S.el[v]}
 else if(a==='wc3')S.wall.c=S.wall.c?'':lighten(S.wall.b||S.wall.a);
 else if(a==='badd'){const id=Date.now();S.blocks=S.blocks||[];S.blocks.push(Object.assign({id:id,kind:v,at:S.links.length},BDEF[v]()));openB=id}
 else if(['bopen','bdel','bdup','bseg','bimg','bimgrm'].includes(a)){const c=b.closest('[data-bid]'),i=c?S.blocks.findIndex(x=>x.id==c.dataset.bid):-1;if(i<0)return;const bl=S.blocks[i];
  if(a==='bopen')openB=openB===bl.id?null:bl.id;else if(a==='bdel')S.blocks.splice(i,1);else if(a==='bdup'){const cp=JSON.parse(JSON.stringify(bl));cp.id=Date.now();S.blocks.splice(i+1,0,cp);openB=cp.id}else if(a==='bseg')bl[b.dataset.f]=v;else if(a==='bimgrm')bl[b.dataset.f]='';else{pendingBlk={id:bl.id,f:b.dataset.f};return $('f7').click()}}
 else if(a==='cvon'){cvOn=!cvOn;if(!cvOn)selC=null}
 else if(a==='trreset'){if(S.tr&&selC)delete S.tr[selC]}else if(a==='trall'){S.tr={}}
 else if(a==='csson')S.cssOn=S.cssOn===false;
 else if(a==='cssins'){S.css=(S.css?S.css+'\n':'')+v+'{\n  \n}'}
 else if(a==='cssex'){S.css=(S.css?S.css+'\n':'')+CSSX[+v][1]}
 else if(a==='galign')S.btnAlign=v;else if(a==='gicon')S.iconPos=v;
 else if(a==='lsort')S.links.sort((x,y)=>(x.label||'').localeCompare(y.label||''));else if(a==='lrev')S.links.reverse();
 else if(a==='lresetall')S.links.forEach(l=>{['bg','tx','r','fx','feat','al','ip','w','ja','badge','bc'].forEach(k=>delete l[k])});
 else if(a==='lposall'){if(S.tr)Object.keys(S.tr).filter(k=>k.indexOf('link:')===0).forEach(k=>delete S.tr[k]);S.links.forEach(l=>{delete l.w;delete l.ja;delete l.al;delete l.ip})}
 else if(['lal','lip','lja','lbadge','lhide','lposreset','lapply','ldup','ltop'].includes(a)){const i=fi(b);if(i<0)return;const l=S.links[i];
  if(a==='lal')l.al=v;else if(a==='lip')l.ip=v;else if(a==='lja')l.ja=v;else if(a==='lbadge')l.badge=v;else if(a==='lhide')l.hide=!l.hide;
  else if(a==='lposreset'){if(S.tr)delete S.tr['link:'+l.id];delete l.w;delete l.ja;delete l.al;delete l.ip}
  else if(a==='lapply'){S.links.forEach(o=>{['bg','tx','r','fx','al','ip','w','ja'].forEach(k=>{if(l[k]!==undefined)o[k]=l[k];else delete o[k]})})}
  else if(a==='ldup'){const c=JSON.parse(JSON.stringify(l));c.id=Date.now();S.links.splice(i+1,0,c);openL=c.id;linkSection='Link';$('sb').scrollTop=0}
  else if(a==='ltop'){S.links.splice(i,1);S.links.unshift(l)}}
 else if(['trn','trx','try','trs','trr'].includes(a)){if(selC){S.tr=S.tr||{};const t=S.tr[selC]=S.tr[selC]||{x:0,y:0,s:100,r:0};if(a==='trn'){const p=v.split(':');t[p[0]]=(t[p[0]]||0)+(+p[1])}else if(a==='trx')t.x=0;else if(a==='try')t.y=0;else if(a==='trs')t.s=100;else t.r=0}}
 else if(a==='cvsnap'){S.canvas=S.canvas||{};S.canvas.snap=!S.canvas.snap}
 else if(a==='qadd'){const id=Date.now();
  if(v==='link')return addLink();
  else if(v==='social'){S.socials=S.socials||[];S.socials.push({id:id,key:'custom',name:'',url:'',icon:'',ik:'link'});tab='socials';openSocial=id;panel=null}
  else if(v==='banner'){S.banner.on=true;tab='banner'}
  else{S.blocks=S.blocks||[];S.blocks.push(Object.assign({id:id,kind:v,at:S.links.length},BDEF[v]()));openB=id;panel=null;tab='blocks'}}
 else if(a==='fpreview'){setTimeout(()=>setPreview(true),0);return}
 else if(a==='fshare'){setTimeout(()=>{setPreview(true);openV()},0);return}
 else if(a==='socst')S.socStyle=v;else if(a==='hidebar')S.hideBar=!S.hideBar;else if(a==='hidelogo')S.hideLogo=!S.hideLogo;else if(a==='hideshare')S.hideShare=!S.hideShare;
 else if(a==='col')S[b.dataset.k]=v;
 else if(a==='add')S.links.push({id:Date.now(),type:v,label:P[v][0],url:''});
 else{const i=fi(b);if(i<0)return;if(a==='del')S.links.splice(i,1);else if(a==='up'&&i>0)[S.links[i-1],S.links[i]]=[S.links[i],S.links[i-1]];else if(a==='down'&&i<S.links.length-1)[S.links[i+1],S.links[i]]=[S.links[i],S.links[i+1]]}
 if(!['theme','shuffle','custom','ttab','add','up','down','del','rmimg','anim','fx','replay','tstyle','altfont','tfont','hidefooter','lshape','lfx','lfeat','lthumb','lthumbrm','lreset','llay','fineReset','upfont','ccount','creset','vsave','vrestore','vdel','bnon','socon','noidx','copylink','sadd','sback','spick','scustom','sdel','sicon','siconrm','hidelogo','hideshare','hidebar','socst','qadd','fpreview','fshare','tmood','galign','gicon','lsort','lrev','lresetall','lposall','lal','lip','lja','lbadge','lhide','lposreset','lapply','ldup','ltop','trn','trx','try','trs','trr','cvsnap','lico','sico','ladd','cvon','trreset','trall','csson','cssins','cssex','eopen','esg','ereset','wc3','badd','bopen','bdel','bdup','bseg','bimg','bimgrm'].includes(a))S.theme='custom';
 refresh()});
$('sb').addEventListener('click',e=>{const b=e.target.closest('[data-font-choice],[data-font-star],[data-font-mode],[data-font-more]');if(!b)return;
 if(b.hasAttribute('data-font-choice'))return setLibraryFont(Number(b.dataset.fontChoice));
 if(b.hasAttribute('data-font-star')){const id=Number(b.dataset.fontStar),stars=new Set(fontStars());stars.has(id)?stars.delete(id):stars.add(id);S.starredFonts=[...stars];save();redrawFonts();return}
 if(b.hasAttribute('data-font-mode')){fontMode=b.dataset.fontMode;fontCategory='All';fontLimit=12;openSheet('text',true);return}
 fontLimit+=12;redrawFonts();
});
$('sb').addEventListener('change',e=>{const t=e.target;if(t.hasAttribute('data-font-category')){fontCategory=t.value;fontLimit=12;redrawFonts()}else if(t.hasAttribute('data-font-target')){fontTarget=t.value;openSheet('text',true)}else if(t.hasAttribute('data-font-title')){S.tfont=Number(t.value);refresh()}});
$('sb').addEventListener('click',e=>{const b=e.target.closest('[data-sc-open],[data-sc-key],[data-sc-reset]');if(!b)return;if(b.hasAttribute('data-sc-open'))shopCardOpen=!shopCardOpen;else if(b.hasAttribute('data-sc-reset')){const title=S.shopCard?.title;S.shopCard=typeof title==='string'?{title}:{};}else shopCardState()[b.dataset.scKey]=b.dataset.scValue;shopView='Shop';refresh()});
$('sb').addEventListener('input',e=>{const t=e.target;
 if(t.id==='psFontSearch'){fontQuery=t.value;fontLimit=12;redrawFonts();return}
 if(t.hasAttribute('data-sc-title')){shopView='Shop';shopCardState().title=t.value.slice(0,100);return light()}
 if(t.dataset.scRange){shopView='Shop';shopCardState()[t.dataset.scRange]=+t.value;rngUpd(t);return light()}
 if(t.id==='inm'){S.name=t.value;return light()}if(t.id==='ibio'){S.bio=t.value;$('bioMeter').textContent=S.bio.length+' / 160';return light()}
 if(t.id==='cssta'){S.css=t.value.slice(0,8000);light();const cs=$('csstat');if(cs)cs.textContent=cssStat();return}
 if(t.dataset.tr){const k=t.dataset.tr;if(!selC)return;S.tr=S.tr||{};const o=S.tr[selC]=S.tr[selC]||{x:0,y:0,s:100,r:0};o[k]=+t.value;rngUpd(t);return light()}
 if(t.dataset.bf){const m=t.dataset.bf.match(/^(\d+):(.+)$/),b=m&&(S.blocks||[]).find(x=>x.id==m[1]);if(b){setP(b,m[2],t.value);if(['cap','title'].includes(m[2]))$('st').textContent=t.value||BK.find(x=>x[0]===b.kind)?.[1]||'Block';light()}return}
 if(t.dataset.ls){const a=t.dataset.ls.split(':'),l=S.links.find(x=>x.id==a[0]);if(l){l[a[1]]=+t.value;rngUpd(t);light()}return}
 if(t.dataset.bs){const a=t.dataset.bs.split(':'),b=(S.blocks||[]).find(x=>x.id==a[0]);if(b){b[a[1]]=+t.value;rngUpd(t);light()}return}
 if(t.dataset.esl){const a=t.dataset.esl.split(':');S.el=S.el||{};S.el[a[0]]=S.el[a[0]]||{};S.el[a[0]][a[1]]=+t.value;rngUpd(t);return light()}
 if(t.hasAttribute('data-wang')){S.wall.dir='angle';S.wall.ang=+t.value;S.theme='custom';rngUpd(t);return light()}
 if(t.id==='fq'){$('fres').innerHTML=findHtml(t.value);return}
 if(t.id==='socq'){$('socres').innerHTML=resHtml(t.value);return}if(t.dataset.su||t.dataset.sn){const it=(S.socials||[]).find(x=>x.id==(t.dataset.su||t.dataset.sn));if(it){if(t.dataset.su){it.url=t.value;const hint=$('sb').querySelector('[data-social-hint]');if(hint)hint.hidden=!!it.url}else{it.name=t.value;$('st').textContent=it.name||'Social link'}light()}return}if(t.id==='bntext'){S.banner.text=t.value;return light()}if(t.dataset.set){const k=t.dataset.set;S.set=S.set||{};S.set[k]=k==='slug'?t.value.toLowerCase().replace(/[^a-z0-9_-]/g,''):t.value;if(k==='slug'&&t.value!==S.set.slug)t.value=S.set.slug;return light()}
 if(t.dataset.sl){const k=t.dataset.sl,mn=+t.min,mx=+t.max;S.fine=S.fine||{};S.fine[k]=+t.value;t.style.setProperty('--p',((+t.value-mn)/(mx-mn)*100)+'%');const sv=$('sv_'+k);if(sv)sv.textContent=t.value+'px';return light()}
 if(t.dataset.ci){const k=t.dataset.ci;if(k!=='tc')S.theme='custom';if(k==='wa')S.wall.a=t.value;else if(k==='wb')S.wall.b=t.value;else S[k]=t.value;const cp=t.closest('.cp');if(cp){cp.querySelector('b').style.background=t.value;cp.querySelector('span').textContent=t.value.toUpperCase()}return light()}
 const i=fi(t);if(i>=0&&(['label','url','from','to','badge'].includes(t.dataset.f))){S.links[i][t.dataset.f]=t.value;light();if(t.dataset.f==='label'||t.dataset.f==='url')$('st').textContent=linkName(S.links[i])}});
$('sb').addEventListener('change',e=>{const t=e.target,i=fi(t);if(i<0||t.dataset.f!=='type')return;const l=S.links[i];if(!l.label||l.label===PL(l.type)[0])l.label=P[t.value][0];l.type=t.value;refresh()});

const isL=k=>k.startsWith('lbg:')||k.startsWith('ltx:');
const cssStat=()=>{const t=(S.css||'').trim();if(!t)return 'Write CSS to get started.';const o=scopeCss(S.css);return o?'Applied: '+(o.split('}').length-1)+' rule(s)':'No valid rules found yet.'};
let themeOrder=null,tmood='all';
const shufA=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));const x=a[i];a[i]=a[j];a[j]=x}return a};
const ordThemes=()=>{if(!themeOrder||themeOrder.length!==THEMES.length)themeOrder=shufA(THEMES.map(t=>t.id));return themeOrder.map(id=>THEMES.find(t=>t.id===id))};
const lumOf=h=>{const n=parseInt(h.slice(1),16),c=[n>>16,(n>>8)&255,n&255].map(v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)});return .2126*c[0]+.7152*c[1]+.0722*c[2]};
const satOf=h=>{const n=parseInt(h.slice(1),16),r=n>>16,g=(n>>8)&255,b=n&255,mx=Math.max(r,g,b),mn=Math.min(r,g,b);return mx?(mx-mn)/mx:0};
const themeMood=t=>{const a=t.wall.a||'#000000',b=t.wall.b||a,l=(lumOf(a)+lumOf(b))/2,sa=Math.max(satOf(a),satOf(b));return sa>.6&&l>.08&&l<.7?'bold':l<.2?'dark':'light'};
const HD={theme:'Choose a preset',header:'Photo, name and bio',style:'Fine-tune each element',wallpaper:'Background and gradients',colors:'All page colors',text:'Fonts and sizes',buttons:'Button style and colors',layout:'List, grid and spacing',motion:'Animations',links:'Add and edit links',blocks:'Text, images, video, more',socials:'Icons under your bio',banner:'Announcement message',canvas:'Drag things anywhere',code:'Custom CSS',footer:'Show or hide footer',stats:'Test clicks in preview',history:'Undo and saved versions',settings:'Address, title, domain'};
const hubCards=keys=>{
 const labels=Object.fromEntries(TABS);
 return `<div class="studio-list">${keys.map(k=>`<button type="button" data-go="${k}">
  <span>${studioIcon(k)}</span><span><b>${labels[k]}</b><small>${HD[k]||''}</small></span>${studioIcon('arrow')}
 </button>`).join('')}</div>`;
};
const FIND=[
['Add stickers','stickers','sticker decoration sticker library upload layer','Stickers'],
['Change button color','buttons','button colour color text link all','Design › Buttons'],['Change one link’s color','links','single individual link color dot style','Links › Style'],
['Add a link','links','add new link button create','Links'],['Reorder links','links','drag order sort move arrange','Links › ⠿ handle'],['Reset a link’s position','links','reset position undo move width','Links › More › Reset position'],
['Reset all link positions','links','reset all positions links','Links › All link settings'],['Hide a link','links','hide show visible remove','Links › Link › Show on page'],['Schedule a link','links','schedule time date show hide after from','Links › More'],
['Add a badge (New, Hot)','links','badge new hot sale label tag','Links › Style'],['Link thumbnail image','links','thumbnail picture image featured card','Links › Layout'],['Link icon','links','icon emoji symbol change','Links › icon button'],
['Link width and alignment','links','width align center left right icon position','Links › Layout'],['Link style for all links','links','apply all same style','Links › More › Apply to all'],
['Grid or cards layout','layout','grid cards list layout','Design › Layout'],['Spacing and sizes','layout','spacing height size radius shadow margin sliders','Design › Layout'],['Corner roundness','layout','corner round radius pill square','Design › Layout'],
['Button border and shadow','layout','border shadow outline glow','Design › Layout'],['Button shape (pill, square)','buttons','shape pill square rounded','Design › Buttons'],['Solid, glass or outline buttons','buttons','style solid glass outline','Design › Buttons'],
['Change the background','wallpaper','background wallpaper color gradient image pattern blur','Design › Wallpaper'],['Make a gradient','wallpaper','gradient angle colors direction','Design › Wallpaper'],['Use a background image','wallpaper','image photo picture upload background','Design › Wallpaper'],
['Page colors','colors','colors text background title button','Design › Colors'],['Change the font','text','font typeface text style','Design › Text'],['Upload my own font','text','custom font upload ttf otf woff','Design › Text'],
['Name size and color','style','name title size color weight','Design › Style'],['Style the bio','style','bio text color size spacing','Design › Style'],['Avatar shape and border','style','avatar picture round border shadow','Design › Style'],
['Profile photo','header','profile photo avatar picture image','Profile'],['Name and bio text','header','name bio title description edit','Profile'],['Cover or large header','header','layout hero cover large banner','Profile'],['Use a logo as title','header','logo title image','Profile'],
['Pick a theme','theme','theme preset look style shuffle','Design › Theme'],['Animations and effects','motion','animation entrance effect pulse shake glow','Design › Motion'],
['Social icons','socials','social icons instagram tiktok links bio','Add › Socials'],['Add an announcement banner','banner','banner announcement message notice','Add › Banner'],['Add text, image or video','blocks','block text image video music divider spacer countdown embed','Add › Blocks'],
['Countdown timer','blocks','countdown timer launch date','Add › Blocks'],['HTML or embed code','blocks','html embed code iframe youtube spotify','Add › Blocks'],
['Move things anywhere','canvas','free move drag canvas position place','More › Canvas'],['Reset all positions','canvas','reset positions move canvas','More › Canvas'],['Custom CSS','code','css code style custom advanced','More › Code'],
['Hide the footer','footer','footer hide made with brand','More › Footer'],['Hide the corner logo or share button','footer','hide logo share icon corner button remove','More › Footer'],['Hide the sign-up bar','footer','hide try for free bar signup banner','More › Footer'],['See clicks','stats','stats analytics clicks counts','More › Stats'],['Undo and saved versions','history','undo redo history versions restore','More › History'],
['Page address and domain','settings','address url domain slug seo title description search','More › Settings']];
const findHtml=q=>{q=(q||'').toLowerCase().trim();const nm={};TABS.forEach(t=>{nm[t[0]]=t[1]});const toks=q.split(/\s+/).filter(Boolean);
 const L=q?FIND.filter(f=>{const h=(f[0]+' '+f[2]).toLowerCase();return toks.every(t=>h.indexOf(t)>-1)}):FIND.filter(f=>['Change button color','Add a link','Change the background','Change the font','Move things anywhere','Reset a link’s position','Pick a theme','Hide the footer'].includes(f[0]));
 const extra=(!q||'preview visitor see'.indexOf(q)>-1||/pre|vis/.test(q))?`<button class="fr2" data-act="fpreview"><b>Preview as a visitor</b><small>Top bar › eye icon</small></button>`:'';
 return (q?'':'<div class="lbl" style="margin-top:12px">Popular</div>')+extra+L.map(f=>`<button class="fr2" data-go="${f[1]}"><b>${esc(f[0])}</b><small>${f[3]}</small></button>`).join('')+((!L.length&&!extra)?'<p class="sub">Nothing found. Try another word, like “color” or “font”.</p>':'')};
const getColor=k=>{if(k.startsWith('sc:')){const c=S.shopCard||{},f=k.slice(3);return c[f]||(f==='tx'?PaperStishShop.previewText(c,S.btn,S.bt):f==='shc'?'#000000':c.bg||S.btn)}if(isL(k)){const l=S.links.find(x=>x.id==k.slice(4));return l?(k[1]==='b'?(l.bg||S.btn):(l.tx||S.bt)):'#000000'}
 if(k.startsWith('lbc:')){const l=S.links.find(x=>x.id==k.slice(4));return (l&&l.bc)||'#8a5bf6'}
 if(k.startsWith('el:')){const a=k.split(':');return EV(a[1],a[2])||EDc(a[1],a[2])}
 if(k.startsWith('bc:')){const b=(S.blocks||[]).find(x=>x.id==k.slice(3));return (b&&b.c)||S.pt}
 if(k==='wc')return S.wall.c||S.wall.b||S.wall.a;if(k==='fbc')return (S.fine&&S.fine.bc)||S.btn;if(k==='fsc')return (S.fine&&S.fine.shc)||'#000000';
 return k==='bnbg'?S.banner.bg:k==='bnfg'?S.banner.fg:k==='wa'?S.wall.a:k==='wb'?(S.wall.b||S.wall.a):k==='tc'?(S.tc||S.pt):S[k]};
function applyColor(k,v){if(k.startsWith('sc:')){shopView='Shop';shopCardState()[k.slice(3)]=v;}else if(isL(k)){const l=S.links.find(x=>x.id==k.slice(4));if(l){if(k[1]==='b')l.bg=v;else l.tx=v}}
 else if(k.startsWith('lbc:')){const l=S.links.find(x=>x.id==k.slice(4));if(l)l.bc=v}
 else if(k.startsWith('el:')){const a=k.split(':');S.el=S.el||{};S.el[a[1]]=S.el[a[1]]||{};S.el[a[1]][a[2]]=v}
 else if(k.startsWith('bc:')){const b=(S.blocks||[]).find(x=>x.id==k.slice(3));if(b)b.c=v}
 else if(k==='wc')S.wall.c=v;else if(k==='fbc'){S.fine=S.fine||{};S.fine.bc=v}else if(k==='fsc'){S.fine=S.fine||{};S.fine.shc=v}
 else if(k==='bnbg'||k==='bnfg'){S.banner[k==='bnbg'?'bg':'fg']=v}
 else{if(k!=='tc')S.theme='custom';if(k==='wa')S.wall.a=v;else if(k==='wb')S.wall.b=v;else S[k]=v}
 const cp=document.querySelector('.cp[data-pick="'+k+'"]');if(cp){cp.querySelector('b').style.background=v;cp.querySelector('span').textContent=v.toUpperCase()}light()}
const h2r=(h,s,v)=>{const f=n=>{const k=(n+h/60)%6;return v-v*s*Math.max(0,Math.min(k,4-k,1))};return [f(5),f(3),f(1)]};
const hsv2hex=(h,s,v)=>'#'+h2r(h,s,v).map(x=>Math.round(x*255).toString(16).padStart(2,'0')).join('');
function hex2hsv(x){const n=parseInt(x.slice(1),16),r=(n>>16)/255,g=((n>>8)&255)/255,b=(n&255)/255,mx=Math.max(r,g,b),mn=Math.min(r,g,b),d=mx-mn;let h=0;
 if(d){h=mx===r?((g-b)/d)%6:mx===g?(b-r)/d+2:(r-g)/d+4;h*=60;if(h<0)h+=360}return {h:h,s:mx?d/mx:0,v:mx}}
const BASIC_COLORS=[['White','#ffffff'],['Black','#000000'],['Red','#ff0000'],['Blue','#0000ff'],['Green','#008000'],['Yellow','#ffff00'],['Gray','#808080'],['Orange','#ffa500'],['Purple','#800080'],['Pink','#ffc0cb'],['Brown','#a52a2a'],['Cyan','#00ffff']];
const PK=['#ff1fa9','#ff5a00','#ffc400','#a6ff00','#00ff8c','#00d4ff','#5b6cf0','#8a5bf6','#ffffff','#e7e5e4','#a1a1aa','#27272a','#000000','#ceedf8','#ffd9b0','#7a4b2a','#2d1106','#0f2a4a'];
let saved=[];try{saved=JSON.parse(localStorage.getItem(accountKey('pe-saved-colors'))||'[]')}catch(e){}
let pk={k:'',orig:'',h:0,s:0,v:0};
const rgbOf=x=>{const n=parseInt(x.slice(1),16);return [n>>16,(n>>8)&255,n&255]};
const toHsv=x=>{const n=hex2hsv(x);if(n.s===0)n.h=pk.h||0;return n};
function swatches2(){
 const names=new Map(BASIC_COLORS.map(([name,color])=>[color,name]));
 const colors=[...new Set([...names.keys(),...(Array.isArray(saved)?saved:[]),...PK].filter(c=>typeof c==='string'&&/^#[0-9a-f]{6}$/i.test(c)).map(c=>c.toLowerCase()))];
 $('cpsw').innerHTML='<button class="plus" data-plus="1" aria-label="Save this color">+</button>'+colors.map(c=>`<button type="button" data-c="${c}" style="background:${c}" aria-label="${names.has(c)?names.get(c)+' '+c:c}" title="${names.get(c)||c}"></button>`).join('')
}
function pkPaint(){const hx=hsv2hex(pk.h,pk.s,pk.v),c=rgbOf(hx),th=pk.h*Math.PI/180,p=Math.round(pk.v*100);
 $('wk').style.left=(50+pk.s*50*Math.sin(th))+'%';$('wk').style.top=(50-pk.s*50*Math.cos(th))+'%';$('wk').style.background=hx;
 $('bri').value=p;$('bri').style.setProperty('--p',p+'%');$('bpct').textContent=p+'%';$('bpct').style.left='calc('+p+'% + '+((.5-p/100)*34)+'px)';
 [['cr',c[0]],['cg',c[1]],['cb',c[2]]].forEach(x=>{if(document.activeElement!==$(x[0]))$(x[0]).value=x[1]});
 if(document.activeElement!==$('cphex'))$('cphex').value=hx.toUpperCase();$('cpprev').style.background=hx;
 [].forEach.call($('cpsw').querySelectorAll('[data-c]'),b=>b.setAttribute('aria-pressed',b.dataset.c===hx));return hx}
function pkApply(){applyColor(pk.k,pkPaint())}
function openPick(k,title){const v=hex(getColor(k));pk={k:k,orig:v,h:0,s:0,v:0};Object.assign(pk,hex2hsv(v));$('cpt').textContent=title;swatches2();$('cpk').hidden=false;$('cpsw').scrollLeft=0;pkPaint()}
function closePick(){$('cpk').hidden=true}
$('sb').addEventListener('click',e=>{const p=e.target.closest('[data-pick]');if(p)openPick(p.dataset.pick,p.dataset.title)});
$('cpsw').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
 if(b.dataset.plus){const hx=hsv2hex(pk.h,pk.s,pk.v);saved=[hx].concat(saved.filter(x=>x!==hx)).slice(0,10);try{localStorage.setItem(accountKey('pe-saved-colors'),JSON.stringify(saved))}catch(er){}swatches2();pkPaint();toast('Color saved');return}
 Object.assign(pk,toHsv(b.dataset.c));pkApply()});
const whMove=e=>{const r=$('wheel').getBoundingClientRect(),dx=e.clientX-(r.left+r.width/2),dy=e.clientY-(r.top+r.height/2);pk.s=Math.min(1,Math.hypot(dx,dy)/(r.width/2));pk.h=(Math.atan2(dx,-dy)*180/Math.PI+360)%360;if(pk.v<.05)pk.v=.5;pkApply()};
$('wheel').addEventListener('pointerdown',e=>{$('wheel').setPointerCapture(e.pointerId);whMove(e);$('wheel').onpointermove=whMove});
$('wheel').addEventListener('pointerup',()=>{$('wheel').onpointermove=null});
$('bri').addEventListener('input',e=>{pk.v=+e.target.value/100;pkApply()});
['cr','cg','cb'].forEach(id=>$(id).addEventListener('input',()=>{const v=['cr','cg','cb'].map(i=>parseInt($(i).value,10));if(v.some(x=>isNaN(x)||x<0||x>255))return;
 Object.assign(pk,toHsv('#'+v.map(x=>x.toString(16).padStart(2,'0')).join('')));pkApply()}));
$('cphex').addEventListener('input',e=>{let v=e.target.value.trim();if(v[0]!=='#')v='#'+v;if(/^#[0-9a-f]{6}$/i.test(v)){Object.assign(pk,toHsv(v.toLowerCase()));pkApply()}});
$('cpc').onclick=()=>{applyColor(pk.k,pk.orig);closePick()};
$('cps').onclick=closePick;
$('cpk').addEventListener('click',e=>{if(e.target===$('cpk'))closePick()});
function restore(j){const art=iconEditor.resume();resetTaps();S=JSON.parse(j,historyValue);axSelected=null;selectedRow=null;selC=null;if(skSelected&&!skCurrent()){skSelected=null;skMode='all'}playIn=false;renderPage();if(tab)openSheet(tab,true);if(art&&(art.type==='soc'?S.socials:S.links)?.some(r=>r.id===art.id))iconEditor.open(art.type,art.id,art.tab);btns()}
$('undo').onclick=()=>{clearTimeout(ht);pushHist();if(hi>0){hi--;restore(hist[hi])}};
$('redo').onclick=()=>{if(hi<hist.length-1){hi++;restore(hist[hi])}};
function discardEdits(){
 if(editorSaving || snap()===savedSnap)return;
 if(pendingMediaReads){toast('Finish loading your selected files first.');return}
 if(!confirm('Discard all changes since your last save?'))return;
 clearTimeout(ht);hist=[savedSnap];hi=0;saveFailed=false;restore(savedSnap);toast('Changes discarded');
}
async function persistEditor(){
 if(editorSaving||pendingMediaReads){if(pendingMediaReads)toast('Finish loading your selected files before saving.');return false}
 if(projectRevision>0 && snap()===savedSnap)return true;
 editorSaving=true;saveFailed=false;clearTimeout(ht);pushHist();
 // A delayed write can replace S with a reconciled draft. Hold edits until it returns.
 const stage=$('stage'),focus=document.activeElement;
 stage.inert=true;
 for(const id of ['axShortcut','studioPreview','deleteSelected','share'])$(id).disabled=true;
 try{const p=await PaperStishProject.save('editor',S,projectRevision);
  S=p.state;projectRevision=p.revision;
  if(p.recovered){location.reload();return false}
  iconHistory.clear();iconOriginals.clear();savedSnap=snap();hist=[savedSnap];hi=0;
  renderPage();toast('Draft saved');return true
 }catch(error){saveFailed=true;toast(error.message||'Could not save profile.');return false}
 finally{
  editorSaving=false;stage.inert=false;
  for(const id of ['axShortcut','studioPreview','deleteSelected','share'])$(id).disabled=false;
  btns();
  if(stage.contains(focus)&&document.activeElement===document.body)focus.focus({preventScroll:true});
 }
}
$('save').onclick=()=>persistEditor();
$('share').onclick=openV;
$('pvPublish').onclick=openV;
if(!window.PaperStishCloud?.publication){
 $('share').setAttribute('aria-label','Sharing options');
 $('share').title='Sharing options';
 $('share').querySelector('span').textContent=$('pvPublish').textContent='Share';
}
document.addEventListener('keydown',event=>{
 if(event.defaultPrevented||event.isComposing||preview||document.querySelector('dialog[open],.cpk:not([hidden]),#vsh:not([hidden])'))return;
 if((event.metaKey||event.ctrlKey)&&!event.altKey&&!event.shiftKey&&event.key.toLowerCase()==='s'){
  event.preventDefault();
  if(!$('save').disabled)void persistEditor();
 }
});
function syncBar(){
 const bar=$('sbar');
 bar.hidden=!preview||!!S.hideBar;
 if(!bar.hidden)$('sblogo').src=document.querySelector('.chip.l img').src;
}
// Capture only the visitor-facing renderer, not the entire private state,
// editor controls, hidden/scheduled links, stored credentials or draft history.
function publicationSnapshot(){
 if(pendingMediaReads||snap()!==savedSnap||projectRevision<1)throw Error('Save your profile before publishing.');
 const previous={preview,cvOn,selC,playIn,shopView};
 try{
  preview=true;cvOn=false;selC=null;playIn=false;shopView=null;
  renderPage();
  const page=$('page').cloneNode(false), scroll=$('scroll').cloneNode(true);
  const fontIds=[S.font,S.altFont?S.tfont:null,EV('name','ff'),EV('bio','ff'),S.buttonFont,...(S.blocks||[]).map(b=>b.fontId),...axItems().map(item=>item.fontId)].filter(x=>globalThis.PaperStishFonts?.entry(x));
  if(fontIds.length)page.setAttribute('data-font-ids',[...new Set(fontIds)].join(','));
  page.classList.remove('play','canvas-on');
  scroll.querySelectorAll('.sel,.ps-sticker-edit,.ps-sticker-selected,.ps-ax-selected').forEach(el=>el.classList.remove('sel','ps-sticker-edit','ps-sticker-selected','ps-ax-selected'));
  // Percentage sticker positioning is tied to the published scroll width.
  scroll.querySelectorAll('.ps-sticker').forEach(el=>{
   const sticker=skList().find(x=>x.id===el.dataset.stickerId);
   if(sticker)el.style.top=skClamp(sticker.y,0,4000,25)+'cqw';
  });
  scroll.querySelectorAll('iframe').forEach(el=>{
   const link=document.createElement('a');link.href=el.src;link.textContent='Open embedded content';el.replaceWith(link);
  });
  scroll.querySelectorAll('.bcd[data-t]').forEach(el=>{
   const date=new Date(Number(el.dataset.t));const value=el.querySelector('.cdv');
   if(value&&!Number.isNaN(date.getTime())){value.textContent=date.toISOString().slice(0,10);el.removeAttribute('data-t')}
  });
  scroll.querySelectorAll('[data-open], [tabindex], [contenteditable]').forEach(el=>{
   el.removeAttribute('data-open');el.removeAttribute('tabindex');el.removeAttribute('contenteditable');
  });
  scroll.querySelectorAll('a[href]').forEach(el=>{
   const label=el.closest('.ps-checkout')?.parentElement.querySelector('h3')?.textContent||el.getAttribute('aria-label')||el.querySelector(':scope > span')?.textContent||el.textContent;
   if(label?.trim())el.setAttribute('data-analytics-label',label.trim().slice(0,160));
  });
  page.append(scroll);
  return PaperStishIcon.publish(page,{title:String(S.set?.title||S.name||'PaperStish profile').slice(0,200),css:ucss.textContent||'',font:S.cfont||'',noindex:!!S.set?.noindex});
 }finally{
  ({preview,cvOn,selC,playIn,shopView}=previous);renderPage();
 }
}
let publicationRequest=0, publicationBusy=false;
function showPublicationControls(){
 const api=window.PaperStishCloud?.publication;
 if(!api)return;
 const token=++publicationRequest,status=$('share-status');
 const root=$('publication-controls')||document.createElement('div');
 root.id='publication-controls';
 root.style.cssText='display:grid;gap:10px;margin:16px 0';
 status.after(root);
 const button=(label,action,kind)=>{
  const b=document.createElement('button');b.type='button';b.className='btng';b.textContent=label;b.onclick=action;
  if(kind)b.dataset.publicAction=kind;
  return b;
 };
 const run=async action=>{
  if(publicationBusy)return;
  publicationBusy=true;root.querySelectorAll('button').forEach(b=>b.disabled=true);
  try{await action();publicationBusy=false;showPublicationControls()}
  catch(error){status.textContent=error.message||'Publication request failed. Please retry.';publicationBusy=false;root.querySelectorAll('button').forEach(b=>b.disabled=false)}
 };
 status.textContent='Checking publication status…';root.replaceChildren();
 api.status().then(current=>{
  if(token!==publicationRequest||$('vsh').hidden)return;
  const slug=String(S.set?.slug||'').trim().toLowerCase();
  const clean=window.paperStishConfig?.cleanRoutes;
  if(current){
   const url=location.origin+'/'+current.username;
   status.textContent=current.revision===projectRevision?'Your saved profile is published.':'Your previous version is live. Publish again to update it.';
   const link=document.createElement('a');link.href=url;link.textContent=url;link.target='_blank';link.rel='noopener noreferrer';
   root.append(link,button('Copy public link',async()=>{try{await navigator.clipboard.writeText(url);toast('Link copied')}catch{toast('Select the public link to copy it.')}}));
  }else status.textContent='Your profile is private. Publishing will make the visible content of your saved profile available to anyone with its link.';
  if(!clean){status.textContent='Public publishing is available on the hosted PaperStish website.';return}
  if(!slug){status.textContent+=' Choose and save a username first.';}
  const publish=button(current?'Publish latest version':'Publish profile',()=>run(async()=>{
   if(pendingMediaReads||snap()!==savedSnap||projectRevision<1)throw Error('Save your profile before publishing.');
   if(!slug)throw Error('Choose and save a username first.');
   if(!confirm('Make the saved profile at '+location.origin+'/'+slug+' public? Anyone with the link can see its visible content. Check that you are not sharing private information.'))return;
   const result=await api.publish(projectRevision,await publicationSnapshot());
   if(result!==slug)throw Error('Unexpected publication response. Refresh the status.');
   toast('Profile published');
  }),'publish');
  const needsSave=projectRevision<1||snap()!==savedSnap||pendingMediaReads>0;
  if(needsSave)status.textContent+=' Save your draft before publishing.';
  publish.disabled=!slug||needsSave;
  root.append(publish);
  if(current)root.append(button('Unpublish profile',()=>run(async()=>{
   if(confirm('Remove this profile from public access? Your saved draft will remain private.')){await api.unpublish();toast('Profile unpublished')}
  }),'unpublish'));
 }).catch(error=>{
  if(token!==publicationRequest)return;
  status.textContent=error.message||'Could not check publication status.';
  root.replaceChildren(button('Retry',showPublicationControls));
 });
}
let publishOpener;
function openV(){
 publishOpener=document.activeElement;
 for(const node of document.querySelectorAll('.studio-top,.pvbar,#stage'))node.inert=true;
 if(window.PaperStishCloud?.publication)showPublicationControls();
 $('vmade').hidden=!!S.hideFooter;
 $('vsh').hidden=false;
 $('vx').focus();
}
function closeV(){
 if($('vsh').hidden||publicationBusy)return;
 ++publicationRequest;$('vsh').hidden=true;
 for(const node of document.querySelectorAll('.studio-top,.pvbar,#stage'))node.inert=false;
 publishOpener?.focus?.({preventScroll:true});
}
document.querySelector('.chip.r').addEventListener('click',()=>{if(preview)openV()});
document.querySelector('.chip.r').setAttribute('role','button');document.querySelector('.chip.r').setAttribute('tabindex','0');document.querySelector('.chip.r').setAttribute('aria-label','Share this page');document.querySelector('.chip.r').removeAttribute('aria-hidden');
$('vx').onclick=closeV;$('vsh').addEventListener('click',e=>{if(e.target===$('vsh'))closeV()});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('vsh').hidden)closeV()});
let lastEditorScroll=0;
function setPreview(on){
 closeV();
 if(publicationBusy||editorSaving)return;
 if(on&&!preview)lastEditorScroll=$('scroll').scrollTop;
 preview=on;document.body.classList.toggle('preview',on);
 // Preserve the active tool, panel scroll and unfinished text while previewing.
 $('stage').classList.toggle('open',!on&&!!tab);
 $('coach').hidden=true;
 playIn=on;renderPage();$('scroll').scrollTop=on?0:lastEditorScroll;
 if(on)$('pvback').focus({preventScroll:true});
 else {
  if(DESK()&&!tab)openSheet('header');
  $('studioPreview').focus({preventScroll:true});
 }
}
document.querySelectorAll('.pvb').forEach(b=>{b.onclick=()=>setPreview(true)});$('pvback').onclick=()=>setPreview(false);
hist=[snap()];hi=0;savedSnap=hist[0];
renderPage();btns();
const DEVW={phone:'390px',tablet:'768px',desktop:'4000px'};
$('devbar').addEventListener('click',e=>{const b=e.target.closest('[data-dev]');if(!b)return;$('stage').style.setProperty('--dw',DEVW[b.dataset.dev]);[].forEach.call($('devbar').children,x=>x.setAttribute('aria-pressed',x===b))});
window.matchMedia('(min-width:820px)').addEventListener('change',e=>{
 if(e.matches&&!tab&&!preview)openSheet('header');
 $('tb').inert=!!tab&&!e.matches;
});
if(DESK())openSheet('header');
if(window.PaperStishCloud?.publication&&new URLSearchParams(location.search).get('publish')==='1'){setPreview(true);openV();}
else if(new URLSearchParams(location.search).get('preview')==='1')setPreview(true);
try{if(!localStorage.getItem(accountKey('pe-coach')))setTimeout(()=>{if(!tab&&!preview)$('coach').hidden=false},700)}catch(e){}
$('coachx').onclick=()=>{$('coach').hidden=true;try{localStorage.setItem(accountKey('pe-coach'),'1')}catch(e){}};if(S.cfont)regFont();
const tbh=()=>document.documentElement.style.setProperty('--tbh',($('tb').offsetHeight+12)+'px');tbh();addEventListener('resize',tbh);
window.addEventListener('beforeunload',event=>{if(!leavingEditor&&(pendingMediaReads||snap()!==savedSnap)){event.preventDefault();event.returnValue=''}});window.addEventListener('pageshow',event=>{if(event.persisted&&snap()===savedSnap)location.reload()});window.addEventListener('storage',event=>{if(event.key===PaperStishProject.key){if(snap()===savedSnap)location.reload();else toast('Profile changed in another tab. Reload before saving.')}});
})();
