import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const script = ['signup', 'auth'].map(name =>
  readFileSync(new URL('../assets/js/' + name + '.js', import.meta.url), 'utf8')
).join('\n');

// Only the tests replace the network boundary. Exercise both production scripts.
function setup({ auth = {}, google = true, pathname = '/signup' } = {}) {
  const nodes = {};
  const redirects = [];
  function element() {
    return {
      style: {}, value: '', textContent: '', lastChild: { textContent: '' },
      addEventListener() {}, setAttribute() {}, removeAttribute() {}, focus() {},
      replaceChildren(child) { this.textContent = child?.textContent || ''; }
    };
  }
  const app = {
    ...element(),
    set innerHTML(markup) {
      this.markup = markup;
      for (const [,tag,id] of markup.matchAll(/(<[^>]*\bid="([^"]+)"[^>]*>)/g)) {
        nodes[id] = { ...element(), hidden: /\bhidden\b/.test(tag) };
      }
      if (nodes.signupForm) {
        nodes.signupForm.querySelector = s => s === '[type=email]' ? nodes.signupEmail : null;
        nodes.signupForm.elements = { code: nodes.signupCode };
        nodes.signupEmail.reportValidity = () => !!nodes.signupEmail.value;
      }
    },
    querySelector: s => s === '.showcase' ? element() : nodes[s.slice(1)]
  };
  const cloud = { auth, authUrl: 'https://paperstish.online/auth.html', afterLogin: () => '/home/editor' };
  const document = {
    body: element(), createElement: element,
    querySelector: s => s === '#app' ? app : s === 'form' ? nodes.signupForm : app.querySelector(s)
  };
  runInNewContext(script, {
    window: { paperStishConfig: { cleanRoutes: true }, PaperStishCloud: cloud, scrollTo() {} },
    location: { pathname, replace: url => redirects.push(url) },
    fetch: async () => ({ ok: true, json: async () => ({ external: { google } }) }),
    matchMedia: () => ({ matches: false }), document, queueMicrotask
  });
  const submit = () => nodes.signupForm.onsubmit({ preventDefault() {} });
  return { app, nodes, redirects, submit, cloud };
}

test('hosted signup has no local verification path and login keeps its existing form', () => {
  const { app, nodes } = setup();
  assert.equal(app.className, 'ps-join');
  assert.match(app.markup, /href="\/login"/);
  assert.doesNotMatch(app.markup, /preview onboarding|sample code|demo code|with Apple/i);
  assert.ok(nodes.verify.hidden && nodes.emailStep.hidden);
  nodes.email.onclick();
  nodes.backToChoice.onclick();
  assert.equal(nodes.entry.hidden, false);
  const login = setup({ pathname: '/login' }).app;
  assert.equal(login.className, 'login');
  assert.match(login.markup, /Forgot password/);
});

test('signup checks Google availability and passes the existing callback to OAuth', async () => {
  const calls = [];
  const auth = { signInWithOAuth: async options => { calls.push(options); return {}; } };
  const disabled = setup({ auth, google: false });
  await disabled.nodes.google.onclick();
  assert.equal(calls.length, 0);
  assert.match(disabled.nodes.message.textContent, /unavailable/);
  const { nodes, cloud } = setup({ auth });
  await nodes.google.onclick();
  assert.equal(calls.length, 1);
  assert.equal(calls[0].provider, 'google');
  assert.equal(calls[0].options.redirectTo, cloud.authUrl);
});

test('failed and duplicate requests never advance to email verification', async () => {
  const pending = Promise.withResolvers();
  let count = 0;
  const { nodes, submit } = setup({ auth: {
    signInWithOtp() { count++; return pending.promise; }
  } });
  nodes.email.onclick();
  await submit();
  assert.equal(count, 0);
  nodes.signupEmail.value = 'test@example.invalid';
  const first = submit();
  await submit();
  assert.equal(count, 1);
  assert.equal(nodes.signupForm.inert, true);
  assert.equal(nodes.verify.hidden, true);
  pending.resolve({ error: new Error('Try again later') });
  await first;
  assert.equal(nodes.signupForm.inert, false);
  assert.equal(nodes.emailStep.hidden, false);
  assert.equal(nodes.message.textContent, 'Try again later');
});

test('resend and change-email respect the recipient and only successful verification redirects', async () => {
  const sends = [], checks = [];
  const { nodes, redirects, submit } = setup({ auth: {
    signInWithOtp: async request => { sends.push(request); return {}; },
    verifyOtp: async request => {
      checks.push(request);
      return checks.length === 1 ? { error: new Error('Expired') } : {};
    }
  } });
  nodes.email.onclick();
  assert.equal(nodes.sendCode.type, 'submit');
  nodes.signupEmail.value = 'first@example.invalid';
  await submit();
  assert.equal(sends[0].options.shouldCreateUser, true);
  assert.equal(nodes.verify.hidden, false);
  assert.equal(nodes.verifyCode.type, 'submit');
  assert.equal(nodes.sendCode.type, 'button');
  assert.equal(nodes.signupCode.value, '');
  nodes.signupCode.value = 'stale';
  await nodes.resend.onclick();
  assert.equal(sends[1].email, sends[0].email);
  assert.equal(nodes.signupCode.value, '');
  nodes.changeEmail.onclick();
  nodes.signupEmail.value = 'second@example.invalid';
  await submit();
  assert.equal(nodes.recipient.textContent, 'second@example.invalid');
  nodes.signupCode.value = 'expired';
  await submit();
  assert.equal(checks[0].email, 'second@example.invalid');
  assert.equal(checks[0].type, 'email');
  assert.equal(nodes.message.textContent, 'Expired');
  assert.deepEqual(redirects, []);
  nodes.signupCode.value = ' latest ';
  await submit();
  assert.equal(checks[1].token, 'latest');
  assert.deepEqual(redirects, ['/home/editor']);
});
