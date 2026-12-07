'use strict';

// The report's clip (#1469): two recordings of the game's main canvas, half a minute apart, so the older one always holds the last 30 to 60
// seconds of play. Which one is kept and which is due to restart are pure (js/clip.js).

const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./nodecontext');
const { open, closeBrowser } = require('./helpers');

after(closeBrowser);

const { CLIP, clipKeep, clipDue } = load(['js/clip.js'], {}, ['CLIP', 'clipKeep', 'clipDue']);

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
