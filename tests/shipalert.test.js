'use strict';

// The ship reacts to what is happening to it (#1450, look.md rule 17): the fight's alarm, the power's dim, a hit's shake and dust, read by one
// pure function (shipAlert), and the hard burn's press on the couches. In plain Node.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./nodecontext');

const FILES = ['js/data.js', 'js/util.js', 'js/figures.js', 'js/layouts.js', 'js/camera.js', 'js/rooms.js', 'js/shiplife.js', 'js/burnspeed.js', 'js/radar.js'];
const NAMES = ['SHIP_ALERT', 'shipAlert', 'RADAR'];
const api = load(FILES, { G: {}, Mods: { filter: (n, v) => v, emit() {}, register() {} } }, NAMES);
const { SHIP_ALERT, shipAlert, RADAR } = api;

const fight = (power = { drive: 2, guns: 2, pdc: 2 }, opened = 10) => ({ s: { state: { power } }, opened });
const NONE = { alarm: 0, dim: 0, shake: { x: 0, y: 0 }, dust: null };

test('no fight, no hit: nothing', () => {
  assert.deepEqual(JSON.parse(JSON.stringify(shipAlert(null, null, 5, false))), NONE);
});

test('the alarm rises over about a second from the opening', () => {
  assert.equal(shipAlert(fight(), null, 10, false).alarm, 0);
  const half = shipAlert(fight(), null, 10 + SHIP_ALERT.RISE / 2, false).alarm;
  assert.ok(half > 0.4 && half < 0.6, `half way: ${half}`);
  assert.equal(shipAlert(fight(), null, 11.2, false).alarm, 1);
  assert.equal(shipAlert({ s: { state: { power: { drive: 2, guns: 2, pdc: 2 } } } }, null, 10.1, false).alarm, 1, 'a fight with no opening kept (an old save) is fully up');
  assert.equal(shipAlert(fight(), null, 10.1, true).alarm, 1, 'reduced motion: at once');
});

test('the dim follows the most lopsided share', () => {
  const even = RADAR.POWER / 3;
  assert.equal(shipAlert(fight({ drive: even, guns: even, pdc: even }), null, 20, false).dim, 0);
  assert.equal(shipAlert(fight({ drive: 4, guns: 1, pdc: 1 }), null, 20, false).dim, 0.5);
  assert.equal(shipAlert(fight({ drive: RADAR.POWER, guns: 0, pdc: 0 }), null, 20, false).dim, 1);
});

test('a hit shakes briefly, harder for a bigger hit, and not under reduced motion', () => {
  const mag = a => Math.hypot(a.shake.x, a.shake.y), at = 50;
  assert.ok(mag(shipAlert(null, { at, size: 1 }, at + 0.05, false)) > 0);
  assert.equal(mag(shipAlert(null, { at, size: 1 }, at + SHIP_ALERT.SHAKE_S + 0.01, false)), 0);
  assert.ok(mag(shipAlert(null, { at, size: 1 }, at + 0.05, false)) > mag(shipAlert(null, { at, size: 0.3 }, at + 0.05, false)));
  assert.equal(mag(shipAlert(null, { at, size: 1 }, at + 0.05, true)), 0);
});

test('dust falls for a while after a hit, and not under reduced motion', () => {
  const at = 50;
  assert.equal(typeof shipAlert(null, { at, size: 1 }, at + 1, false).dust, 'number');
  assert.equal(shipAlert(null, { at, size: 1 }, at + SHIP_ALERT.DUST_S + 0.1, false).dust, null);
  assert.equal(shipAlert(null, { at, size: 1 }, at + 1, true).dust, null);
});

test('the same inputs give the same outputs', () => {
  const a = () => JSON.stringify(shipAlert(fight({ drive: 3, guns: 2, pdc: 1 }), { at: 10.2, size: 0.6 }, 10.4, false));
  assert.equal(a(), a());
});

// A step's hits on our ship (radarTook's shape) as the shake's hit (#1450): any part she aimed at, a landed torpedo, any damage over 0.
const hits = load(FILES, { G: {}, Mods: { filter: (n, v) => v, emit() {}, register() {} } }, ['shipHitOf']);

test('a hit on our drive or weapons shakes as one on the hull does; a miss or our own hit does not', () => {
  for (const part of ['hull', 'drive', 'weapons']) {
    const h = hits.shipHitOf([{ who: 'foe', foe: 1, part, dmg: 3 }], 40, 12);
    assert.equal(h.at, 12, part); assert.ok(h.size > 0, part);
  }
  assert.ok(hits.shipHitOf([{ who: 'foe', torp: false, part: 'hull', dmg: 5 }], 40, 1), 'her torpedo landing');
  assert.equal(hits.shipHitOf([{ who: 'foe', foe: 1, part: 'hull', dmg: 0 }], 40, 1), null);
  assert.equal(hits.shipHitOf([{ who: 'me', foe: 1, part: 'hull', dmg: 9 }], 40, 1), null);
  assert.equal(hits.shipHitOf([], 40, 1), null);
  const size = d => hits.shipHitOf([{ who: 'foe', part: 'hull', dmg: d }], 40, 1).size;
  assert.ok(size(8) > size(2)); assert.equal(size(400), 1);
});

// The alarm and the dim in a room's light (#1450): the lamps' pool and the dark go red, the night's dimming lifts, and a lopsided split takes
// the lamps' strength down to its floor.
const lit = load(FILES, { G: {}, Mods: { filter: (n, v) => v, emit() {}, register() {} } }, ['roomLight', 'layoutBox', 'LAYOUTS', 'roomLamps']);

test('the alarm turns a room\'s light red, as strong at night as by day; the dim takes it down to its floor', () => {
  const r = lit.layoutBox(lit.LAYOUTS.freighter, 'galley'), at = lit.roomLamps('galley', r), w = { burn: 0, cruise: 1, flip: 0 };
  const L = (night, alert) => lit.roomLight(r, w, night, false, at, {}, alert);
  const plain = L(0), red = L(0, { alarm: 1, dim: 0 });
  assert.ok(red.pool[0] / red.pool[1] > plain.pool[0] / plain.pool[1] && red.pool[1] < 80, `the pool goes red: ${red.pool}`);
  assert.ok(red.dark[0] > red.dark[2], `the dark goes red: ${red.dark}`);
  assert.equal(L(1, { alarm: 1, dim: 0 }).k, L(0, { alarm: 1, dim: 0 }).k, 'at night the alarm brings the lamps up');
  assert.equal(L(0, { alarm: 0, dim: 1 }).k, plain.k * SHIP_ALERT.DIM_FLOOR, 'the dim at its floor');
  assert.deepEqual(JSON.stringify(L(0.4, { alarm: 0, dim: 0 })), JSON.stringify(L(0.4)), 'no alert, no change');
});

// The dust a hit shakes down from a room's ceiling (#1450): a few specks, inside the room, falling as the seconds since the hit pass.
const dust = load(FILES, { G: {}, Mods: { filter: (n, v) => v, emit() {}, register() {} } }, ['roomDust', 'SHIP_ALERT']);
const dustRecorder = () => { const calls = []; const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : (...a) => calls.push([k, ...a])), set: (t, k, v) => { t[k] = v; return true; } }); return { ctx, calls }; };
const specks = (r, since, seed = 5) => { const { ctx, calls } = dustRecorder(); dust.roomDust(ctx, r, since, seed); return calls.filter(c => c[0] === 'fillRect'); };

test('a hit drops a few specks of dust inside the room, falling as it goes on', () => {
  const r = { x0: 100, x1: 340, top: 50, floor: 140 };
  for (const since of [0, 0.3, 0.9, 1.3]) {
    const s = specks(r, since);
    assert.ok(s.length >= 1 && s.length <= 6, `${since}: ${s.length} specks`);
    for (const [, x, y, w, h] of s) assert.ok(x >= r.x0 && x + w <= r.x1 && y >= r.top && y + h <= r.floor, `${since}: a speck at ${x}, ${y}`);
  }
  const mean = s => s.reduce((a, c) => a + c[2], 0) / s.length;
  assert.ok(mean(specks(r, 1)) > mean(specks(r, 0.2)), 'lower later');
  assert.equal(JSON.stringify(specks(r, 0.7)), JSON.stringify(specks(r, 0.7)));
});

// The hard burn presses people into the couches (#1450): the press from the g reading, and the couch pose flatter under it.
const press = load([...FILES, 'js/burnpanel.js'], { G: {}, Mods: { filter: (n, v) => v, emit() {}, register() {} } }, ['couchPress', 'figPose', 'HARD_G']);

test('the g presses people into their couches, up to the hard burn\'s g', () => {
  assert.equal(press.couchPress(0.3), 0);
  assert.equal(press.couchPress(press.HARD_G), 1);
  const mid = press.couchPress((0.5 + press.HARD_G) / 2);
  assert.ok(mid > 0 && mid < 1, `between: ${mid}`);
  const flat = press.figPose('couch', 0, 1, 0, 1), easy = press.figPose('couch', 0, 1, 0, 0);
  assert.ok(flat.hip < easy.hip && flat.squash < easy.squash, 'flatter at full press');
  assert.deepEqual(easy, press.figPose('couch', 0, 1), 'no press is today\'s couch');
  assert.deepEqual(press.figPose('stand', 0, 4, 0, 1), press.figPose('stand', 0, 4), 'another posture ignores it');
});
