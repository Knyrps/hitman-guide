// Challenges: chips per category with done / total, open-or-all switch, filter, one table (tick, name, what to do,
// progress, XP, reward, the step that pays it) and a detail panel. Ticks are the same localStorage list Play uses.
(async function () {
  'use strict';
  const esc = HG.esc, fmt = HG.fmt;
  const unit = HG.param('u');
  HG.ctx = { section: 'challenges', unit };
  const u = await HG.shell({ section: 'challenges', unit });
  const main = document.getElementById('main');
  if (!u?.inPrototype) { await HG.noUnit(main, 'challenges', 'Challenges'); return; }
  const { d, p } = await HG.loadUnit(unit);
  const base = new Set(d.baseline);
  const list = p.challenges.map((c) => ({ ...c, ...d.challenges[c.id], payers: HG.payers(d, c.id) }));
  const cats = [...new Set(list.map((c) => c.cat))];
  const catIcon = (cat) => HG.entIcon(d.cards[`challenge/${list.find((c) => c.cat === cat).id}`]);
  const q = new URLSearchParams(location.search);
  let cat = cats.includes(q.get('cat')) ? q.get('cat') : 'all', show = q.get('show') === 'all' ? 'all' : (q.get('show') ?? localStorage.getItem('hg:ch:show') ?? 'open'), find = q.get('q') ?? '';
  let sel = q.get('c') ?? null;
  // Column sort (CI table rule: click a head to sort, the library arrow shows the direction). '' = route order.
  let sort = /^-?(name|xp)$/.test(q.get('sort') ?? '') ? q.get('sort') : '';
  let done = HG.store.done(unit, d.baseline);
  const stay = new Set();   // ticked here while "Open only" is on: stays in place until the filter changes, so rows do not jump

  main.innerHTML = `<div class="sheet">
    ${HG.pageHead('challenges', `${esc(u.loc)} · ${esc(u.mission)}`, 'Challenges', 'Tick a challenge when it pops. Ticks are shared with Play and stay in this browser.')}
    <div class="sumline" id="sum"></div>
    <div class="toolbar">
      <div class="grp" role="group" aria-label="Category" id="cats"></div>
    </div>
    <div class="toolbar">
      <div class="grp" role="group" aria-label="Show"><button type="button" class="chip" data-show="open">Open only</button><button type="button" class="chip" data-show="all">All</button></div>
      <span class="srch">${HG.lib('search')}<input class="field" id="find" type="search" placeholder="Filter by name or text" aria-label="Filter challenges" value="${esc(find)}"></span>
    </div>
    <div class="split"><div id="tbox"></div><aside class="dpanel" id="detail" aria-live="polite"></aside></div>
  </div>`;
  const $ = (id) => document.getElementById(id);

  function url() {
    const x = new URL(location.href), s = (k, v) => (v ? x.searchParams.set(k, v) : x.searchParams.delete(k));
    s('cat', cat === 'all' ? '' : cat); s('show', show === 'open' ? '' : show); s('q', find); s('c', sel); s('sort', sort);
    history.replaceState(null, '', x);
  }
  const routeCell = (c) => {
    const f = c.payers[0];
    if (f) return `<a href="${f.href}">${esc(HG.runLabel(f.run))} · step ${f.leg.n}</a>${c.payers.length > 1 ? ` <span class="dim">+${c.payers.length - 1}</span>` : ''}`;
    return `<span class="dim">${c.cross ? 'cross-map' : 'not in route'}</span>`;
  };
  const matches = (c) => (cat === 'all' || c.cat === cat) && (show === 'all' || !done.has(c.id) || stay.has(c.id)) &&
    (!find || `${c.name} ${c.summary}`.toLowerCase().includes(find.toLowerCase()));

  function draw() {
    done = HG.store.done(unit, d.baseline);
    const open = list.filter((c) => !done.has(c.id));
    $('sum').innerHTML = `<span><b>${list.length - open.length}</b> of ${list.length} done</span><span><b>${fmt(open.reduce((a, c) => a + (c.xp ?? 0), 0))}</b> XP open</span>` +
      `<span><b>${open.filter((c) => c.reward).length}</b> item unlocks open</span>` + (d.masteryLevel != null && d.hasMap ? `<span>Mastery <b>${d.masteryLevel} / ${d.maxLevel}</b></span>` : '');
    $('cats').innerHTML = [['all', 'All', list], ...cats.map((k) => [k, k, list.filter((c) => c.cat === k)])].map(([k, l, xs]) =>
      `<button type="button" class="chip" data-cat="${esc(k)}" aria-pressed="${cat === k}">${k !== 'all' && catIcon(k) ? `<img class="ico" src="${catIcon(k)}" alt="">` : ''}${esc(l)}<span class="n">${xs.filter((c) => done.has(c.id)).length} / ${xs.length}</span></button>`).join('');
    document.querySelectorAll('[data-show]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.show === show)));
    const rows = list.filter(matches);
    if (sort) { const k = sort.replace('-', ''), dir = sort.startsWith('-') ? -1 : 1; rows.sort((a, b) => dir * (k === 'xp' ? (a.xp ?? 0) - (b.xp ?? 0) : a.name.localeCompare(b.name))); }
    const byCat = cat === 'all' ? cats.map((k) => [k, rows.filter((c) => c.cat === k)]).filter((x) => x[1].length) : [[cat, rows]];
    $('tbox').innerHTML = rows.length ? `<table class="tbl ch"><colgroup><col class="tick-c"><col class="c-name"><col class="c-what" data-hide="767"><col class="c-xp"><col class="c-rew" data-hide="959"><col class="c-route"></colgroup>
      <thead><tr><th><span class="sr">Done</span></th>${sortTh('name', 'Challenge', '')}<th class="what">What to do</th>${sortTh('xp', 'XP', 'r')}<th class="rew">Reward</th><th>Route</th></tr></thead>
      ${byCat.map(([k, xs]) => `<tbody>${cat === 'all' ? `<tr class="cathead"><td colspan="6">${catIcon(k) ? `<img src="${catIcon(k)}" alt="">` : ''}${esc(k)} · ${list.filter((c) => c.cat === k && done.has(c.id)).length} / ${list.filter((c) => c.cat === k).length}</td></tr>` : ''}
        ${xs.map((c) => `<tr class="row${done.has(c.id) ? ' isdone' : ''}" data-c="${c.id}" id="c-${c.id}" aria-selected="${sel === c.id}">
          <td><input type="checkbox" data-ch="${c.id}"${done.has(c.id) ? ' checked' : ''}${base.has(c.id) ? ' disabled title="Done in your synced profile"' : ''} aria-label="Done: ${esc(c.name)}"></td>
          <td><button type="button" class="rowbtn nm" data-c="${c.id}">${esc(c.name)}</button><div class="sub sub-what">${esc(c.summary)}${c.progress && !done.has(c.id) ? ` <span class="tag">${esc(c.progress)}</span>` : ''}</div>${c.reward ? `<div class="sub sub-rew"><span class="lbl">Reward</span> ${rewardHtml(c)}</div>` : ''}</td>
          <td class="what">${esc(c.summary)}${c.progress && !done.has(c.id) ? `<span class="tag">${esc(c.progress)}</span>` : ''}</td>
          <td class="r">${c.xp ? fmt(c.xp) : ''}</td>
          <td class="rew">${c.reward ? rewardHtml(c) : ''}</td>
          <td class="route">${routeCell(c)}</td></tr>${sel === c.id ? `<tr class="dprow"><td colspan="6"><div class="dpanel">${detail(c)}</div></td></tr>` : ''}`).join('')}</tbody>`).join('')}</table>`
      : `<p class="dim">${show === 'open' && list.filter((c) => cat === 'all' || c.cat === cat).every((c) => done.has(c.id)) ? 'Everything in this category is done. Switch to "All" to see it.' : 'No challenge matches the filter.'}</p>`;
    HG.fitTable($('tbox'));
    const c = list.find((x) => x.id === sel);
    $('detail').innerHTML = c ? detail(c) : '<div class="kicker">Challenge</div><p class="dim">Pick a challenge to see every step of the route that pays it.</p>';
    url();
  }
  function sortTh(k, label, cls) {
    const dir = sort === k ? 'ascending' : sort === `-${k}` ? 'descending' : null;
    return `<th class="${cls} sortable"${dir ? ` aria-sort="${dir}"` : ''}><button type="button" class="sorth" data-sort="${k}">${label}${dir ? HG.lib(dir === 'ascending' ? 'sort-asc' : 'sort-desc', 's12') : ''}</button></th>`;
  }
  function rewardHtml(c) { const rw = p.challenges.find((x) => x.id === c.id).reward; return rw ? HG.ref(d.cards, rw) : esc(c.reward); }
  function detail(c) {
    const card = d.cards[`challenge/${c.id}`], rw = p.challenges.find((x) => x.id === c.id).reward;
    return `${card?.image ? `<img class="pic" src="${card.image}" alt="">` : ''}
      <div><div class="kicker">${esc(c.cat)}</div><h2>${esc(c.name)}</h2></div>
      <div>${done.has(c.id) ? `<span class="tag ok">Done${base.has(c.id) ? ' in your profile' : ''}</span>` : '<span class="tag inv">Open</span>'}${c.progress && !done.has(c.id) ? ` <span class="tag">Progress ${esc(c.progress)}</span>` : ''}${c.cross ? ' <span class="tag">Counts across maps</span>' : ''}</div>
      <p>${esc(c.summary)}</p>
      <dl><dt>XP</dt><dd>${c.xp ? fmt(c.xp) : 'none listed'}</dd><dt>Reward</dt><dd>${rw ? HG.ref(d.cards, rw) : c.reward ? esc(c.reward) : 'none'}</dd></dl>
      <div><h3 style="margin-bottom:.3rem">Paid in the route</h3>${c.payers.length ? `<div class="runs">${c.payers.map((x) => `<a href="${x.href}"><span class="rt"><b>${esc(HG.runLabel(x.run))} · ${x.leg.n}</b>${esc(x.leg.do)}</span></a>`).join('')}</div>` : `<p class="dim small">${c.cross ? 'Counts across all maps; no single step pays it.' : 'No step of this route pays it.'}</p>`}</div>
      <div class="links"><a href="${card?.url ?? '#'}">Glossary entry</a></div>`;
  }
  // The picked row stays where it was on screen (below 1200 the detail opens under it and the old one closes above).
  function pick(id, focus = true) {
    const before = document.getElementById(`c-${id}`)?.getBoundingClientRect().top;
    sel = id; draw();
    const tr = document.getElementById(`c-${id}`); if (!tr) return;
    if (focus) tr.querySelector('.rowbtn')?.focus({ preventScroll: true });
    if (before != null) { const dy = tr.getBoundingClientRect().top - before; if (Math.abs(dy) >= 1) scrollBy({ top: dy, behavior: 'instant' }); }
    tr.scrollIntoView({ block: 'nearest' });
  }

  $('cats').addEventListener('click', (e) => { const b = e.target.closest('[data-cat]'); if (b) { cat = b.dataset.cat; stay.clear(); draw(); } });
  document.querySelectorAll('[data-show]').forEach((b) => b.addEventListener('click', () => { show = b.dataset.show; stay.clear(); localStorage.setItem('hg:ch:show', show); draw(); }));
  $('find').addEventListener('input', (e) => { find = e.target.value.trim(); draw(); });
  $('tbox').addEventListener('click', (e) => {
    const h = e.target.closest('.sorth');
    if (h) { const k = h.dataset.sort, first = k === 'xp' ? `-${k}` : k, second = first.startsWith('-') ? k : `-${k}`; sort = sort === first ? second : sort === second ? '' : first; draw(); document.querySelector(`.sorth[data-sort="${k}"]`)?.focus({ preventScroll: true }); return; }
    const b = e.target.closest('.rowbtn'); if (b) pick(b.dataset.c);
  });
  HG.rowKeys($('tbox'), '.rowbtn', (b) => pick(b.dataset.c));
  document.addEventListener('change', (e) => {
    const b = e.target; if (!b.dataset?.ch) return;
    stay.add(b.dataset.ch);
    const s = HG.store.done(unit, d.baseline); b.checked ? s.add(b.dataset.ch) : s.delete(b.dataset.ch);
    HG.store.setDone(unit, s);
    const c = list.find((x) => x.id === b.dataset.ch);
    HG.pageToast(`${b.checked ? 'Ticked' : 'Unticked'}: ${c.name}${b.checked && c.xp ? ` · +${fmt(c.xp)} XP` : ''}`, () => {
      const t = HG.store.done(unit, d.baseline); b.checked ? t.delete(c.id) : t.add(c.id); HG.store.setDone(unit, t);
    });
  });
  // Keep the checkbox in focus after a redraw caused by its own tick.
  window.addEventListener('hg:ticks', (e) => { if (e.detail !== unit) return; const id = document.activeElement?.dataset?.ch; draw(); if (id) document.querySelector(`input[data-ch="${id}"]`)?.focus({ preventScroll: true }); });
  HG.onBreak(draw);
  draw();
  if (sel) document.getElementById(`c-${sel}`)?.scrollIntoView({ block: 'center' });
  HG.keys = [['/', 'Switch mission'], ['↑ ↓', 'Move through the table'], ['?', 'This list'], ['Esc', 'Close']];
  document.body.dataset.ready = '1';
})();
