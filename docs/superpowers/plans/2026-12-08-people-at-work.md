# People at Work Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** People at work show their job. Five kinds of work (console, panel, stove, stock, care) each get their own loop, a tool in the hand,
and one thing at the post that changes in step. This covers the burn view, the dock and the ports.

**Architecture:**
- A `WORK` table in `js/figures.js` gives each kind its key poses, beats, tool and change key.
  - The motion layer runs those keys when the pose names a kind (`pose.work`).
  - `workBeat` gives the key a worker is in, from the same clock and seed.
- The ship (`js/shiplife.js`), the dock (`js/dock.js`) and the ports (`js/portview.js`) name each worker's kind and face them side-on to it.
- A prop drawn by `js/rooms.js` (`workProp`) shows the post's change from the worker's beat. It is called in each view's people pass just
  before the person, so the rooms' cached images are untouched.

**Tech Stack:** vanilla JS classic scripts, canvas 2D, `node:test`, Playwright via `tests/helpers.js`.

**Spec:** `docs/superpowers/specs/2026-12-08-people-at-work-design.md` (the approved rule 18 text and the mockup's keys are in it).

## Global Constraints

- No emojis anywhere. Desktop only.
- Classic scripts in one global scope; every new top-level name is unique (`tests/globals.test.js`).
- Nothing new on `G`. New logic is pure, taking what it reads as parameters (`tests/nodecontext.js`).
- Who works, and when, is unchanged: `posture()`'s test for `work` and `work-sit` stays as it is, except that the medbay seat joins the seated
  rooms.
- Under reduced motion (`Settings.reduceMotion`, `still`), the pose holds the kind's first key, the tool stays in the hand, and the prop holds
  key 0's state.
- No light changes more than twice a second, and nothing is brighter than the people (rules 10 and 13).
- A test asserts a tuned number through its constant (`WORK.panel.beats`), not a literal.
- Commits end with:
  ```
  Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
  Claude-Session: https://claude.ai/code/session_01JuDamJqqTVwdxFXAaUSNBT
  ```

## Review Focus

These are failure modes the spec implies but no task's tests cover directly:

1. **A worker whose kind is null** (a passenger or the hand at a post through a scene record). They keep today's generic loop, with no
   tool and no prop, and nothing throws. Pinned in Task 2.
2. **A turn into work.** Arriving at the post, a walker blends into the work keys and turns side-on without a jump. The existing turn hold and
   blend apply, and `motion.test.js`'s no-jump test covers the new keys. Pinned in Task 1.
3. **The figure cache's size.** `pose.beat` and `pose.work` join the cache key. A shift's frames stay inside the draw budget. Pinned in
   Task 3, through `drawbudget.test.js`.
4. **A worker in the couch, strap or float phases.** They are not at work (`posture()` picks other postures first), so no tool or prop shows
   in the burn or the flip. Pinned in Task 3.
5. **Facing at a port with a mirrored entry** (`face: -1`). The prop is drawn on the side they face. Pinned in Task 4.

---

### Task 1: The work kinds in the motion layer

**Files:**
- Modify: `js/figures.js`. Add `WORK`, `workBeat`, `workTool` near `MOTION_KEYS`. Change `motionStep` to read `want.work`. Call `workTool`
  from `figDraw`'s side-on branch.
- Modify: `tools/mutants.json`. Add the planted bug.
- Test: `tests/work.test.js` (new, node), `tests/motion.test.js` (the no-jump test covers the kinds).

**Interfaces:**
- Produces:
  - `WORK`: `{ console|panel|stove|stock|care: { sit: bool, keys: [partial motionKey], beats: [seconds], tool: 'driver'|'ladle'|'slate'|'scanner'|null, change: [key indices] } }`
  - `workBeat(kind, now, seed, reduce) -> integer` (the key index).
  - `workTool(ctx, kind, armF, armB, beat)`: draws the tool in the hand, in the figure's frame.
  - `pose.work` (a kind) and `pose.beat` (an integer) are read by `motionStep` and `figDraw`.

- [ ] **Step 1: Write the failing node tests** in `tests/work.test.js`. Load `js/util.js` and `js/figures.js` as `motion.test.js` does,
  exporting `WORK`, `workBeat`, `motionStep`, `motionAt` and `MOTION_KEYS`.
  ```js
  test('the five kinds have keys of their own, none the generic loop', ...)
  //   kinds are exactly ['console','panel','stove','stock','care'];
  //   for any two kinds a, b: motionStep(null, { name: a === 'console' ? 'work-sit' : 'work', work: a }, 1.3, 0.2, false).q
  //   differs from b's (most(...) > 0.05); and each differs from the same call without `work`
  test('two people at the same work are not in step', ...)
  //   at now 5, seeds 0.11 and 0.62 give q's differing by > 0.05 for every kind
  test('workBeat walks the keys with the beats', ...)
  //   with seed 0, for each kind: at now = sum(beats[0..i-1]) + beats[i] / 2, workBeat === i
  test('under reduced motion the work and its beat hold still', ...)
  //   workBeat(kind, 1, s, true) === workBeat(kind, 9, s, true) === 0, and the motionStep q's at now 1 and 9 are equal
  test('the tools are the kinds\' own', ...)
  //   WORK.panel.tool === 'driver', stove 'ladle', stock 'slate', care 'scanner', console null; WORK.console.sit === true
  ```
  In `tests/motion.test.js`, extend the no-jump test so it also walks each `WORK` kind, through `motionStep` with `work`, by the same
  0.12 rad bound.

- [ ] **Step 2: Run them to see them fail.**
  Run: `node --test tests/work.test.js tests/motion.test.js`
  Expected: FAIL, with `WORK` undefined.

- [ ] **Step 3: Implement it in `js/figures.js`.**
  - `WORK`: the keys and beats from the spec's table, the console keys over the seated base. The `change` keys:
    - console `[1, 2]`
    - panel `[3]`
    - stove `[6, 7]`
    - stock `[3]`
    - care `[0, 1, 2]`
  - `motionStep`: when `want.work` names a kind, `q0` comes from `motionRun` over that kind's keys, each merged over `motionKey` (and the
    seated base when `sit`), looping, at the same `t` and seed. Everything else (idle, blend, turn, rounding) is as today. With no kind the
    generic `work` and `work-sit` keys run as now.
  - `workBeat`: the index `motionRun` lands on for the same `t` (`reduce ? 0 : now`) and the seed offset.
  - `workTool`: in `figDraw`'s side-on branch, after the front arm, when `pose.work` has a tool.
    - The driver, ladle and scanner are drawn at the front hand (`armF[2]`), rotated by the forearm angle (`armF[4]`).
    - The slate is drawn at the back hand (`armB[2]`), upright at the chest. Its ticks are `beat`-dependent: one more from the key after the
      tap.
    - The shapes follow the spec's mockup.
    - Outlines are `FIG_LINE`. The scanner's lamp blinks no faster than twice a second.

- [ ] **Step 4: Run the tests to see them pass.**
  Run: `node --test tests/work.test.js tests/motion.test.js tests/globals.test.js`
  Expected: PASS.

- [ ] **Step 5: Add the planted bug** to `tools/mutants.json`:
  - name `work-loop-ignored`, file `js/figures.js`;
  - `find`: the exact condition in `motionStep` that picks the kind's keys;
  - `replace`: the same with the kind test made false;
  - `by`: `["the five kinds have keys of their own, none the generic loop"]`.

- [ ] **Step 6: Commit:** `People at work: the five kinds in the motion layer (#1451)`.

### Task 2: Who works at what on the ship, facing their work

**Files:**
- Modify: `js/shiplife.js`:
  - `posture()` (around line 745);
  - `routineTarget`'s stove spot (line 620);
  - new `WORK_OF`, `WORK_FACE` and `workOf` near `postOf`.
- Modify: `js/dock.js:32` (the junior's pose gains `work: 'stock'`).
- Test: `tests/work.test.js` (node part for `workOf`) and `tests/burnview.test.js`. Update the cook's spot assertion at line 889, naming
  #1451.

**Interfaces:**
- Consumes: `WORK` (Task 1).
- Produces:
  - `workOf(p) -> kind|null`:
    - `aid` gives `'care'`, `repair` gives `'panel'` and `stove` gives `'stove'`;
    - otherwise `WORK_OF[p.role]`, or null.
  - `WORK_OF = { pilot, slicer, xo, captain, gunner, medic: 'console', engineer: 'panel', cook: 'stove', quartermaster, icehand: 'stock' }`
  - `WORK_FACE`: the way a standing worker faces in a room, `{ room: 1|-1 }`. A repair hand faces the room's middle.
  - `posture()` returns `work` (the kind) and `view: 'side'` on a `work` or `work-sit` pose.

- [ ] **Step 1: Write the failing tests.**
  - Node (`tests/work.test.js`), loading `js/shiplife.js`'s needs as other node tests of it do:
    - every role in `WORK_OF` maps to a kind in `WORK`;
    - `workOf({ role: 'passenger', at: 'post' })` is null;
    - `workOf({ role: 'gunner', at: 'aid' })` is `'care'`;
    - `workOf({ role: 'gunner', at: 'repair' })` is `'panel'`.
  - Browser (`tests/burnview.test.js`, in the working routine's setup at line 870), in a shift in the move phase, from `posture()`:
    ```js
    // the engineer's pose: name 'work', work 'panel', view 'side', face === WORK_FACE.engine
    // the pilot: 'work-sit', work 'console', view 'side'; the medic at the medbay seat: 'work-sit', work 'console', face === SEAT_FACE.medbay
    // the cook: 'work', work 'stove', view 'side', face === WORK_FACE.galley, x within the galley's hob (the span roomGalley draws it over)
    // a passenger at the table: no `work` field
    ```
    Change line 889's spot to the new stove place, with the message naming #1451.

- [ ] **Step 2: Run them to see them fail.**
  Run: `CHROMIUM_PATH=... node --test tests/work.test.js tests/burnview.test.js`
  Expected: FAIL (no `work` field, `view` is `'back'`).

- [ ] **Step 3: Implement it.**
  - `posture()`:
    - the seated rooms are `SEATED_STATIONS` (`bridge`, `gunnery`, `medbay`) when `onSeat(p)`;
    - on a work pose, add `work: workOf(p)` when not null;
    - set `view: 'side'`;
    - set `face`: the chair's when seated, else `WORK_FACE[p.room]`, or toward the room's middle for `repair`.
  - The stove spot moves in front of the galley's hob, facing it. Take the hob's x from `roomGalley`'s drawing, as `galleyAirAt` takes the
    kettle's.
  - The dock's `count` pose gains `work: 'stock'`.

- [ ] **Step 4: Run the tests to see them pass**, with `tests/moves.test.js` and the `*pin.test.js` files.
  Run: `CHROMIUM_PATH=... node --test tests/work.test.js tests/burnview.test.js tests/moves.test.js tests/dock*.test.js`, then
  `npm run test:changed`
  Expected: PASS.
  - A pin that records the cook's spot or a worker's view is re-pinned with `npm run pin:from`, named in the commit.

- [ ] **Step 5: Commit:** `People at work: each worker's kind and facing on the ship (#1451)`.

### Task 3: The post's change, drawn from the worker's beat (burn view and dock)

**Files:**
- Modify: `js/rooms.js`. Add `WORK_REACH`, `workAt` and `workProp` near `roomAir`.
- Modify: `js/shiplife.js`, the people pass (around line 1246): compute the beat, put it on the pose, and draw the prop before the person.
- Test: `tests/work.test.js` (browser part) and `tests/drawbudget.test.js` (unchanged, must pass).

**Interfaces:**
- Consumes: `workBeat` (Task 1); `pose.work` and `face` (Task 2).
- Produces:
  - `WORK_REACH = { console: [26, -56], panel: [20, -74], stove: [18, -36], care: [30, -64] }`: world units from the worker's feet toward
    their face, from the mockup.
  - `workAt(kind, x, floor, face) -> { x, y, face }`. The care point is the medbay cot's monitor when the worker is in the medbay.
  - `workProp(ctx, kind, at, beat, time)` draws:
    - console: the bracket on the screen, closed on the change keys;
    - panel: the open cover and the board, the lamp amber blinking at 2 Hz at most, green on the change key;
    - stove: the pot, the lid up on the change keys, the steam thicker with it;
    - care: the trace, larger on the change keys;
    - stock: nothing (the tick is on the slate, Task 1).
  - In the people pass, a work pose gets `beat: workBeat(pose.work, clock, personShare(p, 7), still)` before `drawPerson`. Then
    `workProp(ctx, pose.work, workAt(...), pose.beat, time)` is called just before `drawPerson`.

- [ ] **Step 1: Write the failing browser tests** in `tests/work.test.js`. Wrap `window.workProp` and `window.workTool` to record their
  arguments, as the earlier graphics tests wrap `figDraw`.
  ```js
  test('the engineer at the drive holds the driver and the panel stands open, its lamp green on the step back', ...)
  //   in a shift in cruise: workTool called with 'panel'; workProp called with 'panel' at a point on the engineer's facing side;
  //   with the clock set so workBeat === WORK.panel.change[0], the recorded beat is that key
  test('the cook holds the ladle and the lid is up on the lid keys', ...)
  //   workProp('stove', ..., beat) with beat in WORK.stove.change at a time chosen by workBeat
  test('under reduced motion a worker and their post are the same a second apart', ...)
  //   Settings.reduceMotion = true; the recorded (pose.q, beat) at clock t and t + 1 are deepEqual
  test('nobody works in the flip or on the couches', ...)
  //   in the couch and float phases no workProp or workTool call
  test('the dock\'s junior takes stock with a slate', ...)
  //   in a dock scene, workTool called with 'stock' for the junior
  ```

- [ ] **Step 2: Run them to see them fail.**
  Run: `CHROMIUM_PATH=... node --test tests/work.test.js`
  Expected: FAIL (`workProp` is not defined).

- [ ] **Step 3: Implement `WORK_REACH`, `workAt` and `workProp` in `js/rooms.js`, and the people pass's beat and call in
  `js/shiplife.js`.** The shapes and colours follow the mockup (the spec's "Left to the builder"). The props are dimmer than the people.

- [ ] **Step 4: Run the tests to see them pass.**
  Run: `CHROMIUM_PATH=... node --test tests/work.test.js tests/drawbudget.test.js tests/lightview.test.js tests/shakeview.test.js`
  Expected: PASS.

- [ ] **Step 5: Commit:** `People at work: the post changes with the work (#1451)`.

### Task 4: The ports' workers

**Files:**
- Modify: `js/portview.js`.
  - The `folk` entries that work (`name: 'work'` or `'work-sit'`) gain `work` and, standing, `view: 'side'` with a `face`:
    - Lagos: `ngozi` stove, `seller` panel, `repairer` panel, `clerk` console.
    - Ceres: `c-noodles` stove, `c-guild` console, `parts` stock.
    - Eros: `e-trader` stock, `e-feld` console, `e-hob` panel, `e-repairer` panel.
  - `portCast` (line 155) carries `work` onto the cast entry.
  - The people loop (line 1021) passes `work` and `beat` into the pose and calls `workProp` before `drawPerson`, in both its drawing paths.
- Test: `tests/work.test.js` (browser) and `tests/portview.test.js` (unchanged, must pass).

**Interfaces:**
- Consumes: `WORK`, `workBeat` and `workTool` (Task 1); `workAt` and `workProp` (Task 3).
- Produces: `folk[i].work` (a kind) and the cast entries' `work`.

- [ ] **Step 1: Write the failing tests.**
  - Node: for every port layout, every folk entry whose `name` is `work` or `work-sit` has a `work` in `WORK`, and those standing have
    `view: 'side'`.
  - Browser:
    - at Lagos at 14:00, `workTool` is called with `'stove'` for Ngozi;
    - `workProp` is called with `'stove'` on her facing side;
    - an entry set to `face: -1` draws its prop at an x less than its own.

- [ ] **Step 2: Run them to see them fail.**
  Run: `CHROMIUM_PATH=... node --test tests/work.test.js`
  Expected: FAIL.

- [ ] **Step 3: Implement it as the Files list says.** The seed and the clock are the ones `motionApply` already gets there.

- [ ] **Step 4: Run the tests to see them pass.**
  Run: `CHROMIUM_PATH=... node --test tests/work.test.js tests/portview.test.js tests/ceresview.test.js tests/journey-port.test.js`
  Expected: PASS.

- [ ] **Step 5: Commit:** `People at work: the ports' workers (#1451)`.

### Task 5: The rule, the target picture and the full checks

**Files:**
- Modify: `docs/bible/look.md`:
  - add rule 18, word for word from the spec;
  - add one sentence to rule 4: "At work they are side-on to the work and face it (rule 18)."
- Create: `docs/bible/work-target.png`, a still of the built burn view in a shift (the engine room and the hold), taken with the mockup's
  `mock.js` approach against the built code.
- Test: the full checks.

- [ ] **Step 1: Write the docs and the picture.**
- [ ] **Step 2: Run the full checks, one at a time.**
  - `CHROMIUM_PATH=/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell npm test`
  - `npm run test:editor`
  - `npm run coverage -- --check` (in the background)
  - `node tools/mutants.js --only work-loop-ignored` (on a clean tree)

  Expected: all pass. The planted bug is caught.
- [ ] **Step 3: Commit:** `People at work: rule 18 and its target (#1451)`.
