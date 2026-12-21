// Helpers for the tests that set up what this browser remembers. The app keeps it in one document under `hg:profile`
// (src/scripts/progress.ts); these write that document directly and make the open page read it again.
const KEY = 'hg:profile';
async function edit(page, fn, arg) {
  await page.evaluate(([KEY, src, arg]) => {
    const d = JSON.parse(localStorage.getItem(KEY) || 'null') || { v: 1, units: {}, prefs: {}, owned: [], mastery: {} };
    new Function('d', 'arg', src)(d, arg);
    localStorage.setItem(KEY, JSON.stringify(d));
    window.HG?.store?.reload?.();
  }, [KEY, `(${fn})(d, arg)`, arg]);
}
/** Stored ticks of a unit: a list, or null to remove them. */
const setTicks = (page, unit, ids) => edit(page, (d, [u, ids]) => { if (ids === null) { if (d.units[u]) delete d.units[u].done; } else (d.units[u] ??= {}).done = ids; }, [unit, ids]);
/** Forget the Play position of every unit. */
const clearPlay = (page) => edit(page, (d) => { for (const u of Object.values(d.units)) delete u.play; });
/** Forget preferences by name (kinds, sort, hidedone, fold, sel, seen, chShow). */
const clearPrefs = (page, names) => edit(page, (d, ns) => { for (const n of ns) delete d.prefs[n]; }, names);
module.exports = { KEY, setTicks, clearPlay, clearPrefs };
