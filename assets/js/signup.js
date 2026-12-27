// The existing session bootstrap and authenticate() own all account operations.
// Keep one form so the code and email are available to the existing auth handler.
function renderPaperStishSignup(app, authenticate) {
  app.className = 'ps-join';
  app.style.background = '';
  app.style.color = '';
  document.body.style.background = '#fff';
  app.innerHTML = `
<div class="joinLayout">
 <header>
   <a class="signupBrand" href="/" aria-label="PaperStish home"><img src="assets/landing/media/feather.svg" alt="">PaperStish</a>
 </header>
 <div class="joinBody">
  <div id="flow">
   <form id="signupForm" method="post">
   <section id="entry">
    <h1 tabindex="-1">Make it <em>yours.<svg viewBox="0 0 210 22" aria-hidden="true"><path d="M4 18Q83 -1 205 7Q129 6 46 20"/></svg></em></h1>
    <p class="intro">Create a PaperStish account to choose your link and start your page.</p>
    <div class="stack">
     <button type="button" class="primary" id="google"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="12" fill="#fff"/><g transform="translate(2.55 2.55) scale(.79)"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.76h3.56c2.08-1.92 3.28-4.74 3.28-8.09z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.56-2.76c-.99.66-2.25 1.05-3.72 1.05-2.86 0-5.29-1.93-6.16-4.53H2.16v2.84A11 11 0 0 0 12 23z"/><path fill="#FBBC05" d="M5.84 14.1a6.6 6.6 0 0 1 0-4.2V7.06H2.16a11 11 0 0 0 0 9.88z"/><path fill="#EA4335" d="M12 5.37c1.62 0 3.07.56 4.21 1.65l3.15-3.15C17.45 2.08 14.97 1 12 1a11 11 0 0 0-9.84 6.06L5.84 9.9C6.71 7.3 9.14 5.37 12 5.37z"/></g></svg>Continue with Google</button>
     <button type="button" class="secondary" id="email"><svg class="tip" viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="4.5" width="19" height="15" rx="3"/><path d="m3 6 8 6q1 1 2 0l8-6"/></svg>Continue with email</button>
    </div>
    <p class="hint">Email uses a one-time code. No password needed.</p>
   </section>
   <section id="emailStep" hidden>
    <button type="button" class="return" id="backToChoice">Back</button>
    <h1 tabindex="-1">Your <em>email.</em></h1>
    <p class="intro">We’ll send you a one-time code to confirm your email address.</p>
    <label for="signupEmail">Email address</label>
    <input id="signupEmail" type="email" placeholder="you@example.com" autocomplete="email" autocapitalize="none" spellcheck="false" disabled required>
    <button class="primary submit" id="sendCode" type="submit" disabled>Send code</button>
   </section>
   <section id="verify" hidden>
    <button type="button" class="return" id="changeEmail">Change email</button>
    <h1 tabindex="-1">Check your <em>email.</em></h1>
    <p class="intro">Enter the code sent to <span class="recipient" id="recipient"></span>.</p>
    <label for="signupCode">Email code</label>
    <input id="signupCode" name="code" type="text" inputmode="numeric" autocomplete="one-time-code" spellcheck="false" required disabled>
    <button class="primary submit" id="verifyCode" type="submit" disabled>Verify email</button>
    <button class="again" type="button" id="resend">Send a new code</button>
   </section>
   </form>
   <div id="message" aria-live="polite"></div>
   <p class="accountLink">Already have an account? <a href="/login">Log in</a></p>
  </div>
 </div>
 <div class="showcase" aria-label="Example artist page" role="region">
  <div class="landscape"></div>
  <div class="assembly">
   <div class="record" aria-hidden="true"></div>
   <div class="profile">
    <div class="portrait" role="img" aria-label="Maya Lane, a fictional recording artist"></div>
    <div class="signature">Maya Lane</div>
    <div class="mobileName">paperstish.online/mayalane</div>
    <button id="play" type="button" aria-label="Play Daylight by Maya Lane">
     <span class="cover" aria-hidden="true"></span><span class="track"><b>Daylight</b><small id="time">New single</small></span>
     <svg viewBox="0 0 76 30" class="wave" aria-hidden="true"><path d="M2 12v6m4-11v16m4-20v24m4-17v10m4-14v18m4-11v4m4-7v10m4-15v20m4-23v26m4-19v12m4-10v8m4-16v24m4-21v18m4-11v4m4-8v12m4-15v18m4-13v8m4-10v12m4-8v4"/></svg>
     <span class="pIcon"><svg viewBox="0 0 24 24" aria-hidden="true"><path class="tri" d="M6 4q0-2 2-1l12 8q1.5 1 0 2L8 21q-2 1-2-1Z"/><path class="bars" d="M5 4H10V20H5ZM14 4h5v16h-5Z"/></svg></span>
    </button>
   </div>
   <div class="bubble"><svg class="tip" viewBox="0 0 24 24" aria-hidden="true"><path d="m10 14 4-4m-5 0 5-5a4 4 0 0 1 6 6l-3 3m-2 0-5 5a4 4 0 0 1-6-6l3-3"/></svg><strong>paperstish.online/mayalane</strong></div>
  </div>
  <audio id="music" preload="none" src="assets/landing/media/daylight.mp3"></audio>
 </div>
 <footer>By continuing, you agree to PaperStish’s Terms and Privacy Policy.</footer>
</div>`;

  const byId = id => app.querySelector('#' + id);
  const form = byId('signupForm');
  const email = byId('signupEmail');
  const code = byId('signupCode');
  const alert = byId('message');
  const music = byId('music');
  const play = byId('play');
  const art = app.querySelector('.showcase');
  let step = 'entry';
  let busy = false;

  function show(next) {
    step = next;
    for (const id of ['entry', 'emailStep', 'verify']) byId(id).hidden = id !== next;
    alert.replaceChildren();
    email.disabled = next === 'entry';
    email.readOnly = next === 'verify';
    // Enter should submit the visible step, including on the code screen.
    byId('sendCode').type = next === 'emailStep' ? 'submit' : 'button';
    byId('verifyCode').type = next === 'verify' ? 'submit' : 'button';
    byId('sendCode').disabled = next !== 'emailStep';
    code.disabled = next !== 'verify';
    byId('verifyCode').disabled = next !== 'verify';
    code.value = '';
    const focus = next === 'verify' ? code : next === 'emailStep' ? email : byId('email');
    focus.focus();
  }

  async function run(action, button, label) {
    if (busy || form.inert) return;
    busy = true;
    alert.replaceChildren();
    form.setAttribute('aria-busy', 'true');
    const text = button.lastChild;
    const previous = text.textContent;
    text.textContent = label;
    button.setAttribute('data-pending', '');
    try {
      await authenticate(action);
    } finally {
      busy = false;
      form.removeAttribute('aria-busy');
      button.removeAttribute('data-pending');
      text.textContent = previous;
    }
  }

  byId('google').onclick = () => run('google', byId('google'), 'Connecting…');
  byId('email').onclick = () => show('emailStep');
  byId('backToChoice').onclick = () => show('entry');
  byId('changeEmail').onclick = () => show('emailStep');
  byId('resend').onclick = () => run('email', byId('resend'), 'Sending…');
  form.onsubmit = event => {
    event.preventDefault();
    if (step === 'emailStep') return run('email', byId('sendCode'), 'Sending…');
    if (step === 'verify') return run('verify', byId('verifyCode'), 'Verifying…');
  };

  function playing(active) {
    art.classList.toggle('playing', active);
    play.setAttribute('aria-label', (active ? 'Pause' : 'Play') + ' Daylight by Maya Lane');
  }
  function clock(seconds) {
    return Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2, '0');
  }
  play.addEventListener('click', async () => {
    if (!music.paused) return music.pause();
    try { await music.play(); }
    catch (err) {
      if (err.name === 'AbortError') return;
      byId('time').textContent = 'Try again';
      playing(false);
      play.setAttribute('aria-label', 'Retry playing Daylight by Maya Lane');
    }
  });
  music.addEventListener('play', () => playing(true));
  music.addEventListener('pause', () => playing(false));
  music.addEventListener('ended', () => {
    playing(false);
    byId('time').textContent = 'New single';
  });
  music.addEventListener('timeupdate', () => {
    if (Number.isFinite(music.duration) && !music.ended) {
      byId('time').textContent = clock(music.currentTime) + ' / ' + clock(music.duration);
    }
  });

  // Only called after Supabase accepts the request for an email code.
  return function showCode(address) {
    const resent = step === 'verify';
    email.value = address;
    byId('recipient').textContent = address;
    show('verify');
    if (resent) alert.textContent = 'A new code was sent. Use the most recent email.';
    // authenticate() releases the inert form when the request completes.
    queueMicrotask(() => { if (code.isConnected && step === 'verify') code.focus(); });
  };
}
