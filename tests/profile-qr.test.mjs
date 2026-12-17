import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import '../assets/js/profile-qr.js';
const qr=globalThis.PaperStishQR;
// Reference matrices generated independently with Python qrcode,
// version 5, error correction L, explicit byte mode and mask 0.
const fixtures=[
 ['https://paperstish.online/sa1vtore','fcf7938b0153b87991329967998fcd29fb3837ab36254445d56b4ae5b26f3ae8'],
 ['https://paperstish.online/abcdefghijklmnopqrstuvwxyz1234','2a34a43b0ff6d7fc0f5771167349f25a9201e9da91ad56db18f24872448d95dd'],
 ['http://127.0.0.1:4173/pub-example','2c2e24f88d98092a18ff124ec309d85f2b61fe66ea9f24bda6395e4b7d1ec401']
];
test('QR matrices match independent byte-mode reference',()=>{
 for(const [url,hash] of fixtures){
  const m=qr.matrix(url);assert.equal(m.length,37);assert.ok(m.every(r=>r.length===37&&r.every(v=>typeof v==='boolean')));
  assert.equal(createHash('sha256').update(m.flat().map(Number).join('')).digest('hex'),hash);
 }
});
test('QR bounds and vector quiet zone',()=>{
 assert.throws(()=>qr.matrix(''),RangeError);assert.throws(()=>qr.matrix('x'.repeat(107)),RangeError);
 assert.equal(qr.matrix('x'.repeat(106)).length,37);
 const svg=qr.svg(qr.matrix(fixtures[0][0]));assert.match(svg,/viewBox="0 0 45 45"/);assert.match(svg,/fill="#fff"/);assert.match(svg,/M4 4h1v1h-1z/);
});
