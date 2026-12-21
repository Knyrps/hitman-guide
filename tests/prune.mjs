// Demo cases for src/lib/prune.mjs: which steps are left for a player who has already done some challenges.
// Run: node tests/prune.mjs          (prints every case and checks it)
//      node tests/prune.mjs -q       (checks only)
import { prune } from '../src/lib/prune.mjs';

const quiet = process.argv.includes('-q');
let bad = 0;

// Short notation for a run. One string per step: "id", then any of
//   +c1,c2  pays these challenges      ~c1  counts towards c1 without finishing it
//   >S      save S before this step    <S   load S at the start of this step
const run = (id, ...steps) => ({
  id,
  legs: steps.map((t) => {
    const [name, ...marks] = t.split(' ');
    const leg = { id: name };
    for (const m of marks) {
      if (m[0] === '+') leg.earns = m.slice(1).split(',');
      if (m[0] === '~') leg.towards = m.slice(1).split(',');
      if (m[0] === '>') leg.save = m.slice(1);
      if (m[0] === '<') leg.load = m.slice(1);
    }
    return leg;
  }),
});

function demo(title, runs, opts, expect, note) {
  const res = prune(runs, opts);
  const got = Object.fromEntries(res.runs.map((r) => [r.run, r.steps.filter((s) => s.keep).map((s) => s.id).join(' ')]));
  const ok = Object.entries(expect).every(([k, v]) => got[k] === v);
  if (!ok) bad++;
  if (quiet && ok) return;
  console.log(`\n${ok ? 'PASS' : 'FAIL'}  ${title}`);
  if (note) console.log(`      ${note}`);
  console.log(`      done: ${(opts.done ?? []).join(', ') || 'nothing'}${opts.held ? `   still holds save: ${opts.held.join(', ')}` : ''}${opts.finish ? '   (mission must be finished)' : ''}`);
  for (const r of res.runs) {
    console.log(`      ${r.run}: ${r.obsolete ? 'OBSOLETE' : `${r.kept} of ${r.total} steps, ${r.paying} pay something`}`);
    for (const s of r.steps) {
      const marks = [s.thenSave ? `then save ${s.thenSave}` : '', s.load ? `load ${s.load}` : s.load === null ? 'no load, play on' : ''].filter(Boolean).join(', ');
      console.log(`        ${s.keep ? (s.why === 'pays' ? '●' : '○') : '·'} ${s.id.padEnd(10)} ${s.keep ? s.why : 'skip'}${marks ? `   [${marks}]` : ''}`);
    }
    if (!ok) console.log(`        expected: ${expect[r.run]}\n        got:      ${got[r.run]}`);
  }
}

// One run used by several cases: a trunk up to BASE, then three branches that each load BASE.
const fan = () => [run('run-1', 'enter +a', 'disguise +b', 'kill-1 >BASE +c', 'kill-2 <BASE +d', 'prep <BASE', 'kill-3 +e', 'exit +f')];

demo('1  Straight run, everything done', [run('run-1', 'a +x', 'b +y', 'exit +z')], { done: ['x', 'y', 'z'] }, { 'run-1': '' });

demo('2  Straight run, one challenge open in the middle', [run('run-1', 'a +x', 'b +y', 'c', 'exit +z')], { done: ['x', 'z'] }, { 'run-1': 'a b' },
  'Everything before the paying step stays, everything after it goes. No exit: the challenge is kept once it pops.');

demo('3  Three branches off one save, only the middle one open', fan(), { done: ['a', 'b', 'c', 'e', 'f'] }, { 'run-1': 'enter disguise kill-2' },
  'The trunk is setup. Only one branch is left, so neither the save nor the load is needed: play straight on.');

demo('4  Same run, two branches open', fan(), { done: ['a', 'b', 'c', 'f'] }, { 'run-1': 'enter disguise kill-2 prep kill-3' },
  'Now the save is real again, and the last branch is cut after its paying step.');

demo('5  Same run, only a trunk challenge open', fan(), { done: ['a', 'c', 'd', 'e', 'f'] }, { 'run-1': 'enter disguise' });

demo('6  Same run, challenges only count when the mission is finished', fan(), { done: ['a', 'b', 'c', 'e', 'f'], finish: true }, { 'run-1': 'enter disguise kill-2 prep kill-3 exit' },
  'Setting for a game or mode where a popped challenge is lost without completing the mission.');

demo('7  Nested saves', [run('run-1', 'a +p', 'b >A +q', 'c >B +r', 'd <B +s', 'e <A +t', 'exit +u')], { done: ['p', 'q', 'r', 't', 'u'] }, { 'run-1': 'a b d' },
  'd loads B, B was made after A: both trunk parts are setup. c (after B) and the branch off A are skipped.');

demo('8  A done branch makes the save an open branch loads', [run('run-1', 'a +p', 'b >A +q', 'c <A +r', 'c2 >C', 'd +s', 'e <C +t', 'f <A +u')], { done: ['p', 'q', 'r', 's', 'u'] }, { 'run-1': 'a c e' },
  'Branch c pays nothing new but leads to save C, which e continues from. It stays as setup.');

demo('9  Run 2 loads a save of run 1', [run('run-1', 'a +p', 'b +q', 'c >KEEP +r', 'exit +s'), run('run-2', 'x <KEEP +t', 'y +u')], { done: ['p', 'q', 'r', 's', 'u'] }, { 'run-1': 'a b', 'run-2': 'x' },
  'Run 1 is fully done, but its trunk is the only way to reach the state run 2 starts from.');

demo('10 Same, but the player still has that save', [run('run-1', 'a +p', 'b +q', 'c >KEEP +r', 'exit +s'), run('run-2', 'x <KEEP +t', 'y +u')], { done: ['p', 'q', 'r', 's', 'u'], held: ['KEEP'] }, { 'run-1': '', 'run-2': 'x' },
  'Needs a tick "I still have this save" per save. A game patch deletes saves, so it cannot be assumed.');

demo('11 A counter across branches (kill in five ways)', [run('run-1', 'a', 'k1 >S ~five +w1', 'k2 <S ~five +w2', 'k3 <S ~five +w3', 'k4 <S +five')], { done: ['w1', 'w2', 'w3'] }, { 'run-1': 'a k1 k2 k3 k4' },
  'The app only knows done or not done, not 3 of 5. While the counter is open every branch that counts for it stays.');

demo('12 Same counter, done', [run('run-1', 'a', 'k1 >S ~five +w1', 'k2 <S ~five +w2', 'k3 <S ~five', 'k4 <S +five')], { done: ['w1', 'w2', 'five'] }, { 'run-1': '' });

demo('13 One challenge can be paid in two places', [run('run-1', 'a +p', 'b +dup', 'c +q'), run('run-2', 'l1', 'l2', 'l3', 'l4 +dup')], { done: ['p'] }, { 'run-1': 'a b c', 'run-2': '' },
  'Run 1 is played anyway for q, so dup is taken there and run 2 falls away.');

demo('14 Same, but the other place is the cheap one', [run('run-1', 'a +p', 'b', 'c', 'd +dup'), run('run-2', 'l1 +dup')], { done: ['p'] }, { 'run-1': '', 'run-2': 'l1' });

demo('15 Challenge paid at the exit (Silent Assassin)', [run('run-1', 'a +p', 'k1 >S +q', 'k2 <S +r', 'k3 <S +s', 'exit +sa')], { done: ['p', 'q', 'r', 's'] }, { 'run-1': 'a k3 exit' },
  'The last branch is needed whole. Its conditions (unseen, no bodies) only depend on its own path, which is all kept.');

demo('16 A quick save does not make a block', [{ id: 'run-1', legs: [{ id: 'a', earns: ['p'] }, { id: 'b', quicksave: true, earns: ['q'] }, { id: 'c', earns: ['r'] }] }], { done: ['p', 'r'] }, { 'run-1': 'a b' });

// His example: two long runs with 30 challenges, three still open.
const long = (id, n, openAt, sv) => run(id, ...Array.from({ length: n }, (_, i) => {
  const branch = i > 0 && i % 5 === 0;
  return `${id}s${i + 1}${i === 4 ? ` >${sv}` : ''}${branch && i > 4 ? ` <${sv}` : ''} +${openAt.includes(i) ? `open${id}${i}` : `d${id}${i}`}`;
}));
{
  const runs = [long('A', 20, [12], 'SA'), long('B', 20, [7, 16], 'SB')];
  const done = runs.flatMap((r) => r.legs.flatMap((l) => l.earns)).filter((c) => c.startsWith('d'));
  demo('17 Two runs of 20 steps, 37 of 40 challenges done', runs, { done }, { A: 'As1 As2 As3 As4 As11 As12 As13', B: 'Bs1 Bs2 Bs3 Bs4 Bs6 Bs7 Bs8 Bs16 Bs17' },
    'Each run shrinks to its trunk plus the branches that still pay: 16 steps instead of 40.');
}

console.log(bad ? `\n${bad} case(s) failed` : '\nall passed');
process.exit(bad ? 1 : 0);
