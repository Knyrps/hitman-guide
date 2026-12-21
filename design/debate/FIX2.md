# Final fix list after test round 2 (lead's consolidation; binding)

Sources: test2/ux/test2-ux.md, test2/player/test2-player.md, test2/po/test2-po.md (screenshots and scripts beside each; read all three). Everything the reports list as good "must not be touched" stays. Two agents work in parallel: the PLAY agent does section P, the PAGES agent does section G. Each keeps to its own files; shared files (js/shell.js, css/ci.css) are re-read immediately before each small edit.

## Icons outside the map (both agents; owner's rule: no HITMAPS icons outside the map where it can be avoided)
The PLAY agent adds ONE function to js/shell.js FIRST, before anything else, in a marked block: `HG.linkIcon(entity)` returning a wiki icon path for an entity shown outside the map: item → by its kind where the data says (pistol → wiki/pistol, sniper rifle → wiki/sniper, poison or syringe → wiki/poison, explosive → wiki/explosive, melee → wiki/melee, container or briefcase → wiki/container, tool/lockpick/crowbar/key and similar → wiki/tool), otherwise wiki/inventory; object or interactable → wiki/tool; shortcut → wiki/exit; everything that already has a wiki icon keeps it. Loadout slots use the same function for the item in the slot (the syringe shows wiki/poison, not a wrench). Only the conditions "spotted" and "cameras" keep HITMAPS icons outside the map (owner's decision). The PAGES agent uses HG.linkIcon in its pages as its LAST item (Glossary, Unlocks, pin cards outside the canvas); on the map canvas itself HITMAPS symbols stay.

## P. Play screen (PLAY agent: play.html, js/play.js, css/play.css, js/conditions.js, js/map.js, tools/check.cjs)
P1 BLOCKER. Hover card: try a fine grid of positions in the map column, then a compact card without the picture, before docking. If it must dock, it sits on the half of the step body away from the hovered link and never covers that link. Verify on every link of Whittleton Runs 1 and 2 at all six widths: 0 cards over a pin, 0 over the hovered link, docking under 10% of links at 1200 and 1024.
P2 BLOCKER. "In this step": picture tiles only for people, disguises and items that have a real picture; places, areas, objects and exits are one wrapping row of 32px chips (icon plus name). The body shows a fade at its bottom edge whenever it overflows, and no tile is ever drawn under the ticks block or the buttons.
P3 BLOCKER. Phone: every pop of a step is reachable: the ticks block shows up to 3 rows and scrolls inside with a visible "+n more" cue; nothing is cut without a cue (Whittleton Run 1 step 12).
P4 BLOCKER. Units without real mastery (the Sniper Assassin maps, as in the current app): no mastery line, badge, track or "XP to mastery" anywhere.
P5 BLOCKER. The mastery badge in the top strip recounts from ticks like the debrief and Unlocks do.
P6 BLOCKER. Finished page: counts include what the profile baseline already has plus ticks ("27 challenges · 47,000 XP"), no tile that shows 0, primary button on one centred line with its Enter key cap.
P7 BLOCKER. Phone map: under 600px one "Floor n" button that opens the floor list, and no zoom buttons (pinch zooms); nothing overlaps.
P8. "+n more rules": when open over the map, the map view is refitted to the free area below it so the destination pin stays visible; on the phone it is a full sheet.
P9. Overview: Enter starts or continues the run; the start button shows the Enter key cap. Mission picker matches without accents and on any word ("sgail" finds Isle of Sgàil).
P10. Toasts never cover a tick row (phone: above the bottom bar and below the ticks block is not possible, so show it at the top of the detail). Pressing T twice keeps an Undo for both.
P11. Head height is one value per run (the tallest head of that run), not a global 196px. Unverified text appears once at every width; "No marker" appears once. Briefing tabs stay on one line at 390 (shorter labels or a scrolling row). The keep-alive popover at 768 stays inside the map column. Loadout labels wrap, never truncate. A "Skip to step controls" link is the first tab stop.

## G. Other pages (PAGES agent: index.html, js/home.js, challenges, unlocks, mappage, glossary, achievements, js/pages-common.js, css/pages.css, tools/check-pages.cjs)
G1 BLOCKER. Journey bar: every location always has a label at every width: the full name where it fits, else the three-letter code; where even the code does not fit under its segment, the code goes on a second label row joined to its segment by a short tick. Never blank (New York, Dubai, Chongqing, Carpathian, the three Sniper maps at 1440; Hawke's Bay at 960 and 390).
G2. Journey bar load: the count-up must never show the final value first or a negative value; the block reserves its final height before first paint (no jump from 114 to 370px).
G3. Below 1100px the journey block is at most 440px tall (32px bars, the four figures on one row or 2x2 beside the number, compact read-out), so the table's first row is no lower than about 800px at 960x1080.
G4. Home table, arrow keys below 1200: for keys, scroll the selected row to just under the toolbar with its detail panel visible below it; keep the stay-in-place correction for mouse clicks only.
G5. Challenges: the tick toast never covers a row's checkbox or name at any width; with "Open only" a group header's count matches its chip.
G6. Unlocks and Home: no mastery line for units without real mastery (Sniper Assassin maps), matching P4.
G7 (last). Icons per the rule at the top, using HG.linkIcon.

## Verify (both)
Add a measured check for each item to your test script, run the full script at all six widths, LOOK at screenshots at 1440, 960 and 390. Report per item: fixed and how verified, or not fixed and why. Do not edit src/, do not build the site, do not commit or push.
