'use strict';

// The guns' trim's targets (docs/superpowers/specs/2026-11-28-gunner-keeps-the-guns-design.md, "How we know it worked"). Many-seed checks, so they are in the
// soak (npm run soak) and not in npm test. A chapter meets too few fights to count good ends in it, so the measure is a hybrid: the chapter soak
// (tools/soak.js) spends the burn's downtime slots by a fixed policy and records the trim at each ship fight's start, and the radar fight tool
// (tools/radarfights.js, where good ends are defined) plays fights at those trims' level offsets.
//
// Profiles:  attentive (tools/soak.js SOAK_PROFILES, #1199): a player who takes a pick every slot, spent by the policy under test.
// Sample:    chapters: seeds 1 to 40 for each slot policy (fights played, --frames), 2 to 4 ship fights a chapter; fights: the radar tool's answer policy,
//            seeds 1 to 3, 100 fights a type a seed at full trim and at none (target 1), and 50 a type a seed for each fight of a chapter at the hand's
//            gunner level then and its trim's offset (trims rounded to a tenth), so what practice earns is scored as well as what the guns do.
// Tolerance: as each target says.

const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const { closeBrowser } = require('../helpers');
const { radarFights, radarSum } = require('../../tools/radarfights');
const { load } = require('../nodecontext');

after(closeBrowser);

const { GUNS, trimLevel } = load(['js/guns.js'], { ACTIVITIES: {} }, ['GUNS', 'trimLevel']);
const TYPES = ['raider', 'corsair', 'cutter', 'raider pair'], MATTER = ['corsair', 'cutter', 'raider pair'], FSEEDS = [1, 2, 3], N = 100, GOOD = ['crippled', 'broke', 'escaped'];
const CSEEDS = Array.from({ length: 40 }, (_, i) => i + 1);

// Good ends, as a share, at a level offset: per type, and over the types.
const atShift = {};
function goodAt(shift, level = 2, n = N) {
  const key = `${shift.toFixed(2)}|${level}|${n}`;
  if (!atShift[key]) {
    const t = radarSum(FSEEDS.map(seed => radarFights({ seed, n, post: 'gunner', level, policies: ['answer'], types: TYPES, shift })));
    const share = type => { const c = t[`answer|${type}`]; return GOOD.reduce((s, e) => s + (c[e] || 0), 0) / c.n; };
    atShift[key] = { ...Object.fromEntries(TYPES.map(ty => [ty, share(ty)])), all: TYPES.reduce((s, ty) => s + share(ty), 0) / TYPES.length };
  }
  return atShift[key];
}
// A chapter policy's fights, scored: the mean good share over its fights' trims, each fight at its trim's offset.
const chapters = {};
async function policy(slots) {
  if (!chapters[slots]) {
    const { soaks } = require('../../tools/soak');
    chapters[slots] = await soaks(CSEEDS, { frames: true, slots }, 4);
  }
  return chapters[slots];
}
const trimsOf = runs => runs.flatMap(r => r.trims);
// Each fight at the hand's gunner level then (the level practice earns, and the marksman pick) and its trim's offset.
const scored = runs => { const fights = runs.flatMap(r => r.trims.map((t, i) => ({ t, level: r.levels[i] }))); return fights.reduce((s, f) => s + goodAt(trimLevel(Math.round(f.t * 10) / 10), Math.min(6, f.level), 50).all, 0) / fights.length; };

// A lone raider is won about 97% at any gunner level, so it is left out of this target (the owner, 2026-11-28); it stays the chapter's easy fight.
test('the guns matter: full trim against none moves good ends by 10 points or more against a corsair, a cutter and a raider pair', () => {
  const full = goodAt(trimLevel(1)), none = goodAt(trimLevel(0));
  for (const ty of MATTER) assert.ok(full[ty] - none[ty] >= 0.10, `${ty}: ${(100 * full[ty]).toFixed(1)}% at full trim, ${(100 * none[ty]).toFixed(1)}% at none`);
});

test('no slot policy dominates: spending every slot one way wins no more than 5 points over the mixed policy', async () => {
  for (const runs of [await policy('mixed'), await policy('practise')]) assert.ok(runs.every(r => Array.isArray(r.levels) && r.levels.length === r.trims.length), 'the soak records the gunner\'s level at each fight');
  const mixed = scored(await policy('mixed'));
  for (const slots of ['guns', 'practise', 'crew']) {
    const s = scored(await policy(slots));
    assert.ok(s - mixed <= 0.05, `${slots}: ${(100 * s).toFixed(1)}% good against mixed ${(100 * mixed).toFixed(1)}%`);
  }
});

test('no trap: a hand who never keeps the guns finishes the chapter and lives as often as one who spends slots at random', async () => {
  const never = await policy('never'), random = await policy('random');
  const done = runs => runs.filter(r => r.reached).length / runs.length, died = runs => runs.filter(r => r.ending && r.ending.title === 'The Last Run').length / runs.length;
  assert.ok(done(never) >= done(random) - 0.05, `finished: never ${(100 * done(never)).toFixed(0)}%, random ${(100 * done(random)).toFixed(0)}%`);
  assert.ok(died(never) <= died(random) + 0.05, `died: never ${(100 * died(never)).toFixed(0)}%, random ${(100 * died(random)).toFixed(0)}%`);
});

test('it moves: kept guns stay between a half and full, and guns never kept fall under 0.3 past mid-chapter', async () => {
  const mixed = trimsOf(await policy('mixed'));
  assert.ok(mixed.filter(t => t >= 0.5).length / mixed.length > 0.5, `mixed: ${mixed.filter(t => t >= 0.5).length} of ${mixed.length} fights at 0.5 or more`);
  const late = (await policy('never')).flatMap(r => r.trims.slice(Math.floor(r.trims.length / 2))).sort((a, b) => a - b);
  const median = late[Math.floor(late.length / 2)];
  assert.ok(median < 0.3, `never: the median trim at the later half of a chapter's fights is ${median} (start ${GUNS.START})`);
});
