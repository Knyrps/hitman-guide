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
- Only suggest gear he owns or has unlocked. If unsure, ask him.
- Never swap out something a challenge requires (the specific item or disguise it names).
- Where a shortcut depends on something unconfirmed, such as whether a door can be picked, mark it unverified and keep the original way as the fallback.
- Show it on the loadout page of the briefing and in the affected steps, with the map-pickup route still visible as the alternative.

He called this a hint, not a rule. Use judgement: if a slot is better spent on something else, or the owned item does not really save anything, keep the map route.

He confirmed (2026-12-17) that he owns all the basic tools (lockpicks, crowbar, wrench, screwdriver, coins and the like) plus some more advanced equipment. Treat basic tools as owned without asking; ask only about specific advanced or challenge-reward items.

Known owned gear (from his handoff, not exhaustive): Sieger 300 Ghost, ICA19 Chrome, Lockpick Mk III, Electronic Key Hacker Mk III, ICA Titanium Crowbar, Remote Explosive Rubber Duck Mk II, Explosive Baseball, Lethal Pills, and every Whittleton Creek mastery unlock.

## Other standing preferences

- Icons: one generic icon per link type. Never a separate symbol per item.
- Use real in-game map names only; never invent area names.
- Mark anything not confirmed by a source as unverified, and cite sources.
- Whittleton Creek is on hold. He will supply a challenge-screen recording for every map; wait for those before adding maps.
- Every mention of an item, place, person, disguise, challenge or save in guide text must be a `[[type/slug]]` reference. `npm run check` enforces this.
