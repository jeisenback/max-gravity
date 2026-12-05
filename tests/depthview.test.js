'use strict';

// Depth shows when the camera moves (#1448, look.md rule 15), in the page: the burn view's and the dock's stars move a tenth as far as the rooms.

const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const { open, closeBrowser } = require('./helpers');

after(closeBrowser);

const burn = () => {
  startGame({ slot: 1, background: 'earth', captain: 'Sam Rowe', mode: 'hired', post: 'gunner', captainKey: 'hester' }); while (G.dialog) finishEvent();
  const st = G.state; st.story.next = 1e9; st.tutorial = null;
  sail(); while (G.dialog) finishEvent(); tryBurn(); enterTransit(); G.transit.times = []; G.transit.event = null; G.dialog = null;
  Settings.reduceMotion = true; G.time = 50; render();
  // Each star's streak is one fillRect(0, 0, ...) under its own transform: the transform's f is where it is down the view.
  window.streaksAt = y => {
    const real = CanvasRenderingContext2D.prototype.fillRect, fs = [];
    CanvasRenderingContext2D.prototype.fillRect = function (x, yy, ...r) { if (this === ctx && x === 0 && yy === 0 && r[0] < 3) fs.push(this.getTransform().f); return real.call(this, x, yy, ...r); };
    try { G.cam = { ...G.cam, y }; G.time = 50; render(); } finally { CanvasRenderingContext2D.prototype.fillRect = real; }
    return { fs: fs.slice(0, G.transitStars.length), zoom: G.cam.zoom, d: ctx.getTransform().d, H: canvas.height };
  };
};

test("the burn view's stars move a tenth as far as the rooms", async () => {
  const { ev, done } = await open({ scope: 'full', viewport: { width: 1280, height: 800 } });
  await ev(burn);
  const [a, b] = await ev(() => [streaksAt(400), streaksAt(460)]);
  assert.ok(a.fs.length > 20, 'the streaks are found');
  const want = -60 * a.zoom * 0.1 * a.d, wrap = v => ((v % a.H) + a.H) % a.H;
  for (let i = 0; i < a.fs.length; i++) assert.ok(Math.abs(wrap(b.fs[i] - a.fs[i] - want + a.H / 2) - a.H / 2) < 0.01, `star ${i}: ${b.fs[i] - a.fs[i]} for ${want}`);
  await done();
});

test("the burn view's stars stay in view after a long pan", async () => {
  const { ev, done } = await open({ scope: 'full', viewport: { width: 1280, height: 800 } });
  await ev(burn);
  const far = await ev(() => streaksAt(400 + 5 * 900));
  for (const f of far.fs) assert.ok(f >= 0 && f < far.H, `${f} inside 0 to ${far.H}`);
  await done();
});

test("the dock view's stars move with the camera", async () => {
  const { ev, done } = await open({ scope: 'full', viewport: { width: 1280, height: 800 } });
  const r = await ev(() => {
    startGame({ slot: 1, background: 'earth', captain: 'Sam Rowe', mode: 'hired', post: 'gunner', captainKey: 'hester' }); while (G.dialog) finishEvent();
    G.state.story.next = 1e9; G.state.tutorial = null;
    G.dock = { page: 'open', t: 0, choice: null }; G.dialog = { event: {} };
    const real = window.drawStars, seen = [];
    window.drawStars = (cam, ...r) => { seen.push(cam.y); return real(cam, ...r); };
    try {
      G.cam = null; drawDockView(innerWidth, innerHeight);
      const before = { ...G.cam }; drawDockView(innerWidth, innerHeight);
      return { seen, want: farShift(before) / 0.4, y: before.y };
    } finally { window.drawStars = real; }
  });
  assert.equal(r.seen[0], 0, 'no camera yet: no shift');
  assert.ok(r.y > 0, 'the camera is down the ship');
  assert.ok(Math.abs(r.seen[1] - r.want) < 1e-9, `${r.seen[1]} for ${r.want}`);
  await done();
});
