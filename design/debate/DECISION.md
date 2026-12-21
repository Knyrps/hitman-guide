# Layout decision (lead, after two rounds)

Read with r1-*.md and r2-*.md in this folder. Where the four agreed, their text stands. This file settles what was open and is binding for the build and for the tests.

## Play screen

Regions never resize each other. Nothing but the highlight changes on Next, Back or a row click.

| Width | Regions |
| --- | --- |
| 1440+ | step list 288 · step detail 432 · map column (rest, at least 720) |
| 1200–1439 | list 248 · detail 400 · map |
| 960–1199 (half a monitor, the main play case) | detail 380 · map. A fixed "Coming up" block in the detail shows the next 3 steps with any save/load divider between them. Key L opens the full list as a drawer over the map's left edge. |
| 768–959 | detail 360 · map, same block and drawer; conditions as one row of chips that expand on tap |
| under 768 | no page scroll: top strip, now block, condition chips, map at 35vh, scrolling body, pinned bar BACK · STEPS · MAP · NEXT; list and map open as full-screen sheets |

No sideways scroll at any width. Above the three columns: a 44px run strip (run title, segmented step timeline with marks at saves and loads and the current step red, "optional after step N", XP to mastery 20, buttons Overview and Briefing).

**Step detail column, top to bottom:**
1. Pinned head: event bar if the step saves or loads ("[2] SAVE · TOILET" white bar, black text; "[2] LOAD · TOILET" teal filled bar, black text; quick save "[4] SAVE · quick"), kicker "Step n of N · From → To", title (1.5rem, sentence case), place and aim tags, and, if the step is unverified, ONE yellow line "Unverified: see below" that scrolls the body to the full text.
2. Body, the only part that scrolls, with a fade at the bottom edge when there is more: full unverified text with its fallback FIRST, then the step text, the note, then sources (collapsed). No "more" on the instruction itself.
3. Pinned foot: "Should pop here" ticks (44px rows on touch, 36 with a mouse; up to 3 visible, more scroll inside this block), then at 960–1199 the "Coming up" block, then Back / Next at a fixed position.

**Step list column:** constant height, own scroll. 36px rows with a mouse, 44 on touch. Save dividers white text, load dividers a teal filled line (loading the wrong slot is the costliest mistake, so LOAD is loud); branch rows after a load are indented with a side line. Past steps dim, steps beyond the needed part marked optional. The list scrolls only when the current row would leave its middle 60%.

**Map column:** a conditions band above the canvas, the canvas, a 44px save slot bar below the canvas. Only the floor switcher, zoom and the "back to step floor" chip float on the canvas, and none may cover the destination or a marked pin (test on every step).
- Conditions band: "Keep alive" first, always in words. Then each forbidden (red mark) and required (amber mark) condition, full sentence, at most two lines each, the rest on click (never hover only). All allowed conditions merge into one green line ("Fine here: other kills, being seen, cameras"). A condition whose state differs from the previous step gets a white NEW tag: this IS computable today, because each step's `status` in pins.json is the cumulative state (src/lib/data.ts merges it per leg); compare with the previous leg.
- Slot bar: five slots with key-cap numbers, label and state. The slot the current step saves to is WHITE ("save here now"), the one it loads is TEAL; red is reserved for the current step. Click jumps to the step that makes the save. A run without any save shows no bar, and the run strip says "No saves in this run" once.
- Floor: the map follows the step's floor. If he changed floor by hand on this step, it stays and a chip "Back to step floor" appears. One-floor maps show no switcher. Units without a floor plan have no map column: list and detail widen, the conditions band moves under the run strip.

**Overview, briefing, debrief** are pages that take the list and detail columns while the map stays live (overview: all route pins; loadout: start, pickup, stash highlighted; save plan: where saves are made). The briefing has tabs Objectives · Loadout · Save plan, is reachable mid-run (key B) and returns to the exact step. Loadout: six slots as tiles with the item's real picture, lock note if mastery is too low, "why this loadout" beside. Debrief: score-screen roll-up (challenges ticked, XP total, mastery before and after as a segmented bar, unlocks), static in version one, any key continues. Below 768 these are full pages.

## Shell

One 44px top strip that never wraps: brand · All maps · Achievements · unit switcher (filterable, key "/", grouped by location, shows sibling units of the current location first) · Play · Challenges · Unlocks · Map · Glossary · right: mastery badge of the current location and a utility menu with Export status. Under 960 the unit tabs collapse into a menu. Any unit within two clicks from anywhere.

## Home

"Continue" block on top (the run and step he was last on, one red button), journey bar, filter chips and sort, then the grouped table (game → location → missions; location groups fold) with a sticky 360px detail panel from 1200 up (mission facts, unlocks left, runs with done/optional state, CONTINUE RUN). Under 1200 the detail opens under the selected row. Location list as a second view is NOT built in version one.

## Other pages

Challenges: chips per category with counts, table (tick, name, what to do, XP, reward, route link), detail panel. Unlocks: mastery track 1 to 20 as a segmented bar with the current level, then tables. Map page: canvas view per CI (legend with type filters and counts top left, floors top right, search, scope switch, navigation layers, selected-pin card bottom left). Glossary: filter, chips per type, tile grid with real pictures; entry page with picture, facts, back-links, mini map. Achievements: grouped table. Status export: dialog.

## Keys

→ or N next · ← or P back · 1–5 jump to the step that makes that slot's save · T tick the first open challenge of the step, with an Undo toast · [ and ] floor down/up · L step list drawer · M map (phone) · O overview · B briefing · / unit switcher · ? key help · Esc close. NOT Space, NOT Backspace. Keys never scroll the page.

## CI exceptions accepted

36px rows with a mouse; glossary links keep the 14 entity type colours and icons; save white / load teal; step titles 1.5rem sentence case; hover card at 90% opacity with blur, opening toward the map, never over the step detail; radius 0 kept. Toasts appear at the bottom of the detail column, never over the map.

## Test criteria (every tester checks these and reports pass/fail with numbers)

1. On Next, Back and row click: bounding boxes of list column, detail head, Back/Next and map column do not change by a pixel; only the highlighted row changes.
2. On every step of Whittleton Run 1 and Run 2 at 1440x900, 1024x768, 960x1080: title, event bar, unverified line, ticks and Back/Next are inside the viewport without scrolling.
3. On every step: no floating element intersects the destination pin or a marked pin.
4. document.scrollingElement.scrollWidth <= innerWidth at 1440, 1200, 1024, 960, 768, 390.
5. "Keep alive" is present as words at every width.
6. Phone 390x844: Next is always on screen; after Next the title of the new step is on screen.
7. Units: whittleton-creek (full), whittleton-creek-escalations (no saves), himmelstein (no floor plan) all work.
8. Journeys with click counts: pick what to play from home (≤2), open briefing mid-run and return to the same step, play a save then a load branch, debrief, look up an entity mid-run and return.
9. Keyboard: every key in the list works and none scrolls the page; focus is always visible.
10. prefers-reduced-motion: no animation.
