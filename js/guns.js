'use strict';

// The guns' trim (docs/superpowers/specs/2026-11-28-gunner-keeps-the-guns-design.md): how true the mounts are, from 0 to 1, kept on the hand's record
// (h.guns.trim). The fight wears it by the guns' work and a hard burn by its hard share; the gunner keeps it in a burn's downtime slot. In the fight it is
// an offset on the gunner's level, a level up at full trim (what a boresight gave, the owner's choice, 2026-11-28) and below a plain gunner at 0.
// These take the trim and return one, so they run in plain Node (tests/guns.test.js).
const GUNS = {
  START: 0.5,        // a new hand's trim, as the yard leaves the guns (a plain gunner's: offset 0); also an old save's, which has none
  LEVEL_FULL: 1,     // the level offset at full trim: today's boresight (fixed by the owner)
  LEVEL_ZERO: -1,    // the level offset at trim 0 (tuned)
  SHOT: 0.01,        // trim a shot wears
  OVERHEAT: 0.05,    // trim an overheat wears
  HARD: 0.1,         // trim a burn wears at a hard share of 1
  KEEP: 0.3,         // trim a downtime slot on the guns restores, at gunnery 0
  KEEP_LEVEL: 0.05,  // more per gunnery level
  KEPT: 0.75,        // at or above: a fight with the guns kept
  LET_GO: 0.4,       // below: a fight with the guns let go
  CREW: 0.6,         // a crew gunner's held trim at level 0
  CREW_LEVEL: 0.08,  // more per level
};

const clampTrim = t => Math.max(0, Math.min(1, t));
const gunTrim = h => (h && h.guns && typeof h.guns.trim === 'number' ? h.guns.trim : GUNS.START);
const trimLevel = trim => GUNS.LEVEL_ZERO + (GUNS.LEVEL_FULL - GUNS.LEVEL_ZERO) * trim;
const trimWorn = (trim, { shots = 0, overheats = 0 } = {}) => clampTrim(trim - GUNS.SHOT * shots - GUNS.OVERHEAT * overheats);
const trimHard = (trim, hard = 0) => clampTrim(trim - GUNS.HARD * hard);
const trimKept = (trim, level = 0) => clampTrim(trim + GUNS.KEEP + GUNS.KEEP_LEVEL * level);
const crewTrim = level => clampTrim(GUNS.CREW + GUNS.CREW_LEVEL * level);
const trimMark = trim => (trim >= GUNS.KEPT ? 'kept' : trim < GUNS.LET_GO ? 'letGo' : null);

// At the game's edge (read G): whether the hand is on the guns, the trim the fight uses, and the captain noticing guns kept or let go at a fight's start.
const handOnGuns = () => !!hired() && hired().post === 'gunner' && postMode('gunner') !== 'crewed';  // the guns are the hand's own post: a pilot covering for a laid-up gunner is not marked on them
const fightTrim = () => (handOnGuns() ? gunTrim(hired()) : crewTrim(roleSkill('gunner')));
function gunsNoticed(trim) {
  const mark = trimMark(trim), cap = hiredCaptain();
  if (!mark) return;
  recordHand(mark === 'kept' ? 'gunsKept' : 'gunsLetGo');
  if (cap) like(cap, mark === 'kept' ? 1 : -1, lifeSay(mark === 'kept' ? 'guns.kept.memory' : 'guns.letgo.memory'));
}

// The trim in words, for the slot's pick and the Weapons console (the lines of scene:screens, hired.js practiceSay).
const trimWord = trim => practiceSay(`guns.state.${trim >= GUNS.KEPT ? 'true' : trim < GUNS.LET_GO ? 'wide' : 'off'}`);

// Keeping the guns: a hand gunner's downtime on a burn (shiplife.js ACTIVITIES), offered while the trim is under 1, restoring it by the gunner's level.
ACTIVITIES.guns = {
  hiredOnly: true,
  get label() { return practiceSay('guns.label', { state: trimWord(gunTrim(hired())) }); },
  can: () => !!hired() && hired().post === 'gunner' && gunTrim(hired()) < 1,
  on: () => practiceSay('guns.on'),
  get where() { return hired() ? postOf(POSTS.gunner.role) : undefined; },
  run() {
    const before = gunTrim(hired()), after = trimKept(before, skillLevel('gunner'));
    hired().guns = { trim: after };
    return practiceSay('guns.result', { before: trimWord(before), after: trimWord(after) });
  },
};
