// The checks were written against the prototype (play.html?u=<unit>#..., challenges.html?u=..., data/<unit>.json).
// This module maps those addresses onto the app (/<unit>/#..., /<unit>/challenges/, /<unit>/play.json) so the measured
// checks stay as they were. Every page.goto of every Playwright page goes through toApp().
const { execFileSync } = require('child_process');
const BASE = process.env.BASE || 'http://localhost:4321/hitman-guide/';
function toApp(u) {
  if (typeof u !== 'string' || !u.startsWith(BASE)) return u;
  const r = u.slice(BASE.length);
  // The app's own links are absolute paths ("/hitman-guide/<unit>/#/..."): the test glued BASE in front of them.
  if (r.startsWith('/')) return new URL(r, BASE).href;
  if (r === '' || r === 'index.html') return BASE;
  if (r.startsWith('achievements.html')) return BASE + 'achievements/' + r.slice('achievements.html'.length);
  const m = r.match(/^(play|challenges|unlocks|map|glossary)\.html\?u=([a-z0-9-]+)(&[^#]*)?(#.*)?$/);
  if (!m) return u;
  const [, s, unit, q, h] = m;
  if (s === 'glossary' && h && /^#[a-z]+\/[a-z0-9-]+$/.test(h)) return `${BASE}${unit}/glossary/${h.slice(1)}/`;
  return `${BASE}${unit}/${s === 'play' ? '' : `${s}/`}${q ? `?${q.slice(1)}` : ''}${h ?? ''}`;
}
const get = (p) => JSON.parse(execFileSync('curl', ['-sf', BASE + p], { maxBuffer: 1 << 30 }).toString());
/** The prototype's data files, from the app's endpoints. */
function data(f) {
  if (f === 'status-meta.json') return get('status-meta.json');
  if (f === 'journey.json') return get('journey.json');
  if (f === 'home.json') return get('home.json');
  return get(`${f.replace(/\.json$/, '')}/play.json`);
}
/** Patches Page.goto once, on the browser's first page. */
async function patch(browser) {
  const c = await browser.newContext(), p = await c.newPage(), P = Object.getPrototypeOf(p);
  if (!P.__app) { const g = P.goto; P.goto = function (url, o) { return g.call(this, toApp(url), o); }; P.__app = true; }
  await c.close();
}
const isPlay = (url) => /\/[a-z0-9-]+\/(#.*)?$/.test(url.replace(BASE, '/')) && !/\/achievements\/$/.test(url);
const isGlossary = (url) => /\/glossary\//.test(url);
/** The numbers the old built home page printed (profile baseline only, no ticks): "R of T runs · M of N missions finished". */
function builtSub() {
  const meta = get('status-meta.json');
  let rt = 0, rd = 0, mt = 0, md = 0;
  for (const m of Object.values(meta)) {
    const done = new Set(m.baseline);
    const paying = m.runs.filter((r) => r.steps.some((s) => s.earns.length));
    const left = m.runs.filter((r) => r.steps.some((s) => s.earns.some((c) => !done.has(c))));
    rt += paying.length; rd += paying.length - left.length;
    if (paying.length) { mt++; if (!left.length) md++; }
  }
  return `${rd} of ${rt} runs · ${md} of ${mt} missions finished`;
}
module.exports = { BASE, toApp, data, patch, isPlay, isGlossary, builtSub };
