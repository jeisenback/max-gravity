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
    night: o.night || 0, asleep: 0, well: FW, damage: { marks: new Set(), severe: false }, patient: false, headIn: false });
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
