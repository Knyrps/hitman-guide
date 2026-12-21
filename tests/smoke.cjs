// Smoke test over EVERY unit: opens Play (overview, then every step of every run by pressing Next, then the debrief),
// Challenges, Unlocks, Map and Glossary, and fails on a page error, a console error, a failed request or broken image,
// sideways scroll, or a typed or drawn interface glyph (tests/glyphs.cjs). Run against a built site: npx astro preview, then
//   BASE=http://localhost:4321/hitman-guide/ node tests/smoke.cjs [--vp=1440x900,390x844] [--units=a,b] [--nosteps]
const { chromium } = require('playwright');
const { glyphCheck } = require('./glyphs.cjs');
const BASE = process.env.BASE || 'http://localhost:4321/hitman-guide/';
const arg = (k) => process.argv.find((a) => a.startsWith(`--${k}=`))?.split('=')[1];
const VPS = (arg('vp') ?? '1440x900,390x844').split(',').map((s) => s.split('x').map(Number));
const STEPS = !process.argv.includes('--nosteps');
const GLYPHS = !process.argv.includes('--noglyphs');

(async () => {
  const browser = await chromium.launch();
  const home = await (await fetch(BASE + 'home.json')).json();
  const units = arg('units') ? arg('units').split(',') : home.units.map((u) => u.id);
  let fails = 0, pages = 0, steps = 0;
  for (const [W, H] of VPS) {
    const ctx = await browser.newContext({ viewport: { width: W, height: H }, ...(W < 768 ? { hasTouch: true, isMobile: true } : {}) });
    const page = await ctx.newPage();
    let errs = [];
    page.on('pageerror', (e) => errs.push(`pageerror: ${e.message}`));
    page.on('console', (m) => { if (m.type() === 'error') errs.push(`console: ${m.text()}`); });
    page.on('requestfailed', (r) => errs.push(`request failed: ${r.url()}`));
    page.on('response', (r) => { if (r.status() >= 400) errs.push(`HTTP ${r.status()}: ${r.url()}`); });
    const check = async (label) => {
      const r = await page.evaluate(() => ({
        sx: document.scrollingElement.scrollWidth - innerWidth,
        broken: [...document.images].filter((i) => i.complete && i.getClientRects().length && !i.naturalWidth && i.loading !== 'lazy').map((i) => i.getAttribute('src')),
      }));
      const bad = [...errs];
      if (r.sx > 0) bad.push(`sideways scroll ${r.sx}px`);
      if (r.broken.length) bad.push(`broken images: ${r.broken.slice(0, 3).join(', ')}`);
      if (GLYPHS) { const g = await glyphCheck(page, label); if (!g.ok) bad.push(g.detail); }
      pages++;
      if (bad.length) { fails++; console.log(`FAIL ${W}x${H} ${label}: ${bad.slice(0, 4).join(' | ')}`); }
      errs = [];
    };
    const open = async (path, ready) => {
      errs = [];
      await page.goto(BASE + path);
      await page.waitForFunction(ready, null, { timeout: 15000 }).catch(() => errs.push('not ready after 15 s'));
      await page.waitForTimeout(200);
    };
    for (const u of units) {
      const t0 = Date.now();
      await open(`${u}/#/all/overview`, () => document.getElementById('play') && !document.getElementById('play').hasAttribute('aria-busy'));
      await check(`${u} play overview`);
      const D = await (await fetch(`${BASE}${u}/play.json`)).json();
      if (STEPS && W >= 768) {
        for (const r of D.runs) {
          await open(`${u}/#/all/${r.id}/step/${r.legs[0].key.slice(r.id.length + 1)}`, () => !document.getElementById('play').hasAttribute('aria-busy'));
          for (let i = 1; i < r.legs.length; i++) { await page.keyboard.press('ArrowRight'); steps++; }
          await page.waitForTimeout(100);
          const at = await page.evaluate(() => HG.playState().leg);
          if (at !== r.legs.length - 1) errs.push(`Next stopped at step ${at + 1} of ${r.legs.length}`);
          await check(`${u} ${r.id} all ${r.legs.length} steps`);
          await page.keyboard.press('ArrowRight'); await page.waitForTimeout(100);
          if (!(await page.evaluate(() => HG.playState().phase === 'debrief'))) errs.push('no debrief after the last step');
          await check(`${u} ${r.id} debrief`);
        }
      } else if (D.runs[0]) {
        const r = D.runs[0];
        await open(`${u}/#/all/${r.id}/step/${r.legs[0].key.slice(r.id.length + 1)}`, () => !document.getElementById('play').hasAttribute('aria-busy'));
        await check(`${u} ${r.id} step 1`);
      }
      await open(`${u}/#/all/finished`, () => !document.getElementById('play').hasAttribute('aria-busy'));
      await check(`${u} finished`);
      for (const s of ['challenges', 'unlocks', 'map', 'glossary']) {
        await open(`${u}/${s}/`, () => document.body.dataset.ready === '1');
        await check(`${u} ${s}`);
      }
      console.log(`ok   ${W}x${H} ${u} (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
    }
    for (const p of ['', 'achievements/']) { await open(p, () => document.body.dataset.ready === '1'); await check(p || 'home'); }
    await ctx.close();
  }
  await browser.close();
  console.log(`\n${units.length} units, ${pages} page states, ${steps} Next presses, ${fails} failures`);
  process.exit(fails ? 1 : 0);
})();
