// Achievements: the table is rendered at build time; the chips filter the groups (state in ?g=).
(async function () {
  'use strict';
  const HG = window.HG;
  HG.ctx = { section: 'achievements', unit: null };
  await HG.shell({ section: 'achievements' });
  let g = HG.param('g') ?? '';
  const gs = document.getElementById('gs');
  function draw() {
    gs.querySelectorAll('[data-g]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.g === g)));
    document.querySelectorAll('.ac-group').forEach((s) => { s.hidden = g !== '' && s.dataset.g !== g; });
    const u = new URL(location.href); g ? u.searchParams.set('g', g) : u.searchParams.delete('g'); history.replaceState(null, '', u);
  }
  gs.addEventListener('click', (e) => { const b = e.target.closest('[data-g]'); if (b) { g = b.dataset.g; draw(); } });
  if (!gs.querySelector(`[data-g="${g}"]`)) g = '';
  draw();
  document.body.dataset.ready = '1';
})();
