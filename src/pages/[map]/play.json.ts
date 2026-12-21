import { mapIds, loadMap } from '../../lib/data';
import { playData } from '../../lib/views';
export const getStaticPaths = () => mapIds().map((map) => ({ params: { map } }));
export const GET = ({ params }: { params: { map: string } }) => new Response(JSON.stringify(playData(loadMap(params.map))));
