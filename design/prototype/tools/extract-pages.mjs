// Builds the data of the pages other than Play from the already built site in /dist (no site build is run).
//   data/journey.json        every unit of the guide: location, game, kind, which of its challenges count across maps,
//                            and the numbers the built home page shows (to check the browser's live recount against).
//   data/pages/<unit>.json   Challenges (summary, progress tag), Unlocks (mastery levels), Glossary (wiki, map notes,
//                            "used in the route", reward links) for the prototype units.
//   data/achievements.json   the achievements page.
// Run after tools/extract.mjs: node design/prototype/tools/extract-pages.mjs
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PROTO = path.resolve(HERE, '..');
const DIST = path.resolve(PROTO, '../../dist');
const UNITS = ['whittleton-creek', 'whittleton-creek-escalations', 'himmelstein', 'isle-of-sgail'];
const json = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const used = new Set();

// Links of the built site → prototype links. Step links keep their hash, which play.js reads as #/<run>/step/<leg>.
function fix(html) {
  if (html == null) return html;
  return html
    .replace(/<svg class="ico"[\s\S]*?<\/svg>/g, '')
    .replace(/href="\/hitman-guide\/([a-z0-9-]+)\/glossary\/([a-z]+\/[a-z0-9-]+)\/"/g, (_, u, id) => `href="glossary.html?u=${u}#${id}"`)
    .replace(/href="\/hitman-guide\/([a-z0-9-]+)\/(#[^"]*)?"/g, (_, u, h) => `href="play.html?u=${u}${h ?? ''}"`)
    .replace(/(src|href)="\/hitman-guide\/img\/([^"]+)"/g, (_, a, f) => { used.add(f); return `${a}="assets/img/${f}"`; })
    .replace(/assets\/img\/icons\/hitmaps\/location\.webp/g, 'assets/icons/wiki/location.webp');
}
const href = (h) => fix(`href="${h}"`).slice(6, -1);

const browser = await playwright.chromium.launch();
const page = await browser.newPage();
await page.route('**/*', (r) => r.abort());
async function parse(file, fn, arg) {
  const html = fs.readFileSync(file, 'utf8').replace(/<script[\s\S]*?<\/script>/g, '');
  await page.setContent(html, { waitUntil: 'domcontentloaded' });
  return page.evaluate(fn, arg);
}
fs.mkdirSync(path.join(PROTO, 'data/pages'), { recursive: true });

// ---------- journey / home ----------
const home = await parse(path.join(DIST, 'index.html'), () => {
  const qa = (s, r = document) => [...r.querySelectorAll(s)];
  const j = document.getElementById('journey');
  const perUnit = JSON.parse(j.dataset.units);                       // same order as the flat table rows
  const rows = qa('#flat tbody tr').map((tr) => ({ id: tr.querySelector('a').getAttribute('href').replace(/^\/hitman-guide\/|\/$/g, ''), cells: qa('td', tr).map((td) => td.textContent.trim().replace(/\s+/g, ' ')) }));
  const locs = qa('.jseg').map((a) => ({ id: a.dataset.loc, name: a.dataset.name, href: a.getAttribute('href') }));
  const games = qa('section.game').map((s) => ({ game: s.querySelector('h2').textContent.trim(),
    locs: qa('tbody.loc', s).map((tb) => ({ name: tb.querySelector('.locname').textContent.trim(), head: tb.querySelector('.lochead .dim').textContent.trim().replace(/\s+/g, ' '),
      units: qa('tr[data-kind] a', tb).map((a) => a.getAttribute('href').replace(/^\/hitman-guide\/|\/$/g, '')) })) }));
  const pct = document.getElementById('jpct').textContent, line = document.getElementById('jline').textContent, sub = document.getElementById('jsub').textContent;
  return { perUnit, rows, locs, games, built: { pct, line, sub } };
});
const meta = json(path.join(PROTO, 'data/status-meta.json'));
const units = [];
const locOf = new Map();
home.rows.forEach((r, i) => locOf.set(r.id, home.perUnit[i].loc));
const locations = [];
for (const g of home.games) for (const l of g.locs) {
  const id = locOf.get(l.units[0]);
  locations.push({ id, name: l.name, game: g.game, head: l.head, units: l.units, mastery: /Mastery/.test(l.head) });
  for (const u of l.units) {
    const row = home.rows.find((r) => r.id === u), m = meta[u];
    const cards = json(path.join(DIST, u, 'cards.json'));
    const crossMap = Object.keys(m.challenges).filter((c) => cards[`challenge/${c}`]?.facts?.includes('Counts across all maps'));
    units.push({ id: u, loc: id, locName: l.name, game: g.game, mission: row.cells[0].replace(` ${l.name}`, '').trim(), kind: home.perUnit[home.rows.indexOf(row)].kind,
      kindLabel: row.cells[1], crossMap, built: row.cells, inPrototype: UNITS.includes(u) });
  }
}
// The journey bar's own location order (story order) and the href it links to.
const order = home.locs.map((l) => l.id);
locations.sort((a, b) => (order.indexOf(a.id) + 1 || 999) - (order.indexOf(b.id) + 1 || 999));
fs.writeFileSync(path.join(PROTO, 'data/journey.json'), JSON.stringify({ locations, units, built: home.built }));
console.log('journey', locations.length, 'locations', units.length, 'units');

// ---------- per unit pages ----------
for (const u of UNITS) {
  const D = path.join(DIST, u);
  const ch = await parse(path.join(D, 'challenges/index.html'), () => [...document.querySelectorAll('tr[data-ch]')].map((tr) => {
    const td = tr.querySelectorAll('td');
    const tag = td[2].querySelector('.tag');
    const what = td[2].cloneNode(true); what.querySelector('.tag')?.remove();
    const a = td[5].querySelector('a');
    return { id: tr.dataset.ch, summary: what.textContent.trim(), progress: tag?.textContent.trim() ?? null, route: a ? { label: a.textContent.trim(), href: a.getAttribute('href') } : null,
      cross: td[5].textContent.trim() === 'cross-map', reward: td[4].querySelector('a')?.dataset.ref ?? null, cat: tr.closest('table').previousElementSibling.textContent.trim() };
  }));
  for (const c of ch) if (c.route) c.route.href = href(c.route.href);
  const un = await parse(path.join(D, 'unlocks/index.html'), () => {
    const [mt, it] = document.querySelectorAll('table');
    const intro = document.querySelector('main > p.dim').textContent.trim();
    return { intro, mastery: [...mt.querySelectorAll('tbody tr')].map((tr) => { const td = tr.querySelectorAll('td'); return { level: +td[0].textContent, ref: td[1].querySelector('a')?.dataset.ref, html: td[1].innerHTML, type: td[2].textContent.trim() }; }),
      items: [...it.querySelectorAll('tbody tr')].map((tr) => ({ ch: tr.dataset.ch, ref: tr.querySelectorAll('td')[1].querySelector('a')?.dataset.ref })) };
  });
  un.mastery.forEach((l) => { l.html = fix(l.html); });
  const gdir = path.join(D, 'glossary');
  const entries = {};
  for (const t of fs.readdirSync(gdir, { withFileTypes: true }).filter((e) => e.isDirectory())) {
    for (const s of fs.readdirSync(path.join(gdir, t.name))) {
      const f = path.join(gdir, t.name, s, 'index.html');
      if (!fs.existsSync(f)) continue;
      entries[`${t.name}/${s}`] = await parse(f, () => {
        const right = document.querySelector('.entry > div:nth-child(2)');
        const h2 = (txt) => [...right.querySelectorAll('h2')].find((h) => h.textContent.trim() === txt);
        const list = (txt) => { const h = h2(txt); return h ? [...h.nextElementSibling.querySelectorAll('li')].map((li) => li) : []; };
        const paras = [...right.querySelectorAll(':scope > p')];
        return {
          wiki: document.querySelector('.entry a[href^="https://hitman.fandom.com"]')?.getAttribute('href') ?? null,
          paras: paras.map((p) => p.innerHTML),
          notes: list('Map notes').map((li) => li.textContent.trim()),
          used: list('Used in the route').map((li) => ({ label: li.textContent.trim(), href: li.querySelector('a').getAttribute('href') })),
        };
      });
    }
  }
  for (const e of Object.values(entries)) { e.paras = e.paras.map(fix); e.used.forEach((x) => { x.href = href(x.href); }); }
  fs.writeFileSync(path.join(PROTO, 'data/pages', `${u}.json`), JSON.stringify({ challenges: ch, unlocks: un, entries }));
  console.log(u, ch.length, 'challenges', un.mastery.length, 'levels', Object.keys(entries).length, 'entries');
}

// ---------- achievements ----------
const ach = await parse(path.join(DIST, 'achievements/index.html'), () => ({
  intro: document.querySelector('main > p.dim').textContent.trim(),
  groups: [...document.querySelectorAll('section.game')].map((s) => ({ title: s.querySelector('h2').firstChild.textContent.trim(),
    list: [...s.querySelectorAll('tbody tr')].map((tr) => { const [a, b] = tr.querySelectorAll('td'); return {
      name: a.querySelector('b').textContent.trim(), text: a.querySelector('div')?.textContent.trim() ?? '',
      links: [...b.querySelectorAll(':scope > div')].filter((d) => d.querySelector('a')).map((d) => ({ label: d.querySelector('a').textContent.trim(), href: d.querySelector('a').getAttribute('href'), done: /already done/.test(d.textContent) })),
      note: [...b.querySelectorAll(':scope > div.small')].map((d) => d.textContent.trim()).join(' ') || null }; }) })),
}));
for (const g of ach.groups) for (const a of g.list) for (const l of a.links) { l.unit = l.href.replace(/^\/hitman-guide\//, '').split('/')[0]; l.href = href(l.href); l.inPrototype = UNITS.includes(l.unit); }
fs.writeFileSync(path.join(PROTO, 'data/achievements.json'), JSON.stringify(ach));
console.log('achievements', ach.groups.map((g) => g.list.length));

// Pictures the new data points at (wiki images are already copied for the units by extract.mjs; copy any extra).
for (const f of used) {
  const dst = path.join(PROTO, 'assets/img', f);
  if (fs.existsSync(dst)) continue;
  const src = [path.join(DIST, 'img', f), path.resolve(PROTO, '../../public/img', f)].find((p) => fs.existsSync(p));
  if (src) { fs.mkdirSync(path.dirname(dst), { recursive: true }); fs.copyFileSync(src, dst); }
}
await browser.close();
