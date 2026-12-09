'use strict';

// The port view (#1101, docs/bible/ports.md): a port that has a layout is drawn as a place on its Port page, in a tall strip in place of the painted
// backdrop; the layout is data, and every room in it has a drawer. The look is checked by eye against docs/bible/ports-target.png.

const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./nodecontext');
const { open, closeBrowser, frames } = require('./helpers');

after(closeBrowser);

const { PORT_LAYOUTS, PORT_ROOMS, portCast, portOpen, portWalk, portRoomAt, portStage, portCamera, PORT_ZOOM_MIN, PORT_FIT_MAX } = load(['js/util.js', 'js/portview.js'], { Mods: { register() {} }, HULL: { plate: 12 } }, ['PORT_LAYOUTS', 'PORT_ROOMS', 'portCast', 'portOpen', 'portWalk', 'portRoomAt', 'portStage', 'portCamera', 'PORT_ZOOM_MIN', 'PORT_FIT_MAX']);

test('a port\'s layout is whole: every room has a drawer, sits on one of its levels inside its width, and the rooms of a level meet without overlapping, each level\'s run from the well (#1124)', () => {
  for (const [port, lay] of Object.entries(PORT_LAYOUTS)) {
    assert.ok(lay.place && lay.section && lay.berth, port);
    for (const rm of lay.rooms) {
      assert.equal(typeof PORT_ROOMS[rm.kind], 'function', `${port} ${rm.id}: ${rm.kind}`);
      assert.ok(lay.levels[rm.level] !== undefined, `${port} ${rm.id}: a level`);
      assert.ok(rm.x0 >= 0 && rm.x1 <= lay.width && rm.x0 < rm.x1, `${port} ${rm.id}: inside`);
    }
    lay.levels.forEach((_, L) => {
      const rooms = lay.rooms.filter(r => r.level === L || (r.level < L && r.to >= L)).sort((a, b) => a.x0 - b.x0);
      assert.ok(rooms.length > 1, `${port} level ${L} has rooms`);
      assert.equal(rooms[0].x0, 0); assert.equal(rooms[0].kind, 'well', `${port} level ${L}: every room on it is reached from the well`); assert.equal(rooms[rooms.length - 1].x1, lay.width);
      for (let i = 1; i < rooms.length; i++) assert.equal(rooms[i].x0, rooms[i - 1].x1, `${port} level ${L}: ${rooms[i - 1].id} meets ${rooms[i].id}`);
    });
  }
  assert.deepEqual(Object.keys(PORT_LAYOUTS), ['Earth', 'Ceres Station', 'Eros Old Town'], 'Earth\'s port, Lagos Ring, first; then Ceres (#1256); then Eros Old Town (#1424)');
});

test('at Earth the Ring is the stage on every page, with the notes in a ticker under it when nothing is open, drawn at 12 px or more, and the page docks beside it on a wide window and under it on a narrower one; Close gives the view the stage and the rail opens it again; Mars keeps its strip (#1101, #1132)', async () => {
  for (const [W, H, side] of [[1440, 900, true], [1000, 760, false]]) {
    const { page, ev, errors, done } = await open({ viewport: { width: W, height: H } });
    await ev(() => { startGame({ slot: 1, background: 'earth', captain: 'Sam Rowe', mode: 'hired', post: 'gunner', captainKey: 'hester' }); while (G.dialog) finishEvent(); UI.tab = 'port'; UI.render(); });
    await frames(page, 3);
    const r = await ev(() => {
      const box = sel => { const e = document.querySelector(sel); if (!e) return null; const b = e.getBoundingClientRect(); return { l: b.left, r: b.right, t: b.top, b: b.bottom, w: b.width, h: b.height }; };
      const sizes = [], texts = [], real = CanvasRenderingContext2D.prototype.fillText;
      CanvasRenderingContext2D.prototype.fillText = function (s, ...a) { const m = /(\d+(?:\.\d+)?)px/.exec(this.font); sizes.push(m ? Number(m[1]) : 0); texts.push(String(s)); return real.call(this, s, ...a); };
      try { drawViewscreen(performance.now()); } finally { CanvasRenderingContext2D.prototype.fillText = real; }
      const out = { sizes, texts, pages: {} };
      for (const b of [...document.querySelectorAll('.rail button:not([disabled])')]) {
        b.click();
        const body = document.querySelector('.page .body');
        out.pages[b.textContent] = { view: !!document.querySelector('.shell.stage #vs.view'), body: !!body, over: body ? body.scrollWidth - body.clientWidth : -1, canvas: box('#vs'), page: box('.page') };
      }
      out.tickerOpen = !!document.querySelector('.ticker');
      UI.notes = ['one', 'two', 'three', 'four <b>'];
      document.querySelector('.page-bar button[data-action="closePage"]').click();
      out.closed = { page: !!document.querySelector('.page'), canvas: box('#vs'), lit: document.querySelectorAll('.rail button.active').length };
      out.ticker = { lines: [...document.querySelectorAll('.ticker li')].map(l => l.textContent), box: box('.ticker') };
      UI.notes = []; UI.render(); out.tickerNone = !!document.querySelector('.ticker');
      [...document.querySelectorAll('.rail button')].find(b => b.textContent === 'Bar').click();
      out.reopened = { page: !!document.querySelector('.page .body'), tab: UI.tab };
      const st = G.state; st.systemId = 'mars'; st.planet = 'Mars'; UI.planet = currentPlanet(); UI.tab = 'port'; UI.render();
      out.mars = { stage: !!document.querySelector('.shell.stage'), view: document.getElementById('vs').classList.contains('view') };
      return out;
    });
    await done();
    assert.ok(r.texts.includes('LAGOS TIME 18:00') || r.texts.some(t => t.startsWith('LAGOS TIME')), r.texts.join(' | '));
    assert.ok(r.texts.includes('THE GRAVITY WELL'), r.texts.join(' | '));
    assert.ok(Math.min(...r.sizes) >= 12, `text at ${Math.min(...r.sizes)} px`);
    assert.ok(Object.keys(r.pages).length >= 8, Object.keys(r.pages).join(', '));
    for (const [name, q] of Object.entries(r.pages)) {
      assert.ok(q.view && q.body, `${W}: ${name} shows the view with its page docked`);
      assert.ok(q.over <= 0, `${W}: ${name} does not overflow sideways (${q.over})`);
      if (side) assert.ok(q.page.l >= q.canvas.r - 1, `${W}: ${name} beside the view`); else assert.ok(q.page.t >= q.canvas.b - 1, `${W}: ${name} under the view`);
    }
    const one = Object.values(r.pages)[0];
    assert.equal(r.closed.page, false); assert.equal(r.closed.lit, 0, 'nothing open, nothing lit');
    assert.ok(r.closed.canvas.w * r.closed.canvas.h > one.canvas.w * one.canvas.h * 1.5, `${W}: closed, the view has the stage`);
    assert.deepEqual(r.reopened, { page: true, tab: 'bar' });
    assert.equal(r.tickerOpen, false, 'with a page open, the notes are on the Port page'); assert.equal(r.tickerNone, false, 'no notes, no ticker');
    assert.deepEqual(JSON.parse(JSON.stringify(r.ticker.lines)), ['two', 'three', 'four <b>'], 'nothing open: the newest three notes, as text, under the view (#1132)');
    assert.ok(r.ticker.box.t >= r.closed.canvas.b - 1 && r.ticker.box.l >= r.closed.canvas.l - 1, `${W}: the ticker under the view`);
    assert.deepEqual(r.mars, { stage: false, view: false }, 'a port with no layout keeps its strip');
    assert.deepEqual(errors, []);
  }
});

test('the Ring\'s people keep its hours: the port\'s own at work in their hours, the bar\'s patrons while it is open, workers at the boards by day and the lobby at a shift, the crew ashore (#1102)', () => {
  const lay = { ...PORT_LAYOUTS.Earth, folk: PORT_LAYOUTS.Earth.folk.filter(f => !f.due) }, plain = x => JSON.parse(JSON.stringify(x));  // before Funmilayo has her bay (#1164, `due`)
  const patrons = [1, 2, 3, 4, 5].map(i => ({ id: `patron:${i}` })), crew = [{ id: 'c1', role: 'engineer' }, { id: 'c2', role: 'pilot' }];
  const at = h => plain(portCast(lay, h, patrons, crew, 40)), folk = h => at(h).filter(c => c.kind === 'folk').map(c => c.who).sort();
  assert.deepEqual(folk(10), ['clerk', 'ngozi', 'nurse', 'repairer'], 'a morning: the keeper is not in yet');
  assert.deepEqual(folk(19.5), ['keeper', 'ngozi', 'nurse']);
  assert.deepEqual(folk(23), ['keeper']); assert.deepEqual(folk(1), ['keeper'], 'the Gravity Well is open past midnight'); assert.deepEqual(folk(3), []);
  assert.equal(portOpen([11, 26], 1), true); assert.equal(portOpen([11, 26], 3), false); assert.equal(portOpen([6, 21], 21), false);
  const evening = at(20), morning = at(10), night = at(3);
  assert.ok(evening.filter(c => c.kind === 'patron').length >= 4, 'the stools fill after five'); assert.equal(morning.filter(c => c.kind === 'patron').length, 0, 'the bar is shut in the morning');
  assert.equal(night.length, 0, 'at three in the morning nobody is about');
  assert.ok(morning.some(c => c.kind === 'worker' && c.room === 'yard'), 'workers at the hiring boards by day'); assert.ok(at(14).some(c => c.room === 'well' && c.lv === 0), 'the lobby at a shift change');
  assert.ok(morning.some(c => c.kind === 'crew' && c.room === 'market') && evening.some(c => c.kind === 'crew' && c.room === 'bar'), 'the crew ashore: the market by day, the bar after it');
  for (const h of [6, 10, 14, 19.5, 23]) { const c = at(h), spots = c.map(x => `${x.lv}:${x.x}`); assert.equal(new Set(spots).size, spots.length, `${h}: nobody stands on anybody`); assert.equal(new Set(c.map(x => x.who)).size, c.length, `${h}: nobody twice`); }
  assert.deepEqual(at(10), at(10), 'the same hour and day, the same people');
});

test('the Ring\'s clock: a landing comes in at an hour of its own, runs while the port is on screen, runs on through the night and turns the day at midnight (#1275), stops under a scene, and a night passed wakes at seven; its own people are the same on every visit and stay off the bar\'s stools (#1102)', async () => {
  const { ev, done } = await open();
  const r = await ev(() => {
    startGame({ slot: 1, background: 'earth', captain: 'Sam Rowe', mode: 'hired', post: 'gunner', captainKey: 'hester' }); while (G.dialog) finishEvent();
    const out = { arrived: G.portHour };
    G.portHour = 10; Mods.emit('frame', 8); out.ran = +(G.portHour - 10).toFixed(3);
    { const st = G.state, day = st.day; G.portHour = 23.9; Mods.emit('frame', 1); out.atMidnight = { hour: G.portHour, speed: G.speed, days: st.day - day };  // it pauses at midnight first
      Mods.emit('frame', 1); out.stillHeld = G.portHour;  // paused, it waits
      setBurnSpeed(1); Mods.emit('frame', 1); while (G.dialog) finishEvent(); out.midnight = { hour: +G.portHour.toFixed(2), days: st.day - day }; }  // play: the day turns, and the clock runs on
    { const h = hired(); delete h.stay; beginStay(h, 2, 'yard'); G.portHour = 23.9; Mods.emit('frame', 1); setBurnSpeed(1); Mods.emit('frame', 1); while (G.dialog) finishEvent(); out.stayed = (h.stay || {}).left; delete h.stay; }  // with a stay on, midnight is a night of it
    openEvent({ title: 'T', text: 'x', choices: [{ label: 'A', run: () => 'a' }] }); G.portHour = 12; Mods.emit('frame', 8); out.held = G.portHour; G.dialog = null;
    Mods.emit('newDay', G.state.day + 1); out.morning = G.portHour;
    const planet = currentPlanet(), lay = portLayout(planet), a = portFolkPerson(planet, lay.folk[0]), b = portFolkPerson(planet, lay.folk[0]);
    out.ngozi = [a.first, a.last, a.id === b.id, a.portFolk];
    fillBar(planet); out.onStools = (G.patrons || []).some(x => x.p.portFolk);
    const st = G.state; st.systemId = 'mars'; st.planet = 'Mars'; Mods.emit('landed', currentPlanet()); out.mars = G.portHour;
    return out;
  });
  await done();
  assert.ok(r.arrived >= 8 && r.arrived < 20, `a landing at ${r.arrived}`);
  assert.equal(r.ran, 2.4, 'eight seconds at the burn view\'s pace is 2.4 hours'); assert.deepEqual(r.atMidnight, { hour: 24, speed: 0, days: 0 }, 'it pauses at midnight, before the day turns'); assert.equal(r.stillHeld, 24, 'and waits there');
  assert.deepEqual(r.midnight, { hour: 0.3, days: 1 }, 'play: the day turns, and it runs on'); assert.equal(r.stayed, 1, 'a stay\'s night'); assert.equal(r.held, 12, 'and under a scene');
  assert.equal(r.morning, 7); assert.deepEqual(r.ngozi, ['Ngozi', 'Achebe', true, 'Earth']); assert.equal(r.onStools, false); assert.equal(r.mars, null, 'a port with no view has no clock');
});

test('the port\'s clock has the burn\'s speeds: the row in the view\'s corner without running ahead, paused nothing walks and the clock holds, 16x runs it sixteen times as fast, and Space and the keys set it', async () => {
  const { page, ev, done } = await open({ viewport: { width: 1440, height: 900 } });
  await ev(() => { startGame({ slot: 1, background: 'earth', captain: 'Sam Rowe', mode: 'hired', post: 'gunner', captainKey: 'hester' }); while (G.dialog) finishEvent(); UI.act('closePage'); });
  await frames(page, 3);
  const r = await ev(() => {
    const out = {}, el = document.getElementById('bspeed'), vs = document.getElementById('vs').getBoundingClientRect(), b = el.getBoundingClientRect();
    out.landed = G.speed; out.shown = !el.hidden; out.inView = b.right <= vs.right && b.bottom <= vs.bottom && b.left >= vs.left;
    out.ahead = getComputedStyle(el.querySelector('[data-speed="256"]')).display;
    G.portHour = 10; setBurnSpeed(0); Mods.emit('frame', 1); const at = JSON.stringify((G.portWalkers || []).map(w => [w.x, w.lv])); Mods.emit('frame', 8);
    out.paused = { hour: G.portHour, still: JSON.stringify((G.portWalkers || []).map(w => [w.x, w.lv])) === at };
    setBurnSpeed(16); G.portHour = 10; Mods.emit('frame', 0.5); out.fast = +(G.portHour - 10).toFixed(3);
    setBurnSpeed(1); G.portHour = 10; Mods.emit('frame', 0.5); out.normal = +(G.portHour - 10).toFixed(3);
    return out;
  });
  await page.keyboard.press('Space'); const spaced = await ev(() => G.speed);
  await page.keyboard.press('Digit3'); const three = await ev(() => G.speed);
  await page.keyboard.press('Digit4'); const four = await ev(() => G.speed);
  await done();
  assert.equal(r.landed, 1, 'a landing starts at 1x'); assert.equal(r.shown, true); assert.equal(r.inView, true, 'the row in the view'); assert.equal(r.ahead, 'none', 'no running ahead in port');
  assert.deepEqual(r.paused, { hour: 10, still: true }, 'paused, the clock holds and nobody walks');
  assert.equal(r.fast, +(16 * r.normal).toFixed(3), `16x is sixteen times 1x (${r.fast}, ${r.normal})`);
  assert.equal(spaced, 0, 'Space pauses'); assert.equal(three, 16, '3 is 16x'); assert.equal(four, 16, '4, running ahead, does nothing in port');
});

// Walk the cast from `from` to `to` (each a list of cast entries) a frame at a time until nobody moves, keeping every position on the way.
function walkOut(lay, from, to, frames = 4000) {
  let w = portWalk(null, from, lay, 0, true);
  const seen = [];
  for (let i = 0; i < frames; i++) { const n = portWalk(w, to, lay, 1 / 60, false); seen.push(...n.map(p => ({ ...p }))); if (JSON.stringify(n) === JSON.stringify(w)) break; w = n; }
  return { w, seen };
}

test('the Ring\'s people walk to where the hour puts them: between levels by the well, the stair for a storey and the car for more, arrivals down the spoke and leavers up it; the walk ends in the hour\'s place (#1124)', () => {
  const lay = PORT_LAYOUTS.Earth, well = lay.rooms.find(r => r.kind === 'well'), spoke = lay.levels.length;
  const at = (who, room, lv, x, name = 'stand') => ({ who, room, lv, x, name, view: 'front', face: 1, kind: 'folk' });
  const from = [at('a', 'market', 0, 300), at('b', 'bunks', 2, 600), at('c', 'bar', 0, 700), at('gone', 'yard', 1, 300)];
  const to = [at('a', 'yard', 1, 250, 'work-sit'), at('b', 'bar', 0, 800, 'sit'), at('c', 'bar', 0, 760), at('new', 'clinic', 1, 600)];
  const { w, seen } = walkOut(lay, from, to);
  assert.deepEqual(JSON.parse(JSON.stringify(w.map(p => [p.who, p.lv, p.x, p.name]).sort())), to.map(p => [p.who, p.lv, p.x, p.name]).sort(), 'everyone ends in the hour\'s place, in its posture; the one it took is gone');
  const between = seen.filter(p => !Number.isInteger(p.lv));
  assert.ok(between.length, 'someone went between levels');
  for (const p of between) { assert.ok(p.x >= well.x0 && p.x <= well.x1, `${p.who} between levels at ${p.x}: in the well`); assert.equal(portRoomAt(lay, p), well.id); }
  assert.ok(seen.some(p => p.who === 'a' && p.via === 'stair') && !seen.some(p => p.who === 'a' && p.via === 'car'), 'one storey by the stair');
  assert.ok(seen.some(p => p.who === 'b' && p.via === 'car') && !seen.some(p => p.who === 'b' && p.via === 'stair'), 'two by the car');
  assert.ok(seen.some(p => p.who === 'new' && p.lv > lay.levels.length - 1 && p.via === 'car'), 'an arrival comes down the spoke');
  assert.ok(seen.some(p => p.who === 'gone' && p.lv > lay.levels.length - 1 && p.via === 'car'), 'a leaver goes up it');
  assert.ok(seen.filter(p => p.who === 'c').every(p => p.lv === 0), 'along a level, no well');
  assert.ok(seen.every(p => p.lv >= 0 && p.lv < spoke), 'nobody below the outermost level, and gone at the spoke');
  const snap = portWalk(portWalk(null, from, lay, 0, true), to, lay, 1 / 60, true);
  assert.deepEqual(JSON.parse(JSON.stringify(snap.map(p => [p.who, p.lv, p.x]).sort())), to.map(p => [p.who, p.lv, p.x]).sort(), 'reduced motion puts everyone in place');
  assert.equal(portRoomAt(lay, at('x', '', 1, 300)), 'yard'); assert.equal(portRoomAt(lay, at('x', '', 2, 60)), 'well'); assert.equal(portRoomAt(lay, at('x', '', 0, 860)), 'bar');
});

test('a click on a room in the Ring opens its page as the rail does: the Gravity Well the Bar, the yard offices Missions, the market the Port page; a room with no page does nothing (#1132)', async () => {
  const { page, ev, errors, done } = await open({ viewport: { width: 1440, height: 900 } });
  await ev(() => { startGame({ slot: 1, background: 'earth', captain: 'Sam Rowe', mode: 'hired', post: 'gunner', captainKey: 'hester' }); while (G.dialog) finishEvent(); UI.act('closePage'); });
  await frames(page, 3);
  const click = async id => {
    const pt = await ev(rid => {  // a point in the room clear of the port's own people, whose click comes first (#1103)
      const c = document.getElementById('vs').getBoundingClientRect(), b = G.portRooms.find(x => x.id === rid), y = b.y + b.h * 0.6;
      const x = [0.15, 0.3, 0.5, 0.7, 0.85].map(f => b.x + b.w * f).find(px => !portFolkAtPoint(G.portRooms, px, y));
      return { x: c.left + x, y: c.top + y };
    }, id);
    await page.mouse.move(pt.x, pt.y); const cursor = await ev(() => document.getElementById('vs').style.cursor);
    await page.mouse.click(pt.x, pt.y); await frames(page, 2);
    return ev(c => ({ tab: UI.tab, open: UI.pageOpen, cursor: c }), cursor);
  };
  const clinic = await click('clinic');
  assert.deepEqual(clinic, { tab: 'port', open: false, cursor: '' }, 'the clinic has no page: nothing opens, and no pointer');
  assert.deepEqual(await click('bar'), { tab: 'bar', open: true, cursor: 'pointer' });
  assert.deepEqual(await click('yard'), { tab: 'missions', open: true, cursor: 'pointer' }, 'a click on the view with a page open opens the room\'s page in its place');
  assert.deepEqual(await click('market'), { tab: 'port', open: true, cursor: 'pointer' });
  await done();
  assert.deepEqual(errors, []);
});

test('a scene at the Ring opens docked by the view, beside it on a wide window and under it on a narrower one, the view still drawn; at Mars it is the panel, and the landed screen comes back after (#1103)', async () => {
  for (const [W, H, side] of [[1440, 900, true], [1000, 760, false]]) {
    const { page, ev, errors, done } = await open({ viewport: { width: W, height: H } });
    await ev(() => { startGame({ slot: 1, background: 'earth', captain: 'Sam Rowe', mode: 'hired', post: 'gunner', captainKey: 'hester' }); while (G.dialog) finishEvent(); G.portRooms = null; });
    await ev(() => openEvent({ title: 'A word at the counter', text: 'x', choices: [{ label: 'Go on', run: () => 'done' }] }));
    await frames(page, 3);
    const r = await ev(() => {
      const box = sel => { const b = document.querySelector(sel).getBoundingClientRect(); return { l: b.left, r: b.right, t: b.top, b: b.bottom }; };
      return { cls: [...UI.el.classList].sort(), view: !!document.querySelector('#panel .scene-stage #vs.view'), drawn: !!G.portRooms, canvas: box('#vs'), body: box('#panel .event-body'), scroller: UI.scroller().className };
    });
    assert.deepEqual(JSON.parse(JSON.stringify(r.cls)), ['event', 'staged']);
    assert.ok(r.view && r.drawn, `${W}: the view is live under the scene`);
    if (side) assert.ok(r.body.l >= r.canvas.r - 1, `${W}: the scene beside the view`); else assert.ok(r.body.t >= r.canvas.b - 1, `${W}: the scene under the view`);
    assert.equal(r.scroller, 'event-body', 'the scene\'s body scrolls');
    const after = await ev(() => { UI.act('choose', 0); finishEvent(); return { cls: [...UI.el.classList], stage: !!document.querySelector('.shell.stage') }; });
    assert.deepEqual(JSON.parse(JSON.stringify(after)), { cls: [], stage: true }, 'the landed screen comes back');
    const mars = await ev(() => { const st = G.state; st.systemId = 'mars'; st.planet = 'Mars'; UI.planet = currentPlanet(); UI.render(); openEvent({ title: 'T', text: 'x', choices: [{ label: 'A', run: () => 'a' }] }); return [...UI.el.classList].sort(); });
    assert.deepEqual(JSON.parse(JSON.stringify(mars)), ['event'], 'a port with no view keeps the dialog');
    await done();
    assert.deepEqual(errors, []);
  }
});

test('a scene\'s people on the view gather where the first of them is, the rest beside them and facing them, and anyone standing there steps aside; nobody on the view, nothing moves (#1103)', () => {
  const lay = PORT_LAYOUTS.Earth, plain = x => JSON.parse(JSON.stringify(x));
  const cast = [
    { who: 'ngozi', room: 'market', lv: 0, x: 215, name: 'work', view: 'back', face: 1, kind: 'folk' },
    { who: 'c1', room: 'bar', lv: 0, x: 700, name: 'sit', view: 'side', face: 1, kind: 'crew' },
    { who: 'patron:p1', room: 'market', lv: 0, x: 240, name: 'sit', view: 'side', face: -1, kind: 'patron' },
    { who: 'clerk', room: 'yard', lv: 1, x: 420, name: 'work-sit', view: 'side', face: -1, kind: 'folk' },
  ];
  const out = plain(portStage(cast, ['ngozi', 'c1', 'nobody'], lay)), by = Object.fromEntries(out.map(c => [c.who, c]));
  assert.deepEqual([by.ngozi.x, by.ngozi.name, by.ngozi.staged], [215, 'work', true], 'the first stays as they are');
  assert.deepEqual([by.c1.room, by.c1.lv, by.c1.x, by.c1.name, by.c1.face, by.c1.staged], ['market', 0, 275, 'stand', -1, true], 'the next stands beside them, facing them');
  assert.ok(by['patron:p1'].x < 185 || by['patron:p1'].x > 305, `the patron in the way steps aside: ${by['patron:p1'].x}`);
  assert.deepEqual(by.clerk, plain(cast[3]), 'someone on another level is left as they are');
  assert.deepEqual(plain(portStage(cast, ['nobody'], lay)), plain(cast), 'nobody of the scene on the view: nothing moves');
});

test('at the Ring a scene\'s people walk to it while it is open, the clock held, and back to their places after (#1103)', async () => {
  const { page, ev, errors, done } = await open({ viewport: { width: 1440, height: 900 } });
  const r = await ev(() => {
    startGame({ slot: 1, background: 'earth', captain: 'Sam Rowe', mode: 'hired', post: 'gunner', captainKey: 'hester' }); while (G.dialog) finishEvent();
    G.portHour = 10; G.portWalkers = null; Mods.emit('frame', 0.016);
    const planet = currentPlanet(), ngozi = portFolkPerson(planet, portLayout(planet).folk[0]), mate = G.portWalkers.find(w => w.kind === 'crew'), where = w => { const x = G.portWalkers.find(q => q.who === w); return x && [x.lv, Math.round(x.x)]; };
    const before = where(mate.who), opened = G.portHour;
    openEvent({ title: 'At the bay', text: 'x', people: [ngozi.id, mate.who], choices: [{ label: 'Go on', run: () => 'done' }] });
    for (let i = 0; i < 900; i++) Mods.emit('frame', 1 / 60);
    const staged = { mate: where(mate.who), ngozi: where('ngozi'), held: G.portHour === opened };
    UI.act('choose', 0); finishEvent();
    for (let i = 0; i < 900; i++) Mods.emit('frame', 1 / 60);
    return { before, staged, after: where(mate.who) };
  });
  await done();
  assert.deepEqual(r.staged.ngozi, [0, 215]);
  assert.equal(r.staged.mate[0], 0); assert.ok(Math.abs(r.staged.mate[1] - 215) <= 60, `the mate beside Ngozi: ${r.staged.mate}`);
  assert.equal(r.staged.held, true, 'the clock held under the scene');
  assert.notDeepEqual(r.before, r.staged.mate, 'the mate walked over'); assert.ok(Math.abs(r.after[1] - 215) > 30 || r.after[0] !== 0, `and went back after: ${r.after}`);
  assert.deepEqual(errors, []);
});

test('a scene with a place gathers its people there: at the room\'s spot when the first of them is elsewhere, around the first when they are there already (#1103)', () => {
  const lay = PORT_LAYOUTS.Earth, plain = x => JSON.parse(JSON.stringify(x)), stage = id => lay.rooms.find(r => r.id === id).stage;
  const cast = [
    { who: 'c1', room: 'market', lv: 0, x: 300, name: 'stand', view: 'front', face: 1, kind: 'crew' },
    { who: 'c2', room: 'yard', lv: 1, x: 200, name: 'stand', view: 'back', face: 1, kind: 'crew' },
    { who: 'patron:p1', room: 'bar', lv: 0, x: 740, name: 'sit', view: 'side', face: -1, kind: 'patron' },
  ];
  const by = out => Object.fromEntries(plain(out).map(c => [c.who, c]));
  const toBar = by(portStage(cast, ['c1', 'c2'], lay, 'bar'));
  assert.deepEqual([toBar.c1.room, toBar.c1.lv, toBar.c1.x], ['bar', 0, stage('bar')], 'the first goes to the Gravity Well\'s spot');
  assert.deepEqual([toBar.c2.room, toBar.c2.lv], ['bar', 0], 'and the next with them, from another level'); assert.equal(Math.abs(toBar.c2.x - stage('bar')), 60);
  assert.ok(toBar['patron:p1'].x < 670 || toBar['patron:p1'].x > 790, `the patron on the stool there steps aside: ${toBar['patron:p1'].x}`);
  const atBar = by(portStage(cast, ['patron:p1', 'c1'], lay, 'bar'));
  assert.deepEqual([atBar['patron:p1'].x, atBar['patron:p1'].name], [740, 'sit'], 'the first is at the bar already: they stay on their stool');
  assert.equal(atBar.c1.room, 'bar'); assert.equal(Math.abs(atBar.c1.x - 740), 60);
  assert.deepEqual(by(portStage(cast, ['c1'], lay, 'nowhere')).c1.x, 300, 'a place the view has not: where the first is');
  for (const r of lay.rooms) assert.ok(r.stage > r.x0 && r.stage < r.x1, `${r.id}: its spot is inside it`);
});

test('the port\'s scenes say where they happen: the bar\'s talk at the counter, the day ashore in the market, the sign-on at the hiring boards (#1103)', async () => {
  const { ev, done } = await open();
  const r = await ev(() => {
    startGame({ slot: 1, background: 'earth', captain: 'Sam Rowe', mode: 'hired', post: 'gunner', captainKey: 'hester' });
    const signOn = G.dialog.event.place; while (G.dialog) finishEvent();
    fillBar(currentPlanet());
    return { signOn, talk: G.patrons.length ? talkEvent(G.patrons[0]).place : 'bar', ashore: dayAshoreEvent().place };
  });
  await done();
  assert.deepEqual(r, { signOn: 'yard', talk: 'bar', ashore: 'market' });
});

test('a click on one of the Ring\'s own people opens their word for the day, docked by the view, the line taken by the day; leaving them to it closes it (#1103)', async () => {
  const { page, ev, errors, done } = await open({ viewport: { width: 1440, height: 900 } });
  await ev(() => { startGame({ slot: 1, background: 'earth', captain: 'Sam Rowe', mode: 'hired', post: 'gunner', captainKey: 'hester' }); while (G.dialog) finishEvent(); G.portHour = 10; G.portWalkers = null; UI.act('closePage'); });
  await frames(page, 3);
  const pt = await ev(() => { const c = document.getElementById('vs').getBoundingClientRect(), b = G.portRooms.find(x => x.who === 'ngozi'); return { x: c.left + b.x + b.w / 2, y: c.top + b.y + b.h / 2 }; });
  await page.mouse.move(pt.x, pt.y);
  const cursor = await ev(() => document.getElementById('vs').style.cursor);
  await page.mouse.click(pt.x, pt.y); await frames(page, 2);
  const r = await ev(() => { const e = G.dialog && G.dialog.event; return e && { title: e.title, text: e.text, place: e.place, staged: UI.el.classList.contains('staged'), day: G.state.day, choices: G.dialog.choices.map(c => c.label) }; });
  assert.equal(cursor, 'pointer');
  assert.ok(r, 'a scene opened');
  assert.equal(r.title, 'Ngozi Achebe'); assert.equal(r.place, 'market'); assert.equal(r.staged, true);
  const want = await ev(day => PORT_WORDS.ngozi[day % 3], r.day);
  assert.equal(r.text, want, 'the line of the day');
  const after = await ev(() => { UI.act('choose', G.dialog.choices.findIndex(c => c.label === 'Leave them to it')); return { open: !!G.dialog, stage: !!document.querySelector('.shell.stage') }; });
  assert.deepEqual(after, { open: false, stage: true }, 'leaving them to it closes it, with nothing more to read');
  await done();
  assert.deepEqual(errors, []);
});

test('a click on a patron in the Gravity Well opens their talk, as the Bar page\'s Talk does; a cast patron is never on the view (#1426)', async () => {
  const { page, ev, errors, done } = await open({ viewport: { width: 1440, height: 900 } });
  await ev(() => { startGame({ slot: 1, background: 'earth', captain: 'Sam Rowe', mode: 'hired', post: 'gunner', captainKey: 'hester' }); while (G.dialog) finishEvent(); G.portHour = 20; G.portWalkers = null; UI.act('closePage'); });
  await frames(page, 3);
  const pt = await ev(() => { const c = document.getElementById('vs').getBoundingClientRect(), b = G.portRooms.find(x => x.who && x.who.startsWith('patron:')); return b && { x: c.left + b.x + b.w / 2, y: c.top + b.y + b.h / 2, who: b.who }; });
  assert.ok(pt, 'a patron at the bar in the evening');
  await page.mouse.click(pt.x, pt.y); await frames(page, 2);
  const r = await ev(who => {
    const id = patronKey, pat = G.patrons.find(x => id(x) === who);
    return { title: G.dialog && G.dialog.event.title, want: talkEvent(pat).title, cast: G.patrons.filter(x => x.cast).map(id).filter(i => G.portRooms.some(b => b.who === i)) };
  }, pt.who);
  await done();
  assert.equal(r.title, r.want, 'their talk opened');
  assert.deepEqual(r.cast, [], 'a cast patron is never a box on the view');
  assert.deepEqual(errors, []);
});

test('two strangers at the bar with the same first name are two people on the view: each has a box of their own, and a click opens their own talk (#1431)', async () => {
  const { page, ev, errors, done } = await open({ viewport: { width: 1440, height: 900 } });
  await ev(() => {
    startGame({ slot: 1, background: 'earth', captain: 'Sam Rowe', mode: 'hired', post: 'gunner', captainKey: 'hester' }); while (G.dialog) finishEvent();
    fillBar(currentPlanet()); G.patrons = G.patrons.filter(x => !x.p.id && !x.cast);
    while (G.patrons.length < 2) { fillBar(currentPlanet()); G.patrons = G.patrons.filter(x => !x.p.id && !x.cast); }
    G.patrons = G.patrons.slice(0, 2); G.patrons[1].p.first = G.patrons[0].p.first; G.patrons[1].p.last = G.patrons[0].p.last === 'Tavares' ? 'Moreau' : 'Tavares';
    G.portHour = 20; G.portWalkers = null; UI.act('closePage');
  });
  await frames(page, 3);
  const boxes = await ev(() => { const c = document.getElementById('vs').getBoundingClientRect(); return G.portRooms.filter(b => b.who && b.who.startsWith('patron:')).map(b => ({ who: b.who, x: c.left + b.x + b.w / 2, y: c.top + b.y + b.h / 2 })); });
  assert.equal(boxes.length, 2, 'both on the view');
  assert.notEqual(boxes[0].who, boxes[1].who, 'each a key of their own');
  const lasts = [];
  for (const b of boxes) {
    await page.mouse.click(b.x, b.y); await frames(page, 2);
    lasts.push(await ev(() => { const t = G.dialog && G.dialog.event.text, hit = G.patrons.find(x => t && t.includes(`${x.p.first} ${x.p.last}`)); while (G.dialog) finishEvent(); return hit ? hit.p.last : null; }));
    await frames(page, 2);
  }
  await done();
  assert.ok(lasts[0] && lasts[1] && lasts[0] !== lasts[1], `each click opens its own stranger's talk: ${lasts}`);
  assert.deepEqual(errors, []);
});

test('the Ring\'s own people sell the hand what they sell: a plate at Ngozi\'s once a day, which Tomas likes once a visit, and the nurse\'s care while the hand is hurt (#1103)', async () => {
  const { ev, errors, done } = await open();
  const r = await ev(() => {
    startGame({ slot: 1, background: 'earth', captain: 'Sam Rowe', mode: 'hired', post: 'gunner', captainKey: 'hester' }); while (G.dialog) finishEvent();
    const st = G.state, planet = currentPlanet(), lay = portLayout(planet), folk = k => lay.folk.find(f => f.key === k), word = k => portWordEvent(folk(k), portFolkPerson(planet, folk(k)), st);
    const tomas = tomasAboard(), liked = () => tomas ? (tomas.memories || []).filter(m => /Ngozi's stall/.test(m.text || m)).length : 0;
    st.credits = 5000;
    const out = { arrived: st.portArrived === st.day, tomas: !!tomas };
    let e = word('ngozi'); out.ngozi = e.choices.map(c => c.label);
    openEvent(e); const plate = UI.act('choose', 0);
    out.after = { credits: st.credits, text: document.getElementById('event-result').textContent, liked: liked() };
    finishEvent();
    e = word('ngozi'); out.again = { can: e.choices[0].can(), why: e.choices[0].why() };
    st.day += 1; e = word('ngozi'); openEvent(e); UI.act('choose', 0); finishEvent(); out.nextDay = { credits: st.credits, liked: liked() };
    out.nurseWell = word('nurse').choices.map(c => c.label);
    career().hurtUntil = st.day + 10;
    e = word('nurse'); out.nurseHurt = e.choices.map(c => c.label);
    openEvent(e); UI.act('choose', 0); out.cared = { left: career().hurtUntil - st.day, credits: st.credits }; finishEvent();
    st.credits = 100; out.poor = word('nurse').choices[0].why();
    return out;
  });
  await done();
  assert.equal(r.arrived, true, 'a landing marks the visit');
  assert.deepEqual(r.ngozi, ['Buy a plate (120 cr)', 'Leave them to it']);
  assert.equal(r.after.credits, 4880, 'from the hand\'s own savings'); assert.ok(r.after.text.startsWith('Ngozi'), r.after.text);
  if (r.tomas) { assert.equal(r.after.liked, 1, 'Tomas likes it'); assert.equal(r.nextDay.liked, 1, 'once a visit'); }
  assert.deepEqual(r.again, { can: false, why: 'You\'ve eaten here today.' });
  assert.equal(r.nextDay.credits, 4760, 'the next day, again');
  assert.deepEqual(r.nurseWell, ['Leave them to it'], 'nothing to see to');
  assert.deepEqual(r.nurseHurt, ['Have it seen to (800 cr)', 'Leave them to it']);
  assert.deepEqual(r.cared, { left: 6, credits: 3960 }, 'four days off, for the fee');
  assert.match(r.poor, /this costs 800 cr/);
  assert.deepEqual(errors, []);
});

test('the yard clerk offers the day\'s station jobs, one a day, in place of the Missions page; a job taken opens its first stage at once (#1426)', async () => {
  const { ev, errors, done } = await open({ viewport: { width: 1440, height: 900 } });
  const r = await ev(() => {
    startGame({ slot: 1, background: 'earth', captain: 'Sam Rowe', mode: 'hired', post: 'gunner', captainKey: 'hester' }); while (G.dialog) finishEvent();
    UI.act('closePage');
    const planet = currentPlanet(), f = portLayout(planet).folk.find(x => x.key === 'clerk'), clerk = () => portWordEvent(f, portFolkPerson(planet, f), G.state);
    const want = jobBoard().ids.map(id => { const j = JOBS.find(x => x.id === id); return `${jobTitle(j)} (${jobTermsLine(j)})`; });
    openEvent(clerk());
    const labels = G.dialog.choices.map(c => c.label), stage0 = jobStage(JOBS.find(x => x.id === jobBoard().ids[0]), 0).title;
    UI.act('choose', 0);
    const title = G.dialog && G.dialog.event.title, worked = jobBoard().done;
    while (G.dialog) finishEvent();
    const c = clerk().choices[0];
    return { labels, want, title, stage0, worked, again: { can: c.can(), why: c.why() } };
  });
  await done();
  assert.deepEqual(r.labels, [...r.want, 'Leave them to it'], 'the day\'s jobs, then leaving them to it');
  assert.equal(r.title, r.stage0, 'the job\'s first stage opened at once');
  assert.equal(r.worked, true);
  assert.deepEqual(r.again, { can: false, why: 'You have worked a job here today.' });
  assert.deepEqual(errors, []);
});

test('the keeper of the Gravity Well sells a round for the house, once a visit, as the Bar page does (#1426)', async () => {
  const { ev, errors, done } = await open();
  const r = await ev(() => {
    startGame({ slot: 1, background: 'earth', captain: 'Sam Rowe', mode: 'hired', post: 'gunner', captainKey: 'hester' }); while (G.dialog) finishEvent();
    const st = G.state, planet = currentPlanet(), f = portLayout(planet).folk.find(x => x.key === 'keeper'), keeper = () => portWordEvent(f, portFolkPerson(planet, f), st);
    const isRound = c => /^Buy a round/.test(c.label), bought = sceneSay('scene:bar-round', 'label.done');
    st.credits = 50000;
    const e = keeper(), i = e.choices.findIndex(isRound), cost = roundCost(), c0 = st.credits;
    const out = { label: i >= 0 && e.choices[i].label, want: sceneSay('scene:bar-round', 'label', { cost: fmt(cost) }) };
    openEvent(e); UI.act('choose', i);
    out.paid = c0 - st.credits; out.cost = cost; out.text = document.getElementById('event-result').textContent; out.note = G.barState.note; out.round = G.barState.round;
    while (G.dialog) finishEvent();
    const again = keeper().choices.find(isRound); out.again = { can: again.can(), why: again.why(), bought };
    out.page = barHtml().includes(bought);
    G.barState.round = false; st.credits = 100; out.poor = keeper().choices.find(isRound).why();
    return out;
  });
  await done();
  assert.equal(r.label, r.want, 'the Bar page\'s own button, at its price');
  assert.equal(r.paid, r.cost, 'the round\'s cost, from the hand\'s savings');
  assert.equal(r.text, r.note, 'what the room says'); assert.equal(r.round, true);
  assert.deepEqual(r.again, { can: false, why: r.again.bought, bought: r.again.bought }, 'once a visit');
  assert.equal(r.page, true, 'the Bar page shows it bought');
  assert.match(r.poor, /this costs/);
  assert.deepEqual(errors, []);
});

test('the Ring keeps each room\'s still picture as an image, as the burn view does, and makes it again only when a bay opens or shuts; its screens and the port in the market floor still move (#1103 performance)', async () => {
  const { page, ev, errors, done } = await open({ viewport: { width: 1440, height: 900 } });
  await ev(() => { startGame({ slot: 1, background: 'earth', captain: 'Sam Rowe', mode: 'hired', post: 'gunner', captainKey: 'hester' }); while (G.dialog) finishEvent(); G.portHour = 12; G.portWalkers = null; UI.act('closePage'); PORT_ROOM_IMAGES.clear(); });
  await frames(page, 3);
  const r = await ev(() => {
    const first = new Map(PORT_ROOM_IMAGES), rooms = portLayout(currentPlanet()).rooms.length;
    drawViewscreen(performance.now()); drawViewscreen(performance.now() + 5000);
    const same = PORT_ROOM_IMAGES.size === first.size && [...first].every(([k, c]) => PORT_ROOM_IMAGES.get(k) === c);
    const c = document.getElementById('vs'), g = c.getContext('2d'), px = () => [...g.getImageData(0, 0, c.width, c.height).data].reduce((a, v, i) => (i % 97 ? a : a + v), 0);
    drawViewscreen(1000); const a = px(); drawViewscreen(21000); const b = px();  // twenty seconds on: Earth has moved in the floor port, and the screens
    G.portHour = 22; G.portWalkers = null; drawViewscreen(performance.now());  // night: Ngozi's bay and the repairer's are shut
    return { rooms, n: first.size, same, moved: a !== b, after: PORT_ROOM_IMAGES.size };
  });
  await done();
  assert.equal(r.n, r.rooms, 'one image a room'); assert.equal(r.same, true, 'drawn again from the same images');
  assert.equal(r.moved, true, 'what moves still moves');
  assert.equal(r.after, r.n + 1, 'the market, its bays shut, is a new image; the rest are the same');
  assert.deepEqual(errors, []);
});

test('the Ring\'s own people are named from Lagos, no two alike, Ngozi keeping hers; one a save made before that was is renamed the next time they are seen, and keeps the rest (#1154)', async () => {
  const { ev, errors, done } = await open();
  const r = await ev(() => {
    startGame({ slot: 1, background: 'earth', captain: 'Sam Rowe', mode: 'hired', post: 'gunner', captainKey: 'hester' }); while (G.dialog) finishEvent();
    const st = G.state, planet = currentPlanet(), folk = PORT_LAYOUTS[planet.name].folk, people = folk.map(f => portFolkPerson(planet, f));
    const out = { names: people.map(p => [p.first, p.last]) };
    const clerk = people[folk.findIndex(f => f.key === 'clerk')];
    Object.assign(clerk, { first: 'Chen', last: 'Brennan', opinion: 3 }); delete clerk.lagosNamed;  // as a save from before had them
    const again = portFolkPerson(planet, folk.find(f => f.key === 'clerk'));
    out.renamed = { same: again.id === clerk.id, name: [again.first, again.last], opinion: again.opinion };
    out.lists = { first: LAGOS_NAMES.first, women: LAGOS_NAMES.women, last: LAGOS_NAMES.last };
    return out;
  });
  await done();
  const [ngozi, ...rest] = r.names, keys = ['seller', 'repairer', 'keeper', 'clerk', 'nurse'];
  assert.deepEqual(ngozi, ['Ngozi', 'Achebe']);
  rest.forEach(([first, last], i) => {
    assert.ok((keys[i] === 'seller' ? r.lists.women : r.lists.first).includes(first), `${keys[i]}: ${first}`);
    assert.ok(r.lists.last.includes(last), `${keys[i]}: ${last}`);
  });
  assert.equal(new Set(r.names.map(n => n[0])).size, r.names.length); assert.equal(new Set(r.names.map(n => n[1])).size, r.names.length);
  assert.deepEqual(r.renamed, { same: true, name: r.names[4], opinion: 3 });
  assert.deepEqual(errors, []);
});

test('the camera (#1188): a port that fits draws as it always has at any window; a port wider than PORT_FIT_MAX draws at no less than PORT_ZOOM_MIN and pans within its ends', () => {
  const PORT_BAR = 30, fit = (layout, w, h) => {  // what drawPortView computed before the camera
    const HULL_PLATE = 12, top = Math.min(...layout.levels) - 100, bottom = Math.max(...layout.levels) + HULL_PLATE;
    const zoom = Math.min(w / layout.width, (h - PORT_BAR - 40) / (bottom - top + 40));
    return { zoom, ox: (w - layout.width * zoom) / 2 };
  };
  for (const name of Object.keys(PORT_LAYOUTS).filter(n => PORT_LAYOUTS[n].width <= PORT_FIT_MAX)) for (const [w, h] of [[1280, 800], [700, 600], [1600, 900]]) {  // the ports that fit: the Ring and Ceres
    const lay = PORT_LAYOUTS[name], c = portCamera(lay, w, h, 400), f = fit(lay, w, h);
    assert.equal(c.wide, false, `${name} at ${w}`); assert.ok(Math.abs(c.zoom - f.zoom) < 1e-9 && Math.abs(c.ox - f.ox) < 1e-9, `${name} at ${w}x${h}: as before, whatever the pan`);
  }
  assert.ok(PORT_LAYOUTS['Eros Old Town'].width > PORT_FIT_MAX && portCamera(PORT_LAYOUTS['Eros Old Town'], 1280, 800, 0).wide, 'Eros pans');
  const wide = { ...PORT_LAYOUTS['Ceres Station'], width: 2600 };
  assert.ok(wide.width > PORT_FIT_MAX);
  const c0 = portCamera(wide, 1280, 800, -500), c1 = portCamera(wide, 1280, 800, 99999), z = c0.zoom;
  assert.equal(c0.wide, true); assert.ok(z >= PORT_ZOOM_MIN, `zoom ${z}`);
  assert.equal(c0.ox, 0, 'clamped at the near end');
  assert.ok(Math.abs(c1.ox - -(2600 - 1280 / z) * z) < 1e-9, 'clamped at the far end: no blank space past the last room');
  assert.equal(c1.max, 2600 - 1280 / z); assert.equal(c1.min, 0);
});

// ---------- review minors of Eros's view (#1441) ----------
const minors = load(['js/util.js', 'js/portview.js'], { Mods: { register() {} }, HULL: { plate: 12 }, G: {}, roomFlat() {} }, ['PORT_LAYOUTS', 'portCamera', 'portSceneWho', 'portGlow', 'portDark', 'G']);

test('a hidden or very short canvas still gives the wide port a positive zoom (#1441)', () => {
  const eros = minors.PORT_LAYOUTS['Eros Old Town'];
  for (const [w, h] of [[0, 0], [1280, 0], [1280, 40]]) {
    const cam = minors.portCamera(eros, w, h, 0);
    assert.ok(cam.zoom > 0 && Number.isFinite(cam.zoom), `${w}x${h}: zoom ${cam.zoom}`);
    assert.ok(cam.max >= 0 && cam.max <= eros.width, `${w}x${h}: the pan's far end ${cam.max} within the port`);
  }
});

test('a scene naming Hob Strand gathers his figure on Eros\'s view (#1441)', () => {
  minors.G.state = { portFolk: {}, arcPeople: { hob: 'p-hob' } }; minors.G.patrons = [];
  assert.ok(minors.portSceneWho({ name: 'Eros Old Town' }, [{ id: 'p-hob', first: 'Hob' }]).includes('e-hob'));
});

test('the closed half\'s doors glow brightest in the bible\'s night, 21 to 6 (#1441)', () => {
  const alphas = hour => { const a = []; const ctx = new Proxy({}, { get: (t, k) => (k === 'createRadialGradient' ? () => ({ addColorStop: (s, c) => { if (s === 0) a.push(Number(c.match(/,([\d.]+)\)$/)[1])); } }) : () => {}), set: () => true }); minors.portGlow(ctx, { x0: 0, x1: 1200 }, 100, hour); return a; };
  for (let hour = 0; hour < 24; hour++) {
    const a = alphas(hour);
    assert.ok(a.length > 0, 'some doors glow');
    assert.ok(a.every(x => x === (minors.portDark(hour) ? 0.5 : 0.3)), `hour ${hour}: ${a[0]}`);
  }
});
