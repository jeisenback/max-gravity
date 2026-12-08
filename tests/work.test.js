'use strict';

// People doing their jobs visibly (#1451, docs/superpowers/specs/2026-12-08-people-at-work-design.md, look.md rule 18): five kinds of work,
// each with its own loop of key poses, a tool in the hand and one thing at the post that changes in step with the loop.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./nodecontext');

const F = load(['js/util.js', 'js/figures.js'], { Mods: { register() {} } }, ['WORK', 'workBeat', 'motionStep', 'MOTION_KEYS']);
const { WORK, workBeat, motionStep } = F;

const KINDS = ['console', 'panel', 'stove', 'stock', 'care'];
const angles = q => [q.rot, ...q.arms, ...q.legs, q.head, q.squash];
const most = (a, b) => Math.max(...angles(a).map((v, i) => Math.abs(v - angles(b)[i])));
const posture = kind => (WORK[kind].sit ? 'work-sit' : 'work');
const at = (kind, now, seed, reduce = false) => motionStep(null, { name: posture(kind), work: kind, face: 1 }, now, seed, reduce).q;

test('the five kinds have keys of their own, none the generic loop', () => {
  assert.deepEqual(Object.keys(WORK).sort(), [...KINDS].sort());
  for (const a of KINDS) {
    const plain = motionStep(null, { name: posture(a), face: 1 }, 1.3, 0.2, false).q;
    assert.ok(most(at(a, 1.3, 0.2), plain) > 0.05, `${a} is not the generic loop`);
    for (const b of KINDS) if (a !== b) assert.ok(most(at(a, 1.3, 0.2), at(b, 1.3, 0.2)) > 0.05, `${a} and ${b} differ`);
  }
});

test('two people at the same work are not in step', () => {
  for (const k of KINDS) assert.ok(most(at(k, 5, 0.11), at(k, 5, 0.62)) > 0.05, k);
});

test('workBeat walks the keys with the beats', () => {
  for (const k of KINDS) {
    const { beats } = WORK[k];
    let t = 0;
    beats.forEach((b, i) => { assert.equal(workBeat(k, t + b / 2, 0, false), i, `${k} key ${i}`); t += b; });
  }
});

test('under reduced motion the work and its beat hold still', () => {
  for (const k of KINDS) {
    for (const s of [0, 0.37]) {
      assert.equal(workBeat(k, 1, s, true), 0, k); assert.equal(workBeat(k, 9, s, true), 0, k);
      assert.deepEqual(at(k, 1, s, true), at(k, 9, s, true), k);
    }
  }
});

test('the tools are the kinds\' own', () => {
  assert.equal(WORK.panel.tool, 'driver'); assert.equal(WORK.stove.tool, 'ladle'); assert.equal(WORK.stock.tool, 'slate');
  assert.equal(WORK.care.tool, 'scanner'); assert.equal(WORK.console.tool, null); assert.equal(WORK.console.sit, true);
  for (const k of KINDS) { assert.equal(WORK[k].keys.length, WORK[k].beats.length, k); for (const c of WORK[k].change) assert.ok(c >= 0 && c < WORK[k].keys.length, k); }
});

// Who does which work on the ship (shiplife.js): by role at their post, and by what they are doing at first aid, a repair or the stove.
const S = load(['js/data.js', 'js/util.js', 'js/figures.js', 'js/layouts.js', 'js/camera.js', 'js/rooms.js', 'js/shiplife.js'],
  { G: {}, Mods: { filter: (n, v) => v, emit() {}, register() {} } }, ['WORK_OF', 'WORK_FACE', 'workOf']);

test('every role at a post has a kind of work, and what someone is doing can set it', () => {
  for (const [role, kind] of Object.entries(S.WORK_OF)) assert.ok(KINDS.includes(kind), `${role}: ${kind}`);
  for (const role of ['pilot', 'slicer', 'xo', 'captain', 'gunner', 'medic']) assert.equal(S.workOf({ role, at: 'post' }), 'console', role);
  assert.equal(S.workOf({ role: 'engineer', at: 'post' }), 'panel'); assert.equal(S.workOf({ role: 'cook', at: 'stove' }), 'stove');
  for (const role of ['quartermaster', 'icehand']) assert.equal(S.workOf({ role, at: 'post' }), 'stock', role);
  assert.equal(S.workOf({ role: 'passenger', at: 'post' }), null, 'a passenger has no work');
  assert.equal(S.workOf({ role: 'gunner', at: 'aid' }), 'care', 'first aid is care'); assert.equal(S.workOf({ role: 'gunner', at: 'repair' }), 'panel', 'a repair is panel work');
  for (const f of Object.values(S.WORK_FACE)) assert.ok(f === 1 || f === -1);
});
