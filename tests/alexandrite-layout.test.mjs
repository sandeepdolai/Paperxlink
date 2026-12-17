import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const src=readFileSync(new URL('../assets/js/profile-editor.js',import.meta.url),'utf8');
const core=src.split('// ALEXANDRITE_CORE_START')[1].split('// ALEXANDRITE_CORE_END')[0];
const ax=vm.runInNewContext(core+'\n;({axNew,axMode,axClean,axSafeLink,axColor,axResolved,axExtent,axImageSource})',{URL});
const plain=v=>JSON.parse(JSON.stringify(v));
test('first switch preserves all existing design and content',()=>{
 const original={layout:'hero',wall:{type:'image',img:'original'},links:[{id:1,label:'Music'}],stickers:[{id:'existing'}],tr:{nm:{x:10}}};
 const before=structuredClone(original),next=plain(ax.axMode(original,true));assert.equal(next.alexandrite.enabled,true);delete next.alexandrite;assert.deepEqual(next,before);assert.deepEqual(original,before);
});
test('returning to Classic retains independent Alexandrite edits',()=>{
 const original={name:'Creator'},active=ax.axMode(original,true);active.alexandrite.positions.nm={x:32};active.alexandrite.items.push({id:'x',kind:'text',text:'hello'});
 const classic=ax.axMode(active,false),again=ax.axMode(classic,true);assert.equal(classic.alexandrite.enabled,false);assert.equal(again.alexandrite.positions.nm.x,32);assert.equal(again.alexandrite.items[0].text,'hello');assert.equal(original.alexandrite,undefined);
});
test('coordinates are bounded and malformed values do not reach CSS',()=>{const p=ax.axClean({x:999,y:-99999,s:'evil',r:Infinity,opacity:-2});assert.equal(p.x,200);assert.equal(p.y,-1000);assert.equal(p.s,100);assert.equal(p.r,0);assert.equal(p.opacity,0)});
test('buttons accept safe destinations only',()=>{assert.equal(ax.axSafeLink('javascript:alert(1)'),'');assert.equal(ax.axSafeLink('https://user:pass@example.com'),'');assert.equal(ax.axSafeLink('https://example.com'),'https://example.com/');assert.equal(ax.axColor('red','#ffffff'),'#ffffff')});
test('publication uses existing renderer and does not switch layout state',()=>{assert.match(src,/tagCanvas\(\);axRender\(\);applyCss\(\)/);assert.match(src,/const page=\$\('page'\)\.cloneNode\(false\), scroll=\$\('scroll'\)\.cloneNode\(true\)/)});

test('wide placement inherits the base without modifying it',()=>{const t={x:10,y:20,wide:{x:70}};assert.equal(ax.axResolved(t,'wide').x,70);assert.equal(ax.axResolved(t,'wide').y,20);assert.equal(ax.axResolved(t,'base').x,10);assert.equal(t.x,10)});
test('canvas extent covers independently placed elements and ignores hidden ones',()=>{assert.equal(ax.axExtent([{y:240,h:30,s:100}],100),290);assert.equal(ax.axExtent([{y:240,h:30,hidden:true}],100),100);assert.equal(ax.axExtent([{y:240,h:30,wide:{y:400}}],100,'wide'),450)});
test('image source accepts supported original raster bytes only',()=>{assert.equal(ax.axImageSource('data:image/png;base64,aGVsbG8='),'data:image/png;base64,aGVsbG8=');assert.equal(ax.axImageSource('javascript:alert(1)'),'');assert.equal(ax.axImageSource('data:image/svg+xml;base64,PHN2Zz4='),'')});

test('free-standing disks and shelves extend the page according to their own proportions',()=>{
 const disk={kind:'vinyl',sleeveShape:'disk',w:60,h:3,y:150,wide:{w:90}};
 assert.equal(ax.axExtent([disk]),230);
 assert.equal(ax.axExtent([disk],100,'wide'),260);
 assert.equal(ax.axExtent([{kind:'bookshelf',w:80,h:3,y:180}]),260);
});
