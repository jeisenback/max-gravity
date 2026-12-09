'use strict';

// Walls and floors show their use (#1447, look.md rule 14), in the page: each port's rooms wear at the port's own level, and a room's still
// picture, cached by its place, is never served at another port drawn at the same zoom (#1455).

const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const { open, closeBrowser } = require('./helpers');

after(closeBrowser);

const kit = () => {
  startGame({ slot: 1, background: 'earth', captain: 'Sam Rowe', mode: 'hired', post: 'gunner', captainKey: 'hester' }); while (G.dialog) finishEvent();
  const st = G.state; st.story.next = 1e9; st.tutorial = null;
  window.portShot = (planet, sys, w = 1000, h = 700) => {
    st.systemId = sys; st.planet = planet; UI.planet = currentPlanet(); G.mode = 'landed'; G.portWalkers = null;
    const p = currentPlanet(), layout = portLayout(p, st), c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), cam = portCamera(layout, w, h, 0);
    const boxes = drawPortView(g, w, h, layout, 1000, 14, [], () => ({}), cam);
    const px = id => { const b = boxes.find(q => q.id === id); return Array.from(g.getImageData(Math.round(b.x), Math.round(b.y), Math.round(b.w), Math.round(b.h)).data).join(','); };
    return { zoom: cam.zoom, px };
  };
};

test("a port's room picture is never served at another port drawn at the same zoom (#1455)", async () => {
  const { ev, done } = await open({ scope: 'full' });
  await ev(kit);
  const r = await ev(() => {
    PORT_ROOM_IMAGES.clear();
    const ring = portShot('Earth', 'earth'), after = portShot('Ceres Station', 'ceres');
    PORT_ROOM_IMAGES.clear();
    const fresh = portShot('Ceres Station', 'ceres');
    return { zooms: [ring.zoom, after.zoom], same: after.px('bar') === fresh.px('bar') };
  });
  assert.equal(r.zooms[0], r.zooms[1], 'the Ring and Ceres at the same zoom');
  assert.ok(r.same, "Ceres's Warren drawn as its own after the Ring's Gravity Well");
  await done();
});

test("each port's rooms are pictured by place", async () => {
  const { ev, done } = await open({ scope: 'full' });
  await ev(kit);
  const keys = await ev(() => { PORT_ROOM_IMAGES.clear(); for (const [p, s] of [['Earth', 'earth'], ['Ceres Station', 'ceres'], ['Eros Old Town', 'eros']]) portShot(p, s); return [...PORT_ROOM_IMAGES.keys()]; });
  for (const place of ['Lagos Ring', 'Ceres Station', 'Eros Old Town']) assert.ok(keys.some(k => k.startsWith(`${place}|`)), `${place}'s rooms: ${keys}`);
  assert.ok(keys.every(k => /^(Lagos Ring|Ceres Station|Eros Old Town)\|/.test(k)), 'every picture names its place');
  await done();
});

test("each port's walls wear at its own level (ROOM_WEAR, #1447)", async () => {
  const { ev, done } = await open({ scope: 'full' });
  await ev(kit);
  const seen = await ev(() => {
    const real = roomShell, got = {};
    window.roomShell = (ctx, bay, wear, seed) => { (got[seed] = got[seed] || new Set()).add(wear); return real(ctx, bay, wear, seed); };
    try { PORT_ROOM_IMAGES.clear(); for (const [p, s] of [['Earth', 'earth'], ['Ceres Station', 'ceres'], ['Eros Old Town', 'eros']]) portShot(p, s); } finally { window.roomShell = real; }
    return Object.fromEntries(Object.entries(got).map(([k, v]) => [k, [...v]]));
  });
  for (const place of ['Lagos Ring', 'Ceres Station', 'Eros Old Town']) assert.deepEqual(seen[place], [{ 'Lagos Ring': 0.3, 'Ceres Station': 0.6, 'Eros Old Town': 1 }[place]], `${place}: ${JSON.stringify(seen)}`);
  await done();
});

// A room's shell alone (roomShell, no cold) at four pixels a unit, at wear w and wear 0: how much of the wear-0 brightness is left at a point.
const shellKit = () => {
  window.wearLeft = (bay, seed, w, pts) => {
    const K = 4, shot = wear => { const c = document.createElement('canvas'); c.width = (bay.x1 - bay.x0) * K; c.height = (bay.floor - bay.top) * K; const g = c.getContext('2d'); g.setTransform(K, 0, 0, K, -bay.x0 * K, -bay.top * K); roomShell(g, bay, wear, seed, 0); return g; };
    const a = shot(w), b = shot(0), lum = (g, [x, y]) => { const d = g.getImageData(Math.round((x - bay.x0) * K), Math.round((y - bay.top) * K), 1, 1).data; return d[0] + d[1] + d[2]; };
    return pts.map(p => lum(a, p) / lum(b, p));
  };
  window.shellBox = bay => { const e = roomEye(bay), [bx0, by0] = roomInto(e, bay.x0, bay.top), [bx1, by1] = roomInto(e, bay.x1, bay.floor); return { bx0, by0, bx1, by1 }; };
};
const WIDE = { x0: 0, x1: 360, top: 0, floor: 100 };

test("at the most wear the back wall's lower corners keep some of their light: the grime stacks to no more than ROOM_GRIME_MAX (#1460)", async () => {
  const { ev, done } = await open({ scope: 'full' });
  await ev(shellKit);
  const r = await ev(bay => { const { bx0, bx1, by1 } = shellBox(bay); return { left: wearLeft(bay, 'Eros Old Town', 1, [[bx0 + 1, by1 - 1.5], [bx1 - 1, by1 - 1.5]]), max: ROOM_GRIME_MAX }; }, WIDE);
  for (const k of r.left) assert.ok(k >= 1 - r.max - 0.04, `a corner keeps ${k.toFixed(2)} of its light, not under ${(1 - r.max).toFixed(2)}`);
  await done();
});

test('the side walls are grimed along their sloped foot, to the back as at the front; the floor darkens along the side walls too (#1460)', async () => {
  const { ev, done } = await open({ scope: 'full' });
  await ev(shellKit);
  const r = await ev(bay => {
    const { bx0, by1 } = shellBox(bay), F = bay.floor, along = u => [bay.x0 + (bx0 - bay.x0) * u, F + (by1 - F) * u];
    const wall = wearLeft(bay, 'ship', 1, [0.15, 0.5, 0.85].map(u => { const [x, y] = along(u); return [x + 0.6, y - 3]; }));  // just over the foot, on the side wall
    const y = F - (F - by1) * 0.5, [ex] = along(0.5), floor = wearLeft(bay, 'ship', 1, [[ex + 2, y], [(bay.x0 + bay.x1) / 2, y]]);  // the floor at its side edge and in its middle
    return { wall, floor };
  }, WIDE);
  for (const [i, k] of r.wall.entries()) assert.ok(k < 0.8, `the side wall's foot, ${['front', 'middle', 'back'][i]}: ${k.toFixed(2)} of its light`);
  assert.ok(Math.max(...r.wall) - Math.min(...r.wall) < 0.06, `as dark at the back as at the front: ${r.wall.map(k => k.toFixed(2))}`);
  assert.ok(r.floor[0] < r.floor[1] - 0.15, `the floor darker at its side edge than in its middle: ${r.floor.map(k => k.toFixed(2))}`);
  await done();
});
