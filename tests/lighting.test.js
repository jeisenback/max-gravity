'use strict';

// Lamps light the room (#1445, look.md rule 10): the light map (rooms.js roomLightAt, sampled by roomLightGrid), the props' shadows away from
// each lamp (roomShadow), and a person's warm side and shadow (figures.js personLight). Pure, in plain Node.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./nodecontext');

const FILES = ['js/data.js', 'js/util.js', 'js/figures.js', 'js/layouts.js', 'js/camera.js', 'js/rooms.js'];
const NAMES = ['roomLight', 'roomLamps', 'ROOM_GLOW', 'GALLEY_SPIRITS', 'roomMix', 'roomLightAt', 'roomLightGrid', 'ROOM_MAP_CELL', 'roomShadow', 'roomCasters', 'ROOM_CASTERS'];
const api = load(FILES, { G: {}, Mods: { filter: (n, v) => v, emit() {}, register() {} } }, NAMES);
const { roomLight, roomLamps, ROOM_GLOW, GALLEY_SPIRITS, roomMix, roomLightAt, roomLightGrid, ROOM_MAP_CELL, roomShadow, roomCasters, ROOM_CASTERS } = api;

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
    assert.ok(a.dark <= Math.min(0.85, L.ends + L.ceiling) + 1e-9, `${a.dark} at ${x},${y}`);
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

test('roomShadow far side only', () => {
  assert.ok(roomShadow(r, [box], 160, 260, 98) > 0.3, 'behind the caster, away from the lamp');
  assert.equal(roomShadow(r, [box], 160, 180, 98), 0, 'on the lamp\'s side');
  assert.ok(roomShadow(r, [box], 280, 180, 98) > 0.3, 'a lamp on the right casts to the left');
  assert.equal(roomShadow(r, [box], 280, 260, 98), 0);
});

test('roomShadow up the back wall', () => {
  assert.ok(roomShadow(r, [box], 160, 250, 75) > roomShadow(r, [box], 160, 250, 30));
});

test('roomShadow soft edge', () => {
  let prev = roomShadow(r, [box], 160, 244, 98), rose = false;
  for (let x = 246; x <= 300; x += 2) {
    const v = roomShadow(r, [box], 160, x, 98);
    assert.ok(Math.abs(v - prev) <= 0.25, `step ${v - prev} at ${x}`);
    if (v < prev) rose = true; prev = v;
  }
  assert.ok(rose && prev === 0, 'it fades out past the shadow');
});

test('roomShadow lamp above caster', () => {
  for (let x = 2; x < 480; x += 6) for (let y = 2; y < 100; y += 6) assert.ok(Number.isFinite(roomShadow(r, [box], 220, x, y)));
  for (const d of [4, 8, 12]) assert.ok(Math.abs(roomShadow(r, [box], 220, 200 - d, 98) - roomShadow(r, [box], 220, 240 + d, 98)) < 1e-9, 'both sides alike');
  assert.equal(roomShadow(r, [{ x0: 200, x1: 240, h: 120 }], 220, 300, 50) >= 0, true, 'a caster taller than the lamp');
});

test('roomShadow farther lamp fainter', () => {
  const c = { x0: 300, x1: 340, h: 30 };
  assert.ok(roomShadow(r, [c], 100, 345, 98) < roomShadow(r, [c], 260, 345, 98));
  assert.ok(roomShadow(r, [c], 100, 345, 98) > 0);
});

test('roomLightAt with casters', () => {
  assert.ok(roomLightAt(r, L, [box], 260, 98).lit < roomLightAt(r, L, [], 260, 98).lit);
  assert.equal(roomLightAt(r, L, [box], 180, 98).lit, roomLightAt(r, L, [], 180, 98).lit);
});

test('roomCasters in world x for every room with casters', () => {
  for (const id of Object.keys(ROOM_CASTERS)) for (const c of roomCasters(id, r)) assert.ok(c.x0 >= r.x0 && c.x1 <= r.x1 && c.x0 < c.x1 && c.h > 0 && c.h < 100, id);
  assert.equal(roomCasters('nowhere', r).length, 0);
});
