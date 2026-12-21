// Progress over every unit of the guide, recounted in the browser from status-meta.json (runs, steps, what each step
// pays, baseline) plus the ticks stored in this browser. The formulas are the built home page's (src/pages/index.astro):
//   left(m):  runs that still pay an open challenge, their steps, the XP of those open challenges
//   span(m):  runs that pay anything; a run counts as done once nothing it pays is open
//   own(m):   the mission's own challenges (the cross-map tiers are left out)
// With no ticks stored, the numbers equal the built page (tools/check-pages.cjs compares them).
(function () {
  'use strict';
  const HG = (window.HG = window.HG || {});
  let cache = null;
  HG.allData = async () => (cache ??= Promise.all([HG.json('data/status-meta.json'), HG.json('data/journey.json')]).then(([meta, j]) => ({ meta, ...j })));

  HG.unitNumbers = function (meta, u) {
    const m = meta[u.id];
    const done = HG.store.done(u.id, m.baseline);
    const cross = new Set(u.crossMap);
    const own = Object.keys(m.challenges).filter((c) => !cross.has(c));
    const openOwn = own.filter((c) => !done.has(c));
    const paysOpen = (r) => r.steps.some((s) => s.earns.some((c) => !done.has(c)));
    const leftRuns = m.runs.filter(paysOpen);
    const openIds = new Set(leftRuns.flatMap((r) => r.steps.flatMap((s) => s.earns)).filter((c) => !done.has(c)));
    const xp = [...openIds].reduce((a, c) => a + (m.challenges[c]?.xp ?? 0), 0);
    const steps = leftRuns.reduce((a, r) => a + r.steps.length, 0);
    const paying = m.runs.filter((r) => r.steps.some((s) => s.earns.length));
    const total = paying.reduce((a, r) => a + r.steps.length, 0);
    return {
      id: u.id, done, own: own.length, open: openOwn.length,
      unlocks: own.filter((c) => m.challenges[c].reward && !done.has(c)).map((c) => m.challenges[c].reward),
      runsLeft: leftRuns.length, stepsLeft: steps, xpLeft: xp, pays: openIds.size, value: steps ? openIds.size / steps : 0,
      t: total, d: total - steps, rt: paying.length, rd: paying.length - leftRuns.length,
      runs: m.runs.map((r) => ({ id: r.id, title: r.title, scope: r.scope, steps: r.steps.length, pays: r.steps.some((s) => s.earns.length), open: paysOpen(r),
        firstLeg: r.steps[0]?.id })),
    };
  };

  /** Everything the home page needs, for the kinds that are switched on. */
  HG.journey = function (all, on) {
    const nums = new Map(all.units.map((u) => [u.id, HG.unitNumbers(all.meta, u)]));
    const use = all.units.filter((u) => on[u.kind] && nums.get(u.id).t);
    const locs = all.locations.map((l) => {
      const us = use.filter((u) => u.loc === l.id).map((u) => nums.get(u.id));
      const t = us.reduce((a, x) => a + x.t, 0), d = us.reduce((a, x) => a + x.d, 0);
      return { ...l, t, d, rt: us.reduce((a, x) => a + x.rt, 0), rd: us.reduce((a, x) => a + x.rd, 0), missions: us.length, missionsDone: us.filter((x) => x.d === x.t).length,
        open: us.reduce((a, x) => a + x.open, 0), xpLeft: us.reduce((a, x) => a + x.xpLeft, 0) };
    });
    const T = use.reduce((a, u) => a + nums.get(u.id).t, 0), D = use.reduce((a, u) => a + nums.get(u.id).d, 0);
    const shown = locs.filter((l) => l.t);
    const next = shown.find((l) => l.d > 0 && l.d < l.t) ?? shown.find((l) => l.d < l.t) ?? null;
    return {
      nums, locs, T, D, pct: T ? (D / T) * 100 : 0,
      runsT: use.reduce((a, u) => a + nums.get(u.id).rt, 0), runsD: use.reduce((a, u) => a + nums.get(u.id).rd, 0),
      missionsT: use.length, missionsD: use.filter((u) => nums.get(u.id).d === nums.get(u.id).t).length,
      next, nextUnit: next ? use.find((u) => u.loc === next.id && nums.get(u.id).d < nums.get(u.id).t) : null,
    };
  };

  const SCOPE = { m20: 'Mastery 20', unlocks: '+ all unlocks', all: 'All challenges' };
  HG.scopeLabel = (s) => SCOPE[s] ?? s;
  /** Link into Play for a unit: the stored position if there is one, else the briefing of its first open run. */
  HG.playHref = function (meta, unitId, runs) {
    const st = HG.store.play(unitId), m = meta[unitId];
    const r = st?.run && m?.runs.find((x) => x.id === st.run);
    if (r) {
      if (st.phase === 'play') return `play.html?u=${unitId}#/${r.id}/step/${r.steps[Math.min(st.leg, r.steps.length - 1)]?.id ?? ''}`;
      if (st.phase === 'brief') return `play.html?u=${unitId}#/${r.id}/briefing/${['goal', 'loadout', 'saves'][st.page] ?? 'goal'}`;
      return `play.html?u=${unitId}`;
    }
    const open = runs?.find((x) => x.open);
    return open ? `play.html?u=${unitId}#/${open.id}/briefing/goal` : `play.html?u=${unitId}`;
  };
})();
