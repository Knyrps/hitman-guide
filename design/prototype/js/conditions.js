// Conditions band: "preset plus deviations". All labels, standard sentences, presets and classification rules live
// here, so the set or wording of condition types is a change to this file only.
(function () {
  'use strict';
  const HG = (window.HG = window.HG || {});

  // key → label (tag), sentence when allowed (ok), when forbidden (no), prefix for the run's own sentence (must).
  const COND = {
    alive:   { label: 'Keep alive', ok: '', no: '', must: '', icon: 'cond-alive' },
    kills:   { label: 'Kills',      ok: 'Other kills: fine',   no: 'Kill only the targets', must: '',          icon: 'cond-kills', fine: 'other kills' },
    seen:    { label: 'Spotted',    ok: 'Spotted: fine',       no: 'Never get spotted',     must: '',          icon: 'cond-seen', fine: 'being spotted' },
    bodies:  { label: 'Bodies',     ok: 'Found bodies: fine',  no: 'No body may be found',  must: '',          icon: 'cond-bodies', fine: 'bodies' },
    cameras: { label: 'Cameras',    ok: 'Cameras: fine',       no: 'No recordings',         must: '',          icon: 'cond-cameras', fine: 'cameras' },
    clothes: { label: 'Clothes',    ok: 'Any disguise',        no: 'Suit only',             must: 'Wear',      icon: 'cond-clothes', fine: 'any disguise' },
    weapon:  { label: 'Kill with',  ok: 'Any weapon',          no: '',                      must: '',          icon: 'cond-weapon', fine: 'any weapon' },
    exit:    { label: 'Exit',       ok: 'No exit needed: quit from the menu', no: '',       must: '',          icon: 'cond-exit', fine: 'no exit needed (quit from the menu)' },
  };
  const ORDER = ['alive', 'kills', 'seen', 'bodies', 'cameras', 'clothes', 'weapon', 'exit'];

  // Rated presets. `def` is each key's default state under the preset: a step value equal to it is not repeated.
  const SA = { kills: 'no', seen: 'no', bodies: 'no', cameras: 'no' };
  const PRESETS = {
    'Silent Assassin': { icon: 'preset-sa', def: { ...SA }, summary: 'only targets · never spotted · no body found · recordings wiped',
      rules: ['Complete the mission', 'Kill only the targets', 'No body may be found', 'Never get spotted', 'Erase any camera recording before the exit'] },
    'Silent Assassin, Suit Only': { icon: 'preset-sa', def: { ...SA, clothes: 'no' }, summary: 'only targets · never spotted · no body found · recordings wiped · suit',
      rules: ['Complete the mission', 'Kill only the targets', 'No body may be found', 'Never get spotted', 'Erase any camera recording before the exit', 'Start in the suit and never change'] },
    'Sniper Assassin': { icon: 'preset-sniper', def: { kills: 'no' }, summary: 'every target by sniper rifle · only targets · bodies may be found',
      rules: ['Complete the mission', 'Kill every target with a sniper rifle', 'Kill only the targets', 'Found bodies do not matter'] },
    'A Tie to Die For': { icon: 'preset-sa', def: { ...SA, clothes: 'no' }, summary: 'fiber wire on every target · suit · only targets · never spotted · no body · no recording',
      rules: ['Start in a suit and never change', 'Kill every target with the fiber wire', 'Any knock-out of anyone fails it', 'No other death you cause', 'No witness, no body found, no recording', 'Exit the mission'],
      hidden: [{ key: 'kills', state: 'no', label: 'No KO', html: 'Any knock-out of anyone fails it, even a non-lethal one.' }] },
    'Back to Basics': { icon: 'preset-sa', def: { ...SA, clothes: 'no' }, summary: 'sniper kills · suit · only targets · never spotted · no body · no recording',
      rules: ['Start in a suit and never change', 'Kill every target with a sniper rifle', 'Kill only the targets', 'No witness, no body found, no recording', 'Exit the mission'] },
  };

  // A run is rated when the challenges its steps earn include the classic of that name. Replace with a `preset:` field later.
  HG.runPresets = function (run, challenges) {
    const names = new Set(run.legs.flatMap((l) => l.earns).map((c) => challenges[c]?.name));
    let ps = Object.keys(PRESETS).filter((n) => names.has(n));
    if (ps.includes('Silent Assassin, Suit Only')) ps = ps.filter((p) => p !== 'Silent Assassin');
    return ps;
  };

  // An own sentence that only says "allowed" is not a requirement (whole value or leading words, case-insensitive).
  // Replace this one function once the data carries an explicit state.
  const ALLOWED = /^(any|none needed|none|no need|not needed|does not matter|doesn't matter|fine|free)\b/i;
  const plain = (html) => { const d = document.createElement('div'); d.innerHTML = html; return d.textContent.trim(); };
  function classify(s) {
    if (s.state === 'must' && s.key !== 'alive' && ALLOWED.test(plain(s.html))) return 'ok';
    return s.state;            // ok = allowed (green), no = forbidden (red), must = required (amber)
  }
  function sentence(s, state) {
    const d = COND[s.key] ?? { label: s.key, ok: '', no: '', must: '' };
    if (state === 'ok') {
      if (s.state === 'ok' || /^(none needed|not needed|no need|none|fine|free|does not matter)\.?$/i.test(plain(s.html))) return HG.esc(d.ok || `${d.label}: fine`);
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
      if (state === base && state !== 'must') { if (state === 'ok' && ['kills', 'seen', 'bodies', 'cameras'].includes(key)) fine.push(d.fine); continue; }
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
