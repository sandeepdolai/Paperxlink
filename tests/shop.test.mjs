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

test('studio shows the real count, creator tools and visibility without payment or design controls',()=>{
  const markup=env.PaperStishShop.manager({products:[visible,{...visible,hidden:true}]});
  assert.match(markup,/Your products \(2\)/);
  for (const name of ['add','edit','duplicate','toggle','up','down']) assert.ok(markup.includes('data-shop-op="'+name+'"'));
  assert.match(markup,/aria-checked="false"/);
  assert.doesNotMatch(markup,/Design|Payments|Analytics|<Art>/);
  assert.equal((markup.match(/class="ps-row"/g)||[]).length,2);
  assert.doesNotMatch(env.PaperStishShop.manager(),/class="ps-row"/);
});
test('extra listing fields are escaped and shown only on the right product type',()=>{
  const example={...visible,badge:'<New>',original:21,inside:'Templates\n<Examples>',fileInfo:'PDF · 3 MB',brand:'Publisher',cta:'Explore'};
  const digital=view([example]);
  assert.match(digital,/&lt;New&gt;/);
  assert.match(digital,/\$21\.00/);
  assert.match(digital,/PDF · 3 MB/);
  assert.match(digital,/<li>&lt;Examples&gt;<\/li>/);
  assert.doesNotMatch(digital,/Publisher|Explore/);
  const store=view([{...example,kind:'external'}]);
  assert.match(store,/Publisher/);
  assert.match(store,/Explore ↗/);
  assert.doesNotMatch(store,/Templates|PDF · 3 MB/);
});

test('public product content uses the creator labels without private file or payment metadata',()=>{
  const item={...visible,cardLabel:'View <kit>',digitalCta:'Get "kit"',insideHeading:'Files & extras',
    inside:'Handbook\nJournal',fileInfo:'PDF (12 MB)',dodoProductId:'private-id',fileName:'hidden.pdf'};
  const markup=view([item]);
  assert.match(markup,/View &lt;kit&gt;/);
  assert.match(markup,/Get &quot;kit&quot; ↗/);
  assert.match(markup,/Files &amp; extras/);
  assert.match(markup,/<li>Handbook<\/li><li>Journal<\/li>/);
  assert.doesNotMatch(markup,/private-id|hidden\.pdf|Buy now/);
});

test('old shop settings cannot change new product grids or suppress product content',()=>{
  const item={...visible,id:'legacy-0',cardLabel:'More details'};
  const oldDesign={layout:'list',spacing:32,defaults:{radius:20,surface:'solid',background:'#222222'},
    items:{'legacy-0':{showBadge:false,showButton:false,showPrice:false,button:'#fedcba'}}};
  const render=design=>env.PaperStishShop.profile({products:[item]},'','ps-store',false,'#000000',design);
  const markup=render(oldDesign);
  assert.equal(markup,render());
  assert.match(markup,/<div class="ps-products">/);
  assert.match(markup,/<span class="ps-price">\$12\.25<\/span>/);
  assert.match(markup,/<span class="ps-kind">Digital<\/span>/);
  assert.match(markup,/<span class="ps-buy">More details<\/span>/);
  assert.doesNotMatch(markup,/ps-list|--ps-spacing|--ps-radius|fedcba/);
});

test('digital listings can be shown without payment fields and have no dead purchase action',()=>{
  for (const url of ['',undefined]) for (const price of [0,12]) {
    const item={...visible,url,price,inside:'Sample pages',digitalCta:'Purchase',dodoProductId:'private-code'};
    const markup=view([item]);
    assert.match(markup,/View details/);
    assert.match(markup,/Sample pages/);
    assert.doesNotMatch(markup,/ps-checkout|href=|Buy now|Get download|Purchase|private-code/);
    assert.equal(view([{...item,hidden:true}]),'Links here');
    assert.equal(view([{...item,kind:'external'}]),'Links here');
  }
});

 test('shop-wide visibility hides the entire catalogue without changing product data',()=>{
  const shop={enabled:false,products:[visible],about:'Private description',first:true};
  const before=JSON.stringify(shop);
  assert.equal(env.PaperStishShop.profile(shop,'Links here','ps-store',true,'#ffffff'),'Links here');
  const markup=env.PaperStishShop.manager(shop);
  assert.match(markup,/data-shop-op="visibility"[^>]*aria-checked="false"/);
  assert.match(markup,/Off · Hidden from visitors/);
  assert.match(markup,/Your products \(1\)/);
  assert.doesNotMatch(markup,/class="ps-intro"/);
  assert.match(env.PaperStishShop.profile({...shop,enabled:true},'Links here','ps-store',true,'#ffffff'),/ps-catalog/);
  assert.equal(JSON.stringify(shop),before);
  assert.match(env.PaperStishShop.manager(),/No products yet/);
  assert.doesNotMatch(env.PaperStishShop.manager(),/See how Shop works|ps-samples|Start earning/);
  assert.match(env.PaperStishShop.manager(),/data-shop-op="visibility"[^>]*aria-checked="true"/);
 });

 test('shop showcase displays first three covers and complete count without changing catalogue',()=>{
 const items=Array.from({length:5},(_,i)=>({...visible,title:'Product '+i}));
 const markup=env.PaperStishShop.profile({products:items},'Links here','ps-store',true,'#ffffff',{preview:{bg:'#d5aa97',tx:'#ffffff',rad:24,w:80,op:90,mode:'solid'}});
 assert.match(markup,/for="ps-store-view-Catalog"/);
 assert.match(markup,/class="ps-links">Links here<\/div>\s*<div class="ps-shop-preview">/);
 assert.match(markup,/class="ps-catalog-radio" type="radio" id="ps-store-view-Catalog"/);
 assert.match(markup,/class="ps-catalog ps-catalog-expanded"/);
 assert.match(markup,/id="ps-store-view-Shop"/);
 assert.match(markup,/5 Products/);
 assert.equal((markup.match(/class="ps-showcase-photo"/g)||[]).length,3);
 assert.equal((markup.match(/class="ps-item"/g)||[]).length,5);
 assert.match(markup,/--psc-bg:#d5aa97/);
 assert.match(markup,/--psc-width:80%/);
 assert.match(markup,/--psc-opacity:0.9/);
 assert.doesNotMatch(env.PaperStishShop.profile({products:items},'Links','ps-store',true,'#ffffff',{preview:{bg:'red;display:none'}}),/red;display:none/);
 });

 test('single showcase product keeps count and default contrasting text',()=>{
 const markup=env.PaperStishShop.profile({products:[visible]},'Home','ps-store',true,'#ffffff',{},'#ffffff');
 assert.match(markup,/--psc-text:#000000/);
 assert.match(markup,/1 Product<\/small>/);
 assert.equal((markup.match(/class="ps-showcase-photo"/g)||[]).length,1);
 assert.equal(env.PaperStishShop.previewText({tx:'#123456'},'#ffffff','#ffffff'),'#123456');
 });

 test('shop showcase custom title is escaped and count stays automatic',()=>{
 const render=title=>env.PaperStishShop.profile({products:[visible,visible]},'Home','ps-store',true,'#ffffff',{preview:{title}});
 assert.match(render('My collection'),/<strong>My collection<\/strong><small>2 Products<\/small>/);
 assert.match(render(undefined),/<strong>Shop our work<\/strong>/);
 for(const title of ['', '   ']){
  const markup=render(title);
  assert.doesNotMatch(markup,/Shop our work/);
  assert.match(markup,/<\/span><small>2 Products<\/small>/);
  assert.match(markup,/aria-label="Open shop, 2 products"/);
 }
 assert.match(render('<img onerror=x>'),/<strong>&lt;img onerror=x&gt;<\/strong>/);
 assert.match(render('x'.repeat(150)),new RegExp('<strong>x{100}</strong>'));
 });
