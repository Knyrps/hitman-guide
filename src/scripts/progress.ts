// Challenge tick boxes, stored in the browser. The baseline (already done before this plan) comes from player.yaml.
export function initProgress(bar: HTMLElement) {
  const key = `hg:${bar.dataset.map}:done`;
  const baseline: string[] = JSON.parse(bar.dataset.baseline ?? '[]');
  const need = +(bar.dataset.need ?? 0);
  // What the profile says is done stays done: the stored ticks are merged with the baseline, so a status update on the
  // site is never hidden by an older list in this browser.
  const done = new Set<string>([...(JSON.parse(localStorage.getItem(key) ?? 'null') ?? []), ...baseline]);
  const boxes = () => [...document.querySelectorAll<HTMLInputElement>('input[data-ch]')];
  const fmt = (n: number) => n.toLocaleString('en');

  function refresh() {
    const xpOf = new Map<string, number>();
    const planned = new Set<string>();
    for (const b of boxes()) {
      b.checked = done.has(b.dataset.ch!);
      xpOf.set(b.dataset.ch!, +b.dataset.xp!);
      if (!b.closest('[hidden]')) planned.add(b.dataset.ch!);
    }
    document.querySelectorAll<HTMLElement>('.step').forEach((s) => {
      const bs = [...s.querySelectorAll<HTMLInputElement>('input[data-ch]')];
      s.classList.toggle('done', bs.length > 0 && bs.every((b) => b.checked));
    });
    document.querySelectorAll<HTMLElement>('tr[data-ch]').forEach((tr) => tr.classList.toggle('isdone', done.has(tr.dataset.ch!)));
    document.querySelectorAll<HTMLElement>('.run').forEach((run) => {
      const ids = new Set([...run.querySelectorAll<HTMLInputElement>('input[data-ch]')].map((b) => b.dataset.ch!));
      const open = [...ids].filter((i) => !done.has(i)).reduce((a, i) => a + (xpOf.get(i) ?? 0), 0);
      const el = run.querySelector('[data-runxp]');
      if (el) el.textContent = open ? `${fmt(open)} XP open` : 'done';
    });
    const text = document.getElementById('xptext'), fill = document.getElementById('xpbar');
    if (text && fill && need) {
      const earned = [...done].filter((i) => !baseline.includes(i)).reduce((a, i) => a + (xpOf.get(i) ?? 0), 0);
      const left = Math.max(0, need - earned);
      const inPlan = [...planned].filter((i) => !done.has(i)).reduce((a, i) => a + (xpOf.get(i) ?? 0), 0);
      fill.style.width = `${Math.min(100, (earned / need) * 100)}%`;
      text.textContent = left
        ? `${fmt(left)} XP to mastery 20 · ${fmt(inPlan)} XP still open in this view${inPlan < left ? ' (not enough on its own; mission completion XP adds a little)' : ''}`
        : 'Mastery 20 reached';
    }
  }
  document.addEventListener('change', (e) => {
    const b = e.target as HTMLInputElement;
    if (!b.dataset?.ch) return;
    b.checked ? done.add(b.dataset.ch) : done.delete(b.dataset.ch);
    localStorage.setItem(key, JSON.stringify([...done]));
    refresh();
  });
  return refresh;
}
