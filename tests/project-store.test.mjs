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

test('derived default avatars use silhouette, safe Unicode initials, and uploaded photos take priority',()=>{
 const {api,values}=make();
 const svg=value=>decodeURIComponent(value.replace('data:image/svg+xml,',''));
 const empty=api.avatar('','');
 assert.match(svg(empty),/<circle/);
 assert.doesNotMatch(svg(empty),/<text/);
 assert.equal(api.avatarInitials('  Sandip   Dolai  '),'SD');
 assert.equal(api.avatarInitials('single'),'S');
 assert.equal(api.avatarInitials('✨'),'');
 assert.equal(api.avatarInitials('সন্দীপ দোলাই'),'সদো');
 assert.match(svg(api.avatar('','Ada Lovelace')),/>AL<\/text>/);
 assert.doesNotMatch(svg(api.avatar('','<script> alert(1) </script>')),/<script>/);
 const uploaded='data:image/png;base64,YWJj';
 assert.equal(api.avatar(uploaded,'Ada Lovelace'),uploaded);
 assert.equal(api.avatar('assets/images/dashboard-1.jpg','Ada'),'assets/images/dashboard-1.jpg');
 assert.equal(api.open('dashboard').state.avatar,'');
 assert.equal(api.open('editor').state.image,'');
 assert.equal(values.has(api.key),false);
});
