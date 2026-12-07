# The Report Clip Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Report a problem's Open on GitHub also saves a webm of the game's main canvas covering the last 30 to 60 seconds of play, and the issue's text says to drag it in.

**Architecture:** A new classic script, `js/clip.js`, keeps two `MediaRecorder`s on the main canvas's `captureStream`. They run half a minute apart and each restarts after a minute of recorded time. The recorders pause while the game is paused, so typing the note adds nothing. Which recorder to keep, and which is due to restart, are pure functions of their recorded start times. The menu's Report view and `reportUrl` gain the tick box and the line.

**Tech Stack:** Vanilla JS classic scripts, `MediaRecorder`, `HTMLCanvasElement.captureStream`, `node:test`, and Playwright through `tests/helpers.js`.

**Spec:** `docs/superpowers/specs/2026-12-07-report-clip-design.md`

## Global Constraints

- The recording is 30 frames a second at `videoBitsPerSecond: 1e6`, in `video/webm`.
- The two recordings run half a minute apart and each restarts after a minute (`CLIP.SPAN = 30`), so the kept clip holds 30 to 60 seconds, at most about 8 MB.
- Nothing is uploaded. The file is saved through a download link named `max-gravity-<YYYY-MM-DD>-<HHMM>.webm`.
- Where `MediaRecorder` or `captureStream` is missing, there is no tick box and no clip, and the report works as today.
- The recorder state is browser-only module state in `js/clip.js` (`let`), not a `G` field: it is not game state, and tests read it through functions.
- Classic scripts with unique top-level names, linked in `index.html` before `js/menu.js`. No emojis. Desktop only.

## Review Focus

1. **The download must happen inside the click.** `window.open` and the link's click run in the same click handler, with no `await` before them, or the browser blocks the popup. Task 3's browser test clicks the real button.
2. **Typing a long note must not fill the clip with a still frame.** The recorders pause while `G.paused`, and they flush with `requestData()` when they pause. Task 2 tests that the recorded clock stands still while paused.
3. **A new game or the title screen.** No recording on the title screen. A new game keeps recording, with no crash on `stateReady`. Task 2 tests that the title screen records nothing.
4. **A clip asked for in the first moments of a game, before any data.** The tick box saves nothing rather than an empty file. Task 3 tests the empty case.
5. **A browser without a recorder.** There is no tick box and no error. Task 3 tests this by deleting `window.MediaRecorder` before load.

---

### Task 1: The choice of recording, pure

**Files:**
- Create: `js/clip.js` (for now only `CLIP`, `clipKeep` and `clipDue`), linked in `index.html` before `js/report.js`
- Test: `tests/clip.test.js` (new; a Node part and, in Task 2, a browser part)

**Interfaces:**
- Produces:
  - `CLIP = { SPAN: 30, FPS: 30, BPS: 1e6, TYPE: 'video/webm' }`
  - `clipKeep(starts, now) -> index | -1`: `starts` holds the recorded-time start of each recording (null for none). It returns the index of the earliest started, or -1 with none.
  - `clipDue(starts, now) -> index[]`: the indexes due to start or restart. A null start is due only when no recording has started yet, or when the other one has run `SPAN`. A started one is due when `now - start >= 2 * SPAN`.

- [ ] **Step 1: Write the failing Node tests.**
  - At `now = 0` with `[null, null]`, `clipDue` is `[0]`.
  - With `[0, null]`: at 29 nothing is due, and at 30 `[1]` is due.
  - With `[0, 30]`: at 59 nothing is due, and at 60 `[0]` is due.
  - `clipKeep([0, 30], 45)` is 0; `clipKeep([60, 30], 75)` is 1; `clipKeep([null, null], 5)` is -1.
  - Over a walk from 0 to 600 in steps of 0.5, restarting what `clipDue` names, the kept recording holds at least `SPAN` from 30 onward and never more than `2 * SPAN`.
- [ ] **Step 2: Run and see it fail.** Run `node --test tests/clip.test.js`. Expected: FAIL, the names are not defined.
- [ ] **Step 3: Implement** them in `js/clip.js`, with a header comment citing #1469 and the design.
- [ ] **Step 4: Run it again,** with `tests/globals.test.js`. Expected: PASS.
- [ ] **Step 5: Commit.** The message is "Report clip: which recording is kept (#1469)".

### Task 2: The recorders

**Files:**
- Modify: `js/clip.js`
- Test: `tests/clip.test.js` (browser part)

**Interfaces:**
- Consumes: `CLIP`, `clipKeep` and `clipDue`.
- Produces:
  - `clipCan() -> bool`: whether `MediaRecorder`, `HTMLCanvasElement.prototype.captureStream` and `MediaRecorder.isTypeSupported(CLIP.TYPE)` are all there.
  - `clipStep(dt, on)`: called each frame. `on` is true while a game is running and not paused. While on, it advances the recorded clock by `dt` and starts or restarts the recordings `clipDue` names. When `on` turns false it pauses them and calls `requestData()`; when it turns true it resumes them.
  - `clipBlob() -> Blob | null`: the kept recording's chunks, or null with none.
  - `clipSeconds() -> number`: how much recorded time the kept recording holds.
  - The `Mods.register` id is `'clip'`, and its `M.on('frame', dt => clipStep(dt, G.mode !== 'title' && !!G.state && !G.paused))` runs only where `clipCan()`.
- Rulings: a recorder starts with `start(1000)`, so its chunks arrive each second, and it gathers its chunks in its own array. The recorded clock is a module `let`.

- [ ] **Step 1: Write the failing browser tests.**
  - Start a game and wait until `clipSeconds() >= 2`. `clipBlob().size` is over 0 and its type starts with `video/webm`.
  - Set `G.paused = true` and wait half a second. `clipSeconds()` has not moved, by more than one frame's worth.
  - On the title screen after load, with no game, `clipBlob()` is null.
- [ ] **Step 2: Run and see them fail.** Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run them again,** with `tests/drawbudget.test.js`. Expected: PASS. `captureStream` copies frames but adds no canvas calls.
- [ ] **Step 5: Commit.** The message is "Report clip: two recordings keep the last half minute (#1469)".

### Task 3: The report saves it

**Files:**
- Modify: `js/report.js`: `reportUrl(note, lines, clip = null)`. When `clip` is a file name, the body gains the line, after the note: `A clip of the last half minute was saved to your downloads as <clip>: drag it in here.`
- Modify: `js/clip.js`: `clipName(date) -> string` (`max-gravity-YYYY-MM-DD-HHMM.webm`, in local time) and `clipSave(name) -> bool`. `clipSave` makes the link with `download = name`, clicks it and revokes the URL after; it returns false when there is no blob.
- Modify: `js/menu.js`:
  - In the report view, where `clipCan()`, add `<label class="check"><input type="checkbox" data-report-clip checked> Save a clip of the last half minute</label>` under the snapshot.
  - The `menuReport` action does this, all in the click:
    ```js
    const want = box && box.checked, name = want ? clipName(new Date()) : null, saved = want && clipSave(name);
    window.open(reportUrl(note, lines, saved ? name : null), '_blank');
    ```
  - The panel's description gains: "A clip of the last half minute of the game's picture, without its panels, is saved to your downloads to drag in."
- Modify: `tools/mutants.json`: add `clip-keeps-the-newer`, which makes `clipKeep` return the latest started.
- Test: `tests/report.test.js` and `tests/clip.test.js`

- [ ] **Step 1: Write the failing tests.**
  - Node, `report.test.js`: `reportUrl('x', ['Day: 1'], 'max-gravity-2026-12-07-1030.webm')`'s body holds the clip line with that name. Without a clip, there is no such line.
  - Node, `clip.test.js`: `clipName(new Date(2026, 11, 7, 9, 5))` is `max-gravity-2026-12-07-0905.webm`.
  - Browser, `report.test.js`:
    - Play 2 s, press F8, and see the tick box checked. Click Open on GitHub. Capture the anchor click by wrapping `HTMLAnchorElement.prototype.click`: one link with that `download` name, whose `fetch(href)` blob is over 0 bytes and `video/webm`. The issue body names the same file.
    - Untick the box and click: no link click, and no clip line.
    - With `MediaRecorder` deleted by an init script before load (`page.addInitScript`), there is no tick box, and Open on GitHub opens the issue with no clip line and no errors.
    - Right after starting a game, before any data: the box stays, the click opens the issue, and there is no link and no clip line.
- [ ] **Step 2: Run and see them fail.** Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run them again,** with the rest of `tests/report.test.js` and `tests/clip.test.js`. Expected: PASS.
- [ ] **Step 5: Check the planted bug.** Commit, then run `node tools/mutants.js --only clip-keeps-the-newer`. Expected: caught by the Node walk test.
- [ ] **Step 6: Commit.** The message is "Report clip: Open on GitHub saves the clip to drag in (#1469)".
