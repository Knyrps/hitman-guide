// "Export status": everything this browser knows about your progress, as JSON you can paste back to Claude.
// "Import" restores it on another browser or after clearing site data.
type Meta = Record<string, {
  name: string; asOf: string; masteryLevel: number; maxLevel: number; xpNeeded: number; baseline: string[];
  challenges: Record<string, { name: string; category: string; xp: number; reward: string | null }>;
  runs: { id: string; title: string; scope: string; steps: { id: string; title: string; earns: string[] }[] }[];
}>;
const dlg = document.getElementById('statusdlg') as HTMLDialogElement | null;
const btn = document.getElementById('exportstatus');
const read = (k: string) => { try { return JSON.parse(localStorage.getItem(k) ?? 'null'); } catch { return null; } };

async function build() {
  const meta: Meta = await (await fetch(btn!.dataset.meta!)).json();
  const maps: Record<string, unknown> = {};
  for (const [id, m] of Object.entries(meta)) {
    const done: string[] = [...new Set([...(read(`hg:${id}:done`) ?? []), ...m.baseline])];
    const play = read(`hg:${id}:play`);
    const run = m.runs.find((r) => r.id === play?.run);
    const since = done.filter((c) => !m.baseline.includes(c) && m.challenges[c]);
    const unticked = m.baseline.filter((c) => !done.includes(c));
    const xp = since.reduce((a, c) => a + m.challenges[c].xp, 0);
    const name = (c: string) => ({ id: c, name: m.challenges[c].name, xp: m.challenges[c].xp, ...(m.challenges[c].reward ? { unlocks: m.challenges[c].reward } : {}) });
    maps[id] = {
      name: m.name,
      baseline: { asOf: m.asOf, masteryLevel: m.masteryLevel, xpNeededForMax: m.xpNeeded },
      position: run ? { phase: play.phase, run: run.title, step: play.phase === 'play' ? `${play.leg + 1}/${run.steps.length}: ${run.steps[play.leg]?.title}` : null } : null,
      completedSinceBaseline: since.map(name),
      challengeXpEarnedSinceBaseline: xp,
      xpStillNeededForMax: Math.max(0, m.xpNeeded - xp),
      itemsUnlockedSinceBaseline: since.filter((c) => m.challenges[c].reward).map((c) => m.challenges[c].reward),
      stillOpen: Object.keys(m.challenges).filter((c) => !done.includes(c)).map(name),
      ...(unticked.length ? { untickedFromBaseline: unticked } : {}),
      raw: { done, play },
    };
  }
  return { app: 'hitman-guide', exportedAt: new Date().toISOString(), page: location.pathname + location.search + location.hash, scope: localStorage.getItem('hg:scope') ?? 'm20', maps };
}

if (dlg && btn) {
  const ta = dlg.querySelector('textarea')!;
  const msg = dlg.querySelector<HTMLElement>('.statusmsg')!;
  const say = (t: string) => { msg.textContent = t; };
  btn.addEventListener('click', async () => { ta.value = JSON.stringify(await build(), null, 2); say('This is your current status. Copy it and paste it to Claude.'); dlg.showModal(); ta.scrollTop = 0; });
  dlg.querySelector('#statuscopy')!.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(ta.value); say('Copied to the clipboard.'); } catch { ta.select(); say('Press Ctrl+C to copy.'); }
  });
  dlg.querySelector('#statusdl')!.addEventListener('click', () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([ta.value], { type: 'application/json' }));
    a.download = `hitman-guide-status-${new Date().toISOString().slice(0, 10)}.json`;
    a.click(); URL.revokeObjectURL(a.href); say('Downloaded.');
  });
  dlg.querySelector('#statusimport')!.addEventListener('click', () => {
    try {
      const j = JSON.parse(ta.value);
      if (j.app !== 'hitman-guide' || !j.maps) throw new Error('not a status export');
      for (const [id, m] of Object.entries<any>(j.maps)) {
        if (Array.isArray(m.raw?.done)) localStorage.setItem(`hg:${id}:done`, JSON.stringify(m.raw.done));
        if (m.raw?.play) localStorage.setItem(`hg:${id}:play`, JSON.stringify(m.raw.play));
      }
      if (j.scope) localStorage.setItem('hg:scope', j.scope);
      say('Imported. Reloading.'); setTimeout(() => { location.hash = ''; location.reload(); }, 600);
    } catch (e) { say(`Could not import: ${(e as Error).message}. Paste a status export into the box first.`); }
  });
  dlg.querySelector('#statusclose')!.addEventListener('click', () => dlg.close());
}
