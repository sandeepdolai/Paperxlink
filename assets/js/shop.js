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
  function card(item,id) {
    const url = destination(item.url), digital = item.kind === 'digital';
    const images = photos(item), title = esc(item.title), money = price(item);
    const kind = digital ? 'Digital' : 'External';
    const action = digital ? (item.price ? 'Buy now' : 'Get download') : 'Shop now';
    // The cover is shared by both views so the public snapshot only embeds its bytes once.
    return `<article class="ps-item" style="--ps-cover:url('${images[0].src}')">
      <button type="button" class="ps-item-open" popovertarget="${id}" aria-label="View ${title}, ${money}">
        <span class="ps-cover"></span><span class="ps-kind">${kind}</span>
        <strong>${title}</strong><span class="ps-price">${money}</span>
        <span class="ps-buy">${digital ? 'View details' : 'View product'}</span>
      </button>
      <section id="${id}" popover="auto" role="dialog" aria-label="${title}" class="ps-item-sheet">
        <div class="ps-grip"><button type="button" popovertarget="${id}" aria-label="Close product">×</button></div>
        <div class="ps-gallery" role="group" aria-label="Product photos">
          ${images.map((p,i)=>`<div role="img" aria-label="${title}, photo ${i+1} of ${images.length}"${i ? ` style="background-image:url('${p.src}')"` : ''}>${images.length>1?`<span>${i+1} / ${images.length}</span>`:''}</div>`).join('')}
        </div>
        <div class="ps-copy"><span class="ps-kind">${kind}</span><h3>${title}</h3><strong>${money}</strong>
        ${item.description?`<p>${esc(item.description)}</p>`:''}</div>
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

  function manager(shop = {}) {
    const items = shop.products || [];
    return `<div class="ps-manager">
      <div class="ps-manager-head"><strong>Products (${items.length})</strong><button type="button" data-shop-op="add">＋ Add product</button></div>
      ${items.map((item,i)=>`<div class="ps-row" data-index="${i}">
        <button type="button" data-shop-op="edit"><img src="${esc(photos(item)[0]?.src)}" alt="">
          <span><b>${esc(item.title)}</b><small>${price(item)} · ${item.kind==='digital'?'Digital':'External'}${item.hidden?' · Hidden':''}</small></span></button>
        <button type="button" data-shop-op="up" aria-label="Move ${esc(item.title)} up" ${i?'':'disabled'}>↑</button>
        <button type="button" data-shop-op="down" aria-label="Move ${esc(item.title)} down" ${i===items.length-1?'disabled':''}>↓</button>
      </div>`).join('') || '<div class="ps-empty"><strong>Start your shop</strong><p>Add a digital product or link to an item in your store. Your Shop tab appears when you publish a visible product.</p></div>'}
      <label class="ps-first"><span>Show Shop first</span><input type="checkbox" ${shop.first?'checked':''}></label>
      <label>About <small>Optional</small><textarea rows="3" maxlength="1200" placeholder="Tell visitors about your work">${esc(shop.about)}</textarea></label>
      <small>Save your draft, then publish from My Page to update your public profile.</small>
    </div>`;
  }
  function bind(panel,draft,render) {
    const root = panel.querySelector('.ps-manager');
    const shop = draft.shop || {products:[]};
    const changed = () => { draft.shop = shop; render() };
    root.querySelector('textarea').oninput = e => { shop.about=e.target.value; draft.shop=shop };
    root.querySelector('input').onchange = e => { shop.first=e.target.checked; draft.shop=shop };
    root.onclick = e => {
      const op = e.target.closest('[data-shop-op]')?.dataset.shopOp;
      if (!op) return;
      const items = shop.products;
      const index = Number(e.target.closest('.ps-row')?.dataset.index);
      if (op === 'add' || op === 'edit') {
        edit(items,index,changed);
        return;
      }
      const next = index + (op==='up'?-1:1);
      if (!items[next]) return;
      [items[index],items[next]] = [items[next],items[index]];
      changed();
    };
  }
  function edit(items,index,render) {
    const current = items[index], item = current || {kind:'digital',currency:items[0]?.currency||'USD'};
    const gallery = photos(item);
    const dialog = document.createElement('dialog');
    dialog.className = 'ps-product-editor';
    dialog.setAttribute('aria-labelledby','ps-product-heading');
    dialog.innerHTML = `<form>
      <div class="ps-manager-head"><h2 id="ps-product-heading">${current?'Edit':'Add'} product</h2><button type="button" aria-label="Cancel" class="ps-dismiss">×</button></div>
      <label>Product type<select name="kind"><option value="digital">Digital product</option><option value="external" ${item.kind==='external'?'selected':''}>External store</option></select></label>
      <label>Product name<input name="title" maxlength="100" required value="${esc(item.title)}" placeholder="The Creative Handbook"></label>
      <div class="ps-money"><label>Price<input type="number" inputmode="decimal" name="price" required min="0" max="999999999" step="0.01" value="${esc(item.price)}" placeholder="0.00"></label>
      <label>Currency<select name="currency">${currencies.map(c=>`<option ${c===item.currency?'selected':''}>${c}</option>`).join('')}</select></label></div>
      <label><span class="ps-url-label"></span><input required type="url" name="url" maxlength="2048" placeholder="https://" value="${esc(item.url)}"></label>
      <small class="ps-url-help"></small>
      <div><b>Product photos</b><div class="ps-images"></div>
      <label class="ps-upload">＋ Choose photos<input type="file" multiple accept="image/jpeg,image/png,image/webp,image/gif"></label>
      <small>First photo is the cover. Up to 6 photos, 10 MB each.</small></div>
      <label>Description<textarea rows="3" name="description" maxlength="2000" placeholder="What’s included?">${esc(item.description)}</textarea></label>
      <label class="ps-first">Visible on profile<input name="visible" type="checkbox" ${item.hidden?'':'checked'}></label>
      <div role="alert"></div>
      <div class="ps-confirm">${current?'<button type="button" class="ps-delete">Delete</button>':''}<button type="submit">${current?'Update':'Add'} product</button></div>
    </form>`;
    document.body.append(dialog);
    const form = dialog.querySelector('form'), fields = form.elements;
    const error = dialog.querySelector('[role=alert]'), upload = dialog.querySelector('[type=file]');
    const showError = message => {error.textContent=message;error.scrollIntoView({block:'nearest'})};
    function updateType() {
      const digital = fields.kind.value==='digital';
      dialog.querySelector('.ps-url-label').textContent = digital?'Hosted checkout link':'Product link';
      dialog.querySelector('.ps-url-help').textContent = digital?
        'Use a public checkout link. Your provider handles payment and file delivery. Never paste a private download URL.' :
        'Visitors see the product here before opening your store.';
    }
    function draw() {
      const strip = dialog.querySelector('.ps-images');
      strip.innerHTML = gallery.map((p,i)=>`<div><img src="${p.src}" alt="Product photo ${i+1}"><button type="button" aria-label="Remove photo ${i+1}">×</button></div>`).join('');
      strip.querySelectorAll('button').forEach((button,i)=>button.onclick=()=>{gallery.splice(i,1);draw()});
      upload.parentElement.hidden = gallery.length>=6;
    }
    fields.kind.onchange = updateType;
    upload.onchange = async () => {
      const files = Array.from(upload.files);
      upload.value='';
      error.textContent='';
      if (files.length+gallery.length>6) return showError('Choose up to six photos in total.');
      const submit = form.querySelector('[type=submit]');
      upload.disabled=submit.disabled=true;
      try {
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
        draw();
      } catch (e) {showError(e.message)}
      finally {upload.disabled=submit.disabled=false}
    };
    form.onsubmit = e => {
      e.preventDefault();
      if (upload.disabled) return;
      const url=destination(fields.url.value), title=fields.title.value.trim();
      if (!title) return showError('Enter a product name.');
      if (!url) return showError('Use a public HTTPS link without a username or password.');
      if (!gallery.length) return showError('Choose a cover photo.');
      if (fields.currency.value==='JPY' && !Number.isInteger(fields.price.valueAsNumber)) return showError('Enter a whole yen amount.');
      const product={title,kind:fields.kind.value,price:fields.price.valueAsNumber,currency:fields.currency.value,
        description:fields.description.value.trim(),url:url.href,hidden:!fields.visible.checked,photos:gallery};
      if (current) items[index]=product; else items.push(product);
      dialog.close();
      render();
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
