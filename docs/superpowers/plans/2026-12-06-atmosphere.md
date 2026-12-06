# Atmosphere Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The air in the rooms reads as air: lit haze and dust under the lamps, steam that follows the local gravity, condensation on cold
walls, and Eros's closed half cold, with frost, a blue cast and breath (#1449, look.md rule 16).

**Architecture:** Shared pieces in `js/rooms.js`: a cold level table and its condensation, drawn in the cached shell; the haze as a fourth
cached layer of the light map; motes and steam drawn each frame in a new air pass after the light and before the people, in both views. The
approved mockup is the reference for every mark's look and strength: `mockHaze`, `mockMotes`, `mockSteam`, `mockCold` and the `MOCK #1449`
lines in the worktree `scratchpad/air-wt` (its second, stronger values). Port them without the `MOCK` names, and pass state in rather than
through globals (`mockRoomId`, `MOCK_SRC`).

**Tech Stack:** Vanilla JS classic scripts, canvas. Node tests via `tests/nodecontext.js`, browser tests via `tests/helpers.js`.

**Spec:** `docs/superpowers/specs/2026-12-06-atmosphere-design.md`

## Global Constraints

- `ROOM_COLD = { ship: 0.2, hold: 0.7, airlock: 0.7, engine: 0.3, 'Lagos Ring': 0.1, 'Ceres Station': 0.4, 'Eros Old Town': 0.4, closed: 1 }`,
  and the steam's up `AIR_UP = { ship: 1, 'Lagos Ring': 1, 'Ceres Station': 0.15, 'Eros Old Town': 0.1 }`, approved over the mockup on
  2026-12-06, at the mockup's strength ("barely there").
- Air is drawn after the light and before the people; breath after the people, in front of the mouth. Nothing in it covers a face.
- Under reduced motion nothing in the air moves (`s.still`, `Settings.reduceMotion`, the held clock).
- Steam on the ship only in cruise (the galley's kettle while its ring is lit, and the mug). The head's shower has no running state: no steam
  there (the spec leaves it to the builder).
- No lamp haze or motes where a lamp is off (the closed half, the damage flicker).
- Nothing new is kept on `G`. New top-level names are only those named in this plan (`tests/globals.test.js`). No text. No emojis. Desktop only.

## Review Focus

- **People's contrast** with the haze in: `tests/lightview.test.js`'s "brighter than the wall behind" check must hold in every port and the
  burn view. Run it in Tasks 2 and 3.
- **The draw budget** with motes and steam in every room in view. Run `tests/drawbudget.test.js` in Task 2.
- **Cache keys:** the burn view's shell is keyed by box; the hold's and airlock's bays need their cold in the key, or a bay drawn at one cold
  is served at another. Task 2 tests it.
- **The night and the flip's pulse** on the haze: the haze follows the lamp's colour and dims with it, and goes with `L.k = 0`. Task 1 tests
  the off lamp.
- **Breath placement** on people facing either way and seated. Task 3 checks the puff is beside the head, not over it.

---

### Task 1: The shared pieces

**Files:**
- Modify: `js/rooms.js`:
  - `ROOM_COLD` and `AIR_UP` (Global Constraints).
  - `roomCold(ctx, bay, cold, seed)`: the mockup's `mockCold` (beads, short runs, frost and the floor's rime at 1), every mark inside the bay.
    `roomShell(ctx, bay, wear, seed, cold = ROOM_COLD.ship)` calls it after the wear.
  - `roomMotes(ctx, x, top, floor, time, seed, col, k)`: the mockup's `mockMotes`, nothing drawn when `k <= 0.05`.
  - `roomSteam(ctx, x, y, time, seed, up, n = 4, size = 1)`: the mockup's `mockSteam` with its stronger alpha (0.42), `up` from 0 to 1.
  - The haze: `roomLightLayer` gets a fourth part, `'haze'`, the mockup's `mockHaze` falloff under each lamp (`L.at`), in the pool's colour at
    `L.k`, drawn by `drawPhaseLight` with the other parts (`source-over`, at the pulse) only while `L.k > 0`.
- Test: `tests/air.test.js` (new, Node). Load the FILES `tests/ambient.test.js` loads and copy its `recorder`.

**Interfaces:**
- Produces: `ROOM_COLD`, `AIR_UP`, `roomCold`, `roomMotes`, `roomSteam`, `roomShell(ctx, bay, wear, seed, cold)`, the light map's `'haze'` part.

- [ ] **Step 1: Write the failing tests**
  - `the cold levels and the steam's up are as approved`: deep-equal both tables (name 2026-12-06 and #1449 in the message).
  - `steam rises with up and spreads without it`: the highest puff (least `arc` y) at `up` 1 is at least 25 above the source at the end of its
    period; at `up` 0 within 10 of it, and the puffs spread at least 8 sideways; the same calls for the same time and seed.
  - `motes stay in the lit air and move`: every `arc` is within `[x - 80, x + 80]` by `[top, floor]`; calls at two times differ; at `k` 0 no
    calls.
  - `condensation grows with the cold and frost comes only at 1`: no fills at cold 0; more `arc` calls at 0.7 than at 0.2; linear gradients
    (frost) only at 1; every `arc` inside the bay; the same calls twice for one seed.
  - Browser-free check of the haze: `drawPhaseLight` with a recorder ctx draws nothing in Node (as now), so the haze is tested in Task 2.
- [ ] **Step 2: Run** `node --test tests/air.test.js`. Expected: FAIL, `ROOM_COLD is not defined`.
- [ ] **Step 3: Implement** as described in Files.
- [ ] **Step 4: Run** `node --test tests/air.test.js tests/roomwear.test.js tests/ambient.test.js tests/livingship.test.js tests/globals.test.js`.
  Expected: PASS.
- [ ] **Step 5: Commit** with the message "Atmosphere: the shared pieces (#1449)".

### Task 2: The burn view

**Files:**
- Modify: `js/rooms.js`:
  - `roomWalls(ctx, r, w, time, still, well, shell = roomShell, cold = ROOM_COLD.ship)` passes `cold` to `shell(ctx, bay, cold)`. Each room's
    drawer that calls `roomWalls` passes `ROOM_COLD[id]` where it has one (the hold, the airlock, the engine), the ship's level otherwise.
  - `drawRoom`: after `drawPhaseLight`, the air pass, `roomAir(ctx, id, r, s)`: motes under each lamp (`roomLamps`) in the light's colour and
    `k` (`roomLightOf`), none when the damage flicker has the lamps off; in the galley in cruise (`s.w.cruise > 0.5`) steam off the kettle's
    spout and the mug at `AIR_UP.ship`. On the held clock under `s.still`.
  - The kettle's spout and the mug's place come from a pure `galleyAirAt(r, s) -> { kettle: [x, y], mug: [x, y] }` worked out as the galley's
    drawer places them. `roomMug` stops drawing its own steam strokes.
- Modify: `js/shiplife.js` `cachedShell`: the returned shell takes `(ctx, bay, cold)`, keys on the box and the cold, and calls
  `roomShell(g, bay, undefined, undefined, cold)`.
- Test: `tests/airview.test.js` (new, browser), `tests/air.test.js`.

**Interfaces:**
- Consumes: Task 1's pieces.
- Produces: `roomAir(ctx, id, r, s)`, `galleyAirAt(r, s)`.

- [ ] **Step 1: Write the failing tests**
  - Node, `the galley steams in cruise and not in the burn or at the flip`: `roomAir` for the galley with the recorder at `s.w` cruise draws
    radial gradients above `galleyAirAt`'s kettle point; with burn and with flip it draws none there.
  - Node, `the air holds still on a held clock`: `roomAir` for the galley and the berths at `s.still` with times 0.7 and 2.9 draws the same calls.
  - Browser, `the hold's walls are colder than the berths'`: spy `roomCold` (wrap `window.roomCold`) during a burn frame with the hold and the
    berths in view: the hold's bays are drawn at 0.7, the berths' at 0.2.
  - Browser, `a lit room has its haze, and a room with its lamps off has none`: spy `roomLightLayer` calls for part `'haze'` in a cruise frame
    (some), and with every lamp off by the damage flicker (none for that room).
  - Browser, `the burn view's air holds still under reduced motion`: with `Settings.reduceMotion = true`, two renders at `G.time` 10 and 40 give
    the same pixels in the galley's box.
- [ ] **Step 2: Run** `node --test tests/air.test.js` and `CHROMIUM_PATH=... node --test tests/airview.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement** as described in Files.
- [ ] **Step 4: Run** those, and `CHROMIUM_PATH=... node --test tests/burnview.test.js tests/lightview.test.js tests/drawbudget.test.js
  tests/livingship.test.js tests/ambientview.test.js tests/wearview.test.js` and `node --test tests/ambient.test.js tests/livingship.test.js`.
  Expected: PASS.
- [ ] **Step 5: Commit** with the message "Atmosphere: the burn view's air and cold (#1449)".

### Task 3: The ports

**Files:**
- Modify: `js/portview.js`:
  - `portRoomImage` calls `roomShell(g, r, ROOM_WEAR[place], place, rm.kind === 'closed' ? ROOM_COLD.closed : ROOM_COLD[place])` (its key has
    the place and the room already). The direct-draw path does the same.
  - The air pass after `portRoomLight`, before the people: `PORT_AIR[kind](g, r, F, time, up)` where a kind has one, and motes under each lit
    ceiling lamp for any room that is not `dark`. `up` is `AIR_UP[layout.place]`; `time` is held at 0 under `Settings.reduceMotion`.
    - `PORT_AIR.coop`: the noodle pot's steam at `r.x0 + 28, F - 52` (moved out of `PORT_LIVE.coop`, which keeps nothing else; drop the entry
      if empty, and keep `tests/ambient.test.js`'s "every port room moves" true).
    - `PORT_AIR.closed`: the blue cast `rgba(70,120,190,0.16)` over the room, and steam at each lit heater's door (`portClosedDoors`), at
      `d.x + 13, F - 22`, 4 puffs at size 1.3.
  - Breath: after the people and the dim in the closed half, a puff for each person there at `x ± 5` (the way they face), `portFloor - 72`,
    `roomSteam(..., up, 3, 0.7)`.
- Test: `tests/air.test.js` (Node), `tests/airview.test.js` (browser).

**Interfaces:**
- Consumes: Tasks 1 and 2.
- Produces: `PORT_AIR`.

- [ ] **Step 1: Write the failing tests**
  - Browser, `steam follows the place's gravity`: wrap `window.roomSteam` to record its `up` while drawing Ceres's co-op office, Eros's closed
    half and the Lagos bar's rooms: Ceres's is `AIR_UP['Ceres Station']`, Eros's `AIR_UP['Eros Old Town']`.
  - Browser, `the closed half is cold and blue, and its people breathe`: at Eros at 22:00 panned to the end, the closed half's back wall
    (a 20 px patch away from doors and people) has a larger blue-minus-red than the same patch drawn with `PORT_AIR.closed` emptied; `roomSteam`
    is called once per person standing there, within 12 px of their head point sideways and below it.
  - Browser, `the air never dims a person`: `tests/lightview.test.js`'s check runs with the air in; add the closed half to it if it is not
    covered (people there no dimmer than with `PORT_AIR.closed` emptied).
  - Browser, `a port's air holds still under reduced motion`: two draws of the co-op office at times 1000 and 7300 with `reduceMotion` give the
    same pixels.
- [ ] **Step 2: Run** `CHROMIUM_PATH=... node --test tests/airview.test.js`. Expected: FAIL, `PORT_AIR is not defined`.
- [ ] **Step 3: Implement** as described in Files.
- [ ] **Step 4: Run** those, `CHROMIUM_PATH=... node --test tests/portview.test.js tests/lightview.test.js tests/wearview.test.js
  tests/ambientview.test.js tests/depthview.test.js tests/views.test.js` and `node --test tests/ambient.test.js tests/ceresview.test.js
  tests/erosview.test.js tests/globals.test.js`. Expected: PASS.
- [ ] **Step 5: Commit** with the message "Atmosphere: the ports' air, cold and breath (#1449)".

### Task 4: The rule, the picture, the planted bug, the full checks

**Files:**
- Modify: `docs/bible/look.md`: rule 16 with the approved text, naming `air-target.png`, approved over a mockup on 2026-12-06.
- Create: `docs/bible/air-target.png`: Eros's closed half at 22:00, zoomed as the mockup's frame, from the built game (`scratchpad/air/clip.js`
  with `WT=/home/user/max-gravity`).
- Modify: `tools/mutants.json`: `air-steam-ignores-gravity`, which turns the port air pass's `AIR_UP[layout.place]` into `1`, with
  `by: ["steam follows the place's gravity"]`.

- [ ] **Step 1:** Write the rule and the picture, and add the planted bug.
- [ ] **Step 2:** Plant it by hand, run `CHROMIUM_PATH=... node --test tests/airview.test.js`, check it fails on that test, and restore
  `js/portview.js` with `git checkout`.
- [ ] **Step 3:** Run `CHROMIUM_PATH=... npm test`, then `npm run test:editor`, then `npm run coverage -- --check`, one at a time. Expected: all
  pass.
- [ ] **Step 4: Commit** with the message "Atmosphere: rule 16 and its planted bug (#1449)".
