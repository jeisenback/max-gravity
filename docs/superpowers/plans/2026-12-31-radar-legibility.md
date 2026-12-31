# The radar fight, readable: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the radar fight's page readable: a sentence that says what is happening, a radar that labels its own marks, a gunner's console of three choices, and an urge to the captain to run.

**Architecture:** The urge's rule (its odds, and the order it leaves standing) is pure code in `js/radar.js`, tested in Node. Everything else is the page, `js/radarui.js`, tested in the browser through `tests/radarui.test.js`. The words go in `js/hiredscenes.js` under `radar.*`. The fight's other rules and numbers do not change.

**Tech Stack:** Vanilla JS classic scripts, canvas 2D, `node --test`, Playwright via `tests/helpers.js` `open()`.

**Spec:** `docs/superpowers/specs/2026-12-31-radar-legibility-design.md` (approved by the owner 2026-12-31).

## Global Constraints

- Desktop only (CLAUDE.md, #937): at least 1000px wide. Screenshots at 1280 wide.
- No emojis anywhere.
- The page keeps its parts `.radar-sit`, `.radar-post`, `.radar-line`, which `radarPaint` swaps in place.
- Markup on the `h` template (`js/views.js`).
- Every field kept on `G` is declared, with a comment, in `js/game.js`. `G.radar`'s comment names every field it holds.
- Top-level names are unique (`tests/globals.test.js`).
- Every `M.action` is pressed by a test, or listed in `EXEMPT` in `tests/actions.test.js` with a reason.
- A planted bug in `tools/mutants.json` for what the feature is most about.
- Words follow `docs/bible/voice.md`: what someone on the bridge could see, stated flatly, a few words a label.
- No retuning: `RADAR`'s existing numbers and `tests/distribution/radarfights.test.js` are unchanged. `tools/radarfights.js` does not urge.
- The pilot's console is unchanged.
- Test runs: `CHROMIUM_PATH=$(ls /opt/pw-browsers/chromium_headless_shell-*/chrome-headless-shell-linux64/chrome-headless-shell | tail -1)` before every test command below (written `$CP` for short).

## Review Focus

1. **The urge across a cycle boundary when the fight is paused:** asked while paused, it is rolled once at the end of that cycle, never twice and never lost. Pinned in Task 2.
2. **Two ships, one out:** the "Shooting at" line drops the ship that is out and offers no button for it. Pinned in Task 3.
3. **The aimed part becomes unoffered as she opens the range:** the aim at a part outside its range stays as it was (the gun keeps shooting there at its weaker damage) and still shows, so nothing is silently changed. Pinned in Task 3.
4. **On the hand's own bridge:** no urge button, and the order buttons remain (`radarCallHtml`). Pinned in Task 2.
5. **A taken urge, then a torpedo:** evade for the cycle it is due, then break off again. Pinned in Task 1.

---

### Task 1: The urge's rule

**Files:**
- Modify: `js/radar.js` (beside `radarCaptain`, line ~405, and `radarAuto`, line ~486)
- Test: `tests/radar.test.js` (Node, through `tests/nodecontext.js`; add to the existing file's loader names)
- Modify: `tools/mutants.json`

**Interfaces:**
- Produces: `radarUrgeOdds(state, level, opinion) -> number` in 0.05..0.95. `level` is the gunner's skill level (0..5+), `opinion` the captain's opinion of the hand scaled to -1..1.
- Produces: `radarCaptain(state, nerve, read = { torps: [] }, standing = null) -> order key`. With `standing` set, the evade rule still comes first; otherwise `standing` is returned.
- Produces: `radarAuto(state, levels, rand, call = null, standing = null)`, passing `standing` to `radarCaptain`. `call` still overrides everything, as today.

- [ ] **Step 1: Write the failing tests** in `tests/radar.test.js`:

```js
test('the urge to run: odds rise with level, opinion and a board that supports it, fall with a bold captain, held in 5..95%', () => {
  const st = (mine, hers, nerve) => ({ ...fightWith({ mine, hers }), nerve });  // use the file's existing fight builder; mine/hers are hull fractions
  const [lo, hi] = RADAR.SUGGEST;
  assert.ok(radarUrgeOdds(st(0.5, 0.5, 3), 5, 0) > radarUrgeOdds(st(0.5, 0.5, 3), 0, 0));
  assert.ok(radarUrgeOdds(st(0.5, 0.5, 3), 0, 1) > radarUrgeOdds(st(0.5, 0.5, 3), 0, 0));
  assert.ok(radarUrgeOdds(st(0.3, 0.8, 3), 0, 0) > radarUrgeOdds(st(0.8, 0.3, 3), 0, 0), 'the board supports a run when we are the more hurt');
  assert.ok(radarUrgeOdds(st(0.5, 0.5, 5), 0, 0) < radarUrgeOdds(st(0.5, 0.5, 1), 0, 0), 'a bold captain is harder to talk round');
  assert.ok(Math.abs(radarUrgeOdds(st(0.5, 0.5, 3), 0, 0) - (lo - 0.15)) < 1e-9, 'level 0, no opinion, an even board, a steady captain: the floor less the board');
  assert.equal(radarUrgeOdds(st(0.1, 1, 1), 9, 1), 0.95);
  assert.equal(radarUrgeOdds(st(1, 0.1, 5), 0, -1), 0.05);
});

test('a standing order to break off holds against the captain\'s own pick, and gives way to evade while a torpedo is due', () => {
  const st = { ...fightWith({ mine: 1, hers: 0.2 }), nerve: 5 };  // a bold captain ahead would engage
  assert.equal(radarCaptain(st, 5), 'engage');
  assert.equal(radarCaptain(st, 5, { torps: [] }, 'break'), 'break');
  const due = { torps: [{ side: 'her', hits: 'yes', at: [RADAR.EVADE_SOON, RADAR.EVADE_SOON] }] };
  assert.equal(radarCaptain(st, 5, due, 'break'), 'evade');
  assert.equal(radarAuto(st, {}, () => 0.5, null, 'break').order, 'break');
});
```

If `tests/radar.test.js` has no `fightWith`, build the state with `radarFight({...})` as the file's other tests do and set `me.armor`/`foes[0].armor` from `maxArmor` for the fractions.

- [ ] **Step 2: Run them to watch them fail**

Run: `node --test --test-name-pattern="urge to run|standing order" tests/radar.test.js`
Expected: FAIL, `radarUrgeOdds is not defined` and `'engage' !== 'break'`.

- [ ] **Step 3: Implement** in `js/radar.js`:
  - `radarUrgeOdds`: `lo + (hi - lo) * Math.min(level, 5) / 5 + 0.1 * opinion + (mine < hers ? 0.15 : -0.15) + (0.5 - nerve01) * 0.2`, held to 0.05..0.95, where `[lo, hi] = RADAR.SUGGEST`, `mine`/`hers` are `radarHull` of us and the mean of hers still up (as `radarCaptain` reads them), and `nerve01 = (state.nerve - 1) / 4` (a nerve of 0 or missing reads as 3). This is `planSuggestOdds`'s formula (`js/deckplan.js`) for a fall-back. Put its comment on the function, naming the parent design's four inputs.
  - `radarCaptain`: new last parameter `standing`; after the evade line, `if (RADAR_ORDERS[standing]) return standing;`.
  - `radarAuto`: new last parameter `standing`, passed through.

- [ ] **Step 4: Run them to watch them pass**

Run: `node --test tests/radar.test.js`
Expected: all pass.

- [ ] **Step 5: Plant the bug** in `tools/mutants.json`: `{ "name": "urge-ignores-the-board", "file": "js/radar.js", "find": "(mine < hers ? 0.15 : -0.15)", "replace": "0", "by": ["the urge to run: odds rise with level, opinion and a board that supports it, fall with a bold captain, held in 5..95%"] }`. Check by hand that the test fails with the replacement applied, then revert.

- [ ] **Step 6: Commit**

```bash
git add js/radar.js tests/radar.test.js tools/mutants.json
git commit -m "Radar: the odds of the captain taking an urge to run, and a standing order"
```

---

### Task 2: Urging the captain on the page

**Files:**
- Modify: `js/radarui.js` (`radarFightEvent` view state, `radarPlan`, `radarAfter`, `radarPostHtml`, the `Mods.register` block)
- Modify: `js/game.js` (`G.radar`'s comment: add `urge` and `standing`)
- Modify: `js/hiredscenes.js` (words)
- Test: `tests/radarui.test.js`

**Interfaces:**
- Consumes: `radarUrgeOdds`, `radarAuto(..., standing)` from Task 1.
- Produces: view state `G.radar.urge = null | { cycle, odds, took: null | boolean }` and `G.radar.standing = null | 'break'`. Action `radarUrge` (no argument). Helper `radarOpinion() -> -1..1`: `raidCap()`'s `opinion / OPINION.TRUSTED`, held to -1..1, 0 with no captain (as `planCaptainHtml` computes it; use it there too in place of its inline copy).
- Words: `radar.urge` "Urge the captain to run", `radar.urge.odds` "about {pct}% she will", `radar.urge.asked` "Put to the captain", `radar.urge.yes` and `radar.urge.no` (the captain's answers, written to the voice, e.g. "The captain: \"Right. We're leaving.\"" / "The captain: \"Not yet.\""), `radar.urge.said.no` "She said no. Ask again next cycle."

- [ ] **Step 1: Write the failing tests** in `tests/radarui.test.js`:

```js
test('the gunner urges the captain to run: asked once a cycle, rolled at its end, and taken it stands as break off', async () => {
  const { page, ev, done } = await open();
  await ev(helpers);
  await ev(() => { radarGame('raider', 'gunner'); radarBattle(); radarTick(0); });
  assert.match(await page.textContent('[data-action="radarUrge"]'), /about \d+% she will/);
  await page.click('[data-action="radarUrge"]');
  assert.equal(await page.locator('[data-action="radarUrge"]').count(), 0, 'once a cycle');
  assert.match(await page.textContent('.radar-post'), /Put to the captain/);
  const r = await ev(() => { const g = G.radar, c = g.s.state.cycle; Math.random = () => 0; runQuiet(g, RADAR.SUB * radarDt()); return { took: g.urge.took, standing: g.standing, order: g.crew.order, rolled: g.urge.cycle === c, said: g.feed.some(e => e.kind === 'urge') }; });
  assert.deepEqual(r, { took: true, standing: 'break', order: 'break', rolled: true, said: true });
  await done();
});

test('refused, the order stands, the fight does not pause for it, and the button comes back next cycle', async () => {
  const { page, ev, done } = await open();
  await ev(helpers);
  await ev(() => { radarGame('raider', 'gunner'); radarBattle(); radarTick(0); });
  await page.click('[data-action="radarUrge"]');
  const r = await ev(() => { const g = G.radar; Math.random = () => 0.999; g.running = true; radarRun(g, RADAR.SUB * radarDt()); return { took: g.urge.took, standing: g.standing, running: g.running }; });
  assert.deepEqual(r, { took: false, standing: null, running: true });
  assert.match(await page.textContent('.radar-post'), /She said no/);
  await ev(() => { runQuiet(G.radar, RADAR.SUB * radarDt()); radarTick(0); });
  assert.equal(await page.locator('[data-action="radarUrge"]').count(), 1);
  await done();
});

test('asked while paused, the urge is rolled once, at the end of that cycle', async () => {
  // Review Focus 1: press radarUrge while paused; count Math.random draws compared to a run with no urge over one cycle: exactly one more.
});

test('on their own bridge the hand gives the order and has no urge to make', async () => {
  // Review Focus 4: set role().captain to 'you' the way the #1376 test (line ~330) does; assert no [data-action="radarUrge"] and the radarCall buttons present.
});
```

The last two are written in full in the same style; their assertions are in the comments. Use the #1376 test's setup for the own bridge. For a forced random, follow the file's existing pattern (`runQuiet` with `Math.random` stubbed in `ev`). If `running: true` does not hold because another pause fires in that cycle (a launch), choose a setup where nothing else pauses: start far out, `radarBattle` at long range.

- [ ] **Step 2: Run them to watch them fail**

Run: `$CP node --test --test-name-pattern="urge|own bridge the hand gives" tests/radarui.test.js`
Expected: FAIL, no `[data-action="radarUrge"]`.

- [ ] **Step 3: Implement** in `js/radarui.js`:
  - `radarFightEvent`'s view state: `urge: null, standing: null`.
  - `radarPlan`: pass `r.standing` as `radarAuto`'s fifth argument.
  - `radarAfter`: in the `s.state.step % RADAR.SUB === 0` branch, before `radarPlan(r)`, if `r.urge && r.urge.took === null`: `r.urge.took = Math.random() < r.urge.odds`. Push a feed line `{ kind: 'urge', cycle: was.cycle, at, text: radarSay(took ? 'urge.yes' : 'urge.no'), p: our place }`, and set `r.standing = 'break'` if taken. The order change that follows is the existing event and pauses by the existing rule. A refusal adds no pause.
  - `radarPostHtml` (gunner): under the three choices (Task 3 places it; for now under the existing rows), with `role().captain !== 'you'`: if `!r.urge || (r.urge.took === false && r.urge.cycle < st.cycle)`, the button `radarUrge` with `radar.urge` and `radar.urge.odds` (`pct` from `radarUrgeOdds(st, radarLevels().gunner, radarOpinion())`); if `r.urge.took === null`, the hint `radar.urge.asked`; if `took === false` in the same cycle, `radar.urge.said.no`; if `took === true`, nothing (the order line says break off).
  - `M.action('radarUrge', () => { const g = G.radar; if (g && role().captain !== 'you' && !g.standing && !(g.urge && g.urge.cycle === g.s.state.cycle)) { g.urge = { cycle: g.s.state.cycle, odds: radarUrgeOdds(g.s.state, radarLevels().gunner, radarOpinion()), took: null }; radarPaint(g); } })`.
  - `js/game.js`: add to `G.radar`'s comment "urge: the gunner's urge to run this cycle ({ cycle, odds, took }), standing: the order the captain took from it, or null".

- [ ] **Step 4: Run them to watch them pass**

Run: `$CP node --test tests/radarui.test.js tests/gfields.test.js tests/globals.test.js`
Expected: all pass.

- [ ] **Step 5: Commit**

```bash
git add js/radarui.js js/game.js js/hiredscenes.js tests/radarui.test.js
git commit -m "Radar: the gunner urges the captain to run"
```

---

### Task 3: The gunner's console of three choices

**Files:**
- Modify: `js/radarui.js` (`radarPostHtml`'s gunner branch, the actions)
- Modify: `js/hiredscenes.js` (words), `style.css` (`.radar-post` choice rows)
- Modify: `tests/radarui.test.js` (the test at line ~270 and the aim test at ~253 move to the new actions)
- Modify: `tools/mutants.json`

**Interfaces:**
- Produces: action `radarGun` with argument `shoot | down | hold`, setting `hand` to `{ fc: 'gun', fire: true }`, `{ fc: 'pdc' }`, `{ fc: 'gun', fire: false }`. The actions `radarFc` and `radarFire` are removed.
- Produces: `radarPartOffered(state, foe, part) -> boolean`: `hull` always; `weapons` inside `RADAR.GUN_RANGE`; `drive`, `lock`, `launcher` inside 12 km (the close band's edge: read it from where `FIGHT.AIM_MULT`'s bands are defined, not a new literal); never a part at 0 hp.
- Keeps: `radarAimPart` "foe:part", `radarTorp`.
- Words: `radar.gun.shoot` "Shoot her", `radar.gun.down` "Shoot down what's coming", `radar.gun.hold` "Hold fire"; `radar.gun.shoot.why` "{lo} to {hi}% to hit at {km} km, +{heat} heat a shot", `radar.gun.shoot.nobear` "the gun bears in about {n} cycles" (or "doesn't bear" if no projection), `radar.gun.down.why` "{n} inbound, first in {lo} to {hi} cycles" / the existing `radar.threat.none`, `radar.gun.hold.why` "heat {heat} of {cap}, cooling"; `radar.at` "Shooting at: {ship}, {part}", `radar.part.stops.weapons` "stops her guns", `.drive` "stops her chasing and coming alongside", `.lock` "stops her boarding", `.launcher` "stops her torpedoes"; `radar.torp.best` "best inside {km} km" (`RADAR.JINK`).

- [ ] **Step 1: Write the failing tests** in `tests/radarui.test.js`, and move the existing tests:

```js
test('the gunner picks one of three: shoot her, shoot down what is coming, or hold fire, each with its cost beside it', async () => {
  const { page, ev, done } = await open();
  await ev(helpers);
  await ev(() => { radarGame('raider', 'gunner'); radarBattle(); runQuiet(G.radar, 5 * radarDt()); radarTick(0); });
  const rows = await page.$$eval('.radar-post [data-action="radarGun"]', l => l.map(b => [b.dataset.arg, b.classList.contains('on'), b.closest('.radar-choice').textContent]));
  assert.deepEqual(rows.map(r => r[0]), ['shoot', 'down', 'hold']);
  assert.ok(rows[0][1], 'shoot her is on at the start (fc gun, fire)');
  assert.match(rows[0][2], /% to hit at \d+ km, \+\d+ heat a shot/);
  assert.match(rows[1][2], /inbound|Nothing inbound/);
  assert.match(rows[2][2], /heat \d of 5, cooling/);
  await page.click('[data-action="radarGun"][data-arg="down"]');
  assert.deepEqual(await ev(() => ({ fc: G.radar.orders.fc })), { fc: 'pdc' });
  await page.click('[data-action="radarGun"][data-arg="hold"]');
  assert.deepEqual(await ev(() => ({ fc: G.radar.orders.fc, fire: G.radar.orders.fire })), { fc: 'gun', fire: false });
  await page.click('[data-action="radarGun"][data-arg="shoot"]');
  assert.deepEqual(await ev(() => ({ fc: G.radar.orders.fc, fire: G.radar.orders.fire })), { fc: 'gun', fire: true });
  assert.equal(await page.locator('.radar-read').count(), 0, 'the readout row is gone; its numbers sit by the choices');
  await done();
});

test('shooting at her hull by default; a part is offered only once she is close enough for it to count, with what it stops', async () => {
  // at 160 km: only "her hull" (no part buttons). Move her to 30 km (inside GUN_RANGE, outside 12): weapons offered, "stops her guns"; drive/lock/launcher not.
  // At 10 km: all four offered, each with its stops line. Clicking drive sets orders.aim to { foe: 0, part: 'drive' }.
});

test('aimed at a part as she opens the range, the aim stays and still shows', async () => {
  // Review Focus 3: aim at drive at 10 km, move her to 30 km, radarTick(0): orders.aim.part still 'drive', and "Shooting at" names her drive.
});

test('with two ships the line names the one aimed at and offers the other; one out, it offers none', async () => {
  // Review Focus 2: a pair (radarGame with two foes, as the file's pair tests do). "Shooting at" names ship 0; a radarAimPart "1:hull" button names ship 1; clicking it moves orders.aim.foe to 1.
  // Set foes[0] out (armor 0), radarPlan: no button for ship 0.
});
```

The commented tests are written in full, with these assertions. Moving her: set `st.ships[1].p` to a point at that range on our bearing, then `radarTick(0)`, as other tests in the file place ships. Update the test at line ~270 to press `radarGun` in place of `radarFc` and `radarFire`, keeping its "from the next cycle" assertions. Update the aim test at ~253 so it closes to 10 km before aiming at her lock by its button.

- [ ] **Step 2: Run them to watch them fail**

Run: `$CP node --test --test-name-pattern="one of three|close enough|opens the range|two ships the line|gun-or-PDC|aims by a mark" tests/radarui.test.js`
Expected: FAIL, no `radarGun` buttons.

- [ ] **Step 3: Implement** the gunner's branch of `radarPostHtml`: three `.radar-choice` rows (a `radarGun` button with `on(...)`, and its line beside it), then the urge from Task 2, then the "Shooting at" line (the aimed ship's name and part; part buttons from `radarPartOffered`; with two ships up, a `radarAimPart` "i:hull" button for the other), then the torpedo with `radar.torp.best`. Remove the fire-control, the gun and the readout rows, and the `radarFc`/`radarFire` actions. The hit chance, spread and heat come from what the readout used (`radarSolution`, or whatever `radarPostHtml` calls today). "Bears in about n cycles" comes from the projection `radarSitHtml` already reads. Style `.radar-choice` as one row: the button a fixed width, the line muted beside it, no wrapping of the button label at 1000px.

- [ ] **Step 4: Run them to watch them pass**

Run: `$CP node --test tests/radarui.test.js tests/actions.test.js`
Expected: all pass. If `actions.test.js` names `radarFc`/`radarFire`, drop those entries.

- [ ] **Step 5: Plant the bug** `{ "name": "part-offered-far-out", "file": "js/radarui.js", "find": <the 12 km comparison in radarPartOffered>, "replace": <the same compared to Infinity>, "by": ["shooting at her hull by default; a part is offered only once she is close enough for it to count, with what it stops"] }`. Check by hand.

- [ ] **Step 6: Commit**

```bash
git add js/radarui.js js/hiredscenes.js style.css tests/radarui.test.js tests/actions.test.js tools/mutants.json
git commit -m "Radar: the gunner's console leads with three choices; parts close in"
```

---

### Task 4: The sentence at the top, and the breakage

**Files:**
- Modify: `js/radarui.js` (`radarSitHtml`, `radarPanelHtml`)
- Modify: `js/hiredscenes.js`, `style.css`
- Test: `tests/radarui.test.js`

**Interfaces:**
- Produces: `radarSentence(r) -> { now: string, state: string }`. `now` covers her range and closing or opening, what is inbound, and when the gun bears. `state` covers running or paused with the reasons, and the captain's order. It is rendered in `.radar-sit` as two paragraphs. The hulls line goes below the canvas as `.radar-hulls` ("Ours {me}%   Hers {her}%   Heat {heat} of {cap}").
- Words: `radar.now` "She's {km} km out and {way}.", `radar.now.inbound` "{n} coming at us, the first in {lo} to {hi} cycles." / `radar.now.clear` "Nothing is coming at us.", `radar.now.bears` "The gun bears on her." / `radar.now.bearsIn` "The gun bears on her in about {n} cycles." / `radar.now.nobear` "The gun doesn't bear on her.", `radar.hulls` replaced by "Ours {me}%   Hers {her}%   Heat {heat} of {cap}". The arming, the order and the why words are reused.

- [ ] **Step 1: Write the failing tests:**

```js
test('the page says in a sentence what is happening: her range and way, what is inbound, when the gun bears; then running or paused and the order', async () => {
  const { page, ev, done } = await open();
  await ev(helpers);
  await ev(() => { radarGame('raider', 'gunner'); radarBattle(); radarTick(0); });
  const [now, state] = await page.$$eval('.radar-sit p', l => l.map(p => p.textContent));
  assert.match(now, /^She's \d+ km out and (closing|opening)\. (Nothing is coming at us|\d+ coming at us, the first in [\d.]+ to [\d.]+ cycles)\. The gun (bears on her|bears on her in about \d+ cycles?|doesn't bear on her)\.$/);
  assert.match(state, /Paused.*Captain's order|Order: /);
  assert.match(await page.textContent('.radar-hulls'), /Ours \d+%\s+Hers \d+%\s+Heat \d of 5/);
  await done();
});

test('nothing on the page overlaps: the scene-continues cue sits clear of the console at 1280 by 800', async () => {
  // open({ viewport: { width: 1280, height: 800 } }); a gunner fight; for every pair among .radar-post's buttons, the .radar-hulls line and
  // the #panel .choices::before cue (read its box via the .choices element's top padding/position), assert no bounding-box intersection.
}); 
```

Write the second test in full. If the cue's box can't be read from a pseudo-element, assert instead that `#panel.event.more` is not set while the radar fight shows, if Step 3 takes that route.

- [ ] **Step 2: Run them to watch them fail**

Run: `$CP node --test --test-name-pattern="in a sentence|nothing on the page overlaps" tests/radarui.test.js`
Expected: FAIL, no `.radar-sit p`.

- [ ] **Step 3: Implement** `radarSentence` and the new `radarSitHtml` from what `radarSitHtml` reads today (range, way, arming, threat, state, why, order). Move the hulls into `.radar-hulls` under the canvas, inside `radarPanelHtml`. Keep the cost line (`radar.cost.*`) where it is. For the overlap: find why the cue lands over the console (with `choices: []` the panel still gets `.more` from the board's height). Fix it at its cause: the cue is not wanted on a scene with no choices, so `.more` should not be set when there are none. Check that `tests/ui.test.js`'s #732 test still passes.

- [ ] **Step 4: Run them to watch them pass**

Run: `$CP node --test tests/radarui.test.js tests/ui.test.js`
Expected: all pass.

- [ ] **Step 5: Commit**

```bash
git add js/radarui.js js/hiredscenes.js style.css tests/radarui.test.js js/ui.js
git commit -m "Radar: a sentence says what is happening; the cue no longer covers the console"
```

(`js/ui.js` or wherever `.more` is set.)

---

### Task 5: The radar labels its own marks

**Files:**
- Modify: `js/radarui.js` (`radarDraw`)
- Modify: `js/hiredscenes.js`
- Test: `tests/radarui.test.js`

**Interfaces:**
- Consumes: `r.drawn.says` (every word drawn, already recorded by `radarDraw`).
- Words: `radar.ring` "{km} km", `radar.label.gun` "gun bears", `radar.label.pdc` "point defence". The nearest torpedo keeps `radar.torp.her`. `radar.reach` is removed.

- [ ] **Step 1: Write the failing test:**

```js
test('the radar labels its rings, the gun\'s lines, the point defence and the nearest torpedo, with no note of the reach', async () => {
  const { ev, done } = await open();
  await ev(helpers);
  const says = await ev(() => { radarGame('raider', 'gunner'); radarBattle(); radarTick(0); return G.radar.drawn.says; });
  assert.ok(says.some(s => /^\d+ km$/.test(s)), 'a ring carries its range');
  assert.ok(says.includes('gun bears'));
  assert.ok(says.includes('point defence'));
  assert.ok(!says.some(s => /to the edge/.test(s)));
  const torp = await ev(() => { /* give her a torpedo in flight, as the launch test at ~53 runs to one */ radarTick(0); return G.radar.drawn.says; });
  assert.ok(torp.some(s => /^Torpedo, [\d.]+ to [\d.]+ cycles out$/.test(s)));
  await done();
});
```

Fill the torpedo setup from the launch test (run at 16x until she launches).

- [ ] **Step 2: Run it to watch it fail**

Run: `$CP node --test --test-name-pattern="labels its rings" tests/radarui.test.js`
Expected: FAIL on 'gun bears'.

- [ ] **Step 3: Implement** in `radarDraw`, through its `text()` helper: each ring's range at the ring's top right; "gun bears" once, at the end of the gun's right line; "point defence" once, at the wedge's outer edge on its bisector; the nearest of her torpedoes labelled as a main label (today it may only show on hover: make the nearest always shown, the rest on hover). Remove the reach note. Keep labels inside the canvas: clamp x and y to the drawing's bounds less the text's width (`g.measureText`).

- [ ] **Step 4: Run it to watch it pass**

Run: `$CP node --test tests/radarui.test.js`
Expected: all pass.

- [ ] **Step 5: Look at it.** Screenshot a gunner fight at 1280 by 800 at deviceScaleFactor 1 and check the labels don't sit on each other or on her contact. If two collide, move one, and say which in the commit.

- [ ] **Step 6: Commit**

```bash
git add js/radarui.js js/hiredscenes.js tests/radarui.test.js
git commit -m "Radar: rings, the gun's lines, the point defence and her torpedo carry labels"
```

---

### Task 6: Pins, coverage and the full checks

**Files:**
- Modify: `tests/fixtures/scene-lines-pin.json` (the radar page's words)
- Modify: whatever else the full suite names (coverage floor, golden copies)

- [ ] **Step 1: Run the changed tests**

Run: `$CP npm run test:changed`
Expected: only the words test of `tests/scenepin.test.js` fails (the radar record's text), plus anything Steps 2 and 3 fix.

- [ ] **Step 2: Write the pin again and read the diff**

Run: `PIN_WRITE=1 $CP node --test tests/scenepin.test.js && git diff --stat tests/fixtures`
Expected: only the `radar` record's words change. The effects test passed unchanged. Read the diff as a proofread against the voice.

- [ ] **Step 3: Coverage floor**

Run: `$CP npm run coverage -- --check`
Expected: pass. If `js/radar.js` or `js/radarui.js` rose, raise its number in `tools/coverage-floor.json`.

- [ ] **Step 4: Planted bugs**

Run: `node tools/mutants.js --only urge-ignores-the-board,part-offered-far-out` (or by hand if the tool has no filter: apply each replacement, run its `by` test, see it fail, revert)
Expected: both caught.

- [ ] **Step 5: The full suite**

Run: `$CP npm test > /tmp/claude-0/s/123495991179/scratchpad/full.log 2>&1; tail -20 /tmp/claude-0/s/123495991179/scratchpad/full.log`
Expected: `# fail 0`.

- [ ] **Step 6: Commit and push**

```bash
git add -A tests/fixtures tools
git commit -m "Radar legibility: pins and coverage"
git push -u origin ccr-1997d1be-rxtxwv
```
