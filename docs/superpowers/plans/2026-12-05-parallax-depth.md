# Parallax Depth Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** As the camera moves, the stars, a port's rock, the rooms and a near frame in front of the ports move at their own speeds, so the
views read in depth (#1448, look.md rule 15).

**Architecture:** One depth table and one pure offset in `js/camera.js`. The burn view's and the dock view's stars shift by the far depth from
the last frame's camera. The ports shift their stars (far) and Eros's rock (middle), and draw a near frame (`portForeRun`) in the bands above
the top level and below the bottom floor (`portForeBands`), scrolled at the near depth. The approved mockup is the reference for every mark's
look: `mockForeRun`, the `portRock` marks and the `MOCK #1448` lines in the worktree `scratchpad/depth-wt`. Port them, without the `MOCK`
names. The burn view's near layer in that worktree is dropped (the owner, over the mockup).

The spec's shared `depthShift` and `drawForeRun` in `js/rooms.js` become `farShift` in `js/camera.js` and `portForeRun` in `js/portview.js`:
with the burn view's near layer dropped, only the ports draw a near frame, and an offset of `cam * k` needs no helper except for the far
stars, which two views share (my call).

**Tech Stack:** Vanilla JS classic scripts, canvas. Node tests via `tests/nodecontext.js`, browser tests via `tests/helpers.js`.

**Spec:** `docs/superpowers/specs/2026-12-05-parallax-depth-design.md`

## Global Constraints

- `DEPTH = { far: 0.1, mid: 0.5, near: 1.3 }`, approved over the mockup on 2026-12-05. A layer at depth k moves k times as far on screen as the
  rooms when the camera moves.
- The near frame never crosses a room, a person or a tag. The burn view and the dock view get no near frame.
- Nothing moves on its own: every layer's position is a function of the camera alone. Nothing new is kept on `G`.
- New top-level names are only `DEPTH`, `farShift`, `portForeRun` and `portForeBands` (`tests/globals.test.js`).
- No text. No emojis. Desktop only.

## Review Focus

- **A port whose bands are too thin** (Lagos and Ceres at 1000x700, where the frame fits tight). Nothing is drawn in a band under 24 px. Task 2
  tests 1000x700.
- **The burn view's first frame,** where `G.cam` is null (a burn's start, a dock scene opening). `farShift(null)` is 0. Task 1 tests it.
- **A long pan in the burn view.** The far shift is wrapped with the stars, so the view never runs out of stars. Task 1 checks every streak
  is still inside the view after a shift of several view heights.
- **The draw budget** with Eros's rock marks and two near bands. Run `tests/drawbudget.test.js` in Task 2.
- **People and tags at the levels' edges in Eros** (an offer's tag over a head). `portForeBands` keeps clear of every room box, and the tags sit
  over heads inside the rooms. Task 2 tests the bands against the room boxes and the head points.

---

### Task 1: The far layer in the burn view and the dock view

**Files:**
- Modify: `js/camera.js`. Add `DEPTH` and `function farShift(cam)`: the far layer's screen offset in px,
  `cam ? cam.y * cam.zoom * DEPTH.far : 0`. A `function` declaration, so a test can spy on it.
- Modify: `js/transit.js` `drawTransit`. In `streak`, `py` subtracts `farShift(G.cam)` before its wrap (as the mockup's line does).
- Modify: `js/dock.js` `drawDockView`. `drawStars({ x: 0, y: farShift(G.cam) / 0.4 }, ...)`: `drawStars` scales by each star layer's own
  `f`, so its middle layer (0.4) moves at the far depth. Say so in a comment.
- Test: `tests/depth.test.js` (new, Node), `tests/depthview.test.js` (new, browser).

**Interfaces:**
- Produces: `DEPTH`, `farShift(cam) -> px`.

- [ ] **Step 1: Write the failing tests**
  - Node, `farShift is the far depth of the camera's move, and 0 with no camera`:
    `farShift({ y: 300, zoom: 2 }) === 300 * 2 * DEPTH.far`, `farShift(null) === 0`, and `DEPTH` deep-equals the approved table (name the
    ruling's date in the message).
  - Browser, `the burn view's stars move a tenth as far as the rooms`. In a burn with `Settings.reduceMotion = true` (the long streaks off)
    and `G.time` fixed, spy `CanvasRenderingContext2D.prototype.fillRect` to record `getTransform().f` at each `fillRect(0, 0, ...)` during
    `render()`. Set `G.cam = { ...G.cam, y: Y }` before `render()` for Y = 400 and Y = 460. Each streak's f moves by
    `-(60 * G.cam.zoom * DEPTH.far) * m.d`, modulo the view's height times `m.d`, where m is the canvas's base transform.
  - Browser, `the burn view's stars stay in view after a long pan`. With Y = 400 and Y = 400 + 5 * 900, every streak's f is in
    [0, H * m.d).
  - Browser, `the dock view's stars move with the camera`. In the dock view (as `tests/dock*.test.js` open it), wrap `window.drawStars` to
    record its `cam`. After `render()`, `cam.y === farShift(G.cam before the render) / 0.4`.
- [ ] **Step 2: Run** `node --test tests/depth.test.js` and `CHROMIUM_PATH=... node --test tests/depthview.test.js`. Expected: FAIL, `DEPTH is
  not defined` and the stars not moving.
- [ ] **Step 3: Implement** as described in Files.
- [ ] **Step 4: Run** the same, plus `node --test tests/globals.test.js` and `CHROMIUM_PATH=... node --test tests/burnview.test.js
  tests/drawbudget.test.js`. Expected: PASS.
- [ ] **Step 5: Commit** with the message "Parallax depth: the far stars in the burn view and the dock (#1448)".

### Task 2: The ports: far stars, the middle rock, the near frame

**Files:**
- Modify: `js/portview.js`:
  - The 90 stars: x is `((x + ox * DEPTH.far) % w + w) % w`.
  - `portRock(g, w, h, shift = 0)` keeps its fill and stripes and adds the mockup's upright marks (seams and bore marks, a period of 170 px)
    at `shift`. `drawPortView` passes `ox * DEPTH.mid`.
  - `function portForeBands(layout, cam, w, h) -> [{ y0, y1, flip }]`: the band from `PORT_BAR` down to the top level's ceiling less the
    highest room's lift and 6 units, and the band from the bottom floor plus 10 units down to `h` (`flip: true`), as the mockup's block
    computes them. A band under 24 px is left out.
  - `function portForeRun(g, x0, x1, y0, y1, phase, seed, s)`: the mockup's `mockForeRun` with its axis fixed to across (x), drawing inside
    its box only. `drawPortView` draws each band clipped to it, flipped for the bottom one (as the mockup does), with phase
    `ox * DEPTH.near`, seeds 3 and 4, and `s = zoom`. Drawn after the rooms and their people, before the room names and the bar.
- Test: `tests/depth.test.js` (Node) and `tests/depthview.test.js` (browser).

**Interfaces:**
- Consumes: `DEPTH` from Task 1.
- Produces: `portForeBands`, `portForeRun`.

- [ ] **Step 1: Write the failing tests**
  - Node (load `js/util.js`, `js/camera.js`, `js/rooms.js`, `js/portview.js` as `tests/ambient.test.js` does, and copy its `recorder`):
    - `the near frame draws the same every time, inside its box`. Two calls with the same arguments record equal calls. Every `fillRect`,
      `moveTo` and `lineTo` point is inside [x0, x1] by [y0, y1], for three phases and s = 1 and 2.
    - `the near frame scrolls with its phase`. The clamps' fills (the colour the mockup uses for them) move by exactly the phase's change.
    - `the rock's marks move with its shift`. `portRock` at shift 0 and 40 records its seam rects 40 px apart.
  - Browser, `in Eros the rock moves half as far as the rooms, and the near frame 1.3 times`. Wrap `window.portRock` and
    `window.portForeRun` to record their `shift` and `phase`. Draw Eros at pan 0 and pan 80 (`portCamera(layout, 1280, 800, pan)`). The
    rooms' `ox` changes by `-80 * zoom`; the shift by `DEPTH.mid` times that and the phase by `DEPTH.near` times that.
  - Browser, `the near frame never crosses a room or a head`. For Lagos Ring, Ceres Station and Eros, at 1280x800 and 1000x700, and for Eros at
    pans 0, the middle and the end: no band from `portForeBands` overlaps any room box `drawPortView` returns, or contains a head point it
    returns.
  - Browser, `the ports' stars move a tenth as far`. Spy `fillRect` with size 1.4 during the draw; at pan 0 and 80 in Eros, the stars' x move by
    `DEPTH.far` times the change in `ox`, modulo w.
- [ ] **Step 2: Run** `node --test tests/depth.test.js` and `CHROMIUM_PATH=... node --test tests/depthview.test.js`. Expected: FAIL,
  `portForeRun is not defined`.
- [ ] **Step 3: Implement** as described in Files.
- [ ] **Step 4: Run** the same, and `CHROMIUM_PATH=... node --test tests/portview.test.js tests/lightview.test.js tests/wearview.test.js
  tests/ambientview.test.js tests/views.test.js tests/drawbudget.test.js` and `node --test tests/ambient.test.js tests/ceresview.test.js
  tests/erosview.test.js tests/globals.test.js`. Expected: PASS. If `tests/lightview.test.js`'s "people brighter than the wall" moves, the near
  frame is over someone, which is a bug.
- [ ] **Step 5: Commit** with the message "Parallax depth: the ports' stars, rock and near frame (#1448)".

### Task 3: The rule, the picture, the planted bug, the full checks

**Files:**
- Modify: `docs/bible/look.md`. Add rule 15 with the approved text, naming `depth-target.png`, approved over a mockup on 2026-12-05.
- Create: `docs/bible/depth-target.png`, Eros at its middle pan, 1280x800, from the built game. Use `scratchpad/depth/clip.js` with
  `WT=/home/user/max-gravity` and take one frame.
- Modify: `tools/mutants.json`. Add `depth-near-at-room-speed`, which turns the near frame's phase `ox * DEPTH.near` into `ox`, with
  `by: ["in Eros the rock moves half as far as the rooms, and the near frame 1.3 times"]`.

- [ ] **Step 1:** Write the rule and the picture, and add the planted bug.
- [ ] **Step 2:** Plant the bug by hand, run `CHROMIUM_PATH=... node --test tests/depthview.test.js`, and check that it fails on that test.
  Restore `js/portview.js` with `git checkout`.
- [ ] **Step 3:** Run `CHROMIUM_PATH=... npm test`, `npm run test:editor` and `npm run coverage -- --check`. Expected: all pass.
- [ ] **Step 4: Commit** with the message "Parallax depth: rule 15 and its planted bug (#1448)".
