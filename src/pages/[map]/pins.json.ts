import { mapIds, loadMap, url, TYPES } from '../../lib/data';
export const getStaticPaths = () => mapIds().map((map) => ({ params: { map } }));
export const GET = ({ params }: { params: { map: string } }) => {
  const m = loadMap(params.map);
  return new Response(JSON.stringify({
    floors: m.floors, startFloor: m.startFloor, bounds: m.bounds,
    tiles: m.floors.map((f) => url(`maps/${m.id}/${f}.${m.tileType}`)), types: TYPES,
    entities: [...m.entities.values()].filter((e) => e.locations.length).map((e) => ({
      id: e.id, name: e.name, type: e.type,
      locs: e.locations.map((l) => [l.floor, l.x, l.y, [l.action, ...(l.notes ?? [])].filter(Boolean).join(' · ')]),
    })),
  }));
};
