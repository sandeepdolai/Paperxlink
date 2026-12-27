// The hosted login view only handles presentation. auth.js owns the session and
// advances to code entry and password reset after the provider accepts each step.
function renderPaperStishLogin(app, authenticate, googleLogo) {
  app.className = 'ps-join ps-signin';
  app.style.background = '';
  app.style.color = '';
  document.body.style.background = '#fff';
  document.title = 'Log in to PaperStish';
  app.innerHTML = `
    <div class="joinLayout">
      <header>
        <a class="signupBrand" href="/" aria-label="PaperStish home">
          <img src="assets/landing/media/feather.svg" alt="">PaperStish
        </a>
      </header>
      <div class="joinBody">
        <div id="flow">
          <form id="loginForm" method="post">
            <button type="button" class="return" id="loginBack" hidden>Back</button>
            <div id="loginChoices">
              <h1>Welcome <em>back.<svg viewBox="0 0 210 22" aria-hidden="true"><path d="M4 18Q83 -1 205 7Q129 6 46 20"/></svg></em></h1>
              <button type="button" class="secondary" id="loginGoogle">${googleLogo}Continue with Google</button>
              <div class="emailOr">or</div>
            </div>
            <h1 id="loginStepTitle" hidden></h1>
            <p class="intro" id="loginHelp" hidden></p>
            <div id="addressRow">
              <label for="loginEmail">Email address</label>
              <input id="loginEmail" name="email" type="email" autocomplete="username"
                placeholder="you@example.com" inputmode="email" autocapitalize="none" spellcheck="false" required>
            </div>
            <div id="passwordRow" hidden>
              <div class="labelRow">
                <label for="loginPassword" id="passwordLabel">Password</label>
                <button type="button" class="textAction" id="forgotPassword">Forgot password?</button>
              </div>
              <div class="passwordWrap">
                <input id="loginPassword" name="password" type="password" autocomplete="current-password" spellcheck="false" required disabled>
                <button type="button" id="seePassword" aria-label="Show password" aria-controls="loginPassword">
                  <svg viewBox="0 0 24 24" aria-hidden="true" class="tip">
                    <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/>
                    <circle cx="12" cy="12" r="3"/><path class="slash" d="M3 3l18 18"/>
                  </svg>
                </button>
              </div>
            </div>
            <div id="loginCodeRow" hidden>
              <label for="loginCode">Email code</label>
              <input id="loginCode" name="code" type="text" inputmode="numeric" autocomplete="one-time-code" autocapitalize="none" spellcheck="false" required disabled>
            </div>
            <button class="primary submit" type="submit" id="loginSubmit">Send login code</button>
            <button type="button" id="switchMethod" class="textAction">Log in with a password</button>
            <button type="button" id="resendLogin" class="textAction" hidden>Send a new code</button>
          </form>
          <div id="message" aria-live="polite"></div>
          <p class="accountLink" id="signupLink">New to PaperStish? <a href="/signup">Sign up</a></p>
        </div>
      </div>
      <div class="showcase" aria-hidden="true">
        <div class="landscape"></div>
        <div class="assembly">
          <div class="negatives">
            <div class="frame poppies"></div><div class="frame singer"></div><div class="frame sea"></div>
          </div>
          <div class="profile">
            <div class="portrait"></div>
            <div class="signature">Summer on film
              <svg viewBox="0 0 52 48"><path d="M24 40C-8 18 3 1 16 9q6 3 9 11C36 -5 56 3 42 23Q36 31 24 40Z"/></svg>
            </div>
          </div>
        </div>
      </div>
    </div>`;

  const get = id => app.querySelector('#' + id);
  const form = get('loginForm');
  const email = get('loginEmail');
  const password = get('loginPassword');
  const code = get('loginCode');
  const submit = get('loginSubmit');
  const back = get('loginBack');
  const toggle = get('switchMethod');
  const reveal = get('seePassword');
  const message = get('message');
  const title = get('loginStepTitle');
  const help = get('loginHelp');
  let mode = 'email-login';
  let recovering = false;
  let pending = false;

  function showPassword(visible) {
    password.type = visible ? 'text' : 'password';
    reveal.setAttribute('aria-label', visible ? 'Hide password' : 'Show password');
  }

  function show(next) {
    mode = next;
    const entry = next === 'login' || next === 'email-login';
    const verify = next === 'verify';
    const reset = next === 'set-password';
    const hasPassword = next === 'login' || reset;
    message.replaceChildren();
    get('loginChoices').hidden = !entry;
    get('signupLink').hidden = !entry;
    toggle.hidden = !entry;
    toggle.textContent = hasPassword ? 'Log in with an email code' : 'Log in with a password';
    back.hidden = entry || reset;
    back.textContent = verify ? 'Change email' : 'Back to login';
    get('addressRow').hidden = verify || reset;
    email.readOnly = verify || reset;
    // Retain the address for resending without making inactive inputs required.
    get('passwordRow').hidden = password.disabled = !hasPassword;
    get('passwordLabel').textContent = reset ? 'New password' : 'Password';
    get('forgotPassword').hidden = reset;
    password.autocomplete = reset ? 'new-password' : 'current-password';
    password.minLength = reset ? 8 : 0;
    password.value = '';
    showPassword(false);
    get('loginCodeRow').hidden = code.disabled = !verify;
    get('resendLogin').hidden = !verify;
    code.value = '';
    title.hidden = help.hidden = entry;
    if (verify) {
      title.innerHTML = 'Check your <em>email.</em>';
      help.textContent = recovering
        ? 'Enter the reset code sent to ' + email.value + '.'
        : 'Enter the login code sent to ' + email.value + '.';
    } else if (reset) {
      title.innerHTML = 'New <em>password.</em>';
      help.textContent = 'Choose a password with at least 8 characters.';
    } else if (next === 'recover') {
      title.innerHTML = 'Reset your <em>password.</em>';
      help.textContent = 'Enter your account email and we’ll send you a reset code.';
    }
    submit.textContent = {
      'email-login': 'Send login code', login: 'Log in', recover: 'Send reset code',
      verify: recovering ? 'Verify code' : 'Log in', 'set-password': 'Save password'
    }[next];
    // The provider releases the inert form in its finally block.
    const target = verify ? code : hasPassword && email.value ? password : email;
    queueMicrotask(() => { if (target.isConnected && mode === next) target.focus(); });
  }

  async function run(action, button, label) {
    if (pending || form.inert) return;
    pending = true;
    message.replaceChildren();
    form.setAttribute('aria-busy', 'true');
    button.setAttribute('data-pending', '');
    const text = button.lastChild;
    const previous = text.textContent;
    text.textContent = label;
    try {
      await authenticate(action);
    } finally {
      pending = false;
      form.removeAttribute('aria-busy');
      button.removeAttribute('data-pending');
      // A successful request may already have changed the form's submit label.
      if (button.lastChild === text && text.textContent === label) text.textContent = previous;
    }
  }

  get('loginGoogle').onclick = () => run('google', get('loginGoogle'), 'Connecting…');
  toggle.onclick = () => show(mode === 'login' ? 'email-login' : 'login');
  reveal.onclick = () => showPassword(password.type === 'password');
  get('forgotPassword').onclick = () => show('recover');
  back.onclick = () => show(mode === 'verify' ? (recovering ? 'recover' : 'email-login') : 'login');
  get('resendLogin').onclick = () => run(recovering ? 'recover' : 'email-login', get('resendLogin'), 'Sending…');
  form.onsubmit = event => {
    event.preventDefault();
    const label = {
      'email-login': 'Sending…', login: 'Logging in…', recover: 'Sending…',
      verify: 'Verifying…', 'set-password': 'Saving…'
    }[mode];
    return run(mode, submit, label);
  };

  return {
    showCode(address, reset) {
      const resent = mode === 'verify';
      recovering = reset;
      email.value = address;
      show('verify');
      if (resent) message.textContent = 'A new code was sent. Use the most recent email.';
    },
    showNewPassword() { show('set-password'); }
  };
}
