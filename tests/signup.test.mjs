import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const script = ['signup', 'login', 'auth'].map(name =>
  readFileSync(new URL('../assets/js/' + name + '.js', import.meta.url), 'utf8')
).join('\n');

// Only the tests replace the network boundary. Exercise both production scripts.
function setup({ auth = {}, google = true, pathname = '/signup', signInNotice = '' } = {}) {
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
      if (nodes.loginForm) {
        nodes.loginForm.querySelector = s => s === '[type=email]' ? nodes.loginEmail : null;
        nodes.loginForm.elements = { code: nodes.loginCode, password: nodes.loginPassword };
        nodes.loginEmail.reportValidity = () => !!nodes.loginEmail.value;
      }
      if (nodes.signupForm) {
        nodes.signupForm.querySelector = s => s === '[type=email]' ? nodes.signupEmail : null;
        nodes.signupForm.elements = { code: nodes.signupCode };
        nodes.signupEmail.reportValidity = () => !!nodes.signupEmail.value;
      }
    },
    querySelector: s => s === '.showcase' ? element() : nodes[s.slice(1)]
  };
  const cloud = { auth, signInNotice, authUrl: 'https://paperstish.online/auth.html', afterLogin: () => '/home/editor' };
  const document = {
    body: element(), createElement: element,
    querySelector: s => s === '#app' ? app : s === 'form' ? nodes.signupForm || nodes.loginForm : app.querySelector(s)
  };
  runInNewContext(script, {
    window: { paperStishConfig: { cleanRoutes: true }, PaperStishCloud: cloud, scrollTo() {} },
    location: { pathname, replace: url => redirects.push(url) },
    fetch: async () => ({ ok: true, json: async () => ({ external: { google } }) }),
    matchMedia: () => ({ matches: false }), document, queueMicrotask
  });
  const submit = () => (nodes.signupForm || nodes.loginForm).onsubmit({ preventDefault() {} });
  return { app, nodes, redirects, submit, cloud };
}

test('hosted signup and login use their own forms with real account routes', () => {
  const { app, nodes } = setup();
  assert.equal(app.className, 'ps-join');
  assert.match(app.markup, /href="\/login"/);
  assert.doesNotMatch(app.markup, /preview onboarding|sample code|demo code|with Apple/i);
  assert.ok(nodes.verify.hidden && nodes.emailStep.hidden);
  nodes.email.onclick();
  nodes.backToChoice.onclick();
  assert.equal(nodes.entry.hidden, false);
  const login = setup({ pathname: '/login' }).app;
  assert.equal(login.className, 'ps-join ps-signin');
  assert.match(login.markup, /href="\/signup"/);
  assert.match(login.markup, /autocomplete="current-password"/);
  assert.doesNotMatch(login.markup, /preview onboarding|sample code|demo code|with Apple/i);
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

function login(auth, options = {}) {
  return setup({ pathname: '/login', auth, ...options });
}

test('email login never creates an account and changing the address invalidates the old entry', async () => {
  const sent = [], checked = [];
  const { nodes, redirects, submit } = login({
    signInWithOtp: async request => { sent.push(request); return {}; },
    verifyOtp: async request => {
      checked.push(request);
      return checked.length === 1 ? { error: new Error('Expired code') } : {};
    }
  });
  await submit();
  assert.equal(sent.length, 0);
  nodes.loginEmail.value = 'first@example.invalid';
  await submit();
  assert.equal(nodes.loginCodeRow.hidden, false);
  nodes.loginCode.value = 'old';
  await nodes.resendLogin.onclick();
  assert.equal(nodes.loginCode.value, '');
  nodes.loginBack.onclick();
  assert.equal(nodes.loginEmail.readOnly, false);
  nodes.loginEmail.value = 'second@example.invalid';
  await submit();
  assert.deepEqual(sent.map(x => x.options.shouldCreateUser), [false, false, false]);
  assert.deepEqual(sent.map(x => x.email), ['first@example.invalid', 'first@example.invalid', 'second@example.invalid']);
  nodes.loginCode.value = 'expired';
  await submit();
  assert.equal(nodes.message.textContent, 'Expired code');
  assert.deepEqual(redirects, []);
  nodes.loginCode.value = ' latest ';
  await submit();
  assert.equal(checked[1].token, 'latest');
  assert.equal(checked[1].email, 'second@example.invalid');
  assert.equal(checked[1].type, 'email');
  assert.deepEqual(redirects, ['/home/editor']);
});

test('password login preserves the exact value when visible and clears it on method change', async () => {
  const calls = [];
  const { nodes, submit, redirects } = login({
    signInWithPassword: async options => {
      calls.push(options);
      return calls.length === 1 ? { error: new Error('Invalid credentials') } : {};
    }
  });
  nodes.loginEmail.value = 'person@example.invalid';
  nodes.switchMethod.onclick();
  assert.equal(nodes.loginPassword.disabled, false);
  nodes.loginPassword.value = ' whitespace ';
  nodes.seePassword.onclick();
  assert.equal(nodes.loginPassword.type, 'text');
  await submit();
  assert.equal(calls[0].password, ' whitespace ');
  assert.equal(calls[0].email, nodes.loginEmail.value);
  assert.equal(nodes.message.textContent, 'Invalid credentials');
  assert.deepEqual(redirects, []);
  nodes.switchMethod.onclick();
  assert.equal(nodes.loginPassword.disabled, true);
  assert.equal(nodes.loginPassword.value, '');
  assert.equal(nodes.loginEmail.value, 'person@example.invalid');
  nodes.switchMethod.onclick();
  assert.equal(nodes.loginPassword.type, 'password');
  nodes.loginPassword.value = 'replacement';
  await submit();
  assert.deepEqual(redirects, ['/home/editor']);
});

test('forgot password requires confirmation and a successful recovery code before updating', async () => {
  const sent = [], codes = [], updates = [];
  const { nodes, submit, redirects, cloud } = login({
    resetPasswordForEmail: async (email, options) => { sent.push({email, options}); return {}; },
    verifyOtp: async request => {
      codes.push(request);
      return codes.length === 1 ? { error: new Error('Invalid recovery code') } : {};
    },
    updateUser: async request => {
      updates.push(request);
      return updates.length === 1 ? { error: new Error('Choose another password') } : {};
    }
  });
  nodes.loginEmail.value = 'person@example.invalid';
  nodes.switchMethod.onclick();
  nodes.forgotPassword.onclick();
  assert.equal(sent.length, 0);
  assert.equal(nodes.passwordRow.hidden, true);
  nodes.loginBack.onclick();
  assert.equal(nodes.passwordRow.hidden, false);
  nodes.forgotPassword.onclick();
  await submit();
  await nodes.resendLogin.onclick();
  assert.equal(sent.length, 2);
  assert.equal(sent[1].email, nodes.loginEmail.value);
  assert.equal(sent[1].options.redirectTo, cloud.authUrl);
  nodes.loginCode.value = 'old';
  await submit();
  assert.equal(nodes.passwordRow.hidden, true);
  assert.equal(updates.length, 0);
  nodes.loginCode.value = 'new';
  await submit();
  assert.deepEqual(codes.map(x => x.type), ['recovery', 'recovery']);
  assert.equal(nodes.loginPassword.autocomplete, 'new-password');
  assert.equal(nodes.loginPassword.minLength, 8);
  assert.equal(nodes.loginPassword.disabled, false);
  assert.equal(nodes.loginCode.disabled, true);
  assert.equal(nodes.loginBack.hidden, true);
  nodes.loginPassword.value = 'first choice';
  await submit();
  assert.equal(nodes.message.textContent, 'Choose another password');
  assert.deepEqual(redirects, []);
  nodes.loginPassword.value = 'second choice';
  await submit();
  assert.equal(updates[1].password, 'second choice');
  assert.deepEqual(redirects, ['/home/editor']);
});

test('login prevents double sends, allows retry and keeps the address when sending fails', async () => {
  const task = Promise.withResolvers();
  let calls = 0;
  const { nodes, submit } = login({
    signInWithOtp: () => ++calls === 1 ? task.promise : {}
  });
  nodes.loginEmail.value = 'person@example.invalid';
  const first = submit();
  await submit();
  assert.equal(calls, 1);
  task.resolve({error: new Error('Try again later')});
  await first;
  assert.equal(nodes.message.textContent, 'Try again later');
  assert.equal(nodes.loginCodeRow.hidden, true);
  assert.equal(nodes.loginForm.inert, false);
  assert.equal(nodes.loginEmail.value, 'person@example.invalid');
  await submit();
  assert.equal(nodes.loginCodeRow.hidden, false);
});

test('Google login checks availability, displays callback errors and keeps the OAuth redirect', async () => {
  const calls = [];
  const auth = { signInWithOAuth: async request => { calls.push(request); return {}; } };
  const { nodes, cloud } = login(auth, { signInNotice: 'Sign-in was canceled.' });
  assert.equal(nodes.message.textContent, 'Sign-in was canceled.');
  const disabled = login(auth, { google: false });
  await disabled.nodes.loginGoogle.onclick();
  assert.match(disabled.nodes.message.textContent, /unavailable/);
  assert.equal(calls.length, 0);
  await nodes.loginGoogle.onclick();
  assert.equal(calls[0].provider, 'google');
  assert.equal(calls[0].options.redirectTo, cloud.authUrl);
});
