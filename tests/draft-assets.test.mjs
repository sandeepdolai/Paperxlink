import test from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';

const source = await readFile(new URL('../assets/js/draft-assets.js', import.meta.url), 'utf8');
const env = {crypto: webcrypto, structuredClone, atob, Uint8Array, Blob, FileReader: class {
  async readAsDataURL(blob) {
    this.result = 'data:' + blob.type + ';base64,' + Buffer.from(await blob.arrayBuffer()).toString('base64');
    this.onload();
  }
}};
runInNewContext(source, env);
const png = 'data:image/png;base64,iVBORw0KGgo=';
const doc = {dashboard: {avatar: png, shop:{products:[{photos:[{src:png}]}]}, content: [{type:'Text',value:png}]}, editor: {image: png, bio:png, alexandrite:{items:[{kind:'image',src:png},{kind:'text',text:png}]}}};

test('cloud media round trips once per distinct asset and preserves free text and the open draft', async () => {
  const requests = [];
  const store = env.createPaperStishDraftAssets(async (name, opts) => {
    requests.push(name);
    return new Response(opts?.body || Buffer.from('89504e470d0a1a0a', 'hex'));
  });
  const packed = await store.pack(doc);
  assert.equal(packed.dashboard.avatar, packed.editor.image);
  assert.equal(packed.dashboard.shop.products[0].photos[0].src, packed.editor.image);
  assert.match(packed.editor.image, /^ps-asset:[a-f0-9]{64}\.png$/);
  assert.equal(packed.editor.bio, png);
  assert.equal(packed.editor.alexandrite.items[0].src, packed.editor.image);
  assert.equal(packed.editor.alexandrite.items[1].text, png);
  assert.equal(packed.dashboard.content[0].value, png);
  assert.deepEqual(await store.pack(doc), packed);
  assert.equal(requests.length, 1);
  const fresh = env.createPaperStishDraftAssets(async () => new Response(Buffer.from('89504e470d0a1a0a', 'hex')));
  assert.deepEqual(await fresh.unpack(packed), doc);
  assert.equal(doc.editor.image, png);
});

test('failed uploads can be retried, and a duplicate requires the expected bytes', async () => {
  let call = 0;
  const store = env.createPaperStishDraftAssets(async () => {
    call++;
    if (call === 1) return new Response(null, {status: 503});
    if (call === 2) return Response.json({error:'Duplicate'}, {status:400});
    return new Response('different file');
  });
  await assert.rejects(store.pack(doc), /upload/);
  await assert.rejects(store.pack(doc), /does not match/);
  assert.equal(call, 3);
});

test('music cover and disk data are stored as media once across the dashboard and editor',async()=>{
 const row={thumb:png,diskArt:png};
 const draft={dashboard:{content:[{type:'Music',...row}]},editor:{blocks:[{kind:'music',...row}]}};
 let writes=0;
 const writer=env.createPaperStishDraftAssets(async(name,opts)=>{writes++;return new Response(opts.body)});
 const packed=await writer.pack(draft);
 assert.equal(writes,1);
 const id=packed.dashboard.content[0].thumb;
 assert.match(id,/^ps-asset:/);
 assert.equal(packed.dashboard.content[0].diskArt,id);
 assert.equal(packed.editor.blocks[0].thumb,id);
 assert.equal(packed.editor.blocks[0].diskArt,id);
 const reader=env.createPaperStishDraftAssets(async()=>new Response(Buffer.from('89504e470d0a1a0a','hex')));
 assert.deepEqual(await reader.unpack(packed),draft);
});

test('Alexandrite object artwork survives a fresh session without creating Media blocks',async()=>{
 const items=[{kind:'vinyl',thumb:png,diskArt:png},{kind:'bookshelf',books:[{cover:png,spine:png}]}];
 const draft={dashboard:{content:[]},editor:{blocks:[],alexandrite:{items}}};
 let writes=0;
 const writer=env.createPaperStishDraftAssets(async(name,opts)=>{writes++;return new Response(opts.body)});
 const packed=await writer.pack(draft);
 assert.equal(writes,1);
 assert.equal(JSON.stringify(packed).includes('data:image/'),false);
 const reader=env.createPaperStishDraftAssets(async()=>new Response(Buffer.from('89504e470d0a1a0a','hex')));
 assert.deepEqual(await reader.unpack(packed),draft);
});

test('icon background and saved artwork reuse the original private upload across sessions',async()=>{
 const input={editor:{links:[{icon:png,iconBackground:png,iconStyle:{rotation:90}}],socials:[{iconBackground:png}],savedIcons:[{icon:png,iconBackground:png}]}};
 let uploads=0;
 const store=env.createPaperStishDraftAssets(async (name,opts)=>{
  if(opts)uploads++;
  return new Response(opts?.body||Buffer.from('89504e470d0a1a0a','hex'));
 });
 const packed=await store.pack(input);
 assert.equal(uploads,1);
 assert.doesNotMatch(JSON.stringify(packed),/data:image/);
 store.clearCache();
 assert.deepEqual(await store.unpack(packed),input);
});
