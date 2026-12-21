// Everything this browser remembers, as ONE versioned document in localStorage under `hg:profile`:
//   { v: 1, units: { <unit>: { done: [challenge ids], play: PlayState } }, scope, prefs: { <name>: value },
//     last: { unit, at }, lastTick: { u, at }, owned: [item names or entity ids], mastery: { <unit>: level } }
// `done` holds the ticks made here; what the built-in profile (data/profiles/, PROFILE at build time) says is done is
// merged on read, so a newer profile on the site is never hidden by an older list in this browser. `owned` and `mastery`
// are overrides on top of the built-in profile (they decide which variants of a step are shown).
// The first load migrates the keys of earlier versions (hg:<unit>:done, hg:<unit>:play, hg:scope, hg:last, hg:lastAt,
// hg:lastTick, hitman-guide:kinds/sort/hidedone, hg:home:fold/sel/seen, hg:ch:show). Those keys are left in place.
export type PlayState = { phase: 'overview' | 'brief' | 'play' | 'debrief' | 'finished'; run: string | null; leg: number; page: number; mid?: boolean };
export type ProfileDoc = {
  v: 1; units: Record<string, { done?: string[]; play?: PlayState }>; scope?: string; prefs: Record<string, unknown>;
  last?: { unit: string; at: number }; lastTick?: { u: string; at: number }; owned: string[]; mastery: Record<string, number>;
};
export const KEY = 'hg:profile';
export const VERSION = 1;

const json = <T>(raw: string | null, d: T): T => { try { return (JSON.parse(raw ?? 'null') as T) ?? d; } catch { return d; } };
const empty = (): ProfileDoc => ({ v: VERSION, units: {}, prefs: {}, owned: [], mastery: {} });

/** The document built from the keys of earlier versions (nothing is removed). */
export function migrate(ls: Storage = localStorage): ProfileDoc {
  const doc = empty();
  for (let i = 0; i < ls.length; i++) {
    const k = ls.key(i)!;
    const m = k.match(/^hg:(.+):(done|play)$/);
    if (!m || m[1] === 'home' || m[1] === 'ch') continue;
    const v = json<unknown>(ls.getItem(k), null);
    if (m[2] === 'done' && Array.isArray(v)) (doc.units[m[1]] ??= {}).done = v as string[];
    if (m[2] === 'play' && v && typeof v === 'object') (doc.units[m[1]] ??= {}).play = v as PlayState;
  }
  const scope = ls.getItem('hg:scope'); if (scope) doc.scope = scope;
  const last = ls.getItem('hg:last'); if (last) doc.last = { unit: last, at: +(ls.getItem('hg:lastAt') ?? 0) || 0 };
  const tick = json<ProfileDoc['lastTick'] | null>(ls.getItem('hg:lastTick'), null); if (tick) doc.lastTick = tick;
  const kinds = json<unknown>(ls.getItem('hitman-guide:kinds'), null); if (kinds) doc.prefs.kinds = kinds;
  let sort = ls.getItem('hitman-guide:sort'); if (sort?.startsWith('"')) sort = json(sort, null); if (sort) doc.prefs.sort = sort;
  if (ls.getItem('hitman-guide:hidedone')) doc.prefs.hidedone = true;
  for (const [k, p] of [['hg:home:fold', 'fold'], ['hg:home:sel', 'sel'], ['hg:home:seen', 'seen']]) {
    const v = json<unknown>(ls.getItem(k), null); if (v != null) doc.prefs[p] = v;
  }
  const show = ls.getItem('hg:ch:show'); if (show) doc.prefs.chShow = show;
  return doc;
}

/** Normalises a parsed document (unknown fields are kept). Throws on anything that is not one. */
export function normalise(d: any): ProfileDoc {
  if (!d || typeof d !== 'object' || d.v !== VERSION || typeof d.units !== 'object') throw new Error('not a profile document');
  return { ...empty(), ...d, prefs: d.prefs ?? {}, owned: d.owned ?? [], mastery: d.mastery ?? {} };
}

let cache: ProfileDoc | null = null;
function doc(): ProfileDoc {
  if (cache) return cache;
  const raw = localStorage.getItem(KEY);
  if (raw) { try { return (cache = normalise(JSON.parse(raw))); } catch { /* a broken document is rebuilt below */ } }
  cache = migrate();
  try { localStorage.setItem(KEY, JSON.stringify(cache)); } catch { /* storage full or blocked: keep it in memory */ }
  return cache;
}
function save(changed?: string) {
  try { localStorage.setItem(KEY, JSON.stringify(cache)); } catch { /* see above */ }
  if (changed) window.dispatchEvent(new CustomEvent('hg:ticks', { detail: changed }));
}

export const store = {
  doc,
  /** Forgets the copy in memory, so the next read takes the stored document again (tests, other tabs). */
  reload() { cache = null; },
  /** Replaces the whole document (import). Every unit counts as changed. */
  replace(d: ProfileDoc) { cache = normalise(d); save(); for (const u of Object.keys(cache.units)) window.dispatchEvent(new CustomEvent('hg:ticks', { detail: u })); },
  /** The ticks stored in this browser only. */
  ticks(unit: string) { return [...(doc().units[unit]?.done ?? [])]; },
  /** Done = stored ticks plus the profile baseline. */
  done(unit: string, baseline: string[] = []) { return new Set<string>([...(doc().units[unit]?.done ?? []), ...baseline]); },
  setDone(unit: string, set: Iterable<string>) {
    const d = doc(); (d.units[unit] ??= {}).done = [...set]; d.lastTick = { u: unit, at: Date.now() };
    save(unit);
  },
  play(unit: string) { return doc().units[unit]?.play ?? null; },
  setPlay(unit: string, st: PlayState) { const d = doc(); (d.units[unit] ??= {}).play = st; d.last = { unit, at: Date.now() }; save(); },
  scope() { return doc().scope || 'm20'; },
  setScope(s: string) { doc().scope = s; save(); },
  last() { return doc().last?.unit ?? null; },
  lastAt() { return doc().last?.at ?? 0; },
  lastTick() { return doc().lastTick ?? null; },
  pref<T>(name: string, d: T): T { return (doc().prefs[name] as T) ?? d; },
  setPref(name: string, v: unknown) { doc().prefs[name] = v; save(); },
  /** Gear owned on top of the built-in profile (lower-case names or entity ids). */
  owned() { return new Set(doc().owned.map((x) => x.toLowerCase())); },
  /** Mastery level set in this browser for a unit, or null. */
  mastery(unit: string) { return doc().mastery[unit] ?? null; },
};

// Changes made in another tab: reload the document and tell every page that ticks may have changed.
window.addEventListener('storage', (e) => {
  if (e.key !== KEY) return;
  const before = cache; cache = null;
  const now = doc();
  for (const u of new Set([...Object.keys(before?.units ?? {}), ...Object.keys(now.units)])) {
    if (JSON.stringify(before?.units[u]?.done ?? []) !== JSON.stringify(now.units[u]?.done ?? [])) window.dispatchEvent(new CustomEvent('hg:ticks', { detail: u }));
  }
});
