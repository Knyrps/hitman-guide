# Notes for agents working on this repo

Standing preferences from the owner (Valentin). Follow them whenever you touch the relevant part.

## Routes: use the gear he owns (noted 2026-12-17)

Applies to every run except Ambrose Run 1, which stays as it is.

The routes were ported from guides written for players with an empty inventory. He is profile level 341 and owns a lot of gear. For each step, ask whether something he already owns would let him skip a detour, a pickup, a knockout or a risky area, and prefer that where it is safe. Examples, not a complete list:

- Locks: a lockpick or the Electronic Key Hacker instead of fetching a key or keycard from an NPC or a guarded room. First check that the specific door is pickable (HITMAPS locked-door pins and notes).
- Tools found on the map: his own crowbar, wrench, screwdriver or other unlocked tool instead of walking to a pickup.
- Poisons and distractions: his own lethal, emetic or sedative items and coins instead of map frogs, flowers or thrown objects.
- Explosives and weapons: his own remote or proximity explosives, silenced pistol or sniper rifle instead of improvised map items.
- Starting locations, disguise starts and agency pickups that put him or his gear closer to the first objective, if his mastery level on that map allows them.
- Containers: a briefcase to carry an illegal item past guards instead of needing a disguise.

Rules:

- Respect the loadout limits: two gear slots, one concealed weapon, one smuggled item (agency pickups use that slot).
- Sniper rifles (confirmed by him in-game, 2026-12-17): a rifle can be put in a gear slot only if the other gear slot holds a briefcase; it then starts packed in that briefcase. Without a briefcase a rifle can only be the smuggled item, and only at an agency pickup, never a hidden stash. At the pickup it waits in a briefcase that he can carry as it is, or open on the spot, which leaves the case on the floor as a usable item. Whether the same gear-slot packing works for other illegal items such as the saber is not confirmed; use an agency pickup for those.
- A disguise (undercover) start cannot bring a briefcase in a gear slot (he hit this on Whittleton's BBQ Party start, 2026-12-18). When such a run needs a case, smuggle a rifle to an agency pickup and use its case.
- Prefer the agency pickup for a rifle or other large item: it uses only the smuggled slot and leaves both gear slots free. Do not spend two gear slots on rifle plus briefcase unless the smuggled slot is needed for something else and no pickup is near the route.
- Only suggest gear he owns or has unlocked. If unsure, ask him.
- Never swap out something a challenge requires (the specific item or disguise it names).
- Where a shortcut depends on something unconfirmed, such as whether a door can be picked, mark it unverified and keep the original way as the fallback.
- Show it on the loadout page of the briefing and in the affected steps, with the map-pickup route still visible as the alternative.

He called this a hint, not a rule. Use judgement: if a slot is better spent on something else, or the owned item does not really save anything, keep the map route.

His full inventory, read from a Career > Inventory recording on 2026-12-17, is in `src/data/inventory.yaml`. Use that file, not assumptions. Key points for routing:

- Owned tools: lockpicks (Classic, Mk II, Mk III), Electronic Key Hacker, ICA Titanium Crowbar, Disposable Scrambler, tasers, Remote Emetic Gas Device, Remote EMP Charge, coins.
- NOT owned: any wrench or screwdriver. Keep the map pickups for those.
- Owned briefcases (ICA Briefcase, Mk III, Executive, Golden) and the Arctic Toolbox.
- Lethal, emetic and sedative poisons of every form (pills, vials, syringes), many remote and proximity explosives, and many silenced sniper rifles and pistols.
- Jarl's Pirate Saber and The Buccaneer suit are both owned, so Ambrose's "A Pirate's Life For Me" needs no braziers or digging.
- Mastery per location is in the same file (several maps are below 20).

Which loadout tools exist at all (Hitman wiki, List of Mastery Unlocks by Mission, checked 2026-12-17):

| Tool | How it is unlocked |
| --- | --- |
| Lockpick, Lockpick Mk II, Lockpick Mk III | ICA Facility story, Miami mastery, Dartmoor mastery |
| Classic Lockpick, Bone Lockpick | Silent Assassin x5, Ambrose Island mastery 14 |
| Electronic Key Hacker, Electronic Key Hacker Mk III | Isle of Sgail mastery 7, Chongqing mastery 2 |
| ICA Titanium Crowbar | Whittleton Creek mastery 18 |
| Handyman Wrench | 20 featured contracts (Track 1) |
| Professional Screwdriver | 70 featured contracts (Track 2) |
| Purple Streak Crowbar / Wrench / Screwdriver / Lockpick, Candy Cane Crowbar, Golden Wrench | platform or event rewards |
| Disposable Scrambler, L-IV Access Dongle, Manypass | Colorado mastery, Chongqing challenge, Patient Zero Requiem Pack |

So a wrench or screwdriver in the loadout only exists through featured contracts or special rewards. There is no plain mastery unlock for either.

## Golden rules: the order of runs on any map (agreed with him 2026-12-17)

These are general priorities. Plan as if the player had done nothing on the map; then drop whatever his recordings show as already done. Do not reorder the priorities around his personal completion.

1. **Classics first, as two runs by default.** Run 1 is Silent Assassin, Suit Only with accident or poison kills (it also gives Suit Only, and Silent Assassin if that is open). Run 2 is Sniper Assassin, where found bodies do not matter. The Classics pops after the second. Two runs are the default because a suit-only run can make its kills count twice (poison, accident and the map's named kills), each mission end claims its own exit challenge, and the classics pay the same XP either way.
   - Do NOT default to one run that does all classics at once (suit only, sniper kills, no body found). It is the most fragile combination in the game and gives up the double-counting. He asked whether it was a good idea and then left the decision to Claude (2026-12-17).
   - Exception: where a map has a known clean route for that combined run, offer it as an alternative. Use the easiest such map across the whole game to collect Back to Basics, which has exactly those conditions and only needs doing once.
2. **Make everything count twice.** He singled this out as the rule he likes most. Before fixing any step, ask what else the same action can tick at the same moment: a kill that is also a named assassination challenge and a universal one, a pickup that is also a discovery challenge, a mission end that is also an unclaimed exit, a walk that passes a shortcut or an objective. Prefer the route where one action pays for several challenges over two routes that each pay for one.
   - Facts that shape this: the universal assassination challenges (Tasteless Traceless for poison, Someone Could Hurt Themselves for accidents, Hold My Hair, Piano Man, Straight Shot) exist on every map but only feed that map's Versatile Assassin; the wiki lists no grand total across maps for them, and there is no universal electrocution challenge (maps have their own, like Jump Start). The only cross-map counters are the classics tiers: Silent Assassin, Silent Assassin Suit Only and Sniper Assassin at 5, 12 and 17.
   - So the suit-only Run 1 pairs poison and accident kills with the map's named kills, the sniper Run 2 takes Straight Shot with a headshot, and the remaining kill types are paired with named kills in later runs (on Ambrose: the poisoned meal gave Made to Order and Tasteless Traceless together; the bridge gives A Bridge Too Far and Hold My Hair together).
3. **Item unlocks next.** Every challenge that unlocks an item.
4. **Then runs that are short because of gear he owns.**
5. **Pure XP last, cheapest first.**
6. **The scope switch decides what is optional, not the plan.** Order every run by the rules above and include them all. The app marks as optional whatever comes after the mastery goal plus a buffer of 4,000 XP: everything in the "Mastery 20 only" view, only steps without an item or classic in the "Mastery 20 + all unlocks" view, nothing in "All challenges". Never delete a run from the plan because the bar would already be full.
7. **Split runs by loadout need, not by length.** A run is split only when its parts need a different start, disguise or gear. Long runs get more fixed saves instead.
   - **The last run is always the "Final sweep"** (his idea, 2026-12-18): one run holding everything still open on the map, needed steps first, then the optional ones, with the branch that ends the mission last. Do not create a separate "everything else" run after it unless the leftovers truly need a different start, disguise or gear. The app marks where the needed part ends.
8. **After every finished run, re-check his mastery level.** New starting locations, stashes and pickups may shorten the runs still ahead (on Ambrose the Pirate Camp start at mastery 15 gave the Metal Worker outfit that Forged in Fire needs).

Inside a run, in this order of thought: do things while you are there and before the main save; branches that do not end the mission first, the one that exits last; camera evidence check; locked doors next to pickups; gear he owns over map pickups; every unconfirmed step gets a warning, a save before it and a fallback.

## Planning step: do it while you are there (added 2026-12-17)

When a route passes an objective or a challenge spot, check whether it can be done right then instead of coming back later, and put it before the run's main save so every branch inherits it. He caught this in Ambrose Run 2, where the route walked past the satellite in the cave and then planned to destroy it later from above. If doing it early might disturb something later (a meeting, a target routine), say so, add a save before it and name the fallback.

## Planning step: camera evidence check (added 2026-12-17)

Do this for every run where a recording can cost something. That always includes Silent Assassin and Silent Assassin, Suit Only runs; do it for other rated runs too when it is cheap.

1. Find the evidence points on the map (HITMAPS group "Destroy Evidence") and the cameras (group "Camera"). After `npm run import` they are the entities `object/destroy-evidence` and `object/camera`.
2. List which cameras the planned route passes.
3. Measure the effort: how far the nearest evidence point is from the route, whether it lies in a hostile area, and what its HITMAPS note says (often "Suspicious in any disguise").
4. Decide. If an evidence point is on or near the route, destroy the evidence first, as an early step. If it is a real detour, compare with shooting the few cameras on the route or simply staying out of their view, and say which you chose.
5. Write the result into the run: one line in the run's rules, and a step if the evidence is destroyed.

Facts he established in-game on Whittleton Creek: destroying the evidence disables all cameras, so if cameras must be shot for a challenge, shoot them before wiping the evidence; Silent Assassin only checks for evidence at mission end. Treat "cameras go dark" as unverified on any other map until he confirms it.

Result for Ambrose Island: six cameras, two evidence points (Militia Cave near the satellite, floor 0; Pirate Camp near Akka's Hut, floor 1). Run 2 passes the cave one, so it is step 4 there. Runs 3 to 6 have no rating, so nothing is needed. Run 1 is finished.

## Ambrose Island, mission "Shadows in the Water": finished 2026-12-18

This covers the mission "Shadows in the Water" only (his correction). The location has other content with its own challenges, such as the Special Assignment "Mutiny Assignment", which has its own section below. When speaking of completion, name the mission, not the location.

He played all five runs. Every challenge of that mission is done, mastery 20 is reached, and all six challenge items are unlocked. Only the eight cross-map classics remain open there (the tiers at 5, 12 and 17, A Tie to Die For, Back to Basics).

What his run confirmed, because the challenges popped: the early satellite blast in the cave did not stop the meeting; Akka still grants the Hippie a meeting when Crest is already dead; one kill with the hook as the Hippie gives Hippie Ki-Yay and I'll Always Know together. He did not report how the steps marked unverified went in detail (which pier, how the durian was used, the single shot on the gas canister, the prison cell lock), so those warnings stay in the route.

## Ambrose Island, Special Assignment "Mutiny Assignment": planned 2026-12-18, not played

Lives in the app as its own unit `ambrose-island-mutiny` (same location, own challenges; location mastery is already 20, so the plan has no XP goal).

- The challenge list in `challenges.yaml` comes from the game's own definitions via Peacock (19 challenges, 53,000 XP); only the in-game description texts are unknown.
- The first version of the plan (pushed without a cross-check) was wrong in several places. Two agents then worked on it independently, one planning from scratch and one attacking the draft; their reports are summarised in the route's comments and sources. Main corrections: a fifth unique challenge "Master of Poppets" exists (all three targets by doll at the same moment); flag plus oil tank is the player-confirmed suit-only Silent Assassin route (Stockton's cigarette lights the puddle; he owns no wrench, so the valve is shot); Pacifist means no kills at all; the fake ring in the hole isolates Stockton; Zui and Spoon treat him as a trespasser in their huts in any outfit.
- Run order: Pacifist first (the treasure hunt must be played once and it unlocks the Madame Serafine's Hut start), then suit-only Silent Assassin, Sniper Assassin, final sweep.
- Still unverified, each marked in the route: lockpick on Farah's office and the Food Storage door, stash use from the Washed Up start, whether the soup sleep drops Spoon's piece, the whole sniper route (one viewer comment), the exact Master of Poppets condition, cannon aiming.
- The Elusive Target version "The Mutiny" runs until 2026-12-24; starting it unlocks The Buccaneer Suit with Gloves.

## Whittleton Creek, mission "Another Life": planned 2026-12-18, not played

Recording read: 27 of 94 challenges open (list in `player.yaml`), all classics, exits and stories done, mastery 20. Three runs, 47,000 XP, no exit needed in any of them:

1. Beef and Business Class (BBQ Party start as Server): Cassidy over the Wilsons' toilet is the hub. Both item unlocks (Orange Pinstripe Briefcase, Meat Fork), Piano Man, A Buffet to You Sir, Hold My Hair, Versatile Assassin, Sleepy Cake, Stuffed.
2. Janus' best and last day (Suburb Sign start as Gardener): Elderly Assistance on the main line, five Janus kills and knockouts on branches, Master Detective, the mailman challenges, Snail Mail, Priceless.
3. Final sweep (bus stop): Pickpocket, the house tour, Chameleon, and Unreasonable Scope last.

Built from two independent agent passes (planner without a draft, fact-checker against a draft). Corrections that came out of it and must not be lost: Cassidy only comes to the party after the grill has a Propane Flask and the guests are served; Memorabilia and Raking it In hang on the gramophone walk, so they are branches from a save made before the gramophone; tea and plate are single spots, so the poison kills are branches; thrown newspapers no longer knock out; the mailman must hand over the package before he is knocked out; the microfilm must be read before the surveillance tape is picked up; cameras must be shot, never wiped, or the meeting for Unreasonable Scope never happens; only the Jaeger 7 Lancer and Druzhina 34 are player-confirmed to pierce for it.

Side content, IN THE APP since 2026-12-18 as two more units: `whittleton-creek-bitter-pill` (three runs, 21 challenges; XP given only where two sources agree) and `whittleton-creek-escalations` (one run per escalation, legs grouped by level, no saves anywhere). Escalation units reuse the main mission's map data under their own id. Background: five escalations (The McCallister Ransack, The Batty Tranquility, The Nolan Disinfection, The Covert Dispersal, The O'Leary Conflagration; the "CLEARY COMPL" tile in his recording was the O'Leary one, his correction) and the Special Assignment "A Bitter Pill" (21 challenges). Escalations cannot be saved in, give one 4,000 XP feat each, and count toward the cross-map "Escalation Track 2" tiers, which do unlock items. Reports: session scratchpad `debate/whittleton-side.md`.

Technical: the floor plan's place in map coordinates is HITMAPS' `boundingBoxTopLeft`/`boundingBoxBottomRight`. Until 2026-12-18 the importer used `topLeftCoordinate`/`bottomRightCoordinate` (the pan limits), which put the plan in the wrong place under the pins on every map except Ambrose: on Mumbai half the pins sat in the water, on Sgail all of them on empty black, and nobody noticed until he looked (the earlier "looks aligned" check on Whittleton was by eye and wrong). After importing a map, verify alignment objectively: render each floor's SVG and count how many of that floor's pins land on a drawn pixel (script `score.cjs` in the session scratchpad did this); nearly all must. `map.ts` derives its zoom shift from how far the pins spread.

## Queue (recordings read by agents on 2026-12-18, nothing in the app yet)

- Isle of Sgail, "The Ark Society": IN THE APP since 2026-12-18 (six runs, 42 open challenges, 117,000 XP; mastery 9, 65,760 XP to level 20, reached in Run 5 if every pop comes; levels after the runs: 10, 12, 13, 18, 20). Written by an agent from the fact-checked plan, reviewed by the lead. Run 4 (Janus' coffin plus the tower) is an unsourced combination and has the most unverified steps; Run 2 shoots from the start position, so its rifle sits in the gear slots with a briefcase. After each finished run re-check his mastery: Runs 4 to 6 use starts that unlock on the way (Keep 13, Warehouse 11, Architects' Lounge 18). Six escalations are in the app as their own unit; no Special Assignment on this map. Reports: `debate/sgail-status.md`, `debate/sgail-skeptic.md`, `debate/sgail-side.md`.
- Mumbai, "Chasing a Ghost": IN THE APP since 2026-12-18 (four runs, 32 open challenges, 87,000 XP; written by an agent from the fact-checked plan, reviewed by the lead). Its recording tabs are location-wide, so they include the 16 challenges of "Illusions of Grandeur" and the escalation feats. Side content IN THE APP since 2026-12-18 as `mumbai-illusions-of-grandeur` (three runs, 16 challenges) and `mumbai-escalations` (one run per escalation, no saves). Background: Illusions of Grandeur and six escalations (order from the fact-check: Divine Descendance and Dubious Cohabitation easy, Han Encasement moderate, Hirani, Chameleon and Raaz hard). Reports: `debate/mumbai-status.md`, `debate/mumbai-skeptic.md`.
- The scratchpad does not survive the session. If it is gone, redo the research from the recordings.
- His profile level in the recordings is 356.

## Validation pass, 2026-12-18 (his request: validate by deep research, eliminate marked uncertainties, fix without asking)

One validator agent per plan read every step, researched each `unverified` marker and repaired the files. Results:

- Best source found: Peacock (open-source HITMAN server, github.com/thepeacockproject/Peacock, `contractdata/`), which carries the game's own challenge definitions and escalation contract files: exact names, conditions, XP, what counts inside one playthrough, fail conditions per escalation level. Use it first for any new map. A clone may still lie at `/home/user/thepeacockproject/peacock` (outside this repo; gone with the session).
- Every open challenge in every unit now has XP from game data. Mutiny's list is no longer reconstructed: 19 challenges, 53,000 XP.
- Facts that apply to every map: a challenge that does not say "complete the mission" stays earned after a load or a quit (player statements); counters inside a save are only known from Peacock's model; a disguise you START in does not count for Chameleon or a "Become..." challenge until put on again; a syringe kill counts as poison; electrocution, fire and drowning are filed as accidents; Sniper Assassin has no body-found condition; Special Assignment classics DO count toward the cross-map tiers (A Bitter Pill and Illusions of Grandeur are listed in the tier challenges); escalations need an exit on every level.
- Markers left per unit (each now states exactly what is unknown and the fallback): Mutiny 14, Another Life 12, A Bitter Pill 6, Whittleton escalations 6, Chasing a Ghost 14, Illusions of Grandeur 8, Mumbai escalations 11, The Ark Society 24, Sgail escalations 12. What remains mostly needs a video or the game itself: sites that block automated access were NOT worked around (standing rule for agents: respect 403/429/captcha, never use alternative front ends, mirrors or download tools).
- Mumbai escalation order is now Dubious Cohabitation, Divine Descendance, Han Encasement, Chameleon Anonymity, Hirani Evacuation, Raaz Algorithm. In Dubious Cohabitation a kill only counts while he is inside the chawl.
- Sgail: Run 5 now starts in the Kitchens as Chef (published route), Warehouse is the alternative. Six escalations are in the app as `isle-of-sgail-escalations` (order Quimby, Scarlett, Aelwin, Marinello, Rafael, Babayeva).
- `npm run check` now also fails on references to entities that do not exist (a validator's edit had broken one page without the check noticing).

## His synced profile, 2026-12-18 (replaces recordings)

He ran Peacock's "Progress Transfer" once and uploaded the resulting profile JSON (then removed all modding again). It holds, for every challenge the game data knows: completed or not and its internal state (counters, and lists such as which disguises or areas already count), plus mastery level and XP per location and the level reached in each escalation. It is PRIVATE: it lives only in the session scratchpad (`profile/profile.json`), must never be committed, and its ids must not appear in this public repo. If the scratchpad is gone, ask him for the file again.

- Not an importer: he wants it used once for planning, not built into the app.
- `profile/status.py` in the scratchpad joins it with Peacock's challenge definitions into one status file per location (`profile/status/<LOCATION>.md`); `profile/PIPELINE.md` is the brief for planning a location from it (research, plan, hostile fact-check, build), followed by a separate validation pass before the push.
- Open challenges per location on 2026-12-18 (whole location, side content included): Paris 52, Sapienza 127, Marrakesh 56, Bangkok 40, Colorado 30, Hokkaido 54, ICA Facility 22, Hawke's Bay 16, Miami 62, Santa Fortuna 47, Mumbai 57, Whittleton Creek 54, Isle of Sgail 54, New York 6, Haven 51, Dubai 17, Dartmoor 41, Berlin 52, Chongqing 39, Mendoza 51, Carpathian Mountains 3, Ambrose Island 0 plus the Mutiny Assignment's 19. Mastery below 20: ICA Facility 4, Hawke's Bay 5, Isle of Sgail 9, Haven 10, Berlin 10, Chongqing 16, Mendoza 9.
- In the app from the profile so far: ICA Facility (three units) and Paris (`paris`, `paris-holiday-hoarders`, `paris-escalations`: only the four escalations the official game has; fifteen more exist only through Peacock). A unit is committed only after its separate validation pass; unvalidated unit folders stay uncommitted in the working tree, which keeps them off the site.
- Order he asked for: from the first HITMAN map onward (ICA Facility, Paris, Sapienza, Marrakesh, Bangkok, Colorado, Hokkaido, Hawke's Bay, Miami, Santa Fortuna, then the rest in game order). Skip Elusive Targets, Arcade, Freelancer, Sniper Assassin maps, Featured Contracts and Peacock-only challenges.
- Chameleon, from the profile: Mumbai is missing exactly the Metal Worker; Whittleton is missing the Mailman and three outfits that are not start outfits; Sgail is missing five, among them the Entertainer.

## Where work stopped on 2026-12-18 (he was near his usage limit; all agents were stopped)

Pick up here, in this order. His priorities when he stopped: markers and bugs first, then one finished map live.

1. Marker audit: DONE for every unit in the app (finished 2026-12-18, including a second look at the units the interrupted first pass had changed). A few borderline pins were kept on purpose, each with its reason in the entity's summary (for example Blumberg at the grill, Finley Henry at his carried knife, Blake Nathaniel at the display case); tighten them if he complains.
2. Sapienza: DONE. All five units validated by one Opus agent and live since 2026-12-18 (`sapienza`, `sapienza-the-icon`, `sapienza-landslide`, `sapienza-the-author`, `sapienza-escalations`; 107 open challenges, 247,000 XP). Things that pass found: the telescope kill does not count for Sniper Assassin; Boom Beats Blah only counts while Craig is still reading (roughly the first 15 minutes), so it is its own short run; Chameleon on World of Tomorrow is missing exactly Church Staff, Gardener and both plumbers.
3. Marrakesh: DONE, live since 2026-12-18 (`marrakesh`, `marrakesh-a-house-built-on-sand`, `marrakesh-escalations`; 45 of 46 open challenges planned, 93,000 XP). Pipe Dreams is done inside The Bahadur Dexterity level 1 (the headmaster's shisha pipe), failing that level on purpose; Seven Years of Bad Luck needs a self-made contract and is left out. He asked for ONE Opus agent at a time (2026-12-18), because of his usage limit.
4. Bangkok DONE (Club 27, The Source, escalations; validated, live). Colorado DONE (Freedom Fighters, The Farley Crescendo; validated, live). Hokkaido DONE (Situs Inversus, Patient Zero, Snow Festival, escalations; validated, live). Hawke's Bay DONE (Nightcall, The Mills Reverie; validated, live). Host Assignment (special assignment, needs the paid Host Pack, which his profile does not own as of 2026-12-18) was planned and validated but NOT published: parked in the session scratchpad only; rebuild from sources if he buys the pack. Check DLC ownership (profile Extensions.entP, Steam app ids) before planning paid side content. Miami DONE (The Finish Line, A Silver Tongue, six escalations; validated, live; The Undying Assignment is paid and not owned). Santa Fortuna DONE (Three-Headed Serpent, Embrace of the Serpent, six escalations; validated, live; Say Hello to my Little Friend waits for The Red Dragon in Chongqing). New York DONE (Golden Handshake, The Dalton Dissection; validated, live). Haven Island DONE (The Last Resort, 6 runs, mastery 10 to 20 after Run 4; validated, live). Dubai DONE (On Top of the World, four escalations incl. the owned Greed Enumeration; validated, live). Dartmoor DONE (Death in the Family, Garden Show, four escalations; validated, live). Berlin DONE (Apex Predator 4 runs plus an optional Run 5 for Partied Out, four escalations, Egg Hunt; validated, live). Chongqing DONE (End of an Era 4 runs, escalations; validated, live). Mendoza DONE (The Farewell 7 runs, three escalations; validated, live). Carpathian Mountains DONE (Untouchable: Run 1 SASO, Run 2 The Setup) and the Codename 47 chain runs DONE (santa-fortuna Run 5, bangkok Run 4, berlin Run 6; validated, live): the whole story is covered. Then: the three Sniper Assassin maps DONE (himmelstein 1 run, singapore 5 runs, siberia 4 runs; validated, live) and the achievements page DONE. Everything he asked for is in the app. Open only: Host Assignment (parked, pack not owned), and whatever he reports from playing, Carpathian Mountains, then the three Sniper Assassin maps, Haven Island, Dubai, Dartmoor, Berlin, Chongqing, Mendoza, Carpathian Mountains.

The profile export script (`scripts/peacock-sync.sh`) works end to end on his machine (NixOS, Proton); its output matched the hand-made export exactly. The step that closes the game was fixed after his last run (Proton names the process `hitman3.exe` in lowercase) and has not yet run for real.

## Steam achievements still locked (his screenshots, 2026-12-18 late evening): plan them too

27 locked. Each map's planner and validator must make sure the map's achievements are paid by a step and say so.
- Paid by map plans: Perfectionist (Suit Only + Silent Assassin on The Icon, A House Built on Sand or Landslide: Run 1 of those units, already live), Honorary Member (Sgail mastery 20), Null and Void (Haven mastery 20), Warehouse Veteran, Followed the Trails (all areas), Last Call, Partied Out, Bird Art (Berlin; a planner found it there, confirm when planning Berlin), Hack the Planet, Console Cowboy, Future Shock (Chongqing), Vineyard Virtuoso, Master the Terroir (all areas), Rich Harvest (all mission stories), Ripe for the Picking (Mendoza), Family Feud, Upstairs Downstairs (Dartmoor), Keep Your Eyes Peeled (Dubai).
- Sniper Assassin game mode, not in the story order, to be planned as own units after the story maps: The Last Yardbird (Silent Sniper), The Pen and the Sword (Hawkeye, Seven Figures, Pure Poetry), Crime and Punishment (Never Knew What Hit Them, In a League of Their Own, Capital Punishment).
- No route needed, one note each: A New Profile (complete a Featured Contract), The Creative Assassin (contract creation tutorial).
The achievements page exists: src/pages/achievements.astro, data in src/data/achievements.yaml (each entry names a unit plus a challenge or a run; the page links the step; an entry whose unit does not exist yet is shown without a link). Keep it in step when runs are renumbered.

### How achievements pop (Hitman Forum thread 5125, found during the Dartmoor validation)

An achievement pops when its last challenge completes, even if a save is loaded afterwards. Redoing an already-completed challenge does not award it again. Berlin validation added: mastery achievements are re-checked at game start since patch 3.11; CORRECTED by the Mendoza validator, who read the thread: Ripe for the Picking has been broken since The Herbalist update (Aug 2026); redoing the three challenges did NOT help, a late-Oct 2026 patch did not fix it, it popped only for players who downgraded to a pre-Herbalist build, and a Hitman Forum post of 5 Dec 2026 reports it still broken. There is no evidence that repeating kills awards an achievement; discovery achievements whose areas are all already discovered in the profile (Followed the Trails) cannot be re-triggered, only IOI support can grant them. Earlier open question: achievements that are locked on Steam although their challenge is already complete in his profile (Followed the Trails; parts of Partied Out) — the Berlin validator researches this; he was asked whether he played on another platform before Steam.

## Codename 47 chain (game data and Hitman Forum t/19883): DONE, all five steps are in the app

Each step only starts counting after the previous one is done. All open in his profile.
1. The Red Dragon (Chongqing, 1,000 XP): a target killed by a sniper-rifle headshot from the neon sign vantage point. Planned in Chongqing Run 1.
2. Say Hello to my Little Friend (Santa Fortuna, 2,000 XP): knock out the Shaman with the Gold Idol. Any Santa Fortuna mission. TO ADD to the santa-fortuna unit.
3. Traditions of the Trade (Bangkok, 2,000 XP): a target drowned, or pushed and dumped into water within 2 seconds. TO ADD to the bangkok unit.
4. Explosions Run Loose (Berlin, 4,000 XP): 5 of the 11 ICA agents killed by explosions in one session, Apex Predator only. TO ADD to the berlin unit.
5. The Setup (Carpathian Mountains, 4,000 XP): all 47 guards killed in Untouchable, then inject the serum. Plan with the Carpathian unit.
6. Codename 47 (4,000 XP, The Codename 47 Suit) completes after all five.
Do this as one "chain" pass (one agent: plan the four added steps as a short extra run in each unit, with a note that the order across maps is fixed), validated like the rest.

## Exits need every target dead

An exit only works once every target of the mission is dead (he hit this on Santa Fortuna Run 2, 2026-12-19). A run or branch that ends at an exit must have killed all targets before it; a challenge that needs the exit itself (an exit challenge, a rating, "complete the mission") therefore needs all targets dead in that playthrough. Runs that only collect challenges which stay earned without finishing end with "end the mission from the pause menu", not with an exit. Santa Fortuna fixed; the audit of all other story units the same day found and fixed the mistake in Bangkok Run 4, Sapienza Run 6, Haven Runs 5 and 6, Dubai Run 3 and Dartmoor (whose second primary objective, the case file from the office safe, code 1975, was missing in every run).

## No coin in a gear slot

Gear slots never hold a coin when a real tool is owned and missing (his words, 2026-12-19: "the coins are A DISTRACTION. you can distract WITH ANYTHING."). The lockpick goes in first; the second slot gets what the run needs (poison, wire, hacker, crowbar). A coin is the last filler only, and steps that throw one must work with a coin from the map or any item at hand. Exception: loadouts the game or a contract fixes. Applied to all units on 2026-12-19: 51 runs had the coin swapped for the Lockpick Mk III. Still open: about 43 runs carry lockpick plus coin; the coin there is the filler and could be replaced run by run with a tool the route can use.

## Agents in parallel

Two maps may be worked on in parallel (his word, 2026-12-18 late evening; before that it was one). Still Opus for every agent. Agents sharing the checkout append to the shared files with small edits and do not build at the same time.

## Kill and move on when the run allows it

Fastest clean-up when the run allows it (his rule, 2026-12-18): in a run that does not need Silent Assassin, Sniper Assassin, "kill only targets", "bodies not found" or any other condition a death or a found body would break, do not write "knock out and hide". Write the quickest way: shoot or otherwise kill the person and move on, and skip hiding unless a found body would break something this run still needs (a challenge condition, a scripted scene, a person who must stay calm for a later step). Being searched for is not a reason. Keep knock-outs only where the step needs the person alive (an outfit is the same either way) or the run's conditions forbid the kill; escalation level rules count as conditions. The status rail (kills, bodies, seen) must match.

## Other standing preferences

- Large items fill his hands (he hit this with the Oil Canister on Ambrose, 2026-12-17): while carrying one he cannot drag a body, and pulling out a weapon drops it. Plan the pickup of any large item as late as possible, directly before the step that uses it, and never before a body drag.

- Status values: every key takes "no", ok, or the run's own sentence. Use ok/"no" only when the standard text is true for the run ("Kill only the targets" was wrong for a Mumbai run where a third party shoots two targets and he must not; he caught it, 2026-12-18). For `kills`, `seen`, `bodies` and `cameras` an own sentence is shown as written, so make it a full instruction; `clothes`, `weapon`, `exit` and `alive` get their label in front ("Wear: ...").

- Every run declares its standing conditions in `status:` (shown on the rail at the map edge): other kills, being seen, bodies, cameras, clothes, weapon, exit, and `alive`, the people a later step still needs. Always fill in `alive`; he lost a challenge attempt by killing an NPC early (Gregory on Ambrose) because nothing on screen said to spare him.

- Saves go by slot number, because the game cannot rename save slots. Slots 1 to 3 are a run's fixed saves (in the order listed in `saves:`, at most three per run), slots 4 and 5 alternate for throwaway saves before risky steps. The capital-letter names (SUMMIT, BASE) are labels in the guide only. A slot whose save is spent (its last load is behind him) may be reused for a later fixed save, but only as a fallback when a run needs more fixed saves than there are slots; while unused slots remain, every save keeps its own (his rule, 2026-12-18). The build assigns slots this way and fails if no slot is free.

- Push once per piece of work, after verifying locally. Every push to `main` runs the deploy workflow and uses his Actions budget. Do not ask before pushing; just do not push twenty times.
- When he mentions something he did in the game, treat it as information. Do not turn it into an app change unless he asks.
- Locked doors, the working assumption (his rule, researched 2026-12-17): assume any ordinary key-locked door can be picked with a lockpick. The same doors can be forced with a crowbar (noisy, attracts nearby NPCs like a gunshot) or by shooting or blowing the lock. Where a run has a locked door in its way, plan with the lockpick and name the key as the fallback.
  - Exceptions: keycard and RFID readers need the keycard or his Electronic Key Hacker / Disposable Scrambler, not a lockpick. Keypad doors need the code. The wiki also says some doors cannot be picked at all and need their key; treat cages, cell bars and story-critical doors as the likely cases and mark those steps unverified.
  - HITMAPS door notes only name the key. They say nothing about picking, so never read them as "cannot be picked". (An earlier note here claimed no lock on Ambrose can be picked; that was wrong.)
  - Sources: Hitman wiki pages Lockpick, Crowbar, Electronic Key Hacker, Disposable Scrambler; Hitman Forum thread 156 post 3093 (poll listing lockpick, crowbar, strong weapon, explosion, key or keycard as the ways to open a door).
- A free gear slot: judge per run what helps that run most. Rank the lockpick above coins: NPCs can be distracted with almost anything lying around, a locked door cannot be opened with it (his correction, 2026-12-17). Still no automatic default; if a run truly has no door to open, pick what it needs.
- Agency pickups and stashes can sit behind locked doors. Before planning a pickup, look for HITMAPS locked-door pins right next to it and plan how the door gets opened. On Ambrose the Food Storage pickup (and the durian beside it) is in a locked room: Village Master Key, Cook's Key, or a lockpick.

- Map markers: no marker is better than a wrong one (his rule, 2026-12-18; he found the Mumbai Holy Man pinned in the water although he roams the slums). Pin a step or an entity only where a source gives the place (a HITMAPS node, or a position a guide names that maps onto one). A person who roams, a spot nobody documents, or "somewhere in this district" gets NO pin: leave `at`/`pin` out and say in the text where to look. Never use an area's centre point as a stand-in for a thing inside that area.
- One step, several places (his rule, 2026-12-18): when a step is about several places at once (five tapes, six mole holes, twelve cameras), keep it ONE step and list those places in the leg's `marks:` (entity ids, or `id#n` for one of an entity's locations). The map highlights exactly the destination and the marked places, with a floor number on those on another floor; places the text merely mentions stay small. Never split such a step into one step per place, and never let every mentioned entity light up. All existing plans were gone through on 2026-12-18 (37 more steps got `marks`); the loader rejects a mark that does not exist. Steps left without marks on purpose: those whose places have no sourced position, and those about people rather than fixed places.
- Icons: one generic icon per link type. Never a separate symbol per item.
- Use real in-game map names only; never invent area names.
- Mark anything not confirmed by a source as unverified, and cite sources.
- He supplies a challenge-screen recording for every map; wait for a map's recording before adding it. Whittleton Creek's arrived 2026-12-18 (main mission done by him; he says the location has no side missions for him, only escalations, which may be planned too).
- Side content (escalations, Special Assignments, bonus missions) on any location: assume he has done none of it unless he says otherwise, and research it from the sources; no recording is needed for it (his rule, 2026-12-18).
- Subagents run on Opus (his instruction, 2026-12-18: "stop just blindly dumping fable into the subagents. use opus"). Pass `model: "opus"` on every Agent call for this project.
- Cross-checking (his request, 2026-12-18): before a map's plan goes in, have independent agents work on it with different biases (a planner who has not seen the draft, a fact-checker who attacks it) and settle the disagreements as lead.
- Every mention of an item, place, person, disguise, challenge or save in guide text must be a `[[type/slug]]` reference. `npm run check` enforces this.

## Units without a floor plan (Sniper Assassin maps)

himmelstein, singapore (Hantu Port) and siberia have a hand-written hitmaps.json with no floors: HITMAPS offers them only as tiles. `hasMap` on the loaded map is false; the play view then hides the map canvas, the XP chip and the save slots and shows a note with the HITMAPS link, the Map section is left out of the navigation, and the home page lists them in their own group "Sniper Assassin" without a mastery line. They are not in scripts/maps.config.mjs (the importer would fail on them).

## Cross-check of 2026-12-19 (his request: one Sonnet agent per mission, 57 agents)

Done and live. 40 units changed, 17 unchanged, 76 changes, each on quoted evidence; per-unit notes are in the session scratchpad only. Facts it established that future plans must respect:
- Dart pistols (Kalmer, Sieker and the like) take the concealed-weapon slot, not a gear slot.
- Save ids must be unique across a whole unit: the loader keys saves as save/<id>, so a repeated id silently points links at the wrong run.
- A challenge may be earned only in a step every playthrough of the run passes, not in a branch the run allows to be skipped.
- For a single-unit check without building: `node <scratchpad>/checkone.mjs <unit>` (loads one unit and reports unlinked names).

## A Tie to Die For: Hawke's Bay Run 3 (planned and validated 2026-12-19)

Game data (GLOBAL/_CLASSICS_CHALLENGES.json): start in a suit and never change; every target by fiber wire; ANY knock-out of anyone fails it; no death he is responsible for besides the targets; no witness, no murdered body seen, no recording; exit required; counts on the main missions Paris to Mendoza plus Untouchable (not the ICA Facility); reward the Fiber Wire Red Tie, no XP. Back to Basics is the same with sniper kills and no knock-out rule. The wire works only on a standing target from behind; on a sleeping target the prompt is the pillow.

## Pictures of people and disguises (2026-12-19)

`node scripts/import-people-images.mjs` fills src/data/people-images.json ({ unit: { entityId: file } }); the loader uses it when an entity has no image of its own. Disguises come from the HITMAPS disguise list of the location (matched by name), people from the lead image of their own wiki page. A person's picture is kept only when the page is that person (not an outfit or escalation page). Coverage after the first run: disguises 313 of 316, targets 139 of 311, other people 124 of 194; the rest are mostly escalation targets, who have no wiki page. Run it again after adding units.

## Third profile sync, 2026-12-19 23:14 UTC (uploaded 2026-12-20)

Private copy in the scratchpad as before (profile.json is now this one; profile-old-2.json the one before). Compared with the second sync only Santa Fortuna changed: 20 more challenges there, so Three-Headed Serpent is complete except Say Hello to my Little Friend (chain); Back to Basics is done (ICA Sniper Case owned); profile level 388; SASO tier counter 7. Nothing changed on any other map, although he expected several maps to show as completed.

## His status export of 2026-12-20 (pasted in chat) and the baseline merge

The app's "Export status" holds his own ticks. From it: ICA Freeform Training complete, The Final Test complete (20 ticks), Paris The Showstopper complete (17 ticks); entered into player.yaml with a comment that they come from ticks, not from a profile sync; SASO tier counter set to 9. The export also showed challenges "unticked from baseline" on Mumbai, Whittleton and Ambrose: his browser's stored tick list predated later status updates and replaced the baseline. Fixed in code (progress.ts, the play page, status.ts): stored ticks are now merged with the baseline, so what a profile sync marked done always shows as done.

## Sniper rifles, perks per the Hitman wiki (looked up 2026-12-21)

- Hackl Leviathan Sniper Rifle Covert: Suppressor, Subsonic, Piercing, Marksman, Extended Scope. The only rifle with suppressor, subsonic and piercing together. Unlocked at Chongqing mastery 20 (he reaches it at the end of Chongqing Run 1); also lies on the Laundromat roof there. Once owned, it replaces both the Sieger 300 Ghost and the Jaeger 7 Lancer in future plans.
- ICA Bartoli Woodsman Hunting Rifle Covert: Piercing, Suppressor, Marksman, Versatile Scope; not subsonic. Reward of Sniper Assassin x17.
- Sieger 300 Ghost: Suppressor, Subsonic, Marksman, Extended Scope; highest damage, no piercing. Owned.
- Druzhina 34 DTI: Piercing only, not suppressed (Dubai mastery 15). Owned.

## Redesign, live since 2026-12-21

The app was redesigned and rebuilt on branch `redesign`, then merged to `main` on his word ("take it live").

- Design rules: `design/CI.md` (identity), `design/ICONS.md` (icon sources), `design/debate/DECISION.md` plus the FIX files (layout decisions and what the test rounds changed), `design/IMPLEMENTATION.md` (which file does what). The clickable prototype the app was built from is `design/prototype/`.
- Icon rule (his): game meaning = Hitman wiki files in `public/img/icons/wiki`; HITMAPS symbols only on the map canvas and legend, and for the conditions "spotted" and "cameras"; generic interface glyphs = Material Symbols Sharp in `public/img/icons/lib`; nothing drawn or typed by hand. A control with a keyboard shortcut shows its label plus one key cap and no decorative icon.
- The journey bar on the home page matters to him: keep its design (large percentage with four figures, game names as a scale, white tick fill, white block for a finished location, one red position line with flag, count-up and sweep on load). No glow, no slanted segments.
- Play: step list, step detail and map are three regions that never resize each other; nothing but the highlight may move on Next, Back or a row click. His standing concern: nothing gets hidden, moved or covered when he interacts.
- Conditions band: one rule-set line (Silent Assassin, Suit Only, Sniper Assassin, A Tie to Die For, Back to Basics, or "No rating") with the white pistols emblem, then "Keep alive" in words, then only the conditions that deviate. The classification lives in `src/scripts/hg/conditions.js`.
- Tests: `tests/check.cjs`, `tests/check-pages.cjs`, `tests/glyphs.cjs`, `tests/smoke.cjs`, run against `astro preview` with `BASE=http://localhost:4321/hitman-guide/`. Not part of the deploy.
- Open with him (not decided): route data work found by the content evaluation ("keep alive" never ends at the step where the person may die; escalation level rules sit in run-wide conditions; warnings such as hands full, frisk, trespass hide in step text); the step total (the new home counts 2,171 steps the Play screen shows, the old one 2,420 with save-only legs); whether "next up" follows story order or his run-order rules; six rated runs that say cameras do not matter (Ambrose Run 2, Mutiny Runs 2 and 3, Embrace of the Serpent Runs 1 and 2, A House Built on Sand Run 2), unverified.

## One data directory, live since 2026-12-21

All content now lives under `data/`; `data/README.md` is the contract and the only document a guide writer needs besides this file. Older sections above still name the old paths: read them as follows.

| Old | Now |
| --- | --- |
| `src/data/<unit>/route.yaml`, `challenges.yaml`, `entities.yaml`, `map.yaml`, `hitmaps.json` | `data/locations/<location>/<mission>/guide.yaml`, `challenges.yaml`, `entities.yaml`, `mission.yaml` (+ `location.yaml` one level up), `imported/hitmaps.json` |
| `src/data/player.yaml`, `src/data/inventory.yaml` | `data/profiles/valentin.yaml` (the default profile baked into the site; `PROFILE=new-player` builds the from-zero site) |
| `src/data/sources.yaml`, `achievements.yaml` | `data/game/` (also rule sets, condition types, warning tags, link types) |
| `scripts/maps.config.mjs` | the `hitmaps` block of each `mission.yaml` |
| `public/img`, `public/maps` | `data/media/img`, `data/media/maps` (served at the same URLs) |

- Unit ids and URLs are unchanged. `src/lib/datadir.mjs` is the only code that knows the layout.
- Browser state is one versioned document in localStorage (`hg:profile`), migrated from the old keys, which stay in place; export and import are in the status dialog.
- Optional schema fields for from-zero guides exist (run `ruleset`, explicit condition states, `alive` with `until`, escalation `levels`, step `warn`, `requires`, `variants`); no real guide uses them yet. Examples: `tests/fixtures/features/guide.yaml`.
- His plan (2026-12-21): every guide is to be rewritten as a complete from-zero walkthrough that does not depend on his unlocks. That writing is done by another session on the branch `walkthroughs` and stays OFF `main` until he has finished playing through the app as it is, escalations and bonus missions included (his word). Infrastructure that does not change what his current guides show goes to `main`.
- Today's routes pay 912 of the 1,752 mission challenges; the rest have no route because he had done them.

## Gear by what it does (his decision, 2026-12-21; on branch `walkthroughs` only so far)

Guides ask for a capability, not a model: `{ gear: lockpick }`, `{ gear: sniper-rifle, with: [suppressed, piercing] }`, `gear/lockpick` in a loadout slot, `[[gear/lockpick]]` in text. Capabilities and their items are in `data/game/gear.yaml`; the contract section is "Gear by what it does" in `data/README.md`. Name one particular item only when a challenge names it, when it lies on the map, or when the game fixes the loadout. The code for it (loader, Play, schema test) lives on `walkthroughs` and has to come to `main` with the walkthroughs, or be cherry-picked earlier.

## Blocks: guides must work for any save state, not only from zero (his decision, 2026-12-21)

A player who has done part of a mission should only be shown what is left. Saves and loads cut a run into blocks; a block depends only on its path back to the start. `src/lib/prune.mjs` computes what stays (`npm run test:prune`, 17 cases); the writing rules are in `data/README.md` under "Blocks", with the new step field `towards`. Not wired into Play yet. Still open: a tick "I still have this save", and whether a challenge counts without finishing the mission (assumed yes, not checked).

## Fixed saves are only for saves that are loaded (his decision, 2026-12-21)

Slots 1 to 3 hold only saves a step loads with `load:`. A fallback in case a step goes wrong is a quick save (`quicksave: true` or `quicksave: "when or why"`), and its text says "load the quick save". The one exception is `kind: checkpoint` on a save that a step's text sends the player back to long after it was made. The build fails on any other fixed save nothing loads. Never write a slot number for a fallback.

## Steps stay short; background is folded (his decision, 2026-12-21)

His words: "viel zu viel Wall of Text in manchen Schritten". `text` holds only what to do, about three sentences. When the game counts something, why this way, what a source says: `note` (Play folds it behind an "i" chip, hover or click). Unknowns and fallbacks: `unverified` (yellow chip). Rule in `data/README.md`, "What goes where in a step". 240 of 2,262 existing step texts are over 400 characters; the from-zero rewrite shortens them location by location.

## From-zero walkthroughs: progress (branch `walkthroughs`)

ICA Facility, Paris, Sapienza, Marrakesh, Bangkok, Colorado and Hokkaido done 2026-12-21 (all of HITMAN 1), Hawke's Bay, Miami, Santa Fortuna, Mumbai, Whittleton Creek, Ambrose Island, Isle of Sgail, New York and Haven Island done too (all of HITMAN 2), Dubai, Dartmoor, Berlin, Chongqing, Mendoza and the Carpathian Mountains (the whole story) (reports in the session scratchpad only). Method per location: independent planner and drafter (Opus), then an attacker, then a validator that fixes; the lead settles differences. The three Sniper Assassin maps are done too (himmelstein 7 runs, singapore 5, siberia 4): every guide is rewritten from zero as of 2026-12-22. Sniper Assassin mode by the game data: fixed rifle, no saving, no XP (challenges raise the score multiplier), the unlimited standard round is the Body-Piercing one, and the million-point achievements need the mode's Silent Assassin rating. Untouchable has no loadout, mastery to 5, no Sniper Assassin definition; on `walkthroughs` The Setup is the second branch of its Run 2, so the chain ends Carpathian Mountains Run 2. Rich Harvest (Mendoza) needs three stories since patch 3.100: Over The Top, Eyes On Target, The Tour. On `walkthroughs` The Red Dragon is earned in Chongqing Run 2 (the sniper run), so the chain reads Chongqing Run 2, Santa Fortuna Run 10, Bangkok Run 6, Berlin Run 4. Always Have an Escape Plan: 53 fixed panels kept on the profile; the three core-room doors lock when the data core is hacked; check the challenge menu's counter, never the map icons. Berlin, from the contract file: the exits open after five agent kills, a hidden objective keeps all eleven agents targets afterwards (a sixth kill fails no rating), Price counts, and agents are targets before they are identified. Dubai at mastery 1 offers only the Exterior start (one gear item, no pistol, no case; its outfit is a disguise in the game data), so the classics there are Runs 2 and 3. Lessons that hold for every location are collected at the end of the agents' common.md (camera flag: the recorder is dealt with last; saves after what their branches need; items have an origin; fallbacks that work). Open at the end of the rewrite: `data/game/achievements.yaml` on `walkthroughs` still names runs and notes of the old guides for the rewritten locations (only Honorary Member was corrected); audit every entry against the new run numbers. In The Ark Society the exits need only the two kills; killing the Constant fails the mission. Loader rule since 2026-12-22: a step that only makes a save is folded into the next step and keeps its note, unverified note and sources; anything else on it fails the build. (The older Whittleton Creek and Ambrose sections above describe his own plans on `main`, not the from-zero guides.) On `walkthroughs` the Codename 47 stop of Santa Fortuna is Three-Headed Serpent Run 10 (played after Chongqing; Embrace of the Serpent is named as the shorter place). The agents' standing rules are in scratchpad `walk/prompts/` (common.md plus one file per role); a location's agents are started with a short message that names the location, its slug and those files. The Author (Sapienza) opens only after The Source (Bangkok); its guide assumes ICA, Paris, Sapienza, Marrakesh and Bangkok at mastery 20. Known gaps: `scripts/import-hitmaps.mjs` has a syntax error (MEDIA declared twice), and `data/profiles/valentin.yaml` has no entry for the new units `ica-facility-einarsson-inception` and `marrakesh-cheveyo-calibration` nor for the cross-map tier challenges added to the units (that session may not edit his profile), so his build shows them as open.

## Loadout tiles and item pictures (his decisions, 2026-12-21; on `main` and `walkthroughs`)

Loadout tiles follow the game's planning screen: start, smuggled item, gear 1 on top; suit (labelled "Starting disguise" for a disguise start), concealed weapon, gear 2 below. What is packed in a briefcase is `loadout.inCase`; Play shows it in the corner of the case's tile (he rejected a tile split in two halves). His screenshot of the planning screen shows the case's content in a slot of its OWN next to the case, with gear 2 still free: the old rule "a rifle in a gear slot needs the briefcase in the other" is therefore doubtful; ask him before changing the 14 runs that follow it. Item and unlock pictures come from the wiki import; people, outfits and places keep their separately checked pictures (never bulk-import those). He allowed these UI fixes directly on `main`; walkthrough content still stays off `main`.

## Play page decisions of 2026-12-21 (on `main` and `walkthroughs`)

- A step shows only what to do. Notes and unverified parts are folded chips; "when to save" opens from the save bar. He found the open blocks "TMI, too cluttered".
- Every tick row is visible on a wide screen (he missed The Classics behind "+3 more · scroll" and took it for missing data). On the phone the pinned block stays at three rows.
- Tick cursor: T ticks the marked row and moves on, S skips it. Remote control (More, Settings, with a port) reaches the same keys through `extras/hotkeys/helper.py` (/next /back /tick /skip); he uses Firefox and niri, so the Chrome extension is not for him.
- App changes that need no content change may go straight to `main` (his word, twice); walkthrough content stays on `walkthroughs`. On `main` the "fixed save must be loaded" rule is switched off, because its guides still break it.
- Known red check on the phone: P1, one hover card over its own link (the pinned tick block covers the link the test taps). Not solved.

## His profile file is kept in sync by the session (his word, 2026-12-21)

"halt sie immer in sync, based on your knowledge": `data/profiles/valentin.yaml` is updated by the session whenever it learns something about his state (a run he reports, an end screen, a counter he names, a unit added for something he has already done), on `walkthroughs` and on `main`. This replaces the earlier "do not edit valentin.yaml" of the walkthrough prompt. Enter only what he said or what a sync shows; say in a comment where each change comes from; never guess. Subagents still do not edit it. Script used on 2026-12-21: scratchpad `sync-profile.cjs` (new units Einarsson and Cheveyo as done, shared tier counters Silent Assassin Suit Only 10 and Sniper Assassin 6, Chongqing Run 1 done, mastery 20, panels 51/53).

## Corrections from his play of 2026-12-21 (Chongqing)

- Fiber wire is GEAR: it cannot go in the concealed-weapon slot (the build now rejects any gear item there). A run that needs wire plus two other gear items sends one by an agency pickup.
- End of an Era Run 2 branch B: the shaft route of the written guide does not exist; the vent in Royce's office only drops into the Core Control Room.
- Always Have an Escape Plan: he stood at 51 of 53 after hours of searching; the guide needs a checkable list of the 53 panels (candidate list from HITMAPS in scratchpad `walk/chongqing-panels.md`, mostly unconfirmed).
- Hover cards open at the bottom left of the map, beside the step text (he found the far corner pulled the eye away).
- Remote control: Firefox on his machine dropped the helper connection after a few minutes; the page now reconnects by itself and one tab (shown or focused last) answers. With the helper on Steam launch options, numpad 1 and 2 (tick, skip) worked and plus and minus (next, back) did not: unresolved, probably his niri binds.

- Coins (corrects an instruction the session gave its agents on 2026-12-21): his rule is only that a coin must not take a gear slot from a real tool the run uses. Where a slot would otherwise be spare, the coin of the published route is carried. "No coin in a gear slot" was too strict and produced needless unverified detours in the Bangkok draft.
- A session-wide usage limit (5-hour window) can stop a subagent mid-work; resume it with SendMessage after the reset instead of starting a new one.

- Hokkaido (game data): below location mastery 20, Situs Inversus, its escalations and Snow Festival have no concealed-weapon slot and no gear slots (start, suit and one smuggled item only); Patient Zero is not limited. A unit-local challenge that only an escalation can pay gets a run of its own in its unit that points to the escalation level (Pipe Dreams in Marrakesh, Cottonmouth in Hokkaido).

- Back to Basics and A Tie to Die For are judged in one playthrough, so a from-zero guide `earns` them once: both in Hawke's Bay (Nightcall Run 2 and Run 3). The old guides of Santa Fortuna, Dartmoor, Dubai and Chongqing still earn Back to Basics; when those are rewritten it must not be earned again (for the new player it is done by then). The new player's first briefcase is the Black Leather Briefcase from Sniper Assassin x12, which pops in Nightcall Run 2.

## Chains (his request, 2026-12-21; on `main` and `walkthroughs`)

`data/game/chains.yaml` lists cross-mission chains; each stop is a unit and the challenge paid there, and the build finds the run and step. The page `/chains/` shows the stops in order (done, next, later) with a button into the next open run's briefing; a run that pays a stop names the next stop at its debrief. Only Codename 47 is entered so far (Chongqing, Santa Fortuna, Bangkok, Berlin, Carpathian Mountains). Other sequences that could become chains: the Patient Zero campaign, the classics tiers. Never `git stash` in this checkout: agents work in the same tree.

- Golden rule 1 was broken once by the session itself (2026-12-21): it approved a combined all-classics run as the main line in Miami and allowed it in the Santa Fortuna draft; both were split into two runs afterwards. The rule now stands word for word in the agents' common.md. Hawke's Bay Run 2 (Sniper Assassin with Back to Basics) is the exception the rule itself names. Where no published suit-only route exists, Run 1 is built from sourced pieces and the joins are marked unverified (Miami: The Finish Line Run 2, A Silver Tongue Run 1).

## From-zero rewrite: finished 2026-12-22 (branch `walkthroughs`)

Every guide is rewritten from zero: 25 locations, 65 units, 266 runs, 3,593 steps, 785 unverified markers, each with a fallback. Nobody has played the routes. The full browser test passed on the finished state (65 units, 0 failures). New units added on the way: Einarsson Inception, Cheveyo Calibration, The Vector, and the escalation units of Haven Island and the Carpathian Mountains. Earned by no run, on purpose: the classics tiers (they count along), A Tie to Die For and Back to Basics outside Hawke's Bay, three challenges that need a self-made contract (Heeeeere's Johnny, The Groom, Seven Years of Bad Luck), Sapienza Sports Club (needs a Whittleton Creek unlock), Bye-Cicle (no source puts a target under an icicle; the only tip is a player contract). The branch stays off `main` until he switches (his word). Per-location reports and the agents' rule files are in the session scratchpad under `walk/` and are gone with the session.

- Step list (his word, 2026-12-22: "so many quicksaves?"): a quick save is a small mark on its step's row; only fixed saves and loads get a line of their own. On `main` and `walkthroughs`.

## Place names: the pass of 2026-12-22 (his report: "names places that aren't named on the in game map")

He played Sapienza Run 1 on `main` and found routes that do not work and place names the map does not show. Checked: the guides were full of invented place wording ("boiler room", "laundry room", "the study", "terrace shops") and labels taken from written guides instead of the map (on Ambrose "Old Fort", "Restaurant", "Locked Cell" came from Gameranx; the session had wrongly reported them to him as in-game names). `npm run check` cannot catch this: it only checks names written as links.

- On `walkthroughs` every location got a place-names pass (role file `walk/prompts/names.md`; reports `walk/<slug>-names.md`): a place the game names is a link with exactly that name; anything else is a lower-case description relative to a named area and something visible; each unit has a rule on north, levels and labels that stand for two places; no step marker sits on an area's centre. Routes, saves and what steps earn were not changed. Many factual errors about places surfaced and were corrected on the way.
- Real names are the HITMAPS area labels (normalise line breaks: "Wine\nCellar") and the wiki's Discover-<location> list. A HITMAPS START name is not an area label. A name from a written guide is not a map name. Locations written after the rule existed still broke it: never assume, verify.
- On `main` only Sapienza World of Tomorrow Run 1 was repaired (names and route, reworked and attacked by a second agent; unplayed). The other runs on `main` still carry invented wording; `main` is replaced by `walkthroughs` when he switches.
- Route questions the pass raised and left open: Sapienza World of Tomorrow Run 1 on `walkthroughs` still follows the old route (take over the repaired one from `main`, adapted to a new player's gear); a possibly open way in Nightcall (food shelves to the aquarium hall); the Stands Toilet pickup in Miami Escalation 1 lies at the far end; a detour in Mumbai Run 1 (Tea Shops) may be unnecessary; a story in New York Run 3 may pop one step early.
- The Hitman wiki: page URLs answer 403 to scripts and to a headless browser (Cloudflare check); its MediaWiki API answers normally, but telling agents to use it was blocked by the session's permission layer as getting round the 403. Asked him; until he decides, agents use only saved wiki copies.
