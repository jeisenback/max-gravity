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

// ---------- the clerk's lead at a landing, the Missions page and the pitch (#1419) ----------

test('a landing with the hand\'s own system down offers the clerk\'s lead; taking it puts a part job on the Missions page, and leaving it adds nothing', async () => {
  const { ev, errors, done } = await open();
  await ev(helpers);
  const r = await ev(() => {
    const st = setup('gunner', 'fire'), h = hired(), planet = currentPlanet(), out = {};
    due(); h.partsAt = st.day;  // the yard's own parts scene already offered today: only the lead
    G.portOffers = []; landingScenesOpen(); Mods.emit('landed', planet); landingScenesPlay();
    const title = sceneSay('scene:parts', 'lead.title'), offer = (G.portOffers || []).find(o => o.ev && o.ev.title === title);
    out.offered = !!offer;
    const lead = () => partLeadEvent(planet, 'fire');
    let e = lead(); openEvent(e); UI.act('choose', e.choices.findIndex(c => c.label === sceneSay('scene:parts', 'lead.take.label'))); while (G.dialog) finishEvent();
    out.away = h.away.map(a => [a.tpl, a.sys]);
    out.page = awayHtml(); out.title = fill2(jobTitle(awayJob(h.away[0])), h.away[0].ctx);
    h.away = Array.from({ length: AWAY_MAX }, () => ({ tpl: 'other' })); const take = lead().choices[0]; out.fullCan = take.can(); out.fullWhy = take.why(); out.fullLine = sceneSay('scene:parts', 'lead.full');
    h.away = []; e = lead(); openEvent(e); UI.act('choose', e.choices.findIndex(c => c.label === sceneSay('scene:parts', 'lead.leave.label'))); while (G.dialog) finishEvent();
    out.left = h.away.length;
    out.never = Array.from({ length: 200 }, () => { const o = awayOffer(); return o && o.tpl; }).filter(t => t === 'part').length;
    return out;
  });
  await done();
  assert.ok(r.offered, 'the clerk\'s scene waits on the view');
  assert.deepEqual(r.away, [['part', 'fire']]);
  assert.ok(r.page.includes(r.title) && /Put it to the captain/.test(r.page), 'on the Missions page, to put to the captain');
  assert.equal(r.left, 0, 'leaving it adds nothing');
  assert.equal(r.fullCan, false, 'no taking a name past AWAY_MAX'); assert.equal(r.fullWhy, r.fullLine);
  assert.equal(r.never, 0, 'a contact never offers the part job');
  assert.deepEqual(errors, []);
});

test('the part job is pitched and booked as any away job', async () => {
  const { ev, errors, done } = await open();
  await ev(helpers);
  const r = await ev(() => {
    const st = setup('gunner', 'fire'), h = hired(); due();
    const a = partLead(st, h, 'fire', st.day); h.away = [a];
    const e = pitchScene(a), real = Math.random; G.dialog = { event: e, choices: e.choices };
    let first = true; Math.random = () => { if (first) { first = false; return 0.01; } return real(); };
    try { chooseEvent(0); } finally { Math.random = real; }
    G.dialog = null;
    return { booked: a.booked, sid: currentPlan().sid === a.sid, planet: currentPlan().planet === a.planet };
  });
  await done();
  assert.deepEqual(r, { booked: true, sid: true, planet: true });
  assert.deepEqual(errors, []);
});

// ---------- the breaker's lot (#1420) ----------

// A booked part job at Ceres Station (an outfitter and a yard), the hand there, the job's first scene open; `play(rolls, picks)` chooses by label with
// Math.random set to each roll in turn, and returns what the ship's money, the fitted part and the hand came to.
const farEnd = () => {
  window.atLot = (cond = 60) => {
    const st = setup('gunner', 'fire'), h = hired(); due();
    st.condition.fire = cond;
    const a = partLead(st, h, 'fire', st.day); a.sid = 'ceres'; a.planet = a.ctx.dest = 'Ceres Station'; a.booked = true; h.away = [a];
    st.systemId = 'ceres'; st.planet = 'Ceres Station'; UI.planet = currentPlanet(); G.dialog = null; G.nextEvent = null;
    hired().fund = 50000; st.credits = 1000;
    return a;
  };
  window.play = (a, steps) => {
    const h = hired(), st = G.state, real = Math.random, before = purse(), hurt0 = career().hurtUntil || 0;
    startAway(h, h.away.indexOf(a));
    const texts = [];
    for (const [label, roll] of steps) {
      if (!G.dialog) finishEvent();
      const i = G.dialog.choices.findIndex(c => c.label.startsWith(label));
      let first = true; Math.random = () => { if (first) { first = false; return roll; } return real(); };  // the check's roll only: a constant one hangs the name pickers
      try { UI.act('choose', i); } finally { Math.random = real; }
      texts.push(document.getElementById('event-result').textContent);
      finishEvent();
    }
    while (G.dialog) finishEvent();
    return { paid: before - purse(), part: st.parts && st.parts.fire, cond: st.condition.fire, argued: h.partsArgued, hurt: (career().hurtUntil || 0) > hurt0, texts, purse: purse() };
  };
};

test('a won haggle fits the used part with its quirk and history, charges the lead\'s price, and marks the part the hand\'s; a lost one fits it at the full used price', async () => {
  const { ev, errors, done } = await open();
  await ev(helpers); await ev(farEnd);
  const r = await ev(() => {
    let a = atLot(); const won = play(a, [['Go over it', 0.01], ['Talk her down', 0.01]]), price = a.price, quirk = a.quirk.id;
    a = atLot(); const full = partPrice(60, 'used'), lost = play(a, [['Go over it', 0.01], ['Talk her down', 0.99]]);
    a = atLot(); const keen = play(a, [['Go over it', 0.99], ['Talk her down', 0.01]]);
    return { won, price, quirk, full, lost, keen, restore: PART_SOURCES.used.restore };
  });
  await done();
  assert.equal(r.won.part.source, 'used'); assert.equal(r.won.part.quirk.id, r.quirk, 'the lead\'s part, its quirk and history');
  assert.equal(r.won.paid, r.price, 'the lead\'s price, from the ship\'s money');
  assert.equal(r.won.cond, r.restore, 'the system back to what a used part restores');
  assert.equal(r.won.argued.sys, 'fire', 'the hand\'s part: the captain\'s regard rides on it');
  assert.equal(r.lost.paid, r.full, 'a lost haggle: the full used price'); assert.equal(r.lost.part.source, 'used');
  assert.equal(r.keen.paid, r.full, 'a lost inspection: the breaker saw you wanted it, and the price is the full one');
  assert.deepEqual(errors, []);
});

test('pulling it yourself: a win fits it for less, a loss hurts the hand and fits and charges nothing; walking away does nothing', async () => {
  const { ev, errors, done } = await open();
  await ev(helpers); await ev(farEnd);
  const r = await ev(() => {
    let a = atLot(); const want = Math.round(a.price * PART_HUNT.PULL / PART_HUNT.DISCOUNT), won = play(a, [['Go over it', 0.01], ['Pull it out', 0.01]]);
    a = atLot(); const lost = play(a, [['Go over it', 0.01], ['Pull it out', 0.99]]);
    a = atLot(); const walk0 = play(a, [['Walk away', 0.5]]);
    a = atLot(); const walk1 = play(a, [['Go over it', 0.01], ['Walk away', 0.5]]);
    return { want, won, lost, walk0, walk1 };
  });
  await done();
  assert.equal(r.won.paid, r.want, 'the pull price'); assert.equal(r.won.part.source, 'used');
  assert.equal(r.lost.hurt, true); assert.equal(r.lost.paid, 0); assert.equal(r.lost.part, undefined, 'nothing fitted'); assert.equal(r.lost.cond, 60);
  for (const w of [r.walk0, r.walk1]) { assert.equal(w.paid, 0); assert.equal(w.part, undefined); assert.equal(w.cond, 60); }
  assert.deepEqual(errors, []);
});

test('no sale when the system is already as good as the part; with too little in the ship\'s money the breaker says so; neither fits or charges, and the money is never negative', async () => {
  const { ev, errors, done } = await open();
  await ev(helpers); await ev(farEnd);
  const r = await ev(() => {
    let a = atLot(PART_SOURCES.used.restore); const nosale = play(a, [['Go over it', 0.01], ['Talk her down', 0.01]]);
    a = atLot(); hired().fund = 0; G.state.credits = 0; const short = play(a, [['Go over it', 0.01], ['Talk her down', 0.01]]);
    return { nosale, short, nosaleText: sceneSay('scene:parts', 'lead.nosale', { part: 'fire control' }), shortStart: sceneSay('scene:parts', 'lead.short', { price: 'X' }).split('X')[0] };
  });
  await done();
  assert.equal(r.nosale.paid, 0); assert.equal(r.nosale.part, undefined); assert.equal(r.nosale.texts[1], r.nosaleText);
  assert.equal(r.short.paid, 0); assert.equal(r.short.part, undefined); assert.ok(r.short.texts[1].startsWith(r.shortStart), r.short.texts[1]); assert.ok(r.short.purse >= 0);
  assert.deepEqual(errors, []);
});

test('a part job past its until day leaves the Missions page, as other away jobs do', async () => {
  const { ev, errors, done } = await open();
  await ev(helpers);
  const r = await ev(() => {
    const st = setup('gunner', 'fire'), h = hired(); due();
    const a = partLead(st, h, 'fire', st.day); h.away = [a]; st.day = a.until + 1;
    Mods.emit('landed', currentPlanet()); while (G.dialog) finishEvent();
    return { held: h.away.includes(a), page: awayHtml().includes(fill2(jobTitle(awayJob(a)), a.ctx)) };
  });
  await done();
  assert.deepEqual(r, { held: false, page: false });
  assert.deepEqual(errors, []);
});

// ---------- the field repair of the hand's own system (#1421) ----------

test('a gunner\'s fire-control breakdown calls the gunner, and the careful fix is the hand\'s check: a win is +30, a loss +PART_HUNT.FIX_LOSE, a day\'s work either way; a drive breakdown is the engineer\'s, as before', async () => {
  const { ev, errors, done } = await open();
  await ev(helpers);
  const r = await ev(() => {
    const roll = (part, x) => {
      setup('gunner', part); uatBurn('Ceres Station', 'pallas'); G.transit.event = null; G.dialog = null; G.state.condition = { [part]: 40 };  // on a burn: the fix takes a watch of it
      const e = breakdownEvent(part), real = Math.random; let first = true;
      Math.random = () => { if (first) { first = false; return x; } return real(); };
      try { e.choices[0].run(); } finally { Math.random = real; }
      return { role: e.choices[0].role, label: e.choices[0].label, rise: G.state.condition[part] - 40 };
    };
    return { won: roll('fire', 0.01), lost: roll('fire', 0.99), drive: roll('drive', 0.99), driveWon: roll('drive', 0.01), lose: PART_HUNT.FIX_LOSE, own: sceneSay('scene:trouble', 'fix.post.label') };
  });
  await done();
  assert.equal(r.won.role, 'gunner', 'the fire control is the gunner\'s'); assert.ok(r.won.label.startsWith(r.own), r.won.label); assert.match(r.won.label, /%/, 'its odds on the label');
  assert.equal(r.won.rise, 30); assert.equal(r.lost.rise, r.lose, 'a lost check: the smaller gain');
  assert.equal(r.drive.role, 'engineer'); assert.equal(r.drive.rise, 30); assert.equal(r.driveWon.rise, 30, 'the drive is not the gunner\'s: as before at any roll');
  assert.deepEqual(errors, []);
});

test('a lead offered at a port is not offered there again that day, taken or left; the next day it can be (#1436)', async () => {
  const { ev, errors, done } = await open();
  await ev(helpers);
  const r = await ev(() => {
    const st = setup('gunner', 'fire'), h = hired(), planet = currentPlanet(), title = sceneSay('scene:parts', 'lead.title');
    due(); h.partsAt = st.day;  // the yard's own scene already offered today: only the lead
    const land = () => { G.portOffers = []; landingScenesOpen(); Mods.emit('landed', planet); landingScenesPlay(); return (G.portOffers || []).some(o => o.ev && o.ev.title === title); };
    const first = land();
    const again = land();  // left untaken (Leave it, or the tag lapsing): the same day, the same port
    const due2 = partLeadDue(st, h, planet, st.day);
    return { first, again, due2, nextDay: (() => { for (let i = 0; i < 40; i++) { st.day++; if (partLeadDue(st, h, planet, st.day)) return true; } return false; })() };
  });
  await done();
  assert.equal(r.first, true, 'the first landing offers it');
  assert.equal(r.again, false, 'not a second time that day');
  assert.equal(r.due2, null);
  assert.equal(r.nextDay, true, 'a later day can offer it again');
  assert.deepEqual(errors, []);
});
