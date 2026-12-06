'use strict';

// The air shows where light and warmth meet it (#1449, look.md rule 16): the cold levels and the steam's up, steam that follows the place's
// gravity, motes in a lamp's lit air, and condensation on cold walls (frost only at the coldest). In plain Node.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./nodecontext');

const FILES = ['js/data.js', 'js/util.js', 'js/figures.js', 'js/layouts.js', 'js/camera.js', 'js/rooms.js', 'js/shiplife.js', 'js/burnspeed.js'];
const NAMES = ['ROOM_COLD', 'AIR_UP', 'roomCold', 'roomMotes', 'roomSteam', 'roomShell'];
const api = load(FILES, { G: {}, Mods: { filter: (n, v) => v, emit() {}, register() {} } }, NAMES);
const { ROOM_COLD, AIR_UP, roomCold, roomMotes, roomSteam, roomShell } = api;

// A canvas that records its calls (as tests/ambient.test.js's recorder).
const recorder = () => { const calls = []; const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : String(k).startsWith('create') ? (...a) => { calls.push([k, ...a]); return { addColorStop() {} }; } : String(k) === 'measureText' ? () => ({ width: 10 }) : String(k) === 'getTransform' ? () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0, inverse() { return this; }, multiply() { return this; } }) : (...a) => calls.push([k, ...a])), set: (t, k, v) => { t[k] = v; if (k === 'fillStyle' || k === 'strokeStyle') calls.push([k, v]); return true; } }); return { ctx, calls }; };
const arcs = calls => calls.filter(c => c[0] === 'arc');
const draw = (f, ...a) => { const { ctx, calls } = recorder(); f(ctx, ...a); return calls; };

test('the cold levels and the steam\'s up are as approved', () => {
  assert.deepEqual({ ...ROOM_COLD }, { ship: 0.2, hold: 0.7, airlock: 0.7, engine: 0.3, 'Lagos Ring': 0.1, 'Ceres Station': 0.4, 'Eros Old Town': 0.4, closed: 1 },
    'the owner approved these over the mockup, 2026-12-06 (#1449)');
  assert.deepEqual({ ...AIR_UP }, { ship: 1, 'Lagos Ring': 1, 'Ceres Station': 0.15, 'Eros Old Town': 0.1 }, 'approved over the mockup, 2026-12-06 (#1449)');
});

test('steam rises with up and spreads without it', () => {
  const x = 100, y = 200, times = Array.from({ length: 400 }, (_, i) => i / 50);
  const run = up => times.flatMap(t => arcs(draw(roomSteam, x, y, t, 3, up)));
  const high = up => y - Math.min(...run(up).map(a => a[2]));
  assert.ok(high(1) >= 25, `up 1 rises ${high(1)}`);
  assert.ok(high(0) <= 15, `up 0 stays near the source: ${high(0)}`);
  assert.ok(high(0) < 0.4 * high(1), 'it rises much less in free fall');
  const side = up => Math.max(...run(up).map(a => Math.abs(a[1] - x)));
  assert.ok(side(0) >= 8, `up 0 spreads ${side(0)}`);
  assert.equal(JSON.stringify(draw(roomSteam, x, y, 1.7, 3, 0.5)), JSON.stringify(draw(roomSteam, x, y, 1.7, 3, 0.5)));
});

test('motes stay in the lit air and move', () => {
  const x = 300, top = 100, floor = 190, col = [255, 220, 180];
  for (const t of [0, 3.3, 17, 250]) for (const a of arcs(draw(roomMotes, x, top, floor, t, 7, col, 1))) {
    assert.ok(a[1] >= x - 80 && a[1] <= x + 80, `x ${a[1]}`);
    assert.ok(a[2] >= top && a[2] <= floor, `y ${a[2]}`);
  }
  assert.ok(arcs(draw(roomMotes, x, top, floor, 0, 7, col, 1)).length > 0);
  assert.notDeepEqual(draw(roomMotes, x, top, floor, 0.5, 7, col, 1), draw(roomMotes, x, top, floor, 4.5, 7, col, 1));
  assert.equal(draw(roomMotes, x, top, floor, 0.5, 7, col, 0).length, 0, 'no motes where the lamp is off');
});

test('condensation grows with the cold and frost comes only at 1', () => {
  const bay = { x0: 400, x1: 620, top: 100, floor: 190 }, inside = (px, py) => px >= bay.x0 && px <= bay.x1 && py >= bay.top && py <= bay.floor;
  assert.equal(draw(roomCold, bay, 0, 'ship').length, 0, 'nothing at cold 0');
  assert.ok(arcs(draw(roomCold, bay, 0.7, 'ship')).length > arcs(draw(roomCold, bay, 0.2, 'ship')).length);
  const lin = c => c.filter(q => q[0] === 'createLinearGradient').length;
  assert.equal(lin(draw(roomCold, bay, 0.7, 'ship')), 0, 'no frost under 1');
  assert.ok(lin(draw(roomCold, bay, 1, 'ship')) > 0, 'frost at 1');
  for (const cold of [0.2, 0.7, 1]) for (const c of draw(roomCold, bay, cold, 'ship')) {
    if (c[0] === 'arc' || c[0] === 'moveTo' || c[0] === 'lineTo') assert.ok(inside(c[1], c[2]), `${cold}: ${c[0]} at ${c[1]}, ${c[2]}`);
    if (c[0] === 'fillRect') assert.ok(inside(c[1], c[2]) && inside(c[1] + c[3], c[2] + c[4]), `${cold}: fillRect ${c.slice(1)}`);
  }
  assert.equal(JSON.stringify(draw(roomCold, bay, 1, 'ship')), JSON.stringify(draw(roomCold, bay, 1, 'ship')));
});

test('the shell draws its cold after the wear', () => {
  const bay = { x0: 0, x1: 220, top: 100, floor: 190 };
  assert.ok(draw(roomShell, bay, 0.6, 'ship', 1).length > draw(roomShell, bay, 0.6, 'ship', 0).length);
});
