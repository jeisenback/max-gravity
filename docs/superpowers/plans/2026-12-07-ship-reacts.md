# The Ship Reacts Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The burn view answers the fight and the hard burn: red alarm light, dimming on a lopsided power split, a shake and dust on a hit, and people pressed into the couches by g.

**Architecture:** One pure reader, `shipAlert`, turns the fight's scene and the last hit into `{ alarm, dim, shake }` each frame. `alarm` and `dim` become two more inputs to each room's light (`roomLight`, `drawPhaseLight`, `roomLightOf`), so people and props are lit by the same changed lamps. The shake is a translate in `drawCutaway`. The press is a value on the couch pose.

**Tech Stack:** Vanilla JS classic scripts, canvas 2D, `node:test`, and Playwright through `tests/helpers.js`.

**Spec:** `docs/superpowers/specs/2026-12-07-ship-reacts-design.md`

## Global Constraints

- Classic scripts in one global scope, with unique top-level names (`tests/globals.test.js`).
- Every new `G` field is declared with a comment in the literal in `js/game.js`. This plan adds exactly one, `G.hullHit`.
- New logic takes its state as parameters and returns a value, and runs in Node through `tests/nodecontext.js`.
- The shake and the alarm's ramp run on real time (`performance.now()`), not fight time.
- Under reduced motion (`Settings.reduceMotion`, the cutaway's `still`) there is no shake and no dust, and the alarm is at full at once.
- Nothing flashes. Nothing changes faster than twice a second, apart from the shake's own decay (rule 13).
- The ports are unchanged.
- No emojis. Desktop only. No new text.
- The approved values, from the mockup approved by the owner on 2026-12-07:
  - alarm red `[255, 46, 36]` for the pool, mixed by `0.85 * alarm`;
  - the dark mixed toward `[26, 3, 4]` by `0.7 * alarm`;
  - the lamp fittings mixed toward `[255, 50, 40]` by `alarm`;
  - the night's dimming scaled by `1 - alarm`;
  - dim: `k *= 1 - 0.5 * dim` and `ends = min(0.9, ends + 0.15 * dim)`;
  - shake over `0.45` s, envelope `(1 - e/0.45)^2`, offsets `sin(e*70)*3` and `sin(e*55+1)*2` world units times the size;
  - dust: six specks a room, falling for `1.4` s;
  - couch press at full: `hip -1.5`, arms `+0.25` / `+0.3`, `squash -0.1`, `head -0.12`.

## Review Focus

1. **A fight that ends on the killing hit.** `radarStop()` clears `G.radar` in the same step, but the shake must still play because it reads `G.hullHit`, which the close does not clear. Covered by a Task 2 test.
2. **A save loaded mid-fight, or a `G.radar` from before this change, with no `opened`.** The alarm must treat a missing `opened` as fully up, not as NaN. Covered by a Task 1 test.
3. **The fight's page closed while `G.radar` lingers** (`radarShowing()` false). There must be no alarm. Task 3 reads the fight through `radarShowing()`.
4. **The light cache under a ramp.** `alarm` and `dim` must be rounded with `roomLightStep` before they key the map, or each frame makes a new image. Covered by the draw budget in Task 3.
5. **People's light under the alarm.** `roomLightOf` must take the same `alarm` and `dim` as `drawPhaseLight`, or people are lit warm in a red room. Covered by a Task 3 test.

---

### Task 1: `shipAlert`, the pure reader

**Files:**
- Modify: `js/rooms.js`, beside `roomLight`: `SHIP_ALERT` and `shipAlert`
- Test: `tests/shipalert.test.js` (new, Node)

**Interfaces:**
- Produces:
  - `SHIP_ALERT = { RISE: 1, SHAKE_S: 0.45, DUST_S: 1.4, DIM_FLOOR: 0.5 }`
  - `shipAlert(radar, hit, now, still) -> { alarm, dim, shake: { x, y }, dust }`, where:
    - `radar` is the open fight scene or null, as `{ s: { state: { ships, power } }, opened }`;
    - `hit` is `{ at, size }` or null, with `at` in real seconds and `size` 0 to 1;
    - `now` is real seconds;
    - `alarm` runs 0 to 1, equal to `min(1, (now - opened) / RISE)`. It is 1 when `opened` is missing or `still` is set, and 0 with no radar.
    - `dim` runs 0 to 1, equal to `max(0, maxShare - 2) / (RADAR.POWER - 2)` over `radar.s.state.power`. It is 0 with no radar.
    - `shake` is the world-unit offset from the approved envelope times `size`. It is `{0,0}` past `SHAKE_S`, with no hit, or when `still` is set.
    - `dust` is the seconds since the hit while under `DUST_S`, else null. It is null when `still` is set.

- [ ] **Step 1: Write the failing tests** in `tests/shipalert.test.js`. Load `js/data.js`, `js/util.js`, `js/radar.js` and `js/rooms.js` as `tests/air.test.js` does.
  - no fight: `shipAlert(null, null, 5, false)` deep-equals `{ alarm: 0, dim: 0, shake: { x: 0, y: 0 }, dust: null }`
  - alarm ramp, with `opened: 10`: `alarm` is 0 at 10, between 0.4 and 0.6 at 10.5, and 1 at 11.2
  - a missing `opened` gives 1, and `still` gives 1 at 10.1
  - dim: an even split gives 0; `{ drive: 4, guns: 1, pdc: 1 }` gives 0.5; `{ drive: 6, guns: 0, pdc: 0 }` gives 1
  - shake: nonzero at 0.05 s after `at`; exactly 0 at `SHAKE_S + 0.01`; larger at size 1 than at size 0.3 at the same moment; 0 under `still`
  - dust: a number at 1.0 s after the hit, null at 1.5 s, null under `still`
  - the same inputs give the same outputs (deep equal twice)

- [ ] **Step 2: Run and see it fail.** Run `node --test tests/shipalert.test.js`. Expected: FAIL, `shipAlert` is not defined.
- [ ] **Step 3: Implement** `SHIP_ALERT` and `shipAlert` in `js/rooms.js`, with a comment that cites #1450 and look.md rule 17.
- [ ] **Step 4: Run it again.** Run `node --test tests/shipalert.test.js`. Expected: PASS.
- [ ] **Step 5: Commit.** The message is "The ship reacts: shipAlert reads the fight (#1450)".

### Task 2: The fight records its opening and its hits

**Files:**
- Modify: `js/game.js`, the `G` literal: `hullHit: null` with a comment, and the `radar:` comment gains `opened`
- Modify: `js/radarui.js:27`, where `G.radar` is created: `opened: performance.now() / 1000`
- Modify: `js/radarui.js`, `radarAfter`, before `fightTook`: `G.hullHit = shipHitOf(radarTook(events), s.me.maxArmor, performance.now() / 1000) || G.hullHit`
- Modify: `js/rooms.js`, beside `shipAlert`: `shipHitOf(took, maxArmor, now) -> { at, size } | null`
- Test: `tests/shipalert.test.js`, and `tests/radarui.test.js` (browser)

**Interfaces:**
- Consumes: the `radarTook` event shape, `{ who, part, dmg, torp? }`.
- Produces:
  - `shipHitOf` keeps only `who === 'foe'` with `dmg > 0`, whatever the `part`. Its `size` is `min(1, sum of dmg / maxArmor * 4)`, so a quarter of the armour in one step is a full shake. It returns null for none.
  - `G.hullHit`.

- [ ] **Step 1: Write the failing Node tests.**
  - A foe hit on `drive` or `weapons` with `dmg: 3` returns a hit, as one on `hull` does.
  - A `dmg: 0` hit, or our own hit (`who: 'me'`), returns null.
  - A larger dmg gives a larger size, capped at 1.
- [ ] **Step 2: Write the failing browser test** in `tests/radarui.test.js`.
  - Open a fight in a narrow build, then run a step whose events hold `{ kind: 'hitUs', foe: 1, part: 'drive', dmg: 4 }` through `radarAfter`.
  - Assert that `G.hullHit.at` is near `performance.now() / 1000` and that `size > 0`.
  - Then make the step's events end the fight on a hit, and assert that `G.radar` is null but `G.hullHit` is set.
  - Assert that `G.radar.opened` is a number once a fight opens.
- [ ] **Step 3: Run both and see them fail.** Run `node --test tests/shipalert.test.js` and `node --test tests/radarui.test.js` (with `CHROMIUM_PATH` set). Expected: FAIL.
- [ ] **Step 4: Implement** as in Files.
- [ ] **Step 5: Run them again.** Expected: PASS, and `node --test tests/gfields.test.js` passes too.
- [ ] **Step 6: Commit.** The message is "The ship reacts: the fight keeps its opening and its last hit (#1450)".

### Task 3: The alarm and the dim in the rooms' light

**Files:**
- Modify: `js/rooms.js`:
  - `roomLight(r, w, night, keepsLights, at, glow = {}, alert = {})`. With `alert = { alarm, dim }`, apply the approved values: the night scaled by `1 - alarm`, the pool and dark mixed toward red, and `k` and `ends` dimmed.
  - `drawPhaseLight` rounds `o.alert`'s two numbers with `roomLightStep`, passes them to `roomLight`, and mixes the fittings' `lamp` toward `[255,50,40]` by the alarm. The fittings' `dim` uses the night scaled by `1 - alarm`.
  - `drawRoom` passes `alert: s.alert`.
  - `roomLightOf` passes the same rounded `s.alert`.
  - `roomAir` needs no change, since it reads `roomLightOf`.
- Modify: `js/shiplife.js`, `drawCutaway`:
  - compute `const alert = shipAlert(radarShowing() ? G.radar : null, G.hullHit, clock, still)` before `s`
  - add `alert: { alarm: alert.alarm, dim: alert.dim }` to `s`
- Modify: `js/game.js`, if `s`'s fields are declared anywhere. If they are not, do nothing.
- Modify: `tools/mutants.json`, adding the planted bug `alarm-misses-the-light`: `drawPhaseLight` ignores `o.alert`.
- Test: `tests/shipalert.test.js` (Node, `roomLight`), and `tests/lightview.test.js` and `tests/drawbudget.test.js` (browser)

**Interfaces:**
- Consumes: `shipAlert` (Task 1) and `G.hullHit` and `G.radar.opened` (Task 2).
- Produces: `s.alert = { alarm, dim }`, which drawRoom's callers and `roomLightOf` read.

- [ ] **Step 1: Write the failing Node tests.**
  - The pool of `roomLight(..., {}, { alarm: 1 })` is redder: its red share against green is above the plain light's, and its green is under 80.
  - At `night: 1` with a room that does not keep its lights, `k` under `alarm: 1` equals `k` at `night: 0`, the spec's "as strong as by day".
  - `dim: 1` gives `k` equal to half the plain `k`, which is the floor. `dim: 0` with `alarm: 0` deep-equals the plain light.
- [ ] **Step 2: Write the failing browser tests.**
  - In `tests/lightview.test.js`, with a fight open (`radarShowing()` true; set `G.radar.opened` 2 s back), a sampled room's mean pixel is redder than the same frame with no fight.
  - With the alarm at full and the power at `{ drive: 6, guns: 0, pdc: 0 }`, people are still brighter than the wall behind them, using that file's existing people-against-wall check.
  - In `tests/drawbudget.test.js`, a case with a fight open and a dim of 0.5 keeps under the existing ceiling.
- [ ] **Step 3: Run and see them fail.** Run `node --test tests/shipalert.test.js tests/lightview.test.js tests/drawbudget.test.js`. Expected: the new cases FAIL.
- [ ] **Step 4: Implement** as in Files, with a comment that cites #1450.
- [ ] **Step 5: Run them again,** together with `node --test tests/lighting.test.js tests/air.test.js tests/airview.test.js`. Expected: PASS.
- [ ] **Step 6: Check the planted bug.** Run `node tools/mutants.js alarm-misses-the-light`, or whatever single-bug form the tool takes. Expected: caught.
- [ ] **Step 7: Commit.** The message is "The ship reacts: alarm light and the power's dim in the rooms (#1450)".

### Task 4: The shake and the dust

**Files:**
- Modify: `js/shiplife.js`, `drawCutaway`:
  - add `alert.shake.x * zoom` and `alert.shake.y * zoom` to the existing translate at its first line
  - after the rooms are drawn, and only while `alert.dust !== null`, call `roomDust(ctx, r, alert.dust, hash(id))` for each room drawn
- Modify: `js/rooms.js`: `roomDust(ctx, r, since, seed)` draws six `fillRect` specks, 1 unit each, falling from `r.top` toward `r.floor` over `DUST_S`, faded by `1 - since/DUST_S`, with the x positions taken from the seed.
- Test: `tests/shipalert.test.js` (Node, `roomDust`), and `tests/shakeview.test.js` (new, browser)

**Interfaces:**
- Consumes: `shipAlert().shake` and `.dust` (Task 1). `alert` is already computed in `drawCutaway` (Task 3).

- [ ] **Step 1: Write the failing Node test.** `roomDust` draws at most six specks, all inside the room's box, the same specks each time for the same inputs, and lower at a later `since`.
- [ ] **Step 2: Write the failing browser test** in `tests/shakeview.test.js`, on the burn view of the narrow build:
  - set `G.hullHit = { at: now, size: 1 }` and draw a frame, then draw the same frame with no hit, and assert that the translate differs (wrap `drawCutaway`'s `ctx.translate` or compare the canvas);
  - 0.5 s later the frame matches the no-hit one;
  - with `Settings.reduceMotion` on, the hit frame matches the no-hit frame.
- [ ] **Step 3: Run and see them fail.** Expected: FAIL.
- [ ] **Step 4: Implement.**
- [ ] **Step 5: Run them again,** together with `tests/drawbudget.test.js`. Expected: PASS.
- [ ] **Step 6: Commit.** The message is "The ship reacts: a hit shakes the cutaway and drops dust (#1450)".

### Task 5: The couch press

**Files:**
- Modify: `js/figures.js`:
  - `figPose(name, frame, frames, float = 0, press = 0)`. The couch case applies the approved press values times `press`.
  - `figDraw` passes `pose.press || 0`.
- Modify: `js/burnpanel.js`: `couchPress(g) -> 0..1`, equal to `roomRamp`-like `clamp((g - 0.5) / (HARD_G - 0.5), 0, 1)`, so it is full at the hard burn's g (`HARD_G`).
- Modify: `js/shiplife.js`, the people loop: for `pose.name === 'couch'` while not in a dock, pass `{ ...pose, press: couchPress(burnState().g) }`. Compute `burnState()` once before the loop.
- Test: `tests/shipalert.test.js` (Node: `figPose`, `couchPress`)

**Interfaces:**
- Produces: `couchPress(g)` and `figPose`'s fifth parameter.

- [ ] **Step 1: Write the failing Node tests.**
  - `couchPress(0.3)` is 0. `couchPress(HARD_G)` is 1. The value rises in between.
  - `figPose('couch', 0, 1, 0, 1)` has a lower `hip` and a lower `squash` than `figPose('couch', 0, 1, 0, 0)`.
  - Press 0 deep-equals today's couch pose.
  - Another posture ignores press.
- [ ] **Step 2: Run and see them fail.** Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run them again,** together with `node --test tests/figures*.test.js` if any exist. Expected: PASS.
- [ ] **Step 5: Commit.** The message is "The ship reacts: the hard burn presses people into the couches (#1450)".

### Task 6: Rule 17 and its target

**Files:**
- Modify: `docs/bible/look.md`: rule 17, with the approved text
- Create: `docs/bible/alarm-target.png`, a copy of the approved mockup still `scratchpad/react/still/2-alarm/0000.png`

- [ ] **Step 1:** Add rule 17 as approved and copy the target picture.
- [ ] **Step 2:** If look.md's rules are listed anywhere else, check that list. Run `grep -rn "rule 16" tests docs`, and update a count or a list it shows.
- [ ] **Step 3: Commit.** The message is "The ship reacts: look.md rule 17 and its target (#1450)".
