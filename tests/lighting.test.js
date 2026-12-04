'use strict';

// Lamps light the room (#1445, look.md rule 10): the light map (rooms.js roomLightAt, sampled by roomLightGrid), the props' shadows away from
// each lamp (roomLampShadow), and a person's warm side and shadow (figures.js personLight). Pure, in plain Node.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./nodecontext');

const FILES = ['js/data.js', 'js/util.js', 'js/figures.js', 'js/layouts.js', 'js/camera.js', 'js/rooms.js'];
const NAMES = ['roomLight', 'roomLamps', 'ROOM_GLOW', 'GALLEY_SPIRITS', 'roomMix', 'roomLightAt', 'roomLightGrid', 'ROOM_MAP_CELL', 'roomLampShadow', 'roomCasters', 'ROOM_CASTERS', 'personLight', 'drawPerson', 'roomDarkAlpha', 'ROOM_LIGHT_LOOK', 'layoutBox', 'LAYOUTS', 'layoutRooms'];
const api = load(FILES, { G: {}, Mods: { filter: (n, v) => v, emit() {}, register() {} } }, NAMES);
const { roomLight, roomLamps, ROOM_GLOW, GALLEY_SPIRITS, roomMix, roomLightAt, roomLightGrid, ROOM_MAP_CELL, roomLampShadow, roomCasters, ROOM_CASTERS, personLight, drawPerson, roomDarkAlpha, ROOM_LIGHT_LOOK, layoutBox, LAYOUTS, layoutRooms } = api;

const r = { x0: 0, x1: 480, top: 0, floor: 100 }, at = roomLamps('', r);
const cruise = { burn: 0, cruise: 1, flip: 0 };
const L = roomLight(r, cruise, 0, false, at);

// roomLight as it was before the light map (#932), kept here so the map's inputs stay what they were.
function roomLightWas(r, w, night, keepsLights, at, glow = {}) {
  const W = r.x1 - r.x0, { gain = 1, spread = 0, warm = [255, 190, 118] } = glow;
  return {
    dark: roomMix([[2, 7, 18], [24, 3, 3]], [1 - w.burn, w.burn]), ends: 0.38 + 0.24 * night, ceiling: 0.3 + 0.22 * night,
    pool: roomMix([[255, 84, 62], warm, [255, 168, 44]], [w.burn, w.cruise, w.flip]), k: gain * (keepsLights ? 1 : 1 - 0.7 * night),
    spread: spread ? W * spread : Math.min(80, W * 0.3), at,
  };
}

test('roomLightAt brighter under a lamp', () => {
  assert.deepEqual([...at], [160, 320]);
  const under = roomLightAt(r, L, [], 160, 90), left = roomLightAt(r, L, [], 4, 90), right = roomLightAt(r, L, [], 476, 90);
  assert.ok(under.lit > left.lit && under.lit > right.lit, `${under.lit} ${left.lit} ${right.lit}`);
  assert.ok(left.dark > under.dark, `${left.dark} ${under.dark}`);
});

test('roomLightAt smooth falloff', () => {
  let prev = roomLightAt(r, L, [], 160, 90).lit;
  for (let x = 156; x >= 4; x -= 4) {
    const v = roomLightAt(r, L, [], x, 90).lit;
    assert.ok(v <= prev + 1e-9, `rises at ${x}`);
    assert.ok(prev - v <= 0.08, `steps ${prev - v} at ${x}`);
    prev = v;
  }
});

test('roomLightAt toward the ceiling darker', () => {
  assert.ok(roomLightAt(r, L, [], 240, 6).dark > roomLightAt(r, L, [], 240, 90).dark);
});

test('roomLightAt lamps out stays readable', () => {
  const out = { ...L, k: 0 };
  for (let x = 2; x < 480; x += 12) for (let y = 2; y < 100; y += 12) {
    const a = roomLightAt(r, out, [], x, y), b = roomLightAt(r, L, [], x, y);
    assert.ok(a.dark <= 0.85, `${a.dark} at ${x},${y}`);
    assert.equal(a.lit, b.lit, 'k is applied outside');
  }
});

test('roomLight unchanged', () => {
  for (const w of [{ burn: 1, cruise: 0, flip: 0 }, cruise, { burn: 0, cruise: 0, flip: 1 }]) for (const night of [0, 0.5, 1]) for (const keeps of [true, false])
    for (const glow of [undefined, ROOM_GLOW.galley, GALLEY_SPIRITS])
      assert.deepEqual(JSON.parse(JSON.stringify(roomLight(r, w, night, keeps, at, glow))), JSON.parse(JSON.stringify(roomLightWas(r, w, night, keeps, at, glow))));
});

test('roomLightGrid samples at cell centres', () => {
  const g = roomLightGrid(r, L, []);
  assert.equal(g.cols, 480 / ROOM_MAP_CELL); assert.equal(g.rows, 100 / ROOM_MAP_CELL);
  assert.ok(Math.abs(g.lit[2 * g.cols + 5] - roomLightAt(r, L, [], 5.5 * ROOM_MAP_CELL, 2.5 * ROOM_MAP_CELL).lit) < 1e-6);
  assert.ok(Math.abs(g.dark[2 * g.cols + 5] - roomLightAt(r, L, [], 5.5 * ROOM_MAP_CELL, 2.5 * ROOM_MAP_CELL).dark) < 1e-6);
});

const box = { x0: 200, x1: 240, h: 30 };

test('roomLampShadow far side only', () => {
  assert.ok(roomLampShadow(r, [box], 160, 260, 98) > 0.3, 'behind the caster, away from the lamp');
  assert.equal(roomLampShadow(r, [box], 160, 180, 98), 0, 'on the lamp\'s side');
  assert.ok(roomLampShadow(r, [box], 280, 180, 98) > 0.3, 'a lamp on the right casts to the left');
  assert.equal(roomLampShadow(r, [box], 280, 260, 98), 0);
});

test('roomLampShadow up the back wall', () => {
  assert.ok(roomLampShadow(r, [box], 160, 250, 75) > roomLampShadow(r, [box], 160, 250, 30));
});

test('roomLampShadow soft edge', () => {
  let prev = roomLampShadow(r, [box], 160, 244, 98), rose = false;
  for (let x = 246; x <= 300; x += 2) {
    const v = roomLampShadow(r, [box], 160, x, 98);
    assert.ok(Math.abs(v - prev) <= 0.25, `step ${v - prev} at ${x}`);
    if (v < prev) rose = true; prev = v;
  }
  assert.ok(rose && prev === 0, 'it fades out past the shadow');
});

test('roomLampShadow lamp above caster', () => {
  for (let x = 2; x < 480; x += 6) for (let y = 2; y < 100; y += 6) assert.ok(Number.isFinite(roomLampShadow(r, [box], 220, x, y)));
  for (const d of [4, 8, 12]) assert.ok(Math.abs(roomLampShadow(r, [box], 220, 200 - d, 98) - roomLampShadow(r, [box], 220, 240 + d, 98)) < 1e-9, 'both sides alike');
  assert.equal(roomLampShadow(r, [{ x0: 200, x1: 240, h: 120 }], 220, 300, 50) >= 0, true, 'a caster taller than the lamp');
});

test('roomLampShadow farther lamp fainter', () => {
  const c = { x0: 300, x1: 340, h: 30 };
  assert.ok(roomLampShadow(r, [c], 100, 345, 98) < roomLampShadow(r, [c], 260, 345, 98));
  assert.ok(roomLampShadow(r, [c], 100, 345, 98) > 0);
});

test('roomLightAt with casters', () => {
  assert.ok(roomLightAt(r, L, [box], 260, 98).lit < roomLightAt(r, L, [], 260, 98).lit);
  const one = { ...L, at: [160] };
  assert.equal(roomLightAt(r, one, [box], 180, 98).lit, roomLightAt(r, one, [], 180, 98).lit, 'the lamp\'s own side is not shadowed');
});

test('roomCasters in world x for every room with casters', () => {
  for (const id of Object.keys(ROOM_CASTERS)) for (const c of roomCasters(id, r)) assert.ok(c.x0 >= r.x0 && c.x1 <= r.x1 && c.x0 < c.x1 && c.h > 0 && c.h < 100, id);
  assert.equal(roomCasters('nowhere', r).length, 0);
});

test('personLight side toward the lamp', () => {
  assert.equal(personLight(100, L).side, 1); assert.equal(personLight(380, L).side, -1);
  assert.equal(personLight(100, L).col, L.pool.join(','));
});

test('personLight under a lamp', () => {
  for (const x of [160, 165]) { const p = personLight(x, L); assert.equal(p.side, 0); assert.equal(p.cast, 0); assert.equal(p.warm, 0); }
  let prev = personLight(140, L).side;
  for (let x = 141; x <= 180; x++) { const s = personLight(x, L).side; assert.ok(Math.abs(s - prev) <= 1, `flips at ${x}`); prev = s; }
});

test('personLight off when the lamps are out', () => {
  const night = roomLight(r, cruise, 1, false, at);
  assert.ok(night.k < 0.15 + 0.2);
  const out = personLight(100, { ...L, k: 0.1 });
  assert.equal(out.warm, 0); assert.equal(out.side, 0); assert.equal(out.cast, 0);
});

test('personLight shadow away and longer', () => {
  assert.ok(personLight(100, L).cast < 0, 'the lamp at 160 is to the right');
  assert.ok(personLight(400, L).cast > 0, 'the lamp at 320 is to the left');
  assert.ok(Math.abs(personLight(40, L).cast) > Math.abs(personLight(100, L).cast));
});

test('personLight steps', () => {
  for (let x = 0; x <= 480; x++) {
    const p = personLight(x, L);
    assert.ok([0, 1, 2, 3].includes(p.warm), `${p.warm}`);
    assert.equal(Math.abs(p.cast) % 4, 0); assert.ok(Math.abs(p.cast) <= 24);
  }
  assert.ok(personLight(100, L).warm > personLight(0, L).warm, 'nearer is warmer');
});

// A context that records its ellipses (the floor shadow) and does nothing else.
function recorder() {
  const out = [], noop = () => {}, grad = { addColorStop: noop };
  const ctx = new Proxy({ ellipse: (...a) => out.push(a), getTransform: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }), createLinearGradient: () => grad, createRadialGradient: () => grad }, { get: (t, k) => (k in t ? t[k] : noop), set: () => true });
  return { ctx, out };
}
const look = { color: '#4a7090', id: 'x', name: 'Ann' };

test('drawPerson casts away from the lamp', () => {
  for (const view of ['side', 'front']) for (const face of [1, -1]) {
    const plain = recorder(); drawPerson(plain.ctx, { name: 'stand', frame: 0, face, view }, 0, 0, look);
    const lit = recorder(); drawPerson(lit.ctx, { name: 'stand', frame: 0, face, view }, 0, 0, { ...look, light: { side: 1, warm: 3, col: '255,190,118', cast: -16 } });
    const [p, q] = [plain.out[0], lit.out[0]], world = e => e[0] * face;
    assert.ok(world(q) < world(p), `${view} ${face}: the shadow moves left, away from the lamp on the right`);
    assert.ok(q[2] > p[2], 'and is longer');
  }
});

test('drawPerson without light draws today\'s shadow', () => {
  const side = recorder(); drawPerson(side.ctx, { name: 'stand', frame: 0, face: 1, view: 'side' }, 0, 0, look);
  assert.deepEqual(side.out[0].slice(0, 4), [2, 0, 15, 2.8]);
  const front = recorder(); drawPerson(front.ctx, { name: 'stand', frame: 0, face: 1, view: 'front' }, 0, 0, look);
  assert.deepEqual(front.out[0].slice(0, 4), [0, 0, 12, 2.4]);
});

test('the dark as drawn never hides a room\'s ends, by day or at night, lamps on or out (review of #1445)', () => {
  assert.ok(ROOM_LIGHT_LOOK.cap <= 0.9);
  for (const { id } of layoutRooms(LAYOUTS.freighter)) {
    const q = layoutBox(LAYOUTS.freighter, id);
    for (const night of [0, 1]) for (const keeps of [true, false]) {
      const Lr = roomLight(q, cruise, night, keeps, roomLamps(id, q));
      for (const k of [Lr.k, 0]) for (let x = q.x0 + 2; x < q.x1; x += 20) for (const y of [q.top + 2, q.floor - 20, q.floor - 2]) {
        const a = roomDarkAlpha(roomLightAt(q, { ...Lr, k }, [], x, y).dark, 0, night);
        assert.ok(a <= ROOM_LIGHT_LOOK.cap + 1e-9, `${id} night ${night} at ${x},${y}: drawn ${a}`);
      }
    }
  }
  assert.equal(roomDarkAlpha(0.1, 0.46, 1), 0.46, 'a dark quarter\'s floor still holds');
  assert.ok(roomDarkAlpha(1, 0, 0) < roomDarkAlpha(1, 0, 1), 'the deepest dark deeper at night (#932)');
});

test('the warm side builds up beside a lamp rather than jumping on (review of #1445)', () => {
  const one = { ...L, at: [160] };
  assert.equal(personLight(160 + 13, one).warm, 1, 'weakest just off the lamp');
  let prev = 0;
  for (let d = 13; d <= 60; d++) { const w = personLight(160 + d, one).warm; assert.ok(w >= prev, `falls at ${d}`); prev = w; }
  assert.equal(prev, 3, 'full at a lamp\'s length');
});
