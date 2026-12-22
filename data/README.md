# Data directory: the contract for writers

Everything the site shows comes from this folder. To write or change a guide you only need this folder and this
file. Hand-written files are YAML; comments are allowed, but keep them short. Generated files are JSON.

```
data/
  README.md                     this file
  game/                         facts shared by every map
    conditions.yaml             condition types (closed set)
    rulesets.yaml               rated rule sets (closed set)
    warnings.yaml               step warning tags (closed set)
    link-types.yaml             entity types (closed set)
    gear.yaml                   gear by what it does (closed set)
    sources.yaml                every source a step can cite, by key
    achievements.yaml           Steam achievements and the steps that pay them
    imported/wiki-images.json   GENERATED: wiki title -> picture file
  locations/<location>/
    location.yaml               the location
    <mission>/                  one mission ("unit"); the folder name is free, the id is in mission.yaml
      mission.yaml
      challenges.yaml
      entities.yaml
      guide.yaml                runs and steps
      imported/hitmaps.json     GENERATED (hand-written for the three Sniper Assassin maps): pins and floor plan facts
      imported/people-images.json  GENERATED: entity id -> picture file
  profiles/<name>.yaml          player profiles (what is done, mastery, owned gear)
  media/                        pictures, icons, floor plans; served from the site root (media/img/x.webp -> /img/x.webp)
```

Do not edit anything under `imported/` by hand (except the Sniper Assassin `hitmaps.json`, see `hitmaps: null`), and
do not edit `media/` by hand. The importers write them.

## References

Every text field is Markdown. Link an entity with `[[type/slug]]`, or `[[type/slug|label]]` to show other words. Every
mention of an item, place, person, disguise, challenge or save must be a reference: `npm run check` fails when the name of
a target, character, disguise, area, start, pickup, exit, unlock, challenge or save appears as plain text (item, object,
intel, place and shortcut names are only warnings, `npm run check -- --warn`). An unknown id fails the build.

Ids: `type/slug`, slug `[a-z0-9-]+`. `type` is one of `game/link-types.yaml`: target, npc, disguise, area, poi, object,
item, intel, start, pickup, exit, shortcut, unlock, gear, challenge, save. `gear/<key>` is a capability of `game/gear.yaml`
(see Gear by what it does); it exists in every mission without an entry in `entities.yaml`. Challenges are `challenge/<challenge id>`, saves
`save/<save id>`. Where a field takes a map place (`at`, `aim`, `marks`), `id#n` picks the n-th pin of that entity (0-based);
without `#n` the pin nearest the previous step is used.

## location.yaml

| Field | Type | Meaning |
| --- | --- | --- |
| `name` | string | Location name as in the game. |
| `region` | string | "City, Country", shown in the kicker. |
| `game` | string | Campaign that brought it: `HITMAN`, `HITMAN 2`, `HITMAN 3`, `Sniper Assassin`. Groups the home page. |
| `order` | number | Position in story order (1 = ICA Facility). |
| `hasMastery` | bool | false: no mastery line anywhere (Sniper Assassin maps). |
| `xpPerLevel`, `maxLevel` | number | Location mastery: XP per level and top level. |

## mission.yaml

```yaml
id: paris-holiday-hoarders        # unit id: used in every URL, never change it
mission: Holiday Hoarders         # mission name
kind: extra                       # story | escalations | extra
wiki: Holiday_Hoarders            # optional, Hitman wiki page
hitmaps: { game: hitman, location: paris, mission: holiday-hoarders, variant: Standard }   # or null: no HITMAPS import
mastery:                          # optional: what each mastery level unlocks (entity ids of this mission)
  - { level: 2, ref: start/kitchen }
```

Order inside a location: escalations last, otherwise alphabetical by `id`. The main mission's id is the location id.
Escalation units reuse the HITMAPS mission of the map they play on.

## challenges.yaml

A list. `{ id, name, category, xp?, reward?, summary, wiki?, crossMap? }`.
`category` as in the game menu (Assassination, Discovery, Feats, Targets, The Classics, ...). `reward`: entity id of the
unlocked item (`unlock/...` or `item/...`). `crossMap: true` for counters shared by every map (classics tiers).
`wiki` defaults to `name`.

```yaml
- { id: in-seine, name: "In Seine", category: Assassination, xp: 4000, summary: "Push Viktor Novikov into the Seine river." }
```

## entities.yaml

A list. Imported entities (areas, items, objects, starts, pickups, exits, shortcuts, intel, places from HITMAPS) need no
entry; an entry with the same id adds to or overrides the imported one.
`{ id, type?, name?, kind?, icon?, summary?, image?, wiki?, pin?, aliases?, locations? }`.
`type` and `name` are required for a new entity. `pin`: another entity id whose map pins this one uses. `aliases`: other
names the link check looks for. `image`: a file under `media/` (path without `media/`). `locations`:
`[{ floor, x, y, action?, notes? }]`.

Map pins: no pin is better than a wrong one. A person who roams, or a spot no source places, gets no `pin`/`at`; say in
the text where to look.

## guide.yaml

```yaml
intro: "..."                # overview text
rules: ["..."]              # rules for the whole map
blocks: true                # optional: written to the block rules below; Play then shows a player who has done part of a run what to skip
runs: [ ... ]
```

### Run

| Field | Type | Meaning |
| --- | --- | --- |
| `id` | string | `run-1`, `run-2`, ... Used in URLs. |
| `title` | string | "Run 1: ..." (escalations: "Escalation 1: ..."). |
| `scope` | `m20` \| `unlocks` \| `all` | Mastery 20 only, plus item unlocks, all challenges. |
| `goal` | text | What the run does. |
| `rules` | text list | Rules of this run. |
| `ruleset` | string, optional | A name from `game/rulesets.yaml`, or `none`. Absent: the run follows every rule set whose challenge of the same name it earns. |
| `requires` | requirement list, optional | What the run needs (see Requirements). |
| `status` | conditions | Standing conditions from the first step (see Conditions). |
| `levels` | list, optional | Escalation levels: `[{ level, from: <step id>, status? }]`; `status` applies from that step on. |
| `loadout` | object | `{ start, suit, pistol, gear: [two], smuggle, inCase?, notes? }`. `inCase` is what is packed in the briefcase of a gear slot (the game gives it its own slot next to the case); Play shows it in the corner of that tile. Entity ids or text with references. `suit` starting "Start disguise" is not checked against owned gear. `smuggle: null` for none. |
| `saves` | list | Fixed saves `{ id, name, captures, kind? }`. `name` is an all-caps label (BASE); `captures` says what the save holds. |
| `legs` | step list | The steps. |

### Step (leg)

| Field | Type | Meaning |
| --- | --- | --- |
| `id` | string | Unique in the run; used in URLs. |
| `do` | string | Step title (plain text, no references). |
| `text` | text | The instruction. |
| `at`, `aim` | id or `id#n` | Where to go; what to aim at. |
| `marks` | id list | When the step is about several places: they are highlighted, nothing else. One step, never one step per place. |
| `earns` | challenge ids | What pops here. Only in a step every playthrough of the run passes. |
| `towards` | challenge ids | This step counts for a challenge without finishing it (one of five kill methods, one of several discoveries). The step that finishes it has it in `earns`. See Blocks. |
| `save` | save id | Save before this step. A step with only `save` (and `text`, `at`, `do`, `note`, `unverified`, `sources`) is folded into the next step: the save, its text, its `note`, its `unverified` and its sources move there, its `do` is dropped. The build fails if such a step carries anything else (`towards`, `marks`, `requires`, `warn`...): put the save on the step that acts. |
| `load` | save id | Load this save at the start of the step (a branch). |
| `quicksave` | bool or text | Throwaway save before this step (slots 4 and 5 alternate). A text says when or why ("When the floor is calm again."). |
| `note` | text | Side note. |
| `unverified` | text | What is not confirmed, and the fallback. Every unconfirmed step needs one. |
| `sources` | keys | Keys of `game/sources.yaml`. |
| `status` | conditions | Changes conditions from this step on. |
| `warn` | list, optional | Tags from `game/warnings.yaml`: hands-full, illegal-item, frisk, trespassing, hostile-area, enforcer, unseen, timed, no-save, noise. |
| `requires` | requirement list, optional | What this step needs; shown, marked "missing" when the profile lacks it. |
| `variants` | list, optional | Other ways: `[{ requires: [...], do, text, note?, replaces: [step ids] }]`. |

**Main line and variants.** `do`/`text` is always the way for a player who owns nothing (the from-zero way). A variant is
a shortcut for a profile that owns what it `requires`. When the active profile (the built-in one plus the gear and mastery
set in the browser) meets every requirement, Play shows the variant, with the main line one click away; otherwise the
variant is not shown. `replaces`: steps of the same run that the variant makes unnecessary; they stay in the list, marked
"skip".

### Requirements

One key each: `{ gear: <key>, with?: [perks] }` (any owned item of that capability, see below),
`{ item: item/... | unlock/... | disguise/... }` (one particular thing, owned, by name), `{ mastery: n }` (location mastery),
`{ start: start/... }` or `{ disguise: disguise/... }` (a starting location or disguise start; met when the mission's
`mastery` list does not name it or names a level already reached). Loadout gear the profile does not own is added to the
run's needs automatically.

### Gear by what it does

A step rarely needs one model; it needs what the item does. Ask for the capability:

```yaml
requires: [{ gear: lockpick }]                              # any lockpick
requires: [{ gear: sniper-rifle, with: [suppressed, piercing] }]   # only rifles that have both perks
loadout: { gear: [gear/lockpick, gear/lethal-poison], pistol: gear/silenced-pistol, ... }
text: "Pick the door with your [[gear/lockpick]]."
```

Capabilities and their items are in `game/gear.yaml` (`label`, `text`, `items`: names as shown in the game, optionally
with perks). A profile meets one when its inventory holds any listed item with every perk asked for; Play then names that
item ("Lockpick: your Lockpick Mk III"). Name a particular item (`{ item: ... }`, `[[item/...]]`) only when a challenge
names it (the Janbiya, the gold idol), when it lies on the map (the hammer on the crate), or when the game fixes the
loadout. A coin never takes a gear slot: anything thrown distracts (`gear/throwable`).

### Conditions

Keys (closed set, `game/conditions.yaml`, in screen order): `alive`, `kills`, `seen`, `bodies`, `cameras`, `clothes`,
`weapon`, `exit`. A value is one of:

- `ok`: allowed (standard sentence). `"no"` (quoted): forbidden (standard sentence).
- `none`: no such condition from this step on (ends a run value).
- a sentence of the run's own: a requirement. For `kills`, `seen`, `bodies`, `cameras` write a full instruction; `clothes`
  is shown as "Wear: ...". A sentence starting with an "allowed" word (`allowedStart` in `conditions.yaml`) counts as allowed.
- `{ is: allowed | forbidden | required, say: "..." }`: explicit state; `say` optional (standard sentence when absent).
  Prefer this in new guides.
- `alive` only: a list `[{ who: "...", until: <step id> }]`. Each line shows up to the step before `until`; at `until`
  that person may die. Without `until` the line holds to the end. Always fill in `alive`.

The rule set of a run (see `ruleset`) supplies defaults: a value equal to the rule set's default is not repeated on screen,
an `ok` under a rule set that forbids it shows that the rating no longer counts.

### Saves (closed rules)

Slots 1 to 3 are only for saves that a step loads (`load:`); they are the points where paths part. A fallback in case a
step goes wrong is a quick save, never a fixed one. The one exception: a save that a step's text sends the player back
to ("if the cannon will not fire, load [[save/pre]]") stays fixed with `kind: checkpoint`. The build fails on any other
fixed save that nothing loads.

Slots 1 to 3: the run's fixed saves, assigned in order of `saves:` as they are made; at most three alive at once (a slot is
reused only when its save's last load lies behind). Slots 4 and 5: quick saves. Save ids must be unique across the
whole mission. The build fails if no slot is free.

### What goes where in a step (keep steps short)

- `do`: the step in a few words. `text`: what to do, in the order you do it, and nothing else. Aim for three sentences;
  a step that needs more is usually two steps.
- `note`: background. When the game counts the challenge, why this way and not another, what a source says. Play folds
  it behind an "i" chip (hover or click), so nothing the player must do may be only in a note.
- `unverified`: what is not known and what to do if it fails. Folded behind a yellow chip in the same way.
- `quicksave: "..."`: when to save, if it matters.

### Blocks (what a player who has done part of it still plays)

Saves and loads cut a run into blocks. A block starts at the run's start, after a `save`, or at a `load`, and ends before
the next one. The block after a save, and every block that loads that save, continue from the block that ends at it. So
a block depends on exactly the blocks on its path back to the mission start, and on nothing else. `src/lib/prune.mjs`
uses this: a block stays when one of its steps pays an open challenge (`earns`) or counts for one (`towards`); every
block on the path to it stays as setup; the rest is skipped. `npm run test:prune` shows the cases.

For that to be true, write guides so that:

- A step relies only on what happened on its own path. Never on a sibling block ("the guard you knocked out before
  the load" is gone after the load).
- `earns` sits on the step where the challenge pops. A challenge that needs things from several blocks (a counter that
  survives loads) has `towards` on every step that counts and `earns` on the one that finishes it.
- Put a save where the paths part, not earlier and not later: steps before the save are replayed by everyone who needs
  any block after it.
- One block, one purpose where the map allows it. A block that pays one challenge is skipped as soon as that challenge
  is done; a block that pays six is replayed for the last of them.
- A run may load a save of an earlier run of the same mission. Then the path to that save is setup for it.
- Something a later run needs that is not a save (a shortcut opened for good, an unlock) is a `requires` of that run,
  and the step that provides it earns the challenge or unlock it comes with.

## game/

- `conditions.yaml`: `types` (key, label, ok/no sentences, `must` prefix, icon, `fine`), `fineKeys`, `allowedStart`, `allowedWhole`.
- `rulesets.yaml`: per rule set `icon`, `def` (default state per condition), `summary`, `rules`, `hidden`, `replaces`.
- `warnings.yaml`: per tag `label` and `text`.
- `link-types.yaml`: entity type -> display name.
- `gear.yaml`: `key: { label, text, items }`; `items` is a list of names or `name: [perks]`.
- `sources.yaml`: `key: { label, url }`. Keys are global: prefix new ones with the mission (`paris-wiki-...`).
- `achievements.yaml`: `asOf`, `achievements: [{ name, text, state: plan|doubt|blocked|manual, note?, where: [{ map: <unit id>, challenge? | run? }] }]`.

## profiles/

```yaml
name: New player
asOf: 2026-12-21
checkLoadouts: false        # true: a loadout naming gear not in `inventory` fails the build
inventory:                  # any nesting of lists of names as shown in the game; `notOwned` and `mastery` lists are ignored
  pistols: [ICA19 Silverballer]
maps:                       # per unit id; a unit not listed starts at mastery 1 with nothing done
  paris: { masteryLevel: 20, xpToNextLevel: 0, done: [in-seine], progress: { saso-x12: 5/12 } }
```

The build uses `profiles/$PROFILE.yaml` (default `valentin`). `new-player` is a player with nothing done. In the browser
the reader's own ticks, positions and preferences live in one document (`hg:profile` in localStorage, version 1) and can
be exported and imported in the status dialog (top bar menu, "Export status").

## Adding a location or a mission

1. `locations/<location>/location.yaml` (new location only).
2. `locations/<location>/<mission>/mission.yaml` with `hitmaps:` set, then `npm run import` (writes `imported/` and
   `media/`); `node scripts/import-people-images.mjs` adds pictures of people and outfits.
3. `challenges.yaml`, `entities.yaml`, `guide.yaml`. A mission appears once all of them and `imported/hitmaps.json` exist.
4. After importing, check the floor plan sits under the pins (render each floor and count pins on drawn pixels).

## Commands

```bash
npm run check                         # references, unlinked names (also run by the build)
npm run build                         # check + build into dist/ (PROFILE=new-player npm run build for the from-zero view)
npx astro preview                     # serve dist/ at http://localhost:4321/hitman-guide/
npm run test:schema                   # loader test of the optional fields
BASE=http://localhost:4321/hitman-guide/ node tests/smoke.cjs       # every unit, every step
BASE=... node tests/check.cjs --vp=1440x900; node tests/check-pages.cjs; node tests/profile.cjs
node tests/fixtures/make-data.mjs /tmp/fx   # a data directory with an example of every optional field (see tests/features.cjs)
```

`DATA_DIR=<dir>` points the loader, the check and the build at another data directory (default `data/`). The optional
fields have a worked example in `tests/fixtures/features/guide.yaml`, a test copy of the Whittleton Creek escalations guide.

The loader (`src/lib/data.ts`) fails the build on: unknown references, entities or challenges; unlinked names; an unknown
condition key, warn tag, rule set, explicit state, gear key or perk; a requirement, `until`, level `from` or variant `replaces` naming
something that does not exist; a save that is loaded before it is made, a `towards` that names no challenge, a save that is declared but never made, two saves in a row, no free save slot; a marked place
without a pin; an unknown source key; a profile challenge id that does not exist; with `checkLoadouts: true`, gear not owned.
