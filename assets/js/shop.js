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
  function card(item,id) {
    const url = destination(item.url), digital = item.kind === 'digital';
    const images = photos(item), title = esc(item.title), money = price(item);
    const kind = badge(item);
    const was = item.original>item.price ? ` <span class="ps-was">${price({...item,price:item.original})}</span>` : '';
    const extra = digital ? `${item.fileInfo?`<p>${esc(item.fileInfo)}</p>`:''}${item.inside?`<b>What’s inside</b><ul>${item.inside.split('\n').filter(line=>line.trim()).map(line=>`<li>${esc(line)}</li>`).join('')}</ul>`:''}` : esc(item.brand);
    const action = digital ? (item.price ? 'Buy now' : 'Get download') : esc(item.cta || 'Shop now');
    // The cover is shared by both views so the public snapshot only embeds its bytes once.
    return `<article class="ps-item" style="--ps-cover:url('${images[0].src}')">
      <button type="button" class="ps-item-open" popovertarget="${id}" aria-label="View ${title}, ${money}">
        <span class="ps-cover"></span><span class="ps-kind">${kind}</span>
        <strong>${title}</strong><span class="ps-price">${money}${was}</span>
        <span class="ps-buy">${digital ? 'View details' : 'View product'}</span>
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
  function colors(raw) {
    if (!/^#[0-9a-f]{6}$/i.test(raw)) return '';
    const [r,g,b] = raw.slice(1).match(/../g).map(hex=>{
      const n = parseInt(hex,16)/255;
      return n<=.04045 ? n/12.92 : ((n+.055)/1.055)**2.4;
    });
    return '--ps-fill:'+raw+';--ps-ink:'+(.2126*r+.7152*g+.0722*b>.179?'#000':'#fff');
  }
  function profile(shop,links,scope,hasLinks,accent) {
    const products = (shop?.products || []).filter(valid);
    if (!products.length) return links;
    const about = shop.about?.trim();
    const active = !hasLinks || shop.first ? 'Shop' : 'Links';
    const views = [...(hasLinks?['Links']:[]),'Shop',...(about?['About']:[])];
    return `<div class="ps-store" style="${colors(accent)}">
      <div class="ps-tabs" role="radiogroup" aria-label="Profile sections">${views.map(name=>
        `<label class="ps-view-${name}"><input type="radio" name="${scope}" ${active===name?'checked':''}><span>${name}</span></label>`).join('')}</div>
      ${hasLinks?`<div class="ps-links">${links}</div>`:''}
      <div class="ps-catalog"><div class="ps-count"><strong>Shop</strong><small>${products.length} product${products.length===1?'':'s'}</small></div>
      <div class="ps-products">${products.map((item,i)=>card(item,scope+'-item-'+i)).join('')}</div></div>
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
        product.hidden=!product.hidden;
        draft.shop=shop;
        button.setAttribute('aria-checked',String(!product.hidden));
        return;
      }
      if (op==='duplicate') {
        const copy=structuredClone(product);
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
    const gallery = photos(item);
    const dialog = document.createElement('dialog');
    dialog.className = 'ps-product-editor';
    dialog.setAttribute('aria-labelledby','ps-product-heading');
    dialog.innerHTML = `<form>
      <div class="ps-manager-head"><button type="button" aria-label="Cancel" class="ps-dismiss">×</button>
        <h2 id="ps-product-heading">${current?'Edit product':'Add to Shop'}</h2>
        ${current?'<button type="button" class="ps-delete">Delete</button>':''}</div>
      <div class="ps-type" role="group" aria-label="Product type">
        <label><input type="radio" name="kind" value="digital" ${item.kind==='digital'?'checked':''}><span>Digital Product</span></label>
        <label><input type="radio" name="kind" value="external" ${item.kind==='external'?'checked':''}><span>External Link</span></label>
      </div>
      <div class="ps-form-block">
        <div class="ps-photo-title"><b>Product photos</b><small></small></div>
        <div class="ps-photo-line"><label class="ps-upload"><span>＋</span>Upload<input type="file" multiple accept="image/jpeg,image/png,image/webp,image/gif"></label><div class="ps-images"></div></div>
        <div class="ps-import"><input type="text" inputmode="url" aria-label="Image URL" placeholder="Or paste image URL (https://…)"><button type="button">Add</button></div>
      </div>
      <div class="ps-form-block">
        <label>Product title<input name="title" maxlength="100" required value="${esc(item.title)}" placeholder="e.g. Graphic T-Shirt or UI Kit"></label>
        <div class="ps-money">
          <label>Currency<select name="currency">${currencies.map(c=>`<option ${c===item.currency?'selected':''}>${c}</option>`).join('')}</select></label>
          <label>Price<input type="number" inputmode="decimal" name="price" required min="0" max="999999999" step="0.01" value="${esc(item.price)}" placeholder="19.00"></label>
          <label>Original<input type="number" name="original" inputmode="decimal" min="0" max="999999999" step="0.01" value="${esc(item.original)}" placeholder="Optional"></label>
        </div>
        <label>Custom badge label<input name="badge" maxlength="24" value="${esc(item.badge)}" placeholder="Digital, External, Bestseller, Limited…"></label>
        <label>Description<textarea rows="3" name="description" maxlength="2000" placeholder="Add product details, sizing, or what’s included…">${esc(item.description)}</textarea></label>
      </div>
      <div class="ps-form-block">
        <label><span class="ps-url-label"></span><input required type="url" name="url" maxlength="2048" placeholder="https://" value="${esc(item.url)}"></label>
        <small class="ps-url-help"></small>
        <div class="ps-digital-fields">
          <label>File details<input name="fileInfo" maxlength="80" placeholder="PDF · 42 MB" value="${esc(item.fileInfo)}"></label>
          <label>What’s inside<textarea name="inside" rows="3" maxlength="1200" placeholder="One feature per line">${esc(item.inside)}</textarea></label>
        </div>
        <div class="ps-external-fields">
          <label>Brand / Store<input name="brand" maxlength="60" value="${esc(item.brand)}" placeholder="Store name"></label>
          <label>Button label<input name="cta" maxlength="32" value="${esc(item.cta)}" placeholder="Shop now"></label>
        </div>
      </div>
      <label class="ps-first ps-form-block">Visible on profile<input name="visible" type="checkbox" ${item.hidden?'':'checked'}></label>
      <div class="ps-confirm"><div role="alert"></div><button type="submit">${current?'Update product':'Add to Shop'}</button></div>
    </form>`;
    document.body.append(dialog);
    const form = dialog.querySelector('form'), fields = form.elements;
    const error = dialog.querySelector('[role=alert]'), upload = dialog.querySelector('[type=file]');
    const urlInput = dialog.querySelector('.ps-import input'), importButton=dialog.querySelector('.ps-import button');
    const showError = message => {error.textContent=message};
    function updateType() {
      const digital = fields.kind.value==='digital';
      dialog.querySelector('.ps-digital-fields').hidden=!digital;
      dialog.querySelector('.ps-external-fields').hidden=digital;
      dialog.querySelector('.ps-url-label').textContent = digital?'Digital product link':'Product link URL';
      dialog.querySelector('.ps-url-help').textContent = digital?
        'Use your public checkout page. Your store delivers the file. Never paste a private download link.' :
        'Visitors see the product here before opening your store.';
    }
    function draw() {
      const strip = dialog.querySelector('.ps-images');
      dialog.querySelector('.ps-photo-title small').textContent=gallery.length+' / 6';
      strip.innerHTML = gallery.map((p,i)=>`<div>
        <button type="button" class="ps-cover-pick" aria-label="Use photo ${i+1} as cover" aria-pressed="${!i}"><img src="${p.src}" alt="">${i?'':'<span>Cover</span>'}</button>
        <button type="button" class="ps-remove" aria-label="Remove photo ${i+1}">×</button></div>`).join('');
      strip.querySelectorAll('.ps-remove').forEach((button,i)=>button.onclick=()=>{gallery.splice(i,1);draw()});
      strip.querySelectorAll('.ps-cover-pick').forEach((button,i)=>button.onclick=()=>{gallery.unshift(...gallery.splice(i,1));draw()});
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
      const url=destination(fields.url.value), title=fields.title.value.trim();
      if (!title) return showError('Enter a product name.');
      if (!url) return showError('Use a public HTTPS link without a username or password.');
      if (!gallery.length) return showError('Choose a cover photo.');
      const original=fields.original.valueAsNumber;
      if (Number.isFinite(original) && original<=fields.price.valueAsNumber) return showError('Original price must be higher than the current price.');
      if (fields.currency.value==='JPY' && (!Number.isInteger(fields.price.valueAsNumber) || (Number.isFinite(original)&&!Number.isInteger(original)))) return showError('Enter a whole yen amount.');
      const extra=fields.kind.value==='digital'
        ? {fileInfo:fields.fileInfo.value.trim(),inside:fields.inside.value.trim()}
        : {brand:fields.brand.value.trim(),cta:fields.cta.value.trim()};
      const product={...extra,badge:fields.badge.value.trim(),original:Number.isFinite(original)?original:null,title,kind:fields.kind.value,price:fields.price.valueAsNumber,currency:fields.currency.value,
        description:fields.description.value.trim(),url:url.href,hidden:!fields.visible.checked,photos:gallery};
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
  return {manager,bind,profile};
})();
