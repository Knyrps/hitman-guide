// Progress stored in this browser. Keys and formats are those of every earlier version of the app, so saved progress and
// exported status stay valid: hg:<unit>:done (ticked challenge ids), hg:<unit>:play (position in Play), hg:scope.
// What the profile says is done stays done: the stored ticks are always merged with the baseline from player.yaml, so a
// status update on the site is never hidden by an older list in this browser.
const read = <T>(k: string, d: T): T => { try { return JSON.parse(localStorage.getItem(k) ?? 'null') ?? d; } catch { return d; } };
export type PlayState = { phase: 'overview' | 'brief' | 'play' | 'debrief' | 'finished'; run: string | null; leg: number; page: number; mid?: boolean };
export const store = {
  read,
  /** Done = stored ticks plus the profile baseline. */
  done(unit: string, baseline: string[] = []) { return new Set<string>([...read<string[]>(`hg:${unit}:done`, []), ...baseline]); },
  setDone(unit: string, set: Iterable<string>) {
    localStorage.setItem(`hg:${unit}:done`, JSON.stringify([...set]));
    localStorage.setItem('hg:lastTick', JSON.stringify({ u: unit, at: Date.now() }));
    window.dispatchEvent(new CustomEvent('hg:ticks', { detail: unit }));
  },
  play(unit: string) { return read<PlayState | null>(`hg:${unit}:play`, null); },
  setPlay(unit: string, st: PlayState) { localStorage.setItem(`hg:${unit}:play`, JSON.stringify(st)); localStorage.setItem('hg:last', unit); localStorage.setItem('hg:lastAt', String(Date.now())); },
  scope() { return localStorage.getItem('hg:scope') || 'm20'; },
  setScope(s: string) { localStorage.setItem('hg:scope', s); },
  last() { return localStorage.getItem('hg:last'); },
};
// Ticks made in another tab show up here too.
window.addEventListener('storage', (e) => { if (e.key && /^hg:.*:done$/.test(e.key)) window.dispatchEvent(new CustomEvent('hg:ticks', { detail: e.key.split(':')[1] })); });
