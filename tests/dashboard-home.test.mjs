import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const read = file => readFileSync(new URL('../' + file, import.meta.url),'utf8');
const source = read('assets/js/home.js');
const html = read('index.html');
const draft = {name:'Artist', username:'next-address', links:[{on:false,title:'Hidden'},{on:true,title:'Music'}]};
const live = {username:'active-address', revision:3};
const totals = {views:15, unique_visitors:10, clicks:4};

function setup({status=async()=>null, analytics=async()=>totals, clean=true, dirty=false, revision=3}={}) {
  const copied = [], messages = [], days = [];
  const location = {origin:'https://paperstish.online',host:'paperstish.online',href:'/home'};
  const node = () => ({dataset:{}, children:[], setAttribute(k,v){this[k]=v}, removeAttribute(k){delete this[k]}, append(el){this.children.push(el)}});
  const elements = Object.fromEntries([...html.matchAll(/id="home(\w+)"/g)].map(m=>[m[1],node()]));
  const fields = [...html.matchAll(/data-metric="(\w+)"/g)].map(m=>({...node(),dataset:{metric:m[1]}}));
  const root = {dataset:{}, classList:{contains:()=>false}, style:{setProperty(){}},
    querySelector:s=>elements[s.slice(5)],querySelectorAll:()=>fields};
  const ctx = {location,document:{addEventListener(){}, createElementNS:node}, window:{addEventListener(){}},
    navigator:{clipboard:{writeText:async text=>copied.push(text)}},setTimeout:(fn,n)=>setTimeout(fn,n).unref(),clearTimeout};
  vm.runInNewContext(source,ctx);
  const app = ctx.PaperStishHome.mount(root,{
    clean,dirty:()=>dirty,notify:msg=>messages.push(msg),
    project:{avatar:p=>p,heroPortrait:()=>''},
    cloud:{publication:{status},analytics:n=>{days.push(n);return analytics()}}
  });
  app.update(draft,revision,dirty);
  return {app,root,fields,el:elements,copied,messages,location,days};
}

test('a private draft has a review step and never exposes a share URL',async()=>{
  const {app,el,copied,location}=setup();
  assert.equal(el.Copy.hidden,true);
  await app.refresh();
  assert.equal(el.Status.textContent,'Private draft');
  assert.equal(el.Publish.textContent,'Review & publish');
  assert.equal(el.Address.textContent,'@next-address');
  assert.equal(el.Live.href,undefined);
  assert.equal(el.Links.textContent,'Music');
  await el.Copy.onclick();
  assert.deepEqual(copied,[]);
  el.Preview.onclick();
  assert.equal(location.href,'/home/editor?preview=1');
  el.Edit.onclick();
  assert.equal(location.href,'/home/editor');
  assert.match(html,/id="homePublish" data-action="publish"/);
  assert.doesNotMatch(source,/\.publish\(|\.unpublish\(|\.save\(/);
});

test('only the current public username is copied, including when a newer draft has a new handle',async()=>{
  const {app,el,copied}=setup({status:async()=>live,revision:5});
  await app.refresh();
  assert.equal(el.Status.textContent,'Live · Unpublished edits');
  assert.equal(el.Publish.textContent,'Review updates');
  assert.equal(el.Copy.hidden,false);
  await el.Copy.onclick();
  assert.deepEqual(copied,['https://paperstish.online/active-address']);
  assert.equal(el.Address.hidden,true);
});

test('the live state follows the saved revision and resets on unpublish',async()=>{
  let current=live;
  const {app,el}=setup({status:async()=>current});
  await app.refresh();
  assert.equal(el.Status.textContent,'Live');
  assert.equal(el.Publish.textContent,'Manage live page');
  current=null;
  await app.refresh();
  assert.equal(el.Status.textContent,'Private draft');
  assert.equal(el.Copy.hidden,true);
  assert.equal(el.Live.href,undefined);
});

test('a late publication response cannot resurrect a public link',async()=>{
  let resolve;
  const pending = new Promise(r=>{resolve=r});
  let index=0;
  const {app,el}=setup({status:()=>index++===0?pending:Promise.resolve(null)});
  const first=app.refresh();
  await app.refresh();
  resolve(live);
  await first;
  assert.equal(el.Status.textContent,'Private draft');
  assert.equal(el.Copy.hidden,true);
});

test('network and malformed publication responses hide sharing until a successful retry',async()=>{
  let current=live;
  const {app,el}=setup({status:async()=>{if(current==='offline')throw Error();return current}});
  await app.refresh();
  for(current of ['offline',{}, {username:'../wrong',revision:1}, {username:'public',revision:0}]) {
    await app.refresh();
    assert.equal(el.Status.textContent,'Status unavailable');
    assert.equal(el.Retry.hidden,false);
    assert.equal(el.Live.href,undefined);
    assert.equal(el.Copy.hidden,true);
    assert.equal(el.Publish.hidden,true);
  }
  current=live;
  await el.Retry.onclick();
  assert.equal(el.Copy.hidden,false);
});

test('no saved revision or username, offline work, and edited forms keep the publishing guard',async()=>{
  const {app,el}=setup({revision:0});
  await app.refresh();
  assert.equal(el.Preview.hidden,true);
  assert.equal(el.Publish.hidden,true);
  assert.equal(el.EditText.textContent,'Create page');
  app.update({...draft,username:''},1,false);
  await app.refresh();
  assert.equal(el.Publish.hidden,true);
  const local=setup({status:async()=>live,clean:false});
  await local.app.refresh();
  assert.equal(local.el.Copy.hidden,true);
  assert.equal(local.el.Publish.hidden,true);
  const edited=setup({dirty:true});
  edited.el.Preview.onclick(); edited.el.Edit.onclick();
  assert.equal(edited.location.href,'/home');
  assert.equal(edited.messages.length,2);
});

test('seven day totals preserve real zeros, missing visitor estimates and unavailable data',async()=>{
  let data={views:0,unique_visitors:null,clicks:0};
  const {app,fields,days,el}=setup({analytics:async()=>data});
  await app.refresh();
  assert.deepEqual(days,[7]);
  assert.deepEqual(fields.map(m=>m.textContent),['0','—','0']);
  assert.match(el.StatsNote.textContent,/Publish/);
  data={...totals,daily:Array(7).fill(totals)};
  await app.refresh();
  assert.deepEqual(fields.map(m=>m.textContent),['15','10','4']);
  assert.ok(fields.every(m=>m.children[0].children[0].points.split(' ').length===7));
  data=null;
  await app.refresh();
  assert.deepEqual(fields.map(m=>m.textContent),['—','—','—']);
  assert.match(el.StatsNote.textContent,/retry/);
});

test('trailing slash normalization keeps preview and review modes and drops unrelated parameters',async()=>{
  for(const [query,expected] of [['?preview=1&other=2','?preview=1'],['?publish=1','?publish=1'],['?preview=no','']]) {
    let route;
    const ctx = {location:new URL('https://site.invalid/home/editor/'+query),URL,URLSearchParams,
      paperStishConfig:{url:'https://db.invalid',cleanRoutes:true},history:{replaceState(a,b,v){route=v}},
      addEventListener(){},sessionStorage:{getItem(){}},localStorage:{getItem(){}},
      supabase:{createClient:()=>({auth:{getSession:async()=>({data:{session:{user:{id:'test'}}}}),onAuthStateChange(){}}})},
      document:{baseURI:'https://site.invalid/',currentScript:{dataset:{page:'profile-editor.html',scripts:'editor.js'}},
        body:{children:[],removeAttribute(){},append(script){script.onload()}},getElementById:()=>null,createElement:()=>({})}};
    ctx.window=ctx;
    await vm.runInNewContext(read('assets/js/cloud-session.js'),ctx);
    assert.equal(route,'/home/editor'+expected);
  }
});
