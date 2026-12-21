import { homeData } from '../lib/views';
export const GET = () => new Response(JSON.stringify(homeData()));
