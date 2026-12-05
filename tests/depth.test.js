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

// The ports (portview.js): the near frame and the rock.
const FILES = ['js/data.js', 'js/util.js', 'js/figures.js', 'js/layouts.js', 'js/camera.js', 'js/rooms.js', 'js/shiplife.js', 'js/burnspeed.js', 'js/portview.js'];
const port = load(FILES, { G: {}, Settings: { reduceMotion: false }, Mods: { filter: (n, v) => v, emit() {}, register() {} } }, ['portForeRun', 'portRock']);
// A canvas that records its calls (as tests/ambient.test.js's recorder).
const recorder = () => { const calls = []; const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : String(k).startsWith('create') ? () => ({ addColorStop() {} }) : (...a) => calls.push([k, ...a])), set: (t, k, v) => { t[k] = v; if (k === 'fillStyle' || k === 'strokeStyle') calls.push([k, v]); return true; } }); return { ctx, calls }; };
const run = (phase, s = 1) => { const { ctx, calls } = recorder(); port.portForeRun(ctx, 100, 700, 20, 90, phase, 3, s); return calls; };
const CLAMP = '#0a121b';
const clamps = calls => { const out = []; let fill = null; for (const c of calls) { if (c[0] === 'fillStyle') fill = c[1]; else if (c[0] === 'fillRect' && fill === CLAMP) out.push(c[1]); } return out; };

test('the near frame draws the same every time, clipped to its box', () => {
  for (const s of [1, 2]) for (const phase of [0, 37, -260]) {
    const calls = run(phase, s);
    assert.deepEqual(calls, run(phase, s), `${s}, ${phase}: the same`);
    assert.deepEqual(calls.slice(0, 4).map(c => c[0]), ['save', 'beginPath', 'rect', 'clip'], 'clipped first');
    assert.deepEqual(calls[2].slice(1), [100, 20, 600, 70], 'to its box');
    assert.equal(calls[calls.length - 1][0], 'restore');
    assert.ok(clamps(calls).length > 3, 'it draws its clamps');
  }
});

test('the near frame scrolls with its phase', () => {
  const a = clamps(run(0)), b = clamps(run(40)), inside = a.filter(x => x >= 100 && x <= 660);  // the tiling runs a period past each end
  assert.ok(inside.length > 3);
  for (const x of inside) assert.ok(b.includes(x + 40), `the clamp at ${x} is at ${x + 40}`);
});

test("the rock's marks move with its shift", () => {
  const seams = shift => { const { ctx, calls } = recorder(); port.portRock(ctx, 1280, 800, shift); let fill = null; const out = []; for (const c of calls) { if (c[0] === 'fillStyle') fill = c[1]; else if (c[0] === 'fillRect' && fill === 'rgba(8,6,4,0.55)') out.push(c[1]); } return out; };
  const a = seams(0), b = seams(40), inside = a.filter(x => x >= 0 && x <= 1240);  // the tiling runs a period past each end
  assert.ok(inside.length > 5, 'it has upright seams');
  for (const x of inside) assert.ok(b.includes(x + 40), `the seam at ${x} is at ${x + 40}`);
});
