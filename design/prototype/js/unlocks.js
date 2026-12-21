// Unlocks: the mastery track (levels 1 to max as a segmented bar: reached levels white, the next level to reach red,
// each level's unlock in a fixed read-out), the mastery table, then the challenge items with their challenge and the
// step that pays it. The level is recounted from the synced XP plus the XP of challenges ticked in this browser.
// Nothing reloads on resize: narrow screens drop columns with CSS.
(async function () {
  'use strict';
  const esc = HG.esc, fmt = HG.fmt;
  const unit = HG.param('u');
  HG.ctx = { section: 'unlocks', unit };
  const u = await HG.shell({ section: 'unlocks', unit });
  const main = document.getElementById('main');
  if (!u?.inPrototype) { await HG.noUnit(main, 'unlocks', 'Unlocks'); return; }
  const { d, p } = await HG.loadUnit(unit);
  const base = new Set(d.baseline);
  const max = d.maxLevel, levels = p.unlocks.mastery, per = d.xpPerLevel;
  const byLevel = new Map(); levels.forEach((l) => byLevel.set(l.level, [...(byLevel.get(l.level) ?? []), l]));
  let peek = null;

  const doneSet = () => HG.store.done(unit, d.baseline);
  const earnedXp = () => [...doneSet()].filter((c) => !base.has(c)).reduce((a, c) => a + (d.challenges[c]?.xp ?? 0), 0);
  /** Level now, XP still needed to the top and to the next level, and the run of the route that reaches the next level. */
  function state() {
    const left = Math.max(0, (d.xpNeeded ?? 0) - earnedXp());
    if (d.masteryLevel == null || d.masteryLevel >= max || !per) return { lv: d.masteryLevel, left, toNext: 0, run: null };
    const lv = left <= 0 ? max : Math.max(d.masteryLevel, max - Math.ceil(left / per));
    if (lv >= max) return { lv, left: 0, toNext: 0, run: null };
    const toNext = left - (max - lv - 1) * per;
    // Walk the route's runs in order and add the XP of the open challenges each one pays, until the next level is reached.
    const done = doneSet(), got = new Set(); let gain = 0, run = null;
    for (const r of d.runs) {
      for (const l of r.legs) for (const c of l.earns) if (!done.has(c) && !got.has(c)) { got.add(c); gain += d.challenges[c]?.xp ?? 0; }
      if (gain >= toNext) { run = r; break; }
    }
    return { lv, left, toNext, run };
  }

  function masteryHtml() {
    return `<section aria-label="Mastery track">
      <h2 style="text-transform:uppercase;font-weight:800;margin-bottom:.6rem">Mastery <span class="dim small" id="mxp"></span></h2>
      ${levels.length ? `<div class="mtrack" id="track" style="--lv:${max}" role="group" aria-label="Mastery levels 1 to ${max}. Arrow keys move between them."></div>
      <div class="mscale"><span>Level 1</span><span id="mwhere"></span><span>Level ${max}</span></div>
      <div class="mread" id="mread" aria-live="polite"></div>`
      : `<p class="lead">The guide's data has no list of mastery unlocks for this location${d.masteryLevel != null ? `; you are at mastery ${d.masteryLevel} of ${max}` : ''}.</p>`}
    </section>`;
  }
  main.innerHTML = `<div class="sheet">
    ${HG.pageHead('unlocks', `${esc(u.loc)} · ${esc(u.mission)}`, 'Unlocks', d.noMastery ? 'The guide tracks no mastery for this map; challenge items only come from their challenge.' : 'Mastery rewards come with the level; challenge items only come from their challenge.')}
    ${d.noMastery ? '' : masteryHtml()}
    <div id="mtable"></div>
    <section aria-label="Challenge items"><h2 style="text-transform:uppercase;font-weight:800;margin:1.5rem 0 .5rem">Challenge items <span class="dim small" id="isum"></span></h2><div id="items"></div></section>
  </div>`;
  const $ = (id) => document.getElementById(id);

  function track(S) {
    const tr = $('track'); if (!tr) return;
    const focusN = tr.contains(document.activeElement) ? +document.activeElement.dataset.lv : null;
    const nextN = S.lv < max ? S.lv + 1 : null;
    tr.innerHTML = Array.from({ length: max }, (_, i) => i + 1).map((n) => {
      const ls = byLevel.get(n) ?? [], c = ls[0] && d.cards[ls[0].ref];
      return `<button type="button" class="lv${n <= S.lv ? ' got' : ''}${n === nextN ? ' next' : ''}" data-lv="${n}" tabindex="${n === (focusN ?? nextN ?? max) ? 0 : -1}" aria-pressed="${peek === n && pinnedLv === n}"
        aria-label="Level ${n}${n <= S.lv ? ', reached' : n === nextN ? `, next: ${fmt(S.toNext)} XP to go` : ''}${ls.length ? `: ${ls.map((l) => d.cards[l.ref]?.name ?? l.ref).join(', ')}` : ''}"><span class="no">${n}</span><span class="ic">${ls.length > 1 ? `<i>+${ls.length - 1}</i>` : ''}${c?.icon ? `<img class="wk" src="${HG.entIcon(c)}" alt="">` : ''}</span></button>`;
    }).join('');
    if (focusN) tr.querySelector(`[data-lv="${focusN}"]`)?.focus({ preventScroll: true });
    $('mwhere').innerHTML = S.lv >= max ? 'All levels reached' : `You are at level ${S.lv} · <b>${fmt(S.toNext)} XP</b> to level ${S.lv + 1}`;
  }
  let pinnedLv = null;
  function read(S = state()) {
    const r = $('mread'); if (!r) return;
    const n = peek ?? Math.min(max, S.lv + 1), ls = byLevel.get(n) ?? [];
    const k = n <= S.lv ? 'Reached' : n === S.lv + 1 ? 'Next level' : 'Later level';
    const right = n === S.lv + 1 ? `<b>${fmt(S.toNext)} XP</b> to go${S.run ? `<br><span class="dim">${esc(HG.runLabel(S.run))} gets you there</span>` : ''}`
      : n > S.lv ? `<b>${fmt(S.left - (max - n) * per)} XP</b> to go` : '';
    r.innerHTML = `<div class="lvl">${n}</div><div><div class="k">${k}</div>${ls.length ? ls.map((l) => `${HG.ref(d.cards, l.ref)} <span class="dim small">${esc(l.type)}</span>`).join(' · ') : '<span class="dim">No unlock listed at this level</span>'}</div><div class="xp">${right}</div>`;
  }
  function table(S) {
    if (!levels.length) return;
    $('mtable').innerHTML = `<table class="tbl un"><thead><tr><th class="r lvc">Level</th><th>Unlock</th><th class="type">Type</th><th class="stc">State</th></tr></thead><tbody>${levels.map((l) => {
      const got = l.level <= S.lv, nx = l.level === S.lv + 1;
      return `<tr class="${got ? 'got' : ''}${nx ? ' next' : ''}"><td class="r">${l.level}</td><td>${HG.ref(d.cards, l.ref)}</td><td class="type">${esc(l.type)}</td><td>${got ? '<span class="st">Unlocked</span>' : nx ? `<span class="tag alert">Next · ${fmt(S.toNext)} XP</span>` : '<span class="st">Locked</span>'}</td></tr>`;
    }).join('')}</tbody></table>`;
  }
  function items() {
    const done = doneSet();
    const rows = p.unlocks.items.map((x) => ({ ...x, c: d.challenges[x.ch], s: p.challenges.find((y) => y.id === x.ch), pay: HG.payers(d, x.ch)[0] }));
    $('isum').textContent = `${rows.filter((x) => done.has(x.ch)).length} of ${rows.length} unlocked`;
    $('items').innerHTML = rows.length ? `<table class="tbl it"><thead><tr><th class="tick-c"><span class="sr">Done</span></th><th>Item</th><th class="chc">Challenge</th><th class="what">What to do</th><th class="rtc">Route</th></tr></thead><tbody>${rows.map((x) =>
        `<tr class="${done.has(x.ch) ? 'isdone' : ''}"><td><input type="checkbox" data-ch="${x.ch}"${done.has(x.ch) ? ' checked' : ''}${base.has(x.ch) ? ' disabled title="Done in your synced profile"' : ''} aria-label="Done: ${esc(x.c?.name ?? x.ch)}"></td>
        <td>${HG.ref(d.cards, x.ref)}</td><td>${HG.ref(d.cards, `challenge/${x.ch}`)}</td><td class="what small">${esc(x.s?.summary ?? '')}</td>
        <td class="small">${x.pay ? `<a href="${x.pay.href}">${esc(HG.runLabel(x.pay.run))} · step ${x.pay.leg.n}</a>` : `<span class="dim">${x.s?.cross ? 'cross-map' : 'not in route'}</span>`}</td></tr>`).join('')}</tbody></table>`
      : '<p class="dim">No challenge of this mission unlocks an item.</p>';
  }
  function draw() {
    const S = state();
    items();
    if (d.noMastery) return;
    track(S); table(S); read(S);
    if ($('mxp')) $('mxp').textContent = S.lv >= max ? `${S.lv} / ${max}` : `${S.lv} / ${max} · ${fmt(S.left)} XP to level ${max}`;
  }
  const tr = $('track');
  if (tr) {
    tr.addEventListener('mouseover', (e) => { const b = e.target.closest('.lv'); if (b && peek !== +b.dataset.lv) { peek = +b.dataset.lv; read(); } });
    tr.addEventListener('mouseleave', () => { if (!tr.contains(document.activeElement)) { peek = pinnedLv; read(); } });
    tr.addEventListener('focusin', (e) => { const b = e.target.closest('.lv'); if (b) { peek = +b.dataset.lv; read(); } });
    tr.addEventListener('click', (e) => { const b = e.target.closest('.lv'); if (b) { pinnedLv = +b.dataset.lv; tr.querySelectorAll('.lv').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); peek = pinnedLv; read(); } });
    tr.addEventListener('keydown', (e) => {
      const bs = [...tr.querySelectorAll('.lv')], i = bs.indexOf(document.activeElement); if (i < 0) return;
      const j = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: bs.length - 1 }[e.key]; if (j == null) return;
      e.preventDefault(); const b = bs[Math.max(0, Math.min(bs.length - 1, j))]; bs.forEach((x) => { x.tabIndex = -1; }); b.tabIndex = 0; b.focus();
    });
  }
  document.addEventListener('change', (e) => {
    const b = e.target; if (!b.dataset?.ch) return;
    const id = b.dataset.ch, on = b.checked;
    const s = doneSet(); on ? s.add(id) : s.delete(id); HG.store.setDone(unit, s);
    const c = d.challenges[id];
    HG.pageToast(`${on ? 'Ticked' : 'Unticked'}: ${c?.name}${on && c?.xp ? ` · +${fmt(c.xp)} XP` : ''}`, () => {
      const t = doneSet(); on ? t.delete(id) : t.add(id); HG.store.setDone(unit, t);
    });
  });
  // Every tick (here, on Play in another tab, or an Undo) redraws counts, level and XP, and keeps the focused box.
  window.addEventListener('hg:ticks', (e) => { if (e.detail === unit) { const id = document.activeElement?.dataset?.ch; draw(); if (id) document.querySelector(`input[data-ch="${id}"]`)?.focus({ preventScroll: true }); } });
  draw();
  HG.keys = [['/', 'Switch mission'], ['← →', 'Move along the mastery track (when it has focus)'], ['?', 'This list'], ['Esc', 'Close']];
  document.body.dataset.ready = '1';
})();
