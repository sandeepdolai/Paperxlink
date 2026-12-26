
const assets={"other":"assets/images/auth-1.webp","music":"assets/images/auth-2.webp","business":"assets/images/auth-3.webp","profiles":"assets/images/auth-4.webp","creator":"assets/images/auth-5.webp"};
const categoryWidths = { other: 733, music: 743, business: 743, creator: 743 };

function categoryArtwork(key) {
  const full = assets[key];
  const small = full.replace('.webp', '-320.webp');
  // Portrait cards fill the panel between two clamped gutters.
  const sizes = '(max-width: 1000px) and (orientation: portrait) calc(28vw - clamp(13.44px, 3.92vw, 26.88px)), (max-width: 760px) 29vw, 185px';
  // The artwork occupies at most 104 CSS pixels on these portrait phones.
  const phoneSource = `<source media="(orientation: portrait) and (max-width: 420px) and (max-resolution: 3dppx)" srcset="${small}">`;
  return `<picture>${phoneSource}<img src="${full}" srcset="${small} 320w, ${full} ${categoryWidths[key]}w" sizes="${sizes}" decoding="async" alt=""></picture>`;
}
const app=document.querySelector('#app');let screen=matchMedia('(min-width: 1001px), (min-width: 761px) and (orientation: landscape)').matches?'signup':'welcome';const logo=`<div class="brand"><span class="brand-feather" aria-hidden="true"></span>PaperStish</div>`;const mark='<svg class="mark" viewBox="0 0 145 17"><path d="M3 12 94 2 32 15 140 4" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round"/></svg>';const google='<svg width="22" height="22" viewBox="0 0 48 48" aria-hidden="true"><path fill="#4285F4" d="M43.6 24.5c0-1.5-.1-2.9-.4-4.3H24v8.2h11a9.4 9.4 0 0 1-4.1 6.2v5.1h6.7c3.9-3.6 6-8.9 6-15.2z"/><path fill="#34A853" d="M24 44c5.5 0 10.1-1.8 13.5-4.9l-6.7-5.1c-1.8 1.2-4.1 1.9-6.8 1.9-5.3 0-9.8-3.6-11.4-8.4H5.7v5.3A20 20 0 0 0 24 44z"/><path fill="#FBBC05" d="M12.6 27.5a12 12 0 0 1 0-7.1v-5.3H5.7a20 20 0 0 0 0 17.7z"/><path fill="#EA4335" d="M24 12c3 0 5.7 1 7.8 3l5.8-5.8A19.3 19.3 0 0 0 24 4 20 20 0 0 0 5.7 15.1l6.9 5.3C14.2 15.6 18.7 12 24 12z"/></svg>';const apple='<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M17 12c0-2 1-3 2-4-1-2-3-3-5-2-1 0-2 1-3 0-3-1-6 1-6 5 0 5 3 10 5 10 1 0 2-1 3-1s2 1 3 1c2 0 4-4 4-6-2-1-3-2-3-3ZM14 4c1-1 2-2 2-4-2 0-4 2-4 4z"/></svg>';function go(s){if(window.paperStishConfig?.cleanRoutes&&['login','signup','welcome'].includes(s)){const route=s==='login'?'/login':s==='signup'?'/signup':'/auth.html';if(location.pathname!==route)history.replaceState(null,'',route)}screen=s==='welcome'&&matchMedia('(min-width: 1001px), (min-width: 761px) and (orientation: landscape)').matches?'signup':s;render();window.scrollTo(0,0)}function msg(text){
 const box=document.querySelector('#message');
 if(!box)return;
 const status=document.createElement('div');status.className='error';status.setAttribute('role','status');
 status.textContent=text;box.replaceChildren(status);
}function unavailable(){msg('Authentication is not connected in this frontend preview. You can preview onboarding below.')}let pendingEmail='', resetPassword=false;
async function authenticate(action){
 const cloud=window.PaperStishCloud;
 if(!cloud){unavailable();return}
 const form=document.querySelector('form');
 const email=form?.querySelector('[type=email]');
 if(['email','login','email-login','recover'].includes(action)&&!email.reportValidity())return;
 if(form?.inert)return;
 if(form)form.inert=true;
 try{
  let result;
  if(action==='google'||action==='apple'){
   const settings=await fetch(window.paperStishConfig.url+'/auth/v1/settings',{
    headers:{apikey:window.paperStishConfig.key},cache:'no-store'
   });
   if(!settings.ok)throw new Error('Could not check sign-in availability. Please try again.');
   if(!(await settings.json()).external?.[action]){
    throw new Error((action==='google'?'Google':'Apple')+' sign-in is unavailable. You can continue with email.');
   }
   result=await cloud.auth.signInWithOAuth({provider:action,options:{redirectTo:cloud.authUrl}});
  }else if(action==='login'){
   result=await cloud.auth.signInWithPassword({email:email.value.trim(),password:(form.elements.password || form.querySelector('[type=password]')).value});
  }else if(action==='verify'){
   result=await cloud.auth.verifyOtp({email:pendingEmail,token:form.elements.code.value.trim(),type:resetPassword?'recovery':'email'});
  }else if(action==='set-password'){
   result=await cloud.auth.updateUser({password:form.elements.password.value});
  }else if(action==='recover'){
   pendingEmail=email.value.trim();resetPassword=true;
   result=await cloud.auth.resetPasswordForEmail(pendingEmail,{redirectTo:cloud.authUrl});
  }else{
   pendingEmail=email.value.trim();resetPassword=false;
   result=await cloud.auth.signInWithOtp({email:pendingEmail,options:{shouldCreateUser:action==='email'}});
  }
  if(result.error)throw result.error;
  if(action==='verify'&&resetPassword){go('password');return}
  if(['verify','login','set-password'].includes(action)){location.replace(cloud.afterLogin());return}
  if(!['google','apple'].includes(action))go('code');
 }catch(error){msg(error.message||'Could not sign in. Please retry.')}
 finally{if(form)form.inert=false}
}
// Re-enable after the Apple OAuth provider is configured in Supabase.
const showAppleSignIn = false;
let showSignupCode, loginView;
function render(){
 if (screen === 'code' && loginView) {
  loginView.showCode(pendingEmail, resetPassword);
  return;
 }
 if (screen === 'password' && loginView && resetPassword) {
  loginView.showNewPassword();
  return;
 }
 loginView = null;
 if (screen === 'code' && showSignupCode && !resetPassword) {
  showSignupCode(pendingEmail);
  return;
 }
 showSignupCode = null;
 if (screen === 'login' && window.paperStishConfig?.cleanRoutes && window.PaperStishCloud) {
  loginView = renderPaperStishLogin(app, authenticate, google);
  return;
 }
 if (screen === 'signup' && window.paperStishConfig?.cleanRoutes && window.PaperStishCloud) {
  showSignupCode = renderPaperStishSignup(app, authenticate);
  return;
 }
 let bg={welcome:'var(--ps-welcome)',signup:'var(--ps-signup)',login:'var(--ps-login)',onboard:'var(--ps-signup)'}[screen];app.style.background=bg;app.style.color=screen==='login'?'white':'#111';document.body.style.background=bg;app.className=screen;let body='',art='';if(screen==='welcome'){body=`${logo}<h1>Your links.<br>Zero limits.</h1>${mark}<p class="lead">Stop settling for a template.</p><p>Design every detail, see every click, and go live in 2 minutes. No design paywall.</p><div class="actions"><button class="pill" onclick="go('signup')">Create my page, free →</button><button class="pill light" onclick="go('login')">I already have an account</button></div><p class="small">No card needed · Works with any social media platform</p>`;art='<div class="blob"></div><img class="profiles" loading="lazy" src="profiles.webp" alt="Three customizable profile examples">'}else if(screen==='signup'){body=`<button class="back" aria-label="Back" onclick="go('welcome')">←</button>${logo}<h1>Make it<br>yours.</h1><div style="color:#ff7025">${mark.replace('class="mark"','class="mark" style="color:#ff7025"')}</div><p>Claim your link, add your stuff, and publish in about 2 minutes.</p><form class="form" onsubmit="event.preventDefault();authenticate('email')"><button type="button" class="pill outline" onclick="authenticate('google')">${google} Continue with Google</button>${showAppleSignIn ? `<button type="button" class="pill outline" onclick="authenticate('apple')">${apple} Continue with Apple</button>` : ''}<div class="divider">or use email</div><input type="email" required aria-label="Your email" placeholder="Your email"><span class="note">We'll send a quick code. No password to remember.</span><button class="pill">Continue →</button><div id="message"></div><span class="note">✓ Free themes, fonts and colors · ✓ Click stats on every link · ✓ Your own domain</span><span class="note">By continuing you agree to our Terms and Privacy Policy. We never post for you or sell your data.</span><span class="note">Already have an account? <button type="button" class="link" onclick="go('login')">Log in</button></span><button type="button" class="link" onclick="go('onboard')">Preview onboarding</button></form>`;art=`<div class="blob"></div><div class="promo"><h2>Your links.<br>Zero limits.</h2>${mark}<p class="lead">Stop settling for a template.</p><p>Design every detail, see every click, and go live in 2 minutes. No design paywall.</p><button class="pill" onclick="document.querySelector('.form input').focus()">Create my page, free →</button></div><img loading="lazy" src="profiles.webp" alt="Profile examples"><div class="promo-features"><span>✎ Custom Design</span><span>▦ Multiple Links</span><span>▥ Analytics</span><span>ϟ Grow Your Audience</span></div>`}else if(screen==='login'){body=`<button class="back" aria-label="Back" onclick="go('welcome')">←</button>${logo}<h1>Welcome<br>back.</h1>${mark}<p>Your page is waiting. Pick up where you left off.</p><form class="form" onsubmit="event.preventDefault();authenticate('login')"><input type="email" required placeholder="Email address" aria-label="Email address"><input type="password" required placeholder="Password" aria-label="Password"><button type="button" class="link" style="text-align:right" onclick="authenticate('recover')">Forgot password?</button><button class="pill" style="background:#fff29d;color:#111;border:0">Log in →</button><button type="button" class="link" onclick="authenticate('email-login')">Log in with an email code</button><div class="divider">or continue with</div><div class="social"><button type="button" class="pill light" aria-label="Google" onclick="authenticate('google')">${google}</button>${showAppleSignIn ? `<button type="button" class="pill light" aria-label="Apple" onclick="authenticate('apple')">${apple}</button>` : ''}</div><div id="message"></div><span class="note">New here? <button type="button" class="link" onclick="go('signup')">Create your page</button></span></form>`;art='<div class="blob"></div><img loading="lazy" src="profiles.webp" style="width:82%" alt="Profile examples">'}else if(screen==='code'||screen==='password'){
 const code=screen==='code';
 app.className='signup';app.style.background='var(--ps-signup)';document.body.style.background='var(--ps-signup)';
 body=`${logo}<h1>${code?'Check your email':'Choose a password'}</h1><p>${code?'Enter the code from PaperStish.':'Set a password for your account.'}</p><form class="form" onsubmit="event.preventDefault();authenticate('${code?'verify':'set-password'}')">
 ${code?'<input name="code" required inputmode="numeric" autocomplete="one-time-code" aria-label="Email code">':'<input name="password" required type="password" minlength="8" autocomplete="new-password" aria-label="New password">'}
 <button class="pill">Continue</button><div id="message"></div></form><button class="link" onclick="go('login')">Back to sign in</button>`;
 }else{body=`${logo}<h1>What's your page for?</h1><p>We'll set you up with a ready theme you can customize later.</p><div class="categories">${[['Creator','For creators, influencers and personal brands.','creator','#eae0fa','♙'],['Business','For brands, products and services.','business','#fff0d9','▤'],['Music','For artists, releases and tours.','music','#e0f5e8','♫'],['Something else','A flexible starting point for anything you have in mind.','other','#eeeeef','▦']].map(([t,d,f,c,i])=>`<button class="category" style="background:${c}" onclick="choose('${f}',this)"><span class="symbol">${i}</span><strong>${t}</strong><span>${d}</span>${categoryArtwork(f)}</button>`).join('')}</div><p id="message" class="small" aria-live="polite"></p><button class="link" onclick="go('signup')" style="align-self:start;margin-top:20px">← Back</button>`}app.innerHTML=`<section class="panel enter">${body}</section><aside class="art">${art.replace(/(profiles)\.webp/g,(_,name)=>assets[name])}</aside>`}function choose(f,b){document.querySelectorAll('.category').forEach(x=>{x.style.borderColor='transparent';x.setAttribute('aria-pressed','false')});b.style.borderColor='#111';b.setAttribute('aria-pressed','true');try{localStorage.setItem('paperstish-onboarding-theme',f)}catch{}document.querySelector('#message').textContent='Theme selected. Editor connection is not included in this standalone preview.'}if(window.paperStishConfig?.cleanRoutes){const route=location.pathname.replace(/\/$/,'');if(route==='/login')screen='login';if(route==='/signup')screen='signup'}render();
if(window.PaperStishCloud?.signInNotice){
 go('login');
 msg(window.PaperStishCloud.signInNotice);
}
