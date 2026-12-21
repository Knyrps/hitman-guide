# Fix list after test round 1 (lead's consolidation; binding)

Sources, read all three before starting: test1/ux/test-ux.md, test1/player/test-player.md, test1/po/test-po.md (each with screenshots and scripts beside it). Where this list and a report differ, this list wins. Everything the reports list under "works well, do not change" stays.

## A. Bugs
1. After ticking a challenge with the mouse, keys stop working: a checkbox must not count as typing; blur it after the change.
2. After clicking zoom or dragging the map, arrow keys pan the map and steps stop: Leaflet `keyboard: false`, blur the map on pointer up.
3. Overview then Briefing from mid-run returns to step 1: the return step must survive any chain of O and B.
4. Keys 1 to 5 jump to the LATEST save of that slot at or before the current step (reused quick slots), not the first.
5. Each step change pushes a history entry, so browser Back goes to the previous step and never leaves the app after the first step.
6. A floor chosen by hand survives a window resize. After a manual zoom or pan a "Re-centre" chip appears beside "Back to step floor".
7. Kicker says "Start at" only on the first step of a run; later steps without a previous place say "Go to".
8. Escalations must not say "optional after step 0". Quick saves read "[4] QUICK SAVE" and have ONE colour treatment everywhere (list, Coming up, event bar, slot bar): slate bar with white text, so fixed saves (white bar) stay distinct. Current floor cell shows one number. Unverified text appears once on the phone. Unlock name in a tick row wraps instead of being cut. "Coming up" shows 3 steps regardless of dividers between them. Timeline save and load ticks are 3px.
9. After a click in the drawer or in "Coming up", focus moves to Next.

## B. Things that cover or lose content
10. Hover card: must never intersect the pin it highlights. Place it in the map column at the corner farthest from that pin and verify by measurement on every link of Whittleton Run 1 at 1440, 1024 and 960; if no free corner exists, show the card docked at the bottom of the step detail body instead.
11. A step without a place: keep the previous step's view and show its destination pin dimmed, with the "No marker: see text" chip; never an empty floor.
12. Step zoom: fit the previous and the current destination together and never zoom in further than a span of about 60 metres, so walls and rooms stay readable.
13. Phone: the ticks block must clear the bottom bar; test on every step.
14. Conditions as chips (under 960): the row wraps onto at most two lines; further chips collapse into a "+n" chip that opens the full list. A tap anywhere on a chip expands it; links inside a collapsed chip are not clickable. "Keep alive" is always the first chip and stays visible on every step.

## C. Sizing
15. Step body order changes: the instruction text FIRST (first sentence bold), then the full unverified text with its fallback, then note, then sources. The pinned yellow one-line unverified bar in the head stays and jumps to the full text. Reason: at 1024x768 the instruction fell below the fold on 14 steps.
16. Ticks block: sized to THIS step's ticks (0 to 3 rows, more scroll inside); when the step pops nothing the block is absent, no filler text. Back/Next keep their fixed position; only the scrolling body gets taller or shorter.
17. Conditions band: stays one fixed height per run (so the map does not jump), but capped at 30% of the map column's height: lines beyond the cap collapse into "+n more rules" which opens the full list in place of the band (click, Esc closes). Under 1200 wide use the chips form of item 14 already.
18. Units without a floor plan: the conditions go into the freed right column (list | detail | conditions), not under the run strip, so the step body keeps its height.
19. Short steps leave empty space in the body: fill it with an "In this step" block at the end of the body: the entities the step refers to (place, people, items, disguises) as small tiles with their real picture and name, each opening the hover card / glossary entry. No block when the step refers to nothing.

## D. Craft (product owner)
20. Mastery track: ONE component, 20 segments, levels already reached white, the levels this run would add outlined, current level marked. Use it in the overview under the title (with a tag where each run lands, from the route's own numbers), in the debrief ("LOCATION MASTERY 9 → 10 / 20"), and as a 4px bar in the top strip badge. Do not show an XP-toward-goal bar that reads like a level.
21. Loadout: a full-width 3 x 2 grid of tiles, each with a fixed 4:3 picture area and a two-line label strip at the same height in every tile; "Why this loadout" below the grid. When an item has no picture, show the slot's own icon large on the slate (no blue placeholder diamond).
22. Back is a visible slate button with its key cap on the LEFT; Next keeps its cap on the right; same height. Same for the briefing and debrief buttons.
23. Debrief: a white bar "RUN 1 · COMPLETE", the challenges ticked with their XP and an XP total for the run, the mastery track, the unlocks; no tiles that show 0. Finished page: what was earned in this scope, what is still open, and one primary action (next mission from the home data, or widen the scope).
24. The step kicker and the step chip must not repeat the place.

## Not to fix here
The conditions band contradicting a step (for example "keep Richard Wilson awake" on the step that kills him) and escalation level rules missing from the band come from the route DATA, which the owner has not yet decided to change. Do not paper over them in code.

## Verify
Extend tools/check.cjs with a check for every item above that can be measured (1 to 6, 10 to 14, 16 to 18), run the whole script at the six viewports, LOOK at screenshots of the loadout, debrief, finished page, a no-marker step, a rated run with the RULES popover open, and the phone. Report per item: fixed and how verified, or not fixed and why.
