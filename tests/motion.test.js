'use strict';

// How the people move (#1444, docs/superpowers/specs/2026-12-03-figure-movement-design.md): each posture is a few key poses eased into each
// other, a change of posture blends, a turn holds side-on before it flips, and an idle layer breathes, glances and fidgets, each person on their
// own timing. Under reduced motion the idle layer is off and changes cut. Postures without keys draw as they did.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./nodecontext');

const F = load(['js/util.js', 'js/figures.js'], { Mods: { register() {} } }, ['MOTION', 'MOTION_KEYS', 'MOTION_VIEW_KEYS', 'motionAt', 'motionViewAt', 'motionIdle', 'motionStep', 'motionRound', 'figPose', 'drawPerson', 'POSTURES', 'motionApply', 'MOTION_STATE', 'figJoints', 'WORK']);
const { MOTION, MOTION_KEYS, motionAt, motionViewAt, motionIdle, motionStep, figPose, drawPerson, POSTURES } = F;

const angles = q => [q.rot, ...q.arms, ...q.legs, q.head, q.squash];
const most = (a, b) => Math.max(...angles(a).map((v, i) => Math.abs(v - angles(b)[i])));
const KEYED = ['stand', 'walk', 'sit', 'work', 'work-sit', 'climb'];
const dt = 1 / 60;

test('no posture jumps: through its keys, every keyed posture\'s angles move less than 0.12 rad between two moments a sixtieth of a second apart', () => {
  for (const name of KEYED) {
    assert.ok(MOTION_KEYS[name], `${name} has keys`);
    let prev = motionAt(name, 0, 0.3), worst = 0, hip = 0;
    for (let t = dt; t <= 10; t += dt) {
      const q = motionAt(name, t, 0.3);
      worst = Math.max(worst, most(prev, q)); hip = Math.max(hip, Math.abs(q.hip - prev.hip)); prev = q;
    }
    assert.ok(worst < 0.12, `${name}: ${worst.toFixed(3)} rad in a frame`);
    assert.ok(hip < 1.5, `${name}: the hip ${hip.toFixed(2)} in a frame`);
  }
  for (const [kind, k] of Object.entries(F.WORK)) {  // and each kind of work's own loop (#1451)
    const want = { name: k.sit ? 'work-sit' : 'work', work: kind, face: 1 }, q = t => motionStep(null, want, t, 0.3, false).q;
    let prev = q(0), worst = 0;
    for (let t = dt; t <= 10; t += dt) { const c = q(t); worst = Math.max(worst, most(prev, c)); prev = c; }
    assert.ok(worst < 0.12, `${kind}: ${worst.toFixed(3)} rad in a frame`);
  }
});

test('the walk repeats with the step, so the feet do not slide: motionAt(\'walk\', p) equals motionAt(\'walk\', p + 1)', () => {
  for (const p of [0, 0.13, 0.5, 0.77]) {
    const a = motionAt('walk', p, 0.4), b = motionAt('walk', p + 1, 0.4);
    assert.ok(most(a, b) < 1e-9 && Math.abs(a.hip - b.hip) < 1e-9, `at ${p}`);
  }
});

// Steps one person from `from` to `to` at 60 a second; returns each frame's result after the change, which comes at time 1.
const run = (from, to, { reduce = false, seed = 0.2, until = 2 } = {}) => {
  let state = null; const out = [];
  for (let now = 0; now < until; now += dt) {
    const want = now < 1 ? from : to, r = motionStep(state, want, now, seed, reduce);
    state = r.state; if (now >= 1) out.push({ now, ...r });
  }
  return out;
};
const target = (want, now, seed, reduce) => motionStep(null, want, now, seed, reduce).q;

test('a change of posture blends over MOTION.BLEND, not one frame', () => {
  const stand = { name: 'stand', face: 1, view: 'side' }, sit = { name: 'sit', face: 1, view: 'side' };
  const out = run(stand, sit);
  for (let i = 1; i < out.length; i++) assert.ok(Math.abs(out[i].q.hip - out[i - 1].q.hip) < 1.5, `the hip moves ${Math.abs(out[i].q.hip - out[i - 1].q.hip).toFixed(2)} at ${out[i].now.toFixed(3)}`);
  const first = out.find(r => Math.abs(r.q.hip - target(sit, r.now, 0.2).hip) < 1e-6);
  assert.ok(first, 'it reaches the sit');
  assert.ok(Math.abs(first.now - out[0].now - MOTION.BLEND) < 0.05, `it takes ${(first.now - out[0].now).toFixed(3)} s, against ${MOTION.BLEND}`);
});

test('under reduced motion a change of posture cuts, and the idle layer adds nothing', () => {
  const stand = { name: 'stand', face: 1, view: 'side' }, sit = { name: 'sit', face: 1, view: 'side' };
  const out = run(stand, sit, { reduce: true });
  assert.deepEqual(out[0].q, target(sit, out[0].now, 0.2, true), 'the first frame after the change is the sit');
  const q = motionAt('stand', 3, 0.2);
  for (const t of [0, 2.5, 7, 40]) assert.deepEqual(motionIdle(q, 'stand', t, 0.2, true), q, `at ${t}`);
});

test('a turn holds side-on, then flips', () => {
  const right = { name: 'walk', face: 1, view: 'side', phase: 0 }, left = { name: 'walk', face: -1, view: 'side', phase: 0 };
  const out = run(right, left);
  for (const r of out) {
    const held = r.now - out[0].now < MOTION.TURN_HOLD - 1e-9;
    assert.equal(r.view, 'side', `side-on at ${r.now.toFixed(3)}`);
    assert.equal(r.face, held ? 1 : -1, `facing at ${(r.now - out[0].now).toFixed(3)} s after the turn`);
  }
  // standing side-on, then facing you: side-on through the hold, then the front
  const side = { name: 'stand', face: 1, view: 'side' }, front = { name: 'stand', face: 1, view: 'front' };
  const turn = run(side, front);
  for (const r of turn) assert.equal(r.view, r.now - turn[0].now < MOTION.TURN_HOLD - 1e-9 ? 'side' : 'front', `at ${(r.now - turn[0].now).toFixed(3)}`);
});

test('a gap in the clock resets the state: a step after now + 5 plays no blend', () => {
  const stand = { name: 'stand', face: 1, view: 'side' }, sit = { name: 'sit', face: 1, view: 'side' };
  const a = motionStep(null, stand, 0, 0.2, false), b = motionStep(a.state, sit, 5, 0.2, false);
  assert.deepEqual(b.q, target(sit, 5, 0.2));
  const c = motionStep(a.state, { ...stand, face: -1 }, 5, 0.2, false);
  assert.equal(c.face, -1, 'no turn is held over a gap');
});

test('two people idle differently: motionIdle with seeds 0.1 and 0.6 differs at the same t', () => {
  const q = motionAt('stand', 0, 0);
  assert.notDeepEqual(motionIdle(q, 'stand', 3, 0.1, false), motionIdle(q, 'stand', 3, 0.6, false));
});

test('the idle layer is bounded: over 120 s, squash within 0.98 to 1.02, head within 0.25 of the key\'s, arms within 0.2', () => {
  for (const name of ['stand', 'sit', 'work', 'work-sit']) for (const seed of [0, 0.37, 0.81]) {
    const q = motionAt(name, 0, seed);
    for (let t = 0; t < 120; t += 0.05) {
      const i = motionIdle(q, name, t, seed, false);
      assert.ok(i.squash >= 0.98 && i.squash <= 1.02, `${name} squash ${i.squash} at ${t}`);
      assert.ok(Math.abs(i.head - q.head) <= 0.25, `${name} head at ${t}`);
      i.arms.forEach((a, k) => assert.ok(Math.abs(a - q.arms[k]) <= 0.2, `${name} arm ${k} at ${t}`));
    }
  }
});

test('postures without keys draw as now: motionAt returns null for couch, bunk, strap, tether and cat-walk', () => {
  for (const name of ['couch', 'bunk', 'strap', 'tether', 'cat-walk']) {
    assert.equal(motionAt(name, 1, 0.5), null, name);
    assert.equal(motionStep(null, { name, face: 1, view: 'side', frame: 0 }, 1, 0.5, false).q, null, name);
  }
  assert.equal(motionViewAt('couch', 1, 0.5), null);
  for (const name of ['stand', 'sit', 'work']) assert.ok(motionViewAt(name, 1, 0.5), name);
});

test('drawPerson draws from pose.q when given, and as before without it', () => {
  const calls = [], ctx = new Proxy({ getTransform: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }) }, {
    get: (o, k) => (k in o ? o[k] : (...a) => calls.push([k, ...a.map(v => (typeof v === 'number' ? +v.toFixed(6) : v))])),
    set: (o, k, v) => { calls.push(['=', k, v]); return true; },
  });
  const look = { color: '#4a7ab0', skin: '#c9a98a', hair: '#2a2018', cut: 0, v: 0 };
  for (const name of ['stand', 'walk', 'sit', 'work']) for (const frame of [0, 1]) {
    const pose = { name, face: 1, view: 'side', frame };
    calls.length = 0; drawPerson(ctx, pose, 10, 20, look); const before = JSON.stringify(calls);
    calls.length = 0; drawPerson(ctx, { ...pose, q: figPose(name, frame, POSTURES[name].frames) }, 10, 20, look);
    assert.equal(JSON.stringify(calls), before, `${name} ${frame}`);
    calls.length = 0; drawPerson(ctx, { ...pose, q: motionAt('sit', 0.5, 0) }, 10, 20, look);
    assert.notEqual(JSON.stringify(calls), before, `${name} ${frame}: drawn from q`);
  }
  // facing you: pose.va in place of the posture's arms
  const front = { name: 'stand', face: 1, view: 'front', frame: 0 };
  calls.length = 0; drawPerson(ctx, front, 10, 20, look); const before = JSON.stringify(calls);
  calls.length = 0; drawPerson(ctx, { ...front, va: motionViewAt('stand', 0, 0) }, 10, 20, look);
  assert.equal(JSON.stringify(calls), before, 'the neutral key draws as before');
  calls.length = 0; drawPerson(ctx, { ...front, va: motionViewAt('sit', 0, 0) }, 10, 20, look);
  assert.notEqual(JSON.stringify(calls), before, 'drawn from va');
});

test('facing you, the weight shifts from foot to foot: the stand\'s keys sway the hips each way, and a sway moves the body but not the feet', () => {
  const sways = MOTION_KEYS.stand.keys.map(k => k.sway || 0);
  assert.ok(Math.min(...sways) < -1 && Math.max(...sways) > 1, `the keys sway each way: ${sways}`);
  const segs = [], ctx = new Proxy({}, { get: (o, k) => (k === 'getTransform' ? () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }) : k === 'moveTo' || k === 'lineTo' ? (x, y) => segs.push([+x.toFixed(3), +y.toFixed(3)]) : () => {}), set: () => true });
  const look = { color: '#4a7ab0', skin: '#c9a98a', hair: '#2a2018', cut: 0, v: 0 }, front = { name: 'stand', face: 1, view: 'front', frame: 0 };
  const draw = pose => { segs.length = 0; const r = drawPerson(ctx, pose, 0, 0, look); return { segs: [...segs], r }; };
  const still = draw(front), zero = draw({ ...front, q: { ...motionAt('stand', 0, 0), sway: 0 } }), moved = draw({ ...front, q: { ...motionAt('stand', 0, 0), sway: 2 } });
  assert.deepEqual(zero.segs, still.segs, 'no sway draws as before');
  assert.ok(moved.r.x > still.r.x + 1 && moved.r.head.x > still.r.head.x + 1, 'the body moves over');
  assert.deepEqual(moved.r.foot, still.r.foot, 'the feet stay where they are');
});

test('motionApply drops a person\'s state after MOTION.GAP without them, and the map does not grow past the people drawn', () => {
  const { motionApply, MOTION_STATE } = F, stand = { name: 'stand', face: 1, view: 'side', frame: 0, x: 3, deck: 1 };
  MOTION_STATE.clear();
  for (let now = 0; now < 1; now += dt) for (const id of ['a', 'b', 'c']) motionApply(id, stand, now, 0.3, false);
  assert.equal(MOTION_STATE.size, 3);
  for (let now = 1; now < 1 + MOTION.GAP + 0.2; now += dt) motionApply('a', stand, now, 0.3, false);
  assert.deepEqual([...MOTION_STATE.keys()], ['a'], 'b and c, gone a while, are dropped');
  const p = motionApply('a', stand, 3, 0.3, false);
  assert.ok(p.q && p.x === 3 && p.deck === 1, 'the pose keeps where they stand, with the angles to draw');
  assert.deepEqual(p.q, F.motionRound(p.q), 'the angles drawn are the rounded ones the figure cache keys on');
  const cat = { name: 'cat-walk', face: 1, view: 'side', frame: 2 };
  assert.equal(motionApply('cat', cat, 3, 0.3, false), cat, 'an unkeyed posture is drawn as it was');
  assert.ok(!MOTION_STATE.has('cat'));
});

test('climbing seen from behind keeps its arms and legs in step: the back view draws from its frame, not from a phase of its own (#1444 review)', () => {
  const p = F.motionApply('climber', { name: 'climb', view: 'back', face: 1, frame: 2, phase: 0.37 }, 1, 0.24, false);
  assert.equal(p.va, undefined, 'no arms of its own');
  assert.equal(p.frame, 2);
});

test('sitting down onto a low seat lowers the drawn hip without a jump (#1444 review)', () => {
  const { figJoints } = F, stand = { name: 'stand', face: 1, view: 'side' };
  for (const seat of [undefined, 10]) {
    const out = run(stand, { name: 'sit', face: 1, view: 'side', seat });
    let worst = 0;
    for (let i = 1; i < out.length; i++) worst = Math.max(worst, Math.abs(figJoints(out[i].q).hip[1] - figJoints(out[i - 1].q).hip[1]));
    assert.ok(worst < 1.5, `seat ${seat}: the hip drops ${worst.toFixed(2)} in a frame`);
  }
});

test('facing you, the idle layer shows: the glance turns the head and the fidget moves a hand, and under reduced motion neither (#1444 review)', () => {
  const front = { name: 'stand', face: 1, view: 'front' };
  let state = null, heads = new Set(), arms = new Set();
  for (let now = 0; now < 30; now += 0.05) { const r = motionStep(state, front, now, 0.4, false); state = r.state; heads.add((r.q.vglance || 0).toFixed(3)); arms.add((r.va[0][1] - motionViewAt('stand', now, 0.4)[0][1]).toFixed(3)); }
  assert.ok(heads.size > 3, 'the head glances'); assert.ok(arms.size > 3, 'a hand fidgets');
  const still = motionStep(null, front, 12, 0.4, true);
  assert.ok(!still.q.vglance, 'no glance under reduced motion');
  assert.deepEqual(still.va, motionViewAt('stand', 0, 0.4), 'the arms as their key under reduced motion');
  const segs = [], ctx = new Proxy({}, { get: (o, k) => (k === 'getTransform' ? () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }) : () => {}), set: () => true });
  const look = { color: '#4a7ab0', skin: '#c9a98a', hair: '#2a2018', cut: 0, v: 0 }, pose = { ...front, frame: 0, q: { ...motionAt('stand', 0, 0), sway: 0 } };
  const a = drawPerson(ctx, pose, 0, 0, look), b = drawPerson(ctx, { ...pose, q: { ...pose.q, vglance: 0.2 } }, 0, 0, look);
  assert.ok(b.head.x !== a.head.x, 'the glance moves the head');
});

test('facing you, an arm\'s side and length come through the rounding whole; only its two angles are rounded (#1453)', () => {
  for (const name of ['sit', 'work']) {
    const pose = F.motionApply(`va:${name}`, { name, view: 'front', face: 1, frame: 0 }, 50, 0.3, false), raw = motionViewAt(name, 50, 0.3);
    assert.ok(pose.va, `${name}: front arms`);
    pose.va.forEach((arm, i) => { assert.equal(arm[0], raw[i][0], `${name} arm ${i}: side`); assert.equal(arm[3], raw[i][3], `${name} arm ${i}: length`); });
  }
});

test('a floating figure casts no shadow on the deck, facing you or side-on, as the shadow-only pass has it (#1456)', () => {
  const shadows = (view, floating) => { const fills = []; let style = null; const ctx = new Proxy({ getTransform: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }) }, {
    get: (o, k) => (k in o ? o[k] : k === 'fill' ? () => fills.push(style) : () => {}), set: (o, k, v) => { if (k === 'fillStyle') style = v; return true; } });
    drawPerson(ctx, { name: 'stand', view, face: 1, frame: 0 }, 0, 0, { color: '#4a7ab0', floating }); return fills.filter(f => /^rgba\(0,0,0,0\.3/.test(f)).length; };
  for (const view of ['front', 'back', 'side']) { assert.ok(shadows(view, 0) > 0, `${view}: a shadow standing`); assert.equal(shadows(view, 1), 0, `${view}: none floating`); }
});
