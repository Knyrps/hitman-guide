# Notes from the second builder (pages other than Play)

## What is where

| File | What |
| --- | --- |
| `index.html` + `js/home.js` | All maps: Continue block, journey bar, kind chips, sort, hide finished, grouped table (game, location, missions; locations fold), detail panel (sticky from 1200, under the row below). |
| `js/progress-all.js` | Recounts every unit live from `data/status-meta.json` + `data/journey.json` + the ticks in localStorage (formulas of `src/pages/index.astro`). `HG.playHref` builds the link into Play from the stored position. |
| `challenges.html` + `js/challenges.js` | Category chips (done / total), open-only or all, filter, table, detail panel. State in `?cat=&show=&q=&c=`. |
| `unlocks.html` + `js/unlocks.js` | Mastery track (one block per level, current level red, fixed read-out), mastery table, challenge items. |
| `map.html` + `js/mappage.js` | Canvas view on `HG.createMap`: legend (scope, search, one checkbox per type with route / all counts, navigation layers), selected-pin card, keys `[` `]` Esc. State in `?scope=&types=&nav=&focus=&floor=`. |
| `glossary.html` + `js/glossary.js` | List at `glossary.html?u=`, entry at `glossary.html?u=<unit>#<type>/<slug>` (the address hover cards already use). |
| `achievements.html` + `js/achievements.js` | Grouped table with group chips (`?g=`). |
| `js/pages-common.js` | `HG.ref` (entity link), `HG.refsIn` (raw `[[…]]`), `HG.payers`, `HG.fitTable` (drops columns on narrow screens), `HG.onBreak`, `HG.pageToast`, `HG.noUnit`. |
| `css/pages.css` | Everything above. Class names `.sheet` and `.dpanel` instead of `.page` / `.detail`, because `play.css` (loaded on Map and Glossary for the pin and floor styles) uses those names. |
| `tools/extract-pages.mjs` | Run after `extract.mjs`. Writes `data/journey.json`, `data/pages/<unit>.json`, `data/achievements.json` from `/dist`. |
| `tools/check-pages.cjs` | Playwright checks for these pages at 1440, 1200, 1024, 960, 768, 390. Screenshots `tools/shots/pages-*.png`, results `tools/shots/pages-results.json`. |

## Decisions worth knowing

- **Step counts on Home differ from the built home page on purpose.** The built page counts raw route legs, including legs that only make a save; Play folds those into the next step. The journey bar now counts the steps Play shows (2,171 in total, against 2,420 on the built page). Runs, missions, open challenges, XP and unlocks match the built page exactly (`check-pages.cjs` compares runs and missions).
- The journey bar counts ticks made in this browser, so it moves when he ticks on Play or Challenges. The built page used the profile baseline only.
- Challenges that the synced profile marks done have a disabled checkbox ("Done in your synced profile"), because a stored list is always merged with the baseline: unticking one would come back on reload. Play's own tick rows do not do this.
- In "Open only", a row ticked on this page stays in place until the filter changes, so rows never jump under the pointer.
- Table columns are dropped by `HG.fitTable` per breakpoint instead of being hidden with CSS: hiding a cell shifts the cells after it into the wrong column under `table-layout: fixed`.

## Things in the first builder's code that I worked around (not changed)

1. `js/map.js`: the canvas `ResizeObserver` calls `api.refit()`, which refits to the last `showSet` points with the Play page's padding. The Map page replaces `api.refit` on its own instance so the fit keeps the pins clear of the legend and the card. A `hooks.fitPadding` option in `createMap` would be cleaner.
2. `js/map.js` has no click hook for pins on the current floor; the Map page listens for clicks on `.leaflet-marker-icon[data-ent]`. No `setFloor(f)` either; `floorStep(delta)` is used with a computed delta.
3. `js/map.js` always draws the `[` and `]` key caps next to the floor list. The glossary mini map hides them with CSS (`.mapwrap.mini .fkey`), because no key works there.
4. `js/shell.js`: on All maps both the brand and "All maps" carry `aria-current`, which made two red blocks in the strip. `pages.css` neutralises the brand's red; the shell could simply not mark the brand.
5. `css/play.css` has unscoped rules for `.page`, `.detail`, `.list`, `.mapwrap` (35vh on phones). Loading it on Map and Glossary is needed for the pin styles; the renamed classes and `.mp .mapwrap { height: auto }` avoid the clashes. Moving pin, floor and zoom styles into a `map.css` would remove the need.
