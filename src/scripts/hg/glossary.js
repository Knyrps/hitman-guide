// Glossary. The list and the entries are rendered at build time (src/pages/[map]/glossary/). Here: the list's filter and
// type chips (state in ?q=&t=), its scroll position kept for browser Back, hover cards, and the entry's mini map.
(async function () {
  'use strict';
  const HG = window.HG, unit = HG.unit;
  HG.ctx = { section: 'glossary', unit };
  await HG.shell({ section: 'glossary', unit });
  HG.json(HG.url(`${unit}/cards.json`)).then((c) => { HG.cards = c; });
  const $ = (id) => document.getElementById(id);

  const gl = $('gl');
  if (gl) {
    const order = JSON.parse(gl.dataset.types);
    const q = new URLSearchParams(location.search);
    let find = q.get('q') ?? '', type = order.includes(q.get('t')) ? q.get('t') : 'all';
    $('find').value = find;
    const items = [...gl.querySelectorAll('#grid a[data-name]')];
    const typeOf = (a) => a.closest('.gl-sec').dataset.t;
    function draw() {
      const f = find.toLowerCase();
      const hit = new Set(items.filter((a) => !f || a.dataset.name.includes(f) || a.dataset.kind.includes(f)));
      gl.querySelectorAll('#types .chip').forEach((b) => {
        const t = b.dataset.t, n = [...hit].filter((a) => t === 'all' || typeOf(a) === t).length;
        b.setAttribute('aria-pressed', String(type === t)); b.querySelector('.n').textContent = n;
        b.disabled = !n && t !== 'all'; b.style.color = b.disabled ? 'var(--disabled)' : '';
      });
      let shown = 0;
      gl.querySelectorAll('.gl-sec').forEach((sec) => {
        const on = type === 'all' || sec.dataset.t === type;
        let n = 0;
        sec.querySelectorAll('a[data-name]').forEach((a) => { const v = on && hit.has(a); a.hidden = !v; if (v) n++; });
        sec.hidden = !n; sec.querySelector('h2 span').textContent = n; shown += n;
      });
      $('cnt').textContent = `${shown} shown`;
      $('none').hidden = shown > 0;
      const x = new URL(location.href); find ? x.searchParams.set('q', find) : x.searchParams.delete('q'); type !== 'all' ? x.searchParams.set('t', type) : x.searchParams.delete('t');
      history.replaceState(null, '', x);
    }
    $('find').addEventListener('input', (e) => { find = e.target.value.trim(); draw(); });
    $('types').addEventListener('click', (e) => { const b = e.target.closest('[data-t]'); if (b && !b.disabled) { type = b.dataset.t; draw(); } });
    draw();
    // List → entry → browser Back lands where the list was, with the same filter (FIX1B item 16).
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    const key = () => `hg:gl:scroll:${location.pathname}${location.search}`;
    $('grid').addEventListener('click', (e) => { if (e.target.closest('a[data-name]')) { try { sessionStorage.setItem(key(), String(scrollY)); } catch {} } });
    const restore = () => { const y = +(sessionStorage.getItem(key()) || 0); if (y) scrollTo(0, y); };
    restore();
    addEventListener('pageshow', (e) => { if (e.persisted) restore(); });
  }

  const entry = $('entry');
  if (entry?.dataset.map) {
    const id = entry.dataset.id, data = await HG.json(entry.dataset.map);
    const api = HG.createMap($('mini'), data);
    const floors = [...new Set((data.entities.find((x) => x.id === id)?.locs ?? []).map((l) => l[0]))];
    api.showSet([id]); api.highlight(id);
    if (floors.length && !floors.includes(api.floor)) api.floorStep(data.floors.indexOf(floors[0]) - data.floors.indexOf(api.floor));
  }
  HG.wikiIcons(document.getElementById('main'));
  HG.keys = [['/', 'Switch mission'], ['?', 'This list'], ['Esc', 'Close']];
  document.body.dataset.ready = '1';
})();
