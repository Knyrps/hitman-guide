// The data the pages of the redesign read, built from loadMap() at build time. The shapes are those of the prototype's
// data files (design/prototype/data/*.json, which its tools/extract*.mjs scraped from the old site), so the browser code
// of the prototype runs on them unchanged.
import { readJson } from './datadir.mjs';
import { loadChains, loadMap, mapIds, unitInfo, url, render, refLink, legRefs, legUrl, legTitle, card, SCOPES, STATUS_KEYS, TYPES, WARNINGS, IS, sources, entityUrl, type GuideMap, type CondVal } from './data.ts';
import { iconFile } from './icons.ts';

const esc = (s: string) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const fmt = (n: number) => n.toLocaleString('en');

/** Units without real location mastery: the Sniper Assassin maps (no floor plan either). */
// Whether a unit shows mastery is the location's own setting; a mission without a map still earns its location's mastery.
export const noMastery = (m: GuideMap) => !unitInfo(m.id).hasMastery;
export const kindLabel = (id: string) => {
  const i = unitInfo(id);
  return i.game === 'Sniper Assassin' ? 'Sniper mission' : ({ story: 'Story', escalations: 'Escalations', extra: 'Extra mission' } as const)[i.kind];
};

// HITMAPS pins that are not glossary entities but help with moving around.
const EXTRAS: Record<string, string[]> = {
  'Hiding spots': ['Hiding Spot'], 'Locked doors': ['Locked Door'],
  'Stairs and ladders': ['Stairwell', 'Ways Up/Down'], Passages: ['Passage'], 'Blend-in spots': ['Blend In'],
};

/** The map part: floors, plan files, the entities with pins (map icons), navigation layers. */
export function mapData(m: GuideMap) {
  const hm = readJson(`${m.dir}/imported/hitmaps.json`);
  const ico = (f: string | null | undefined) => (f ? url(`img/icons/${f}.webp`) : null);
  return {
    floors: m.floors, startFloor: m.startFloor, bounds: m.bounds, types: TYPES,
    tiles: m.floors.map((f: number) => url(`maps/${m.id}/${f}.${m.tileType}`)),
    entities: [...m.entities.values()].filter((e) => e.locations.length).map((e) => ({
      id: e.id, name: e.name.replace(/\r?\n/g, ' '), type: e.type, icon: ico(iconFile(e)),
      locs: e.locations.map((l) => [l.floor, l.x, l.y, [l.action, ...(l.notes ?? [])].filter(Boolean).join(' · ')]),
    })),
    extras: Object.fromEntries(Object.entries(EXTRAS).map(([label, groups]) => [label,
      (hm.pins ?? []).filter((p: any) => groups.includes(p.group)).map((p: any) => [p.floor, p.x, p.y, [p.name, p.action].filter(Boolean).join(' · ') || p.group, ico(p.icon && `hitmaps/${p.icon}`)])])),
  };
}

/** A condition value as the band shows it: state ok / no / must and the sentence, plus `is` for the explicit form. */
const shown = (v: CondVal | undefined) => v !== undefined && v !== 'none' && v !== '' && !(Array.isArray(v) && !v.length);
function condItemOf(m: GuideMap, k: string, v: CondVal) {
  if (typeof v === 'string') return { key: k, state: v === 'ok' || v === 'no' ? v : 'must', html: v === 'ok' || v === 'no' ? '' : render(m, v) };
  if (Array.isArray(v)) return { key: k, state: 'must', html: v.map((x) => render(m, x.who)).join('; ') };
  return { key: k, state: 'must', is: IS[v.is], html: v.say ? render(m, v.say) : '' };
}

/** Everything the Play page needs for one unit (the prototype's data/<unit>.json). */
export function playData(m: GuideMap) {
  const r = (t: string) => render(m, t);
  const condItem = (k: string, v: CondVal) => condItemOf(m, k, v);
  const ch = new Map(m.challenges.map((c) => [c.id, c]));
  const pinned = (id: string) => (m.entities.get(id)?.locations.length ?? 0) > 0;
  const placeName = (id?: string) => (id ? esc(m.entities.get(id)!.name) : null);
  const slot = (v?: string) => (!v ? 'Empty' : v.includes('/') || v.includes('[[') ? r(v) : esc(v));
  const lockNote = (v: string) => {
    const id = v.match(/[a-z]+\/[a-z0-9-]+/)?.[0];
    const lvl = id ? m.meta.mastery.find((x) => x.ref === id)?.level : undefined;
    return lvl && lvl > m.state.masteryLevel ? `Locked: needs mastery ${lvl}, you have ${m.state.masteryLevel}` : null;
  };
  const refsOf = (html: string) => [...new Set([...html.matchAll(/data-ref="([^"]+)"/g)].map((x) => x[1]))];

  const runs = m.route.runs.map((run) => {
    const legs = m.legs.get(run.id)!;
    const earns = [...new Set(legs.flatMap((l) => l.earns))];
    const total = earns.reduce((a, c) => a + (ch.get(c)!.xp ?? 0), 0);
    const items = earns.filter((c) => ch.get(c)!.reward);
    const saves = run.saves.map((sv) => ({
      id: sv.id, slot: m.entities.get(`save/${sv.id}`)!.save!.slot, label: sv.name,
      // Index of the last step of this run that loads the save; -1 if nothing here does (safety net, or another run loads it).
      lastLoad: m.route.runs.some((o) => o !== run && o.legs.some((l) => l.load === sv.id)) ? -1 : Math.max(-1, ...legs.map((l, i) => (l.load === sv.id ? i : -1))),
      captures: sv.captures.replace(/\[\[[^\]|]*\|?([^\]]*)\]\]/g, (_, l) => l || 'it'),
    }));
    // Tile order as on the game's planning screen: start, smuggled item, gear 1 on top; suit (or the starting disguise),
    // concealed weapon, gear 2 below.
    const loadout = ([['Starting location', run.loadout.start], ['Smuggled item', run.loadout.smuggle ?? 'None'], ['Gear 1', run.loadout.gear[0] ?? 'Empty'],
      /^Start disguise:\s*/.test(run.loadout.suit) ? ['Starting disguise', run.loadout.suit.replace(/^Start disguise:\s*/, '')] : ['Suit', run.loadout.suit], ['Concealed weapon', run.loadout.pistol], ['Gear 2', run.loadout.gear[1] ?? 'Empty']] as [string, string][])
      .map(([k, v]) => { const html = slot(v); return { k, html, lock: lockNote(v), refs: refsOf(html) } as { k: string; html: string; lock: string | null; refs: string[]; inside?: { html: string; refs: string[] } }; });
    // What rides in the briefcase: shown in the corner of the tile of the gear slot that holds the case (the game
    // gives it a slot of its own next to the case).
    if (run.loadout.inCase) {
      const caseTile = loadout.find((t) => /^Gear/.test(t.k) && /case/i.test(t.html)) ;
      if (!caseTile) throw new Error(`${run.id} loadout: inCase needs a briefcase in a gear slot`);
      const html = slot(run.loadout.inCase); caseTile.inside = { html, refs: refsOf(html) };
    }
    // Save plan (briefing page 3).
    const quick = legs.some((l) => l.quickSlot);
    let savePlan = '';
    if (!run.saves.length && !quick) savePlan += '<p>This run cannot be saved. There is no save, no load and no quick save anywhere in it; see the run\'s rules.</p>';
    else {
      savePlan += '<p class="dim">The game\'s save slots cannot be renamed, so the plan goes by slot number. Slots 1 to 3 are this run\'s fixed saves: do not overwrite them until the run is over. Slots 4 and 5 take turns for the throwaway saves before risky steps, so the previous one is always still there. Saves and loads are not steps; they appear as coloured dividers between the steps.</p>';
      if (!run.saves.length) savePlan += '<p>This run has no fixed saves, only throwaway saves to slot 4 or 5.</p>';
    }
    for (const sv of run.saves) {
      const e = m.entities.get(`save/${sv.id}`)!;
      savePlan += `<div class="savecard"><div><span>${refLink(m, e.id)}</span> <span class="tag">keep until the run is over</span></div><div>${r(sv.captures)}</div>` +
        `<div class="small dim">${e.save!.madeAt ? `Made at ${esc(legTitle(m, e.save!.madeAt))}. ` : ''}${e.save!.loadedBy.length ? `Loaded for: ${esc(e.save!.loadedBy.map((k) => legTitle(m, k)).join('; '))}.` : 'Nothing loads it; it is a safety net.'}</div></div>`;
    }
    const foreign = [...new Set(legs.filter((l) => l.load && !run.saves.some((sv) => sv.id === l.load)).map((l) => l.load!))];
    if (foreign.length) savePlan += `<p class="small">This run also loads saves from earlier runs: ${foreign.map((id) => refLink(m, `save/${id}`)).join(', ')}. Play those runs first.</p>`;
    if (run.saves.length || quick) savePlan += '<p class="small dim">Challenges count the moment they pop, so loading a save afterwards keeps them.</p>';

    // What the run needs that the baked-in profile may lack: its own requirements and the loadout gear it does not own.
    const needs = [...(run.requires ?? []).map((q) => m.reqView(q, run.id)),
      ...(m.missingGear.get(run.id) ?? []).map((id: string) => id.startsWith('gear/')
        ? { ...m.reqView({ gear: id.slice(5) }, run.id), loadout: true }
        : { kind: 'item', id, name: m.entities.get(id)!.name, met: false, loadout: true })];
    return {
      id: run.id, title: run.title, scope: run.scope,
      ...(run.ruleset !== undefined ? { ruleset: run.ruleset === 'none' ? null : run.ruleset } : {}),
      ...(needs.length ? { needs } : {}),
      refs: [run.loadout.start].filter(pinned), saves,
      meta: `${legs.length} steps${total ? ` · ${fmt(total)} XP` : ''}${items.length ? ` · ${items.length} item${items.length > 1 ? 's' : ''}` : ''}`,
      goal: r(run.goal),
      unlocks: items.length ? `Unlocks: ${items.map((id) => refLink(m, ch.get(id)!.reward!)).join(', ')}` : null,
      rules: run.rules.map(r), items: items.map((id) => refLink(m, ch.get(id)!.reward!)),
      loadoutIntro: 'Set this on the planning screen. One smuggled item, two gear slots, one concealed weapon.',
      loadout, loadoutNotes: run.loadout.notes.map(r), savePlan,
      legs: legs.map((l, i) => {
        // Escalation steps carry their level in the key ("run-2-l3-gas") or the title ("Level 3: ...").
        const lv = run.levels ? l.level : l.key.match(/-l(\d+)-/)?.[1] ?? l.do.match(/^Level (\d+):/)?.[1];
        const prev = legs[i - 1];
        const fromto = l.load ? `From the loaded save, go to <b>${placeName(l.atId) ?? 'no fixed place'}</b>`
          : i === 0 || !prev.atId ? `Start at <b>${placeName(l.atId) ?? 'no fixed place'}</b>`
          : prev.atId === l.atId && prev.point?.x === l.point?.x ? `Stay at <b>${placeName(l.atId)}</b>`
          : `${placeName(prev.atId)} → <b>${placeName(l.atId) ?? 'no fixed place'}</b>`;
        const evt = l.load ? { kind: 'load', html: refLink(m, `save/${l.load}`) }
          : l.save ? { kind: 'save', html: `to <span>${refLink(m, `save/${l.save}`)}</span>${l.saveText ? `<span class="why"> ${r(l.saveText)}</span>` : ''}` }
          : l.quicksave ? { kind: 'save', html: `to slot ${l.quickSlot} <span class="why">${typeof l.quicksave === 'string' ? r(l.quicksave) : 'in case this step goes wrong.'}</span>` } : null;
        return {
          key: l.key, n: l.n, do: l.do, earns: l.earns, towards: l.towards, point: l.point ?? null, from: l.from ?? null, aim: l.aimPoint ?? null,
          at: l.atId ?? null, aimAt: l.aimId ?? null, load: l.load ?? null, save: l.save ?? null, quickSlot: l.quickSlot ?? null,
          loadName: l.load ? m.entities.get(`save/${l.load}`)!.name : null, saveName: l.save ? m.entities.get(`save/${l.save}`)!.name : null,
          status: STATUS_KEYS.filter((k) => shown(l.now[k])).map((k) => condItem(k, l.now[k])),
          refs: legRefs(l).filter(pinned), marks: l.marks,
          level: lv ? +lv : null, evt, fromto,
          tags: [l.atId && refLink(m, l.atId), l.aimId && `Aim at <span>${refLink(m, l.aimId)}</span>`].filter(Boolean),
          text: l.text ? r(l.text) : null, note: l.note ? r(l.note) : null, unv: l.unverified ? r(l.unverified) : null,
          sources: l.sources.map((k) => ({ label: sources[k].label, url: sources[k].url })),
          // Stage 4 fields, present only when the step uses them.
          ...(l.warn?.length ? { warn: l.warn.map((w) => ({ id: w, label: WARNINGS[w].label, text: WARNINGS[w].text })) } : {}),
          ...(l.requires?.length ? { requires: l.requires.map((q) => m.reqView(q, l.key)) } : {}),
          ...(l.variants?.length ? { variants: l.variants.map((v) => ({ requires: v.requires.map((q) => m.reqView(q, l.key)), do: v.do, text: v.text ? r(v.text) : null, note: v.note ? r(v.note) : null, replaces: v.replaces.map((x) => `${run.id}-${x}`) })) } : {}),
        };
      }),
    };
  });

  const nm = noMastery(m);
  return {
    id: m.id, name: m.meta.name, mission: m.meta.mission, kicker: `${m.meta.region} · ${m.meta.mission}`,
    masteryLevel: nm ? null : m.state.masteryLevel, maxLevel: m.meta.maxLevel, asOf: m.asOf,
    xpNeeded: nm ? null : m.xpNeeded, xpPerLevel: nm ? null : m.meta.xpPerLevel, ...(nm ? { noMastery: true } : {}),
    baseline: m.state.done, xp: Object.fromEntries(m.challenges.map((c) => [c.id, c.xp ?? 0])),
    keep: m.challenges.filter((c) => c.reward || c.category === 'The Classics').map((c) => c.id),
    challenges: challengeMeta(m),
    // Chains this unit is a stop of: shown at the debrief of the run that pays the stop. An ordered chain names the stop
    // after it; a tally only says that the run counts (which stop is next depends on the ticks).
    chains: loadChains().flatMap((c) => c.stops.map((st, i) => ({ st, i, c })).filter((x) => x.st.unit === m.id && x.st.run).map(({ st, i, c }) => ({
      id: c.id, name: c.name, kind: c.kind, n: i + 1, total: c.stops.length, run: st.run, need: st.need, played: !!st.played,
      next: c.kind === 'ordered' && c.stops[i + 1] ? { label: `${c.stops[i + 1].place}, Run ${c.stops[i + 1].runNo}`, href: c.stops[i + 1].runHref } : null,
      page: url(`chains/#${c.id}`),
    }))),
    hasMap: m.hasMap, blocks: m.route.blocks,
    noMapNote: m.hasMap ? null : (m.hitmapsUrl ? `<b>No map for this mission</b><p>HITMAPS offers it only as a tiled map, which this guide cannot draw. Every step says in words where to look. The interactive map is on <a href="${esc(m.hitmapsUrl)}" rel="noreferrer">HITMAPS</a>.</p>` : `<b>No map for this mission</b><p>HITMAPS has no map for it. Every step says in words where to look.</p>`),
    intro: r(m.route.intro), rules: m.route.rules.map(r), scopes: SCOPES,
    map: mapData(m), runs, cards: cardsData(m),
  };
}
export function challengeMeta(m: GuideMap) {
  return Object.fromEntries(m.challenges.map((c) => [c.id, { name: c.name, category: c.category, xp: c.xp ?? 0, reward: c.reward ? m.entities.get(c.reward)!.name : null }]));
}
export function cardsData(m: GuideMap) {
  return Object.fromEntries([...m.entities.values()].map((e) => { const c = card(m, e); return [e.id, { ...c, name: c.name.replace(/\r?\n/g, ' ') }]; }));
}

/** Where the route uses an entity: every step that goes to, aims at, mentions, saves or loads it, or earns it. */
export function usedIn(m: GuideMap, id: string) {
  const chId = id.startsWith('challenge/') ? id.slice(10) : null;
  return m.route.runs.flatMap((run) => m.legs.get(run.id)!
    .filter((l) => legRefs(l).includes(id) || (chId && l.earns.includes(chId)))
    .map((l) => ({ label: `${run.title.split(':')[0]}: ${l.n}. ${l.do}`, href: legUrl(m.id, run.id, l.id) })));
}

/** Challenges, Unlocks and the Map page's "in N steps" (the prototype's data/pages/<unit>.json). */
export function pagesData(m: GuideMap) {
  const where = new Map<string, { label: string; href: string }>();
  for (const run of m.route.runs) for (const l of m.legs.get(run.id)!) for (const c of l.earns) {
    if (!where.has(c)) where.set(c, { label: run.title.split(':')[0], href: legUrl(m.id, run.id, l.id) });
  }
  const challenges = m.challenges.map((c) => ({
    id: c.id, summary: c.summary, progress: m.state.progress?.[c.id] ?? null, route: where.get(c.id) ?? null,
    cross: !where.has(c.id) && !!c.crossMap, reward: c.reward ?? null, cat: c.category,
  }));
  const unlocks = {
    intro: `You are at mastery ${m.state.masteryLevel}. Mastery rewards come with the level; challenge items only come from their challenge.`,
    mastery: m.meta.mastery.map((l) => ({ level: l.level, ref: l.ref, html: refLink(m, l.ref), type: TYPES[m.entities.get(l.ref)!.type] })),
    items: m.challenges.filter((c) => c.reward).map((c) => ({ ch: c.id, ref: c.reward! })),
  };
  const entries = Object.fromEntries([...m.entities.values()].filter((e) => e.locations.length).map((e) => [e.id, { used: usedIn(m, e.id) }]));
  return { challenges, unlocks, entries };
}

/** The unit list (switcher, badge) and the mission rows (the prototype's data/home.json). */
export function homeData() {
  const units = [], rows = [];
  for (const [i, id] of mapIds().entries()) {
    const m = loadMap(id);
    const nm = noMastery(m);
    units.push({ id, loc: m.meta.name, mission: m.meta.mission, hasMap: m.hasMap, masteryLevel: nm ? null : m.state.masteryLevel, maxLevel: m.meta.maxLevel,
      xpPerLevel: nm ? null : m.meta.xpPerLevel, ...(nm ? { noMastery: true } : {}) });
    const left = leftOf(m);
    const own = m.challenges.filter((c) => !c.crossMap);
    rows.push({ id, kind: unitInfo(id).kind, i, runs: left.runs, steps: left.steps, open: own.filter((c) => !m.state.done.includes(c.id)).length, xp: left.xp, value: left.steps ? left.pays / left.steps : 0 });
  }
  return { units, rows };
}
function leftOf(m: GuideMap) {
  const runs = m.route.runs.filter((r) => m.legs.get(r.id)!.some((l) => l.earns.some((c) => !m.state.done.includes(c))));
  const openIds = new Set(runs.flatMap((r) => m.legs.get(r.id)!.flatMap((l) => l.earns)).filter((c) => !m.state.done.includes(c)));
  const xp = m.challenges.filter((c) => openIds.has(c.id)).reduce((n, c) => n + (c.xp ?? 0), 0);
  return { runs: runs.length, steps: runs.reduce((n, r) => n + m.legs.get(r.id)!.length, 0), xp, pays: openIds.size };
}

/** Locations in story order and the units in them (the prototype's data/journey.json). */
export function journeyData() {
  const locations: any[] = [], units: any[] = [];
  for (const id of mapIds()) {
    const m = loadMap(id), info = unitInfo(id);
    let loc = locations.find((l) => l.id === info.location);
    if (!loc) {
      loc = { id: info.location, name: m.meta.name, game: info.game, units: [], mastery: !noMastery(m) };
      locations.push(loc);
    }
    loc.units.push(id);
    units.push({ id, loc: info.location, locName: m.meta.name, game: info.game, mission: m.meta.mission, hasMap: m.hasMap, kind: info.kind, kindLabel: kindLabel(id),
      crossMap: m.challenges.filter((c) => c.crossMap).map((c) => c.id) });
  }
  for (const l of locations) {
    const ms = l.units.map((u: string) => loadMap(u));
    const open = ms.reduce((n: number, m: GuideMap) => n + m.challenges.filter((c) => !c.crossMap && !m.state.done.includes(c.id)).length, 0);
    const m0 = ms[0];
    l.head = `${l.mastery ? `Mastery ${m0.state.masteryLevel}/${m0.meta.maxLevel} · ` : ''}${open} unfinished · as of ${m0.asOf}`;
  }
  return { locations, units };
}

export { entityUrl, legUrl };
