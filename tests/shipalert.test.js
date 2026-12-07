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
