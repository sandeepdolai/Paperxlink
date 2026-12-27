import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import { Script } from 'node:vm';

const root = new URL('../assets/landing/', import.meta.url);
const read = name => readFile(new URL(name, root), 'utf8');

test('the public page uses the existing auth routes and keeps the example name local', async () => {
  const html = await read('index.html');
  const js = await read('landing.js');
  assert.match(html, /<form [^>]*action="\/signup"/);
  assert.match(html, /<a [^>]*href="\/login"/);
  assert.equal(html.match(/<a [^>]*href="\/signup"/g)?.length, 2);
  const field = html.match(/<input [^>]*id="nameInput"[^>]*>/)?.[0];
  assert.ok(field);
  assert.doesNotMatch(field, /\sname=/);
  assert.doesNotMatch(html + js, /indexedDB|cloud-session\.js|signup\.html|editorAction|onboarding\.html|noindex/);
  assert.doesNotThrow(() => new Script(js));
});

test('the homepage loads its fonts, artwork, music and scripts from its own asset directory', async () => {
  const html = await read('index.html');
  const css = await read('style.css');
  const refs = [...html.matchAll(/(?:src|href)="\/assets\/landing\/([^"]+)"/g),
                ...css.matchAll(/url\(([^)]+)\)/g)];
  assert.ok(refs.length >= 10);
  for (const [,file] of refs) assert.ok((await stat(new URL(file,root))).size > 0, file);
});

test('clean URLs separate the public homepage from account pages', async () => {
  const script = await readFile(new URL('../scripts/build.mjs', import.meta.url),'utf8');
  for (const rule of ['/ /assets/landing/index.html 200', '/home /index.html 200',
                      '/signup /auth.html 200', '/login /auth.html 200',
                      '/home/editor /profile-editor.html 200']) {
    assert.ok(script.includes("'" + rule + "'"), rule);
  }
  assert.ok(!script.includes("'/ /home 302'"));
});
