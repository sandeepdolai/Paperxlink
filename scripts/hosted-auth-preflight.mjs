// Read-only hosted authentication preflight. No accounts, emails or secrets are created.
import assert from 'node:assert/strict';

function validateOrigin(value) {
  const url = new URL(value);
  if (url.protocol !== 'https:' || url.href !== url.origin + '/') throw new Error('Use the HTTPS Supabase project origin.');
  return url.origin;
}
function validPublicKey(key) {
  if (/^sb_publishable_[\w-]+$/.test(key || '')) return true;
  try { return JSON.parse(Buffer.from(key.split('.')[1], 'base64url')).role === 'anon'; } catch { return false; }
}
async function inspect({app, endpoint, key}, request = fetch) {
  endpoint = validateOrigin(endpoint);
  if (!validPublicKey(key)) throw new Error('Use a browser publishable or legacy anon key.');
  const base = new URL(app);
  if (base.protocol !== 'https:' || base.username || base.password || base.search || base.hash) throw new Error('Use the HTTPS app directory URL.');
  base.pathname = base.pathname.replace(/\/?$/, '/');
  const get = (url, headers = {}) => request(url, {headers, redirect: 'error', signal: AbortSignal.timeout(15000)});
  const [config, settings, html] = await Promise.all([
    get(new URL('assets/cloud/config.js', base)),
    get(new URL('/auth/v1/settings', endpoint), {apikey: key}),
    get(new URL('auth.html', base))
  ]);
  let deployed = false;
  if (config.ok) {
    const match = (await config.text()).match(/^\s*window\.paperStishConfig\s*=\s*(\{[^]*\})\s*;\s*$/);
    if (match) {
      try { const value = JSON.parse(match[1]); deployed = value.url === endpoint && value.key === key; } catch {}
    }
  }
  const boot = html.ok && (await html.text()).includes('assets/js/cloud-session.js');
  if (!settings.ok) throw new Error('Auth settings endpoint returned HTTP ' + settings.status);
  const auth = await settings.json();
  if (!auth.external || typeof auth.external !== 'object') throw new Error('Provider settings missing from Auth response.');
  return {hostedBuild: deployed && boot, email: auth.external.email === true, google: auth.external.google === true, apple: auth.external.apple === true};
}

if (process.argv[2] === '--self-test') {
  const endpoint = 'https://example.supabase.co', key = 'sb_publishable_test', app = 'https://example.com/Paperxlink/';
  const mock = (enabled, configured) => async url => {
    if (url.pathname.endsWith('/settings')) return new Response(JSON.stringify({external: {email: true, google: enabled, apple: enabled}}));
    if (url.pathname.endsWith('/config.js')) return new Response(configured ? 'window.paperStishConfig = ' + JSON.stringify({url: endpoint, key}) + ';\n' : '', {status: configured ? 200 : 404});
    assert.equal(url.pathname, '/Paperxlink/auth.html');
    return new Response('<script src="assets/js/cloud-session.js"></script>');
  };
  assert.deepEqual(await inspect({app, endpoint, key}, mock(true, true)), {hostedBuild: true, email: true, google: true, apple: true});
  assert.deepEqual(await inspect({app, endpoint, key}, mock(false, false)), {hostedBuild: false, email: true, google: false, apple: false});
  await assert.rejects(inspect({app, endpoint, key: 'sb_secret_test'}, mock(true, true)), /publishable/);
  await assert.rejects(inspect({app, endpoint, key}, async () => new Response('', {status: 403})), /HTTP 403/);
  console.log('PASS: 4 preflight self-tests');
} else {
  try {
    const result = await inspect({app: process.argv[2], endpoint: process.env.PAPERSTISH_SUPABASE_URL, key: process.env.PAPERSTISH_SUPABASE_PUBLIC_KEY});
    for (const [name, ready] of Object.entries(result)) console.log(name + ': ' + (ready ? 'PASS' : 'BLOCKED'));
    console.log('Preflight only: email delivery, OAuth consent, redirect allowlisting and verified sessions require separate end-to-end tests.');
    if (!Object.values(result).every(Boolean)) process.exitCode = 1;
  } catch (error) { console.error('Preflight failed:', error.message); process.exitCode = 1; }
}
