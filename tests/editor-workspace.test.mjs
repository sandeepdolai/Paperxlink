import {readFileSync} from 'node:fs';
import {runInNewContext, Script} from 'node:vm';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {integrateEditor} from '../workers/links.js';

const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const source=read('assets/js/profile-editor.js');
const part=(a,b)=>{
 const start=source.indexOf(a),end=source.indexOf(b,start+1);
 assert.ok(start!==-1&&end>start,'Missing editor section '+a);
 return source.slice(start,end);
};

test('the six primary tools have icons and nested tools highlight their parent',()=>{
 const state={tab:null};
 runInNewContext(part('const NAV=', 'const TABS=')+
  'this.tools=NAV;this.active=()=>NAV.filter(([k])=>navOn(k)).map(t=>t[1]).join();this.icons=NAV.every(([k])=>studioPaths[k]);',state);
 assert.equal(state.tools.map(t=>t[1]).join(), 'Profile,Links,Add,Design,Stickers,More');
 assert.equal(state.icons,true);
 for(const [tab,name] of Object.entries({header:'Profile',links:'Links',socials:'Add',layout:'Design',stickers:'Stickers',find:'More'})){
  state.tab=tab;
  assert.equal(state.active(),name);
 }
});

test('the workspace stylesheet is limited to the editor and its toolbar contains one save and preview action',()=>{
 const html=read('profile-editor.html');
 assert.match(html,/assets\/css\/editor-workspace\.css/);
 assert.doesNotMatch(read('index.html'),/editor-workspace\.css/);
 assert.equal(html.match(/id="save"/g)?.length,1);
 assert.equal(html.match(/id="studioPreview"/g)?.length,1);
 assert.match(html,/id="share" aria-label="Publishing options"/);
 assert.match(source,/for="inm">Display name/);
 assert.match(source,/for="ibio">Bio/);
});

function editor(save){
 const nodes={};
 const $=id=>nodes[id]??={dataset:{},setAttribute(k,v){this[k]=v},contains:()=>false,querySelector:()=>null,focus(){}};
 const ctx={$,document:{activeElement:null,body:{classList:{toggle(){}}}},
  clearTimeout,editorSaving:false,pendingMediaReads:0,projectRevision:2,S:{name:'Original'},
  PaperStishProject:{save},iconHistory:new Map(),iconOriginals:new Map(),
  historyField:(key,value)=>value,toast(){},renderPage(){}};
 runInNewContext(part('const snap=()=>','function queue()')+part('async function persistEditor()', "$('save').onclick=")+'btns();',ctx);
 return ctx;
}

test('save and history controls reflect edits even before the typing debounce finishes',()=>{
 const e=editor();
 assert.equal(e.$('save').disabled,true);
 assert.equal(e.$('saveText').textContent,'Saved');
 assert.equal(e.$('undo').disabled,true);
 e.S.name='Changed';e.btns();
 assert.equal(e.$('save').disabled,false);
 assert.equal(e.$('studioStatus').textContent,'Unsaved changes');
 assert.equal(e.$('undo').disabled,false);
 e.S.name='Original';e.projectRevision=0;e.btns();
 assert.equal(e.$('save').disabled,false);
 assert.equal(e.$('studioStatus').textContent,'New draft');
});

test('saving a draft once keeps the tool open and cannot trigger publication',async()=>{
 let calls=0,finish;
 const e=editor((view,state,revision)=>{
  calls++;
  assert.equal(view,'editor');
  assert.equal(state.name,'New name');
  assert.equal(revision,2);
  return new Promise(resolve=>{finish=()=>resolve({state,revision:3})});
 });
 e.S.name='New name';
 const saving=e.persistEditor();
 assert.equal(e.$('stage').inert,true);
 assert.equal(e.$('share').disabled,true);
 assert.equal(e.$('save').dataset.state,'busy');
 assert.equal(await e.persistEditor(),false);
 finish();
 assert.equal(await saving,true);
 assert.equal(e.$('stage').inert,false);
 assert.equal(e.$('share').disabled,false);
 assert.equal(e.$('save').dataset.state,'saved');
 assert.equal(e.projectRevision,3);
 await e.persistEditor();
 assert.equal(calls,1);
});

test('pending files block writes and a failed write keeps the same draft for retry',async()=>{
 let calls=0;
 const e=editor(async(view,state,revision)=>{
  if(++calls===1)throw Error('Offline');
  return {state,revision:revision+1};
 });
 e.pendingMediaReads=1;e.S.name='Unsent';
 assert.equal(await e.persistEditor(),false);
 assert.equal(calls,0);
 e.pendingMediaReads=0;
 assert.equal(await e.persistEditor(),false);
 assert.equal(e.$('saveText').textContent,'Retry');
 assert.equal(e.$('save').disabled,false);
 assert.equal(e.$('stage').inert,false);
 assert.equal(e.S.name,'Unsent');
 assert.equal(e.projectRevision,2);
 assert.equal(await e.persistEditor(),true);
 assert.equal(e.$('saveText').textContent,'Saved');
});

test('going into visitor preview and back preserves panel scroll and the active tool',()=>{
 const e=editor();
 Object.assign(e,{document:{body:{classList:{toggle(){}}}},tab:'links',preview:false,closeV(){},DESK:()=>true,publicationBusy:false});
 e.$('stage').classList={toggle(name,value){e[name]=value}};
 e.$('sb').scrollTop=220;
 e.$('scroll').scrollTop=134;
 runInNewContext(part('let lastEditorScroll=',"document.querySelectorAll('.pvb')"),e);
 e.setPreview(true);
 assert.equal(e.open,false);
 assert.equal(e.$('scroll').scrollTop,0);
 e.setPreview(false);
 assert.equal(e.open,true);
 assert.equal(e.tab,'links');
 assert.equal(e.$('sb').scrollTop,220);
 assert.equal(e.$('scroll').scrollTop,134);
});

test('the worker still integrates scheduling, draft validation and publication confirmation',()=>{
 const built=integrateEditor(source);
 new Script(built);
 assert.match(built,/psClock\.validate\(S\.links\)/);
 assert.match(built,/psClock\.confirmation\(S\.links\)/);
 assert.match(built,/publish\.disabled=!slug\|\|needsSave/);
 assert.match(built,/if\(!confirm\('Make the saved profile/);
});
