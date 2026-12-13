// The dashboard owns the catalog. Only visible listings enter the published snapshot.
globalThis.PaperStishShop = (() => {
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c =>
    ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const currencies = ['USD','INR','EUR','GBP','CAD','AUD','NZD','SGD','AED','BRL','MXN','PHP','ZAR','JPY'];
  const photos = item => (item.photos || []).filter(p => /^data:image\/(png|jpeg|webp|gif);base64,[a-z0-9+/=]+$/i.test(p?.src)).slice(0,6);
  function destination(raw) {
    try {
      const url = new URL(raw);
      if (url.protocol === 'https:' && !url.username && !url.password && url.href.length <= 2048) return url;
    } catch {}
    return null;
  }
  function price(item) {
    if (item.price === 0) return 'Free';
    return new Intl.NumberFormat('en', {style:'currency', currency:item.currency}).format(item.price);
  }
  function valid(item) {
    return item && !item.hidden && item.title?.trim() &&
      ((item.kind==='digital' && !item.url) || destination(item.url)) &&
      ['digital','external'].includes(item.kind) && currencies.includes(item.currency) &&
      Number.isFinite(item.price) && item.price >= 0 && photos(item).length;
  }
  function badge(item) {
    return esc(item.badge || (item.kind==='digital'?'Digital':'External'));
  }
  function card(item,id,coverIndex) {
    const url = destination(item.url), digital = item.kind === 'digital';
    const images = photos(item), title = esc(item.title), money = price(item);
    const kind = badge(item);
    const was = item.original>item.price ? ` <span class="ps-was">${price({...item,price:item.original})}</span>` : '';
    const extra = digital ? `${item.fileInfo?`<p>${esc(item.fileInfo)}</p>`:''}${item.inside?`<b>${esc(item.insideHeading || 'What’s inside')}</b><ul>${item.inside.split('\n').filter(line=>line.trim()).map(line=>`<li>${esc(line)}</li>`).join('')}</ul>`:''}` : esc(item.brand);
    const action = esc(digital ? item.digitalCta || (item.price ? 'Buy now' : 'Get download') : item.cta || 'Shop now');
    const label = esc(item.cardLabel || (digital ? 'View details' : 'View product'));
    // The cover is shared by both views so the public snapshot only embeds its bytes once.
    return `<article class="ps-item" style="--ps-cover:${coverIndex==null?`url('${images[0].src}')`:`var(--psc-photo-${coverIndex})`}">
      <button type="button" class="ps-item-open" popovertarget="${id}" aria-label="${label} · ${title}, ${money}">
        <span class="ps-cover"></span><span class="ps-kind">${kind}</span>
        <strong>${title}</strong><span class="ps-price">${money}${was}</span>
        <span class="ps-buy">${label}</span>
      </button>
      <section id="${id}" popover="auto" role="dialog" aria-label="${title}" class="ps-item-sheet">
        <div class="ps-grip"><button type="button" popovertarget="${id}" aria-label="Close product">×</button></div>
        <div class="ps-gallery" role="group" aria-label="Product photos">
          ${images.map((p,i)=>`<div role="img" aria-label="${title}, photo ${i+1} of ${images.length}"${i ? ` style="background-image:url('${p.src}')"` : ''}>${images.length>1?`<span>${i+1} / ${images.length}</span>`:''}</div>`).join('')}
        </div>
        <div class="ps-copy"><span class="ps-kind">${kind}</span><h3>${title}</h3><strong>${money}${was}</strong>
        ${item.description?`<p>${esc(item.description)}</p>`:''}${extra}</div>
        ${url?`<div class="ps-checkout"><a href="${esc(url.href)}" rel="noopener noreferrer nofollow ugc" target="_blank" aria-label="${action} · ${title}">${action} ↗</a>
          <small>Opens ${esc(url.hostname)}</small></div>` : ''}
      </section></article>`;
  }
  function colors(raw) {
    if (!/^#[0-9a-f]{6}$/i.test(raw)) return '';
    const [r,g,b] = raw.slice(1).match(/../g).map(hex=>{
      const n = parseInt(hex,16)/255;
      return n<=.04045 ? n/12.92 : ((n+.055)/1.055)**2.4;
    });
    return '--ps-fill:'+raw+';--ps-ink:'+(.2126*r+.7152*g+.0722*b>.179?'#000':'#fff');
  }
  function previewText(raw={}, accent, text) {
    const c=(x,f)=>/^#[0-9a-f]{6}$/i.test(x||'')?x:f;
    const bg=c(raw.bg,c(accent,'#d5aa97'));
    const contrast=colors(bg).includes('--ps-ink:#000')?'#000000':'#ffffff';
    return c(raw.tx,raw.mode==='outline'||raw.mode==='glass'?c(text,contrast):contrast);
  }
  function previewStyle(raw={}, accent, text) {
    const c=(x,f)=>/^#[0-9a-f]{6}$/i.test(x||'')?x:f;
    const num=(x,min,max,f)=>typeof x==='number'&&Number.isFinite(x)?Math.max(min,Math.min(max,x)):f;
    const mode=['solid','glass','outline'].includes(raw.mode)?raw.mode:'solid';
    const bg=c(raw.bg,c(accent,'#d5aa97')), fg=previewText(raw,accent,text);
    const bw=num(raw.bw,0,8,mode==='outline'?1:0), sh=num(raw.sh,0,40,0);
    const align=['left','center','right'].includes(raw.ja)?raw.ja:'center';
    const effect=['pulse','shake','glow'].includes(raw.fx)?raw.fx:'none';
    return {effect,style:`--psc-bg:${mode==='outline'?'transparent':mode==='glass'?bg+'59':bg};--psc-text:${fg};--psc-radius:${num(raw.rad,0,48,24)}px;--psc-border:${bw}px;--psc-border-color:${c(raw.bc,bg)};--psc-shadow:0 ${Math.round(sh/3)}px ${sh}px ${sh?c(raw.shc,'#000000')+'55':'transparent'};--psc-width:${num(raw.w,40,100,100)}%;--psc-opacity:${num(raw.op,20,100,100)/100};--psc-align:${align==='left'?'flex-start':align==='right'?'flex-end':'center'}`};
  }
  function profile(shop,links,scope,hasLinks,accent,design={},text) {
    if (shop?.enabled === false) return links;
    const products = (shop?.products || []).filter(valid);
    if (!products.length) return links;
    // Old product-grid settings never affect the fixed catalogue.
    const d=design?.preview||{}, styled=previewStyle(d,accent,text);
    const about = shop.about?.trim();
    const active = ['Links','Shop','Catalog',...(about?['About']:[])].includes(design.active)?design.active:(shop.first||!hasLinks?'Shop':'Links');
    const views = ['Links','Shop',...(about?['About']:[])];
    const target=scope+'-view-Catalog';
    const cover=products.slice(0,3);
    const title=typeof d.title==='string'?d.title.trim().slice(0,100):'Shop our work';
    const showcase=`<div class="ps-showcase-wrap"><label class="ps-showcase ps-showcase-${styled.effect}" data-open="shop-card" for="${target}" style="${styled.style}" aria-label="${esc(title||'Open shop')}, ${products.length} ${products.length===1?'product':'products'}"><input class="ps-catalog-radio" type="radio" id="${target}" name="${scope}" ${active==='Catalog'?'checked':''}><span class="ps-showcase-photos" style="--psc-columns:${cover.length}">${cover.map((p,i)=>`<span class="ps-showcase-photo" style="background-image:var(--psc-photo-${i})" role="img" aria-label="${esc(p.title)}"></span>`).join('')}</span>${title?`<strong>${esc(title)}</strong>`:''}<small>${products.length} ${products.length===1?'Product':'Products'}</small></label></div>`;
    const storeStyle=colors(accent)+';'+cover.map((p,i)=>`--psc-photo-${i}:url('${photos(p)[0].src}')`).join(';');
    return `<div class="ps-store" style="${storeStyle}">
      <div class="ps-tabs" role="radiogroup" aria-label="Profile sections">${views.map(name=>
        `<label class="ps-view-${name}"><input type="radio" id="${scope}-view-${name}" name="${scope}" ${active===name?'checked':''}><span>${name==='Links'?'Home':name}</span></label>`).join('')}</div>
      <div class="ps-links">${hasLinks?links:'<p class="ps-home-empty">No links yet</p>'}</div>
      <div class="ps-shop-preview">${showcase}</div>
      <div class="ps-catalog ps-catalog-expanded"><div class="ps-count"><label class="ps-catalog-back" for="${scope}-view-Shop">‹ Shop</label><small>${products.length} product${products.length===1?'':'s'}</small></div>
      <div class="ps-products">${products.map((item,i)=>card(item,scope+'-item-'+i,i<3?i:null)).join('')}</div></div>
      ${about?`<div class="ps-about">${esc(about)}</div>`:''}
    </div>`;
  }

  function row(item,i,count) {
    const title=esc(item.title);
    return `<article class="ps-row" data-index="${i}">
      <div class="ps-row-main">
        <button type="button" data-shop-op="edit" aria-label="Edit ${title}">
          <img src="${esc(photos(item)[0]?.src)}" alt="">
          <span class="ps-product-name"><b>${title}</b><span>${price(item)} <span class="ps-product-type">· ${item.kind==='digital'?'Digital product':'External product'}</span></span></span>
        </button>
        <button type="button" data-shop-op="toggle" class="ps-toggle" role="switch" aria-label="Show ${title}" aria-checked="${!item.hidden}"></button>
      </div>
      <div class="ps-row-tools">
        <button type="button" data-shop-op="edit"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 5 4 4M4 20l4.5-1 12-12-3.5-3.5-12 12L4 20Z"/></svg>Edit</button>
        <button type="button" data-shop-op="duplicate"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></svg>Duplicate</button>
        <span></span>
        ${i ? `<button type="button" data-shop-op="up" aria-label="Move ${title} up">↑</button>`:''}
        ${i<count-1 ? `<button type="button" data-shop-op="down" aria-label="Move ${title} down">↓</button>`:''}
      </div>
    </article>`;
  }
  function manager(shop = {}) {
    const items = shop.products || [];
    return `<div class="ps-manager">
      <div class="ps-shop-status"><div><b>Activate Shop</b><small data-shop-status>${shop.enabled===false?'Off · Hidden from visitors':'Active · Visible after publishing'}</small></div><button type="button" data-shop-op="visibility" class="ps-toggle" role="switch" aria-label="Activate Shop" aria-checked="${shop.enabled!==false}"></button></div>
      <button type="button" class="ps-add-product" data-shop-op="add"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg> Add product</button>
      <div class="ps-list-header"><strong class="ps-list-title">Your products (${items.length})</strong></div>
      ${items.length?'':`<div class="ps-empty"><svg width="42" height="42" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16l1 14H3L4 7Z"/><path d="M8 8V6a4 4 0 0 1 8 0v2"/></svg><h3>No products yet</h3><p>Add your first product to get started.</p></div>`}
      ${items.map((item,i)=>row(item,i,items.length)).join('')}
      <details class="ps-shop-options"><summary>Shop preferences</summary>
        <label class="ps-first"><span>Show Shop first</span><input type="checkbox" ${shop.first?'checked':''}></label>
        <label>About <small>Optional</small><textarea rows="3" maxlength="1200" placeholder="Tell visitors about your work">${esc(shop.about)}</textarea></label>
      </details>
    </div>`;
  }
  function bind(panel,draft,render) {
    const root = panel.querySelector('.ps-manager');
    const shop = draft.shop || {products:[]};
    if (!Array.isArray(shop.products)) shop.products=[];
    const changed = index => {
      draft.shop = shop;
      render();
      if (Number.isInteger(index)) {
        const target = panel.querySelector(`.ps-row[data-index="${index}"]`);
        target?.scrollIntoView({block:'nearest'});
        target?.querySelector('button')?.focus({preventScroll:true});
      }
    };
    root.querySelector('textarea').oninput = e => { shop.about=e.target.value; draft.shop=shop };
    root.querySelector('input').onchange = e => { shop.first=e.target.checked; draft.shop=shop };
    root.onclick = e => {
      const button=e.target.closest('[data-shop-op]');
      if (!button) return;
      const op=button.dataset.shopOp;
      if (op==='visibility') {
        shop.enabled=shop.enabled===false;
        draft.shop=shop;
        button.setAttribute('aria-checked',String(shop.enabled));
        root.querySelector('[data-shop-status]').textContent=shop.enabled?'Active · Visible after publishing':'Off · Hidden from visitors';
        return;
      }
      const items = shop.products;
      const index = Number(button.closest('.ps-row')?.dataset.index);
      if (op === 'add' || op === 'edit') return edit(items,index,changed);
      const product = items[index];
      if (!product) return;
      if (op==='toggle') {
        product.hidden=!product.hidden;
        draft.shop=shop;
        button.setAttribute('aria-checked',String(!product.hidden));
        return;
      }
      if (op==='duplicate') {
        const copy=structuredClone(product);
        copy.id=crypto.randomUUID();
        // A new digital listing must never sell another product by mistake.
        if (copy.kind==='digital') {
          delete copy.url;
          delete copy.dodoProductId;
          delete copy.digitalCta;
        }
        copy.title=copy.title.slice(0,93)+' (Copy)';
        copy.hidden=true;
        items.splice(index+1,0,copy);
        return changed(index+1);
      }
      const next = index + (op==='up'?-1:1);
      if (!items[next]) return;
      [items[index],items[next]] = [items[next],items[index]];
      changed(next);
    };
  }
  function edit(items,index,render) {
    const current = items[index], item = current || {kind:'digital',currency:items[0]?.currency||'USD'};
    // Keep a working destination on the original listing only, never on type changes.
    const existingLink = current?.kind==='digital' ? destination(current.url) : null;
    const gallery = photos(item);
    const dialog = document.createElement('dialog');
    dialog.className = 'ps-product-editor';
    dialog.setAttribute('aria-labelledby','ps-product-heading');
    dialog.innerHTML = `<form>
      <div class="ps-manager-head"><button type="button" aria-label="Cancel" class="ps-dismiss"><svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg></button>
        <h2 id="ps-product-heading">${current?'Edit product':'Add to Shop'}</h2>
        ${current?'<button type="button" class="ps-delete">Delete</button>':''}</div>
      <div class="ps-sheet-body">
      <div class="ps-type" role="group" aria-label="Product type">
        <label><input type="radio" name="kind" value="digital" ${item.kind==='digital'?'checked':''}><span>Digital Product</span></label>
        <label><input type="radio" name="kind" value="external" ${item.kind==='external'?'checked':''}><span>External Link</span></label>
      </div>
      <div class="ps-form-block">
        <div class="ps-photo-title"><b>Product photos</b><small></small></div>
        <div class="ps-photo-line"><label class="ps-upload"><span>＋</span>Upload<input type="file" multiple accept="image/jpeg,image/png,image/webp,image/gif"></label><div class="ps-images"></div></div>
        <div class="ps-import"><input type="text" inputmode="url" aria-label="Image URL" placeholder="Or paste image URL (https://...)"><button type="button">Add</button></div>
      </div>
      <div class="ps-form-block">
        <label>Product title<input name="title" maxlength="100" required value="${esc(item.title)}" placeholder="e.g. Oversized Graphic T-Shirt or UI Kit"></label>
        <div class="ps-money">
          <label>Currency<select name="currency">${currencies.map(c=>`<option value="${c}" ${c===item.currency?'selected':''}>${c} (${new Intl.NumberFormat('en',{style:'currency',currency:c}).formatToParts(1).find(part=>part.type==='currency').value})</option>`).join('')}</select></label>
          <label>Price<input type="number" inputmode="decimal" name="price" required min="0" max="999999999" step="0.01" value="${esc(item.price)}" placeholder="19.00"></label>
          <label>Original<input type="number" name="original" inputmode="decimal" min="0" max="999999999" step="0.01" value="${esc(item.original)}" placeholder="Optional"></label>
        </div>
        <label>Custom badge label<input name="badge" maxlength="24" value="${esc(item.badge)}" placeholder="Digital, External, Bestseller, Limited..."></label>
        <label>Description<textarea rows="2" name="description" maxlength="2000" placeholder="Add product details, sizing, or what's included...">${esc(item.description)}</textarea></label>
        <div class="ps-brand-row">
          <label>Card button<input name="cardLabel" maxlength="32" value="${esc(item.cardLabel)}"></label>
          <label>Product button<input name="cta" maxlength="32" value="${esc(item.kind==='digital'?item.digitalCta:item.cta)}"></label>
        </div>
      </div>
      <fieldset class="ps-form-block ps-digital-fields">
        <div class="ps-photo-title">
          <b>File details</b>
          <label class="ps-file-pick">Read from file<input name="digitalFile" type="file" aria-describedby="ps-file-note"></label>
        </div>
        <input name="fileInfo" aria-label="File details" maxlength="300" placeholder="PDF (32 MB)" value="${esc(item.fileInfo)}">
        <small id="ps-file-note" aria-live="polite">Only the format and size are saved. The file stays on your device.</small>
        <div class="ps-inclusions">
          <div class="ps-photo-title"><span>What's inside</span><button type="button" class="ps-add-item">+ Add item</button></div>
          <input name="insideHeading" aria-label="Included items heading" maxlength="60" placeholder="Section title (optional)" value="${esc(item.insideHeading)}">
          <div class="ps-inclusion-list"></div>
        </div>
      </fieldset>
      <fieldset class="ps-form-block ps-external-fields">
        <label>Product link URL<input required type="url" name="url" maxlength="2048" placeholder="https://yourstore.com/products/item" value="${esc(item.kind==='external'?item.url:'')}"></label>
        <label>Brand / Store<input name="brand" maxlength="60" value="${esc(item.brand)}" placeholder="Shopify, Amazon..."></label>
      </fieldset>
      <div class="ps-first ps-form-block">
        <div><b>Publish to Shop</b><small id="ps-visibility-note">Visible when you publish your profile</small></div>
        <button type="button" class="ps-toggle" role="switch" aria-label="Publish to Shop" aria-describedby="ps-visibility-note" aria-checked="${!item.hidden}"></button>
      </div>
      </div>
      <div class="ps-confirm"><div role="alert"></div><button type="submit">${current?'Save changes':'Add to Shop'}</button></div>
    </form>`;
    document.body.append(dialog);
    const form = dialog.querySelector('form'), fields = form.elements;
    const error = dialog.querySelector('[role=alert]'), upload = dialog.querySelector('.ps-upload input');
    const urlInput = dialog.querySelector('.ps-import input'), importButton=dialog.querySelector('.ps-import button');
    const showError = message => {error.textContent=message};
    const visibility=form.querySelector('[role=switch]');
    const isVisible=()=>visibility.getAttribute('aria-checked')==='true';
    function updateVisibility() {
      const listingOnly=fields.kind.value==='digital'&&!existingLink;
      dialog.querySelector('#ps-visibility-note').textContent=!isVisible()?'Hidden from your public profile':
        listingOnly?'Visitors can view this product. Purchasing and downloads are unavailable.':'Visible when you publish your profile';
    }
    visibility.onclick=()=>{
      visibility.setAttribute('aria-checked',String(!isVisible()));
      updateVisibility();
      showError('');
    };
    function buttonHints() {
      const digital=fields.kind.value==='digital';
      fields.cardLabel.placeholder=digital?'View details':'View product';
      fields.cta.placeholder=digital?(fields.price.valueAsNumber===0?'Get download':'Buy now'):'Shop now';
    }
    fields.price.oninput=buttonHints;
    let previousKind=item.kind;
    const labels={digital:item.digitalCta||'',external:item.cta||''};
    function updateType() {
      labels[previousKind]=fields.cta.value;
      previousKind=fields.kind.value;
      fields.cta.value=labels[previousKind];
      buttonHints();
      updateVisibility();
      const digital = fields.kind.value==='digital';
      fields.cta.disabled=fields.cta.parentElement.hidden=digital&&!existingLink;
      for (const [name,hide] of [['digital',!digital],['external',digital]]) {
        const group=form.querySelector('.ps-'+name+'-fields');
        group.hidden=group.disabled=hide;
      }
      showError('');
    }
    // The picker supplies listing metadata only. Do not expose a file
    // name, its contents, or an object URL in the public profile snapshot.
    fields.digitalFile.onchange=()=>{
      const file=fields.digitalFile.files[0];
      if (!file) return;
      const format=file.name.match(/\.([a-z0-9]{1,12})$/i)?.[1].toUpperCase() || 'File';
      const size=file.size>=1048576?(file.size/1048576).toFixed(1)+' MB':Math.max(1,Math.round(file.size/1024))+' KB';
      fields.fileInfo.value=format+' ('+size+')';
      dialog.querySelector('#ps-file-note').textContent='File details filled in. The file stays on your device.';
      fields.digitalFile.value='';
    };
    const list=form.querySelector('.ps-inclusion-list');
    function syncRows() {
      Array.from(list.children).forEach((row,i)=>{
        row.querySelector('input').setAttribute('aria-label','Included item '+(i+1));
        const remove=row.querySelector('button');
        remove.hidden=list.children.length===1;
        remove.setAttribute('aria-label','Remove item '+(i+1));
      });
    }
    function addRow(value) {
      const row=document.createElement('div');
      row.innerHTML='<input type="text" name="inside" maxlength="1200" placeholder="e.g. 40+ pages, PDF format"><button type="button">×</button>';
      const input=row.querySelector('input');
      input.value=value;
      row.querySelector('button').onclick=()=>{
        const next=row.nextElementSibling || row.previousElementSibling;
        row.remove();syncRows();next?.querySelector('input').focus();
      };
      list.append(row);
      return input;
    }
    (item.inside ? item.inside.split(/\r?\n/) : ['','']).forEach(addRow);
    syncRows();
    form.querySelector('.ps-add-item').onclick=()=>{
      const input=addRow('');syncRows();input.focus();input.scrollIntoView({block:'nearest'});
    };
    function draw() {
      const strip = dialog.querySelector('.ps-images');
      dialog.querySelector('.ps-photo-title small').textContent=gallery.length+(gallery.length===1?' photo':' photos');
      strip.innerHTML = gallery.map((p,i)=>`<div>
        <button type="button" class="ps-cover-pick" aria-label="Use photo ${i+1} as cover" aria-pressed="${!i}"><img src="${p.src}" alt="">${i?'':'<span>Cover</span>'}</button>
        <button type="button" class="ps-remove" aria-label="Remove photo ${i+1}">×</button>
        ${gallery.length>1?`<div class="ps-photo-order">
          <button type="button" data-move="-1" aria-label="Move photo ${i+1} earlier" ${i?'':'disabled'}>←</button>
          <button type="button" data-move="1" aria-label="Move photo ${i+1} later" ${i===gallery.length-1?'disabled':''}>→</button>
        </div>`:''}</div>`).join('');
      strip.querySelectorAll('.ps-remove').forEach((button,i)=>button.onclick=()=>{gallery.splice(i,1);draw()});
      strip.querySelectorAll('.ps-cover-pick').forEach((button,i)=>button.onclick=()=>{gallery.unshift(...gallery.splice(i,1));draw()});
      strip.querySelectorAll('.ps-photo-order').forEach((controls,i)=>{
        controls.onclick=e=>{
          const delta=Number(e.target.dataset.move);
          if(!delta||!gallery[i+delta])return;
          gallery.splice(i+delta,0,...gallery.splice(i,1));draw();
          strip.children[i+delta].querySelector('.ps-cover-pick').focus();
        };
      });
      upload.parentElement.hidden = urlInput.parentElement.hidden = gallery.length>=6;
    }
    form.querySelectorAll('[name=kind]').forEach(el=>el.onchange=updateType);
    async function addPhotos(files,remote) {
      error.textContent='';
      if (files.length+gallery.length>6) return showError('Choose up to six photos in total.');
      const submit = form.querySelector('[type=submit]');
      importButton.disabled=upload.disabled=submit.disabled=true;
      try {
        if (remote) {
          const url=destination(urlInput.value.trim());
          if (!url) throw Error('Enter an HTTPS image URL.');
          let response;
          try {response=await fetch(url.href,{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(15000)})}catch{}
          if (!response?.ok) throw Error('This image cannot be imported. Upload the photo instead.');
          if (Number(response.headers.get('Content-Length'))>10485760) throw Error('Choose a photo under 10 MB.');
          files=[await response.blob()];
        }
        const added=[];
        for (const file of files) {
          if (!/^image\/(jpeg|png|gif|webp)$/.test(file.type)||file.size>10485760)
            throw Error('Choose a JPEG, PNG, GIF or WebP under 10 MB.');
          const src = await new Promise((resolve,reject)=>{
            const reader=new FileReader();
            reader.onload=()=>resolve(reader.result);
            reader.onerror=()=>reject(Error('Could not read that photo.'));
            reader.readAsDataURL(file);
          });
          const image = new Image();
          image.src=src;
          await image.decode().catch(()=>{throw Error('Choose a valid image file.')});
          added.push({src});
        }
        gallery.push(...added);
        if (remote) urlInput.value="";
        draw();
      } catch (e) {showError(e.message)}
      finally {importButton.disabled=upload.disabled=submit.disabled=false}
    }
    upload.onchange=()=>{const files=Array.from(upload.files);upload.value='';addPhotos(files,false)};
    importButton.onclick=()=>addPhotos([],true);
    urlInput.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();importButton.click()}};
    form.onsubmit = e => {
      e.preventDefault();
      if (upload.disabled) return;
      const digital=fields.kind.value==='digital';
      const url=digital?existingLink:destination(fields.url.value.trim());
      const title=fields.title.value.trim();
      if (!title) return showError('Enter a product name.');
      if (!digital && !url) {
        fields.url.focus();
        return showError('Use a public HTTPS link without a username or password.');
      }
      if (!gallery.length) return showError('Choose a cover photo.');
      const original=fields.original.valueAsNumber;
      if (Number.isFinite(original) && original<=fields.price.valueAsNumber) return showError('Original price must be higher than the current price.');
      if (fields.currency.value==='JPY' && (!Number.isInteger(fields.price.valueAsNumber) || (Number.isFinite(original)&&!Number.isInteger(original)))) return showError('Enter a whole yen amount.');
      const inside=Array.from(list.querySelectorAll('input'),input=>input.value.trim()).filter(Boolean).join('\n');
      if (digital && inside.length>1200) return showError('Keep the included items under 1,200 characters in total.');
      const extra=digital
        ? {fileInfo:fields.fileInfo.value.trim(),inside,insideHeading:fields.insideHeading.value.trim(),
           ...(current?.kind==='digital'&&current.dodoProductId?{dodoProductId:current.dodoProductId}:{})}
        : {brand:fields.brand.value.trim()};
      const product={...extra,id:current?.id||crypto.randomUUID(),cardLabel:fields.cardLabel.value.trim(),
        ...(url?{url:url.href,[digital?'digitalCta':'cta']:fields.cta.value.trim()}:{}),
        badge:fields.badge.value.trim(),original:Number.isFinite(original)?original:null,title,kind:fields.kind.value,price:fields.price.valueAsNumber,currency:fields.currency.value,
        description:fields.description.value.trim(),hidden:!isVisible(),photos:gallery};
      if (current) items[index]=product; else items.push(product);
      dialog.close();
      render(current?index:items.length-1);
    };
    if (current) dialog.querySelector('.ps-delete').onclick=()=>{
      if (!confirm('Remove this product from your draft?')) return;
      items.splice(index,1);dialog.close();render();
    };
    dialog.querySelector('.ps-dismiss').onclick=()=>dialog.close();
    dialog.onclose=()=>dialog.remove();
    updateType();draw();dialog.showModal();
  }
  return {manager,bind,profile,previewText};
})();
