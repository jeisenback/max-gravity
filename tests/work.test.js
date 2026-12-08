'use strict';

// People doing their jobs visibly (#1451, docs/superpowers/specs/2026-12-08-people-at-work-design.md, look.md rule 18): five kinds of work,
// each with its own loop of key poses, a tool in the hand and one thing at the post that changes in step with the loop.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./nodecontext');

const F = load(['js/util.js', 'js/figures.js'], { Mods: { register() {} } }, ['WORK', 'workBeat', 'motionStep', 'MOTION_KEYS', 'drawPerson', 'motionApply', 'workPose']);
const { WORK, workBeat, motionStep, drawPerson } = F;
// A canvas that records what is drawn: each fill with the fill style it used.
const recorder = () => { const fills = []; let style = null; const ctx = new Proxy({ getTransform: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }) }, {
  get: (o, k) => (k in o ? o[k] : k === 'fill' || k === 'fillRect' ? (...a) => fills.push([style, ...a]) : () => {}),
  set: (o, k, v) => { if (k === 'fillStyle') style = v; return true; } }); return { ctx, fills, n: col => fills.filter(f => f[0] === col).length }; };
const LOOK = { color: '#4a7ab0', skin: '#c9a98a', hair: '#2a2018', cut: 0, v: 0 };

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
  { G: {}, Mods: { filter: (n, v) => v, emit() {}, register() {} } }, ['WORK_OF', 'WORK_FACE', 'workOf', 'workProp', 'workAt', 'WORK_REACH', 'posture', 'roomAt']);

test('every role at a post has a kind of work, and what someone is doing can set it', () => {
  for (const [role, kind] of Object.entries(S.WORK_OF)) assert.ok(KINDS.includes(kind), `${role}: ${kind}`);
  for (const role of ['pilot', 'slicer', 'xo', 'captain', 'gunner', 'medic']) assert.equal(S.workOf({ role, at: 'post' }), 'console', role);
  assert.equal(S.workOf({ role: 'engineer', at: 'post' }), 'panel'); assert.equal(S.workOf({ role: 'cook', at: 'stove' }), 'stove');
  for (const role of ['quartermaster', 'icehand']) assert.equal(S.workOf({ role, at: 'post' }), 'stock', role);
  assert.equal(S.workOf({ role: 'passenger', at: 'post' }), null, 'a passenger has no work');
  assert.equal(S.workOf({ role: 'gunner', at: 'aid' }), 'care', 'first aid is care'); assert.equal(S.workOf({ role: 'gunner', at: 'repair' }), 'panel', 'a repair is panel work');
  for (const f of Object.values(S.WORK_FACE)) assert.ok(f === 1 || f === -1);
});

test('the tool is in the hand, and takes the place of anything carried', () => {
  const draw = (work, beat, look = LOOK) => { const r = recorder(); drawPerson(r.ctx, { name: 'work', view: 'side', face: 1, frame: 0, ...(work ? { work, beat } : {}) }, 0, 0, look); return r; };
  assert.ok(draw('panel', 0).n('#d8762a') > 0, 'the driver\'s handle'); assert.equal(draw(null, 0).n('#d8762a'), 0, 'no driver without the work');
  assert.ok(draw('stove', 0).n('#9aa2ab') > 0, 'the ladle'); assert.ok(draw('care', 0).n('#e8ecef') > 0, 'the scanner');
  assert.equal(draw('stock', 0, { ...LOOK, carry: 'slate' }).n('#2e3640'), 1, 'one slate, not the carried one as well');
});

test('the slate\'s list is ticked from the key after the tap', () => {
  const ticks = beat => { const r = recorder(); drawPerson(r.ctx, { name: 'work', view: 'side', face: 1, frame: 0, work: 'stock', lit: beat === WORK.stock.change[0] }, 0, 0, LOOK); return r.n('#3f8a5a'); };
  assert.equal(ticks(WORK.stock.change[0]), ticks(0) + 1);
});

test('the post changes on the work\'s change keys', () => {
  const at = { x: 0, y: 0, face: 1 }, prop = (kind, beat, time = 0) => { const r = recorder(); S.workProp(r.ctx, kind, at, beat, time); return r; };
  const off = k => [...WORK[k].keys.keys()].find(i => !WORK[k].change.includes(i));
  // the panel's lamp: green while the work holds, amber (on or dim) while they work it
  assert.ok(prop('panel', WORK.panel.change[0]).n('#6ee08a') > 0); assert.equal(prop('panel', off('panel')).n('#6ee08a'), 0);
  for (const k of ['console', 'stove', 'care']) assert.notDeepEqual(prop(k, WORK[k].change[0]).fills, prop(k, off(k)).fills, `${k} changes`);
  assert.equal(prop('stock', 0).fills.length, 0, 'the stock\'s change is on the slate');
  // nothing faster than twice a second: across 0.49 s the panel's blinking lamp is the same at most once changed
  const lamp = t => JSON.stringify(prop('panel', off('panel'), t).fills.filter(f => f[0] === '#ffb040' || f[0] === '#7a5020').map(f => f[0]));
  let flips = 0; for (let t = 0.01; t < 0.5; t += 0.02) if (lamp(t) !== lamp(t + 0.02)) flips++;
  assert.ok(flips <= 1, `${flips} changes in half a second`);
});

test('the post\'s thing is in front of the worker, the way they face', () => {
  for (const k of ['console', 'panel', 'stove', 'care']) {
    assert.equal(S.workAt(k, 100, 50, 1).x, 100 + S.WORK_REACH[k][0], k); assert.equal(S.workAt(k, 100, 50, -1).x, 100 - S.WORK_REACH[k][0], k);
    assert.equal(S.workAt(k, 100, 50, 1).y, 50 + S.WORK_REACH[k][1], k);
  }
  assert.deepEqual({ ...S.workAt('stock', 100, 50, -1) }, { x: 100, y: 50, face: -1 }, 'the stock\'s post is the slate in the hand, at their feet if asked');
});

const P = load(['js/util.js', 'js/portview.js'], { Mods: { register() {} }, HULL: { plate: 12 } }, ['PORT_LAYOUTS', 'portCast']);

test('every one of the ports\' own people at work has a work of the five, side-on to it if they stand, and the cast carries it', () => {
  for (const [place, lay] of Object.entries(P.PORT_LAYOUTS)) for (const f of lay.folk.filter(f => f.name === 'work' || f.name === 'work-sit')) {
    assert.ok(Object.keys(WORK).includes(f.work), `${place} ${f.key}: ${f.work}`);
    assert.equal(f.view, 'side', `${place} ${f.key} side-on`);
  }
  const at = P.portCast(P.PORT_LAYOUTS.Earth, 14, [], [], 1).find(c => c.who === 'ngozi');
  assert.equal(at.work, 'stove', 'Ngozi at her stove');
});

test('at the Ring at two in the afternoon Ngozi ladles at her stove, the pot before her, and a worker turned the other way has it on that side', async () => {
  const { open, closeBrowser } = require('./helpers');
  const { ev, done } = await open({ scope: 'earth-hired' });
  try {
    const r = await ev(() => {
      const layout = PORT_LAYOUTS.Earth, cast = portCast(layout, 14, [], [], G.state.day), tools = [], props = [], at = [], realTool = window.workTool, realProp = window.workProp, realPerson = window.drawPerson;
      const draw = list => { const c = document.createElement('canvas'); c.width = 1280; c.height = 800; tools.length = props.length = at.length = 0; figSprites = null;
        window.drawPerson = (g, pose, x, ...a) => { if (pose.work) at.push(x); return realPerson(g, pose, x, ...a); };
        window.workTool = (g, kind, ...a) => { tools.push(kind); return realTool(g, kind, ...a); };
        window.workProp = (g, kind, at, ...a) => { props.push({ kind, x: at.x }); return realProp(g, kind, at, ...a); };
        try { drawPortView(c.getContext('2d'), 1280, 800, layout, 1000, 14, list, () => ({ color: '#5a6a5a' }), portCamera(layout, 1280, 800, 0)); } finally { window.workTool = realTool; window.workProp = realProp; window.drawPerson = realPerson; }
        return { tools: [...tools], props: props.map(p => ({ ...p })), x: at[0] };  // x: where she is drawn, in the frame her post is drawn in
      };
      const ngozi = cast.find(c => c.who === 'ngozi'), one = draw([ngozi]), back = draw([{ ...ngozi, who: 'ngozi:turned', face: -1 }]);
      return { one, back, face: ngozi.face };
    });
    assert.ok(r.one.tools.includes('stove'), 'the ladle in her hand');
    const pot = r.one.props.find(p => p.kind === 'stove'); assert.ok(pot, 'the pot'); assert.equal(Math.sign(pot.x - r.one.x), r.face, 'before her');
    const turned = r.back.props.find(p => p.kind === 'stove'); assert.ok(turned && turned.x < r.back.x, 'turned the other way, the pot on that side');
  } finally { await done(); await closeBrowser(); }
});

test('a console hand who stands at their post, off its seats, is not drawn sitting in the air', () => {
  const r = S.roomAt('gunnery'), q = S.posture({ role: 'gunner', block: 'shift', at: 'post', room: 'gunnery', x: r.mid, dk: r.deck, tdk: r.deck, tx: null, seat: null }, 'move', 0, false);
  assert.equal(q.name, 'work', 'standing at the post');
  assert.ok(!q.work || !WORK[q.work].sit, `no seated work standing (${q.work})`);
});

test('a worker\'s cached figures are at most twice the generic work\'s, resting at each key, so a shift in view keeps within the figure cache (figures.js figKept)', () => {
  const count = (who, want) => { const seen = new Set(); for (let i = 0; i < 20 * 30; i++) { const t = 100 + i / 30, pose = F.motionApply(who, want, t, 0.3, false); seen.add(JSON.stringify(want.work ? F.workPose(pose, t, 0.3, false) : pose)); } return seen.size; };
  const generic = count('cache:generic', { name: 'work', view: 'side', face: 1, frame: 0 });
  for (const k of Object.keys(WORK)) { const n = count(`cache:${k}`, { name: WORK[k].sit ? 'work-sit' : 'work', view: 'side', face: 1, frame: 0, work: k }); assert.ok(n <= generic * 2, `${k}: ${n} figures in 20 s against the generic work's ${generic}`); }
});

test('a work the game does not know has no beat, and nothing throws (#1472)', () => {
  assert.equal(workBeat('no such work', 3.2, 0.4, false), 0);
});
