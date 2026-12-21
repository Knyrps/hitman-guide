// The chains with every stop resolved (data/game/chains.yaml); the Chains page adds the browser's ticks on top.
import { loadChains } from '../lib/data';
export const GET = () => new Response(JSON.stringify(loadChains()), { headers: { 'Content-Type': 'application/json' } });
