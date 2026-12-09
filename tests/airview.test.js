'use strict';

// The air shows where light and warmth meet it (#1449, look.md rule 16), in the page: the burn view's cold walls by room, the haze under lit
// lamps only, and the air holding still under reduced motion.

const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const { open, closeBrowser } = require('./helpers');

after(closeBrowser);

const kit = () => {
  const lay = LAYOUTS.freighter, W = lay.width, FW = { x0: (lay.well.x - lay.well.w / 2) * W, x1: (lay.well.x + lay.well.w / 2) * W };
  window.shipS = (o = {}) => ({ w: { burn: 0, cruise: 1, flip: 0 }, time: 3, zoom: 1.17, spin: 0, still: true, berths: 12, cargo: 0.5, torpedoes: 2, fuel: 0.5, burning: true,
    night: 0, asleep: 0, well: FW, damage: { marks: new Set(), severe: false }, patient: false, headIn: false, ...o });
  window.drawIn = (id, s, K = 2) => {
    const r = layoutBox(lay, id), c = document.createElement('canvas'); c.width = Math.round((r.x1 - r.x0) * K); c.height = Math.round((r.floor - r.top) * K);
    const g = c.getContext('2d'); g.setTransform(K, 0, 0, K, -r.x0 * K, -r.top * K); drawRoom(g, id, r, s);
    return Array.from(g.getImageData(0, 0, c.width, c.height).data).join(',');
  };
  window.spy = (name, f) => { const old = window[name], seen = []; window[name] = (...a) => { seen.push(a); return old(...a); }; try { f(); } finally { window[name] = old; } return seen; };
};

test("the hold's walls are colder than the berths', and the shell's cache keeps them apart", async () => {
  const { ev, done } = await open({ scope: 'earth-hired' });
  await ev(kit);
  const r = await ev(() => {
    SHELLS.bays.clear(); SHELLS.scale = 0;
    const s = shipS({ shell: cachedShell(1) }), colds = id => spy('roomCold', () => drawIn(id, s)).map(a => a[2]);
    const hold = colds('hold'), berths = colds('berths');
    const bay = layoutBox(LAYOUTS.freighter, 'hold'), sh = cachedShell(1), g = document.createElement('canvas').getContext('2d');
    const again = spy('roomCold', () => { sh(g, bay, 0.2); sh(g, bay, 1); sh(g, bay, 1); }).map(a => a[2]);
    return { hold, berths, again };
  });
  assert.ok(r.hold.length && r.hold.every(c => c === 0.7), `the hold: ${r.hold}`);
  assert.ok(r.berths.length && r.berths.every(c => c === 0.2), `the berths: ${r.berths}`);
  assert.deepEqual(r.again, [0.2, 1], 'one box drawn once at each cold, and kept');
  await done();
});

test('a lit room has its haze, and a room with its lamps off has none', async () => {
  const { ev, done } = await open({ scope: 'earth-hired' });
  await ev(kit);
  const r = await ev(() => {
    const haze = s => spy('roomLightLayer', () => drawIn('galley', s)).filter(a => a[3] === 'haze').length;
    return { lit: haze(shipS()), off: haze(shipS({ damage: { marks: new Set(['galley']), severe: true } })) };
  });
  assert.ok(r.lit > 0, 'the haze under the lit lamps');
  assert.equal(r.off, 0, 'none with the lamps out');
  await done();
});

test("the burn view's air holds still under reduced motion", async () => {
  const { ev, done } = await open({ scope: 'earth-hired' });
  await ev(kit);
  const r = await ev(() => ({ held: drawIn('galley', shipS({ time: 10 })) === drawIn('galley', shipS({ time: 40 })), moves: drawIn('galley', shipS({ time: 10, still: false })) !== drawIn('galley', shipS({ time: 40, still: false })) }));
  assert.ok(r.held, 'the same picture at two times');
  assert.ok(r.moves, 'and different without it');
  await done();
});

test("the kettle's steam starts at its spout's tip, where the spout is drawn (#1465)", async () => {
  const { ev, done } = await open({ scope: 'earth-hired' });
  await ev(kit);
  const r = await ev(() => {
    const lay = LAYOUTS.freighter, r = layoutBox(lay, 'galley'), c = document.createElement('canvas'); c.width = 1200; c.height = 400; const g = c.getContext('2d'); g.setTransform(2, 0, 0, 2, -r.x0 * 2 + 20, -r.top * 2 + 20);
    const part = window.roomPart, cached = window.roomCached, steam = window.roomSteam, at = (m, x, y) => [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f], tips = [], bases = [];
    window.roomPart = (ctx, path, fill, ...a) => { const n = typeof path === 'string' && path.match(/-?[\d.]+/g); if (fill === '#7d8a98' && n && n.length === 8) { const ys = [1, 3, 5, 7].map(i => +n[i]), i = ys.indexOf(Math.min(...ys)); tips.push(at(ctx.getTransform(), +n[2 * i], ys[i])); } return part(ctx, path, fill, ...a); };
    window.roomCached = (cc, id, rr, s, draw) => draw(cc, s);
    window.roomSteam = (ctx, x, y, time, seed, ...a) => { if (seed === 1) bases.push(at(ctx.getTransform(), x, y)); return steam(ctx, x, y, time, seed, ...a); };
    try { drawRoom(g, 'galley', r, shipS({ still: false })); } finally { window.roomPart = part; window.roomCached = cached; window.roomSteam = steam; }
    return { tips, bases };
  });
  assert.equal(r.tips.length, 1, `the spout found: ${JSON.stringify(r.tips)}`);
  assert.equal(r.bases.length, 1, 'the kettle steams in cruise');
  const d = Math.hypot(r.tips[0][0] - r.bases[0][0], r.tips[0][1] - r.bases[0][1]) / 2;
  assert.ok(d < 1, `the steam ${d.toFixed(2)} units from the spout's tip (${r.tips[0]} against ${r.bases[0]})`);
  await done();
});

// The ports: a port drawn whole at 1280x800 at an hour and a pan, with its people or without, and where each room and head was drawn.
const portKit = () => {
  startGame({ slot: 1, background: 'earth', captain: 'Sam Rowe', mode: 'hired', post: 'gunner', captainKey: 'hester' }); while (G.dialog) finishEvent();
  const st = G.state; st.story.next = 1e9; st.tutorial = null;
  window.portAt = (planet, sys, hour, pan, people = true, time = 1000) => {
    st.systemId = sys; st.planet = planet; UI.planet = currentPlanet(); G.mode = 'landed'; G.portHour = hour; G.portWalkers = null;
    const p = currentPlanet(), layout = portLayout(p, st), now = portViewNow(p, layout), c = document.createElement('canvas'); c.width = 1280; c.height = 800;
    const g = c.getContext('2d'), cam = portCamera(layout, 1280, 800, pan), boxes = drawPortView(g, 1280, 800, layout, time, hour, people ? now.cast : [], now.look, cam);
    const mean = (x0, y0, x1, y1) => { const d = g.getImageData(Math.round(x0), Math.round(y0), Math.round(x1 - x0), Math.round(y1 - y0)).data, out = [0, 0, 0]; for (let i = 0; i < d.length; i += 4) { out[0] += d[i]; out[1] += d[i + 1]; out[2] += d[i + 2]; } return out.map(v => v / (d.length / 4)); };
    return { boxes, mean, zoom: cam.zoom, layout, cast: now.cast, url: () => c.toDataURL() };
  };
  window.steamSeen = f => { const old = window.roomSteam, seen = []; window.roomSteam = (ctx, x, y, ...rest) => { const m = ctx.getTransform(); seen.push({ x: m.a * x + m.c * y + m.e, y: m.b * x + m.d * y + m.f, up: rest[2], n: rest[3], size: rest[4] }); return old(ctx, x, y, ...rest); }; try { f(); } finally { window.roomSteam = old; } return seen; };
};
const EROS_END = 2600 - 1280 / 1.4;

test("steam follows the place's gravity", async () => {
  const { ev, done } = await open({ scope: 'full' });
  await ev(portKit);
  const r = await ev(() => ({
    ceres: steamSeen(() => portAt('Ceres Station', 'ceres', 14, 0)).map(q => q.up),
    eros: steamSeen(() => portAt('Eros Old Town', 'eros', 22, 2600 - 1280 / 1.4)).map(q => q.up),
    up: { ...AIR_UP },
  }));
  assert.ok(r.ceres.length && r.ceres.every(u => u === r.up['Ceres Station']), `Ceres: ${r.ceres}`);
  assert.ok(r.eros.length && r.eros.every(u => u === r.up['Eros Old Town']), `Eros: ${r.eros}`);
  await done();
});

test('the closed half is cold and blue, and its people breathe', async () => {
  const { ev, done } = await open({ scope: 'full' });
  await ev(portKit);
  const r = await ev(pan => {
    const patch = v => { const b = v.boxes.find(q => q.id === 'closed'), x = b.x + (40 + 130 + 65) * v.zoom, y = b.y + b.h * 0.3; return v.mean(x - 10, y - 10, x + 10, y + 10); };
    const cold = patch(portAt('Eros Old Town', 'eros', 22, pan, false)), old = PORT_AIR.closed;
    PORT_AIR.closed = () => {}; let plain; try { plain = patch(portAt('Eros Old Town', 'eros', 22, pan, false)); } finally { PORT_AIR.closed = old; }
    let v; const breath = steamSeen(() => { v = portAt('Eros Old Town', 'eros', 22, pan); }).filter(q => q.n === 3 && q.size === 0.7);
    const there = v.cast.filter(c => portRoomAt(v.layout, c) === 'closed'), face = Object.fromEntries(there.map(c => [c.who, c.face === -1 ? -1 : 1]));
    // the head's centre: the tag point (F - 92) is 26 units over it, a standing figure's head being centred about F - 66 (FIG_TALL at FIG_SCALE)
    const heads = v.boxes.filter(b => b.head && face[b.head.id]).map(b => ({ id: b.head.id, x: b.head.x, y: b.head.y + 26 * v.zoom, face: face[b.head.id] }));
    return { cold, plain, breath, heads, zoom: v.zoom };
  }, EROS_END);
  assert.ok(r.cold[2] - r.cold[0] > r.plain[2] - r.plain[0] + 1, `bluer: ${r.cold.map(Math.round)} against ${r.plain.map(Math.round)}`);
  assert.ok(r.heads.length > 0, 'people in the closed half');
  assert.equal(r.breath.length, r.heads.length, 'a breath for each of them');
  for (const h of r.heads) assert.ok(r.breath.some(q => { const dx = (q.x - h.x) / r.zoom * h.face, dy = (q.y - h.y) / r.zoom; return dx >= 6 && dx <= 10 && dy >= 1 && dy <= 6; }),
    `${h.id}'s breath starts in front of the mouth, on the side they face, clear of the head (${JSON.stringify(r.breath.map(q => [(q.x - h.x) / r.zoom, (q.y - h.y) / r.zoom]))})`);
  await done();
});

test("the closed half's air never dims or tints its people: each one's body the same with the air as without it (#1465)", async () => {
  const { ev, done } = await open({ scope: 'full' });
  await ev(portKit);
  const r = await ev(pan => {
    const bodies = () => {
      const v = portAt('Eros Old Town', 'eros', 22, pan), there = new Set(v.cast.filter(c => portRoomAt(v.layout, c) === 'closed').map(c => c.who));
      return v.boxes.filter(b => b.head && there.has(b.head.id)).map(b => { const x = b.head.x, y = b.head.y + (26 + 30) * v.zoom; return v.mean(x - 2, y - 3, x + 2, y + 3); });  // the chest, under the head
    };
    const withAir = bodies(), old = PORT_AIR.closed; PORT_AIR.closed = () => {};
    let without; try { without = bodies(); } finally { PORT_AIR.closed = old; }
    return { withAir, without };
  }, EROS_END);
  assert.ok(r.withAir.length > 0 && r.withAir.length === r.without.length, `people in the closed half: ${r.withAir.length}`);
  r.withAir.forEach((v, i) => assert.ok(v.every((c, k) => Math.abs(c - r.without[i][k]) <= 2), `person ${i}: ${v.map(Math.round)} with the air, ${r.without[i].map(Math.round)} without`));
  await done();
});

test("a port's air holds still under reduced motion", async () => {
  const { ev, done } = await open({ scope: 'full' });
  await ev(portKit);
  const r = await ev(() => {
    try { Settings.reduceMotion = true; return portAt('Ceres Station', 'ceres', 14, 0, false, 1000).url() === portAt('Ceres Station', 'ceres', 14, 0, false, 7300).url(); } finally { Settings.reduceMotion = false; }  // without its people, who walk on the clock
  });
  assert.ok(r, 'the same picture at two times');
  await done();
});
