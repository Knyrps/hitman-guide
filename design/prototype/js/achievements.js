// Achievements: the Steam achievements still locked at the last sync, grouped by how the guide pays them, each with
// links into the Play steps that pay it. Chips filter the groups (state in ?g=).
(async function () {
  'use strict';
  const esc = HG.esc;
  HG.ctx = { section: 'achievements', unit: null };
  await HG.shell({ section: 'achievements' });
  const A = await HG.json('data/achievements.json');
  const main = document.getElementById('main');
  const TAG = { 0: '', 1: '<span class="tag warn">May not pop</span>', 2: '<span class="tag">No route</span>', 3: '<span class="tag alert">Blocked</span>' };
  let g = HG.param('g');
  const total = A.groups.reduce((a, x) => a + x.list.length, 0);
  main.innerHTML = `<div class="sheet">
    ${HG.pageHead('achievements', 'Steam', 'Achievements', esc(A.intro))}
    <div class="toolbar"><div class="grp" role="group" aria-label="Group" id="gs"></div></div>
    <div id="list"></div></div>`;
  const link = (l) => {
    const [where, ...rest] = l.label.split(': ');
    const inner = `<b>${esc(where)}</b>${rest.length ? ` · ${esc(rest.join(': '))}` : ''}`;
    return `<div class="lk">${l.inPrototype ? `<a href="${l.href}">${inner}</a>` : `<span>${inner}</span><span class="tag">not in prototype</span>`}${l.done ? '<span class="tag ok">already done</span>' : ''}</div>`;
  };
  function draw() {
    document.getElementById('gs').innerHTML = [['', 'All', total], ...A.groups.map((x, i) => [String(i), x.title, x.list.length])].map(([k, t, n]) =>
      `<button type="button" class="chip" data-g="${k}" aria-pressed="${(g ?? '') === k}">${esc(t)}<span class="n">${n}</span></button>`).join('');
    document.getElementById('list').innerHTML = A.groups.map((x, i) => (g != null && g !== '' && +g !== i) ? '' : `<section class="ac-group"><h2>${esc(x.title)}<span>${x.list.length}</span></h2>
      <table class="tbl ac"><colgroup><col class="c-name"><col></colgroup><thead><tr><th>Achievement</th><th>Where the guide pays it</th></tr></thead><tbody>${x.list.map((a) =>
        `<tr><td><div class="t">${esc(a.name)} ${TAG[i] ?? ''}</div><div class="d">${esc(a.text)}</div></td><td>${a.links.map(link).join('') || '<span class="dim small">No step</span>'}${a.note ? `<div class="nt">${esc(a.note)}</div>` : ''}</td></tr>`).join('')}</tbody></table></section>`).join('');
    const u = new URL(location.href); g ? u.searchParams.set('g', g) : u.searchParams.delete('g'); history.replaceState(null, '', u);
  }
  document.getElementById('gs').addEventListener('click', (e) => { const b = e.target.closest('[data-g]'); if (b) { g = b.dataset.g || null; draw(); } });
  draw();
  document.body.dataset.ready = '1';
})();
