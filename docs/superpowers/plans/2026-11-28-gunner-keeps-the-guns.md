# The Gunner Keeps the Guns Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The guns get a trim that the gunner keeps in the burn's downtime slots, that the radar fight reads through the gunner's level and wears down, and that the captain notices.

**Architecture:** The trim's rules are a new plain module, `js/guns.js`. It holds the constants and pure functions on a number from 0 to 1 and the hand's record, and runs in plain Node. The fight's start (`startShipFight`) turns the trim into a level offset in place of the boresight's `+1`. The fight's end (`shipFightEnd`) writes the wear back. A downtime activity and the burn's start restore and wear it. The Weapons console's fight card shows it.

**Tech Stack:** Vanilla JS classic scripts (one global scope, load order in `index.html`), `node:test`, Playwright through `tests/helpers.js` and `tests/journey.js`.

**Spec:** `docs/superpowers/specs/2026-11-28-gunner-keeps-the-guns-design.md`

## Global Constraints

- Classic scripts sharing one global scope. Every new top-level name is unique, and every new script is linked in `index.html` (`tests/globals.test.js`).
- New logic takes the state it reads as parameters and returns a value, testable through `tests/nodecontext.js`. The caller reads `G`.
- No `hired()` fork in the middle of the hand's logic. Something only a hand does is a gate at its edge.
- No emojis anywhere.
- Desktop only.
- A test asserts a tuned number through its constant or formula, not a literal.
- Every player action is pressed by a test (`tests/actions.test.js`).
- Every scene line is read by a test (`tests/scenelines.test.js`).
- The new feature adds one planted bug to `tools/mutants.json`.
- Words follow `docs/bible/voice.md`.
- At trim 1 the level offset is exactly +1, today's boresight (the owner's choice, 2026-11-28). The fight's level never goes below 0.
- A save from before this change loads: a hand with no `guns` gets `GUNS.START`.
- Run the full suite (`npm test` with `CHROMIUM_PATH`, CLAUDE.md) before every push. Run `npm run soak` for Task 4.

## Review Focus

1. **An old save:** a hand record with no `guns` field must read as `GUNS.START` everywhere (console, fight, activity), and must not throw. Pinned in Task 1 (`gunTrim`) and Task 3 (the console on a record with `guns` deleted).
2. **A crewed gunner post, or the hand at another post:** the fight must use the crew's held trim, must not write wear to the hand's record, and must not count kept or let go. Pinned in Task 2.
3. **A fight that ends at once** (run from, fled, a navy stop called off before a shot): zero shots and zero overheats give no wear, and no `NaN`. Pinned in Task 1 (`trimWorn` with zeros) and Task 2.
4. **The trim at its bounds:** keeping the guns at trim 1 is not offered, and wear at trim 0 stays at 0. Pinned in Task 1 and Task 3.
5. **The hand dies in the fight:** `shipFightEnd` is not reached (`radarAfter` returns on `s.handDied`), and the trim write must not run on a dead hand's record. Nothing must throw. Pinned in Task 2.

---

### Task 1: The trim's rules

**Files:**
- Create: `js/guns.js`
- Modify: `index.html` (link `js/guns.js` after `js/hired.js` and before `js/engagements.js`)
- Modify: `js/traits.js:8` (add `'gunsKept'` and `'gunsLetGo'` to `RECORD_KEYS`)
- Test: `tests/guns.test.js`

**Interfaces:**
- Produces:
  - `GUNS`: an object of named constants. Their values are initial guesses, tuned in Task 4:
    - `START: 0.8`
    - `LEVEL_FULL: 1` (fixed by the spec)
    - `LEVEL_ZERO: -1`
    - `SHOT: 0.01`
    - `OVERHEAT: 0.05`
    - `HARD: 0.1`
    - `KEEP: 0.3`
    - `KEEP_LEVEL: 0.05`
    - `KEPT: 0.75`
    - `LET_GO: 0.4`
    - `CREW: 0.6`
    - `CREW_LEVEL: 0.08`
  - `gunTrim(h) -> number`: `h.guns.trim`, else `GUNS.START`.
  - `trimLevel(trim) -> number`: linear from `LEVEL_ZERO` at 0 to `LEVEL_FULL` at 1.
  - `trimWorn(trim, { shots, overheats }) -> number`: trim minus `SHOT * shots + OVERHEAT * overheats`, floored at 0.
  - `trimHard(trim, hard) -> number`: trim minus `HARD * hard`, floored at 0. `hard` is the burn's hard share (`G.transit.hard`).
  - `trimKept(trim, level) -> number`: trim plus `KEEP + KEEP_LEVEL * level`, capped at 1.
  - `crewTrim(level) -> number`: `CREW + CREW_LEVEL * level`, capped at 1.
  - `trimMark(trim) -> 'kept' | 'letGo' | null`: `'kept'` at or above `KEPT`, `'letGo'` below `LET_GO`, else `null`.

- [ ] **Step 1: Write the failing tests** in `tests/guns.test.js`, loading `js/guns.js` through `load` from `tests/nodecontext.js`:
  - `gunTrim reads the record, and an old save with no guns reads the start`: `gunTrim({})`, `gunTrim(null)` and `gunTrim({ guns: {} })` each equal `GUNS.START`. `gunTrim({ guns: { trim: 0.3 } })` is `0.3`.
  - `full trim is worth today's boresight`: `trimLevel(1) === GUNS.LEVEL_FULL` and `GUNS.LEVEL_FULL === 1`, the message naming the owner's choice of 2026-11-28. `trimLevel(0) === GUNS.LEVEL_ZERO`. `trimLevel(0.5)` is their mean.
  - `the fight wears the trim, and never below 0`: `trimWorn(1, { shots: 10, overheats: 2 })` equals `1 - 10 * GUNS.SHOT - 2 * GUNS.OVERHEAT`. `trimWorn(0, { shots: 5, overheats: 1 }) === 0`. `trimWorn(0.7, { shots: 0, overheats: 0 }) === 0.7`.
  - `a hard burn wears it by its hard share`: `trimHard(0.9, 0.5)` equals `0.9 - 0.5 * GUNS.HARD`. `trimHard(0, 1) === 0`.
  - `keeping the guns restores it, more for a better gunner, up to 1`: `trimKept(0.2, 0)` equals `0.2 + GUNS.KEEP`. `trimKept(0.2, 4) > trimKept(0.2, 0)`. `trimKept(0.95, 5) === 1`.
  - `a crew gunner holds a trim by their level`: `crewTrim(0) === GUNS.CREW` and `crewTrim(99) === 1`.
  - `kept and let go are marked by the trim`: `trimMark(GUNS.KEPT) === 'kept'`, `trimMark(GUNS.LET_GO - 0.01) === 'letGo'`, `trimMark((GUNS.KEPT + GUNS.LET_GO) / 2) === null`.

- [ ] **Step 2: Run them to see them fail.** Run `node --test tests/guns.test.js`. Expected: FAIL, because `js/guns.js` does not exist.

- [ ] **Step 3: Write `js/guns.js`** with the names above. Start with a comment that names the spec.

- [ ] **Step 4: Run them to see them pass, along with the globals and record tests.** Run `node --test tests/guns.test.js tests/globals.test.js tests/traits.test.js`. Expected: PASS.

- [ ] **Step 5: Commit** `js/guns.js`, `index.html`, `js/traits.js` and `tests/guns.test.js`.

### Task 2: The fight reads the trim, wears it, and the captain notices; the boresight goes

**Files:**
- Modify: `js/radar.js:74-80` (`radarFight` state gains `shots: 0, overheats: 0`), `:213` (`st.shots++` beside `st.fired++`), `:222` (`st.overheats++` where the overheat event is pushed)
- Modify: `js/fightui.js:37` (`startShipFight`: the boresight term becomes the trim's offset), `:97` (`shipFightEnd`: the wear written back)
- Modify: `js/engagements.js:43-57,162` (remove `boresighted`, the `boresight` order and its `landed` reset)
- Modify: `js/uat.js:192-217` (the late state drops `sighted`; its check text says the trim, set to 1)
- Modify: `js/sheet.js:11` (the comment no longer names boresighted guns)
- Modify: `js/hiredscenes.js` (`scene:fight`: `radar.trim.low`; `scene:shiplife`: `guns.kept.memory`, `guns.letgo.memory`)
- Modify: `tools/mutants.json` (add `trim-ignored-in-fight`)
- Test: `tests/fightui.test.js` (or the radar page's test file that already starts a ship fight), plus the tests that pressed or set the boresight, found with `grep -rn boresight tests/`

**Interfaces:**
- Consumes: `gunTrim`, `trimLevel`, `trimWorn`, `crewTrim`, `trimMark` and `GUNS` from Task 1.
- Produces:
  - `fightTrim() -> number`: the trim the fight uses. It is `gunTrim(hired())` when `postMode('gunner') === 'manual'`, else `crewTrim(roleSkill('gunner'))`. It lives in `js/guns.js`, reads `G` at its edge, and is exported for Task 3's console.
  - `s.trim`: the trim the fight started at, kept on the fight's object `s` for the end and the log.

- [ ] **Step 1: Write the failing tests.** These are browser tests on a hired gunner, built the way the existing radar-fight tests start a fight:
  - `full trim is the old boresight, and low trim is below a plain gunner`:
    - start a fight at `hired().guns = { trim: 1 }` and read the side's `skill` (`G.dialog.event.fight.state.me.skill`, or what the radar state keeps);
    - start another at trim 0;
    - assert the first equals the base level `+ GUNS.LEVEL_FULL`, and the second equals `Math.max(0, base + GUNS.LEVEL_ZERO)`.
  - `the fight wears the trim by its shots and overheats`: play a fight to its end with every shot hitting (the radar tests' dice helper). Assert `hired().guns.trim === trimWorn(start, { shots: state.shots, overheats: state.overheats })`.
  - `a fight run from writes no wear and no NaN`: end the fight at once with `ran`. Assert the trim is unchanged and `Number.isFinite`.
  - `a crewed post uses the crew's trim and leaves the hand's alone`:
    - set the gunner post crewed and `hired().guns = { trim: 0.1 }`;
    - start and end a fight;
    - assert the side's skill used `crewTrim(roleSkill('gunner'))`, the hand's trim is still `0.1`, and `gunsKept` and `gunsLetGo` are not counted.
  - `the captain notices kept guns and guns let go`:
    - start a fight at trim 1: `recordOf(hired()).gunsKept === 1`, and the captain's opinion rose by the step `like` takes;
    - at trim 0: `gunsLetGo === 1`, and it fell.
  - `a hand killed in the fight leaves no trim write and throws nothing`: follow the deck-plan test of the same name, with `s.handDied` set mid-turn. Assert no error, and the trim is as it was.
  - `low trim says so once in the fight's log`: start a fight at trim 0. The log holds `fightSay('radar.trim.low')`, once.

- [ ] **Step 2: Run them to see them fail.** Run `node --test <that file>`. Expected: FAIL, with no `GUNS` effect on the skill.

- [ ] **Step 3: Implement.**
  - In `startShipFight`, replace `+ (boresighted() ? 1 : 0)` with `+ trimLevel(s.trim)`, after `s.trim = fightTrim()`, and clamp the side's skill at 0 or above.
  - When the hand works the guns, `trimMark(s.trim)` counts `recordHand('gunsKept' | 'gunsLetGo')` and moves the captain's regard by one step of `like`, with the memory line.
  - At trim below `GUNS.LET_GO`, push `fightSay('radar.trim.low')` to the log once.
  - In `shipFightEnd`, when the hand works the guns, set `hired().guns = { trim: trimWorn(s.trim, { shots: s.state.shots || 0, overheats: s.state.overheats || 0 }) }`.
  - Delete the boresight order, `boresighted` and the `landed` reset. Move its target-plate line into Task 3's activity words.
  - Planted bug `trim-ignored-in-fight`: `find` the `+ trimLevel(s.trim)` text, `replace` with `+ 0`.

- [ ] **Step 4: Rewrite the scene pin and run the tests.**
  - Run `PIN_WRITE=1 node --test tests/scenepin.test.js`, then `node --test <that file> tests/scenelines.test.js tests/actions.test.js tests/mods.test.js`. Expected: PASS.
  - The boresight's records drop out of the pin. Its action leaves `tests/actions.test.js` with nothing to replace it until Task 3.

- [ ] **Step 5: Run the full suite, then commit.** Expected: all pass.

### Task 3: The quiet days: keeping the guns, the burn's wear, the console

**Files:**
- Modify: `js/hired.js:263` area (new `ACTIVITIES.guns` beside `ACTIVITIES.practise`)
- Modify: the burn's start, where `G.transit` is made for a hired hand (find `slots: lifeSlotCount` or `burnStart` in `js/transit.js` and `js/hired.js`): `hired().guns = { trim: trimHard(gunTrim(hired()), t.hard) }` when the hand works the guns
- Modify: `js/bridge.js:114` (`fightCard`: a `conRead('Gun trim', ...)` row with `style="color:${condColor(trim * 100)}"` as `conRead`'s attribute)
- Modify: `js/hiredscenes.js` (`scene:shiplife`: `guns.label` (with `{state}`), `guns.on`, `guns.state.true`, `guns.state.off`, `guns.state.wide`, and `guns.result` with `{before}` and `{after}` as `guns.state.*` words)
- Test: `tests/journey-guns.test.js` (new), `tests/guns.test.js` (the activity's `can`)

**Interfaces:**
- Consumes: Task 1's functions, and `fightTrim` from Task 2.
- Produces:
  - `trimWord(trim) -> string`: in `js/guns.js`, the `guns.state.*` line for the trim. It is `true` at or above `GUNS.KEPT`, `wide` below `GUNS.LET_GO`, else `off`. The activity and the console use it.
  - `ACTIVITIES.guns`: `{ hiredOnly: true, label, can, on, where: 'bridge', run }`. `label` is the `guns.label` line with `{state}` filled by `trimWord(gunTrim(hired()))`, so the picker shows the trim (the spec, Where the player sees it). `can()` is true only when `hired()`, `hired().post === 'gunner'` and `gunTrim(hired()) < 1`. `run()` sets `hired().guns = { trim: trimKept(gunTrim(hired()), skillLevel('gunner')) }` and returns the result line.

- [ ] **Step 1: Write the failing tests.**
  - In `tests/journey-guns.test.js`, on `tests/journey.js` and the journey rules. `ev()` is used only for setup before the first action: a hired gunner, `hired().guns = { trim: 0.3 }`, on a burn at a downtime slot.
    - press the Weapons console's entry, then read the "Gun trim" row's text (the `guns.state.wide` word);
    - press the downtime picker's "Keep the guns", then wait for the result on screen;
    - press the Weapons console again, and see the row show a word other than wide.
  - In `tests/guns.test.js`, in the browser part or a page test:
    - `keeping the guns is not offered at full trim, or to another post`: `ACTIVITIES.guns.can()` is false at trim 1, and false for a pilot hand.
    - `an old save shows the starting trim on the console`: `delete hired().guns`, then render the Weapons console. The row shows `trimWord(GUNS.START)`.
  - `a burn wears the trim by its hard share`: start a burn with `uatBurn`. `hired().guns.trim === trimHard(before, G.transit.hard)`.

- [ ] **Step 2: Run them to see them fail.** Run `node --test tests/journey-guns.test.js tests/guns.test.js`. Expected: FAIL.

- [ ] **Step 3: Implement** `ACTIVITIES.guns`, `trimWord`, the burn's wear and the console row as above. The result line keeps the boresight's target-plate image from Task 2.

- [ ] **Step 4: Rewrite the scene pin and run the tests.**
  - Run `PIN_WRITE=1 node --test tests/scenepin.test.js`.
  - Then run `node --test tests/journey-guns.test.js tests/guns.test.js tests/scenelines.test.js tests/actions.test.js tests/views.test.js`. Expected: PASS.
  - If the Weapons console's golden copy in `tests/fixtures` changes, rewrite only that copy, and check its key numbers (`KEY_NUMBERS`).

- [ ] **Step 5: Run the full suite, then commit.** Expected: all pass.

### Task 4: The targets, the tuning and the docs

**Files:**
- Create: `tests/distribution/guns.test.js`
- Modify: `tools/soak.js` (a `slots` option for the chapter run: `'random'`, the default as today, `'guns'`, `'practise'`, `'crew'`, `'never'` and `'mixed'`, applied where the downtime step picks among `able`; and the trim recorded at each fight's start)
- Modify: `js/guns.js` (`GUNS` tuned)
- Modify: `COMBAT.md` (the trim's part in the gunner's level, and the measured table), `ROADMAP.md` (one line under the current focus)

**Interfaces:**
- Consumes:
  - `radarFights({ seed, n, post, level, types })` from `tools/radarfights.js:63`. Its `level` is the gunner's level. Check that it sets both the spread's level and the side's `skill`; if it sets only one, make it set both.
  - The chapter run in `tools/soak.js`.
- Produces: the soak checks. Policies:
  - `'mixed'` keeps the guns when the trim is under 0.5, else practises;
  - `'crew'` takes the activities other than `guns`, `practise` and `figures`;
  - `'never'` never takes `guns` and otherwise picks as `'random'`.

- [ ] **Step 1: Write the targets** in `tests/distribution/guns.test.js`, each with its seeds and sample stated in a comment, as `radarfights.test.js` does:
  - `the guns matter: full trim against none moves good ends by 10 points or more against each type`. Use `radarFights` at `level: 2 + trimLevel(1)` against `level: Math.max(0, 2 + trimLevel(0))`, under the answer policy, over the four target types.
  - `no slot policy dominates`:
    - get chapter runs under `'guns'`, `'practise'` and `'crew'`;
    - take the trims at their fights' starts;
    - feed the trims into `radarFights` at `level: 2 + trimLevel(trim)`;
    - none of the three has more than 5 points more good ends than `'mixed'`.
  - `no trap`: `'never'` finishes the chapter (buys the ship) in at least the share `'random'` does, and the hand dies no more often, within the soak's existing tolerance.
  - `it moves`: under `'mixed'`, most fights start with trim between 0.5 and 1. Under `'never'`, the median trim at fights past mid-chapter is under 0.3.

- [ ] **Step 2: Run them.** Run `node --test tests/distribution/guns.test.js`. Expected: some fail at the initial constants.

- [ ] **Step 3: Tune `GUNS`** until all four pass. If one cannot pass by tuning, stop. Write the measured gap into the design doc's end, and bring it to the owner as a design question (the spec's rule).

- [ ] **Step 4: Run the full suite and the soak.** Run `npm test`, then `npm run soak`. Expected: all pass, including the existing fights targets.

- [ ] **Step 5: Write the docs and commit.**
  - `COMBAT.md`: the trim's offset and the measured table.
  - `ROADMAP.md`: a line naming the spec.
  - Commit with the tuned constants.
