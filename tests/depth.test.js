'use strict';

// Depth shows when the camera moves (#1448, look.md rule 15): the far stars' offset, and the ports' near frame and rock. In plain Node.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./nodecontext');

const { DEPTH, farShift } = load(['js/camera.js'], {}, ['DEPTH', 'farShift']);

test('farShift is the far depth of the camera\'s move, and 0 with no camera', () => {
  assert.deepEqual({ ...DEPTH }, { far: 0.1, mid: 0.5, near: 1.3 }, 'the depths approved over the mockup (2026-12-05, #1448)');
  assert.equal(farShift({ y: 300, zoom: 2 }), 300 * 2 * DEPTH.far);
  assert.equal(farShift(null), 0);
});
