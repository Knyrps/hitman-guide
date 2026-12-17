import { mapIds, loadMap, card } from '../../lib/data';
export const getStaticPaths = () => mapIds().map((map) => ({ params: { map } }));
export const GET = ({ params }: { params: { map: string } }) => {
  const m = loadMap(params.map);
  return new Response(JSON.stringify(Object.fromEntries([...m.entities.values()].map((e) => [e.id, card(m, e)]))));
};
