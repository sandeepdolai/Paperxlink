import test from 'node:test';
import assert from 'node:assert/strict';
import '../assets/js/draft-storage-transport.js';
const owner='11111111-1111-4111-8111-111111111111',file='a'.repeat(64)+'.png';
test('existing draft URLs stay unchanged and scoped to authenticated owner',async()=>{
 const calls=[],p=globalThis.createPaperStishDraftTransport(owner,async(path,options)=>{calls.push({path,options});return new Response('ok')});
 await p.request(file,{method:'POST'});await p.request(file);
 assert.deepEqual(calls.map(x=>x.path),['/storage/v1/object/draft-assets/'+owner+'/'+file,'/storage/v1/object/authenticated/draft-assets/'+owner+'/'+file]);
 assert.equal(p.provider,'supabase');assert.throws(()=>p.request('../x'));assert.throws(()=>p.request(file,{method:'DELETE'}));
 assert.equal(calls.length,2);
});
