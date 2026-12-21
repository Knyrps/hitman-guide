// Shared by check.cjs and check-pages.cjs: no typed or drawn interface glyph, and every library icon loaded.
// Rule (design/ICONS.md, "Interface glyphs: icon library"): game meaning = wiki file, map canvas = HITMAPS,
// generic interface = Material Symbols Sharp files in assets/icons/lib/. Nothing typed (▾ → × ✓ …), nothing drawn.

// Runs in the page. Returns { bad: [...], icons: n, urls: [...], unmasked: [...] }.
function scanInPage() {
  // Always an icon when they appear in visible text or in generated content.
  const STRICT = /[▾▼▴▲▸▶◂◀→←↑↓↗↘✕✓✔±•■□▪▫⌄⌃‹›«»☰⨯✖]/;
  const bad = [];
  const vis = (el) => el && el.checkVisibility?.({ checkOpacity: false, checkVisibilityCSS: true }) !== false && el.getClientRects().length > 0;
  const where = (el) => { const c = el.closest('[id]'); return `${el.tagName.toLowerCase()}${el.className && typeof el.className === 'string' ? '.' + el.className.split(' ')[0] : ''}${c ? ' in #' + c.id : ''}`; };
  // 1. visible text nodes
  const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = tw.nextNode(); n; n = tw.nextNode()) {
    const t = n.nodeValue, el = n.parentElement;
    if (!t.trim() || !el || el.closest('script, style, textarea, .leaflet-container') || !vis(el)) continue;
    const m = t.match(STRICT);
    // × only as text in a count such as "Silent Assassin ×5".
    const times = /×(?!\s?\d)/.test(t);
    // + and − are icons when they are the whole label of a control.
    const lone = /^\s*[+−–-]\s*$/.test(t) && el.closest('button, a, [role=button]');
    if (m || times || lone) bad.push(`"${(m?.[0] ?? (times ? '×' : t.trim()))}" in ${where(el)}: ${t.trim().slice(0, 40)}`);
  }
  // 2. generated content (::before / ::after / ::marker) that holds a glyph, and native markers
  for (const el of document.querySelectorAll('body *')) {
    if (el.closest('.leaflet-container') || !vis(el)) continue;
    for (const ps of ['::before', '::after']) {
      const c = getComputedStyle(el, ps).content;
      if (c && c !== 'none' && c !== 'normal' && STRICT.test(c)) bad.push(`${ps} "${c}" on ${where(el)}`);
    }
    if (el.tagName === 'SUMMARY' && getComputedStyle(el).display === 'list-item') bad.push(`native <details> marker on ${where(el)}`);
    if (el.tagName === 'SELECT' && getComputedStyle(el).appearance !== 'none') bad.push(`native <select> arrow on ${where(el)}`);
    if (el.matches('input[type=checkbox]') && getComputedStyle(el).appearance !== 'none') bad.push(`native checkbox on ${where(el)}`);
  }
  // 3. inline SVG outside the map canvas
  for (const s of document.querySelectorAll('svg')) if (!s.closest('.leaflet-container') && vis(s)) bad.push(`inline <svg> in ${where(s)}`);
  // 4. library icons: every visible .li is masked by a file under assets/icons/lib/
  const lis = [...document.querySelectorAll('.li')].filter(vis);
  const unmasked = [], urls = new Set();
  for (const i of lis) {
    const m = getComputedStyle(i).maskImage || getComputedStyle(i).webkitMaskImage || '';
    const u = m.match(/url\("?([^")]+)"?\)/)?.[1];
    if (!u || !/\/assets\/icons\/lib\/[a-z_]+\.svg$/.test(u)) unmasked.push(`${i.dataset.li} in ${where(i)}`); else urls.add(u);
  }
  // pseudo-element masks (carets, select arrows, details markers, checkbox ticks) count too
  for (const el of document.querySelectorAll('.caret, .sel, details > summary, input[type=checkbox]:checked')) {
    if (!vis(el)) continue;
    for (const ps of ['::before', '::after']) { const m = getComputedStyle(el, ps).maskImage || ''; const u = m.match(/url\("?([^")]+)"?\)/)?.[1]; if (u) urls.add(u); }
  }
  return { bad, icons: lis.length, urls: [...urls], unmasked };
}

// Loads each library file as an image in the page; returns the ones that failed.
async function loadAll(page, urls) {
  return page.evaluate(async (list) => {
    const all = new Set([...list, ...Object.keys(window.HG?.LIB ?? {}).map((r) => HG.libUrl(r))]);
    const failed = [];
    await Promise.all([...all].map(async (u) => {
      try { const img = new Image(); img.src = u; await img.decode(); if (!img.naturalWidth) failed.push(u); } catch { failed.push(u); }
    }));
    return { n: all.size, failed };
  }, urls);
}

// One call per page state: returns { ok, detail }.
async function glyphCheck(page, label) {
  const r = await page.evaluate(scanInPage);
  const l = await loadAll(page, r.urls);
  const ok = !r.bad.length && !r.unmasked.length && !l.failed.length;
  const detail = `${label}: ${r.icons} library icons, ${l.n} files loaded${l.failed.length ? `, FAILED ${l.failed.map((u) => u.split('/').pop()).join(',')}` : ''}` +
    `${r.unmasked.length ? `; unmasked ${r.unmasked.slice(0, 3).join(', ')}` : ''}${r.bad.length ? `; glyphs: ${r.bad.slice(0, 4).join(' | ')}` : ''}`;
  return { ok, detail, bad: r.bad, failed: l.failed, unmasked: r.unmasked };
}

module.exports = { glyphCheck };
