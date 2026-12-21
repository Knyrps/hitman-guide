# Prototype of the redesigned guide

Static HTML, CSS and vanilla JS. No build step, no network requests at run time (fonts, Leaflet, icons, floor plans and pictures are in `assets/`).

Run: `python3 -m http.server 4400 --directory design/prototype`, then open http://localhost:4400/play.html?u=whittleton-creek

## Files

| File | What |
| --- | --- |
| `css/ci.css` | Tokens and shared components (strip, drop-downs, buttons, tags, ticks, dialogs, hover card, entity link colours). Every page loads it. |
| `css/play.css` | Play page layout only. |
| `js/shell.js` | `HG` namespace: the one icon lookup `HG.ICONS` (role → file, from `design/ICONS.md`), `HG.linkIcon(entity)` (the wiki icon for any entity shown outside the map; `HG.wikiIcons(root)` rewrites rendered links), stored progress (`HG.store`, same localStorage keys as the current app), top strip with unit switcher and menus, status export, key help, hover cards, toast, `HG.stub()` for the pages not built yet. |
| `assets/icons/lib/` | Generic interface glyphs (chevrons, arrows, tick, search, undo, external, zoom): Material Symbols Sharp 600 SVGs plus the Apache 2.0 LICENSE. Role → file in `HG.LIB` (shell.js); `HG.lib(role)` renders one, `HG.kbd(key)` an arrow key cap. See `design/ICONS.md`, "Interface glyphs: icon library". |
| `tools/glyphs.cjs` | Shared check (`check.cjs --only=GLYPHS`, `check-pages.cjs --only=glyphs`): no typed or drawn glyph on screen, every library file loads. |
| `js/conditions.js` | The conditions band's data: labels, standard sentences, rated presets, the classification rules (`HG.runPresets`, `HG.conditions`). Change wording or the set of conditions here only. |
| `js/map.js` | `HG.createMap(el, unit.map)`: Leaflet over the floor plans with the app's pins; fits keep pins clear of the floating controls. Reusable by the Map page. |
| `js/play.js` | The Play page: overview, briefing, play, debrief, finished. |
| `js/home.js`, `challenges.js`, `unlocks.js`, `mappage.js`, `glossary.js`, `achievements.js` | Stubs, one per page, for the next builder. |
| `data/<unit>.json` | Built by `tools/extract.mjs` from `/dist` (no site build): map, runs, steps with rendered text, cards, and `xpPerLevel` from the unit's `map.yaml` (the mastery track derives where each run lands from it). `data/home.json`: units, table rows, journey. `data/status-meta.json`: for the status export. |
| `tools/check.cjs` | Playwright test of the ten criteria in DECISION.md (C1–C10) of the measurable items of fix list 1 (F1–F18; `--only=F10,F14`) and of fix list 2 (P1–P11 and ICONS; `--only=P1,ICONS`) (`node tools/check.cjs [--vp=1440x900] [--only=1,3]`); screenshots and `results.json` go to `tools/shots/`. |

Units in the prototype: `whittleton-creek`, `whittleton-creek-escalations`, `himmelstein`, `isle-of-sgail`. To add one, append it to `UNITS` in `tools/extract.mjs` and run `node design/prototype/tools/extract.mjs`.
