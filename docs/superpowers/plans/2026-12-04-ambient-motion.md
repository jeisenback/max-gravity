# Ambient Motion Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every room in the burn view and the ports has something small moving all the time, each on its own clock, still under reduced motion
(#1446, look.md rule 13).

**Architecture:** Four small shared pieces in `js/rooms.js`. The burn view's three still rooms draw them through `roomLive`, as #1123's motion
does. Every port kind except `pad` gets a `PORT_LIVE` entry in `js/portview.js`, and `drawPortView` passes `PORT_LIVE` a held clock (0) under
`Settings.reduceMotion`. The approved mockup (worktree `scratchpad/motion-wt`, `MOCK_LIVE` in its `js/portview.js`, the `MOCK` lines in its
`js/rooms.js`) is the reference for what each room draws and where. Port its drawing; do not copy its `mock` names.

**Tech Stack:** Vanilla JS classic scripts, canvas. Node tests through `tests/nodecontext.js`, browser tests through `tests/helpers.js`.

**Spec:** `docs/superpowers/specs/2026-12-04-ambient-motion-design.md`

## Global Constraints

- No light changes state more than twice a second: each on or off spell lasts at least 0.5 s.
- Each moving thing takes a seed. Two pieces with different seeds are not in step.
- Nothing new is kept on `G`. There are no new top-level names beyond those named here (`tests/globals.test.js`).
- No text under 12 px, and no new text, except Kaur's price board, which is drawn as it is today.
- A fitting in a shut bay (the market's and the stalls' `open` keys) holds still and dark.
- The burn view's existing motion and its life-support fan's look are unchanged.
- No emojis. Desktop only.

## Review Focus

- **The draw budget** (`tests/drawbudget.test.js`) with the head and the workshop in view. The new live calls must fit, so run it in Task 2.
- **The stalls at night with every bay shut** still move (the ceiling cable). Task 3 tests it.
- **A port drawn with no cached picture** (Node, or `portRoomImage` returning null) still draws its `PORT_LIVE`. Task 3's Node test covers it.
- **The floor port's Earth under reduced motion** stays at a turn of 0.5. Existing port tests hold with `reduceMotion` set, and Task 3 runs
  `tests/erosview.test.js`, `tests/ceresview.test.js` and `tests/lightview.test.js`.
- **The airlock at the dock** (`s.lock.lit`) draws no standby blink over the lit lamp. Task 2 tests it.

---

### Task 1: The shared pieces

**Files:**
- Modify: `js/rooms.js`. Add the pieces after `roomSeg`. Take `roomFan` out of `roomLifeSupport`'s `fan` (its `roomLive` blade loop) and call it
  there.
- Test: `tests/ambient.test.js` (new, Node, loading the same FILES as `tests/lighting.test.js`)

**Interfaces:**
- Produces:
  - `roomPhase(time, seed, period) -> [0, 1)` is where in its period a piece is, offset by its seed, and is never negative.
  - `roomBlink(ctx, x, y, r, col, time, seed, dark = '#24384c')`. Period `1.5 + frac(seed * 0.618) * 2.5` s, duty `0.4 + frac(seed * 0.377) * 0.2`.
  - `roomDrip(ctx, x, y, fall, time, seed, col = 'rgba(150,200,235,0.9)')`. Period `2.5 + frac(seed * 0.618) * 1.5` s. For 85% of the period the
    drop swells at y, then it falls `fall` units.
  - `roomCable(ctx, x0, y0, x1, y1, sag, time, seed, col = '#1c2228')`. It sways ±3 units, period `5 + frac(seed * 0.618) * 4` s.
  - `roomFan(ctx, cx, cy, len, time, rate, at, col = '#4a5662', lw = 3)` draws three blades of length `len`, at angles
    `time * rate + at + b * 2.094`. Life support calls it with `len` 9.5, `rate` `7 + k` and `at` `k`, so its blades are unchanged.

- [ ] **Step 1: Write the failing tests in `tests/ambient.test.js`**
  - `roomPhase stays in [0, 1) for negative and large times`.
  - `roomBlink holds each state at least half a second`. Sample seeds 1 to 20 at 1/60 s over 20 s with the `recorder` from
    `tests/livingship.test.js:539` (copy it), read the fill colour of each dot, and assert that every run between changes lasts at least 30
    samples.
  - `roomBlink with different seeds is not in step`. Seeds 1 and 2 over 20 s differ in at least 20% of samples.
  - `roomDrip's drop falls to y + fall and no further`.
  - `roomCable sways`. Its control point differs at t = 0 and t = 2, and moves by no more than 3 units.
  - `life support's fan blades are drawn as before`. Draw `drawRoom('lifesupport', ...)` at `s.time` 1.3 with the recorder. Its blade
    segments run from `[cx, cy]` to `[cx + cos(a) * 9.5, cy + sin(a) * 9.5]`, with `a = 1.3 * (7 + k) + k + b * 2.094`, for fans k = 0 and 1.

- [ ] **Step 2: Run it and see it fail**
  Run: `node --test tests/ambient.test.js`
  Expected: FAIL, `roomPhase is not defined` (or similar).

- [ ] **Step 3: Implement the five functions in `js/rooms.js`, and call `roomFan` from `roomLifeSupport`'s `fan`.**

- [ ] **Step 4: Run the tests and the room tests**
  Run: `node --test tests/ambient.test.js tests/livingship.test.js tests/globals.test.js`
  Expected: PASS

- [ ] **Step 5: Commit** with the message "Ambient motion: the shared pieces (#1446)".

### Task 2: The burn view's still rooms

**Files:**
- Modify: `js/rooms.js`:
  - `roomHead`: the tap drips into the basin, inside its `at(0.7, B, F - 40, ...)`. `roomDrip(ctx, x + 0.8, y - 5.2, 5.2, s.time, 1)`.
  - `roomWorkshop`: the print's time-left bar grows over a 30 s period, and a run light blinks at `u(55.4), F - 52.5`, seed 2.
  - `roomAirlock`: a standby blink at `x + 6, y - 16`, r 0.8, `#4f8ab0` on `#1e2e3c`, seed 3. Only when not `s.lock.lit`.
  - All of it goes through `roomLive`.
- Test: `tests/ambient.test.js`

**Interfaces:**
- Consumes: `roomDrip`, `roomBlink`, `roomPhase` from Task 1.

- [ ] **Step 1: Write the failing tests**
  - `every burn room moves`. For each id in `ROOM_DRAW`, `drawRoom` with the recorder at `s.time` 0.7 and 2.9, in cruise by day, draws
    different calls. Use the room-state builder the `rects` helper in `tests/livingship.test.js:347` uses (`RR`, `RS`); copy what it needs.
  - `a burn room holds still on a held clock`. The same calls twice at `s.time` 0.
  - `the airlock's standby light is off while the lock is lit`. With `s.lock = { open: true, lit: true }`, no fill of `#4f8ab0` at any time.
- [ ] **Step 2: Run them.** Expected: FAIL for head, workshop and airlock only.
- [ ] **Step 3: Implement the three rooms.**
- [ ] **Step 4: Run** `node --test tests/ambient.test.js tests/livingship.test.js` and then
  `CHROMIUM_PATH=... node --test tests/drawbudget.test.js tests/burnview.test.js`. Expected: PASS.
- [ ] **Step 5: Commit** with the message "Ambient motion: the head, the workshop and the airlock (#1446)".

### Task 3: The ports

**Files:**
- Modify: `js/portview.js`:
  - Give every `PORT_ROOMS` kind except `pad` an entry in `PORT_LIVE`, as the mockup's `MOCK_LIVE` draws it, merged into the existing market
    and yard entries. Its comment lists what moves where.
  - Small helpers (a trace, and a flicker of summed sines) go in `PORT_LIVE`'s file as `portTrace(ctx, x, y, w, h, time, seed)` and
    `portFlicker(time, seed) -> [0, 1]`.
  - In `drawPortView`, `PORT_LIVE` gets `Settings.reduceMotion ? 0 : time / 1000`. The floor port keeps its own check.
- Test: `tests/ambient.test.js` (Node) and `tests/ambientview.test.js` (new, browser)

**Interfaces:**
- Consumes: `roomBlink`, `roomDrip`, `roomCable`, `roomFan`, `roomPhase` (Task 1). `portClosedDoors`, `portBoardText` (existing).

- [ ] **Step 1: Write the failing tests**
  - Node, `every port kind but the pad has something moving`. Load `js/portview.js` with the FILES and `Settings: { reduceMotion: false }`. For
    each kind in `PORT_ROOMS` except `pad`, with a room box from the first layout in `PORT_LAYOUTS` that uses that kind (`levels` and `well`
    from the layout, `bays` from the room), and `open` with every folk key true: `PORT_LIVE[kind]` draws differently at some two of the times
    `0, 0.5, 1, ..., 12`.
  - Node, `the stalls move at night with every bay shut`. Same, with every `open` key false.
  - Node, `a shut bay's fittings hold still`. The market with `repairer: false` draws no soldering flicker: its calls at 0.5 and 3.1 differ
    only by the market's own screen and floor port. To check this, compare against the market entry run with `ngozi: false` and
    `repairer: false`, where only the floor port moves, and assert the calls at the two times match once the floor port's clip block is
    removed. If that proves fiddly, assert instead that no `rgba(255,220,160` fill appears.
  - Browser (`tests/ambientview.test.js`), `the port holds still under reduced motion`. Land at Lagos as `tests/lightview.test.js` does, and set
    `Settings.reduceMotion = true`. `drawPortView` at time 1000 and at 7300 into two 1280x800 canvases gives the same `toDataURL()`. With it
    false they differ. Turn `G.portWalkers` and people's motion off as lightview does, or compare a crop of a room with nobody in it (the
    clinic's monitor box).
- [ ] **Step 2: Run them.** Expected: the Node tests fail for every kind but market and yard, and the browser test fails on reduced motion.
- [ ] **Step 3: Implement** the `PORT_LIVE` entries, the two helpers, and the held clock.
- [ ] **Step 4: Run** `node --test tests/ambient.test.js tests/ceresview.test.js tests/erosview.test.js tests/globals.test.js` and
  `CHROMIUM_PATH=... node --test tests/ambientview.test.js tests/lightview.test.js tests/views.test.js`. Expected: PASS.
- [ ] **Step 5: Commit** with the message "Ambient motion: the ports (#1446)".

### Task 4: The rule, the planted bug and the full checks

**Files:**
- Modify: `docs/bible/look.md`. Add rule 13 as approved (the text from the conversation), naming `motion-target.png`, approved over a mockup
  clip on 2026-12-04.
- Create: `docs/bible/motion-target.png`, a still of the Lagos clinic and the Gravity Well from the built game. Copy
  `scratchpad/motion/frames/3-lagos/0060.png` only if the built game differs from it by nothing that matters. Otherwise re-shoot with
  `scratchpad/motion/clip.js` pointed at the main tree (`WT=/home/user/max-gravity`).
- Modify: `tools/mutants.json`. Add a planted bug `ambient-port-ignores-reduced-motion` that makes `drawPortView` pass `time / 1000` to
  `PORT_LIVE` whatever the setting.
- Modify: `tools/coverage-floor.json`, only if `npm run coverage -- --check` asks for it.

- [ ] **Step 1:** Write the rule and the picture, and add the planted bug.
- [ ] **Step 2:** Run `node tools/mutants.js --only ambient-port-ignores-reduced-motion` (or the tool's equivalent flag). Expected: caught by
  `tests/ambientview.test.js`.
- [ ] **Step 3:** Run the full suite, `CHROMIUM_PATH=... npm test` and `npm run test:editor`, then `npm run coverage -- --check`. Expected: all
  pass.
- [ ] **Step 4: Commit** with the message "Ambient motion: rule 13 and its planted bug (#1446)".
