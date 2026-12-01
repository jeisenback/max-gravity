# Keeping Up the System Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A hired hand whose own post's system is down is offered a lead on a used part at another port, pitches the run to the captain, and plays a job there to get it. When the hand's own system breaks on a burn, the careful fix is theirs, as a check.

**Architecture:**
- The lead's rules are two functions in `js/parts.js` that take the state and return a value: `partLeadDue` and `partLead`.
- A short yard-clerk scene, offered at landing beside the yard's parts scene (`js/repairs.js`), puts the lead into the hand's away jobs as a new `AWAY` kind, `part`.
- The far end plays through the existing `jobStage`. A new outcome, `fitPart`, is read by `applyJob`, which now takes `ctx`.
- The field repair changes `breakdownEvent` (`js/wear.js`) for the hand's own post's system only.

**Tech Stack:** Vanilla JS classic scripts, `node:test`, Playwright through `tests/helpers.js` and `tests/journey.js`.

**Spec:** `docs/superpowers/specs/2026-11-29-keeping-up-the-system-design.md`

## Global Constraints

- Classic scripts sharing one global scope; new top-level names are unique (`tests/globals.test.js`).
- New logic takes the state it reads and returns a value; the caller reads `G`.
- The owner game stays parked: no owner or co-op version, and no `hired()` fork for one (the owner, 2026-11-29).
- No emojis anywhere. Desktop only.
- Words in the voice (`docs/bible/voice.md`), checked against `docs/bible/ship.md` and `technology.md`.
- Every scene line is read by a test (`tests/scenelines.test.js`).
- Every action is pressed by a test (`tests/actions.test.js`).
- A tuned number is asserted through its constant.
- The feature adds one planted bug: the far end's win does not fit the part.
- A save from before this change loads, with no `part` entries.
- Run `npm test` and `npm run test:editor` before every push, and `npm run soak` for Task 5.

## Review Focus

1. **A part entry in an old save, or a lead whose port has since lost its outfitter:** "Go to it" must still play the job, and nothing may throw. Pinned in Task 3.
2. **A second landing at the same port on the same day:** no second lead for the same system. Pinned in Task 1 (`partLeadDue` with an existing entry).
3. **The hand has too little in the ship's money for the price at the far end:** the haggle and the pull say so and fit nothing; the ship's money never goes negative. Pinned in Task 3.
4. **The lead's `until` day passes before the run:** the entry leaves the Missions page, as other away jobs do. No new code is expected; Task 3 adds a test for it.
5. **A pilot hand (full build):** no lead for the fire control, and their own system is the engineer's only through `partPost`. Pinned in Task 1.

---

### Task 1: The lead's rules

**Files:**
- Modify: `js/parts.js`. Add `PART_HUNT`, `partLeadDue` and `partLead` after `partsOffers`.
- Test: `tests/parthunt.test.js` (new, browser; built on the `fightGame`-style helpers in `tests/gunsfight.test.js`).

**Interfaces:**
- Produces:
  - `PART_HUNT = { CHANCE: 0.5, DISCOUNT: 0.8, PULL: 0.6, FIX_LOSE: 10 }`. These are initial values, tuned in Task 5.
  - `partLeadDue(st, h, planet, day) -> string | null`. It returns the system a lead is due for. The rules:
    - chapter 1;
    - the planet has an outfitter;
    - `sys` is the system with `partPost(sys) === h.post`;
    - `st.condition[sys] < REPAIR_BELOW`;
    - `usedPartAt(planet, day, sys)` is null;
    - no `h.away` entry with `tpl === 'part'` and the same `sys`;
    - `(h.away || []).length < AWAY_MAX`;
    - `Math.abs(hash('lead|' + planet.name + '|' + day)) % 100 < PART_HUNT.CHANCE * 100`.
  - `partLead(st, h, sys, day) -> entry`. It returns:
    - `{ tpl: 'part', sys, quirk, price, ctx: { dest, system, from, part, quirk: words, price }, sid, planet, days, until, pitched: null }`;
    - `quirk` is from `PART_QUIRKS` for `sys`, picked by a hash of `st.systemId|day`;
    - the port is one with an outfitter in `inRange` of `st.systemId`, near first as in `awayOffer`, picked by a hash of the day;
    - `price` is `Math.round(partPrice(st.condition[sys], 'used') * PART_HUNT.DISCOUNT)`;
    - `until` is `st.day + days * 2 + 14`, as `awayOffer` sets it.
  - The values come from hashes, not `Math.random`, so a landing drawn again draws the same lead.

- [ ] **Step 1: Write the failing tests.** In `tests/parthunt.test.js`, a hired gunner landed at a port with an outfitter, with `G.state.condition.fire = REPAIR_BELOW - 10`. Use a day where the hash passes the chance; find it in the test by stepping `day` until `partLeadDue` returns, at most 40 days.
  - `a lead is due for the hand's own system when it is down and the port has no used part for it`: returns `'fire'`.
  - `no lead when the system is at or above REPAIR_BELOW, when the port has a used part for it today, or when a lead for it is already held`: returns `null` in each case.
  - `a pilot hand gets no lead` (`scope: 'full'`, pilot post): returns `null` with the fire control down and with the drive down, since the drive is the engineer's (`partPost`); an engineer gets `'drive'`. (Corrected in building #1418: the plan first said a pilot gets `'drive'`, against Review Focus 5.)
  - `the lead is a part away job with its port, part and price`:
    - `partLead(...)` has `tpl: 'part'` and `sys: 'fire'`;
    - `quirk.system === 'fire'`;
    - `price === Math.round(partPrice(cond, 'used') * PART_HUNT.DISCOUNT)`;
    - the planet has an outfitter, and `until > G.state.day`.

- [ ] **Step 2: Run them and see them fail.** Run `node --test tests/parthunt.test.js`. Expected: FAIL, because `partLeadDue` is not defined.

- [ ] **Step 3: Implement** `PART_HUNT`, `partLeadDue` and `partLead` in `js/parts.js`, with a comment naming the spec.

- [ ] **Step 4: Run them and see them pass,** with `tests/globals.test.js`.

- [ ] **Step 5: Commit.**

### Task 2: The yard clerk's lead, on the Missions page and pitched

**Files:**
- Modify: `js/parts.js`. Add `partLeadEvent(planet, sys)`, the scene.
- Modify: `js/repairs.js:62-67`. In the `landed` handler, after the parts check (and also when the parts scene was offered), add:
  `const lead = partLeadDue(G.state, h, planet, G.state.day); if (lead) offerScene('business', partLeadEvent(planet, lead));`
  The hull-repair branch that returns early stays as it is.
- Modify: `js/awayjobs.js:11`. Add the `AWAY` entry `part`, with the title, the blurb and the stages from Task 3 (its stages are written in Task 3).
- Modify: `js/hiredscenes.js`, `scene:parts`. Add `lead.title`, `lead.text` (`{part}`, `{from}`, `{dest}`, `{system}`, `{days}`, `{price}`), `lead.take.label`, `lead.take.result`, `lead.leave.label` and `lead.leave.result`.
- Modify: `tests/sceneplay.js`. Add a play of the lead scene's two choices.
- Test: `tests/parthunt.test.js`, and `tests/journey-parthunt.test.js` (new).

**Interfaces:**
- Consumes: `partLeadDue` and `partLead` from Task 1.
- Produces:
  - `partLeadEvent(planet, sys) -> event`, whose choices are "Take the name", which pushes `partLead(...)` onto `hired().away`, and "Leave it";
  - the `AWAY` entry with `id: 'part'`.

- [ ] **Step 1: Write the failing tests.**
  - `landing with the hand's own system down offers the clerk's lead, and taking it puts a part job on the Missions page`:
    - land with `landAtPort` on a day `partLeadDue` passes;
    - `G.portOffers` or the landing queue holds the clerk's scene;
    - choose "Take the name": `hired().away` has one `part` entry;
    - the Missions page's `awayHtml()` lists its title with "Put it to the captain".
  - `"Leave it" adds nothing`.
  - `the part job is pitched and booked as any away job`: with `Math.random = () => 0.01`, `pitchScene(entry)`'s first choice books it (`entry.booked === true`), and `currentPlan().sid === entry.sid`.
  - `journey: at a landing, take the lead, and put it to the captain`, in `tests/journey-parthunt.test.js`. Setup through `ev()` only, before the first action:
    - a hired gunner landed with the fire control down;
    - the clerk's scene opened with `openEvent(partLeadEvent(...))`;
    - `Math.random = () => 0.01`, so the pitch lands.

    Then, through the interface:
    - press "Take the name";
    - press Continue;
    - press the rail's Missions;
    - press "Put it to the captain";
    - press the first argument;
    - see "the captain is flying you there".

- [ ] **Step 2: Run them and see them fail.** Run `node --test tests/parthunt.test.js tests/journey-parthunt.test.js`.

- [ ] **Step 3: Implement** `partLeadEvent`, the landing hook and the `AWAY` entry's title and blurb. Write the lines in the voice.

- [ ] **Step 4: Rewrite the scene pin and run the checks.**
  - Run `PIN_WRITE=1 node --test tests/scenepin.test.js`.
  - Then run `node --test tests/parthunt.test.js tests/journey-parthunt.test.js tests/scenelines.test.js tests/journey-rules.test.js tests/actions.test.js`.
  - Expected: PASS.

- [ ] **Step 5: Run the full suite and the editor suite, then commit.**

### Task 3: The far end gets the part

**Files:**
- Modify: `js/awayjobs.js`. Add the `part` entry's `stages`. `startAway` passes `sys`, `quirk` and `price` into the `ctx` it hands `jobStage`.
- Modify: `js/jobs.js:146`. `applyJob(o, scale = 1, ctx = {})` reads `o.fitPart` (`true` for `ctx.price`, `'full'` for the full used price, `'pull'` for `ctx.price * PART_HUNT.PULL / PART_HUNT.DISCOUNT`). `jobStage` passes `ctx`.
- Modify: `js/hiredscenes.js`. Add the `part` job's lines, if the away jobs' words are lines; otherwise the words go in the `AWAY` entry as the other away jobs' are. Add `scene:parts` `lead.nosale` and `lead.short` (too little money).
- Modify: `tools/mutants.json`. Add `part-hunt-fits-nothing`, which turns the `fitPart` branch in `applyJob` into nothing.
- Test: `tests/parthunt.test.js`, and `tests/journey-parthunt.test.js` (a second test).

**Interfaces:**
- Consumes: Task 2's entry. `fitPart(st, sys, source, quirk, day)`, `moveMoney`, `purse()` and `partPrice` from `js/parts.js` and `js/boarders.js`.
- Produces: `fitPart` as a job outcome. The stages:
  - **Stage 0, inspect.** The check is on `partPost(sys)`. A win goes to stage 1 at `ctx.price`. A loss goes to stage 1 at the full used price, as a text change and `ctx.full = true`.
  - **Stage 1.**
    - Haggle: a `wit` word check. A win gives `fitPart: true`, or `'full'` if `ctx.full`. A loss gives `fitPart: 'full'`.
    - Pull it yourself: the post's check. A win gives `fitPart: 'pull'`. A loss gives `hurt: true` and no fit.
    - Walk away: nothing.

- [ ] **Step 1: Write the failing tests.** Each starts with a booked `part` entry at its port and calls `startAway(h, i)`. Then it chooses with `Math.random` set to win (0.01) or lose (0.99).
  - `a won haggle fits the used part with its quirk and history, charges the price, and marks it the hand's`:
    - `G.state.parts.fire.source === 'used'` and `G.state.parts.fire.quirk.id === entry.quirk.id`;
    - the ship's money fell by `entry.price`;
    - `hired().partsArgued.sys === 'fire'`.
  - `a lost haggle still fits it, at the full used price`: the money fell by `partPrice(cond, 'used')`.
  - `a lost pull hurts the hand, and fits and charges nothing`.
  - `walking away fits and charges nothing`.
  - `a system already at or above the used part's restore is a no-sale`: with `G.state.condition.fire = PART_SOURCES.used.restore`, a win fits nothing, and the text is `lead.nosale`.
  - `with too little in the ship's money, the far end says so and fits nothing`: the money is not negative after.
  - `an entry past its until day leaves the Missions page`: as for other away jobs.
  - `journey: at the breaker's lot, inspect the part, haggle, and see the fire control rise on the Weapons console`. Setup through `ev()` only: a hired gunner docked at a booked `part` entry's port, with the fire control at 60 and `Math.random = () => 0.01`. Then, through the interface:
    - press the rail's Weapons and read "Fire control 60%";
    - press Missions, then "Go to it", the inspect choice, Continue, and the haggle choice;
    - press Weapons again and see a higher figure.

- [ ] **Step 2: Run them and see them fail.**

- [ ] **Step 3: Implement** the stages, `applyJob`'s `fitPart` and the `ctx` pass-through. `applyJob`'s existing callers pass no `ctx` and are unchanged.

- [ ] **Step 4: Rewrite the pins and run the checks.**
  - Run `PIN_WRITE=1 node --test tests/scenepin.test.js`.
  - Then run `node --test tests/parthunt.test.js tests/journey-parthunt.test.js tests/jobs.test.js tests/awayjobs.test.js tests/scenelines.test.js tests/journey-rules.test.js`.
  - Check that the planted bug is caught. Apply it by hand, run `tests/parthunt.test.js`, and see it fail.

- [ ] **Step 5: Run the full suite and the editor suite, then commit.**

### Task 4: The field repair is the post's

**Files:**
- Modify: `js/wear.js:62-87`, `breakdownEvent`.
- Modify: `js/hiredscenes.js`, `scene:trouble`. Add `fix.post.label` and `fix.post.lose`.
- Modify: `tests/sceneplay.js`. Add plays of the hand's own fix, won and lost.
- Test: `tests/parthunt.test.js`.

**Interfaces:**
- Consumes: `partPost`, `handCheck`, `skillLevel` and `PART_HUNT.FIX_LOSE`.
- Produces: when `hired() && hired().post === partPost(part)`, the careful fix is a check, `handCheck('hands', skillLevel(h.post), 'post')`. A win gives `+30`, a loss `+PART_HUNT.FIX_LOSE`, with `delay(10)` either way. Its role is `partPost(part)`. Otherwise the choice is as today, with `role: partPost(part)`.

- [ ] **Step 1: Write the failing tests.**
  - `a gunner's fire-control breakdown calls the gunner, and the fix is a check`:
    - `breakdownEvent('fire').choices[0].role === 'gunner'`;
    - with `Math.random = () => 0.01`, the condition rises by 30;
    - with `0.99`, it rises by `PART_HUNT.FIX_LOSE`.
  - `a gunner's drive breakdown is the engineer's, as before`: the role is `'engineer'` and the rise is 30 at any roll.

- [ ] **Step 2: Run them and see them fail.**

- [ ] **Step 3: Implement.**

- [ ] **Step 4: Rewrite the scene pin and the beats pin if they move, and run the checks.** Run `node --test tests/parthunt.test.js tests/scenelines.test.js tests/beatpin.test.js tests/scenepin.test.js`.

- [ ] **Step 5: Run the full suite and the editor suite, then commit.**

### Task 5: The soak's report, and the docs

**Files:**
- Modify: `tools/soak.js`. Add `leads: { offered, taken, played }` to the chapter's result: offered counts `partLeadEvent` calls, taken counts entries pushed, and played counts `startAway` calls on a `part` entry. Add a line to `report()`. With `--jobs` the soak already works the Missions page.
- Modify: `ROADMAP.md`. Add one line under Depth over width.
- Test: `tests/soak.test.js`. Add `with --jobs the soak reports the part hunt's leads`, which checks the three counts are numbers and offered ≥ taken ≥ played.

- [ ] **Step 1: Write the failing test.**

- [ ] **Step 2: Run it and see it fail.**

- [ ] **Step 3: Implement the counts and the report line.**

- [ ] **Step 4: Run the soak.**
  - Run `npm run soak`. Expected: the pacing check and the rest pass.
  - Run `node tools/soak.js --seeds 1,2,3,4,5,6,7,8 --legs 40 --jobs` and read the lead counts.
  - If leads are never offered over eight chapters, raise `PART_HUNT.CHANCE`. Write the counts into the PR, as the report the spec asks for.

- [ ] **Step 5: Run the full suite and the editor suite, then commit.**
