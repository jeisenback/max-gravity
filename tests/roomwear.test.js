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

// The shell's marks as filled shapes: each fill with its style (a gradient's colour stops kept) and its path's points, its arcs and ellipses.
const shapes = (bay, wear, seed) => {
  const out = [], bad = []; let style = null, pts = [];
  const grad = () => { const g = { stops: [], addColorStop(o, c) { g.stops.push(c); } }; return g; };
  const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : String(k).startsWith('create') ? grad : String(k) === 'measureText' ? () => ({ width: 10 }) : (...a) => {
    if (a.some(v => typeof v === 'number' && !Number.isFinite(v))) bad.push([k, ...a]);
    if (k === 'beginPath') pts = [];
    else if (k === 'moveTo' || k === 'lineTo') pts.push([a[0], a[1]]);
    else if (k === 'arc' || k === 'ellipse') pts.push([a[0], a[1], k, a[2]]);
    else if (k === 'fill') out.push({ style, pts });
    else if (k === 'fillRect' && typeof style === 'string') out.push({ style, pts: [[a[0], a[1]]], rect: true });  // its corner, as the old test had it; a gradient's rect is a wash, clipped to its face
  }), set: (t, k, v) => { t[k] = v; if (k === 'fillStyle') style = v; return true; } });
  roomShell(ctx, bay, wear, seed, 0);
  const back = out[0].pts, [bx0, by0] = back[0], [bx1, by1] = back[2];
  return { out, bad, bx0, by0, bx1, by1 };
};
const colour = st => (typeof st === 'string' ? st : st && st.stops ? st.stops[0] : '');
const BAYS = [BAY, { x0: 0, x1: 60, top: 0, floor: 100 }, { x0: 600, x1: 780, top: 40, floor: 140 }];
const SEEDS = ['ship', 'Lagos Ring', 'Ceres Station', 'Eros Old Town'];

test('every mark lies on its own face: the rivets, stains and peeling on the back wall, the scuffs on the floor; no coordinate is NaN, in a narrow bay too (#1460)', () => {
  for (const bay of BAYS) for (const wear of [0, 0.6, 1]) for (const seed of SEEDS) {
    const { out, bad, bx0, by0, bx1, by1 } = shapes(bay, wear, seed), at = `${seed} ${wear} ${bay.x0}-${bay.x1}`;
    assert.deepEqual(bad, [], `${at}: no NaN or infinite coordinate`);
    const onBack = ([x, y]) => x >= bx0 - 0.5 && x <= bx1 + 0.5 && y >= by0 - 0.5 && y <= by1 + 0.5;
    for (const { style, pts } of out) {
      const c = colour(style);
      if (/^rgba\(110,140,170,0\.55/.test(c) || /^rgba\(120,132,144,0\.5/.test(c) || /^rgba\(80,56,30/.test(c)) for (const p of pts) assert.ok(onBack(p), `${at}: ${c} at ${p.slice(0, 2)} on the back wall (${bx0}, ${by0} to ${bx1}, ${by1})`);
      if (/^rgba\(170,190,210/.test(c)) for (const p of pts) assert.ok(p[1] >= by1 && p[1] <= bay.floor && p[0] >= bay.x0 && p[0] <= bay.x1, `${at}: a scuff at ${p.slice(0, 2)} on the floor`);
      if (c !== '#04080d') for (const p of pts) assert.ok(p[0] >= bay.x0 - 0.5 && p[0] <= bay.x1 + 0.5 && p[1] >= bay.top - 0.5 && p[1] <= bay.floor + 0.5, `${at}: ${c} at ${p.slice(0, 2)} in the box (the cut under the floor, #04080d, is the shell\'s own)`);
    }
  }
});

test('a stain runs down from the seam under the top of the back wall, where something could drip (#1460)', () => {
  let n = 0;
  for (const seed of SEEDS) for (const x0 of [0, 400, 800, 1200]) {
    const bay = { ...BAY, x0, x1: x0 + 360 }, { out, by0 } = shapes(bay, 1, seed);
    for (const { style, pts } of out.filter(q => /^rgba\(80,56,30/.test(colour(q.style)))) { n++; assert.ok(Math.abs(pts[0][1] - (by0 + 12)) < 1e-9, `${seed} ${x0}: from ${pts[0][1]}, the seam at ${by0 + 12}`); }
  }
  assert.ok(n > 4, `stains drawn: ${n}`);
});

test('the floor\'s scuffs gather in a lane across the room, not over the whole floor (#1460)', () => {
  for (const seed of SEEDS) {
    const { out, by1 } = shapes(BAY, 1, seed), ys = out.filter(q => /^rgba\(170,190,210/.test(colour(q.style))).map(q => q.pts[0][1]);
    assert.ok(ys.length >= 10, `${seed}: ${ys.length} scuffs`);
    assert.ok(Math.max(...ys) - Math.min(...ys) <= 0.3 * (BAY.floor - by1), `${seed}: within ${((Math.max(...ys) - Math.min(...ys)) / (BAY.floor - by1)).toFixed(2)} of the floor's depth`);
  }
});
