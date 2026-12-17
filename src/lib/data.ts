// Loads and validates all guide data. Everything the pages show comes through here,
// so an unknown entity id or a malformed file fails the build instead of shipping a dead link.
import fs from 'node:fs';
import path from 'node:path';
import YAML from 'yaml';
import { z } from 'zod';
import { marked } from 'marked';

const DATA = path.join(process.cwd(), 'src/data');
const read = (f: string) => YAML.parse(fs.readFileSync(path.join(DATA, f), 'utf8'));
const exists = (f: string) => fs.existsSync(path.join(DATA, f));

export const SCOPES = [
  { id: 'm20', label: 'Mastery 20 only' },
  { id: 'unlocks', label: 'Mastery 20 + all unlocks' },
  { id: 'all', label: 'All challenges' },
] as const;
const Scope = z.enum(['m20', 'unlocks', 'all']);

export const TYPES: Record<string, string> = {
  target: 'Target', npc: 'Character', disguise: 'Disguise', area: 'Area', poi: 'Place', object: 'Interactable',
  item: 'Item', intel: 'Intel', start: 'Starting location', pickup: 'Agency pickup / stash', exit: 'Exit',
  shortcut: 'Shortcut', unlock: 'Unlock', challenge: 'Challenge',
};

const Location = z.object({
  floor: z.number(), x: z.number(), y: z.number(),
  action: z.string().optional(), notes: z.array(z.string()).optional(),
});
const EntityIn = z.object({
  id: z.string().regex(/^[a-z]+\/[a-z0-9-]+$/), type: z.string().optional(), name: z.string().optional(),
  kind: z.string().optional(), summary: z.string().optional(), image: z.string().optional(),
  wiki: z.string().optional(), pin: z.string().optional(), aliases: z.array(z.string()).optional(),
  locations: z.array(Location).optional(),
}).strict();
const ChallengeIn = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/), name: z.string(), category: z.string(), xp: z.number().optional(),
  reward: z.string().optional(), summary: z.string(), wiki: z.string().optional(), crossMap: z.boolean().optional(),
}).strict();
const Step = z.object({
  id: z.string(), title: z.string(), earns: z.array(z.string()).default([]), text: z.string(),
  save: z.enum(['save', 'hard']).optional(), note: z.string().optional(), unverified: z.string().optional(),
  sources: z.array(z.string()).default([]),
}).strict();
const Run = z.object({
  id: z.string(), title: z.string(), scope: Scope, intro: z.string().optional(),
  loadout: z.object({
    start: z.string(), suit: z.string(), pistol: z.string(),
    gear: z.array(z.string()), smuggle: z.string().nullable(),
  }).strict(),
  steps: z.array(Step),
}).strict();
const Route = z.object({ intro: z.string(), rules: z.array(z.string()).default([]), runs: z.array(Run) }).strict();
const MapMeta = z.object({
  id: z.string(), name: z.string(), mission: z.string(), region: z.string(), xpPerLevel: z.number(),
  maxLevel: z.number(), wiki: z.string().optional(),
  mastery: z.array(z.object({ level: z.number(), ref: z.string() })),
}).strict();

export type Entity = {
  id: string; type: string; name: string; kind?: string; summary?: string; image?: string; wiki?: string;
  aliases?: string[]; locations: z.infer<typeof Location>[];
  challenge?: z.infer<typeof ChallengeIn>;
};
export type GuideMap = ReturnType<typeof loadMap>;

const wikiImages: Record<string, string> = exists('wiki-images.json')
  ? JSON.parse(fs.readFileSync(path.join(DATA, 'wiki-images.json'), 'utf8')) : {};
export const sources: Record<string, { label: string; url: string }> = read('sources.yaml');
const player = read('player.yaml');

export function mapIds(): string[] {
  return fs.readdirSync(DATA, { withFileTypes: true })
    .filter((d) => d.isDirectory() && exists(`${d.name}/map.yaml`)).map((d) => d.name);
}

const cache = new Map<string, any>();
export function loadMap(id: string) {
  if (cache.has(id)) return cache.get(id) as never;
  const fail = (msg: string): never => { throw new Error(`[${id}] ${msg}`); };
  const meta = MapMeta.parse(read(`${id}/map.yaml`));
  const hm = JSON.parse(fs.readFileSync(path.join(DATA, id, 'hitmaps.json'), 'utf8'));

  const entities = new Map<string, Entity>();
  for (const e of hm.entities) entities.set(e.id, { locations: [], ...EntityIn.parse(e) } as Entity);
  const pins: [string, string][] = [];
  for (const raw of read(`${id}/entities.yaml`)) {
    const e = EntityIn.parse(raw);
    const prev = entities.get(e.id);
    const { pin, ...rest } = e;
    const merged = { locations: [], ...prev, ...rest } as Entity;
    if (!merged.type || !merged.name) fail(`entity ${e.id} needs type and name`);
    entities.set(e.id, merged);
    if (pin) pins.push([e.id, pin]);
  }
  for (const [eid, pin] of pins) {
    const src = entities.get(pin) ?? fail(`entity ${eid}: pin ${pin} does not exist`);
    entities.get(eid)!.locations = src.locations;
  }
  const challenges = z.array(ChallengeIn).parse(read(`${id}/challenges.yaml`));
  for (const c of challenges) {
    if (c.reward && !entities.has(c.reward)) fail(`challenge ${c.id}: reward ${c.reward} does not exist`);
    entities.set(`challenge/${c.id}`, {
      id: `challenge/${c.id}`, type: 'challenge', name: c.name, kind: c.category, summary: c.summary,
      wiki: c.wiki ?? c.name, locations: [], challenge: c,
    });
  }
  for (const e of entities.values()) {
    if (!TYPES[e.type]) fail(`entity ${e.id}: unknown type ${e.type}`);
    if (!e.image && e.wiki && wikiImages[e.wiki]) e.image = wikiImages[e.wiki];
  }
  for (const m of meta.mastery) if (!entities.has(m.ref)) fail(`mastery ${m.level}: ${m.ref} does not exist`);

  const route = Route.parse(read(`${id}/route.yaml`));
  const state = player.maps?.[id] ?? { masteryLevel: 1, xpToNextLevel: meta.xpPerLevel, done: [] };
  const cById = new Map(challenges.map((c) => [c.id, c]));
  for (const d of state.done) if (!cById.has(d)) fail(`player.yaml: unknown challenge ${d}`);
  for (const run of route.runs) for (const s of run.steps) {
    for (const c of s.earns) if (!cById.has(c)) fail(`step ${run.id}/${s.id}: unknown challenge ${c}`);
    for (const src of s.sources) if (!sources[src]) fail(`step ${run.id}/${s.id}: unknown source ${src}`);
  }

  const result = {
    id, meta, entities, challenges, route, state, asOf: player.asOf as string,
    floors: hm.floors as number[], startFloor: hm.startFloor as number, tileType: hm.tileType as string,
    bounds: hm.bounds, hitmapsUrl: hm.source as string,
    xpNeeded: state.xpToNextLevel + Math.max(0, meta.maxLevel - state.masteryLevel - 1) * meta.xpPerLevel,
  };
  cache.set(id, result);
  return result;
}

const base = () => (import.meta.env?.BASE_URL ?? process.env.BASE_PATH ?? '/').replace(/\/?$/, '/');
export const url = (p = '') => base() + p.replace(/^\//, '');
export const entityUrl = (mapId: string, eid: string) => url(`${mapId}/glossary/${eid}/`);

const REF = /\[\[([a-z]+\/[a-z0-9-]+)(?:\|([^\]]+))?\]\]/g;
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

/** The one place entity links are produced. Throws on an id that does not exist. */
export function refLink(map: GuideMap, eid: string, label?: string) {
  const e = map.entities.get(eid);
  if (!e) throw new Error(`[${map.id}] unknown entity reference [[${eid}]]`);
  return `<a class="ref ref-${e.type}" href="${entityUrl(map.id, eid)}" data-ref="${eid}">${esc(label ?? e.name)}</a>`;
}
export function refsIn(text: string) { return [...text.matchAll(REF)].map((m) => m[1]); }
/** Markdown with [[refs]] -> HTML. A bare id (no brackets, no spaces) is also accepted for loadout slots. */
export function render(map: GuideMap, text: string) {
  if (/^[a-z]+\/[a-z0-9-]+$/.test(text)) return refLink(map, text);
  return marked.parseInline(text.replace(REF, (_, eid, label) => refLink(map, eid, label))) as string;
}

/** Entity names that appear as plain text outside a [[ref]]: the "nothing slips through" check. */
export function unlinked(map: GuideMap, text: string) {
  const plain = text.replace(REF, ' ').toLowerCase();
  const hits: { id: string; name: string; strict: boolean }[] = [];
  for (const e of map.entities.values()) {
    const strict = !['item', 'object', 'intel', 'poi', 'shortcut'].includes(e.type);
    for (const name of [e.name, ...(e.aliases ?? [])]) {
      if (name.length < 5) continue;
      const re = new RegExp(`(^|[^a-z0-9])${name.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^a-z0-9]|$)`);
      if (re.test(plain)) hits.push({ id: e.id, name, strict });
    }
  }
  return hits;
}

/** All text blocks of a route, for linting and for collecting the refs a page uses. */
export function routeTexts(map: GuideMap) {
  const out: { where: string; text: string }[] = [{ where: 'intro', text: map.route.intro }];
  map.route.rules.forEach((r, i) => out.push({ where: `rule ${i + 1}`, text: r }));
  for (const run of map.route.runs) {
    if (run.intro) out.push({ where: run.id, text: run.intro });
    if (run.loadout.smuggle) out.push({ where: `${run.id}/loadout`, text: run.loadout.smuggle });
    for (const s of run.steps) for (const k of ['text', 'note', 'unverified'] as const) {
      if (s[k]) out.push({ where: `${run.id}/${s.id}/${k}`, text: s[k]! });
    }
  }
  return out;
}

export function card(map: GuideMap, e: Entity) {
  const facts: string[] = [];
  const c = e.challenge;
  if (c) {
    facts.push(c.xp ? `+${c.xp.toLocaleString('en')} XP` : c.reward ? 'XP + item' : 'No XP listed');
    if (c.reward) facts.push(`Unlocks ${map.entities.get(c.reward)!.name}`);
    if (c.crossMap) facts.push('Counts across all maps');
  }
  const lvl = map.meta.mastery.find((m) => m.ref === e.id);
  if (lvl) facts.push(`Mastery ${lvl.level}`);
  if (e.locations.length) {
    const floors = [...new Set(e.locations.map((l) => l.floor))].sort();
    facts.push(`${e.locations.length} on the map · floor ${floors.join(', ')}`);
  }
  const note = e.locations.flatMap((l) => l.notes ?? [])[0];
  return {
    name: e.name, type: e.type, typeLabel: TYPES[e.type], kind: e.kind, summary: e.summary ?? note ?? '',
    image: e.image ? url(e.image) : null, facts, pin: e.locations.length > 0, url: entityUrl(map.id, e.id),
  };
}
