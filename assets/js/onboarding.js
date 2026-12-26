// Loaded only for the primary, empty account after the authenticated cloud read.
globalThis.PaperStishOnboarding = (() => {
  'use strict';
  const covers = [
    ['Sunset clouds', 'assets/images/dashboard-5.jpg'],
    ['Mountain peaks', 'assets/images/dashboard-2.jpg'],
    ['Ocean', 'assets/images/dashboard-3.jpg'],
    ['Sky', 'assets/images/dashboard-8.jpg']
  ];
  const colors = [
    ['Cherry', '#972237'], ['Ink', '#19191c'], ['Ocean', '#183f74'],
    ['Forest', '#154c3f'], ['Iris', '#533e88'], ['Cocoa', '#57352c']
  ];
  const validHandle = value => /^[a-z0-9_-]{3,30}$/.test(value);

  function destination(raw) {
    let value = raw.trim();
    if (!value || /[\s\\\u0000-\u001f]/.test(value) || /^[\/#?]/.test(value)) return '';
    if (!/^[a-z][a-z0-9+.-]*:/i.test(value)) value = 'https://' + value;
    try {
      const parsed = new URL(value);
      if (!['http:', 'https:'].includes(parsed.protocol) || parsed.username || parsed.password ||
          !parsed.hostname.includes('.') || parsed.hostname.split('.').some(part => !part) ||
          parsed.href.length > 2048) return '';
      return parsed.href;
    } catch { return ''; }
  }

  function linkTitle(label, url) {
    return (label.trim() || new URL(url).hostname.replace(/^www\./i, '')).slice(0, 64);
  }

  // Save the editor view once. The project store derives the matching dashboard
  // and the cloud writer reserves the address in the same draft transaction.
  async function save(project, input) {
    const { state, revision } = project.open('editor');
    if (revision !== 0) throw Object.assign(new Error('A draft already exists.'), { status:409 });
    const url = destination(input.url);
    const username = input.username.trim().toLowerCase();
    if (!input.name.trim() || !validHandle(username) || (input.url && !url)) throw new Error('Invalid page details.');
    const page = {
      ...state, name:input.name.trim(), bio:input.bio.trim(), set:{...state.set, slug:username},
      theme:'custom', layout:'hero', image:input.photo || covers[input.cover][1],
      font:6, pt:'#ffffff', wall:{ type:'solid', a:colors[input.color][1] },
      btnStyle:'solid', shape:'999px', btn:'#ffffff', bt:'#171717',
      links:url ? [{ id:1, label:linkTitle(input.label,url), url, type:'custom', ik:'link', hide:false }] : []
    };
    const saved = await project.save('editor', page, 0);
    if (saved?.revision !== 1 || saved.state?.set?.slug !== username) throw new Error('Unconfirmed save.');
  }

  function stylesheet(file) {
    return new Promise((resolve,reject) => {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = 'assets/css/' + file;
      link.onload = resolve;
      link.onerror = () => reject(new Error('Could not load setup styles.'));
      document.head.append(link);
    });
  }

  const underline = '<svg viewBox="0 0 210 22" aria-hidden="true"><path d="M4 18Q83 -1 205 7Q129 6 46 20"/></svg>';
  const linkIcon = '<svg class="tip" viewBox="0 0 24 24" aria-hidden="true"><path d="m10 14 4-4m-5 0 5-5a4 4 0 0 1 6 6l-3 3m-2 0-5 5a4 4 0 0 1-6-6l3-3"/></svg>';
  const lock = '<svg class="tip" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 4v3"/></svg>';
  function markup() {
    return `
      <div class="joinLayout">
        <header>
          <a class="signupBrand" href="/" aria-label="PaperStish home"><img src="assets/landing/media/feather.svg" alt="">PaperStish</a>
          <button type="button" id="skip">Skip for now</button>
        </header>
        <div class="joinBody">
          <div id="flow">
            <div class="progress" id="progress">
              <button type="button" class="return" id="back" hidden>Back</button>
              <span id="stepCount" aria-live="polite"></span>
              <div class="barsSetup" aria-hidden="true"><i></i><i></i><i></i></div>
            </div>
            <section id="linkStep">
              <h1 tabindex="-1">Your first <em>link.${underline}</em></h1>
              <p class="intro">Where should people go first when they visit your page?</p>
              <form id="linkForm" novalidate>
                <label for="destination">Destination</label>
                <div class="joined">${linkIcon}<input id="destination" type="text" inputmode="url" placeholder="Paste a link" maxlength="2048" autocomplete="off" spellcheck="false" autocapitalize="none" aria-describedby="urlError" required></div>
                <div id="urlError" role="alert"></div>
                <label for="label">Button text <small>Optional</small></label>
                <input id="label" maxlength="64" placeholder="Use the website name" autocomplete="off">
                <button type="submit" class="primary">Add link</button>
                <button type="button" id="later">Add a link later</button>
              </form>
            </section>
            <section id="identityStep" hidden>
              <h1 tabindex="-1">Your <em>page.${underline}</em></h1>
              <p class="intro">Choose the name and address people will see.</p>
              <form id="identityForm" novalidate>
                <label for="displayName">Display name</label>
                <input id="displayName" placeholder="Your name or artist name" maxlength="42" autocomplete="nickname" required aria-describedby="nameError">
                <div id="nameError" role="alert"></div>
                <label for="username">Page address</label>
                <div class="joined handle"><span>paperstish.online/</span><input id="username" placeholder="username" maxlength="30" required autocomplete="off" autocapitalize="none" spellcheck="false" aria-describedby="availability"></div>
                <div id="availability" role="status"></div>
                <label for="bio">Short bio <small>Optional</small></label>
                <textarea id="bio" rows="2" maxlength="160" placeholder="What do you make?"></textarea>
                <button type="submit" class="primary" id="choose">Choose a look</button>
              </form>
            </section>
            <section id="lookStep" hidden>
              <h1 tabindex="-1">Make it <em>yours.${underline}</em></h1>
              <p class="intro">Pick a cover and a color. You can change both in the editor.</p>
              <fieldset><legend>Cover photo</legend><div class="choices">
                ${covers.map(([label,path],i) => `<button type="button" data-cover="${i}" aria-label="${label}"><img src="${path}" alt=""></button>`).join('')}
                <button type="button" id="upload" aria-label="Upload a cover photo"><svg class="tip" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v16M4 12h16"/></svg></button>
                <input type="file" id="file" accept="image/jpeg,image/png,image/webp" hidden>
              </div><div id="fileError" role="alert"></div></fieldset>
              <fieldset><legend>Page color <small id="colorName"></small></legend><div class="choices colors">
                ${colors.map(([label,color],i) => `<button type="button" data-color="${i}" aria-label="${label}" style="background:${color}"></button>`).join('')}
              </div></fieldset>
              <p class="reservation">Saving reserves <strong id="reservedAddress"></strong> for this profile. Your draft stays private until you publish.</p>
              <button class="primary" type="button" id="save">Save private draft</button>
              <div id="saveError" role="alert"></div>
              <a href="/home" id="reloadDraft" hidden>Open the saved draft</a>
            </section>
            <section id="doneStep" hidden>
              <h1 tabindex="-1">Draft <em>saved.${underline}</em></h1>
              <p class="intro">Your page is saved to your account. Only you can see it until you publish.</p>
              <a class="primary" href="/home/editor">Open editor</a>
              <a class="secondary" href="/home">Go to dashboard</a>
            </section>
          </div>
        </div>
        <aside class="setupStage" aria-label="Page preview">
          <div class="artwork"></div>
          <div id="cardSpace">
            <article id="pageCard">
              <img id="portrait" alt="">
              <div class="info">
                <strong id="previewName"></strong>
                <p id="previewBio" hidden></p>
                <a id="previewLink" target="_blank" rel="noopener noreferrer nofollow" referrerpolicy="no-referrer">${linkIcon}<b id="previewTitle"></b><span aria-hidden="true">↗</span></a>
              </div>
            </article>
          </div>
          <button id="expand" type="button" aria-haspopup="dialog"><svg class="tip" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 4H4v4m12-4h4v4M4 16v4h4m8 0h4v-4"/></svg>Preview</button>
        </aside>
        <footer>${lock}Private until you publish</footer>
      </div>
      <dialog id="viewer" aria-label="Page preview"><div class="viewerBar"><strong>Page preview</strong><button id="closePreview" type="button">Done</button></div><div id="expanded"></div></dialog>`;
  }

  function bind(root, {project, available, skip}) {
    const get = id => root.querySelector('#' + id);
    const all = selector => [...root.querySelectorAll(selector)];
    const fields = ['destination','label','displayName','username','bio'].map(get);
    const [url,label,name,username,bio] = fields;
    const pages = ['linkStep','identityStep','lookStep','doneStep'].map(get);
    const card = get('pageCard');
    const viewer = get('viewer');
    const tile = get('previewLink');
    let step = 0, cover = 0, color = 0, photo = '', omitLink = false;
    let pending = false, uploading = false, version = 0, timer, conflict = false;
    const handle = () => username.value.trim().toLowerCase();

    function preview() {
      const href = omitLink ? '' : destination(url.value);
      get('previewName').textContent = name.value.trim() || handle() || 'Your name';
      get('previewBio').textContent = bio.value.trim();
      get('previewBio').hidden = !bio.value.trim();
      get('previewTitle').textContent = href ? linkTitle(label.value,href) : label.value.trim() || 'Your first link';
      tile.hidden = omitLink;
      if (href) tile.href = href;
      else tile.removeAttribute('href');
      get('reservedAddress').textContent = 'paperstish.online/' + handle();
    }
    function design() {
      get('portrait').src = photo || covers[cover][1];
      card.style.setProperty('--page',colors[color][1]);
      get('colorName').textContent = colors[color][0];
      all('[data-cover]').forEach((b,i) => b.setAttribute('aria-pressed', String(!photo && i === cover)));
      all('[data-color]').forEach((b,i) => b.setAttribute('aria-pressed', String(i === color)));
      get('upload').setAttribute('aria-pressed', String(!!photo));
    }
    function show(n, focus = true) {
      step = n;
      version++;
      clearTimeout(timer);
      get('choose').disabled = false;
      get('choose').textContent = 'Choose a look';
      if (!n) {
        omitLink = false;
        status('');
      }
      pages.forEach((p,i) => p.hidden = i !== n);
      get('progress').hidden = get('skip').hidden = n === 3;
      get('back').hidden = !n;
      get('stepCount').textContent = n === 3 ? '' : 'Step ' + (n+1) + ' of 3';
      all('.barsSetup i').forEach((b,i) => b.classList.toggle('met',i <= n));
      if (!conflict) get('saveError').textContent = '';
      preview();
      if (focus) {
        window.scrollTo(0,0);
        pages[n].querySelector('h1').focus({preventScroll:true});
      }
    }
    function status(message, state = '') {
      const area = get('availability');
      area.dataset.state = state;
      area.textContent = message;
      username.setAttribute('aria-invalid',String(state === 'error'));
    }
    async function check(advance) {
      clearTimeout(timer);
      const value = handle(), request = ++version;
      if (!validHandle(value)) {
        status('Use 3–30 letters, numbers, underscores or hyphens.', 'error');
        if (advance) username.focus();
        return;
      }
      if (advance) {
        get('choose').disabled = true;
        get('choose').textContent = 'Checking…';
      }
      status('Checking availability…');
      try {
        const free = await available(value);
        if (version !== request || step !== 1 || handle() !== value) return;
        if (free !== true) {
          status('That address is unavailable. Try another one.', 'error');
          if (advance) username.focus();
          return;
        }
        status('Available', 'ok');
        if (advance && name.value.trim()) show(2);
      } catch {
        if (version === request) status('Couldn’t check availability. Please try again.', 'error');
      } finally {
        if (version === request) {
          get('choose').disabled = false;
          get('choose').textContent = 'Choose a look';
        }
      }
    }

    get('skip').onclick = () => {
      if (pending || uploading) return;
      if ((photo || fields.some(field => field.value.trim())) &&
          !window.confirm('Leave setup? Your unsaved details will be lost.')) return;
      skip();
    };
    get('back').onclick = () => { if (!pending && !uploading && step > 0) show(step-1); };
    get('linkForm').onsubmit = event => {
      event.preventDefault();
      if (!destination(url.value)) {
        get('urlError').textContent = 'Enter a valid website link, or add one later.';
        url.setAttribute('aria-invalid','true');
        url.focus();
        return;
      }
      omitLink = false;
      show(1);
    };
    get('later').onclick = () => {
      omitLink = true;
      get('urlError').textContent = '';
      url.removeAttribute('aria-invalid');
      show(1);
    };
    get('identityForm').onsubmit = event => {
      event.preventDefault();
      if (!name.value.trim()) {
        get('nameError').textContent = 'Enter a display name.';
        name.setAttribute('aria-invalid','true');
        name.focus();
        return;
      }
      return check(true);
    };
    for (const field of fields) field.oninput = () => {
      if (field === url || field === name) {
        get(field === url ? 'urlError' : 'nameError').textContent = '';
        field.removeAttribute('aria-invalid');
      }
      if (field === username) {
        version++;
        clearTimeout(timer);
        get('choose').disabled = false;
        get('choose').textContent = 'Choose a look';
        status('');
        if (validHandle(handle())) {
          status('Checking availability…');
          timer = setTimeout(() => check(false), 350);
        } else if (handle()) status('Use 3–30 letters, numbers, underscores or hyphens.');
      }
      preview();
    };

    all('[data-cover]').forEach((button,i) => button.onclick = () => {
      if (uploading || pending) return;
      photo = '';
      cover = i;
      get('fileError').textContent = '';
      design();
    });
    all('[data-color]').forEach((button,i) => button.onclick = () => { color = i; design(); });
    get('upload').onclick = () => get('file').click();
    get('file').onchange = async event => {
      const file = event.target.files[0];
      event.target.value = '';
      if (!file || pending || uploading) return;
      const error = get('fileError');
      error.textContent = '';
      if (!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size > 10485760) {
        error.textContent = 'Choose a JPG, PNG or WebP up to 10 MB.';
        return;
      }
      uploading = get('save').disabled = get('upload').disabled = true;
      try {
        const reader = new FileReader();
        const data = await new Promise((resolve,reject) => {
          reader.onload = () => resolve(reader.result);
          reader.onerror = reader.onabort = reject;
          reader.readAsDataURL(file);
        });
        const image = new Image();
        image.src = data;
        await image.decode();
        photo = data;
        design();
      } catch {
        error.textContent = 'Couldn’t read that photo. Try another image.';
      } finally {
        uploading = get('upload').disabled = false;
        get('save').disabled = conflict;
      }
    };

    get('expand').onclick = () => {
      get('expanded').append(card);
      viewer.showModal();
    };
    get('closePreview').onclick = () => viewer.close();
    viewer.onclose = () => { get('cardSpace').append(card); get('expand').focus(); };
    get('save').onclick = async () => {
      if (pending || uploading || conflict || step !== 2) return;
      const button = get('save');
      pending = button.disabled = true;
      button.textContent = 'Saving…';
      get('saveError').textContent = '';
      try {
        await save(project, {
          name:name.value, username:handle(), bio:bio.value, label:label.value,
          url:omitLink ? '' : url.value, color, cover, photo
        });
        show(3);
      } catch (error) {
        if (error.status === 422 && /username/i.test(error.message)) {
          show(1);
          status('That address is unavailable. Choose another one.', 'error');
          username.focus();
        } else if (error.status === 409) {
          conflict = true;
          get('saveError').textContent = 'A page was already saved in another tab or device. It hasn’t been changed.';
          get('reloadDraft').hidden = false;
        } else {
          get('saveError').textContent = error.status === 422 ? error.message :
            'We couldn’t confirm the save. Check your connection and try again.';
        }
      } finally {
        pending = false;
        button.disabled = conflict;
        button.textContent = 'Save private draft';
      }
    };
    show(0,false);
    design();
  }

  async function mount(options) {
    const previous = [...document.querySelectorAll('link[rel="stylesheet"]')];
    await Promise.all([stylesheet('signup.css'),stylesheet('onboarding.css')]);
    if (options.departing()) return;
    const root = document.createElement('main');
    root.id = 'app';
    root.className = 'ps-join ps-setup';
    root.innerHTML = markup();
    bind(root, options);
    previous.forEach(sheet => { sheet.disabled = true; });
    document.title = 'Create your page · PaperStish';
    document.body.replaceChildren(root);
  }

  return Object.freeze({ mount, destination, save });
})();
