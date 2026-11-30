# Port Scenes from the People Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** On the Lagos Ring and Ceres views, a tap on a patron opens their talk, the clerk's scene offers today's station jobs, and the keeper's scene buys a round.

**Architecture:** Three changes, all at the edge of existing code:
- The port view's click handler in `js/portview.js` learns patrons.
- The view's scene for the port's people, `portWordEvent`, gains the clerk's jobs and the keeper's round.
- The logic behind the Missions page's Take it (`js/jobs.js`) and the Bar page's round (`js/bar.js`) moves out of their `M.action` handlers into functions that both the page and the scene call.

**Tech Stack:** Vanilla JS classic scripts, Playwright browser tests through `tests/helpers.js` `open()`.

**Spec:** `docs/superpowers/specs/2026-11-30-port-scenes-from-people-design.md`

## Global Constraints

- No emojis anywhere.
- Desktop only.
- The owner game is parked, so there is no `hired()` fork inside logic.
- The jobs are the hand's, as on the Missions page. The talk and the round are anyone's, as on the Bar page.
- The pages' golden copies (`tests/fixtures/bar.html`, `bar-rich.html` and the Missions copies) are unchanged.
- No new words. Labels come from existing tables: `jobTitle`, `jobTermsLine`, `scene:bar-round`, and the jobs page's "You have worked a job here today."
- Every player action stays pressed by a test (`tests/actions.test.js`).
- Run the full suite and `npm run test:editor` before pushing.

## Review Focus

1. **A patron tapped while their box overlaps one of the port's own people.** The person the box finds first wins, as today: `portFolkAtPoint` returns the first box. Nothing new is decided.
2. **A tapped patron who is cast.** Cast patrons are not on the view (`portAshore` filters `!x.cast`), so no box exists. A test asserts a cast patron's id is never a box.
3. **The clerk's jobs on a second view of the scene after one is taken.** Both are shut, with the reason. This is pinned in Task 2.
4. **The round bought on the Bar page, then offered by the keeper (and the reverse).** Both read `G.barState.round`. This is pinned in Task 3.
5. **The clerk's jobs taken while the job's first scene is chained.** The scene closes and the job's stage opens at once (`G.nextEvent`, `js/ui.js:395`). This is pinned in Task 2.

---

### Task 1: A tap on a patron opens their talk

**Files:**
- Modify: `js/portview.js` (the `word` lookup in the `portview` mod's `init`, about line 827)
- Test: `tests/portview.test.js`

**Interfaces:**
- Consumes: `talkEvent(pat)` (`js/bar.js`) and `G.patrons`. A patron's box `who` is `` `patron:${p.id || p.first}` ``, as built in `portAshore`.
- Produces: nothing new for later tasks.

- [ ] **Step 1: Write the failing test.** Add it after the test "a click on one of the Ring's own people opens their word for the day".

  ```js
  test('a click on a patron in the Gravity Well opens their talk, as the Bar page\'s Talk does (#1426)', async () => {
    const { page, ev, errors, done } = await open({ viewport: { width: 1440, height: 900 } });
    await ev(() => { startGame({ slot: 1, background: 'earth', captain: 'Sam Rowe', mode: 'hired', post: 'gunner', captainKey: 'hester' }); while (G.dialog) finishEvent(); G.portHour = 20; G.portWalkers = null; UI.act('closePage'); });
    await frames(page, 3);
    const pt = await ev(() => { const c = document.getElementById('vs').getBoundingClientRect(), b = G.portRooms.find(x => x.who && x.who.startsWith('patron:')); return b && { x: c.left + b.x + b.w / 2, y: c.top + b.y + b.h / 2, who: b.who }; });
    assert.ok(pt, 'a patron at the bar in the evening');
    await page.mouse.click(pt.x, pt.y); await frames(page, 2);
    const r = await ev(who => { const pat = G.patrons.find(x => `patron:${x.p.id || x.p.first}` === who), want = talkEvent(pat); return { title: G.dialog && G.dialog.event.title, want: want.title, cast: G.patrons.filter(x => x.cast).map(x => `patron:${x.p.id || x.p.first}`).filter(id => G.portRooms.some(b => b.who === id)) }; }, pt.who);
    await done();
    assert.equal(r.title, r.want, 'their talk opened');
    assert.deepEqual(r.cast, [], 'a cast patron is never a box on the view');
    assert.deepEqual(errors, []);
  });
  ```

- [ ] **Step 2: Run it and see it fail.**
  Run: `CHROMIUM_PATH=... node --test --test-name-pattern="a click on a patron" tests/portview.test.js`
  Expected: FAIL, "their talk opened" (`title` is undefined).

- [ ] **Step 3: Extend `word`.** When `b.who` starts with `patron:`, find the non-cast patron in `G.patrons` whose `` `patron:${x.p.id || x.p.first}` `` equals it and return `talkEvent(pat)`. Otherwise use today's layout-folk lookup. Update the comment above it to say patrons open their talk (#1426).

- [ ] **Step 4: Run it and see it pass.** Run the same command. Expected: PASS.

- [ ] **Step 5: Commit.**
  ```bash
  git add js/portview.js tests/portview.test.js
  git commit -m "A tap on a patron on the port view opens their talk (#1426)"
  ```

### Task 2: The clerk's scene offers today's jobs

**Files:**
- Modify: `js/jobs.js` (the `takeJob` action, about line 202)
- Modify: `js/portview.js` (`portWordEvent`, line 316-317)
- Modify: `tests/portview.test.js` (the test "the yard clerk's word on work opens the Missions page", line 348, rewritten)
- Modify: `tests/ceresview.test.js:72`
- Modify: `tools/mutants.json`

**Interfaces:**
- Produces: `jobTake(id) -> event | null` in `js/jobs.js`. It returns null unless the player is hired, `G.mode === 'landed'`, `id` is on `jobBoard().ids` and `!board.done`. Otherwise it sets `board.done = true` and returns `jobStage(job, 0)`. It does not check `G.dialog`: the action keeps that check, because the scene's choice runs with its own dialog open.
- Consumes: `jobBoard()`, `jobTitle(job)`, `jobTermsLine(job)`, `gated`, `notYet` (`js/gates.js`).

- [ ] **Step 1: Rewrite the clerk test** as "the yard clerk offers the day's station jobs, one a day; a job taken opens its first stage at once (#1426)". In the page, after `startGame` and `UI.act('closePage')`:
  - Build the clerk's scene with `portWordEvent` as the old test does, and `openEvent` it.
  - Record `labels`.
  - Record `want`: `jobBoard().ids.map(id => { const j = JOBS.find(x => x.id === id); return `${jobTitle(j)} (${jobTermsLine(j)})`; })`.
  - `UI.act('choose', 0)`, then record `title: G.dialog && G.dialog.event.title`, `stage0: jobStage(JOBS.find(x => x.id === jobBoard().ids[0]), 0).title`, and `done: jobBoard().done`.
  - `finishEvent()` until no dialog. Build the clerk's scene again and record `again`: the first job choice's `can()` and `why()`.

  Assertions:
  ```js
  assert.deepEqual(r.labels, [...r.want, 'Leave them to it'], 'the day\'s jobs, then leaving them to it; no Ask about work');
  assert.equal(r.title, r.stage0, 'the job\'s first stage opened at once');
  assert.equal(r.done, true);
  assert.deepEqual(r.again, { can: false, why: 'You have worked a job here today.' });
  ```
  In `tests/ceresview.test.js:72`, replace the "Ask about work" assertion with `assert.ok(r.clerk.length > 1 && !r.clerk.includes('Ask about work'), ...)`, with the message "the co-op's clerk offers its jobs".

- [ ] **Step 2: Run both and see them fail.**
  Run: `node --test --test-name-pattern="yard clerk|Ceres" tests/portview.test.js tests/ceresview.test.js`
  Expected: FAIL on `labels`.

- [ ] **Step 3: Add `jobTake(id)` in `js/jobs.js`.** It is the action's body minus `G.dialog`, returning the stage. The action becomes:
  ```js
  M.action('takeJob', id => { if (G.dialog) return; const ev = jobTake(id); if (ev) openEvent(ev); })
  ```

- [ ] **Step 4: Replace the clerk's `work` choice in `portWordEvent`.**
  - When `f.offer === 'work'` and the player is hired (a gate at the edge, the hand's board as on the page), push one choice per `jobBoard().ids`:
    - label `` `${jobTitle(j)} (${jobTermsLine(j)})` ``;
    - `...gated(notYet(() => jobBoard().done, 'You have worked a job here today.'))`;
    - `run() { G.nextEvent = jobTake(id); return null; }`.
  - Drop the `board` rail lookup and the `PORT_OFFERS.work` entry. Leave the `offer: 'work'` keys on the two clerks.

- [ ] **Step 5: Run the tests and see them pass.** Run the Step 2 command, then `npm run test:changed`. Expected: PASS. The Missions golden copies are unchanged.

- [ ] **Step 6: Plant a bug** in `tools/mutants.json`. Name it `clerk-job-not-once`, file `js/portview.js`, and replace `notYet(() => jobBoard().done` with `notYet(() => false`. Run `node tools/mutants.js --only clerk-job-not-once` after the commit (it refuses uncommitted changes in `js/`). Expected: caught.

- [ ] **Step 7: Commit.**
  ```bash
  git add js/jobs.js js/portview.js tests/portview.test.js tests/ceresview.test.js tools/mutants.json
  git commit -m "The yard clerk on the port view offers the day's station jobs (#1426)"
  ```

### Task 3: The keeper's scene buys a round

**Files:**
- Modify: `js/bar.js` (the round's cost in `barHtml`, about line 495, and the `barRound` action, line 522)
- Modify: `js/portview.js`:
  - the `keeper` folk (line 39) and the `c-keeper` folk (line 77) get `offer: 'round'`;
  - `portWordEvent` gets the round.
- Test: `tests/portview.test.js`

**Interfaces:**
- Produces in `js/bar.js`:
  - `roundCost() -> number`, which is `250 * (4 + G.patrons.filter(x => !x.cast).length)`, today's formula unchanged;
  - `buyRound(st) -> string | null`, which returns null when `G.barState.round` is set or `st.credits < roundCost()`. Otherwise it does what the action does today and returns `G.barState.note`.
- Consumes: `sceneSay('scene:bar-round', 'label' | 'label.done', ...)`, `gated`, `needCr`, `notYet`.

- [ ] **Step 1: Write the failing test.** Name it "the keeper of the Gravity Well sells a round for the house, once a visit, as the Bar page does (#1426)". In the page:
  - `startGame` as above, then set `st.credits = 50000`.
  - Build the keeper's scene and record `label`: the choice matching `/^Buy a round/`, and `want: sceneSay('scene:bar-round', 'label', { cost: fmt(roundCost()) })`.
  - `openEvent` it, choose that choice, and record the paid credits, the result text against `G.barState.note`, and `G.barState.round`.
  - `finishEvent()`. Build again and record `again: { can, why }`.
  - Set `G.barState.round = false; st.credits = 100`. Build again and record `poor: why()`.
  - Last, the Bar page's button after the scene's round: `barHtml()` contains `sceneSay('scene:bar-round', 'label.done')`.

  Assertions:
  - The label equals `want`.
  - Paid equals the `roundCost()` read before buying (assert it through the formula, not a literal).
  - The result text equals the note, and `round === true`.
  - `again.can === false`, and `again.why` equals `sceneSay('scene:bar-round', 'label.done')`.
  - `poor` matches `/this costs/`.
  - The Bar page shows it bought.

- [ ] **Step 2: Run it and see it fail.**
  Run: `node --test --test-name-pattern="keeper of the Gravity Well" tests/portview.test.js`
  Expected: FAIL. There is no round choice, and `roundCost` is not defined.

- [ ] **Step 3: Add `roundCost` and `buyRound` in `js/bar.js`.**
  - `barHtml`'s `round` comes from `roundCost()`.
  - The action becomes `M.action('barRound', () => { buyRound(G.state); })`.

- [ ] **Step 4: Add `offer: 'round'` to `keeper` and `c-keeper`.** In `portWordEvent`, when `f.offer === 'round'`, push:
  ```js
  { label: sceneSay('scene:bar-round', 'label', { cost: fmt(roundCost()) }), ...gated(needCr(roundCost()), notYet(() => G.barState.round, sceneSay('scene:bar-round', 'label.done'))), run: () => buyRound(st) }
  ```
  Put it before "Leave them to it".

- [ ] **Step 5: Run the tests and see them pass.**
  Run the Step 2 command, then `node --test tests/people.test.js tests/castbar.test.js tests/views.test.js`, then `npm run test:changed`.
  Expected: PASS. `bar.html` and `bar-rich.html` are unchanged.

- [ ] **Step 6: Plant a bug** in `tools/mutants.json`. Name it `keeper-round-twice`, file `js/bar.js`, and replace `if (G.barState.round || st.credits < roundCost()) return null;` with `if (st.credits < roundCost()) return null;`. Check that it is caught, as in Task 2.

- [ ] **Step 7: Commit.**
  ```bash
  git add js/bar.js js/portview.js tests/portview.test.js tools/mutants.json
  git commit -m "The bar keeper on the port view sells a round for the house (#1426)"
  ```

### Task 4: Full checks and the follow-up

- [ ] **Step 1: Run the full suite.**
  Run: `CHROMIUM_PATH=$(ls /opt/pw-browsers/chromium_headless_shell-*/chrome-linux/headless_shell /opt/pw-browsers/chromium_headless_shell-*/chrome-headless-shell-linux64/chrome-headless-shell 2>/dev/null | tail -1) npm test && npm run test:editor`
  Expected: all pass. `tests/globals.test.js` passes with the new names `jobTake`, `roundCost` and `buyRound`, and `tests/actions.test.js` passes.

- [ ] **Step 2: Coverage floor.** Run `npm run coverage -- --check`. If `js/bar.js`, `js/jobs.js` or `js/portview.js` rose, raise its number in `tools/coverage-floor.json`.

- [ ] **Step 3: File the follow-up issue.** A booked away job's business tag at a port with a view lapses at the night, and the job, already off `h.away`, is lost with it. Found in planning #1426. It is done when the job is still offered at the next landing there, or the night keeps it.

- [ ] **Step 4: Push.** Run `git push -u origin ccr-1997d1be-rxtxwv`.
