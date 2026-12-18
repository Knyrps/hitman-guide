// Imports map floors, pins and item images from the HITMAPS API into the repo.
// Usage: node scripts/import-hitmaps.mjs [map-id]
import fs from 'node:fs/promises';
import path from 'node:path';
import maps from './maps.config.mjs';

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
      `public/maps/${map.id}/${f}.${mission.tileType}`);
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
      if (n.icon) await download(`${MEDIA}/hitmaps-custom/site/map-icons/${n.icon}.png`, `public/img/icons/hitmaps/${n.icon}.webp`).catch(() => {});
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
      await download(n.image, `public/${image}`).catch(() => { image = undefined; });
    }
    if (n.icon) await download(`${MEDIA}/hitmaps-custom/site/map-icons/${n.icon}.png`, `public/img/icons/hitmaps/${n.icon}.webp`).catch(() => {});
    const e = (entities[id] ??= { id, type, name: n.name, kind: n.group, icon: n.icon || undefined, summary: desc, image, locations: [] });
    e.summary ??= desc; e.image ??= image;
    e.locations.push({ floor: n.level, x: pin.x, y: pin.y, ...(n.target ? { action: n.target } : {}), ...(notes.length ? { notes } : {}) });
  }

  // Newer maps use a 1000 x 1000 plan; older ones give the corners of the plan in map coordinates.
  const [tlLat, tlLng, brLat, brLng] = ['topLeftCoordinateLatitude', 'topLeftCoordinateLongitude', 'bottomRightCoordinateLatitude', 'bottomRightCoordinateLongitude'].map((k) => +mission[k]);
  const bounds = Math.abs(tlLat) < 5000 ? [[Math.min(tlLat, brLat), Math.min(tlLng, brLng)], [Math.max(tlLat, brLat), Math.max(tlLng, brLng)]] : [[0, 0], [1000, 1000]];
  const out = {
    source: `https://www.hitmaps.com/games/${h.game}/${h.location}/${h.mission}`,
    floors, startFloor: mission.startingFloorNumber, tileType: mission.tileType,
    bounds, center: [+mission.mapCenterLatitude, +mission.mapCenterLongitude],
    entities: Object.values(entities).sort((a, b) => a.id.localeCompare(b.id)), pins,
  };
  await fs.writeFile(`src/data/${map.id}/hitmaps.json`, JSON.stringify(out, null, 1));
  console.log(map.id, out.entities.length, 'entities,', pins.length, 'plain pins,', floors.length, 'floors');
}
