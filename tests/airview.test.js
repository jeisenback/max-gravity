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
  const { ev, done } = await open({ scope: 'full' });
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
  const { ev, done } = await open({ scope: 'full' });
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
  const { ev, done } = await open({ scope: 'full' });
  await ev(kit);
  const r = await ev(() => ({ held: drawIn('galley', shipS({ time: 10 })) === drawIn('galley', shipS({ time: 40 })), moves: drawIn('galley', shipS({ time: 10, still: false })) !== drawIn('galley', shipS({ time: 40, still: false })) }));
  assert.ok(r.held, 'the same picture at two times');
  assert.ok(r.moves, 'and different without it');
  await done();
});
