import test from 'node:test';
import assert from 'node:assert/strict';
import '../assets/js/draft-conflicts.js';

const {reconcile, equal} = globalThis.PaperStishConflicts;
const base = {schema: 1, dashboard: {name: 'Sam', bio: '', links: [], avatar: ''},
  editor: {name: 'Sam', bio: '', links: [], image: '', set: {domain: '', slug: ''}}};
const failReview = () => assert.fail('Unexpected review');
const both = (doc, key, value) => { doc.editor[key] = doc.dashboard[key] = value; };

test('merges independent edits in both views and preserves unknown remote fields', async () => {
  const mine = structuredClone(base), saved = structuredClone(base);
  both(mine, 'name', 'Local'); both(saved, 'bio', 'Remote');
  saved.editor.futureSetting = {color: 'blue'};
  mine.editor.set = {slug: '', domain: ''};
  const merged = await reconcile(base, mine, saved, failReview);
  assert.equal(merged.dashboard.bio, 'Remote');
  assert.equal(merged.editor.name, 'Local');
  assert.deepEqual(merged.editor.futureSetting, {color: 'blue'});
  assert.equal(saved.editor.name, 'Sam');
});

test('asks once per conflicting group, keeps paired views intact, and honors cancellation', async () => {
  const mine = structuredClone(base), saved = structuredClone(base);
  both(mine, 'name', 'Local'); both(saved, 'name', 'Remote');
  mine.editor.links = [{id: 2}]; mine.dashboard.links = [{_psId: 2}];
  saved.editor.links = [{id: 3}]; saved.dashboard.links = [{_psId: 3}];
  await assert.rejects(reconcile(base, mine, saved, () => null), /edits are still open/);
  const merged = await reconcile(base, mine, saved, conflicts => {
    assert.deepEqual(conflicts.map(x => x.label), ['Name', 'Links and content']);
    return new Map(conflicts.map(x => [x.index, x.label === 'Name' ? 'saved' : 'mine']));
  });
  assert.equal(merged.dashboard.name, 'Remote'); assert.equal(merged.editor.name, 'Remote');
  assert.equal(merged.editor.links[0].id, 2); assert.equal(merged.dashboard.links[0]._psId, 2);
  assert.ok(equal(await reconcile(base, mine, structuredClone(mine), failReview), mine));
  assert.equal(equal(['a','b'], ['b','a']), false);
});
