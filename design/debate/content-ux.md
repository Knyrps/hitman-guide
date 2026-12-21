# Content evaluation — UX evaluator

The counts come from scripts over all 60 units: 208 runs, 2,430 steps, 252 fixed saves and 1,864 challenges. The scripts are `debate/content/count.mjs` and `c2.mjs`. Word counts treat `[[ref|label]]` as its label.

## 1. Conditions (`status`)

**What the data actually holds.** A condition value is one of the three plain values (`ok`, `no`, `none`) or a sentence written for that run.

| Key | ok | no | own sentence | Own: median / p90 / max words | Own sentences that only mean "fine" |
|---|---|---|---|---|---|
| alive | – | – | 191 runs (+15 `none`) | 8 / 16 / 32 | 0 |
| kills | 100 | 42 | 66 | 14 / 22 / 28 | 10 |
| seen | 126 | 59 | 23 | 16 / 20 / 24 | 4 |
| bodies | 90 | 15 | 102 (102 distinct) | 18 / 26 / 44 | 0 |
| cameras | 135 | 12 | 61 | 10 / 23 / 50 | 18 ("no cameras in this mode") |
| clothes | 83 | 28 | 97 | 7 / 13 / 19 | 0 |
| weapon | 4 | – | 194 (missing in 9 runs) | 7 / 14 / 28 | 41 ("any": 32) |
| exit | 4 | – | 204 | 1 / 8 / 21 | 64 ("none needed" and 7 other wordings) |

Of the 938 own sentences, 56% of all condition values are written that way.

**Finding 1: the state and the meaning are confused.** The renderer paints every own sentence amber, as "required" (`index.astro:360`). At least **137** own sentences only mean "allowed". The live app shows "Finish by: none needed" and "Kill with: any" with an amber "!". That is false alarm on almost every run, and it is the main reason the player stopped reading the rail (r1-player §1.4).

**Finding 2: some sentences carry two meanings.**
- 90 of 105 own `bodies` sentences have several clauses. A typical one is "Hide every body in and around Janus' house …; others may lie": one forbidden part and one allowed part in a single amber line.
- **98** condition lines vary by branch or escalation level in prose ("Branch 1: …", "Level 2: …") instead of through the per-step override. Only 63 steps use that override at all.
- 35 lines cite sources inside the condition ("(PowerPyx)", "game data").
- 16 lines hold save advice ("quick save before each throw"). That is an instruction, not a condition.

**Finding 3: "keep alive" expires only in prose.** 145 of 218 `alive` values say "until …". Only 36 steps override `alive`. So the decided NEW tag cannot see most expiries: Cassidy "until the bathroom" stays on screen after the bathroom.

**Finding 4: a hidden ninth condition.** Status lines mention knock-outs 82 times, under `kills` or `alive` ("only ever knocked out", "any knock-out fails"). A Tie to Die For and Pacifist depend on it.

**Candidates hiding in the step text and notes.** These are regex hits over the text, note and unverified fields:

| Candidate | Steps |
|---|---|
| Timing / wait | 416 (the pattern is broad) |
| Must not alert or panic | 143 |
| Do not pick up / leave it | 123 |
| Noise | 92 |
| Counted within one playthrough | 75 |
| Trespassing or hostile area | 47 |
| Hands full | 30 |
| Illegal item | 28 |
| Keep conscious | 25 |
| Difficulty | 21 |

These hold for one step, so they are step warnings, not standing conditions.

## 2. Step fields

| Field | Use | Words: median / p90 / max | Verdict |
|---|---|---|---|
| `do` (title) | 2,430 steps | 6 / 10 / 19 | Good glance line. Keep. |
| `text` | 2,295 steps | 36 / 76 / **316** | p90 is two screens on a phone. The first sentence is usually the action. |
| `note` | 682 steps | 26 / 53 / 128 | Often background, sometimes a warning. |
| `unverified` | 445 steps | 48 / 90 / 160 | Too long for a pinned line. 186 steps carry both a note and unverified text. |
| `sources` | 2,106 steps, 5,211 links | – | Collapse during play (decided). |
| `at` / `aim` / `marks` | 1,783 / 63 / 197 steps | – | **604 steps (25%) have no pin.** That is the owner's "no marker beats a wrong one" rule; the map must then say "No marker: see text". |
| `quicksave` | 274 steps | – | Rendered as an event. Fine. |
| `earns` | 715 steps, 950 challenges | – | Pinned foot (decided). |

`text` mixes three things:
1. the action;
2. how to do it (keys, routes);
3. what goes wrong.

There is no field for "what goes wrong", so warnings hide in the text or the note.

## 3. Saves
252 fixed saves have capital codes (SUMMIT, ONE) and `captures` of 21 / 32 / 53 words. In play show only `[2] KITCHEN`; `captures` belongs in the briefing and the hover card. Label the branch rows after a load "Branch from [2] KITCHEN" (presentation).

## 4. Run level
- Goals run 48 / 74 / 101 words, too long to compare runs on the overview: show the first sentence there.
- 725 rule lines (25 / 53 / 143 words) overlap the conditions (for example, Helen West appears in both `rules` and `alive`). Rules should hold only what cannot be a condition: counted challenges and order constraints.
- `m20` must never show in the UI.
- 207 of 208 runs have loadout notes.

## 5. Challenges and fixed labels
- 160 of 1,864 challenges have no XP: show "no XP (classic tier)", never a blank. The 78 cross-map challenges get a tag.
- Labels: "Finish by: none needed" and "Kill with: any" are amber for allowed things, so map them to the green line. "Never get spotted" should read "Not seen doing anything illegal". "Should pop here (tick when it does)" becomes "Pops here". "already done" becomes "done before". The quick save's "quick" becomes "[4] QUICK". Overview: one "Play run n" per card instead of "Start" plus "Play this run".

## Proposals, ranked by value mid-run

1. **Give every condition value a polarity: `ok`, `no` or `must`, with an optional sentence.** In the data this is `status.<key>: {is: ok|no|must, say: "…"}`, or a prefix such as `"ok: any"`.
   - Edits: the 938 own sentences. 137 are mechanical (fine-meaning). About 90 `bodies` sentences need splitting into a forbidden part and an allowed part.
   - Until that is done, presentation can treat the 8 known "fine" wordings as green: exit 64, weapon 41, cameras 18 and others, 137 values in all. *Data, with an interim presentation step.*
2. **Let `alive` expire on a step.** Replace "until …" prose with per-step `alive` overrides at the step where each person may die.
   - Edits: about 145 values, about 150 steps. Then the NEW tag and "Cassidy may die now" work automatically. *Data.*
3. **Add a step-level `warn` field**: one line, at most about 12 words, for hands full, trespass, noise, do not pick up, must stay calm, counted run. It is shown pinned under the title.
   - Candidates are in about 600 steps of note and text. Fill it on unverified and risky steps first. *Data.*
4. **Clean up the condition sentences.**
   - Add a ninth key, `knockouts` (82 mentions to move).
   - Move branch and level variants to step overrides (98 lines).
   - Strip source citations (35) and save advice (16) into the run rules or a quicksave step. *Data.*
5. **Show one line first, the rest on demand.** Step text shows its first sentence bold, then the rest. The unverified line shows "Unverified: <first clause>" pinned, with the full text in the body. The goal shows its first sentence on the run card. *Presentation.*
6. **Make the steps without a pin explicit**: "No marker: roams, see text" on the 604 steps without one. *Presentation.*
7. **Unify labels.** Save labels as `[n] NAME` (quick saves included), the fixed-label table above, a branch label after loads, and a cross-map tag on challenges. *Presentation.*
