// Play shows a player who has done part of a run what is left (guides with `blocks: true`, data/README.md "Blocks").
// On The Final Test Run 2, everything is ticked except one branch: the done branches must be marked "skip", the path
// to the open branch must stay, and the open step must say that no load is needed.
//   PROFILE=new-player build served under /hitman-guide/, then: BASE=http://localhost:4321/hitman-guide/ node tests/left.cjs
const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:4321/hitman-guide/';
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  const U = 'ica-facility-the-final-test';
  await p.goto(`${BASE}${U}/#/run-2/step/1`); await p.waitForFunction(() => window.HG?.playState); await p.waitForTimeout(800);
  const D = await p.evaluate(async (U) => (await fetch(`${location.pathname.split(U)[0]}${U}/play.json`)).json(), U);
  const r = D.runs.find((x) => x.id === 'run-2');
  const outline = r.legs.map((l, i) => `${i + 1} ${l.key}${l.save ? ' SAVE ' + l.save : ''}${l.load ? ' LOAD ' + l.load : ''} [${l.earns.join(',')}]`);
  // tick everything this run pays except the challenges of one middle branch step
  const keepOpen = r.legs.find((l) => l.key === 'run-2-mechanic');
  const all = D.runs.flatMap((x) => x.legs.flatMap((l) => l.earns)).filter((c) => !keepOpen.earns.includes(c));
  await p.evaluate(([U, all]) => HG.store.setDone(U, new Set(all)), [U, all]);
  await p.reload(); await p.waitForFunction(() => window.HG?.playState); await p.waitForTimeout(800);
  const rows = await p.evaluate(() => [...document.querySelectorAll('#steps li.row')].map((li) => `${li.querySelector('.n').textContent} ${li.classList.contains('covered') ? 'SKIP' : 'keep'} ${li.querySelector('.t').textContent.slice(0, 38)}`));
  const call = await p.evaluate(() => document.querySelector('#dbody [data-left]')?.innerText ?? null);
  await p.goto(`${BASE}${U}/#/run-2/step/${keepOpen.key.replace('run-2-', '')}`); await p.waitForTimeout(800);
  const tip = await p.evaluate(() => document.querySelector('#dbody [data-left]')?.innerText ?? '');
  const skip = (id) => rows[r.legs.findIndex((l) => l.key === id)].includes(' SKIP ');
  const checks = [
    ['done branches are skipped', ['run-2-pistol', 'run-2-spotlight', 'run-2-rifle', 'run-2-poison', 'run-2-drown'].every(skip)],
    ['the path to the open branch stays', ['run-2-start', 'run-2-guard', 'run-2-generator', 'run-2-beams', 'run-2-slides-pickup', 'run-2-chess', 'run-2-mechanic'].every((id) => !skip(id))],
    ['everything after the open step is skipped', ['run-2-protocol', 'run-2-proxy', 'run-2-exit'].every(skip)],
    ['the open step says no load is needed', /No load needed/.test(tip)],
    ['no page errors', errs.length === 0],
  ];
  let bad = 0; for (const [n, ok] of checks) { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}`); }
  if (bad) console.log(rows.join('\n'));
  await b.close(); process.exit(bad ? 1 : 0);
})();
