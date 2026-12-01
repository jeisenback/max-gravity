'use strict';

// The part hunt (docs/superpowers/specs/2026-11-29-keeping-up-the-system-design.md, #928): when a lead on a used part is due, and what it holds
// (js/parts.js partLeadDue, partLead; #1418).

const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const { open, closeBrowser } = require('./helpers');

after(closeBrowser);

// A hired hand landed at Earth (an outfitter) in chapter one, with one system run down; `due()` steps the day until a lead is due, at most 40 days.
const helpers = () => {
  window.setup = (post, sys) => {
    startGame({ slot: 1, background: 'earth', captain: 'Sam Rowe', mode: 'hired', post, captainKey: 'hester' }); while (G.dialog) finishEvent();
    const st = G.state; st.story.next = 1e9; st.tutorial = null; G.mode = 'landed'; hired().away = [];
    st.condition = { [sys]: REPAIR_BELOW - 10 };  // the rest whole
    return st;
  };
  window.due = () => { const st = G.state, h = hired(), planet = currentPlanet(); for (let i = 0; i < 40; i++, st.day++) { const s = partLeadDue(st, h, planet, st.day); if (s) return s; } return null; };
};

test('a lead is due for the hand\'s own system when it is down and the port has no used part for it, and not when it is up, the port has one, or a lead is held', async () => {
  const { ev, errors, done } = await open();
  await ev(helpers);
  const r = await ev(() => {
    const st = setup('gunner', 'fire'), h = hired(), planet = currentPlanet(), out = {};
    out.due = due(); const day = st.day;
    out.usedThen = usedPartAt(planet, day, 'fire');
    st.condition.fire = REPAIR_BELOW; out.up = partLeadDue(st, h, planet, day); st.condition.fire = REPAIR_BELOW - 10;
    let d = day; while (!usedPartAt(planet, d, 'fire')) d++;
    out.used = partLeadDue(st, h, planet, d);
    h.away = [partLead(st, h, 'fire', day)]; out.held = partLeadDue(st, h, planet, day); h.away = [];
    h.away = Array.from({ length: AWAY_MAX }, () => ({ tpl: 'other' })); out.full = partLeadDue(st, h, planet, day); h.away = [];
    h.chapter = 2; out.ch2 = partLeadDue(st, h, planet, day); h.chapter = 1;
    return out;
  });
  await done();
  assert.equal(r.due, 'fire', 'the gunner\'s own fire control');
  assert.equal(r.usedThen, null, 'on a day the port has no used part for it');
  assert.equal(r.up, null, 'not at REPAIR_BELOW');
  assert.equal(r.used, null, 'not when the port has a used part for it today');
  assert.equal(r.held, null, 'not twice: a lead for it is held');
  assert.equal(r.full, null, 'not with AWAY_MAX away jobs');
  assert.equal(r.ch2, null, 'chapter one only');
  assert.deepEqual(errors, []);
});

test('a lead is for the hand\'s own post only: a gunner gets none for the drive, an engineer gets one for the drive, and a pilot, whose post works no system, gets none', async () => {
  const { ev, errors, done } = await open({ scope: 'full' });
  await ev(helpers);
  const r = await ev(() => {
    setup('gunner', 'drive'); const gunner = due();
    setup('engineer', 'drive'); const engineer = due();
    setup('pilot', 'fire'); const pilotFire = due();
    setup('pilot', 'drive'); const pilotDrive = due();
    return { gunner, engineer, pilotFire, pilotDrive };
  });
  await done();
  assert.equal(r.gunner, null, 'the drive is not the gunner\'s');
  assert.equal(r.engineer, 'drive');
  assert.equal(r.pilotFire, null, 'not the fire control for a pilot');
  assert.equal(r.pilotDrive, null, 'nor the drive: it is the engineer\'s (partPost)');
  assert.deepEqual(errors, []);
});

test('the lead is a part away job: a used part for the system, a port in reach with an outfitter, the price at the discount, and an until day; drawn again, the same', async () => {
  const { ev, errors, done } = await open();
  await ev(helpers);
  const r = await ev(() => {
    const st = setup('gunner', 'fire'), h = hired(); due();
    const a = partLead(st, h, 'fire', st.day), b = partLead(st, h, 'fire', st.day);
    const dest = SYSTEMS[a.sid].planets.find(p => p.name === a.planet);
    return { a, same: JSON.stringify(a) === JSON.stringify(b), want: Math.round(partPrice(st.condition.fire, 'used') * PART_HUNT.DISCOUNT), outfitter: dest.services.includes('outfitter'), reach: a.sid !== st.systemId && inRange(st.systemId, a.sid), day: st.day };
  });
  await done();
  assert.equal(r.a.tpl, 'part'); assert.equal(r.a.sys, 'fire'); assert.equal(r.a.quirk.system, 'fire');
  assert.equal(r.a.price, r.want, 'the used price at the discount');
  assert.ok(r.outfitter, 'a port with an outfitter'); assert.ok(r.reach, 'another system in reach');
  assert.ok(r.a.until > r.day); assert.equal(r.a.booked, false); assert.equal(r.a.pitched, null);
  for (const k of ['dest', 'system', 'from', 'part', 'quirk', 'price']) assert.ok(r.a.ctx[k], `ctx.${k}`);
  assert.ok(r.same, 'the same lead, drawn again');
  assert.deepEqual(errors, []);
});
