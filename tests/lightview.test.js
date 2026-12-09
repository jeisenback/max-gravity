'use strict';

// Lamps light the room (#1445, look.md rule 12), in the page: people stay brighter than what is behind them, lit or in the dark; the light
// map is kept as images and not made again a frame; the damage flicker leaves people's light alone.

const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const { open, closeBrowser } = require('./helpers');

after(closeBrowser);

const luma = c => 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2];

// A room drawn on its own canvas at twice the world's scale, then a person standing at x in it with the light the room gives them: the mean
// colour of their torso, and of what is behind it with nobody there.
const kit = () => {
  const K = 2, lay = LAYOUTS.freighter, W = lay.width, FW = { x0: (lay.well.x - lay.well.w / 2) * W, x1: (lay.well.x + lay.well.w / 2) * W };
  const S = o => ({ w: o.w || { burn: 0, cruise: 1, flip: 0 }, time: 3, zoom: 1.17, spin: 0, still: true, berths: 12, cargo: 0.5, torpedoes: 2, fuel: 0.5, burning: true,
    night: o.night || 0, alert: o.alert, asleep: 0, well: FW, damage: { marks: new Set(), severe: false }, patient: false, headIn: false });
  window.standIn = (id, f, o = {}) => {
    const r = layoutBox(lay, id), x = r.x0 + (r.x1 - r.x0) * f, s = S(o), c = document.createElement('canvas');
    c.width = Math.round((r.x1 - r.x0) * K); c.height = Math.round((r.floor - r.top) * K);
    const g = c.getContext('2d'); g.setTransform(K, 0, 0, K, -r.x0 * K, -r.top * K); drawRoom(g, id, r, s);
    const mean = (x0, y0, x1, y1) => {
      const d = g.getImageData(Math.round((x0 - r.x0) * K), Math.round((y0 - r.top) * K), Math.round((x1 - x0) * K), Math.round((y1 - y0) * K)).data, out = [0, 0, 0];
      for (let i = 0; i < d.length; i += 4) { out[0] += d[i]; out[1] += d[i + 1]; out[2] += d[i + 2]; }
      return out.map(v => v / (d.length / 4));
    };
    const light = personLight(x, roomLightOf(id, r, s)), box = [x - 2, r.floor - 52, x + 2, r.floor - 40], behind = mean(...box);
    drawPerson(g, { name: 'stand', frame: 0, face: 1, view: 'front' }, x, r.floor, { color: '#4a7090', light });
    return { behind, torso: mean(...box), light };
  };
};

test('a person is brighter than what is behind them, near a lamp and at the far end, by day and at night (#1445)', async () => {
  const { ev, done } = await open({ scope: 'earth-hired' });
  await ev(kit);
  const r = await ev(() => ['galley', 'berths', 'head'].flatMap(id => [0.06, 0.5, 0.94].flatMap(f => [0, 1].map(night => ({ id, f, night, ...standIn(id, f, { night }) })))));
  for (const q of r) assert.ok(luma(q.torso) > luma(q.behind) + 8, `${q.id} at ${q.f}, night ${q.night}: the torso (${q.torso.map(Math.round)}) over what is behind (${q.behind.map(Math.round)})`);
  assert.ok(r.some(q => q.light.warm > 0) && r.some(q => q.light.cast !== 0), 'some of them warmed and casting');
  await done();
});

test('under the fight\'s alarm at full dim a person is still brighter than what is behind them, by day and at night (#1450)', async () => {
  const { ev, done } = await open({ scope: 'earth-hired' });
  await ev(kit);
  const r = await ev(() => ['galley', 'berths', 'head'].flatMap(id => [0.06, 0.5, 0.94].flatMap(f => [0, 1].map(night => ({ id, f, night, ...standIn(id, f, { night, alert: { alarm: 1, dim: 1 } }), plain: standIn(id, f, { night }).behind })))));
  for (const q of r) assert.ok(luma(q.torso) > luma(q.behind) + 8, `${q.id} at ${q.f}, night ${q.night}: the torso (${q.torso.map(Math.round)}) over what is behind (${q.behind.map(Math.round)})`);
  const share = c => c[0] / (c[0] + c[1] + c[2] + 1);
  for (const q of r) assert.ok(share(q.behind) > share(q.plain), `${q.id} at ${q.f}, night ${q.night}: the wall is redder under the alarm`);
  await done();
});

test('in a fight the burn view\'s rooms go red, and only while its page is showing (#1450)', async () => {
  const { ev, done } = await open();
  const r = await ev(() => {
    startGame({ slot: 1, background: 'earth', captain: 'Sam Rowe', mode: 'hired', post: 'gunner', captainKey: 'hester' }); while (G.dialog) finishEvent();
    G.state.story.next = 1e9; G.state.tutorial = null; uatBurn('Earth', 'mars'); G.transit.left = G.transit.total * 0.7; for (let i = 0; i < 30; i++) update(1 / 60);
    const c = document.querySelector('canvas'), g = c.getContext('2d');
    const red = () => { render(); const d = g.getImageData(0, 0, c.width, c.height).data; let R = 0, T = 0; for (let i = 0; i < d.length; i += 16) { R += d[i]; T += d[i] + d[i + 1] + d[i + 2] + 1; } return R / T; };
    const calm = red(), fs = { state: { power: { drive: 2, guns: 2, pdc: 2 } } };
    G.radar = { s: fs, opened: performance.now() / 1000 - 5 };
    G.dialog = { event: { fight: fs } }; const fight = red(), showing = radarShowing();  // its page showing (radarShowing)
    G.dialog = null; const shut = red();
    G.radar = null;
    return { calm, fight, shut, showing };
  });
  assert.equal(r.showing, true);
  assert.ok(r.fight > r.calm + 0.02, `redder in the fight: ${JSON.stringify(r)}`);
  assert.ok(Math.abs(r.shut - r.calm) < 0.005, `not once the page is closed: ${JSON.stringify(r)}`);
  await done();
});

test('the light map is kept as images: a second frame makes none (#1445)', async () => {
  const { ev, done } = await open({ scope: 'earth-hired' });
  const r = await ev(() => {
    startGame({ slot: 1, background: 'earth', captain: 'Sam Rowe', mode: 'hired', post: 'gunner', captainKey: 'hester' }); while (G.dialog) finishEvent();
    const st = G.state; st.tutorial = null; st.story.next = 1e9;
    sail(); while (G.dialog) finishEvent(); tryBurn(); enterTransit(); const t = G.transit; t.times = []; t.event = null; G.dialog = null;
    t.lifeOffered = { before: true, m1: true, m2: true, m3: true, after: true }; t.left = t.total * 0.7;
    render(); const a = [ROOM_LIGHTS.size, ROOM_GRIDS.size]; render(); render();
    return { a, b: [ROOM_LIGHTS.size, ROOM_GRIDS.size] };
  });
  assert.ok(r.a[0] > 0, 'the rooms drew their maps');
  assert.deepEqual(r.b, r.a, 'and the next frames reused them');
  await done();
});

test('every view\'s frame fits in the light cache, so a second frame builds no layer: each port by day and night at its pans, and the burn view (#1456)', async () => {
  const { ev, done } = await open({ scope: 'full' });
  const r = await ev(() => {
    startGame({ slot: 1, background: 'earth', captain: 'Sam Rowe', mode: 'hired', post: 'gunner', captainKey: 'hester' }); while (G.dialog) finishEvent();
    const st = G.state; st.story.next = 1e9; st.tutorial = null; let made = 0; const set = ROOM_LIGHTS.set.bind(ROOM_LIGHTS); ROOM_LIGHTS.set = (k, v) => { made++; return set(k, v); };
    const frames = {}, twice = (name, draw) => { ROOM_LIGHTS.clear(); made = 0; draw(); const a = made; draw(); frames[name] = [a, made - a]; };
    for (const [planet, sys] of [['Earth', 'earth'], ['Ceres Station', 'ceres'], ['Eros Old Town', 'eros']]) {
      st.systemId = sys; st.planet = planet; UI.planet = currentPlanet(); G.mode = 'landed';
      const p = currentPlanet(), layout = portLayout(p, st), now = portViewNow(p, layout), g = document.createElement('canvas').getContext('2d'); g.canvas.width = 1280; g.canvas.height = 800;
      for (const hour of [14, 23]) for (const pan of [0, 0.5, 1].map(f => f * Math.max(0, layout.width - 1280 / 1.4))) twice(`${planet} ${hour}h ${Math.round(pan)}`, () => drawPortView(g, 1280, 800, layout, 1000, hour, now.cast, now.look, portCamera(layout, 1280, 800, pan)));
    }
    st.systemId = 'earth'; st.planet = 'Earth'; UI.planet = currentPlanet(); sail(); while (G.dialog) finishEvent(); tryBurn(); enterTransit(); const t = G.transit; t.times = []; t.event = null; G.dialog = null;
    t.lifeOffered = { before: true, m1: true, m2: true, m3: true, after: true }; t.left = t.total * 0.7;
    twice('burn', render);
    return { frames, max: ROOM_LIGHTS_MAX };
  });
  for (const [k, [a, b]] of Object.entries(r.frames)) {
    assert.ok(a > 0 && a <= r.max, `${k}: a frame builds ${a} layers, within the ${r.max} kept`);
    assert.equal(b, 0, `${k}: and the next frame builds none`);
  }
  await done();
});

test('the light reaches a room\'s edge pixels: copied on whole pixels under an exact clip, an edge pixel is lit as much as it is inside (#1456)', async () => {
  const { ev, done } = await open({ scope: 'earth-hired' });
  const r = await ev(() => {
    const lay = LAYOUTS.freighter, r = layoutBox(lay, 'galley'), out = [];
    for (const K of [1.17, 1.6]) for (const off of [0, 0.3, 0.5, 0.7]) {
      const W = Math.ceil((r.x1 - r.x0) * K) + 8, H = Math.ceil((r.floor - r.top) * K) + 8, c = document.createElement('canvas'); c.width = W; c.height = H;
      const g = c.getContext('2d'); g.fillStyle = '#808080'; g.fillRect(0, 0, W, H);
      g.setTransform(K, 0, 0, K, -r.x0 * K + 4 + off, -r.top * K + 4 + off);
      drawPhaseLight(g, r, { burn: 0, cruise: 1, flip: 0 }, 3, 1, false, null, roomLamps('galley', r), { bare: true });
      const d = g.getImageData(0, 0, W, H).data, at = (x, y) => d[(y * W + x) * 4], L = 4 + off, R = (r.x1 - r.x0) * K + 4 + off, T = 4 + off, B = (r.floor - r.top) * K + 4 + off, y = Math.round(H / 2), x = Math.round(W / 2);
      const li = Math.floor(L), ri = Math.floor(R), ti = Math.floor(T), bi = Math.floor(B);
      const edge = (v, inner, cover) => ({ v, want: 128 * (1 - cover) + inner * cover });
      out.push({ K, off, edges: [edge(at(li, y), at(li + 1, y), li + 1 - L), edge(at(ri, y), at(ri - 1, y), R - ri), edge(at(x, ti), at(x, ti + 1), ti + 1 - T), edge(at(x, bi), at(x, bi - 1), B - bi)] });
    }
    return out;
  });
  for (const { K, off, edges } of r) for (const [i, e] of edges.entries()) assert.ok(Math.abs(e.v - e.want) < 16, `at ${K}x, ${off} px off, edge ${['left', 'right', 'top', 'bottom'][i]}: ${e.v}, not ${Math.round(e.want)}`);
  await done();
});

test("a room's haze is kept by what draws it alone: the props' shadows and the dark's floor do not build it again (#1465)", async () => {
  const { ev, done } = await open({ scope: 'earth-hired' });
  const r = await ev(() => {
    const lay = LAYOUTS.freighter, r = layoutBox(lay, 'galley'), L = roomLight(r, { burn: 0, cruise: 1, flip: 0 }, 0, false, roomLamps('galley', r));
    const a = roomLightLayer(r, L, 2, 'haze', [], 0), b = roomLightLayer(r, L, 2, 'haze', [{ x0: r.x0 + 20, x1: r.x0 + 60, h: 30 }], 0.4);
    const c = roomLightLayer(r, { ...L, k: L.k / 2 }, 2, 'haze', [], 0);
    return { same: a === b, other: a !== c };
  });
  assert.ok(r.same, 'the same image with other casters and floor');
  assert.ok(r.other, 'and another at another strength');
  await done();
});

test('the damage flicker puts a room\'s lamps out but not the light on the people in it (#1445)', async () => {
  const { ev, done } = await open({ scope: 'earth-hired' });
  await ev(kit);
  const r = await ev(() => {
    const lay = LAYOUTS.freighter, id = 'galley', q = layoutBox(lay, id), base = { w: { burn: 0, cruise: 1, flip: 0 }, night: 0, still: false, spirits: false };
    const lit = roomLightOf(id, q, { ...base, time: 0, damage: { marks: new Set([id]), severe: true } }), out = roomLightOf(id, q, { ...base, time: 1 / 11, damage: { marks: new Set([id]), severe: true } });
    return { same: JSON.stringify(lit) === JSON.stringify(out), x: personLight(q.x0 + 20, lit) };
  });
  assert.ok(r.same && r.x.warm > 0, 'the people\'s light does not follow the flicker');
  await done();
});

// The ports (#1445): each room's ceiling lamps (portview.js portCeiling) light it through the same light map, drawn over its contents and under
// its people; a port's night and the closed half dim the people less than the room.
const portKit = () => {
  window.portAt = (planet, sys, hour, pan, people = true) => {
    const st = G.state; st.systemId = sys; st.planet = planet; UI.planet = currentPlanet(); G.mode = 'landed'; G.portHour = hour; G.portWalkers = null;
    const p = currentPlanet(), layout = portLayout(p, st), now = portViewNow(p, layout), c = document.createElement('canvas'); c.width = 1280; c.height = 800;
    const g = c.getContext('2d'), cam = portCamera(layout, 1280, 800, pan), boxes = drawPortView(g, 1280, 800, layout, 1000, hour, people ? now.cast : [], now.look, cam);
    const mean = (x0, y0, x1, y1) => { const d = g.getImageData(Math.round(x0), Math.round(y0), Math.max(1, Math.round(x1 - x0)), Math.max(1, Math.round(y1 - y0))).data, out = [0, 0, 0]; for (let i = 0; i < d.length; i += 4) { out[0] += d[i]; out[1] += d[i + 1]; out[2] += d[i + 2]; } return out.map(v => v / (d.length / 4)); };
    return { boxes, mean, zoom: cam.zoom, layout };
  };
};
const startPort = () => { startGame({ slot: 1, background: 'earth', captain: 'Sam Rowe', mode: 'hired', post: 'gunner', captainKey: 'hester' }); while (G.dialog) finishEvent(); G.state.story.next = 1e9; G.state.tutorial = null; };

test('a port room is lit from its ceiling lamps, brighter under them than at its far end, and the light stays in its box (#1445)', async () => {
  const { ev, done } = await open({ scope: 'full' });
  await ev(portKit); await ev(startPort);
  const r = await ev(() => {
    const v = portAt('Earth', 'earth', 14, 0), bar = v.boxes.find(b => b.id === 'bar'), rm = v.layout.rooms.find(q => q.id === 'bar');
    const lamps = [...PORT_ROOM_IMAGES.entries()].filter(([k]) => k.startsWith('Lagos Ring|bar|')).map(([, c]) => c.lamps)[0], X = x => bar.x + (x - rm.x0) * v.zoom;
    const under = v.mean(X(lamps[0][0]) - 4, bar.y + 20, X(lamps[0][0]) + 4, bar.y + 30), end = v.mean(bar.x + 2, bar.y + 20, bar.x + 10, bar.y + 30);
    const real = drawPhaseLight; window.drawPhaseLight = () => {}; let off; try { off = portAt('Earth', 'earth', 14, 0); } finally { window.drawPhaseLight = real; }
    const above = [bar.x + bar.w / 2 - 4, bar.y + bar.h + 40, bar.x + bar.w / 2 + 4, bar.y + bar.h + 44];  // under the rim, outside every room
    return { lamps: lamps.length, under, end, above: v.mean(...above), aboveOff: off.mean(...above), inside: v.mean(bar.x + 2, bar.y + 20, bar.x + 10, bar.y + 30), insideOff: off.mean(bar.x + 2, bar.y + 20, bar.x + 10, bar.y + 30) };
  });
  assert.ok(r.lamps > 0, 'the bar has its ceiling lamps');
  assert.ok(luma(r.under) > luma(r.end), `under a lamp (${r.under.map(Math.round)}) brighter than the end (${r.end.map(Math.round)})`);
  assert.deepEqual(r.above.map(Math.round), r.aboveOff.map(Math.round), 'nothing of the light outside the rooms');
  assert.notDeepEqual(r.inside.map(Math.round), r.insideOff.map(Math.round), 'and the light in it');
  await done();
});

test('in a port at night and in the closed half, people are dimmed but stay brighter than what is behind them (#1445, owner 2026-12-03)', async () => {
  const { ev, done } = await open({ scope: 'full' });
  await ev(portKit); await ev(startPort);
  const r = await ev(() => {
    const seen = (planet, sys, hour, pan) => {
      const v = portAt(planet, sys, hour, pan), bg = portAt(planet, sys, hour, pan, false), out = [];
      for (const b of v.boxes) if (b.head && b.head.x > 20 && b.head.x < 1260 && !b.head.id.startsWith('patron:')) {  // not at the bar's counter, whose lamps are brighter than anyone by design
        const x = b.head.x, y = b.head.y + 48 * v.zoom, box = [x - 2 * v.zoom, y, x + 2 * v.zoom, y + 8 * v.zoom];
        out.push({ id: b.head.id, torso: v.mean(...box), behind: bg.mean(...box) });
      }
      return out;
    };
    return { night: seen('Eros Old Town', 'eros', 22, 0), closed: seen('Eros Old Town', 'eros', 14, 1960 - 1280 / 1.4 / 2), day: seen('Eros Old Town', 'eros', 14, 0) };
  });
  for (const [k, list] of Object.entries(r)) {
    assert.ok(list.length > 0, `${k}: people in view`);
    for (const q of list) assert.ok(luma(q.torso) > luma(q.behind), `${k}: ${q.id}'s torso (${q.torso.map(Math.round)}) over what is behind (${q.behind.map(Math.round)})`);
  }
  const both = r.night.filter(q => r.day.some(d => d.id === q.id));
  assert.ok(both.some(q => luma(q.torso) < luma(r.day.find(d => d.id === q.id).torso)), 'and dimmed at night against by day');
  await done();
});

test('only a port room\'s ceiling lamps light it: each room lists them inside its box, and the air plant lights its line (#1445)', async () => {
  const { ev, done } = await open({ scope: 'full' });
  await ev(portKit); await ev(startPort);
  const r = await ev(() => {
    const out = [];
    const real = drawPhaseLight;
    for (const [pl, sy] of [['Earth', 'earth'], ['Eros Old Town', 'eros']]) for (const pan of [0, 900, 1700]) {
      const lit = []; window.drawPhaseLight = (g, r, w, t, n, k, f, at, o) => { lit.push({ r, at: [...at] }); return real(g, r, w, t, n, k, f, at, o); };
      let v; try { v = portAt(pl, sy, 14, pan); } finally { window.drawPhaseLight = real; }
      for (const q of lit) { const rm = v.layout.rooms.find(m => m.x0 === q.r.x0 && m.x1 === q.r.x1 && !m.dark); if (rm) out.push({ id: rm.id, kind: rm.kind, n: q.at.length, inside: q.at.every(x => x >= rm.x0 && x <= rm.x1) }); }
    }
    return out;
  });
  assert.ok(r.every(q => q.inside), 'every ceiling lamp in its room');
  assert.ok(r.filter(q => q.n > 0).length >= 8, 'and most rooms have them');
  assert.equal(r.find(q => q.kind === 'airplant').n, 2, 'the air plant\'s second lamp over the line');
  await done();
});

test('back at a port after another, each room is lit from its own lamps (review of #1445)', async () => {
  const { ev, done } = await open({ scope: 'full' });
  await ev(portKit); await ev(startPort);
  const r = await ev(() => {
    const real = drawPhaseLight, seen = [];
    const visit = (pl, sy) => { const lit = []; window.drawPhaseLight = (g, r, w, t, n, k, f, at, o) => { lit.push({ x0: r.x0, x1: r.x1, at: [...at] }); return real(g, r, w, t, n, k, f, at, o); }; try { portAt(pl, sy, 14, 0); } finally { window.drawPhaseLight = real; } return lit; };
    const first = visit('Earth', 'earth'); visit('Ceres Station', 'ceres'); visit('Eros Old Town', 'eros'); const back = visit('Earth', 'earth');
    return { first, back };
  });
  assert.deepEqual(r.back, r.first, 'the Ring lit as on the first visit');
  for (const q of r.back) assert.ok(q.at.every(x => x >= q.x0 && x <= q.x1), 'every lamp in its room');
  await done();
});

test('the closed half dims its people less than its street (review of #1445, owner 2026-12-03)', async () => {
  const { ev, done } = await open({ scope: 'full' });
  await ev(portKit); await ev(startPort);
  const r = await ev(() => {
    const fills = [], desc = Object.getOwnPropertyDescriptor(CanvasRenderingContext2D.prototype, 'fillStyle');
    Object.defineProperty(CanvasRenderingContext2D.prototype, 'fillStyle', { configurable: true, get() { return desc.get.call(this); }, set(v) { fills.push(String(v)); desc.set.call(this, v); } });
    try { portAt('Eros Old Town', 'eros', 14, 1960 - 1280 / 1.4 / 2); } finally { Object.defineProperty(CanvasRenderingContext2D.prototype, 'fillStyle', desc); }
    return { full: fills.filter(f => f.replace(/ /g, '') === 'rgba(2,4,8,0.62)').length, people: fills.filter(f => f.replace(/ /g, '') === `rgba(2,4,8,${PORT_PEOPLE_DIM.closed})`).length };
  });
  assert.equal(r.full, 0, 'not today\'s dark over everyone');
  assert.ok(r.people > 0, 'the lighter dim over its people');
  await done();
});
