// Conditions band: "preset plus deviations". The condition types, their labels and standard sentences, the rule sets and
// the "allowed" wording come from data/game/ (virtual:hg-game); this file only applies them.
import GAME from 'virtual:hg-game';
(function () {
  'use strict';
  const HG = (window.HG = window.HG || {});

  // key → label (tag), sentence when allowed (ok), when forbidden (no), prefix for the run's own sentence (must).
  const COND = Object.fromEntries(GAME.conditions.types.map(({ key, ...d }) => [key, d]));
  const ORDER = GAME.conditions.types.map((t) => t.key);
  const FINE_KEYS = GAME.conditions.fineKeys;

  // Rated presets. `def` is each key's default state under the preset: a step value equal to it is not repeated.
  const PRESETS = GAME.rulesets;

  // A run is rated when the challenges its steps earn include the classic of that name, or when it names its rule set.
  HG.runPresets = function (run, challenges) {
    if (run.ruleset !== undefined) return run.ruleset ? [run.ruleset] : [];
    const names = new Set(run.legs.flatMap((l) => l.earns).map((c) => challenges[c]?.name));
    const ps = Object.keys(PRESETS).filter((n) => names.has(n));
    return ps.filter((p) => !ps.some((q) => (PRESETS[q].replaces ?? []).includes(p)));
  };

  // An own sentence that only says "allowed" is not a requirement (whole value or leading words, case-insensitive).
  const words = (xs) => xs.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
  const ALLOWED = new RegExp(`^(${words(GAME.conditions.allowedStart)})\\b`, 'i');
  const ALLOWED_WHOLE = new RegExp(`^(${words(GAME.conditions.allowedWhole)})\\.?$`, 'i');
  const plain = (html) => { const d = document.createElement('div'); d.innerHTML = html; return d.textContent.trim(); };
  function classify(s) {
    if (s.is) return s.is;     // explicit state from the data: ok, no or must
    if (s.state === 'must' && s.key !== 'alive' && ALLOWED.test(plain(s.html))) return 'ok';
    return s.state;            // ok = allowed (green), no = forbidden (red), must = required (amber)
  }
  function sentence(s, state) {
    const d = COND[s.key] ?? { label: s.key, ok: '', no: '', must: '' };
    // Explicit state from the data: its own sentence as written, or the standard one of that state.
    if (s.is) {
      if (!s.html) return HG.esc(state === 'ok' ? d.ok || `${d.label}: fine` : state === 'no' ? d.no || d.label : d.label);
      return state === 'must' && d.must ? `${HG.esc(d.must)}: ${s.html}` : s.html;
    }
    if (state === 'ok') {
      if (s.state === 'ok' || ALLOWED_WHOLE.test(plain(s.html))) return HG.esc(d.ok || `${d.label}: fine`);
      return s.html;
    }
    if (state === 'no' && s.state === 'no') return HG.esc(d.no || d.label);
    return d.must ? `${HG.esc(d.must)}: ${s.html}` : s.html;
  }

  /**
   * Band content for one step.
   * head: { presets: [{name, icon, summary, rules}], broken } or { none: true, fine: 'other kills, ...' }
   * alive: the keep-alive line; rest: lines that deviate from the preset or add to it.
   */
  HG.conditions = function (leg, prev, presetNames = []) {
    const by = (l) => new Map((l?.status ?? []).map((s) => [s.key, s]));
    const now = by(leg), was = prev ? by(prev) : null;
    const presets = presetNames.map((n) => ({ name: n, ...PRESETS[n] }));
    const def = Object.assign({}, ...presets.map((p) => p.def));
    const sig = (s) => (s ? `${classify(s)}|${s.html}` : '');
    const rest = [], fine = [];
    let broken = false;
    for (const key of [...ORDER, ...[...now.keys()].filter((k) => !ORDER.includes(k))]) {
      if (key === 'alive') continue;
      const s = now.get(key); if (!s) continue;
      const state = classify(s), d = COND[key] ?? { label: key };
      const isNew = !!was && sig(was.get(key)) !== sig(s);
      const base = def[key] ?? 'ok';
      // Equal to the preset's default (or allowed under no preset): not repeated.
      if (state === base && state !== 'must') { if (state === 'ok' && FINE_KEYS.includes(key)) fine.push(d.fine); continue; }
      if (!presets.length && key === 'exit' && state === 'ok') { fine.push(d.fine); continue; }
      if (presets.length && base === 'no' && state === 'ok') broken = true;   // the step lifts one of the preset's rules
      rest.push({ key, state, label: d.label, icon: d.icon, html: sentence(s, state), isNew: isNew || (presets.length > 0 && base === 'no' && state === 'ok') });
    }
    for (const p of presets) for (const h of p.hidden ?? []) rest.unshift({ ...h, icon: COND[h.key]?.icon, isNew: false, hiddenRule: true });
    const a = now.get('alive');
    const alive = { key: 'alive', state: 'must', label: 'Keep alive', icon: 'cond-alive', html: a ? a.html : 'Nobody named for this step', isNew: !!was && sig(was.get('alive')) !== sig(a) };
    const head = presets.length ? { presets, broken, brokenNew: broken && !!was } : { none: true, fine: fine.join(', ') };
    return { head, alive, rest };
  };
  HG.COND = COND;
  HG.PRESETS = PRESETS;
})();
