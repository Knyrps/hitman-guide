// Map page, a canvas view (CI §6): the plan fills everything under the strip. Floating: legend top left (place, scope,
// search, one checkbox per pin type with counts, navigation layers), floors and zoom top right (js/map.js), the card of
// the selected pin bottom left. Page state lives in the URL: ?u=&scope=&types=&nav=&focus=&floor=
(async function () {
  'use strict';
  const esc = HG.esc;
  const unit = HG.param('u');
  HG.ctx = { section: 'map', unit };
  const u = await HG.shell({ section: 'map', unit });
  const main = document.getElementById('main');
  if (!u?.inPrototype) { document.body.classList.remove('mapbody'); await HG.noUnit(main, 'map', 'Map'); return; }
  const { d, p } = await HG.loadUnit(unit);
  if (!d.hasMap) {
    document.body.classList.remove('mapbody');
    main.innerHTML = `<div class="sheet">${HG.pageHead('map', `${esc(u.loc)} · ${esc(u.mission)}`, 'Map')}<div class="dpanel" style="max-width:40rem">${d.noMapNote ?? '<b>No map for this mission</b>'}</div>
      <p class="lead">The glossary still lists every place, person and item the route names: <a href="glossary.html?u=${unit}">open the glossary</a>.</p></div>`;
    document.body.dataset.ready = '1'; return;
  }
  const L = window.L, M = d.map, TYPES = M.types, ORD = ['m20', 'unlocks', 'all'];
  const byId = new Map(M.entities.map((e) => [e.id, e]));
  const q = new URLSearchParams(location.search);
  let scope = ORD.includes(q.get('scope')) ? q.get('scope') : HG.store.scope();
  const showAll = new Set((q.get('types') ?? '').split(',').filter((t) => TYPES[t]));
  const nav = new Set((q.get('nav') ?? '').split(',').filter((n) => M.extras[n]));
  let focus = byId.has(q.get('focus')) ? q.get('focus') : null;

  main.innerHTML = `<div class="mp"><div class="mapwrap" id="mw"></div>
    <section class="mp-legend" id="legend" aria-label="Legend and filters">
      <div class="lhead"><div><div class="kicker">Map</div></div><button type="button" class="btn" id="lgtoggle" aria-expanded="true">Hide</button></div>
      <div class="place">${esc(u.loc)}<br><span class="dim small" style="text-transform:none;font-weight:600">${esc(u.mission)}</span></div>
      <div class="body">
        <div class="seg" role="group" aria-label="Scope">${d.scopes.map((s) => `<button type="button" class="chip" data-scope="${s.id}" title="${esc(s.label)}">${esc({ m20: 'Mastery 20', unlocks: '+ Unlocks', all: 'All' }[s.id] ?? s.label)}</button>`).join('')}</div>
        <div><span class="srch">${HG.lib('search')}<input class="field" id="find" type="search" placeholder="Find on the map" aria-label="Find on the map" autocomplete="off"></span><div class="hits" id="hits" role="listbox"></div></div>
        <div><div class="hint" style="margin-bottom:.2rem">Route pins of the scope always show. Tick a type to show all of it.</div><div class="ty" id="types"></div></div>
        <details id="navd"${nav.size ? ' open' : ''}><summary>Navigation layers</summary><div class="ty" id="nav"></div></details>
      </div>
    </section>
    <section class="mp-card" id="card" hidden aria-live="polite"></section>
    <div class="mp-foot keyhint"><span><kbd>[</kbd> floor down</span><span><kbd>]</kbd> floor up</span><span><kbd>F</kbd> fit the plan</span><span><kbd>Esc</kbd> close card</span><span><kbd>/</kbd> switch mission</span></div>
  </div>`;
  const $ = (id) => document.getElementById(id);
  const api = HG.createMap($('mw'), M, { onFloor: () => { drawNav(); url(); if (focus) card(); } });
  const navLayer = L.layerGroup().addTo(api.map);
  // The whole plan must fit the free area even on a phone with the legend sheet open: allow zooming out further here.
  api.map.setMinZoom(api.map.getMinZoom() - 2);
  // ...and allow the plan to sit off-centre (beside the legend, above the sheet): wider pan limits than Play's.
  api.map.setMaxBounds(L.latLngBounds(M.bounds).pad(2));
  // Fit: CI §6 puts it with zoom in and out. Label plus its one key cap (hidden on touch).
  const fitBtn = document.createElement('button'); fitBtn.type = 'button'; fitBtn.className = 'fitbtn'; fitBtn.innerHTML = 'Fit<kbd>F</kbd>'; fitBtn.title = 'Fit the whole plan (F)';
  $('mw').querySelector('.zoom')?.append(fitBtn);
  fitBtn.addEventListener('click', () => fitPlan());

  const routeIds = () => {
    const ids = new Set();
    for (const r of d.runs) if (ORD.indexOf(r.scope) <= ORD.indexOf(scope)) { r.refs.forEach((i) => ids.add(i)); r.legs.forEach((l) => l.refs.forEach((i) => ids.add(i))); }
    return ids;
  };
  function visibleIds() {
    const ids = new Set([...routeIds()].filter((i) => byId.has(i)));
    M.entities.forEach((e) => { if (showAll.has(e.type)) ids.add(e.id); });
    if (focus) ids.add(focus);
    return ids;
  }
  function legend() {
    const r = routeIds();
    const types = Object.keys(TYPES).filter((t) => M.entities.some((e) => e.type === t && e.locs.length));
    $('types').innerHTML = types.map((t) => {
      const all = M.entities.filter((e) => e.type === t && e.locs.length), onRoute = all.filter((e) => r.has(e.id)).length, ic = all.find((e) => e.icon)?.icon;
      return `<label class="cb t-${t}"><input type="checkbox" value="${t}"${showAll.has(t) ? ' checked' : ''}>${ic ? `<img src="${ic}" alt="">` : '<span></span>'}<span class="sw">${esc(TYPES[t])}</span><span class="c">${onRoute} / ${all.length}</span></label>`;
    }).join('');
    $('nav').innerHTML = Object.keys(M.extras).map((n) => `<label class="cb"><input type="checkbox" value="${esc(n)}"${nav.has(n) ? ' checked' : ''}>${M.extras[n][0]?.[4] ? `<img src="${M.extras[n][0][4]}" alt="">` : '<span></span>'}<span>${esc(n)}</span><span class="c">${M.extras[n].length}</span></label>`).join('');
    document.querySelectorAll('[data-scope]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.scope === scope)));
  }
  function drawNav() {
    navLayer.clearLayers();
    for (const n of nav) for (const [f, x, y, note, icon] of M.extras[n] ?? []) {
      if (f !== api.floor) continue;
      L.marker([y, x], { icon: L.divIcon({ className: 'pin small', iconSize: [18, 18], html: `<span class="pb">${icon ? `<img src="${icon}" alt="">` : ''}</span>` }), keyboard: false, interactive: true })
        .addTo(navLayer).bindTooltip(`<b>${esc(n)}</b>${note ? `<br>${esc(note)}` : ''}`, { className: 'hgtip', direction: 'top' });
    }
  }
  // Redraw pins without moving the view: showSet fits, so the view is put back unless asked to fit.
  function apply(fitIt = false) {
    const c = api.map.getCenter(), z = api.map.getZoom();
    api.showSet(visibleIds());
    if (focus) api.highlight(focus);
    if (fitIt) fitPlan(); else api.map.setView(c, z, { animate: false });
    drawNav(); url();
  }
  // The free part of the canvas: not under the legend, the card, the floor and zoom column or the key hints. Every fit
  // and every "keep the pin clear" uses it, at every width.
  const phone = () => innerWidth < 768;
  function freeArea() {
    const W = $('mw').clientWidth, H = $('mw').clientHeight, o = $('mw').getBoundingClientRect();
    const rect = (el) => { if (!el || el.hidden || !el.getClientRects().length) return null; const r = el.getBoundingClientRect(); return { l: r.left - o.left, t: r.top - o.top, r: r.right - o.left, b: r.bottom - o.top }; };
    const lg = rect($('legend')), cd = rect($('card')), ctl = rect($('mw').querySelector('.mapctl')), ft = rect(document.querySelector('.mp-foot'));
    let l = 8, t = 8, r = W - 8, b = H - 8;
    if (ctl) r = Math.min(r, ctl.l - 8);
    if (phone()) { const top = Math.min(lg?.t ?? H, cd?.t ?? H); b = Math.min(b, top - 8); }
    else { if (lg) l = Math.max(l, lg.r + 12); if (cd) b = Math.min(b, cd.t - 8); if (ft) b = Math.min(b, ft.t - 4); }
    return { l, t, r, b, W, H };
  }
  function fitBox(bounds, maxZ, m = 30) {
    const f = freeArea();
    api.map.fitBounds(bounds, { paddingTopLeft: [f.l + m, f.t + m], paddingBottomRight: [f.W - f.r + m, f.H - f.b + m], maxZoom: maxZ ?? api.map.getMaxZoom() - 2, animate: false });
  }
  /** The whole floor plan in the free area (the start view and the Fit button). */
  function fitPlan() { lastFit = ['plan']; fitBox(L.latLngBounds(M.bounds), api.map.getMaxZoom(), 8); keepClear(); }
  function fitLegend(ids, maxZ) {
    lastFit = [ids, maxZ];
    const pts = ids.flatMap((id) => (byId.get(id)?.locs ?? []).filter((l) => l[0] === api.floor).map((l) => [l[2], l[1]]));
    if (!pts.length) return;
    fitBox(L.latLngBounds(pts), maxZ);
  }
  /** After any action: if a floating panel covers the selected pin, move the view (never the pin) so it is free. */
  function keepClear() {
    if (!focus) return;
    const f = freeArea(), o = $('mw').getBoundingClientRect();
    // Every place of the selected entity on this floor (an item can lie in several spots).
    const e = byId.get(focus); if (!e) return;
    const pts = e.locs.filter((l) => l[0] === api.floor).map((l) => api.map.latLngToContainerPoint([l[2], l[1]]));
    if (!pts.length) return;
    const R = 26, x0 = Math.min(...pts.map((q) => q.x)) - R, x1 = Math.max(...pts.map((q) => q.x)) + R, y0 = Math.min(...pts.map((q) => q.y)) - R, y1 = Math.max(...pts.map((q) => q.y)) + R;
    if (x0 >= f.l && x1 <= f.r && y0 >= f.t && y1 <= f.b) return;
    if (x1 - x0 > f.r - f.l || y1 - y0 > f.b - f.t) { fitLegend([focus]); return; }
    const dx = x0 < f.l ? x0 - f.l : x1 > f.r ? x1 - f.r : 0, dy = y0 < f.t ? y0 - f.t : y1 > f.b ? y1 - f.b : 0;
    api.map.panBy([dx, dy], { animate: false });
  }
  function url() {
    const x = new URL(location.href), s = (k, v) => (v ? x.searchParams.set(k, v) : x.searchParams.delete(k));
    s('scope', scope === 'm20' ? '' : scope); s('types', [...showAll].join(',')); s('nav', [...nav].join(',')); s('focus', focus); s('floor', String(api.floor));
    history.replaceState(null, '', x.toString().replace(/%2C/g, ',').replace(/%2F/g, '/'));
  }
  function card() {
    const box = $('card');
    if (!focus) { box.hidden = true; placeCard(); return; }
    const e = byId.get(focus), c = d.cards[focus], g = p.entries[focus];
    const here = e.locs.filter((l) => l[0] === api.floor), notes = [...new Set(e.locs.map((l) => l[3]).filter(Boolean))];
    const floors = [...new Set(e.locs.map((l) => l[0]))];
    box.hidden = false;
    box.innerHTML = `${c?.image ? `<img class="pic" src="${c.image}" alt="">` : `<div class="pic noimg">${e.icon ? `<img src="${HG.linkIcon(e)}" alt="">` : ''}</div>`}
      <div class="b t-${e.type}"><div class="typetag">${esc(TYPES[e.type])}${c?.kind ? ` · ${esc(c.kind)}` : ''}</div><div class="nm">${esc(e.name)}</div>
      <div class="row2"><span class="tag">${e.locs.length} on the map</span><span class="dim small">floor${floors.length > 1 ? 's' : ''} ${floors.join(', ')}${here.length ? '' : ' · not on this floor'}</span></div>
      ${g?.used?.length ? `<div class="steps"><span class="lbl">In ${g.used.length} step${g.used.length > 1 ? 's' : ''}</span>${g.used.slice(0, 4).map((x) => { const m = x.label.match(/^(.*?): (\d+)\. /); return `<a href="${x.href}" title="${esc(x.label)}">${m ? `${esc(m[1])} · step ${m[2]}` : esc(x.label)}</a>`; }).join('')}${g.used.length > 4 ? `<a href="${c?.url ?? `glossary.html?u=${unit}#${focus}`}">+${g.used.length - 4} more</a>` : ''}</div>` : ''}
      ${notes.length ? `<div class="nt">${notes.map(esc).join('<br>')}</div>` : c?.summary ? `<div class="nt">${esc(c.summary)}</div>` : ''}
      <a class="btn primary small" href="${c?.url ?? `glossary.html?u=${unit}#${focus}`}">Glossary entry</a></div>
      <button type="button" class="x" id="cardx">Close <kbd>Esc</kbd></button>`;
    placeCard();
    $('cardx').addEventListener('click', () => select(null));
  }
  function select(id, { fly = false } = {}) {
    focus = id;
    if (id) {
      // A pick closes the hit list; on a phone the legend sheet folds down so the map keeps most of the screen.
      $('hits').innerHTML = '';
      if (phone()) shutLegend(true);
      const e = byId.get(id);
      if (!e.locs.some((l) => l[0] === api.floor)) api.floorStep(M.floors.indexOf(e.locs[0][0]) - M.floors.indexOf(api.floor));
      apply(false);
      card();
      if (fly) fitLegend([id], api.map.getMinZoom() + 3);
    } else { api.highlight(null); apply(false); card(); }
    keepClear();
  }
  /** Card above the legend sheet on a phone; on wider screens bottom left, and the legend stops above it. */
  function placeCard() {
    const box = $('card'), lg = $('legend');
    if (phone()) { box.style.bottom = `${lg.offsetHeight}px`; lg.style.setProperty('--card-h', '0px'); }
    else { box.style.bottom = ''; lg.style.setProperty('--card-h', box.hidden ? '0px' : `${box.offsetHeight + 12}px`); }
  }
  function shutLegend(shut) {
    $('legend').classList.toggle('shut', shut);
    $('lgtoggle').setAttribute('aria-expanded', String(!shut)); $('lgtoggle').textContent = shut ? 'Legend' : 'Hide';
    placeCard();
  }

  // pins: map.js gives every entity marker data-ent; a click on one on this floor selects it.
  $('mw').addEventListener('click', (e) => {
    const m = e.target.closest('.leaflet-marker-icon[data-ent]');
    if (m) { const id = m.dataset.ent, ent = byId.get(id); if (ent.locs.some((l) => l[0] === api.floor)) select(id); }
  });
  document.querySelectorAll('[data-scope]').forEach((b) => b.addEventListener('click', () => { scope = b.dataset.scope; HG.store.setScope(scope); legend(); apply(true); }));
  $('types').addEventListener('change', (e) => { const v = e.target.value; e.target.checked ? showAll.add(v) : showAll.delete(v); apply(false); });
  $('nav').addEventListener('change', (e) => { const v = e.target.value; e.target.checked ? nav.add(v) : nav.delete(v); drawNav(); url(); });
  // Opening or folding the sheet changes the free area: the plan (or the selected pin) is fitted to what is left.
  $('lgtoggle').addEventListener('click', () => { shutLegend(!$('legend').classList.contains('shut')); if (lastFit?.[0] === 'plan') fitPlan(); else keepClear(); });
  // search: names of everything with a pin
  const findIn = M.entities.filter((e) => e.locs.length);
  const hits = () => [...$('hits').querySelectorAll('button')];
  $('find').addEventListener('input', () => {
    const v = $('find').value.trim().toLowerCase();
    const xs = v ? findIn.filter((e) => e.name.toLowerCase().includes(v)).sort((a, b) => a.name.toLowerCase().indexOf(v) - b.name.toLowerCase().indexOf(v)).slice(0, 12) : [];
    $('hits').innerHTML = xs.map((e) => `<button type="button" role="option" data-id="${e.id}">${e.icon ? `<img src="${HG.linkIcon(e)}" alt="">` : ''}${esc(e.name)}<small>${esc(TYPES[e.type])}</small></button>`).join('') || (v ? '<span class="hint" style="padding:.3rem">Nothing with a pin matches.</span>' : '');
  });
  $('find').addEventListener('keydown', (e) => {
    const bs = hits(); let i = bs.findIndex((b) => b.classList.contains('kb'));
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); bs[i]?.classList.remove('kb'); i = e.key === 'ArrowDown' ? Math.min(bs.length - 1, i + 1) : Math.max(0, i - 1); bs[i]?.classList.add('kb'); bs[i]?.scrollIntoView({ block: 'nearest' }); }
    if (e.key === 'Enter') { const b = bs[Math.max(0, i)]; if (b) { e.preventDefault(); select(b.dataset.id, { fly: true }); } }
  });
  $('hits').addEventListener('click', (e) => { const b = e.target.closest('button[data-id]'); if (b) select(b.dataset.id, { fly: true }); });
  document.addEventListener('hg:ref', (e) => { if (e.detail?.id && byId.has(e.detail.id)) api.highlight(e.detail.id); else api.highlight(focus); });
  document.addEventListener('keydown', (e) => {
    if (HG.typing(e) || HG.modalOpen() || HG.dropOpen()) return;
    if (e.key === '[' || e.key === ']') { e.preventDefault(); api.floorStep(e.key === ']' ? 1 : -1); card(); keepClear(); }
    else if (e.key === 'f' || e.key === 'F') { e.preventDefault(); fitPlan(); }
    else if (e.key === 'Escape' && focus) { select(null); }
  });

  legend();
  // map.js refits to its own points when the canvas resizes; here the fit must also keep clear of the legend and card.
  let lastFit = null;
  api.refit = () => { api.map.invalidateSize({ pan: false }); placeCard(); if (lastFit?.[0] === 'plan') fitPlan(); else if (lastFit) { fitLegend(...lastFit); keepClear(); } };
  if (phone()) shutLegend(true);
  const f = q.get('floor');
  if (f != null && M.floors.includes(+f) && +f !== api.floor) api.floorStep(M.floors.indexOf(+f) - M.floors.indexOf(api.floor));
  api.showSet(visibleIds());
  if (focus) select(focus, { fly: true }); else { fitPlan(); drawNav(); url(); }
  HG.keys = [['[ ]', 'Floor down / up'], ['F', 'Fit the whole plan'], ['Esc', 'Close the card'], ['/', 'Switch mission'], ['?', 'This list']];
  document.body.dataset.ready = '1';
})();
