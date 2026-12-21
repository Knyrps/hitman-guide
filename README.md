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

## Data

All content lives in `data/`: locations and missions (`data/locations/<location>/<mission>/`: `mission.yaml`,
`challenges.yaml`, `entities.yaml`, `guide.yaml`, generated `imported/`), shared game facts (`data/game/`), player
profiles (`data/profiles/`) and every picture and floor plan (`data/media/`). `data/README.md` is the complete
contract for anyone writing guides; nothing else needs to be known for that.

The build bakes in one profile: `PROFILE=valentin` (default) or `PROFILE=new-player` for the from-zero view:

```bash
PROFILE=new-player npm run build
```

Importers: `npm run import` (HITMAPS pins, floor plans and wiki pictures) and `node scripts/import-people-images.mjs`
read the missions from `data/` and write into `data/`.

Tests run against a built site (`npx astro preview`): `tests/smoke.cjs`, `tests/check.cjs`, `tests/check-pages.cjs`,
`tests/profile.cjs` (set `BASE`), `tests/features.cjs` (against a build of the fixture made by `tests/fixtures/make-data.mjs`, see its header), and `npm run test:schema` without a server.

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
