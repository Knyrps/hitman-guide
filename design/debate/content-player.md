# Content types, from the player's chair

I counted every `route.yaml` in all 60 units: 208 runs and 2,430 steps. Script: `debate/player/js/count.py`. Examples are quoted as `unit / run / step`.

## 0. What the data says

- **Conditions almost never change during a run.** Only 63 of 2,430 steps override `status`. The other 97% of the time the band shows the run's opening state, even when the step has moved past it.
- **Own sentences dominate where it matters.**
  - `alive` is an own sentence in 191 of 206 runs.
  - `weapon` in 194 runs and `exit` in 204 runs, but many of those are just "any", "none needed" or one exit link.
  - The fixed `ok`/`no` sentences carry real weight only for kills, seen, cameras and clothes.
- **Escalations hide levels inside run conditions.**
  - 138 own sentences contain "level", e.g. "Level 3: nobody may see you".
  - 487 of 495 escalation steps are already level-marked by their title or id ("Level 2: …", `l2-…`), yet only 9 escalation steps change `status`.
  - So on level 1 the band shows level 3's rules, and on level 3 nothing says they now apply.
- **Text lengths.**
  - `do` is fine: median 6 words, max 19.
  - `text`: median 35, p90 75, max 311.
  - `unverified`: median 47, p90 89. Too long for its job, which is "careful, and here is plan B".
  - `note`: median 25.

## 1. What I need mid-mission, mapped to game mechanics

| Game mechanic | Bites when | Condition today? |
|---|---|---|
| Who must stay alive / conscious | always | `alive`, never expires |
| Silent Assassin parts: non-target kills, spotted, bodies found, recordings | whole rated run | kills, seen, bodies, cameras: good |
| Disguise: what to wear, suit only | whole run, changes at swaps | `clothes`, but sequences are written as "X, later Y" |
| **Trespassing / hostile area** for the current disguise | per step | **none** (36 text hits) |
| **Enforcers** for my outfit | per step | **none** (17 hits) |
| **Illegal item in hand / frisk ahead** | per step | **none** (11 illegal + 13 frisk hits) |
| **Hands full (large item)** | between pickup and use | **none** (83 text hits plus map-wide rules) |
| **Suspicious action**: do it unobserved | the action step | **none** (67 hits on suspicious/unaware) |
| **Time window**: before a meeting, before he leaves, first 15 minutes | stretches of steps | **none** (rough match: 195 hits in text) |
| **Save rules**: no saves (escalations), "do not save and load in between" | unit or stretch | **none** |
| Kill type the challenge needs (accident vs kill, poison) | kill step | `weapon` ("Kill with"); accidents hide in text |
| Exit, and "all targets dead before any exit" | end | `exit` |

## 2. The eight conditions: verdict

- **alive: the most valuable, and broken by not expiring.**
  - Typical value: "[[npc/father-francesco]] for good (only knock him out); [[target/marco-abiatti|Abiatti]] until his step".
  - At whittleton-creek / run-1 / step 11 (garrote Cassidy) the band still says keep Cassidy alive until the bathroom.
  - It also carries "do not knock out", which is a different rule from "keep alive". Examples: mendoza-escalations / run-1 / l3, "Do not knock out the gate guard"; miami / run-4 / brick note, "Do not knock him out while he is down".
  - The owner lost a challenge exactly here.
- **kills: keep.** "Kill only the targets" reads right.
- **seen: keep, rename.**
  - In HITMAN you are *seen* all the time; what fails a rating is being *spotted* (compromised, or witnessed doing something illegal).
  - So "Being seen is fine" misreads: whittleton-creek-escalations / run-3 has "every house and garden is trespassing" on level 2, and being seen there still means guards.
  - Use **"Spotted: fine" / "Never get spotted"**.
  - About 25 own sentences are really trespass notes, e.g. "Being seen fails nothing, but everybody treats you as a trespasser". Those belong in the new area flag.
- **bodies: keep, say which bodies.**
  - Own sentences are the longest (median 18, max 44), e.g. "Hide [[npc/salvatore-bravuomo|the lawyer]] and the bodies in the town hall tower until the pen kill; others may lie".
  - The real content is a list: whom to hide, and until when.
  - The game also distinguishes murdered from knocked-out bodies (A Tie to Die For: "no murdered body seen"); the label should say which.
- **cameras: keep.** The own sentences are good actions: "Shoot the recorder in the [[area/security-room]] before the shot". They are steps, though, and should show red only until that step is done.
- **clothes: keep. Make sequences per step.** "Server, later BBQ Owner" should be "Server" until the swap, then "BBQ Owner".
- **weapon: keep, demote.**
  - 32 runs say just "any", which today renders as an amber "Kill with: any". Treat any/none as allowed.
  - Kill method is per target, so it belongs in the kill step's tags, not the band.
- **exit: keep, fix the wording.**
  - 30 values amount to "none needed" or "end from the menu" and still render amber "Finish by: none needed".
  - Map those to a neutral **"No exit: quit from the menu"**.
  - Add the fixed rule "all targets dead first" whenever an exit is named.

**States.** ok / no / own sentence is right, but own sentences often carry an *allowed* meaning ("any", "none needed", "nobody is a target; nobody needs to die") and get painted amber. A fourth explicit state is needed: **`info`** (grey, shown once).

## 3. Missing types, with real examples

1. **Hands full.**
   - whittleton-creek / run-1 / flask: "You cannot carry case and flask at once".
   - ambrose-island / run-3 / oil: "you cannot drag a body or hold a weapon while carrying it".
   - ambrose-island-mutiny / run-4 / beak: "it fills your hands, so pick it up last".
   - The owner's own rule. It should show from the pickup step until the drop step.
2. **Illegal / frisk ahead.**
   - haven-island / run-6 / gate: "Drop the pistol in a bush before the gate. At the gate you are frisked."
   - mendoza / run-6 / meeting: "Before the frisk … drop the pistol and the screwdriver".
   - bangkok / run-3 / rifle: "a rifle in your hands is illegal in this outfit, the case is not".
   - chongqing-escalations / run-2 / l3-food: "The Machete cannot be hidden and is illegal".
3. **Area: trespass / hostile for this outfit.**
   - whittleton-creek / run-1 / case: "That yard is off limits to a server, so go unseen".
   - ambrose-island-mutiny / run-4 / tooth: "You are a trespasser there in any outfit."
4. **Enforcer.**
   - haven-island / run-5 / masseuse: "She is the only enforcer for your outfit".
   - hokkaido / run-5 / dance note: "the dancing employee is an enforcer".
5. **Do it unseen (suspicious action).**
   - ambrose-island / run-2 / evidence: "suspicious in every disguise, so wait until nobody is looking".
   - mumbai-illusions-of-grandeur / run-3 / b2-robes: "suspicious in any outfit".
6. **Clock.**
   - berlin / run-3 status: "Kill no guard … before the meeting".
   - hokkaido-patient-zero rule: "Get to Owen before he leaves his room".
   - colorado note: "[[challenge/wild-rose]] only counts while the game has her at the pit for this meeting".
7. **Save rule.**
   - whittleton-creek / run-1 / beef: "Do not save and load in between".
   - Every escalation: "Escalations cannot be saved" sits in rules, not on screen.

Items 1 to 5 are **per-step flags**, not run conditions. They belong as warning tags in the step head (yellow or red, one line, icon plus 3 to 6 words), not in the band.

## 4. Step fields

- **do**: perfect; keep as the title.
- **text**: fine as the body.
- **note**: mixes three things.
  - Tips.
  - Alternative routes: whittleton-creek-escalations / run-1 / l1, "The written route is quicker and rougher…".
  - Rules: mumbai-escalations / run-4 / l1-dancer, "Do not pick it up again on any level".
  - Rules belong in flags; alternatives should be labelled "Alternative".
- **unverified**: needs a **one-line risk plus a fallback**. At median 47 words the pinned "Unverified" line says nothing on its own.
  - Example: whittleton-creek / run-1 / bathroom gives a whole paragraph to "No source names the floor"; the player needs "Floor unknown: follow him".
- **from → to**: "no fixed place" (shown as "Start at no fixed place" / "From the loaded save, go to no fixed place") reads like an error. Drop the line when there is no place.
- **earns**: good. Label "Pops here" (not "Should pop here (tick when it does)").
- **sources**: 2,106 steps carry them. Collapsed is right.
- **quicksave**: good. The text "in case this step goes wrong" is fine.

## 5. Labels that read wrong

| Today | Proposed |
|---|---|
| Being seen is fine | Spotted: fine |
| Kill with: any | (allowed line) Any weapon |
| Finish by: none needed | No exit needed: quit from the menu |
| No body may be found | No dead body may be found (verify the KO rule per mode) |
| Keep alive: nobody is a target; nobody needs to die | (hide when there is nobody) |
| Step 9 of 19 · already done | Step 9 / 19 · run done earlier |
| slot "free until step 17" | "empty until step 17" |
| "optional" on every row of a whole-optional run | one band "This run is optional" |
| SAVE "to Slot 2 (TOILET)" | [2] SAVE · TOILET (as DECISION) |

## 6. Run level

Rules arrive as 4 to 8 sentence bullets that only show in the briefing. The few that bite mid-run should become conditions or flags: no saves, all targets before exit, level rules. Scope, loadout and "why this loadout" are fine.

## Ranked proposals

1. **`alive` expires per step** (data: structured `{who, until: leg}`; about 190 runs; interim: authors add `alive` overrides at the step that consumes them).
2. **Per-level conditions in escalations** (data: a `status` override on the first step of each level; about 140 own sentences split across about 70 runs. The level marker exists on 487 steps, so the redesign can also draw level dividers now: presentation).
3. **Step flags: hands full, illegal/frisk, trespass/hostile, enforcer, do unseen, clock, no saving** (data: new `flags:` on legs; about 250 steps from the hits above).
4. **Allowed-meaning own sentences shown as allowed or neutral** ("any", "none needed", "none: …"); rename seen → Spotted; fix the exit label (presentation now; a fourth state `info` later in data).
5. **Unverified = one line + fallback** (data: `unverified` split into `risk` + `fallback`, 445 steps; interim presentation: show its first sentence).
