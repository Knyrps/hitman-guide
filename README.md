# Hitman mastery guide

Static guide site for HITMAN World of Assassination challenge routes, built with [Astro](https://astro.build).
Every item, area, disguise, target and challenge in the guide is a linked entity with a hover card, a glossary page and, where known, a pin on the map.

## Commands

```bash
npm install
```

```bash
npm run dev
```

```bash
npm run build
```

`npm run build` first runs `npm run check`, which fails if a guide text names an entity without linking it.

## How the data works

| File | What it holds |
| --- | --- |
| `src/data/<map>/hitmaps.json` | Generated. Items, areas, exits, pickups and interactables with floor and coordinates, imported from HITMAPS. |
| `src/data/<map>/entities.yaml` | Hand-written entities (targets, characters, places) and overrides for imported ones. |
| `src/data/<map>/challenges.yaml` | Every challenge with XP and reward. |
| `src/data/<map>/route.yaml` | Runs and steps. Each step lists the challenges it earns and belongs to a scope. |
| `src/data/<map>/map.yaml` | Map name and mastery levels. |
| `src/data/player.yaml` | Current mastery level and challenges already done. |
| `src/data/sources.yaml` | Source links cited by steps. |

Guide text is Markdown. Link an entity with `[[type/slug]]` or `[[type/slug|label]]`. An unknown id fails the build.

Scopes: `m20` (mastery 20 only), `unlocks` (plus item unlocks), `all` (every challenge).

## Adding a map

1. Add it to `scripts/maps.config.mjs` with its HITMAPS game, location and mission slugs.
2. Run `npm run import` to fetch floor plans, pins and images.
3. Write `map.yaml`, `entities.yaml`, `challenges.yaml` and `route.yaml` in `src/data/<map>/`, and add the map to `player.yaml`.

## Profile export script

`scripts/peacock-sync.sh` is a one-off helper, unrelated to the build. It exports a HITMAN profile as JSON through a local [Peacock](https://github.com/thepeacockproject/Peacock) server and the [ZHMModSDK](https://github.com/OrfeasZ/ZHMModSDK), then removes everything again. Running the game against a private server and loading mods is against the game's licence terms; using it is your own decision and risk. Never commit the exported JSON.

```sh
scripts/peacock-sync.sh -extract-cleanly   # install, start server and game, wait for the sync, export, wipe
scripts/peacock-sync.sh -install           # only download and install, start nothing
scripts/peacock-sync.sh -wipe              # stop the server, remove everything, verify
```

Ctrl+C during `-extract-cleanly` also wipes. After a wipe two steps stay manual: remove any `WINEDLLOVERRIDES` launch option and run Steam's "Verify integrity of game files". `-h` lists the environment overrides (work directory, Retail path, port, output file, download URLs).

## Credits

Floor plans, pin positions and item images come from [HITMAPS](https://www.hitmaps.com). Character, disguise and challenge images come from the [Hitman wiki](https://hitman.fandom.com). HITMAN is a trademark of IO Interactive.
