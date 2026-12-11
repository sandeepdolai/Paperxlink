// Loaded only in configured builds. Open the right account before starting either editor.
(async function startCloudPage(boot) {
  const page = boot.dataset.page;
  const config = window.paperStishConfig;
  // Capture the callback before the SDK consumes its parameters during initialization.
  const incoming = new URL(location.href);
  const fragment = new URLSearchParams(incoming.hash.slice(1));
  const callbackError = incoming.searchParams.get('error') || fragment.get('error');
  const hasCallback = !!callbackError || incoming.searchParams.has('code');
  const client = supabase.createClient(config.url, config.key, {auth: {flowType: 'pkce'}});
  const authPage = page === 'auth.html';
  const scripts = boot.dataset.scripts.split(' ');
  const authUrl = new URL('auth.html', document.baseURI).href;

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.onload = resolve;
      script.onerror = () => reject(new Error('Could not load the page.'));
      script.src = src;
      document.body.append(script);
    });
  }

  async function session() {
    const result = await client.auth.getSession();
    if (result.error) throw result.error;
    return result.data.session;
  }

  document.body.inert = true;
  try {
    const active = await session();
    let signInNotice = '';
    if (authPage && hasCallback && !active) {
      signInNotice = callbackError === 'access_denied'
        ? 'Sign-in was canceled. Choose a sign-in method to try again.'
        : 'Sign-in could not be completed. Start a new sign-in attempt.';
      history.replaceState(null, '', authUrl);
    }
    if (authPage && active) return location.replace('index.html');
    if (!authPage && !active) return location.replace(authUrl);
    const owner = active?.user.id;
    window.PaperStishCloud = {auth: client.auth, authUrl, signInNotice, owner, providers: active?.user.app_metadata?.providers || []};
    if (!authPage) {
      client.auth.onAuthStateChange((_event, current) => {
        if (current?.user.id !== owner) {
          document.body.replaceChildren();
          location.replace(authUrl);
        }
      });
      window.addEventListener('pageshow', event => { if (event.persisted) location.reload(); });
    }

    async function authorizedFetch(path, options = {}) {
      const current = await session();
      if (!current || current.user.id !== owner) throw new Error('Your session changed. Sign in again.');
      return fetch(config.url + path, {
        ...options, cache: 'no-store',
        headers: {apikey: config.key, Authorization: 'Bearer ' + current.access_token, ...options.headers}
      });
    }

    async function request(route, options = {}) {
      const response = await authorizedFetch('/rest/v1/' + route, {...options, headers: {'Content-Type': 'application/json'}});
      if (!response.ok) {
        if (response.status === 409) throw Object.assign(new Error('Another session saved again. Your edits are still open. Save to review the latest changes.'), {status: 409});
        if (response.status === 410) throw Object.assign(new Error('A draft file needs to be uploaded again. Please retry.'), {status: 410});
        throw new Error('The cloud draft request failed (' + response.status + '). Please retry.');
      }
      return response.json();
    }

    const rpc = (name, args = {}) => request('rpc/' + name, {method: 'POST', body: JSON.stringify(args)});
    let cleaning = false;
    async function cleanUnusedFiles() {
      if (cleaning) return;
      cleaning = true;
      try {
        const names = await rpc('retire_unused_draft_assets');
        if (names.length) {
          const result = await authorizedFetch('/storage/v1/object/draft-assets', {
            method: 'DELETE', headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({prefixes: names.map(name => owner + '/' + name)})
          });
          if (!result.ok) throw new Error('Storage cleanup failed.');
        }
      } catch {
        // Retired files remain eligible on the next open or save.
        console.warn('Private file cleanup will retry on a later visit or save.');
      } finally { cleaning = false; }
    }

    for (const src of scripts) {
      await loadScript(src);
      if (src === 'assets/js/project-store.js') {
        const style = document.createElement('link');
        style.rel = 'stylesheet';
        style.href = 'assets/css/draft-conflicts.css';
        document.head.append(style);
        await Promise.all([loadScript('assets/js/draft-assets.js'), loadScript('assets/js/draft-conflicts.js')]);
        const assets = createPaperStishDraftAssets((name, options) => {
          const path = (options?.method === 'POST' ? '/storage/v1/object/' : '/storage/v1/object/authenticated/') +
            'draft-assets/' + owner + '/' + name;
          return authorizedFetch(path, options);
        }, name => rpc('draft_asset_upload_name', {p_base: name}));
        async function readLatest() {
          const rows = await request('profile_drafts?select=document,revision&owner_id=eq.' + encodeURIComponent(owner));
          if (!Array.isArray(rows) || rows.length > 1) throw new Error('Unexpected cloud draft response.');
          if (!rows.length) return null;
          const row = rows[0];
          if (row.document?.schema !== 1 || !row.document.editor || !row.document.dashboard ||
              !Number.isSafeInteger(row.revision) || row.revision < 1) throw new Error('Unsupported cloud draft.');
          return {revision: row.revision, document: await assets.unpack(row.document)};
        }
        async function write(revision, document) {
          async function persist() {
            return rpc('save_profile_draft', {p_expected_revision: revision, p_document: await assets.pack(document)});
          }
          try { return await persist(); }
          catch (error) {
            if (error.status !== 410) throw error;
            assets.clearCache();
            return persist();
          }
        }
        PaperStishProject.connect(await readLatest(), async (revision, draft, base) => {
          document.body.inert = true;
          try {
            try {
              const next = await write(revision, draft);
              void cleanUnusedFiles();
              return next;
            }
            catch (error) {
              if (error.status !== 409) throw error;
              const latest = await readLatest();
              if (!latest || latest.revision <= revision) throw error;
              const merged = await PaperStishConflicts.reconcile(base, draft, latest.document, async conflicts => {
                document.body.inert = false;
                try { return await PaperStishConflicts.review(conflicts); }
                finally { document.body.inert = true; }
              });
              // Check the reviewed revision even if every choice was the saved version.
              // A newer save while the dialog was open must go through review again.
              const next = await write(latest.revision, merged);
              if (next !== latest.revision + 1) throw new Error('Unexpected cloud revision.');
              void cleanUnusedFiles();
              return {revision: next, document: merged};
            }
          } finally { document.body.inert = false; }
        });
        void cleanUnusedFiles();
      }
    }
  } catch (error) {
    const note = document.createElement('p');
    note.textContent = error.message || 'Could not open your account.';
    const retry = document.createElement('button');
    retry.textContent = 'Retry';
    retry.onclick = () => location.reload();
    document.body.replaceChildren(note, retry);
  } finally { document.body.inert = false; }
})(document.currentScript);
