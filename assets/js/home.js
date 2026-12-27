// Home reads the current profile. Only the editor may publish a saved revision.
globalThis.PaperStishHome = (() => {
  'use strict';
  const handle = name => typeof name === 'string' && /^[a-z0-9_-]{3,30}$/.test(name);
  const count = n => Number.isSafeInteger(n) && n >= 0;
  const format = n => count(n) ? n.toLocaleString() : '—';

  function publication(current, revision, username, dirty) {
    if (current === null) {
      if (!revision) return {kind:'empty', label:'No saved page'};
      return {kind:'private', label:'Private draft',
        action:handle(username) ? 'Review & publish' : ''};
    }
    if (!handle(current?.username) || !count(current.revision) || current.revision === 0) {
      throw Error('Invalid publication status');
    }
    const newer = revision > current.revision || dirty;
    const behind = revision < current.revision;
    return {
      kind:'live', username:current.username,
      label:behind ? 'Live · Refresh draft' : newer ? 'Live · Unpublished edits' : 'Live',
      action:newer && !behind ? 'Review updates' : 'Manage live page'
    };
  }

  function mount(root, {cloud, project, clean, dirty, notify}) {
    const el = id => root.querySelector('#home' + id);
    const link = el('Live'), copy = el('Copy'), publish = el('Publish');
    const metrics = root.querySelectorAll('[data-metric]');
    const visible = () => !document.hidden && !root.classList.contains('hidden');
    const hosted = Boolean(clean && cloud?.publication);
    let revision, username, edited, current, statusRequest = 0, statsRequest = 0, tipTimer;
    let status = 'pending', stats;
    const editor = clean ? '/home/editor' : 'profile-editor.html';
    function openEditor(preview) {
      if (dirty()) {
        notify('Save or cancel your changes in My Page first.');
        return;
      }
      location.href = editor + (preview ? '?preview=1' : '');
    }
    el('Edit').onclick = () => openEditor(false);
    el('Preview').onclick = () => openEditor(true);
    el('Retry').onclick = checkStatus;
    el('Cover').onerror = () => { el('Cover').hidden = true; };
    function feedback(text) {
      clearTimeout(tipTimer);
      el('Feedback').textContent = text;
      if (text) tipTimer = setTimeout(() => feedback(''), 3200);
    }
    copy.onclick = async () => {
      if (link.hidden || !link.href) return;
      const url = link.href;
      try {
        await navigator.clipboard.writeText(url);
        if (link.href === url) feedback('Public link copied');
      } catch {
        if (link.href !== url) return;
        const range = document.createRange();
        range.selectNodeContents(link);
        const selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
        feedback('Select and copy the public link');
      }
    };

    function paint(info) {
      const live = info.kind === 'live';
      root.dataset.status = info.kind;
      el('Status').textContent = info.label;
      el('Retry').hidden = info.kind !== 'unknown';
      el('Address').hidden = live;
      el('Address').textContent = handle(username) ? '@' + username : revision ? 'Choose a username in the editor' : 'Start with a name and a link';
      link.hidden = copy.hidden = !live;
      if (live) {
        link.href = location.origin + '/' + info.username;
        link.textContent = location.host + '/' + info.username;
        link.setAttribute('aria-label', 'Open live page at ' + link.textContent + ' in a new tab');
      } else {
        link.removeAttribute('href');
        link.textContent = '';
        feedback('');
      }
      publish.hidden = !info.action;
      publish.textContent = info.action || '';
      showNote();
    }

    function displayStatus() {
      if (!hosted) return paint({kind:'local', label:cloud ? 'Cloud draft' : 'Local draft'});
      if (status === 'pending') return paint({kind:'pending', label:'Checking status…'});
      if (status === 'error') return paint({kind:'unknown', label:'Status unavailable'});
      paint(publication(current, revision, username, edited));
    }

    async function checkStatus() {
      const request = ++statusRequest;
      status = 'pending';
      displayStatus();
      if (!hosted) return;
      let timeout;
      try {
        const result = await Promise.race([cloud.publication.status(), new Promise((_, reject) => {
          timeout = setTimeout(() => reject(Error('Status timed out')), 12000);
        })]);
        if (request !== statusRequest) return;
        current = result;
        status = 'ready';
        displayStatus();
      } catch {
        if (request !== statusRequest) return;
        status = 'error';
        displayStatus();
      } finally { clearTimeout(timeout); }
    }

    function showNote() {
      const note = el('StatsNote');
      if (!cloud?.analytics) note.textContent = 'Analytics are available when you sign in.';
      else if (stats === null) note.textContent = 'Couldn’t load these totals. Open Analytics to retry.';
      else if (stats?.views === 0 && stats.clicks === 0 && ['private','empty'].includes(root.dataset.status))
        note.textContent = 'Publish your page to start tracking visits.';
      else note.textContent = '';
    }

    function setStats(data) {
      ++statsRequest;
      stats = count(data?.views) && count(data?.clicks) ? data : null;
      for (const metric of metrics) {
        const key = metric.dataset.metric;
        metric.textContent = format(stats?.[key]);
        const series = Array.isArray(stats?.daily) ? stats.daily.map(row => row?.[key]) : null;
        if (!count(stats?.[key]) || !Array.isArray(series) || series.length !== 7 || !series.every(count) || !Math.max(...series)) continue;
        const peak = Math.max(...series);
        const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
        svg.setAttribute('aria-hidden','true');
        svg.setAttribute('viewBox','0 0 76 28');
        const line = document.createElementNS(svg.namespaceURI,'polyline');
        line.setAttribute('points',series.map((v,i) => (2+12*i)+','+(26-24*v/peak)).join(' '));
        svg.append(line);
        metric.append(svg);
      }
      showNote();
    }

    async function refresh() {
      if (!visible()) return;
      const check = checkStatus();
      const request = ++statsRequest;
      if (cloud?.analytics) {
        try {
          const data = await cloud.analytics(7);
          if (statsRequest === request) setStats(data);
        } catch {
          if (statsRequest === request) setStats(null);
        }
      }
      await check;
    }

    function update(state, nextRevision, hasEdits) {
      const changed = revision !== undefined && revision !== nextRevision;
      revision = nextRevision;
      username = state.username;
      edited = hasEdits;
      el('Name').textContent = state.name || (revision ? 'My page' : 'Your first page');
      el('EditText').textContent = revision ? 'Edit page' : 'Create page';
      el('Preview').hidden = !revision;
      const cover = el('Cover');
      const color = state.editorWall?.a;
      root.style.setProperty('--hd-color', /^#[0-9a-f]{6}$/i.test(color) ? color : '#372438');
      const photo = state.avatar || state.editorWall?.img;
      if (photo) {
        const src = project.heroPortrait(photo) || project.avatar(photo);
        if (cover.src !== src) cover.src = src;
      } else cover.removeAttribute('src');
      cover.hidden = !photo;
      const links = Array.isArray(state.links) ? state.links.filter(x => x.on) : [];
      el('Links').textContent = links[0]?.title || (state.links?.length ? 'Manage links' : 'Add your first link');
      const products = state.shop?.products?.length || 0;
      el('Products').textContent = products ? format(products) + (products === 1 ? ' product' : ' products') : 'Add a product';
      if (changed && visible()) void checkStatus();
      else displayStatus();
    }

    window.addEventListener('pageshow', e => { if (e.persisted) void refresh(); });
    window.addEventListener('online', refresh);
    document.addEventListener('visibilitychange', refresh);
    return {update, refresh, setStats};
  }
  return {mount, publication};
})();
