// Downloads one image per `wiki:` page title used in the data files (Hitman wiki) into data/media/img/wiki and records
// it in data/game/imported/wiki-images.json ({ title: file below data/media }).
import fs from 'node:fs/promises';
import path from 'node:path';
import YAML from 'yaml';
import { units, p, MEDIA } from '../src/lib/datadir.mjs';

const API = 'https://hitman.fandom.com/api.php';
const UA = { 'User-Agent': 'Mozilla/5.0' };
const out = p('game', 'imported', 'wiki-images.json');
const known = JSON.parse(await fs.readFile(out, 'utf8').catch(() => '{}'));

const titles = new Set();
for (const m of units().values()) {
  for (const f of ['entities.yaml', 'challenges.yaml']) {
    for (const e of YAML.parse(await fs.readFile(p(m.dir, f), 'utf8').catch(() => '[]')) ?? []) {
      const t = e.wiki ?? (f === 'challenges.yaml' ? e.name : null);
      if (t && !known[t]) titles.add(t);
    }
  }
}
const list = [...titles];
for (let i = 0; i < list.length; i += 40) {
  const batch = list.slice(i, i + 40);
  const u = `${API}?action=query&format=json&redirects=1&prop=pageimages&piprop=thumbnail&pithumbsize=480&titles=${encodeURIComponent(batch.join('|'))}`;
  const j = await (await fetch(u, { headers: UA })).json();
  const back = {};
  for (const r of [...(j.query.normalized ?? []), ...(j.query.redirects ?? [])]) back[r.to] = back[r.from] ?? r.from;
  const orig = (t) => { let k = t; for (let n = 0; n < 3 && back[k]; n++) k = back[k]; return k; };
  for (const p of Object.values(j.query.pages)) {
    const src = p.thumbnail?.source;
    if (!src) continue;
    const title = batch.includes(p.title) ? p.title : orig(p.title);
    const res = await fetch(src, { headers: UA });
    if (!res.ok) continue;
    const ext = (res.headers.get('content-type') ?? '').includes('png') ? 'png' : (res.headers.get('content-type') ?? '').includes('webp') ? 'webp' : 'jpg';
    const file = `img/wiki/${title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}.${ext}`;
    await fs.mkdir(path.join(MEDIA, 'img/wiki'), { recursive: true });
    await fs.writeFile(path.join(MEDIA, file), Buffer.from(await res.arrayBuffer()));
    known[title] = file;
  }
}
await fs.writeFile(out, JSON.stringify(Object.fromEntries(Object.entries(known).sort()), null, 1));
console.log(Object.keys(known).length, 'images;', list.filter((t) => !known[t]).length, 'titles without one:', list.filter((t) => !known[t]).join(', '));
