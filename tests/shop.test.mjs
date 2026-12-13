import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';

const env = {URL};
runInNewContext(await readFile(new URL('../assets/js/shop.js',import.meta.url),'utf8'),env);
const visible = {title:'<Art> & craft',description:'<img onerror=alert(1)>',kind:'digital',price:12.25,currency:'USD',
  url:'https://shop.example.org/buy',photos:[{src:'data:image/png;base64,iVBORw0KGgo='}]};
const view = products=>env.PaperStishShop.profile({products,about:'Hello'},'Links here','ps-store',true,'#ffffff');

test('private products, unsafe URLs and malformed photos never reach a public profile',()=>{
  assert.equal(view([]),'Links here');
  for(const item of [{hidden:true},{url:'http://shop.example.org'},{url:'javascript:alert(1)'},
      {url:'https://user:pass@example.org/'},{photos:[{src:'data:image/png;base64,?'}]}])
    assert.equal(view([{...visible,...item}]),'Links here');
  const markup=view([visible,{...visible,title:'Secret',hidden:true,url:'https://private.example.org'}]);
  assert.doesNotMatch(markup,/Secret|private.example|<img|<Art>/);
  assert.match(markup,/&lt;Art&gt; &amp; craft/);
  assert.equal(markup.split('iVBORw0KGgo=').length,2);
  assert.match(markup,/--ps-ink:#000/);
});
test('digital and external products both open a same-profile preview before leaving',()=>{
  const markup=view([visible,{...visible,kind:'external',title:'Journal'}]);
  assert.match(markup,/class="ps-view-Links".*?checked/);
  assert.match(markup,/class="ps-view-About"/);
  for(const i of [0,1]) {
    assert.ok(markup.includes('popovertarget="ps-store-item-'+i+'"'));
    assert.ok(markup.includes('id="ps-store-item-'+i+'" popover="auto"'));
  }
  assert.match(markup,/Buy now ↗/);
  assert.match(markup,/Shop now ↗/);
  assert.doesNotMatch(markup,/<script|onclick=|<form/);
});
