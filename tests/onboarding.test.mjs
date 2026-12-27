import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = name => readFileSync(new URL('../assets/js/' + name + '.js', import.meta.url), 'utf8');
const user = '00000000-0000-4000-8000-000000000001';
const origin = 'https://database.invalid';
const draft = {revision:2,document:{schema:1,editor:{name:'Existing',links:[]},dashboard:{name:'Existing',links:[]}}};
const entry = {username:'My-Page', name:'Studio', bio:'Pictures', url:'example.org/work',
  label:'Portfolio', cover:1, color:4, photo:''};

// Run the actual session startup and project store. Replace the remote transport
// and view mount so these tests never need an account or reserve a public name.
async function boot({route='/home', signedIn=true, existing=null, additional=false,
  cachedEmpty=false, skipped=false, reject=0, activeProfile=false}={}) {
  const requests = [], loaded = [], redirects = [], storage = new Map();
  const session = signedIn ? {user:{id:user,app_metadata:{}}} : null;
  const skipKey = 'paperstish-setup-skip:' + origin + ':' + user;
  if (skipped) storage.set(skipKey,'1');
  if (activeProfile) storage.set('paperstish-active-profile:' + origin + ':' + user,user);
  if (cachedEmpty) storage.set('paperstish-dashboard-cache-v1:' + origin, JSON.stringify({
    savedAt:Date.now(), owner:user, profileId:null, row:null
  }));
  const store = { getItem:key => storage.get(key) ?? null, setItem:(k,v)=>storage.set(k,v), removeItem:k=>storage.delete(k) };
  const auth = {getSession:async()=>({data:{session}}),onAuthStateChange(){}};
  let options;
  const baseURI = 'https://site.invalid/';
  const location = new URL(route,baseURI);
  location.replace = path => redirects.push(path);
  const ctx = vm.createContext({
    document:{
      baseURI, currentScript:{dataset:{page:'index.html',scripts:'assets/js/project-store.js assets/js/dashboard.js'}},
      head:{append(){}},body:{children:[],replaceChildren(note){throw new Error(note.textContent)},removeAttribute(){},append(script) {
        const name = script.src.split('/').pop();
        loaded.push(name);
        if (name === 'project-store.js' || name === 'onboarding.js') vm.runInContext(source(name.slice(0,-3)),ctx);
        if (name === 'onboarding.js') ctx.PaperStishOnboarding = { ...ctx.PaperStishOnboarding,
          mount:async arg => { options=arg; } };
        script.onload();
      }},
      addEventListener(){},createElement:()=>({}),getElementById:()=>null
    },
    location, URL, URLSearchParams, console, setTimeout, addEventListener(){},
    localStorage:store,sessionStorage:store,supabase:{createClient:()=>({auth})},
    paperStishConfig:{url:origin,cleanRoutes:true},createPaperStishDraftTransport:()=>({}),
    createPaperStishDraftAssets:()=>({pack:d=>d,unpack:d=>d}),
    fetch:async (url,o)=>{
      const body = o.body && JSON.parse(o.body);
      const path = new URL(url).pathname;
      requests.push({path,body});
      if (path.endsWith('/profile_drafts')) return Response.json(existing?[existing]:[]);
      if (path.endsWith('/additional_profile_drafts')) return Response.json(additional?[{...draft,profile_id:user}]:[]);
      if (path.endsWith('/username_available')) return Response.json(body.p_name !== 'admin');
      if (path.endsWith('/save_profile_draft')) return reject
        ? Response.json({message:'This username is already taken.'},{status:reject}) : Response.json(1);
      if (path.endsWith('/retire_unused_draft_assets')) return Response.json([]);
      throw Error('Unexpected request: '+path);
    }
  });
  ctx.window=ctx;
  await vm.runInContext(source('cloud-session'),ctx);
  return { ctx,requests,redirects,loaded,options,storage,skipKey };
}

test('empty signed-in home opens setup, availability uses the account API, skip does not save', async()=>{
  const {loaded,options,redirects,requests,storage,skipKey}=await boot({route:'/home/'});
  assert.ok(options);
  assert.ok(!loaded.includes('dashboard.js'));
  assert.equal(await options.available('admin'),false);
  assert.equal(await options.available('my-page'),true);
  options.skip();
  assert.equal(storage.get(skipKey),'1');
  assert.deepEqual(redirects,['/home']);
  assert.ok(!requests.some(r=>r.path.endsWith('save_profile_draft')));
});

test('existing drafts, secondary profiles, deep links and skipped setup retain normal routing',async()=>{
  for(const scenario of [{existing:draft},{existing:draft,cachedEmpty:true},{additional:true},
    {activeProfile:true,additional:true},{route:'/home/analytics'},{route:'/home/settings'},{skipped:true}]) {
    const {options,loaded}=await boot(scenario);
    assert.equal(options,undefined);
    assert.ok(loaded.includes('dashboard.js'));
    assert.ok(!loaded.includes('onboarding.js'));
  }
});

test('anonymous visits reach login before any draft access',async()=>{
  const {requests,redirects,loaded}=await boot({signedIn:false});
  assert.deepEqual(redirects,['/login']);
  assert.deepEqual(requests,[]);
  assert.deepEqual(loaded,[]);
});

test('one private save writes matching dashboard and editor data without publication',async()=>{
  const {ctx,options,requests}=await boot();
  const project=options.project;
  await ctx.PaperStishOnboarding.save(project,entry);
  const writes=requests.filter(x=>x.path.includes('/rpc/')&&!x.path.endsWith('retire_unused_draft_assets'));
  assert.deepEqual(writes.map(x=>x.path),['/rest/v1/rpc/save_profile_draft']);
  assert.equal(writes[0].body.p_expected_revision,0);
  const {editor,dashboard}=writes[0].body.p_document;
  assert.equal(editor.set.slug,'my-page');
  assert.equal(dashboard.username,editor.set.slug);
  assert.equal(dashboard.name,entry.name);
  assert.equal(dashboard.bio,entry.bio);
  assert.equal(dashboard.links[0].title,'Portfolio');
  assert.equal(dashboard.links[0].url,'https://example.org/work');
  assert.equal(editor.links[0].id,dashboard.links[0]._psId);
  assert.equal(dashboard.avatar,'assets/images/dashboard-2.jpg');
  assert.equal(editor.image,dashboard.avatar);
  assert.equal(editor.wall.a,'#533e88');
  assert.equal(dashboard.editorWall.a,editor.wall.a);
  assert.equal(project.open('editor').revision,1);
  await assert.rejects(ctx.PaperStishOnboarding.save(project,entry),{status:409});
});

test('skipping a link inserts no placeholder and both views keep the selected photo',async()=>{
  const {ctx,options}=await boot();
  const photo='data:image/jpeg;base64,AAAA';
  await ctx.PaperStishOnboarding.save(options.project,{...entry,url:'',photo});
  for (const type of ['editor','dashboard']) {
    const {state}=options.project.open(type);
    assert.equal(state.links.length,0);
    assert.equal(state.image||state.avatar,photo);
  }
});

test('unsafe or malformed destinations and usernames cannot create a draft', async()=>{
  const {ctx,options,requests}=await boot();
  for (const url of ['javascript:alert(1)','//host.test','https://user:pass@host.test','missing','file:///path','https://host.test/a b']) {
    assert.equal(ctx.PaperStishOnboarding.destination(url),'');
    await assert.rejects(ctx.PaperStishOnboarding.save(options.project,{...entry,url}));
  }
  await assert.rejects(ctx.PaperStishOnboarding.save(options.project,{...entry,username:'!!'}));
  assert.ok(!requests.some(r=>r.body?.p_document));
});

test('conflicts and unavailable addresses leave the original work untouched without merging',async()=>{
  for(const reject of [409,422]){
    const {options,ctx,requests}=await boot({reject});
    await assert.rejects(ctx.PaperStishOnboarding.save(options.project,entry),{status:reject});
    assert.equal(options.project.open('editor').revision,0);
    assert.equal(requests.filter(r=>r.body?.p_document).length,1);
    assert.equal(requests.filter(r=>r.path.endsWith('/profile_drafts')).length,1);
  }
});
