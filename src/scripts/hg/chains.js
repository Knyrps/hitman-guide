// Chains page: every chain as a row of stops in order. A stop is done when its challenge is ticked (profile or browser);
// the first open stop is "next" and the button opens that run's briefing.
(async function () {
  'use strict';
  const HG = window.HG, esc = HG.esc, fmt = HG.fmt;
  HG.ctx = { section: 'chains', unit: null };
  await HG.shell({ section: 'chains' });
  const chains = await HG.json(HG.url('chains.json'));
  const host = document.getElementById('chains');
  function draw() {
    host.innerHTML = chains.map((c) => {
      const done = c.stops.map((s) => HG.store.done(s.unit, s.baseline ? [s.challenge] : []).has(s.challenge));
      const next = done.indexOf(false), n = done.filter(Boolean).length, nx = next < 0 ? null : c.stops[next];
      return `<section class="chain" id="${esc(c.id)}">
        <div class="ch-head"><div><h2>${esc(c.name)}</h2><p class="dim">${esc(c.text)}</p></div>
          <div class="ch-count"><b>${n}</b><span>/ ${c.stops.length} stops</span></div></div>
        <ol class="ch-stops">${c.stops.map((s, i) => `<li class="${done[i] ? 'done' : i === next ? 'next' : 'open'}">
          <span class="num">${i + 1}</span>
          <div class="ch-body"><div class="kicker">${esc(s.place)} · ${esc(s.mission)}</div>
            <a class="t" href="${esc(s.runHref)}">${esc(s.runTitle)}</a>
            <div class="d">Pays <a href="${esc(s.stepHref)}">${esc(s.challengeName)}</a> at step ${s.step} of ${s.steps}${s.xp ? ` · +${fmt(s.xp)} XP` : ''}</div></div>
          <span class="tag ${done[i] ? 'ok' : i === next ? 'warn' : ''}">${done[i] ? 'Done' : i === next ? 'Next' : 'Later'}</span></li>`).join('')}</ol>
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
