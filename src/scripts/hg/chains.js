// Chains page: everything played over more than one mission. A stop is done when what it needs is ticked (profile or
// browser). Ordered chains mark the first open stop as next; tallies count the done stops against the reward tiers.
(async function () {
  'use strict';
  const HG = window.HG, esc = HG.esc, fmt = HG.fmt;
  HG.ctx = { section: 'chains', unit: null };
  await HG.shell({ section: 'chains' });
  const chains = await HG.json(HG.url('chains.json'));
  const host = document.getElementById('chains');
  const isDone = (s) => { if (s.played) return HG.store.done(s.unit, s.baseline).size > 0; if (!s.need.length) return false; const d = HG.store.done(s.unit, s.baseline); return s.need.every((c) => d.has(c)); };
  const row = (s, i, cls, tag, numbered) => `<li class="${cls}">
    <span class="num">${numbered ? i + 1 : ''}</span>
    <div class="ch-body"><div class="kicker">${esc(s.place)} · ${esc(s.mission)}</div>
      ${s.runHref ? `<a class="t" href="${esc(s.runHref)}">${esc(s.runTitle)}</a>` : `<span class="t">${esc(s.challengeName)}</span>`}
      <div class="d">${!s.runHref ? 'Done before this guide; no run needed' : s.challengeName ? `Pays <a href="${esc(s.stepHref)}">${esc(s.challengeName)}</a> at step ${s.step} of ${s.steps}${s.xp ? ` · +${fmt(s.xp)} XP` : ''}` : `${s.steps} steps${s.played ? ' · counts once anything of this mission is ticked' : s.need.length ? '' : ' · nothing to tick in this run, so it cannot be marked done here'}`}</div></div>
    <span class="tag ${cls === 'done' ? 'ok' : cls === 'next' ? 'warn' : ''}">${tag}</span></li>`;
  function draw() {
    const open = new Set([...host.querySelectorAll('details[open]')].map((x) => x.dataset.id));
    host.innerHTML = `<nav class="ch-nav">${chains.map((c) => `<a href="#${esc(c.id)}">${esc(c.name)}</a>`).join('')}</nav>` + chains.map((c) => {
      const done = c.stops.map(isDone), n = done.filter(Boolean).length, next = done.indexOf(false), nx = next < 0 ? null : c.stops[next];
      if (c.kind === 'tally') {
        const tier = c.tiers.find((t) => t.at > n), left = c.stops.filter((_, i) => !done[i]);
        return `<section class="chain" id="${esc(c.id)}">
          <div class="ch-head"><div><h2>${esc(c.name)}</h2><p class="dim">${esc(c.text)}</p></div>
            <div class="ch-count"><b>${n}</b><span>of ${c.stops.length} known here</span></div></div>
          <div class="ch-tiers">${c.tiers.map((t) => `<span class="tier ${n >= t.at ? 'got' : ''}"><b>${t.at}</b>${t.reward ? ` ${esc(t.reward)}` : ''}${n >= t.at ? ' · reached' : ''}</span>`).join('')}</div>
          <p class="ch-say">${tier ? `${tier.at - n} more to the next reward${tier.reward ? ` (${esc(tier.reward)})` : ''}. Any of the open ones counts; these come first in story order:` : 'Every reward of this tally is reached.'}</p>
          ${tier ? `<ol class="ch-stops">${left.slice(0, 3).map((s, i) => row(s, i, i ? 'open' : 'next', i ? 'Open' : 'Next', false)).join('')}</ol>` : ''}
          <details data-id="${esc(c.id)}"${open.has(c.id) ? ' open' : ''}><summary>All ${c.stops.length} that count (${n} done)</summary><ol class="ch-stops">${c.stops.map((s, i) => row(s, i, done[i] ? 'done' : 'open', done[i] ? 'Done' : 'Open', false)).join('')}</ol></details>
          <div class="ch-foot">${nx && tier ? `<a class="btn primary" href="${esc(nx.runHref)}">Next: ${esc(nx.place)}, Run ${nx.runNo}</a>` : ''}</div>
        </section>`;
      }
      return `<section class="chain" id="${esc(c.id)}">
        <div class="ch-head"><div><h2>${esc(c.name)}</h2><p class="dim">${esc(c.text)}</p></div>
          <div class="ch-count"><b>${n}</b><span>/ ${c.stops.length} stops</span></div></div>
        <ol class="ch-stops">${c.stops.map((s, i) => row(s, i, done[i] ? 'done' : i === next ? 'next' : 'open', done[i] ? 'Done' : i === next ? 'Next' : 'Later', true)).join('')}</ol>
        <div class="ch-foot">${nx ? `<a class="btn primary" href="${esc(nx.runHref)}">${n ? 'Continue' : 'Start'}: ${esc(nx.place)}, Run ${nx.runNo}</a><span class="dim small">Stop ${next + 1} of ${c.stops.length}. Its debrief sends you on to the stop after it.</span>`
          : `<span class="tag ok">Chain complete</span>${c.reward ? `<span class="dim small">Reward: ${esc(c.reward)}</span>` : ''}`}</div>
      </section>`;
    }).join('');
    host.removeAttribute('aria-busy');
  }
  draw();
  window.addEventListener('hg:ticks', draw);
  window.addEventListener('storage', draw);
  if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
  document.body.dataset.ready = '1';
})();
