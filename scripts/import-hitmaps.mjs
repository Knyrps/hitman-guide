// Imports map floors, pins and item images from the HITMAPS API into the data directory: the pins go to
// data/locations/<location>/<mission>/imported/hitmaps.json, floor plans and pictures to data/media/.
// Which HITMAPS mission a unit uses is the `hitmaps:` field of its mission.yaml (null: nothing to import).
// Usage: node scripts/import-hitmaps.mjs [mission-id]
import fs from 'node:fs/promises';
import path from 'node:path';
import { units, p, MEDIA } from '../src/lib/datadir.mjs';

const maps = [...units().values()].filter((u) => u.hitmaps).map((u) => ({ id: u.id, dir: u.dir, hitmaps: u.hitmaps }));
const media = (f) => path.join(MEDIA, f);

const API = 'https://api.hitmaps.com/api/games';
const MEDIA = 'https://media.hitmaps.com/img';
const UA = { 'User-Agent': 'Mozilla/5.0' };
const slug = (s) => s.toLowerCase().replace(/['’".]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

async function get(url, as = 'json') {
  const r = await fetch(url, { headers: UA });
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return as === 'json' ? r.json() : Buffer.from(await r.arrayBuffer());
}
async function download(url, file) {
  try { await fs.access(file); return; } catch {}
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, await get(url, 'buf'));
}

// HITMAPS group -> our entity type. Groups not listed stay map-only pins.
const TYPE = {
  'Area': 'area', 'Starting Location': 'start', 'Agency Pickup': 'pickup', 'Exit Location': 'exit',
  'Disguise': 'disguise', 'Shortcut': 'shortcut', 'Location': 'poi',
  'Lethal Melee': 'item', 'Non-Lethal Melee': 'item', 'Explosive': 'item', 'Firearm': 'item',
  'Poison': 'item', 'Distraction': 'item', 'Misc Item': 'item', 'Intel': 'intel',
  'Interaction': 'object', 'Sabotage': 'object', 'Camera': 'object', 'Destroy Evidence': 'object',
};

for (const map of maps.filter((m) => !process.argv[2] || m.id === process.argv[2])) {
  const h = map.hitmaps;
  const base = `${API}/${h.game}/locations/${h.location}/missions/${h.mission}`;
  const mission = await get(base);
  const { nodes } = await get(`${base}/nodes`);
  const variant = mission.variants.find((v) => v.name === h.variant)?.id;

  const floors = [];
  for (let f = mission.lowestFloorNumber; f <= mission.highestFloorNumber; f++) {
    await download(`${MEDIA}/${h.game}/maps/${mission.mapFolderName}/${f}.${mission.tileType}`,
      media(`maps/${map.id}/${f}.${mission.tileType}`));
    floors.push(f);
  }

  const entities = {};
  const pins = [];
  for (const n of nodes) {
    if (variant && !n.variants.includes(variant)) continue;
    const pin = { group: n.group, name: n.name, floor: n.level, y: +(+n.latitude).toFixed(2), x: +(+n.longitude).toFixed(2) };
    const type = n.type === 'Points of Interest' && ['Poison', 'Distraction'].includes(n.group) ? 'object' : TYPE[n.group];
    if (n.icon) pin.icon = n.icon;
    if (['Camera', 'Destroy Evidence'].includes(n.group)) n.name = n.group;   // some camera pins have no name
    if (!type || !n.name) {
      if (n.icon) await download(`${MEDIA}/hitmaps-custom/site/map-icons/${n.icon}.png`, media(`img/icons/hitmaps/${n.icon}.webp`)).catch(() => {});
      pins.push(pin); continue;
    }
    const id = `${type}/${slug(n.name)}`;
    if (n.target) pin.action = n.target;
    const notes = n.notes.filter((t) => t.type !== 'description').map((t) => t.text.replace(/\s+/g, ' '));
    const desc = n.notes.find((t) => t.type === 'description')?.text;
    let image;
    if (n.image && !n.image.includes('/hitmaps-custom/')) {
      // Some HITMAPS file names contain an encoded space; a literal % in a served file name breaks the link.
      image = `img/hitmaps/${path.basename(new URL(n.image).pathname).replace(/%20/g, '')}`;
      await download(n.image, media(image)).catch(() => { image = undefined; });
    }
    if (n.icon) await download(`${MEDIA}/hitmaps-custom/site/map-icons/${n.icon}.png`, media(`img/icons/hitmaps/${n.icon}.webp`)).catch(() => {});
    const e = (entities[id] ??= { id, type, name: n.name, kind: n.group, icon: n.icon || undefined, summary: desc, image, locations: [] });
    e.summary ??= desc; e.image ??= image;
    e.locations.push({ floor: n.level, x: pin.x, y: pin.y, ...(n.target ? { action: n.target } : {}), ...(notes.length ? { notes } : {}) });
  }

  // Where the floor plan sits in map coordinates. HITMAPS gives this as the image's bounding box. (The other pair,
  // topLeftCoordinate/bottomRightCoordinate, is only the area the viewer may pan in: using it stretches the plan
  // under the pins, which is how every older map ended up offset until 2026-12-18.)
  const box = ['boundingBoxTopLeftLatitude', 'boundingBoxTopLeftLongitude', 'boundingBoxBottomRightLatitude', 'boundingBoxBottomRightLongitude'].map((k) => parseFloat(mission[k]));
  if (box.some((v) => !Number.isFinite(v))) throw new Error(`${map.id}: HITMAPS gives no bounding box for the floor plan`);
  const bounds = [[Math.min(box[0], box[2]), Math.min(box[1], box[3])], [Math.max(box[0], box[2]), Math.max(box[1], box[3])]];
  const out = {
    source: `https://www.hitmaps.com/games/${h.game}/${h.location}/${h.mission}`,
    floors, startFloor: mission.startingFloorNumber, tileType: mission.tileType,
    bounds, center: [+mission.mapCenterLatitude, +mission.mapCenterLongitude],
    entities: Object.values(entities).sort((a, b) => a.id.localeCompare(b.id)), pins,
  };
  await fs.mkdir(p(map.dir, 'imported'), { recursive: true });
  await fs.writeFile(p(map.dir, 'imported', 'hitmaps.json'), JSON.stringify(out, null, 1));
  console.log(map.id, out.entities.length, 'entities,', pins.length, 'plain pins,', floors.length, 'floors');
}
