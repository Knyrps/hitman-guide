// Builds design/prototype/data/*.json from the already built site in /dist (no site build is run).
// Per unit: pins.json (floors, entities, runs, legs with cumulative status, marks, saves), cards.json (hover cards),
// and the play page HTML (step texts, notes, unverified callouts, sources, overview, briefing, loadout, save plan).
// HTML is parsed in a headless Chromium page with every network request blocked.
// Run: node design/prototype/tools/extract.mjs
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PROTO = path.resolve(HERE, '..');
const REPO = path.resolve(PROTO, '../..');
const DIST = path.join(REPO, 'dist');
const PUB = path.join(REPO, 'public');
const UNITS = ['whittleton-creek', 'whittleton-creek-escalations', 'himmelstein', 'isle-of-sgail'];

const used = new Set();          // image files (relative to /img/) that the data points at
const json = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const meta = json(path.join(DIST, 'status-meta.json'));
// The Sniper Assassin maps: no floor plan and no real location mastery (CLAUDE.md, "Units without a floor plan").
const SNIPER = ['himmelstein', 'singapore', 'siberia'];

// Rewrite links of the built site into prototype-relative ones and drop hand-drawn inline SVG icons
// (only wiki and HITMAPS icons may be shown; the shell adds those by role).
function fix(html) {
  if (html == null) return html;
  return html
    .replace(/<svg class="ico"[\s\S]*?<\/svg>/g, '')
    .replace(/href="\/hitman-guide\/([a-z0-9-]+)\/glossary\/([a-z]+\/[a-z0-9-]+)\/"/g, (_, u, id) => `href="glossary.html?u=${u}#${id}"`)
    .replace(/href="\/hitman-guide\/([a-z0-9-]+)\/"/g, (_, u) => `href="play.html?u=${u}"`)
    .replace(/(src|href)="\/hitman-guide\/img\/([^"]+)"/g, (_, a, f) => { used.add(f); return `${a}="assets/img/${f}"`; })
    // Interface rule: wiki icons wherever one exists; the place (poi) link type uses wiki/location, not the HITMAPS pin.
    .replace(/assets\/img\/icons\/hitmaps\/location\.webp/g, 'assets/icons/wiki/location.webp');
}
// XP per mastery level from the unit's map.yaml (read only); the play page derives the level each run lands on from it.
const perLevel = (u) => +(fs.readFileSync(path.join(REPO, 'src/data', u, 'map.yaml'), 'utf8').match(/^xpPerLevel:\s*(\d+)/m)?.[1] ?? 0) || null;
const img = (p) => { if (!p) return p; const f = p.replace(/^\/hitman-guide\/img\//, ''); used.add(f); return `assets/img/${f}`; };

const browser = await playwright.chromium.launch();
const page = await browser.newPage();
await page.route('**/*', (r) => r.abort());

async function parse(file, fn, arg) {
  const html = fs.readFileSync(file, 'utf8').replace(/<script[\s\S]*?<\/script>/g, '');
  await page.setContent(html, { waitUntil: 'domcontentloaded' });
  return page.evaluate(fn, arg);
}

fs.mkdirSync(path.join(PROTO, 'data'), { recursive: true });

for (const unit of UNITS) {
  const pins = json(path.join(DIST, unit, 'pins.json'));
  const cards = json(path.join(DIST, unit, 'cards.json'));
  const m = meta[unit];
  const dom = await parse(path.join(DIST, unit, 'index.html'), () => {
    const q = (s, r = document) => r.querySelector(s);
    const qa = (s, r = document) => [...r.querySelectorAll(s)];
    const inner = (e) => (e ? e.innerHTML.trim() : null);
    const play = q('#play');
    const ov = q('.wpage[data-page=overview]');
    const out = {
      need: +play.dataset.need, baseline: JSON.parse(play.dataset.baseline), xp: JSON.parse(play.dataset.xp), keep: JSON.parse(play.dataset.keep),
      hasMap: !play.classList.contains('nomap'),
      noMapNote: inner(q('.nomapnote')),
      ovKicker: q('.whead .kicker', ov).textContent, ovTitle: q('.whead h2', ov).textContent,
      intro: inner(q('.wbody > p:not(.small)', ov)),
      rules: qa('ul.rules > li', ov).map(inner),
      scopes: qa('input[name=scope]', ov).map((i) => ({ id: i.value, label: i.parentElement.textContent.trim() })),
      runs: {},
      legs: {},
    };
    for (const c of qa('.runcard', ov)) {
      const id = c.dataset.run;
      const goalBody = q(`.wpage[data-page=goal][data-run="${id}"] .wbody`);
      const lo = q(`.wpage[data-page=loadout][data-run="${id}"]`);
      const sv = q(`.wpage[data-page=saves][data-run="${id}"]`);
      const unlockH = qa('h3', goalBody).find((h) => /unlocks/i.test(h.textContent));
      out.runs[id] = {
        meta: q('h3 .meta', c).textContent,
        goal: inner(q(':scope > div:not(.small)', c)),
        unlocks: inner(q(':scope > div.small', c)),
        rules: qa('ul.rules > li', goalBody).map(inner),
        items: unlockH ? qa('.chk', unlockH.nextElementSibling).map(inner) : [],
        loadoutIntro: q('.wbody > p.dim', lo)?.textContent ?? '',
        loadout: qa('.slot', lo).map((s) => ({ k: q('.k', s).textContent, html: inner(s.children[1]), lock: q('.lock', s)?.textContent ?? null,
          refs: qa('a.ref[data-ref]', s.children[1]).map((a) => a.dataset.ref) })),
        loadoutNotes: qa('ul.rules > li', lo).map(inner),
        savePlan: inner(q('.wbody', sv)),
      };
    }
    for (const a of qa('article.leg')) {
      const evt = q('.evt', a);
      out.legs[a.dataset.key] = {
        evt: evt ? { kind: evt.classList.contains('load') ? 'load' : 'save', html: inner(evt.children[1]) } : null,
        fromto: inner(q('.fromto', a)),
        tags: qa('.tags .tag', a).map(inner),
        text: inner(q(':scope > p', a)),
        note: inner(q('.callout:not(.unv)', a)),
        unv: inner(q('.callout.unv > span', a)),
        sources: qa('.srcs a', a).map((x) => ({ label: x.textContent, url: x.href })),
      };
    }
    return out;
  });

  const runs = pins.runs.map((r) => {
    const R = dom.runs[r.id] ?? {};
    return {
      id: r.id, title: r.title, scope: r.scope, refs: r.refs, saves: r.saves,
      meta: R.meta, goal: fix(R.goal), unlocks: fix(R.unlocks), rules: (R.rules ?? []).map(fix),
      items: (R.items ?? []).map(fix),
      loadoutIntro: R.loadoutIntro, loadout: (R.loadout ?? []).map((s) => ({ ...s, html: fix(s.html) })),
      loadoutNotes: (R.loadoutNotes ?? []).map(fix), savePlan: fix(R.savePlan),
      legs: r.legs.map((l) => {
        const H = dom.legs[l.key] ?? {};
        // Escalation steps carry their level in the key ("run-2-l3-gas") and the title ("Level 3: ...").
        const lv = l.key.match(/-l(\d+)-/)?.[1] ?? l.do.match(/^Level (\d+):/)?.[1];
        return {
          ...l, level: lv ? +lv : null,
          status: l.status.map((s) => ({ ...s, html: fix(s.html) })),
          evt: H.evt ? { kind: H.evt.kind, html: fix(H.evt.html) } : null,
          fromto: fix(H.fromto), tags: (H.tags ?? []).map(fix), text: fix(H.text),
          note: fix(H.note), unv: fix(H.unv), sources: H.sources ?? [],
        };
      }),
    };
  });

  const cardsOut = Object.fromEntries(Object.entries(cards).map(([k, c]) => [k, {
    ...c, name: c.name.replace(/\r?\n/g, ' '), image: img(c.image), icon: c.type === 'poi' ? 'assets/icons/wiki/location.webp' : img(c.icon), url: `glossary.html?u=${unit}#${k}`,
  }]));

  const out = {
    id: unit, name: m.name, mission: dom.ovKicker.split(' · ').pop(), kicker: dom.ovKicker,
    masteryLevel: m.masteryLevel, maxLevel: m.maxLevel, asOf: m.asOf, xpNeeded: dom.need, xpPerLevel: perLevel(unit),
    baseline: dom.baseline, xp: dom.xp, keep: dom.keep, challenges: m.challenges,
    hasMap: dom.hasMap && pins.floors.length > 0, noMapNote: fix(dom.noMapNote),
    intro: fix(dom.intro), rules: dom.rules.map(fix), scopes: dom.scopes,
    map: {
      floors: pins.floors, startFloor: pins.startFloor, bounds: pins.bounds, types: pins.types,
      tiles: pins.tiles.map((t) => t.replace(/^\/hitman-guide\/maps\//, 'assets/maps/')),
      entities: pins.entities.map((e) => ({ ...e, name: e.name.replace(/\r?\n/g, ' '), icon: img(e.icon) })),
      extras: Object.fromEntries(Object.entries(pins.extras ?? {}).map(([k, v]) => [k, v.map((x) => [x[0], x[1], x[2], x[3], img(x[4])])])),
    },
    runs, cards: cardsOut,
  };
  // Sniper Assassin maps (no floor plan) have no real location mastery: as in the current app, no mastery line anywhere.
  if (!out.hasMap || SNIPER.includes(unit)) Object.assign(out, { masteryLevel: null, xpNeeded: null, xpPerLevel: null, noMastery: true });
  for (const t of pins.tiles) {
    const rel = t.replace(/^\/hitman-guide\/maps\//, '');
    const dst = path.join(PROTO, 'assets/maps', rel);
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    fs.copyFileSync(path.join(DIST, 'maps', rel), dst);
  }
  fs.writeFileSync(path.join(PROTO, 'data', `${unit}.json`), JSON.stringify(out));
  console.log(unit, runs.length, 'runs', runs.reduce((a, r) => a + r.legs.length, 0), 'steps');
}

// Home: journey numbers, the mission table and the list of all units (for the unit switcher).
const home = await parse(path.join(DIST, 'index.html'), () => {
  const qa = (s, r = document) => [...r.querySelectorAll(s)];
  const units = [];
  let loc = null;
  for (const e of qa('aside.side nav > *')) {
    if (e.matches('span.loc')) loc = e.textContent;
    if (e.matches('a.mapname')) units.push({ id: e.getAttribute('href').replace(/^\/hitman-guide\/|\/$/g, ''), loc, mission: e.textContent });
  }
  const rows = qa('#flat tbody tr').map((tr) => ({
    id: tr.querySelector('a').getAttribute('href').replace(/^\/hitman-guide\/|\/$/g, ''),
    kind: tr.dataset.kind, i: +tr.dataset.i, runs: +tr.dataset.runs, steps: +tr.dataset.steps, open: +tr.dataset.open, xp: +tr.dataset.xp, value: +tr.dataset.value,
    cells: qa('td', tr).map((td) => td.textContent.trim()),
  }));
  const j = document.getElementById('journey');
  return { units, rows, journey: JSON.parse(j.dataset.units || '[]') };
});
for (const u of home.units) {
  const m = meta[u.id]; if (m) { u.masteryLevel = m.masteryLevel; u.maxLevel = m.maxLevel; } u.inPrototype = UNITS.includes(u.id);
  if (SNIPER.includes(u.id)) { u.masteryLevel = null; u.noMastery = true; }      // fix list 2, P4
  else { try { u.xpPerLevel = perLevel(u.id); } catch { u.xpPerLevel = null; } }   // the top-strip badge recounts from ticks (P5)
}
fs.writeFileSync(path.join(PROTO, 'data', 'home.json'), JSON.stringify(home));
fs.writeFileSync(path.join(PROTO, 'data', 'status-meta.json'), JSON.stringify(meta));

// Assets: every icon (small), the pictures the three units use, Leaflet.
const cp = (src, dst) => { fs.mkdirSync(path.dirname(dst), { recursive: true }); fs.copyFileSync(src, dst); };
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
for (const f of walk(path.join(PUB, 'img/icons'))) cp(f, path.join(PROTO, 'assets/img', path.relative(path.join(PUB, 'img'), f)));
let n = 0;
for (const f of used) {
  const src = [path.join(DIST, 'img', f), path.join(PUB, 'img', f)].find((p) => fs.existsSync(p));
  if (src) { cp(src, path.join(PROTO, 'assets/img', f)); n++; } else console.warn('missing image', f);
}
const LF = path.join(REPO, 'node_modules/leaflet/dist');
cp(path.join(LF, 'leaflet.js'), path.join(PROTO, 'assets/leaflet/leaflet.js'));
cp(path.join(LF, 'leaflet.css'), path.join(PROTO, 'assets/leaflet/leaflet.css'));
console.log('images copied', n, 'home units', home.units.length, 'rows', home.rows.length);
await browser.close();
