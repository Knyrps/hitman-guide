import { journeyData } from '../lib/views';
export const GET = () => new Response(JSON.stringify(journeyData()));
