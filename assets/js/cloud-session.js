// Loaded only in configured builds. Open the right account before starting either editor.
(async function startCloudPage(boot) {
  const page = boot.dataset.page;
  const config = window.paperStishConfig;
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
    if (authPage && active) return location.replace('index.html');
    if (!authPage && !active) return location.replace(authUrl);
    const owner = active?.user.id;
    window.PaperStishCloud = {auth: client.auth, authUrl, owner, providers: active?.user.app_metadata?.providers || []};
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
        if (response.status === 409) throw new Error('Another session saved changes. Keep your edits and reload before saving again.');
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
        await loadScript('assets/js/draft-assets.js');
        const assets = createPaperStishDraftAssets((name, options) => {
          const path = (options?.method === 'POST' ? '/storage/v1/object/' : '/storage/v1/object/authenticated/') +
            'draft-assets/' + owner + '/' + name;
          return authorizedFetch(path, options);
        }, name => rpc('draft_asset_upload_name', {p_base: name}));
        const rows = await request('profile_drafts?select=document,revision&owner_id=eq.' + encodeURIComponent(owner));
        if (!Array.isArray(rows) || rows.length > 1) throw new Error('Unexpected cloud draft response.');
        if (rows.length) rows[0].document = await assets.unpack(rows[0].document);
        PaperStishProject.connect(rows[0], async (revision, draft) => {
          document.body.inert = true;
          try {
            async function persist() {
              return rpc('save_profile_draft', {p_expected_revision: revision, p_document: await assets.pack(draft)});
            }
            let next;
            try { next = await persist(); }
            catch (error) {
              if (error.status !== 410) throw error;
              assets.clearCache();
              next = await persist();
            }
            void cleanUnusedFiles();
            return next;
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
