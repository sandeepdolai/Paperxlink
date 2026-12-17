import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
const source=await readFile(new URL('../assets/js/project-store.js',import.meta.url),'utf8');
const make=(initial={},fail=false)=>{
 const values=new Map(Object.entries(initial));
 const localStorage={getItem:k=>values.get(k)??null,setItem:(k,v)=>{if(fail)throw new Error('Quota exceeded');values.set(k,String(v))}};
 const ctx=vm.createContext({localStorage});vm.runInContext(source,ctx);
 return {api:ctx.PaperStishProject,values};
};
const eq=(a,b)=>assert.equal(JSON.stringify(a),JSON.stringify(b));
test('fresh dashboard and editor expose the same identity, links and social addresses',()=>{
 const {api}=make(),d=api.open('dashboard').state,e=api.open('editor').state;
 assert.equal(d.name,e.name);assert.equal(d.bio,e.bio);assert.equal(d.username,e.set.slug);
 eq(d.links.map(x=>x.title),e.links.map(x=>x.label));
 assert.equal(d.name,'');assert.equal(d.bio,'');assert.equal(d.username,'');assert.equal(d.avatar,'');
 eq(d.links,[]);eq(d.socials,{});eq(e.socials,[]);
});
test('editor changes reach dashboard; dashboard edits preserve rich editor properties',()=>{
 const {api}=make();let p=api.open('editor');p.state.name='QA';p.state.links.push({id:1,type:'custom',label:'First',url:'https://example.org',badge:'New',hide:true});p.state.set.slug='qa-name';
 api.save('editor',p.state,p.revision);let d=api.open('dashboard');
 assert.equal(d.state.name,'QA');assert.equal(d.state.username,'qa-name');assert.equal(d.state.links[0].title,'First');assert.equal(d.state.links[0].on,false);
 d.state.links[0].title='Second';d.state.links[0].on=true;api.save('dashboard',d.state,d.revision);
 const e=api.open('editor').state;assert.equal(e.links[0].label,'Second');assert.equal(e.links[0].badge,'New');assert.equal(e.links[0].hide,false);
});
test('link IDs survive reorder, deletion and addition',()=>{
 const {api}=make();let p=api.open('dashboard');p.state.links=['One','Two','Three'].map(title=>({title,url:'https://example.org',icon:'link',on:true}));
 p=api.save('dashboard',p.state,p.revision);const id=p.state.links[0]._psId;
 p.state.links.reverse();p.state.links.splice(1,1);p.state.links.push({title:'Added',url:'https://example.com',icon:'link',on:true});
 api.save('dashboard',p.state,p.revision);const e=api.open('editor').state;
 assert.equal(e.links.find(x=>x.id===id).label,'One');assert.equal(e.links.at(-1).label,'Added');assert.equal(new Set(e.links.map(x=>x.id)).size,e.links.length);
});
test('shared content and appearance roundtrip without discarding editor-only blocks',()=>{
 const {api}=make();let p=api.open('editor');p.state.blocks=[{id:101,kind:'divider',style:'line'},{id:102,kind:'text',title:'Note',body:'Hello'}];p.state.btnStyle='outline';p.state.shape='8px';p.state.btn='#123456';
 api.save('editor',p.state,p.revision);let d=api.open('dashboard');assert.equal(d.state.content[0].value,'Hello');assert.equal(d.state.style,'outline');assert.equal(d.state.shape,'square');
 d.state.content[0].value='Updated';d.state.color='#abcdef';api.save('dashboard',d.state,d.revision);
 const e=api.open('editor').state;assert.ok(e.blocks.some(x=>x.kind==='divider'));assert.equal(e.blocks.find(x=>x.kind==='text').body,'Updated');assert.equal(e.btn,'#abcdef');
});
test('legacy migration leaves both old records untouched and preserves editor-specific properties',()=>{
 const oldD=JSON.stringify({name:'Old dashboard',domainMethod:'manual'}),oldE=JSON.stringify({name:'Old editor',bio:'legacy',css:'body{}',links:[{id:41,type:'custom',label:'Old',url:'https://example.com',badge:'New'}]});
 const {api,values}=make({'paperstish-v1':oldD,'profile-editor-v2':oldE});let d=api.open('dashboard');
 assert.equal(d.state.name,'Old editor');assert.equal(d.state.domainMethod,'manual');assert.equal(d.state.links[0].title,'Old');api.save('dashboard',d.state,d.revision);
 assert.equal(values.get('paperstish-v1'),oldD);assert.equal(values.get('profile-editor-v2'),oldE);assert.equal(api.open('editor').state.css,'body{}');
});
test('stale revisions and storage failures cannot silently overwrite data',()=>{
 const {api}=make();const a=api.open('dashboard'),b=api.open('editor');a.state.name='First';api.save('dashboard',a.state,a.revision);
 b.state.name='Stale';assert.throws(()=>api.save('editor',b.state,b.revision),/another tab/);assert.equal(api.open('dashboard').state.name,'First');
 const failed=make({},true).api;const p=failed.open('dashboard');assert.throws(()=>failed.save('dashboard',p.state,p.revision),/Quota/);
});
test('unsupported or corrupt canonical records are not overwritten',()=>{
 const {api,values}=make({'paperstish-project-v1':'{"schema":99}'});assert.throws(()=>api.open('dashboard'),/Unsupported/);assert.equal(values.get('paperstish-project-v1'),'{"schema":99}');
});

test('cloud mode keeps local records separate and advances only after a confirmed save',async()=>{
 const {api,values}=make({'paperstish-v1':JSON.stringify({name:'Device-only profile'})});
 const calls=[];
 api.connect(null,async(revision,document)=>{
  calls.push({revision,document});
  if(calls.length===1)throw new Error('Connection lost');
  return revision+1;
 });
 const project=api.open('editor');
 assert.equal(project.state.name,'');
 project.state.name='Private profile';
 await assert.rejects(api.save('editor',project.state,0),/Connection lost/);
 assert.equal(api.open('editor').revision,0);
 const saved=await api.save('editor',project.state,0);
 assert.equal(saved.revision,1);
 assert.equal(api.open('dashboard').state.name,'Private profile');
 eq(calls[0],calls[1]);
 assert.equal(calls[1].document.revision,undefined);
 assert.equal(values.has(api.key),false);
});

test('fresh profiles use a neutral solid background, while explicitly saved wallpapers survive',async()=>{
 const {api}=make();
 assert.equal(api.defaults('dashboard').background,'neutral');
 eq(api.defaults('editor').wall,{type:'solid',a:'#202020'});
 assert.equal(api.open('dashboard').state.background,'neutral');
 eq(api.open('editor').state.wall,{type:'solid',a:'#202020'});
 api.connect(null,async revision=>revision+1);
 eq(api.open('editor').state.wall,{type:'solid',a:'#202020'});
 const d=api.open('dashboard');
 d.state.background='sky';
 await api.save('dashboard',d.state,d.revision);
 const selected=api.open('editor');
 eq(selected.state.wall,{type:'image',a:'#000000',img:'assets/images/dashboard-8.jpg'});
 const document={schema:1,dashboard:api.open('dashboard').state,editor:selected.state};
 api.connect({revision:1,document},async revision=>revision+1);
 eq(api.open('editor').state.wall,selected.state.wall);
 assert.equal(api.open('dashboard').state.background,'sky');
});

test('3D avatar defaults preserve explicit choices and uploaded profile images',async()=>{
 const {api,values}=make();
 const [male,female]=api.portraits.map(p=>p.path);
 assert.equal(male,'assets/images/avatar-portrait-male.webp');
 assert.equal(female,'assets/images/avatar-portrait-female.webp');
 assert.equal(api.isPortrait(male),true);
 assert.equal(api.heroPortrait(''),'assets/images/avatar-hero-male.webp');
 assert.equal(api.heroPortrait(male),'assets/images/avatar-hero-male.webp');
 assert.equal(api.heroPortrait(female),'assets/images/avatar-hero-female.webp');
 assert.equal(api.heroPortrait('https://example.org/assets/images/avatar-portrait-female.webp'),'');
 assert.equal(api.isPortrait('arbitrary.webp'),false);
 assert.equal(api.avatar('',''),male);
 assert.equal(api.avatar('','Ada Lovelace'),api.avatar('',''));
 assert.equal(values.has(api.key),false);
 api.connect(null,async revision=>revision+1);
 let d=api.open('dashboard');
 d.state.avatar=male;
 await api.save('dashboard',d.state,d.revision);
 let e=api.open('editor');
 assert.equal(e.state.image,male);
 e.state.image=female;
 await api.save('editor',e.state,e.revision);
 d=api.open('dashboard');
 assert.equal(d.state.avatar,female);
 const uploaded='data:image/png;base64,YWJj';
 d.state.avatar=uploaded;
 await api.save('dashboard',d.state,d.revision);
 e=api.open('editor');
 assert.equal(e.state.image,uploaded);
 assert.equal(api.avatar(uploaded),uploaded);
 assert.equal(api.heroPortrait(uploaded),'');
 e.state.image='';
 await api.save('editor',e.state,e.revision);
 assert.equal(api.open('dashboard').state.avatar,'');
 assert.equal(values.has(api.key),false);
});

test('older catalog entries keep individual styles through a Studio rename and reorder',()=>{
 const {api}=make();
 let d=api.open('dashboard');
 d.state.shop={products:[{title:'First'},{title:'Second'}]};
 api.save('dashboard',d.state,d.revision);
 const e=api.open('editor'),id=api.open('dashboard').state.shop.products[0].id;
 assert.ok(id);
 e.state.shopCards={items:{[id]:{radius:8}}};
 api.save('editor',e.state,e.revision);
 d=api.open('dashboard');
 d.state.shop.products[0].title='Renamed';
 d.state.shop.products.reverse();
 api.save('dashboard',d.state,d.revision);
 const items=api.open('dashboard').state.shop.products;
 assert.equal(items[1].title,'Renamed');
 const styles=api.open('editor').state.shopCards.items;
 assert.equal(styles[items[1].id].radius,8);
 assert.equal(styles[items[0].id],undefined);
});

test('font catalog retains legacy ids and maps new families between dashboard and editor',()=>{const {api}=make();let p=api.open('editor');p.state.font=6;p=api.save('editor',p.state,p.revision);assert.equal(api.open('dashboard').state.font,'DM Sans');let d=api.open('dashboard');d.state.font='Satoshi';api.save('dashboard',d.state,d.revision);assert.equal(api.open('editor').state.font,16);});

test('Gallery, Media and More round-trip with captions and stable editor-only placements',()=>{
 const {api}=make();
 const d=api.open('dashboard');
 const values=['Image','Text','Product','Embed link','Music','Video'];
 d.state.content=values.map(type=>({type,title:type,value:type==='Image'?'data:image/webp;base64,YWJj':type==='Text'?'Note':'https://example.org/'}));
 api.save('dashboard',d.state,d.revision);
 const e=api.open('editor');
 eq(e.state.blocks.map(b=>b.kind),['image','text','productLink','webLink','music','video']);
 assert.equal(e.state.blocks[0].cap,'Image');
 e.state.blocks[0].cap='New caption';
 e.state.blocks.splice(1,0,{id:999,kind:'divider',style:'line'});
 api.save('editor',e.state,e.revision);
 const d2=api.open('dashboard');
 assert.equal(d2.state.content[0].title,'New caption');
 d2.state.content.splice(1,1);
 api.save('dashboard',d2.state,d2.revision);
 eq(api.open('editor').state.blocks.map(b=>b.kind),['image','divider','productLink','webLink','music','video']);
});
test('older dashboard-only product links survive editing another block without a duplicate',()=>{
 const {api}=make();
 const dashboard=api.defaults('dashboard'),editor=api.defaults('editor');
 dashboard.content=[{_psId:1,type:'Product',value:'https://example.org/'}];
 editor.blocks=[{id:1,kind:'divider'}];
 api.connect({revision:1,document:{schema:1,dashboard,editor}},async revision=>revision+1);
 const e=api.open('editor');
 assert.equal(e.state.blocks[1].kind,'productLink');
 assert.notEqual(e.state.blocks[1].id,1);
 e.state.blocks[0].style='dots';
 return api.save('editor',e.state,e.revision).then(()=>{
  assert.equal(api.open('dashboard').state.content.length,1);
  assert.equal(api.open('editor').state.blocks.length,2);
 });
});

test('vinyl artwork and settings survive both editors, including the cover fallback and simple links',()=>{
 const {api}=make(),d=api.open('dashboard');
 const thumb='data:image/png;base64,YWJj',diskArt='data:image/webp;base64,Zm9v';
 d.state.content=[{type:'Music',title:'Record',value:'https://example.org/song',sub:'Band',thumb,diskArt,musicStyle:'vinyl',sleeveShape:'circle',diskMode:'picture',spinSpeed:'slow'},{type:'Music',value:'https://example.org/old'}];
 api.save('dashboard',d.state,d.revision);
 const e=api.open('editor'),b=e.state.blocks[0];
 assert.equal(e.state.blocks[1].musicStyle,'link');
 assert.equal(b.thumb,thumb);
 assert.equal(b.diskArt,diskArt);
 assert.equal(b.sub,'Band');
 const html=api.vinyl(b);
 assert.match(html,/hv-circle hv-picture hv-slow/);
 assert.ok(html.includes(thumb)&&html.includes(diskArt));
 b.sleeveShape='disk';b.diskArt='';b.spinSpeed='fast';b.diskMode='label';
 api.save('editor',e.state,e.revision);
 const next=api.open('dashboard').state.content[0];
 assert.equal(next.diskArt,'');
 assert.equal(next.sleeveShape,'disk');
 assert.equal(next.spinSpeed,'fast');
 assert.ok(api.vinyl(next).includes(thumb));
 assert.doesNotMatch(api.vinyl(next),/class="hv-sleeve"/);
 assert.ok(!api.vinyl({...next,diskMode:'black'}).includes(thumb));
});
test('vinyl renderer escapes titles, validates styles and excludes unsafe image and link inputs',()=>{
 const {api}=make();
 const html=api.vinyl({title:'"><script>alert(1)</script>',sub:'<b>',value:'javascript:bad',thumb:'data:image/png;base64,xx);color:red',diskArt:'https://example.org/external',sleeveShape:'a" onclick="',spinSpeed:'evil'});
 assert.doesNotMatch(html,/<script>|<b>|href=|color:red|external|onclick=|evil/);
 assert.match(html,/hv-square hv-label hv-normal/);
});

test('longer shelves change scroll distance, never the scale of a book',()=>{
 const {api}=make();
 for(const depth of [6,8,9,10,11,12,13,15]){
  const grid=api.shelfGrid([depth]);
  const slot=100/grid.cells;
  assert.ok(slot>=depth+1);
  assert.ok(slot*grid.open>=Math.max(37.72+.28*depth,38+.34*depth));
  for(const n of [1,4,6,7,12,17,33,150]){
   const depths=Array(n).fill(depth);
   const {cells,open,scroll}=api.shelfGrid(depths);
   assert.equal(cells,grid.cells);
   assert.equal(open,grid.open);
   assert.equal(scroll,n-1+open>cells);
   const html=api.shelfMarkup(depths,depths.map((_,i)=>'['+i+']'));
   assert.doesNotMatch(html,/width:|ax-fit|ax-shelf-page|ax-shelf-nav/);
   assert.equal(html.includes('ax-rail'),scroll);
   assert.ok(html.includes(depths.map((_,i)=>'['+i+']').join('')));
  }
 }
});
