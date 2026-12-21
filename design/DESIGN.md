# Design language: HITMAN World of Assassination UI

Extracted on 2026-12-21 with the `design-extractor` skill from 92 screens of HITMAN 3 (game version 3.11.0, March 2021); sources and file names are in `refs/SOURCES.md`. Values are in `tokens.css`. Sizes are pixels in a 1600 px wide, 1024 px high frame unless a unit is given. Anything marked **unverified** was not measured.

This is the guide's own identity *based on* the game's UI. The game's logo, emblems, icon artwork and typeface are described here and not copied.

## 1. Principles

1. **One accent, and it means "here".** Red (`#fa000e`) fills whatever is selected or focused: the active tab, the focused row, the chosen tile's label, the confirm button. It also marks targets and alerts. Nothing is red for decoration. Check: a screen has one red fill per focus level.
2. **Square, flat, edge to edge.** No rounded panels, no shadows, no outlines around panels. Shapes are separated by a 3 px gap or by a change of fill. Only key caps and icon frames have a small radius.
3. **Slate over photograph.** Menus sit on a full-screen location photograph darkened to near black; panels are translucent blue-grey slate on top, so the place always shows through. Depth comes from opacity, never from shadow.
4. **Heavy, tight, upper case.** Navigation, labels and titles are bold capitals in a tight grotesque. Sentence case is kept for running text and title case for names of challenges and items.
5. **Kicker above title.** Every named thing is two lines: a small grey category ("CAMPAIGN", "POISON", "Assassination") over a large white name, beside a boxed icon.
6. **White is the second highlight.** A solid white bar with black text marks the thing being announced (rating title, personal best, XP total). Progress is white on a grey track.

## 2. Colour roles

| Role | Token | Value | Contrast | Evidence |
| --- | --- | --- | --- | --- |
| Background | `--bg` | `#0b0f10` | | options, mid screen; `#192229` at the top, `#050608` at the bottom |
| Navigation strip | `--strip` | `#1c262f` | white 15.4:1 | options, featured (same value on both) |
| Panel | `--panel` | `#2d3039` | white 13.2:1 | dialog panel, cancel button, empty tile |
| Raised panel | `--panel2` | `#3e4148` | white 10.2:1 | item: tile image area |
| Track | `--track` | `#363940` | | score: challenge bar track |
| Text | `--text` | `#ffffff` | 19.3:1 on bg | options rows |
| Dim text | `--dim` | `#b9bdc2` | 7.0:1 on panel | game uses `#c4c4c4` (options sidebar, unfocused); slightly darkened |
| Disabled | `--disabled` | `#5c6063` | 3.0:1 on bg | options: greyed "GAMEPLAY" label; never for text that must be read |
| Accent | `--accent` | `#fa000e` | white 4.1:1 | identical on tab, row, tile, chip, confirm button, "HUNTED" bar, level selector |
| Accent, small text | `--accent-small` | `#e0000c` | white 5.0:1 | adjusted: the game's pairing fails AA under 18 px bold |
| Accent as text | `--accent-text` | `#ff6b73` | 4.8:1 on panel | adjusted: game red text on dark is 3.2:1 (score headings) |
| Accent under scrim | `--accent-dim` | `#7d0006` | white 11.2:1 | dialog: tab and row behind the modal |
| Positive | `--ok` | `#32ff49` | 14.3:1 on bg | featured: "ONLINE - LEVEL 33" (brightest pixel, approximate) |
| Warning | `--warn` | `#fec900` | black 13.6:1 | hud-alert: "HOSTILE AREA" bar |
| Info | `--info` | `#00ffdc` | 15.0:1 on bg | hud-alert objective icon, map agency pickup (brightest pixel, approximate) |
| Inverse bar | `--inverse` | `#ffffff` | black 21:1 | score: title bar, time box |
| Map fill | | `#767f86` | | map: floor plan |

Panels over artwork are translucent: the same chip reads `#4e4943` over a warm photograph (item) and near `#2d3039` over the dark menu. Opacities in `tokens.css` are estimates, **unverified**.

## 3. Typography

- **Typeface:** a tight neo-grotesque with a single-storey feel in heavy weights. Its name is **unverified**. Stand-in: Inter Tight (open licence), weights 500, 700, 800, letter-spacing `-0.01em`.
- **Case:** capitals for tabs, chips, list rows, sidebar entries, page titles, status bars. Sentence case for descriptions, key prompts and key-binding names. Title case for challenge and item names in detail view.
- **Numbers:** proportional, bold; a unit follows in the same weight ("6,000 XP", "9 / 20"). Option values sit in square brackets: `[ON]`, `[FULL]`, `[20]`.

| Role | Size | Share of frame height | Weight, case | Evidence |
| --- | --- | --- | --- | --- |
| Page or selection title | 44 | 4.3% | 800, caps | featured "STORY", item |
| Dialog title | 38 | 4.2% (900 px frame) | 800, caps | dialog |
| Kicker | 19 | 1.9% | 500, caps, dim or white | featured "CAMPAIGN" |
| List row, sidebar | 21 | 2.1% | 700, caps | options |
| Tab, chip, tile label | 16 | 1.6% | 700, caps | options tabs, item chips |
| Body, description | 15 to 16 | 1.5% | 500, sentence | options right column |
| Key prompt | 14 to 15 | 1.4% | 600, sentence | bottom left of every menu |
| Micro label | 9 to 10 | 1% | 700, caps | "ONLINE - LEVEL 33", "MASTERY 8/20" |

## 4. Spacing and geometry

- **Page margin:** 68 px left and right, 4.25% of the width. Everything starts on that line: tabs, sidebar, tiles, title, key prompts.
- **Row unit:** 55 px (5.4% of the height). The navigation strip, a list row, a sidebar entry, a tile's label strip and a dialog button are all one row unit high.
- **Tab:** 290 px wide (18% of the width), icon 26 px, 12 px to the label. The strip runs the full width behind the tabs.
- **Gaps:** 3 px between tiles and between chips; 10 px between dialog buttons; no padding box around groups.
- **Chips:** 26 px high, 17 px horizontal padding.
- **Radius:** 0. Key caps and icon frames about 4 px.
- **Lines:** 1 px solid white for legend rules; 1 px dotted for score table rows; a 3 px red vertical line as the scroll indicator.
- **Layout:** three columns on settings screens (sidebar 20%, list 37%, description 31%); a tile mosaic on hub screens with one large tile and smaller ones; the title of the current selection repeated large under the mosaic; key prompts bottom left, player badge bottom right.

## 5. Components

- **Navigation strip:** full-width slate band; tabs are icon plus caps label; the active tab is a solid red block the full height of the strip. Hints for the paging keys float above its ends. (options, featured)
- **Sidebar list:** boxed outline icon plus caps label, one row unit apart; the focused entry is a red block; entries outside focus are dim. (options)
- **Settings row:** caps label left, value right in brackets; a toggle adds a small pill with a red dot at the on side; a slider is a thin line with a knob and the number in brackets. The focused row is red across its whole width, and its explanation appears in the right column with "Default value: …" last. (options, audio)
- **Key-binding row:** action name in sentence case, key in bold; only the key cell turns red when focused. (keys)
- **Tile:** photograph with a slate label strip at the bottom holding icon, kicker and name. Selected: the strip turns red and the tile grows a little past its neighbours. Locked or unavailable: photograph desaturated and darkened. (featured, challenges)
- **Chip row (category filter):** flat slate chips, caps, with counts ("FEATS 3 / 17"); the active one is red. (item, challenges)
- **Detail header:** white boxed icon 64 px, kicker, large title. (featured, item, challenges)
- **Reward block:** a dotted vertical rule, "Rewards", then a dim unit label over a bold value ("XP", "+4000"). (challenges)
- **Completion mark:** a white square with a black tick in the tile's lower left. (challenges)
- **Button stack (dialog):** slate panel with title and text; full-width buttons under it, one row unit high, icon plus caps label; the default is red. The rest of the screen is dimmed. (dialog)
- **Key prompt:** a light grey key cap with dark text, then the action in white. A row of them, bottom left. (every menu)
- **Player badge:** round emblem, a thin vertical rule, name over a green status line; on mission screens a thin mastery bar with "MASTERY 8/20" and remaining XP. (featured, item)
- **Progress:** solid 4 px white bar on a grey track for mastery; a segmented bar for the profile level; a white-filled strip with the label inside for challenge completion. (score)
- **Announcement bar:** solid white, black caps text, full width of its column. (score)
- **Score table:** caps section head with the total right-aligned; rows in small text divided by dotted rules. (score-detail)
- **HUD objective list:** top left; a small coloured square icon then the text: red and caps for targets, teal and sentence case for opportunities. (hud)
- **HUD status tags:** a red bar above the minimap ("HUNTED", with "!") and a yellow bar with black text below it ("HOSTILE AREA"). (hud-alert)
- **HUD inventory bar:** a translucent slate band across the bottom; the held item's name large and bold, ammunition as a big number with a small "/28", a red tag "Illegal Item". (hud)
- **World prompt:** a small white rounded square with the key, then the action in small caps, drawn in the scene. (hud-alert)
- **Map:** flat grey floor plan on the dimmed scene; legend left under a thin rule with square colour-coded icons; level list right with the current level as a red block. (map)

## 6. Imagery

Full-bleed location photographs behind hub screens, darkened and cooled so white text holds; a soft vignette. Tile photographs are cropped tight on a person or object. Unavailable content is shown in greyscale. Icons are single-colour line glyphs inside a square frame, white on dark or dark on white when selected.

## 7. Motion

**Unverified.** The references are stills. Nothing here is measured; `tokens.css` carries a neutral 120 ms placeholder.

## 8. Mapping to this app

| Guide element | Takes | Note |
| --- | --- | --- |
| Top navigation (units, sections) | Navigation strip | active section as the red block |
| Run cards on a unit page | Tile with slate label strip | run number as kicker, run name as name |
| Step list | Settings rows | current step is the one red row; step detail in a right column on wide screens |
| Step and page titles | Detail header | type icon in the white box; one generic icon per link type stays the rule |
| Challenge lists | Chip row with counts, tiles with completion mark | |
| Status rail | HUD objective list and status tags | `alive` and `kills` as objective lines; warnings as the yellow tag |
| Save slots | Key prompts | slot number in the key cap |
| Mastery and XP | Player badge bar, 4 px progress | |
| Map panel | Map screen | legend left, floor list right with the red current floor |
| Entity colours (`--c-target` and so on) | keep the app's own palette | the game has only red, teal, yellow, green and white; fourteen link types need more hues. Align `--c-target` with `--accent` and `--c-poi`/`--c-pickup` with `--info`. |
| `unverified` warnings | Warning yellow bar, black text | |

## 9. Completeness check

Every surface of the skill's checklist, against the references:

| Surface | Status | Reference |
| --- | --- | --- |
| Colours: background, panel, raised, track, text, dim, disabled, accent, positive, warning, info | measured | section 2 |
| Colours: line, focus ring, failure distinct from accent | not present in the game | lines are gaps; focus is the red fill; failure uses the accent |
| Type: title, kicker, row, label, body, prompt, micro, numbers | measured | section 3 |
| Typeface identity | **unverified** | |
| Main menu, destinations, campaigns, career, store | covered | featured and neighbours |
| Options: Gameplay, Audio, Key bindings, Privacy, Quit | covered | options, audio, keys, dialog |
| Options: Controls (gamepad layout), Mouse & Keyboard, Graphics, Language | **no reference** | sidebar entries visible, their pages are not in the set |
| Planning, briefing, loadout, item select, starting location, difficulty | covered | planning, item |
| HUD: objectives, minimap, status tags, inventory, world prompts, instinct, camera | covered | hud, hud-alert |
| HUD: challenge-completed popup, picture-in-picture, weapon wheel, subtitles | partly | one distraction frame; no popup close-up |
| Map, intel, mission stories, in-game challenges | covered | map |
| Pause menu, mission failed, replan dialog | covered | pause |
| Mission end: rating, detailed score, challenge XP roll-up, unlock tiles | covered | score, score-detail |
| Loading screen, save/load slot list | **no reference** | |
| States: focused, unfocused, disabled, locked, under scrim | measured | |
| States: hover (mouse), pressed | **no reference** | stills taken with keyboard focus |
| Elevation and shadow | measured as absent | |
| Imagery | described | section 6 |
| Motion | **unverified** | stills only |
| World of Assassination era changes (2023 onward), Freelancer | **no reference** | set is HITMAN 3 at launch; the visual language is the same in his own play, the menu structure differs |

## 10. Open points

1. Typeface name and exact weights.
2. Panel and strip opacities (need the same panel over two known backgrounds, or his own lossless screenshots).
3. Teal and green are brightest-pixel readings from JPEG; confirm from a lossless capture.
4. The four Options pages without a reference, the loading screen and the save list.
5. Motion: needs a recording.
6. A current World of Assassination capture to confirm nothing changed in colour or type since 2021.
