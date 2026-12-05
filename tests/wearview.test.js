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
