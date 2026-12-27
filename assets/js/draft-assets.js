// Translate only uploaded media fields at the cloud boundary. The editor still uses data URLs.
globalThis.createPaperStishDraftAssets = function (objectRequest, uploadName = name => name) {
  const prefix = 'ps-asset:';
  const mime = {
    jpg: 'image/jpeg', png: 'image/png', gif: 'image/gif', webp: 'image/webp',
    woff2: 'font/woff2', woff: 'font/woff', otf: 'font/otf', ttf: 'font/ttf'
  };
  let known = new Map();

  async function digest(bytes) {
    const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
    return Array.from(hash, byte => byte.toString(16).padStart(2, '0')).join('');
  }

  function extension(binary, isFont) {
    const sig = binary.slice(0, 4);
    if (isFont) {
      const ext = {wOF2: 'woff2', wOFF: 'woff', OTTO: 'otf', '\x00\x01\x00\x00': 'ttf', true: 'ttf'}[sig];
      if (Object.hasOwn(mime, ext)) return ext;
    } else {
      if (sig.startsWith('\xff\xd8\xff')) return 'jpg';
      if (binary.startsWith('\x89PNG\r\n\x1a\n')) return 'png';
      if (binary.startsWith('GIF87a') || binary.startsWith('GIF89a')) return 'gif';
      if (sig === 'RIFF' && binary.slice(8, 12) === 'WEBP') return 'webp';
    }
    throw new Error(isFont ? 'Choose a TTF, OTF, WOFF or WOFF2 font.' : 'Choose a JPEG, PNG, GIF or WebP image.');
  }

  async function download(name, expectedHash) {
    const result = await objectRequest(name);
    if (!result.ok) throw new Error('Could not read a private draft file. Please retry.');
    const bytes = await result.arrayBuffer();
    if (await digest(bytes) !== expectedHash) throw new Error('The stored draft file does not match the saved version.');
    return bytes;
  }

  async function encode(value, isFont) {
    const comma = value.indexOf(',');
    const max = isFont ? 1500000 : 10485760;
    if (comma < 0 || !value.slice(0, comma).endsWith(';base64') || value.length - comma - 1 > 4 * Math.ceil(max / 3))
      throw new Error('This draft file has an unsupported format or size.');
    const binary = atob(value.slice(comma + 1));
    if (binary.length > max) throw new Error('This draft file is too large.');
    const ext = extension(binary, isFont);
    const bytes = Uint8Array.from(binary, char => char.charCodeAt(0));
    const hash = await digest(bytes);
    const name = await uploadName(hash + '.' + ext);
    const result = await objectRequest(name, {method: 'POST', headers: {'Content-Type': mime[ext]}, body: bytes});
    if (!result.ok) {
      const error = await result.json().catch(() => ({}));
      if (!['Duplicate', 'ResourceAlreadyExists', 'KeyAlreadyExists'].includes(error.error || error.code) &&
          result.status !== 409 && String(error.statusCode) !== '409') throw new Error('Could not upload a draft file. Please retry.');
      // Another tab or an interrupted save may have written the same immutable object.
      await download(name, hash);
    }
    return prefix + name;
  }

  async function decode(value, isFont) {
    const name = value.slice(prefix.length);
    const match = /^([0-9a-f]{64})(?:\.[1-9][0-9]{0,8})?\.(jpg|png|gif|webp|woff2?|otf|ttf)$/.exec(name);
    if (!match || mime[match[2]].startsWith('font/') !== isFont) throw new Error('Invalid private draft file reference.');
    const bytes = await download(name, match[1]);
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Could not open a private draft file.'));
      reader.onload = () => resolve(reader.result);
      reader.readAsDataURL(new Blob([bytes], {type: mime[match[2]]}));
    });
  }

  async function transform(input, writing) {
    const output = structuredClone(input);
    const next = new Map();
    async function field(row, key, isFont = false) {
      const value = row?.[key];
      if (typeof value !== 'string' || !value.startsWith(writing ? 'data:' : prefix)) return;
      const cacheKey = (isFont ? 'font:' : 'image:') + value;
      const converted = next.get(cacheKey) || known.get(cacheKey) ||
        await (writing ? encode(value, isFont) : decode(value, isFont));
      row[key] = converted;
      next.set(cacheKey, converted);
      next.set((isFont ? 'font:' : 'image:') + converted, value);
    }
    const {dashboard, editor} = output;
    await field(dashboard, 'avatar');
    await field(dashboard?.editorWall, 'img');
    for (const item of dashboard?.content || []) {
      if (item?.type === 'Image') await field(item, 'value');
      if (item?.type === 'Music') {
        await field(item, 'thumb');
        await field(item, 'diskArt');
      }
    }
    for (const product of dashboard?.shop?.products || []) {
      for (const photo of product.photos || []) await field(photo, 'src');
    }
    await field(editor, 'image');
    await field(editor, 'logo');
    await field(editor, 'cfont', true);
    await field(editor?.wall, 'img');
    for (const row of editor?.links || []) {
      await field(row, 'thumb');
      await field(row, 'icon');
    }
    for (const row of editor?.links || []) await field(row, 'iconBackground');
    for (const row of [...(editor?.socials || []), ...(editor?.savedIcons || [])]) {
      await field(row, 'icon');
      await field(row, 'iconBackground');
    }
    for (const row of editor?.blocks || []) {
      await field(row, 'img');
      if (row?.kind === 'music') await field(row, 'diskArt');
      await field(row, 'thumb');
    }
    for (const row of editor?.stickers || []) await field(row, 'src');
    for (const row of editor?.alexandrite?.items || []) {
      if (row?.kind === 'image') await field(row, 'src');
      if (row?.kind === 'vinyl') {
        await field(row, 'thumb');
        await field(row, 'diskArt');
      }
      if (row?.kind === 'bookshelf' && Array.isArray(row.books)) {
        for (const book of row.books) {
          await field(book, 'cover');
          await field(book, 'spine');
        }
      }
    }
    known = next;
    return output;
  }
  return {
    pack: draft => transform(draft, true),
    unpack: draft => transform(draft, false),
    clearCache: () => known.clear()
  };
};
