# Texture and Grime Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every room's walls and floor carry seeded, plausible wear (panels, rivets, grime, scuffs, stains, peeling paint), at a level per place
(#1447, look.md rule 14). This also closes #1455.

**Architecture:** `roomShell` in `js/rooms.js` draws the wear from a seed made of the bay's box and the place, through a small deterministic
random. The burn view's cached shells use the ship's level. The ports pass their place, which also goes into the room pictures' cache key. The
approved mockup is the reference for every mark's look and strength: `roomWear` in the worktree `scratchpad/wear-wt/js/rooms.js`, with its
second, stronger set of values. Port it, without its `MOCK` global `roomWearPlace`. The place is passed in, not kept in a global.

**Tech Stack:** Vanilla JS classic scripts, canvas. Node tests via `tests/nodecontext.js`, browser tests via `tests/helpers.js`.

**Spec:** `docs/superpowers/specs/2026-12-05-texture-grime-design.md`

## Global Constraints

- `ROOM_WEAR = { ship: 0.6, 'Lagos Ring': 0.3, 'Ceres Station': 0.6, 'Eros Old Town': 1 }`, approved over the mockup on 2026-12-05.
- Panels and rivets are drawn at every level. Grime, scuffs, stains and peeling scale with the level and are not drawn at 0.
- Deterministic: the same bay, level and seed give the same drawing. Nothing moves. Nothing new is kept on `G`.
- The wear stays low in contrast, so a person's torso stays at least 8 luma brighter than the wall behind them (`tests/lightview.test.js`).
- New top-level names are only `ROOM_WEAR`, `roomRandom` and `roomWear` (`tests/globals.test.js`).
- No emojis. Desktop only.

## Review Focus

- **The dark back wall at night in Eros** (wear 1 plus the light map's night dark). People must stay brighter than the wall: run
  `tests/lightview.test.js`.
- **The burn view's frame budget.** The shells are cached, so it should not change. Run `tests/drawbudget.test.js` in Task 1.
- **Reduced motion.** Nothing in this moves, and no test is needed.
- **A narrow bay** (the head, or the Ceres bunks at 210 wide) with few seams. `roomWear` must not index past its seam list or throw. Task 1 tests
  a bay 60 wide.
- **The damage patches** (`PATCH_AT`) are drawn over the back wall after the shell, so they sit on top of the wear. Check by eye in the target
  picture.

---

### Task 1: The wear in the shell

**Files:**
- Modify: `js/rooms.js`. Add `ROOM_WEAR`, `roomRandom(seed) -> () => [0, 1)` (mulberry32) and
  `roomWear(ctx, bay, e, bx0, by0, bx1, by1, half, wear, seed)` before `roomShell`.
  `roomShell(ctx, bay, wear = ROOM_WEAR.ship, seed = 'ship')` calls it after the floor's joints and before the box's edges, as the mockup does.
  `roomWear` seeds with `hash(`${seed}|${x0}|${x1}|${top}`)`.
- Test: `tests/wear.test.js` (new, Node). Load the files `tests/ambient.test.js` loads, and copy its `recorder`.

**Interfaces:**
- Produces: `ROOM_WEAR`, `roomShell(ctx, bay, wear, seed)`. `hash` comes from `js/util.js`.

- [ ] **Step 1: Write the failing tests** for a bay `{ x0: 0, x1: 360, top: 0, floor: 100 }`:
  - `a room's wear is the same every time it is drawn`. The recorded calls at (0.6, 'ship') are equal on two draws.
  - `rooms differ by where they are and by the place`. The bay at x0 0 and the same-size bay at x0 360 draw differently. The same bay drawn
    with seed 'Lagos Ring' and with 'Ceres Station' at the same level draws differently.
  - `at level 0 only the panels and rivets are drawn`. Level 0 records no `createLinearGradient` or `createRadialGradient` beyond the ones the
    shell already makes. Count them at level 0 and against `roomShell` on main: the back wall, the side walls and the floor. Hard-code that
    count, and name it in the message. It records no fills of the stain colour `rgba(80,56,30`.
  - `more wear, more marks`. The number of `fill` calls at level 1 is greater than at 0.3, and that is greater than at 0.
  - `every mark lies inside the room's box`. The x of every `arc`, `ellipse`, `fillRect` and `moveTo` is in [x0, x1], and the y in
    [top, floor], at levels 0, 0.6 and 1, for three seeds.
  - `a narrow bay draws without error`, for the box `{ x0: 0, x1: 60, top: 0, floor: 100 }`.
- [ ] **Step 2: Run** `node --test tests/wear.test.js`. Expected: FAIL, because `roomShell` draws no wear and ignores its seed.
- [ ] **Step 3: Implement** it as described in Files.
- [ ] **Step 4: Run** `node --test tests/wear.test.js tests/livingship.test.js tests/globals.test.js` and
  `CHROMIUM_PATH=... node --test tests/lightview.test.js tests/drawbudget.test.js tests/burnview.test.js`. Expected: PASS.
- [ ] **Step 5: Commit** with the message "Texture and grime: the wear in the shell (#1447)".

### Task 2: The ports, by place (and #1455)

**Files:**
- Modify: `js/portview.js`:
  - `portRoomImage(rm, r, F, open, sc, shut, place)`: the key is `${place}|${rm.id}|${sc}|${shut}`, and it calls
    `roomShell(g, r, ROOM_WEAR[place], place)`.
  - `drawPortView` passes `layout.place`, and its direct-draw `roomShell` call passes the same.
- Test: `tests/wear.test.js` (Node), `tests/wearview.test.js` (new, browser)

**Interfaces:**
- Consumes: `ROOM_WEAR` and `roomShell(ctx, bay, wear, seed)` from Task 1.

- [ ] **Step 1: Write the failing tests:**
  - Browser, `a port's room picture is never served at another port (#1455)`. Use a 1000x700 viewport, where the Ring and Ceres draw at the same
    zoom; assert that the zooms are equal first. Draw the Ring at `pan` 0, then Ceres, without clearing `PORT_ROOM_IMAGES`. Then clear it and
    draw Ceres again. The Ceres `bar` room's pixels (its box from the returned boxes) are the same both times.
  - Browser, `each port's walls wear at its own level`. With `PORT_ROOM_IMAGES` keys after drawing all three ports, there is one entry per place
    and room, and every key starts with its place.
- [ ] **Step 2: Run** `CHROMIUM_PATH=... node --test tests/wearview.test.js`. Expected: FAIL on the first test (the Ring's Gravity Well
  served at Ceres).
- [ ] **Step 3: Implement** it as described in Files.
- [ ] **Step 4: Run** `CHROMIUM_PATH=... node --test tests/wearview.test.js tests/portview.test.js tests/lightview.test.js tests/ambientview.test.js tests/views.test.js`
  and `node --test tests/ceresview.test.js tests/erosview.test.js`. Expected: PASS. `tests/portview.test.js` counts the pictures, and if a
  count moves, the ruling goes in the ledger.
- [ ] **Step 5: Commit** with the message "Texture and grime: each port's own walls, cached by place (#1447, #1455)".

### Task 3: The rule, the planted bug, the full checks

**Files:**
- Modify: `docs/bible/look.md`. Add rule 14 with the approved text, naming `wear-target.png`, approved over a mockup on 2026-12-05.
- Create: `docs/bible/wear-target.png`, the Eros repair bays zoomed in from the built game. Use `scratchpad/motion/clip.js` with
  `WT=/home/user/max-gravity`, then crop and scale as `wear-eros-zoom.png` was.
- Modify: `tools/mutants.json`. Add `wear-seed-ignores-position`, which turns the seed's ``hash(`${seed}|${x0}|${x1}|${top}`)`` into
  ``hash(`${seed}`)``, with `by: ["rooms differ by where they are"]`.

- [ ] **Step 1:** Write the rule and the picture, and add the planted bug.
- [ ] **Step 2:** Plant the bug by hand, run `node --test tests/wear.test.js`, and check it fails on "rooms differ by where they are". Restore
  `js/rooms.js` with `git checkout`.
- [ ] **Step 3:** Run `CHROMIUM_PATH=... npm test`, `npm run test:editor` and `npm run coverage -- --check`. Expected: all pass.
- [ ] **Step 4: Commit** with the message "Texture and grime: rule 14 and its planted bug (#1447)".
