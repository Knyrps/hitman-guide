// What the browser remembers: one profile document under `hg:profile` (src/scripts/progress.ts). Checks that the keys of
// earlier versions are migrated on the first load (and left in place), that the pages read the migrated ticks, and that
// the status dialog exports the document and imports it, a bare document, and the export of earlier versions.
// Run against a built site: npx astro preview, then  BASE=http://localhost:4321/hitman-guide/ node tests/profile.cjs
const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:4321/hitman-guide/';
let fails = 0;
const report = (name, ok, detail) => { if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}  ${detail}`); };
const ready = (page) => page.waitForFunction(() => document.body.dataset.ready === '1', null, { timeout: 20000 });

(async () => {
  const meta = await (await fetch(BASE + 'status-meta.json')).json();
  // A unit and two challenges that the built-in profile does not count as done.
  const unit = Object.keys(meta).find((u) => Object.keys(meta[u].challenges).filter((c) => !meta[u].baseline.includes(c)).length >= 2);
  const open = Object.keys(meta[unit].challenges).filter((c) => !meta[unit].baseline.includes(c)).slice(0, 2);
  const run = meta[unit].runs[0];
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));

  // 1. Seed the keys of the earlier version on an empty origin, then load a page.
  await page.goto(BASE + '404.html');
  await page.evaluate(([unit, open, run]) => {
    localStorage.clear();
    localStorage.setItem(`hg:${unit}:done`, JSON.stringify(open));
    localStorage.setItem(`hg:${unit}:play`, JSON.stringify({ phase: 'brief', run, leg: 0, page: 1 }));
    localStorage.setItem('hg:scope', 'all');
    localStorage.setItem('hg:last', unit);
    localStorage.setItem('hg:lastAt', '1700000000000');
    localStorage.setItem('hg:lastTick', JSON.stringify({ u: unit, at: 1700000000001 }));
    localStorage.setItem('hitman-guide:kinds', JSON.stringify({ story: true, escalations: false, extra: true }));
    localStorage.setItem('hitman-guide:sort', 'xp');
    localStorage.setItem('hitman-guide:hidedone', '1');
    localStorage.setItem('hg:home:fold', JSON.stringify(['paris']));
    localStorage.setItem('hg:ch:show', 'all');
  }, [unit, open, run.id]);
  await page.goto(`${BASE}${unit}/challenges/`); await ready(page); await page.waitForTimeout(300);
  const doc = await page.evaluate(() => JSON.parse(localStorage.getItem('hg:profile') || 'null'));
  report('migrated document exists', !!doc && doc.v === 1, doc ? `v ${doc.v}` : 'no hg:profile');
  report('ticks migrated', JSON.stringify(doc?.units?.[unit]?.done) === JSON.stringify(open), `${unit}: ${JSON.stringify(doc?.units?.[unit]?.done)}`);
  report('position migrated', doc?.units?.[unit]?.play?.run === run.id && doc.units[unit].play.phase === 'brief', JSON.stringify(doc?.units?.[unit]?.play));
  report('scope and last migrated', doc?.scope === 'all' && doc?.last?.unit === unit && doc.last.at === 1700000000000 && doc?.lastTick?.at === 1700000000001, JSON.stringify({ scope: doc?.scope, last: doc?.last, lastTick: doc?.lastTick }));
  const p = doc?.prefs ?? {};
  report('home and challenge preferences migrated', p.sort === 'xp' && p.hidedone === true && p.kinds?.escalations === false && JSON.stringify(p.fold) === '["paris"]' && p.chShow === 'all', JSON.stringify(p));
  const old = await page.evaluate((unit) => localStorage.getItem(`hg:${unit}:done`), unit);
  report('old keys left in place', old === JSON.stringify(open), old);
  const shown = await page.evaluate((ids) => ids.map((c) => document.querySelector(`input[data-ch="${c}"]`)?.checked), open);
  report('Challenges page shows the migrated ticks', shown.every((x) => x === true), JSON.stringify(shown));

  // 2. A second load does not migrate again: an untick survives although the old key still lists it.
  await page.uncheck(`input[data-ch="${open[0]}"]`); await page.waitForTimeout(200);
  await page.reload(); await ready(page); await page.waitForTimeout(300);
  const after = await page.evaluate((c) => document.querySelector(`input[data-ch="${c}"]`)?.checked, open[0]);
  report('untick survives a reload', after === false, `${open[0]} is ${after ? 'ticked' : 'not ticked'}`);

  // 3. Export: the old fields plus the whole document.
  const exp = await page.evaluate(async () => { await window.HG.exportStatus(); const t = document.querySelector('dialog textarea').value; document.querySelector('dialog [data-a=close]').click(); return JSON.parse(t); });
  report('export holds the document', exp.app === 'hitman-guide' && exp.profile?.v === 1 && !!exp.maps?.[unit]?.raw, `keys ${Object.keys(exp).join(', ')}`);

  // 4. Import of the export of the earlier version (raw.done per map, scope).
  const legacy = { app: 'hitman-guide', scope: 'unlocks', maps: { [unit]: { raw: { done: [open[1]], play: null } } } };
  const imp = async (text) => page.evaluate(async (text) => {
    await window.HG.exportStatus(); const d = document.querySelector('dialog'); d.querySelector('textarea').value = text;
    d.querySelector('[data-a=imp]').click(); return d.querySelector('.msg').textContent;
  }, text);
  let msg = await imp(JSON.stringify(legacy));
  await page.waitForLoadState('load'); await page.waitForTimeout(1200);
  let d2 = await page.evaluate(() => JSON.parse(localStorage.getItem('hg:profile')));
  report('imports the earlier export format', /Imported/.test(msg) && JSON.stringify(d2.units[unit].done) === JSON.stringify([open[1]]) && d2.scope === 'unlocks', `${msg} → ${JSON.stringify(d2.units[unit].done)}, scope ${d2.scope}`);

  // 5. Import of a bare document and of a new export.
  await ready(page);
  const bare = { ...d2, units: { [unit]: { done: open } }, scope: 'm20' };
  msg = await imp(JSON.stringify(bare));
  await page.waitForLoadState('load'); await page.waitForTimeout(1200);
  d2 = await page.evaluate(() => JSON.parse(localStorage.getItem('hg:profile')));
  report('imports a bare document', JSON.stringify(d2.units[unit].done) === JSON.stringify(open) && d2.scope === 'm20', `${msg} → ${JSON.stringify(d2.units[unit].done)}`);
  await ready(page);
  msg = await imp(JSON.stringify(exp));
  await page.waitForLoadState('load'); await page.waitForTimeout(1200);
  d2 = await page.evaluate(() => JSON.parse(localStorage.getItem('hg:profile')));
  report('imports a new export', JSON.stringify(d2.units[unit].done) === JSON.stringify(exp.profile.units[unit].done), `${msg} → ${JSON.stringify(d2.units[unit].done)}`);
  await ready(page);
  msg = await imp('{"hello":1}');
  report('refuses anything else', /Could not import/.test(msg), msg);

  report('no page errors', !errors.length, errors.slice(0, 3).join(' | ') || 'none');
  await browser.close();
  console.log(fails ? `${fails} failed` : 'all passed');
  process.exit(fails ? 1 : 0);
})();
