'use strict';

// A journey (tests/journey.js, #1329): the gunner keeps the guns on a burn (docs/superpowers/specs/2026-11-28-gunner-keeps-the-guns-design.md), all through
// the interface after setup. The slot's downtime tags are drawn on the cutaway's canvas, so setup opens the slot's downtime scene, as a click on its tag does
// (shiplife.js downtimeOffers); the hand presses "Keep the guns" in it and reads the Weapons console's Gun trim row before and after.

const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const { open, closeBrowser } = require('./helpers');
const { waitText, button } = require('./journey');

after(closeBrowser);

const slot = () => {
  startGame({ slot: 1, background: 'earth', captain: 'Sam Rowe', mode: 'hired', post: 'gunner', captainKey: 'hester' }); while (G.dialog) finishEvent();
  const st = G.state; st.tutorial = null; st.story.next = 1e9; hired().raidTold = true; hired().guns = { trim: 0.1 };
  uatBurn('Ceres Station', 'pallas'); G.transit.times = []; G.transit.event = null; G.dialog = null;
  const e = downtimeScene(); openEvent({ ...e, choices: e.choices.filter(c => c.label === ACTIVITIES.guns.label) });
};

test('journey: on a burn, keep the guns, and see the Weapons console\'s trim come up', async () => {
  const { page, ev, errors, done } = await open({ seed: 1 });
  await ev(slot);
  const pick = page.locator('#panel [data-action="choose"]').first();
  const before = (await pick.innerText()).trim();
  assert.match(before, /Keep the guns/, 'the slot offers it');
  assert.match(before, /wander/i, 'and says the guns are wandering');
  await pick.click();
  await waitText(page, /target plate/i);
  await button(page, /^Continue$/);
  await page.locator('#bkeys [data-bst="weapons"]').click();
  const row = page.locator('#bsheet .con-read', { hasText: 'Gun trim' });
  await row.waitFor({ state: 'visible', timeout: 20000 });
  const after = (await row.innerText()).trim();
  assert.doesNotMatch(after, /wander/i, `the guns are no longer wandering: ${after}`);
  assert.deepEqual(errors, []);
  await done();
});
