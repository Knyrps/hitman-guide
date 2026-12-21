// Which steps of a route still have to be played, given the challenges that are already done.
//
// A run is cut into BLOCKS at every save and every load. Blocks form a tree: the block after a save, and every block
// that starts by loading that save, are children of the block that ends at the save. A block depends on exactly the
// blocks on its path back to the mission start, because that is the game state it continues from. Nothing else in
// the run can matter to it: whatever a sibling block did is thrown away by the load.
//
// So: a block is needed when one of its steps pays a challenge that is still open, and every block on the path to a
// needed block is needed in full as setup. Everything else is skipped. A needed block that nothing continues from is
// cut after its last paying step.
//
// Input: runs as in guide.yaml ({ id, legs: [{ id, save?, load?, earns?, towards? }] }). `towards` lists challenges a
// step counts for without finishing them (a counter across branches); the loader does not have that field yet.
// Options: done (challenge ids), held (save ids the player still has in a slot), finish (challenges only count when
// the mission is completed, so the last block of a run is kept whenever the run is).

export function blocks(runs) {
  const list = [];
  const bySave = new Map(); // save id -> block that ends at that save
  for (const run of runs) {
    let cur = null;
    const open = (parent, via) => { cur = { n: list.length, run: run.id, parent, via, steps: [], kids: [] }; list.push(cur); if (parent) parent.kids.push(cur); };
    open(null, null);
    for (const leg of run.legs) {
      if (leg.load) {
        const from = bySave.get(leg.load);
        if (!from) throw new Error(`${run.id}/${leg.id}: loads ${leg.load} before any step makes it`);
        open(from, { load: leg.load });
      }
      if (leg.save) {
        if (bySave.has(leg.save)) throw new Error(`${run.id}/${leg.id}: save ${leg.save} is made twice`);
        bySave.set(leg.save, cur);
        cur.makes = leg.save;
        open(cur, { after: leg.save });
      }
      cur.steps.push(leg);
    }
    cur.last = true;
  }
  return list;
}

export function prune(runs, { done = [], held = [], finish = false } = {}) {
  const got = new Set(done), have = new Set(held);
  const list = blocks(runs);
  const upTo = new Map(); // block -> index of the last step that must be played
  const why = new Map(); // block -> Set of reasons
  const need = (b, i, reason) => {
    upTo.set(b, Math.max(upTo.get(b) ?? -1, i));
    (why.get(b) ?? why.set(b, new Set()).get(b)).add(reason);
    // The path to this block is setup, unless the player still holds the save the block starts from.
    if (b.parent && !have.has(b.parent.makes)) need(b.parent, b.parent.steps.length - 1, 'setup');
  };
  // Steps a choice would add on top of what is already needed (to pick the cheaper of two places that pay the same).
  const cost = (b, i) => {
    let c = Math.max(0, i - (upTo.get(b) ?? -1));
    for (let p = b.parent, k = b; p && !have.has(k.parent.makes); k = p, p = p.parent) c += p.steps.length - 1 - (upTo.get(p) ?? -1);
    return c;
  };
  const payers = new Map(); // open challenge -> [{ b, i }]
  for (const b of list) b.steps.forEach((s, i) => {
    for (const c of s.towards ?? []) if (!got.has(c)) need(b, i, `counts for ${c}`);
    for (const c of s.earns ?? []) if (!got.has(c)) (payers.get(c) ?? payers.set(c, []).get(c)).push({ b, i });
  });
  const multi = [];
  for (const [c, ps] of payers) ps.length === 1 ? need(ps[0].b, ps[0].i, `pays ${c}`) : multi.push([c, ps]);
  for (const [c, ps] of multi) {
    const best = ps.reduce((a, p) => (cost(p.b, p.i) < cost(a.b, a.i) ? p : a));
    need(best.b, best.i, `pays ${c}`);
  }
  if (finish) for (const run of runs) {
    const mine = list.filter((b) => b.run === run.id);
    if (mine.some((b) => upTo.has(b))) { const end = mine.find((b) => b.last); need(end, end.steps.length - 1, 'finish the mission'); }
  }
  // A save is only worth making when more than one needed block continues from it; with one, the player plays on.
  const keptKids = (b) => b.kids.filter((k) => upTo.has(k));
  const result = runs.map((run) => {
    const mine = list.filter((b) => b.run === run.id);
    const out = [];
    for (const b of mine) {
      const cut = upTo.get(b) ?? -1;
      const startsHeld = b.parent && have.has(b.parent.makes);
      b.steps.forEach((s, i) => {
        const keep = i <= cut;
        const row = { id: s.id, block: b.n, keep };
        if (keep) {
          row.why = (s.earns ?? []).some((c) => !got.has(c)) || (s.towards ?? []).some((c) => !got.has(c)) ? 'pays' : 'setup';
          // The first needed block after a save plays straight on; every further one loads it. A held save is always loaded.
          if (i === 0 && b.via && (b.via.load || startsHeld)) row.load = startsHeld || keptKids(b.parent)[0] !== b ? b.parent.makes : null; // null: no load, play on
          // The save is made after the last step of the block before it, and only when more than one needed block continues from it.
          if (i === b.steps.length - 1 && b.makes && keptKids(b).length > 1) row.thenSave = b.makes;
        }
        out.push(row);
      });
    }
    const kept = out.filter((r) => r.keep);
    return { run: run.id, obsolete: kept.length === 0, total: out.length, kept: kept.length, paying: kept.filter((r) => r.why === 'pays').length, steps: out };
  });
  return { runs: result, blocks: list.map((b) => ({ n: b.n, run: b.run, parent: b.parent?.n ?? null, via: b.via, steps: b.steps.map((s) => s.id), needed: upTo.has(b), why: [...(why.get(b) ?? [])] })) };
}
