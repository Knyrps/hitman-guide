import { mapIds, loadMap, url, TYPES, legRefs, render, STATUS_KEYS } from '../../lib/data';
import { iconFile } from '../../lib/icons';
import fs from 'node:fs';
export const getStaticPaths = () => mapIds().map((map) => ({ params: { map } }));

// HITMAPS pins that are not glossary entities but help with moving around.
const EXTRAS: Record<string, string[]> = {
  'Hiding spots': ['Hiding Spot'], 'Locked doors': ['Locked Door'],
  'Stairs and ladders': ['Stairwell', 'Ways Up/Down'], Passages: ['Passage'], 'Blend-in spots': ['Blend In'],
};

export const GET = ({ params }: { params: { map: string } }) => {
  const m = loadMap(params.map);
  const hm = JSON.parse(fs.readFileSync(`src/data/${m.id}/hitmaps.json`, 'utf8'));
  const route = m.route;
  const pinned = (id: string) => (m.entities.get(id)?.locations.length ?? 0) > 0;
  const ico = (f: string | null | undefined) => (f ? url(`img/icons/${f}.webp`) : null);
  return new Response(JSON.stringify({
    floors: m.floors, startFloor: m.startFloor, bounds: m.bounds,
    tiles: m.floors.map((f) => url(`maps/${m.id}/${f}.${m.tileType}`)), types: TYPES,
    entities: [...m.entities.values()].filter((e) => e.locations.length).map((e) => ({
      id: e.id, name: e.name, type: e.type, icon: ico(iconFile(e)),
      locs: e.locations.map((l) => [l.floor, l.x, l.y, [l.action, ...(l.notes ?? [])].filter(Boolean).join(' · ')]),
    })),
    extras: Object.fromEntries(Object.entries(EXTRAS).map(([label, groups]) => [label,
      hm.pins.filter((p: any) => groups.includes(p.group)).map((p: any) => [p.floor, p.x, p.y, [p.name, p.action].filter(Boolean).join(' · ') || p.group, ico(p.icon && `hitmaps/${p.icon}`)])])),
    runs: route.runs.map((run) => ({
      id: run.id, title: run.title, scope: run.scope,
      saves: run.saves.map((sv) => ({ id: sv.id, slot: m.entities.get(`save/${sv.id}`)!.save!.slot, label: sv.name,
        // Index of the last step of this run that loads the save; -1 if nothing here does (safety net, or used by another run).
        lastLoad: route.runs.some((o) => o !== run && o.legs.some((l) => l.load === sv.id)) ? -1 : Math.max(-1, ...m.legs.get(run.id)!.map((l, i) => (l.load === sv.id ? i : -1))),
        captures: sv.captures.replace(/\[\[[^\]|]*\|?([^\]]*)\]\]/g, (_, l) => l || 'it') })),
      refs: [run.loadout.start].filter(pinned),
      legs: m.legs.get(run.id)!.map((l) => ({
        key: l.key, n: l.n, do: l.do, earns: l.earns, point: l.point ?? null, from: l.from ?? null, aim: l.aimPoint ?? null,
        at: l.atId ?? null, aimAt: l.aimId ?? null, load: l.load ?? null, save: l.save ?? null, quickSlot: l.quickSlot ?? null,
        loadName: l.load ? m.entities.get(`save/${l.load}`)!.name : null, saveName: l.save ? m.entities.get(`save/${l.save}`)!.name : null,
        status: STATUS_KEYS.filter((k) => l.now[k] && l.now[k] !== 'none').map((k) => ({ key: k, state: l.now[k] === 'ok' || l.now[k] === 'no' ? l.now[k] : 'must', html: l.now[k] === 'ok' || l.now[k] === 'no' ? '' : render(m, l.now[k]) })),
        refs: legRefs(l).filter(pinned), marks: l.marks,
      })),
    })),
  }));
};
