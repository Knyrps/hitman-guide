# Implementation of the redesign in the app

The prototype in `design/prototype/` is the specification. The app reproduces it for every unit, from `src/lib/data.ts`,
with nothing scraped from a built site. All content (guides, game facts, profiles, pictures, floor plans) lives in `data/`;
its contract is `data/README.md`.

## Prototype file → app file

| Prototype | App | Notes |
| --- | --- | --- |
| `css/ci.css`, `css/play.css`, `css/pages.css` | `public/css/ci.css`, `public/css/play.css`, `public/css/pages.css` | Linked in order by `Base.astro` (a `?v=` build stamp busts caches). Font URLs point at `public/fonts/`. |
| `assets/fonts/*` | `public/fonts/*` | Inter Tight, self-hosted. |
| `assets/icons/lib/*` | `public/img/icons/lib/*` (with LICENSE) | Material Symbols Sharp 600. |
| `assets/icons/wiki/silent-assassin.png` | `data/media/img/icons/wiki/silent-assassin.png` | Rule-set emblem. Pictures and content icons are in `data/media/`, served from the site root by `src/integrations/data-media.mjs`. |
| `assets/leaflet/*` | npm `leaflet` (`import L from 'leaflet'`, CSS via `?url`) | |
| `js/shell.js` | `src/scripts/hg/shell.js` | Paths from `<html data-base>` (the configured base); the unit from `<body data-unit>`; URLs `/<unit>/`, `/<unit>/challenges/` and so on instead of `play.html?u=`. |
| `js/conditions.js` | `src/scripts/hg/conditions.js` | Applies the condition types, rule sets and "allowed" wording of `data/game/` (module `virtual:hg-game`). |
| `js/map.js` | `src/scripts/hg/map.js` | Unchanged apart from the shared paths. |
| `js/play.js` | `src/scripts/hg/play.js` | Data from `/<unit>/play.json`. |
| `js/pages-common.js`, `js/progress-all.js` | same names in `src/scripts/hg/` | |
| `js/home.js` | `src/scripts/hg/home.js` | The "not in prototype" fallbacks are gone. |
| `js/challenges.js`, `js/unlocks.js`, `js/mappage.js` | same names | Data from `/<unit>/play.json` and `/<unit>/pages.json`. |
| `js/glossary.js` | `src/pages/[map]/glossary/*.astro` (rendered at build time) + `src/scripts/hg/glossary.js` (filter, chips, scroll restore, mini map) | Entry pages stay real pages at `/<unit>/glossary/<type>/<slug>/`. |
| `js/achievements.js` | `src/pages/achievements.astro` (rendered at build time) + `src/scripts/hg/achievements.js` (group chips) | |
| `HG.linkIcon` | also `linkIconFile()` in `src/lib/icons.ts` | Server-rendered links carry the wiki icon already. |
| `tools/extract.mjs`, `tools/extract-pages.mjs` | `src/lib/views.ts` + endpoints | Same JSON shapes, built from `loadMap()`. |
| `tools/check.cjs`, `check-pages.cjs`, `glyphs.cjs` | `tests/check.cjs`, `tests/check-pages.cjs`, `tests/glyphs.cjs`, plus `tests/smoke.cjs` | Run against `astro preview`. |

## Data endpoints

| Endpoint | Shape (as the prototype's file) | Read by |
| --- | --- | --- |
| `/home.json` | `data/home.json` (units for the switcher and badge, table rows) | shell (every page), Play (finished page) |
| `/journey.json` | `data/journey.json` (locations, units, cross-map ids) | Home |
| `/status-meta.json` | unchanged | shell (export, badge), Home |
| `/<unit>/play.json` | `data/<unit>.json` (map, runs with rendered step HTML, cards) | Play, Challenges, Unlocks, Map |
| `/<unit>/pages.json` | `data/pages/<unit>.json` (challenge summaries, mastery table, "used in" lists) | Challenges, Unlocks, Map |
| `/<unit>/cards.json` | unchanged | hover cards on Glossary pages |

## Build time vs browser

- Build time: every JSON above, Glossary list and entries, Achievements, page skeletons.
- Browser: top strip, Play (all phases), Home, Challenges, Unlocks, Map page, hover cards, progress (one document `hg:profile`
  in localStorage, `src/scripts/progress.ts`; the keys of earlier versions are migrated on the first load; ticks are always
  merged with the profile baseline), status export and import.

## Where the app deliberately differs from the prototype

- Glossary list and entries are rendered at build time (real pages at `/<unit>/glossary/<type>/<slug>/`); the prototype drew
  them in the browser on one page with `#type/slug`. Same markup and CSS; the list filter hides rendered sections instead of
  re-rendering, and Back to the list restores scroll from sessionStorage as before.
- An unknown address shows the site's 404 page (in the shell) instead of the prototype's in-page "Not found" entry.
- Units without a floor plan (himmelstein, singapore, siberia) have no Map tab in the strip or in the Home detail panel
  (CLAUDE.md, "Units without a floor plan"); the prototype showed the tab and a "no map" note behind it. `/<unit>/map/`
  still exists for them and shows that note.
- The Home "Continue" row has no "not in the prototype" fallback: it offers the next mission in story order whose next run
  can be played now (a mission whose open runs all wait for the Codename 47 chain is skipped).
- `/<unit>/pages.json` carries "used in" lists only for entities with a pin (the Map page card is the only reader); the
  glossary entries compute their own at build time.
