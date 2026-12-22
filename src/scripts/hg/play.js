// Play page: overview → briefing → play → debrief → next run / finished. State lives in the URL hash and localStorage.
// Geometry rule: on Next, Back or a row click nothing moves but the highlight. Every region has a fixed size per run.
import { prune } from '../../lib/prune.mjs';

(async function () {
  'use strict';
  const HG = window.HG, $ = (id) => document.getElementById(id), esc = HG.esc, fmt = HG.fmt;
  const unit = HG.unit;
  HG.ctx = { section: 'play', unit };
  await HG.shell(HG.ctx);
  const D = await HG.json(HG.url(`${unit}/play.json`));
  HG.cards = D.cards;
  const HOME = await HG.home();
  document.title = `Play · ${D.name}: ${D.mission} · Hitman mastery guide`;

  const ORDER = ['m20', 'unlocks', 'all'], BRIEF = ['goal', 'loadout', 'saves'], BRIEF_LABEL = ['Objectives', 'Loadout', 'Save plan'];
  const BUFFER = 4000;
  const keep = new Set(D.keep), baseline = D.baseline, xpOf = D.xp, need = D.xpNeeded;
  const play = $('play'), cols = $('cols'), list = $('list'), stepsOl = $('steps'), detail = $('detail'), page = $('page'), mapcol = $('mapcol');
  const hasMap = D.hasMap;
  const saveById = new Map(D.runs.flatMap((r) => r.saves.map((s) => [s.id, { ...s, run: r.id }])));
  const store = HG.store;
  const done = () => store.done(unit, baseline);
  let st = { phase: 'overview', run: null, leg: 0, page: 0, mid: false, ...(store.play(unit) ?? {}) };
  let scope = store.scope();

  // ---------- map ----------
  let mp = null;
  if (hasMap) mp = HG.createMap($('mapwrap'), D.map, { onFloor: () => {} });
  else {
    // No floor plan: the freed map column holds the conditions (list | detail | conditions), so the step body keeps its height.
    cols.classList.add('nomap');
    const note = document.createElement('div'); note.className = 'nomapnote';
    note.innerHTML = D.noMapNote ? D.noMapNote.replace(/<p>/, ' ').replace(/<\/p>/, '') : '<b>No map for this mission.</b>';
    mapcol.append(note); mapcol.setAttribute('aria-label', 'Conditions');
    $('tmap').hidden = true; $('thumb').style.gridTemplateColumns = '1fr 1fr 1.4fr';
  }
  // Hover cards (fix list 2, P1). Order of tries, first that fits wins:
  //   1. the full card anywhere on a fine grid over the map canvas, clear of every drawn pin, the map controls and chips;
  //   2. the compact card (no picture) on the same grid;
  //   3. both again, clear only of the pins that matter (destination, marked, last place, the hovered entity's own);
  //   4. docked: the compact card in the half of the step body away from the hovered link, never over that link.
  // Units without a map: the card goes in the conditions column (beside the detail), never over the step text.
  const hit = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
  const GRID = 16;
  function gridSpot(box, w, h, keep, own) {
    let best = null;
    for (let y = box.top + 8; y + h <= box.bottom - 8 + 0.5; y += GRID) {
      for (let x = box.left + 8; x + w <= box.right - 8 + 0.5; x += GRID) {
        const c = { left: x, top: y, right: x + w, bottom: y + h };
        if (keep.some((k) => hit(c, k))) continue;
        // The free spot nearest the bottom left corner of the map: right beside the step text the link is in, so the eye
        // does not have to cross the screen. Pins and controls there push the card to the right or up.
        const dist = Math.hypot(x - box.left, (y + h) - box.bottom);
        if (!best || dist < best.dist) best = { left: x, top: y, dist };
      }
    }
    return best;
  }
  HG.cardPlace = (r, w, h, a) => {
    const hc = document.getElementById('hovercard');
    if (!hc) return null;
    hc.style.maxHeight = ''; hc.classList.remove('compact'); h = hc.offsetHeight; w = hc.offsetWidth;
    const compact = () => { hc.classList.add('compact'); return [hc.offsetWidth, hc.offsetHeight]; };
    const full = () => { hc.classList.remove('compact'); return [hc.offsetWidth, hc.offsetHeight]; };
    // Phone: above or below the tapped link, whichever side has more room, compact, never over the link or the bars.
    if (innerWidth < 768) {
      const [cw, ch] = compact();
      // Never over the map (its pins) when the map shows above the step: the card stays in the step area.
      const mb = getComputedStyle(mapcol).display !== 'none' && !mapcol.classList.contains('full') ? mapcol.getBoundingClientRect().bottom : 0;
      const topLim = Math.max(52, mb + 4), botLim = innerHeight - 64;
      const above = r.top - 6 - topLim, below = botLim - (r.bottom + 6);
      if (below >= above) { if (ch > below) hc.style.maxHeight = `${Math.max(80, below)}px`; return { left: Math.max(8, (innerWidth - cw) / 2), top: r.bottom + 6 }; }
      const hh = Math.min(ch, above); if (ch > above) hc.style.maxHeight = `${Math.max(80, above)}px`;
      return { left: Math.max(8, (innerWidth - cw) / 2), top: r.top - 6 - hh };
    }
    const mapShown = mp && getComputedStyle(mapcol).display !== 'none' && $('mapwrap').offsetHeight > 0;
    if (mapShown) {
      const box = $('mapwrap').getBoundingClientRect(), id = a?.dataset.ref;
      const own = (id && D.cards[id]?.pin ? mp.pinRects(id) : []).map((q) => ({ ...q, important: true }));
      const rect = (e, important) => { const q = e.getBoundingClientRect(); return { left: q.left - 2, right: q.right + 2, top: q.top - 2, bottom: q.bottom + 2, important }; };
      const important = [...own, ...[...$('mapwrap').querySelectorAll('.destpin, .markpin, .lastpin, .mapctl, .mchip:not([hidden]), .floorpick')].map((e) => rect(e, true)).filter((x) => x.right - x.left > 4)];
      const pins = [...$('mapwrap').querySelectorAll('.leaflet-marker-icon')].map((e) => rect(e, false)).filter((x) => x.right - x.left > 4 && hit(x, box));
      for (const keep of [[...important, ...pins], important]) {
        for (const size of [full, compact]) {
          const [cw, ch] = size();
          const spot = gridSpot(box, cw, ch, keep, own);
          if (spot) return { left: spot.left, top: spot.top };
        }
      }
    }
    if (st.phase === 'play' && !hasMap && getComputedStyle(mapcol).display !== 'none') {
      // No map: the conditions column is the free space beside the step; the card sits at its foot.
      const m = mapcol.getBoundingClientRect(), [cw, ch] = full();
      const hh = Math.min(ch, m.height - 16); if (ch > hh) hc.style.maxHeight = `${hh}px`;
      return { left: Math.max(m.left + 8, m.right - cw - 8), top: m.bottom - hh - 8 };
    }
    if (st.phase === 'play') {
      // Docked in the step body, on the side away from the link; the link itself stays readable.
      const b = $('dbody').getBoundingClientRect(), [cw, ch] = compact();
      const above = Math.max(0, Math.min(r.top, b.bottom) - b.top - 6), below = Math.max(0, b.bottom - Math.max(r.bottom, b.top) - 6);
      const left = b.left + Math.max(0, (b.width - cw) / 2);
      if (below >= above) { const hh = Math.min(ch, below); if (ch > hh) hc.style.maxHeight = `${Math.floor(hh)}px`; return { left, top: b.bottom - hh, dock: true }; }
      const hh = Math.min(ch, above); if (ch > hh) hc.style.maxHeight = `${Math.floor(hh)}px`;
      return { left, top: b.top, dock: true };
    }
    // Pages (overview, briefing, debrief) without a visible map: beside the page text, never over the link.
    const d = page.getBoundingClientRect(), [cw, ch] = full();
    const left = d.right + 8 + cw <= innerWidth ? d.right + 8 : Math.max(8, Math.min(d.right - cw - 8, innerWidth - cw - 8));
    let top = Math.max(52, Math.min(r.top - 20, innerHeight - ch - 8));
    const c = { left, right: left + cw, top, bottom: top + ch };
    if (hit(c, r)) top = r.bottom + 6 + ch <= innerHeight - 8 ? r.bottom + 6 : Math.max(52, r.top - 6 - ch);
    return { left, top };
  };
  document.addEventListener('hg:ref', (e) => { if (mp && st.phase === 'play') mp.highlight(e.detail.id && e.detail.pin ? e.detail.id : null); });

  // ---------- helpers ----------
  const runsInScope = () => D.runs.filter((r) => ORDER.indexOf(r.scope) <= ORDER.indexOf(scope));
  const run = () => D.runs.find((r) => r.id === st.run);
  const runNo = (r) => D.runs.indexOf(r) + 1;
  const runDone = (r, d) => { const e = r.legs.flatMap((l) => l.earns); return e.length > 0 && e.every((c) => d.has(c)); };
  const earnedXp = (d) => [...d].filter((c) => !baseline.includes(c)).reduce((a, c) => a + (xpOf[c] ?? 0), 0);
  const xpLeft = () => Math.max(0, need - earnedXp(done()));
  // Units without real mastery (the Sniper Assassin maps) show no mastery line anywhere (P4).
  const noMastery = D.noMastery || D.masteryLevel == null || need == null;
  const xpText = () => (noMastery ? '' : xpLeft() ? `${fmt(xpLeft())} XP to mastery ${D.maxLevel}` : `Mastery ${D.maxLevel} reached`);
  const legId = (r, i) => r.legs[i].key.slice(r.id.length + 1);
  const levels = (r) => [...new Set(r.legs.map((l) => l.level).filter(Boolean))];
  const chName = (c) => D.challenges[c]?.name ?? c;
  // Requirements (runs, steps, variants): met by the built-in profile, or by gear and mastery set in this browser.
  const metReq = (q) => {
    if (q.met) return true;
    const own = store.owned(), lv = store.mastery(unit);
    if ((q.kind === 'item' || q.kind === 'disguise') && (own.has(q.name.toLowerCase()) || (q.id && own.has(q.id)))) return true;
    // Gear by capability: any item of the reader's own that does the job.
    if (q.kind === 'gear' && q.items.some((n) => own.has(n))) return true;
    return q.level != null && lv != null && lv >= q.level;
  };
  // A capability names the reader's own item that fits ("Lockpick: your Lockpick Mk III") when there is one.
  const yours = (q) => { if (q.kind !== 'gear') return ''; const own = store.owned(); const n = q.have ?? q.items.find((x) => own.has(x)); return n ? `: your ${esc(n)}` : ''; };
  const reqText = (q) => `${esc(q.name)}${yours(q)}${q.kind !== 'mastery' && q.level ? ` (mastery ${q.level})` : ''}`;
  // A step's way: the first variant whose requirements are all met, unless the main line was chosen for this step.
  const mainWay = () => store.pref('mainWay', {});
  const variantOf = (l) => (l.variants ?? []).find((v) => v.requires.every(metReq)) ?? null;
  const wayOf = (l) => { const v = variantOf(l); return v && !mainWay()[l.key] ? v : null; };
  const doOf = (l) => wayOf(l)?.do ?? l.do;
  // Steps that an active variant of an earlier or later step of the run makes unnecessary: key → the covering step.
  const coveredBy = (r) => { const m = new Map(); r.legs.forEach((l, i) => { const v = wayOf(l); for (const k of v?.replaces ?? []) m.set(k, i); }); return m; };

  // What is left for a player who has done part of a run (guides written to the block rules only): the steps of every
  // block that still pays something, plus the path to it. Nothing is marked in a run that is untouched or finished.
  let leftMemo = { sig: null, map: new Map() };
  function leftOf(r) {
    if (!D.blocks) return null;
    const d = done(), sig = [...d].sort().join('|');
    if (leftMemo.sig !== sig) {
      const res = prune(D.runs.map((x) => ({ id: x.id, legs: x.legs.map((l) => ({ id: l.key, save: l.save, load: l.load, earns: l.earns, towards: l.towards })) })), { done: [...d] });
      const map = new Map();
      for (const x of res.runs) { const rows = new Map(x.steps.map((s) => [s.id, s])); map.set(x.run, { rows, saves: new Set(x.steps.map((s) => s.thenSave).filter(Boolean)) }); }
      leftMemo = { sig, map };
    }
    const all = r.legs.flatMap((l) => l.earns);
    if (!all.some((c) => d.has(c)) || all.every((c) => d.has(c))) return null;
    return leftMemo.map.get(r.id);
  }

  function needed() {
    const d = done(), seen = new Set(), left = xpLeft(), last = new Map();
    let running = 0;
    for (const r of runsInScope()) {
      let cut = -1;
      r.legs.forEach((l, i) => {
        const open = l.earns.filter((c) => !d.has(c) && !seen.has(c));
        if (!open.length) return;
        const must = scope === 'all' || (left > 0 && running < left + BUFFER) || (scope === 'unlocks' && open.some((c) => keep.has(c)));
        open.forEach((c) => { seen.add(c); running += xpOf[c] ?? 0; });
        if (must) cut = i;
      });
      last.set(r.id, cut);
    }
    return last;
  }
  // Last needed step of the run (index), or the run's end if nothing is optional.
  function cutOf(r) {
    if (runDone(r, done())) return r.legs.length - 1;
    const c = needed().get(r.id) ?? r.legs.length - 1;
    const restOpen = r.legs.slice(c + 1).some((l) => l.earns.some((x) => !done().has(x)));
    return restOpen ? c : r.legs.length - 1;
  }

  // Save and load events of a step: "[2] SAVE · TOILET", "[2] LOAD · TOILET", "[4] QUICK SAVE".
  function events(l) {
    const ev = [];
    if (l.load) { const s = saveById.get(l.load); ev.push({ kind: 'load', slot: s?.slot ?? '?', text: `Load · ${s?.label ?? l.loadName ?? ''}` }); }
    if (l.save) { const s = saveById.get(l.save); ev.push({ kind: 'save', slot: s?.slot ?? '?', text: `Save · ${s?.label ?? l.saveName ?? ''}` }); }
    if (l.quickSlot) ev.push({ kind: 'quick', slot: l.quickSlot, text: 'Quick save' });
    return ev;
  }
  const evHtml = (e, cls = 'evtbar') => `<div class="${cls} ${e.kind}"><span class="key">${e.slot}</span><span>${esc(e.text)}</span></div>`;

  // Bold first sentence of an HTML text, without breaking tags.
  function boldFirst(html) {
    if (!html) return html;
    let inTag = false, open = 0;
    for (let i = 0; i < html.length; i++) {
      const c = html[i];
      if (c === '<') { inTag = true; if (html.startsWith('<a ', i)) open++; if (html.startsWith('</a', i)) open--; continue; }
      if (c === '>') { inTag = false; continue; }
      if (!inTag && open === 0 && /[.!?]/.test(c) && (i === html.length - 1 || /\s/.test(html[i + 1]))) {
        if (i === html.length - 1) return `<strong>${html}</strong>`;
        return `<strong>${html.slice(0, i + 1)}</strong>${html.slice(i + 1)}`;
      }
    }
    return `<strong>${html}</strong>`;
  }
  const plain = (html) => { const d = document.createElement('div'); d.innerHTML = html ?? ''; return d.textContent.trim(); };
  const firstSentence = (t) => (t.match(/^.*?[.!?](\s|$)/)?.[0] ?? t).trim();

  function chLink(c) {
    const card = D.cards[`challenge/${c}`];
    return `<a class="ref ref-challenge" data-ref="challenge/${c}" href="${card?.url ?? '#'}">${card?.icon ? `<img class="ico" src="${card.icon}" alt="">` : ''}${esc(chName(c))}</a>`;
  }
  function tickRow(c, d) {
    const ch = D.challenges[c] ?? {};
    return `<label class="tick${d.has(c) ? ' done' : ''}"><input type="checkbox" data-ch="${c}"${d.has(c) ? ' checked' : ''}><span class="nm">${chLink(c)}${ch.reward ? `<span class="unl">unlocks ${esc(ch.reward)}</span>` : ''}</span><span class="xp">${ch.xp ? `+${fmt(ch.xp)}` : ''}</span></label>`;
  }

  // ---------- URL hash ----------
  function toHash() {
    const r = run();
    if (st.phase === 'finished') return `#/${scope}/finished`;
    if (st.phase === 'overview' || !r) return `#/${scope}/overview`;
    if (st.phase === 'brief') return `#/${scope}/${r.id}/briefing/${BRIEF[st.page]}`;
    if (st.phase === 'debrief') return `#/${scope}/${r.id}/debrief`;
    return `#/${scope}/${r.id}/step/${legId(r, Math.max(0, Math.min(st.leg, r.legs.length - 1)))}`;
  }
  function fromHash() {
    const parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
    if (!parts.length) return false;
    if (ORDER.includes(parts[0])) scope = parts.shift();
    const [a, view, arg] = parts;
    if (!a || a === 'overview') { st.phase = 'overview'; return true; }
    if (a === 'finished') { st.phase = 'finished'; return true; }
    const r = D.runs.find((x) => x.id === a);
    if (!r) return false;
    if (ORDER.indexOf(r.scope) > ORDER.indexOf(scope)) scope = r.scope;
    if (st.run !== r.id) st.mid = false;
    st.run = r.id;
    if (view === 'briefing') { st.phase = 'brief'; st.page = Math.max(0, BRIEF.indexOf(arg ?? 'goal')); }
    else if (view === 'debrief') st.phase = 'debrief';
    else { st.phase = 'play'; const i = r.legs.findIndex((l) => l.key === `${r.id}-${arg}`); st.leg = i >= 0 ? i : 0; }
    return true;
  }
  let lastHash = null;
  function syncUrl(push) {
    const h = toHash();
    if (location.hash !== h) history[push && lastHash !== null ? 'pushState' : 'replaceState'](null, '', location.pathname + location.search + h);
    lastHash = h;
  }

  // ---------- run strip ----------
  function runStrip(r) {
    const s = $('runstrip');
    if (!r || st.phase === 'overview' || st.phase === 'finished') {
      s.innerHTML = `<div class="rs-run"><span class="kicker">${esc(D.name)}</span><b>${esc(D.mission)}</b></div><span style="flex:1"></span>${xpText() ? `<span class="rs-xp">${xpText()}</span>` : ''}` +
        `<button class="btn small" type="button" data-act="overview">Overview <kbd>O</kbd></button>`;
      return;
    }
    const cut = cutOf(r), lv = levels(r), cur = r.legs[st.leg];
    const noSaves = !r.saves.length && !r.legs.some((l) => l.quickSlot);
    let info = '';
    if (lv.length && cur.level) info = `<b>Level ${cur.level} of ${lv.length}</b>`;
    // Never "after step 0": a run with no needed step is optional as a whole in this scope.
    if (cut < 0) info += `${info ? ' · ' : ''}optional run in this scope`;
    else if (cut < r.legs.length - 1) info += `${info ? ' · ' : ''}optional after step ${cut + 1}`;
    if (noSaves) info += `${info ? ' · ' : ''}No saves in this run`;
    s.innerHTML = `<div class="rs-run"><span class="kicker k-long">Run ${runNo(r)} / ${D.runs.length} · ${st.leg + 1}/${r.legs.length}</span><span class="kicker k-short">R${runNo(r)} · ${st.leg + 1}/${r.legs.length}</span><b>${esc(r.title.replace(/^(Run|Escalation) \d+: /, ''))}</b></div>` +
      `<div class="timeline" role="group" aria-label="Steps of the run">${r.legs.map((l, i) => {
        const c = [i < st.leg ? 'past' : '', i === st.leg ? 'cur' : '', i > cut ? 'spare' : '', l.save ? 'sv' : '', l.load ? 'ld' : '', l.quickSlot && !l.save ? 'qk' : '',
          i > 0 && l.level && l.level !== r.legs[i - 1].level ? 'lvstart' : ''].filter(Boolean).join(' ');
        return `<button type="button" class="${c}" data-leg="${i}" title="Step ${i + 1}: ${esc(l.do)}" aria-label="Step ${i + 1}"></button>`;
      }).join('')}</div>` +
      `<span class="rs-info">${info}</span>${hasMap && xpText() ? `<span class="rs-xp">${xpText()}</span>` : ''}` +
      (st.phase === 'play' ? `<button class="btn small rs-steps" type="button" data-act="list">Steps <kbd>L</kbd></button>` : '') +
      `<button class="btn small" type="button" data-act="overview">Overview <kbd>O</kbd></button>` +
      `<button class="btn small" type="button" data-act="brief">Briefing <kbd>B</kbd></button>`;
  }
  $('runstrip').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.leg) return go(+b.dataset.leg);
    if (b.dataset.act === 'overview') openOverview();
    if (b.dataset.act === 'brief') openBrief();
    if (b.dataset.act === 'list') toggleList();
  });

  // ---------- step list (built once per run; Next only moves the highlight) ----------
  let builtFor = null;
  function buildList(r) {
    const cut = cutOf(r), d = done(), covered = coveredBy(r), left = leftOf(r);
    let branch = false, html = '';
    const lv = levels(r);
    r.legs.forEach((l, i) => {
      if (l.level && (i === 0 || l.level !== r.legs[i - 1].level)) { branch = false; html += `<li class="div level">Level ${l.level} of ${lv.length}</li>`; }
      if (i === cut + 1 && cut < r.legs.length - 1) html += `<li class="div optional">${cut < 0 ? 'Optional run in this scope' : 'Optional from here'}</li>`;
      if (l.load) branch = true;
      const ib = branch ? ' inbranch' : '';
      // Fixed saves and loads get a line of their own; a quick save is only a mark on its step's row (too many lines otherwise).
      const evs = events(l), qk = evs.find((e) => e.kind === 'quick');
      for (const e of evs) if (e.kind !== 'quick') html += `<li class="div ${e.kind}${e.kind === 'load' ? '' : ib}"><span class="key">${e.slot}</span>${esc(e.text)}</li>`;
      const qs = qk ? `<span class="qs" title="Quick save to slot ${qk.slot} before this step" aria-label="Quick save to slot ${qk.slot} before this step"><span class="key">${qk.slot}</span>Quick</span>` : '';
      const all = l.earns.length && l.earns.every((c) => d.has(c));
      const cov = covered.has(l.key);
      const gone = left && !left.rows.get(l.key)?.keep;
      html += `<li class="row${ib}${i > cut ? ' spare' : ''}${cov || gone ? ' covered' : ''}" data-i="${i}"><button type="button" class="srow" data-leg="${i}"><span class="n">${i + 1}</span><span class="t">${esc(doOf(l))}</span><span class="r">${qs}${gone ? '<span class="ok">skip</span>' : all ? '<span class="ok">popped</span>' : cov ? '<span class="ok">skip</span>' : ''}</span></button></li>`;
    });
    const top = builtFor === r.id ? stepsOl.scrollTop : null;
    stepsOl.innerHTML = html;
    $('listtitle').textContent = `Steps · ${r.title}`;
    if (top !== null) stepsOl.scrollTop = top;
    builtFor = r.id;
  }
  function markList(r, scroll) {
    stepsOl.querySelectorAll('li.row').forEach((li) => {
      const i = +li.dataset.i;
      li.classList.toggle('cur', i === st.leg); li.classList.toggle('past', i < st.leg);
      li.querySelector('.srow').setAttribute('aria-current', i === st.leg ? 'step' : 'false');
    });
    if (!scroll) return;
    // Scroll only when the current row would leave the middle 60% of the list.
    const row = stepsOl.querySelector('li.cur'); if (!row) return;
    const h = stepsOl.clientHeight; if (!h) return;
    const y = row.offsetTop - stepsOl.scrollTop;
    if (y < h * 0.2 || y + row.offsetHeight > h * 0.8) stepsOl.scrollTop = Math.max(0, row.offsetTop - h * 0.4);
  }
  stepsOl.addEventListener('click', (e) => {
    const b = e.target.closest('.srow'); if (!b) return;
    const drawer = list.classList.contains('open');
    go(+b.dataset.leg, { fromRow: true });
    if (drawer) { closeList(); focusNext(); }
  });

  // ---------- conditions band ----------
  let bandRun = null;
  const presetsOf = new Map();
  const runPresets = (r) => { if (!presetsOf.has(r.id)) presetsOf.set(r.id, HG.runPresets(r, D.challenges)); return presetsOf.get(r.id); };
  // Two forms. Lines (1200 px and wider, or the own column of a unit without a map): one fixed height per run, capped at
  // 30% of the map column; what does not fit collapses into "+n more rules". Chips (narrower): at most two wrapped lines,
  // the rest behind a "+n" chip. "Keep alive" comes first in both and is always visible.
  const chipForm = () => (hasMap ? innerWidth < 1200 : innerWidth < 768);
  let bandRows = 0, chipLines = 1;
  function bandLayout(r) {
    const band = $('band'), chipsNow = chipForm();
    band.classList.toggle('chips', chipsNow);
    const w = (hasMap ? mapcol : $('mapcol')).clientWidth || innerWidth;
    const colsN = chipsNow ? 1 : !hasMap ? 1 : w >= 560 ? 2 : 1;
    band.style.setProperty('--bc', colsN);
    if (chipsNow) {
      // The height that the busiest step of this run needs, one or two lines, so the map never jumps inside a run.
      band.style.height = 'auto'; chipLines = 1;
      r.legs.forEach((l, i) => { band.innerHTML = bandHtml(HG.conditions(l, r.legs[i - 1], runPresets(r))); chipLines = Math.max(chipLines, lineCount(band)); });
      chipLines = Math.min(2, chipLines);
      band.style.height = `${chipLines * 32 + (chipLines - 1) * 3 + 6}px`;
      return;
    }
    let maxRest = 0;
    r.legs.forEach((l, i) => { maxRest = Math.max(maxRest, HG.conditions(l, r.legs[i - 1], runPresets(r)).rest.length); });
    let rows = 2 + Math.ceil(maxRest / colsN);
    if (hasMap) {
      const cap = Math.floor((mapcol.clientHeight || innerHeight) * 0.3);
      rows = Math.max(2, Math.min(rows, Math.floor((cap - 6 + 3) / 45)));
      band.style.height = `${rows * 42 + (rows - 1) * 3 + 6}px`;
    } else band.style.height = '';
    bandRows = hasMap ? rows : 99;
  }
  const lineCount = (box) => new Set([...box.children].filter((c) => !c.hidden && c.offsetParent).map((c) => c.offsetTop)).size;
  function bandHtml(c) {
    return condItem(c.alive, 'alive') + headItem(c.head) + c.rest.map((it) => condItem(it, '')).join('');
  }
  function condItem(it, cls) {
    // Icon drawn on the dark row, then the label in the state colour; the state also shows in the left edge.
    return `<div class="cond ${cls} s-${it.state}" data-k="${it.hiddenRule ? 'hidden' : it.key}"><span class="lab">${HG.icon(it.icon, '')}${esc(it.label)}</span>` +
      `<span class="txt">${it.html}</span>${it.isNew ? '<span class="new">New</span>' : ''}</div>`;
  }
  // First line: the run's rule set (rated preset with the game's emblem), or one green "No rating" line.
  function headItem(h) {
    if (h.none) return `<div class="cond head none s-ok" data-k="head"><span class="lab">No rating</span><span class="txt">${h.fine ? `${esc(h.fine)}: all fine` : 'no classic rating for this run; the lines below are its rules'}</span></div>`;
    const chips = h.presets.map((p) => `<span class="emb">${HG.icon(p.icon, '')}<b>${esc(p.name)}</b></span>`).join('');
    return `<div class="cond head preset${h.broken ? ' broken' : ''}" data-k="head"><span class="lab">${chips}</span>` +
      `<span class="txt">${h.broken ? 'does not count from this step: see the lines below' : esc(h.presets.map((p) => p.summary).join(' + '))}</span>` +
      `<button type="button" class="rulesbtn" aria-expanded="false">Rules${HG.lib('chevron-down', 's12')}</button>${h.brokenNew ? '<span class="new">New</span>' : ''}</div>`;
  }
  let bandC = null;
  function band(r) {
    const i = st.leg, ps = runPresets(r), c = HG.conditions(r.legs[i], r.legs[i - 1], ps);
    if (c.head.presets && c.head.broken && i > 0) c.head.brokenNew = !HG.conditions(r.legs[i - 1], r.legs[i - 2], ps).head.broken;
    else c.head.brokenNew = false;
    const b = $('band');
    if (bandRun !== r.id) { bandLayout(r); bandRun = r.id; }
    const colsN = +getComputedStyle(b).getPropertyValue('--bc') || 2;
    bandC = c;
    b._head = c.head;
    if (b.classList.contains('chips')) {
      b.innerHTML = bandHtml(c) + '<button type="button" class="cond more" hidden></button>';
      // Fold everything past the second line into "+n".
      const more = b.querySelector('.more'), rest = [...b.querySelectorAll('.cond:not(.alive):not(.more)')];
      const top0 = b.firstElementChild.offsetTop, limit = top0 + (chipLines - 1) * 35 + 2;
      let hidden = 0;
      const over = () => [...b.children].some((x) => !x.hidden && x.offsetTop > limit);
      while (over() && rest.length) { rest.pop().hidden = true; hidden++; more.hidden = false; more.textContent = `+${hidden}`; }
      more.setAttribute('aria-label', `${hidden} more conditions: show all`);
    } else {
      const fit = (bandRows - 2) * colsN;
      let html = headItem(c.head) + condItem(c.alive, 'alive');
      if (c.rest.length > fit) html += c.rest.slice(0, Math.max(0, fit - 1)).map((it) => condItem(it, '')).join('') + `<button type="button" class="cond more lines">+${c.rest.length - Math.max(0, fit - 1)} more rules</button>`;
      else html += c.rest.map((it) => condItem(it, '')).join('');
      const shown = Math.min(c.rest.length, fit);
      if (colsN > 1) { const pad = (colsN - (shown % colsN)) % colsN; html += '<div class="cond empty"></div>'.repeat(pad); }
      b.innerHTML = html;
    }
    b.querySelectorAll('.cond:not(.empty):not(.head):not(.more)').forEach((el) => {
      const t = el.querySelector('.txt');
      const clamped = t.scrollHeight > t.clientHeight + 1 || t.scrollWidth > t.clientWidth + 1;
      el.classList.toggle('clamped', clamped);
      if (clamped || b.classList.contains('chips')) { el.tabIndex = 0; el.setAttribute('role', 'button'); el.setAttribute('aria-label', `${el.querySelector('.lab').textContent}: show the full text`); }
    });
  }
  // The full list, in place of the band (Esc or a click outside closes it).
  function openAll(btn) {
    const pop = $('condpop');
    if (!pop.hidden && pop.dataset.k === 'all') return closeCond();
    const b = $('band'), rr = b.getBoundingClientRect();
    pop.dataset.k = 'all'; pop.className = 'condpop all';
    const colsN = b.classList.contains('chips') ? 1 : +getComputedStyle(b).getPropertyValue('--bc') || 1;
    const c = bandC;
    pop.innerHTML = `<div class="band full" style="--bc:${colsN}">${headItem(c.head)}${condItem(c.alive, 'alive')}${c.rest.map((it) => condItem(it, '')).join('')}</div><div class="popfoot"><span class="small dim">All conditions of this step.</span><button type="button" class="btn small" data-popclose>Close <kbd>Esc</kbd></button></div>`;
    pop.querySelector('[data-popclose]').addEventListener('click', () => { closeCond(); btn.focus?.({ preventScroll: true }); });
    pop.querySelector('.rulesbtn')?.remove();
    pop.hidden = false; btn.setAttribute('aria-expanded', 'true');
    if (innerWidth < 768) {
      // Phone: a full sheet between the run strip and the bottom bar, like the step list and the map.
      pop.classList.add('sheet'); pop.style.width = ''; pop.style.left = ''; pop.style.top = ''; pop.style.maxHeight = '';
      return;
    }
    // Over the map: the band plus about 200 px at most (it scrolls inside), and the map refits into the area below it (P8).
    pop.style.width = `${Math.min(rr.width, innerWidth - 16)}px`;
    pop.style.left = `${Math.max(8, rr.left)}px`; pop.style.top = `${rr.top}px`;
    const wrapR = $('mapwrap').getBoundingClientRect();
    pop.style.maxHeight = `${Math.round(Math.min(rr.height + 200, (wrapR.bottom - rr.top) * 0.6))}px`;
    if (mp) mp.setInset(pop.getBoundingClientRect().bottom - wrapR.top);
  }
  function openRules(btn) {
    const pop = $('condpop'), h = $('band')._head;
    if (!pop.hidden && pop.dataset.k === 'rules') return closeCond();
    pop.dataset.k = 'rules'; pop.className = 'condpop rules';
    pop.innerHTML = h.presets.map((p) => `<div class="rulehead">${HG.icon(p.icon, '')}<b>${esc(p.name)}</b></div><ul>${p.rules.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`).join('') +
      '<p class="small dim">The game\'s own indicator beside the minimap shows the live state; this guide cannot see it.</p>';
    pop.hidden = false; btn.setAttribute('aria-expanded', 'true');
    // As wide as the band, so no fragment of the band shows beside it.
    const rr = btn.closest('.cond').getBoundingClientRect(), br = $('band').getBoundingClientRect();
    pop.style.width = `${Math.min(br.width, innerWidth - 16)}px`;
    pop.style.left = `${Math.max(8, br.left)}px`;
    pop.style.top = `${rr.bottom + 4}px`;
  }
  function openCond(el) {
    const pop = $('condpop');
    if (!pop.hidden && pop.dataset.k === el.dataset.k) return closeCond();
    pop.dataset.k = el.dataset.k;
    pop.className = `condpop ${el.classList.contains('s-no') ? 's-no' : ''} ${el.classList.contains('fine') ? 'fine' : ''}`;
    pop.innerHTML = `<span class="tag ${el.classList.contains('s-no') ? 'alert' : el.classList.contains('fine') ? '' : 'warn'}">${esc(el.querySelector('.lab').textContent)}</span><div>${el.querySelector('.txt').innerHTML}</div>`;
    pop.hidden = false;
    // Inside the column that holds the band (the map column), never reaching into the step detail.
    const r = el.getBoundingClientRect(), col = (innerWidth < 768 ? document.body : mapcol).getBoundingClientRect();
    const lo = Math.max(8, col.left + 4), hi = Math.min(innerWidth - 8, col.right - 4);
    pop.style.width = `${Math.min(pop.offsetWidth, hi - lo)}px`;
    pop.style.left = `${Math.max(lo, Math.min(r.left, hi - pop.offsetWidth))}px`;
    pop.style.top = `${r.bottom + 4}px`;
  }
  function closeCond() { const p = $('condpop'); const wasAll = p.dataset.k === 'all' && !p.hidden; p.hidden = true; p.style.width = ''; p.style.maxHeight = ''; p.classList.remove('sheet'); if (wasAll) mp?.setInset(0); $('band').querySelectorAll('.rulesbtn, .cond.more').forEach((x) => x.setAttribute('aria-expanded', 'false')); }
  $('band').addEventListener('click', (e) => {
    if (e.target.closest('.rulesbtn')) return openRules(e.target.closest('.rulesbtn'));
    if (e.target.closest('.cond.more')) return openAll(e.target.closest('.cond.more'));
    const el = e.target.closest('.cond'), chips = $('band').classList.contains('chips');
    if (el && (el.classList.contains('clamped') || chips) && (chips || !e.target.closest('a'))) { e.preventDefault(); openCond(el); }
  });
  $('band').addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.cond[role=button]')) { e.preventDefault(); openCond(e.target); } });
  document.addEventListener('pointerdown', (e) => { if (!e.target.closest('#condpop, #band')) closeCond(); });

  // ---------- save slot bar ----------
  function slots(r) {
    const bar = $('slotbar'), cur = r.legs[st.leg];
    const used = r.saves.length || r.legs.some((l) => l.quickSlot || l.load);
    if (!used) { bar.innerHTML = '<p class="nosave">No saves in this run</p>'; return; }
    const out = [];
    const box = (n, label, sub, cls, title, jump) => out.push(`<button type="button" class="slot5 ${cls}" title="${esc(title)}"${jump === null ? ' disabled' : ` data-leg="${jump}"`} aria-label="Slot ${n}: ${esc(label)}, ${esc(sub)}"><span class="key">${n}</span><span class="lbl">${esc(label)}</span><span class="sub">${esc(sub)}</span><span class="short">${/savenow|quicknow/.test(cls) ? 'Save' : /loadnow/.test(cls) ? 'Load' : /spent/.test(cls) ? 'done' : /filled/.test(cls) ? 'set' : /empty/.test(cls) ? 'free' : 'off'}</span></button>`);
    for (let n = 1; n <= 3; n++) {
      const here = r.saves.filter((s) => s.slot === n).map((s) => ({ s, made: r.legs.findIndex((l) => l.save === s.id) })).sort((a, b) => a.made - b.made);
      const loadedHere = cur.load && saveById.get(cur.load)?.slot === n && !here.some((h) => h.s.id === cur.load);
      if (!here.length) { box(n, loadedHere ? saveById.get(cur.load).label : 'not used', loadedHere ? 'load this now' : 'in this run', loadedHere ? 'loadnow' : 'off', `Slot ${n}`, null); continue; }
      const { s: sv, made } = [...here].reverse().find((h) => h.made <= st.leg) ?? here[0];
      const now = cur.save === sv.id ? 'savenow' : cur.load === sv.id ? 'loadnow' : '';
      const filled = made >= 0 && made <= st.leg;
      const spent = filled && !now && sv.lastLoad >= 0 && st.leg > sv.lastLoad;
      box(n, sv.label, now === 'savenow' ? 'save here now' : now === 'loadnow' ? 'load this now' : spent ? 'no longer needed' : filled ? `since step ${made + 1}` : `until ${made + 1}`,
        `${spent ? 'spent' : filled ? 'filled' : 'empty'} ${now}`, sv.captures, made >= 0 ? made : null);
    }
    for (const n of [4, 5]) {
      let last = -1; r.legs.forEach((l, i) => { if (l.quickSlot === n && i <= st.leg) last = i; });
      const now = cur.quickSlot === n, next = r.legs.findIndex((l, i) => l.quickSlot === n && i > st.leg);
      box(n, 'Quick save', now ? 'save here now' : last >= 0 ? `from step ${last + 1}` : next >= 0 ? `until ${next + 1}` : 'not used',
        `${last >= 0 ? 'filled' : next >= 0 ? 'empty' : 'off'} ${now ? 'quicknow' : ''}`,
        last >= 0 ? `Throwaway save made before step ${last + 1}: ${r.legs[last].do}` : 'Throwaway slot for saves before risky steps.', last >= 0 ? last : next >= 0 ? next : null);
    }
    bar.innerHTML = out.join('');
  }
  $('slotbar').addEventListener('click', (e) => { const b = e.target.closest('.slot5[data-leg]'); if (b) go(+b.dataset.leg); });
  function slotJump(n, r) {
    if (n <= 3) {
      const here = r.saves.filter((s) => s.slot === n).map((s) => r.legs.findIndex((l) => l.save === s.id)).filter((i) => i >= 0);
      const pick = here.filter((i) => i <= st.leg).pop() ?? here[0];
      if (pick !== undefined) go(pick); else toast(`Slot ${n} is not used in this run`);
    } else {
      // Quick slots are reused: jump to the latest save of the slot at or before this step (else its first one).
      const here = r.legs.map((l, i) => (l.quickSlot === n ? i : -1)).filter((i) => i >= 0);
      const pick = here.filter((i) => i <= st.leg).pop() ?? here[0];
      if (pick !== undefined) go(pick); else toast(`Slot ${n} is not used in this run`);
    }
  }

  // ---------- step detail ----------
  function sizeRun(r) {
    // The ticks block is sized per step (see showStep); Back/Next stay put because they sit at the foot's bottom edge.
    play.style.setProperty('--pops-h', 'auto');
    // The head is one height per run: the tallest head of THIS run (P11). Rows that no step of the run uses are left out;
    // the title row is one or two lines, as the longest title of the run needs at the current width.
    const dh = $('dhead'), ft = $('fromto'), tg = $('dtags');
    if (!r || innerWidth < 768) { $('stitle').style.webkitLineClamp = ''; dh.style.gridTemplateRows = ''; ft.style.display = ''; tg.style.display = ''; play.style.removeProperty('--head-h'); return; }
    const places = r.legs.map((l, i) => headPlace(l, i));
    const hasFT = places.some((p) => p.ft), hasTags = r.legs.some((l, i) => places[i].tags.length || l.warn?.length || (!l.tags.length && !hasMap)), hasUnv = r.legs.some((l) => l.unv);
    ft.style.display = hasFT ? '' : 'none'; tg.style.display = hasTags ? '' : 'none';
    const t = $('stitle'), keep = t.textContent, line = parseFloat(getComputedStyle(t).lineHeight) || 28.8;
    let lines = 1;
    t.style.webkitLineClamp = '3';
    for (const title of r.legs.flatMap((l) => [l.do, ...(l.variants ?? []).map((v) => v.do)])) { t.textContent = title; lines = Math.max(lines, Math.min(3, Math.round(t.scrollHeight / line))); if (lines === 3) break; }
    t.textContent = keep; t.style.webkitLineClamp = String(lines);
    const rows = [32, hasFT && 20, Math.ceil(lines * line), hasTags && 26, hasUnv && 28].filter(Boolean);
    dh.style.gridTemplateRows = rows.map((x) => `${x}px`).join(' ');
    play.style.setProperty('--head-h', `${16 + rows.reduce((a, b) => a + b, 0) + 4 * (rows.length - 1)}px`);
  }
  // "In this step": the places, people, items and disguises the step refers to, as small picture tiles.
  const TILE_TYPES = new Set(['poi', 'area', 'target', 'npc', 'item', 'disguise', 'pickup', 'object', 'start', 'exit', 'intel']);
  function stepEntities(l) {
    const ids = [l.at, l.aimAt];
    const scan = (html) => String(html ?? '').replace(/data-ref="([a-z-]+\/[a-z0-9-]+)"/g, (_, id) => { ids.push(id); return ''; });
    scan(l.text); l.tags.forEach(scan); scan(l.note); ids.push(...l.marks.map((m) => m.split('#')[0]), ...l.refs);
    return [...new Set(ids.filter(Boolean))].filter((id) => TILE_TYPES.has(id.split('/')[0]) && D.cards[id]).slice(0, 9);
  }
  // Picture tiles only for people, disguises and items with a real picture; everything else (places, areas, objects,
  // exits, things without a picture) is one wrapping row of 32 px chips with its wiki icon and name (fix list 2, P2).
  const PIC_TYPES = new Set(['target', 'npc', 'disguise', 'item']);
  function entityTiles(l) {
    const ids = stepEntities(l); if (!ids.length) return '';
    const pics = ids.filter((id) => PIC_TYPES.has(id.split('/')[0]) && D.cards[id].image), chips = ids.filter((id) => !pics.includes(id));
    const chipHtml = chips.map((id) => { const c = D.cards[id]; return `<a class="ref echip ref-${c.type}" data-ref="${id}" href="${c.url}"><img class="ico" src="${HG.linkIcon(c)}" alt=""><span>${esc(c.name)}</span></a>`; }).join('');
    const tileHtml = pics.map((id) => { const c = D.cards[id]; return `<a class="ref etile ref-${c.type}" data-ref="${id}" href="${c.url}"><span class="pic"><img src="${c.image}" alt="" loading="lazy"></span><span class="nm">${esc(c.name)}</span><span class="ty">${esc(c.typeLabel)}</span></a>`; }).join('');
    return `<section class="inthis" aria-label="In this step"><h3>In this step</h3>${chipHtml ? `<div class="echips">${chipHtml}</div>` : ''}${tileHtml ? `<div class="etiles">${tileHtml}</div>` : ''}</section>`;
  }
  // The body shows a fade at its lower edge whenever it overflows, re-checked when pictures load or the size changes.
  const bodyFade = () => {
    const db = $('dbody'); db.classList.toggle('more', db.scrollHeight > db.clientHeight + 4 && db.scrollTop + db.clientHeight < db.scrollHeight - 4);
    detail.classList.toggle('more', innerWidth < 768 && detail.scrollTop + detail.clientHeight < detail.scrollHeight - 4);
  };
  detail.addEventListener('scroll', () => { if (innerWidth < 768) bodyFade(); }, { passive: true });
  $('dbody').addEventListener('scroll', bodyFade, { passive: true });
  $('dbody').addEventListener('load', bodyFade, true);
  // Switch a step between the main line and the way the profile's gear allows; remembered per step in this browser.
  $('dbody').addEventListener('click', (e) => {
    const sk = e.target.closest('button[data-skipto]'); if (sk) { go(+sk.dataset.skipto); return; }
    const b = e.target.closest('button[data-main], button[data-variant]'); if (!b) return;
    const m = { ...mainWay() };
    if (b.dataset.main) m[b.dataset.main] = true; else delete m[b.dataset.variant];
    store.setPref('mainWay', m);
    builtFor = null; render(false, { keepFloor: true });
    $('dbody').querySelector('button[data-main], button[data-variant]')?.focus({ preventScroll: true });
  });
  new ResizeObserver(bodyFade).observe($('dbody'));
  // The place is named once: the destination in the "From → To" line becomes the link, and its tag is dropped.
  function headPlace(l, i) {
    let ft = l.fromto ?? '';
    if (i > 0) ft = ft.replace(/^Start at /, 'Go to ');
    // No place: say only where he comes from ("From the loaded save", "Bridge"); the map chip says "No marker" (P11).
    ft = ft.replace(/^(From the loaded save), go to <b>no fixed place<\/b>$/, '$1').replace(/\s*→\s*<b>no fixed place<\/b>$/, '').replace(/^(Start at|Go to) <b>no fixed place<\/b>$/, '');
    const tags = [];
    for (const t of l.tags) {
      const name = plain(t), b = ft.match(/<b>([^<]*)<\/b>/);
      if (b && b[1].replace(/\s+/g, ' ').trim() === name && !ft.includes('data-ref')) ft = ft.replace(b[0], `<b>${t.replace(/<img[^>]*>/, '')}</b>`);
      else tags.push(t);
    }
    return { ft, tags };
  }
  function showStep(r, opts = {}) {
    const i = st.leg, l = r.legs[i], d = done();
    $('stepno').textContent = `Step ${i + 1} / ${r.legs.length}`;
    $('evt').innerHTML = events(l).map((e) => evHtml(e)).join('');
    // When exactly to save or load: behind the save bar (hover, or a click to keep it open), not in the step's text.
    const ev = $('evt'); evtPin = false; evtPop.hidden = true;
    ev.classList.toggle('hasinfo', !!l.evt?.html);
    if (l.evt?.html) { ev.insertAdjacentHTML('beforeend', '<span class="fi" aria-hidden="true">i</span>'); evtPop.innerHTML = `${l.evt.kind === 'load' ? 'Load' : 'Save'} ${l.evt.html}`; }
    ev.title = l.evt?.html ? 'When to save: hover, or click to keep it open' : '';
    const hp = headPlace(l, i);
    $('fromto').innerHTML = HG.arrows(hp.ft);
    const way = wayOf(l), alt = variantOf(l), cover = coveredBy(r).get(l.key);
    $('stitle').textContent = way ? way.do : l.do;
    // "No marker" appears once: on the map chip where there is a map, in the head only for units without one.
    // Step warnings (data/game/warnings.yaml) come first, one short tag each.
    const warns = (l.warn ?? []).map((w) => `<span class="tag warn wn" data-warn="${w.id}" title="${esc(w.text)}">${esc(w.label)}</span>`).join('');
    $('dtags').innerHTML = warns + (hp.tags.length ? hp.tags.map((t) => `<span class="tag">${t}</span>`).join('') : l.tags.length || hasMap ? '' : '<span class="tag nomark">No marker: see text</span>');
    const unv = $('unvline');
    // The full unverified text is in the body; the head line only points there, at every width (P11).
    if (l.unv) { unv.hidden = false; unv.innerHTML = '<b>Unverified</b><span>open the fallback</span>'; unv.title = 'Show the full text and fallback'; }
    else { unv.hidden = true; unv.innerHTML = ''; }
    // Body: the instruction first, then the unverified text with its fallback, the note, the sources, and the step's things.
    const body = [];
    // Variants: the way the active profile can take is shown, the main (from-zero) line one click away.
    const left = leftOf(r), row = left?.rows.get(l.key);
    if (left && !row.keep) {
      const nx = r.legs.findIndex((x, j) => j > i && left.rows.get(x.key)?.keep);
      body.push(`<div class="callout way" data-left="skip"><span class="k">Already done</span>Everything this part of the run pays is ticked, and nothing you still need continues from it. ${nx < 0 ? 'Nothing is left in this run after it.' : `<button type="button" class="btn small" data-skipto="${nx}">Skip to step ${nx + 1}</button>`}</div>`);
    } else if (left) {
      const tips = [];
      if (l.load && row.load === null) tips.push('No load needed: the other branches from this save are done, so play straight on from the step before the save.');
      if (l.save && !left.saves.has(l.save)) tips.push('This save is not needed any more: only one part of the run still continues from here.');
      if (row.why === 'setup' && l.earns.length) tips.push('Nothing new pops here, but a later step you still need continues from this one.');
      if (tips.length) body.push(`<div class="callout way" data-left="keep"><span class="k">What is left</span>${tips.join(' ')}</div>`);
    }
    if (cover !== undefined) body.push(`<div class="callout way" data-covered><span class="k">Covered by your way</span>Step ${cover + 1} already does this with your gear: you can skip this step. The main line follows.</div>`);
    if (alt) body.push(way
      ? `<div class="callout way" data-way="variant"><span class="k">Your way</span>Uses ${alt.requires.map(reqText).join(', ')}. <button type="button" class="btn small" data-main="${l.key}">Show the main way</button></div>`
      : `<div class="callout way" data-way="main"><span class="k">Main way</span>You can also do this with ${alt.requires.map(reqText).join(', ')}. <button type="button" class="btn small" data-variant="${l.key}">Use your way</button></div>`);
    if (l.requires?.length) body.push(`<div class="callout"><span class="k">Needs</span>${l.requires.map((q) => `${reqText(q)}${metReq(q) ? '' : ' <span class="tag warn">missing</span>'}`).join(', ')}</div>`);
    const text = way ? way.text : l.text;
    if (text) body.push(`<p class="instr">${boldFirst(text)}</p>`);
    // Background (when the game counts it, why this way) and unverified parts are folded behind a chip each, so the
    // step shows only what to do. Hover peeks, a click keeps it open.
    const folds = [];
    if (l.unv) folds.push(`<details class="fold unv" id="unvfull"><summary><span class="fi" aria-hidden="true">!</span>Unverified · fallback</summary><div class="fbody">${l.unv}</div></details>`);
    const notes = [way?.note, l.note].filter(Boolean);
    if (notes.length) folds.push(`<details class="fold"><summary><span class="fi" aria-hidden="true">i</span>Background</summary><div class="fbody">${notes.map((n) => `<p>${n}</p>`).join('')}</div></details>`);
    if (folds.length) body.push(`<div class="folds">${folds.join('')}</div>`);
    if (l.sources.length) body.push(`<details><summary>Sources (${l.sources.length})</summary><ul>${l.sources.map((s) => `<li><a href="${esc(s.url)}" rel="noreferrer" target="_blank">${esc(s.label)}${HG.lib('external', 'tx', 'opens in a new tab')}</a></li>`).join('')}</ul></details>`);
    body.push(entityTiles(l));
    const db = $('dbody'); db.innerHTML = body.join(''); db.scrollTop = 0;
    if (innerWidth < 768) detail.scrollTop = 0;
    bodyFade(); requestAnimationFrame(bodyFade);
    // Ticks: sized to this step (0 to 3 rows, more scroll inside); absent when the step pops nothing.
    const pops = $('pops');
    pops.hidden = !l.earns.length;
    // On a wide screen every row is shown: what should pop must never hide behind a scroll (twelve is only a guard).
    // On a phone the block is pinned over the text, so it stays at three rows with the "+n more" cue.
    pops.style.setProperty('--rows', Math.min(innerWidth < 768 ? 3 : 12, l.earns.length));
    pops.innerHTML = l.earns.length ? `<h3>Should pop here · <kbd>T</kbd> tick <kbd>S</kbd> skip</h3>${l.earns.map((c) => tickRow(c, d)).join('')}<div class="popsmore" hidden></div>` : '';
    if (tickAt !== l.key) { tickAt = l.key; tickCur = null; }
    markTickCur();
    pops.scrollTop = 0; popsCue();
    // Coming up: always the next three steps; a save, load or level change before a step shows as a chip in its row.
    const items = [];
    for (let j = i + 1; j < r.legs.length && items.length < 3; j++) {
      const n = r.legs[j];
      const chips = [...(n.level && n.level !== r.legs[j - 1].level ? [`<span class="cev level">Level ${n.level}</span>`] : []),
        ...events(n).map((e) => `<span class="cev ${e.kind}"><span class="key">${e.slot}</span>${esc(e.text)}</span>`)].join('');
      items.push(`<li${chips ? ' class="has"' : ''}><span class="n">${j + 1}</span>${chips}<button type="button" data-leg="${j}">${esc(doOf(n))}</button></li>`);
    }
    if (!items.length) items.push('<li class="end">Last step: Next finishes the run.</li>');
    $('coming').innerHTML = `<h3>Coming up</h3><ol>${items.join('')}</ol>`;
    $('prev').disabled = i === 0; $('tback').disabled = i === 0;
    const last = i === r.legs.length - 1;
    $('next').innerHTML = `<span>${last ? 'Finish run' : 'Next'}</span>${HG.kbd('→')}`;
    $('tnext').textContent = last ? 'Finish' : 'Next';
    play.style.setProperty('--foot-h', `${$('dfoot').offsetHeight}px`);
    const lastLeg = l.point ? null : [...r.legs.slice(0, i)].reverse().find((x) => x.point) ?? null;
    if (mp) mp.showLeg(l, { keepFloor: opts.keepFloor, lastLeg });
  }
  // Up to three tick rows show; more scroll inside the block with a "+n more" cue that counts the rows still hidden (P3).
  function popsCue() {
    const pops = $('pops'), cue = pops.querySelector('.popsmore'); if (!cue) return;
    cue.hidden = true;
    // With more rows than fit, the block grows by the cue's own height, so three rows stay fully in view above it.
    pops.classList.toggle('over', pops.querySelectorAll('.tick').length > 3 || pops.scrollHeight > pops.clientHeight + 1 + (pops.classList.contains('over') ? 20 : 0));
    const box = pops.getBoundingClientRect();
    const hiddenN = [...pops.querySelectorAll('.tick')].filter((t) => t.getBoundingClientRect().bottom > box.bottom - 2).length;
    if (!hiddenN) return;
    cue.hidden = false; cue.textContent = `+${hiddenN} more · scroll`;
    const again = [...pops.querySelectorAll('.tick')].filter((t) => t.getBoundingClientRect().bottom > cue.getBoundingClientRect().top + 2).length;
    cue.textContent = `+${again} more · scroll`;
  }
  $('pops').addEventListener('scroll', popsCue, { passive: true });
  const focusNext = () => $(innerWidth < 768 ? 'tnext' : 'next').focus({ preventScroll: true });
  $('coming').addEventListener('click', (e) => { const b = e.target.closest('button[data-leg]'); if (b) { go(+b.dataset.leg); focusNext(); } });
  // Folded background: with a mouse, hovering opens it as an overlay and leaving closes it; a click pins it in the text.
  const canHover = matchMedia('(hover: hover)').matches;
  $('dbody').addEventListener('mouseover', (e) => { const d = e.target.closest('details.fold'); if (canHover && d && !d.open) { d.classList.add('peek'); d.open = true; } });
  $('dbody').addEventListener('mouseout', (e) => { const d = e.target.closest('details.fold'); if (d && d.classList.contains('peek') && !d.contains(e.relatedTarget)) { d.open = false; d.classList.remove('peek'); } });
  $('dbody').addEventListener('click', (e) => { const sm = e.target.closest('details.fold > summary'); if (!sm) return; const d = sm.parentElement; if (d.classList.contains('peek')) { e.preventDefault(); d.classList.remove('peek'); } });
  const evtPop = Object.assign(document.createElement('div'), { id: 'evtpop', hidden: true }); detail.append(evtPop);
  let evtPin = false;
  const evtShow = (on) => { if (!$('evt').classList.contains('hasinfo')) return; evtPop.style.top = `${$('evt').getBoundingClientRect().bottom - detail.getBoundingClientRect().top + detail.scrollTop + 4}px`; evtPop.hidden = !on; };
  $('evt').addEventListener('mouseenter', () => evtShow(true));
  $('evt').addEventListener('mouseleave', () => { if (!evtPin) evtShow(false); });
  $('evt').addEventListener('click', () => { evtPin = !evtPin; evtShow(evtPin); });
  $('unvline').addEventListener('click', () => {
    const f = $('unvfull'); if (!f) return;
    f.classList.remove('peek'); f.open = true;
    if (innerWidth < 768) f.scrollIntoView({ block: 'start' }); else { const db = $('dbody'); db.scrollTop = f.offsetTop - db.offsetTop - 8; }
    f.setAttribute('tabindex', '-1'); f.focus({ preventScroll: true });
  });

  // Ticks: shared with the challenges page through localStorage; T ticks the first open one with an Undo toast.
  function setTick(c, on) {
    const cur = new Set(store.ticks(unit)); // only the stored list; the baseline is merged on read
    if (on) cur.add(c); else cur.delete(c);
    store.setDone(unit, cur);
  }
  // Toasts: at the bottom of the detail column; on the phone at the top of the detail, so a tick row is never covered (P10).
  function toast(text, undo) {
    const host = $('toasthost');
    if (innerWidth < 768) { host.style.top = `${Math.max(84, Math.round(detail.getBoundingClientRect().top)) + 6}px`; host.style.bottom = 'auto'; }
    else { host.style.top = ''; host.style.bottom = ''; }
    HG.toast(host, text, undo);
  }
  // One Undo for every tick made while the toast is up: T, T undoes both (P10).
  const undoT = { list: [], at: 0 };
  function tickToast(c, on) {
    const now = Date.now(); if (now - undoT.at > 4000) undoT.list = [];
    undoT.list = undoT.list.filter((x) => x[0] !== c); undoT.list.push([c, on]); undoT.at = now;
    const n = undoT.list.length, verb = on ? 'Ticked' : 'Unticked';
    toast(n > 1 ? `${n} changed: ${undoT.list.map((x) => chName(x[0])).join(', ')}` : `${verb}: ${chName(c)}`, undoAll);
  }
  function undoAll() { for (const [c, on] of [...undoT.list].reverse()) setTick(c, !on); undoT.list = []; refreshTicks(); }
  document.addEventListener('change', (e) => {
    const b = e.target; if (!b.dataset?.ch) return;
    b.blur();                                   // a ticked box must not swallow the step keys
    setTick(b.dataset.ch, b.checked);
    b.closest('.tick')?.classList.toggle('done', b.checked);
    tickToast(b.dataset.ch, b.checked);
    afterTicks();
  });
  function refreshTicks() {
    const d = done();
    document.querySelectorAll('input[data-ch]').forEach((b) => { b.checked = d.has(b.dataset.ch); b.closest('.tick')?.classList.toggle('done', b.checked); });
    afterTicks();
  }
  function afterTicks() {
    const r = run(); if (!r) return;
    if (st.phase === 'play') { buildList(r); markList(r, false); runStrip(r); markTickCur(); }
    else if (st.phase === 'debrief') renderPage();
    HG.wikiIcons(play);
  }
  window.addEventListener('hg:ticks', (e) => { if (e.detail === unit) refreshTicks(); });
  // Tick cursor: one row of the step is marked. T ticks it and moves on to the next open row; S skips it without
  // ticking. So "the first and the third popped" is T, S, T. Works the same from the remote control.
  let tickCur = null, tickAt = null;
  const stepEarns = () => { const r = run(); return r && st.phase === 'play' ? r.legs[st.leg].earns : []; };
  function markTickCur() {
    const earns = stepEarns(), d = done();
    if (!earns.includes(tickCur)) tickCur = earns.find((x) => !d.has(x)) ?? null;
    document.querySelectorAll('#pops .tick').forEach((row) => { const on = row.querySelector('input')?.dataset.ch === tickCur; row.classList.toggle('sel', on); if (on) row.scrollIntoView({ block: 'nearest' }); });
    popsCue?.();
  }
  // The next row after the marked one (wrapping): any row when skipping, the next open one after a tick.
  function tickMove(openOnly) {
    const earns = stepEarns(), d = done(), n = earns.length; if (!n) return;
    const from = Math.max(0, earns.indexOf(tickCur));
    for (let k = 1; k <= n; k++) { const c = earns[(from + k) % n]; if (!openOnly || !d.has(c)) { tickCur = c; return; } }
    // Nothing else is open: the mark stays on the row just ticked, so the next T takes that tick back.
  }
  function tickSkip() { if (!stepEarns().length) return; tickMove(false); markTickCur(); }
  function tickFirst() {
    const r = run(); if (!r || st.phase !== 'play') return;
    markTickCur();
    // On a row that is already ticked (reached with S), T takes the tick back.
    if (tickCur && done().has(tickCur) && r.legs[st.leg].earns.includes(tickCur)) { setTick(tickCur, false); refreshTicks(); tickToast(tickCur, false); return; }
    const c = tickCur && !done().has(tickCur) ? tickCur : r.legs[st.leg].earns.find((x) => !done().has(x));
    if (!c) {
      // Keep the Undo of the ticks just made; only say that nothing else is left.
      if (undoT.list.length && Date.now() - undoT.at <= 4000) { undoT.at = Date.now(); toast(`${undoT.list.length > 1 ? `${undoT.list.length} ticked` : `Ticked: ${chName(undoT.list[0][0])}`} · nothing else here`, undoAll); }
      else toast('Nothing left to tick at this step');
      return;
    }
    tickCur = c; setTick(c, true); tickMove(true); refreshTicks();
    tickToast(c, true);
  }

  // ---------- mastery track: one component for the overview, the debrief and (4px) the top strip ----------
  // Levels come from the route's own numbers: XP still needed for the top level and XP per level of this location.
  const hasTrack = D.masteryLevel != null && D.maxLevel > 1;
  function levelAt(xp) {
    if (!need) return D.maxLevel;
    const toNext = need - Math.max(0, D.maxLevel - D.masteryLevel - 1) * (D.xpPerLevel || 0);
    if (xp < toNext || !D.xpPerLevel) return xp >= need ? D.maxLevel : D.masteryLevel;
    return Math.min(D.maxLevel, D.masteryLevel + 1 + Math.floor((xp - toNext) / D.xpPerLevel));
  }
  // Where each run lands if every pop comes (open challenges counted once, in run order).
  function landings() {
    const d = done(), seen = new Set(); let xp = earnedXp(d);
    return D.runs.map((r) => {
      for (const c of r.legs.flatMap((l) => l.earns)) if (!d.has(c) && !seen.has(c)) { seen.add(c); xp += xpOf[c] ?? 0; }
      return { r, level: levelAt(xp) };
    });
  }
  /** level: reached now; plan: up to which level the plan goes (outlined); span: [from, to] of the run in focus;
   *  fresh: [from, to] gained just now (debrief); tags: [{ level, text }] above the segment where a run lands. */
  function mtrack({ level, plan = level, span = null, fresh = null, tags = [] }) {
    const N = D.maxLevel, cell = (k) => `grid-column:${k};grid-row:1`;
    const segs = Array.from({ length: N }, (_, k) => {
      const lv = k + 1, c = [];
      if (lv <= level) c.push('on'); else if (lv <= plan) c.push('plan');
      if (span && lv > span[0] && lv <= span[1]) c.push('run');
      if (fresh && lv > fresh[0] && lv <= fresh[1]) c.push('fresh');
      if (lv === level) c.push('cur');
      return `<i class="${c.join(' ')}"></i>`;
    }).join('');
    const byLv = new Map(); tags.forEach((t) => byLv.set(t.level, [...(byLv.get(t.level) ?? []), t.text]));
    const tagRow = [...byLv].map(([lv, ts]) => `<span style="${cell(lv)}">${ts.map(esc).join(' ')}</span>`).join('');
    const nums = [...new Set([1, 5, 10, 15, N].filter((n) => n <= N && Math.abs(n - level) > 1).concat(level))].map((n) => `<span class="${n === level ? 'now' : ''}" style="${cell(n)}">${n}</span>`).join('');
    return `<div class="mtrack" style="--n:${N}" role="img" aria-label="Mastery ${level} of ${N}${plan > level ? `; the plan reaches ${plan}` : ''}">${tagRow ? `<div class="mt-tags">${tagRow}</div>` : ''}<div class="mt-segs">${segs}</div><div class="mt-nums">${nums}</div></div>`;
  }

  // ---------- pages: overview, briefing, debrief, finished ----------
  function pageHead(icon, kicker, title) {
    return `<div class="head">${HG.icon(icon) ? `<div class="box">${HG.icon(icon, '')}</div>` : ''}<div><div class="kicker">${kicker}</div><h1>${title}</h1></div></div>`;
  }
  function overviewHtml() {
    const d = done(), nd = needed(), saved = store.play(unit);
    const rs = runsInScope();
    const first = rs.find((r) => !runDone(r, d)) ?? rs[0];
    const contRun = st.run && rs.some((r) => r.id === st.run) && (st.leg > 0 || saved?.phase === 'play') ? run() : null;
    const primary = contRun
      ? `<button class="btn primary block" type="button" data-cont data-enter><span>Continue ${esc(contRun.title.split(':')[0])}, step ${st.leg + 1}: ${esc(contRun.legs[st.leg].do)}</span><kbd>Enter</kbd></button>`
      : first ? `<button class="btn primary block" type="button" data-start="${first.id}" data-enter><span>Start ${esc(first.title.split(':')[0])}: brief me</span><kbd>Enter</kbd></button>` : '';
    const tiles = rs.map((r) => {
      const earns = [...new Set(r.legs.flatMap((l) => l.earns))];
      const cut = nd.get(r.id) ?? -1;
      const badge = runDone(r, d) ? '<span class="tag ok">Done</span>' : cut < 0 ? '<span class="tag">Optional</span>' : cut < r.legs.length - 1 && r.legs.slice(cut + 1).some((l) => l.earns.some((x) => !d.has(x))) ? `<span class="tag">Needed up to step ${cut + 1}</span>` : '';
      return `<article class="runtile${r.id === st.run ? ' cur' : ''}"><div class="rt-head"><div><div class="kicker">Run ${runNo(r)} of ${D.runs.length}</div><h2>${esc(r.title)}</h2></div>${badge}</div>
        <div class="rt-meta">${esc(r.meta ?? `${r.legs.length} steps`)} · ${earns.filter((c) => !d.has(c)).length} of ${earns.length} challenges open</div>${needsHtml(r)}
        <div class="rt-goal">${r.goal ?? ''}</div>${r.unlocks ? `<div class="rt-unl">${r.unlocks}</div>` : ''}
        <details><summary>All ${r.legs.length} steps</summary><ol>${r.legs.map((l) => `<li>${events(l).map((e) => `<span class="ev">[${e.slot}] ${esc(e.text)}</span> `).join('')}${esc(l.do)}${l.earns.length ? ` <span class="ev">(${l.earns.map((c) => esc(chName(c))).join(', ')})</span>` : ''}</li>`).join('')}</ol></details>
        <div class="rt-act"><button class="btn" type="button" data-start="${r.id}">Play this run</button></div></article>`;
    }).join('');
    let track = '';
    if (hasTrack) {
      const now = levelAt(earnedXp(d)), land = landings().filter((x) => rs.includes(x.r));
      const cur = (contRun ?? first) && land.find((x) => x.r === (contRun ?? first));
      const prevLv = cur ? (land[land.indexOf(cur) - 1]?.level ?? now) : now;
      let lastLv = now;
      const tags = land.filter((x) => { const add = x.level > lastLv; lastLv = Math.max(lastLv, x.level); return add && !runDone(x.r, d); }).map((x) => ({ level: x.level, text: `R${runNo(x.r)}` }));
      const plan = Math.max(now, ...land.map((x) => x.level));
      track = `<div class="mastery"><div class="mt-head"><span class="kicker">Location mastery</span><b>${now} / ${D.maxLevel}</b><span class="dim small">${now >= D.maxLevel ? 'top level reached' : plan > now ? `this plan reaches ${plan} if every pop comes` : xpText()}</span></div>${mtrack({ level: now, plan, span: cur && cur.level > prevLv ? [prevLv, cur.level] : null, tags })}</div>`;
    }
    return `<div class="pg">${pageHead('overview', esc(D.kicker), `${esc(D.name)}: the plan`)}${track}
      <div class="scopes" role="radiogroup" aria-label="Scope">${D.scopes.map((s) => `<button class="chip" type="button" role="radio" aria-checked="${s.id === scope}" data-scope="${s.id}">${esc(s.label)}</button>`).join('')}</div>
      ${primary}
      <p>${D.intro ?? ''}</p><p class="dim small">Your position is remembered in this browser.</p>
      ${tiles}
      ${D.rules.length ? `<h3>Rules for the whole map</h3><ul class="rules small">${D.rules.map((x) => `<li>${x}</li>`).join('')}</ul>` : ''}</div>`;
  }
  // What a run needs that this profile lacks (run requirements, loadout gear not owned); nothing when all is met.
  function needsHtml(r) {
    const miss = (r.needs ?? []).filter((q) => !metReq(q));
    return miss.length ? `<div class="rt-needs" data-needs><span class="tag warn">Needs</span> ${miss.map(reqText).join(', ')}</div>` : '';
  }
  function briefHtml(r) {
    const p = st.page;
    const tabs = `<div class="tabs" role="tablist">${BRIEF.map((b, i) => `<button type="button" role="tab" aria-selected="${i === p}" data-tab="${i}">${HG.icon(['objectives', 'loadout', 'saveplan'][i], 'ico')}<span>${BRIEF_LABEL[i]}</span></button>`).join('')}</div>`;
    let body = '';
    if (p === 0) {
      const earns = [...new Set(r.legs.flatMap((l) => l.earns))];
      body = `${needsHtml(r)}<p>${r.goal ?? ''}</p>${r.rules.length ? `<h3>Rules for this run</h3><ul class="rules">${r.rules.map((x) => `<li>${x}</li>`).join('')}</ul>` : ''}
        ${earns.length ? `<h3>What it earns</h3><div>${earns.map((c) => tickRow(c, done())).join('')}</div>` : ''}
        ${r.items.length ? `<h3>What it unlocks</h3><ul class="rules">${r.items.map((x) => `<li>${x}</li>`).join('')}</ul>` : ''}`;
    } else if (p === 1) {
      const role = { 'Starting location': 'lo-start', Suit: 'lo-suit', 'Starting disguise': 'lo-suit', 'Concealed weapon': 'lo-pistol', 'Gear 1': 'lo-gear', 'Gear 2': 'lo-gear', 'Smuggled item': 'lo-smuggle' };
      const tiles = r.loadout.map((s) => {
        // The item's real picture; without one, the slot's own wiki icon large on the slate (never the link-type icon).
        const artOf = (refs, k) => { const ref = refs.find((x) => D.cards[x]) ?? null, c = ref ? D.cards[ref] : null;
          return c?.image ? `<img src="${c.image}" alt="">` : c && /^(item|unlock)$/.test(c.type) ? `<img class="icon" src="${HG.linkIcon(c)}" alt="">` : HG.icon(role[k], 'icon'); };
        const lbl = (k, html) => `<div class="lbl"><div class="kicker">${esc(k)}</div><div class="nm">${html}</div></div>`;
        // A briefcase with something packed in it: the case fills the tile, what it hides sits in the corner.
        if (s.inside) return `<div class="lslot packed"><div class="art">${artOf(s.refs, s.k)}<span class="inside">${artOf(s.inside.refs, 'Gear 1')}</span></div>${lbl(s.k, `${s.html} <span class="with">with ${s.inside.html} inside</span>`)}</div>`;
        return `<div class="lslot${s.lock ? ' locked' : ''}"><div class="art">${artOf(s.refs, s.k)}${s.lock ? `<span class="lock tag warn">${esc(s.lock)}</span>` : ''}</div>${lbl(s.k, s.html)}</div>`;
      }).join('');
      body = `${needsHtml(r)}<p class="dim">${esc(r.loadoutIntro)}</p><div class="loadout">${tiles}</div>${r.loadoutNotes.length ? `<h3>Why this loadout</h3><ul class="rules small">${r.loadoutNotes.map((x) => `<li>${x}</li>`).join('')}</ul>` : ''}`;
    } else {
      body = `<div class="saveplan">${(r.savePlan ?? '').replace(/class="tag"/g, 'class="tag"')}</div>`;
    }
    const mid = st.mid;
    const next = p < 2 ? `<button class="btn${mid ? '' : ' primary'}" type="button" data-bnext><span>Next: ${BRIEF_LABEL[p + 1]}</span>${HG.kbd('→')}</button>` : mid ? '' : '<button class="btn primary" type="button" data-begin><span>Begin run</span><kbd>→</kbd></button>';
    const ret = mid ? `<button class="btn primary" type="button" data-return><span>Back to step ${st.leg + 1}</span><kbd>B</kbd></button>` : '';
    return `<div class="pg">${pageHead('briefing', `Briefing · Run ${runNo(r)} of ${D.runs.length}`, esc(r.title))}${tabs}<div>${body}</div>
      <div class="pgfoot"><button class="btn back" type="button" data-bback>${p === 0 ? '<kbd>O</kbd><span>Overview</span>' : `${HG.kbd('←')}<span>${BRIEF_LABEL[p - 1]}</span>`}</button>${next}${ret}</div></div>`;
  }
  function debriefHtml(r) {
    const d = done(), earns = [...new Set(r.legs.flatMap((l) => l.earns))];
    const ticked = earns.filter((c) => d.has(c) && !baseline.includes(c));
    const before = earns.filter((c) => baseline.includes(c));
    const xp = ticked.reduce((a, c) => a + (xpOf[c] ?? 0), 0), xpAll = earns.filter((c) => !baseline.includes(c)).reduce((a, c) => a + (xpOf[c] ?? 0), 0);
    const rewards = earns.filter((c) => D.challenges[c]?.reward && !baseline.includes(c));
    let mastery = '';
    if (hasTrack) {
      const now = earnedXp(d), lvNow = levelAt(now), lvBefore = levelAt(now - xp);
      const plan = levelAt(now + earns.filter((c) => !d.has(c)).reduce((a, c) => a + (xpOf[c] ?? 0), 0));
      mastery = `<div class="mastery"><div class="mt-head"><span class="kicker">Location mastery</span><b>${lvNow > lvBefore ? `${lvBefore} ${HG.lib('arrow-right', 'tx', 'to')} ` : ''}${lvNow} / ${D.maxLevel}</b>${plan > lvNow ? `<span class="dim small">${plan} once everything of this run is ticked</span>` : ''}</div>${mtrack({ level: lvNow, plan, fresh: lvNow > lvBefore ? [lvBefore, lvNow] : null, span: plan > lvBefore ? [lvBefore, plan] : null })}</div>`;
    }
    // A run that pays a stop of a chain says where the chain goes next.
    const chainBox = (D.chains ?? []).filter((c) => c.run === r.id).map((c) => {
      const got = c.played ? d.size > 0 : c.need.length > 0 && c.need.every((x) => d.has(x));
      const body = c.kind === 'tally' ? (got ? 'This run counts for it.' : 'This run counts for it once its challenge above is ticked.')
        : got ? (c.next ? `Stop ${c.n} of ${c.total} is done. Next stop: <a class="btn small" href="${esc(c.next.href)}">${esc(c.next.label)}</a>` : `Stop ${c.n} of ${c.total} was the last: the chain is complete.`)
        : `Stop ${c.n} of ${c.total}. Tick what this run pays above; then the next stop opens here.`;
      return `<div class="callout way chainbox"><span class="k">${esc(c.name)}</span>${body} <a href="${esc(c.page)}">${c.kind === 'tally' ? 'Where it stands' : 'All stops'}</a></div>`;
    }).join('');
    const nxt = nextRunOf(r);
    return `<div class="pg debrief"><div class="announce">Run ${runNo(r)} · Complete</div>
      <div><div class="kicker">Debrief · Run ${runNo(r)} of ${D.runs.length}</div><h1>${esc(r.title)}</h1></div>
      <p class="dim">Tick everything that showed its popup. Anything left open stays in the plan.</p>
      ${earns.length ? `<div class="dchal"><h3>Challenges of this run</h3>${earns.map((c) => tickRow(c, d)).join('')}
        <div class="dtotal"><span>Run total${before.length ? ` <span class="dim small">(${before.length} already done before this plan, not counted)</span>` : ''}</span><b class="${xp ? '' : 'zero'}">+${fmt(xp)} XP</b><span class="dim small">of ${fmt(xpAll)}</span></div></div>` : '<p>This run has no challenge of its own to tick.</p>'}
      ${chainBox}
      ${mastery}
      ${rewards.length ? `<div><h3>Unlocks</h3><ul class="dunl">${rewards.map((c) => `<li class="${d.has(c) ? 'got' : ''}"><b>${esc(D.challenges[c].reward)}</b><span class="dim small">${d.has(c) ? 'unlocked' : `when ${esc(chName(c))} is ticked`}</span></li>`).join('')}</ul></div>` : ''}
      <div class="pgfoot"><button class="btn back" type="button" data-backplay>${HG.kbd('←')}<span>Back to the last step</span></button><button class="btn primary" type="button" data-nextrun><span>${nxt ? `Next run: ${esc(nxt.title.split(':')[0])}` : 'Finish'}</span><kbd>Enter</kbd></button></div></div>`;
  }
  function finishedHtml() {
    const d = done(), rs = runsInScope();
    const inScope = [...new Set(rs.flatMap((r) => r.legs.flatMap((l) => l.earns)))];
    const all = [...new Set(D.runs.flatMap((r) => r.legs.flatMap((l) => l.earns)))];
    // Counted as he sees it in the game: what the profile already had plus his ticks (P6).
    const doneIn = inScope.filter((c) => d.has(c)), open = inScope.filter((c) => !d.has(c));
    const fresh = doneIn.filter((c) => !baseline.includes(c));
    const outside = all.filter((c) => !inScope.includes(c) && !d.has(c));
    const sum = (cs) => fmt(cs.reduce((a, c) => a + (xpOf[c] ?? 0), 0));
    // "n challenges · x XP", leaving out an XP figure of 0 (the Sniper Assassin maps carry no challenge XP in the data).
    const tally = (cs) => { const xp = cs.reduce((a, c) => a + (xpOf[c] ?? 0), 0); return `challenge${cs.length === 1 ? '' : 's'}${xp ? ` · ${fmt(xp)} XP` : ''}`; };
    const wider = ORDER.slice(ORDER.indexOf(scope) + 1).find((sc) => D.runs.some((r) => r.scope === sc && r.legs.some((l) => l.earns.some((c) => !d.has(c)))));
    const home = HOME?.rows ?? [], at = home.findIndex((x) => x.id === unit);
    // The next mission in story order with open work.
    const nextU = [...home.slice(at + 1), ...home.slice(0, Math.max(0, at))].find((x) => x.open > 0 && x.id !== unit), nextInfo = nextU && HOME.units.find((u) => u.id === nextU.id);
    const label = (t) => `<span>${t}</span><kbd>Enter</kbd>`;
    const primary = wider ? `<button class="btn primary" type="button" data-widen="${wider}" data-enter>${label(`Widen the scope: ${esc(D.scopes.find((x) => x.id === wider)?.label ?? wider)}`)}</button>`
      : nextInfo ? `<a class="btn primary" href="${HG.playUrl(nextInfo.id)}" data-enter>${label(`Next: ${esc(/^escalations$/i.test(nextInfo.mission) ? `${nextInfo.loc} escalations` : nextInfo.mission)}`)}</a>`
        : `<a class="btn primary" href="${HG.homeUrl()}" data-enter>${label('All maps')}</a>`;
    const lv = hasTrack ? levelAt(earnedXp(d)) : null;
    const runsOpen = rs.filter((r) => !runDone(r, d)).length;
    const head = !open.length ? 'Complete' : runsOpen ? `${runsOpen} of ${rs.length} run${rs.length > 1 ? 's' : ''} still open` : 'All runs played';
    return `<div class="pg finished"><div class="announce">${esc(D.mission)} · ${head}</div>
      <div><div class="kicker">${esc(D.kicker)}</div><h1>${esc(D.name)}: ${open.length ? 'where this scope stands' : 'what this scope earned'}</h1></div>
      ${hasTrack ? `<div class="mastery"><div class="mt-head"><span class="kicker">Location mastery</span><b>${lv} / ${D.maxLevel}</b></div>${mtrack({ level: lv })}</div>` : ''}
      <div class="fsum">${doneIn.length ? `<div><span class="kicker">Done in this scope</span><b>${doneIn.length}</b><span class="small dim">${tally(doneIn)}${fresh.length ? ` · ${fresh.length} ticked here` : ''}</span></div>` : ''}
        ${open.length ? `<div><span class="kicker">Still open in this scope</span><b>${open.length}</b><span class="small dim">${tally(open)}</span></div>` : '<div class="nothing"><span class="kicker">Still open in this scope</span><span>Nothing left in this scope</span></div>'}
        ${outside.length ? `<div><span class="kicker">Outside this scope</span><b>${outside.length}</b><span class="small dim">${tally(outside)}</span></div>` : ''}</div>
      <div><h3>Runs</h3><ul class="frun">${rs.map((r) => `<li class="${runDone(r, d) ? 'ok' : ''}"><span class="tag ${runDone(r, d) ? 'ok' : ''}">${runDone(r, d) ? 'Done' : 'Open'}</span>${esc(r.title)}</li>`).join('')}</ul></div>
      <div class="pgfoot fin"><button class="btn back" type="button" data-act-ov><kbd>O</kbd><span>Overview</span></button>${primary}</div></div>`;
  }
  function renderPage() {
    const r = run();
    page.innerHTML = st.phase === 'overview' ? overviewHtml() : st.phase === 'brief' ? briefHtml(r) : st.phase === 'debrief' ? debriefHtml(r) : finishedHtml();
  }
  page.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.scope) { scope = b.dataset.scope; store.setScope(scope); toast(`Scope: ${b.textContent}`); render(); }
    else if (b.dataset.start) startRun(b.dataset.start);
    else if (b.hasAttribute('data-cont')) { st.phase = 'play'; st.mid = false; render(true); }
    else if (b.dataset.tab) { st.page = +b.dataset.tab; render(true); }
    else if (b.hasAttribute('data-bnext')) { st.page++; render(true); }
    else if (b.hasAttribute('data-bback')) { if (st.page > 0) st.page--; else st.phase = 'overview'; render(true); }
    else if (b.hasAttribute('data-begin')) { st.phase = 'play'; st.leg = 0; st.mid = false; render(true); }
    else if (b.hasAttribute('data-return')) { st.phase = 'play'; st.mid = false; render(true); }
    else if (b.hasAttribute('data-nextrun')) nextRun();
    else if (b.hasAttribute('data-backplay')) { st.phase = 'play'; render(true); }
    else if (b.hasAttribute('data-act-ov')) openOverview();
    else if (b.dataset.widen) { scope = b.dataset.widen; store.setScope(scope); openOverview(); }
  });
  const nextRunOf = (r) => { const rs = runsInScope(), d = done(), i = rs.findIndex((x) => x.id === r.id); return rs.slice(i + 1).find((x) => !runDone(x, d)) ?? rs.slice(i + 1)[0]; };
  function startRun(id) { st = { phase: 'brief', run: id, leg: 0, page: 0, mid: false }; render(true); }
  function nextRun() { const n = nextRunOf(run()); if (n) startRun(n.id); else { st.phase = 'finished'; render(true); } }
  function openOverview() { if (st.phase === 'play') st.mid = true; st.phase = 'overview'; render(true); }
  function openBrief() {
    if (!run()) return openOverview();
    if (st.phase === 'brief') { if (st.mid) { st.phase = 'play'; st.mid = false; render(true); } return; }
    // Mid-run survives any chain of Overview and Briefing: only Return, Begin or another run clears it.
    if (st.phase === 'play') st.mid = true;
    st.phase = 'brief'; st.page = 0; render(true);
  }

  // Map content for the pages: the map stays live and shows what the page is about.
  function pageMap(r) {
    if (!mp) return;
    const ats = (legs) => legs.map((l) => l.at).filter(Boolean);
    if (st.phase === 'overview' || st.phase === 'finished') mp.showSet(runsInScope().flatMap((x) => ats(x.legs)));
    else if (st.phase === 'brief') {
      if (st.page === 1) mp.showSet(r.loadout.flatMap((s) => s.refs).filter((x) => mp.byId.has(x)));
      else if (st.page === 2) mp.showSet(ats(r.legs.filter((l) => l.save || l.quickSlot)));
      else mp.showSet([...ats(r.legs), ...r.refs]);
    } else mp.showSet(ats(r.legs));
  }

  // ---------- render ----------
  function render(push = false, opts = {}) {
    if (!run() && st.phase !== 'overview' && st.phase !== 'finished') st.phase = 'overview';
    store.setPlay(unit, { phase: st.phase, run: st.run, leg: st.leg, page: st.page, mid: st.mid });
    syncUrl(push);
    const r = run();
    if (r) st.leg = Math.max(0, Math.min(st.leg, r.legs.length - 1));   // a stored step of another run never shows as "22/14"
    const isPage = st.phase !== 'play';
    cols.classList.toggle('pagephase', isPage); play.classList.toggle('pagephase', isPage);
    page.hidden = !isPage;
    runStrip(r);
    closeCond(); closeList(); closeMapSheet();
    $('thumb').hidden = isPage;
    play.style.gridTemplateRows = '';
    if (isPage) {
      renderPage(); page.scrollTop = 0; pageMap(r); HG.wikiIcons(play);
      $('band').innerHTML = ''; $('slotbar').innerHTML = ''; $('band').style.height = '0px'; bandRun = null;
      return;
    }
    st.leg = Math.max(0, Math.min(st.leg, r.legs.length - 1));
    const newRun = builtFor !== r.id;
    if (newRun || headFor !== r.id) { sizeRun(r); headFor = r.id; }
    if (newRun) buildList(r);
    if (bandRun !== r.id) { bandLayout(r); bandRun = r.id; }
    markList(r, !opts.fromRow);
    showStep(r, opts);
    band(r);
    slots(r);
    HG.wikiIcons(play);
    if (newRun) requestAnimationFrame(() => markList(r, true));
  }
  let headFor = null;
  function go(i, opts = {}) {
    const r = run(); if (!r) return;
    const keepFloor = st.phase === 'play' && i === st.leg;
    st.leg = Math.max(0, Math.min(i, r.legs.length - 1)); st.phase = 'play';
    render(true, { ...opts, keepFloor });         // one history entry per step: browser Back goes to the previous step
  }
  function next() {
    const r = run(); if (!r) return;
    if (st.phase !== 'play') return;
    if (st.leg < r.legs.length - 1) go(st.leg + 1); else { st.phase = 'debrief'; render(true); }
  }
  function back() { if (st.phase === 'play' && st.leg > 0) go(st.leg - 1); }
  // "Skip to step controls": the first tab stop of the page (P11).
  $('skiplink').addEventListener('click', (e) => {
    e.preventDefault();
    const t = st.phase === 'play' ? $(innerWidth < 768 ? 'tnext' : 'next') : page.querySelector('.pgfoot .btn.primary, .pgfoot .btn, [data-enter]');
    t?.focus();
  });
  $('next').addEventListener('click', next); $('tnext').addEventListener('click', next);
  $('prev').addEventListener('click', back); $('tback').addEventListener('click', back);
  $('prev').innerHTML = `${HG.kbd('←')}<span>Back</span>`;
  $('tback').textContent = 'Back';
  $('tsteps').innerHTML = 'Steps <kbd>L</kbd>';
  $('tmap').innerHTML = 'Map <kbd>M</kbd>';

  // ---------- drawers and sheets ----------
  function toggleList() { if (list.classList.contains('open')) closeList(); else openList(); }
  function openList() {
    if (innerWidth >= 1200 && hasMap) { stepsOl.querySelector('li.cur .srow')?.focus({ preventScroll: true }); return; }
    if (innerWidth >= 1200 && !hasMap) { stepsOl.querySelector('li.cur .srow')?.focus({ preventScroll: true }); return; }
    list.classList.add('open'); $('tsteps').setAttribute('aria-pressed', 'true');
    const r = run(); if (r) markList(r, true);
    stepsOl.querySelector('li.cur .srow')?.focus({ preventScroll: true });
  }
  function closeList() { if (!list.classList.contains('open')) return; list.classList.remove('open'); $('tsteps').setAttribute('aria-pressed', 'false'); }
  function toggleMapSheet() { if (innerWidth >= 768 || !mp) return; mapcol.classList.toggle('full'); $('tmap').setAttribute('aria-pressed', String(mapcol.classList.contains('full'))); requestAnimationFrame(() => mp.refit()); }
  function closeMapSheet() { if (!mapcol.classList.contains('full')) return; mapcol.classList.remove('full'); $('tmap').setAttribute('aria-pressed', 'false'); requestAnimationFrame(() => mp?.refit()); }
  $('listclose').addEventListener('click', closeList);
  $('tsteps').addEventListener('click', toggleList);
  $('tmap').addEventListener('click', toggleMapSheet);
  $('mapclose').addEventListener('click', closeMapSheet);
  document.addEventListener('pointerdown', (e) => { if (list.classList.contains('open') && !list.contains(e.target) && !e.target.closest('[data-act=list], #tsteps')) closeList(); });

  // ---------- keys (never scroll the page; inactive while typing or with a modifier) ----------
  HG.keys = [['→ N', 'Next step'], ['← P', 'Previous step'], ['1 2 3 4 5', 'Jump to the step that makes that slot\'s save'], ['S', 'Skip the marked challenge without ticking it (first and third popped: T, S, T)'], ['T', 'Tick the marked challenge of the step, then mark the next open one (Undo in the toast)'],
    ['[ ]', 'Floor down / up'], ['L', 'Step list'], ['M', 'Map (phone)'], ['O', 'Overview'], ['B', 'Briefing, and back to the step'], ['/', 'Switch mission'], ['?', 'This list'], ['Esc', 'Close']];
  // Remote control (opt-in: More, Settings): a helper on this computer passes on desktop hotkeys, so Next, Back and
  // Tick work while the game has the focus. ?remote=1 in the address switches it on too, ?remote=0 off.
  const rq = new URLSearchParams(location.search).get('remote');
  if (rq === '1' || rq === '0') store.setPref('remote', { ...HG.remote(), on: rq === '1' });
  let remoteEs = null;
  // One guide tab answers the remote: the one that was on screen or focused last. It keeps answering while the game
  // has the focus, even if the browser then reports the tab as hidden. Another guide tab takes over the moment it
  // is shown or focused. The connection is watched: if the helper goes quiet or the browser drops it, it is rebuilt.
  const tabId = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const OWNER = 'hg:remote-owner';
  const claim = () => { try { localStorage.setItem(OWNER, tabId); } catch {} remoteConnect(); };
  let lastPing = 0;
  const remoteConnect = () => {
    remoteEs?.close(); remoteEs = null; lastPing = 0;
    const r = HG.remote(); if (!r.on || localStorage.getItem(OWNER) !== tabId) return;
    const keys = { next: 'ArrowRight', back: 'ArrowLeft', tick: 't', skip: 's' };
    remoteEs = new EventSource(`http://127.0.0.1:${r.port}/events`);
    remoteEs.onmessage = (e) => { if (keys[e.data]) document.dispatchEvent(new KeyboardEvent('keydown', { key: keys[e.data], bubbles: true })); };
    remoteEs.addEventListener('ping', () => { lastPing = Date.now(); });
  };
  if (document.visibilityState === 'visible' || !localStorage.getItem(OWNER)) claim(); else remoteConnect();
  window.addEventListener('hg:remote', remoteConnect);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') claim(); });
  window.addEventListener('focus', claim);
  window.addEventListener('storage', (e) => { if (e.key === OWNER && e.newValue !== tabId) remoteConnect(); });
  setInterval(() => {
    const r = HG.remote(); if (!r.on || localStorage.getItem(OWNER) !== tabId) return;
    if (!remoteEs || remoteEs.readyState === 2 || (lastPing && Date.now() - lastPing > 12000)) remoteConnect();
  }, 4000);
  document.addEventListener('keydown', (e) => {
    if (HG.typing(e) || HG.modalOpen() || HG.dropOpen()) return;
    const k = e.key, r = run();
    const handled = () => e.preventDefault();
    if (k === 'Escape') {
      if (!$('condpop').hidden) { closeCond(); return handled(); }
      if (list.classList.contains('open')) { closeList(); return handled(); }
      if (mapcol.classList.contains('full')) { closeMapSheet(); return handled(); }
      if (st.phase === 'brief' && st.mid) { st.phase = 'play'; st.mid = false; render(true); return handled(); }
      return;
    }
    if ((st.phase === 'overview' || st.phase === 'finished') && k === 'Enter' && !e.target.closest?.('button, a, input, summary, select, textarea, [role=button]')) {
      const b = page.querySelector('[data-enter]'); if (b) { handled(); b.click(); return; }
    }
    if (st.phase === 'debrief' && (k === 'Enter' || k === 'ArrowRight' || k === 'n' || k === 'N')) { handled(); return nextRun(); }
    if (st.phase === 'debrief' && (k === 'ArrowLeft' || k === 'p' || k === 'P')) { handled(); st.phase = 'play'; return render(true); }
    if (st.phase === 'brief' && (k === 'ArrowRight' || k === 'n' || k === 'N')) { handled(); if (st.page < 2) { st.page++; render(true); } else if (!st.mid) { st.phase = 'play'; st.leg = 0; render(true); } return; }
    if (st.phase === 'brief' && (k === 'ArrowLeft' || k === 'p' || k === 'P')) { handled(); if (st.page > 0) { st.page--; render(true); } return; }
    switch (k) {
      case 'ArrowRight': case 'n': case 'N': handled(); next(); break;
      case 'ArrowLeft': case 'p': case 'P': handled(); back(); break;
      case 'ArrowUp': case 'ArrowDown': case ' ': case 'PageUp': case 'PageDown': case 'Home': case 'End':
        if (!e.target.closest?.('.dbody, .steps, .page, .pops, textarea, select')) handled(); break;
      case '1': case '2': case '3': case '4': case '5': if (r && st.phase === 'play') { handled(); slotJump(+k, r); } break;
      case 't': case 'T': handled(); tickFirst(); break;
      case 's': case 'S': if (stepEarns().length) { handled(); tickSkip(); } break;
      case '[': handled(); mp?.floorStep(-1); break;
      case ']': handled(); mp?.floorStep(1); break;
      case 'l': case 'L': if (st.phase === 'play') { handled(); toggleList(); } break;
      case 'm': case 'M': handled(); toggleMapSheet(); break;
      case 'o': case 'O': handled(); openOverview(); break;
      case 'b': case 'B': handled(); openBrief(); break;
      default:
    }
  });

  window.addEventListener('popstate', () => { if (fromHash()) render(); });
  let rz = 0;
  window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { const r = run(); if (r && st.phase === 'play') { bandRun = null; sizeRun(r); render(false, { keepFloor: true, fromRow: true }); } }, 120); });

  if (!fromHash() && st.phase === 'play' && !run()) st.phase = 'overview';
  render();
  play.removeAttribute('aria-busy');
  HG.playState = () => ({ ...st, scope });   // read by the test script
  HG.playMap = () => mp;                        // read by the test script (map view checks)
})();
