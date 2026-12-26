// Loaded only in configured builds. Open the right account before starting either editor.
(async function startCloudPage(boot) {
  const page = boot.dataset.page;
  const config = window.paperStishConfig;
  // Capture the callback before the SDK consumes its parameters during initialization.
  const incoming = new URL(location.href);
  const fragment = new URLSearchParams(incoming.hash.slice(1));
  const callbackError = incoming.searchParams.get('error') || fragment.get('error');
  const hasCallback = !!callbackError || incoming.searchParams.has('code');
  // Preserve the SDK's existing storage key so already signed-in users retain their session.
  const client = supabase.createClient(config.url, config.key, {auth: {
    flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true
  }});
  const authPage = page === 'auth.html';
  const dashboardPage = page === 'index.html';
  // One bounded, short-lived snapshot of a CONFIRMED save, not draft history.
  // Never use the cache before the SDK has restored an authenticated session.
  const cacheKey = 'paperstish-dashboard-cache-v1:' + config.url;
  const cacheTTL = 5 * 60 * 1000, cacheLimit = 1024 * 1024;
  let departing = false;
  function clearDashboardCache() { try { localStorage.removeItem(cacheKey); } catch {} }
  function readDashboardCache(owner, profileId) {
    try {
      const value = JSON.parse(localStorage.getItem(cacheKey));
      if (!value) return undefined;
      if (value.owner !== owner || value.profileId !== profileId ||
          !Number.isFinite(value.savedAt) || Date.now() - value.savedAt >= cacheTTL || value.savedAt > Date.now()) {
        clearDashboardCache(); return undefined;
      }
      const row = value.row;
      if (row !== null && (!row || !Number.isSafeInteger(row.revision) || row.revision < 1 ||
          row.document?.schema !== 1 || !row.document.dashboard || !row.document.editor)) {
        clearDashboardCache(); return undefined;
      }
      return row;
    } catch { clearDashboardCache(); return undefined; }
  }
  function saveDashboardCache(owner, profileId, row) {
    if (departing) return;
    try {
      const value = JSON.stringify({owner, profileId, savedAt: Date.now(), row});
      // Uploaded files are not persisted a second time in browser storage.
      if (value.length > cacheLimit || value.includes('data:')) { clearDashboardCache(); return; }
      localStorage.setItem(cacheKey, value);
    } catch { clearDashboardCache(); }
  }
  const scripts = boot.dataset.scripts.split(' ');
  const authUrl = new URL('auth.html', document.baseURI).href;
  const homeUrl = config.cleanRoutes ? '/home' : 'index.html';
  const loginUrl = config.cleanRoutes ? '/login' : authUrl;
  const returnKey = 'paperstish-auth-return:' + config.url;
  const routes = new Set(["/home","/home/editor","/home/analytics","/home/settings","/home/my-page","/home/settings/account","/home/settings/security","/home/settings/subscription","/home/settings/subscription-info","/home/settings/profiles","/home/settings/create-profile","/home/settings/domain","/home/settings/qr-code","/home/settings/embed","/home/settings/appearance","/home/settings/language","/home/settings/support","/home/settings/privacy","/home/settings/terms"]);
  function afterLogin() {
    if (!config.cleanRoutes) return homeUrl;
    try { const route = sessionStorage.getItem(returnKey); sessionStorage.removeItem(returnKey); return routes.has(route) ? route : homeUrl; } catch { return homeUrl; }
  }

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.onload = resolve;
      script.onerror = () => reject(new Error('Could not load the page.'));
      script.src = src;
      document.body.append(script);
    });
  }

  const transient = error => error?.name === 'AuthRetryableFetchError' ||
    error?.name === 'AuthUnknownError' || error?.name === 'LockAcquireTimeoutError' ||
    error instanceof TypeError || error?.status === 0 || error?.status === 429 || error?.status >= 500;
  async function session() {
    for (let attempt = 0; ; attempt++) {
      try {
        const result = await client.auth.getSession();
        if (result.error) throw result.error;
        return result.data.session;
      } catch (error) {
        if (attempt >= 2 || !transient(error)) throw error;
        await new Promise(resolve => setTimeout(resolve, 300 * (attempt + 1)));
      }
    }
  }

  const bootShell = document.getElementById('ps-boot');
  const gated = [...document.body.children].filter(el => el !== bootShell && el.tagName !== 'SCRIPT' && !el.inert);
  gated.forEach(el => {el.inert = true});
  let ready = false;
  try {
    const active = await session();
    if (!active) clearDashboardCache();
    else {
      try {
        const previous = JSON.parse(localStorage.getItem(cacheKey));
        if (previous && previous.owner !== active.user.id) clearDashboardCache();
      } catch { clearDashboardCache(); }
    }
    let signInNotice = '';
    if (authPage && hasCallback && !active) {
      signInNotice = callbackError === 'access_denied'
        ? 'Sign-in was canceled. Choose a sign-in method to try again.'
        : 'Sign-in could not be completed. Start a new sign-in attempt.';
      history.replaceState(null, '', authUrl);
    }
    if (authPage && active) return location.replace(afterLogin());
    if (!authPage && !active) {
      if (config.cleanRoutes) { const path = incoming.pathname.replace(/\/$/, ''); const next = page === 'profile-editor.html' ? '/home/editor' : routes.has(path) ? path : '/home'; try { sessionStorage.setItem(returnKey, next); } catch {} }
      return location.replace(loginUrl);
    }
    if (config.cleanRoutes && page === 'profile-editor.html' && location.pathname !== '/home/editor') {
      // Normalizing a trailing slash must preserve the requested editor mode.
      const mode = incoming.searchParams.get('publish') === '1' ? '?publish=1' :
        incoming.searchParams.get('preview') === '1' ? '?preview=1' : '';
      history.replaceState(null, '', '/home/editor' + mode);
    }
    const owner = active?.user.id;
    window.PaperStishCloud = {auth: client.auth, authUrl, signInNotice, afterLogin, owner, providers: active?.user.app_metadata?.providers || []};
    if (!authPage) {
      // A null INITIAL_SESSION is not an explicit logout. Re-check the SDK
      // after its callback has returned, without clearing valid credentials.
      let checkingSession = false;
      const leave = () => {
        departing = true;
        clearDashboardCache();
        document.body.inert = true;
        document.body.replaceChildren();
        location.replace(loginUrl);
      };
      const recheck = async () => {
        if (checkingSession) return;
        checkingSession = true;
        try {
          const current = await session();
          if (!current || current.user.id !== owner) leave();
        } catch {
          // A failed network refresh is not evidence of a revoked session.
          console.warn('Session refresh could not complete. Retry when connected.');
        } finally { checkingSession = false; }
      };
      client.auth.onAuthStateChange((event, current) => {
        if (event === 'SIGNED_OUT' || (current && current.user.id !== owner)) {
          leave();
        } else if (!current && event === 'INITIAL_SESSION') {
          setTimeout(recheck, 0);
        }
      });
      // BFCache restores the page and SDK; avoid a forced reload on every back navigation.
      window.addEventListener('pageshow', event => { if (event.persisted) void recheck(); });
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
        if (response.status === 422) {
          const problem = await response.json().catch(() => ({}));
          const messages = ['This username is already taken.', 'Invalid or reserved username.', 'Username fields do not match.', 'Choose and save a username first.', 'Published page is too large or invalid.'];
          throw Object.assign(new Error(messages.includes(problem.message) ? problem.message : 'The profile could not be saved. Check your details.'), {status: 422});
        }
        if (response.status === 409) throw Object.assign(new Error('Another session saved again. Your edits are still open. Save to review the latest changes.'), {status: 409});
        if (response.status === 410) throw Object.assign(new Error('A draft file needs to be uploaded again. Please retry.'), {status: 410});
        throw Object.assign(new Error('The cloud draft request failed (' + response.status + '). Please retry.'), {status: response.status});
      }
      const body = await response.text();
      return body ? JSON.parse(body) : null;
    }

    const rpc = (name, args = {}) => request('rpc/' + name, {method: 'POST', body: JSON.stringify(args)});
    // The active profile is tab-local and account-scoped. Every write captures the
    // selected ID at boot, so another tab cannot silently redirect a pending save.
    const profileKey = 'paperstish-active-profile:' + config.url + ':' + owner;
    let profileId = null;
    if (!authPage) {
      const saved = sessionStorage.getItem(profileKey);
      if (saved && /^[0-9a-f-]{36}$/i.test(saved)) {
        const rows = await request('additional_profile_drafts?select=profile_id&profile_id=eq.' + encodeURIComponent(saved));
        if (rows.length === 1) profileId = saved;
        else sessionStorage.removeItem(profileKey);
      }
      const selectProfile = async id => {
        if (id !== null) {
          if (!/^[0-9a-f-]{36}$/i.test(id)) throw new Error('Invalid profile.');
          const rows = await request('additional_profile_drafts?select=profile_id&profile_id=eq.' + encodeURIComponent(id));
          if (rows.length !== 1) throw new Error('Profile unavailable. Refresh your profiles.');
          sessionStorage.setItem(profileKey, id);
        } else sessionStorage.removeItem(profileKey);
        location.replace(homeUrl);
      };
      PaperStishCloud.profileId = profileId;
      PaperStishCloud.analytics = days => request('rpc/analytics_summary', {
        method:'POST',body:JSON.stringify({p_profile_id:profileId,p_days:days}),signal:AbortSignal.timeout(15000)
      });
      // Public publication is a separate explicit action. The RPC validates the
      // current saved revision and username against the authenticated owner.
      PaperStishCloud.publication = {
        status: () => rpc('publication_status', {p_profile_id: profileId}),
        publish: (revision,snapshot) => rpc('publish_profile', {p_profile_id:profileId,p_expected_revision:revision,p_snapshot:snapshot}),
        unpublish: () => rpc('unpublish_profile', {p_profile_id:profileId})
      };

      PaperStishCloud.profiles = {
        list: async () => {
          const [original, additional] = await Promise.all([
            request('profile_drafts?select=revision,name:document->dashboard->>name,username:document->dashboard->>username,avatar:document->dashboard->>avatar&owner_id=eq.' + encodeURIComponent(owner)),
            request('additional_profile_drafts?select=profile_id,revision,label,name:document->dashboard->>name,username:document->dashboard->>username,avatar:document->dashboard->>avatar&order=created_at.asc')
          ]);
          return [{profile_id: null, revision: original[0]?.revision ?? 0, name: original[0]?.name || 'My page', username: original[0]?.username || '', avatar: original[0]?.avatar || ''}, ...additional];
        },
        create: async (id, name, username) => {
          const dashboard = {...PaperStishProject.defaults('dashboard'), name, username};
          const editor = PaperStishProject.defaults('editor');
          editor.name = name; editor.set = {...editor.set, slug: username};
          const created = await rpc('create_additional_profile', {
            p_profile_id: id, p_label: name, p_document: {schema: 1, dashboard, editor}
          });
          if (created !== id) throw new Error('Unexpected profile creation response.');
          return created;
        },
        rename: (id, label) => rpc('rename_additional_profile', {p_profile_id:id,p_label:label}),
        duplicate: async (source, id, label) => {
          const result = await rpc('duplicate_profile_draft', {p_source_id:source,p_new_id:id,p_label:label});
          if (result !== id) throw new Error('Unexpected duplicate response.');
          return result;
        },
        remove: (id, revision) => rpc('delete_additional_profile', {p_profile_id:id,p_expected_revision:revision}),
        usernameAvailable: name => rpc('username_available', {p_name:name}),
        select: selectProfile
      };
    }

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
        await Promise.all([loadScript('assets/js/draft-assets.js'), loadScript('assets/js/draft-conflicts.js'), loadScript('assets/js/draft-storage-transport.js')]);
        const draftTransport = createPaperStishDraftTransport(owner,authorizedFetch);
        const makeAssets = () => createPaperStishDraftAssets(draftTransport.request, name => rpc('draft_asset_upload_name', {p_base: name}));
        let assets = makeAssets();
        async function readLatest(reader = assets) {
          const rows = await request(profileId
            ? 'additional_profile_drafts?select=document,revision&profile_id=eq.' + encodeURIComponent(profileId)
            : 'profile_drafts?select=document,revision&owner_id=eq.' + encodeURIComponent(owner));
          if (!Array.isArray(rows) || rows.length > 1) throw new Error('Unexpected cloud draft response.');
          if (!rows.length) return null;
          const row = rows[0];
          if (row.document?.schema !== 1 || !row.document.editor || !row.document.dashboard ||
              !Number.isSafeInteger(row.revision) || row.revision < 1) throw new Error('Unsupported cloud draft.');
          return {revision: row.revision, document: await reader.unpack(row.document)};
        }
        async function write(revision, document) {
          async function persist() {
            const packed = await assets.pack(document);
            return profileId
              ? rpc('save_additional_profile', {p_profile_id: profileId, p_expected_revision: revision, p_document: packed})
              : rpc('save_profile_draft', {p_expected_revision: revision, p_document: packed});
          }
          try { return await persist(); }
          catch (error) {
            if (error.status !== 410) throw error;
            assets.clearCache();
            return persist();
          }
        }
        let writeGeneration = 0, writing = false, refreshPending = false, lastRefresh = 0;
        let onboarding = false;
        const writer = async (revision, draft, base) => {
          writeGeneration++; writing = true;
          document.body.inert = true;
          try {
            try {
              const next = await write(revision, draft);
              if (dashboardPage) saveDashboardCache(owner, profileId, {revision: next, document: draft});
              else clearDashboardCache();
              void cleanUnusedFiles();
              return next;
            }
            catch (error) {
              // First setup can only insert. Never merge it into work saved in another tab.
              if (error.status !== 409 || onboarding) throw error;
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
              if (dashboardPage) saveDashboardCache(owner, profileId, {revision: next, document: merged});
              else clearDashboardCache();
              void cleanUnusedFiles();
              return {revision: next, document: merged};
            }
          } finally { writing = false; document.body.inert = false; }
        };
        const cached = dashboardPage ? readDashboardCache(owner, profileId) : undefined;
        // A cached absence is not proof there is no draft on another device.
        const initial = cached ?? await readLatest();
        PaperStishProject.connect(initial, writer);
        if (dashboardPage && config.cleanRoutes && !profileId && !initial &&
            incoming.pathname.replace(/\/$/, '') === '/home') {
          const skipKey = 'paperstish-setup-skip:' + config.url + ':' + owner;
          if (!sessionStorage.getItem(skipKey)) {
            // A creator may have additional profiles without ever saving the primary one.
            const other = await request('additional_profile_drafts?select=profile_id&limit=1');
            if (Array.isArray(other) && other.length === 0) {
              await loadScript('assets/js/onboarding.js');
              if (departing) return;
              onboarding = true;
              await PaperStishOnboarding.mount({
                project: PaperStishProject,
                departing: () => departing,
                available: PaperStishCloud.profiles.usernameAvailable,
                skip() {
                  sessionStorage.setItem(skipKey, '1');
                  location.replace(homeUrl);
                }
              });
              ready = true;
              return;
            }
          }
        }
        if (dashboardPage) {
          if (cached == null) saveDashboardCache(owner, profileId, initial);
          const refreshDashboard = async (force = false) => {
            if (departing || refreshPending || writing || (!force && Date.now() - lastRefresh < 30000)) return;
            refreshPending = true; lastRefresh = Date.now();
            const generation = writeGeneration;
            try {
              const reader = makeAssets();
              const latest = await readLatest(reader);
              if (departing || generation !== writeGeneration || writing) return;
              saveDashboardCache(owner, profileId, latest);
              window.PaperStishCloud.acceptDashboardRefresh?.(latest, () => { assets = reader; PaperStishProject.connect(latest, writer); });
              window.PaperStishCloud.dashboardConnection?.(true);
            } catch (error) {
              if (departing) return;
              if (error.status === 401 || error.status === 403) {
                departing = true;
                clearDashboardCache();
                document.body.inert = true;
                document.body.replaceChildren();
                location.replace(loginUrl);
                return;
              }
              window.PaperStishCloud.dashboardConnection?.(false);
            } finally { refreshPending = false; }
          };
          PaperStishCloud.refreshDashboard = refreshDashboard;
          PaperStishCloud.cachedDashboard = cached != null;
        }
        void cleanUnusedFiles();
      }
    }
    ready = true;
    if (dashboardPage) {
      // Render first; only then revalidate the saved snapshot without hiding the page.
      const refresh = () => { if (ready && !document.hidden) void PaperStishCloud.refreshDashboard?.(); };
      window.addEventListener('online', () => { void PaperStishCloud.refreshDashboard?.(true); });
      window.addEventListener('pageshow', event => { if (event.persisted) refresh(); });
      document.addEventListener('visibilitychange', refresh);
      if (PaperStishCloud.cachedDashboard) setTimeout(() => { void PaperStishCloud.refreshDashboard?.(true); }, 0);
    }
  } catch (error) {
    if (bootShell && window.psBootError) { window.psBootError(); return; }
    const note = document.createElement('p');
    note.textContent = transient(error) ? 'Could not reconnect to your account. Check your connection and retry. Your session has not been cleared by PaperStish.' : (error.message || 'Could not open your account.');
    const retry = document.createElement('button');
    retry.textContent = 'Retry';
    retry.onclick = () => location.reload();
    document.body.replaceChildren(note, retry);
  } finally {
    if (ready) {
      gated.forEach(el => {el.inert = false});
      bootShell?.remove();
      document.body.removeAttribute('data-ps-loading');
    } else if (!bootShell) { gated.forEach(el => {el.inert = false}); }
  }
})(document.currentScript);
