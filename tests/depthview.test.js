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

test('a frame that opens with no camera shows its stars where the next frame does: no jump as a burn starts or a dock scene opens (#1463)', async () => {
  const { ev, done } = await open({ scope: 'full', viewport: { width: 1280, height: 800 } });
  await ev(burn);
  const r = await ev(() => {
    const shown = () => {  // the streaks of the last pass drawn in a frame (one starts at each drawTransit)
      const real = CanvasRenderingContext2D.prototype.fillRect, dt = window.drawTransit; let fs = [];
      window.drawTransit = (...q) => { fs = []; return dt(...q); };
      CanvasRenderingContext2D.prototype.fillRect = function (x, y, ...q) { if (this === ctx && x === 0 && y === 0 && q[0] < 3) fs.push(this.getTransform().f); return real.call(this, x, y, ...q); };
      try { G.time = 50; render(); } finally { CanvasRenderingContext2D.prototype.fillRect = real; window.drawTransit = dt; }
      return fs.slice(0, G.transitStars.length);
    };
    G.cam = null; const burnA = shown(), burnB = shown(), y = G.cam.y;
    return { burnA, burnB, y };
  });
  assert.ok(r.y > 0, 'the camera is down the ship');
  assert.deepEqual(r.burnA, r.burnB, 'the burn\'s first frame shows its stars where the second does');
  const d = await ev(() => {
    G.mode = 'landed'; G.transit = null; G.dock = { page: 'open', t: 0, choice: null }; G.dialog = { event: { stage: 'dock' } };
    const real = window.drawStars, seen = []; window.drawStars = (cam, ...q) => { seen.push(cam.y); return real(cam, ...q); };
    try { G.cam = null; render(); const a = seen.pop(); render(); return { shown: dockShown(), a, b: seen.pop() }; } finally { window.drawStars = real; }
  });
  assert.equal(d.shown, true, 'the dock view is drawn');
  assert.equal(d.a, d.b, 'the dock\'s first frame shows its stars where the second does');
  await done();
});

// The ports: the stars far, Eros's rock in the middle, the near frame above and below the rooms.
const ports = () => {
  startGame({ slot: 1, background: 'earth', captain: 'Sam Rowe', mode: 'hired', post: 'gunner', captainKey: 'hester' }); while (G.dialog) finishEvent();
  const st = G.state; st.story.next = 1e9; st.tutorial = null;
  // the port at planet in system sys, drawn at w x h and pan; what drawPortView returns, and what was passed to its layers
  window.portDraw = (planet, sys, pan = 0, w = 1280, h = 800) => {
    st.systemId = sys; st.planet = planet; UI.planet = currentPlanet(); G.mode = 'landed'; G.portWalkers = null;
    const p = currentPlanet(), layout = portLayout(p, st), now = portViewNow(p, layout), c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), cam = portCamera(layout, w, h, pan);
    const rock = window.portRock, fore = window.portForeRun, fill = CanvasRenderingContext2D.prototype.fillRect, seen = { rock: [], fore: [], stars: [] };
    window.portRock = (gg, ww, hh, shift) => { seen.rock.push(shift); return rock(gg, ww, hh, shift); };
    window.portForeRun = (...a) => { seen.fore.push(a[5]); return fore(...a); };
    CanvasRenderingContext2D.prototype.fillRect = function (x, y, ww, hh) { if (this === g && ww === 1.4 && hh === 1.4) seen.stars.push(x); return fill.call(this, x, y, ww, hh); };
    let boxes;
    try { boxes = drawPortView(g, w, h, layout, 1000, 14, now.cast, now.look, cam); } finally { window.portRock = rock; window.portForeRun = fore; CanvasRenderingContext2D.prototype.fillRect = fill; }
    return { ox: cam.ox, max: cam.max, zoom: cam.zoom, seen, bands: portForeBands(layout, cam, w, h), boxes };
  };
};
const EROS = ['Eros Old Town', 'eros'];

test('in Eros the rock moves half as far as the rooms, and the near frame 1.3 times', async () => {
  const { ev, done } = await open({ scope: 'full' });
  await ev(ports);
  const [a, b] = await ev(([pl, sy]) => [portDraw(pl, sy, 0), portDraw(pl, sy, 80)], EROS);
  const d = b.ox - a.ox;
  assert.ok(Math.abs(d + 80 * a.zoom) < 1e-9, 'the rooms move by the pan');
  assert.ok(Math.abs(b.seen.rock[0] - a.seen.rock[0] - d * 0.5) < 1e-9, `the rock: ${b.seen.rock[0] - a.seen.rock[0]} for ${d * 0.5}`);
  assert.ok(a.seen.fore.length >= 1, 'the near frame is drawn');
  for (let i = 0; i < a.seen.fore.length; i++) assert.ok(Math.abs(b.seen.fore[i] - a.seen.fore[i] - d * 1.3) < 1e-9, `the near frame: ${b.seen.fore[i] - a.seen.fore[i]} for ${d * 1.3}`);
  await done();
});

test("the ports' stars move a tenth as far", async () => {
  const { ev, done } = await open({ scope: 'full' });
  await ev(ports);
  const [a, b] = await ev(([pl, sy]) => [portDraw(pl, sy, 0), portDraw(pl, sy, 80)], EROS);
  const want = (b.ox - a.ox) * 0.1, wrap = v => ((v % 1280) + 1280) % 1280;
  assert.equal(a.seen.stars.length, 90);
  a.seen.stars.forEach((x, i) => assert.ok(Math.abs(wrap(b.seen.stars[i] - x - want + 640) - 640) < 1e-6, `star ${i}`));
  await done();
});

test('the near frame never crosses a room (nor a head: each is inside its room, #1463)', async () => {
  const { ev, done } = await open({ scope: 'full' });
  await ev(ports);
  for (const [w, h] of [[1280, 800], [1000, 700]]) for (const [pl, sy] of [['Earth', 'earth'], ['Ceres Station', 'ceres'], EROS]) {
    const first = await ev(([pl, sy, w, h]) => portDraw(pl, sy, 0, w, h), [pl, sy, w, h]);
    for (const pan of [0, first.max / 2, first.max]) {
      const r = await ev(([pl, sy, pan, w, h]) => portDraw(pl, sy, pan, w, h), [pl, sy, pan, w, h]);
      for (const band of r.bands) {
        assert.ok(band.y1 - band.y0 >= 24, `${pl} ${w}: a band at least 24 px`);
        for (const b of r.boxes.filter(q => q.id)) assert.ok(b.y + b.h <= band.y0 || b.y >= band.y1, `${pl} ${w} pan ${pan}: ${b.id} (${b.y} to ${b.y + b.h}) clear of ${band.y0} to ${band.y1}`);
      }
    }
  }
  await done();
});

test('the near frame is held by something: none over the open space under the ring at Lagos', async () => {
  const { ev, done } = await open({ scope: 'full' });
  await ev(ports);
  for (const [w, h] of [[1280, 800], [1000, 700], [1920, 1080]]) {
    const r = await ev(([w, h]) => [portDraw('Earth', 'earth', 0, w, h), portDraw('Ceres Station', 'ceres', 0, w, h), portDraw('Eros Old Town', 'eros', 0, w, h)], [w, h]);
    assert.deepEqual(r[0].bands, [], `${w}: Lagos has no near frame`);
    assert.equal(r[0].seen.fore.length, 0, `${w}: none drawn at Lagos`);
    assert.ok(r[1].bands.length >= 1 && r[2].bands.length >= 1, `${w}: Ceres and Eros keep theirs, against the rock`);
  }
  await done();
});

test('under reduced motion the same camera position gives the same picture whether it was reached by a cut or a slide (#1463)', async () => {
  const { ev, done } = await open({ scope: 'full' });
  await ev(ports);
  const r = await ev(([pl, sy]) => {
    Settings.reduceMotion = true;
    const st = G.state; st.systemId = sy; st.planet = pl; UI.planet = currentPlanet(); G.mode = 'landed';
    const p = currentPlanet(), layout = portLayout(p, st), now = portViewNow(p, layout), c = document.createElement('canvas'); c.width = 1280; c.height = 800; const g = c.getContext('2d');
    const at = pan => { drawPortView(g, 1280, 800, layout, 1000, 14, now.cast, now.look, portCamera(layout, 1280, 800, pan)); return c.toDataURL(); };
    const max = portCamera(layout, 1280, 800, 1e9).max, to = max * 0.6;
    const cut = at(to);
    for (let k = 0; k <= 10; k++) at(max * 0.1 * k);  // a slide's frames there from the far end, and back
    for (let k = 10; k >= 6; k--) at(max * 0.1 * k);
    return { max, same: at(to) === cut };
  }, EROS);
  assert.ok(r.max > 0, 'Eros pans');
  assert.ok(r.same, 'the picture at the slide\'s end is the cut\'s');
  await done();
});

test('the dock view draws nothing new in its margins: no near frame (#1463, the spec: its margins already hold the pad and the gangway)', async () => {
  const { ev, done } = await open({ scope: 'full', viewport: { width: 1280, height: 800 } });
  const r = await ev(() => {
    startGame({ slot: 1, background: 'earth', captain: 'Sam Rowe', mode: 'hired', post: 'gunner', captainKey: 'hester' }); while (G.dialog) finishEvent();
    G.state.story.next = 1e9; G.state.tutorial = null;
    G.dock = { page: 'open', t: 0, choice: null }; G.dialog = { event: { stage: 'dock' } };
    const fore = window.portForeRun, rock = window.portRock; let n = 0;
    window.portForeRun = (...a) => { n++; return fore(...a); }; window.portRock = (...a) => { n++; return rock(...a); };
    try { G.cam = null; render(); render(); } finally { window.portForeRun = fore; window.portRock = rock; }
    return { shown: dockShown(), n };
  });
  assert.equal(r.shown, true);
  assert.equal(r.n, 0, 'no near frame and no rock drawn at the dock');
  await done();
});
