---
name: design-extractor
description: Extract a design language (CI) from reference material such as game UI screenshots, HUD recordings or a website into design/DESIGN.md and design/tokens.css. Use when asked to extract, derive or update a CI, design system, style guide or design tokens from references, or to restyle the app "like" a reference.
---

# Design extractor

Turns references into a written design language: `design/DESIGN.md` (the rules, each with its evidence) and `design/tokens.css` (the values as CSS custom properties). The first target is the HITMAN World of Assassination UI and HUD.

Every value is **measured** from a reference and cited to it. A value nobody measured is marked `unverified`, the same way the guide marks route facts.

Extraction ends at the two files. Applying them to `src/styles/global.css` is its own piece of work, done when he asks for it.

## Steps

1. **Collect references** into `design/refs/`, one file per screen, named after the screen (`menu-destinations.png`, `hud-ingame.png`, `challenge-popup.png`). Sources, best first: his own screenshots or recordings; official IOI press material; wiki screenshots. From a recording take frames with `ffmpeg -ss <time> -i <video> -frames:v 1 <out>.png`. Use lossless or high-bitrate frames: compression shifts colours.
   Done when every surface in the checklist below has at least one reference, or is listed in DESIGN.md as "no reference yet". If the folder is empty, ask him for screenshots before anything else.

2. **Look at every reference** with the Read tool, at full size and then cropped to each UI region. Write down what is there before measuring anything: which regions, what each is made of, what repeats.

3. **Measure.**
   - Colour: `python3 .claude/skills/design-extractor/palette.py <images> --crop X,Y,W,H --swatch <out>.png` on a crop that holds only UI, never gameplay behind it. Translucent panels take their colour from the scene: measure them over several different backgrounds and record base colour plus opacity.
   - Type: case, weight, width, letter-spacing, and size as a share of the frame height. Name the nearest open-licence typeface and say why.
   - Geometry: corner radius, border weight, padding, gaps, and the grid, as shares of the frame height, then mapped to a rem scale.
   - Motion, from recordings only: what moves, how long, which easing.
   Done when every row of the checklist has a value with its reference file and crop, or is marked `unverified`.

4. **Name the rules.** Collapse measurements into roles (surface, text, accent, state colours; type scale; spacing scale) and into the few principles that make the look recognisable, each stated as something a new component can be checked against.

5. **Write `design/tokens.css`**: one `:root` block, role names, the existing variable names of `src/styles/global.css` kept where the role is the same so a later switch is a file swap. Check text and UI colours against their surfaces for WCAG AA and record the ratios in DESIGN.md; where the game's own pairing fails, keep the game's value as a comment and ship an adjusted one.

6. **Write `design/DESIGN.md`** in the section order below, then render a specimen page from the tokens (swatches, type scale, one panel, one list row, one badge), screenshot it with Playwright next to a reference, and compare by eye. Fix what differs; say what still does.

## Checklist of surfaces

Colour: background, panel, raised panel, line, text, dim text, accent, focus or selection, success, warning, failure, disabled.
Type: display heading, section heading, label, body, number or counter.
Components: menu tile, list row, tab bar, button and key prompt, objective line, notification popup, progress bar, minimap frame, tooltip.
Geometry: corner radius, border, spacing scale, grid.
States: focused, unfocused, hover, pressed, disabled, locked, under a modal scrim.
Elevation: shadows and layering, or their measured absence.
Iconography: style, frame, size, colour on each surface.
Voice: case rules, how numbers, units and option values are written.
Imagery: how photos are cropped, tinted and overlaid with text.
Motion: transitions, popups, selection.
Screens, for a game: main menu and every top tab, every Options page including Controls and key bindings, planning and loadout, the HUD in calm and alert states, map, pause, dialogs, mission end, loading, save list.

## DESIGN.md sections

1. Principles (three to six, checkable)
2. Colour roles (table: role, value, contrast, evidence)
3. Typography
4. Spacing and geometry
5. Components (one short spec each, with the reference crop)
6. Imagery
7. Motion
8. Mapping to this app (which guide element takes which component: run cards, step list, status rail, map pins, save slots)
9. Completeness check: a table with one row per checklist line, each `measured`, `covered`, `not present in the source`, `no reference` or `unverified`, with its reference. The extraction is whole only when no row is left without a status.
10. Open points (everything `unverified` or `no reference`, and what would close each)

## Boundaries

This is a fan guide with its own identity *based on* the game's UI. Extract the language: proportions, colour roles, type character, layout logic. The game's own assets stay in the game: its logo and wordmarks, icon artwork, UI textures and its licensed typefaces are described in DESIGN.md but never copied into the repo; use open-licence typefaces and the app's own icons (one generic icon per link type, as CLAUDE.md says). Reference images he did not make himself stay out of git (`design/refs/*.jpg` and `*.png` are ignored); `design/refs/SOURCES.md` records their origin, date and the file names DESIGN.md cites, so the set can be restored. Sites that refuse automated access are left alone: he downloads from them in his own browser and uploads the files.
