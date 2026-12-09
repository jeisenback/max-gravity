'use strict';

// The port view's camera (#1188, docs/superpowers/specs/2026-12-02-eros-port-view-design.md): at a port too wide for the view the player pans it, by the
// arrow keys or a drag, and a scene opening moves it to where it happens; under reduced motion it cuts. A port that fits does not move. The wide port here
// is the Ring's layout widened, with a room at its far end, until Eros's is built.

const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const { open, closeBrowser, frames } = require('./helpers');

after(closeBrowser);

const landed = (wide) => {
  startGame({ slot: 1, background: 'earth', captain: 'Sam Rowe', mode: 'hired', post: 'gunner', captainKey: 'hester' }); while (G.dialog) finishEvent();
  if (wide) PORT_LAYOUTS.Earth = { ...PORT_LAYOUTS.Earth, width: 2600, rooms: [...PORT_LAYOUTS.Earth.rooms, { id: 'far', label: 'Far end', level: 0, x0: 2300, x1: 2600, kind: 'bunks', stage: 2450 }] };
  G.state.story.next = 1e9; G.portHour = 12; G.portWalkers = null; G.portPan = null; UI.act('closePage');
};
const canvas = page => page.evaluate(() => { const r = document.getElementById('vs').getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; });

test('at a port too wide for the view, the arrow keys and a drag pan it within its ends, a drag opens nothing, and reduced motion cuts', async () => {
  const { page, ev, errors, done } = await open({ viewport: { width: 1440, height: 900 } });
  await ev(landed, true);
  await frames(page, 3);
  const pan0 = await ev(() => G.portPan && { ...G.portPan });
  assert.ok(pan0, 'a wide port has a pan'); assert.equal(pan0.to, 0, 'from the near end');
  for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowRight');
  assert.equal(await ev(() => G.portPan.to), await ev(() => 3 * PORT_PAN_STEP), 'three presses, three steps');
  await ev(() => { Settings.reduceMotion = true; });
  await frames(page, 2);
  const cut = await ev(() => ({ at: G.portPan.at, to: G.portPan.to }));
  assert.equal(cut.at, cut.to, 'reduced motion: the view is where it is going');
  // a drag: 300 px left moves the view 300 px' worth along, and opens nothing under the pointer when let go
  const c = await canvas(page), before = await ev(() => ({ to: G.portPan.to, tab: UI.tab, open: UI.pageOpen }));
  await page.mouse.move(c.x + 800, c.y + c.h * 0.6); await page.mouse.down(); await page.mouse.move(c.x + 650, c.y + c.h * 0.6, { steps: 4 }); await page.mouse.move(c.x + 500, c.y + c.h * 0.6, { steps: 4 }); await page.mouse.up();
  await frames(page, 2);
  const after = await ev(() => ({ to: G.portPan.to, zoom: portCamera(portLayout(currentPlanet(), G.state), document.getElementById('vs').clientWidth, document.getElementById('vs').clientHeight, G.portPan.at).zoom, tab: UI.tab, open: UI.pageOpen, dialog: !!G.dialog }));
  assert.ok(Math.abs(after.to - before.to - 300 / after.zoom) < 1, `the drag moved it ${after.to - before.to}, against ${300 / after.zoom}`);
  assert.deepEqual([after.tab, after.open, after.dialog], [before.tab, before.open, false], 'letting go of a drag opens nothing');
  // held past the far end, it stops there
  for (let i = 0; i < 40; i++) await page.keyboard.press('ArrowRight');
  const end = await ev(() => { const v = document.getElementById('vs'); return { to: G.portPan.to, max: portCamera(portLayout(currentPlanet(), G.state), v.clientWidth, v.clientHeight, 0).max }; });
  assert.equal(end.to, end.max, 'clamped at the far end');
  await ev(() => { Settings.reduceMotion = false; });
  assert.deepEqual(errors, []);
  await done();
});

test('a scene opening on a wide port moves the view to where it happens; at the Ring, which fits, the keys move nothing', async () => {
  const { page, ev, errors, done } = await open({ viewport: { width: 1440, height: 900 } });
  await ev(landed, true);
  await frames(page, 2);
  await ev(() => { openEvent({ title: 'At the far end', text: 'x', place: 'far', personal: true, choices: [{ label: 'Leave it', keep: true, run: () => null }] }); });
  await frames(page, 2);
  const r = await ev(() => { const v = document.getElementById('vs'), cam = portCamera(portLayout(currentPlanet(), G.state), v.clientWidth, v.clientHeight, 0); return { to: G.portPan.to, want: Math.max(cam.min, Math.min(cam.max, 2450 - v.clientWidth / cam.zoom / 2)) }; });
  assert.ok(Math.abs(r.to - r.want) < 1, `centred on the scene's place: ${r.to} against ${r.want}`);
  await ev(() => { while (G.dialog) finishEvent(); });
  // the Ring as it is
  const ring = await open({ viewport: { width: 1440, height: 900 } });
  await ring.ev(landed, false);
  await frames(ring.page, 3);
  const boxes = await ring.ev(() => JSON.stringify(G.portRooms.filter(b => b.id).map(b => [b.id, Math.round(b.x)])));
  await ring.page.keyboard.press('ArrowRight'); await ring.page.keyboard.press('ArrowRight');
  await frames(ring.page, 3);
  assert.equal(await ring.ev(() => G.portPan), null, 'no pan at a port that fits');
  assert.equal(await ring.ev(() => JSON.stringify(G.portRooms.filter(b => b.id).map(b => [b.id, Math.round(b.x)]))), boxes, 'the Ring draws where it did');
  assert.deepEqual(ring.errors, []);
  await ring.done();
  assert.deepEqual(errors, []);
  await done();
});

test('a drag with the right button, or one let go outside the view, swallows no later click: the next left click on the rail opens its page', async () => {
  const { page, ev, errors, done } = await open({ viewport: { width: 1440, height: 900 } });
  await ev(landed, true);
  await frames(page, 3);
  const c = await canvas(page);
  await page.mouse.move(c.x + 800, c.y + c.h * 0.6); await page.mouse.down({ button: 'right' }); await page.mouse.move(c.x + 500, c.y + c.h * 0.6, { steps: 6 }); await page.mouse.up({ button: 'right' });
  const panned = await ev(() => G.portPan.to);
  await page.getByRole('button', { name: /^Missions$/ }).click(); await frames(page, 2);
  const r = await ev(() => ({ tab: UI.tab, open: UI.pageOpen }));
  assert.equal(panned, 0, 'a right-button drag does not pan');
  assert.deepEqual(r, { tab: 'missions', open: true }, 'the rail\'s click went through');
  assert.deepEqual(errors, []);
  await done();
});

test('widening the window keeps the pan within the new far end, so the next press moves the view (#1441)', async () => {
  const { page, ev, errors, done } = await open({ viewport: { width: 1100, height: 900 } });
  await ev(landed, true);
  await frames(page, 2);
  await ev(() => portPanTo(1e9));
  await page.setViewportSize({ width: 1700, height: 900 });
  await frames(page, 2);
  const r = await ev(() => { const v = document.getElementById('vs'); return { to: G.portPan.to, max: portCamera(portLayout(currentPlanet(), G.state), v.clientWidth, v.clientHeight, 0).max }; });
  assert.ok(r.to <= r.max, `the pan ${r.to} past the far end ${r.max}`);
  await page.keyboard.press('ArrowLeft');
  assert.equal(await ev(() => G.portPan.to), r.max - (await ev(() => PORT_PAN_STEP)), 'one press, one step back from the end');
  assert.deepEqual(errors, []);
  await done();
});

test('landing at a site after a wide port leaves no pan behind, so the keys are not swallowed there (#1441)', async () => {
  const { page, ev, errors, done } = await open({ viewport: { width: 1440, height: 900 } });
  await ev(landed, true);
  await frames(page, 2);
  const r = await ev(() => { const had = !!G.portPan; const site = Object.values(sites(G.state))[0]; G.player = null; landAtSite(site); return { had, pan: G.portPan }; });
  assert.ok(r.had, 'the wide port had a pan');
  assert.equal(r.pan, null, 'none at the site');
  assert.deepEqual(errors, []);
  await done();
});
