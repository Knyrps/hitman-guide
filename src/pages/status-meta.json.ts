// Static facts the status export needs: challenge names and XP, the baseline from player.yaml, and step titles.
import { mapIds, loadMap } from '../lib/data';
export const GET = () => new Response(JSON.stringify(Object.fromEntries(mapIds().map((id) => {
  const m = loadMap(id);
  return [id, {
    name: m.meta.name, asOf: m.asOf, masteryLevel: m.state.masteryLevel, maxLevel: m.meta.maxLevel, xpNeeded: m.xpNeeded,
    baseline: m.state.done,
    challenges: Object.fromEntries(m.challenges.map((c) => [c.id, { name: c.name, category: c.category, xp: c.xp ?? 0, reward: c.reward ? m.entities.get(c.reward)!.name : null }])),
    runs: m.route.runs.map((r) => ({ id: r.id, title: r.title, scope: r.scope, steps: m.legs.get(r.id)!.map((l) => ({ id: l.id, title: l.do, earns: l.earns })) })),
  }];
}))));
