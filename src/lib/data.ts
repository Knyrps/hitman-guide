// Loads and validates all guide data. Everything the pages show comes through here,
// so an unknown entity id or a malformed file fails the build instead of shipping a dead link.
import { z } from 'zod';
import { marked } from 'marked';
import { iconHtml, iconFile } from './icons.ts';

import { blocks as saveBlocks } from './prune.mjs';
import { readYaml, readJson, exists as has, units as allUnits, loadGame } from './datadir.mjs';
const read = (f: string) => readYaml(f);
const exists = (f: string) => has(f);

export const SCOPES = [
  { id: 'm20', label: 'Mastery 20 only' },
  { id: 'unlocks', label: 'Mastery 20 + all unlocks' },
  { id: 'all', label: 'All challenges' },
] as const;
const Scope = z.enum(['m20', 'unlocks', 'all']);

// Entity types, condition types and rule sets are game facts kept in data/game/.
const GAME = loadGame();
export const TYPES: Record<string, string> = GAME.linkTypes;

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
// A value is "ok", "no", "none" (ends the condition from this step), a sentence of the run's own, or the explicit form
// { is: allowed | forbidden | required, say: "..." }. `alive` may instead be a list of { who, until }: each line ends at
// the step named by `until`, where that person may die.
export const STATUS_KEYS = (GAME.conditions.types as { key: string }[]).map((t) => t.key);
export const IS = { allowed: 'ok', forbidden: 'no', required: 'must' } as const;
const CondValue = z.union([z.string(), z.object({ is: z.enum(['allowed', 'forbidden', 'required']), say: z.string().optional() }).strict()]);
const AliveList = z.array(z.object({ who: z.string(), until: z.string().optional() }).strict());
const Status = z.object(Object.fromEntries(STATUS_KEYS.map((k) => [k, k === 'alive' ? z.union([z.string(), AliveList]) : CondValue]))).partial().strict();
export type CondVal = z.infer<typeof CondValue> | z.infer<typeof AliveList>;
// What a run or step needs: gear by capability (any item that does the job), an item or disguise the player owns (entity id), a mastery level, a starting location, or
// a disguise start (both unlocked by mastery when the mission's mastery list names them).
// Gear by what it does (data/game/gear.yaml): per capability its label, text and the items that provide it, each with perks.
type Gear = { label: string; text: string; items: Record<string, string[]> };
export const GEAR: Record<string, Gear> = Object.fromEntries(Object.entries(GAME.gear as Record<string, { label: string; text: string; items: string[] | Record<string, string[]> }>)
  .map(([k, g]) => [k, { label: g.label, text: g.text, items: Array.isArray(g.items) ? Object.fromEntries(g.items.map((n) => [n, []])) : g.items }]));
const Requirement = z.union([
  z.object({ gear: z.string(), with: z.array(z.string()).min(1).optional() }).strict(),
  z.object({ item: z.string().regex(/^(item|unlock|disguise)\/[a-z0-9-]+$/) }).strict(),
  z.object({ mastery: z.number().int().min(1) }).strict(),
  z.object({ start: z.string().regex(/^start\/[a-z0-9-]+$/) }).strict(),
  z.object({ disguise: z.string().regex(/^disguise\/[a-z0-9-]+$/) }).strict(),
]);
export type Req = z.infer<typeof Requirement>;
const WARN_IDS = Object.keys(GAME.warnings) as [string, ...string[]];
export const WARNINGS: Record<string, { label: string; text: string }> = GAME.warnings;
const Variant = z.object({
  requires: z.array(Requirement).min(1), do: z.string(), text: z.string().default(''),
  // Steps of the main line that this way makes unnecessary.
  replaces: z.array(z.string()).default([]), note: z.string().optional(),
}).strict();
const Leg = z.object({
  id: z.string(), do: z.string(), text: z.string().default(''), at: z.string().regex(AT).optional(), aim: z.string().regex(AT).optional(),
  // The places this one step is about, when there are several (five tapes, six mole holes): entity ids, or "id#n" for
  // one of an entity's locations. Only these and the destination are highlighted on the map; other places the text
  // merely mentions stay small.
  marks: z.array(z.string().regex(AT)).default([]),
  earns: z.array(z.string()).default([]), towards: z.array(z.string()).default([]), save: z.string().optional(), load: z.string().optional(), quicksave: z.union([z.boolean(), z.string()]).optional(),
  note: z.string().optional(), unverified: z.string().optional(), sources: z.array(z.string()).default([]),
  status: Status.optional(),
  warn: z.array(z.enum(WARN_IDS)).optional(),
  requires: z.array(Requirement).optional(),
  variants: z.array(Variant).optional(),
}).strict();
// The game's save slots cannot be renamed, so a save is identified by its slot. Slots 1 to 3 hold a run's fixed saves in
// the order they are listed; slots 4 and 5 take turns for the throwaway saves before risky steps. `kind` is kept for old data.
export const FIXED_SLOTS = 3;
export const QUICK_SLOTS = [4, 5];
const Save = z.object({ id: z.string(), name: z.string(), kind: z.enum(['save', 'hard', 'checkpoint']).optional(), captures: z.string() }).strict();
const Run = z.object({
  id: z.string(), title: z.string(), scope: Scope, goal: z.string(), rules: z.array(z.string()).default([]),
  status: Status.default({}),
  loadout: z.object({
    start: z.string(), suit: z.string(), pistol: z.string(),
    gear: z.array(z.string()), smuggle: z.string().nullable(), inCase: z.string().optional(), notes: z.array(z.string()).default([]),
  }).strict(),
  saves: z.array(Save).default([]),
  legs: z.array(Leg),
  // The rule set the run follows (a name from data/game/rulesets.yaml, or "none"). Absent: the classics it earns decide.
  ruleset: z.string().optional(),
  requires: z.array(Requirement).optional(),
  // Escalation levels: each starts at step `from`; its `status` applies from that step on (before the step's own).
  levels: z.array(z.object({ level: z.number().int().min(1), from: z.string(), status: Status.optional() }).strict()).optional(),
}).strict();
// blocks: the guide is written to the block rules (data/README.md, Blocks), so Play may tell a player who has done part of it which steps to skip.
const Route = z.object({ intro: z.string(), rules: z.array(z.string()).default([]), blocks: z.boolean().default(false), runs: z.array(Run) }).strict();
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
export type ResolvedLeg = z.infer<typeof Leg> & { now: Record<string, CondVal>; level?: number; saveText?: string; quickSlot?: number; key: string; n: number; point?: Point; aimPoint?: Point; from?: Point; atId?: string; aimId?: string };
export type GuideMap = ReturnType<typeof loadMap>;

const wikiImages: Record<string, string> = exists('game/imported/wiki-images.json') ? readJson('game/imported/wiki-images.json') : {};
export const sources: Record<string, { label: string; url: string }> = read('game/sources.yaml');
// The player profile baked into the site: data/profiles/<PROFILE>.yaml (default valentin). It says what is done, the
// mastery per mission and the gear owned. The browser adds its own ticks on top (src/scripts/progress.ts).
export const PROFILE = process.env.PROFILE || 'valentin';
if (!exists(`profiles/${PROFILE}.yaml`)) throw new Error(`PROFILE=${PROFILE}: data/profiles/${PROFILE}.yaml does not exist`);
const profile = read(`profiles/${PROFILE}.yaml`);
const player = { asOf: String(profile.asOf), maps: profile.maps ?? {} };
// Everything the profile owns, flattened to a set of lower-case names (the `notOwned` and `mastery` lists excluded).
const flat = (v: unknown): string[] => (Array.isArray(v) ? v.flatMap(flat) : v && typeof v === 'object' ? Object.values(v).flatMap(flat) : typeof v === 'string' ? [v] : []);
const inventory = profile.inventory ?? null;
const owned = new Set(inventory ? flat({ ...inventory, notOwned: [], mastery: [] }).map((n) => n.replace(/ \?$/, '').toLowerCase()) : []);
/** True when the profile owns an item or disguise (by its name). */
export const ownsName = (name: string) => owned.has(name.toLowerCase());

// Missions ("units") by id, from data/locations/<location>/<mission>/mission.yaml. Locations are ordered by their
// `order`; inside a location the escalations come last and the rest is alphabetical by id, which puts the main mission first.
type UnitDef = { id: string; dir: string; mission: string; kind: 'story' | 'escalations' | 'extra'; wiki?: string; hitmaps: unknown;
  mastery: { level: number; ref: string }[];
  location: { id: string; name: string; region: string; game: string; order: number; hasMastery: boolean; xpPerLevel: number; maxLevel: number } };
let unitIndex: Map<string, UnitDef> | null = null;
const unitDefs = () => (unitIndex ??= allUnits() as Map<string, UnitDef>);
const unitDef = (id: string) => unitDefs().get(id) ?? (() => { throw new Error(`unknown mission ${id}`); })();
export function unitInfo(id: string) {
  const u = unitDef(id);
  return { game: u.location.game, kind: u.kind, location: u.location.id, hasMastery: u.location.hasMastery };
}
export function mapIds(): string[] {
  return [...unitDefs().values()]
    // A mission counts once all its files exist, so a half-written one does not break the build.
    .filter((u) => ['entities.yaml', 'challenges.yaml', 'guide.yaml', 'imported/hitmaps.json'].every((f) => exists(`${u.dir}/${f}`)))
    .sort((x, y) => x.location.order - y.location.order || +(x.kind === 'escalations') - +(y.kind === 'escalations') || x.id.localeCompare(y.id))
    .map((u) => u.id);
}

const cache = new Map<string, any>();
export function loadMap(id: string) {
  if (cache.has(id)) return cache.get(id) as never;
  const fail = (msg: string): never => { throw new Error(`[${id}] ${msg}`); };
  const def = unitDef(id);
  const meta = MapMeta.parse({ id, name: def.location.name, mission: def.mission, region: def.location.region, xpPerLevel: def.location.xpPerLevel,
    maxLevel: def.location.maxLevel, ...(def.wiki !== undefined ? { wiki: def.wiki } : {}), mastery: def.mastery });
  const dir = def.dir;
  const hm = readJson(`${dir}/imported/hitmaps.json`);
  // Pictures of people and disguises found by scripts/import-people-images.mjs: { entityId: file }.
  const peopleImages: Record<string, string> = exists(`${dir}/imported/people-images.json`) ? readJson(`${dir}/imported/people-images.json`) : {};

  const entities = new Map<string, Entity>();
  for (const e of hm.entities) entities.set(e.id, { locations: [], ...EntityIn.parse(e) } as Entity);
  const pins: [string, string][] = [];
  for (const raw of read(`${dir}/entities.yaml`)) {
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
  const challenges = z.array(ChallengeIn).parse(read(`${dir}/challenges.yaml`));
  for (const c of challenges) {
    if (c.reward && !entities.has(c.reward)) fail(`challenge ${c.id}: reward ${c.reward} does not exist`);
    entities.set(`challenge/${c.id}`, {
      id: `challenge/${c.id}`, type: 'challenge', name: c.name, kind: c.category, summary: c.summary,
      wiki: c.wiki ?? c.name, locations: [], challenge: c,
    });
  }
  // Every capability is an entity too, so guide text and loadouts can refer to "a lockpick" as [[gear/lockpick]].
  for (const [k, g] of Object.entries(GEAR)) {
    entities.set(`gear/${k}`, { id: `gear/${k}`, type: 'gear', name: g.label, locations: [],
      summary: `${g.text} Any of these does the job: ${Object.keys(g.items).join(', ')}.` } as Entity);
  }
  for (const e of entities.values()) {
    if (!TYPES[e.type]) fail(`entity ${e.id}: unknown type ${e.type}`);
    if (!e.image && e.wiki && wikiImages[e.wiki]) e.image = wikiImages[e.wiki];
    if (!e.image && peopleImages[e.id]) e.image = peopleImages[e.id];
  }
  for (const m of meta.mastery) if (!entities.has(m.ref)) fail(`mastery ${m.level}: ${m.ref} does not exist`);

  const route = Route.parse(read(`${dir}/guide.yaml`));
  const state: { masteryLevel: number; xpToNextLevel: number; done: string[]; progress?: Record<string, string> } =
    player.maps?.[id] ?? { masteryLevel: 1, xpToNextLevel: meta.xpPerLevel, done: [] };
  const cById = new Map(challenges.map((c) => [c.id, c]));
  // A requirement as the pages show it, with whether the baked-in profile meets it. `level`: the mastery that unlocks it.
  const reqView = (q: Req, where: string) => {
    const masteryOf = (ref: string) => meta.mastery.find((m) => m.ref === ref)?.level;
    if ('mastery' in q) return { kind: 'mastery', name: `Mastery ${q.mastery}`, level: q.mastery, met: state.masteryLevel >= q.mastery };
    if ('gear' in q) {
      const g = GEAR[q.gear] ?? fail(`${where}: unknown gear "${q.gear}" (data/game/gear.yaml)`);
      const known = new Set(Object.values(g.items).flat());
      for (const p of q.with ?? []) if (!known.has(p)) fail(`${where}: gear ${q.gear} has no item with the perk "${p}"`);
      // The items that do the job (all perks asked for), lower-case, so the browser can match its own gear list.
      const items = Object.entries(g.items).filter(([, perks]) => (q.with ?? []).every((p) => perks.includes(p))).map(([n]) => n);
      const have = items.find((n) => owned.has(n.toLowerCase()));
      return { kind: 'gear', id: `gear/${q.gear}`, name: q.with?.length ? `${g.label} (${q.with.join(', ')})` : g.label,
        items: items.map((n) => n.toLowerCase()), ...(have ? { have } : {}), met: !!have };
    }
    const id = 'item' in q ? q.item : 'start' in q ? q.start : q.disguise;
    const e = entities.get(id) ?? fail(`${where}: ${id} does not exist`);
    if ('item' in q) return { kind: 'item', id, name: e.name, met: owned.has(e.name.toLowerCase()) };
    const level = masteryOf(id);
    return { kind: 'start' in q ? 'start' : 'disguise', id, name: e.name, ...(level ? { level } : {}), met: !level || state.masteryLevel >= level };
  };
  for (const d of state.done) if (!cById.has(d)) fail(`profile ${PROFILE}: unknown challenge ${d}`);
  for (const d of Object.keys(state.progress ?? {})) if (!cById.has(d)) fail(`profile ${PROFILE}: unknown challenge ${d} in progress`);

  // Saves are entities too, so "load SUMMIT" links to a card that says where it was made and what loads it.
  // Saves and loads cut the runs into blocks (see prune.mjs); a load of a save nothing has made yet has no block to continue from.
  try { saveBlocks(route.runs); } catch (e) { fail((e as Error).message); }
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
      // Slots 1 to 3 are for saves the plan loads. A fallback that nothing loads is a quick save, unless a text sends the player back to it (kind: checkpoint).
      if (sv.kind !== 'checkpoint' && !route.runs.some((o) => o.legs.some((l) => l.load === sv.id))) fail(`${run.id}: save ${sv.id} is never loaded. Make it a quick save (quicksave on the step), or kind: checkpoint if a text tells the player to load it.`);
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
  // Loadout gear the profile does not own, per run (only when the profile does not check loadouts).
  const missingGear = new Map<string, string[]>();
  const legs = new Map<string, ResolvedLeg[]>();
  for (const run of route.runs) {
    {
      // A disguise that comes with the starting location is not something the player has to own.
      // The concealed-weapon slot takes a firearm. Fiber wire, poisons, tools and the like are gear and take a gear slot.
      { const pe = entities.get(run.loadout.pistol.match(/[a-z]+\/[a-z0-9-]+/)?.[0] ?? '');
        const cap = pe && Object.entries(GEAR).find(([k, g]) => !/pistol/.test(k) && Object.keys(g.items).some((n) => n.toLowerCase() === pe.name.toLowerCase()));
        if (cap) fail(`${run.id} loadout: ${pe!.name} is gear (${cap[1].label}) and cannot go in the concealed-weapon slot`); }
      const slots = [run.loadout.pistol, ...run.loadout.gear, run.loadout.smuggle ?? '', run.loadout.inCase ?? '', /^Start disguise/.test(run.loadout.suit) ? '' : run.loadout.suit];
      const lacks: string[] = [];
      for (const ref of slots.flatMap((v) => v.match(/[a-z]+\/[a-z0-9-]+/g) ?? [])) {
        const e = entities.get(ref) ?? fail(`${run.id} loadout: ${ref} does not exist`);
        // A capability in a slot is met by any item that provides it.
        if (e.type === 'gear') { if (!Object.keys(GEAR[ref.slice(5)].items).some((n) => owned.has(n.toLowerCase()))) { if (profile.checkLoadouts) fail(`${run.id} loadout: no ${e.name} in the inventory of profile ${PROFILE}`); lacks.push(e.id); } continue; }
        if (['item', 'disguise'].includes(e.type) && !owned.has(e.name.toLowerCase())) {
          if (profile.checkLoadouts) fail(`${run.id} loadout: "${e.name}" is not in the inventory of profile ${PROFILE}`);
          lacks.push(e.id);
        }
      }
      if (lacks.length) missingGear.set(run.id, [...new Set(lacks)]);
    }
    let prev: Point | undefined;
    let quick = 0;
    if (run.ruleset !== undefined && run.ruleset !== 'none' && !GAME.rulesets[run.ruleset]) fail(`${run.id}: unknown ruleset "${run.ruleset}" (one of ${Object.keys(GAME.rulesets).join(', ')}, or none)`);
    for (const q of run.requires ?? []) reqView(q, `${run.id} requires`);
    const levelAt = new Map((run.levels ?? []).map((L) => [L.from, L]));
    for (const L of run.levels ?? []) if (!run.legs.some((l) => l.id === L.from)) fail(`${run.id}: level ${L.level} starts at unknown step ${L.from}`);
    let level: number | undefined, levelStatus: Record<string, CondVal> = {};
    let now: Record<string, CondVal> = { ...run.status };
    const out: ResolvedLeg[] = [];
    // A leg that only makes a save is not a step of its own. It is folded into the next real step, which then
    // shows "save first" as a divider. The save still remembers where it was made.
    let pending: { id: string; text: string; at?: string; unverified?: string; note?: string; sources: string[] } | null = null;
    run.legs.forEach((raw) => {
      const where = `${run.id}/${raw.id}`;
      const L = levelAt.get(raw.id);
      if (L) { level = L.level; levelStatus = { ...levelStatus, ...(L.status ?? {}) }; }
      if (raw.save && !raw.earns.length && !raw.aim && !raw.load) {
        if (pending) fail(`${where}: two saves in a row with no step between them`);
        if (raw.status) fail(`${where}: put status on a real step, not on a save`);
        // The fold keeps the save, its text, its note, what is unknown about it and its sources. Anything else would vanish without a word.
        const lost = Object.entries(raw).filter(([k, v]) => !['id', 'text', 'at', 'save', 'earns', 'do', 'unverified', 'note', 'sources'].includes(k) && v != null && v !== false && !(Array.isArray(v) && !v.length)).map(([k]) => k);
        if (lost.length) fail(`${where}: a step that only makes a save is folded into the next step and would lose ${lost.join(', ')}; put the save on the step that acts`);
        pending = { id: raw.save, text: raw.text, at: raw.at, unverified: raw.unverified, note: raw.note, sources: raw.sources ?? [] };
        return;
      }
      let leg = raw;
      const fold = pending;
      pending = null;
      if (fold) {
        if (leg.save) fail(`${where}: already makes a save, cannot also take ${fold.id}`);
        leg = { ...leg, save: fold.id, unverified: [fold.unverified, leg.unverified].filter(Boolean).join(' ') || undefined, note: [fold.note, leg.note].filter(Boolean).join(' ') || undefined, sources: [...new Set([...fold.sources, ...leg.sources])] };
      }
      for (const c of leg.earns) if (!cById.has(c)) fail(`${where}: unknown challenge ${c}`);
      for (const c of leg.towards) { if (!cById.has(c)) fail(`${where}: towards names an unknown challenge ${c}`); if (leg.earns.includes(c)) fail(`${where}: ${c} is in both earns and towards; the step that finishes it only earns it`); }
      for (const src of leg.sources) if (!sources[src]) fail(`${where}: unknown source ${src}`);
      now = { ...now, ...levelStatus, ...(leg.status ?? {}) };
      levelStatus = {};
      for (const q of leg.requires ?? []) reqView(q, `${where} requires`);
      for (const v of leg.variants ?? []) {
        for (const q of v.requires) reqView(q, `${where} variant requires`);
        for (const x of v.replaces) if (!run.legs.some((l) => l.id === x)) fail(`${where}: variant replaces unknown step ${x}`);
      }
      const r: ResolvedLeg = { ...leg, now, key: `${run.id}-${leg.id}`, n: out.length + 1, saveText: fold?.text };
      if (level !== undefined) r.level = level;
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
    // Keep-alive lists: a line ends at the step named by its `until`.
    out.forEach((r, i) => {
      const a = r.now.alive;
      if (!Array.isArray(a)) return;
      for (const x of a) if (x.until && !out.some((o) => o.id === x.until)) fail(`${run.id}/${r.id}: keep alive until unknown step ${x.until}`);
      r.now = { ...r.now, alive: a.filter((x) => !x.until || out.findIndex((o) => o.id === x.until) > i) };
    });
    legs.set(run.id, out);
  }

  const result = {
    id, dir, meta, entities, challenges, route, legs, state, asOf: player.asOf, missingGear, reqView,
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
    const strict = !['item', 'object', 'intel', 'poi', 'shortcut', 'gear'].includes(e.type);
    for (const name of [e.name, ...(e.aliases ?? [])]) {
      if (name.length < 5 && e.type !== 'save') continue;
      const re = new RegExp(`(^|[^a-z0-9])${name.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^a-z0-9]|$)`);
      // Save names are all-caps words like PHOTO, so they only count when written in capitals.
      if (e.type === 'save' ? new RegExp(`(^|[^A-Za-z0-9])${name}([^A-Za-z0-9]|$)`).test(raw) : re.test(plain)) hits.push({ id: e.id, name, strict });
    }
  }
  return hits;
}

/** The guide texts inside a condition value ("ok", "no" and "none" carry none). */
export function condTexts(v: CondVal): string[] {
  if (typeof v === 'string') return ['ok', 'no', 'none'].includes(v) ? [] : [v];
  if (Array.isArray(v)) return v.map((x) => x.who);
  return v.say ? [v.say] : [];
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
    const status = (st: Record<string, CondVal> | undefined, where: string) => {
      for (const [k, v] of Object.entries(st ?? {})) for (const t of condTexts(v)) out.push({ where: `${where}status ${k}`, text: t });
    };
    status(run.status, `${run.id}/`);
    for (const L of run.levels ?? []) status(L.status, `${run.id}/level ${L.level} `);
    for (const s of run.legs) status(s.status, `${run.id}/${s.id}/`);
    for (const s of run.legs) (s.variants ?? []).forEach((v, i) => {
      for (const k of ['do', 'text', 'note'] as const) if (v[k]) out.push({ where: `${run.id}/${s.id}/variant ${i + 1} ${k}`, text: v[k]! });
    });
    for (const s of run.legs) for (const k of ['text', 'note', 'unverified'] as const) {
      if (s[k]) out.push({ where: `${run.id}/${s.id}/${k}`, text: s[k]! });
    }
  }
  return out;
}
/** Every entity a leg touches: its destination, its aim, the saves it makes or loads, and the refs in its text. */
export function legRefs(leg: ResolvedLeg) {
  return [...new Set([leg.atId, leg.aimId, ...leg.marks.map((k) => k.split('#')[0]), leg.save && `save/${leg.save}`, leg.load && `save/${leg.load}`,
    ...refsIn([leg.text, leg.note, leg.unverified, ...(leg.variants ?? []).flatMap((v) => [v.do, v.text, v.note])].join(' '))].filter(Boolean) as string[])];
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

// Chains (data/game/chains.yaml): everything played over more than one mission, each stop resolved to a run. A wrong unit,
// run or challenge id fails the build; a unit that is not in the data set is skipped.
const ChainIn = z.object({
  id: z.string(), name: z.string(), text: z.string(), reward: z.string().optional(), kind: z.enum(['ordered', 'tally']).default('ordered'),
  stops: z.array(z.object({ map: z.string(), challenge: z.string().optional(), run: z.string().optional() }).strict()).optional(),
  collect: z.object({ challenge: z.string().optional(), escalations: z.string().optional() }).strict().optional(),
  tiers: z.array(z.object({ at: z.number().int().min(1), reward: z.string().optional() }).strict()).optional(),
}).strict();
export function loadChains() {
  const raw = read('game/chains.yaml');
  const all = mapIds(), have = new Set(all);
  const stop = (unit: string, w: { challenge?: string; run?: string }, where: string) => {
    const m = loadMap(unit);
    const run = w.run ? m.route.runs.find((r) => r.id === w.run) : m.route.runs.find((r) => r.legs.some((l) => l.earns.includes(w.challenge!)));
    const ch = w.challenge ? m.challenges.find((x) => x.id === w.challenge) ?? null : null;
    // A tally also counts a mission whose challenge is done although no run of the guide pays it (done before the guide).
    if (!run && ch && m.state.done.includes(ch.id)) return {
      unit: m.id, place: m.meta.name, mission: m.meta.mission, run: null, runNo: null, runTitle: 'Done before this guide', steps: 0, step: null,
      challenge: ch.id, challengeName: ch.name, xp: ch.xp ?? 0, need: [ch.id], baseline: [ch.id], runHref: null, stepHref: null,
    };
    // A stop that only names the mission: its first run, done as soon as anything of the mission is ticked.
    if (!w.run && !w.challenge) { const r0 = m.route.runs[0]; return {
      unit: m.id, place: m.meta.name, mission: m.meta.mission, run: r0.id, runNo: 1, runTitle: r0.title, steps: m.legs.get(r0.id)!.length, step: null,
      challenge: null, challengeName: null, xp: 0, need: [], played: true, baseline: m.state.done.slice(0, 1), runHref: url(`${m.id}/#/all/${r0.id}/briefing/goal`), stepHref: null,
    }; }
    if (!run) throw new Error(`chains.yaml: ${where}: nothing in ${unit} matches ${w.run ?? w.challenge}`);
    const legs = m.legs.get(run.id)!, leg = w.challenge ? legs.find((l) => l.earns.includes(w.challenge!))! : legs[0];
    // What has to be ticked for the stop to count: its challenge, or everything its run earns.
    const need = ch ? [ch.id] : [...new Set(legs.flatMap((l) => l.earns))];
    return {
      unit: m.id, place: m.meta.name, mission: m.meta.mission, run: run.id, runNo: m.route.runs.indexOf(run) + 1, runTitle: run.title,
      steps: legs.length, step: ch ? leg.n : null, challenge: ch?.id ?? null, challengeName: ch?.name ?? null, xp: ch?.xp ?? 0,
      need, baseline: need.filter((c) => m.state.done.includes(c)),
      runHref: url(`${m.id}/#/all/${run.id}/briefing/goal`), stepHref: ch ? legUrl(m.id, run.id, leg.id) : null,
    };
  };
  return z.array(ChainIn).parse(raw.chains).map((c) => {
    let stops: any[];
    if (c.kind === 'tally') {
      if (!c.collect || !c.tiers?.length) throw new Error(`chains.yaml: ${c.name}: a tally needs collect and tiers`);
      // A unit that does not load is left to its own pages to report; the tally just does not count it.
      const ok = all.filter((u) => { try { loadMap(u); return true; } catch { return false; } });
      const id = c.collect.challenge;
      if (id) stops = ok.filter((u) => { const m = loadMap(u); return m.route.runs.some((r) => r.legs.some((l) => l.earns.includes(id))) || (m.challenges.some((x) => x.id === id) && m.state.done.includes(id)); }).map((u) => stop(u, { challenge: id }, c.name));
      else stops = ok.filter((u) => unitInfo(u).kind === 'escalations' && unitInfo(u).game === c.collect!.escalations).flatMap((u) => loadMap(u).route.runs.map((r) => stop(u, { run: r.id }, c.name)));
    } else {
      stops = (c.stops ?? []).filter((w) => have.has(w.map)).map((w, i) => stop(w.map, w, `${c.name}, stop ${i + 1}`));
    }
    return { id: c.id, name: c.name, text: c.text, reward: c.reward ?? null, kind: c.kind, tiers: c.tiers ?? [], stops };
  }).filter((c) => c.stops.length > 1);
}

// Steam achievements still locked, each resolved to the steps that pay it. A wrong unit, run or challenge id fails the build.
const AchievementIn = z.object({
  name: z.string(), text: z.string(), state: z.enum(['plan', 'doubt', 'blocked', 'manual']), note: z.string().optional(),
  where: z.array(z.object({ map: z.string(), challenge: z.string().optional(), run: z.string().optional() }).strict()),
}).strict();
export function loadAchievements() {
  const raw = read('game/achievements.yaml');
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
