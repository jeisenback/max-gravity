# The gunner keeps the guns

Date: 2026-11-28. Status: approved by the owner, 2026-11-28.

## Intent

Depth in systems over width (the owner, 2026-11-28). The shipped build is one hired gunner, and most of a run is the days between fights. Today those days give the gunner one-press, one-roll actions that carry almost nothing into the next fight. The two fights (the radar ship fight and the deck plan) are where the depth is. This design makes the gunner's quiet days matter to the fight, and the fight matter back, without adding a screen or a new system.

The rule it adopts: a system gets a new feature only when the feature feeds another system.

## What exists today

- **Boresight** (`js/engagements.js`, the gunner's post order `boresight`): once a day, a roll; on success `postState('gunner').sighted` is true until the next port, and the fight counts the gunner a level higher (`js/fightui.js` startShipFight, `boresighted()`; also an edge in `js/sheet.js`; the tester panel's late state in `js/uat.js`). It is on or off.
- **Practice** (`ACTIVITIES.practise`, `js/hired.js`): a burn downtime activity that raises the post's level.
- **Downtime slots** (`js/shiplife.js`): a burn offers `lifeSlotCount(days)` picks, two on a short leg and five on a long one (`before`, `m1`..., `after`). A slot not taken is gone when the next opens. The hand's picks are the activities `role().mayDowntime` allows: practice, the captain's figures, a meal, repair for an engineer, and the rest.
- **The fight's aim** (`js/radar.js` `radarSpread`): a shot's spread grows with range, with our motion across her line, and with the board's error (`radarError`, from the sensors' condition and the fire-control upgrades). The gunner's level takes some off.
- **The fire control's wear** (`perf('fire')`) scales our guns' damage. The engineer and the yard tend it, not the gunner.

## Goals

1. **The guns have a trim.** It is a kept number from 0 to 1, how true the mounts are. It is not on or off.
2. **Keeping the guns costs the gunner's time.** Trim is restored by a downtime activity, "Keep the guns", in the same burn slots as practice, the figures and the crew's activities. Every burn is a choice between the guns, your level and the people.
3. **The fight reads the trim.** The trim moves the gunner's effective level in the fight: at full trim, one level up, what a boresight gives today; at 0, below the plain gunner. Through the level it touches both the spread and the guns' damage.
4. **The fight wears the trim.** How hard the guns worked (shots fired, heat run high) wears it down, and so does a hard burn, a little.
5. **The captain notices.** A gunner who goes into fights with the guns kept, and one who lets them go, are seen. It shows in the captain's regard and in the hand's record (`recordHand`), and a scene may read it.

## Non-goals

- No new page, panel or console. The trim shows where the guns already show: the Weapons console's readouts, the downtime picker, and the fight's log.
- No per-mount trim. One number for the guns.
- No owner, co-op or crewed-gunner version. When the gunner post is crewed, the crew gunner keeps the guns at their own level, with no slots spent by the player (see below).
- No change to the deck plan fight.
- No new trade, part or purchase.

## Anti-goals (a failure even if it works)

- **A chore.** If "Keep the guns" is always the right pick, it is upkeep, not a choice. The soak target below is there to catch this.
- **A trap.** A player who never touches the guns must still be able to finish the chapter. Low trim makes fights worse, not lost.
- **Another number nobody reads.** If the player cannot see the trim and see it change what a shot does, the system is width with a new name.

## Approaches

1. **The gunner's craft feeds the fight (chosen).** Trim, the downtime cost, the fight reading it and wearing it, and the captain noticing. It ties the quiet days to the two deep systems, adds no screen, and can be measured.
2. **People remember specific acts.** The crew and captain react to particular things the hand did, not to a regard number. It is deep and in tone, but writing-heavy and hard to measure. Not now.
3. **Finish the radar fight's pilot (#1347).** The narrow build has no pilot hand, so its depth is not felt there. Not now.

Within approach 1, keeping the guns is a real cost that shares the burn's slots with practice and the crew, not cheap upkeep that is costly to skip (the owner's choice, 2026-11-28).

## The design

### The trim

- Kept on the hand's record, `hired().guns = { trim }`, declared and commented like the hand's other fields (`js/game.js` holds the `G` literal; the hand's record is declared where the existing ones are). A new game starts at the trim the yard leaves, a builder's call near the top.
- **It drifts down.** By the fight: in proportion to the guns' work, the shots fired and the heat run above a threshold. By a hard burn: an amount scaled by the burn's hard share (`G.transit.hard`, a share from `burnShape`, so nearly every burn wears a little and a hard leg more). (My call.) Never below 0.
- **It is restored** by the new downtime activity "Keep the guns" (below), by a step that the gunner's level makes larger, up to 1.
- A port's yard does not restore it. The gunner does.

### "Keep the guns"

- A downtime activity in `ACTIVITIES`, `hiredOnly`, offered only to a hand whose post is gunner (`role().mayDowntime` and the post), and only when the trim is under 1.
- Its words are lines in `scene:shiplife` or the practice lines (`practiceSay`), in the voice of `docs/bible/voice.md`, with a version that says the trim before and after in plain words ("two mounts agree; the third is a finger's width off").
- It takes a slot like any other activity.

### The boresight order

- The order `boresight` goes. Its job, a one-day bonus for the next fight, is what the trim now does, and keeping both would be two ways to do one thing. `boresighted()` and its uses in `js/fightui.js` and `js/uat.js` go with it. `js/sheet.js` only names the boresight in a comment (line 11); the comment is corrected, and no new edge is added. (My call.)
- Its line ("You hang a target plate at four hundred meters...") moves into the new activity's words.

### The fight reads it

- The trim sets an offset on the gunner's level where `startShipFight` (`js/fightui.js`) builds our side's `skill`, in place of today's `+ (boresighted() ? 1 : 0)`. At trim 1 the offset is +1, exactly today's boresight; it falls with the trim to a negative offset at 0 (its size tuned, below). The owner's choice, 2026-11-28: full trim is worth today's boresight.
- Since the level feeds both `radarSpread` (`SPREAD_LEVEL * level`) and the gun's damage floor (`FIGHT.GUN_DMG[0] + FIGHT.SKILL_DMG * skill`, `js/radar.js`), the trim touches both through the one offset, and `radarSpread` gets no separate term. The offset may be fractional; the builder checks that both uses take a non-integer level, and that the level stays at 0 or above.
- The crew gunner (the post crewed, the hand elsewhere): the trim still applies, but the crew gunner keeps it between fights at their level, with no slots spent by the player. A builder's call: hold the trim at a level-scaled value for a crewed post.
- The fight's log says so once when the trim is low ("the third mount throws wide"), from the scene's lines.

### The fight wears it

- At the fight's end, the shots fired and the cycles the heat ran past a threshold set the wear. The new trim is written back to the hand's record where the fight's other results are written (`fightTook` and the end in `js/fightui.js`).

### The captain notices

- At a fight's start, if the hand is the gunner: trim above a high mark is a "kept" fight and below a low mark a "let go" fight. Each is counted on the hand's record (`recordHand`, `js/traits.js`).
- The captain's regard moves a little on each (the captain's `like`, with a memory line from the captain's voice card): up for kept and down for let go. It is small, so the trim is felt over a chapter and not in one fight.
- The parting scene that reads the record (#294, #295) may name it. One line, a builder's call where it fits.

### Where the player sees it

- The Weapons console (`js/bridge.js`, the gunner's console) shows the trim as a readout with its condition color (`conRead` and `condColor`), beside the guns.
- The downtime picker shows "Keep the guns" with the trim in its label.
- The fight's log line (above).

## How we know it worked

These are distribution checks in `npm run soak` (a new file beside `tests/distribution/fights.test.js`), with stated seeds and samples:

The chapter has too few fights to count good ends in it (about 0.3 raids a run in chapter two's soak), so the measurement is a hybrid (my call): the chapter soak (`tools/soak.js`) plays slot policies and records the trim at each fight's start, and the radar fight harness (`tests/distribution/radarfights.test.js`, where "good ends" is defined) plays fights at those trims.

1. **The guns matter.** Fights at full trim against fights at 0, with everything else the same: good ends differ by at least 10 points against a corsair, a cutter and a raider pair. (The lone raider is left out: the owner, 2026-11-28; see Measured.)
2. **No slot policy dominates.** Three hands play a chapter with fixed slot policies: all slots on the guns, all on practice, all on the crew's activities. None of them wins over 5 points more good ends than a mixed policy (keep the guns when the trim is under a half, else practice).
3. **No trap.** The never-keep hand finishes the chapter (buys the ship) in at least the share of seeds the current build does, and the hand dies no more often than today, both within the soak's tolerance. (My call on what "no trap" means.)
4. **It moves.** Over a chapter, the trim of a hand that keeps the guns when under a half spends most fights between 0.5 and 1, and the never-keep hand's falls under 0.3 by mid-chapter.

If a target cannot be met by tuning, the work stops and the gap goes to the owner as a design question.

## Tests and tools

- A journey test (`tests/journey-*.test.js`, on `tests/journey.js`): a burn, the downtime picker, "Keep the guns" pressed, the Weapons console's trim readout seen to rise; then a fight, and the readout seen to fall. On the screen only.
- Node tests for the trim's arithmetic (drift, restore, the spread term) through `tests/nodecontext.js`, with the numbers asserted through their constants.
- The new action is pressed by a test (`tests/actions.test.js`).
- One planted bug in `tools/mutants.json`: the fight ignores the trim (the offset is always 0).
- The scene pin and lines tests are rewritten for the new and removed lines. Every new line is read by a test (`tests/scenelines.test.js`).
- The boresight's tests move to the trim.
- `COMBAT.md` gets the trim's part in the spread and the measured table. `ROADMAP.md` gets a line.

## Constraints

- Classic scripts in one global scope (`tests/globals.test.js`). New logic takes the state it reads and returns a value, testable in plain Node (CLAUDE.md, Code).
- The owner game is parked. No `hired()` fork inside the new logic; a gate at its edge, or a question to `role()`.
- No emojis. Desktop only.
- A save from before this change loads: a hand with no `guns` gets the starting trim.

## Left to the builder

- Every number: the negative offset at trim 0 and the curve between, the starting trim, the drift per shot and heat cycle, the hard-burn wear, the restore step and its scaling with level, the spread term's size, the kept and let-go marks, and the regard's size. Each is a named constant, tuned to the targets above.
- The crewed post's held trim.
- The exact words, in the voice.
- Where the parting scene's line goes, if it fits.

## Measured (2026-11-28)

Measured at the starting numbers (`GUNS` in `js/guns.js`): start 0.5, offset -1 at trim 0 and +1 at full.

**Target 1, the guns matter.** Good ends under the radar fight tool's answer policy, 300 fights a type, at each level offset:

| Offset | Raider | Corsair | Cutter | Raider pair |
|---|---|---|---|---|
| -2 | 96.0% | 45.7% | 36.7% | 25.3% |
| -1 (trim 0) | 96.7% | 52.0% | 49.7% | 34.3% |
| 0 (trim 0.5) | 96.3% | 68.3% | 65.0% | 45.0% |
| +1 (full trim) | 97.3% | 81.7% | 83.3% | 57.7% |

From trim 0 to full trim, good ends rise by 29.7 points against a corsair, 33.6 against a cutter and 23.4 against a raider pair. Against a lone raider they stay near 97% at every offset, even at -2, so no tuning of the trim moves them 10 points. **The owner's ruling, 2026-11-28: the lone raider is left out of this target.** It stays the chapter's easy fight, and the target holds against the corsair, the cutter and the raider pair.

**Targets 2 to 4.** Forty chapters per slot policy, the trim at each fight's start scored at its offset:

| Policy | Fights | Good ends | Mean trim | Later-half median | Finished | Died |
|---|---|---|---|---|---|---|
| mixed | 154 | 77.6% | 0.90 | 0.99 | 40/40 | 0 |
| guns | 170 | 79.7% | 0.98 | 1.00 | 40/40 | 0 |
| practise | 151 | 62.8% | 0.22 | 0.00 | 40/40 | 0 |
| crew | 146 | 62.6% | 0.20 | 0.00 | 38/40 | 0 |
| never | 166 | 62.7% | 0.21 | 0.00 | 40/40 | 0 |
| random | 155 | 76.0% | 0.83 | 0.99 | 39/40 | 0 |

- No policy dominates: all guns is 2.1 points over mixed.
- No trap: never keeping the guns finishes 40 of 40 with no deaths.
- It moves: mixed keeps the guns near full, and never keeping them falls to 0 by mid-chapter.
