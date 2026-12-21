// All maps (home): Continue row, the journey bar, kind filters and sort, then the grouped mission table with a detail
// panel (sticky from 1200 up, under the selected row below that). Numbers are recounted live (js/progress-all.js), so a
// tick made on Play or Challenges moves the bar.
(async function () {
  'use strict';
  const esc = HG.esc, fmt = HG.fmt;
  HG.ctx = { section: 'home', unit: null };
  await HG.shell({ section: 'home' });
  const all = await HG.allData();
  const main = document.getElementById('main');
  const LS = { kinds: 'hitman-guide:kinds', sort: 'hitman-guide:sort', hide: 'hitman-guide:hidedone', fold: 'hg:home:fold', sel: 'hg:home:sel', seen: 'hg:home:seen' };
  const get = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
  const put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
  const KINDS = [['story', 'Story missions'], ['escalations', 'Escalations'], ['extra', 'Extra missions']];
  const SORTS = [['story', 'Story order'], ['steps', 'Fewest steps left'], ['runs', 'Fewest runs left'], ['open', 'Most open challenges'], ['xp', 'Most XP left'], ['value', 'Most challenges per step']];
  const ASC = { steps: 1, runs: 1, open: -1, xp: -1, value: -1 };
  const KEY = { steps: 'stepsLeft', runs: 'runsLeft', open: 'open', xp: 'xpLeft', value: 'value' };
  const savedKinds = get(LS.kinds, {});
  const on = Object.fromEntries(KINDS.map(([k]) => [k, savedKinds[k] ?? true]));
  let sort = localStorage.getItem(LS.sort) ?? 'story'; if (sort.startsWith('"')) sort = JSON.parse(sort);
  if (!SORTS.some((s) => s[0] === sort)) sort = 'story';
  let hide = !!localStorage.getItem(LS.hide);
  const fold = new Set(get(LS.fold, []));
  let sel = get(LS.sel, null), pinned = null, peek = null, J = null;
  const GAMES = [...new Set(all.locations.map((l) => l.game))];
  const unitById = new Map(all.units.map((u) => [u.id, u]));
  const locById = new Map(all.locations.map((l) => [l.id, l]));
  // Three-letter codes for the journey bar's labels where the name does not fit (the full name is in the read-out).
  const CODES = { 'ica-facility': 'ICA', paris: 'PAR', sapienza: 'SAP', marrakesh: 'MAR', bangkok: 'BAN', colorado: 'COL', hokkaido: 'HOK',
    'hawkes-bay': 'HAW', miami: 'MIA', 'santa-fortuna': 'SFO', mumbai: 'MUM', 'whittleton-creek': 'WHI', 'ambrose-island': 'AMB',
    'isle-of-sgail': 'SGA', 'new-york': 'NYC', 'haven-island': 'HAV', dubai: 'DUB', dartmoor: 'DAR', berlin: 'BER', chongqing: 'CHO',
    mendoza: 'MEN', 'carpathian-mountains': 'CAR', himmelstein: 'HIM', singapore: 'HAN', siberia: 'SIB' };
  const code = (l) => CODES[l.id] ?? l.name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/^(The|Isle of) /, '').slice(0, 3).toUpperCase();

  // ---- Codename 47 chain, read from the data: runs titled "Codename 47, step N" pay step N; step 1 is the chain
  // challenge no such run pays (The Red Dragon). A chain run counts only once the step before it is done.
  const CHAIN = [];
  for (const [uid, m] of Object.entries(all.meta)) for (const r of m.runs) {
    const k = r.title.match(/Codename 47, step (\d+)/); if (!k) continue;
    const c = r.steps.flatMap((s) => s.earns).find((x) => m.challenges[x]?.category === 'Codename 47' && x !== 'codename-47');
    CHAIN[+k[1]] = { uid, run: r.id, c };
  }
  for (const [uid, m] of Object.entries(all.meta)) for (const [c, v] of Object.entries(m.challenges)) {
    if (v.category === 'Codename 47' && c !== 'codename-47' && !CHAIN.some((s) => s?.c === c)) CHAIN[1] = { uid, c };
  }
  const chainName = (s) => `${all.meta[s.uid].challenges[s.c].name} (${unitById.get(s.uid)?.locName ?? s.uid})`;
  /** The chain step a run waits for, or null. */
  function waitsFor(uid, runId) {
    const i = CHAIN.findIndex((s) => s && s.uid === uid && s.run === runId);
    if (i < 2 || !CHAIN[i - 1]) return null;
    const prev = CHAIN[i - 1];
    return HG.store.done(prev.uid, all.meta[prev.uid].baseline).has(prev.c) ? null : prev;
  }
  /** A mission is blocked when every run it still has to play waits for another map. */
  const blocked = (uid) => { const n = J.nums.get(uid), open = n.runs.filter((r) => r.open && r.pays); return open.length > 0 && open.every((r) => waitsFor(uid, r.id)); };

  // The bar measures names and labels: wait for the type face (local file; at most a short wait) BEFORE the page is
  // written, so the block is laid out at its final height in the same task as it is inserted (no jump after the
  // first paint). fonts.ready alone can resolve before the face has even started loading, so ask for it explicitly.
  await Promise.race([Promise.all(['800 13px', '700 10px', '500 15px', '800 10px'].map((f) => document.fonts?.load(`${f} "Inter Tight"`))).catch(() => {}), new Promise((r) => setTimeout(r, 800))]);
  main.innerHTML = `<div class="sheet home">
    <div class="pagehead"><div class="box">${HG.icon('home')}</div><div><div class="kicker">Hitman mastery guide</div><h1>All maps</h1></div></div>
    <section class="cont" id="cont" aria-label="Continue"></section>
    <section class="jr" id="jr" aria-label="Progress over all maps">
      <div class="jr-top">
        <div class="jr-big"><div class="jr-kick"><span class="kicker">Route progress</span></div><div class="jr-pct" id="jpct"></div></div>
        <dl class="jr-score" id="jscore"></dl>
      </div>
      <div class="jr-new" id="jnew" role="status" hidden></div>
      <div class="jr-bar" id="jbar" role="group" aria-label="Locations in story order, sized by steps. Arrow keys move between them."></div>
      <div class="jr-read" id="jread" aria-live="polite"></div>
    </section>
    <div class="hm-tools" id="tools">
      <div class="toolbar">
        <div class="grp" role="group" aria-label="Kinds of mission to show and count"><span class="lbl">Show and count</span>${KINDS.map(([k, l]) => `<button type="button" class="chip" data-kind="${k}" aria-pressed="${on[k]}">${l}<span class="n" data-kn="${k}"></span></button>`).join('')}</div>
        <div class="grp"><label class="lbl" for="sortby">Sort</label><span class="sel"><select id="sortby">${SORTS.map(([v, t]) => `<option value="${v}"${v === sort ? ' selected' : ''}>${t}</option>`).join('')}</select></span></div>
        <div class="grp"><button type="button" class="chip" id="hidedone" aria-pressed="${hide}">Hide finished</button></div>
      </div>
    </div>
    <div class="split">
      <div id="tablebox"></div>
      <aside class="dpanel" id="detail" aria-live="polite"></aside>
    </div>
  </div>`;
  const $ = (id) => document.getElementById(id);
  const home = main.querySelector('.home');
  new ResizeObserver(() => home.style.setProperty('--tools-h', `${$('tools').offsetHeight}px`)).observe($('tools'));

  // ================= the journey bar =================
  // Each location is a run of ticks (3 px tick, 2 px gap, the game's segmented level bar): played steps white, open
  // steps dark. Widths come from one scale (ticks per step) for the whole bar, so every location is sized by its steps
  // in every game; a few tiny ones get a floor of 2 ticks (6 on touch, 24 px or more to tap). The games share one row
  // from 1280 px; below, each game starts a row and a small game joins the row before it when it fits.
  const TICK = 3, GAP = 2, P = TICK + GAP, SEGGAP = 6, GAMEGAP = 16;
  const touchUI = () => matchMedia('(pointer: coarse)').matches;
  let animate = !HG.reduced(), lay = null;
  const segW = (n) => n * P - GAP;

  function measureLabel(text) {
    const m = measureLabel.el ??= Object.assign(document.createElement('span'), { className: 'jr-measure' });
    if (!m.isConnected) $('jr').append(m);
    m.textContent = text; return Math.ceil(m.offsetWidth);
  }
  function computeLayout(JJ = J) {
    const bar = $('jbar');
    bar.style.paddingLeft = '0px';
    const br = bar.getBoundingClientRect(), off = Math.ceil(br.left) - br.left;   // ticks start on a whole pixel: crisp edges
    bar.style.paddingLeft = `${off}px`;
    const W = Math.floor(br.width - off);
    // Floor per location: 6 ticks (28 px: room for its code, and a 24 px tap target) on touch and wherever the games
    // stack (below 1280); 2 ticks on the one-row desktop bar, where codes that do not fit drop to a label row.
    // (Stacking starts at 1280, not 1100: between the two, one row was so tight that half the codes dropped.)
    const minT = touchUI() || innerWidth < 1280 ? 6 : 2;
    const rows = innerWidth < 1280;
    const gamesOf = (JJ) => GAMES.map((g) => {
      const ls = JJ.locs.filter((l) => l.game === g && l.t);
      const t = ls.reduce((a, l) => a + l.t, 0), d = ls.reduce((a, l) => a + l.d, 0);
      const pct = t ? `${Math.floor((d / t) * 100)}%` : '';
      return { g, ls, t, d, pct, label: measureLabel(`${g} ${pct}`) + 24, empty: !ls.length };
    });
    const ticks = (gm, k) => gm.ls.map((l) => Math.max(minT, Math.round(l.t * k)));
    const inner = (gm, k) => (gm.empty ? 0 : ticks(gm, k).reduce((a, n) => a + segW(n), 0) + SEGGAP * (gm.ls.length - 1));
    const box = (gm, k) => (gm.empty ? Math.max(gm.label, 150) : Math.max(inner(gm, k), gm.label));
    const rowW = (gs, k) => gs.reduce((a, gm) => a + box(gm, k), 0) + GAMEGAP * (gs.length - 1);
    /** The largest scale (ticks per step, at most 1) at which every row fits. */
    const solve = (games, rowOf) => {
      const fits = (k) => [...new Set(rowOf)].every((r) => rowW(games.filter((_, i) => rowOf[i] === r), k) <= W);
      let lo = 0, hi = 1;
      for (let i = 0; i < 40; i++) { const mid = (lo + hi) / 2; if (fits(mid)) lo = mid; else hi = mid; }
      return lo;
    };
    const games = gamesOf(JJ);
    let rowOf = games.map(() => 0);
    if (rows) {
      // Which games share a row is decided once, over every kind of mission, so switching kinds never re-packs the
      // rows and the block keeps its height: each game starts a row unless it fits after the one before.
      const ga = gamesOf(HG.journey(all, { story: true, escalations: true, extra: true }));
      const kA = solve(ga, ga.map((_, i) => i));
      let r = 0, used = 0;
      rowOf = ga.map((gm, i) => { const w = box(gm, kA); if (i && used + GAMEGAP + w <= W) { used += GAMEGAP + w; return r; } if (i) r++; used = w; return r; });
    }
    const k = solve(games, rowOf);
    const out = games.map((gm, i) => ({ ...gm, n: ticks(gm, k), w: box(gm, k), row: rowOf[i] }));
    if (!rows) {                              // the few pixels left over go to the game boxes, so the rules end flush right
      let slack = W - out.reduce((a, gm) => a + gm.w, 0) - GAMEGAP * (out.length - 1);
      for (let i = 0; slack > 0; i = (i + 1) % out.length, slack--) out[i].w++;
    }
    return { k, W, rows, games: out };
  }

  const reserveFor = { key: null, rs: [] };
  function drawJourney() {
    // The label rows a game row reserves are the most any selection of kinds needs, so switching kinds never changes
    // the block's height: with a kind switched off, the bar is first laid out over every kind to measure them.
    // Measured once per width over every selection (7 of them) and kept.
    const key = `${$('jbar').clientWidth}`;
    if (reserveFor.key !== key) {
      const rs = [];
      for (let m = 1; m < 8; m++) {
        const sel = { story: !!(m & 1), escalations: !!(m & 2), extra: !!(m & 4) }, JX = HG.journey(all, sel);
        paint(JX, computeLayout(JX)); fitNames();
        $('jbar').querySelectorAll('.jr-row').forEach((r, i) => { rs[i] = Math.max(rs[i] ?? 0, +r.style.getPropertyValue('--rlv') || 0); });
      }
      Object.assign(reserveFor, { key, rs });
    }
    const reserve = reserveFor.rs;
    lay = computeLayout();
    paint(J, lay); placeMark(); fitNames();
    $('jbar').querySelectorAll('.jr-row').forEach((r, i) => r.style.setProperty('--rlv', Math.max(+r.style.getPropertyValue('--rlv') || 0, reserve[i] ?? 0)));
    const bar = $('jbar');
    const segs = [...bar.querySelectorAll('.jr-seg')];
    const tab = segs.find((s) => s.dataset.loc === pinned) ?? segs.find((s) => s.classList.contains('next')) ?? segs[0];
    if (tab) tab.tabIndex = 0;
    if (animate) {
      animate = false;
      // The sweep: each played tick lights when a front moving left to right in about 500 ms reaches it (per row).
      const L0 = bar.getBoundingClientRect().left, BW = lay.W || 1;
      bar.querySelectorAll('.b i.on').forEach((t) => t.style.setProperty('--d', `${Math.round(((t.getBoundingClientRect().left - L0) / BW) * 480)}ms`));
      bar.querySelectorAll('.jr-seg.full .b').forEach((b) => { const r = b.getBoundingClientRect(); b.style.setProperty('--d', `${Math.round(((r.left - L0) / BW) * 480)}ms`); b.style.setProperty('--dur', `${Math.max(40, Math.round((r.width / BW) * 480))}ms`); });
      $('jr').classList.add('sweep');
      requestAnimationFrame(() => requestAnimationFrame(() => $('jr').classList.add('lit')));
      setTimeout(() => $('jr').classList.remove('sweep'), 1100);
    } else $('jr').classList.add('lit');
  }
  function paint(JJ, lay) {
    const next = JJ.next, nextGame = next?.game ?? null;
    const markGame = nextGame ?? lay.games.find((g) => !g.empty)?.g;
    const markRow = lay.games.find((g) => g.g === markGame)?.row ?? 0;
    const bar = $('jbar');
    bar.classList.toggle('rows', lay.rows);
    const html = lay.games.map((gm, gi) => {
      const lane = gm.row === markRow;      // one row carries the flag lane, so the height never depends on where he is
      const segs = gm.ls.map((l, i) => {
        const n = gm.n[i], full = l.d === l.t, dn = full ? n : l.d === 0 ? 0 : Math.min(n - 1, Math.max(1, Math.round((l.d / l.t) * n)));
        const ticks = full ? '' : Array.from({ length: n }, (_, j) => (j < dn ? '<i class="on"></i>' : '<i></i>')).join('');
        const isNext = next?.id === l.id;
        return `<button type="button" class="jr-seg${full ? ' full' : ''}${isNext ? ' next' : ''}" data-loc="${l.id}" data-dn="${dn}" tabindex="-1" style="width:${segW(n)}px"
          aria-current="${pinned === l.id}" aria-label="${esc(l.name)}: ${l.d} of ${l.t} steps played${isNext ? ', next up' : ''}">
          <span class="b">${ticks}${full ? '<span class="in"></span>' : ''}</span><span class="nm"></span></button>`;
      }).join('');
      return `${gi && gm.row !== lay.games[gi - 1].row ? '</div><div class="jr-row">' : ''}<div class="jr-game${lane ? ' lane' : ''}" data-game="${esc(gm.g)}" style="width:${gm.w}px"><div class="jr-scale"><b>${esc(gm.g)}</b><span>${gm.pct}</span></div>
        <div class="jr-segs">${segs || '<div class="jr-empty">None in this selection</div>'}${gm.g === markGame && next ? '<span class="jr-mark" id="jmark" aria-hidden="true"><i class="flag"></i></span>' : ''}</div></div>`;
    }).join('');
    bar.innerHTML = `<div class="jr-row">${html}</div>`;
  }
  function placeMark() {
    const mk = $('jmark'); if (!mk) return;
    const s = $('jbar').querySelector('.jr-seg.next'); if (!s) { mk.remove(); return; }
    const segsBox = s.parentElement.getBoundingClientRect(), sb = s.getBoundingClientRect();
    const dn = +s.dataset.dn;
    // The line sits in the gap after the last played tick (2 px gap, 2 px line); with nothing played, just before the segment.
    const x = Math.round(sb.left - segsBox.left + (dn ? dn * P - GAP : -4));
    mk.style.left = `${x}px`;
    const l = locById.get(s.dataset.loc), f = mk.querySelector('.flag'), room = $('jbar').getBoundingClientRect().right - (segsBox.left + x);
    f.textContent = `You are here · ${l.name}`;
    if (f.offsetWidth > room && f.offsetWidth > x + segsBox.left - $('jbar').getBoundingClientRect().left) f.textContent = l.name;
    mk.classList.toggle('flip', f.offsetWidth > room);
  }
  /** Every location gets a label: the full name, the name without "The" / "Isle of", or its code under the segment;
   *  where even the code does not fit, the code drops to a label row below, joined to its segment by a short tick.
   *  Dropped labels are placed right to left, each on the highest row where it overlaps no other label and its tick
   *  crosses none, so they never collide. Each game row reserves the label rows it needs. */
  function fitNames() {
    const fits = (el) => el.scrollWidth <= el.clientWidth + 1;
    const rowLv = new Map();
    for (const game of $('jbar').querySelectorAll('.jr-game')) {
      const segs = [...game.querySelectorAll('.jr-seg')], drop = [];
      for (const s of segs) {
        const l = locById.get(s.dataset.loc), full = l.name, isFull = s.classList.contains('full');
        const nm = s.querySelector('.nm'), inn = s.querySelector('.in');
        nm.classList.remove('lo'); nm.style.removeProperty('--lv'); nm.style.removeProperty('--dx'); nm.textContent = '';
        const tries = [full, full.replace(/^(The|Isle of) /, ''), code(l)];
        let ok = false;
        if (inn) for (const t of tries) { inn.textContent = t; if (fits(inn)) { ok = true; break; } }
        if (inn && !ok) inn.textContent = '';
        if (!ok) for (const t of tries.slice(isFull ? 2 : 0)) { nm.textContent = t; if (fits(nm)) { ok = true; break; } }
        if (!ok) drop.push(s);
      }
      const GW = game.querySelector('.jr-segs').clientWidth, placed = [];
      let maxLv = 0;
      const xs = drop.map((s) => s.offsetLeft);
      for (const s of drop.reverse()) {
        const nm = s.querySelector('.nm');
        nm.textContent = code(locById.get(s.dataset.loc)); nm.classList.add('lo'); nm.style.setProperty('--lv', 1);
        const x = s.offsetLeft, w = nm.offsetWidth;
        // The label starts at its tick; when that spot is taken it may slide left, as long as the tick still meets it.
        const cands = [];
        // (never over the tick of a dropped label further left, which is placed after this one)
        for (let L = Math.min(x, GW - w); L >= Math.max(0, x - w + 3); L -= 1) if (!xs.some((t) => t < x && t >= L - 1)) cands.push(L);
        if (!cands.length) cands.push(Math.max(0, Math.min(x, GW - w)));
        const free = (lv, L) => !placed.some((p) => p.lv === lv && L < p.R + 2 && L + w + 2 > p.L) &&
          !placed.some((p) => p.lv < lv && x >= p.L - 1 && x <= p.R + 1) &&      // my tick crosses no label above mine
          !placed.some((p) => p.lv > lv && p.x >= L - 1 && p.x <= L + w + 1);    // my label crosses no deeper tick
        let lv = 0, L = null;
        while (L == null && lv < 8) { lv++; L = cands.find((c) => free(lv, c)) ?? null; }
        L ??= cands[0];
        placed.push({ lv, L, R: L + w, x });
        nm.style.setProperty('--lv', lv); nm.style.setProperty('--dx', `${L - x}px`);
        maxLv = Math.max(maxLv, lv);
      }
      const row = game.parentElement;
      rowLv.set(row, Math.max(rowLv.get(row) ?? 0, maxLv));
    }
    for (const [row, lv] of rowLv) row.style.setProperty('--rlv', lv);
  }
  function drawScore() {
    const pct = J.pct;
    $('jscore').innerHTML = [
      ['Steps played', `${fmt(J.D)}<small>/ ${fmt(J.T)}</small>`], ['Runs finished', `${fmt(J.runsD)}<small>/ ${fmt(J.runsT)}</small>`],
      ['Missions finished', `${J.missionsD}<small>/ ${J.missionsT}</small>`], ['Steps to go', fmt(J.T - J.D)],
    ].map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('');
    const el = $('jpct'), final = `${pct.toFixed(1)}<small>%</small>`;
    el.innerHTML = final; el.style.minWidth = ''; el.style.minWidth = `${el.offsetWidth}px`;   // the count-up never moves the figures
    // The count-up starts from 0.0 in this same task, so the final value is never painted first.
    if ($('jr').classList.contains('sweep') || (animate && J.D)) { el.innerHTML = `${(0).toFixed(1)}<small>%</small>`; countUp(el, pct); }
  }
  function countUp(el, pct) {
    let t0 = null; const dur = 500;
    // The clock starts at the first frame (a frame's time stamp can be older than performance.now() here, which made
    // the first frame negative); p is clamped to 0..1.
    const step = (t) => { t0 ??= t; const p = Math.max(0, Math.min(1, (t - t0) / dur)), v = pct * (1 - (1 - p) ** 3); el.innerHTML = `${(p < 1 ? v : pct).toFixed(1)}<small>%</small>`; if (p < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }
  // "+N steps since last visit": the count over every kind of mission, compared with the one stored at the last visit.
  // The base is kept for the session, so a reload in the same session still shows what this session added.
  function drawNew() {
    const JA = HG.journey(all, { story: true, escalations: true, extra: true });
    const now = { d: JA.D, r: JA.runsD };
    let base = null; try { base = JSON.parse(sessionStorage.getItem(LS.seen)); } catch {}
    if (!base) { base = get(LS.seen, now); try { sessionStorage.setItem(LS.seen, JSON.stringify(base)); } catch {} }
    put(LS.seen, now);
    const dd = now.d - base.d, dr = now.r - base.r, el = $('jnew');
    el.hidden = dd <= 0;
    el.textContent = dd > 0 ? `+${fmt(dd)} step${dd > 1 ? 's' : ''}${dr > 0 ? ` · +${dr} run${dr > 1 ? 's' : ''}` : ''} since last visit` : '';
  }

  function readout() { $('jread').innerHTML = readoutHtml(peek ?? pinned ?? J.next?.id ?? null); }
  /** The read-out has one fixed height: the tallest any location needs at this width and selection, measured here, so
   *  hovering, focusing or tapping never changes the page's layout and no mission name is cut. */
  function sizeReadout() {
    // Measured over every kind of mission, so switching kinds below does not change it either.
    const r = $('jread'), keepJ = J, keepOn = { ...on };
    Object.keys(on).forEach((k) => { on[k] = true; }); J = HG.journey(all, on);
    r.style.height = 'auto';
    let h = 0;
    for (const id of [null, ...J.locs.filter((l) => l.t).map((l) => l.id)]) { r.innerHTML = readoutHtml(id); h = Math.max(h, r.offsetHeight); }
    r.style.height = `${h}px`;
    J = keepJ; Object.assign(on, keepOn);
  }
  function readoutHtml(id) {
    const l = id && J.locs.find((x) => x.id === id);
    if (!l || !l.t) {
      return `<div class="hd"><div class="k">Selection</div><div class="n">${J.T ? 'Everything here is done' : 'Nothing selected'}</div></div><div class="m">${J.T ? 'Every run in the kinds ticked below is played.' : 'Tick at least one kind of mission below.'}</div><div class="go"></div>`;
    }
    const isNext = J.next?.id === l.id;
    const us = all.units.filter((u) => u.loc === l.id && on[u.kind] && J.nums.get(u.id).t);
    const head = locHead(l);
    return `<div class="hd"><div class="k">${isNext ? '<span class="tag alert">Next up</span>' : ''}<span>${esc(l.game)}</span></div><div class="n">${esc(l.name)}</div></div>
      <div class="m"><div class="ln"><b>${fmt(l.d)}</b> of ${fmt(l.t)} steps · <b>${l.rd}</b> of ${l.rt} runs · <b>${l.missionsDone}</b> of ${l.missions} missions${head ? ` · ${esc(head)}` : ''}</div>
        <ul class="ms">${us.map((u) => { const n = J.nums.get(u.id); return `<li><span class="mn">${esc(u.mission)}</span><span class="mc"><b>${n.d}</b> / ${n.t}</span><span class="bar"><i style="width:${(n.d / n.t) * 100}%"></i></span></li>`; }).join('')}</ul></div>
      <div class="go"><a href="#loc-${l.id}" data-jumploc="${l.id}">Show missions ${HG.lib('arrow-down')}</a></div>`;
  }
  function locHead(l) {
    const m = all.meta[l.units[0]];
    if (!l.mastery || !m) return '';
    // XP still needed: the synced figure minus the XP of challenges ticked since the sync, over all missions of the location.
    const earned = l.units.reduce((a, id) => { const mm = all.meta[id]; const d = HG.store.done(id, mm.baseline); return a + [...d].filter((c) => !mm.baseline.includes(c)).reduce((s, c) => s + (mm.challenges[c]?.xp ?? 0), 0); }, 0);
    const need = Math.max(0, (m.xpNeeded ?? 0) - earned);
    return `Mastery ${m.masteryLevel}/${m.maxLevel}${need ? ` · ${fmt(need)} XP to go` : ''}`;
  }
  const jr = $('jr'), jbar = $('jbar');
  jbar.addEventListener('mouseover', (e) => { const s = e.target.closest('.jr-seg'); if (s && peek !== s.dataset.loc) { peek = s.dataset.loc; readout(); } });
  // Leaving the bar for the read-out keeps what it shows, so its link can be reached with the mouse.
  jr.addEventListener('mouseleave', () => { if (!jr.contains(document.activeElement) && peek) { peek = null; readout(); } });
  jbar.addEventListener('focusin', (e) => { const s = e.target.closest('.jr-seg'); if (s && peek !== s.dataset.loc) { peek = s.dataset.loc; readout(); } });
  // Focus that moves on to the read-out's link keeps the read-out as it is; only leaving the whole block resets it.
  jr.addEventListener('focusout', () => { setTimeout(() => { if (!jr.contains(document.activeElement) && !jr.matches(':hover') && peek) { peek = null; readout(); } }); });
  jbar.addEventListener('keydown', (e) => {
    const vis = [...jbar.querySelectorAll('.jr-seg')], i = vis.indexOf(document.activeElement);
    if (i < 0) return;
    let j = null;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') j = Math.min(vis.length - 1, i + 1);
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') j = Math.max(0, i - 1);
    else if (e.key === 'Home') j = 0; else if (e.key === 'End') j = vis.length - 1;
    if (j == null) return;
    e.preventDefault(); vis.forEach((s) => { s.tabIndex = -1; }); vis[j].tabIndex = 0; vis[j].focus();
  });
  // Mouse or keyboard: pick the location and jump to it in the table. Touch: the first tap only fills the read-out;
  // its "Show missions" link does the jump.
  jbar.addEventListener('click', (e) => {
    const s = e.target.closest('.jr-seg'); if (!s) return;
    pinned = s.dataset.loc; peek = null;
    jbar.querySelectorAll('.jr-seg').forEach((x) => { x.setAttribute('aria-current', String(x === s)); x.tabIndex = x === s ? 0 : -1; });
    readout();
    if (e.pointerType !== 'touch') jumpToLocation(pinned);
  });
  $('jread').addEventListener('click', (e) => { const a = e.target.closest('[data-jumploc]'); if (a) { e.preventDefault(); jumpToLocation(a.dataset.jumploc); } });

  // ================= Continue row =================
  // The most recent of: the position stored by Play, the last mission ticked in this browser. Without either, the next
  // mission in story order; when that one is not in the prototype, the first unfinished mission that is.
  function drawContinue() {
    const box = $('cont');
    const JA = HG.journey(all, { story: true, escalations: true, extra: true });
    const lastPlay = HG.store.last(), lastTick = get('hg:lastTick', null);
    const pT = +localStorage.getItem('hg:lastAt') || 0;
    const row = (k, u, s, href, label, extra = '') => {
      box.innerHTML = `<div class="k">${k}</div><div class="t" title="${esc(`${u.locName} ${u.mission} · ${s.replace(/<[^>]+>/g, '')}`)}"><b>${esc(u.locName)}</b> <small>${esc(u.mission)}</small><span class="s"> · ${s}</span></div>${extra}` +
        (href ? `<a class="btn primary" href="${href}">${label}</a>` : `<button class="btn primary" type="button" disabled>${label}</button>`);
    };
    const st = lastPlay ? HG.store.play(lastPlay) : null, m = lastPlay && all.meta[lastPlay], up = lastPlay && unitById.get(lastPlay);
    const r = st?.run && m?.runs.find((x) => x.id === st.run);
    const useTick = lastTick && unitById.get(lastTick.u)?.inPrototype && (!r || (lastTick.u !== lastPlay && lastTick.at > pT));
    if (up && r && !useTick) {
      const runNo = m.runs.indexOf(r) + 1, title = r.title.replace(/^(Run|Escalation) \d+: /, '');
      const where = st.phase === 'play' ? `step <b>${st.leg + 1}</b> of ${r.steps.length}: ${esc(r.steps[st.leg]?.title ?? '')}`
        : st.phase === 'brief' ? 'in the briefing' : st.phase === 'debrief' ? 'at the debrief' : 'at the overview';
      return row('Continue', up, `Run ${runNo} · ${esc(title)} · ${where}`, HG.playHref(all.meta, up.id), 'Continue');
    }
    const openRun = (u) => { const n = JA.nums.get(u.id); return n.runs.find((x) => x.open && x.pays && !waitsFor(u.id, x.id)); };
    if (useTick) {
      const u = unitById.get(lastTick.u), run = openRun(u);
      if (run) return row('Next run', u, `${esc(run.title)} · ${run.steps} steps`, `play.html?u=${u.id}#/${run.id}/briefing/goal`, 'Start');
    }
    const nu = JA.nextUnit;
    if (!nu) { box.innerHTML = '<div class="k">Next up</div><div class="t"><b>Every route in the guide is played</b></div>'; return; }
    const target = nu.inPrototype && openRun(nu) ? nu : all.units.find((u) => u.inPrototype && openRun(u));
    if (!target) return row('Next up', nu, 'not in the prototype', null, 'Start');
    const run = openRun(target);
    const why = target === nu ? 'Next up' : 'Next in the prototype';
    row(why, target, `${esc(run.title)} · ${run.steps} steps`, `play.html?u=${target.id}#/${run.id}/briefing/goal`, 'Start',
      target === nu ? '' : `<span class="nb" title="The next mission in story order, ${esc(`${nu.locName} ${nu.mission}`)}, is not in the prototype">${esc(nu.locName)} is not in the prototype</span>`);
  }

  // ================= table =================
  const visible = (u) => on[u.kind] && !(hide && J.nums.get(u.id).stepsLeft === 0);
  const cells = (u, n, flat) => {
    const none = (x, f = (v) => v) => (x ? f(x) : '<span class="none">none</span>');
    const blk = n.stepsLeft && blocked(u.id) ? ' <span class="tag alert">Blocked</span>' : '';
    return `<td><button type="button" class="rowbtn" data-u="${u.id}">${esc(u.mission)}${blk}${flat ? `<span class="loc2">${esc(u.locName)}</span>` : ''}</button></td>
      <td class="kind dim">${esc(u.kindLabel)}</td><td class="r runs">${none(n.runsLeft)}</td><td class="r steps">${none(n.stepsLeft)}</td>
      <td class="r open">${n.open ? `<b>${n.open}</b> <span class="dim small">of ${n.own}</span>` : '<span class="none">all done</span>'}</td>
      <td class="r xp">${none(n.xpLeft, fmt)}</td>
      <td class="unlc">${n.unlocks.length ? `<span class="unl"><b>${n.unlocks.length}</b>${esc(n.unlocks.join(', '))}</span>` : '<span class="none">none</span>'}</td>`;
  };
  const COLS = '<colgroup><col><col class="c-kind" data-hide="1439"><col class="c-runs" data-hide="767"><col class="c-steps"><col class="c-open"><col class="c-xp" data-hide="959"><col class="c-unl" data-hide="959"></colgroup>';
  const HEAD = '<thead><tr><th>Mission</th><th class="kind">Kind</th><th class="r runs">Runs left</th><th class="r steps">Steps left</th><th class="r open">Unfinished</th><th class="r xp">XP left</th><th class="unlc">Unlocks left</th></tr></thead>';
  const row = (u, flat) => { const n = J.nums.get(u.id); return `<tr class="row${n.stepsLeft ? '' : ' fin'}" id="u-${u.id}" data-u="${u.id}" aria-selected="${sel === u.id}">${cells(u, n, flat)}</tr>${sel === u.id ? `<tr class="dprow"><td colspan="7"><div class="dpanel">${detailHtml(u)}</div></td></tr>` : ''}`; };

  function drawTable() {
    const box = $('tablebox');
    if (sort === 'story') {
      box.innerHTML = GAMES.map((g) => {
        const locs = all.locations.filter((l) => l.game === g).map((l) => ({ l, us: l.units.map((id) => unitById.get(id)).filter(visible) })).filter((x) => x.us.length);
        if (!locs.length) return '';
        return `<section class="hm-game"><h2>${esc(g)}<span>${locs.reduce((a, x) => a + x.us.length, 0)} missions</span></h2><table class="tbl hm">${COLS}${HEAD}${locs.map(({ l, us }) => {
          const L = J.locs.find((x) => x.id === l.id), folded = fold.has(l.id), head = locHead(l);
          const left = us.filter((u) => J.nums.get(u.id).stepsLeft).length;
          return `<tbody class="loc" data-loc="${l.id}" id="loc-${l.id}"><tr class="lochead"><th colspan="7"><button type="button" class="fold" aria-expanded="${!folded}" data-fold="${l.id}">
            <span class="car" aria-hidden="true">${HG.lib(folded ? 'chevron-right' : 'chevron-down')}</span><span class="ln">${esc(l.name)}</span>
            <span class="lh">${[head, `${left} of ${us.length} missions open`].filter(Boolean).map(esc).join(' · ')}</span>
            <span class="bar" title="${L.t ? `${L.d} of ${L.t} steps` : ''}"><i style="width:${L.t ? (L.d / L.t) * 100 : 100}%"></i></span></button></th></tr>
            ${folded ? '' : us.map((u) => row(u, false)).join('')}</tbody>`;
        }).join('')}</table></section>`;
      }).join('') || '<p class="dim" style="margin-top:1rem">No mission matches. Tick a kind of mission above.</p>';
    } else {
      const us = all.units.filter(visible);
      const k = KEY[sort];
      // Unfinished first, then missions blocked by the Codename 47 chain, then finished ones.
      const rank = (u) => (J.nums.get(u.id).stepsLeft === 0 ? 2 : blocked(u.id) ? 1 : 0);
      us.sort((a, b) => { const x = J.nums.get(a.id), y = J.nums.get(b.id); return rank(a) - rank(b) || ASC[sort] * (x[k] - y[k]) || all.units.indexOf(a) - all.units.indexOf(b); });
      box.innerHTML = us.length ? `<section class="hm-game"><h2>${esc(SORTS.find((s) => s[0] === sort)[1])}<span>${us.length} missions; blocked and finished ones last</span></h2><table class="tbl hm">${COLS}${HEAD}<tbody>${us.map((u) => row(u, true)).join('')}</tbody></table></section>`
        : '<p class="dim" style="margin-top:1rem">No mission matches. Tick a kind of mission above.</p>';
    }
    HG.fitTable(box);
    const u = unitById.get(sel);
    $('detail').innerHTML = u ? detailHtml(u) : '<div class="kicker">Mission</div><p class="dim">Pick a mission in the table to see its runs and what it still pays.</p>';
  }
  function detailHtml(u) {
    const n = J.nums.get(u.id), l = locById.get(u.locId ?? u.loc), head = locHead(l);
    const scope = HG.store.scope(), ORD = ['m20', 'unlocks', 'all'];
    const runs = n.runs.filter((r) => r.pays);
    const runRow = (r, i) => {
      const w = r.open && waitsFor(u.id, r.id);
      const state = !r.open ? '<span class="tag ok">Done</span>' : w ? `<span class="tag alert" title="Counts only after ${esc(chainName(w))}">Blocked</span>` : ORD.indexOf(r.scope) > ORD.indexOf(scope) ? '<span class="tag">Optional</span>' : '<span class="tag inv">Open</span>';
      const inner = `<span class="rt"><b>${i + 1}</b>${esc(r.title.replace(/^(Run|Escalation) \d+: /, ''))} <span class="dim">· ${r.steps} steps</span></span>${state}`;
      return u.inPrototype ? `<a href="play.html?u=${u.id}#/${r.id}/briefing/goal">${inner}</a>` : `<div>${inner}</div>`;
    };
    const waits = runs.map((r) => r.open && waitsFor(u.id, r.id)).find(Boolean);
    const cont = HG.store.play(u.id)?.run ? 'Continue run' : n.runsLeft ? 'Start next run' : 'Open the route';
    return `<div><div class="kicker">${esc(u.locName)} · ${esc(u.kindLabel)}</div><h2>${esc(u.mission)}</h2></div>
      <div>${n.stepsLeft ? `<span class="tag inv">${n.runsLeft} ${n.runsLeft === 1 ? 'run' : 'runs'} left</span>` : '<span class="tag ok">Finished</span>'}${u.inPrototype ? '' : ' <span class="tag">not in prototype</span>'}${head ? ` <span class="dim small">${esc(head)}</span>` : ''}</div>
      ${waits ? `<p class="small"><span class="tag alert">Blocked</span> Codename 47 chain: counts only after ${esc(chainName(waits))}.</p>` : ''}
      <div><div class="bar"><i style="width:${n.t ? (n.d / n.t) * 100 : 100}%"></i></div><div class="kicker" style="margin-top:.3rem;font-size:var(--fs-micro)">${n.t ? `${n.d} of ${n.t} steps played` : 'No route steps'}</div></div>
      <dl><dt>Runs left</dt><dd>${n.runsLeft} / ${n.rt}</dd><dt>Steps left</dt><dd>${n.stepsLeft}</dd><dt>Unfinished challenges</dt><dd>${n.open} / ${n.own}</dd><dt>XP left</dt><dd>${fmt(n.xpLeft)}</dd><dt>Unlocks left</dt><dd>${n.unlocks.length}</dd></dl>
      ${n.unlocks.length ? `<div><h3 style="margin-bottom:.3rem">Unlocks left</h3><ul class="plain">${n.unlocks.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}
      ${runs.length ? `<div><h3 style="margin-bottom:.3rem">Runs</h3><div class="runs">${runs.map(runRow).join('')}</div></div>` : ''}
      <div class="dfoot">${u.inPrototype ? `<a class="btn primary block" href="${HG.playHref(all.meta, u.id, n.runs)}">${cont}</a>
        <div class="links"><a href="challenges.html?u=${u.id}">Challenges</a><a href="unlocks.html?u=${u.id}">Unlocks</a><a href="map.html?u=${u.id}">Map</a><a href="glossary.html?u=${u.id}">Glossary</a></div>`
        : `<button class="btn primary block" type="button" disabled>${cont}</button><p class="dim small">This mission's route is not in the prototype; the real app opens it here.</p>`}</div>`;
  }
  /** Select a mission. scroll: bring it to the middle (jumps from the bar). Otherwise the clicked row stays exactly where
   *  it was on screen, although the detail panel under the old row closes and a new one opens under this one. */
  function select(id, scroll, byKey) {
    const u = unitById.get(id); if (!u) return;
    const before = document.getElementById(`u-${id}`)?.getBoundingClientRect().top;
    if (fold.has(u.loc)) { fold.delete(u.loc); put(LS.fold, [...fold]); }
    sel = id; put(LS.sel, id); drawTable();
    const tr = document.getElementById(`u-${id}`);
    if (!tr) return;
    tr.querySelector('.rowbtn').focus({ preventScroll: true });
    if (scroll) tr.scrollIntoView({ block: 'center', behavior: HG.reduced() ? 'auto' : 'smooth' });
    // Keys below 1200: the row goes to just under the toolbar (its scroll-margin), so its detail panel shows below it.
    else if (byKey && innerWidth < 1200) tr.scrollIntoView({ block: 'start', behavior: 'instant' });
    else if (before != null) { const dy = tr.getBoundingClientRect().top - before; if (Math.abs(dy) >= 1) scrollBy({ top: dy, behavior: 'instant' }); }
  }
  function jumpToLocation(locId) {
    const u = all.units.find((x) => x.loc === locId && on[x.kind] && J.nums.get(x.id).d < J.nums.get(x.id).t) ?? all.units.find((x) => x.loc === locId && on[x.kind]);
    if (sort !== 'story') { sort = 'story'; $('sortby').value = 'story'; localStorage.setItem(LS.sort, sort); }
    if (u) { if (hide && !J.nums.get(u.id).stepsLeft) { hide = false; $('hidedone').setAttribute('aria-pressed', 'false'); localStorage.setItem(LS.hide, ''); } select(u.id, true); }
  }
  $('tablebox').addEventListener('click', (e) => {
    const f = e.target.closest('[data-fold]');
    if (f) { const id = f.dataset.fold; fold.has(id) ? fold.delete(id) : fold.add(id); put(LS.fold, [...fold]); drawTable(); document.querySelector(`[data-fold="${id}"]`)?.focus({ preventScroll: true }); return; }
    const tr = e.target.closest('tr.row');
    if (tr && !e.target.closest('a')) select(tr.dataset.u, false);
  });
  $('tablebox').addEventListener('keydown', (e) => {
    if (!e.target.matches('.rowbtn') || !['ArrowDown', 'ArrowUp'].includes(e.key)) return;
    const bs = [...document.querySelectorAll('#tablebox .rowbtn')], i = bs.indexOf(e.target), b = bs[i + (e.key === 'ArrowDown' ? 1 : -1)];
    e.preventDefault(); if (b) { select(b.dataset.u, false, true); if (innerWidth >= 1200) document.querySelector(`#u-${b.dataset.u}`)?.scrollIntoView({ block: 'nearest' }); }
  });

  // ================= filters =================
  function render() {
    J = HG.journey(all, on);
    for (const [k] of KINDS) { const n = all.units.filter((u) => u.kind === k).length; document.querySelector(`[data-kn="${k}"]`).textContent = n; }
    drawJourney(); drawScore(); sizeReadout(); readout(); drawTable(); drawNew();
  }
  document.querySelectorAll('[data-kind]').forEach((b) => b.addEventListener('click', () => {
    on[b.dataset.kind] = !on[b.dataset.kind]; b.setAttribute('aria-pressed', String(on[b.dataset.kind])); put(LS.kinds, on); render();
  }));
  $('sortby').addEventListener('change', (e) => { sort = e.target.value; localStorage.setItem(LS.sort, sort); drawTable(); });
  $('hidedone').addEventListener('click', (e) => { hide = !hide; e.currentTarget.setAttribute('aria-pressed', String(hide)); localStorage.setItem(LS.hide, hide ? '1' : ''); drawTable(); });
  window.addEventListener('hg:ticks', () => { render(); drawContinue(); });
  HG.onBreak(drawTable);
  let rw = jbar.clientWidth;          // the first draw is render() below; only later width changes redraw (keeps the sweep)
  new ResizeObserver(() => { if (jbar.clientWidth !== rw) { rw = jbar.clientWidth; if (J) { drawJourney(); sizeReadout(); readout(); } } }).observe(jbar);

  if (!sel) sel = HG.store.last() && unitById.has(HG.store.last()) ? HG.store.last() : null;
  render();
  document.fonts?.addEventListener?.('loadingdone', () => { if (!$('jr').classList.contains('sweep')) { reserveFor.key = null; drawJourney(); sizeReadout(); readout(); } });
  if (!sel && J.nextUnit) { sel = J.nextUnit.id; drawTable(); }
  drawContinue();
  HG.keys = [['/', 'Switch mission'], ['← →', 'Move along the progress bar (when it has focus)'], ['↑ ↓', 'Move through the mission table'], ['?', 'This list'], ['Esc', 'Close']];
  document.body.dataset.ready = '1';
})();
