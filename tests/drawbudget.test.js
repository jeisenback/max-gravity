'use strict';

// The burn view's budget of canvas calls a frame (#1120). The view grew choppy a prop at a time (#1117): every part drawn adds calls each frame,
// at a microsecond or more apiece. A second's frames are counted and averaged (every call on the game's canvas, paths included) after a warm-up frame that builds the
// caches, in the views that cost most, and each must stay under its ceiling. The ceilings come down as the performance pass lands
// (#1121, #1122, #1123); the aim is about 1,000.

const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const { open, closeBrowser } = require('./helpers');

after(closeBrowser);

// The ceilings, about 3% over a second's average when it was set (the owner, 2026-12-03, #1444: the frames averaged, the ceilings raised for people who
// move). The real clock, which moves people, is held to the frames, so the counts do not hang on the machine's speed. Without the motion layer the
// averages were move 2257, flip 2431, couch 2204, night 2262; with it, move 2606 and night 2490.
const CEILING = { move: 2685, flip: 2505, couch: 2300, night: 2565, fight: 2685, hit: 2685 };  // fight: the move frame's, with the alarm and the dim on; hit: and a hit's dust falling (#1450)
const CROWD_CEILING = 2600;  // the whole crew idling in one room in view at night: 2525 when it was set (#1444)

test('a burn frame stays within its budget of canvas calls, in the burn, at the flip, on the couches and at night', async () => {
  const { ev, done } = await open();
  const r = await ev(() => {
    startGame({ slot: 1, background: 'earth', captain: 'Sam Rowe', mode: 'hired', post: 'gunner', captainKey: 'hester' }); while (G.dialog) finishEvent();
    let fake = 1e6; const realNow = performance.now; performance.now = () => fake; const step = () => { fake += 1000 / 60; update(1 / 60); };  // the real clock (how people move, #1444) held to the frames: a frame a sixtieth of a second
    G.state.story.next = 1e9; G.state.tutorial = null; uatBurn('Earth', 'mars'); const t = G.transit;
    t.lifeOffered = { before: true, m1: true, m2: true, m3: true, after: true };
    const c = document.querySelector('canvas'), P = CanvasRenderingContext2D.prototype;
    const names = Object.getOwnPropertyNames(P).filter(k => k !== 'constructor' && typeof Object.getOwnPropertyDescriptor(P, k).value === 'function');
    const count = () => {
      const real = {}; let n = 0;
      for (const k of names) { real[k] = P[k]; P[k] = function (...a) { if (this.canvas === c) n++; return real[k].apply(this, a); }; }
      try { render(); } finally { Object.assign(P, real); }
      return n;
    };
    const at = (f, elapsed) => { t.left = t.total * (1 - f); if (elapsed !== undefined) t.elapsed = elapsed; for (let i = 0; i < 30; i++) step(); render(); const was = { phase: phase(), dark: isDark() }; const left = t.left; let n = 0; for (let i = 0; i < 60; i++) { step(); t.left = left; n += count(); }  /* the voyage held where it is, the people moving on */ return { ...was, calls: Math.round(n / 60), still: phase() === was.phase }; };  // a second's frames, averaged: people who move draw a new pose in full now and then (#1444)
    const out = { move: at(0.3), flip: at(0.5), couch: at(t.hard / 4),  /* on the hard burn out: the frames run on at its own pace (#1195) */ night: at(0.3, SHIP_DAY * 0.75 - 6) };
    const fs = { state: { power: { drive: 4, guns: 1, pdc: 1 } } }; G.radar = { s: fs, opened: 0 }; G.dialog = { event: { fight: fs } };  // a fight open on a lopsided split (#1450)
    out.fight = at(0.3); out.fight.showing = radarShowing();
    const hitNow = performance.now; performance.now = () => { G.hullHit = { at: hitNow() / 1000 - 0.3, size: 1 }; return hitNow(); };  // and a hit's dust falling in every frame counted (#1450)
    out.hit = at(0.3); out.hit.dust = shipAlert(null, G.hullHit, performance.now() / 1000, false).dust !== null; performance.now = hitNow; G.hullHit = null; G.radar = null; G.dialog = null;
    performance.now = realNow; return out;
  });
  await done();
  assert.equal(r.fight.showing, true, 'the fight\'s page counts as showing');
  assert.equal(r.hit.dust, true, 'the hit frame has its dust falling');
  assert.ok(r.hit.calls > r.fight.calls, `the dust is counted: ${r.hit.calls} against ${r.fight.calls}`);
  for (const k of Object.keys(CEILING)) assert.ok(r[k].still, `${k}: the second counted stays in its phase`);
  assert.equal(r.move.phase, 'move'); assert.equal(r.flip.phase, 'float'); assert.equal(r.couch.phase, 'couch'); assert.equal(r.night.dark, true);
  const counts = Object.keys(CEILING).map(k => `${k} ${r[k].calls}/${CEILING[k]}`).join(', ');
  for (const k of Object.keys(CEILING)) assert.ok(r[k].calls <= CEILING[k], `${k}: ${r[k].calls} canvas calls a frame, over its ceiling of ${CEILING[k]} (${counts})`);
});

test('a burn frame with the whole crew idling at night, standing and sitting in one room in view, stays within its budget (#1444)', async () => {
  const { ev, done } = await open();
  const r = await ev(() => {
    startGame({ slot: 1, background: 'earth', captain: 'Sam Rowe', mode: 'hired', post: 'gunner', captainKey: 'hester' }); while (G.dialog) finishEvent();
    let fake = 1e6; const realNow = performance.now; performance.now = () => fake; const step = () => { fake += 1000 / 60; update(1 / 60); };  // the real clock (how people move, #1444) held to the frames: a frame a sixtieth of a second
    G.state.story.next = 1e9; G.state.tutorial = null; uatBurn('Earth', 'mars'); const t = G.transit;
    t.lifeOffered = { before: true, m1: true, m2: true, m3: true, after: true };
    const c = document.querySelector('canvas'), P = CanvasRenderingContext2D.prototype;
    const names = Object.getOwnPropertyNames(P).filter(k => k !== 'constructor' && typeof Object.getOwnPropertyDescriptor(P, k).value === 'function');
    const count = () => {
      const real = {}; let n = 0;
      for (const k of names) { real[k] = P[k]; P[k] = function (...a) { if (this.canvas === c) n++; return real[k].apply(this, a); }; }
      try { render(); } finally { Object.assign(P, real); }
      return n;
    };
    t.left = t.total * 0.7; t.elapsed = SHIP_DAY * 0.75 - 6;
    const mess = ROOMS.find(rm => rm.id === 'galley'), crowd = () => shipPeople().filter(p => p.role !== 'cat').forEach((p, i, all) => Object.assign(p, { dk: mess.deck, tdk: mess.deck, tx: null, x: mess.x0 + (mess.x1 - mess.x0) * (i + 1) / (all.length + 1), pose: { name: i % 2 ? 'sit' : 'stand', view: 'front', face: 1 } }));
    G.camView.follow = null; G.camView.y = camTarget(LAYOUTS.freighter, mess.deck);
    const left = t.left; for (let i = 0; i < 30; i++) { step(); t.left = left; crowd(); } render();
    MOTION_STATE.clear(); let n = 0; for (let i = 0; i < 60; i++) { step(); t.left = left; crowd(); n += count(); }
    const crew = shipPeople().filter(p => p.role !== 'cat'), drawn = crew.filter(p => G.cutHits.some(h => h.id === p.id)), moving = drawn.filter(p => MOTION_STATE.has(p.id || p.name));  // the people actually drawn (#1453), not all the motion layer has seen
    const out = { dark: isDark(), calls: Math.round(n / 60), drawn: drawn.length, moving: moving.length, crew: crew.length };
    performance.now = realNow; return out;
  });
  await done();
  assert.equal(r.dark, true);
  assert.equal(r.drawn, r.crew, `every one of the crew drawn in the mess: ${r.drawn} of ${r.crew}`); assert.equal(r.moving, r.drawn, `every one drawn through the motion layer: ${r.moving} of ${r.drawn}`);
  assert.ok(r.calls <= CROWD_CEILING, `${r.calls} canvas calls a frame, over its ceiling of ${CROWD_CEILING}`);
});

// The ports' frames (#1463): the most of an hour by day and by night, at the ends and the middle of a wide port's pan, averaged over half a
// second's frames after one that builds the caches, the real clock held to them. About 3% over when it was set: Earth 941, Ceres 1377, Eros 1338
// (2026-12-09).
const PORT_CEILING = { Earth: 970, 'Ceres Station': 1420, 'Eros Old Town': 1380 };

test('a port frame stays within its budget of canvas calls, by day and night, across its pan (#1463)', async () => {
  const { ev, done } = await open({ scope: 'full' });
  const r = await ev(() => {
    startGame({ slot: 1, background: 'earth', captain: 'Sam Rowe', mode: 'hired', post: 'gunner', captainKey: 'hester' }); while (G.dialog) finishEvent();
    const st = G.state; st.story.next = 1e9; st.tutorial = null; const out = {};
    let fake = 1e6; const realNow = performance.now; performance.now = () => fake;  // the real clock held to the frames, as the burn's
    const P = CanvasRenderingContext2D.prototype, names = Object.getOwnPropertyNames(P).filter(k => k !== 'constructor' && typeof Object.getOwnPropertyDescriptor(P, k).value === 'function');
    for (const [pl, sys] of [['Earth', 'earth'], ['Ceres Station', 'ceres'], ['Eros Old Town', 'eros']]) {
      st.systemId = sys; st.planet = pl; UI.planet = currentPlanet(); G.mode = 'landed';
      const p = currentPlanet(), layout = portLayout(p, st), now = portViewNow(p, layout), c = document.createElement('canvas'); c.width = 1280; c.height = 800; const g = c.getContext('2d');
      out[pl] = 0;
      for (const hour of [14, 23]) for (const f of [0, 0.5, 1]) {
        const cam = portCamera(layout, 1280, 800, f * portCamera(layout, 1280, 800, 1e9).max), draw = t => { fake = 1e6 + t; drawPortView(g, 1280, 800, layout, t, hour, now.cast, now.look, cam); };
        draw(1000); let n = 0; const real = {};
        for (const k of names) { real[k] = P[k]; P[k] = function (...a) { if (this === g) n++; return real[k].apply(this, a); }; }
        try { for (let i = 0; i < 30; i++) draw(1000 + i * 1000 / 60); } finally { Object.assign(P, real); }
        out[pl] = Math.max(out[pl], Math.round(n / 30));
      }
    }
    performance.now = realNow; return out;
  });
  await done();
  const counts = Object.keys(PORT_CEILING).map(k => `${k} ${r[k]}/${PORT_CEILING[k]}`).join(', ');
  for (const k of Object.keys(PORT_CEILING)) assert.ok(r[k] > 0 && r[k] <= PORT_CEILING[k], `${k}: ${r[k]} canvas calls a frame, over its ceiling of ${PORT_CEILING[k]} (${counts})`);
});
