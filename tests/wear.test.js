'use strict';

// Walls and floors show their use (#1447, look.md rule 14): each room's shell (rooms.js roomShell) carries wear drawn from a seed of its box and
// its place, at the place's level (ROOM_WEAR). In plain Node.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./nodecontext');

const FILES = ['js/data.js', 'js/util.js', 'js/figures.js', 'js/layouts.js', 'js/camera.js', 'js/rooms.js', 'js/shiplife.js', 'js/burnspeed.js'];
const { roomShell, ROOM_WEAR } = load(FILES, { G: {}, Mods: { filter: (n, v) => v, emit() {}, register() {} } }, ['roomShell', 'ROOM_WEAR']);

// A canvas that records its calls (as tests/livingship.test.js's recorder); a gradient is an object of its own.
const recorder = () => { const calls = []; const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : String(k).startsWith('create') ? (...a) => { calls.push([k, ...a]); return { gradient: true, addColorStop() {} }; } : String(k) === 'measureText' ? () => ({ width: 10 }) : (...a) => calls.push([k, ...a])), set: (t, k, v) => { t[k] = v; if (k === 'fillStyle' || k === 'strokeStyle') calls.push([k, v]); return true; } }); return { ctx, calls }; };
const BAY = { x0: 0, x1: 360, top: 0, floor: 100 };
const draw = (bay, wear, seed) => { const { ctx, calls } = recorder(); roomShell(ctx, bay, wear, seed); return calls; };
const json = (bay, wear, seed) => JSON.stringify(draw(bay, wear, seed));
const SHELL_GRADIENTS = 4;  // the bare shell's own: the back wall, the two side walls, the floor

test('the places\' levels are as the owner approved them (#1447, 2026-12-05)', () => {
  assert.deepEqual({ ...ROOM_WEAR }, { ship: 0.6, 'Lagos Ring': 0.3, 'Ceres Station': 0.6, 'Eros Old Town': 1 });
});

test('a room\'s wear is the same every time it is drawn', () => {
  assert.equal(json(BAY, 0.6, 'ship'), json(BAY, 0.6, 'ship'));
});

test('rooms differ by where they are and by the place', () => {
  const marks = (bay) => JSON.stringify(draw(bay, 0.6, 'ship').filter(c => c[0] === 'ellipse' || c[0] === 'fillRect').map(c => [c[0], Math.round((c[1] - bay.x0) * 100) / 100, c[2]]));
  assert.notEqual(marks(BAY), marks({ ...BAY, x0: 360, x1: 720 }), 'the same size of room further along: other marks, not the same ones moved');
  assert.notEqual(json(BAY, 0.6, 'Lagos Ring'), json(BAY, 0.6, 'Ceres Station'), 'the same box in two ports');
});

test('at level 0 only the panels and rivets are drawn', () => {
  const calls = draw(BAY, 0, 'ship');
  assert.equal(calls.filter(c => /^create(Linear|Radial)Gradient$/.test(c[0])).length, SHELL_GRADIENTS, 'no grime or stains, only the shell\'s own gradients');
  assert.ok(!calls.some(c => c[0] === 'fillStyle' && String(c[1]).startsWith('rgba(80,56,30')), 'no stain');
  assert.ok(calls.filter(c => c[0] === 'arc').length > 50, 'but the rivets');
});

test('more wear, more marks', () => {
  const fills = w => draw(BAY, w, 'ship').filter(c => c[0] === 'fill' || c[0] === 'fillRect').length;
  assert.ok(fills(1) > fills(0.3) && fills(0.3) > fills(0), `${fills(1)}, ${fills(0.3)}, ${fills(0)}`);
});

test('every mark lies inside the room\'s box (its rivets, scuffs and patches; the cut under the floor is the shell\'s own)', () => {
  for (const wear of [0, 0.6, 1]) for (const seed of ['ship', 'Lagos Ring', 'Eros Old Town']) {
    let style = null;
    for (const c of draw(BAY, wear, seed)) {
      if (c[0] === 'fillStyle') { style = c[1]; continue; }
      const at = c[0] === 'arc' || c[0] === 'ellipse' || (c[0] === 'fillRect' && typeof style === 'string') ? [c[1], c[2]] : null;
      if (at) assert.ok(at[0] >= BAY.x0 && at[0] <= BAY.x1 && at[1] >= BAY.top && at[1] <= BAY.floor, `${seed} ${wear}: ${c[0]} at ${at}`);
    }
  }
});

test('a narrow bay draws without error', () => {
  for (const wear of [0, 1]) assert.doesNotThrow(() => draw({ x0: 0, x1: 60, top: 0, floor: 100 }, wear, 'ship'));
});
