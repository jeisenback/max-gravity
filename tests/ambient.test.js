'use strict';

// Small things move (#1446, look.md rule 13): the shared pieces (rooms.js roomPhase, roomBlink, roomDrip, roomCable, roomFan), every burn room
// and every port room moving on its own clock, and still on a held one. In plain Node.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./nodecontext');

const FILES = ['js/data.js', 'js/util.js', 'js/figures.js', 'js/layouts.js', 'js/camera.js', 'js/rooms.js', 'js/shiplife.js', 'js/burnspeed.js'];
const NAMES = ['roomPhase', 'roomBlink', 'roomDrip', 'roomCable', 'roomFan', 'drawRoom', 'ROOM_DRAW', 'roomAir'];
const api = load(FILES, { G: {}, Mods: { filter: (n, v) => v, emit() {}, register() {} } }, NAMES);
const { roomPhase, roomBlink, roomDrip, roomCable, drawRoom, ROOM_DRAW, roomAir } = api;

// A canvas that records its calls (as tests/livingship.test.js's recorder).
const recorder = () => { const calls = []; const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : String(k).startsWith('create') ? () => ({ addColorStop() {} }) : String(k) === 'measureText' ? () => ({ width: 10 }) : String(k) === 'getTransform' ? () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0, inverse() { return this; }, multiply() { return this; } }) : (...a) => calls.push([k, ...a])), set: (t, k, v) => { t[k] = v; if (k === 'fillStyle' || k === 'strokeStyle') calls.push([k, v]); return true; } }); return { ctx, calls }; };
const fills = calls => calls.filter(c => c[0] === 'fillStyle').map(c => c[1]);

test('roomPhase stays in [0, 1) for negative and large times', () => {
  for (const t of [-1000.3, -1, 0, 0.5, 3, 1e6 + 0.7]) for (const seed of [0, 1, 7.5]) {
    const p = roomPhase(t, seed, 2.5);
    assert.ok(p >= 0 && p < 1, `${t}, ${seed}: ${p}`);
  }
});

test('roomBlink holds each state at least half a second (no light changes more than twice a second)', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const seen = [];
    for (let i = 0; i < 20 * 60; i++) { const { ctx, calls } = recorder(); roomBlink(ctx, 0, 0, 1, '#ff0000', i / 60, seed); seen.push(fills(calls)[0]); }
    let run = 1; const runs = [];
    for (let i = 1; i < seen.length; i++) { if (seen[i] === seen[i - 1]) run++; else { runs.push(run); run = 1; } }
    assert.ok(runs.length >= 4, `seed ${seed} blinks`);
    assert.ok(runs.slice(1).every(n => n >= 30), `seed ${seed}: runs ${runs.slice(1, 10)}`);  // the first run is cut by the window
  }
});

test('roomBlink with different seeds is not in step', () => {
  let differ = 0;
  for (let i = 0; i < 20 * 60; i++) {
    const a = recorder(), b = recorder();
    roomBlink(a.ctx, 0, 0, 1, '#ff0000', i / 60, 1); roomBlink(b.ctx, 0, 0, 1, '#ff0000', i / 60, 2);
    if (fills(a.calls)[0] !== fills(b.calls)[0]) differ++;
  }
  assert.ok(differ > 0.2 * 20 * 60, `${differ} samples differ`);
});

test('roomDrip swells at the tap, then falls to y + fall and no further', () => {
  const ys = [];
  for (let i = 0; i < 6 * 60; i++) { const { ctx, calls } = recorder(); roomDrip(ctx, 10, 50, 8, i / 60, 3); ys.push(calls.find(c => c[0] === 'arc')[2]); }
  assert.ok(Math.min(...ys) >= 50, 'never above the tap');
  assert.ok(Math.max(...ys) <= 58 + 1e-9, 'never past the basin');
  assert.ok(Math.max(...ys) > 56, 'it falls');
  assert.ok(ys.filter(y => y < 51).length > ys.length * 0.6, 'most of the time it is swelling at the tap');
});

test('roomCable sways, by no more than 3 units', () => {
  const at = t => { const { ctx, calls } = recorder(); roomCable(ctx, 0, 0, 60, 0, 6, t, 4); return calls.find(c => c[0] === 'quadraticCurveTo')[1]; };
  const xs = Array.from({ length: 200 }, (_, i) => at(i / 10));
  assert.notEqual(at(0), at(2));
  assert.ok(xs.every(x => Math.abs(x - 30) <= 3 + 1e-9), 'within 3 of the middle');
});

const CRUISE = { burn: 0, cruise: 1, flip: 0 };
const RR = { x0: 0, x1: 720, top: 0, floor: 100 };
const RS = o => ({ w: CRUISE, time: 3, zoom: 1.45, spin: 0, still: false, berths: 6, cargo: 0.5, fuel: 0.5, burning: false, night: 0, asleep: 0, ...o });
const roomCalls = (id, o) => { const { ctx, calls } = recorder(); drawRoom(ctx, id, RR, RS(o)); return JSON.stringify(calls); };
// The room without its air (#1449): roomAir is drawRoom's last pass, so its calls are the end of drawRoom's; its motes drift on their own.
const roomCallsNoAir = (id, o) => { const a = recorder(), b = recorder(); drawRoom(a.ctx, id, RR, RS(o)); roomAir(b.ctx, id, RR, RS(o)); assert.equal(JSON.stringify(a.calls.slice(a.calls.length - b.calls.length)), JSON.stringify(b.calls)); return JSON.stringify(a.calls.slice(0, a.calls.length - b.calls.length)); };

test("life support's fan blades are drawn as before (roomFan)", () => {
  const { ctx, calls } = recorder(); drawRoom(ctx, 'lifesupport', RR, RS({ time: 1.3 }));
  const lines = calls.filter(c => c[0] === 'lineTo');
  for (const [k, cx] of [[0, 407], [1, 477]]) for (let b = 0; b < 3; b++) {
    const a = 1.3 * (7 + k) + k + b * 2.094, x = cx + Math.cos(a) * 9.5, y = 75 + Math.sin(a) * 9.5;
    assert.ok(lines.some(l => Math.abs(l[1] - x) < 1e-6 && Math.abs(l[2] - y) < 1e-6), `fan ${k}, blade ${b}`);
  }
});

test('every burn room moves: drawn at two times, its calls differ', () => {
  for (const id of Object.keys(ROOM_DRAW)) assert.notEqual(roomCallsNoAir(id, { time: 0.7 }), roomCallsNoAir(id, { time: 2.9 }), `${id}, its own drawing without its air's motes (#1449)`);
});

test('a burn room holds still on a held clock (reduced motion)', () => {
  for (const id of Object.keys(ROOM_DRAW)) assert.equal(roomCalls(id, { time: 0.7, still: true }), roomCalls(id, { time: 2.9, still: true }), id);
});

test("the airlock's standby light is off while the lock is lit (nothing else in it moves)", () => {
  const lit = { open: true, lit: true }, times = [0, 0.4, 0.9, 1.5, 2.2, 3.1];
  assert.equal(new Set(times.map(time => roomCallsNoAir('airlock', { time, lock: lit }))).size, 1, 'lit: the same at every time, but for its air\'s motes');
  assert.ok(new Set(times.map(time => roomCalls('airlock', { time }))).size > 1, 'idle: it blinks');
});

// The ports (portview.js PORT_LIVE): every room but the pad outside has something moving, on its own clock.
const portSettings = { reduceMotion: false }, port = load([...FILES, 'js/portview.js'], { G: {}, Settings: portSettings, Mods: { filter: (n, v) => v, emit() {}, register() {} } }, ['PORT_LAYOUTS', 'PORT_ROOMS', 'PORT_LIVE', 'PORT_AIR', 'AIR_UP', 'portClock']);
const portRooms = () => {  // the first room of each kind, as drawPortView boxes it
  const out = new Map();
  for (const lay of Object.values(port.PORT_LAYOUTS)) for (const rm of lay.rooms) {
    if (out.has(rm.kind)) continue;
    const F = lay.levels[rm.level];
    out.set(rm.kind, { r: { x0: rm.x0, x1: rm.x1, top: lay.levels[rm.to !== undefined ? rm.to : rm.level] - 100, floor: F, levels: lay.levels, well: lay.well, bays: rm.bays }, F, keys: lay.folk.map(f => f.key) });
  }
  return out;
};
const liveCalls = (kind, { r, F }, time, open) => { const { ctx, calls } = recorder(); if (port.PORT_LIVE[kind]) port.PORT_LIVE[kind](ctx, r, F, time, open); if (port.PORT_AIR[kind]) port.PORT_AIR[kind](ctx, r, F, time, 1); return JSON.stringify(calls); };  // with its air (#1449): the co-op's pot steams
const TIMES = Array.from({ length: 25 }, (_, i) => i / 2);

test('every port room but the pad outside has something moving', () => {
  const rooms = portRooms();
  for (const kind of Object.keys(port.PORT_ROOMS)) {
    if (kind === 'pad') continue;
    assert.ok(port.PORT_LIVE[kind] || port.PORT_AIR[kind], `${kind} has its live drawing or its air`);
    const q = rooms.get(kind), open = Object.fromEntries(q.keys.map(k => [k, true]));
    assert.ok(new Set(TIMES.map(t => liveCalls(kind, q, t, open))).size > 1, `${kind} moves`);
  }
});

test('the stalls move at night with every stall shut (the cable over them)', () => {
  const q = portRooms().get('stalls'), shut = Object.fromEntries(q.keys.map(k => [k, false]));
  assert.ok(new Set(TIMES.map(t => liveCalls('stalls', q, t, shut))).size > 1);
});

test("a shut bay's fittings hold still: the market's repair bay shut has no soldering lamp", () => {
  const q = portRooms().get('market'), lamp = /rgba\(255,220,160/;
  assert.ok(TIMES.some(t => lamp.test(liveCalls('market', q, t, { repairer: true }))), 'open: it flickers');
  assert.ok(TIMES.every(t => !lamp.test(liveCalls('market', q, t, { repairer: false }))), 'shut: none');
});

test("a port's lights change no more than twice a second: the old docks' stutter", () => {
  const q = portRooms().get('shutdocks'), seen = [];
  for (let i = 0; i < 14 * 60; i++) { const { ctx, calls } = recorder(); port.PORT_LIVE.shutdocks(ctx, q.r, q.F, i / 60, {}); seen.push(fills(calls).join()); }
  let run = 1; const runs = [];
  for (let i = 1; i < seen.length; i++) { if (seen[i] === seen[i - 1]) run++; else { runs.push(run); run = 1; } }
  assert.ok(runs.length >= 4, 'it stutters');
  assert.ok(runs.slice(1).every(n => n >= 30), `runs ${runs.slice(1)}`);
});

test("every port's moving things stay inside their room, in every port", () => {
  const xs = c => (c[0] === 'moveTo' || c[0] === 'lineTo' ? [c[1]] : c[0] === 'quadraticCurveTo' ? [c[3]] : c[0] === 'arc' ? [c[1]] : []);
  for (const lay of Object.values(port.PORT_LAYOUTS)) for (const rm of lay.rooms) {
    if (!port.PORT_LIVE[rm.kind] || rm.kind === 'market') continue;  // the market's floor port is drawn under its floor, clipped
    const F = lay.levels[rm.level], r = { x0: rm.x0, x1: rm.x1, top: lay.levels[rm.to !== undefined ? rm.to : rm.level] - 100, floor: F, levels: lay.levels, well: lay.well, bays: rm.bays };
    const open = Object.fromEntries(lay.folk.map(f => [f.key, true]));
    for (const t of [0, 1.1, 2.6]) { const { ctx, calls } = recorder(); port.PORT_LIVE[rm.kind](ctx, r, F, t, open); for (const x of calls.flatMap(xs)) assert.ok(x >= rm.x0 && x <= rm.x1, `${lay.place} ${rm.id} (${rm.kind}): ${x} outside ${rm.x0} to ${rm.x1}`); }
  }
});

test('every port room draws the same at two times on the held clock, in every port at every pan (#1458)', () => {
  portSettings.reduceMotion = true;
  try {
    for (const lay of Object.values(port.PORT_LAYOUTS)) for (const rm of lay.rooms) {
      if (!port.PORT_LIVE[rm.kind] && !port.PORT_AIR[rm.kind]) continue;
      const F = lay.levels[rm.level], q = { r: { x0: rm.x0, x1: rm.x1, top: lay.levels[rm.to !== undefined ? rm.to : rm.level] - 100, floor: F, levels: lay.levels, well: lay.well, bays: rm.bays }, F }, open = Object.fromEntries(lay.folk.map(f => [f.key, true]));
      assert.equal(liveCalls(rm.kind, q, port.portClock(700), open), liveCalls(rm.kind, q, port.portClock(5300), open), `${lay.place} ${rm.id}`);
    }
  } finally { portSettings.reduceMotion = false; }
  assert.notEqual(port.portClock(700), port.portClock(5300), 'and the clock runs without it');
});

test("Kaur's live price line is drawn on the wall, as its still board is (#1458)", () => {
  const q = portRooms().get('kaur'), still = recorder(), live = recorder();
  port.PORT_ROOMS.kaur(still.ctx, q.r, q.F, 0, {}); port.PORT_LIVE.kaur(live.ctx, q.r, q.F, 0, {});
  const plate = fills(live.calls)[0];
  assert.ok(fills(still.calls).includes(plate), `its plate in the still board's tone: ${plate}`);
});

test("the old docks' light, off, is under the room's dark as the rest of the room is (#1458)", () => {
  const q = portRooms().get('shutdocks'), still = recorder(); port.PORT_ROOMS.shutdocks(still.ctx, q.r, q.F, 0, {});
  const dark = fills(still.calls).pop(), offs = TIMES.map(t => { const { ctx, calls } = recorder(); port.PORT_LIVE.shutdocks(ctx, q.r, q.F, t, {}); return fills(calls); }).filter(f => !f.some(c => /232,200,120/.test(c)));
  assert.ok(offs.length, 'it is off at some time');
  for (const f of offs) assert.equal(f[f.length - 1], dark, 'the room\'s dark over it');
});

test("the airlock's standby light sits on the newer unit's face (#1458)", () => {
  const { ctx, calls } = recorder(); drawRoom(ctx, 'airlock', RR, RS({ time: 0, still: true }));
  const arcs = calls.filter(c => c[0] === 'arc'), gauges = arcs.filter(c => Math.abs(c[3] - 1.4) < 1e-9).slice(0, 2), x = (gauges[0][1] + gauges[1][1]) / 2, y = gauges[0][2] + 6;
  assert.ok(Math.abs(gauges[1][1] - gauges[0][1] - 8.6) < 1e-9, 'the panel found by its two gauges');
  const dots = t => { const r = recorder(); drawRoom(r.ctx, 'airlock', RR, RS({ time: t })); const m = new Map(); r.calls.forEach((c, k) => { if (c[0] === 'arc' && c[3] === 0.8) m.set(`${c[1]},${c[2]}`, r.calls.slice(0, k).reverse().find(d => d[0] === 'fillStyle')[1]); }); return m; };
  const a = dots(0), b = TIMES.map(dots).find(m => [...a].some(([k, f]) => m.has(k) && m.get(k) !== f)), key = b && [...a.keys()].find(k => b.has(k) && b.get(k) !== a.get(k)), light = key && ['arc', ...key.split(',').map(Number), 0.8];
  assert.ok(light, 'the standby light drawn');
  const [, lx, ly, r] = light;
  assert.ok(lx - r >= x - 9 && lx + r <= x + 9 && ly - r >= y - 12 && ly + r <= y, `at ${lx - x}, ${ly - y} off the panel's centre, within the unit (-9 to 9, -12 to 0)`);
  for (const [gx, gy] of gauges.map(c => [c[1], c[2]])) assert.ok(Math.hypot(lx - gx, ly - gy) >= 2.8 + 1.6 + r, 'clear of each gauge\'s bezel');
});
