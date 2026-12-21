// Glossary: list (filter, chips per type with counts, tile grid with the real pictures) at glossary.html?u=<unit>,
// one entry at glossary.html?u=<unit>#<type>/<slug> (the address every hover card and pin links to).
(async function () {
  'use strict';
  const esc = HG.esc;
  const unit = HG.param('u');
  HG.ctx = { section: 'glossary', unit };
  const u = await HG.shell({ section: 'glossary', unit });
  const main = document.getElementById('main');
  if (!u?.inPrototype) { await HG.noUnit(main, 'glossary', 'Glossary'); return; }
  const { d, p } = await HG.loadUnit(unit);
  const TYPES = d.map.types;
  const ids = Object.keys(p.entries).filter((id) => d.cards[id]).sort((a, b) => d.cards[a].name.localeCompare(d.cards[b].name));
  const order = Object.keys(TYPES).filter((t) => ids.some((id) => d.cards[id].type === t));
  const ent = new Map(d.map.entities.map((e) => [e.id, e]));
  // One wiki icon per type (items: the inventory icon, objects: the tool icon); saves have none.
  const typeIcon = (t) => (ids.some((id) => d.cards[id].type === t && d.cards[id].icon) ? HG.linkIcon({ type: t, name: '' }) : null);
  let mapApi = null;
  // Types where most entries have no picture (saves, challenges, areas and the like) are listed as rows, not tiles.
  const rowType = new Set(order.filter((t) => { const xs = ids.filter((id) => d.cards[id].type === t); return xs.filter((id) => d.cards[id].image).length * 2 < xs.length; }));
  // List → entry → Back lands where the list was: same-document links, and the list's scroll kept per filter.
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  const scrollKey = () => `hg:gl:scroll:${location.search}`;

  function list() {
    const q = new URLSearchParams(location.search);
    let find = q.get('q') ?? '', type = order.includes(q.get('t')) ? q.get('t') : 'all';
    main.innerHTML = `<div class="sheet">
      ${HG.pageHead('glossary', `${esc(u.loc)} · ${esc(u.mission)}`, 'Glossary', 'Everything the route names: people, outfits, places, items, saves and challenges. Every link in the guide opens its entry here.')}
      <div class="toolbar"><span class="srch">${HG.lib('search')}<input class="field" id="find" type="search" placeholder="Filter ${ids.length} entries" aria-label="Filter the glossary" value="${esc(find)}"></span><span class="dim small" id="cnt"></span></div>
      <div class="toolbar"><div class="grp" role="group" aria-label="Type" id="types"></div></div>
      <div id="grid"></div></div>`;
    const $ = (id) => document.getElementById(id);
    const draw = () => {
      const f = find.toLowerCase();
      const hit = ids.filter((id) => !f || d.cards[id].name.toLowerCase().includes(f) || (d.cards[id].kind ?? '').toLowerCase().includes(f));
      $('types').innerHTML = [['all', 'All', hit.length], ...order.map((t) => [t, TYPES[t], hit.filter((id) => d.cards[id].type === t).length])].map(([t, l, n]) =>
        `<button type="button" class="chip" data-t="${t}" aria-pressed="${type === t}"${n ? '' : ' disabled style="color:var(--disabled)"'}>${t !== 'all' && typeIcon(t) ? `<img class="ico" src="${typeIcon(t)}" alt="">` : ''}${esc(l)}<span class="n">${n}</span></button>`).join('');
      const secs = order.filter((t) => type === 'all' || type === t).map((t) => [t, hit.filter((id) => d.cards[id].type === t)]).filter((x) => x[1].length);
      $('cnt').textContent = `${secs.reduce((a, x) => a + x[1].length, 0)} shown`;
      $('grid').innerHTML = secs.map(([t, xs]) => `<section class="gl-sec"><h2 class="t-${t}">${esc(TYPES[t])}<span>${xs.length}</span></h2>${rowType.has(t)
        ? `<div class="gl-rows">${xs.map((id) => {
          const c = d.cards[id];
          return `<a class="grow t-${c.type}${c.image || c.icon ? '' : ' noth'}" href="#${id}">${c.image ? `<img class="th" src="${c.image}" alt="" loading="lazy">` : c.icon ? `<span class="th"><img src="${HG.entIcon(c)}" alt=""></span>` : ''}<span class="n">${esc(c.name)}</span><span class="k">${esc(c.kind ?? c.typeLabel)}</span></a>`;
        }).join('')}</div>`
        : `<div class="gl-grid">${xs.map((id) => {
          const c = d.cards[id];
          return `<a class="tile t-${c.type}" href="#${id}"><div class="im">${c.image ? `<img class="pic" src="${c.image}" alt="" loading="lazy">` : c.icon ? `<img class="tyi" src="${HG.entIcon(c)}" alt="">` : ''}</div>
          <div class="lb">${c.icon ? `<img src="${HG.entIcon(c)}" alt="">` : '<span></span>'}<span class="k">${esc(c.kind ?? c.typeLabel)}</span><span class="n">${esc(c.name)}</span></div></a>`;
        }).join('')}</div>`}</section>`).join('') || '<p class="dim">Nothing matches.</p>';
      const x = new URL(location.href); find ? x.searchParams.set('q', find) : x.searchParams.delete('q'); type !== 'all' ? x.searchParams.set('t', type) : x.searchParams.delete('t');
      history.replaceState(null, '', x);
    };
    $('find').addEventListener('input', (e) => { find = e.target.value.trim(); draw(); });
    $('types').addEventListener('click', (e) => { const b = e.target.closest('[data-t]'); if (b) { type = b.dataset.t; draw(); } });
    draw();
    $('grid').addEventListener('click', (e) => { if (e.target.closest('a[href^="#"]')) { try { sessionStorage.setItem(scrollKey(), String(scrollY)); } catch {} } });
    const y = +(sessionStorage.getItem(scrollKey()) || 0);
    scrollTo(0, y);
  }

  function entry(id) {
    const c = d.cards[id], e = p.entries[id], m = ent.get(id);
    if (!c || !e) { main.innerHTML = `<div class="sheet">${HG.pageHead('glossary', `Glossary · ${esc(u.loc)} · ${esc(u.mission)}`, 'Not found', `<a class="alllink" href="glossary.html?u=${unit}">All entries</a>`)}<p class="lead">No entry ${esc(id)} in this mission.</p></div>`; return; }
    const listHref = `glossary.html?u=${unit}`;
    const hasMap = d.hasMap && m && m.locs.length;
    const floors = hasMap ? [...new Set(m.locs.map((l) => l[0]))] : [];
    main.innerHTML = `<div class="sheet t-${c.type}">
      ${HG.pageHead('glossary', `Glossary · ${esc(u.loc)} · ${esc(u.mission)}`, c.name, `<span class="typetag">${c.icon ? `<img src="${HG.entIcon(c)}" alt="">` : ''}${esc(c.typeLabel)}${c.kind ? ` · ${esc(c.kind)}` : ''}</span> <a class="alllink" href="${listHref}">All entries</a> <a class="alllink" href="${listHref}&t=${c.type}">${esc(TYPES[c.type])} list</a>`)}
      <div class="ent${hasMap ? '' : ' nomap'}">
        <div class="col">
          ${c.image ? `<img class="hero" src="${c.image}" alt="${esc(c.name)}">` : ''}
          ${c.facts?.length ? `<ul class="facts">${c.facts.map((f) => `<li>${esc(f)}</li>`).join('')}</ul>` : ''}
          ${e.wiki ? `<p class="small" style="margin-top:.6rem"><a href="${esc(e.wiki)}" rel="noreferrer">Hitman wiki page${HG.lib('external', 'tx')}</a></p>` : ''}
        </div>
        <div class="col">
          ${e.paras.length ? `<h2>About</h2>${e.paras.map((x) => `<p>${HG.refsIn(d.cards, x)}</p>`).join('')}` : ''}
          ${e.notes.length ? `<h2>Map notes</h2><ul class="notes">${e.notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}
          <h2>Used in the route <span class="dim">${e.used.length || ''}</span></h2>
          ${e.used.length ? `<div class="used">${e.used.map((x) => { const [r, ...t] = x.label.split(': '); return `<a href="${x.href}"><span class="r">${esc(r)}</span><span>${esc(t.join(': '))}</span></a>`; }).join('')}</div>` : '<p class="dim small">No step of the route names it.</p>'}
        </div>
        ${hasMap ? `<div class="col side">
          <h2>On the map</h2>
          <div class="mapwrap mini" id="mini"></div><div class="minicap">${m.locs.length} location${m.locs.length > 1 ? 's' : ''} · floor${floors.length > 1 ? 's' : ''} ${floors.join(', ')}. <a href="map.html?u=${unit}&focus=${encodeURIComponent(id)}">Open on the map</a></div>
        </div>` : ''}
      </div>
      ${hasMap ? '' : `<p class="dim small" style="margin-top:1rem">${!d.hasMap ? 'This mission has no floor plan in the guide.' : 'No marker on the map: no source gives its place.'}</p>`}</div>`;
    HG.wikiIcons(main);
    scrollTo(0, 0);
    if (hasMap) {
      const el = document.getElementById('mini');
      mapApi = HG.createMap(el, d.map);
      mapApi.showSet([id]); mapApi.highlight(id);
      if (!floors.includes(mapApi.floor)) mapApi.floorStep(d.map.floors.indexOf(floors[0]) - d.map.floors.indexOf(mapApi.floor));
    }
  }
  function route() {
    const id = decodeURIComponent(location.hash.slice(1));
    if (id && /^[a-z]+\/[a-z0-9-]+$/.test(id)) entry(id); else list();
    HG.hideCard?.();
    document.body.dataset.ready = '1';
  }
  window.addEventListener('hashchange', route);
  route();
})();
