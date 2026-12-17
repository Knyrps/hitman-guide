import { mapIds, loadMap, url, TYPES, refsIn, render } from '../../lib/data';
import fs from 'node:fs';
export const getStaticPaths = () => mapIds().map((map) => ({ params: { map } }));

// HITMAPS pins that are not glossary entities but help with moving around.
const EXTRAS: Record<string, string[]> = {
  Cameras: ['Camera', 'Destroy Evidence'], 'Hiding spots': ['Hiding Spot'], 'Locked doors': ['Locked Door'],
  'Stairs and ladders': ['Stairwell', 'Ways Up/Down'], Passages: ['Passage'], 'Blend-in spots': ['Blend In'],
};

export const GET = ({ params }: { params: { map: string } }) => {
  const m = loadMap(params.map);
  const hm = JSON.parse(fs.readFileSync(`src/data/${m.id}/hitmaps.json`, 'utf8'));
  const pinned = (id: string) => (m.entities.get(id)?.locations.length ?? 0) > 0;
  const uniq = (a: string[]) => [...new Set(a)];
  return new Response(JSON.stringify({
    floors: m.floors, startFloor: m.startFloor, bounds: m.bounds,
    tiles: m.floors.map((f) => url(`maps/${m.id}/${f}.${m.tileType}`)), types: TYPES,
    entities: [...m.entities.values()].filter((e) => e.locations.length).map((e) => ({
      id: e.id, name: e.name, type: e.type,
      locs: e.locations.map((l) => [l.floor, l.x, l.y, [l.action, ...(l.notes ?? [])].filter(Boolean).join(' · ')]),
    })),
    extras: Object.fromEntries(Object.entries(EXTRAS).map(([label, groups]) => [label,
      hm.pins.filter((p: any) => groups.includes(p.group)).map((p: any) => [p.floor, p.x, p.y, [p.name, p.action].filter(Boolean).join(' · ') || p.group])])),
    runs: m.route.runs.map((run) => ({
      id: run.id, title: run.title, scope: run.scope,
      refs: uniq([run.loadout.start, ...refsIn([run.intro, run.loadout.smuggle].join(' '))]).filter(pinned),
      steps: run.steps.map((s) => ({
        id: s.id, title: s.title, earns: s.earns, html: render(m, s.text),
        refs: uniq(refsIn([s.text, s.note, s.unverified].join(' '))).filter(pinned),
      })),
    })),
  }));
};
