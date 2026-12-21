# Fix list for the other pages after test round 1b (lead's consolidation; binding)

Sources, read all three first: test1b/ux/test-ux.md, test1b/player/test-player.md, test1b/po/test-po.md (screenshots and scripts beside each). Where this list and a report differ, this list wins. What the reports list as "works, must stay" stays.

## A. The journey bar (owner's priority; his decisions, in his order)
He looked at the bar as built and said: he LIKES the new design; make it "a bit fancier even", but "no glow, keep it HITMAN", and no slanted segments. So the layout stays exactly: the very large percentage with the four figures, the game names with percentage over a white rule as the scale, one segment per location, the fixed read-out under the bar. Changes:
1. Fill drawn as the game's segmented level bar: played steps as crisp white ticks (about 3px with 2px gaps), open steps as dark ticks (#363940). Replace the grey fill and the dark notch overlay; partial and finished must be clearly different at a glance.
2. Bar height 44px. A finished location is a solid white block with its name in black inside it.
3. One red mark only: a 2px #fa000e line at his exact position (the first unplayed step of the next-up location) with a small white flag above it naming the location. The next-up label under the bar stays red.
4. Remove the thin total bar under the percentage (it repeats the number) and the "notches every N steps" footnote.
5. Motion on load: the percentage counts up and the fill sweeps left to right in about 500ms; nothing blocks input during it; off under prefers-reduced-motion. No glow, no shadow, no slant, no gradient.
6. "+N steps since last visit" beside the figures when the stored count grew since the last visit (keep the previous count in localStorage), so a finished run registers.
7. Segments are sized by steps in EVERY group: remove the 4% minimum per group that makes Sniper Assassin locations wider than Paris; give tiny groups a minimum by letting the row wrap instead.
8. Below 1100px the games stack as rows (as at 390 now), so names never drop out at 960 and 1024. At 390 the whole section must be at most about 480px tall: compact figures (2 x 2), 32px bars.
9. Touch: the first tap on a segment only updates the read-out; the read-out's link "Show missions" does the jump. Segments are at least 24px wide on touch. Mouse click still jumps.
10. Keyboard: Tab from a segment to the read-out's link must keep focus (do not rebuild the read-out on focusout). Mission labels in the read-out must not be clipped ("FREEFO"): wrap or use the full name on a second line.

## B. Things that move or get covered
11. Selecting a row below 1200 (Home, Challenges): the row must stay where it was on screen; measure before the redraw and scroll by the difference. Verify by measurement at 1024, 960, 768 and 390.
12. Arrow keys in the Home table must never park the focused row under the sticky toolbar: scroll-margin-top on rows equal to the toolbar height plus 12px. The sticky detail panel's top = toolbar height + 12px (its kicker was hidden at 1440).
13. Ticking on Challenges and Unlocks must redraw counts and XP at once (the handlers check `e.dpanel` instead of `e.detail`); after Undo the checkbox must match the stored state. The tick toast must not cover the next row's checkbox at 390.
14. Map page: fit the plan to the free area (not under the legend) at every width, add a Fit button, and after any action no legend, card or search list may cover the selected pin (move the view, not the pin's meaning). On a phone the legend is a bottom sheet that leaves at least half the screen to the map. The pin card's "in N steps" becomes links straight to those Play steps.
15. Unlocks must not reload when the window crosses a breakpoint; use CSS to drop columns. Highlight the NEXT level to reach and show XP to it; reached levels stay white.
16. Glossary list → entry → browser Back returns to the same scroll position and filter.

## C. Smaller defects
17. Glossary types without pictures (save, challenge, exit and similar) render as 44px rows, not empty picture tiles. The entry page uses the standard page header and drops the "On the map" column when the entity has no pin.
18. Achievements under 768: full-width cells, no fixed two-column table.
19. Challenges at 390 keeps "What to do" and the reward (under the name), does not drop them.
20. Top strip at 960 and 1024: the mission name may shorten but never to one letter; drop the location name before the mission name.
21. Home: the "Continue run" button in the detail panel is always visible without scrolling the panel (pin it at the panel's foot). The Continue block reflects ticks made in this browser. When the next mission is not one of the prototype's four units, the Continue block falls back to the first unfinished mission that IS in the prototype, so the red button always works in the prototype.
22. Home sort "Fewest steps left": a mission whose only open steps are blocked by another map (the Codename 47 chain: look for it in the data; if the data does not say, leave this item and report) sorts last and carries a "blocked" tag.
23. The table on Home starts far down the page; make the Continue block compact (one row) so more of the table shows above the fold at 960x1080.

## Not to change
The step total: use what the Play screen shows (2,171); the lead will raise it with the owner. Do not touch js/play.js, css/play.css, js/conditions.js, js/map.js or tools/check.cjs: another agent is fixing the Play screen there right now. If you need shared files (css/ci.css, js/shell.js), re-read the file immediately before each edit and change only the lines you need.

## Verify
Extend tools/check-pages.cjs with a measured check for items 7 to 16, run it at the six widths, and LOOK at screenshots of the journey bar at 1440, 1024, 960 and 390 in three states (resting, a segment focused, a filter off) and during the load sweep. Compare the bar with the current app's bar at http://localhost:4321/hitman-guide/ and with the game's mission-end screen in /home/user/hitman-guide/design/refs/ (the file ending 82862.jpg): it must look more finished than both, not busier. Improve it at least once after looking. Report per item: fixed and how verified, or not fixed and why.
