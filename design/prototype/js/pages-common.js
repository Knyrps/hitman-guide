// Helpers shared by Challenges, Unlocks, Map, Glossary and Achievements (not Play).
(function () {
  'use strict';
  const HG = (window.HG = window.HG || {});
  const esc = HG.esc;

  /** Unit data (data/<u>.json, written by extract.mjs) plus its page data (data/pages/<u>.json, extract-pages.mjs). */
  HG.loadUnit = async (u) => {
    const [d, p] = await Promise.all([HG.json(`data/${u}.json`), HG.json(`data/pages/${u}.json`)]);
    HG.cards = d.cards;
    return { d, p };
  };
  /** The icon of an entity shown outside the map canvas: always a wiki icon (HG.linkIcon in shell.js), never a HITMAPS
   *  one. Entities without an icon in the data (saves) get none. */
  HG.entIcon = (c) => (c?.icon ? HG.linkIcon(c) : null);
  /** The one way an entity link is written outside Play: type colour, its wiki icon, hover card, glossary target. */
  HG.ref = (cards, id, label) => {
    const c = cards[id];
    if (!c) return esc(label ?? id);
    const ic = HG.entIcon(c);
    return `<a class="ref ref-${c.type}" href="${c.url}" data-ref="${id}">${ic ? `<img class="ico" src="${ic}" alt="">` : ''}${esc(label ?? c.name)}</a>`;
  };
  /** Raw [[type/slug|label]] left in a few built texts (save summaries) becomes a proper link. */
  HG.refsIn = (cards, html) => String(html ?? '').replace(/\[\[([a-z]+\/[a-z0-9-]+)(?:\|([^\]]+))?\]\]/g, (_, id, label) => HG.ref(cards, id, label));
  /** Link into a Play step. legKey is the step's key ("run-2-holes"), the hash takes the part after the run id. */
  HG.stepHref = (u, runId, legKey) => `play.html?u=${u}#/${runId}/step/${legKey.slice(runId.length + 1)}`;
  /** Every step of the unit that pays challenge c, in route order. */
  HG.payers = (d, c) => d.runs.flatMap((r, ri) => r.legs.filter((l) => l.earns.includes(c)).map((l) => ({ run: r, ri, leg: l, href: HG.stepHref(d.id, r.id, l.key) })));
  /** Toast on pages. It never covers a tick box or a row's name. From 1200 up it sits at the foot of the detail column
   *  (as on Play). Below, it goes right of the tick and name columns when there is room, otherwise full width at the
   *  lowest height where it covers no tick box and no name (over a row's description). It is placed again on scroll. */
  HG.pageToast = (text, undo) => {
    let h = document.querySelector('.pagetoast'); if (!h) { h = document.createElement('div'); h.className = 'pagetoast'; document.body.append(h); }
    HG.toast(h, text, undo);
    const place = () => {
      h.style.top = ''; h.style.bottom = '';
      const panel = innerWidth >= 1200 ? [...document.querySelectorAll('.split > .dpanel')].find((e) => e.getClientRects().length) : null;
      if (panel) { const r = panel.getBoundingClientRect(); h.style.left = `${r.left}px`; h.style.right = `${innerWidth - r.right}px`; h.dataset.at = 'panel'; return; }
      h.dataset.at = 'side';
      const prot = [...document.querySelectorAll('main input[type=checkbox], main tr.row .rowbtn, main .it tbody td:nth-child(2) a')]
        .map((e) => e.getBoundingClientRect()).filter((r) => r.width && r.bottom > 0 && r.top < innerHeight);
      const right = Math.ceil(Math.max(0, ...prot.map((r) => r.right)));
      if (innerWidth - 16 - (right + 12) >= 240) { h.style.left = `${right + 12}px`; h.style.right = '16px'; return; }
      h.style.left = '16px'; h.style.right = '16px';
      const th = h.querySelector('.toast').offsetHeight;
      for (let y = innerHeight - 16 - th; y >= 56; y -= 2) {
        if (!prot.some((r) => r.bottom > y - 2 && r.top < y + th + 2)) { h.style.top = `${y}px`; h.style.bottom = 'auto'; return; }
      }
    };
    place();
    if (!h.dataset.follow) { h.dataset.follow = '1'; addEventListener('scroll', () => { if (h.querySelector('.toast.show')) place(); }, { passive: true }); }
  };
  /** Narrow screens drop table columns. A <col data-hide="959"> column is removed, cells included, when the viewport is
   *  at most that wide (hiding cells with CSS would shift the cells after them into the wrong column). Rows with one
   *  spanning cell get a smaller colspan. Pages call it after each render and re-render on HG.onBreak. */
  HG.fitTable = (root) => {
    for (const t of root.querySelectorAll('table')) {
      const cols = [...t.querySelectorAll('colgroup > col')];
      const drop = cols.map((c, i) => (c.dataset.hide && innerWidth <= +c.dataset.hide ? i : -1)).filter((i) => i >= 0);
      if (!drop.length) continue;
      for (const tr of t.querySelectorAll('tr')) {
        const cells = [...tr.children];
        if (cells.length === 1 && cells[0].colSpan > 1) { cells[0].colSpan = cells[0].colSpan - drop.length; continue; }
        if (cells.length !== cols.length) continue;
        drop.forEach((i) => cells[i].remove());
      }
      drop.forEach((i) => cols[i].remove());
    }
  };
  const BREAKS = [767, 959, 1199, 1439];
  let lastBand = BREAKS.findIndex((b) => innerWidth <= b);
  HG.onBreak = (fn) => addEventListener('resize', () => { const b = BREAKS.findIndex((x) => innerWidth <= x); if (b !== lastBand) { lastBand = b; fn(); } });
  HG.runLabel = (r) => r.title.split(':')[0];

  /** Up/Down moves the selection through a table's row buttons (CI: arrow keys move the selection). */
  HG.rowKeys = (box, btnSel, onPick) => box.addEventListener('keydown', (e) => {
    if (!e.target.matches(btnSel) || !['ArrowDown', 'ArrowUp'].includes(e.key)) return;
    const bs = [...box.querySelectorAll(btnSel)].filter((b) => b.offsetParent), i = bs.indexOf(e.target), b = bs[i + (e.key === 'ArrowDown' ? 1 : -1)];
    e.preventDefault(); if (b) onPick(b);
  });
  HG.pageHead = (role, kicker, title, sub) => `<div class="pagehead"><div class="box">${HG.icon(role) || ''}</div><div><div class="kicker">${kicker}</div><h1>${esc(title)}</h1>${sub ? `<div class="sub">${sub}</div>` : ''}</div></div>`;
  /** A unit page without a unit, or a unit outside the prototype: say so and offer the ones that exist. */
  HG.noUnit = async (main, section, title) => {
    const home = await HG.home();
    const page = { challenges: 'challenges.html', unlocks: 'unlocks.html', map: 'map.html', glossary: 'glossary.html' }[section];
    main.innerHTML = `<div class="sheet">${HG.pageHead(section, 'Pick a mission', title)}<p class="lead">This page belongs to one mission. The prototype holds these four:</p>
      <div class="dpanel" style="max-width:32rem"><div class="runs">${home.units.filter((v) => v.inPrototype).map((v) => `<a href="${page}?u=${v.id}"><span class="rt"><b>${esc(v.loc)}</b>${esc(v.mission)}</span></a>`).join('')}</div></div></div>`;
  };
})();
