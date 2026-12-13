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
    return item && !item.hidden && item.title?.trim() && destination(item.url) &&
      ['digital','external'].includes(item.kind) && currencies.includes(item.currency) &&
      Number.isFinite(item.price) && item.price >= 0 && photos(item).length;
  }
  function badge(item) {
    return esc(item.badge || (item.kind==='digital'?'Digital':'External'));
  }
  const visibleItems = shop => (shop?.products || []).filter(valid);
  // Keep product data in the catalog and rendering preferences in the editor.
  // Only known, bounded values may be embedded into a visitor's inline styles.
  function cardStyle(design,item) {
    const v={...design?.defaults,...design?.items?.[item.id]};
    const vars=[];
    const color=(key)=>typeof v[key]==='string' && /^#[a-f0-9]{6}$/i.test(v[key]);
    if (color('button')) vars.push(colors(v.button));
    for (const k of ['text','badgeFill','badgeText','outline','priceColor','buttonText'])
      if (color(k)) vars.push('--ps-'+k+':'+v[k]);
    if (v.surface==='solid') {
      const bg=color('background')?v.background:'#ffffff';
      vars.push('--ps-surface:'+bg);
      if(!Number.isInteger(v.padding)) vars.push('--ps-padding:12px');
      if (!color('text')) vars.push('--ps-text:'+buttonInk(bg));
      if (!color('button')) vars.push(colors(buttonInk(bg)));
    }
    if (v.align==='center') vars.push('--ps-align:center','--ps-place:center');
    if (v.fit==='contain') vars.push('--ps-fit:contain');
    if (v.ratio==='portrait') vars.push('--ps-ratio:4/5');
    if (v.ratio==='wide') vars.push('--ps-ratio:3/2');
    for(const [key,min,max] of [['radius',0,32],['padding',0,24],['border',0,5],['titleSize',12,24],['buttonRadius',0,30]]) {
      if(Number.isInteger(v[key])) vars.push('--ps-'+key+':'+Math.min(max,Math.max(min,v[key]))+'px');
    }
    if (v.shadow) vars.push('--ps-shadow:0 5px 18px #0002');
    return {vars:vars.join(';'),v};
  }
  function card(item,id,design) {
    const url = destination(item.url), digital = item.kind === 'digital';
    const images = photos(item), title = esc(item.title), money = price(item);
    const {vars,v}=cardStyle(design,item);
    const kind = badge(item);
    const was = item.original>item.price ? ` <span class="ps-was">${price({...item,price:item.original})}</span>` : '';
    const extra = digital ? `${item.fileInfo?`<p>${esc(item.fileInfo)}</p>`:''}${item.inside?`<b>${esc(item.insideHeading || 'What’s inside')}</b><ul>${item.inside.split('\n').filter(line=>line.trim()).map(line=>`<li>${esc(line)}</li>`).join('')}</ul>`:''}` : esc(item.brand);
    const action = esc(digital ? item.digitalCta || (item.price ? 'Buy now' : 'Get download') : item.cta || 'Shop now');
    const label = esc(item.cardLabel || (digital ? 'View details' : 'View product'));
    // The cover is shared by both views so the public snapshot only embeds its bytes once.
    return `<article class="ps-item" style="--ps-cover:url('${images[0].src}');${vars}">
      <button type="button" class="ps-item-open" popovertarget="${id}" aria-label="${label} · ${title}${v.showPrice===false?'':', '+money}">
        <span class="ps-cover"></span>${v.showBadge===false?'':`<span class="ps-kind">${kind}</span>`}
        <strong>${title}</strong>${v.showPrice===false?'':`<span class="ps-price">${money}${was}</span>`}
        ${v.showButton===false?'':`<span class="ps-buy">${label}</span>`}
      </button>
      <section id="${id}" popover="auto" role="dialog" aria-label="${title}" class="ps-item-sheet">
        <div class="ps-grip"><button type="button" popovertarget="${id}" aria-label="Close product">×</button></div>
        <div class="ps-gallery" role="group" aria-label="Product photos">
          ${images.map((p,i)=>`<div role="img" aria-label="${title}, photo ${i+1} of ${images.length}"${i ? ` style="background-image:url('${p.src}')"` : ''}>${images.length>1?`<span>${i+1} / ${images.length}</span>`:''}</div>`).join('')}
        </div>
        <div class="ps-copy"><span class="ps-kind">${kind}</span><h3>${title}</h3><strong>${money}${was}</strong>
        ${item.description?`<p>${esc(item.description)}</p>`:''}${extra}</div>
        <div class="ps-checkout"><a href="${esc(url.href)}" rel="noopener noreferrer nofollow ugc" target="_blank" aria-label="${action} · ${title}">${action} ↗</a>
          <small>Opens ${esc(url.hostname)}</small></div>
      </section></article>`;
  }
  function buttonInk(raw) {
    if (!/^#[0-9a-f]{6}$/i.test(raw)) return '#ffffff';
    const [r,g,b] = raw.slice(1).match(/../g).map(hex=>{
      const n = parseInt(hex,16)/255;
      return n<=.04045 ? n/12.92 : ((n+.055)/1.055)**2.4;
    });
    return .2126*r+.7152*g+.0722*b>.179?'#000000':'#ffffff';
  }
  function colors(raw) {
    return /^#[0-9a-f]{6}$/i.test(raw) ? '--ps-fill:'+raw+';--ps-ink:'+buttonInk(raw) : '';
  }
  function profile(shop,links,scope,hasLinks,accent,design) {
    const products = visibleItems(shop);
    const layout = ['list','large'].includes(design?.layout) ? design.layout : 'grid';
    const spacing = Number.isInteger(design?.spacing) ? '--ps-spacing:'+Math.min(32,Math.max(4,design.spacing))+'px' : '';
    if (!products.length) return links;
    const about = shop.about?.trim();
    const active = !hasLinks || shop.first ? 'Shop' : 'Links';
    const views = [...(hasLinks?['Links']:[]),'Shop',...(about?['About']:[])];
    return `<div class="ps-store" style="${colors(accent)}">
      <div class="ps-tabs" role="radiogroup" aria-label="Profile sections">${views.map(name=>
        `<label class="ps-view-${name}"><input type="radio" name="${scope}" ${active===name?'checked':''}><span>${name}</span></label>`).join('')}</div>
      ${hasLinks?`<div class="ps-links">${links}</div>`:''}
      <div class="ps-catalog"><div class="ps-count"><strong>Shop</strong><small>${products.length} product${products.length===1?'':'s'}</small></div>
      <div class="ps-products ps-${layout}" style="${spacing}">${products.map((item,i)=>card(item,scope+'-item-'+i,design)).join('')}</div></div>
      ${about?`<div class="ps-about">${esc(about)}</div>`:''}
    </div>`;
  }

  function row(item,i,count) {
    const title=esc(item.title);
    return `<article class="ps-row" data-index="${i}">
      <div class="ps-row-main">
        <button type="button" data-shop-op="edit" aria-label="Edit ${title}">
          <img src="${esc(photos(item)[0]?.src)}" alt="">
          <span class="ps-product-name"><b>${title}</b><span>${price(item)} <span class="ps-kind">${badge(item)}</span></span></span>
        </button>
        <button type="button" data-shop-op="toggle" class="ps-toggle" role="switch" aria-label="Show ${title}" aria-checked="${!item.hidden}"></button>
      </div>
      <div class="ps-row-tools">
        <button type="button" data-shop-op="edit">Edit</button>
        <button type="button" data-shop-op="duplicate">Duplicate</button>
        <span></span>
        ${i ? `<button type="button" data-shop-op="up" aria-label="Move ${title} up">↑</button>`:''}
        ${i<count-1 ? `<button type="button" data-shop-op="down" aria-label="Move ${title} down">↓</button>`:''}
      </div>
    </article>`;
  }
  function manager(shop = {}) {
    const items = shop.products || [];
    return `<div class="ps-manager">
      <div class="ps-intro">
        <div class="ps-samples" aria-hidden="true">
          <div><img src="assets/images/shop-planner.jpg" alt=""><span>Digital</span><b>Digital Planner</b></div>
          <div><img src="assets/images/shop-handbook.jpg" alt=""><span>$19</span><b>The Creative Handbook</b></div>
          <div><img src="assets/images/shop-tee.jpg" alt=""><span>Store</span><b>PaperStish Tee</b></div>
        </div>
        <h2>Start earning from your Shop</h2>
        <p>Add digital products or items you recommend to earn when people buy. Publish when you're ready. <button type="button" data-shop-op="help" aria-expanded="false">See how Shop works</button></p>
        <p class="ps-instructions" hidden>Add a photo, price and product link. Turn on the items you want to show. Save your draft, then publish from My Page. Changes stay private until you publish again.</p>
        <button type="button" data-shop-op="add"><span aria-hidden="true">＋</span> Add</button>
      </div>
      <strong class="ps-list-title">Your products (${items.length})</strong>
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
      if (op==='help') {
        const hint=root.querySelector('.ps-instructions');
        hint.hidden=!hint.hidden;
        button.setAttribute('aria-expanded',String(!hint.hidden));
        return;
      }
      const items = shop.products;
      const index = Number(button.closest('.ps-row')?.dataset.index);
      if (op === 'add' || op === 'edit') return edit(items,index,changed);
      const product = items[index];
      if (!product) return;
      if (op==='toggle') {
        if (product.hidden && !destination(product.url)) return edit(items,index,changed,true);
        product.hidden=!product.hidden;
        draft.shop=shop;
        button.setAttribute('aria-checked',String(!product.hidden));
        return;
      }
      if (op==='duplicate') {
        const copy=structuredClone(product);
        copy.id=crypto.randomUUID();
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
  function edit(items,index,render,activate=false) {
    const current = items[index], item = current || {kind:'digital',currency:items[0]?.currency||'USD'};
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
          <b>Digital file &amp; delivery</b>
          <label class="ps-file-pick">Upload file<input name="digitalFile" type="file" aria-describedby="ps-file-note"></label>
        </div>
        <input name="fileInfo" aria-label="File details" maxlength="300" placeholder="PDF (32 MB)" value="${esc(item.fileInfo)}">
        <small id="ps-file-note" aria-live="polite">Only file details are saved. Your store delivers the file.</small>
        <div class="ps-inclusions">
          <div class="ps-photo-title"><span>What's inside</span><button type="button" class="ps-add-item">+ Add item</button></div>
          <input name="insideHeading" aria-label="Included items heading" maxlength="60" placeholder="Section title (optional)" value="${esc(item.insideHeading)}">
          <div class="ps-inclusion-list"></div>
        </div>
        <label>Payment Product ID (Dodo Payments)
          <input name="productID" maxlength="120" placeholder="pdt_paperstish_01 (optional)" value="${esc(item.dodoProductId)}">
        </label>
        <details class="ps-checkout-link">
          <summary>Checkout link · Required to publish</summary>
          <input name="checkout" type="text" inputmode="url" maxlength="2048" placeholder="https://" aria-label="Public checkout link" value="${esc(item.kind==='digital'?item.url:'')}">
          <small>Use your public checkout page. Never paste a private download link.</small>
        </details>
      </fieldset>
      <fieldset class="ps-form-block ps-external-fields">
        <label>Product link URL<input required type="url" name="url" maxlength="2048" placeholder="https://yourstore.com/products/item" value="${esc(item.kind==='external'?item.url:'')}"></label>
        <label>Brand / Store<input name="brand" maxlength="60" value="${esc(item.brand)}" placeholder="Shopify, Amazon..."></label>
      </fieldset>
      <div class="ps-first ps-form-block">
        <div><b>Publish to Shop</b><small id="ps-visibility-note">Visible when you publish your profile</small></div>
        <button type="button" class="ps-toggle" role="switch" aria-label="Publish to Shop" aria-describedby="ps-visibility-note" aria-checked="${activate||!item.hidden}"></button>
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
      dialog.querySelector('#ps-visibility-note').textContent=isVisible()?'Visible when you publish your profile':'Hidden from your public profile';
    }
    visibility.onclick=()=>{
      visibility.setAttribute('aria-checked',String(!isVisible()));
      updateVisibility();
      showError('');
    };
    updateVisibility();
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
      const digital = fields.kind.value==='digital';
      for (const [name,hide] of [['digital',!digital],['external',digital]]) {
        const group=form.querySelector('.ps-'+name+'-fields');
        group.hidden=group.disabled=hide;
      }
      showError('');
    }
    // The reference picker supplies listing metadata only. Do not expose a file
    // name, its contents, or an object URL in the public profile snapshot.
    fields.digitalFile.onchange=()=>{
      const file=fields.digitalFile.files[0];
      if (!file) return;
      const format=file.name.match(/\.([a-z0-9]{1,12})$/i)?.[1].toUpperCase() || 'File';
      const size=file.size>=1048576?(file.size/1048576).toFixed(1)+' MB':Math.max(1,Math.round(file.size/1024))+' KB';
      fields.fileInfo.value=format+' ('+size+')';
      dialog.querySelector('#ps-file-note').textContent='File details filled in. The file stays on your device. Your store handles delivery.';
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
      const raw=(digital?fields.checkout:fields.url).value.trim();
      const url=destination(raw), title=fields.title.value.trim();
      if (!title) return showError('Enter a product name.');
      if (!url && (raw || isVisible() || !digital)) {
        if (digital) form.querySelector('.ps-checkout-link').open=true;
        (digital?fields.checkout:fields.url).focus();
        return showError(!raw && digital?'Add a public checkout link or turn off Publish to Shop to save a draft.':'Use a public HTTPS link without a username or password.');
      }
      if (!gallery.length) return showError('Choose a cover photo.');
      const original=fields.original.valueAsNumber;
      if (Number.isFinite(original) && original<=fields.price.valueAsNumber) return showError('Original price must be higher than the current price.');
      if (fields.currency.value==='JPY' && (!Number.isInteger(fields.price.valueAsNumber) || (Number.isFinite(original)&&!Number.isInteger(original)))) return showError('Enter a whole yen amount.');
      const inside=Array.from(list.querySelectorAll('input'),input=>input.value.trim()).filter(Boolean).join('\n');
      if (digital && inside.length>1200) return showError('Keep the included items under 1,200 characters in total.');
      const extra=digital
        ? {fileInfo:fields.fileInfo.value.trim(),inside,insideHeading:fields.insideHeading.value.trim(),dodoProductId:fields.productID.value.trim()}
        : {brand:fields.brand.value.trim()};
      const product={...extra,id:current?.id||crypto.randomUUID(),cardLabel:fields.cardLabel.value.trim(),[digital?'digitalCta':'cta']:fields.cta.value.trim(),
        badge:fields.badge.value.trim(),original:Number.isFinite(original)?original:null,title,kind:fields.kind.value,price:fields.price.valueAsNumber,currency:fields.currency.value,
        description:fields.description.value.trim(),url:url?.href || '',hidden:!isVisible(),photos:gallery};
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
    if (activate) {
      form.querySelector('.ps-checkout-link').open=true;
      fields.checkout.focus();
      showError('Add a public checkout link to show this product.');
    }
  }
  return {manager,bind,profile,visibleItems,buttonInk};
})();
