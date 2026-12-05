'use strict';

// Small things move (#1446, look.md rule 13), in the page: a port's rooms move with the clock, and hold still under reduced motion.

const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const { open, closeBrowser } = require('./helpers');

after(closeBrowser);

test('a port holds still under reduced motion, and moves without it (#1446)', async () => {
  const { ev, done } = await open({ scope: 'full' });
  const r = await ev(() => {
    startGame({ slot: 1, background: 'earth', captain: 'Sam Rowe', mode: 'hired', post: 'gunner', captainKey: 'hester' }); while (G.dialog) finishEvent();
    const st = G.state; st.story.next = 1e9; st.tutorial = null;
    const shot = (planet, sys, time) => {
      st.systemId = sys; st.planet = planet; UI.planet = currentPlanet(); G.mode = 'landed'; G.portWalkers = null;
      const p = currentPlanet(), layout = portLayout(p, st), now = portViewNow(p, layout), c = document.createElement('canvas'); c.width = 1280; c.height = 800;
      drawPortView(c.getContext('2d'), 1280, 800, layout, time, 14, [], now.look, portCamera(layout, 1280, 800, 0));
      return c.toDataURL();
    };
    const out = {};
    try {
      for (const [planet, sys] of [['Earth', 'earth'], ['Ceres Station', 'ceres'], ['Eros Old Town', 'eros']]) {
        Settings.reduceMotion = true; const a = shot(planet, sys, 1000), b = shot(planet, sys, 7300);
        Settings.reduceMotion = false; const c = shot(planet, sys, 1000), d = shot(planet, sys, 7300);
        out[sys] = { held: a === b, moves: c !== d };
      }
    } finally { Settings.reduceMotion = false; }
    return out;
  });
  for (const [sys, v] of Object.entries(r)) {
    assert.ok(v.held, `${sys}: the same picture at two times under reduced motion`);
    assert.ok(v.moves, `${sys}: different without it`);
  }
  await done();
});
