// Checks the Play screen of the built app against the test criteria of design/debate/DECISION.md, FIX1.md and FIX2.md
// (ported from design/prototype/tools/check.cjs; addresses are mapped by tests/app-urls.cjs).
// Run against a build: npx astro preview, then
//   BASE=http://localhost:4321/hitman-guide/ node tests/check.cjs [--only=1,3,F10,P1] [--vp=1440x900] [--units=sapienza,mumbai]
// --units adds units to the per-step criteria (default: sapienza, mumbai, hawkes-bay, mumbai-escalations,
// paris-holiday-hoarders, singapore, ambrose-island). Output: one line per criterion and viewport with numbers,
// tests/shots/results.json and screenshots in tests/shots/ (OUT= to change).
let playwright;
try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
const fs = require('fs');
const path = require('path');
const { glyphCheck } = require('./glyphs.cjs');
const APP = require('./app-urls.cjs');

const BASE = APP.BASE;
const OUT = process.env.OUT || path.join(__dirname, 'shots');
fs.mkdirSync(OUT, { recursive: true });
const arg = (k) => process.argv.find((a) => a.startsWith(`--${k}=`))?.split('=')[1];
const ONLY = arg('only') ? arg('only').split(',').filter((x) => /^\d+$/.test(x)).map(Number) : null;
const ONLY_F = arg('only') && /F/.test(arg('only')) ? arg('only').split(',').filter((x) => /^F/.test(x)).map((x) => +x.slice(1)) : null;
// Fix list 2 (FIX2.md section P and the icon rule): --only=P1,P3,ICONS
const ONLY_P = arg('only') && /P|ICONS|GLYPHS/.test(arg('only')) ? arg('only').split(',').filter((x) => /^(P\d+|ICONS|GLYPHS)$/.test(x)) : null;
const VPS = (arg('vp') ? [arg('vp')] : ['1440x900', '1200x800', '1024x768', '960x1080', '768x1024', '390x844']).map((s) => s.split('x').map(Number));
const want = (n) => (!ONLY && !ONLY_F && !ONLY_P) || (ONLY && ONLY.includes(n));
const wantP = (k) => (!ONLY && !ONLY_F && !ONLY_P) || (ONLY_P && ONLY_P.includes(k));
const data = APP.data;
const WC = data('whittleton-creek'), ESC = data('whittleton-creek-escalations'), HIM = data('himmelstein'), SG = data('isle-of-sgail');
// The app runs the per-step criteria on more units than the prototype had (--units=a,b; --units= for none).
const EXTRA = (arg('units') ?? 'sapienza,mumbai,hawkes-bay,mumbai-escalations,paris-holiday-hoarders,singapore,ambrose-island').split(',').filter(Boolean).map((u) => [u, data(u)]);
const EXTRA_MAP = EXTRA.filter(([, U]) => U.hasMap);
const results = [];
const report = (crit, vp, pass, detail) => { results.push({ crit, vp, pass, detail }); console.log(`${typeof crit === 'string' ? crit : `C${crit}`} ${vp.padEnd(9)} ${pass ? 'PASS' : 'FAIL'}  ${detail}`); };
// Fix-list items (FIX1.md) checked by measurement: --only=F1,F10 runs just those.
const wantF = (n) => !ONLY_F ? !ONLY && !ONLY_P : ONLY_F.includes(n);
const stepHash = (u, r, i) => { const run = u.runs.find((x) => x.id === r); return `#/all/${r}/step/${run.legs[i].key.slice(r.length + 1)}`; };

async function open(page, u, hash) {
  await page.goto(`${BASE}play.html?u=${u}${hash}`);
  await page.waitForFunction(() => !document.getElementById('play')?.hasAttribute('aria-busy'));
  await page.waitForTimeout(150);
}
const settle = (page) => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
// Bounding boxes of the fixed regions.
const boxes = (page) => page.evaluate(() => {
  const g = (s) => { const e = document.querySelector(s); if (!e || !e.offsetParent && getComputedStyle(e).position !== 'fixed') return null; const r = e.getBoundingClientRect(); return r.width ? [r.x, r.y, r.width, r.height].map((v) => Math.round(v * 10) / 10) : null; };
  return { list: g('#list'), dhead: g('#dhead'), prev: g('#prev'), next: g('#next'), tback: g('#tback'), tnext: g('#tnext'), map: g('#mapcol'), band: g('#band'), slots: g('#slotbar'), canvas: g('#mapwrap') };
});
// On a phone the step head scrolls with the body by design (DECISION: "scrolling body"), so it is not a fixed region there.
const diff = (a, b, phone) => Object.keys(a).filter((k) => !(phone && k === 'dhead') && JSON.stringify(a[k]) !== JSON.stringify(b[k]));

(async () => {
  const browser = await playwright.chromium.launch();
  await APP.patch(browser);
  for (const [W, H] of VPS) {
    const vp = `${W}x${H}`;
    const ctx = await browser.newContext({ viewport: { width: W, height: H }, ...(W < 768 ? { hasTouch: true, isMobile: true } : {}) });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    const phone = W < 768;

    // ---- C1: nothing moves on Next, Back and row click (Whittleton runs 1 and 2)
    if (want(1)) {
      let moves = 0, checks = 0, rowScroll = 0; const where = [];
      for (const r of ['run-1', 'run-2']) {
        await open(page, 'whittleton-creek', stepHash(WC, r, 0));
        const ref = await boxes(page);
        const n = WC.runs.find((x) => x.id === r).legs.length;
        for (let i = 1; i < n; i++) { await page.click(phone ? '#tnext' : '#next'); await settle(page); const b = await boxes(page); checks++; const d = diff(ref, b, phone); if (d.length) { moves++; where.push(`${r} next→${i + 1}: ${d.join(',')}`); } }
        for (let i = n - 2; i >= Math.max(0, n - 6); i--) { await page.click(phone ? '#tback' : '#prev'); await settle(page); const b = await boxes(page); checks++; const d = diff(ref, b, phone); if (d.length) { moves++; where.push(`${r} back→${i + 1}: ${d.join(',')}`); } }
        // row clicks (the list is a column from 1200 px, a drawer below)
        for (const i of [2, 7, 4, Math.min(n - 1, 12)]) {
          if (W < 1200) { await page.keyboard.press('l'); await settle(page); }
          const before = await page.evaluate(() => document.getElementById('steps').scrollTop);
          const row = page.locator(`#steps .srow[data-leg="${i}"]`);
          await row.scrollIntoViewIfNeeded();
          const mid = await page.evaluate(() => document.getElementById('steps').scrollTop);
          await row.click(); await settle(page);
          const after = await page.evaluate(() => document.getElementById('steps').scrollTop);
          if (W >= 1200 && after !== mid) rowScroll++;
          void before;
          const b = await boxes(page); checks++; const d = diff(ref, b, phone); if (d.length) { moves++; where.push(`${r} row ${i + 1}: ${d.join(',')}`); }
        }
      }
      report(1, vp, moves === 0 && rowScroll === 0, `${checks} transitions, ${moves} moved a region, ${rowScroll} row clicks scrolled the list${where.length ? ' · ' + where.slice(0, 4).join(' | ') : ''}`);
    }

    // ---- C2: title, event bar, unverified line, ticks and Back/Next in view without scrolling (every step, runs 1 and 2)
    if (want(2) && ['1440x900', '1024x768', '960x1080'].includes(vp)) {
      let bad = 0, n = 0; const where = [];
      for (const [uid, U, r] of [['whittleton-creek', WC, 'run-1'], ['whittleton-creek', WC, 'run-2'], ...EXTRA.flatMap(([u, X]) => X.runs.slice(0, 2).map((x) => [u, X, x.id]))]) {
        const run = U.runs.find((x) => x.id === r);
        await open(page, uid, stepHash(U, r, 0));
        for (let i = 0; i < run.legs.length; i++) {
          if (i) { await page.click('#next'); await settle(page); }
          n++;
          const res = await page.evaluate(() => {
            const vis = (e) => { if (!e || e.hidden) return true; const r = e.getBoundingClientRect(); return r.top >= 0 && r.left >= 0 && r.bottom <= innerHeight + 0.5 && r.right <= innerWidth + 0.5 && r.height > 0; };
            const t = document.getElementById('stitle');
            const out = [];
            if (!vis(t) || t.scrollHeight > t.clientHeight + 2) out.push('title');
            document.querySelectorAll('#evt .evtbar').forEach((e) => { if (!vis(e)) out.push('event'); });
            if (!vis(document.getElementById('unvline'))) out.push('unverified');
            const pops = document.getElementById('pops'), pr = pops.getBoundingClientRect();
            [...pops.querySelectorAll('.tick')].slice(0, 3).forEach((e) => { const r = e.getBoundingClientRect(); if (r.bottom > pr.bottom + 1 || !vis(e)) out.push('tick'); });
            if (!vis(document.getElementById('prev')) || !vis(document.getElementById('next'))) out.push('nav');
            return out;
          });
          if (res.length) { bad++; where.push(`${uid === 'whittleton-creek' ? '' : uid + '/'}${r}#${i + 1}:${res.join('+')}`); }
        }
      }
      report(2, vp, bad === 0, `${n} steps, ${bad} with something out of view${where.length ? ' · ' + where.slice(0, 6).join(' ') : ''}`);
    }

    // ---- C3: no floating element over the destination or a marked pin (every step of every run with a map)
    if (want(3)) {
      let bad = 0, n = 0, pinsOut = 0; const where = [];
      for (const [uid, U] of [['whittleton-creek', WC], ['whittleton-creek-escalations', ESC], ['isle-of-sgail', SG], ...EXTRA_MAP]) {
        for (const run of U.runs) {
          await open(page, uid, stepHash(U, run.id, 0));
          for (let i = 0; i < run.legs.length; i++) {
            if (i) { await page.click(phone ? '#tnext' : '#next'); await settle(page); }
            n++;
            const res = await page.evaluate(() => {
              const R = (e) => e.getBoundingClientRect();
              const hit = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
              const wrap = R(document.getElementById('mapwrap'));
              const pins = [...document.querySelectorAll('#mapwrap .destpin, #mapwrap .markpin')].map(R);
              const floats = [...document.querySelectorAll('#mapwrap .mapctl, #mapwrap .mchip, #hovercard, #condpop, .toast.show, #list.open')]
                .filter((e) => !e.hidden && getComputedStyle(e).display !== 'none' && getComputedStyle(e).visibility !== 'hidden').map(R).filter((r) => r.width);
              let over = 0, out = 0;
              for (const p of pins) { if (floats.some((f) => hit(p, f))) over++; const cx = (p.left + p.right) / 2, cy = (p.top + p.bottom) / 2; if (cx < wrap.left || cx > wrap.right || cy < wrap.top || cy > wrap.bottom) out++; }
              return { over, out, pins: pins.length };
            });
            if (res.over) { bad++; where.push(`${uid.replace('whittleton-creek', 'wc')}/${run.id}#${i + 1}:${res.over}`); }
            pinsOut += res.out;
          }
        }
      }
      report(3, vp, bad === 0 && pinsOut === 0, `${n} steps, ${bad} with a pin under a control, ${pinsOut} highlighted pins outside the canvas${where.length ? ' · ' + where.slice(0, 6).join(' ') : ''}`);
    }

    // ---- C4: no sideways scroll
    if (want(4)) {
      const pages = [['play.html?u=whittleton-creek#/all/overview'], ['play.html?u=whittleton-creek#/all/run-2/step/mailman'], ['play.html?u=whittleton-creek#/all/run-1/briefing/loadout'],
        ['play.html?u=whittleton-creek#/all/run-1/briefing/saves'], ['play.html?u=whittleton-creek#/all/run-1/debrief'], ['play.html?u=himmelstein#/all/run-1/step/finish'],
        ['play.html?u=whittleton-creek-escalations#/all/run-4/step/l3-kelly'], ['index.html'], ['challenges.html?u=whittleton-creek'], ['glossary.html?u=whittleton-creek']];
      let bad = 0; const where = [];
      for (const [p] of pages) {
        await page.goto(BASE + p); await page.waitForTimeout(350);
        const r = await page.evaluate(() => ({ sw: document.scrollingElement.scrollWidth, iw: innerWidth, sy: document.scrollingElement.scrollHeight > innerHeight + 1 && document.body.classList.contains('playbody') }));
        if (r.sw > r.iw) { bad++; where.push(`${p}: ${r.sw}>${r.iw}`); }
        if (r.sy) { bad++; where.push(`${p}: page scrolls vertically`); }
      }
      report(4, vp, bad === 0, `${pages.length} pages, ${bad} with sideways (or play-page vertical) scroll${where.length ? ' · ' + where.join(' | ') : ''}`);
    }

    // ---- C5: "Keep alive" in words at every step
    if (want(5)) {
      let bad = 0, n = 0;
      for (const [uid, U] of [['whittleton-creek', WC], ['whittleton-creek-escalations', ESC], ['himmelstein', HIM], ['isle-of-sgail', SG], ...EXTRA]) {
        for (const run of U.runs) {
          await open(page, uid, stepHash(U, run.id, 0));
          for (let i = 0; i < run.legs.length; i++) {
            if (i) { await page.click(phone ? '#tnext' : '#next'); await settle(page); }
            n++;
            const ok = await page.evaluate(() => { const e = document.querySelector('.cond.alive'); if (!e) return false; const r = e.getBoundingClientRect(); const t = e.innerText; return /keep alive/i.test(t) && t.replace(/keep alive/i, '').trim().length > 2 && r.width > 40 && r.top >= 0 && r.bottom <= innerHeight; });
            if (!ok) bad++;
          }
        }
      }
      report(5, vp, bad === 0, `${n} steps, ${bad} without a visible "Keep alive" line with words`);
    }

    // ---- C6: phone: Next always on screen, the new title on screen after Next
    if (want(6) && phone) {
      let bad = 0, n = 0; const where = [];
      for (const [uid, U, r] of [['whittleton-creek', WC, 'run-1'], ['whittleton-creek', WC, 'run-2'], ...EXTRA.flatMap(([u, X]) => X.runs.slice(0, 2).map((x) => [u, X, x.id]))]) {
        const run = U.runs.find((x) => x.id === r);
        await open(page, uid, stepHash(U, r, 0));
        for (let i = 0; i < run.legs.length - 1; i++) {
          await page.evaluate(() => { document.getElementById('detail').scrollTop = 99999; });
          const nextVis = await page.evaluate(() => { const r = document.getElementById('tnext').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; });
          await page.click('#tnext'); await settle(page); n++;
          const t = await page.evaluate(() => { const r = document.getElementById('stitle').getBoundingClientRect(); const bar = document.getElementById('thumb').getBoundingClientRect(); return r.top >= 0 && r.bottom <= bar.top; });
          if (!nextVis || !t) { bad++; where.push(`${r}#${i + 2}${nextVis ? '' : ' next-hidden'}${t ? '' : ' title-hidden'}`); }
        }
      }
      report(6, vp, bad === 0, `${n} Next presses, ${bad} failures${where.length ? ' · ' + where.slice(0, 5).join(' ') : ''}`);
    }

    // ---- C7: the three units work
    if (want(7)) {
      const notes = []; let fail = 0;
      for (const [uid, U] of [['whittleton-creek', WC], ['whittleton-creek-escalations', ESC], ['himmelstein', HIM]]) {
        const before = errors.length;
        await open(page, uid, '#/all/overview');
        const tiles = await page.locator('.runtile').count();
        await page.locator('[data-start]').first().click(); await settle(page);
        for (let k = 0; k < 3; k++) await page.keyboard.press('ArrowRight');
        await settle(page);
        const st = await page.evaluate(() => HG.playState());
        const info = await page.evaluate(() => ({ map: !!document.querySelector('#mapwrap .leaflet-container') && getComputedStyle(document.getElementById('mapcol')).display !== 'none',
          slots: document.querySelectorAll('#slotbar .slot5').length, nosave: /No saves in this run/i.test(document.getElementById('runstrip').innerText + document.getElementById('slotbar').innerText),
          levels: document.querySelectorAll('#steps li.div.level').length, nomapnote: !!document.querySelector('.nomapnote'), title: document.getElementById('stitle').textContent }));
        let ok = st.phase === 'play' && tiles === U.runs.length && errors.length === before;
        if (uid === 'himmelstein') ok &&= !info.map && info.nomapnote;
        else ok &&= info.map;
        if (uid === 'whittleton-creek-escalations') ok &&= info.slots === 0 && info.nosave && info.levels > 0;
        if (uid === 'whittleton-creek') ok &&= info.slots === 5;
        if (!ok) fail++;
        notes.push(`${uid}: ${tiles} runs, step "${info.title}", map ${info.map ? 'yes' : 'no'}, slots ${info.slots}${info.nosave ? ', "No saves in this run"' : ''}${info.levels ? `, ${info.levels} level dividers` : ''}${errors.length > before ? `, ERRORS ${errors.slice(before).join(';')}` : ''}`);
      }
      // presets in the band head (Sgail: Run 1 SASO, Run 2 Sniper Assassin, Run 3 no rating)
      for (const [r, want] of [['run-1', /SILENT ASSASSIN, SUIT ONLY/i], ['run-2', /SNIPER ASSASSIN/i], ['run-3', /NO RATING/i]]) {
        await open(page, 'isle-of-sgail', stepHash(SG, r, 1));
        const head = await page.evaluate(() => document.querySelector('#band .cond.head')?.innerText.replace(/\s+/g, ' ') ?? '');
        const ok = want.test(head); if (!ok) fail++;
        notes.push(`sgail ${r} head "${head.slice(0, 60)}" ${ok ? 'ok' : 'FAIL'}`);
      }
      report(7, vp, fail === 0, notes.join(' | '));
    }

    // ---- C8: journeys with click counts
    if (want(8)) {
      const J = [];
      // a) pick what to play from home
      await open(page, 'whittleton-creek', stepHash(WC, 'run-2', 13));
      await page.goto(BASE + 'index.html'); await page.waitForSelector('.cont a, .units a');
      await page.locator('.cont a').first().click(); await page.waitForFunction(() => window.HG?.playState); await settle(page);
      const s1 = await page.evaluate(() => HG.playState());
      J.push(['home → continue', 1, s1.run === 'run-2' && s1.leg === 13 && s1.phase === 'play']);
      // b) briefing mid-run and back to the same step
      const btnBrief = page.locator('#runstrip [data-act=brief]');
      await btnBrief.click(); await settle(page);
      const inBrief = (await page.evaluate(() => HG.playState())).phase === 'brief';
      await page.locator('[data-tab="1"]').click(); await settle(page);
      await page.locator('[data-return]').click(); await settle(page);
      const s2 = await page.evaluate(() => HG.playState());
      J.push(['briefing mid-run (open, loadout tab, return)', 3, inBrief && s2.phase === 'play' && s2.leg === 13]);
      // c) a save then a load branch (Run 1 step 10 saves to slot 2, step 11 loads it)
      await open(page, 'whittleton-creek', stepHash(WC, 'run-1', 9));
      const sv = await page.evaluate(() => ({ evt: document.getElementById('evt').innerText.replace(/\s+/g, ' '), slot: document.querySelector('#slotbar .slot5:nth-child(2)')?.className }));
      await page.click(phone ? '#tnext' : '#next'); await settle(page);
      const ld = await page.evaluate(() => ({ evt: document.getElementById('evt').innerText.replace(/\s+/g, ' '), slot: document.querySelector('#slotbar .slot5:nth-child(2)')?.className, branch: !!document.querySelector('#steps li.cur.inbranch') }));
      J.push([`save then load (${sv.evt} → ${ld.evt})`, 1, /2 SAVE · TOILET/i.test(sv.evt) && /savenow/.test(sv.slot) && /2 LOAD · TOILET/i.test(ld.evt) && /loadnow/.test(ld.slot) && ld.branch]);
      // d) debrief: finish the run, tick, next run
      await open(page, 'whittleton-creek', stepHash(WC, 'run-3', WC.runs[2].legs.length - 1));
      await page.click(phone ? '#tnext' : '#next'); await settle(page);
      const inDeb = (await page.evaluate(() => HG.playState())).phase === 'debrief';
      const boxesN = await page.locator('.page .tick input').count();
      await page.locator('[data-nextrun]').click(); await settle(page);
      const s4 = await page.evaluate(() => HG.playState());
      J.push([`debrief (${boxesN} tick rows) → next`, 2, inDeb && boxesN > 0 && (s4.phase === 'finished' || s4.phase === 'brief')]);
      // e) look up an entity mid-run and return
      await open(page, 'whittleton-creek', stepHash(WC, 'run-1', 1));
      const link = page.locator('#dbody a.ref[data-ref]').first();
      let cardOk = false, cardOverDetail = false;
      if (!phone) {
        await link.hover(); await page.waitForSelector('#hovercard:not([hidden])', { timeout: 2000 }).catch(() => {});
        const c = await page.evaluate(() => { const h = document.getElementById('hovercard'); if (!h || h.hidden) return null; const a = h.getBoundingClientRect(), d = document.getElementById('detail').getBoundingClientRect(), b = document.getElementById('dbody').getBoundingClientRect();
          // FIX1 item 10: with no free corner on the map the card docks at the bottom of the step body; anywhere else over the detail is a failure.
          const docked = a.left >= b.left - 1 && a.right <= b.right + 1 && a.bottom <= b.bottom + 1 && a.top >= b.top - 1;
          return { over: !docked && a.left < d.right && d.left < a.right && a.top < d.bottom && d.top < a.bottom }; });
        cardOk = !!c; cardOverDetail = !!c?.over;
        await page.locator('#hovercard a').first().click();
      } else { await link.click(); await page.waitForSelector('#hovercard:not([hidden])'); cardOk = true; await page.locator('#hovercard a').first().click(); }
      await page.waitForLoadState('load'); const onGloss = APP.isGlossary(page.url());
      await page.goBack(); await page.waitForFunction(() => window.HG?.playState); await settle(page);
      const s5 = await page.evaluate(() => HG.playState());
      J.push([`entity look-up (card ${cardOk ? 'shown' : 'MISSING'}${cardOverDetail ? ', OVER DETAIL' : ''}) → glossary → back`, phone ? 3 : 2, cardOk && !cardOverDetail && onGloss && s5.leg === 1 && s5.phase === 'play']);
      report(8, vp, J.every((j) => j[2]), J.map(([n, c, ok]) => `${n}: ${c} click${c > 1 ? 's' : ''} ${ok ? 'ok' : 'FAIL'}`).join(' | '));
    }

    // ---- C9: keyboard map; no key scrolls the page; focus visible
    if (want(9)) {
      await open(page, 'whittleton-creek', stepHash(WC, 'run-1', 5));
      const S = () => page.evaluate(() => ({ ...HG.playState(), sy: document.scrollingElement.scrollTop, sx: document.scrollingElement.scrollLeft, floor: document.querySelector('.floors button[aria-pressed=true]')?.dataset.f,
        list: document.getElementById('list').classList.contains('open'), map: document.getElementById('mapcol').classList.contains('full'),
        drop: !!document.querySelector('.drop'), dlg: !!document.querySelector('dialog[open]'), toast: !!document.querySelector('.toast.show'), focus: document.activeElement?.className }));
      const res = [];
      const press = async (k) => { await page.keyboard.press(k); await settle(page); return S(); };
      let s = await press('ArrowRight'); res.push(['→', s.leg === 6]);
      s = await press('n'); res.push(['N', s.leg === 7]);
      s = await press('ArrowLeft'); res.push(['←', s.leg === 6]);
      s = await press('p'); res.push(['P', s.leg === 5]);
      s = await press('2'); res.push(['2 (slot 2 save step)', s.leg === 9]);
      s = await press('4'); res.push(['4 (quick slot)', s.leg === 4]);
      s = await press('t'); res.push(['T (toast)', s.toast]);
      const f0 = s.floor; s = await press(']'); const f1 = s.floor; s = await press('['); res.push(['[ ]', phone || (f0 !== f1 && s.floor === f0)]);
      s = await press('l'); res.push(['L', W >= 1200 ? /srow/.test(s.focus || '') : s.list]); await press('Escape');
      s = await press('m'); res.push(['M', phone ? s.map : true]); if (phone) await press('Escape');
      s = await press('o'); res.push(['O', s.phase === 'overview']);
      await page.goto(`${BASE}play.html?u=whittleton-creek${stepHash(WC, 'run-1', 5)}`); await page.waitForTimeout(300);
      s = await press('b'); res.push(['B', s.phase === 'brief']);
      s = await press('b'); res.push(['B again (return)', s.phase === 'play' && s.leg === 5]);
      s = await press('/'); res.push(['/', s.drop]); await press('Escape');
      s = await press('?'); res.push(['?', s.dlg]); await press('Escape');
      s = await S(); res.push(['Esc closes', !s.dlg && !s.drop]);
      const scrolled = (await S()).sy !== 0 || (await S()).sx !== 0;
      for (const k of ['Space', 'Backspace', 'ArrowDown', 'PageDown', 'End']) await page.keyboard.press(k);
      const s2 = await S();
      res.push(['Space/Backspace do nothing, page never scrolls', !scrolled && s2.sy === 0 && s2.sx === 0 && s2.leg === 5 && s2.phase === 'play']);
      // focus visible: tab through the first 12 stops and check an outline is drawn on each
      await page.evaluate(() => document.activeElement?.blur());
      let noOutline = 0;
      for (let k = 0; k < 14; k++) {
        await page.keyboard.press('Tab');
        const o = await page.evaluate(() => { const e = document.activeElement; if (!e || e === document.body) return 'none'; const cs = getComputedStyle(e); return parseFloat(cs.outlineWidth) >= 2 && cs.outlineStyle !== 'none' ? 'ok' : `${e.tagName}.${e.className}`; });
        if (o !== 'ok') noOutline++;
      }
      res.push([`focus outline on 14 tab stops (${noOutline} missing)`, noOutline === 0]);
      report(9, vp, res.every((r) => r[1]), res.filter((r) => !r[1]).map((r) => `${r[0]} FAIL`).join(', ') || `${res.length} key checks ok`);
    }

    // ---- C10: reduced motion
    if (want(10)) {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await open(page, 'whittleton-creek', stepHash(WC, 'run-1', 2));
      await page.click(phone ? '#tnext' : '#next'); await page.keyboard.press('t'); await settle(page);
      const r = await page.evaluate(() => {
        const anims = document.getAnimations().filter((a) => a.playState === 'running');
        const trans = [...document.querySelectorAll('*')].filter((e) => { const cs = getComputedStyle(e); return cs.transitionDuration.split(',').some((d) => parseFloat(d) > 0) || (cs.animationName !== 'none' && parseFloat(cs.animationDuration) > 0); }).length;
        return { anims: anims.length, trans };
      });
      report(10, vp, r.anims === 0 && r.trans === 0, `${r.anims} running animations, ${r.trans} elements with a transition or animation`);
      await page.emulateMedia({ reducedMotion: 'no-preference' });
    }


    // ================= fix list (FIX1.md) =================
    const S = () => page.evaluate(() => HG.playState());
    const R = (sel) => page.evaluate((s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }; }, sel);
    // F1: a mouse tick must not swallow the step keys
    if (wantF(1) && !phone) {
      await open(page, 'isle-of-sgail', stepHash(SG, 'run-1', 6));
      await page.evaluate(() => localStorage.removeItem('hg:isle-of-sgail:done')); await open(page, 'isle-of-sgail', stepHash(SG, 'run-1', 6));
      await page.locator('#pops input[type=checkbox]').first().click(); await settle(page);
      const focusAfter = await page.evaluate(() => document.activeElement?.tagName + (document.activeElement?.type ? ':' + document.activeElement.type : ''));
      const keys = [];
      for (const [k, want] of [['n', 7], ['ArrowRight', 8], ['p', 7], ['ArrowLeft', 6]]) { await page.keyboard.press(k); await settle(page); keys.push((await S()).leg === want); }
      await page.locator('#pops input[type=checkbox]').first().click(); await settle(page);
      await page.keyboard.press('t'); await settle(page); const toast = await page.evaluate(() => !!document.querySelector('.toast.show'));
      await page.evaluate(() => localStorage.removeItem('hg:isle-of-sgail:done'));
      report('F1', vp, keys.every(Boolean) && toast, `focus after tick: ${focusAfter}; N → ← P after tick: ${keys.map((k) => (k ? 'ok' : 'FAIL')).join(' ')}; T after a second tick shows a toast: ${toast}`);
    }
    // F2: zoom button and map drag must not steal the arrow keys
    if (wantF(2) && !phone) {
      await open(page, 'whittleton-creek', stepHash(WC, 'run-1', 0));
      const out = [];
      await page.click('#mapwrap .zin'); await page.waitForTimeout(350); await page.keyboard.press('ArrowRight'); await settle(page); out.push(['zoom+ →', (await S()).leg === 1]);
      const c = await R('#mapwrap');
      await page.mouse.move(c.l + c.w / 2, c.t + c.h / 2); await page.mouse.down(); await page.mouse.move(c.l + c.w / 2 + 60, c.t + c.h / 2 + 40, { steps: 5 }); await page.mouse.up(); await page.waitForTimeout(150);
      for (let k = 0; k < 3; k++) await page.keyboard.press('ArrowRight'); await settle(page); out.push(['drag →→→', (await S()).leg === 4]);
      await page.keyboard.press('ArrowLeft'); await settle(page); out.push(['←', (await S()).leg === 3]);
      const inMap = await page.evaluate(() => !!document.activeElement?.closest?.('#mapwrap'));
      report('F2', vp, out.every((x) => x[1]) && !inMap, `${out.map(([n, ok]) => `${n} ${ok ? 'ok' : 'FAIL'}`).join(', ')}; focus left in the map: ${inMap}`);
    }
    // F3: the return step survives any chain of O and B
    if (wantF(3)) {
      await open(page, 'whittleton-creek', stepHash(WC, 'run-1', 12));
      const chains = [['o', 'b'], ['o', 'b', 'o', 'b'], ['b', 'o', 'b'], ['o', 'b', 'ArrowRight', 'ArrowRight', 'ArrowRight']];
      const res = [];
      for (const ch of chains) {
        await open(page, 'whittleton-creek', stepHash(WC, 'run-1', 12));
        for (const k of ch) { await page.keyboard.press(k); await settle(page); }
        const s1 = await S(); const label = await page.evaluate(() => document.querySelector('[data-return]')?.innerText.replace(/\s+/g, ' ') ?? '');
        await page.keyboard.press('Escape'); await settle(page);
        const s2 = await S();
        res.push([ch.join(' '), s1.phase === 'brief' && /step 13/i.test(label) && s2.phase === 'play' && s2.leg === 12]);
      }
      report('F3', vp, res.every((x) => x[1]), res.map(([n, ok]) => `${n} → Esc: ${ok ? 'back on step 13' : 'FAIL'}`).join(' | '));
    }
    // F4: number keys go to the latest save of the slot at or before the current step
    if (wantF(4)) {
      const res = [];
      const run = SG.runs[0];
      const madeAt = (n) => run.legs.map((l, i) => ((n <= 3 ? run.saves.some((sv) => sv.slot === n && sv.id === l.save) : l.quickSlot === n) ? i : -1)).filter((i) => i >= 0);
      const cases = [];
      for (const from of [3, 7, 9, 13]) for (const n of [1, 2, 3, 4, 5]) { const m = madeAt(n); if (m.length) cases.push([from, String(n), m.filter((i) => i <= from).pop() ?? m[0]]); }
      for (const [from, key, want] of cases) {
        await open(page, 'isle-of-sgail', stepHash(SG, 'run-1', from));
        await page.keyboard.press(key); await settle(page);
        const got = (await S()).leg; res.push([`step ${from + 1} key ${key} → ${got + 1} (want ${want + 1})`, got === want]);
      }
      report('F4', vp, res.every((x) => x[1]), `${res.length} jumps on Sgail Run 1, ${res.filter((x) => !x[1]).length} wrong · ` + res.filter((x) => /key [45]/.test(x[0])).map(([n, ok]) => `${n}${ok ? '' : ' FAIL'}`).join(' | '));
    }
    // F5: one history entry per step: browser Back walks the steps and never leaves the app after the first step
    if (wantF(5)) {
      await page.goto('about:blank');
      await open(page, 'whittleton-creek', stepHash(WC, 'run-1', 0));
      for (let k = 0; k < 4; k++) { await page.click(phone ? '#tnext' : '#next'); await settle(page); }
      const legs = [];
      for (let k = 0; k < 4; k++) { await page.goBack(); await page.waitForTimeout(120); legs.push(APP.isPlay(page.url()) ? (await S()).leg : 'left'); }
      report('F5', vp, JSON.stringify(legs) === '[3,2,1,0]', `4 × Next, then 4 × browser Back: steps ${legs.map((x) => (typeof x === 'number' ? x + 1 : x)).join(' → ')}`);
    }
    // F6: a floor chosen by hand survives a resize; manual zoom or pan shows "Re-centre"
    if (wantF(6) && !phone) {
      await open(page, 'whittleton-creek', stepHash(WC, 'run-1', 2));
      const f0 = await page.evaluate(() => document.querySelector('.floors button[aria-pressed=true]').dataset.f);
      const other = await page.evaluate((f) => [...document.querySelectorAll('.floors button')].map((b) => b.dataset.f).find((x) => x !== f), f0);
      await page.click(`.floors button[data-f="${other}"]`); await settle(page);
      await page.setViewportSize({ width: W - 40, height: H - 30 }); await page.waitForTimeout(400);
      const fA = await page.evaluate(() => document.querySelector('.floors button[aria-pressed=true]').dataset.f);
      const chip = await page.evaluate(() => !document.querySelector('.floorback').hidden);
      await page.setViewportSize({ width: W, height: H }); await page.waitForTimeout(400);
      const fB = await page.evaluate(() => document.querySelector('.floors button[aria-pressed=true]').dataset.f);
      await page.click('.floorback'); await settle(page);
      const rc0 = await page.evaluate(() => !document.querySelector('.recentre').hidden);
      await page.click('#mapwrap .zin'); await page.waitForTimeout(400);
      const rc1 = await page.evaluate(() => !document.querySelector('.recentre').hidden);
      const z1 = await page.evaluate(() => HG.playMap().map.getZoom());
      await page.click('.recentre'); await settle(page);
      const rc2 = await page.evaluate(() => !document.querySelector('.recentre').hidden), z2 = await page.evaluate(() => HG.playMap().map.getZoom());
      const ok = fA === other && fB === other && chip && !rc0 && rc1 && !rc2 && z2 < z1;
      report('F6', vp, ok, `floor ${f0} → ${other} by hand; after resize ${fA}, after resize back ${fB}; "Back to step floor" shown ${chip}; Re-centre before zoom ${rc0}, after zoom ${rc1}, after click ${rc2} (zoom ${z1} → ${z2})`);
    }
    // F10: the hover card never covers the pin it highlights, the destination, a marked pin or a map control
    if (wantF(10) && ['1440x900', '1024x768', '960x1080'].includes(vp)) {
      const run = WC.runs[0]; let links = 0, bad = 0, docked = 0; const where = [];
      await open(page, 'whittleton-creek', stepHash(WC, 'run-1', 0));
      for (let i = 0; i < run.legs.length; i++) {
        if (i) { await page.keyboard.press('n'); await settle(page); }
        const n = await page.locator('#dbody a.ref[data-ref]').count();
        for (let k = 0; k < n; k++) {
          const a = page.locator('#dbody a.ref[data-ref]').nth(k);
          if (!(await a.isVisible())) { await a.scrollIntoViewIfNeeded(); }
          await page.mouse.move(2, 2); await page.waitForTimeout(300);
          await a.hover(); await page.waitForTimeout(380);
          const r = await page.evaluate(() => {
            const card = document.getElementById('hovercard'); if (!card || card.hidden) return null;
            const c = card.getBoundingClientRect(), hit = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
            const id = document.querySelector('#dbody a.ref:hover')?.dataset.ref;
            const keep = [...document.querySelectorAll('#mapwrap .destpin, #mapwrap .markpin, #mapwrap .lastpin, #mapwrap .mapctl, #mapwrap .mchip:not([hidden])' + (id ? `, #mapwrap [data-ent="${id}"]` : ''))].map((e) => e.getBoundingClientRect()).filter((x) => x.width);
            const db = document.getElementById('dbody').getBoundingClientRect();
            const dock = c.left >= db.left - 1 && c.right <= db.right + 1;
            return { over: keep.filter((k) => hit(c, k)).length, dock, id };
          });
          if (!r) continue;
          links++; if (r.dock) docked++;
          if (r.over) { bad++; where.push(`#${i + 1} ${r.id}`); }
        }
        await page.mouse.move(2, 2);
      }
      report('F10', vp, bad === 0 && links > 0, `${links} links hovered on Whittleton Run 1, ${bad} cards over a pin or control, ${docked} docked in the step body${where.length ? ' · ' + where.slice(0, 5).join(' ') : ''}`);
    }
    // F11: a step without a place keeps a dimmed last-place pin and the "No marker" chip
    if (wantF(11)) {
      let n = 0, bad = 0; const where = [];
      for (const [uid, U] of [['whittleton-creek', WC], ['isle-of-sgail', SG], ...EXTRA_MAP]) for (const run of U.runs) {
        const idx = run.legs.map((l, i) => (!l.point && !l.marks.length && run.legs.slice(0, i).some((x) => x.point) ? i : -1)).filter((i) => i >= 0);
        for (const i of idx) {
          await open(page, uid, stepHash(U, run.id, i)); n++;
          const r = await page.evaluate(() => { const p = document.querySelector('#mapwrap .lastpin'), w = document.getElementById('mapwrap').getBoundingClientRect(); const pr = p?.getBoundingClientRect(); return { pin: !!p, inside: !!pr && pr.left >= w.left && pr.right <= w.right && pr.top >= w.top && pr.bottom <= w.bottom, chip: !document.querySelector('.nomarker').hidden, op: p ? +getComputedStyle(p).opacity : 0 }; });
          if (!(r.pin && r.inside && r.chip && r.op < 1)) { bad++; where.push(`${uid.slice(0, 6)}/${run.id}#${i + 1}`); }
        }
      }
      report('F11', vp, bad === 0, `${n} steps without a place, ${bad} without a dimmed last-place pin on the canvas or without the chip${where.length ? ' · ' + where.slice(0, 5).join(' ') : ''}`);
    }
    // F12: the step view fits the previous and current destination and never shows less than ~60 m
    if (wantF(12)) {
      let n = 0, tight = 0, prevOut = 0, minSpan = 1e9; const where = [];
      for (const [uid, U] of [['whittleton-creek', WC], ['isle-of-sgail', SG]]) for (const run of U.runs.slice(0, 2)) {
        await open(page, uid, stepHash(U, run.id, 0));
        for (let i = 0; i < run.legs.length; i++) {
          if (i) { await page.click(phone ? '#tnext' : '#next'); await settle(page); }
          const l = run.legs[i]; if (!l.point) continue; n++;
          const r = await page.evaluate((from) => { const m = HG.playMap().map, b = m.getBounds(); return { span: Math.min(b.getNorth() - b.getSouth(), b.getEast() - b.getWest()), prevIn: !from || b.contains([from.y, from.x]) }; }, l.from);
          minSpan = Math.min(minSpan, r.span); if (r.span < 59) { tight++; where.push(`${run.id}#${i + 1}:${r.span.toFixed(0)}m`); } if (!r.prevIn) prevOut++;
        }
      }
      report('F12', vp, tight === 0 && prevOut === 0, `${n} placed steps, smallest view span ${minSpan.toFixed(0)} m, ${tight} below 60 m, ${prevOut} with the previous destination outside the view${where.length ? ' · ' + where.slice(0, 4).join(' ') : ''}`);
    }
    // F13: phone: the ticks clear the bottom bar on every step
    if (wantF(13) && phone) {
      let n = 0, bad = 0; const where = [];
      for (const [uid, U, r] of [['whittleton-creek', WC, 'run-1'], ['whittleton-creek', WC, 'run-2'], ...EXTRA.flatMap(([u, X]) => X.runs.slice(0, 2).map((x) => [u, X, x.id]))]) {
        const run = U.runs.find((x) => x.id === r);
        await open(page, uid, stepHash(U, r, 0));
        for (let i = 0; i < run.legs.length; i++) {
          if (i) { await page.click('#tnext'); await settle(page); }
          if (!run.legs[i].earns.length) continue; n++;
          const ok = await page.evaluate(() => { const t = document.querySelector('#pops .tick'), bar = document.getElementById('thumb').getBoundingClientRect(), d = document.getElementById('detail').getBoundingClientRect(); if (!t) return false; const r = t.getBoundingClientRect(); return r.bottom <= bar.top + 0.5 && r.top >= d.top && r.height > 20; });
          if (!ok) { bad++; where.push(`${r}#${i + 1}`); }
        }
      }
      report('F13', vp, bad === 0, `${n} steps with ticks, ${bad} with the first tick row under the bottom bar or off screen${where.length ? ' · ' + where.join(' ') : ''}`);
    }
    // F14: chips (under 1200 with a map): at most two lines, "+n" for the rest, Keep alive first and visible, a tap expands
    if (wantF(14) && W < 1200) {
      let n = 0, bad = 0, folded = 0; const where = [];
      for (const [uid, U] of [['whittleton-creek', WC], ['isle-of-sgail', SG], ['whittleton-creek-escalations', ESC], ...EXTRA_MAP]) for (const run of U.runs) {
        await open(page, uid, stepHash(U, run.id, 0));
        for (let i = 0; i < run.legs.length; i++) {
          if (i) { await page.click(phone ? '#tnext' : '#next'); await settle(page); }
          n++;
          const r = await page.evaluate(() => {
            const b = document.getElementById('band'), br = b.getBoundingClientRect();
            const vis = [...b.children].filter((c) => !c.hidden && c.offsetParent);
            const lines = new Set(vis.map((c) => Math.round(c.getBoundingClientRect().top))).size;
            const first = vis.slice().sort((x, y) => x.getBoundingClientRect().top - y.getBoundingClientRect().top || x.getBoundingClientRect().left - y.getBoundingClientRect().left)[0];
            const hidden = [...b.children].filter((c) => c.hidden && !c.classList.contains('more')).length, more = b.querySelector('.cond.more:not([hidden])');
            const inside = vis.every((c) => { const r = c.getBoundingClientRect(); return r.bottom <= br.bottom + 0.5 && r.right <= br.right + 0.5; });
            const links = [...b.querySelectorAll('.cond a')].every((a) => getComputedStyle(a).pointerEvents === 'none');
            return { chips: b.classList.contains('chips'), lines, aliveFirst: first?.classList.contains('alive'), hidden, more: !!more, moreN: more ? +more.textContent.replace('+', '') : 0, inside, links };
          });
          if (r.hidden) folded++;
          const ok = r.chips && r.lines <= 2 && r.aliveFirst && r.inside && r.links && (!r.hidden || (r.more && r.moreN === r.hidden));
          if (!ok) { bad++; where.push(`${uid.slice(0, 6)}/${run.id}#${i + 1}:${JSON.stringify(r)}`); }
        }
      }
      // a tap in the middle of Keep alive opens the full text and does not navigate; "+n" opens the full list
      await open(page, 'whittleton-creek', stepHash(WC, 'run-1', 9));
      const a = await R('#band .cond.alive'); await page.mouse.click(a.l + a.w / 2, a.t + a.h / 2); await settle(page);
      const tap = await page.evaluate(() => !!document.getElementById('play') && !document.getElementById('condpop').hidden);
      await page.keyboard.press('Escape');
      let moreOk = true;
      if (await page.locator('#band .cond.more:not([hidden])').count()) { await page.click('#band .cond.more'); await settle(page); moreOk = await page.evaluate(() => !document.getElementById('condpop').hidden && document.querySelectorAll('#condpop .cond').length > 2); await page.keyboard.press('Escape'); }
      report('F14', vp, bad === 0 && tap && moreOk, `${n} steps, ${bad} breaking the rule, ${folded} folded into "+n"; tap on Keep alive opens it in place: ${tap}; "+n" opens the full list: ${moreOk}${where.length ? ' · ' + where.slice(0, 3).join(' ') : ''}`);
    }
    // F16: the ticks block is sized to the step; Back/Next do not move (C1 checks that)
    if (wantF(16)) {
      let n = 0, bad = 0; const where = [];
      for (const [uid, U, r] of [['whittleton-creek', WC, 'run-1'], ['whittleton-creek', WC, 'run-2'], ...EXTRA.flatMap(([u, X]) => X.runs.slice(0, 2).map((x) => [u, X, x.id]))]) {
        const run = U.runs.find((x) => x.id === r);
        await open(page, uid, stepHash(U, r, 0));
        for (let i = 0; i < run.legs.length; i++) {
          if (i) { await page.click(phone ? '#tnext' : '#next'); await settle(page); }
          n++;
          const e = run.legs[i].earns.length;
          const p = await page.evaluate(() => { const p = document.getElementById('pops'); return { hidden: p.hidden || p.getBoundingClientRect().height === 0, rows: p.querySelectorAll('.tick').length, h: p.getBoundingClientRect().height, text: p.innerText }; });
          const rowH = phone ? 44 : 36;
          const ok = e === 0 ? p.hidden : !p.hidden && p.rows === e && p.h <= 26 + Math.min(3, e) * (rowH + 20) && !/Nothing pops/i.test(p.text);
          if (!ok) { bad++; where.push(`${r}#${i + 1}: ${e} pops, block ${p.hidden ? 'absent' : Math.round(p.h) + 'px'}`); }
        }
      }
      report('F16', vp, bad === 0, `${n} steps, ${bad} with a ticks block not sized to the step${where.length ? ' · ' + where.slice(0, 4).join(' | ') : ''}`);
    }
    // F17: 1200 and wider: band height fixed per run and at most 30% of the map column; overflow folds into "+n more rules"
    if (wantF(17) && W >= 1200) {
      const res = []; let bad = 0;
      for (const [uid, U, rid] of [['isle-of-sgail', SG, 'run-3'], ['isle-of-sgail', SG, 'run-1'], ['whittleton-creek', WC, 'run-1'], ['whittleton-creek-escalations', ESC, 'run-4']]) {
        const run = U.runs.find((x) => x.id === rid);
        await open(page, uid, stepHash(U, rid, 0));
        const hs = new Set(); let maxFrac = 0, more = 0, moreOk = true;
        for (let i = 0; i < run.legs.length; i++) {
          if (i) { await page.click('#next'); await settle(page); }
          const r = await page.evaluate(() => { const b = document.getElementById('band').getBoundingClientRect(), m = document.getElementById('mapcol').getBoundingClientRect(); return { h: Math.round(b.height), frac: b.height / m.height, more: !!document.querySelector('#band .cond.more') }; });
          hs.add(r.h); maxFrac = Math.max(maxFrac, r.frac);
          if (r.more) {
            more++;
            if (more === 1) { await page.click('#band .cond.more'); await settle(page); moreOk = await page.evaluate(() => !document.getElementById('condpop').hidden && document.querySelectorAll('#condpop .cond').length > document.querySelectorAll('#band .cond:not(.more):not(.empty)').length); await page.keyboard.press('Escape'); await settle(page); moreOk &&= await page.evaluate(() => document.getElementById('condpop').hidden); }
          }
        }
        const ok = hs.size === 1 && maxFrac <= 0.301 && moreOk; if (!ok) bad++;
        res.push(`${uid.slice(0, 6)}/${rid}: height ${[...hs].join('/')}px, ${(maxFrac * 100).toFixed(0)}% of the map column, "+n more rules" on ${more} steps${more ? (moreOk ? ' (opens, Esc closes)' : ' (BROKEN)') : ''}`);
      }
      report('F17', vp, bad === 0, res.join(' | '));
    }
    // F18: a unit without a floor plan puts the conditions in the right column; the body keeps its height
    if (wantF(18) && !phone) {
      await open(page, 'himmelstein', stepHash(HIM, 'run-1', 0));
      const r = await page.evaluate(() => { const b = document.getElementById('band').getBoundingClientRect(), d = document.getElementById('detail').getBoundingClientRect(), db = document.getElementById('dbody').getBoundingClientRect(); return { right: b.left >= d.right - 1, top: Math.round(b.top), dtop: Math.round(d.top), body: Math.round(db.height), alive: !!document.querySelector('#band .cond.alive') }; });
      await open(page, 'whittleton-creek', stepHash(WC, 'run-1', 0));
      const wc = await page.evaluate(() => Math.round(document.getElementById('dbody').getBoundingClientRect().height));
      report('F18', vp, r.right && r.top <= r.dtop + 1 && r.alive && r.body >= wc - 60, `conditions column right of the detail: ${r.right} (top ${r.top}, detail top ${r.dtop}); step body ${r.body}px (Whittleton step 1: ${wc}px)`);
    }


    // ================= fix list 2 (FIX2.md section P and the icon rule) =================
    const SKIP_SHOTS = !!ONLY_P;
    // ICONS: no HITMAPS icon outside the map canvas, except the conditions "spotted" and "cameras"; syringe tile shows poison.
    if (wantP('ICONS')) {
      const pages = [['whittleton-creek', stepHash(WC, 'run-1', 1)], ['whittleton-creek', stepHash(WC, 'run-2', 6)], ['isle-of-sgail', stepHash(SG, 'run-1', 6)], ['whittleton-creek', '#/all/overview'],
        ['isle-of-sgail', '#/all/run-1/briefing/loadout'], ['whittleton-creek', '#/all/run-1/briefing/goal'], ['whittleton-creek', '#/all/run-1/debrief'], ['himmelstein', stepHash(HIM, 'run-1', 1)]];
      let bad = 0; const where = [];
      for (const [u, h] of pages) {
        await open(page, u, h);
        // hover one item link so the hover card is part of the count
        const item = page.locator('#dbody a.ref-item[data-ref], .page a.ref-item[data-ref]').first();
        if (!phone && await item.count()) { await item.hover().catch(() => {}); await page.waitForTimeout(380); }
        const r = await page.evaluate(() => [...document.querySelectorAll('img')].filter((i) => !i.closest('#mapwrap') && /icons\/hitmaps\//.test(i.getAttribute('src') || '') && i.offsetParent !== null
          && !/blend-in|camera\.webp/.test(i.getAttribute('src'))).map((i) => i.getAttribute('src').split('/').pop()));
        if (r.length) { bad += r.length; where.push(`${u}${h.slice(0, 30)}: ${[...new Set(r)].join(',')}`); }
        await page.mouse.move(2, 2);
      }
      await open(page, 'isle-of-sgail', '#/all/run-1/briefing/loadout');
      const syr = await page.evaluate(() => [...document.querySelectorAll('.lslot')].find((x) => /Syringe/.test(x.innerText))?.querySelector('.art img')?.getAttribute('src') ?? '');
      const ok = bad === 0 && /wiki\/poison/.test(syr);
      report('ICONS', vp, ok, `${pages.length} views, ${bad} HITMAPS icons outside the map (spotted/cameras excepted); syringe loadout tile: ${syr.split('/').pop() || 'none'}${where.length ? ' · ' + where.slice(0, 3).join(' | ') : ''}`);
    }

    // GLYPHS: no typed or CSS-drawn interface glyph (▾ → × ✓ …) in any Play state; every library icon file loads.
    if (wantP('GLYPHS')) {
      let bad = 0; const notes = [];
      const g = async (label) => { const r = await glyphCheck(page, label); if (!r.ok) { bad++; notes.push(r.detail); } return r; };
      const shot = async (name) => { if (['1440x900', '390x844'].includes(vp)) await page.screenshot({ path: path.join(OUT, `glyphs-${vp}-${name}.png`) }); };
      await open(page, 'whittleton-creek', stepHash(WC, 'run-1', 4)); await g('step, sources folded'); await shot('step-sources-folded');
      await page.evaluate(() => { const d = document.querySelector('#dbody details'); if (d) { d.open = true; d.scrollIntoView({ block: 'nearest' }); } }); await settle(page);
      await g('step, sources open'); await shot('step-sources-open');
      // the conditions band with "+n more rules" (or the chip "+n") open
      let opened = false;
      for (const [u, D] of [['isle-of-sgail', SG], ['whittleton-creek', WC]]) {
        for (const rid of ['run-1', 'run-2']) {
          const run = D.runs.find((x) => x.id === rid); if (!run) continue;
          for (let i = 0; i < run.legs.length && !opened; i++) {
            await open(page, u, stepHash(D, rid, i));
            if (await page.locator('#band .cond.more:not([hidden])').count()) { await page.click('#band .cond.more:not([hidden])'); await settle(page); await page.waitForTimeout(60); opened = true; }
          }
          if (opened) break;
        }
        if (opened) break;
      }
      if (opened) { await g('conditions "+n more" open'); await shot('conditions-more'); await page.keyboard.press('Escape'); }
      else notes.push('no step with "+n more" at this width');
      await open(page, 'isle-of-sgail', stepHash(SG, 'run-1', 6)); await page.click('#band .rulesbtn').catch(() => {}); await settle(page); await g('rules open'); await shot('rules-open');
      for (const h of ['#/all/overview', '#/all/run-1/briefing/goal', '#/all/run-1/briefing/loadout', '#/all/run-1/debrief', '#/all/finished']) { await open(page, 'isle-of-sgail', h); await g(h); }
      await open(page, 'whittleton-creek', '#/all/overview');
      await page.evaluate(() => document.querySelectorAll('details').forEach((d) => { d.open = true; })); await g('overview, all steps open');
      await open(page, 'himmelstein', stepHash(HIM, 'run-1', 1)); await g('himmelstein step');
      await open(page, 'whittleton-creek', stepHash(WC, 'run-1', 2)); await page.evaluate(() => HG.keyHelp()); await settle(page); await g('key help'); await shot('keyhelp'); await page.keyboard.press('Escape');
      if (W < 600) { await open(page, 'whittleton-creek', stepHash(WC, 'run-1', 2)); if (phone) await page.tap('.floorpick').catch(() => {}); else await page.click('.floorpick').catch(() => {}); await settle(page); await g('phone floor list'); await shot('floor-list'); }
      // the toast with Undo after a tick
      await open(page, 'whittleton-creek', stepHash(WC, 'run-1', 1)); await page.keyboard.press('t').catch(() => {}); await settle(page); await g('tick toast'); await page.keyboard.press('t').catch(() => {});
      await page.evaluate(() => { localStorage.removeItem('hg:whittleton-creek:done'); });
      report('GLYPHS', vp, bad === 0, bad ? notes.slice(0, 4).join(' || ') : `Play: every state free of typed or drawn glyphs, library icons loaded${notes.length ? ' · ' + notes.join('; ') : ''}`);
    }

    // P1: hover cards on every link of Whittleton Runs 1 and 2: never over a pin, never over the hovered link; docking rare
    if (wantP('P1')) {
      let links = 0, overPin = 0, overAnyPin = 0, overLink = 0, docked = 0, compact = 0; const where = [];
      for (const rid of ['run-1', 'run-2']) {
        const run = WC.runs.find((x) => x.id === rid);
        await open(page, 'whittleton-creek', stepHash(WC, rid, 0));
        for (let i = 0; i < run.legs.length; i++) {
          if (i) { await page.click(phone ? '#tnext' : '#next'); await settle(page); }
          const n = await page.locator('#detail a.ref[data-ref]').count();
          for (let k = 0; k < n; k++) {
            const a = page.locator('#detail a.ref[data-ref]').nth(k);
            if (!(await a.isVisible())) continue;
            await a.scrollIntoViewIfNeeded().catch(() => {});
            const box = await a.boundingBox(); if (!box || box.width < 2) continue;
            if (phone) {
              await page.evaluate(() => HG.hideCard()); await page.touchscreen.tap(box.x + Math.min(8, box.width / 2), box.y + box.height / 2); await page.waitForTimeout(80);
            } else { await page.mouse.move(2, 2); await page.waitForTimeout(40); await page.mouse.move(box.x + Math.min(6, box.width / 2), box.y + box.height / 2); await page.waitForTimeout(340); }
            const r = await page.evaluate((idx) => {
              const card = document.getElementById('hovercard'); if (!card || card.hidden) return null;
              const c = card.getBoundingClientRect(), hit = (a, b) => a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5;
              const link = document.querySelectorAll('#detail a.ref[data-ref]')[idx], lr = link.getBoundingClientRect(), id = link.dataset.ref;
              const imp = [...document.querySelectorAll('#mapwrap .destpin, #mapwrap .markpin, #mapwrap .lastpin, #mapwrap .mapctl, #mapwrap .mchip:not([hidden])' + `, #mapwrap [data-ent="${id}"]`)].map((e) => e.getBoundingClientRect()).filter((x) => x.width);
              const wrap = document.getElementById('mapwrap').getBoundingClientRect();
              // a pin outside the canvas is clipped by it (not drawn), so only the part inside the canvas counts
              imp.splice(0, imp.length, ...imp.map((x) => ({ left: Math.max(x.left, wrap.left), right: Math.min(x.right, wrap.right), top: Math.max(x.top, wrap.top), bottom: Math.min(x.bottom, wrap.bottom) })).filter((x) => x.right > x.left && x.bottom > x.top));
              const any = [...document.querySelectorAll('#mapwrap .leaflet-marker-icon')].map((e) => e.getBoundingClientRect()).filter((x) => x.width && hit(x, wrap));
              const db = document.getElementById('dbody').getBoundingClientRect();
              return { pin: imp.filter((k) => hit(c, k)).length, any: any.filter((k) => hit(c, k)).length, link: hit(c, lr), dock: c.left >= db.left - 1 && c.right <= db.right + 1 && c.top >= db.top - 1, compact: card.classList.contains('compact'), id };
            }, k);
            if (!r) continue;
            links++; if (r.dock) docked++; if (r.compact) compact++; if (r.any) overAnyPin++;
            if (r.pin) { overPin++; where.push(`${rid}#${i + 1} ${r.id} pin`); }
            if (r.link) { overLink++; where.push(`${rid}#${i + 1} ${r.id} link`); }
          }
          if (!phone) await page.mouse.move(2, 2);
        }
      }
      const dockPct = links ? (100 * docked) / links : 0;
      const ok = links > 0 && overPin === 0 && overLink === 0 && (!['1200x800', '1024x768'].includes(vp) || dockPct < 10);
      report('P1', vp, ok, `${links} links, ${overPin} cards over the destination/marked/own pin or a control, ${overAnyPin} over any drawn pin, ${overLink} over the hovered link, ${docked} docked (${dockPct.toFixed(1)}%), ${compact} compact${where.length ? ' · ' + where.slice(0, 4).join(' | ') : ''}`);
    }

    // P2: "In this step": picture tiles only for people/disguises/items with a picture, the rest 32px chips; fade when the body overflows
    if (wantP('P2')) {
      let n = 0, badTiles = 0, badChips = 0, noFade = 0, tilesSeen = 0, chipsSeen = 0; const where = [];
      for (const [uid, U, rid] of [['whittleton-creek', WC, 'run-1'], ['whittleton-creek', WC, 'run-2'], ['isle-of-sgail', SG, 'run-1']]) {
        const run = U.runs.find((x) => x.id === rid);
        await open(page, uid, stepHash(U, rid, 0));
        for (let i = 0; i < run.legs.length; i++) {
          if (i) { await page.click(phone ? '#tnext' : '#next'); await settle(page); await page.waitForTimeout(30); }
          n++;
          const r = await page.evaluate((phone) => {
            const db = document.getElementById('dbody'), dr = db.getBoundingClientRect();
            const tiles = [...db.querySelectorAll('.etile')], chips = [...db.querySelectorAll('.echip')];
            const badT = tiles.filter((t) => !/^(target|npc|disguise|item)\//.test(t.dataset.ref) || !t.querySelector('.pic img')).length;
            const badC = chips.filter((c) => Math.round(c.getBoundingClientRect().height) !== 32).length;
            let cut, fade;
            if (!phone) { cut = [...db.children].some((e) => e.getBoundingClientRect().bottom > dr.bottom + 1); fade = db.classList.contains('more'); }
            else { const f = document.getElementById('dfoot').getBoundingClientRect(); cut = [...db.querySelectorAll('.etile, .echip, p, .callout')].some((e) => e.getBoundingClientRect().bottom > f.top + 1); fade = document.getElementById('detail').classList.contains('more'); }
            return { tiles: tiles.length, chips: chips.length, badT, badC, cut, fade };
          }, phone);
          tilesSeen += r.tiles; chipsSeen += r.chips; badTiles += r.badT; badChips += r.badC;
          if (r.cut && !r.fade) { noFade++; where.push(`${uid.slice(0, 6)}/${rid}#${i + 1}`); }
        }
      }
      report('P2', vp, badTiles === 0 && badChips === 0 && noFade === 0, `${n} steps, ${tilesSeen} picture tiles (${badTiles} without a picture or of a place type), ${chipsSeen} chips (${badChips} not 32px), ${noFade} steps cut off without the fade${where.length ? ' · ' + where.slice(0, 5).join(' ') : ''}`);
    }

    // P3: ticks block: up to 3 rows visible, more scroll inside with a "+n more" cue; nothing cut without a cue
    if (wantP('P3')) {
      let n = 0, bad = 0, cued = 0; const where = [];
      for (const [uid, U, rid] of [['whittleton-creek', WC, 'run-1'], ['whittleton-creek', WC, 'run-2'], ['isle-of-sgail', SG, 'run-1']]) {
        const run = U.runs.find((x) => x.id === rid);
        await open(page, uid, stepHash(U, rid, 0));
        for (let i = 0; i < run.legs.length; i++) {
          if (i) { await page.click(phone ? '#tnext' : '#next'); await settle(page); }
          const e = run.legs[i].earns.length; if (!e) continue; n++;
          const r = await page.evaluate(() => {
            const p = document.getElementById('pops'), pr = p.getBoundingClientRect(), cue = p.querySelector('.popsmore:not([hidden])');
            const bar = (document.getElementById('thumb').offsetParent ? document.getElementById('thumb') : document.querySelector('.nav')).getBoundingClientRect();
            const lim = Math.min(pr.bottom, cue ? cue.getBoundingClientRect().top : 1e9, bar.top);
            const rows = [...p.querySelectorAll('.tick')].map((t) => t.getBoundingClientRect());
            const full = rows.filter((t) => t.bottom <= lim + 1 && t.top >= pr.top - 1).length;
            return { rows: rows.length, full, cue: cue ? +cue.textContent.match(/\d+/)[0] : 0 };
          });
          if (r.cue) cued++;
          const ok = r.full >= Math.min(3, r.rows) - (r.cue ? r.rows - r.full : 0) && r.full + r.cue === r.rows && (r.full >= Math.min(2, r.rows));
          if (!ok) { bad++; where.push(`${uid.slice(0, 6)}/${rid}#${i + 1}: ${r.full} of ${r.rows} in view, cue +${r.cue}`); }
          if (uid === 'whittleton-creek' && rid === 'run-1' && i === 11) where.push(`WC R1 step 12: ${r.full} of ${r.rows} in view, cue +${r.cue}`);
        }
      }
      // No step of the data pops more than three; a synthetic five-row block checks the cue: three rows in view, "+2 more".
      await open(page, 'whittleton-creek', stepHash(WC, 'run-1', 11));
      const syn = await page.evaluate(() => new Promise((res) => { const ps = document.getElementById('pops'), t = ps.querySelector('.tick'); for (let k = 0; k < 2; k++) ps.insertBefore(t.cloneNode(true), ps.querySelector('.popsmore')); ps.dispatchEvent(new Event('scroll'));
        requestAnimationFrame(() => { const c = ps.querySelector('.popsmore'), cr = c.getBoundingClientRect(), pr = ps.getBoundingClientRect(); res({ cue: c.hidden ? 0 : +c.textContent.match(/\d+/)[0], full: [...ps.querySelectorAll('.tick')].filter((x) => { const r = x.getBoundingClientRect(); return r.top >= pr.top - 1 && r.bottom <= cr.top + 1; }).length }); }); }));
      if (!(syn.cue === 2 && syn.full === 3)) bad++;
      where.push(`synthetic 5 rows: ${syn.full} in view, cue +${syn.cue}`);
      report('P3', vp, bad === 0, `${n} steps with pops, ${bad} with a row cut off and no matching cue, ${cued} with a "+n more" cue${where.length ? ' · ' + where.slice(-5).join(' | ') : ''}`);
    }

    // P4: Sniper Assassin map (Himmelstein): no mastery line, badge, track or "XP to mastery" anywhere
    if (wantP('P4')) {
      const res = [];
      for (const h of ['#/all/overview', stepHash(HIM, 'run-1', 1), '#/all/run-1/briefing/goal', '#/all/run-1/debrief', '#/all/finished']) {
        await open(page, 'himmelstein', h);
        const r = await page.evaluate(() => { const t = [...document.body.querySelectorAll('#runstrip, #page, #detail, #strip .badge, #mapcol')].map((e) => e.innerText).join(' '); return { mastery: /XP to mastery|mastery \d+ reached|location mastery\s*\d|mastery \d+ ?\/ ?\d+/i.test(t), badge: !!document.querySelector('#strip .badge'), track: !!document.querySelector('.mtrack') }; });
        res.push([h.split('/').slice(-2).join('/'), !r.mastery && !r.badge && !r.track, r]);
      }
      report('P4', vp, res.every((x) => x[1]), res.map(([h, ok, r]) => `${h}: ${ok ? 'none' : JSON.stringify(r)}`).join(' | '));
    }

    // P5: the top-strip badge recounts from ticks (as the debrief and Unlocks do), also live after a tick
    if (wantP('P5')) {
      const meta = data('status-meta.json')['isle-of-sgail'];
      const ids = [...new Set(SG.runs.slice(0, 2).flatMap((r) => r.legs.flatMap((l) => l.earns)))].filter((c) => !SG.baseline.includes(c));
      await open(page, 'isle-of-sgail', '#/all/overview');
      await page.evaluate((ids) => localStorage.setItem('hg:isle-of-sgail:done', JSON.stringify(ids)), ids);
      const earned = ids.reduce((a, c) => a + (meta.challenges[c]?.xp ?? 0), 0), left = Math.max(0, meta.xpNeeded - earned);
      const want = left ? Math.max(meta.masteryLevel, 20 - Math.ceil(left / 6000)) : 20;
      await open(page, 'isle-of-sgail', '#/all/run-2/debrief'); await page.reload(); await page.waitForFunction(() => !document.getElementById('play')?.hasAttribute('aria-busy')); await page.waitForTimeout(300);
      const a = await page.evaluate(() => ({ badge: document.querySelector('#strip .badge b')?.textContent, deb: document.querySelector('.debrief .mt-head b')?.textContent, on: document.querySelectorAll('#strip .badge .mtrack i.on').length }));
      // live: untick everything of run 2 by T-less route (storage event path): set and dispatch
      await page.evaluate(() => { localStorage.setItem('hg:isle-of-sgail:done', '[]'); window.dispatchEvent(new CustomEvent('hg:ticks', { detail: 'isle-of-sgail' })); });
      await page.waitForTimeout(200);
      const b = await page.evaluate(() => document.querySelector('#strip .badge b')?.textContent);
      await page.evaluate(() => localStorage.removeItem('hg:isle-of-sgail:done'));
      const ok = a.badge === `${want} / 20` && a.on === want && (a.deb ?? '').endsWith(`${want} / 20`) && b === `${meta.masteryLevel} / 20`;
      report('P5', vp, ok, `${ids.length} challenges of Sgail Runs 1–2 ticked: badge "${a.badge}" (${a.on} segments), debrief "${a.deb}", expected ${want}; after unticking live: "${b}"`);
    }

    // P6: finished page: counts include the baseline plus ticks, no tile showing 0, primary on one centred line with Enter
    if (wantP('P6')) {
      const res = [];
      for (const u of ['whittleton-creek', 'isle-of-sgail', 'himmelstein']) {
        await open(page, u, '#/all/finished');
        const r = await page.evaluate(() => {
          const zeros = [...document.querySelectorAll('.fsum b')].filter((b) => /^0$/.test(b.textContent.trim())).length;
          const btn = document.querySelector('.pgfoot [data-enter]'), br = btn.getBoundingClientRect(), sp = btn.querySelector('span').getBoundingClientRect();
          const kbd = btn.querySelector('kbd');
          const centred = Math.abs((sp.left + (kbd && kbd.offsetParent ? kbd.getBoundingClientRect().right : sp.right)) / 2 - (br.left + br.right) / 2) < 6;
          return { zeros, sum: document.querySelector('.fsum')?.innerText.replace(/\s+/g, ' '), oneLine: sp.height < 24, centred, kbd: !!kbd, label: btn.innerText.replace(/\s+/g, ' '), href: btn.getAttribute('href') };
        });
        const ok = r.zeros === 0 && r.oneLine && r.centred && r.kbd && (u !== 'whittleton-creek' || /27 challenges · 47,000 XP/.test(r.sum));
        res.push([`${u}: "${r.sum}" · button "${r.label}" one line ${r.oneLine}, centred ${r.centred}`, ok]);
      }
      // Enter acts on the primary
      await open(page, 'whittleton-creek', '#/all/finished'); await page.keyboard.press('Enter'); await page.waitForTimeout(400);
      const went = !/finished/.test(page.url());
      report('P6', vp, res.every((x) => x[1]) && went, res.map(([t, ok]) => `${t}${ok ? '' : ' FAIL'}`).join(' | ') + ` | Enter follows the primary: ${went}`);
    }

    // P7: phone map: one "Floor n" button that opens the floor list, no zoom buttons, nothing overlaps
    if (wantP('P7') && W < 600) {
      let bad = 0; const notes = [];
      for (const [uid, U, rid, i] of [['isle-of-sgail', SG, 'run-1', 3], ['whittleton-creek', WC, 'run-1', 2], ['isle-of-sgail', SG, 'run-2', 2]]) {
        await open(page, uid, stepHash(U, rid, i));
        const r = await page.evaluate(() => {
          const vis = (e) => e && !e.hidden && e.offsetParent !== null && getComputedStyle(e).display !== 'none';
          const pick = document.querySelector('.floorpick'), zoom = document.querySelector('#mapwrap .zoom'), floors = document.querySelector('#mapwrap .floors');
          const els = [pick, ...document.querySelectorAll('#mapwrap .mchip:not([hidden])')].filter(vis).map((e) => e.getBoundingClientRect());
          const hit = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
          let over = 0; for (let x = 0; x < els.length; x++) for (let y = x + 1; y < els.length; y++) if (hit(els[x], els[y])) over++;
          return { pick: vis(pick), h: pick ? Math.round(pick.getBoundingClientRect().height) : 0, text: pick?.innerText, zoom: vis(zoom), floors: vis(floors), over };
        });
        await page.tap('.floorpick'); await settle(page);
        const o = await page.evaluate(() => { const bs = [...document.querySelectorAll('#mapwrap .floors button')].filter((b) => b.offsetParent); const rs = bs.map((b) => b.getBoundingClientRect()); const pick = document.querySelector('.floorpick').getBoundingClientRect();
          const hit = (a, b) => a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5; let over = 0; rs.forEach((r, k) => { if (hit(r, pick)) over++; rs.slice(k + 1).forEach((q) => { if (hit(r, q)) over++; }); });
          return { n: bs.length, minH: Math.min(...rs.map((r) => r.height)), over, other: bs.find((b) => b.getAttribute('aria-pressed') !== 'true')?.dataset.f }; });
        if (o.other !== undefined) await page.tap(`#mapwrap .floors button[data-f="${o.other}"]`);
        await settle(page);
        const after = await page.evaluate(() => ({ text: document.querySelector('.floorpick').innerText, open: document.querySelector('#mapwrap .mapctl').classList.contains('open') }));
        const ok = r.pick && r.h >= 36 && !r.zoom && !r.floors && r.over === 0 && o.n > 1 && o.minH >= 36 && o.over === 0 && !after.open && after.text.includes(o.other);
        if (!ok) bad++;
        notes.push(`${uid.slice(0, 6)}/${rid}#${i + 1}: button "${r.text}" ${r.h}px, zoom shown ${r.zoom}, list shown ${r.floors}, overlaps ${r.over}; open: ${o.n} floors ≥${Math.round(o.minH)}px, overlaps ${o.over}; picked → "${after.text}"`);
      }
      report('P7', vp, bad === 0, notes.join(' | '));
    }

    // P8: "+n more rules" over the map: the destination pin stays visible below it; a full sheet on the phone
    if (wantP('P8')) {
      let tried = 0, bad = 0; const notes = [];
      for (const [uid, U, rid] of [['isle-of-sgail', SG, 'run-3'], ['whittleton-creek-escalations', ESC, 'run-4'], ['isle-of-sgail', SG, 'run-1']]) {
        const run = U.runs.find((x) => x.id === rid);
        await open(page, uid, stepHash(U, rid, 0));
        for (let i = 0; i < run.legs.length && tried < 6; i++) {
          if (i) { await page.click(phone ? '#tnext' : '#next'); await settle(page); }
          if (!(await page.locator('#band .cond.more:not([hidden])').count()) || !run.legs[i].point) continue;
          tried++;
          await page.click('#band .cond.more:not([hidden])'); await settle(page); await page.waitForTimeout(60);
          const r = await page.evaluate(() => {
            const p = document.getElementById('condpop').getBoundingClientRect(), w = document.getElementById('mapwrap').getBoundingClientRect();
            const d = document.querySelector('#mapwrap .destpin'), dr = d?.getBoundingClientRect();
            const hit = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
            return { sheet: document.getElementById('condpop').classList.contains('sheet'), top: Math.round(p.top), bottom: Math.round(p.bottom), ih: innerHeight, covered: !!dr && hit(dr, p), inMap: !!dr && dr.top >= w.top && dr.bottom <= w.bottom && dr.left >= w.left && dr.right <= w.right, ghost: d?.classList.contains('ghost') };
          });
          const ok = phone ? r.sheet && r.top === 84 && r.bottom === r.ih - 56 : !r.covered && r.inMap;
          if (!ok) bad++;
          notes.push(`${uid.slice(0, 6)}/${rid}#${i + 1}: ${phone ? `sheet ${r.sheet} ${r.top}–${r.bottom}` : `pin covered ${r.covered}, in map ${r.inMap}`}`);
          await page.keyboard.press('Escape'); await settle(page);
        }
      }
      report('P8', vp, bad === 0, `${tried} steps with "+n more rules" opened, ${bad} failing${notes.length ? ' · ' + notes.slice(0, 4).join(' | ') : ' (none at this width)'}`);
    }

    // P9: overview: Enter starts or continues; the start button shows the Enter cap; the picker folds accents and matches any word
    if (wantP('P9')) {
      await page.evaluate(() => { for (const k of Object.keys(localStorage)) if (/:play$/.test(k)) localStorage.removeItem(k); });
      await open(page, 'isle-of-sgail', '#/all/overview');
      const cap = await page.evaluate(() => { const b = document.querySelector('[data-enter]'); const k = b?.querySelector('kbd'); return { kbd: !!k, shown: !!k && k.offsetParent !== null, text: b?.innerText.replace(/\s+/g, ' ') }; });
      await page.evaluate(() => document.activeElement?.blur());
      await page.keyboard.press('Enter'); await settle(page);
      const s1 = await S();
      await open(page, 'whittleton-creek', stepHash(WC, 'run-2', 4)); await page.keyboard.press('o'); await settle(page);
      await page.keyboard.press('Enter'); await settle(page);
      const s2 = await S();
      await page.keyboard.press('/'); await page.keyboard.type('sgail'); await page.waitForTimeout(100);
      const f1 = await page.evaluate(() => [...document.querySelectorAll('.drop a[data-u]')].map((a) => a.dataset.u));
      await page.fill('.drop input', 'pill whittleton'); await page.waitForTimeout(100);
      const f2 = await page.evaluate(() => [...document.querySelectorAll('.drop a[data-u]')].map((a) => a.dataset.u));
      await page.keyboard.press('Escape');
      const ok = cap.kbd && (phone || cap.shown) && (/^Continue/i.test(cap.text) ? s1.phase === 'play' : s1.phase === 'brief') && s2.phase === 'play' && s2.leg === 4 && f1.includes('isle-of-sgail') && f2.includes('whittleton-creek-bitter-pill');
      report('P9', vp, ok, `button "${cap.text}" (cap ${cap.kbd ? (cap.shown ? 'shown' : 'hidden on touch') : 'MISSING'}); Enter on a fresh overview → ${s1.phase} ${s1.run}; Enter mid-run → ${s2.phase} step ${s2.leg + 1}; "sgail" → ${f1.join(',') || 'nothing'}; "pill whittleton" → ${f2.join(',') || 'nothing'}`);
    }

    // P10: toasts never cover a tick row; T twice keeps one Undo for both
    if (wantP('P10')) {
      const i12 = 11;
      await page.evaluate(() => localStorage.removeItem('hg:whittleton-creek:done'));
      await open(page, 'whittleton-creek', stepHash(WC, 'run-1', i12));
      // untick so there is something to tick (the baseline has them all): use Sgail run 1 step with 3 pops instead
      const run = SG.runs[0]; const idx = run.legs.findIndex((l) => l.earns.filter((c) => !SG.baseline.includes(c)).length >= 2);
      await page.evaluate(() => localStorage.removeItem('hg:isle-of-sgail:done'));
      await open(page, 'isle-of-sgail', stepHash(SG, 'run-1', idx));
      const box = page.locator('#pops input[type=checkbox]:not(:checked)').first();
      if (phone) await box.tap(); else await box.click();
      await settle(page);
      const cover = await page.evaluate(() => { const t = document.querySelector('.toast.show'); if (!t) return -1; const r = t.getBoundingClientRect(); const hit = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom; return [...document.querySelectorAll('.tick')].filter((x) => x.offsetParent && hit(r, x.getBoundingClientRect())).length; });
      await page.evaluate(() => localStorage.removeItem('hg:isle-of-sgail:done')); await open(page, 'isle-of-sgail', stepHash(SG, 'run-1', idx));
      const before = await page.evaluate(() => document.querySelectorAll('#pops input:checked').length);
      await page.keyboard.press('t'); await settle(page); await page.keyboard.press('t'); await settle(page);
      const two = await page.evaluate(() => ({ checked: document.querySelectorAll('#pops input:checked').length, undo: !!document.querySelector('.toast.show .undo'), text: document.querySelector('.toast.show')?.innerText.replace(/\s+/g, ' ') }));
      // a third T with nothing left keeps the Undo
      for (let k = 0; k < 4; k++) { await page.keyboard.press('t'); await settle(page); }
      const still = await page.evaluate(() => !!document.querySelector('.toast.show .undo'));
      if (still) await page.click('.toast.show .undo');
      await settle(page);
      const after = await page.evaluate(() => document.querySelectorAll('#pops input:checked').length);
      await page.evaluate(() => localStorage.removeItem('hg:isle-of-sgail:done'));
      const ok = cover === 0 && two.checked === before + 2 && two.undo && still && after === before;
      report('P10', vp, ok, `tick toast over ${cover} tick rows; T,T: ${before}→${two.checked} ticked, toast "${two.text}"; Undo still offered after T with nothing left: ${still}; after Undo ${after} ticked`);
    }

    // P11: head height per run; unverified once; "No marker" once; briefing tabs on one line; keep-alive popover inside the
    // map column; loadout labels never truncated; "Skip to step controls" is the first tab stop
    if (wantP('P11')) {
      const notes = []; let bad = 0;
      if (!phone) {
        const hs = [];
        for (const [uid, U] of [['whittleton-creek', WC], ['isle-of-sgail', SG], ['whittleton-creek-escalations', ESC], ...EXTRA_MAP]) for (const run of U.runs) {
          await open(page, uid, stepHash(U, run.id, 0));
          const seen = new Set(); let clip = 0;
          for (let i = 0; i < run.legs.length; i++) {
            if (i) { await page.click('#next'); await settle(page); }
            const r = await page.evaluate(() => { const h = document.getElementById('dhead'), hr = h.getBoundingClientRect(); const kids = [...h.children].filter((e) => !e.hidden && getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().height);
              const t = document.getElementById('stitle'); return { h: Math.round(hr.height), clip: kids.some((e) => e.getBoundingClientRect().bottom > hr.bottom + 0.5) || t.scrollHeight > t.clientHeight + 2 }; });
            seen.add(r.h); if (r.clip) clip++;
          }
          if (seen.size !== 1 || clip) bad++;
          hs.push(`${uid.replace('whittleton-creek', 'wc').replace('isle-of-sgail', 'sg')}/${run.id} ${[...seen].join('/')}${clip ? ` (${clip} clipped)` : ''}`);
        }
        notes.push(`head heights ${hs.join(', ')}`);
      }
      // unverified once and "No marker" once (every step of WC runs 1–2 and Sgail run 1)
      let unvTwice = 0, nomTwice = 0, n = 0;
      for (const [uid, U, rid] of [['whittleton-creek', WC, 'run-1'], ['whittleton-creek', WC, 'run-2'], ['isle-of-sgail', SG, 'run-1'], ['himmelstein', HIM, 'run-1']]) {
        const run = U.runs.find((x) => x.id === rid);
        await open(page, uid, stepHash(U, rid, 0));
        for (let i = 0; i < run.legs.length; i++) {
          if (i) { await page.click(phone ? '#tnext' : '#next'); await settle(page); }
          n++;
          const r = await page.evaluate(() => {
            const vis = (e) => e.offsetParent !== null && getComputedStyle(e).visibility !== 'hidden';
            const full = document.getElementById('unvfull')?.innerText.replace(/^Unverified · fallback\s*/i, '').trim().slice(0, 40) ?? null;
            const txt = document.getElementById('detail').innerText;
            const count = full ? txt.split(full).length - 1 : 0;
            const nm = [...document.querySelectorAll('#detail *, #mapwrap *')].filter((e) => e.children.length === 0 && /^No marker/i.test(e.textContent.trim()) && vis(e)).length;
            return { count, nm };
          });
          if (r.count > 1) unvTwice++;
          if (r.nm > 1) nomTwice++;
        }
      }
      if (unvTwice || nomTwice) bad++;
      notes.push(`${n} steps: unverified text twice on ${unvTwice}, "No marker" twice on ${nomTwice}`);
      // briefing tabs on one line
      await open(page, 'isle-of-sgail', '#/all/run-1/briefing/goal');
      const tabs = await page.evaluate(() => { const t = [...document.querySelectorAll('.tabs button')].map((b) => b.getBoundingClientRect()); return { lines: new Set(t.map((r) => Math.round(r.top))).size, cut: [...document.querySelectorAll('.tabs button span')].some((s) => s.scrollWidth > s.clientWidth + 1) }; });
      if (tabs.lines !== 1 || tabs.cut) bad++;
      notes.push(`briefing tabs on ${tabs.lines} line(s)${tabs.cut ? ', label cut' : ''}`);
      // loadout labels
      let cutLabels = 0;
      for (const u of ['isle-of-sgail', 'whittleton-creek']) for (const r of (u === 'isle-of-sgail' ? SG : WC).runs) {
        await open(page, u, `#/all/${r.id}/briefing/loadout`);
        cutLabels += await page.evaluate(() => [...document.querySelectorAll('.lslot .lbl .nm, .lslot .lbl .kicker')].filter((e) => e.scrollWidth > e.clientWidth + 1 || e.getBoundingClientRect().bottom > e.closest('.lslot').getBoundingClientRect().bottom + 1).length);
      }
      if (cutLabels) bad++;
      notes.push(`${cutLabels} loadout labels cut`);
      // keep-alive popover inside the map column (chip form under 1200)
      if (W < 1200 && W >= 768) {
        await open(page, 'whittleton-creek', stepHash(WC, 'run-1', 9));
        await page.click('#band .cond.alive'); await settle(page);
        const p = await page.evaluate(() => { const p = document.getElementById('condpop').getBoundingClientRect(), m = document.getElementById('mapcol').getBoundingClientRect(); return { inside: p.left >= m.left - 0.5 && p.right <= m.right + 0.5, l: Math.round(p.left), ml: Math.round(m.left) }; });
        await page.keyboard.press('Escape');
        if (!p.inside) bad++;
        notes.push(`keep-alive popover inside the map column: ${p.inside} (left ${p.l}, column ${p.ml})`);
      }
      // skip link
      if (!phone) {
        await open(page, 'whittleton-creek', stepHash(WC, 'run-1', 3));
        await page.reload(); await page.waitForFunction(() => !document.getElementById('play')?.hasAttribute('aria-busy')); await page.waitForTimeout(150);
        await page.keyboard.press('Tab');
        const first = await page.evaluate(() => ({ id: document.activeElement?.id, vis: document.activeElement?.getBoundingClientRect().top >= 0 }));
        await page.keyboard.press('Enter'); await settle(page);
        const to = await page.evaluate(() => document.activeElement?.id);
        if (first.id !== 'skiplink' || !first.vis || to !== 'next') bad++;
        notes.push(`first tab stop "${first.id}" (visible ${first.vis}), Enter → #${to}`);
      }
      report('P11', vp, bad === 0, notes.join(' | '));
    }

    // screenshots for review
    if (!SKIP_SHOTS)
    for (const [name, u, h] of [['step', 'whittleton-creek', stepHash(WC, 'run-2', 5)], ['save', 'whittleton-creek', stepHash(WC, 'run-1', 9)], ['load', 'whittleton-creek', stepHash(WC, 'run-1', 10)],
      ['long', 'whittleton-creek-escalations', stepHash(ESC, 'run-4', 11)], ['himmelstein', 'himmelstein', stepHash(HIM, 'run-1', 3)], ['overview', 'whittleton-creek', '#/all/overview'],
      ['loadout', 'whittleton-creek', '#/all/run-1/briefing/loadout'], ['debrief', 'whittleton-creek', '#/all/run-1/debrief'],
      ['sg-overview', 'isle-of-sgail', '#/all/overview'], ['sg-loadout', 'isle-of-sgail', '#/all/run-1/briefing/loadout'], ['sg-debrief', 'isle-of-sgail', '#/all/run-1/debrief'],
      ['finished', 'isle-of-sgail', '#/all/finished'], ['nomarker', 'whittleton-creek', stepHash(WC, 'run-1', 10)], ['sg-rated', 'isle-of-sgail', stepHash(SG, 'run-1', 6)]]) {
      await open(page, u, h); await page.waitForTimeout(250);
      if (name === 'sg-rated') await page.click('#band .rulesbtn').catch(() => {});
      await page.screenshot({ path: path.join(OUT, `${vp}-${name}.png`) });
    }
    if (errors.length) console.log(`   page errors at ${vp}: ${[...new Set(errors)].slice(0, 5).join(' | ')}`);
    await ctx.close();
  }
  await browser.close();
  fs.writeFileSync(path.join(OUT, 'results.json'), JSON.stringify(results, null, 1));
  const fails = results.filter((r) => !r.pass).length;
  console.log(`\n${results.length - fails} pass, ${fails} fail`);
})();
