'use strict';

// The ship fight on the radar as a scene (js/radarui.js, plan Part 2, #1345): the setting that starts it, real time and its pauses, the timeline, the
// hand's death mid-cycle, a reload mid-fight, Space on a focused button, and an end through shipFightEnd.

const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const { open, closeBrowser } = require('./helpers');

after(closeBrowser);

// A hired game on a burn with an ordinary foe of a kind (as fightui.test.js sets one up), and the fight started as a contact starts it.
const helpers = () => {
  window.radarGame = (shipId = 'raider', post = 'gunner') => {
    __seed(1);
    startGame({ slot: 1, background: 'earth', captain: 'Sam Rowe', mode: 'hired', post, captainKey: 'hester' }); while (G.dialog) finishEvent();
    const st = G.state; st.story.next = 1e9; st.day += 30; hired().raidTold = true;
    uatBurn('Ceres Station', 'pallas'); G.transit.times = []; G.transit.event = null; G.dialog = null;
    __seed(2);
    if (!window.realMakeEnemy) window.realMakeEnemy = makeEnemy;
    const spare = window.realMakeEnemy({ kind: 'pirate' });
    window.makeEnemy = () => Object.assign(spare, { shipId, armor: SHIPS[shipId].armor, maxArmor: SHIPS[shipId].armor });
    window.rateFoe = s => { s.grade = 0; s.pack = false; return s; };
    return st;
  };
  window.radarBattle = () => { startDuel({ kind: 'pirate' }, false); const e = G.nextEvent; G.nextEvent = null; openEvent(e); return G.radar; };
  window.runQuiet = (g, seconds) => { const real = radarPauses; window.radarPauses = () => []; g.running = true; try { radarRun(g, seconds); } finally { window.radarPauses = real; g.running = false; } };  // fight time with no pause
  window.placeHer = km => { const st = G.radar.s.state; st.ships[1].p = { x: 0, y: km }; st.ships[1].v = { x: 0, y: -RADAR.CLOSING / RADAR.TURN_S }; };
};
const stopped = page => page.waitForFunction(() => G.radar && !G.radar.running && G.radar.why.length, null, { timeout: 30000, polling: 50 });

test('the ship fight is drawn on the radar, with no sensor board', async () => {
  const { ev, errors, done } = await open();
  await ev(helpers);
  const r = await ev(() => { radarGame(); radarBattle(); return { radar: !!document.querySelector('#panel canvas.radar'), board: !!document.querySelector('#panel svg.board'), title: G.dialog.event.title, kind: G.dialog.event.fight.state.kind }; });
  assert.deepEqual(r, { radar: true, board: false, title: 'Battle Stations', kind: 'radar' });
  assert.deepEqual(errors, []);
  await done();
});

test('the opening is short where she is met inside mid range (a patrol), long for a raider met far out', async () => {
  const { ev, done } = await open();
  await ev(helpers);
  const r = await ev(() => {
    radarGame('raider'); const raider = radarBattle().s.state.opening; G.radar = null; G.dialog = null;
    radarGame('cutter'); startShipFight({ kind: 'patrol', gov: 'Arcology Pact', shipId: 'cutter' }, false); const patrol = G.nextEvent.fight.state.opening;
    return { raider, patrol };
  });
  assert.deepEqual(r, { raider: 'long', patrol: 'short' });
  await done();
});

test('pressing play at 16x runs the fight past her arming until she launches, and it pauses then saying so', async () => {
  const { page, ev, errors, done } = await open();
  await ev(helpers);
  await ev(() => { radarGame('corsair'); radarBattle(); placeHer(RADAR.TORP_LAUNCH - 5); });
  assert.equal(await ev(() => G.radar.speed), 16, 'it opens at the fastest speed');
  assert.equal(await ev(() => G.radar.running), false, 'it opens paused');
  await page.click('[data-action="radarPlay"]');
  await stopped(page);
  const r = await ev(() => ({ why: G.radar.why, torps: G.radar.s.state.torps.length, armed: G.radar.feed.some(e => e.kind === 'armed') }));
  assert.deepEqual(r.why, ['launched'], 'her arming does not stop it (the owner, 2026-11-20); her launch does');
  assert.ok(r.armed, 'her arming is on the timeline');
  assert.ok(r.torps > 0, 'her torpedoes are on the radar');
  assert.match(await page.textContent('.radar-sit'), /She's launched\./);
  assert.match(await page.textContent('.radar-last'), /launches\./);
  assert.deepEqual(errors, []);
  await done();
});

test('a pause on a cycle\'s last step still plans the next cycle, so it runs on its own orders', async () => {
  const { ev, done } = await open();
  await ev(helpers);
  const r = await ev(() => {
    radarGame(); radarBattle();
    const g = G.radar, pauses = radarPauses, plan = radarPlan, planned = [];
    window.radarPauses = (prev, next, events) => (next.step === RADAR.SUB ? ['hit'] : pauses(prev, next, events));  // a pause on the cycle's last step
    window.radarPlan = x => { planned.push(x.s.state.step); plan(x); };
    g.running = true; radarRun(g, RADAR.TURN_S);
    window.radarPauses = pauses; window.radarPlan = plan;
    return { sub: RADAR.SUB, step: g.s.state.step, running: g.running, why: g.why, planned };
  });
  assert.deepEqual(r, { sub: r.sub, step: r.sub, running: false, why: ['hit'], planned: [r.sub] });
  await done();
});

test('pressing a speed changes how far a frame advances the fight; the zoom buttons set the reach and auto gives it back', async () => {
  const { page, ev, done } = await open();
  await ev(helpers);
  await ev(() => { radarGame(); radarBattle(); });
  for (const n of [1, 2, 16]) {
    await page.click(`[data-action="radarSpeed"][data-arg="${n}"]`);
    const moved = await ev(() => { const r = G.radar; r.running = true; const t = r.s.state.t; radarTick(0.05); r.running = false; return r.s.state.t - t; });
    assert.ok(Math.abs(moved - 0.05 * n) < 1e-5,  // the clock is kept to a millionth of a second (radarAdvance)
      `at ${n}x a 0.05 s frame is ${0.05 * n} s of fight, not ${moved}`);
  }
  assert.equal(await ev(() => G.radar.drawn.reach), 400, 'her at the long opening is in the widest zoom');
  await page.click('[data-action="radarZoom"][data-arg="50"]');
  assert.equal(await ev(() => { radarTick(0); return G.radar.drawn.reach; }), 50);
  await page.click('[data-action="radarZoom"][data-arg="150"]');
  assert.equal(await ev(() => { radarTick(0); return G.radar.drawn.reach; }), 150);
  await page.click('[data-action="radarZoom"][data-arg="auto"]');
  assert.equal(await ev(() => { placeHer(40); radarTick(0); return G.radar.drawn.reach; }), 50, 'auto: the least zoom that keeps her in view');
  await done();
});

test('the timeline lists the last six events, the rest folded; hovering one rings its spot on the radar, and hovering the radar labels what is there', async () => {
  const { page, ev, done } = await open();
  await ev(helpers);
  await ev(() => {
    radarGame('raider', 'engineer'); radarBattle();  // a post the crew work: the radar's own labels, with no part marks round her
    G.radar.feed = Array.from({ length: 8 }, (_, i) => ({ at: i * 5, cycle: 0, kind: 'miss', text: `Miss number ${i}.`, p: { x: i, y: 100 } }));
    radarTick(0);
  });
  const items = await page.$$eval('.radar-last li', l => l.map(x => x.textContent));
  assert.equal(items.length, 6);
  assert.match(items[0], /Miss number 2\./);
  assert.match(items[5], /0:35 Miss number 7\./);
  assert.match(await page.textContent('.radar-log summary'), /The whole log/);
  await page.locator('canvas.radar').scrollIntoViewIfNeeded();
  await page.hover('.radar-last li:nth-child(6)');
  assert.deepEqual(await ev(() => G.radar.ring.p), { x: 7, y: 100 });
  const box = await page.locator('canvas.radar').boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  assert.match(await ev(() => { radarTick(0); return G.radar.drawn.hover; }), /^Us, heading/);
  await done();
});

test('the hand killed mid-cycle stops the fight at that step and queues the ending', async () => {
  const { page, ev, errors, done } = await open();
  await ev(helpers);
  await ev(() => {
    radarGame(); radarBattle(); placeHer(20); RADAR.HIT_R = 1e3;  // every shot lands, so her first volley hits
    const real = fightTook; window.fightTook = (s, events) => { real(s, events); if (events.some(e => e.who === 'foe' && e.dmg > 0)) handDies(s, 'hurt'); };
  });
  await page.click('[data-action="radarPlay"]');
  await page.waitForFunction(() => !G.radar, null, { timeout: 30000, polling: 50 });
  const r = await ev(() => ({ died: !!hired().died, title: G.dialog && G.dialog.event.title, want: handDeathScene('hurt').title, radar: !!document.querySelector('canvas.radar') }));
  assert.equal(r.died, true);
  assert.equal(r.title, r.want, 'the ending is the scene up now');
  assert.equal(r.radar, false);
  assert.equal(await ev(() => { radarTick(0.05); return G.radar; }), null, 'nothing is left running behind it');
  assert.deepEqual(errors, []);
  await done();
});

test('a reload mid-fight does not save the fight, and the game continues from the last port', async () => {
  const { page, ev, errors, done } = await open({ title: true });
  await ev(helpers);
  await ev(() => {
    radarGame(); uatLand('Ceres Station'); Saves.write(G.state);
    uatBurn('Ceres Station', 'pallas'); G.transit.times = []; G.transit.event = null; G.dialog = null; radarBattle();
  });
  await page.click('[data-action="radarPlay"]'); await page.waitForFunction(() => G.radar.s.state.t > 0, null, { timeout: 30000 });
  await page.reload();
  await page.click('[data-action="menuContinue"]');
  const r = await ev(() => ({ mode: G.mode, planet: G.state.planet, fight: !!(G.dialog && G.dialog.event.fight), radar: G.radar }));
  assert.deepEqual(r, { mode: 'landed', planet: 'Ceres Station', fight: false, radar: null });
  assert.deepEqual(errors, []);
  await done();
});

test('Space on a focused button pauses and resumes the fight and does not also press the button', async () => {
  const { page, ev, done } = await open();
  await ev(helpers);
  await ev(() => { radarGame(); radarBattle(); });
  await page.click('[data-action="radarPlay"]');
  await page.focus('[data-action="radarSpeed"][data-arg="1"]');
  await page.keyboard.press('Space');
  assert.deepEqual(await ev(() => ({ running: G.radar.running, speed: G.radar.speed })), { running: false, speed: 16 });
  await page.focus('[data-action="radarSpeed"][data-arg="2"]');
  await page.keyboard.press('Space');
  assert.deepEqual(await ev(() => ({ running: G.radar.running, speed: G.radar.speed })), { running: true, speed: 16 });
  await done();
});

test('the fight ends in the ship fight\'s ends: a crippled raider goes on to the dead-in-space scene', async () => {
  const { page, ev, errors, done } = await open();
  await ev(helpers);
  await ev(() => { radarGame(); radarBattle(); const f = G.radar.s.state.foes[0]; f.parts.weapons.hp = 0; f.parts.drive.hp = 0; });
  await page.click('[data-action="radarPlay"]');
  await page.waitForFunction(() => !G.radar, null, { timeout: 30000, polling: 50 });
  const r = await ev(() => ({ text: G.dialog.event.text, line: sceneSay('scene:fight', 'end.crippled.grapple'), fight: !!document.querySelector('canvas.radar') }));
  assert.ok(r.text.startsWith(r.line), `the dead-in-space scene, led by the crippled line: ${r.text.slice(0, 200)}`);
  assert.equal(r.fight, false);
  assert.deepEqual(errors, []);
  await done();
});

test('the fight keeps its opening and the last hit on our ship, through the hit that ends it (#1450)', async () => {
  const { ev, errors, done } = await open();
  await ev(helpers);
  const r = await ev(() => {
    radarGame(); radarBattle(); render();  // its page shown: the opening is stamped on the first frame (#1467)
    const g = G.radar, opened = g.opened, hitUs = () => [{ at: g.s.state.t, kind: 'hitUs', side: 'them', foe: 0, part: 'drive', dmg: 4 }];
    G.hullHit = null; radarAfter(g, g.s.state, hitUs());
    const first = G.hullHit && { at: G.hullHit.at, size: G.hullHit.size, now: performance.now() / 1000 };
    const f = g.s.state.foes[0]; f.parts.weapons.hp = 0; f.parts.drive.hp = 0; G.hullHit = null;
    radarAfter(g, g.s.state, hitUs());
    return { opened: typeof opened, first, closed: !G.radar, last: !!G.hullHit };
  });
  assert.equal(r.opened, 'number', 'the opening is kept on the scene');
  assert.ok(r.first && r.first.size > 0 && Math.abs(r.first.at - r.first.now) < 1, `a hit on our drive is kept: ${JSON.stringify(r.first)}`);
  assert.equal(r.closed, true, 'the second step ended the fight');
  assert.equal(r.last, true, 'and its hit is still kept, so it shakes');
  assert.deepEqual(errors, []);
  await done();
});

test("a new game's first fight: the alarm rises once the fight's page shows, after the first officer's word is read (#1467)", async () => {
  const { ev, errors, done } = await open();
  await ev(helpers);
  const r = await ev(() => {
    radarGame(); hired().raidTold = false;
    let fake = 1e6; const real = performance.now; performance.now = () => fake;
    try {
      startDuel({ kind: 'pirate' }, false); const e = G.nextEvent; G.nextEvent = null; openEvent(e);
      const told = !radarShowing(); render(); fake += 5000;  // the word read for five seconds
      for (let k = 0; k < 10 && G.dialog && !radarShowing(); k++) { G.dialog.event.choices[0].run(); finishEvent(); }  // its choice read on, into the fight's page
      render(); const first = shipAlert(G.radar, null, fake / 1000, false).alarm;
      fake += 500; render(); const half = shipAlert(G.radar, null, fake / 1000, false).alarm;
      return { told, showing: radarShowing(), first, half };
    } finally { performance.now = real; }
  });
  assert.equal(r.told, true, 'the explanation shows first');
  assert.equal(r.showing, true, 'then the fight\'s page');
  assert.equal(r.first, 0, 'the alarm starts as the page shows');
  assert.ok(r.half > 0.3 && r.half < 0.7, `and rises over SHIP_ALERT.RISE: ${r.half}`);
  assert.deepEqual(errors, []);
  await done();
});

test('two damaging steps in one frame shake as their two hits together, capped at 1 (#1467)', async () => {
  const { ev, done } = await open();
  await ev(helpers);
  const r = await ev(() => {
    radarGame(); radarBattle();
    const g = G.radar, hitUs = dmg => [{ at: g.s.state.t, kind: 'hitUs', side: 'them', foe: 0, part: 'hull', dmg }];
    let fake = 1e6; const real = performance.now; performance.now = () => fake;
    try {
      G.hullHit = null; radarAfter(g, g.s.state, hitUs(2)); const one = G.hullHit.size;
      G.hullHit = null; radarAfter(g, g.s.state, hitUs(2)); radarAfter(g, g.s.state, hitUs(2)); const two = G.hullHit.size;
      return { one, two };
    } finally { performance.now = real; }
  });
  assert.ok(r.one > 0 && r.one < 0.5, `one hit: ${r.one}`);
  assert.ok(Math.abs(r.two - Math.min(1, 2 * r.one)) < 1e-9, `two in a frame: ${r.two} for ${2 * r.one}`);
  await done();
});

// ---------- the hand's post on the radar (Task 10) ----------

test('the gunner aims by a mark on her contact or by its button; aimed at her lock and fired, the hit lands on her lock', async () => {
  const { page, ev, errors, done } = await open();
  await ev(helpers);
  await ev(() => { radarGame('raider', 'gunner'); radarBattle(); placeHer(8); G.radar.s.state.foes[0].parts.drive.hp = 0; radarTick(0); });
  const mark = await ev(() => G.radar.drawn.marks.find(m => m.part === 'drive'));
  const box = await page.locator('canvas.radar').boundingBox();
  await page.mouse.click(box.x + mark.x, box.y + mark.y);
  assert.deepEqual(await ev(() => G.radar.orders.aim), { foe: 0, part: 'drive' }, 'a click on her drive mark aims there');
  await page.click('[data-action="radarAimPart"][data-arg="0:lock"]');
  assert.deepEqual(await ev(() => G.radar.orders.aim), { foe: 0, part: 'lock' });
  const r = await ev(() => { const g = G.radar, max = g.s.state.foes[0].parts.lock.hp; runQuiet(g, RADAR.TURN_S); return { max, now: g.s.state.foes[0].parts.lock.hp, hits: g.feed.filter(e => e.kind === 'hit').map(e => e.text) }; });
  assert.ok(r.now < r.max, `her lock took the hit: ${r.now} of ${r.max}`);
  assert.ok(r.hits.length && r.hits.every(t => /lock/.test(t)), r.hits.join(' | '));
  assert.deepEqual(errors, []);
  await done();
});

test('shooting down what is coming changes what fires from the next cycle, not this one; hold fire and a torpedo are the gunner\'s too', async () => {
  const { page, ev, done } = await open();
  await ev(helpers);
  await ev(() => { radarGame('raider', 'gunner'); radarBattle(); runQuiet(G.radar, 5 * radarDt()); });
  await page.click('[data-action="radarGun"][data-arg="down"]');
  const r = await ev(() => { const g = G.radar, before = g.s.state.fc; runQuiet(g, (RADAR.SUB - 6) * radarDt()); const late = g.s.state.fc; runQuiet(g, 2 * radarDt()); return { before, late, next: g.s.state.fc, ordered: g.orders.fc }; });
  assert.deepEqual(r, { before: 'gun', late: 'gun', next: 'pdc', ordered: 'pdc' });
  await page.click('[data-action="radarGun"][data-arg="hold"]');
  assert.equal(await ev(() => G.radar.orders.fire), false);
  await page.click('[data-action="radarGun"][data-arg="shoot"]');
  assert.equal(await ev(() => G.radar.orders.fire), true);
  await ev(() => { const st = G.radar.s.state; st.me.launcher = true; st.me.parts.launcher = st.me.parts.launcher || { hp: 10, max: 10 }; st.me.torps = 2; radarTick(0); });
  await page.click('[data-action="radarTorp"]');
  const t = await ev(() => { const g = G.radar; const ordered = g.orders.torp; runQuiet(g, radarDt()); return { ordered, left: g.s.state.me.torps, launched: g.feed.some(e => e.kind === 'launch' && e.side === 'us') }; });
  assert.deepEqual(t, { ordered: 0, left: 1, launched: true });
  await done();
});

test('the pilot drags the burn: outside the wedge it is held to its edge, and it lands within the hand\'s scatter of where it was put', async () => {
  const { page, ev, done } = await open();
  await ev(helpers);
  // our ship opening the range from her, so the order plots a burn back toward her
  const w = await ev(() => { radarGame('raider', 'pilot'); radarBattle(); G.radar.s.state.ships[0].v = { x: 0, y: -0.5 }; radarPlan(G.radar); radarTick(0); return { wedge: G.radar.wedge, geo: G.radar.geo, scatter: radarScatterOf(radarLevels().pilot) }; });
  assert.ok(w.wedge.dir !== null, 'far out, the order plots a burn toward her');
  const box = await page.locator('canvas.radar').boundingBox(), out = (w.wedge.dir + 90) * Math.PI / 180;  // a quarter turn off the plotted line: outside the wedge
  await page.mouse.move(box.x + w.geo.cx + 60 * Math.sin(out), box.y + w.geo.cy - 60 * Math.cos(out));
  await page.mouse.down();
  await page.mouse.up();
  const r = await ev(() => ({ plot: G.radar.hand.plot, burn: G.radar.orders.burn }));
  const edge = (w.wedge.dir + w.wedge.half) % 360, off = d => ((d - edge + 540) % 360) - 180;
  assert.ok(Math.abs(off(r.plot.dir)) < 1e-6, `held to the wedge's edge ${edge}, not ${r.plot.dir}`);
  assert.ok(Math.abs(off(r.burn.dir)) <= w.scatter + 1e-6, `lands within the scatter: ${r.burn.dir}`);
  await done();
});

test('the pilot chooses, when coasting, to turn to her or hold the heading; a post the crew work has no console', async () => {
  const { page, ev, done } = await open();
  await ev(helpers);
  await ev(() => { radarGame('raider', 'pilot'); radarBattle(); G.radar.hand.burn = null; G.radar.orders = radarCompose(G.radar); radarTick(0); });
  await page.click('[data-action="radarCoast"][data-arg="hold"]');
  assert.equal(await ev(() => G.radar.orders.turnTo), null);
  await page.click('[data-action="radarCoast"][data-arg="turn"]');
  assert.equal(await ev(() => { const st = G.radar.s.state; return G.radar.orders.turnTo === radarDir(st.ships[0].p, st.ships[1].p); }), true);
  await ev(() => { G.radar = null; G.dialog = null; radarGame('raider', 'engineer'); radarBattle(); });
  assert.equal(await page.textContent('.radar-post'), '');
  await done();
});

test('an aim at a part she has lost moves to her hull at the next cycle, so the gun does not fire at nothing', async () => {
  const { page, ev, done } = await open();
  await ev(helpers);
  await ev(() => { radarGame('raider', 'gunner'); radarBattle(); placeHer(8); radarTick(0); });  // close in, where her drive is offered
  await page.click('[data-action="radarAimPart"][data-arg="0:drive"]');
  const r = await ev(() => { const g = G.radar; g.s.state.foes[0].parts.drive.hp = 0; const before = { ...g.orders.aim }; runQuiet(g, RADAR.TURN_S); return { before, after: g.orders.aim }; });
  assert.deepEqual(r, { before: { foe: 0, part: 'drive' }, after: { foe: 0, part: 'hull' } });
  await done();
});

// The hand's own bridge (#1376, the owner: the hand can give the order if they want): on the co-op's bridge the page offers the captain's orders and the
// crew's steady call, played from the next cycle; on a captain's ship there is no such row.
test('on their own bridge the hand may give the order, from the next cycle, or leave it to the crew; on a captain\'s ship they may not (#1376)', async () => {
  const { page, ev, done } = await open();
  await ev(helpers); await ev(require('./coop').helpers); await ev(require('./coop').started);
  const theirs = await ev(() => { radarGame(); radarBattle(); return { rows: document.querySelectorAll('[data-action="radarCall"]').length, role: role().captain }; });
  assert.deepEqual(theirs, { rows: 0, role: 'npc' }, 'a captain gives it');
  await ev(() => { coopAt(); uatBurn('Ceres Station', 'pallas'); G.transit.times = []; G.transit.event = null; G.dialog = null; window.makeEnemy = window.realMakeEnemy; radarBattle(); });
  const before = await ev(() => ({ rows: [...document.querySelectorAll('[data-action="radarCall"]')].map(b => b.dataset.arg), on: document.querySelector('[data-action="radarCall"].on').dataset.arg, order: G.radar.crew.order, steady: radarCaptain(G.radar.s.state, 3, { torps: radarProject(G.radar.s.state, {}, 2).impacts }) }));
  assert.deepEqual(before.rows, ['auto', ...['engage', 'hold', 'open', 'break', 'evade']]); assert.equal(before.on, 'auto');
  assert.equal(before.order, before.steady, 'left to the crew, the order is the steady pick');
  const want = before.steady === 'open' ? 'break' : 'open';
  await page.click(`[data-action="radarCall"][data-arg="${want}"]`);
  const set = await ev(() => { const now = G.radar.crew.order; radarPlan(G.radar); return { now, next: G.radar.crew.order, sit: document.querySelector('.radar-sit').textContent }; });
  assert.equal(set.now, before.order, 'not this cycle'); assert.equal(set.next, want, 'from the next cycle');
  await page.click('[data-action="radarCall"][data-arg="auto"]');
  const back = await ev(() => { radarPlan(G.radar); const st = G.radar.s.state; return { call: G.radar.call, order: G.radar.crew.order, steady: radarCaptain(st, 3, { torps: radarProject(st, {}, 2).impacts }) }; });
  assert.equal(back.call, null); assert.equal(back.order, back.steady, 'back to the crew\'s steady call');
  await done();
});

// ---------- the gunner's urge to run (docs/superpowers/specs/2026-12-31-radar-legibility-design.md) ----------

test('the gunner urges the captain to run: asked once a cycle, rolled at its end, and taken it stands as break off', async () => {
  const { page, ev, done } = await open();
  await ev(helpers);
  await ev(() => { radarGame('raider', 'gunner'); radarBattle(); radarTick(0); });
  assert.match(await page.textContent('[data-action="radarUrge"]'), /about \d+% the captain agrees/);
  await page.click('[data-action="radarUrge"]');
  assert.equal(await page.locator('[data-action="radarUrge"]').count(), 0, 'once a cycle');
  assert.match(await page.textContent('.radar-post'), /Put to the captain/);
  const r = await ev(() => { const g = G.radar, c = g.s.state.cycle, real = Math.random; Math.random = () => 0; try { runQuiet(g, RADAR.SUB * radarDt()); } finally { Math.random = real; } return { took: g.urge.took, standing: g.standing, order: g.crew.order, rolled: g.urge.cycle === c, said: g.feed.some(e => e.kind === 'urge') }; });
  assert.deepEqual(r, { took: true, standing: 'break', order: 'break', rolled: true, said: true });
  await done();
});

test('refused, the order stands, the fight does not pause for it, and the button is there again beside her answer', async () => {
  const { page, ev, done } = await open();
  await ev(helpers);
  await ev(() => { radarGame('raider', 'gunner'); radarBattle(); radarTick(0); });
  await page.click('[data-action="radarUrge"]');
  const r = await ev(() => { const g = G.radar, real = Math.random, order = g.crew.order; Math.random = () => 0.999; try { g.running = true; radarRun(g, RADAR.SUB * radarDt()); } finally { Math.random = real; } const out = { took: g.urge.took, standing: g.standing, running: g.running, same: g.crew.order === order }; g.running = false; radarTick(0); return out; });
  assert.deepEqual(r, { took: false, standing: null, running: true, same: true });
  assert.match(await page.textContent('.radar-post'), /The captain said no\./);
  assert.equal(await page.locator('[data-action="radarUrge"]').count(), 1, 'she may be asked again this cycle, the one her answer came in');
  await ev(() => { runQuiet(G.radar, RADAR.SUB * radarDt()); radarTick(0); });
  assert.doesNotMatch(await page.textContent('.radar-post'), /The captain said no/, 'her answer shows for the one cycle');
  await done();
});

test('asked while paused, the urge is rolled once, at the end of that cycle', async () => {
  const { page, ev, done } = await open();
  await ev(helpers);
  await ev(() => { radarGame('raider', 'gunner'); radarBattle(); radarTick(0); });
  assert.equal(await ev(() => G.radar.running), false);
  await page.click('[data-action="radarUrge"]');
  const r = await ev(() => {
    const g = G.radar, real = Math.random, asked = g.urge.cycle, before = g.urge.took;
    Math.random = () => 0.999; try { runQuiet(g, RADAR.SUB * radarDt()); } finally { Math.random = real; }
    const first = g.urge.took;
    Math.random = () => 0; try { runQuiet(g, RADAR.SUB * radarDt()); } finally { Math.random = real; }
    return { before, first, after: g.urge.took, cycle: g.urge.cycle === asked, standing: g.standing, said: g.feed.filter(e => e.kind === 'urge').length };
  });
  assert.deepEqual(r, { before: null, first: false, after: false, cycle: true, standing: null, said: 1 });
  await done();
});

test('on their own bridge the hand gives the order and has no urge to make', async () => {
  const { ev, done } = await open();
  await ev(helpers); await ev(require('./coop').helpers); await ev(require('./coop').started);
  const r = await ev(() => { radarGame(); coopAt(); uatBurn('Ceres Station', 'pallas'); G.transit.times = []; G.transit.event = null; G.dialog = null; window.makeEnemy = window.realMakeEnemy; radarBattle(); radarTick(0);
    const before = !!G.radar.urge; radarUrgeAsk(G.radar); return { role: role().captain, urge: document.querySelectorAll('[data-action="radarUrge"]').length, calls: document.querySelectorAll('[data-action="radarCall"]').length, asked: !!G.radar.urge || before }; });
  assert.deepEqual(r, { role: 'you', urge: 0, calls: 6, asked: false });
  await done();
});

// ---------- the gunner's console: three choices, and parts close in (the same spec) ----------

// A second ship of hers, `km` out on a bearing off the first, as a pair is met.
const consort = () => { window.addConsort = km => { const st = G.radar.s.state; st.foes.push(JSON.parse(JSON.stringify(st.foes[0]))); st.types.push(st.types[0]); st.foeOrders.push(st.foeOrders[0] || null);
  const ship = JSON.parse(JSON.stringify(st.ships[1])); ship.p = { x: km * 0.5, y: km * 0.866 }; ship.v = { x: 0, y: 0 }; st.ships.push(ship); radarPlan(G.radar); radarTick(0); }; };

test('the gunner picks one of three: shoot her, shoot down what is coming, or hold fire, each with its cost beside it', async () => {
  const { page, ev, done } = await open();
  await ev(helpers);
  await ev(() => { radarGame('raider', 'gunner'); radarBattle(); runQuiet(G.radar, 5 * radarDt()); radarTick(0); });
  const rows = await page.$$eval('.radar-post [data-action="radarGun"]', l => l.map(b => [b.dataset.arg, b.classList.contains('on'), b.closest('.radar-choice').textContent]));
  assert.deepEqual(rows.map(x => x[0]), ['shoot', 'down', 'hold']);
  assert.deepEqual(rows.map(x => x[1]), [true, false, false], 'shoot her is on at the start');
  assert.match(rows[0][2], /\d+ to \d+% to hit at \d+ km, \+[\d.]+ heat a shot|the gun (bears by the cycle's end|doesn't bear)/);
  assert.match(rows[1][2], /\d+ inbound, first in|Nothing inbound/);
  assert.match(rows[2][2], /heat [\d.]+ of 5, cooling/);
  await page.click('[data-action="radarGun"][data-arg="down"]');
  assert.deepEqual(await ev(() => ({ fc: G.radar.orders.fc })), { fc: 'pdc' });
  await page.click('[data-action="radarGun"][data-arg="hold"]');
  assert.deepEqual(await ev(() => ({ fc: G.radar.orders.fc, fire: G.radar.orders.fire })), { fc: 'gun', fire: false });
  await page.click('[data-action="radarGun"][data-arg="shoot"]');
  assert.deepEqual(await ev(() => ({ fc: G.radar.orders.fc, fire: G.radar.orders.fire })), { fc: 'gun', fire: true });
  assert.equal(await page.locator('.radar-read').count(), 0, 'the readout row is gone; its numbers sit by the choices');
  await done();
});

test('shooting at her hull by default; a part is offered only once she is close enough for it to count, with what it stops', async () => {
  const { page, ev, done } = await open();
  await ev(helpers);
  const parts = () => page.$$eval('.radar-post [data-action="radarAimPart"]', l => l.map(b => b.dataset.arg));
  await ev(() => { radarGame('raider', 'gunner'); radarBattle(); placeHer(160); radarTick(0); });
  assert.match(await page.textContent('.radar-at'), /Shooting at: .*hull/i);
  assert.deepEqual(await parts(), [], 'far out, only her hull');
  await ev(() => { placeHer(RADAR.GUN_RANGE - 5); radarTick(0); });
  assert.deepEqual(await parts(), ['0:hull', '0:weapons'], 'inside her gun range, her weapons');
  assert.match(await page.textContent('.radar-at'), /stops her guns/);
  await ev(() => { placeHer(RADAR.AIM_BANDS[1][0] - 2); radarTick(0); });
  assert.deepEqual(await parts(), ['0:hull', '0:weapons', '0:drive', '0:lock'], 'close in, the parts that take full damage there (a raider has no launcher)');
  const at = await page.textContent('.radar-at');
  for (const w of ['stops her guns', 'stops her chasing and coming alongside', 'stops her boarding']) assert.match(at, new RegExp(w));
  await page.click('[data-action="radarAimPart"][data-arg="0:drive"]');
  assert.deepEqual(await ev(() => G.radar.orders.aim), { foe: 0, part: 'drive' });
  await done();
});

test('aimed at a part as she opens the range, the aim stays and still shows', async () => {
  const { page, ev, done } = await open();
  await ev(helpers);
  await ev(() => { radarGame('raider', 'gunner'); radarBattle(); placeHer(8); radarTick(0); });
  await page.click('[data-action="radarAimPart"][data-arg="0:drive"]');
  await ev(() => { placeHer(30); radarPlan(G.radar); radarTick(0); });
  assert.deepEqual(await ev(() => G.radar.orders.aim), { foe: 0, part: 'drive' });
  assert.match(await page.textContent('.radar-at'), /Shooting at: .*drive/i);
  await done();
});

test('with two ships the line names the one aimed at and offers the other; one out, it offers none', async () => {
  const { page, ev, done } = await open();
  await ev(helpers); await ev(consort);
  await ev(() => { radarGame('raider', 'gunner'); radarBattle(); placeHer(160); addConsort(150); });
  const names = await ev(() => ({ her: theShip(G.radar.s.foe) }));
  assert.match(await page.textContent('.radar-at'), new RegExp(`Shooting at: ${names.her.replace(/[.*+?^${}()|[\]\\"]/g, '.')}`));
  assert.equal(await page.locator('[data-action="radarAimPart"][data-arg="1:hull"]').count(), 1);
  await page.click('[data-action="radarAimPart"][data-arg="1:hull"]');
  assert.equal(await ev(() => G.radar.orders.aim.foe), 1);
  assert.match(await page.textContent('.radar-at'), /Shooting at: her consort/);  // lower case mid-line (#1477)
  await ev(() => { G.radar.s.state.foes[0].armor = 0; radarPlan(G.radar); radarTick(0); });
  assert.equal(await page.locator('[data-action="radarAimPart"][data-arg^="0:"]').count(), 0, 'none for the one that is out');
  await done();
});

// ---------- the page says what is happening (the same spec) ----------

test('the page says in a sentence what is happening: her range and way, what is inbound, when the gun bears; then running or paused and the order', async () => {
  const { page, ev, done } = await open();
  await ev(helpers);
  await ev(() => { radarGame('raider', 'gunner'); radarBattle(); radarTick(0); });
  const [now, state] = await page.$$eval('.radar-sit p', l => l.map(p => p.textContent.replace(/\s+/g, ' ').trim()));
  assert.match(now, /^She's \d+ km out and (closing|opening)\. (Nothing is coming at us|\d+ coming at us, the first in [\d.]+ to [\d.]+ cycles)\. The gun (bears on her|bears on her by the cycle's end|doesn't bear on her)\.$/);
  assert.match(state, /^Cycle \d+, \d+ s\. Paused\..* The captain's order: hold at 20 km\.$/);
  assert.match(await page.textContent('.radar-hulls'), /^Ours \d+%\s+Hers \d+%\s+Heat [\d.]+ of 5$/);
  await done();
});

test('nothing on the page overlaps: the scene-continues cue does not show over a scene with no choices', async () => {
  const { page, ev, done } = await open({ viewport: { width: 1280, height: 800 } });
  await ev(helpers);
  await ev(() => { radarGame('raider', 'gunner'); radarBattle(); placeHer(28); radarTick(0); UI.moreCue(); });
  assert.equal(await ev(() => document.getElementById('panel').classList.contains('more')), false, 'the radar fight has no choices for a cue to sit above');
  const boxes = await page.$$eval('.radar-post button, .radar-hulls', l => l.map(e => { const b = e.getBoundingClientRect(); return { t: e.textContent.trim(), x: b.x, y: b.y, r: b.right, b: b.bottom }; }));
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
    const a = boxes[i], c = boxes[j];
    assert.ok(a.r <= c.x || c.r <= a.x || a.b <= c.y || c.b <= a.y, `${a.t} overlaps ${c.t}`);
  }
  await done();
});

test('the radar labels its rings, the gun\'s lines and the point defence, with no note of the reach', async () => {
  const { ev, done } = await open();
  await ev(helpers);
  const r = await ev(() => { radarGame('raider', 'gunner'); radarBattle(); placeHer(28); radarTick(0); return { says: G.radar.drawn.says, reach: G.radar.drawn.reach }; });
  const rings = r.says.filter(s => /^\d+(\.\d)? km$/.test(s));
  assert.deepEqual(rings.map(s => parseFloat(s)), [1, 2, 3, 4].map(n => Math.round(10 * r.reach * n / 4) / 10), 'each ring carries its range');
  assert.ok(r.says.includes('gun bears'), r.says.join(' | '));
  assert.ok(r.says.includes('point defence'), r.says.join(' | '));
  assert.ok(!r.says.some(s => /to the edge/.test(s)));
  await done();
});

// ---------- the final review's fixes ----------

test('under an order that gives the guns no power, shoot her says so, in the console and the sentence, and offers no chance', async () => {
  const { page, ev, done } = await open();
  await ev(helpers);
  await ev(() => { radarGame('raider', 'gunner'); radarBattle(); placeHer(20); const g = G.radar; g.standing = 'break'; radarPlan(g); radarTick(0); });
  assert.equal(await ev(() => G.radar.orders.power.guns), 0);
  const shoot = await page.textContent('.radar-choice:has([data-arg="shoot"])');
  assert.doesNotMatch(shoot, /% to hit/);
  assert.match(shoot, /no power to the guns/);
  assert.match(await page.textContent('.radar-sit'), /The guns have no power under this order\./);
  await done();
});

test('aimed at a part no longer offered, the console still lists it, marked on, with her hull to go back to', async () => {
  const { page, ev, done } = await open();
  await ev(helpers);
  await ev(() => { radarGame('raider', 'gunner'); radarBattle(); placeHer(8); radarTick(0); });
  await page.click('[data-action="radarAimPart"][data-arg="0:drive"]');
  await ev(() => { placeHer(60); radarPlan(G.radar); radarTick(0); });
  assert.equal(await page.locator('[data-action="radarAimPart"][data-arg="0:drive"].on').count(), 1);
  assert.match(await page.textContent('.radar-at'), /too far to count/);
  await page.click('[data-action="radarAimPart"][data-arg="0:hull"]');
  assert.deepEqual(await ev(() => G.radar.orders.aim), { foe: 0, part: 'hull' });
  await done();
});

test('the sentence and the console count the same torpedoes coming at us', async () => {
  const { page, ev, done } = await open();
  await ev(helpers);
  await ev(() => { radarGame('raider', 'gunner'); radarBattle(); placeHer(30); const st = G.radar.s.state;
    st.torps.push({ id: 90, side: 'her', p: { x: 0, y: 25 }, v: { x: 0, y: -0.4 }, target: 0, warned: false }, { id: 91, side: 'her', p: { x: 200, y: 0 }, v: { x: 0, y: 0 }, target: 0, warned: false }); radarTick(0); });
  const sit = await page.textContent('.radar-sit'), down = await page.textContent('.radar-choice:has([data-arg="down"])');
  const n = t => (t.match(/(\d+) (coming at us|inbound)/) || [0, 0])[1];
  assert.equal(n(sit), n(down), `${sit} | ${down}`);
  await done();
});

test('no urge to run is offered while the captain is already breaking off', async () => {
  const { page, ev, done } = await open();
  await ev(helpers);
  await ev(() => { radarGame('raider', 'gunner'); radarBattle(); const g = G.radar; g.call = null; g.crew = { ...g.crew, order: 'break' }; g.orders = radarCompose(g); radarTick(0); radarUrgeAsk(g); });
  assert.equal(await page.locator('[data-action="radarUrge"]').count(), 0);
  assert.equal(await ev(() => G.radar.urge), null);
  await done();
});

// ---------- the console reads the aimed ship throughout (#1477) ----------

test('the aimed ship put out mid-cycle: the console moves to the nearest of hers still up, as the next plan would (#1477)', async () => {
  const { page, ev, done } = await open();
  await ev(helpers); await ev(consort);
  await ev(() => { radarGame('raider', 'gunner'); radarBattle(); placeHer(40); addConsort(20); });
  await page.click('[data-action="radarAimPart"][data-arg="1:hull"]');
  await ev(() => { G.radar.s.state.foes[1].armor = 0; radarTick(0); });  // out, with no plan since
  const at = await page.textContent('.radar-at'), her = await ev(() => theShip(G.radar.s.foe));
  assert.ok(at.includes(`Shooting at: ${her}, hull`), at);
  assert.match(await page.textContent('.radar-choice:has([data-arg="shoot"])'), /at 40 km|bear/);
  await done();
});

test('whether the gun bears by the cycle\'s end is for the ship aimed at, not the nearest (#1477)', async () => {
  const { page, ev, done } = await open();
  await ev(helpers); await ev(consort);
  await ev(() => { radarGame('raider', 'gunner'); radarBattle(); placeHer(50); addConsort(30); const st = G.radar.s.state; st.ships[2].p = { x: 0, y: -30 }; st.ships[0].facing = 0; });
  await page.click('[data-action="radarAimPart"][data-arg="1:hull"]');
  await ev(() => { G.radar.cost = { endFacing: 0, bears: true, why: null }; radarTick(0); });  // the cost as worked for the nearest: she is dead ahead
  assert.match(await page.textContent('.radar-choice:has([data-arg="shoot"])'), /the gun doesn't bear/);
  await done();
});

test('with her consort aimed, the line reads her consort in lower case mid-line (#1477)', async () => {
  const { page, ev, done } = await open();
  await ev(helpers); await ev(consort);
  await ev(() => { radarGame('raider', 'gunner'); radarBattle(); placeHer(160); addConsort(150); });
  await page.click('[data-action="radarAimPart"][data-arg="1:hull"]');
  assert.match(await page.textContent('.radar-at'), /Shooting at: her consort, hull/);
  await done();
});

test('the aimed ship put out mid-cycle: the gun\'s order moves to the nearest still up at once, not at the next cycle (#1477, PR #1480 review)', async () => {
  const { page, ev, done } = await open();
  await ev(helpers); await ev(consort);
  await ev(() => { radarGame('raider', 'gunner'); radarBattle(); placeHer(40); addConsort(20); });
  await page.click('[data-action="radarAimPart"][data-arg="1:hull"]');
  const r = await ev(() => { const g = G.radar, st = g.s.state, before = g.orders.aim.foe; st.foes[1].armor = 0;
    runQuiet(g, radarDt()); return { before, early: st.step < RADAR.SUB, order: g.orders.aim, hand: g.hand.aim }; });  // one step into the first cycle: no plan has run since
  assert.ok(r.early, 'still inside the first cycle');
  assert.equal(r.before, 1);
  assert.deepEqual(r.order, { foe: 0, part: 'hull' }, 'the order the step fires on');
  assert.deepEqual(r.hand, { foe: 0, part: 'hull' }, 'and the aim the console shows');
  await done();
});
