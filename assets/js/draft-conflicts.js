// Related fields travel together in both stored views, including link IDs and block positions.
globalThis.PaperStishConflicts = (() => {
  const groups = [
    {label: 'Name', dashboard: ['name'], editor: ['name']},
    {label: 'Bio', dashboard: ['bio'], editor: ['bio']},
    {label: 'Profile photo', dashboard: ['avatar'], editor: ['image']},
    {label: 'Page settings', dashboard: ['username','domain','domainMethod'], editor: ['set']},
    {label: 'Links and content', dashboard: ['links','content','socials'], editor: ['links','socials','blocks','tr','canvas','el']},
    {label: 'Shop', dashboard: ['shop']},
    {label: 'Stickers', editor: ['stickers','starredStickers']},
    {label: 'Design'}
  ];
  const views = ['dashboard', 'editor'];

  // Postgres JSONB can return object keys in a different order. Array order is meaningful.
  function equal(a, b) {
    if (a === b) return true;
    if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) return false;
    const keys = Object.keys(a);
    return keys.length === Object.keys(b).length && keys.every(k => Object.hasOwn(b, k) && equal(a[k], b[k]));
  }

  function split(doc) {
    const parts = groups.map(() => ({dashboard: Object.create(null), editor: Object.create(null)}));
    for (const view of views) {
      for (const [key, value] of Object.entries(doc[view])) {
        const index = groups.findIndex(group => group[view]?.includes(key));
        parts[index < 0 ? groups.length - 1 : index][view][key] = value;
      }
    }
    return parts;
  }

  async function reconcile(base, local, latest, choose) {
    const original = split(base), mine = split(local), saved = split(latest);
    const conflicts = [];
    const chosen = groups.map(({label}, i) => {
      if (equal(mine[i], original[i]) || equal(mine[i], saved[i])) return saved[i];
      if (equal(saved[i], original[i])) return mine[i];
      conflicts.push({index: i, label, mine: mine[i], saved: saved[i], base: original[i]});
      return null;
    });
    if (conflicts.length) {
      const answers = await choose(conflicts);
      for (const item of conflicts) {
        const answer = answers?.get(item.index);
        if (!['mine', 'saved'].includes(answer)) throw new Error('Your edits are still open. You can save again when ready.');
        chosen[item.index] = item[answer];
      }
    }
    const doc = {schema: 1};
    for (const view of views) doc[view] = Object.fromEntries(chosen.flatMap(part => Object.entries(part[view])));
    return doc;
  }

  function summary(item, version) {
    const {dashboard, editor} = item[version];
    if (item.label === 'Shop') return (dashboard.shop?.products || []).map(p=>p.title).join(' · ') || 'Empty shop';
    if (item.label === 'Name') return dashboard.name || '(empty)';
    if (item.label === 'Bio') return dashboard.bio || '(empty)';
    if (item.label === 'Page settings') return [dashboard.username, dashboard.domain, editor.set?.title].filter(Boolean).join(' · ') || 'Default settings';
    if (item.label === 'Links and content') {
      const links = dashboard.links || [];
      return [links.length + ' links', ...links.slice(0, 3).map(x => x.title || 'Untitled'), (editor.blocks || []).length + ' content blocks'].join(' · ');
    }
    const fields = [...new Set(views.flatMap(view =>
      [...new Set([...Object.keys(item.base[view]), ...Object.keys(item[version][view])])]
        .filter(key => !equal(item.base[view][key], item[version][view][key]))))];
    return fields.slice(0, 8).join(', ');
  }

  function review(conflicts) {
    const dialog = document.createElement('dialog');
    dialog.className = 'ps-conflict';
    dialog.setAttribute('aria-labelledby', 'ps-conflict-title');
    const form = document.createElement('form');
    form.method = 'dialog';
    function add(parent, tag, text) {
      const node = document.createElement(tag);
      node.textContent = text;
      parent.append(node);
      return node;
    }
    add(form, 'h2', 'Review changes').id = 'ps-conflict-title';
    add(form, 'p', 'Another session saved changes. Choose which version to keep for each part.');
    for (const item of conflicts) {
      const field = add(form, 'fieldset', '');
      add(field, 'legend', item.label);
      for (const [version, title] of [['mine','My edit'], ['saved','Saved version']]) {
        const label = add(field, 'label', '');
        const radio = document.createElement('input');
        radio.type = 'radio';
        radio.name = 'group-' + item.index;
        radio.value = version;
        radio.required = true;
        label.append(radio);
        const span = add(label, 'span', '');
        add(span, 'strong', title);
        const photo = item[version].dashboard.avatar;
        if (item.label === 'Profile photo' && /^data:image\/(png|jpeg|webp|gif);base64,/i.test(photo || '')) {
          const img = document.createElement('img');
          img.src = photo;
          img.alt = title + ' profile photo';
          span.append(img);
        } else add(span, 'small', item.label === 'Profile photo' ? (photo || 'No photo') : summary(item, version));
        if (['Page settings', 'Links and content', 'Stickers', 'Design'].includes(item.label)) {
          const details = add(field, 'details', '');
          add(details, 'summary', 'View ' + title.toLowerCase() + ' details');
          const values = {};
          for (const view of views) {
            const diff = Object.entries(item[version][view]).filter(([key, value]) => !equal(value, item.base[view][key]));
            if (diff.length) values[view] = Object.fromEntries(diff);
          }
          const readable = JSON.stringify(values, (_key, value) =>
            typeof value === 'string' && value.startsWith('data:') ? '(uploaded file)' : value, 2);
          add(details, 'pre', readable);
        }
      }
    }
    const actions = add(form, 'div', '');
    const cancel = add(actions, 'button', 'Keep editing');
    cancel.type = 'button';
    cancel.onclick = () => dialog.close();
    const save = add(actions, 'button', 'Apply choices');
    save.type = 'submit';
    save.value = 'apply';
    dialog.append(form);
    document.body.append(dialog);
    return new Promise(resolve => {
      dialog.addEventListener('close', () => {
        const selected = new FormData(form);
        const answers = dialog.returnValue === 'apply'
          ? new Map(conflicts.map(item => [item.index, selected.get('group-' + item.index)])) : null;
        dialog.remove();
        resolve(answers);
      }, {once: true});
      dialog.showModal();
    });
  }
  return {equal, reconcile, review};
})();
