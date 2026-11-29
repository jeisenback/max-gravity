'use strict';

// The guns' trim in the ship fight (docs/superpowers/specs/2026-11-28-gunner-keeps-the-guns-design.md): the fight reads it as an offset on the gunner's level,
// wears it by its shots and overheats, and the captain notices guns kept or let go. A crewed post holds the crew's trim and leaves the hand's alone.

const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const { open, closeBrowser } = require('./helpers');

after(closeBrowser);

const helpers = () => {
  window.fightGame = (post = 'gunner', shipId = 'raider') => {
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
  window.battle = () => { startDuel({ kind: 'pirate' }, false); const e = G.nextEvent; G.nextEvent = null; openEvent(e); return G.dialog.event.fight; };
  window.endAs = (s, end) => { G.radar = null; G.dialog = null; G.nextEvent = null; shipFightEnd(s, end); return G.nextEvent; };
  window.atTrim = trim => { fightGame('gunner'); hired().guns = { trim }; return battle(); };
};

test('full trim is the old boresight, a level up, and trim 0 is below a plain gunner', async () => {
  const { ev, done } = await open();
  await ev(helpers);
  const r = await ev(() => {
    const full = atTrim(1), base = skillLevel('gunner');
    const none = atTrim(0);
    return { full: full.state.me.skill, none: none.state.me.skill, base, up: GUNS.LEVEL_FULL, down: GUNS.LEVEL_ZERO };
  });
  await done();
  assert.equal(r.full, r.base + r.up, 'a level up at full trim');
  assert.equal(r.none, Math.max(0, r.base + r.down), 'below a plain gunner at 0, never under 0');
});

test('the fight wears the trim by its shots and overheats', async () => {
  const { ev, done } = await open();
  await ev(helpers);
  const r = await ev(() => {
    const s = atTrim(0.9); s.state.shots = 7; s.state.overheats = 1;
    endAs(s, 'crippled');
    return { trim: hired().guns.trim, want: trimWorn(0.9, { shots: 7, overheats: 1 }) };
  });
  await done();
  assert.ok(Math.abs(r.trim - r.want) < 1e-9, `${r.trim} against ${r.want}`);
});

test('a fight run from at once wears nothing and leaves no NaN', async () => {
  const { ev, done } = await open();
  await ev(helpers);
  const r = await ev(() => { const s = atTrim(0.6); endAs(s, 'ran'); return hired().guns.trim; });
  await done();
  assert.equal(r, 0.6);
});

test('a crewed post fights on the crew\'s trim and leaves the hand\'s alone, uncounted', async () => {
  const { ev, done } = await open();
  await ev(helpers);
  const r = await ev(() => {
    fightGame('pilot'); hired().guns = { trim: 0.1 };
    const s = battle(); s.state.shots = 9;
    const want = Math.max(0, roleSkill('gunner') + trimLevel(crewTrim(roleSkill('gunner'))) + (handPerk('marksman') ? 1 : 0));
    endAs(s, 'crippled');
    const rec = recordOf(hired());
    return { skill: s.state.me.skill, want, trim: hired().guns.trim, kept: rec.gunsKept || 0, letGo: rec.gunsLetGo || 0, mode: postMode('gunner') };
  });
  await done();
  assert.notEqual(r.mode, 'manual', 'the hand is not on the guns');
  assert.equal(r.skill, r.want, 'the crew gunner\'s held trim');
  assert.equal(r.trim, 0.1, 'the hand\'s trim is untouched');
  assert.deepEqual([r.kept, r.letGo], [0, 0]);
});

test('the captain notices guns kept and guns let go', async () => {
  const { ev, done } = await open();
  await ev(helpers);
  const r = await ev(() => {
    const out = {};
    fightGame('gunner'); hired().guns = { trim: 1 }; let cap = person(hired().captain), op = cap.opinion; battle();
    out.kept = { n: recordOf(hired()).gunsKept || 0, moved: cap.opinion - op };
    fightGame('gunner'); hired().guns = { trim: 0 }; cap = person(hired().captain); op = cap.opinion; battle();
    out.letGo = { n: recordOf(hired()).gunsLetGo || 0, moved: cap.opinion - op };
    return out;
  });
  await done();
  assert.equal(r.kept.n, 1); assert.ok(r.kept.moved > 0, `kept: ${r.kept.moved}`);
  assert.equal(r.letGo.n, 1); assert.ok(r.letGo.moved < 0, `let go: ${r.letGo.moved}`);
});

test('low trim says so once in the fight\'s log, and kept guns say nothing', async () => {
  const { ev, done } = await open();
  await ev(helpers);
  const r = await ev(() => {
    const line = fightSay('radar.trim.low'), low = atTrim(0).state.log.filter(l => l === line).length;
    const full = atTrim(1).state.log.filter(l => l === line).length;
    return { low, full };
  });
  await done();
  assert.deepEqual(r, { low: 1, full: 0 });
});

test('a hand killed in the fight leaves the trim as it was, and nothing throws', async () => {
  const { ev, done } = await open();
  await ev(helpers);
  const r = await ev(() => {
    const s = atTrim(0.5); s.state.shots = 20; s.handDied = true;
    G.radar = { s, feed: [], hand: {}, running: false, why: [] };
    let err = null;
    try { radarAfter(G.radar, s.state, []); } catch (e) { err = String(e); }
    return { err, trim: hired().guns.trim };
  });
  await done();
  assert.equal(r.err, null);
  assert.equal(r.trim, 0.5);
});

// ---------- the quiet days: keeping the guns, a burn's wear, the console ----------

test('keeping the guns is not offered at full trim, or to another post, and is otherwise', async () => {
  const { ev, done } = await open();
  await ev(helpers);
  const r = await ev(() => {
    fightGame('gunner'); hired().guns = { trim: 0.3 }; const low = ACTIVITIES.guns.can();
    hired().guns = { trim: 1 }; const full = ACTIVITIES.guns.can();
    fightGame('pilot'); hired().guns = { trim: 0.3 }; const pilot = ACTIVITIES.guns.can();
    return { low, full, pilot };
  });
  await done();
  assert.deepEqual(r, { low: true, full: false, pilot: false });
});

test('keeping the guns restores the trim by the gunner\'s level, and is never left out of the slot\'s five', async () => {
  const { ev, done } = await open();
  await ev(helpers);
  const r = await ev(() => {
    fightGame('gunner'); hired().guns = { trim: 0.2 };
    const shown = Array.from({ length: 6 }, (_, i) => { G.transit.lifeShown = {}; G.state.lifeTurn = i; return downtimeFive().includes(ACTIVITIES.guns); });
    const want = trimKept(0.2, skillLevel('gunner')); ACTIVITIES.guns.run();
    return { shown, trim: hired().guns.trim, want };
  });
  await done();
  assert.ok(r.shown.every(Boolean), `in the five on every turn: ${r.shown}`);
  assert.ok(Math.abs(r.trim - r.want) < 1e-9, `${r.trim} against ${r.want}`);
});

test('a burn wears the trim by its hard share', async () => {
  const { ev, done } = await open();
  await ev(helpers);
  const r = await ev(() => {
    fightGame('gunner'); G.transit = null; hired().guns = { trim: 0.9 };
    uatBurn('Ceres Station', 'pallas');
    return { trim: hired().guns.trim, want: trimHard(0.9, G.transit.hard), hard: G.transit.hard };
  });
  await done();
  assert.ok(r.hard > 0, 'the burn has a hard share');
  assert.ok(Math.abs(r.trim - r.want) < 1e-9, `${r.trim} against ${r.want}`);
});

test('an old save with no trim shows the starting trim on the Weapons console', async () => {
  const { ev, done } = await open();
  await ev(helpers);
  const r = await ev(() => {
    fightGame('gunner'); delete hired().guns;
    const d = document.createElement('div'); d.innerHTML = fightCard();
    const row = [...d.querySelectorAll('.con-read')].find(x => x.firstElementChild.textContent === 'Gun trim');
    return { shown: row && row.lastElementChild.textContent, want: trimWord(GUNS.START) };
  });
  await done();
  assert.equal(r.shown, r.want);
});

test('a pilot hand whose crew gunner is laid up does not have the guns marked against them, or worn', async () => {
  const { ev, done } = await open({ scope: 'full' });
  await ev(helpers);
  const r = await ev(() => {
    fightGame('pilot'); hired().guns = { trim: 0.1 };
    const gunner = roleHolder('gunner'); G.state.injured = { ...(G.state.injured || {}), [gunner.id]: 99 };  // laid up (crew.js roleHolder skips the injured)
    const mode = postMode('gunner'), s = battle(); s.state.shots = 9; endAs(s, 'crippled');
    const rec = recordOf(hired());
    return { mode, trim: hired().guns.trim, letGo: rec.gunsLetGo || 0, kept: rec.gunsKept || 0 };
  });
  await done();
  assert.equal(r.mode, 'manual', 'the guns are the hand\'s to work, with the gunner laid up');
  assert.equal(r.trim, 0.1, 'not worn: the guns are not the hand\'s post');
  assert.deepEqual([r.kept, r.letGo], [0, 0], 'and not marked against them');
});

// ---------- #1413: the record declares the trim; the slot's five keep the guns; the console's color follows the word ----------

test('a new hand\'s record declares the guns\' trim at the start (#1413)', async () => {
  const { ev, done } = await open();
  await ev(helpers);
  const r = await ev(() => { startGame({ slot: 1, background: 'earth', captain: 'Sam Rowe', mode: 'hired', post: 'gunner', captainKey: 'hester' }); return { guns: hired().guns, start: GUNS.START }; });  // at sign-on, before any burn wears it
  await done();
  assert.deepEqual(r.guns, { trim: r.start });
});

test('a fight in a slot that moves the trim across a mark leaves "Keep the guns" in the slot\'s five (#1413)', async () => {
  const { ev, done } = await open();
  await ev(helpers);
  const r = await ev(() => {
    fightGame('gunner'); hired().guns = { trim: 0.8 }; G.transit.lifeShown = {};
    const before = downtimeFive(), word0 = trimWord(gunTrim(hired()));
    hired().guns = { trim: 0.5 };  // as a fight in the slot would wear it: "true" to "a finger's width off"
    const after = downtimeFive(), word1 = trimWord(gunTrim(hired()));
    return { remembered: Object.keys(G.transit.lifeShown).length, before: before.includes(ACTIVITIES.guns), after: after.includes(ACTIVITIES.guns), crossed: word0 !== word1, n: after.length };
  });
  await done();
  assert.ok(r.remembered > 0, 'the slot remembers its five');
  assert.ok(r.crossed, 'the trim crossed a mark');
  assert.deepEqual([r.before, r.after], [true, true]);
});

test('the Weapons console colors the trim by the same marks as its word (#1413)', async () => {
  const { ev, done } = await open();
  await ev(helpers);
  const r = await ev(() => {
    fightGame('gunner');
    const color = trim => { hired().guns = { trim }; const d = document.createElement('div'); d.innerHTML = fightCard(); const row = [...d.querySelectorAll('.con-read')].find(x => x.firstElementChild.textContent === 'Gun trim'); return row.lastElementChild.style.color; };
    const css = c => { const d = document.createElement('b'); d.style.color = c; return d.style.color; };
    return { between: color(GUNS.KEPT - 0.03), kept: color(GUNS.KEPT), low: color(GUNS.LET_GO - 0.01), warn: css(condColor(50)), good: css(condColor(100)), bad: css(condColor(0)) };
  });
  await done();
  assert.equal(r.between, r.warn, 'under the kept mark is not green, whatever condColor makes of it');
  assert.equal(r.kept, r.good);
  assert.equal(r.low, r.bad);
});
