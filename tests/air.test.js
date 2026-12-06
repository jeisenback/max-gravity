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
  const motes = t => draw(roomMotes, x, top, floor, t, 7, col, 1).filter(c => c[0] === 'fillRect');
  for (const t of [0, 3.3, 17, 250]) for (const [, mx, my, w, h] of motes(t)) {
    assert.ok(mx >= x - 80 && mx + w <= x + 80, `x ${mx}`);
    assert.ok(my >= top && my + h <= floor, `y ${my}`);
    assert.ok(w >= 1 && w <= 2, `a mote is small, and never under a unit (${w})`);
  }
  assert.ok(motes(0).length >= 1 && motes(0).length <= 3, 'a few motes (three a lamp: the draw budget)');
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

// The burn view's air pass (roomAir): the galley's kettle and mug steam in cruise only, and nothing moves on a held clock.
const air = load(FILES, { G: {}, Mods: { filter: (n, v) => v, emit() {}, register() {} } }, ['roomAir', 'galleyAirAt', 'layoutBox', 'LAYOUTS']);
const shipS = (w, o = {}) => ({ w, time: 3, still: false, night: 0, berths: 12, asleep: 0, damage: { marks: new Set(), severe: false }, ...o });

test('the galley steams in cruise and not in the burn or at the flip', () => {
  const r = air.layoutBox(air.LAYOUTS.freighter, 'galley');
  const steamAt = (w, t = 3) => {
    const s = shipS(w, { time: t }), at = air.galleyAirAt(r, s), calls = [];
    const { ctx, calls: c } = recorder(); air.roomAir(ctx, 'galley', r, s); calls.push(...c);
    return calls.filter(q => q[0] === 'createRadialGradient' && [at.kettle, at.mug].some(p => Math.abs(q[1] - p[0]) < 30 && q[2] <= p[1] + 1 && q[2] > p[1] - 60)).length;
  };
  assert.ok([1, 2.2, 3.4].some(t => steamAt({ burn: 0, cruise: 1, flip: 0 }, t) > 0), 'steam over the kettle and the mug in cruise');
  assert.equal(steamAt({ burn: 1, cruise: 0, flip: 0 }), 0, 'none in the burn');
  assert.equal(steamAt({ burn: 0, cruise: 0, flip: 1 }), 0, 'none at the flip');
});

test('the air holds still on a held clock', () => {
  for (const id of ['galley', 'berths']) {
    const r = air.layoutBox(air.LAYOUTS.freighter, id), at = t => { const { ctx, calls } = recorder(); air.roomAir(ctx, id, r, shipS({ burn: 0, cruise: 1, flip: 0 }, { still: true, time: t })); return JSON.stringify(calls); };
    assert.equal(at(0.7), at(2.9), id);
    assert.ok(at(0.7).length > 2, `${id} draws its air`);
  }
});
