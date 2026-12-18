// Fails when a guide text names a target, area, disguise, challenge, start, pickup, exit or unlock as plain text
// instead of a [[ref]]. Item and object names are reported as warnings only (many are ordinary words).
import { mapIds, loadMap, routeTexts, unlinked, render } from '../src/lib/data.ts';
let errors = 0, warns = 0;
for (const id of mapIds()) {
  const map = loadMap(id);
  for (const { where, text } of routeTexts(map)) {
    // A reference to an entity that does not exist would only fail later, in the build of that one page.
    try { render(map, text); } catch (e) { errors++; console.error(`ERROR ${id} ${where}: ${e.message}`); }
    for (const h of unlinked(map, text)) {
      if (h.strict) { errors++; console.error(`ERROR ${id} ${where}: "${h.name}" is not linked (use [[${h.id}]])`); }
      else if (process.argv.includes('--warn')) { warns++; console.warn(`warn  ${id} ${where}: "${h.name}" (${h.id})`); }
    }
  }
}
console.log(`${errors} unlinked names${process.argv.includes('--warn') ? `, ${warns} warnings` : ''}`);
process.exit(errors ? 1 : 0);
