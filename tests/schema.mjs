// Loader test for the optional schema features (data/README.md), on a small data directory written to a temporary
// folder: what a valid mission resolves to, and that each kind of mistake fails with a clear message.
//   node tests/schema.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'hg-schema-'));
fs.cpSync('data/game', path.join(root, 'game'), { recursive: true });
const w = (f, text) => { fs.mkdirSync(path.dirname(path.join(root, f)), { recursive: true }); fs.writeFileSync(path.join(root, f), text); };
w('profiles/test.yaml', 'name: Test\nasOf: 2026-12-21\ncheckLoadouts: false\ninventory: { tools: [Lockpick] }\nmaps: {}\n');
w('locations/testland/location.yaml', 'name: Testland\nregion: Nowhere\ngame: HITMAN\norder: 1\nhasMastery: true\nxpPerLevel: 1000\nmaxLevel: 20\n');
const hitmaps = JSON.stringify({ source: 'x', floors: [0], startFloor: 0, tileType: 'png', bounds: [[0, 0], [1, 1]], center: [0, 0], pins: [],
  entities: [{ id: 'area/hall', type: 'area', name: 'Great Hall', locations: [{ floor: 0, x: 0, y: 0 }] }] });
const entities = `- { id: target/boss, type: target, name: Mister Boss }
- { id: npc/guard, type: npc, name: Night Guard }
- { id: item/lockpick, type: item, name: Lockpick }
- { id: item/key, type: item, name: Door Key }
- { id: start/roof, type: start, name: Roof Start }
`;
const challenges = '- { id: kill-boss, name: Kill the Boss, category: Assassination, xp: 1000, summary: Kill him. }\n';
const loadout = 'loadout: { start: start/roof, suit: Any suit, pistol: Empty, gear: [item/lockpick], smuggle: null }';
function mission(id, run) {
  w(`locations/testland/${id}/mission.yaml`, `id: ${id}\nmission: Test ${id}\nkind: extra\nhitmaps: null\nmastery:\n  - { level: 5, ref: start/roof }\n`);
  w(`locations/testland/${id}/entities.yaml`, entities);
  w(`locations/testland/${id}/challenges.yaml`, challenges);
  w(`locations/testland/${id}/imported/hitmaps.json`, hitmaps);
  w(`locations/testland/${id}/guide.yaml`, `intro: Test.\nruns:\n${run}`);
}
const good = `  - id: run-1
    title: "Run 1: test"
    scope: m20
    goal: Test.
    ruleset: Silent Assassin
    requires: [{ start: start/roof }, { mastery: 3 }]
    status: { kills: "no", weapon: { is: allowed, say: "anything" }, alive: [{ who: "[[npc/guard]]", until: kill }, { who: "[[target/boss]]" }] }
    levels: [{ level: 1, from: key }, { level: 2, from: kill, status: { seen: { is: forbidden } } }]
    ${loadout}
    legs:
      - id: key
        do: Fetch the key
        text: "Take the [[item/key]]."
        warn: [hostile-area, noise]
        variants: [{ requires: [{ item: item/lockpick }], do: Pick the lock, text: "Use the [[item/lockpick]].", replaces: [door] }]
      - { id: door, do: Open the door, text: "With the [[item/key]], or pick it with a [[gear/lockpick]].", requires: [{ gear: lockpick }, { gear: sniper-rifle, with: [piercing] }] }
      - { id: kill, do: Kill him, earns: [kill-boss], requires: [{ item: item/key }], status: { kills: none } }
`;
mission('good', good);
const bad = {
  'bad-ruleset': good.replace('ruleset: Silent Assassin', 'ruleset: Silent Asassin'),
  'bad-warn': good.replace('warn: [hostile-area, noise]', 'warn: [hostile]'),
  'bad-replaces': good.replace('replaces: [door]', 'replaces: [nowhere]'),
  'bad-until': good.replace('until: kill', 'until: never'),
  'bad-require': good.replace('{ item: item/lockpick }', '{ item: item/crowbar }'),
  'bad-level': good.replace('from: kill,', 'from: later,'),
  'bad-state': good.replace('is: allowed', 'is: maybe'),
  'bad-towards': good.replace('earns: [kill-boss]', 'earns: [kill-boss], towards: [no-such]'),
  'bad-gear': good.replace('{ gear: lockpick }', '{ gear: skeleton-key }'),
  'bad-perk': good.replace('with: [piercing]', 'with: [homing]'),
};
for (const [id, run] of Object.entries(bad)) mission(id, run);

process.env.DATA_DIR = root;
process.env.PROFILE = 'test';
const { loadMap } = await import('../src/lib/data.ts');
const { playData } = await import('../src/lib/views.ts');
let fails = 0;
const check = (name, ok, detail = '') => { if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  ${detail}` : ''}`); };

const P = playData(loadMap('good'));
const r = P.runs[0], [key, door, kill] = r.legs;
const st = (l, k) => l.status.find((s) => s.key === k);
check('ruleset passed on', r.ruleset === 'Silent Assassin', r.ruleset);
check('run needs: mastery start and mastery level, unmet at mastery 1', r.needs.length === 2 && r.needs.every((q) => !q.met) && r.needs[0].level === 5, JSON.stringify(r.needs));
check('explicit condition state', st(key, 'weapon')?.is === 'ok' && /anything/.test(st(key, 'weapon').html));
check('keep alive: both lines before the until step', (st(key, 'alive')?.html.match(/ref-/g) ?? []).length === 2);
check('keep alive: the line ends at its step', !/Night Guard/.test(st(kill, 'alive')?.html ?? '') && /Mister Boss/.test(st(kill, 'alive')?.html ?? ''));
check('levels: numbers', key.level === 1 && door.level === 1 && kill.level === 2, [key.level, door.level, kill.level].join(','));
check('levels: own conditions from the first step', st(kill, 'seen')?.is === 'no' && !st(door, 'seen'));
check('a step ends a condition with none', !st(kill, 'kills') && !!st(door, 'kills'));
check('warnings with label and text', key.warn?.map((x) => x.label).join() === 'Hostile area,Noise' && !!key.warn[0].text);
check('variant: met by owned gear, replaces as step key', key.variants?.[0].requires[0].met === true && key.variants[0].replaces[0] === 'run-1-door');
check('step requirement: not owned', kill.requires?.[0].met === false && kill.requires[0].name === 'Door Key');
check('gear by capability: met by any item that does the job, and it names that item', door.requires?.[0].met === true && door.requires[0].have === 'Lockpick' && door.requires[0].kind === 'gear');
check('gear with a perk: only the items that have it, unmet here', door.requires?.[1].met === false && door.requires[1].items.includes('jaeger 7 lancer') && !door.requires[1].items.includes('sieger 300 ghost'));
check('nothing extra on a plain step', !('warn' in kill) && !('variants' in door));
for (const id of Object.keys(bad)) {
  let msg = '';
  try { loadMap(id); } catch (e) { msg = e.message; }
  check(`fails: ${id}`, !!msg, msg.split('\n')[0].slice(0, 140));
}
fs.rmSync(root, { recursive: true, force: true });
console.log(fails ? `${fails} failed` : 'all passed');
process.exit(fails ? 1 : 0);
