# Icons: what the app needs and which real in-game icon covers it

Rule from the owner: only icons from the Hitman wiki and from HITMAPS stay. Everything hand-drawn goes. Where no real icon exists, nothing is drawn as a stand-in. This file names the closest real icon, or recommends text.

Checked 2026-12-21 against the whole file namespace of hitman.fandom.com (all 30,016 files listed through `api.php?action=query&list=allimages`, then filtered by size and name, plus `Category:Icons`, `Category:Hitman Icons` and searches in namespace 6). The wiki answered every request with 200. Nothing was refused, so no browser was needed.

## Format and where the files are

- `public/img/icons/wiki/*.webp`: 60 × 60 px, RGBA, lossless WebP. The 17 icons already in the repo turned out to be pixel-identical to the wiki's `Icon-*.png` files (checked on target and exit). The new ones use the same conversion. The two sources larger than 60 px (`Icon-Complication.png` at 200 px, `Method-icon-2021.png` at 230 px) were scaled down with Lanczos.
- `design/prototype/assets/icons/wiki/`: a copy of all 28 wiki icons (the 17 old ones plus the 11 new ones).
- HITMAPS icons stay at `public/img/icons/hitmaps/*.webp` (32 × 32). They were not copied into the prototype folder. Several needs below point to them.

### New wiki icons added in this pass (11)

| File | Wiki source file page | What it is in the game |
| --- | --- | --- |
| `wiki/briefing.webp` | https://hitman.fandom.com/wiki/File:Icon-Briefing.png | Briefing (clapperboard) |
| `wiki/complication.webp` | https://hitman.fandom.com/wiki/File:Icon-Complication.png | Complication (maze), the game's symbol for a restriction in contracts and escalations |
| `wiki/method.webp` | https://hitman.fandom.com/wiki/File:Method-icon-2021.png | Kill method (skull), HITMAN III contract/escalation condition. Its style differs a little: a filled grey box, not a white outline |
| `wiki/container.webp` | https://hitman.fandom.com/wiki/File:Icon-Container.png | Container (briefcase) inventory category |
| `wiki/mission-story.webp` | https://hitman.fandom.com/wiki/File:Icon-Mission_Story.png | Mission Story (light bulb) |
| `wiki/special.webp` | https://hitman.fandom.com/wiki/File:Icon-Special.png | Special (star), used for escalations and featured content |
| `wiki/pistol.webp` | https://hitman.fandom.com/wiki/File:Icon-Pistol.png | Pistol weapon category |
| `wiki/sniper.webp` | https://hitman.fandom.com/wiki/File:Icon-Sniper.png | Sniper rifle weapon category |
| `wiki/poison.webp` | https://hitman.fandom.com/wiki/File:Icon-Poison.png | Poison item category |
| `wiki/explosive.webp` | https://hitman.fandom.com/wiki/File:Icon-Explosive.png | Explosive item category |
| `wiki/variable-scope.webp` | https://hitman.fandom.com/wiki/File:Icon-Variable_Scope.png | Weapon perk "Variable scope" (magnifier with 2x) |

The existing 17 come from the same family: `File:Icon-Assassination.png`, `Icon-Character`, `Icon-Classic`, `Icon-Discovery`, `Icon-Disguise`, `Icon-Exit`, `Icon-Intel`, `Icon-Inventory`, `Icon-Location`, `Icon-Melee`, `Icon-Mission`, `Icon-Objective`, `Icon-Smuggled_Item`, `Icon-Start_Location`, `Icon-Target`, `Icon-Tool` and `Icon-Walkthrough` (all `.png`, 60 × 60, in `Category:Icons`).

**Licence note (applies to every row):** none of the file pages states a licence. They carry only `[[Category:Icons]]` or nothing. The artwork is IO Interactive's game UI, hosted by fan uploaders on the Hitman wiki (Fandom). Fandom's CC BY-SA covers the wiki's text and does not clearly cover game assets. The new icons are used on the same basis as the 17 already in the repo: a non-commercial fan guide, credited to IO Interactive / Hitman wiki. HITMAPS icons: © HITMAPS / IO Interactive, used as before.

## Need → icon

Verdicts: **real** means a real icon that fits. **closest** means a real icon, but a loose fit. **none** means no real icon exists on the wiki or among the HITMAPS icons in the repo.

| # | Need | Verdict | File | Source file page | Note |
| --- | --- | --- | --- | --- | --- |
| 1 | Save | none | (none) | (none) | The wiki has no save, load or floppy icon from the game. The game's own save menu is text slots with thumbnails. Recommendation: a slot-number chip ("1", "2" … "5") and the word SAVE, no icon |
| 2 | Load | none | (none) | (none) | As for Save: text "LOAD SLOT n" |
| 3 | Quick save | none | (none) | (none) | As for Save: key cap plus text (the game shows key hints as caps) |
| 4 | Condition: alive (keep alive) | real | `wiki/character.webp` | File:Icon-Character.png | People icon |
| 5 | Condition: kills | real | `wiki/target.webp` | File:Icon-Target.png | "Kill only the targets" |
| 6 | Condition: seen | closest | `hitmaps/blend-in.webp` | HITMAPS "Blend in" | The wiki has no eye, witness or spotted HUD icon. Alternative: text only |
| 7 | Condition: bodies | closest | `hitmaps/hiding-spot.webp` | HITMAPS "Hiding spot" | The wiki has no "body found" HUD icon |
| 8 | Condition: cameras | real | `hitmaps/camera.webp` | HITMAPS "Camera" | (`hitmaps/destroy-evidence.webp` is for the evidence step) |
| 9 | Condition: clothes | real | `wiki/disguise.webp` | File:Icon-Disguise.png | |
| 10 | Condition: weapon (kill with) | real | `wiki/method.webp` (new) | File:Method-icon-2021.png | The game's own "kill method" condition icon |
| 11 | Condition: exit | real | `wiki/exit.webp` | File:Icon-Exit.png | |
| 12 | Mark: allowed (ok) | none | (none) | (none) | No in-game tick on the wiki. `File:Yes.png` is a wiki template graphic, not from the game. Recommendation: no mark; "allowed" is the absence of a mark, shown in a dim style |
| 13 | Mark: forbidden (no) | real | `wiki/complication.webp` (new) | File:Icon-Complication.png | The game's symbol for a restriction. Alternative: `hitmaps/frisk.webp` (a no-entry circle, but HITMAPS uses it for frisk points) |
| 14 | Mark: required (must) | real | `wiki/objective.webp` | File:Icon-Objective.png | Note: it is also the challenge icon today |
| 15 | Next | real | `hitmaps/passage.webp` | HITMAPS "Passage" | Arrow in a circle |
| 16 | Back | none | (none) | (none) | No left-pointing arrow on the wiki or in HITMAPS. (`File:Metro_back.png` is a Fandom skin asset.) Recommendation: text "BACK", or the passage icon mirrored with CSS `scaleX(-1)` (that is a transform, not a drawing; the owner decides) |
| 17 | Step list | real | `wiki/mission-story.webp` (new) | File:Icon-Mission_Story.png | The game's step-by-step guided list. Alternative: `wiki/walkthrough.webp` |
| 18 | Map | real | `wiki/location.webp` | File:Icon-Location.png | |
| 19 | Floor up | real | `hitmaps/up-stair.webp` | HITMAPS "Up stair" | |
| 20 | Floor down | real | `hitmaps/down-stair.webp` | HITMAPS "Down stair" | |
| 21 | Zoom | real | `wiki/variable-scope.webp` (new) | File:Icon-Variable_Scope.png | A magnifier with "2x" |
| 22 | Search | closest | `wiki/variable-scope.webp` | File:Icon-Variable_Scope.png | No plain magnifier on the wiki. `hitmaps/destroy-evidence.webp` is a magnifier too, but it carries the evidence meaning on the map. Recommendation: a search field with a placeholder text, no icon, so it does not clash with zoom |
| 23 | Menu | none | (none) | (none) | Keep the text button "MENU" |
| 24 | Close | none | (none) | (none) | Text "CLOSE", or a key cap (Esc), the way the game shows key hints |
| 25 | Export | none | (none) | (none) | Text "EXPORT" |
| 26 | Unverified warning | closest | `hitmaps/distraction.webp` | HITMAPS "Distraction" | An exclamation-mark diamond, but on the map it means a distraction. Recommendation: a text tag "UNVERIFIED" in the warning colour. The Absolution HUD graphics `File:Suscpicious.PNG` and `File:Curious.PNG` are screenshots with background, from another game |
| 27 | Challenge popped / tick | closest | `wiki/objective.webp` | File:Icon-Objective.png | The challenge icon in a "done" style (filled or red). The wiki has no tick from the game |
| 28 | Optional | closest | `wiki/special.webp` (new) | File:Icon-Special.png | The star means bonus/special in the game. Recommendation: keep the text badge "OPTIONAL" |
| 29 | Locked (mastery too low) | real | `hitmaps/locked-door.webp` | HITMAPS "Locked door" | A padlock. `File:Challenge_Locked.png` (Absolution, 12 × 20) is not a padlock. The game itself shows locked tiles desaturated, which can be done with CSS on the tile |
| 30 | External source link | none | (none) | (none) | Text, e.g. "WIKI ↗" in the type, or the source name |
| 31 | Briefing | real | `wiki/briefing.webp` (new) | File:Icon-Briefing.png | |
| 32 | Overview | real | `wiki/mission.webp` | File:Icon-Mission.png | |
| 33 | Loadout: starting location | real | `wiki/start-location.webp` | File:Icon-Start_Location.png | |
| 34 | Loadout: suit | closest | `wiki/disguise.webp` | File:Icon-Disguise.png | The wiki has no separate suit icon |
| 35 | Loadout: concealed weapon | real | `wiki/pistol.webp` (new) | File:Icon-Pistol.png | |
| 36 | Loadout: gear | real | `wiki/tool.webp` | File:Icon-Tool.png | For a gear slot holding a case: `wiki/container.webp`; a rifle: `wiki/sniper.webp`; poison: `wiki/poison.webp`; explosive: `wiki/explosive.webp` (all new) |
| 37 | Loadout: smuggled item | real | `wiki/smuggled-item.webp` | File:Icon-Smuggled_Item.png | Agency pickup on the map: `hitmaps/agency-pickup.webp` |

Counts: 37 needs. 21 have a real icon that fits, 7 only a closest real one, and 9 have none (save, load, quick save, allowed mark, back, menu, close, export, external link).

## Candidates looked at and rejected

| File | Why not |
| --- | --- |
| `Yes.png`, `No.png`, `Neutral.png` | Wiki template graphics (green tick, red cross, dash), not from the game |
| `Metro_back.png` | Fandom skin asset |
| `World_Map_Icon.svg` | From Wikimedia Commons |
| `POI_ICON.png` | Point of Interest icon from Codename 47 to Blood Money |
| `Challenge_Locked.png` | Absolution, 12 × 20, not a padlock |
| `Question_Mark.png` | Absolution portal graphic |
| `Suscpicious.PNG`, `Curious.PNG`, `Securitycamera_Absolution.jpg` | Absolution screenshots with background |
| `Small_Hitman_Emblem.png`, `Icon-Master.png`, `Icon-Intel_Dim.png`, `Hidden-stash-icon-2018.png`, `Starting-location-icon-2018.png` | Real, but no need for them (logo, Master difficulty, a dimmed intel icon, and a duplicate of HITMAPS agency-pickup and of the existing start-location) |

## Hand-drawn SVGs in src/ and what replaces each

| Where | What | Replace with |
| --- | --- | --- |
| `src/lib/icons.ts:12` (`SAVE`) and `:23` (the `<svg>` fallback in `iconHtml`, used for links of type `save`) | Floppy outline | No real icon (need 1). Show the slot number as a text chip, e.g. "SLOT 2", and drop the SVG. `iconFile` already returns null for saves |
| `src/pages/[map]/index.astro:362` `alive` | Heart | `wiki/character.webp` |
| `src/pages/[map]/index.astro:363` `kills` | Crosshair | `wiki/target.webp` |
| `src/pages/[map]/index.astro:364` `seen` | Eye | `hitmaps/blend-in.webp` (closest) or text only |
| `src/pages/[map]/index.astro:365` `bodies` | Person bust | `hitmaps/hiding-spot.webp` (closest) |
| `src/pages/[map]/index.astro:366` `cameras` | Video camera | `hitmaps/camera.webp` |
| `src/pages/[map]/index.astro:367` `clothes` | Shirt | `wiki/disguise.webp` |
| `src/pages/[map]/index.astro:368` `weapon` | Pistol | `wiki/method.webp` |
| `src/pages/[map]/index.astro:369` `exit` | Door with arrow | `wiki/exit.webp` |
| `src/pages/[map]/index.astro:379` mark `ok` | Tick | No mark (need 12) |
| `src/pages/[map]/index.astro:379` mark `no` | Cross | `wiki/complication.webp` |
| `src/pages/[map]/index.astro:379` mark `must` | Exclamation mark | `wiki/objective.webp` |
| `src/pages/[map]/index.astro:380–381` | The `<svg class="sico">` / `<svg class="smark">` wrappers that draw the two above | `<img>` of the files above |

Searched as well, and not icons: `src/styles/global.css:283` (`::after` with the text "optional", a text badge), `:173` (`.pin.big::after`, the pulsing highlight ring of the active pin), `:375` (the bright edge of the progress bar). There are no `data:image/svg` URIs and no other `<svg>`/`<path>` anywhere in `src/` (`.astro`, `.ts`, `.css`). Buttons such as Back, Next, Menu, Close, Overview and Briefing are text today.

## What the owner would have to supply himself

Nothing was blocked on the wiki. The 9 "none" needs do not exist as files on the wiki at all. The only route to real icons for them would be the game itself: his own screenshots of the pause menu (save/load) or of HUD states. That is his call. Until then, use the text treatments named above.
