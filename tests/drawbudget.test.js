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
// move). Without the motion layer the averages were move 2257, flip 2431, couch 2204, night 2262; with it, move 2606 and night 2381.
const CEILING = { move: 2685, flip: 2505, couch: 2300, night: 2455 };

test('a burn frame stays within its budget of canvas calls, in the burn, at the flip, on the couches and at night', async () => {
  const { ev, done } = await open();
  const r = await ev(() => {
    startGame({ slot: 1, background: 'earth', captain: 'Sam Rowe', mode: 'hired', post: 'gunner', captainKey: 'hester' }); while (G.dialog) finishEvent();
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
    const at = (f, elapsed) => { t.left = t.total * (1 - f); if (elapsed !== undefined) t.elapsed = elapsed; for (let i = 0; i < 30; i++) update(1 / 60); render(); const was = { phase: phase(), dark: isDark() }; const left = t.left; let n = 0; for (let i = 0; i < 60; i++) { update(1 / 60); t.left = left; n += count(); }  /* the voyage held where it is, the people moving on */ return { ...was, calls: Math.round(n / 60), still: phase() === was.phase }; };  // a second's frames, averaged: people who move draw a new pose in full now and then (#1444)
    return { move: at(0.3), flip: at(0.5), couch: at(t.hard / 4),  /* on the hard burn out: the frames run on at its own pace (#1195) */ night: at(0.3, SHIP_DAY * 0.75 - 6) };
  });
  await done();
  for (const k of Object.keys(CEILING)) assert.ok(r[k].still, `${k}: the second counted stays in its phase`);
  assert.equal(r.move.phase, 'move'); assert.equal(r.flip.phase, 'float'); assert.equal(r.couch.phase, 'couch'); assert.equal(r.night.dark, true);
  const counts = Object.keys(CEILING).map(k => `${k} ${r[k].calls}/${CEILING[k]}`).join(', ');
  for (const k of Object.keys(CEILING)) assert.ok(r[k].calls <= CEILING[k], `${k}: ${r[k].calls} canvas calls a frame, over its ceiling of ${CEILING[k]} (${counts})`);
});
