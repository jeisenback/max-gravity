'use strict';

// Journeys (tests/journey.js) through the part hunt (#1419, #1420): set up with ev() before the first action, then played only through the page.

const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const { open, closeBrowser } = require('./helpers');
const { waitText, button, choose } = require('./journey');

after(closeBrowser);

// A hired gunner landed at Earth with the fire control run down. `won()` makes the first roll after each click a win: a check's roll is its choice's
// first (jobs.js jobStage, awayjobs.js pitchScene), and every other draw stays the seeded one, since a held roll hangs the name pickers. It is called
// last in the setup, since each ev() seeds Math.random again (helpers.js).
const won = () => { const real = Math.random; let armed = false; document.addEventListener('click', () => { armed = true; }, true); Math.random = () => { if (armed) { armed = false; return 0.01; } return real(); }; };
const landed = () => {
  startGame({ slot: 1, background: 'earth', captain: 'Sam Rowe', mode: 'hired', post: 'gunner', captainKey: 'hester' }); while (G.dialog) finishEvent();
  const st = G.state; st.story.next = 1e9; st.tutorial = null; G.mode = 'landed'; hired().away = []; st.condition = { fire: REPAIR_BELOW - 10 };
  return st;
};

test('journey: at a landing, take the clerk\'s lead, and put it to the captain', async () => {
  const { page, ev, errors, done } = await open({ viewport: { width: 1440, height: 900 } });
  await ev(landed);
  const arg = await ev(() => {
    const st = G.state, h = hired(), lead = partLeadEvent(currentPlanet(), 'fire');
    const a = partLead(st, h, 'fire', st.day), odds = PITCH.map(p => pitchOdds(p, a)), best = odds.indexOf(Math.max(...odds));  // the likeliest way of putting it
    UI.act('closePage'); openEvent(lead);
    return { label: pitchScene(a).choices[best].label.split(' [')[0], odds: odds[best] };
  });
  await ev(won);  // last: each ev() seeds Math.random again
  await choose(page, 'Take the name');
  await choose(page, /^Continue$/);
  await button(page, /^Missions$/);
  await button(page, 'Put it to the captain');
  await choose(page, arg.label);
  await choose(page, /^Continue$/);
  await waitText(page, /the captain is flying you there/i);  // the tag is upper case on the page
  assert.deepEqual(errors, []);
  await done();
});

test('journey: at the breaker\'s lot, go over the part, talk her down, and see the fire control rise on the Engine page', async () => {
  const { page, ev, errors, done } = await open({ viewport: { width: 1440, height: 900 } });
  await ev(landed);
  await ev(() => {
    const st = G.state, h = hired();
    st.condition.fire = 60;
    const a = partLead(st, h, 'fire', st.day); a.sid = 'ceres'; a.planet = a.ctx.dest = 'Ceres Station'; a.booked = true; h.away = [a];
    st.systemId = 'ceres'; st.planet = 'Ceres Station'; UI.planet = currentPlanet(); hired().fund = 50000; UI.act('closePage');
  });
  await ev(won);
  await button(page, /^Engine$/);
  await waitText(page, /Fire control\s*60\b/);
  await button(page, /^Missions$/);
  await button(page, 'Go to it');
  await choose(page, 'Go over it');
  await choose(page, /^Continue$/);
  await choose(page, 'Talk her down');
  await choose(page, /^Continue$/);
  await button(page, /^Engine$/);
  await waitText(page, /Fire control\s*90\b/);
  assert.deepEqual(errors, []);
  await done();
});
