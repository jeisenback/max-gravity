# Eros Old Town's Port View Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A port view of Eros Old Town as one long corridor, from the lock through the lit half to the dark closed half. The player pans along it, and meets its people on both sides of the line.

**Architecture:** Eros is a third entry in `PORT_LAYOUTS` (`js/portview.js`), drawn by the existing view. It needs four new things:
- drawers for its new rooms;
- a `dark` flag that keeps the closed half unlit;
- a folk field, `arc`, that seats an arc person (Hob Strand) as a fixed person;
- a camera.

The camera is a pure function, `portCamera`, giving the zoom and the horizontal offset. A pan target on `G` (`G.portPan`) moves it, and the arrow keys and a drag on the view set that target. The work is gated twice by the owner: the bible section, then the reference cut.

**Tech Stack:** Vanilla JS classic scripts, canvas, Node tests through `tests/nodecontext.js`, Playwright through `tests/helpers.js`.

**Spec:** `docs/superpowers/specs/2026-12-02-eros-port-view-design.md`

## Global Constraints

- Desktop only, at least 1000 px wide. Text on the view is 12 px or more (#265).
- Classic scripts in one global scope, with unique top-level names (`tests/globals.test.js`).
- Every field kept on `G` is declared, with a comment, in the literal in `js/game.js` (`tests/gfields.test.js`).
- New logic takes its state as parameters and returns a value; the caller reads `G`.
- No emojis. Words are in the voice (`docs/bible/voice.md`), checked against `eros-old-town.md`, `regulars.md` and `powers-people.md`.
- Every new line is read by a test (`tests/scenelines.test.js`, the line tables), and every player action is pressed by a test.
- The Ring and Ceres draw as now.
- Hob Strand is one person: the view seats his arc record (`ARC_PEOPLE.hob`, `js/arcs.js`), and his words stay neutral to where the arc stands.
- A click on Strand or the closed-half resident opens their word for the day only. No new scenes.
- Eros has no outfitter: there are no parts at its bays.
- Planted bug: the closed half drawn lit.
- Run `npm test` and `npm run test:editor` before every push.

## Review Focus

1. **A click that ends a drag opens nothing.** Panning by a drag must not open the room or person under the pointer when the mouse is let go. Pinned in Task 3.
2. **A port that fits keeps its pan at zero.** At the Ring and Ceres the keys do nothing to the view, and a stored `G.portPan` from Eros does not shift them. Pinned in Task 3.
3. **The pan is clamped at both ends.** Holding a key at the corridor's end stops there, with no blank space past the last room. Pinned in Task 3.
4. **A scene whose people are off screen.** When a scene opens, the view moves to where its people gather, and a click after the scene closes lands on what is drawn. Pinned in Task 3.
5. **The closed half at every hour.** It stays dark at noon and at midnight, while the lit half's lights go down at night as the Ring's do. Pinned in Task 4 (the planted bug's test).

---

### Task 1: The bible section (owner gate)

**Files:**
- Modify: `docs/bible/ports.md`. Add a section, "Eros Old Town: the old town", after Ceres's. Also change "The screen in port", whose camera line becomes: "The camera, at a port too wide for the view, pans when the player moves it, by the arrow keys or a drag, and moves to a scene's people when a scene opens; reduced motion cuts instead of sliding (the owner, 2026-12-02)."

**Interfaces:**
- Produces: the section, which Tasks 2 and 4 are drawn to. It has four parts, in the shape of Ceres's section:
  - **What the view cuts through.** The spec's Goal 1 order: the lock and berth; the traders' stalls, the hiring board, the traders' desk and the trust's office; the lit half; the air plant; the closed half.
  - **Its people.** The seven fixed people in the spec, the Last Strike's two stools, and passing crews.
  - **Its hours.** Eros time, a 24-hour day, with the lit half's lights down from 21 to 6 and the closed half dark always.
  - **Its scenes' places.** As the spec lists them.

- [ ] **Step 1: Write the section** in the voice, marked "Status of this section: draft for the owner's review, 2026-12-02 (#1424)". Leave "The reference frame" to Task 2.
- [ ] **Step 2: Commit and push, then put it to the owner.** Stop here until the owner approves. Fold in their corrections and mark the section approved with the date.

### Task 2: The reference cut (owner gate)

**Files:**
- Create (scratchpad, not committed): a mockup page that loads the game's scripts and draws the corridor with `drawPortView`, from a draft Eros layout object in the page.
- Create: `docs/bible/eros-target.png`. It is the cut at 1280x800 at the readable zoom (Task 3's `PORT_ZOOM_MIN`), framed on the line where the light stops.
- Modify: `docs/bible/ports.md`. Add the section's "The reference frame": what the cut gets right and what it leaves for the real drawing.

**Interfaces:**
- Produces: the draft layout object (rooms, widths, levels, well, folk positions). Task 4 copies it into `PORT_LAYOUTS`.

- [ ] **Step 1: Draw the mockup** to the approved section. Rooms not yet drawn by any drawer get plain boxes with their labels. Screenshot the 1280x800 frame and the whole corridor as a strip.
- [ ] **Step 2: Send both to the owner** and correct them over rounds until approved. Stop here until then. Commit `eros-target.png` and the reference frame text.

### Task 3: The camera (#1188)

Task 3 can be built while Tasks 1 and 2 wait on the owner.

**Files:**
- Modify: `js/portview.js`:
  - add `PORT_ZOOM_MIN`, `PORT_PAN_STEP` and `portCamera`;
  - `drawPortView` takes the camera;
  - the click and mousemove handlers gain the drag.
- Modify: `js/game.js`:
  - declare `G.portPan` in the literal;
  - in the `landed` key branch, ArrowLeft and ArrowRight (and KeyA and KeyD) pan.
- Modify: `js/bridge.js:287`. Pass the camera into `drawPortView`.
- Test: `tests/portview.test.js` (Node, for `portCamera`), and a new browser test file, `tests/portcamera.test.js`.

**Interfaces:**
- Produces:
  - `PORT_ZOOM_MIN = 0.9`, the smallest zoom the view draws at. It is a tuned number, asserted through its constant. A layout that would fit only below it pans.
  - `PORT_PAN_STEP = 120`, the layout units one key press moves.
  - `portCamera(layout, w, h, pan) -> { zoom, ox, wide, min, max }`:
    - `zoom` is the fit zoom, or `PORT_ZOOM_MIN` where the fit is smaller.
    - `wide` is true when `layout.width * zoom > w`.
    - `ox` centres the layout when it is not wide. When it is wide, it is `-pan * zoom` with `pan` clamped to `[min, max]`, where `min = 0` and `max = layout.width - w / zoom`.
  - `G.portPan`, declared in the literal: `{ at, to }` in layout units, or `null` at a port that fits. It is reset to the lock's end on `landed`. Each frame, `at` moves toward `to`, eased, and equals `to` under `Settings.reduceMotion`.
  - `drawPortView(g, w, h, layout, time, hour, cast, look, cam = portCamera(layout, w, h, 0))` uses `cam.zoom` and `cam.ox` in place of its own computation. The Ring and Ceres get the same numbers they get now.
  - When a scene opens on the view (where `portStage` gathers its people), `G.portPan.to` is set to centre the stage's x.

- [ ] **Step 1: Write the failing tests.**
  - Node, in `tests/portview.test.js`, `portCamera fits the Ring and Ceres as now, and pans a wide layout within its ends`:
    - For both the Ring and Ceres at 1280x800, `wide` is false, and `zoom` and `ox` equal what `drawPortView` computes today.
    - For a layout of `width: 2600` at 1280x800:
      - `wide` is true, and `zoom === PORT_ZOOM_MIN`;
      - with `pan = -500`, `ox === 0`;
      - with `pan = 99999`, `ox === -(2600 - 1280 / PORT_ZOOM_MIN) * PORT_ZOOM_MIN`.
  - Browser, in `tests/portcamera.test.js`, `at a port too wide for the view, the arrow keys and a drag pan it, a drag opens nothing, and the Ring does not move`:
    - In setup, widen a copy of Ceres's layout to 2600 as a test port.
    - Press ArrowRight three times: `G.portPan.to === 3 * PORT_PAN_STEP`.
    - With `reduceMotion` on, `at === to` after one frame.
    - Drag on the view from x 800 to x 500: `to` grows by `300 / zoom`, and no dialog or page opens.
    - Hold ArrowRight past the end: `to === max`.
    - Land at the Ring and press ArrowRight: the clicked boxes in `G.portRooms` are unchanged.
  - Browser, same file, `a scene opened on the wide view moves the camera to its people`: open a scene staged at x 2400 there. `G.portPan.to` centres 2400, clamped.
- [ ] **Step 2: Run them and see them fail:** `node --test tests/portview.test.js tests/portcamera.test.js`.
- [ ] **Step 3: Implement** the constants, `portCamera`, `G.portPan` and its easing, the keys, the drag, and the scene move. A drag is a mouse move of more than 4 px between down and up, and a click that ends one is swallowed.
- [ ] **Step 4: Run them and see them pass,** with `tests/gfields.test.js`, `tests/globals.test.js`, `tests/ceresview.test.js` and `tests/portview.test.js`.
- [ ] **Step 5: Commit.**

### Task 4: Eros Old Town on the view

Task 4 comes after Tasks 1 and 2 are approved.

**Files:**
- Modify: `js/portview.js`:
  - `PORT_LAYOUTS['Eros Old Town']`, copied from Task 2's draft;
  - drawers for the new room kinds;
  - the `dark` flag;
  - `EROS_NAMES` in `PORT_NAMES`;
  - the folk's `arc` field in `portFolkPerson`;
  - `PORT_WORDS` for each fixed person.
- Modify: `tools/mutants.json`. Add `eros-closed-half-lit`, which drops the `dark` check from the room lighting.
- Test: `tests/erosview.test.js` (new), in the shape of `tests/ceresview.test.js`.

**Interfaces:**
- Consumes: Task 3's camera.
- Produces:
  - The layout carries `place: 'Eros Old Town'`, `clock: 'EROS TIME'` and `names: 'eros'`. It has the same keys as Ceres's: `levels`, `well`, `rooms`, `folk`, `shifts` and `spots`.
  - A room with `dark: true` is the closed half. Its drawer draws it unlit at every hour, with a heater's glow at a lived-in door from 18 to 7. Other rooms light by `portDark(hour)` as now.
  - New room `kind`s, each with a drawer: `strike` (the Last Strike), `stalls` reused, `trust`, `airplant`, `fence`, `bays`, `closed`.
  - Folk keys, each with `hours`:
    - `e-keeper`, with `offer: 'round'`;
    - `e-trader` at the lock's stall;
    - `e-clerk` at the traders' desk, with `offer: 'work'`;
    - `e-feld`: Marcus Feld, at the trust's office;
    - `e-hob`: with `arc: 'hob'`, at the air plant;
    - `e-doctor`: with `offer: 'care'`;
    - `e-repairer` at the bays;
    - `e-resident`: the closed-half resident, `room` a `dark` room, hours that are mostly the town's night.
  - `portFolkPerson(planet, f)`: when `f.arc` is set, it returns the arc's person (`arcPerson(f.arc)` or the existing accessor in `js/arcs.js`), not a new record.
  - Rooms with pages: the Last Strike opens the Bar, the traders' desk Missions, and the stalls the Port page.

- [ ] **Step 1: Write the failing tests** in `tests/erosview.test.js`:
  - `a hand landing at Eros sees its view: the lock, the lit half, the air plant and the closed half, in that order along the corridor`.
  - `Eros's own people keep their hours, each has three words for the day that change by the day, and the keeper's round, the clerk's jobs and the doctor's care work`. Assert prices through `roundCost()` and `PORT_CARE`.
  - `Hob Strand on the view is the arc's Hob: his record, and a memory he has kept`.
  - `a click on the closed-half resident and on Hob opens their word for the day`. Press it with the mouse at their box.
  - `the closed half is dark at noon and at midnight; the lit half's lights go down at night`. Read the drawn pixels' brightness in a closed room's box and a lit room's box at hours 12 and 0.
  - `Eros's rooms open their pages: the Last Strike the Bar, the traders' desk Missions, the stalls the Port page`.
- [ ] **Step 2: Run them and see them fail:** `node --test tests/erosview.test.js`.
- [ ] **Step 3: Implement** the layout, drawers, names, words and `arc` seating, in the voice.
- [ ] **Step 4: Run** `tests/erosview.test.js`, `tests/scenelines.test.js`, `tests/linetables.test.js` and `tests/portview.test.js`. Rewrite the line pins if they gain Eros's words (`PIN_WRITE=1`, then read the diff). Check that `node tools/mutants.js --only eros-closed-half-lit` is caught.
- [ ] **Step 5: Commit.**

### Task 5: Full checks

- [ ] **Step 1: Run the full suite and the editor suite:** `npm test` and `npm run test:editor`. Both must pass.
- [ ] **Step 2: Run the coverage floor:** `npm run coverage -- --check`. Raise any file's number that rose.
- [ ] **Step 3: Push,** and close #1188 with the PR along with #1424.
