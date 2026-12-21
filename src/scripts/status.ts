// "Export status": everything this browser knows about your progress, as JSON you can paste back to Claude.
// "Import" restores it on another browser or after clearing site data. The export keeps every field of earlier versions
// and adds `profile`, the whole stored document (src/scripts/progress.ts). Import accepts that, a bare profile document,
// and the export of earlier versions (raw.done and raw.play per map, scope).
import { store, normalise, type ProfileDoc } from './progress.ts';
type Meta = Record<string, {
  name: string; asOf: string; masteryLevel: number; maxLevel: number; xpNeeded: number; baseline: string[];
  challenges: Record<string, { name: string; category: string; xp: number; reward: string | null }>;
  runs: { id: string; title: string; scope: string; steps: { id: string; title: string; earns: string[] }[] }[];
}>;
export function buildStatus(meta: Meta) {
  const maps: Record<string, unknown> = {};
  for (const [id, m] of Object.entries(meta)) {
    const done = [...store.done(id, m.baseline)];
    const play = store.play(id);
    const run = m.runs.find((r) => r.id === play?.run);
    const since = done.filter((c) => !m.baseline.includes(c) && m.challenges[c]);
    const unticked = m.baseline.filter((c) => !done.includes(c));
    const xp = since.reduce((a, c) => a + m.challenges[c].xp, 0);
    const name = (c: string) => ({ id: c, name: m.challenges[c].name, xp: m.challenges[c].xp, ...(m.challenges[c].reward ? { unlocks: m.challenges[c].reward } : {}) });
    maps[id] = {
      name: m.name,
      baseline: { asOf: m.asOf, masteryLevel: m.masteryLevel, xpNeededForMax: m.xpNeeded },
      position: run && play ? { phase: play.phase, run: run.title, step: play.phase === 'play' ? `${play.leg + 1}/${run.steps.length}: ${run.steps[play.leg]?.title}` : null } : null,
      completedSinceBaseline: since.map(name),
      challengeXpEarnedSinceBaseline: xp,
      xpStillNeededForMax: Math.max(0, m.xpNeeded - xp),
      itemsUnlockedSinceBaseline: since.filter((c) => m.challenges[c].reward).map((c) => m.challenges[c].reward),
      stillOpen: Object.keys(m.challenges).filter((c) => !done.includes(c)).map(name),
      ...(unticked.length ? { untickedFromBaseline: unticked } : {}),
      raw: { done, play },
    };
  }
  return { app: 'hitman-guide', exportedAt: new Date().toISOString(), page: location.pathname + location.search + location.hash, scope: store.scope(), maps, profile: store.doc() };
}
/** Restores an export pasted into the dialog. Throws with a readable message on anything else. */
export function importStatus(text: string) {
  const j = JSON.parse(text);
  if (j && j.v !== undefined && j.units) { store.replace(normalise(j)); return; }
  if (j?.app !== 'hitman-guide' || !j.maps) throw new Error('not a status export');
  if (j.profile) { store.replace(normalise(j.profile)); return; }
  // Export of an earlier version: per map the stored ticks and the position, plus the scope.
  const d: ProfileDoc = JSON.parse(JSON.stringify(store.doc()));
  for (const [id, m] of Object.entries<any>(j.maps)) {
    if (Array.isArray(m.raw?.done)) (d.units[id] ??= {}).done = m.raw.done;
    if (m.raw?.play) (d.units[id] ??= {}).play = m.raw.play;
  }
  if (j.scope) d.scope = j.scope;
  store.replace(d);
}
