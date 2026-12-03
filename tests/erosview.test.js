'use strict';

// Eros Old Town's port view (#1424, docs/bible/ports.md, Eros Old Town; the reference cut docs/bible/eros-target.png): one long street, wider than the view,
// so the player pans it (#1188). The lit half from the stalls to the air plant, and past it the closed half, dark at every hour. Its people keep Eros's
// hours, Hob Strand is the air at Eros arc's own, a click on the closed half's people opens their word, and its rooms open their pages.

const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./nodecontext');
const { open, closeBrowser, frames } = require('./helpers');

after(closeBrowser);

const { PORT_LAYOUTS, portCast } = load(['js/util.js', 'js/portview.js'], { Mods: { register() {} } }, ['PORT_LAYOUTS', 'portCast']);
const lay = PORT_LAYOUTS['Eros Old Town'];

test('Eros keeps its own people on its hours: the trust\'s office and the desk by day, the Last Strike into the night, and the closed half\'s resident out in the evening and before morning', () => {
  const at = hour => JSON.parse(JSON.stringify(portCast(lay, hour, [], [], 1))).filter(c => c.kind === 'folk').map(c => c.who);
  assert.ok(['e-clerk', 'e-feld', 'e-hob', 'e-trader'].every(k => at(10).includes(k)) && !at(10).includes('e-resident'), `by day: ${at(10)}`);
  assert.ok(at(20).includes('e-keeper') && at(20).includes('e-resident') && !at(20).includes('e-feld'), `the evening: ${at(20)}`);
  assert.ok(at(4).includes('e-resident') && !at(4).includes('e-keeper'), `before morning: ${at(4)}`);
});

// A hired hand landed at Eros Old Town at `hour`, with the page closed and the view panned to `pan`.
const landed = ([hour, pan]) => {
  startGame({ slot: 1, background: 'earth', captain: 'Sam Rowe', mode: 'hired', post: 'gunner', captainKey: 'hester' }); while (G.dialog) finishEvent();
  const st = G.state; st.story.next = 1e9; st.tutorial = null; st.systemId = 'eros'; st.planet = 'Eros Old Town'; UI.planet = currentPlanet(); G.mode = 'landed';
  Mods.emit('landed', currentPlanet()); while (G.dialog) finishEvent(); G.nextEvent = null; G.portOffers = [];
  G.portHour = hour; G.portWalkers = null; UI.act('closePage'); Settings.reduceMotion = true;
  G.portPan = { at: pan, to: pan };
};

test('a hand landing at Eros sees its street, wider than the view: the stalls, the Last Strike, the air plant and the closed half in that order; each of its people has three words for the day that change by the day; the keeper sells a round, the desk gives jobs, the doctor sees to a hurt', async () => {
  const { page, ev, errors, done } = await open({ viewport: { width: 1440, height: 900 } });
  await ev(landed, [12, 0]);
  await frames(page, 3);
  const r = await ev(() => {
    const st = G.state, planet = currentPlanet(), l = portLayout(planet, st), c = document.getElementById('vs'), folk = k => l.folk.find(f => f.key === k);
    const word = k => portWordEvent(folk(k), portFolkPerson(planet, folk(k)), st), labels = k => word(k).choices.map(x => x.label);
    const texts = {}; for (const f of l.folk) texts[f.key] = [0, 1, 2].map(d => { st.day = d; return word(f.key).text; });
    st.day = 5; st.credits = 50000;
    const out = { view: c.classList.contains('view'), wide: !!G.portPan, order: l.rooms.filter(rm => rm.level === 0).map(rm => rm.id), texts, words: l.folk.map(f => [f.key, (PORT_WORDS[f.key] || []).length]) };
    out.keeper = labels('e-keeper'); out.round = sceneSay('scene:bar-round', 'label', { cost: fmt(roundCost()) });
    out.clerk = labels('e-clerk'); out.jobs = jobBoard().ids.length;
    out.doctorWell = labels('e-doctor'); career().hurtUntil = st.day + 10; out.doctorHurt = labels('e-doctor');
    return out;
  });
  await done();
  assert.deepEqual(errors, []);
  assert.equal(r.view, true); assert.equal(r.wide, true, 'it pans');
  assert.deepEqual(r.order, ['well', 'market', 'yard', 'bar', 'bays', 'clinic', 'fence', 'bunks', 'airplant', 'closed'], 'from the drop to the closed half');
  for (const [k, n] of r.words) assert.equal(n, 3, `${k}: three words`);
  for (const [k, t] of Object.entries(r.texts)) { assert.equal(new Set(t).size, 3, `${k}: a different word each day`); for (const x of t) assert.doesNotMatch(x, /[{}]/, k); }
  assert.ok(r.keeper.includes(r.round), `the keeper's round: ${r.keeper}`);
  assert.equal(r.clerk.length, r.jobs + 1, `the desk's jobs, and leaving them to it: ${r.clerk}`);
  assert.ok(!r.doctorWell.some(l => /seen to/.test(l)) && r.doctorHurt.some(l => /seen to/.test(l)), 'the doctor\'s care while hurt');
});

test('Hob Strand on the view is the air at Eros arc\'s Hob: the same record, with what he remembers', async () => {
  const { ev, errors, done } = await open();
  await ev(landed, [12, 0]);
  const r = await ev(() => {
    const planet = currentPlanet(), f = portLayout(planet, G.state).folk.find(x => x.key === 'e-hob'), arc = arcPerson('hob');
    like(arc, 1, 'You stood by the plant with me.');
    const p = portFolkPerson(planet, f);
    return { same: p === arc, name: `${p.first} ${p.last}`, remembers: (p.memories || []).some(m => /stood by the plant/.test(m.text || m)) };
  });
  await done();
  assert.deepEqual(r, { same: true, name: 'Hob Strand', remembers: true });
  assert.deepEqual(errors, []);
});

test('a click on the closed half\'s resident, and on Hob at the air plant, opens their word for the day', async () => {
  const { page, ev, errors, done } = await open({ viewport: { width: 1440, height: 900 } });
  await ev(landed, [20, 1700]);
  await frames(page, 4);
  const opened = [];
  for (const who of ['e-resident', 'e-hob']) {
    const pt = await ev(k => { const c = document.getElementById('vs').getBoundingClientRect(), b = G.portRooms.find(x => x.who === k); return b && { x: c.left + b.x + b.w / 2, y: c.top + b.y + b.h / 2 }; }, who);
    assert.ok(pt, `${who} is on the view`);
    await page.mouse.click(pt.x, pt.y); await frames(page, 2);
    opened.push(await ev(k => { const e = G.dialog && G.dialog.event, f = portLayout(currentPlanet(), G.state).folk.find(x => x.key === k), p = portFolkPerson(currentPlanet(), f); const ok = !!e && e.title === `${p.first} ${p.last}` && e.text === PORT_WORDS[k][G.state.day % 3].replace(/\{first\}/g, p.first); while (G.dialog) finishEvent(); return ok; }, who));
    await frames(page, 2);
  }
  await done();
  assert.deepEqual(opened, [true, true]);
  assert.deepEqual(errors, []);
});

test('the closed half is dark at noon and at midnight; the lit half is bright at noon and goes down at night', async () => {
  const { page, ev, errors, done } = await open({ viewport: { width: 1440, height: 900 } });
  const light = async hour => {
    await ev(landed, [hour, 1500]);
    await frames(page, 3);
    return ev(() => {
      const c = document.getElementById('vs'), k = c.width / c.clientWidth, g = c.getContext('2d');
      const mean = id => { const b = G.portRooms.find(x => x.id === id), d = g.getImageData(Math.round(b.x * k), Math.round(b.y * k), Math.round(b.w * k), Math.round(b.h * k)).data; let t = 0; for (let i = 0; i < d.length; i += 4) t += d[i] + d[i + 1] + d[i + 2]; return t / (d.length / 4) / 3; };
      return { closed: mean('closed'), lit: mean('fence') };
    });
  };
  const noon = await light(12), night = await light(0);
  await done();
  assert.ok(noon.closed < noon.lit * 0.6, `at noon the closed half (${noon.closed.toFixed(1)}) is darker than the lit half (${noon.lit.toFixed(1)})`);
  assert.ok(night.lit < noon.lit * 0.8, `the lit half goes down at night: ${night.lit.toFixed(1)} against ${noon.lit.toFixed(1)}`);
  assert.ok(night.closed < noon.lit * 0.6, `the closed half is dark at midnight too: ${night.closed.toFixed(1)}`);
  assert.deepEqual(errors, []);
});

test('Eros\'s rooms open their pages: the Last Strike the Bar, the traders\' desk Missions, the stalls the Port page', async () => {
  const { page, ev, errors, done } = await open({ viewport: { width: 1440, height: 900 } });
  await ev(landed, [12, 0]);
  await frames(page, 3);
  const click = async id => {
    const pt = await ev(rid => {
      const c = document.getElementById('vs').getBoundingClientRect(), b = G.portRooms.find(x => x.id === rid), y = b.y + b.h * 0.6;
      const x = [0.15, 0.3, 0.5, 0.7, 0.85].map(f => b.x + b.w * f).find(px => !portFolkAtPoint(G.portRooms, px, y));
      return { x: c.left + x, y: c.top + y };
    }, id);
    await page.mouse.click(pt.x, pt.y); await frames(page, 2);
    const tab = await ev(() => UI.tab);
    await ev(() => UI.act('closePage')); await frames(page, 2);
    return tab;
  };
  assert.deepEqual([await click('bar'), await click('yard'), await click('market')], ['bar', 'missions', 'port']);
  assert.deepEqual(errors, []);
  await done();
});

test('a scene waiting on a room past the edge of the view has its tag inside the view, at the edge nearest the room', async () => {
  const { page, ev, errors, done } = await open({ viewport: { width: 1100, height: 800 } });
  await ev(landed, [12, 0]);
  await ev(() => { Settings.reduceMotion = true; G.portOffers = []; portOfferPut('people', { title: 'Someone at the Last Strike', text: 'x', place: 'bar', personal: true, choices: [{ label: 'A', run: () => 'a' }] }, currentPlanet()); });
  await frames(page, 3);
  const r = await ev(() => { const c = document.getElementById('vs'), t = (G.portOfferBoxes || []).find(b => b.offer && b.offer.label === 'Someone at the Last Strike'), bar = G.portRooms.find(b => b.id === 'bar'); return { w: c.clientWidth, tag: t && { x: t.x, w: t.w }, barRight: bar.x + bar.w }; });
  await done();
  assert.ok(r.barRight > r.w, `the Last Strike runs past the view's edge here: ${r.barRight} against ${r.w}`);
  assert.ok(r.tag, 'its tag is drawn');
  assert.ok(r.tag.x >= 0 && r.tag.x + r.tag.w <= r.w, `inside the view: ${JSON.stringify(r.tag)} in ${r.w}`);
  assert.deepEqual(errors, []);
});

test('the port\'s people move through the motion layer (#1444): a standing trader is not drawn the same over three seconds, and under reduced motion holds still', async () => {
  const { page, ev, errors, done } = await open({ viewport: { width: 1440, height: 900 } });
  const shots = async reduce => {
    await ev(landed, [12, 0]); await ev(r => { Settings.reduceMotion = r; }, reduce);
    await frames(page, 3);
    const out = [];
    for (let i = 0; i < 10; i++) {
      await page.waitForTimeout(300);
      await frames(page, 1);
      out.push(await ev(() => {
        const c = document.getElementById('vs'), k = c.width / c.clientWidth, b = G.portRooms.find(x => x.who === 'e-trader');
        const d = c.getContext('2d').getImageData(Math.round(b.x * k), Math.round(b.y * k), Math.round(b.w * k), Math.round(b.h * k)).data;
        let h = 0; for (let j = 0; j < d.length; j += 4) h = (Math.imul(h, 31) + d[j] + d[j + 1] * 7 + d[j + 2] * 13) | 0; return h;
      }));
    }
    return out;
  };
  const moving = await shots(false), kept = await ev(() => MOTION_STATE.has('e-trader')), still = await shots(true);
  await done();
  assert.ok(kept, 'the trader has a motion state');
  assert.deepEqual(errors, []);
  assert.ok(new Set(moving).size > 1, `the trader moves: ${moving}`);
  assert.equal(new Set(still).size, 1, `under reduced motion the trader holds still: ${still}`);
});
