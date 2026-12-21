import { mapIds, loadMap } from '../../lib/data';
import { pagesData } from '../../lib/views';
export const getStaticPaths = () => mapIds().map((map) => ({ params: { map } }));
export const GET = ({ params }: { params: { map: string } }) => new Response(JSON.stringify(pagesData(loadMap(params.map))));
