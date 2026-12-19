// Loads and validates all guide data. Everything the pages show comes through here,
// so an unknown entity id or a malformed file fails the build instead of shipping a dead link.
import fs from 'node:fs';
import path from 'node:path';
import YAML from 'yaml';
import { z } from 'zod';
import { marked } from 'marked';
import { iconHtml, iconFile } from './icons.ts';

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
  shortcut: 'Shortcut', unlock: 'Unlock', challenge: 'Challenge', save: 'Save',
};

const Location = z.object({
  floor: z.number(), x: z.number(), y: z.number(),
  action: z.string().optional(), notes: z.array(z.string()).optional(),
});
const EntityIn = z.object({
  id: z.string().regex(/^[a-z]+\/[a-z0-9-]+$/), type: z.string().optional(), name: z.string().optional(),
  kind: z.string().optional(), icon: z.string().optional(), summary: z.string().optional(), image: z.string().optional(),
  wiki: z.string().optional(), pin: z.string().optional(), aliases: z.array(z.string()).optional(),
  locations: z.array(Location).optional(),
}).strict();
const ChallengeIn = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/), name: z.string(), category: z.string(), xp: z.number().optional(),
  reward: z.string().optional(), summary: z.string(), wiki: z.string().optional(), crossMap: z.boolean().optional(),
}).strict();
const AT = /^[a-z]+\/[a-z0-9-]+(#\d+)?$/;
// Standing conditions shown at the edge of the map at all times. Each value is "ok" (allowed), "no" (forbidden),
// or a short text for a requirement ("[[disguise/metal-worker]] until brazier 4"). A run sets them once; a leg can
// change some of them, and the change holds from that leg on.
export const STATUS_KEYS = ['alive', 'kills', 'seen', 'bodies', 'cameras', 'clothes', 'weapon', 'exit'] as const;
const Status = z.object({
  kills: z.string(), seen: z.string(), bodies: z.string(), cameras: z.string(),
  clothes: z.string(), weapon: z.string(), exit: z.string(),
  // People who must not die yet, because a later step needs them. "none" clears it.
  alive: z.string(),
}).partial().strict();
const Leg = z.object({
  id: z.string(), do: z.string(), text: z.string().default(''), at: z.string().regex(AT).optional(), aim: z.string().regex(AT).optional(),
  // The places this one step is about, when there are several (five tapes, six mole holes): entity ids, or "id#n" for
  // one of an entity's locations. Only these and the destination are highlighted on the map; other places the text
  // merely mentions stay small.
  marks: z.array(z.string().regex(AT)).default([]),
  earns: z.array(z.string()).default([]), save: z.string().optional(), load: z.string().optional(), quicksave: z.boolean().optional(),
  note: z.string().optional(), unverified: z.string().optional(), sources: z.array(z.string()).default([]),
  status: Status.optional(),
}).strict();
// The game's save slots cannot be renamed, so a save is identified by its slot. Slots 1 to 3 hold a run's fixed saves in
// the order they are listed; slots 4 and 5 take turns for the throwaway saves before risky steps. `kind` is kept for old data.
export const FIXED_SLOTS = 3;
export const QUICK_SLOTS = [4, 5];
const Save = z.object({ id: z.string(), name: z.string(), kind: z.enum(['save', 'hard']).optional(), captures: z.string() }).strict();
const Run = z.object({
  id: z.string(), title: z.string(), scope: Scope, goal: z.string(), rules: z.array(z.string()).default([]),
  status: Status.default({}),
  loadout: z.object({
    start: z.string(), suit: z.string(), pistol: z.string(),
    gear: z.array(z.string()), smuggle: z.string().nullable(), notes: z.array(z.string()).default([]),
  }).strict(),
  saves: z.array(Save).default([]),
  legs: z.array(Leg),
}).strict();
const Route = z.object({ intro: z.string(), rules: z.array(z.string()).default([]), runs: z.array(Run) }).strict();
const MapMeta = z.object({
  id: z.string(), name: z.string(), mission: z.string(), region: z.string(), xpPerLevel: z.number(),
  maxLevel: z.number(), wiki: z.string().optional(),
  mastery: z.array(z.object({ level: z.number(), ref: z.string() })),
}).strict();

export type Entity = {
  id: string; type: string; name: string; kind?: string; icon?: string; summary?: string; image?: string; wiki?: string;
  aliases?: string[]; locations: z.infer<typeof Location>[];
  challenge?: z.infer<typeof ChallengeIn>;
  save?: { slot: number; label: string; captures: string; run: string; madeAt?: string; loadedBy: string[] };
};
export type Point = { floor: number; x: number; y: number };
export type ResolvedLeg = z.infer<typeof Leg> & { now: Record<string, string>; saveText?: string; quickSlot?: number; key: string; n: number; point?: Point; aimPoint?: Point; from?: Point; atId?: string; aimId?: string };
export type GuideMap = ReturnType<typeof loadMap>;

const wikiImages: Record<string, string> = exists('wiki-images.json')
  ? JSON.parse(fs.readFileSync(path.join(DATA, 'wiki-images.json'), 'utf8')) : {};
// Pictures of people and disguises found by scripts/import-people-images.mjs: { unit: { entityId: file } }.
const peopleImages: Record<string, Record<string, string>> = exists('people-images.json')
  ? JSON.parse(fs.readFileSync(path.join(DATA, 'people-images.json'), 'utf8')) : {};
export const sources: Record<string, { label: string; url: string }> = read('sources.yaml');
const player = read('player.yaml');
// Everything he owns, flattened to a set of names, so a loadout can never list gear he does not have.
const flat = (v: unknown): string[] => (Array.isArray(v) ? v.flatMap(flat) : v && typeof v === 'object' ? Object.values(v).flatMap(flat) : typeof v === 'string' ? [v] : []);
const inventory = exists('inventory.yaml') ? read('inventory.yaml') : null;
const owned = new Set(inventory ? flat({ ...inventory, notOwned: [], mastery: [] }).map((n) => n.replace(/ \?$/, '').toLowerCase()) : []);

// Locations in the order the story visits them. A unit id starts with its location's id (longest match wins);
// units of one location are alphabetical, which puts the main mission first, with the escalations last.
const STORY_ORDER = ['ica-facility', 'paris', 'sapienza', 'marrakesh', 'bangkok', 'colorado', 'hokkaido', 'hawkes-bay', 'miami',
  'santa-fortuna', 'mumbai', 'whittleton-creek', 'ambrose-island', 'isle-of-sgail', 'new-york', 'haven-island', 'dubai',
  'dartmoor', 'berlin', 'chongqing', 'mendoza', 'carpathian-mountains',
  // The three maps of the Sniper Assassin game mode, after the story.
  'himmelstein', 'singapore', 'siberia'];
const storyRank = (id: string) => {
  const i = STORY_ORDER.findIndex((l) => id === l || id.startsWith(l + '-'));
  return i < 0 ? STORY_ORDER.length : i;
};
// Which game a location came with (as the game's own campaign menu groups them) and what kind of content a unit is.
const GAME_FROM = [['hawkes-bay', 'HITMAN 2'], ['dubai', 'HITMAN 3'], ['himmelstein', 'Sniper Assassin']] as const;
// The tutorial location has two story missions; every other location has one, the unit named like the location.
const STORY_UNITS = new Set(['ica-facility-freeform-training', 'ica-facility-the-final-test']);
export function unitInfo(id: string) {
  const rank = storyRank(id);
  let game = 'HITMAN';
  for (const [first, g] of GAME_FROM) if (rank >= STORY_ORDER.indexOf(first)) game = g;
  const kind: 'story' | 'escalations' | 'extra' =
    id.endsWith('-escalations') ? 'escalations'
    : game !== 'Sniper Assassin' && (id === STORY_ORDER[rank] || STORY_UNITS.has(id)) ? 'story' : 'extra';
  return { game, kind, location: STORY_ORDER[rank] ?? id };
}
export function mapIds(): string[] {
  return fs.readdirSync(DATA, { withFileTypes: true })
    // A unit counts once all four of its files exist, so a half-written one does not break the build.
    .filter((d) => d.isDirectory() && ['map', 'entities', 'challenges', 'route'].every((f) => exists(`${d.name}/${f}.yaml`))).map((d) => d.name)
    .sort((x, y) => storyRank(x) - storyRank(y) || +x.endsWith('-escalations') - +y.endsWith('-escalations') || x.localeCompare(y));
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
    if (!e.image && peopleImages[id]?.[e.id]) e.image = peopleImages[id][e.id];
  }
  for (const m of meta.mastery) if (!entities.has(m.ref)) fail(`mastery ${m.level}: ${m.ref} does not exist`);

  const route = Route.parse(read(`${id}/route.yaml`));
  const state: { masteryLevel: number; xpToNextLevel: number; done: string[]; progress?: Record<string, string> } =
    player.maps?.[id] ?? { masteryLevel: 1, xpToNextLevel: meta.xpPerLevel, done: [] };
  const cById = new Map(challenges.map((c) => [c.id, c]));
  for (const d of state.done) if (!cById.has(d)) fail(`player.yaml: unknown challenge ${d}`);
  for (const d of Object.keys(state.progress ?? {})) if (!cById.has(d)) fail(`player.yaml: unknown challenge ${d} in progress`);

  // Saves are entities too, so "load SUMMIT" links to a card that says where it was made and what loads it.
  for (const run of route.runs) {
    // Slot assignment. Each fixed save gets a slot of its own as long as there are unused ones. Only when a run has
    // more fixed saves than slots is a slot reused, and then only one whose save is spent: its last load lies before
    // the new save is made. A save that nothing loads (a safety net), or that another run loads, never counts as spent.
    const madeAt = (id: string) => run.legs.findIndex((l) => l.save === id);
    const lastLoad = (id: string) => {
      const elsewhere = route.runs.some((o) => o !== run && o.legs.some((l) => l.load === id));
      const idx = run.legs.map((l, i) => (l.load === id ? i : -1)).filter((i) => i >= 0);
      return elsewhere || !idx.length ? Infinity : Math.max(...idx);
    };
    const holder: (string | null)[] = Array(FIXED_SLOTS).fill(null);
    const ordered = [...run.saves].sort((a, b) => madeAt(a.id) - madeAt(b.id));
    for (const sv of ordered) {
      if (madeAt(sv.id) < 0) fail(`${run.id}: save ${sv.id} is declared but no leg makes it`);
      let slot = holder.indexOf(null);
      if (slot < 0) slot = holder.findIndex((h) => lastLoad(h!) < madeAt(sv.id));
      if (slot < 0) fail(`${run.id}: no free slot for save ${sv.id}. All ${FIXED_SLOTS} fixed slots still hold a save that is loaded later or is a safety net.`);
      holder[slot] = sv.id;
      entities.set(`save/${sv.id}`, {
        id: `save/${sv.id}`, type: 'save', name: `Slot ${slot + 1} (${sv.name})`, aliases: [sv.name], kind: run.title.split(':')[0],
        summary: sv.captures, locations: [], save: { slot: slot + 1, label: sv.name, captures: sv.captures, run: run.title, loadedBy: [] },
      });
    }
  }

  // Resolve every leg to a point on the map. "#n" picks a location; otherwise the one nearest the previous leg.
  const pick = (ref: string, prev: Point | undefined, where: string) => {
    const [eid, n] = ref.split('#');
    const e = entities.get(eid) ?? fail(`${where}: ${eid} does not exist`);
    if (!e.locations.length) fail(`${where}: ${eid} has no map pin`);
    if (n !== undefined) return { eid, p: e.locations[+n] ?? fail(`${where}: ${eid} has no location #${n}`) };
    const d = (l: Point) => (prev ? (l.x - prev.x) ** 2 + (l.y - prev.y) ** 2 + (l.floor === prev.floor ? 0 : 400) : 0);
    return { eid, p: [...e.locations].sort((a, b) => d(a) - d(b))[0] };
  };
  const savePoint = new Map<string, Point | undefined>();
  const legs = new Map<string, ResolvedLeg[]>();
  for (const run of route.runs) {
    if (inventory) {
      // A disguise that comes with the starting location is not something he has to own.
      const slots = [run.loadout.pistol, ...run.loadout.gear, run.loadout.smuggle ?? '', /^Start disguise/.test(run.loadout.suit) ? '' : run.loadout.suit];
      for (const ref of slots.flatMap((v) => v.match(/[a-z]+\/[a-z0-9-]+/g) ?? [])) {
        const e = entities.get(ref) ?? fail(`${run.id} loadout: ${ref} does not exist`);
        if (['item', 'disguise'].includes(e.type) && !owned.has(e.name.toLowerCase())) fail(`${run.id} loadout: "${e.name}" is not in inventory.yaml`);
      }
    }
    let prev: Point | undefined;
    let quick = 0;
    let now: Record<string, string> = { ...run.status };
    const out: ResolvedLeg[] = [];
    // A leg that only makes a save is not a step of its own. It is folded into the next real step, which then
    // shows "save first" as a divider. The save still remembers where it was made.
    let pending: { id: string; text: string; at?: string } | null = null;
    run.legs.forEach((raw) => {
      const where = `${run.id}/${raw.id}`;
      if (raw.save && !raw.earns.length && !raw.aim && !raw.load) {
        if (pending) fail(`${where}: two saves in a row with no step between them`);
        if (raw.status) fail(`${where}: put status on a real step, not on a save`);
        pending = { id: raw.save, text: raw.text, at: raw.at };
        return;
      }
      let leg = raw;
      const fold = pending;
      pending = null;
      if (fold) {
        if (leg.save) fail(`${where}: already makes a save, cannot also take ${fold.id}`);
        leg = { ...leg, save: fold.id };
      }
      for (const c of leg.earns) if (!cById.has(c)) fail(`${where}: unknown challenge ${c}`);
      for (const src of leg.sources) if (!sources[src]) fail(`${where}: unknown source ${src}`);
      now = { ...now, ...(leg.status ?? {}) };
      const r: ResolvedLeg = { ...leg, now, key: `${run.id}-${leg.id}`, n: out.length + 1, saveText: fold?.text };
      if (leg.quicksave) r.quickSlot = QUICK_SLOTS[quick++ % QUICK_SLOTS.length];
      if (leg.load) {
        const sv = entities.get(`save/${leg.load}`)?.save ?? fail(`${where}: loads unknown save ${leg.load}`);
        sv.loadedBy.push(r.key);
        prev = savePoint.get(leg.load) ?? prev;
      }
      // The save is made before this step: at the save's own place if it named one, otherwise where he stands.
      if (leg.save) {
        const sv = entities.get(`save/${leg.save}`)?.save ?? fail(`${where}: makes unknown save ${leg.save}`);
        const at = fold?.at ? pick(fold.at, prev, where).p : undefined;
        sv.madeAt = r.key; savePoint.set(leg.save, at ? { floor: at.floor, x: at.x, y: at.y } : prev);
        if (at) prev = { floor: at.floor, x: at.x, y: at.y };
      }
      r.from = prev;
      // Every marked place must exist and have the location it names; a wrong id would silently highlight nothing.
      for (const k of leg.marks) {
        const [mid, n] = k.split('#');
        const me = entities.get(mid) ?? fail(`${where}: marks ${mid} does not exist`);
        if (!me.locations.length) fail(`${where}: marks ${mid} has no location on the map`);
        if (n !== undefined && !me.locations[+n]) fail(`${where}: marks ${k} names a location that entity does not have`);
      }
      if (leg.at) { const { eid, p } = pick(leg.at, prev, where); r.point = { floor: p.floor, x: p.x, y: p.y }; r.atId = eid; prev = r.point; }
      if (leg.aim) { const { eid, p } = pick(leg.aim, r.point, where); r.aimPoint = { floor: p.floor, x: p.x, y: p.y }; r.aimId = eid; }
      out.push(r);
    });
    if (pending) fail(`${run.id}: the last leg is a save with no step after it`);
    legs.set(run.id, out);
  }

  const result = {
    id, meta, entities, challenges, route, legs, state, asOf: player.asOf as string,
    floors: hm.floors as number[], startFloor: hm.startFloor as number, tileType: hm.tileType as string,
    bounds: hm.bounds, hitmapsUrl: hm.source as string,
    // Some units have no floor plan (HITMAPS offers the Sniper Assassin maps only as tiles): no map is drawn for them.
    hasMap: (hm.floors as number[]).length > 0,
    xpNeeded: state.xpToNextLevel + Math.max(0, meta.maxLevel - state.masteryLevel - 1) * meta.xpPerLevel,
  };
  cache.set(id, result);
  return result;
}

const base = () => (import.meta.env?.BASE_URL ?? process.env.BASE_PATH ?? '/').replace(/\/?$/, '/');
export const url = (p = '') => base() + p.replace(/^\//, '');
export const entityUrl = (mapId: string, eid: string) => url(`${mapId}/glossary/${eid}/`);
/** Deep link to one step of the play view. The play page keeps its whole state in the URL hash. */
export const legUrl = (mapId: string, runId: string, legId: string) => url(`${mapId}/#/${runId}/step/${legId}`);

const REF = /\[\[([a-z]+\/[a-z0-9-]+)(?:\|([^\]]+))?\]\]/g;
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

/** The one place entity links are produced. Throws on an id that does not exist. */
export function refLink(map: GuideMap, eid: string, label?: string) {
  const e = map.entities.get(eid);
  if (!e) throw new Error(`[${map.id}] unknown entity reference [[${eid}]]`);
  return `<a class="ref ref-${e.type}" href="${entityUrl(map.id, eid)}" data-ref="${eid}">${iconHtml(e, url())}${esc(label ?? e.name)}</a>`;
}
export function refsIn(text: string) { return [...text.matchAll(REF)].map((m) => m[1]); }
/** Markdown with [[refs]] -> HTML. A bare id (no brackets, no spaces) is also accepted for loadout slots. */
export function render(map: GuideMap, text: string) {
  if (/^[a-z]+\/[a-z0-9-]+$/.test(text)) return refLink(map, text);
  return marked.parseInline(text.replace(REF, (_, eid, label) => refLink(map, eid, label))) as string;
}

/** Entity names that appear as plain text outside a [[ref]]: the "nothing slips through" check. */
export function unlinked(map: GuideMap, text: string) {
  const raw = text.replace(REF, ' ');
  const plain = raw.toLowerCase();
  const hits: { id: string; name: string; strict: boolean }[] = [];
  for (const e of map.entities.values()) {
    const strict = !['item', 'object', 'intel', 'poi', 'shortcut'].includes(e.type);
    for (const name of [e.name, ...(e.aliases ?? [])]) {
      if (name.length < 5 && e.type !== 'save') continue;
      const re = new RegExp(`(^|[^a-z0-9])${name.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^a-z0-9]|$)`);
      // Save names are all-caps words like PHOTO, so they only count when written in capitals.
      if (e.type === 'save' ? new RegExp(`(^|[^A-Za-z0-9])${name}([^A-Za-z0-9]|$)`).test(raw) : re.test(plain)) hits.push({ id: e.id, name, strict });
    }
  }
  return hits;
}

/** All text blocks of a route, for linting and for collecting the refs a page uses. */
export function routeTexts(map: GuideMap) {
  const out: { where: string; text: string }[] = [{ where: 'intro', text: map.route.intro }];
  map.route.rules.forEach((r, i) => out.push({ where: `rule ${i + 1}`, text: r }));
  for (const run of map.route.runs) {
    out.push({ where: `${run.id}/goal`, text: run.goal });
    run.rules.forEach((r, i) => out.push({ where: `${run.id}/rule ${i + 1}`, text: r }));
    run.saves.forEach((sv) => out.push({ where: `${run.id}/save ${sv.id}`, text: sv.captures }));
    if (run.loadout.smuggle) out.push({ where: `${run.id}/loadout`, text: run.loadout.smuggle });
    out.push({ where: `${run.id}/loadout suit`, text: run.loadout.suit });
    run.loadout.notes.forEach((n, i) => out.push({ where: `${run.id}/loadout note ${i + 1}`, text: n }));
    for (const [k, v] of Object.entries(run.status)) if (!['ok', 'no', 'none'].includes(v)) out.push({ where: `${run.id}/status ${k}`, text: v });
    for (const s of run.legs) for (const [k, v] of Object.entries(s.status ?? {})) if (!['ok', 'no', 'none'].includes(v)) out.push({ where: `${run.id}/${s.id}/status ${k}`, text: v });
    for (const s of run.legs) for (const k of ['text', 'note', 'unverified'] as const) {
      if (s[k]) out.push({ where: `${run.id}/${s.id}/${k}`, text: s[k]! });
    }
  }
  return out;
}
/** Every entity a leg touches: its destination, its aim, the saves it makes or loads, and the refs in its text. */
export function legRefs(leg: ResolvedLeg) {
  return [...new Set([leg.atId, leg.aimId, ...leg.marks.map((k) => k.split('#')[0]), leg.save && `save/${leg.save}`, leg.load && `save/${leg.load}`,
    ...refsIn([leg.text, leg.note, leg.unverified].join(' '))].filter(Boolean) as string[])];
}
export const legTitle = (map: GuideMap, key: string) => {
  for (const run of map.route.runs) for (const l of map.legs.get(run.id)!) if (l.key === key) return `${run.title.split(':')[0]}, step ${l.n}: ${l.do}`;
  return key;
};

export function card(map: GuideMap, e: Entity) {
  const facts: string[] = [];
  const c = e.challenge;
  if (c) {
    facts.push(c.xp ? `+${c.xp.toLocaleString('en')} XP` : c.reward ? 'XP + item' : 'No XP listed');
    if (c.reward) facts.push(`Unlocks ${map.entities.get(c.reward)!.name}`);
    if (c.crossMap) facts.push('Counts across all maps');
    const prog = map.state.progress?.[c.id];
    if (prog) facts.push(`Your progress: ${prog} (as of ${map.asOf})`);
  }
  if (e.save) {
    facts.push(`Save slot ${e.save.slot} during ${e.save.run.split(':')[0]}`);
    if (e.save.madeAt) facts.push(`Made before ${legTitle(map, e.save.madeAt)}`);
    facts.push(e.save.loadedBy.length ? `Loaded by ${e.save.loadedBy.length} leg${e.save.loadedBy.length > 1 ? 's' : ''}` : 'Safety save, nothing loads it');
  }
  const lvl = map.meta.mastery.find((m) => m.ref === e.id);
  if (lvl) facts.push(`Mastery ${lvl.level}`);
  if (e.locations.length) {
    const floors = [...new Set(e.locations.map((l) => l.floor))].sort();
    facts.push(`${e.locations.length} on the map · floor ${floors.join(', ')}`);
  }
  const note = e.locations.flatMap((l) => l.notes ?? [])[0];
  return {
    name: e.name, type: e.type, typeLabel: TYPES[e.type],
    // A kind that only repeats the type ("Starting location · Starting Location") is dropped.
    kind: e.kind && !TYPES[e.type].toLowerCase().startsWith(e.kind.toLowerCase()) ? e.kind : undefined, summary: e.summary ?? note ?? '',
    image: e.image ? url(e.image) : null, icon: iconFile(e) ? url(`img/icons/${iconFile(e)}.webp`) : null, facts, pin: e.locations.length > 0, url: entityUrl(map.id, e.id),
  };
}

// Steam achievements still locked, each resolved to the steps that pay it. A wrong unit, run or challenge id fails the build.
const AchievementIn = z.object({
  name: z.string(), text: z.string(), state: z.enum(['plan', 'doubt', 'blocked', 'manual']), note: z.string().optional(),
  where: z.array(z.object({ map: z.string(), challenge: z.string().optional(), run: z.string().optional() }).strict()),
}).strict();
export function loadAchievements() {
  const raw = read('achievements.yaml');
  const have = new Set(mapIds());
  const list = z.array(AchievementIn).parse(raw.achievements).map((a) => ({
    ...a,
    // A unit that is not in the guide yet is skipped, so the page can be published before every unit exists.
    links: a.where.filter((w) => have.has(w.map)).map((w) => {
      const m = loadMap(w.map);
      const run = w.run ? m.route.runs.find((r) => r.id === w.run) : m.route.runs.find((r) => r.legs.some((l) => l.earns.includes(w.challenge!)));
      if (!run) throw new Error(`achievements.yaml: ${a.name}: nothing in ${w.map} matches ${w.run ?? w.challenge}`);
      const legs = m.legs.get(run.id)!;
      const leg = w.challenge ? legs.find((l) => l.earns.includes(w.challenge!))! : legs[0];
      const ch = w.challenge ? m.challenges.find((c) => c.id === w.challenge) : undefined;
      return {
        href: legUrl(m.id, run.id, leg.id),
        label: `${m.meta.name}, ${m.meta.mission}: ${run.title.split(':')[0]}${ch ? `, step ${leg.n} (${ch.name})` : ''}`,
        done: ch ? m.state.done.includes(ch.id) : false,
      };
    }),
  }));
  return { asOf: raw.asOf as string, list };
}
