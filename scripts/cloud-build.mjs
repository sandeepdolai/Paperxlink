import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { loadingShell } from './loading-shell.mjs';

const sdk = 'https://registry.npmjs.org/@supabase/supabase-js/-/supabase-js-2.120.0.tgz';
const digest = 'OYTEJXaNElU3rx1lyIIsaA2kiGGN0yKDCWRhoYfL528hHyHAjiHaQw8Hulte+xRTaUkYLOCs2USyaGiL9xgRlA==';

export async function configureCloud(output, pages) {
  const url = process.env.PAPERSTISH_SUPABASE_URL;
  const key = process.env.PAPERSTISH_SUPABASE_PUBLIC_KEY;
  if (!url && !key) return;
  const endpoint = new URL(url);
  if (endpoint.href !== endpoint.origin + '/' ||
      !(endpoint.protocol === 'https:' || (endpoint.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(endpoint.hostname)))) {
    throw new Error('Use the Supabase project origin (HTTPS or local development).');
  }
  if (!/^sb_publishable_[\w-]+$/.test(key || '')) {
    let role;
    try { role = JSON.parse(Buffer.from(key.split('.')[1], 'base64url')).role; } catch {}
    if (role !== 'anon') throw new Error('Use a publishable key or a legacy anon key.');
  }

  const assets = path.join(output, 'assets', 'cloud');
  await mkdir(assets, { recursive: true });
  const archive = await fetch(sdk);
  if (!archive.ok) throw new Error('Unable to download the pinned Supabase SDK');
  const bytes = Buffer.from(await archive.arrayBuffer());
  if (createHash('sha512').update(bytes).digest('base64') !== digest) throw new Error('SDK integrity mismatch');
  const temp = await mkdtemp(path.join(tmpdir(), 'paperstish-sdk-'));
  try {
    const file = path.join(temp, 'sdk.tgz');
    await writeFile(file, bytes);
    for (const [source, name] of [['dist/umd/supabase.js', 'supabase.js'], ['LICENSE', 'LICENSE']]) {
      await writeFile(path.join(assets, name), execFileSync('tar', ['-xOzf', file, 'package/' + source]));
    }
  } finally { await rm(temp, { recursive: true, force: true }); }

  await writeFile(path.join(assets, 'config.js'), 'window.paperStishConfig = ' + JSON.stringify({ url: endpoint.origin, key, cleanRoutes: process.env.PAPERSTISH_CLEAN_ROUTES === '1' }) + ';\n');
  for (const page of pages) {
    const target = path.join(output, page);
    let html = await readFile(target, 'utf8');
    const clean = process.env.PAPERSTISH_CLEAN_ROUTES === '1';
    // The auth source has an implicit head/body; normalize it before inserting the shell.
    if (page === 'auth.html') html = html.replace(/(<html[^>]*>)/i, '$1<head>').replace('<main id="app">','</head><body><main id="app">').replace('</html>','</body></html>');
    // The standalone editor must retain its original startup UI. Only the
    // dashboard and auth pages receive loading markup or skeleton styles.
    const useSkeleton = page !== 'profile-editor.html';
    html = html.replace(/<head>/i, '<head>' + (clean ? '<base href="/">' : '') + (useSkeleton ? '<link rel="stylesheet" href="assets/css/skeleton.css">' : ''));
    if (useSkeleton) html = html.replace(/<body>/i, '<body data-ps-loading>' + loadingShell(page, clean));
    const scripts = [];
    const stripped = html.replace(/<script\b[^>]*\bsrc="([^"]+)"[^>]*><\/script>/g, (_, src) => {
      scripts.push(src);
      return '';
    });
    const boot = '<script src="assets/cloud/config.js" onerror="window.psBootError?.()"></script><script src="assets/cloud/supabase.js" onerror="window.psBootError?.()"></script>' +
      '<script src="assets/js/cloud-session.js" onerror="window.psBootError?.()" data-page="' + page + '" data-scripts="' + scripts.join(' ') + '"></script>';
    await writeFile(target, stripped.replace(/<\/(body|html)>/i, boot + '$&'));
  }
}
