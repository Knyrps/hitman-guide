// Finds a picture for every person (target, npc) and disguise in the guide that has none yet, and records it in
// data/locations/<location>/<mission>/imported/people-images.json ({ entityId: file below data/media }). Disguises: the HITMAPS disguise list of the unit's mission
// (and of the other missions on the same location), matched by name. People and the remaining disguises: the lead image of
// their Hitman wiki page. Nothing is guessed: no exact page or name match, no picture.
import fs from 'node:fs/promises';
import fss from 'node:fs';
import path from 'node:path';
import YAML from 'yaml';
import { units as allUnits, p, MEDIA } from '../src/lib/datadir.mjs';

const UA = { 'User-Agent': 'Mozilla/5.0' };
const WIKI = 'https://hitman.fandom.com/api.php';
const TYPES = new Set(['target', 'npc', 'disguise']);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const norm = (s) => s.toLowerCase().replace(/\(outfit\)|\(disguise\)/g, '').replace(/^the /, '').replace(/[^a-z0-9]+/g, ' ').trim();
const getJson = async (u) => { const r = await fetch(u, { headers: UA }); if (!r.ok) throw new Error(`${r.status} ${u}`); return r.json(); };
async function download(src, file) {
  if (fss.existsSync(file)) return true;
  const r = await fetch(src, { headers: UA });
  if (!r.ok) return false;
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, Buffer.from(await r.arrayBuffer()));
  return true;
}

const defs = allUnits();
const OUT = (u) => p(defs.get(u).dir, 'imported', 'people-images.json');
const known = {};
for (const u of defs.keys()) known[u] = JSON.parse(await fs.readFile(OUT(u), 'utf8').catch(() => '{}'));
const wikiImages = JSON.parse(await fs.readFile(p('game', 'imported', 'wiki-images.json'), 'utf8').catch(() => '{}'));
const units = [...defs.keys()].filter((u) => fss.existsSync(p(defs.get(u).dir, 'entities.yaml')));
const cfg = new Map([...defs.values()].filter((d) => d.hitmaps).map((d) => [d.id, d.hitmaps]));

// 1. HITMAPS disguise lists, per location (all missions of a location share their outfits).
const byLocation = new Map();
for (const [id, h] of cfg) {
  try {
    const j = await getJson(`https://api.hitmaps.com/api/games/${h.game}/locations/${h.location}/missions/${h.mission}/disguises`);
    const m = byLocation.get(h.location) ?? byLocation.set(h.location, new Map()).get(h.location);
    for (const d of j.disguises ?? []) if (d.image && !m.has(norm(d.name))) m.set(norm(d.name), d.image);
  } catch (e) { console.warn('no disguise list for', id, e.message); }
  await sleep(150);
}

const todo = [];   // { unit, id, type, title }
for (const u of units) {
  const hm = JSON.parse(await fs.readFile(p(defs.get(u).dir, 'imported', 'hitmaps.json'), 'utf8'));
  const hmImage = new Map(hm.entities.map((e) => [e.id, e.image]));
  const loc = cfg.get(u)?.location;
  for (const e of YAML.parse(await fs.readFile(p(defs.get(u).dir, 'entities.yaml'), 'utf8')) ?? []) {
    const type = e.type ?? e.id.split('/')[0];
    if (!TYPES.has(type)) continue;
    if (e.image || hmImage.get(e.id) || (e.wiki && wikiImages[e.wiki]) || known[u]?.[e.id]) continue;
    const name = e.name ?? hm.entities.find((x) => x.id === e.id)?.name;
    if (!name) continue;
    if (type === 'disguise' && loc) {
      const src = byLocation.get(loc)?.get(norm(name));
      if (src) {
        const file = `img/hitmaps/${path.basename(new URL(src).pathname).replace(/%20/g, '')}`;
        if (await download(src, path.join(MEDIA, file))) { (known[u] ??= {})[e.id] = file; continue; }
      }
    }
    // A wiki page is looked up only by an explicit `wiki:` title, or by a full name (two words or more): a bare first
    // name or a description ("The golfer") could land on someone else's page.
    const title = e.wiki ?? (type === 'disguise' ? `${name} (outfit)` : /\s/.test(name) && !/^(the|a|an) /i.test(name) ? name : null);
    if (title) todo.push({ unit: u, id: e.id, type, title });
  }
}

// 2. Wiki lead images, 40 titles per request.
const titles = [...new Set(todo.map((t) => t.title))];
const found = new Map();
for (let i = 0; i < titles.length; i += 40) {
  const batch = titles.slice(i, i + 40);
  let j;
  try { j = await getJson(`${WIKI}?action=query&format=json&redirects=1&prop=pageimages&piprop=thumbnail&pithumbsize=480&titles=${encodeURIComponent(batch.join('|'))}`); }
  catch (e) { console.warn('wiki batch failed:', e.message); break; }
  const back = {};
  for (const r of [...(j.query.normalized ?? []), ...(j.query.redirects ?? [])]) back[r.to] = back[r.from] ?? r.from;
  const orig = (t) => { let k = t; for (let n = 0; n < 3 && back[k]; n++) k = back[k]; return k; };
  for (const p of Object.values(j.query.pages ?? {})) {
    const src = p.thumbnail?.source;
    if (!src) continue;
    const title = batch.includes(p.title) ? p.title : orig(p.title);
    const res = await fetch(src, { headers: UA });
    if (!res.ok) continue;
    const ct = res.headers.get('content-type') ?? '';
    const file = `img/wiki/${title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}.${ct.includes('png') ? 'png' : ct.includes('webp') ? 'webp' : 'jpg'}`;
    await fs.mkdir(path.join(MEDIA, 'img/wiki'), { recursive: true });
    await fs.writeFile(path.join(MEDIA, file), Buffer.from(await res.arrayBuffer()));
    found.set(title, file);
    await sleep(60);
  }
  await sleep(400);
}
for (const t of todo) if (found.has(t.title)) (known[t.unit] ??= {})[t.id] = found.get(t.title);

for (const [u, m] of Object.entries(known)) {
  if (!Object.keys(m).length) continue;
  await fs.mkdir(path.dirname(OUT(u)), { recursive: true });
  await fs.writeFile(OUT(u), JSON.stringify(m, null, 1) + '\n');
}
const have = Object.values(known).reduce((n, m) => n + Object.keys(m).length, 0);
const miss = todo.filter((t) => !found.has(t.title));
console.log(`${have} pictures recorded; ${miss.length} looked up without a result`);
await fs.writeFile('/tmp/people-images-missing.txt', miss.map((t) => `${t.unit}\t${t.id}\t${t.title}`).join('\n'));
