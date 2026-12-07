'use strict';

// The report's clip (#1469): two recordings of the game's main canvas, half a minute apart, so the older one always holds the last 30 to 60
// seconds of play. Which one is kept and which is due to restart are pure (js/clip.js).

const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./nodecontext');
const { open, closeBrowser } = require('./helpers');

after(closeBrowser);

const { CLIP, clipKeep, clipDue, clipName } = load(['js/clip.js'], {}, ['CLIP', 'clipKeep', 'clipDue', 'clipName']);

test('the clip is named for the day and the minute it is saved, in local time', () => {
  assert.equal(clipName(new Date(2026, 11, 7, 9, 5)), 'max-gravity-2026-12-07-0905.webm');
});

test('the first recording starts at once, the second half a minute on, and each restarts after a minute', () => {
  assert.deepEqual([...clipDue([null, null], 0)], [0]);
  assert.deepEqual([...clipDue([0, null], CLIP.SPAN - 1)], []);
  assert.deepEqual([...clipDue([0, null], CLIP.SPAN)], [1]);
  assert.deepEqual([...clipDue([0, CLIP.SPAN], 2 * CLIP.SPAN - 1)], []);
  assert.deepEqual([...clipDue([0, CLIP.SPAN], 2 * CLIP.SPAN)], [0]);
});

test('the older recording is kept, none when there is none', () => {
  assert.equal(clipKeep([0, CLIP.SPAN], 45), 0);
  assert.equal(clipKeep([2 * CLIP.SPAN, CLIP.SPAN], 75), 1);
  assert.equal(clipKeep([null, null], 5), -1);
});

test('played on for ten minutes, the kept recording always holds half a minute to a minute', () => {
  const starts = [null, null];
  for (let now = 0; now <= 600; now += 0.5) {
    for (const i of clipDue(starts, now)) starts[i] = now;
    const k = clipKeep(starts, now), held = now - starts[k];
    if (now >= CLIP.SPAN) assert.ok(held >= CLIP.SPAN && held <= 2 * CLIP.SPAN, `at ${now}: ${held}`);
  }
});

// ---------- in the page: the recordings run while a game is played, and stand still while it is paused ----------

const play = () => { startGame({ slot: 1, background: 'earth', captain: 'Sam Rowe', mode: 'hired', post: 'gunner', captainKey: 'hester' }); while (G.dialog) finishEvent(); G.state.story.next = 1e9; G.state.tutorial = null; };

// The game records in a test only where the test asks (clip.js clipWanted).
const recording = () => { window.clipTest = true; };

test('playing, the game records its picture; paused, the recording stands still', async () => {
  const { page, ev, errors, done } = await open({ init: recording });
  await ev(play);
  await page.waitForFunction(() => clipSeconds() >= 2, null, { timeout: 20000, polling: 100 });
  const r = await ev(async () => {
    const b = clipBlob(), size = b && b.size, type = b && b.type;
    G.paused = true; await new Promise(res => setTimeout(res, 150)); const at = clipSeconds();
    await new Promise(res => setTimeout(res, 600)); const later = clipSeconds();
    G.paused = false;
    return { can: clipCan(), size, type, at, later };
  });
  assert.equal(r.can, true, 'the test browser can record');
  assert.ok(r.size > 0, `the clip has data: ${r.size}`);
  assert.match(r.type, /^video\/webm/);
  assert.equal(r.later, r.at, 'nothing is recorded while paused');
  assert.deepEqual(errors, []);
  await done();
});

test('on the title screen nothing is recorded', async () => {
  const { ev, done } = await open({ title: true });
  const r = await ev(async () => { await new Promise(res => setTimeout(res, 500)); return { mode: G.mode, blob: clipBlob(), seconds: clipSeconds() }; });
  assert.equal(r.mode, 'title');
  assert.equal(r.blob, null); assert.equal(r.seconds, 0);
  await done();
});

test('an automated run records nothing unless a test asks', async () => {
  const { ev, done } = await open();
  const r = await ev(async () => { await new Promise(res => setTimeout(res, 800)); return { mode: G.mode, blob: clipBlob(), seconds: clipSeconds() }; });
  assert.notEqual(r.mode, 'title', 'a game is running');
  assert.equal(r.blob, null); assert.equal(r.seconds, 0);
  await done();
});
