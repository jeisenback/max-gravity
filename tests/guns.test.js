'use strict';

// The guns' trim (docs/superpowers/specs/2026-11-28-gunner-keeps-the-guns-design.md): its rules in plain Node, js/guns.js. Each tuned number is asserted
// through its constant; the one fixed by the owner (full trim is worth today's boresight, a level up) is asserted as the value it is.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./nodecontext');

const { GUNS, gunTrim, trimLevel, trimWorn, trimHard, trimKept, crewTrim, trimMark } = load(['js/guns.js'], { ACTIVITIES: {} }, ['GUNS', 'gunTrim', 'trimLevel', 'trimWorn', 'trimHard', 'trimKept', 'crewTrim', 'trimMark']);
const near = (a, b, why) => assert.ok(Math.abs(a - b) < 1e-9, `${why}: ${a} against ${b}`);

test('gunTrim reads the record, and an old save with no guns reads the start', () => {
  assert.equal(gunTrim({}), GUNS.START);
  assert.equal(gunTrim(null), GUNS.START);
  assert.equal(gunTrim({ guns: {} }), GUNS.START);
  assert.equal(gunTrim({ guns: { trim: 0.3 } }), 0.3);
});

test('full trim is worth today\'s boresight', () => {
  assert.equal(GUNS.LEVEL_FULL, 1, 'a level up at full trim: the owner\'s choice, 2026-11-28 (#1412)');
  assert.equal(trimLevel(1), GUNS.LEVEL_FULL);
  assert.equal(trimLevel(0), GUNS.LEVEL_ZERO);
  near(trimLevel(0.5), (GUNS.LEVEL_FULL + GUNS.LEVEL_ZERO) / 2, 'halfway between');
});

test('the fight wears the trim, and never below 0', () => {
  near(trimWorn(1, { shots: 10, overheats: 2 }), 1 - 10 * GUNS.SHOT - 2 * GUNS.OVERHEAT, 'shots and overheats');
  assert.equal(trimWorn(0, { shots: 5, overheats: 1 }), 0);
  assert.equal(trimWorn(0.7, { shots: 0, overheats: 0 }), 0.7);
});

test('a hard burn wears it by its hard share', () => {
  near(trimHard(0.9, 0.5), 0.9 - 0.5 * GUNS.HARD, 'half the hard wear');
  assert.equal(trimHard(0, 1), 0);
});

test('keeping the guns restores it, more for a better gunner, up to 1', () => {
  near(trimKept(0.2, 0), 0.2 + GUNS.KEEP, 'a level-0 gunner');
  assert.ok(trimKept(0.2, 4) > trimKept(0.2, 0));
  assert.equal(trimKept(0.95, 5), 1);
});

test('a crew gunner holds a trim by their level', () => {
  assert.equal(crewTrim(0), GUNS.CREW);
  assert.equal(crewTrim(99), 1);
});

test('kept and let go are marked by the trim', () => {
  assert.equal(trimMark(GUNS.KEPT), 'kept');
  assert.equal(trimMark(GUNS.LET_GO - 0.01), 'letGo');
  assert.equal(trimMark((GUNS.KEPT + GUNS.LET_GO) / 2), null);
});
