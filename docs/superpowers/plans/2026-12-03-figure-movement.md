# Figure Movement and Idle Life Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** People in the burn view and the port views move with weight. Their poses ease between keys, blend from one posture to the next, and breathe, glance and fidget, instead of snapping between fixed frames like marionettes.

**Architecture:**
- **Motion code in `js/figures.js`.** A motion layer of pure functions turns a posture, a time and a person's seed into joint angles. It lives in `js/figures.js` because many Node tests load that file and `js/shiplife.js` by explicit lists, and a new file would have to join every list.
- **Overrides on the pose.** `drawPerson` takes two optional overrides: `pose.q`, the side-on angles, and `pose.va`, the arms in a front or back view. Without them it draws as now.
- **A per-person blend state.** A small state map, held in memory and keyed by person, blends one posture into the next.
- **The cache.** The figure cache keys on the angles rounded, so the draw budget holds.

**Tech Stack:** Vanilla JS classic scripts and canvas, Node tests through `tests/nodecontext.js`, Playwright through `tests/helpers.js`, and `ffmpeg` for the mockup clip.

**Spec:** `docs/superpowers/specs/2026-12-03-figure-movement-design.md`

## Global Constraints

- Approach A, keyframed poses with easing and blending (the owner, 2026-12-03).
- A turn holds side-on for a beat, then flips. There are no new in-between drawings (the owner, 2026-12-03).
- Nothing is wired into the game's views before the owner approves the mockup clip and the `look.md` rule. The motion functions may exist first, as the mockup's engine.
- Postures with keys: `stand`, `walk`, `sit`, `work`, `work-sit` and `climb`. `couch`, `bunk`, `strap`, `tether` and every `cat-*` draw exactly as now.
- The front and back views get their own small key sets: standing, sitting and working facing you or the wall, and climbing from behind.
- Reduced motion:
  - the idle layer is off, and posture changes cut;
  - a burn view walk's step still moves;
  - the port views put people in place as now.
- Idle motion and blends run on the real clock, passed in as a parameter. A walk follows the ground covered.
- The draw budget `tests/drawbudget.test.js` holds, at its current limits. If it cannot, stop and ask the owner before raising any.
- The motion state is not saved, and no new field goes on `G` unless it is declared in the literal in `js/game.js`.
- Planted bug: the blend switched off, so a change of posture snaps.
- No emojis. Desktop only. `npm test` and `npm run test:editor` pass before every push.

## Review Focus

1. **Postures without keys.** A posture the keys do not cover (the cat, a crash couch, a bunk, the float) must draw exactly as now. Pinned in Task 1.
2. **A jump in the clock.** A long gap (a hidden tab, a load, the time-lapse) must not play a stale blend or a wild idle swing. The state resets past a gap. Pinned in Task 1.
3. **People who leave.** Someone who leaves or dies must not keep a state that grows without bound. Stale entries are dropped. Pinned in Task 4.
4. **Facing changes during a blend.** A walker reversing mid-step holds side-on and then flips, and is never drawn mirrored mid-pose for a frame. Pinned in Task 1.
5. **A crowd idling at night.** Many people idle on screen at once must keep the burn frame inside the budget. Pinned in Task 4.

---

### Task 1: The motion layer (pure functions, not yet wired in)

**Files:**
- Modify: `js/figures.js`. Add the motion constants and functions after `figJoints`. Make `drawPerson` and `figView` honour `pose.q` and `pose.va`.
- Test: `tests/motion.test.js` (new, Node).

**Interfaces:**
- Produces:
  - `MOTION_KEYS`, `{ [name]: { keys: [q...], beats: [seconds...] } }` for each keyed posture. Each `q` is `figPose`'s shape: `{ hip, rot, arms: [4], legs: [4], head, squash }`.
    - `stand`: 4 keys (neutral, weight left, weight right, breath).
    - `walk`: 8 keys a cycle, two steps of contact, down, passing and up.
    - `sit`, `work` and `work-sit`: 3 keys each.
    - `climb`: 4 keys.
    - Initial values come from today's `figPose` at its frames, so the first clip is recognisably the same people.
  - `MOTION_VIEW_KEYS`, `{ stand, sit, work, climb }` for the front and back views. Each key is a pair of arms in `FIG_VIEW_ARMS`'s shape.
  - `MOTION = { BLEND: 0.33, TURN_HOLD: 0.2, GAP: 1.5, ROUND: 0.04 }`, all in seconds or radians. These are tuned in Task 2.
  - `motionAt(name, t, seed) -> q | null`. It eases between the posture's keys with a cubic ease in and out, at time `t` in seconds, offset by `seed` (0 to 1). For `walk`, `t` is the cycle phase from the ground covered, in cycles. It returns null for an unkeyed posture.
  - `motionViewAt(name, t, seed) -> arms | null`, the same for the front and back views.
  - `motionIdle(q, name, t, seed, reduce) -> q`. It adds breathing (squash), a glance (head) and a fidget (an arm) to `stand`, `sit`, `work` and `work-sit`. The amounts are bounded and the timings seeded. Under `reduce` it returns `q` unchanged.
  - `motionStep(state, want, now, seed, reduce) -> { state, q, va, face }`:
    - `want` is `posture()`'s pose, with `name`, `view`, `face` and `frame` or `phase`.
    - `state` is `null` or `{ name, face, from, at, turnAt }`.
    - A change of `name` blends from the last drawn angles over `MOTION.BLEND`, eased.
    - A change of `face` holds side-on for `MOTION.TURN_HOLD`, then flips.
    - `now - state.seen > MOTION.GAP` resets the state, with no blend.
    - Under `reduce` there is no blend, and the pose cuts.
  - `motionRound(q) -> q`, every angle rounded to `MOTION.ROUND`, for the cache key.
  - `drawPerson(ctx, pose, x, y, look)`: when `pose.q` is set, it draws from it in place of `figPose`; when `pose.va` is set, `figView` takes it in place of `FIG_VIEW_ARMS[name]`. Otherwise it draws as now.

- [ ] **Step 1: Write the failing tests** in `tests/motion.test.js`. Load `js/util.js` and `js/figures.js`.
  - `no posture jumps: through its keys, every keyed posture's angles move less than 0.12 rad between two moments a sixtieth of a second apart`. For each keyed name, sample `t` from 0 to 10 in steps of 1/60, and assert the maximum absolute change of every angle and of `hip` is under 0.12 (hip under 1.5).
  - `the walk repeats with the step, so the feet do not slide: motionAt('walk', p) equals motionAt('walk', p + 1)`.
  - `a change of posture blends over MOTION.BLEND, not one frame`:
    - step from `stand` to `sit` at 60 fps;
    - the hip's change per frame stays under 1.5;
    - it reaches the sit's angles after `MOTION.BLEND` (within 0.05 s).
  - `under reduced motion a change of posture cuts, and the idle layer adds nothing`.
  - `a turn holds side-on, then flips`:
    - `face` stays at the old value for `MOTION.TURN_HOLD`, then changes;
    - the view is `side` during the hold, never mirrored mid-hold.
  - `a gap in the clock resets the state: a step after now + 5 plays no blend`.
  - `two people idle differently: motionIdle with seeds 0.1 and 0.6 differs at the same t`.
  - `the idle layer is bounded: over 120 s, squash within 0.98 to 1.02, head within 0.25 of the key's, arms within 0.2`.
  - `postures without keys draw as now: motionAt returns null for couch, bunk, strap, tether and cat-walk`.
  - `drawPerson draws from pose.q when given, and as before without it`. With a counting stub context, a pose with `q` equal to `figPose`'s angles at a frame makes the same calls as the pose without `q`.
- [ ] **Step 2: Run them and see them fail:** `node --test tests/motion.test.js`. Expected: FAIL, because `motionAt` is not defined.
- [ ] **Step 3: Implement** the constants and functions, and the two `drawPerson`/`figView` overrides, in `js/figures.js`.
- [ ] **Step 4: Run them and see them pass,** with `tests/globals.test.js` and `tests/livingship.test.js` (figures unchanged without overrides).
- [ ] **Step 5: Commit.**

### Task 2: The mockup clip (owner gate)

**Files:**
- Create (scratchpad, not committed): a page script that draws people with `drawPerson`, old (`frame`) on the left and new (`motionStep`) on the right. It renders 6 s of each motion at 30 fps to PNG frames and makes an MP4 and a GIF with `ffmpeg`. The motions:
  - walk, stop and stand;
  - a walker reversing (the turn);
  - sitting down and getting up;
  - working at a panel;
  - two people idling side by side;
  - standing facing you.

- [ ] **Step 1: Render the clip** and send it to the owner (`SendUserFile`).
- [ ] **Step 2: Tune and send again.** Tune `MOTION_KEYS`, `MOTION_VIEW_KEYS` and `MOTION` to the owner's corrections, re-render, and send, until the owner approves. Stop here until then. Keep each round's changes in `js/figures.js` committed, with Task 1's tests passing.
- [ ] **Step 3: Write the rule.** Add a rule to `docs/bible/look.md`, "People move with weight": keys eased, blends, the turn's hold, weight, idle life, and reduced motion. Save two frames of the approved clip as `docs/bible/move-target.png`, side by side. Commit.

### Task 3: Into the burn view

**Files:**
- Modify: `js/figures.js`. Add the state map, `motionApply`, and the rounding in the cache key.
- Modify: `js/shiplife.js:1242`, where the burn view draws each person.
- Test: `tests/motion.test.js`, `tests/livingship.test.js` and `tests/drawbudget.test.js` (run).

**Interfaces:**
- Consumes: Task 1's `motionStep` and `motionRound`.
- Produces:
  - `MOTION_STATE`, a `Map` keyed by person id, holding `{ state, seen }`. It is not on `G` and not saved.
  - `motionApply(id, pose, now, seed, reduce) -> pose`. It returns `pose` with `q`, `va` and `face` from `motionStep`. For an unkeyed posture it returns `pose` unchanged.
  - The burn view passes `now = performance.now() / 1000` and `seed = personShare(p, 7)`. A walk's phase comes from `p.walked` as `poseFrame` takes it today.
  - `figKept`'s key uses `motionRound(pose.q)` in place of `pose.q`.

- [ ] **Step 1: Write the failing test** in `tests/motion.test.js`: `motionApply drops a person's state after MOTION.GAP without them, and the map does not grow past the people drawn`.
- [ ] **Step 2: Run it and see it fail.**
- [ ] **Step 3: Implement** `MOTION_STATE` and `motionApply`, the burn view's call, and the cache key rounding.
- [ ] **Step 4: Run** `node --test tests/motion.test.js tests/livingship.test.js tests/drawbudget.test.js`. Expected: PASS, and the budget unchanged. If the budget fails, stop and ask the owner (Global Constraints).
- [ ] **Step 5: Commit.**

### Task 4: Into the port views, and the crowd at night

**Files:**
- Modify: `js/portview.js:865-875`, where the view draws its cast.
- Modify: `tools/mutants.json`. Add `motion-no-blend`, which sets `MOTION.BLEND` to 0 in `motionStep`'s use (find the blend's duration and use 0).
- Test: `tests/motion.test.js` and `tests/drawbudget.test.js`.

**Interfaces:**
- Consumes: Task 3's `motionApply`.
- The port view passes `now` as the burn view does, `id = c.who`, and the seed from `hash(c.who)` scaled to 0 to 1. Under reduced motion, people are placed as now (`portWalk` snap) and the idle layer is off.

- [ ] **Step 1: Write the failing tests:**
  - `tests/drawbudget.test.js`, `a burn frame with the whole crew idling at night stays within its budget`. Place every crew member standing or sitting in view.
  - A port view test, in `tests/erosview.test.js`, `the port's people are drawn through the motion layer: two frames 0.2 s apart differ for a standing folk`.
- [ ] **Step 2: Run them and see them fail** (the port test fails, since the port view has no motion yet).
- [ ] **Step 3: Implement** the port view's call. Add the planted bug.
- [ ] **Step 4: Run** `node --test tests/motion.test.js tests/drawbudget.test.js tests/erosview.test.js tests/ceresview.test.js tests/portview.test.js`, and `node tools/mutants.js --only motion-no-blend` after committing. Expected: PASS, and the planted bug caught by the blend test.
- [ ] **Step 5: Commit.**

### Task 5: Full checks

- [ ] **Step 1:** Run `npm test` and `npm run test:editor`. Both must pass. Rewrite any pin that records drawn poses only if its diff is the motion, and read the diff.
- [ ] **Step 2:** Run `npm run coverage -- --check`, and raise any file's number that rose.
- [ ] **Step 3:** Push.
