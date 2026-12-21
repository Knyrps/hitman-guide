// The optional schema features of data/README.md, on their example: the TEST FIXTURE guide of whittleton-creek-escalations
// (tests/fixtures/features/guide.yaml, Runs 1 and 2; the real guide carries none of it):
// explicit rule set, explicit condition state, keep-alive lines that end at a step, escalation levels with their own
// conditions, step warnings, step requirements and variants (with the main line one click away), run requirements.
// Build the fixture, once with the default profile (BASE) and, if given, once with PROFILE=new-player (NP_BASE):
//   node tests/fixtures/make-data.mjs /tmp/fx && DATA_DIR=/tmp/fx npx astro build --outDir /tmp/fx-site
//   DATA_DIR=/tmp/fx PROFILE=new-player npx astro build --outDir /tmp/fx-np   (serve both under /hitman-guide/)
//   BASE=http://localhost:4323/hitman-guide/ NP_BASE=http://localhost:4324/hitman-guide/ node tests/features.cjs
const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:4321/hitman-guide/';
const NP = process.env.NP_BASE;
const U = 'whittleton-creek-escalations';
let fails = 0;
const report = (name, ok, detail) => { if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}  ${detail}`); };

async function step(page, base, run, leg) {
  await page.goto(`${base}${U}/#/all/${run}/step/${leg}`);
  await page.waitForFunction(() => !document.getElementById('play')?.hasAttribute('aria-busy'));
  await page.waitForTimeout(250);
  return page.evaluate(() => ({
    title: document.getElementById('stitle').textContent,
    tags: [...document.querySelectorAll('#dtags .tag.wn')].map((t) => t.textContent),
    way: document.querySelector('#dbody [data-way]')?.dataset.way ?? null,
    instr: document.querySelector('#dbody .instr')?.textContent ?? '',
    needs: [...document.querySelectorAll('#dbody .callout')].find((c) => c.querySelector('.k')?.textContent === 'Needs')?.textContent ?? null,
    alive: document.querySelector('#band .cond.alive .txt')?.textContent ?? '',
    head: document.querySelector('#band .cond.head .txt')?.textContent ?? '',
    headNone: !!document.querySelector('#band .cond.head.none'),
    kills: document.querySelector('#band .cond[data-k="kills"]')?.textContent ?? '',
    killsNew: !!document.querySelector('#band .cond[data-k="kills"] .new'),
    level: document.querySelector('.rs-info')?.textContent ?? '',
  }));
}

(async () => {
  const browser = await chromium.launch();
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(BASE + '404.html'); await page.evaluate(() => localStorage.clear());

  // Run 1: ruleset none, keep-alive with until, warning tag.
  let s = await step(page, BASE, 'run-1', 'l3-hanson');
  report('ruleset none: no rating line', s.headNone, s.head);
  report('keep alive before its step', /Rentz/.test(s.alive), s.alive);
  s = await step(page, BASE, 'run-1', 'l3-rentz');
  report('keep alive ends at its step', !/Rentz/.test(s.alive), s.alive);
  report('warning tag under the title', s.tags.includes('Trespassing'), JSON.stringify(s.tags));
  report('level from the declared levels', /Level 3 of 3/.test(s.level), s.level);

  // Run 2: level conditions, variant, step requirement.
  s = await step(page, BASE, 'run-2', 'l1-gas');
  report('level 1 conditions', /Others may die\.$/.test(s.kills.replace(/New$/, '').trim()) && !/Spencer/.test(s.alive), `${s.kills} | ${s.alive}`);
  report('timed warning', s.tags.includes('Timed'), JSON.stringify(s.tags));
  s = await step(page, BASE, 'run-2', 'l2-garage');
  report('level 2 conditions apply from its first step', /except Spencer .*Green\.?/.test(s.kills) && /Spencer .*Green always/.test(s.alive) && s.killsNew, `${s.kills} | ${s.alive}`);
  s = await step(page, BASE, 'run-2', 'l1-poison');
  report('owned gear: the variant is shown', s.way === 'variant' && /Lethal Pills/.test(s.instr), `${s.way}: ${s.instr}`);
  await page.click('#dbody button[data-main]'); await page.waitForTimeout(200);
  let t = await page.evaluate(() => ({ way: document.querySelector('#dbody [data-way]')?.dataset.way, instr: document.querySelector('#dbody .instr').textContent }));
  report('main line one click away', t.way === 'main' && /Poisonous Frog/i.test(t.instr), `${t.way}: ${t.instr}`);
  await page.reload(); await page.waitForFunction(() => !document.getElementById('play')?.hasAttribute('aria-busy')); await page.waitForTimeout(200);
  t = await page.evaluate(() => document.querySelector('#dbody [data-way]')?.dataset.way);
  report('the choice is remembered', t === 'main', t);
  await page.click('#dbody button[data-variant]'); await page.waitForTimeout(200);
  t = await page.evaluate(() => document.querySelector('#dbody [data-way]')?.dataset.way);
  report('and switched back', t === 'variant', t);
  s = await step(page, BASE, 'run-2', 'l2-spencer');
  report('step requirement, met', /Modern Sedative Syringe/.test(s.needs ?? '') && !/missing/.test(s.needs), s.needs);

  if (NP) {
    await page.goto(NP + '404.html'); await page.evaluate(() => localStorage.clear());
    s = await step(page, NP, 'run-2', 'l1-poison');
    // A variant the profile cannot take is not offered: the from-zero main line stands alone.
    report('new player: main line only', s.way === null && /Poisonous Frog/i.test(s.instr), `${s.way}: ${s.instr}`);
    s = await step(page, NP, 'run-2', 'l2-spencer');
    report('new player: requirement missing', /missing/.test(s.needs ?? ''), s.needs);
    await page.goto(`${NP}${U}/#/all/overview`); await page.waitForFunction(() => !document.getElementById('play')?.hasAttribute('aria-busy')); await page.waitForTimeout(200);
    const needs = await page.evaluate(() => [...document.querySelectorAll('.runtile [data-needs]')].map((x) => x.textContent));
    report('new player: runs marked with what is missing', needs.some((x) => /Lethal Pills/.test(x)), JSON.stringify(needs.slice(0, 2)));
    // Gear owned in this browser counts like gear of the profile.
    await page.evaluate(() => { const d = JSON.parse(localStorage.getItem('hg:profile')); d.owned = ['Lethal Pills']; localStorage.setItem('hg:profile', JSON.stringify(d)); window.HG.store.reload(); });
    s = await step(page, NP, 'run-2', 'l1-poison');
    report('new player with an owned override: variant', s.way === 'variant', s.way);
  } else console.log('skip  new-player checks (NP_BASE not set)');

  report('no page errors', !errors.length, errors.slice(0, 3).join(' | ') || 'none');
  await browser.close();
  console.log(fails ? `${fails} failed` : 'all passed');
  process.exit(fails ? 1 : 0);
})();
