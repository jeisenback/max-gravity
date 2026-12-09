'use strict';

// The port view (#1101, docs/bible/ports.md, the reference frame docs/bible/ports-target.png): a cutaway of the part of a port a crew uses, drawn the way
// the burn view draws the ship (js/rooms.js: rooms as boxes in depth, warm light in a cold structure, wear where people go). A port that has one gets a
// tall view strip in place of the painted backdrop (bridge.js drawViewscreen); the rest keep theirs. Its people keep the port's hours (#1102, ports.md, How a
// port runs): who is where at an hour is portCast, from the layout's `folk` (the port's own people, the same on every visit) and its `hours`. When the hour
// moves someone, they walk there (#1124, portWalk): along a level, and up or down the well, by its stair or the spoke lift's car.
// A port is data, as the ship's layout is (LAYOUTS, layouts.js): its levels (the floor of each, in world units, outermost first) and its rooms, each a
// kind drawn by PORT_ROOMS with its own extent and words; the next port is new data and, where it has new kinds of room, new drawers. Pure drawing:
// no state read but the clock, no randomness.

// Lagos Ring (docs/bible/ports.md): a slice of the rim, three levels deep, the outermost at half a g. The rim is 200 m in radius, 10,000 world units
// (a person stands 85): over the slice the floor rises a few units at each end, too little to read, so `curve` draws it twice over; more, and the rooms
// (each a straight box set on the curve) step apart.
const PORT_LAYOUTS = {
  Earth: {
    place: 'Lagos Ring', section: 'Rim, section 14', berth: 'Berth 6, hub',
    width: 860, radius: 10000, curve: 2,
    levels: [300, 186, 72],
    // The well (#1124): the spoke lift comes down it through all three levels, its car on a rail at `car` with its doors on each landing, and the stair
    // winds up beside it, a flight a storey from `stair[0]` on the outermost level to `stair[1]` on the next, and back the other way to the one above.
    well: { car: 36, stair: [118, 72] },
    rooms: [
      // `page`: the page a click on the room opens (#1132); `stage`: where a scene that happens there gathers, by Ngozi's bay, at the hiring boards, in front of the counter (#1103)
      { id: 'well', label: 'Lift', level: 0, to: 2, x0: 0, x1: 120, kind: 'well', stage: 60 },
      { id: 'market', label: 'Market', level: 0, x0: 120, x1: 520, kind: 'market', page: 'port', stage: 270, bays: ['ngozi', 'seller', 'repairer'] },  // `bays`: whose shutters it draws, down outside their hours
      { id: 'bar', label: 'The Gravity Well', level: 0, x0: 520, x1: 860, kind: 'bar', page: 'bar', stage: 700 },
      { id: 'yard', label: 'Yard offices', level: 1, x0: 120, x1: 470, kind: 'yard', page: 'missions', stage: 230 },
      { id: 'clinic', label: 'Clinic', level: 1, x0: 470, x1: 860, kind: 'clinic', stage: 600 },
      { id: 'bunks', label: 'Bunkrooms', level: 2, x0: 120, x1: 860, kind: 'bunks', stage: 470 },
    ],
    // The port's own people (ports.md, Who is there): where each works and the hours they keep (an hour past 24 is after midnight). Ngozi is Tomas's
    // sister (lagos.md), with her food bay; the rest are made the first time and named from Lagos (LAGOS_NAMES, #1154), the same face on every visit.
    folk: [
      { key: 'ngozi', first: 'Ngozi', last: 'Achebe', job: 'food bay', room: 'market', x: 215, name: 'work', view: 'side', work: 'stove', hours: [6, 21], offer: 'plate' },  // `offer`: what they sell the hand (PORT_OFFERS)
      // The woman from Surulere's market (daydown.js, #1164): the bay between tenants is hers SELLER_DAYS after the hand mentions her to the yard clerk.
      { key: 'seller', names: 'women', job: 'phone-repair bay', room: 'market', x: 408, name: 'work', view: 'side', work: 'panel', hours: [9, 19], due: st => st.sellerAt !== undefined && st.day - st.sellerAt >= SELLER_DAYS },  // `due`: whether they are on the Ring yet
      { key: 'repairer', job: 'repair bay', room: 'market', x: 490, name: 'work', view: 'side', work: 'panel', hours: [8, 18] },
      { key: 'keeper', job: 'keeper of the Gravity Well', room: 'bar', x: 700, name: 'stand', view: 'front', hours: [11, 26], offer: 'round' },
      { key: 'clerk', job: 'yard clerk', room: 'yard', x: 420, name: 'work-sit', view: 'side', work: 'console', face: -1, hours: [7, 19], offer: 'work' },
      { key: 'nurse', job: 'clinic nurse', room: 'clinic', x: 540, name: 'stand', view: 'front', hours: [8, 20], offer: 'care' },
    ],
    // The place's hours: the yard's shift changes fill the lift lobby, the hiring boards draw contract workers by day, the Gravity Well's stools and the
    // spaces along its wall seat the bar's patrons while it is open, and the ship's crew ashore are in the market by day and at the bar after it.
    shifts: [6, 14, 22],
    spots: {
      lobby: [{ room: 'well', level: 0, x: 20 }, { room: 'well', level: 0, x: 50 }, { room: 'well', level: 0, x: 76 }],
      boards: [{ room: 'yard', x: 200, view: 'back' }, { room: 'yard', x: 315, view: 'back' }, { room: 'yard', x: 365 }],
      stools: [{ room: 'bar', x: 660, name: 'sit', view: 'side', face: 1 }, { room: 'bar', x: 740, name: 'sit', view: 'side', face: -1 }, { room: 'bar', x: 620, name: 'sit', view: 'side', face: 1 }, { room: 'bar', x: 790, name: 'sit', view: 'side', face: -1 }, { room: 'bar', x: 560 }, { room: 'bar', x: 835 }],
      market: [{ room: 'market', x: 300 }, { room: 'market', x: 352 }, { room: 'market', x: 240, name: 'sit', view: 'side', face: -1 }],
      clinic: [{ room: 'clinic', x: 690, name: 'sit' }, { room: 'clinic', x: 760, name: 'sit' }],
    },
  },
  // Ceres Station (docs/bible/ports.md, Ceres: the station; the reference frame docs/bible/ceres-target.png, #1256): a cut through the crater wall. The crater
  // floor on top, at a thirtieth of a g, flat, with the co-op's office and the lock in their rooms and the pad outside; the shaft down the left; an upper
  // ring and the lower ring below it, each a turning drum, their floors curved. Its people are named from the Belt (CERES_NAMES).
  'Ceres Station': {
    place: 'Ceres Station', section: 'Crater wall, shaft 3', berth: 'Pad 11, crater floor', clock: 'CERES TIME', backdrop: 'crater', names: 'belt',
    width: 860, radius: 6000, curve: 1, curves: [1.4, 1.4, 0], pace: [1, 1, 0.55],
    levels: [430, 270, 92],
    well: { car: 36, stair: [118, 72] },
    rooms: [
      { id: 'well', label: 'Shaft', level: 0, to: 2, x0: 0, x1: 120, kind: 'well', stage: 60 },
      { id: 'bunks', label: 'Renters\' rooms', level: 0, x0: 120, x1: 330, kind: 'bunks', stage: 220 },
      { id: 'bar', label: 'The Warren', level: 0, x0: 330, x1: 860, kind: 'warren', page: 'bar', stage: 560 },
      { id: 'market', label: 'Market', level: 1, x0: 120, x1: 360, kind: 'stalls', page: 'port', stage: 240, bays: ['parts', 'water', 'grain'] },
      { id: 'kaur', label: 'Kaur Enrichment', level: 1, x0: 360, x1: 520, kind: 'kaur', stage: 440 },
      { id: 'guild', label: 'Ice Haulers\' Guild', level: 1, x0: 520, x1: 700, kind: 'guild', stage: 600 },
      { id: 'clinic', label: 'Clinic', level: 1, x0: 700, x1: 860, kind: 'infirmary', stage: 780 },
      { id: 'yard', label: 'The co-op\'s office', level: 2, x0: 120, x1: 340, kind: 'coop', page: 'missions', stage: 260 },
      { id: 'lock', label: 'Lock', level: 2, x0: 340, x1: 540, kind: 'lockroom', stage: 440 },
      { id: 'pad', label: 'Pad 11', level: 2, x0: 540, x1: 860, kind: 'pad', outside: true },
    ],
    // The port's own people (ports.md, Ceres, Its people): the Warren's keeper, Mei Tan at the noodle stall under the co-op's stair (regulars.md), the co-op's
    // clerk, the lock's warden, Kaur's chief buyer (powers-people.md), the Guild's desk, the clinic's nurse and a stallholder in the market.
    folk: [
      { key: 'c-keeper', job: 'keeper of the Warren', room: 'bar', x: 600, name: 'stand', view: 'front', hours: [10, 27], offer: 'round' },
      { key: 'c-noodles', first: 'Mei', last: 'Tan', job: 'noodle stall', room: 'yard', x: 150, name: 'work', view: 'side', work: 'stove', hours: [6, 21], offer: 'bowl' },
      { key: 'c-clerk', first: 'Yusuf', last: 'Okonkwo-Reyes', job: 'the co-op\'s clerk', room: 'yard', x: 280, name: 'stand', view: 'front', hours: [7, 19], offer: 'work' },
      { key: 'c-warden', job: 'warden at the lock', room: 'lock', x: 400, name: 'stand', view: 'front', hours: [0, 24] },
      { key: 'c-buyer', first: 'Saoirse', last: 'Brennan', job: 'Kaur\'s chief buyer', room: 'kaur', x: 430, name: 'stand', view: 'front', hours: [7, 20] },
      { key: 'c-guild', job: 'the Guild\'s desk', room: 'guild', x: 650, name: 'work-sit', view: 'side', work: 'console', face: -1, hours: [7, 22] },
      { key: 'c-nurse', names: 'women', job: 'clinic nurse', room: 'clinic', x: 750, name: 'stand', view: 'front', hours: [8, 20], offer: 'care' },
      { key: 'parts', job: 'parts stall', room: 'market', x: 170, name: 'work', view: 'side', work: 'stock', hours: [8, 18] },
    ],
    shifts: [6, 14, 22],
    spots: {
      lobby: [{ room: 'well', level: 2, x: 30 }, { room: 'well', level: 0, x: 60 }, { room: 'well', level: 1, x: 80 }],
      boards: [{ room: 'guild', x: 560, view: 'back' }, { room: 'guild', x: 600, view: 'back' }],
      stools: [{ room: 'bar', x: 510, name: 'sit', view: 'side', face: 1 }, { room: 'bar', x: 560, name: 'sit', view: 'side', face: -1 }, { room: 'bar', x: 610, name: 'sit', view: 'side', face: 1 }, { room: 'bar', x: 660, name: 'sit', view: 'side', face: -1 }, { room: 'bar', x: 420 }, { room: 'bar', x: 720 }],
      market: [{ room: 'market', x: 220 }, { room: 'market', x: 300 }, { room: 'yard', x: 230, name: 'sit', view: 'side', face: 1 }],
      clinic: [{ room: 'clinic', x: 820, name: 'sit' }],
    },
  },
  // Eros Old Town (#1424, docs/bible/ports.md, Eros Old Town; the reference cut docs/bible/eros-target.png): one long street from the boom, wider than the
  // view, so the player pans it (#1188). The old docks above, lit at the near end where the ship's berth and the trust's office are and capped beyond; the
  // street below, from the stalls at the foot of the drop through the lit half to the air plant, and past it the closed half, `dark` at every hour. Almost
  // no weight: people move hand over hand. Its people are named from the old town (EROS_NAMES); Hob Strand is the air at Eros arc's (`arc`, js/arcs.js).
  'Eros Old Town': {
    place: 'Eros Old Town', section: 'Main Street, the old docks', berth: 'Berth 4, the old docks', clock: 'EROS TIME', backdrop: 'rock', names: 'eros',
    width: 2600, radius: 1e9, curve: 0, pace: [0.6, 0.6],
    levels: [330, 170],
    well: { car: 36, stair: [100, 60] },
    rooms: [
      { id: 'well', label: 'The drop', level: 0, to: 1, x0: 0, x1: 120, kind: 'well', stage: 60 },
      { id: 'market', label: 'Stalls', level: 0, x0: 120, x1: 420, kind: 'tradestalls', page: 'port', stage: 260 },
      { id: 'yard', label: 'Hiring and traders', level: 0, x0: 420, x1: 600, kind: 'desk', page: 'missions', stage: 520 },
      { id: 'bar', label: 'The Last Strike', level: 0, x0: 600, x1: 1000, kind: 'strike', page: 'bar', stage: 800 },
      { id: 'bays', label: 'Repair bays', level: 0, x0: 1000, x1: 1240, kind: 'bays', stage: 1120 },
      { id: 'clinic', label: 'Clinic', level: 0, x0: 1240, x1: 1420, kind: 'infirmary', stage: 1330 },
      { id: 'fence', label: 'The fence', level: 0, x0: 1420, x1: 1580, kind: 'fence', stage: 1500 },
      { id: 'bunks', label: 'Rooms', level: 0, x0: 1580, x1: 1760, kind: 'flats', stage: 1670 },
      { id: 'airplant', label: 'Air plant', level: 0, x0: 1760, x1: 1960, kind: 'airplant', stage: 1860 },
      { id: 'closed', label: 'The closed half', level: 0, x0: 1960, x1: 2600, kind: 'closed', dark: true, stage: 2200 },
      { id: 'lock', label: 'Berth 4', level: 1, x0: 120, x1: 460, kind: 'docks', stage: 300 },
      { id: 'trust', label: 'The trust\'s office', level: 1, x0: 460, x1: 700, kind: 'trust', stage: 600 },
      { id: 'shut', label: 'The old docks', level: 1, x0: 700, x1: 2600, kind: 'shutdocks', stage: 900 },
    ],
    // The port's own people (ports.md, Eros Old Town, Its people): the Last Strike's keeper, the trader at the stalls, the traders' desk, Marcus Feld at the
    // trust's office and Hob Strand at the air plant (powers-people.md), the doctor, the repairer, and one closed-half resident, out in the town's evening.
    folk: [
      { key: 'e-keeper', job: 'keeper of the Last Strike', room: 'bar', x: 760, name: 'stand', view: 'front', hours: [12, 27], offer: 'round' },
      { key: 'e-trader', job: 'the stalls at the drop', room: 'market', x: 200, name: 'work', view: 'side', work: 'stock', hours: [7, 20] },
      { key: 'e-clerk', job: 'the traders\' desk', room: 'yard', x: 540, name: 'stand', view: 'front', hours: [8, 18], offer: 'work' },
      { key: 'e-feld', first: 'Marcus', last: 'Feld', job: 'the trust\'s agent', room: 'trust', x: 640, name: 'work-sit', view: 'side', work: 'console', face: -1, hours: [8, 17] },
      { key: 'e-hob', arc: 'hob', job: 'air steward', room: 'airplant', x: 1900, name: 'work', view: 'side', work: 'panel', hours: [6, 22] },
      { key: 'e-doctor', job: 'the clinic\'s doctor', room: 'clinic', x: 1300, name: 'stand', view: 'front', hours: [9, 21], offer: 'care' },
      { key: 'e-repairer', job: 'repair bays', room: 'bays', x: 1080, name: 'work', view: 'side', work: 'panel', hours: [7, 19] },
      { key: 'e-resident', job: 'the closed half', room: 'closed', x: 2240, name: 'stand', view: 'front', hours: [18, 31] },
    ],
    shifts: [6, 14, 22],
    spots: {
      lobby: [{ room: 'well', level: 0, x: 60 }],
      boards: [{ room: 'yard', x: 440, view: 'back' }],
      stools: [{ room: 'bar', x: 750, name: 'sit', view: 'side', face: 1 }, { room: 'bar', x: 800, name: 'sit', view: 'side', face: -1 }],
      market: [{ room: 'market', x: 300 }, { room: 'market', x: 360 }],
      clinic: [{ room: 'clinic', x: 1380, name: 'sit' }],
    },
  },
};
const PORT_MORNING = 7;  // a night passed in port by its button or key wakes at seven (ports.md, The port's clock); the view's own clock runs on through the night
const portOpen = (hours, hour) => { const [a, b] = hours, h = b > 24 && hour < a ? hour + 24 : hour; return h >= a && h < b; };
const portDark = hour => hour >= 21 || hour < 6;  // the rim's lights down: Lagos's night
// The hour at a landing (ports.md): the port's own dice, from the port and the day, so it moves no other system's rolls; a morning, a day or an evening.
const arrivalHour = (planet, day) => 8 + (Math.abs(hash(`${planet.name}|${day}|arrive`)) % 120) / 10;

// Who is on the view at `hour` (pure: the layout, the hour, the bar's patrons and the ship's crew ashore, each { id, first, role }, and the day for the port's dice):
// a list of { who, room, lv, x, name, view, face, kind } where lv is the level and kind is 'folk' (the port's own), 'patron', 'worker' or 'crew'. Nobody is drawn twice.
function portCast(layout, hour, patrons, crew, day) {
  const out = portCastAt(layout, hour, patrons, crew, day), rooms = Object.fromEntries(layout.rooms.map(r => [r.id, r]));
  return out.map(c => ({ ...c, lv: c.lv !== undefined ? c.lv : rooms[c.room].level }));
}
function portCastAt(layout, hour, patrons, crew, day) {
  const out = [], seed = k => Math.abs(hash(`${layout.place}|${day}|${Math.floor(hour)}|${k}`)), take = (list, n) => list.slice(0, Math.max(0, Math.min(n, list.length)));
  for (const f of layout.folk) if (portOpen(f.hours, hour)) out.push({ who: f.key, room: f.room, x: f.x, name: f.name, view: f.view, face: f.face || 1, kind: 'folk', ...(f.work ? { work: f.work } : {}) });  // `work`: the kind of work they do at their post (figures.js WORK, #1451)
  const keeper = layout.folk.find(f => f.room === 'bar'), barOpen = !keeper || portOpen(keeper.hours, hour);
  const s = layout.spots;
  if (barOpen) take(patrons, hour >= 17 || hour < 2 ? s.stools.length : 2).forEach((p, i) => out.push({ who: p.id, room: s.stools[i].room, x: s.stools[i].x, name: s.stools[i].name || 'stand', view: s.stools[i].view || 'front', face: s.stools[i].face || 1, kind: 'patron' }));
  const nearShift = layout.shifts.some(h => Math.abs(hour - h) < 1 || Math.abs(hour - h + 24) < 1);
  if (nearShift) take(s.lobby, 1 + (seed('lobby') % s.lobby.length)).forEach((sp, i) => out.push({ who: `worker:lobby:${i}`, room: sp.room, lv: sp.level, x: sp.x, name: 'stand', view: 'front', face: 1, kind: 'worker' }));
  if (hour >= 8 && hour < 18) take(s.boards, 1 + (seed('boards') % s.boards.length)).forEach((sp, i) => out.push({ who: `worker:boards:${i}`, room: sp.room, x: sp.x, name: 'stand', view: sp.view || 'front', face: 1, kind: 'worker' }));
  if (hour >= 9 && hour < 19 && seed('clinic') % 2) take(s.clinic, 1).forEach((sp, i) => out.push({ who: `worker:clinic:${i}`, room: sp.room, x: sp.x, name: sp.name, view: 'front', face: 1, kind: 'worker' }));
  const ashore = hour >= 18 && barOpen ? s.stools.slice(Math.min(patrons.length, s.stools.length)) : hour >= 9 && hour < 18 ? s.market : [];
  take(crew, Math.min(ashore.length, 1 + (seed('crew') % 2))).forEach((c, i) => out.push({ who: c.id, room: ashore[i].room, x: ashore[i].x, name: ashore[i].name || 'stand', view: ashore[i].view || 'front', face: ashore[i].face || 1, kind: 'crew', role: c.role }));
  return out;
}

// Walking (#1124, ports.md, Its people): from where someone was to where the hour puts them, along a level at the crew's pace aboard (shiplife.js), and up
// or down the well: one storey by the stair, more, or to and from the spoke, by the car. Anyone the hour brings comes down the spoke in the car, and anyone
// it takes goes up it. A walker is a cast entry ({ who, kind, role, lv, x, and a posture }) with `via` ('stair' or 'car' while between levels) and
// `walked` (the ground covered, for the stride). Pure: the walkers before, the cast now, the layout, the seconds since; `snap` puts everyone in place
// (reduced motion, or no walkers yet: a landing, a morning). The spoke is the level past the last.
const PORT_PACE = 90, PORT_STAIR = 0.6, PORT_CAR = 0.8;  // world units a second along a level (a person stands 85); storeys a second on the stair, and in the car
const portFloor = (layout, lv) => { const L = layout.levels, i = Math.max(0, Math.min(L.length - 2, Math.floor(lv))); return L[i] + (L[i + 1] - L[i]) * (lv - i); };
// Where the stair is at lv, a storey's flight running from one end to the other and the next back again; at a level, the foot of the flight up and the head of the one down.
const portStairX = (well, lv) => { const s = Math.floor(lv), [a, b] = s % 2 ? [well.stair[1], well.stair[0]] : well.stair; return a + (b - a) * (lv - s); };
function portStep(w, to, layout, dt) {
  const well = layout.well, spoke = layout.levels.length, n = { ...w, walked: w.walked || 0 }, reach = PORT_PACE * dt * ((layout.pace || [])[Math.round(w.lv || 0)] || 1);  // `pace`: a level's walk against the Ring's, slower where there is little weight (Ceres's crater floor, #1256)
  const along = tx => { const d = tx - n.x; if (d) n.face = Math.sign(d); if (Math.abs(d) <= reach) { n.walked += Math.abs(d); n.x = tx; return true; } n.x += Math.sign(d) * reach; n.walked += reach; return false; };
  const walking = () => Object.assign(n, { name: 'walk', view: 'side' });
  if (n.lv !== to.lv) {
    const via = n.via || (to.lv >= spoke || n.lv >= spoke || Math.abs(to.lv - n.lv) > 1 ? 'car' : 'stair');
    if (!n.via) { if (along(via === 'car' ? well.car : portStairX(well, n.lv))) n.via = via; return walking(); }  // to the car's doors or the stair's foot
    const d = Math.sign(to.lv - n.lv), end = via === 'stair' ? (d > 0 ? Math.floor(n.lv) + 1 : Math.ceil(n.lv) - 1) : to.lv;  // the stair a storey at a time
    const step = (via === 'car' ? PORT_CAR : PORT_STAIR) * dt;
    n.lv = Math.abs(end - n.lv) <= step ? end : n.lv + d * step;
    if (Number.isInteger(n.lv)) n.via = null;  // off at a landing
    if (via === 'car') return Object.assign(n, { name: 'stand', view: 'front' });
    const x = portStairX(well, n.lv); n.walked += Math.abs(x - n.x); if (x !== n.x) n.face = Math.sign(x - n.x); n.x = x;
    return walking();
  }
  if (n.x !== to.x) { along(to.x); return walking(); }
  return Object.assign(n, { name: to.name, view: to.view, face: to.face });
}
function portWalk(walkers, cast, layout, dt, snap) {
  if (!walkers || snap) return cast.map(c => ({ ...c, walked: 0, via: null }));
  const spoke = layout.levels.length, by = new Map(walkers.map(w => [w.who, w])), out = [];
  for (const c of cast) {
    const w = by.get(c.who); by.delete(c.who);
    out.push({ ...portStep(w || { ...c, lv: spoke, x: layout.well.car, via: 'car' }, c, layout, dt), room: c.room, kind: c.kind, role: c.role });
  }
  for (const w of by.values()) { const n = portStep(w, { lv: spoke, x: layout.well.car }, layout, dt); if (n.lv < spoke) out.push(n); }
  return out;
}
// A scene's people where it happens (#1103, ports.md Scenes from people), as a burn scene stages its people in the cutaway (stageScene, shiplife.js).
// Pure: the cast, the scene's people as cast `who`s in the order the scene names them, the layout, and the room the scene happens in (its `place`),
// if it has one. Those of them on the view gather where the first is when the first is there already (or the scene has no place), and else at the
// room's `stage`: the first stays as they are, the rest stand beside them, facing them; anyone else standing there steps aside. A scene with nobody on
// the view changes nothing. Marked `staged`.
const PORT_STAGE_GAP = 60;  // between two in a scene: a little over a body's width
function portStage(cast, who, layout, place) {
  const named = [...new Set(who)].map(w => cast.find(c => c.who === w)).filter(Boolean);
  if (!named.length) return cast;
  const at0 = layout.rooms.find(r => r.id === portRoomAt(layout, named[0])), there = layout.rooms.find(r => r.id === place && r.stage !== undefined);
  const room = there && there !== at0 ? there : at0, keep = room === at0, well = layout.rooms.find(r => r.kind === 'well');
  const a = keep ? named[0] : { x: room.stage, lv: room.level };  // the first where they are, or the place's spot
  const inRoom = x => Math.max(room.x0 + 20, Math.min(room.x1 - 20, x)), onLevel = x => Math.max(well.x1 + 20, Math.min(layout.width - 20, x));
  const spots = named.map((c, i) => (i || !keep ? inRoom(a.x + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * PORT_STAGE_GAP) : a.x));
  const lo = Math.min(...spots) - PORT_STAGE_GAP / 2, hi = Math.max(...spots) + PORT_STAGE_GAP / 2, at = new Map(named.map((c, i) => [c.who, i]));
  return cast.map(c => {
    if (at.has(c.who)) { const i = at.get(c.who); return i || !keep ? { ...c, room: room.id, lv: a.lv, x: spots[i], name: 'stand', view: 'side', face: Math.sign(a.x - spots[i]) || (i % 2 ? -1 : 1), staged: true } : { ...c, staged: true }; }
    if (c.lv !== a.lv || c.x <= lo || c.x >= hi) return c;
    return { ...c, x: onLevel(c.x - lo < hi - c.x ? lo - PORT_STAGE_GAP / 2 : hi + PORT_STAGE_GAP / 2), name: 'stand', view: 'front', face: 1 };  // out of the way
  });
}

// The room a walker is drawn in: the well, while between levels or at its landings; else the room on their level they are in.
function portRoomAt(layout, c) {
  const well = layout.rooms.find(r => r.kind === 'well');
  if (!Number.isInteger(c.lv) || c.lv >= layout.levels.length || c.x < well.x1) return well.id;
  const on = layout.rooms.filter(r => r.level === c.lv && r !== well);
  return (on.find(r => c.x >= r.x0 && c.x < r.x1) || on[on.length - 1]).id;
}

// The ports' own people's word for the day (#1103, ports.md Scenes from people; docs/bible/voice.md): three each, by the layout's folk key, taken in
// turn by the day and not by a draw. {first} is their own first name. Read through the editor's words (lines:port-folk). The Ring's from lagos.md and
// people/tomas.md for Ngozi; Ceres's (the `c-` keys and the parts stall, #1265) from ceres.md, regulars.md and powers-people.md.
const PORT_WORDS = {
  ngozi: [
    '"You\'re off Tomas\'s ship." Ngozi puts a plate of rice and stew on the counter before you\'ve asked for one. "He sends money and he doesn\'t send messages. Tell him Chidi made the football team at school. He\'ll pretend he isn\'t pleased."',
    'Ngozi is frying puff-puff for the two o\'clock shift, a tray at a time. "There used to be three trays by now," she says. "Sit down. You can have the ones that came out flat."',
    '"Is he eating, on that ship?" Ngozi wipes the counter. "He says the food is fine. Tomas always says the food is fine."',
  ],
  repairer: [
    '{first} has a suit glove open under the lamp and is fitting new seals to the fingers. "The agencies issue these for the contract and don\'t take them back," {first} says. "People sell them to me when they go down, and I sell them to the next lot coming up."',
    '{first} is soldering something small under a magnifier. "The Orbitals lost again," {first} says, without looking up. "Three nil. To a Luna side."',
    '{first} counts a handful of seals into a bag. "The permit\'s up in March, and they want it in scrip this year, not trade notes." {first} ties the bag. "Thirty for the lot."',
  ],
  keeper: [
    '{first} puts a glass in front of you. "Scrip or trade notes? Scrip\'s cheaper this week." {first} wipes the copper where the glass was.',
    '"Shift\'s off at two and they all come in at once," {first} says, filling a jug. "Have a stool now, or stand later."',
    'The ring channel is on over the bar, with the Orbitals two down at half time. "Every week," {first} says. "Scrip or trade notes?"',
  ],
  seller: [
    '"Nobody up here fixes their own phone," {first} says, working a pick in under a battery. "On the mainland everybody does. Then they bring it to me."',
    'A yard worker waits at the counter while {first} tests a charging port. "The dust up here is different," {first} says. "Fine, like flour. It gets in everywhere. Down there it\'s sand, you can blow it out."',
    '"My sister thinks I\'m mad," {first} says. "She says, who goes up to fix phones? I tell her, who pays the rent on the market street? The rent\'s more up here. But they pay."',
  ],
  clerk: [
    '{first} looks up from a contract. "If you\'re after work, the boards are behind you. Welding\'s a three-week wait. Rigging\'s four, unless you\'ve got your own harness."',
    '"Tycho took another refit off us," {first} says. "That\'s a shift\'s worth of berths free from Thursday, if you know anyone who wants to come up."',
    '{first} is on a call to an agency, reading a roster out a name at a time. "No, Okafor\'s gone down. No, him too." {first} puts a hand over the mic. "Sorry. With you in a minute."',
  ],
  nurse: [
    '"Cuts, burns and eyes," {first} says. "Mostly eyes this week. Somebody\'s not wearing the visor. Sit if you\'re waiting, the bench is free."',
    '{first} is counting dressing packs into a drawer. "We\'ve got the clinic contract till the end of the year," {first} says. "After that it goes out to tender again. Last time it went to a firm on the mainland, and nobody came up for a month."',
    '"Ear infections this week, mostly from the top bunkrooms," {first} says. "It\'s the filters up there. Maintenance has the ticket." {first} goes back to the screen.',
  ],
  'c-keeper': [
    '{first} pours from the tap and marks it on the slate under the water ration. "Renters pay at the end of the week, members pay now," {first} says. "Which are you?"',
    '"Second shift\'s off in twenty minutes," {first} says, setting glasses out along the bar. "They\'ll come down the long stair. The lift\'s always slow at the change."',
    '{first} wipes the bar where the ring\'s curve sends the glasses sliding. "Put it down on the high side," {first} says. "Everyone learns."',
  ],
  'c-noodles': [
    '"Pork or the mushroom. The mushroom\'s grown here. The pork came in frozen, and it costs like it." Mei Tan ladles broth into a bowl before you answer.',
    'Mei Tan is writing the prices up on the board again. "Water went up," she says. "Broth\'s mostly water."',
    'Mei Tan has the council\'s letter about the lease under the cash tin. "Renewal\'s in June," she says. "Yusuf says he\'ll read it before I sign. He reads everything twice."',
  ],
  'c-clerk': [
    '"If you\'re after a berth on one of ours, the board\'s behind you," Yusuf says. "The hulls in chalk are full. The ones in pencil, ask me."',
    'Yusuf has two quarters\' books open side by side and a third on the screen. "The lender\'s officer comes Thursday," he says, and goes back to the column.',
    '"Kettle wants the meeting moved to first shift," Yusuf says, writing it down. "Half the members are on first shift. He says that\'s the point."',
  ],
  'c-warden': [
    '{first} checks your papers against the screen and hands them back. "Weapons stay on the ship. That\'s the knife on your belt too, if it\'s longer than your hand."',
    '{first} runs a finger down the manifest. "Any machine parts in that? You\'ll want the licence, or it\'s duty at the counter." {first} stamps it before you answer.',
    '{first} is eating a bowl of Mei Tan\'s noodles at the lock desk, one eye on the feed from the pads. "Two co-op boats in tonight," {first} says. "They always come in together."',
  ],
  'c-buyer': [
    '"Posted price, delivered to the Vesta depot\'s tanks, less the assay," Saoirse Brennan says. "If you\'re carrying ice, that\'s the number. If you\'re not, I\'m busy."',
    'Saoirse Brennan is reading the haulers\' assays off a screen, one load at a time. "Too much dust in that one," she says, and marks it down a tenth.',
    '"Arjun\'s gone back to Vesta for the month," Saoirse Brennan says. "His father wants him at the depot." She signs a purchase order and puts it on the pile.',
  ],
  'c-guild': [
    '{first} slides a form across the desk. "Membership\'s by the year, off your wage once you\'re on a hauler. Until then it\'s cash." {first} taps the line for the signature.',
    '"Mirela\'s in with the council," {first} says. "Berth rates. It\'s always the berth rates."',
    '{first} is pinning the week\'s hauls on the board: which hull, which rock, what the ice assayed at. "Kaur took the lot at the posted price," {first} says. "Again."',
  ],
  'c-nurse': [
    '"Members are on the Guild\'s cover," {first} says. "Renters pay at the desk first." She hands you a form on a board.',
    '{first} is changing the sheets on the cots. "Frostbite this week," she says. "A suit heater went on the ice house\'s second shift. He\'ll keep the fingers."',
    '"Ilka\'s on nights again," {first} says, signing a chart. "Fourth week. Nights pay a third more."',
  ],
  parts: [
    '{first} turns a pump housing over in both hands. "Off a hauler they broke up last month," {first} says. "Nobody\'ll rate it, but it\'s got years in it."',
    '"Rated parts are at the outfitter," {first} says. "Same part, three times the price, and a sticker." {first} goes back to the bench.',
    '{first} is sorting valve seals into jars by size. "The council wants the stall fee in advance from next quarter," {first} says. "So the seals are up."',
  ],
  // Eros Old Town's own people (#1424, ports.md, Eros Old Town, Its people); Hob's are about the plant, never about where the air at Eros arc stands
  'e-keeper': [
    '"The stools have straps," {first} says. "Most nights somebody\'s asleep in one by close."',
    '{first} is polishing a holo frame with a sleeve. In it a crowd from the boom is cheering at something off the edge of the picture. "My grandmother is the one in the hat," {first} says.',
    '{first} sets the glasses down with their lids on, the way Eros does. "The Last Strike was the seam\'s name," {first} says. "The last one. You can see where it ran from the air plant, if you know where to look."',
  ],
  'e-trader': [
    '{first} has a crate of valve seats, each one tagged with the hull it came off. "Any of these will fit something," {first} says. "That\'s the trade."',
    '"The trust takes a cut of every sale at the drop," {first} says, and taps a sign nobody has read in years. "So does everyone else. I\'m cheaper."',
    '{first} is sorting bolts by feel, without looking. "Twenty years at these racks," {first} says. "I could do it in the closed half, in the dark."',
  ],
  'e-clerk': [
    '{first} has one sheet of work pinned up and a thumb on the pin to keep it there. "Busy day," {first} says.',
    '"The traders\' desk signs for anything that leaves Eros," {first} says. "These days that\'s mostly furniture."',
    '{first} looks up from the ledger. "If it\'s cargo you want, there\'s some. If it\'s honest cargo, there\'s less."',
  ],
  'e-feld': [
    '"The charge is posted," {first} Feld says, without looking up, and points at the board. "Air, heat, light. Nobody pays for the dark."',
    '{first} Feld is going down a map of the town with a pencil, and stops at the yellow line. "Fourteen corridors," he says. "Not one of them on the books."',
    '"The inspectors come round twice a year," {first} Feld says. "Everyone knows when. It\'s on the board, next to the rates."',
  ],
  'e-hob': [
    '{first} has a hand flat on the plant\'s housing, feeling for something under the noise. "Bearing on number two," {first} says. "She\'ll do another year. She always says that."',
    '"Both halves breathe the same air," {first} says over the fans. "It doesn\'t know where the line is. Only the meter does."',
    '{first} is wiping down a filter the size of a door. "Every grain of Eros ends up in here," {first} says. "The rock gets into everything."',
  ],
  'e-doctor': [
    '"I take what you have," {first} says, "and I mean that. Last week it was a tin of coffee and a pair of good boots."',
    '{first} is setting a mechanic\'s finger in a splint made from a cable tie. "Bones heal slow out here," {first} says. "Six weeks in that, and then you do the exercises, or you don\'t."',
    '{first} keeps the clinic\'s lamp on after hours, for the closed half. "They come in late," {first} says. "Nobody asks where from."',
  ],
  'e-repairer': [
    '{first} is welding a patch on a hatch that came in on a cart. "We patch," {first} says. "For a refit you want a yard. For a yard you want money."',
    '"Hold that," {first} says, and hands you the end of a pipe, and forgets about you for a while.',
    '{first} has a board of parts on the wall, every one labelled in a different hand. "Most of these were somebody\'s," {first} says.',
  ],
  'e-resident': [
    '{first} is carrying a heater coil wrapped in a coat. "It\'s warmer behind the doors than it looks," {first} says.',
    '"The trust counts the lit half," {first} says. "We count ourselves. It comes out about the same."',
    '{first} is chalking a line on a shutter, the last of a long row. "One for every winter," {first} says. "My mother started it."',
  ],
};
// What they offer the hand (the owner, 2026-11-13), the first two from the hand's own savings: a plate at Ngozi's, once a day, which Tomas likes once a visit;
// while the hand is hurt, the nurse's care, which takes days off it as a medic aboard does (MEDIC_DAYS), more of them; and the clerk's word on work, which
// is the Missions page, where the station's jobs are (jobs.js). The results are taken in turn by the day.
const PORT_PLATE = 120, PORT_CARE = 800, PORT_CARE_DAYS = 4;
const PORT_OFFERS = {
  plate: {
    label: 'Buy a plate ({cost} cr)', eaten: 'You\'ve eaten here today.', memory: 'You ate at Ngozi\'s stall on the ring.',
    result: [
      'Ngozi gives you more rice than the last person got, and takes your money without counting it. "Eat it here," she says. "The plates don\'t come back otherwise."',
      'Ngozi spoons stew over the rice and puts two puff-puff on the side of the plate. "Those are from this morning," she says. "Don\'t tell anyone they were free."',
      'Ngozi hands you the plate and goes back to the hob. The screen at the end of the counter has the Orbitals on with the sound off. You eat standing up while the shift comes in.',
    ],
  },
  bowl: {  // Mei Tan's, at Ceres (#1265)
    label: 'Buy a bowl ({cost} cr)', eaten: 'You\'ve eaten here today.',
    result: [
      'Mei Tan puts the bowl on the ledge of the stall with the chopsticks across it. "Bowl comes back to me," she says. "I\'m not paying the deposit on another fifty."',
      'Mei Tan gives you the mushroom, and a spoon of chilli oil you didn\'t ask for. A rigger off the yard\'s first shift eats standing next to you, out of the same pot.',
      'Mei Tan fills the bowl to the rim. "Last of the pot," she says. "Second shift will want a new one." She puts the water on.',
    ],
  },
  care: {
    label: 'Have it seen to ({cost} cr)',
    result: [
      '{first} takes off the dressing from the ship, cleans the wound and puts a better one on. "Keep it dry. Come back if it goes hot."',
      '{first} looks at it under the lamp for a while. "It\'s healing. Slowly." {first} glues the worst of it and writes something down. "Leave it alone and it\'ll be quicker than it was going to be."',
      '{first} gives you a strip of tablets and a printed sheet that says what the label says. "One with food. You\'ll have been told that before."',
    ],
  },
};
// One of the offers' lines, through the editor's words (lines:port-offers): `key` is a line of it, or 'result' for the day's one; {first} is the seller's name, {cost} the price.
function portOfferSay(kind, key, p, day) {
  const o = linedText('lines:port-offers', PORT_OFFERS)[kind], line = key === 'result' ? o.result[day % o.result.length] : o[key];
  return line.replace(/\{first\}/g, p.first).replace(/\{cost\}/g, fmt(kind === 'care' ? PORT_CARE : PORT_PLATE));  // a bowl is a plate's price
}
// The scene a click on one of them opens: their word for the day, where they work, with them in it (portStage gathers them there), what they sell if
// they sell anything now, and leaving them to it. `st` is the save: the day, the hand's savings, and when they last ate here and arrived.
function portWordEvent(f, p, st) {
  const words = linedText('lines:port-folk', PORT_WORDS)[f.key], day = st.day, choices = [];
  const food = f.offer === 'plate' || f.offer === 'bowl' ? f.offer : null;  // Ngozi's plate, or Mei Tan's bowl at Ceres (#1265), each a meal a day
  if (food) choices.push({ label: portOfferSay(food, 'label', p, day), ...gated(needCr(PORT_PLATE), notYet(() => st.portAte === day, portOfferSay(food, 'eaten', p, day))), run() {
    st.credits -= PORT_PLATE; st.portAte = day;
    const t = food === 'plate' && tomasAboard();
    if (t && st.portTomas !== st.portArrived) { st.portTomas = st.portArrived; like(t, 1, portOfferSay('plate', 'memory', p, day)); }  // once a visit
    return portOfferSay(food, 'result', p, day);
  } });
  if (f.offer === 'care' && handHurt()) choices.push({ label: portOfferSay('care', 'label', p, day), ...gated(needCr(PORT_CARE)), run() {
    st.credits -= PORT_CARE; career().hurtUntil -= PORT_CARE_DAYS;
    return portOfferSay('care', 'result', p, day);
  } });
  if (f.offer === 'work' && hired()) for (const id of jobBoard().ids) {  // the clerk's work: the day's station jobs, the hand's as on the Missions page (jobs.js, #1426)
    const j = JOBS.find(x => x.id === id);
    choices.push({ label: `${jobTitle(j)} (${jobTermsLine(j)})`, ...gated(notYet(() => jobBoard().done, 'You have worked a job here today.')), run() { G.nextEvent = jobTake(id); return null; } });  // the scene closes onto the job's first stage
  }
  if (f.key === 'clerk' && st.metSeller && st.sellerAt === undefined) choices.push({ label: lagosSay('seller.mention'), run() { st.sellerAt = day; return lagosSay('seller.clerk', { first: p.first }); } });  // the woman from Surulere (daydown.js, #1164), once
  if (f.offer === 'round' && G.patrons && G.barState) choices.push({ label: sceneSay('scene:bar-round', 'label', { cost: fmt(roundCost()) }), ...gated(needCr(roundCost()), notYet(() => G.barState.round, sceneSay('scene:bar-round', 'label.done'))), run: () => buyRound(st) });  // the keeper's round, the Bar page's (bar.js, #1426)
  choices.push({ label: 'Leave them to it', keep: true, run: () => null });
  // A word that is for something the day down led to (daydown.js, #1164), once, which they have whatever you do next: the crayfish brought up from
  // Surulere for Ngozi, the seller's first word in her bay, and what the hand saw of the repairer's or the keeper's life below. Otherwise the day's word.
  const once = f.key === 'ngozi' && st.forNgozi ? ['ngozi', () => delete st.forNgozi] : f.key === 'seller' && !st.sellerMet ? ['seller', () => { st.sellerMet = true; }]
    : st.belowFor === f.key ? [`below.${f.key}`, () => delete st.belowFor] : null;
  const taken = c => ({ ...c, run() { once[1](); like(p, 1, lagosSay(`${once[0]}.memory`)); return c.run(); } });
  return { title: `${p.first} ${p.last}`, text: once ? lagosSay(`${once[0]}.given`, { first: p.first }) : words[day % words.length].replace(/\{first\}/g, p.first), people: [p.id], place: f.room, personal: true, choices: once ? choices.map(taken) : choices };
}

// The Ring's people are named from Lagos (lagos.md: Yoruba, Igbo and Hausa, and English for work; #1154), by the port's dice: a first name from `first`,
// or from `women` for one whose lines say she (a folk entry's `names`), and a surname. Not Achebe, which is Ngozi's family's.
const LAGOS_NAMES = {
  first: ['Adebayo', 'Tunde', 'Femi', 'Kemi', 'Bisi', 'Segun', 'Chidi', 'Emeka', 'Obinna', 'Uche', 'Nkechi', 'Ifeoma', 'Musa', 'Aminu', 'Hauwa', 'Zainab', 'Grace', 'Daniel', 'Joy', 'Samuel'],
  men: ['Tunde', 'Femi', 'Segun', 'Chidi', 'Obinna', 'Uche', 'Musa', 'Aminu', 'Daniel', 'Samuel', 'Adebayo'],  // the boy from Yaba (daydown.js, #1164); not Emeka, Tomas's father
  women: ['Funmilayo', 'Yetunde', 'Folake', 'Adaeze', 'Chiamaka', 'Halima', 'Aisha', 'Blessing'],
  last: ['Adeyemi', 'Okonkwo', 'Balogun', 'Okafor', 'Bello', 'Eze', 'Adebayo', 'Nwosu', 'Ibrahim', 'Oyelaran', 'Danjuma', 'Okoro', 'Afolabi', 'Uzor', 'Abubakar'],
};
// Ceres's own people's names (#1256): the Belt's mix, none of them a name the bible gives someone at Ceres already (regulars.md, powers-people.md).
const CERES_NAMES = {
  first: ['Anneke', 'Ravi', 'Tomasz', 'Hedda', 'Agathe', 'Idris', 'Kenji', 'Oluwa', 'Marta', 'Soren', 'Priya', 'Hamid', 'Bettina', 'Caius'],
  women: ['Anneke', 'Hedda', 'Agathe', 'Marta', 'Priya', 'Bettina'],
  last: ['Vasquez', 'Solberg', 'Nakamura', 'Haddad', 'Kowal', 'Castellan', 'Ruiz-Abe', 'Tavares', 'Petrov', 'Amsel', 'Moreau', 'Ostrem'],
};
// Eros Old Town's own people's names (#1424): the boom's families and those who came after, none a name the bible gives someone at Eros already
// (eros-old-town.md, regulars.md, powers-people.md: not Feld, Strand or Marchetti).
const EROS_NAMES = {
  first: ['Aurelio', 'Teodora', 'Wendell', 'Ilse', 'Casimir', 'Marisol', 'Bram', 'Lucinda', 'Otto', 'Rosalind', 'Emil', 'Greta', 'Severin', 'Noor'],
  women: ['Teodora', 'Ilse', 'Marisol', 'Lucinda', 'Rosalind', 'Greta', 'Noor'],
  last: ['Holloway', 'Brandt', 'Quintero', 'Achterberg', 'Vashti', 'Pelletier', 'Moravec', 'Sato', 'Castillo', 'Rourke', 'Ivanov', 'Lindgren'],
};
const PORT_NAMES = { belt: CERES_NAMES, eros: EROS_NAMES };
// No two at a port share a first name or a surname: each takes the next not yet taken by those before it in the layout. Named from Lagos, or from the
// layout's `names` (Ceres from the Belt, #1256).
function lagosName(planet, f) {
  const roll = seededRandom(Math.abs(hash(`${planet.name} names`))), used = { first: [], last: [] };
  const from = (key, list) => { let x; do x = list[Math.floor(roll() * list.length)]; while (used[key].includes(x)); used[key].push(x); return x; };
  const list = PORT_NAMES[PORT_LAYOUTS[planet.name].names] || LAGOS_NAMES;
  for (const g of PORT_LAYOUTS[planet.name].folk) {
    const n = g.first ? { first: g.first, last: g.last } : { first: from('first', list[g.names || 'first']), last: from('last', list.last) };
    if (g.first) { used.first.push(g.first); used.last.push(g.last); }
    if (g.key === f.key) return n;
  }
  return null;
}
// The port's own people as records, made the first time from the port's culture by a dice stream of the port's own (official.js seededRandom), kept by
// port and key in st.portFolk, so they remember and are the same on every visit; marked `portFolk` so the bar keeps them off its stools (bar.js). Named
// from Lagos (`lagosNamed`); one a save made before that was is renamed the next time they are seen, and keeps the rest of their record (#1154). An
// arc's person (`arc`) is that arc's record, not a second one.
function portFolkPerson(planet, f) {
  if (f.arc) return arcPerson(f.arc);  // an arc's person who lives here (Hob Strand at Eros, #1424): the arc's own record, who remembers the hand
  const st = G.state, ids = (st.portFolk = st.portFolk || {})[planet.name] = (st.portFolk[planet.name] || {});
  let p = ids[f.key] && st.people[ids[f.key]];
  const named = () => (f.first ? { first: f.first, last: f.last } : { ...lagosName(planet, f), lagosNamed: true });
  if (p) { if (!f.first && !p.lagosNamed) Object.assign(p, named()); return p; }
  const real = Math.random;
  Math.random = seededRandom(Math.abs(hash(`${planet.name} ${f.key}`)));
  try { p = makePerson(cultureOf(st.systemId)); } finally { Math.random = real; }
  Object.assign(p, { job: f.job, location: planet.name, portFolk: planet.name }, named());
  registerPerson(p);
  ids[f.key] = p.id;
  return p;
}
// A port's layout, and, given the save, with only the folk who are on the Ring by now (`due`).
const portLayout = (planet, st) => {
  const l = (planet && PORT_LAYOUTS[planet.name]) || null;
  return !l || !st || l.folk.every(f => !f.due || f.due(st)) ? l : { ...l, folk: l.folk.filter(f => !f.due || f.due(st)) };
};

// ---------- the parts the rooms are made of ----------
const portPlate = (ctx, x, y, w, col = '#7a8a96') => { roomPart(ctx, roomRound(x, y, w, 5, 0.6), col, { top: 0.5 }); roomFlat(ctx, x + 1.5, y + 2, w - 3, 0.7, '#3a4650'); };  // a lease or name plate
// A warm lamp under the ceiling and the pool of light it makes (look.md rule 10).
function portLamp(ctx, x, y, rad, a = 0.42) {
  const g = ctx.createRadialGradient(x, y, 2, x, y + rad * 0.4, rad);
  g.addColorStop(0, `rgba(255,196,120,${a})`); g.addColorStop(1, 'rgba(255,196,120,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y + rad * 0.4, rad, 0, Math.PI * 2); ctx.fill();
  roomFlat(ctx, x - 6, y - 2, 12, 3, '#d8b070');
}
// A room's ceiling lamp (#1445): its fitting under the ceiling at x, and its strength a, noted for the room's light map (portCeilingInto, while
// the room is drawn), which lights the room from it (rooms.js drawPhaseLight).
let portCeilingInto = null;
function portCeiling(ctx, x, F, a = 0.42) {
  if (portCeilingInto) portCeilingInto.push([x, a]);
  roomFlat(ctx, x - 6, F - 100, 12, 3, '#d8b070');
}
// Wear where people go: a scuff on the floor strip, a stain down a wall, a panel patched with a plate that does not match (look.md rule 9).
function portScuff(ctx, x, F, w) {
  ctx.fillStyle = 'rgba(4,8,12,0.35)'; ctx.beginPath(); ctx.ellipse(x, F - 4, w, 3, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(120,140,160,0.08)'; ctx.beginPath(); ctx.ellipse(x + w * 0.3, F - 5, w * 0.5, 1.5, 0, 0, Math.PI * 2); ctx.fill();
}
function portStain(ctx, x, y, w, h) { const g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, 'rgba(60,40,20,0.35)'); g.addColorStop(1, 'rgba(60,40,20,0)'); ctx.fillStyle = g; ctx.fillRect(x, y, w, h); }
function portPatch(ctx, x, y, w, h) {
  roomOnWall(ctx, x, y + h, () => {
    roomPart(ctx, roomRound(x, y, w, h, 0.5), '#2a3644', { top: 0.6, side: 1 });
    for (const [px, py] of [[x + 2, y + 2], [x + w - 2, y + 2], [x + 2, y + h - 2], [x + w - 2, y + h - 2]]) roomDot(ctx, px, py, 0.6, '#5a6a7a');
  });
}
function portMug(ctx, x, y) { roomPart(ctx, roomRound(x, y - 6, 5, 6, 1), '#c8c0b0', { top: 0.5 }); ctx.strokeStyle = '#c8c0b0'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x + 5.5, y - 3, 1.8, -1.2, 1.2); ctx.stroke(); }
// A bay rented in the wall (ports.md, the market): a steel frame with the shutter's housing over it, the lease plate on the frame, the permit card for the year
// in the corner, and a counter in front; shut, its shutter is down. What is inside is the tenant's, drawn by the caller.
function portBay(ctx, x0, w, F, shut) {
  roomPart(ctx, roomRound(x0 - 3, F - 90, w + 6, 90, 1), '#2c3a48', { top: 1, side: 2, solid: 0.15 });
  roomPart(ctx, roomRound(x0, F - 84, w, 74, 0.5), '#0e1824', { top: 0 });
  roomPart(ctx, roomRound(x0 - 3, F - 92, w + 6, 9, 1), '#3a4858', { top: 1, under: 1 });
  portPlate(ctx, x0 + 4, F - 90, 22);
  roomPart(ctx, roomRound(x0 + w - 13, F - 80, 10, 13, 0.4), '#d8d0b8', { top: 0 });
  if (shut) { for (let y = F - 82; y < F - 2; y += 4) roomFlat(ctx, x0, y, w, 3, '#46505a'); roomFlat(ctx, x0 + w / 2 - 3, F - 6, 6, 3, '#2a3036'); return; }
  roomPart(ctx, roomRound(x0 - 2, F - 32, w + 4, 32, 1), '#3a4652', { top: 1.2, under: 1, solid: 0.35 });
}
// A lettered sign or board at Ceres (#1256): a plate with its words, and words on a board. At the view's size they are 12 px or more (#265).
// A sign on a plate at Eros (#1424): its words in a box sized to them.
const erosSign = (ctx, x, y, text, plate = '#3a3226', col = '#d8c8a0') => { roomPart(ctx, roomRound(x, y, text.length * 6 + 10, 14, 1), plate, { top: 0 }); portBoardText(ctx, x + 5, y + 7, text, col); };
const portBoardText = (ctx, x, y, text, col) => { ctx.save(); ctx.fillStyle = col; ctx.font = '700 9px monospace'; ctx.textBaseline = 'middle'; ctx.fillText(text, x, y); ctx.restore(); };
function portSign(ctx, x, y, w, text, col) { roomPart(ctx, roomRound(x, y, w, 12, 0.6), col, { top: 0.5 }); portBoardText(ctx, x + 4, y + 6.5, text, '#1a1612'); }
// The spoke lift's car at a landing or on its way through the well (#1124): its box, lit inside, its doors open to the landing.
function portCar(ctx, x, y) {
  roomPart(ctx, roomRound(x - 25, y - 92, 50, 92, 1), '#2e3a46', { top: 1, side: 2 });
  roomFlat(ctx, x - 21, y - 88, 42, 86, '#4a4436');
  portLamp(ctx, x, y - 86, 24, 0.5);
}
// Earth as it goes by under the Ring, once every forty seconds (one turn at 1.5 a minute): `turn` is 0 to 1 through a turn.
function portEarth(ctx, cx, cy, r, turn) {
  const g = ctx.createRadialGradient(cx, cy, r * 0.92, cx, cy, r * 1.04);
  g.addColorStop(0, '#244a7a'); g.addColorStop(0.85, '#3a7bd5'); g.addColorStop(0.93, '#8fc4f0'); g.addColorStop(1, 'rgba(143,196,240,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, r * 1.04, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(240,244,248,0.18)';
  for (const [dx, dy, rx] of [[-0.25, -0.86, 0.14], [0.12, -0.9, 0.09], [0.4, -0.82, 0.18]]) { ctx.beginPath(); ctx.ellipse(cx + (dx + turn * 0.6 - 0.3) * r, cy + dy * r, rx * r, r * 0.016, -0.15, 0, Math.PI * 2); ctx.fill(); }
}
// Ceres's crater (#1256, ceres-target.png): rock below the crater floor; above it, outside, the floodlight masts and their light, the pad, and a ship's lower
// hull standing on it, her legs and bell, cut off by the frame's top, with the pressurised walkway to the lock. `X` maps world x to the canvas, `oy` and
// `zoom` the world's y. Pure drawing.
// Eros's rock (#1424): the town is dug into it, so there is no sky; dark grey-brown, with the strata showing.
function portRock(g, w, h, shift = 0) {  // shift: the pan's offset at the rock's depth (DEPTH.mid, #1448)
  g.fillStyle = '#17130f'; g.fillRect(0, PORT_BAR, w, h - PORT_BAR);
  for (let k = 0; k < 40; k++) { g.fillStyle = `rgba(60,50,40,${0.15 + (k % 4) * 0.08})`; g.fillRect(0, PORT_BAR + ((k * 97) % (h - PORT_BAR)), w, 2 + (k % 3)); }
  // the bore's upright marks, every 170 px: a dark seam with a lit edge, and the drill's holes beside it, so a pan shows the rock's depth
  const per = 170, k0 = Math.floor(-shift / per) - 1, k1 = Math.ceil((w - shift) / per) + 1;
  for (let k = k0; k <= k1; k++) {
    const x = shift + k * per, r = Math.sin(k * 12.9898) * 43758.5453, f = r - Math.floor(r);
    g.fillStyle = 'rgba(8,6,4,0.55)'; g.fillRect(x, PORT_BAR, 10 + f * 8, h - PORT_BAR);
    g.fillStyle = 'rgba(70,58,44,0.35)'; g.fillRect(x + 10 + f * 8, PORT_BAR, 2, h - PORT_BAR);
    g.fillStyle = 'rgba(5,4,3,0.5)';
    for (let j = 0; j < 6; j++) { g.beginPath(); g.arc(x + 60 + f * 50, PORT_BAR + 40 + ((j * 131 + k * 57) % (h - PORT_BAR - 60)), 3 + (j % 3), 0, Math.PI * 2); g.fill(); }
  }
}
// The near frame (#1448, look.md rule 15): a run of conduit with its clamps, a truss of two rails and braces, and struts now and then, across the
// box x0..x1 by y0..y1 and clipped to it, the conduit toward y0 and the truss toward y1. `phase` scrolls it (the pan at DEPTH.near); `s` scales it
// (the view's zoom). Dark and sparse: it is nearer than the rooms, and never over them (portForeBands).
function portForeRun(g, x0, x1, y0, y1, phase, seed, s = 1) {
  const h = y1 - y0, R = n => { const v = Math.sin((n + seed * 31.7) * 12.9898) * 43758.5453; return v - Math.floor(v); };
  const reps = (per, f) => { for (let k = Math.floor((x0 - phase) / per) - 1, k1 = Math.ceil((x1 - phase) / per) + 1; k <= k1; k++) f(phase + k * per, k); };
  g.save(); g.beginPath(); g.rect(x0, y0, x1 - x0, h); g.clip();
  const pc = y0 + h * (0.25 + R(1) * 0.3), pw = Math.max(6 * s, Math.min(16 * s, h * 0.16));  // the conduit
  g.fillStyle = '#060b12'; g.fillRect(x0, pc - pw / 2, x1 - x0, pw);
  g.fillStyle = 'rgba(70,100,130,0.35)'; g.fillRect(x0, pc - pw / 2, x1 - x0, Math.max(1, s));  // its lit edge
  g.fillStyle = '#0a121b'; reps(90 * s, x => g.fillRect(x, pc - pw / 2 - 2 * s, 5 * s, pw + 4 * s));  // its clamps
  const t0 = y0 + h * 0.62, t1 = Math.min(y1 - 2 * s, t0 + Math.max(18 * s, h * 0.22));  // the truss
  if (t1 - t0 > 10 * s) {
    g.strokeStyle = '#08101a'; g.lineWidth = 3 * s; g.beginPath(); g.moveTo(x0, t0); g.lineTo(x1, t0); g.moveTo(x0, t1); g.lineTo(x1, t1); g.stroke();
    g.lineWidth = 1.6 * s; g.beginPath(); reps(60 * s, x => { g.moveTo(x, t0); g.lineTo(x + 60 * s, t1); g.moveTo(x, t1); g.lineTo(x, t0); }); g.stroke();
    g.strokeStyle = 'rgba(70,100,130,0.25)'; g.lineWidth = s; g.beginPath(); g.moveTo(x0, t0 - 1.5 * s); g.lineTo(x1, t0 - 1.5 * s); g.stroke();
  }
  g.fillStyle = '#070d15'; reps(260 * s, (x, k) => g.fillRect(x + R(k) * 60 * s, y0, 7 * s, h));  // the struts
  g.restore();
}
// Where the near frame goes in the port drawn by cam at w by h (#1448): the band from the frame's bar down to the top level's ceiling, and the band
// from the bottom floor down to the frame's foot (flip: drawn upside down, its truss toward the floor). Clear of every room, the highest one's
// lift included. A band under 24 px is left out. None at a ring (no backdrop of rock or crater): under its hull is open space, and the frame there
// would be held by nothing (look.md rule 15).
function portForeBands(layout, cam, w, h) {
  if (!layout.backdrop) return [];
  const { top, bottom, oy, sag } = portFrame(layout, cam, h), zoom = cam.zoom;
  const lift = Math.max(0, ...layout.rooms.map(rm => sag((rm.x0 + rm.x1) / 2, rm.level)));
  const bands = [{ y0: PORT_BAR, y1: oy + (top - 6 - lift) * zoom, flip: false }, { y0: oy + (bottom + 10) * zoom, y1: h, flip: true }];
  return bands.filter(b => b.y1 - b.y0 >= 24);
}
// The closed half's glowing doors (#1424): every third door has a heater behind it, from taps the trust hasn't found, brightest at night.
const portClosedDoors = r => { const out = []; for (let k = 1; k * 130 + 20 < r.x1 - r.x0 - 60; k++) out.push({ x: r.x0 + 40 + k * 130, lit: k % 3 === 1 }); return out; };
function portGlow(g, r, F, hour) {
  const night = portDark(hour);  // the bible's night at Eros, 21 to 6 (#1441)
  for (const d of portClosedDoors(r)) if (d.lit) portLamp(g, d.x + 13, F - 6, 36, night ? 0.5 : 0.3);
}
function portCrater(g, w, h, layout, X, oy, zoom) {
  const Y = y => oy + y * zoom, top = Math.min(...layout.levels), floor = Y(top + HULL.plate), pad = layout.rooms.find(r => r.outside);
  const rock = g.createLinearGradient(0, floor, 0, h); rock.addColorStop(0, '#2a2622'); rock.addColorStop(1, '#151311');
  g.fillStyle = rock; g.fillRect(0, floor, w, h - floor);
  for (let k = 0; k < 300; k++) { const x = (Math.sin(k * 3.17) * 0.5 + 0.5) * w, y = floor + (Math.sin(k * 7.71) * 0.5 + 0.5) * (h - floor); g.fillStyle = `rgba(90,80,70,${0.25 + (k % 4) * 0.1})`; g.fillRect(x, y, 2 + (k % 3), 1.5); }
  g.fillStyle = '#4a4238'; g.fillRect(0, floor - 3, w, 4);
  if (!pad) return;
  for (const mx of [X(pad.x0 + 60), X(pad.x1 - 20)]) {  // the floodlights
    g.fillStyle = '#3a4048'; g.fillRect(mx - 2, Y(top - 112), 4, floor - Y(top - 112)); g.fillStyle = '#e8e0c0'; g.fillRect(mx - 9, Y(top - 116), 18, 5);
    const lg = g.createLinearGradient(0, Y(top - 112), 0, floor); lg.addColorStop(0, 'rgba(255,236,190,0.18)'); lg.addColorStop(1, 'rgba(255,236,190,0.04)');
    g.fillStyle = lg; g.beginPath(); g.moveTo(mx - 8, Y(top - 111)); g.lineTo(mx - 110 * zoom, floor); g.lineTo(mx + 110 * zoom, floor); g.fill();
  }
  const px = X((pad.x0 + pad.x1) / 2 + 20), pw = 240 * zoom, base = floor - 3, hw = 150 * zoom, legY = base - 70 * zoom, hullBot = base - 80 * zoom, hullTop = Y(top - 132);
  g.fillStyle = '#5a5248'; g.fillRect(px - pw / 2, base - 4, pw, 6);
  for (let k = -3; k <= 3; k++) { g.fillStyle = k % 2 ? '#c8a040' : '#2a2a2a'; g.fillRect(px + k * pw / 7 - pw / 16, base - 4, pw / 8, 2); }
  g.strokeStyle = '#6a727c'; g.lineWidth = 4;
  for (const sd of [-1, 1]) { g.beginPath(); g.moveTo(px + sd * hw * 0.42, hullBot); g.lineTo(px + sd * hw * 0.62, base - 4); g.stroke(); g.fillStyle = '#4a525c'; g.fillRect(px + sd * hw * 0.62 - 10, base - 8, 20, 5); }
  g.fillStyle = '#2a2e34'; g.beginPath(); g.moveTo(px - 26 * zoom, hullBot); g.lineTo(px + 26 * zoom, hullBot); g.lineTo(px + 40 * zoom, legY + 30 * zoom); g.lineTo(px - 40 * zoom, legY + 30 * zoom); g.fill();  // the bell
  g.fillStyle = 'rgba(255,140,60,0.15)'; g.fillRect(px - 30 * zoom, legY + 26 * zoom, 60 * zoom, 4);
  const hg = g.createLinearGradient(px - hw / 2, 0, px + hw / 2, 0); hg.addColorStop(0, '#3a424c'); hg.addColorStop(0.5, '#6a727c'); hg.addColorStop(1, '#30363e');
  g.fillStyle = hg; g.fillRect(px - hw / 2, hullTop, hw, hullBot - hullTop);
  g.strokeStyle = 'rgba(20,24,30,0.6)'; g.lineWidth = 1; for (let y = hullTop + 10 * zoom; y < hullBot; y += 18 * zoom) { g.beginPath(); g.moveTo(px - hw / 2, y); g.lineTo(px + hw / 2, y); g.stroke(); }
  g.fillStyle = '#c8a040'; g.fillRect(px - hw / 2, hullBot - 12 * zoom, hw, 3);
  const wy = Y(top - 56); g.fillStyle = '#3a4250'; g.fillRect(X(pad.x0), wy, px - hw / 2 - X(pad.x0), 22 * zoom);  // the walkway to the lock
  g.fillStyle = 'rgba(200,220,240,0.18)'; for (let k = 0; k < 6; k++) g.fillRect(X(pad.x0 + 10) + k * 18 * zoom, wy + 6 * zoom, 10 * zoom, 8 * zoom);
}

// ---------- the rooms, by kind: each draws inside its box (r, its floor F), its words its own ----------
// The closed half's old docks under their own dark (#1458: their stuttering light, off, under it too).
const PORT_SHUT_DARK = 'rgba(2,4,8,0.55)';
const PORT_ROOMS = {
  well(ctx, r, F) {  // the spoke lift's well through the three levels (#1124): on each landing the car's doors and the call panel, the stair winding up beside them; the arcology's mark over the lobby's doors
    const { levels: L, well } = r, c = well.car;
    roomFlat(ctx, c - 1, r.top, 2, F - r.top, '#4a6a8c');  // the car's rail, down from the spoke
    L.forEach((Fi, i) => {
      if (i) roomPart(ctx, roomRound(c + 28, Fi, r.x1 - c - 28, HULL.plate, 0), '#1a2836', { top: 1 });  // the landing, its floor the ceiling of the one below; the shaft open through it
      roomPart(ctx, roomRound(c - 27, Fi - 92, 54, 92, 1), '#2a3a4a', { top: 1, side: 2 });
      for (const x of [c - 24, c + 1]) roomPart(ctx, roomRound(x, Fi - 88, 23, 88, 0.5), '#46586a', { top: 0 });
      roomFlat(ctx, c - 1, Fi - 88, 2, 88, '#11181f');
      roomPart(ctx, roomRound(c + 30, Fi - 62, 8, 14, 1), '#3a4a58', { top: 0.6 }); roomDot(ctx, c + 34, Fi - 58, 1.4, '#e0a040'); roomDot(ctx, c + 34, Fi - 52, 1.4, '#5a6a74');
      if (i < L.length - 1) {  // the flight up to the next landing, its treads and its rail
        const a = portStairX(well, i), b = portStairX(well, i + 1), up = L[i + 1] - Fi;
        ctx.strokeStyle = '#3a4a5a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(a, Fi); ctx.lineTo(b, L[i + 1]); ctx.stroke();
        for (let k = 1; k < 12; k++) { const x = a + (b - a) * k / 12, y = Fi + up * k / 12; roomFlat(ctx, Math.min(x, x + (b - a) / 12), y - 1, Math.abs(b - a) / 12 + 1, 2.4, '#5a6a7a'); }
        ctx.strokeStyle = '#6a7a8a'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(a, Fi - 36); ctx.lineTo(b, L[i + 1] - 36); ctx.stroke();
      }
    });
    portPlate(ctx, c - 24, F - 98, 48, '#8a7a5a');
    portScuff(ctx, c + 10, F, 30);
  },
  market(ctx, r, F, time, open = {}) {  // bays rented in the wall: Ngozi's food bay, the bay between tenants that becomes Funmilayo's, a repair bay; the port in the floor. A bay is shut outside its keeper's hours
    portCeiling(ctx, 200, F); portCeiling(ctx, 330, F, 0.3); portCeiling(ctx, 450, F);
    portScuff(ctx, 200, F, 50); portScuff(ctx, 330, F, 40); portScuff(ctx, 430, F, 30); portStain(ctx, 150, F - 84, 40, 30);
    portBay(ctx, 140, 110, open.ngozi === false);
    if (open.ngozi !== false) {
      roomPart(ctx, roomRound(196, F - 54, 40, 4, 1), '#4a4e52', { top: 0.8 });
      roomPart(ctx, roomRound(200, F - 62, 16, 8, 2), '#5a5a5e', { top: 1 }); roomPart(ctx, roomRound(220, F - 63, 14, 9, 2), '#6a5040', { top: 1 });
      portLamp(ctx, 195, F - 84, 40, 0.3);
    }
    for (const sx of [160, 240]) roomStool(ctx, sx, F, 0);
    portBay(ctx, 380, 56, open.seller !== true);  // between tenants until Funmilayo has it: a tray of screens by size, and a lamp on an arm
    if (open.seller === true) { roomPart(ctx, roomRound(386, F - 54, 40, 4, 1), '#4a4e52', { top: 0.8 }); for (let k = 0; k < 4; k++) roomPart(ctx, roomRound(388 + k * 9, F - 63 + k, 7, 9 - k, 1), '#1a2a36', { top: 0.4 }); portLamp(ctx, 420, F - 42, 22, 0.35); }
    portBay(ctx, 450, 60, open.repairer === false);
    if (open.repairer !== false) for (let k = 0; k < 8; k++) roomPart(ctx, roomRound(454 + (k % 4) * 13, F - 80 + Math.floor(k / 4) * 12, 11, 9, 0.5), ['#3a5a6a', '#5a4a3a'][k % 2], { top: 0.5 });
    if (open.repairer !== false) { roomFlat(ctx, 470, F - 54, 1.5, 16, '#6a747c'); roomPart(ctx, roomRound(466, F - 40, 10, 5, 1), '#c8b070', { top: 0.6 }); portLamp(ctx, 471, F - 42, 22, 0.35); }
  },
  bar(ctx, r, F) {  // the Gravity Well: the copper counter, its stools, the posters and the shelf of bottles
    portCeiling(ctx, 600, F, 0.3); portCeiling(ctx, 700, F, 0.3); portCeiling(ctx, 800, F, 0.2);
    roomOnWall(ctx, 560, F - 50, () => {
      for (const [px, c] of [[548, '#a0503a'], [600, '#3a6a8a'], [770, '#8a7a3a'], [820, '#5a3a6a']]) { roomPart(ctx, roomRound(px, F - 86, 30, 40, 0.5), c, { top: 0, side: 1.5 }); roomFlat(ctx, px + 4, F - 80, 22, 18, '#d8c8a0'); }
      for (let k = 0; k < 10; k++) roomPart(ctx, roomRound(660 + k * 9, F - 72 - (k % 3) * 2, 6, 18 + (k % 3) * 2, 2), ['#4a7a4a', '#8a5a2a', '#c8c0a0'][k % 3], { top: 0.5 });
      roomFlat(ctx, 654, F - 52, 100, 2, '#5a4a3a');
    });
    portScuff(ctx, 660, F, 60); portScuff(ctx, 770, F, 40); portStain(ctx, 540, F - 96, 30, 40); portPatch(ctx, 840, F - 64, 14, 30);
    roomPart(ctx, roomRound(600, F - 40, 210, 40, 1.5), '#5a3a26', { top: 0, solid: 0.45 });
    roomPart(ctx, roomRound(596, F - 44, 218, 6, 1), '#b87333', { top: 1.5, under: 1, solid: 0.5, shadow: false });
    for (const mx of [612, 650, 735, 760, 800]) portMug(ctx, mx, F - 44);
    for (const sx of [620, 660, 740, 790]) roomStool(ctx, sx, F, 0);
  },
  yard(ctx, r, F, time) {  // the agencies' hiring boards, and the yard's own desk where a refit is signed
    portCeiling(ctx, 250, F, 0.18); portCeiling(ctx, 400, F, 0.18);
    roomPinboard(ctx, 150, F, 120); roomPinboard(ctx, 280, F, 90);
    portPlate(ctx, 170, F - 92, 70, '#8a7a5a'); portPlate(ctx, 290, F - 92, 60, '#7a8a5a');
    portScuff(ctx, 210, F, 50); portScuff(ctx, 330, F, 40); portPatch(ctx, 136, F - 90, 12, 16);
    roomPart(ctx, roomRound(378, F - 30, 82, 30, 1), '#2e3e50', { top: 1, solid: 0.4 });
    for (const [px, py, a] of [[384, F - 31, 0.1], [390, F - 32, -0.08]]) { ctx.save(); ctx.translate(px, py); ctx.rotate(a); roomFlat(ctx, 0, 0, 14, 1.4, '#d8d0c0'); ctx.restore(); }
    portMug(ctx, 446, F - 30);
  },
  clinic(ctx, r, F) {  // under contract: the counter and its window, the notice, the bench to wait on
    portCeiling(ctx, 640, F, 0.15);
    roomPart(ctx, roomRound(490, F - 40, 140, 40, 1), '#2a3a48', { top: 1, solid: 0.3 });
    roomPart(ctx, roomRound(490, F - 84, 140, 34, 1), 'rgba(140,190,220,0.15)', {});
    portPlate(ctx, 525, F - 92, 70, '#5a8a9a');
    roomOnWall(ctx, 700, F - 60, () => { roomPart(ctx, roomRound(690, F - 88, 26, 32, 0.4), '#c8d8d8', { top: 0 }); for (let l = 0; l < 4; l++) roomFlat(ctx, 694, F - 82 + l * 6, 18, 1.2, '#5a7a8a'); });
    roomBench(ctx, 660, 820, F, true);
    portScuff(ctx, 740, F, 50); portScuff(ctx, 560, F, 30);
  },
  bunks(ctx, r, F) {  // the agency berths, three high, held as long as the contract: some curtained, a few with photos under a reading lamp, a bag on the floor
    portCeiling(ctx, 200, F, 0.12); portCeiling(ctx, 640, F, 0.12);
    for (let k = 0; k < 18; k++) roomBunk(ctx, berthBunk(r, 18, k), F, false, k % 5 === 3, 0);
    for (const k of [0, 4, 10]) { const b = berthBunk(r, 18, k); for (let q = 0; q < 3; q++) roomFlat(ctx, b.x + 10 + q * 7, b.y - 20, 5, 6, ['#a09a8c', '#8a9a7a', '#9a8a7a'][q]); portLamp(ctx, b.x + 8, b.y - 24, 18, 0.35); }
    roomPart(ctx, roomRound(470, F - 14, 22, 14, 3), '#4a5a3a', { top: 1 }); portScuff(ctx, 430, F, 60);
  },
  // ---------- Ceres Station's rooms (ports.md, Ceres: the station; ceres-target.png, #1256), drawn from their own box, so they sit anywhere on a level ----------
  coop(ctx, r, F) {  // the co-op's office: the noodle stall under the stair up from the yard floor, the counter, the board of hulls and where each is, the back room's door
    const x = r.x0;
    portCeiling(ctx, x + 40, F, 0.3); portCeiling(ctx, x + 170, F, 0.2);
    roomPart(ctx, roomRound(x + 12, F - 34, 56, 34, 1), '#5a3a2a', { top: 1, solid: 0.4 }); roomPart(ctx, roomRound(x + 20, F - 46, 16, 12, 3), '#8a8a8a', { top: 1 }); roomDot(ctx, x + 28, F - 52, 5, 'rgba(230,230,230,0.25)');
    portSign(ctx, x + 14, F - 70, 52, 'NOODLES', '#b0503a');
    ctx.strokeStyle = '#4a5a6a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x + 70, F); ctx.lineTo(x + 110, F - 100); ctx.stroke();
    roomPart(ctx, roomRound(x + 120, F - 38, 70, 38, 1), '#3a4a5a', { top: 1, solid: 0.35 });
    roomOnWall(ctx, x + 160, F - 60, () => { roomPart(ctx, roomRound(x + 120, F - 90, 70, 44, 0.5), '#2a2e26', { top: 0 }); for (let l = 0; l < 5; l++) { roomFlat(ctx, x + 124, F - 84 + l * 8, 40, 4, '#c8c0a0'); roomFlat(ctx, x + 168, F - 84 + l * 8, 16, 4, ['#6a9a5a', '#c89a3a', '#6a9a5a', '#9a5a4a', '#6a9a5a'][l]); } });
    roomPart(ctx, roomRound(r.x1 - 34, F - 80, 26, 80, 1), '#2a3442', { top: 0, side: 2 }); roomDot(ctx, r.x1 - 14, F - 40, 1.6, '#c8a050');
    roomBench(ctx, x + 70, x + 110, F, true);
  },
  lockroom(ctx, r, F) {  // the council's lock: the warden's window, the hatch with the Guild Federation's mark, the queue rail
    const x = r.x0;
    portCeiling(ctx, x + 80, F, 0.2);
    roomPart(ctx, roomRound(x + 20, F - 42, 90, 42, 1), '#2a3a48', { top: 1, solid: 0.3 }); roomPart(ctx, roomRound(x + 20, F - 86, 90, 36, 1), 'rgba(140,190,220,0.15)', {});
    roomPart(ctx, roomRound(r.x1 - 60, F - 88, 48, 88, 3), '#3a4652', { top: 1, side: 2 }); roomDot(ctx, r.x1 - 36, F - 60, 9, '#2a5a8a'); roomDot(ctx, r.x1 - 36, F - 60, 5, '#c8b070');
    roomFlat(ctx, x + 120, F - 34, r.x1 - x - 190, 2, '#6a7a8a');
  },
  stalls(ctx, r, F, time, open = {}) {  // the trade floor's stalls, shut outside their keepers' hours, and the ration notice
    const x = r.x0, w = (r.x1 - x - 40) / 3;
    portCeiling(ctx, x + 60, F, 0.25); portCeiling(ctx, x + 180, F, 0.25);
    (r.bays || []).forEach((k, i) => portBay(ctx, x + 14 + i * (w + 6), w - 6, F, !open[k]));
    roomOnWall(ctx, x + 60, F - 60, () => { roomPart(ctx, roomRound(r.x1 - 60, F - 96, 50, 20, 0.4), '#d8d0b8', { top: 0 }); for (let l = 0; l < 2; l++) roomFlat(ctx, r.x1 - 56, F - 92 + l * 7, 42, 2, '#3a3a3a'); });
  },
  kaur(ctx, r, F) {  // Kaur Enrichment's buying office: a counter, and the price board for ice
    const x = r.x0;
    portCeiling(ctx, x + 70, F, 0.2);
    roomPart(ctx, roomRound(x + 30, F - 40, 100, 40, 1), '#3a3026', { top: 1, solid: 0.4 });
    roomOnWall(ctx, x + 80, F - 70, () => { roomPart(ctx, roomRound(x + 40, F - 84, 100, 32, 0.4), '#101820', { top: 0 }); portBoardText(ctx, x + 46, F - 71, 'ICE /T  412', '#e0a040'); portBoardText(ctx, x + 46, F - 59, 'D2O /L  ---', '#e0a040'); });
    portSign(ctx, x + 40, F - 48, 80, 'KAUR ENRICHMENT', '#7a8a6a');
  },
  guild(ctx, r, F) {  // the Ice Haulers' Guild: the board of names, the banner, the desk
    const x = r.x0;
    portCeiling(ctx, x + 90, F, 0.2);
    roomPinboard(ctx, x + 14, F, 80);
    roomPart(ctx, roomRound(x + 104, F - 92, 64, 26, 0.4), '#7a2a24', { top: 0 }); portBoardText(ctx, x + 108, F - 81, 'ICE HAULERS', '#e8d8b8'); portBoardText(ctx, x + 122, F - 71, 'GUILD', '#e8d8b8');
    roomPart(ctx, roomRound(x + 110, F - 30, 60, 30, 1), '#2e3e50', { top: 1, solid: 0.4 }); portMug(ctx, x + 160, F - 30);
  },
  infirmary(ctx, r, F) {  // the council's clinic: the counter and its window, the bench to wait on
    const x = r.x0;
    portCeiling(ctx, x + 70, F, 0.15);
    roomPart(ctx, roomRound(x + 10, F - 40, 80, 40, 1), '#2a3a48', { top: 1, solid: 0.3 }); roomPart(ctx, roomRound(x + 10, F - 84, 80, 34, 1), 'rgba(140,190,220,0.15)', {});
    roomBench(ctx, x + 100, r.x1 - 8, F, true);
  },
  warren(ctx, r, F) {  // the Warren: the long counter, the water ration over the taps, the stools, the posters, the shrine for the people the ice took at the far end
    const x = r.x0, cx = x + 160;
    for (const lx of [x + 100, x + 240, x + 380]) portCeiling(ctx, lx, F, 0.28);
    roomOnWall(ctx, x + 200, F - 60, () => {
      for (const [px, c] of [[x + 20, '#a0503a'], [x + 60, '#3a6a8a']]) roomPart(ctx, roomRound(px, F - 86, 30, 40, 0.5), c, { top: 0, side: 1.5 });
      roomPart(ctx, roomRound(cx + 20, F - 96, 90, 24, 0.4), '#e8e0c8', { top: 0 }); portBoardText(ctx, cx + 26, F - 86, 'WATER RATION', '#2a2a2a'); portBoardText(ctx, cx + 26, F - 77, '2.4 L  18:00', '#2a2a2a');
      for (let k = 0; k < 8; k++) roomPart(ctx, roomRound(cx + 20 + k * 11, F - 68, 6, 16, 2), ['#6a8a9a', '#8a6a4a', '#c8c0a0'][k % 3], { top: 0.5 });
    });
    roomPart(ctx, roomRound(cx, F - 40, 200, 40, 1.5), '#3a4048', { top: 0, solid: 0.45 }); roomPart(ctx, roomRound(cx - 4, F - 44, 208, 6, 1), '#8a9098', { top: 1.5, under: 1, solid: 0.5, shadow: false });
    for (const mx of [cx + 20, cx + 70, cx + 150]) portMug(ctx, mx, F - 44);
    for (const sx of [cx + 20, cx + 70, cx + 120, cx + 170]) roomStool(ctx, sx, F, 0);
    const sh = r.x1 - 80;
    roomPart(ctx, roomRound(sh, F - 92, 62, 70, 4), '#1a1410', { top: 0 }); for (let l = 0; l < 6; l++) roomFlat(ctx, sh + 8, F - 84 + l * 7, 46, 3, '#b8a888');
    for (let k = 0; k < 5; k++) { roomDot(ctx, sh + 10 + k * 10, F - 26, 2, '#e8b050'); portLamp(ctx, sh + 10 + k * 10, F - 28, 10, 0.4); }
    portScuff(ctx, cx + 60, F, 80);
  },
  pad() {},  // outside: the crater floor and the ship are the backdrop's (portCrater)
  // Eros Old Town's rooms (#1424, ports.md, Eros Old Town)
  docks(ctx, r, F) {  // the lit berth: the ship's collar, the lock office with nobody inspecting, the line people pull along
    portCeiling(ctx, r.x0 + 80, F, 0.25); portCeiling(ctx, r.x0 + 240, F, 0.25);
    roomPart(ctx, roomRound(r.x0 + 30, F - 90, 90, 90, 40), '#3a4450', { top: 0, side: 2 }); roomPart(ctx, roomRound(r.x0 + 50, F - 70, 50, 70, 20), '#1a2028', { top: 0 });
    roomPart(ctx, roomRound(r.x0 + 180, F - 80, 110, 80, 2), '#2a3038', { top: 1 }); roomFlat(ctx, r.x0 + 190, F - 70, 50, 26, '#3a5060'); erosSign(ctx, r.x0 + 190, F - 96, 'LOCK');
    roomFlat(ctx, r.x0, F - 30, r.x1 - r.x0, 2, '#5a6a7a');
  },
  trust(ctx, r, F) {  // the Eros Town Trust's office: the service charge's rates, the inspectors' rota, Feld's desk
    portCeiling(ctx, r.x0 + 120, F, 0.3);
    roomPart(ctx, roomRound(r.x0 + 20, F - 80, 70, 46, 1), '#e8e0c8', { top: 0 });
    portBoardText(ctx, r.x0 + 26, F - 70, 'AIR   38', '#2a2a2a'); portBoardText(ctx, r.x0 + 26, F - 60, 'HEAT  22', '#2a2a2a'); portBoardText(ctx, r.x0 + 26, F - 50, 'LIGHT 14', '#2a2a2a');
    roomPinboard(ctx, r.x0 + 110, F, 50);
    roomPart(ctx, roomRound(r.x0 + 140, F - 36, 80, 36, 1.5), '#4a3a2a', { top: 0, solid: 0.45 });
  },
  shutdocks(ctx, r, F) {  // the boom's berths, capped: a long row of collars with nobody at them, their lights off
    for (let x = r.x0 + 30; x < r.x1 - 60; x += 160) { roomPart(ctx, roomRound(x, F - 80, 70, 80, 30), '#2a2e34', { top: 0, side: 2 }); roomFlat(ctx, x + 10, F - 50, 50, 6, '#3a3e44'); erosSign(ctx, x, F - 96, `BERTH ${12 + Math.round((x - r.x0) / 160)}`, '#24262a', '#6a6a64'); }
    roomFlat(ctx, r.x0, r.top, r.x1 - r.x0, F - r.top, PORT_SHUT_DARK);
  },
  tradestalls(ctx, r, F) {  // salvage and repair on cloths and racks at the foot of the drop
    for (const lx of [r.x0 + 60, r.x0 + 200]) portCeiling(ctx, lx, F, 0.3);
    for (let x = r.x0 + 20; x < r.x1 - 80; x += 90) {
      roomPart(ctx, roomRound(x, F - 30, 70, 30, 1), '#4a3a2a', { top: 0.6 }); roomPart(ctx, roomRound(x, F - 80, 70, 40, 1), '#3a3530', { top: 0 });
      for (let k = 0; k < 4; k++) roomDot(ctx, x + 10 + k * 14, F - 34, 3, ['#8a8a7a', '#6a5a4a', '#a08a50', '#5a6a74'][k]);
    }
  },
  desk(ctx, r, F) {  // the agencies' board, nearly empty, and the Old Town traders' desk
    portCeiling(ctx, r.x0 + 90, F, 0.25);
    roomPinboard(ctx, r.x0 + 20, F, 60);
    roomPart(ctx, roomRound(r.x0 + 100, F - 40, 70, 40, 1.5), '#5a4a3a', { top: 0, solid: 0.45 });
  },
  strike(ctx, r, F) {  // the Last Strike: the counter, its two stools, sepia holos of the boom on the walls
    for (const lx of [r.x0 + 80, r.x0 + 220, r.x0 + 340]) portCeiling(ctx, lx, F, 0.32);
    for (const hx of [r.x0 + 40, r.x0 + 130, r.x0 + 220]) { roomPart(ctx, roomRound(hx, F - 80, 60, 36, 1), '#6a5038', { top: 0 }); roomFlat(ctx, hx + 6, F - 74, 48, 24, '#b09060'); }
    roomPart(ctx, roomRound(r.x0 + 120, F - 40, 220, 40, 1.5), '#4a3020', { top: 0, solid: 0.45 }); roomPart(ctx, roomRound(r.x0 + 116, F - 44, 228, 6, 1), '#a07a40', { top: 1.5 });
    for (const sx of [r.x0 + 150, r.x0 + 200]) roomStool(ctx, sx, F, 0);
  },
  bays(ctx, r, F) {  // a patch, not a refit: a bench, a welder, parts on the wall
    portCeiling(ctx, r.x0 + 110, F, 0.3);
    roomPart(ctx, roomRound(r.x0 + 30, F - 36, 120, 36, 1), '#3a4048', { top: 0 }); for (let k = 0; k < 6; k++) roomDot(ctx, r.x0 + 40 + k * 18, F - 70, 4, '#6a6a60');
  },
  fence(ctx, r, F) {  // the fence: a glass case of the boom's heirlooms
    portCeiling(ctx, r.x0 + 80, F, 0.32); erosSign(ctx, r.x0 + 30, F - 70, 'BOUGHT & SOLD');
    roomPart(ctx, roomRound(r.x0 + 30, F - 44, 100, 44, 1), '#2a3a44', { top: 0 }); for (let k = 0; k < 5; k++) roomDot(ctx, r.x0 + 44 + k * 18, F - 30, 3, ['#e8c860', '#c8c8d0', '#e8c860', '#a06030', '#c8c8d0'][k]);
  },
  flats(ctx, r, F) {  // the old families' rooms: doors with the boom's brass numbers
    portCeiling(ctx, r.x0 + 90, F, 0.25);
    for (let k = 0; k < 3; k++) { const x = r.x0 + 20 + k * 54; roomPart(ctx, roomRound(x, F - 66, 30, 66, 1), '#4a3a30', { top: 0 }); roomDot(ctx, x + 15, F - 56, 3, '#c8a050'); }
  },
  airplant(ctx, r, F) {  // the town's old plant, loud: tanks, a fan housing, pipes both ways; and at its far side the line where the trust's light ends
    portCeiling(ctx, r.x0 + 60, F, 0.3); portCeiling(ctx, r.x1 - 30, F, 0.3);  // the trust's last lamp over the line, so the line is lit (#1445)
    roomPart(ctx, roomRound(r.x0 + 20, F - 90, 60, 90, 8), '#3a5048', { top: 0, side: 2 }); roomPart(ctx, roomRound(r.x0 + 90, F - 70, 50, 70, 25), '#2a3a40', { top: 0 });
    roomFlat(ctx, r.x0, F - 94, r.x1 - r.x0, 6, '#4a5a5a'); roomFlat(ctx, r.x0, F - 84, r.x1 - r.x0, 4, '#3a4a4a');
    roomFlat(ctx, r.x1 - 8, F - 100, 4, 100, '#e8d070');
  },
  closed(ctx, r, F) {  // the closed half: the street with its lights out (the room's `dark`), the boom's signs, doors shut and a few with a heater behind them, washing, chalk
    const names = ['ASSAYER', 'DANCE HALL', 'CLAIMS OFFICE', 'BATHS'];
    portClosedDoors(r).forEach((d, k) => {
      erosSign(ctx, d.x - 20, F - 98, names[k % names.length], '#2a2622', '#8a8270');
      roomPart(ctx, roomRound(d.x, F - 66, 26, 66, 1), d.lit ? '#1a1410' : '#1e2226', { top: 0 });
      if (d.lit) roomFlat(ctx, d.x + 4, F - 4, 18, 3, '#e8803a'); else for (let l = 0; l < 6; l++) roomFlat(ctx, d.x + 2, F - 60 + l * 10, 22, 2, '#2c3034');
    });
    roomFlat(ctx, r.x0 + 200, F - 76, 180, 1, '#6a6a64');
    for (const [wx, c] of [[220, '#8a5a4a'], [260, '#5a6a8a'], [310, '#a09070'], [350, '#6a8a6a']]) roomFlat(ctx, r.x0 + wx, F - 75, 14, 18, c);
    portBoardText(ctx, r.x0 + 400, F - 30, 'X  O  X', '#c8c8c0');
  },
};

// What moves in a room, drawn over its still picture each frame (portRoomImage), on the rooms' clock in seconds, held under reduced motion
// (drawPortView). Every room has something small moving, each on its own clock (#1446, look.md rule 13): the lift's call lights; the market's menu
// screen, the port in its floor with Earth going by and the repair bay's soldering lamp; the ring channel over the Gravity Well's bar; the yard
// clerk's screen; the clinics' monitors; a cable over the bunks and over the trade floor; steam off the noodle pot; the lock's light; the stalls'
// card readers; Kaur's ice price; the guild's desk screen; the Warren's shrine candles and its tap; the berth's lock screen and collar light; Feld's
// screen; one stuttering light on the old docks; a work lamp swaying over the Eros stalls; the traders' desk screen; the Last Strike's holos; the
// welder's arc; the fence's case light; a screen's glow under a door; the air plant's fan; the heaters in the closed half. A fitting in a bay shut
// by the hour is still and dark.
const portFlicker = (time, seed) => 0.5 + 0.25 * Math.sin(time * 3.1 + seed) + 0.15 * Math.sin(time * 7.3 + seed * 2) + 0.1 * Math.sin(time * 13.7 + seed * 3);  // 0 to 1, never jumping
function portTrace(ctx, x, y, w, h, time, seed) {  // a monitor's trace, a beat running across it
  roomBox(ctx, x - 2, y - 2, w + 4, h + 4, '#1b2f45'); roomFlat(ctx, x, y, w, h, '#03121c');
  ctx.strokeStyle = 'rgba(111,255,176,0.85)'; ctx.lineWidth = 0.8; ctx.beginPath();
  const head = roomPhase(time, seed, 2.4) * w;
  for (let i = 0; i <= w; i++) {
    const u = ((i - head) / w + 1) % 1, beat = u > 0.6 && u < 0.7 ? Math.sin((u - 0.6) / 0.1 * Math.PI * 2) * h * 0.35 : 0, yy = y + h / 2 - beat;
    if (Math.abs(i - head) < 2) { ctx.stroke(); ctx.beginPath(); continue; }  // the gap where it writes
    if (i === 0) ctx.moveTo(x + i, yy); else ctx.lineTo(x + i, yy);
  }
  ctx.stroke();
}
// How cold a port room's walls are (#1449, ROOM_COLD): the place's, and Eros's closed half the coldest.
const portCold = (rm, place) => (rm.kind === 'closed' ? ROOM_COLD.closed : ROOM_COLD[place] !== undefined ? ROOM_COLD[place] : ROOM_COLD.ship);
// A port room's air (#1449), drawn after its light and before its people, on the rooms' clock in seconds (held under reduced motion): up is how
// strongly steam rises where it is (AIR_UP). The co-op's noodle pot steams; the closed half is cold and blue, its heaters' doors steaming.
const PORT_AIR = {
  coop(ctx, r, F, time, up) { roomSteam(ctx, r.x0 + 28, F - 52, time, 3, up, 5, 1.2); },
  closed(ctx, r, F, time, up) {
    ctx.fillStyle = 'rgba(70,120,190,0.16)'; ctx.fillRect(r.x0, r.top, r.x1 - r.x0, F - r.top);
    portClosedDoors(r).forEach((d, k) => { if (d.lit) roomSteam(ctx, d.x + 13, F - 22, time, k, up, 4, 1.3); });
  },
};
const PORT_LIVE = {
  well(ctx, r, F, time) { r.levels.forEach((Fi, i) => roomBlink(ctx, r.well.car + 34, Fi - 58, 1.4, '#e0a040', time, 10 + i, '#5a4a30')); },
  market(ctx, r, F, time, open = {}) {
    if (open.ngozi !== false) roomScreen(ctx, 150, F - 76, 34, 18, 'nav', time);
    ctx.save(); ctx.beginPath(); ctx.ellipse(320, F - 4, 34, 4.5, 0, 0, Math.PI * 2); ctx.clip();  // the port in the floor, with the stars and Earth going by
    ctx.fillStyle = '#02040a'; ctx.fillRect(280, F - 10, 80, 12);
    const turn = Settings.reduceMotion ? 0.5 : (time / 40) % 1, ex = 290 + turn * 80;
    const g = ctx.createRadialGradient(ex, F + 30, 6, ex, F + 30, 36); g.addColorStop(0.7, '#3a7bd5'); g.addColorStop(0.95, '#9fd0ff'); g.addColorStop(1, 'rgba(159,208,255,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(ex, F + 30, 36, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.strokeStyle = '#5a6a7a'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.ellipse(320, F - 4, 34, 4.5, 0, 0, Math.PI * 2); ctx.stroke();
    if (open.repairer !== false) roomDot(ctx, 468, F - 41, 1.2 + portFlicker(time, 1), `rgba(255,220,160,${0.4 + 0.4 * portFlicker(time, 1)})`);
  },
  bar(ctx, r, F, time) {  // the ring channel on a screen hung over the bar, the Orbitals at half time
    ctx.strokeStyle = '#3a4a5a'; ctx.lineWidth = 1; roomSeg(ctx, [[650, F - 100], [650, F - 96]]); roomSeg(ctx, [[676, F - 100], [676, F - 96]]);
    roomBox(ctx, 642, F - 96, 42, 22, '#1b2f45'); roomFlat(ctx, 644, F - 94, 38, 18, '#1f5a34');
    ctx.strokeStyle = 'rgba(220,240,220,0.5)'; ctx.lineWidth = 0.5; roomSeg(ctx, [[663, F - 94], [663, F - 76]]);
    for (let k = 0; k < 6; k++) roomDot(ctx, 646 + 34 * roomPhase(time * (0.3 + 0.05 * k), k * 3, 1), F - 92 + 14 * (0.5 + 0.5 * Math.sin(time * (0.7 + 0.1 * k) + k)), 1, k % 2 ? '#e8e0c8' : '#c84a3a');
  },
  yard(ctx, r, F, time) { roomScreen(ctx, 404, F - 58, 30, 22, 'nav', time); },
  clinic(ctx, r, F, time) { portTrace(ctx, 600, F - 80, 22, 12, time, 4); },
  infirmary(ctx, r, F, time) { portTrace(ctx, r.x0 + 62, F - 80, 22, 12, time, 5); },
  bunks(ctx, r, F, time) { const x = r.x0 + Math.min(180, (r.x1 - r.x0) / 2 - 30); roomCable(ctx, x, F - 99, x + 60, F - 99, 6, time, 6); },  // within the room, however narrow
  lockroom(ctx, r, F, time) { roomBlink(ctx, r.x1 - 36, F - 80, 1.5, '#e0a040', time, 7, '#4a3a26'); },
  stalls(ctx, r, F, time, open = {}) {
    const x = r.x0, w = (r.x1 - x - 40) / 3;
    (r.bays || []).forEach((k, i) => { if (open[k]) roomBlink(ctx, x + 14 + i * (w + 6) + w - 18, F - 46, 1.1, '#6fd08a', time, 8 + i); });
    roomCable(ctx, x + 20, F - 99, r.x1 - 20, F - 99, 7, time, 9);
  },
  kaur(ctx, r, F, time) {  // the board's top line, on the wall as the still board is (#1458)
    const x = r.x0, n = 412 + [0, 1, 0, -1, -2, -1][Math.floor(time / 6) % 6];
    roomOnWall(ctx, x + 80, F - 70, () => { roomFlat(ctx, x + 44, F - 80, 92, 12, '#101820'); portBoardText(ctx, x + 46, F - 71, `ICE /T  ${n}`, '#e0a040'); });
  },
  guild(ctx, r, F, time) { roomScreen(ctx, r.x0 + 118, F - 46, 20, 12, 'status', time); },
  warren(ctx, r, F, time) {
    const sh = r.x1 - 80, cx = r.x0 + 160;
    for (let k = 0; k < 5; k++) roomDot(ctx, sh + 10 + k * 10, F - 28.5, 1 + 0.6 * portFlicker(time, k * 2.3), `rgba(255,${Math.round(190 + 40 * portFlicker(time, k))},110,0.9)`);
    roomFlat(ctx, cx + 108, F - 54, 2, 8, '#8796a5'); roomFlat(ctx, cx + 104, F - 54, 6, 1.6, '#8796a5'); roomDrip(ctx, cx + 104.8, F - 52, 8, time, 11);
  },
  docks(ctx, r, F, time) { roomScreen(ctx, r.x0 + 250, F - 66, 24, 14, 'status', time); roomBlink(ctx, r.x0 + 75, F - 94, 1.5, '#5a9a6a', time, 12, '#26302a'); },
  trust(ctx, r, F, time) { roomScreen(ctx, r.x0 + 184, F - 52, 22, 13, 'plot', time); },
  shutdocks(ctx, r, F, time) {  // dead: one berth's light stutters, two short flickers in a long dark
    const p = roomPhase(time, 13, 7), on = (p > 0.77 && p < 0.85) || p > 0.925;  // each spell over half a second
    const lx = r.x0 + 30 + 160 * 3 + 35;
    roomDot(ctx, lx, F - 86, 2, on ? 'rgba(232,200,120,0.9)' : '#2a2a26');
    if (!on) roomDot(ctx, lx, F - 86, 2, PORT_SHUT_DARK);  // off, under the room's dark as the rest of it (#1458)
  },
  tradestalls(ctx, r, F, time) {  // a work lamp on its cable, swaying
    const a = Math.sin(time * 2 * Math.PI / 6.5) * 0.08, px = r.x0 + 150, ex = px + Math.sin(a) * 28, ey = F - 100 + Math.cos(a) * 28;
    ctx.strokeStyle = '#1c2228'; ctx.lineWidth = 1; roomSeg(ctx, [[px, F - 100], [ex, ey]]); roomPart(ctx, roomRound(ex - 5, ey, 10, 4, 2), '#5a5040', { top: 0 }); roomDot(ctx, ex, ey + 4.5, 1.5, '#f0d090');
  },
  desk(ctx, r, F, time) { roomScreen(ctx, r.x0 + 130, F - 54, 22, 12, 'bars', time); },
  strike(ctx, r, F, time) {
    [r.x0 + 40, r.x0 + 130, r.x0 + 220].forEach((hx, k) => {
      roomFlat(ctx, hx + 6, F - 74, 48, 24, `rgba(255,235,190,${0.12 * portFlicker(time, k * 4)})`);
      roomFlat(ctx, hx + 6, F - 74 + roomPhase(time, k * 1.3, 3.5) * 21, 48, 3, 'rgba(255,235,190,0.18)');  // a band rolling down the holo
    });
  },
  bays(ctx, r, F, time) {  // the welder's arc, a moment every five seconds
    const p = roomPhase(time, 14, 5); if (p >= 0.12) return;
    const x = r.x0 + 100, y = F - 38; roomDot(ctx, x, y, 2.5, 'rgba(200,225,255,0.95)');
    for (let k = 0; k < 5; k++) roomDot(ctx, x + Math.cos(k * 1.3 + time * 9) * (3 + p * 60), y - Math.abs(Math.sin(k * 1.7 + time * 7)) * (3 + p * 40), 0.7, '#ffd080');
  },
  fence(ctx, r, F, time) { roomFlat(ctx, r.x0 + 32, F - 42, 96, 40, `rgba(255,240,200,${0.05 + 0.04 * Math.sin(time * 1.3)})`); },
  flats(ctx, r, F, time) { roomFlat(ctx, r.x0 + 78, F - 3, 22, 2.4, `rgba(140,180,255,${0.25 + 0.45 * portFlicker(time, 15)})`); },  // a screen on behind the second door
  airplant(ctx, r, F, time) {
    const cx = r.x0 + 115, cy = F - 45; roomDot(ctx, cx, cy, 17, '#141c22'); roomFan(ctx, cx, cy, 13.6, time, 7, 1, '#4a5662', 4.25);
    ctx.strokeStyle = '#26323c'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, cy, 17, 0, Math.PI * 2); ctx.stroke();
  },
  closed(ctx, r, F, time) { portClosedDoors(r).forEach((d, k) => { if (d.lit) roomFlat(ctx, d.x + 4, F - 4, 18, 3, `rgba(255,150,70,${0.35 + 0.5 * portFlicker(time, k * 5)})`); }); },
};
// A room's still picture, as the burn view keeps its rooms (shiplife.js cachedShell, rooms.js worldSprite): its shell and what is in it, drawn
// once at the screen's scale `sc` into an image and copied in each frame after, under the room's turn on the curve. Made again when the scale
// changes or a bay in it opens or shuts (`shut`: whether each of the room's `bays` is open), and kept by its place (`place`, the layout's), whose
// walls wear at the place's level (rooms.js ROOM_WEAR, #1447). Null where there is no canvas to draw into (the Node tests), where the room is
// drawn as it is.
const PORT_ROOM_IMAGES = new Map();
function portRoomImage(rm, r, F, open, sc, shut, place) {
  if (typeof document === 'undefined') return null;
  const key = `${place}|${rm.id}|${sc.toFixed(3)}|${shut}`;  // by place: room ids repeat across ports, drawn at the same zoom (#1455)
  let c = PORT_ROOM_IMAGES.get(key);
  if (!c) {
    if (PORT_ROOM_IMAGES.size > 48) PORT_ROOM_IMAGES.clear();
    c = document.createElement('canvas'); c.width = Math.ceil((r.x1 - r.x0) * sc); c.height = Math.ceil((F - r.top + HULL.plate) * sc);
    const g = c.getContext('2d'); g.setTransform(sc, 0, 0, sc, -r.x0 * sc, -r.top * sc);
    portCeilingInto = []; roomIn([r], () => { roomShell(g, r, ROOM_WEAR[place], place, portCold(rm, place)); PORT_ROOMS[rm.kind](g, r, F, 0, open); }); c.lamps = portCeilingInto; portCeilingInto = null;  // its ceiling lamps kept with its picture (#1445)
    PORT_ROOM_IMAGES.set(key, c);
  }
  return c;
}

// How much a port's dark dims the people in it (#1445, owner 2026-12-03: some dimming kept, less than the room's): at night, and in a dark quarter.
const PORT_PEOPLE_DIM = { night: 0.2, closed: 0.3 };
// A port room's light (#1445, look.md rule 12), drawn over its contents and under its people: its ceiling lamps (lamps, [x, a] from portCeiling)
// light it as the burn view's lamps do (rooms.js drawPhaseLight), in cruise's warm colour, as strong as its lamps on the whole; at night the
// rim's lights go down but the bar's stay up; the closed half is unlit at every hour. The dark here and the dim over the people after them
// (PORT_PEOPLE_DIM) come to today's dark over the room. Returns the light the people in it take (figures.js personLight), or null for a room
// with no ceiling lamps, which is left as it was.
function portRoomLight(g, rm, r, F, hour, lamps, time) {
  if ((!lamps.length && !rm.dark) || rm.kind === 'well') return null;  // a dark quarter has no lamps lit, but takes the map's dark all the same
  const box = { x0: r.x0, x1: r.x1, top: F - 100, floor: F }, xs = lamps.length ? lamps.map(q => q[0]) : [(r.x0 + r.x1) / 2], gain = lamps.length ? lamps.reduce((t, q) => t + q[1], 0) / lamps.length / 0.3 : 1;
  const night = rm.dark || (portDark(hour) && rm.id !== 'bar') ? 1 : 0, dim = rm.dark ? PORT_PEOPLE_DIM.closed : night ? PORT_PEOPLE_DIM.night : 0;
  const floor = rm.dark ? 1 - (1 - 0.62) / (1 - dim) : 0;  // the closed half's dark with the dim over it as deep as before
  drawPhaseLight(g, box, { burn: 0, cruise: 1, flip: 0 }, time, night, rm.id === 'bar', null, xs, { glow: { gain }, off: !!rm.dark, floor, resample: true, bare: true });
  const L = roomLight(box, { burn: 0, cruise: 1, flip: 0 }, night, rm.id === 'bar', xs, { gain });
  return rm.dark ? { ...L, k: 0 } : L;
}
// The view at `planet` into a canvas context g of w by h px: the frame's bar along the top (the section, the berth), the spoke rising to the hub, the
// rooms on the rim's curve, its outer hull, and Earth going by under it. `time` is ms (performance.now). Text is 12 px or more (#265). Returns where each
// room was drawn, { id, page, x, y, w, h } in the canvas's px, and each of the port's own people, { who, x, y, w, h }, for a click (#1132, #1103).
const PORT_BAR = 30;
// The camera (#1188, docs/superpowers/specs/2026-12-02-eros-port-view-design.md): a port no wider than PORT_FIT_MAX layout units (the Ring, Ceres) fits the
// view and never moves, whatever the window. A wider one (Eros) draws at its fit zoom or PORT_ZOOM_MIN, whichever is larger (within the height), and the
// player pans it, PORT_PAN_STEP layout units a key press (the owner, 2026-12-02). `pan` is the layout x at the view's left edge. Returns the zoom, the x
// offset in px, whether it pans, and the pan's ends.
const PORT_FIT_MAX = 1000, PORT_ZOOM_MIN = 1.4, PORT_PAN_STEP = 120;  // 1.4: about the Ring's own scale in a 1280 px view
const PORT_PAN_KEYS = { ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1 };
function portCamera(layout, w, h, pan = 0) {
  const top = Math.min(...layout.levels) - 100, bottom = Math.max(...layout.levels) + HULL.plate, high = Math.max(40, h - PORT_BAR - 40) / (bottom - top + 40);  // 40: a hidden or short canvas keeps a zoom above 0 (#1441)
  const fit = Math.min(w / layout.width, high);
  if (layout.width <= PORT_FIT_MAX) return { zoom: fit, ox: (w - layout.width * fit) / 2, wide: false, min: 0, max: 0 };
  const zoom = Math.min(high, Math.max(fit, PORT_ZOOM_MIN));
  if (layout.width * zoom <= w) return { zoom, ox: (w - layout.width * zoom) / 2, wide: false, min: 0, max: 0 };
  const max = layout.width - w / zoom, at = Math.max(0, Math.min(max, pan));
  return { zoom, ox: (0 - at) * zoom, wide: true, min: 0, max };  // 0 - at: no -0 at the near end
}
// The clock what moves in a port's rooms runs on, in seconds, as the burn view's: held under reduced motion (#1446, #1458).
const portClock = time => (Settings.reduceMotion ? 0 : time / 1000);
// A port's frame drawn by cam at height h: its top and bottom in world units, where its world y 0 is on screen (oy; a wide port centred in the
// frame, #1424), and how far a level sags at x (sag; `curves`: each level's own, a ring's against a flat floor, #1256). drawPortView's and the
// near frame's (portForeBands), so the two cannot drift apart (#1463).
function portFrame(layout, cam, h) {
  const top = Math.min(...layout.levels) - 100, bottom = Math.max(...layout.levels) + HULL.plate, zoom = cam.zoom, R = layout.radius, cx0 = layout.width / 2;
  const oy = cam.wide ? PORT_BAR + (h - PORT_BAR - (bottom - top) * zoom) / 2 - top * zoom : PORT_BAR + 30 * zoom - top * zoom;
  const curveAt = lv => (layout.curves ? layout.curves[Math.max(0, Math.min(layout.curves.length - 1, Math.round(lv)))] : layout.curve);
  return { top, bottom, oy, sag: (x, lv = 0) => curveAt(lv) * (x - cx0) * (x - cx0) / (2 * R) };
}
function drawPortView(g, w, h, layout, time, hour = 12, cast = [], look = () => ({}), cam = portCamera(layout, w, h, 0)) {
  const { top, bottom, oy, sag } = portFrame(layout, cam, h), zoom = cam.zoom, ox = cam.ox;
  const X = x => ox + x * zoom, turn = Settings.reduceMotion ? 0.5 : (time / 40000) % 1;
  g.fillStyle = '#02050b'; g.fillRect(0, 0, w, h);
  for (let k = 0; k < 90; k++) { const x = (((Math.sin(k * 12.9898) * 0.5 + 0.5) * w + ox * DEPTH.far) % w + w) % w, y = PORT_BAR + (Math.sin(k * 78.233) * 0.5 + 0.5) * (h - PORT_BAR); g.fillStyle = `rgba(220,230,240,${0.25 + (k % 3) * 0.2})`; g.fillRect(x, y, 1.4, 1.4); }
  if (layout.backdrop === 'rock') portRock(g, w, h, ox * DEPTH.mid);  // Eros: the town dug into the rock, no sky (#1424)
  else if (layout.backdrop === 'crater') portCrater(g, w, h, layout, X, oy, zoom);  // the crater's rock, and the floor outside with the ship on her pad (#1256)
  else {
    const hull = oy + bottom * zoom;  // the outer hull's line at the slice's middle
    portEarth(g, w * (0.45 + turn * 0.3), hull + w * 0.62, w * 0.6, turn);
    // the outer hull under the floor, following the rim's curve
    g.fillStyle = '#0b1420'; g.beginPath();
    for (let x = 0; x <= w; x += 16) { const wx = (x - ox) / zoom; g[x ? 'lineTo' : 'moveTo'](x, hull + (4 - sag(wx)) * zoom); }
    for (let x = w; x >= 0; x -= 16) { const wx = (x - ox) / zoom; g.lineTo(x, hull - (14 + sag(wx)) * zoom); }
    g.closePath(); g.fill();
    g.strokeStyle = '#34506e'; g.lineWidth = 2; g.beginPath();
    for (let x = 0; x <= w; x += 16) { const wx = (x - ox) / zoom; g[x ? 'lineTo' : 'moveTo'](x, hull + (4 - sag(wx)) * zoom); }
    g.stroke();
    // the spoke's tube rising from the lift toward the hub, its rail inside
    const sx = X(layout.well.car), sTop = oy + (top - sag(layout.well.car)) * zoom;
    g.fillStyle = '#0b1420'; g.fillRect(sx - 28 * zoom, PORT_BAR, 56 * zoom, sTop - PORT_BAR); g.strokeStyle = '#34506e'; g.lineWidth = 2; g.strokeRect(sx - 28 * zoom, PORT_BAR, 56 * zoom, sTop - PORT_BAR);
    g.fillStyle = '#4a6a8c'; g.fillRect(sx - 2, PORT_BAR, 4, sTop - PORT_BAR);
  }
  // the rooms, each on the curve: dropped by the sag at its middle and turned by the slope there
  g.save(); g.translate(ox, oy); g.scale(zoom, zoom);
  for (const rm of layout.rooms) {
    // set on the curve by its chord, so the rooms of a level meet at their ends; the well, a shaft through the levels, stands upright at its edge's height
    if (rm.outside) continue;  // a place outside (Ceres's pad, #1256) is the backdrop's, not a box
    const F = layout.levels[rm.level], mid = (rm.x0 + rm.x1) / 2, up = rm.kind === 'well', a = up ? 0 : (sag(rm.x1, rm.level) - sag(rm.x0, rm.level)) / (rm.x1 - rm.x0), lift = up ? sag(rm.x1, rm.level) : (sag(rm.x0, rm.level) + sag(rm.x1, rm.level)) / 2;
    const r = { x0: rm.x0, x1: rm.x1, top: layout.levels[rm.to !== undefined ? rm.to : rm.level] - 100, floor: F, levels: layout.levels, well: layout.well, bays: rm.bays };  // the well is one box through the levels
    g.save(); g.translate(mid, F - lift); g.rotate(-a); g.translate(-mid, -F);
    g.beginPath(); g.rect(r.x0, r.top, r.x1 - r.x0, F - r.top + HULL.plate); g.clip();  // a room's things stay in its box
    const open = Object.fromEntries(layout.folk.map(f => [f.key, portOpen(f.hours, hour)]));
    const shut = (rm.bays || []).map(k => (open[k] ? 1 : 0)).join(''), m = g.getTransform ? g.getTransform() : null, sc = m ? Math.hypot(m.a, m.b) : 0, still = m && portRoomImage(rm, r, F, open, sc, shut, layout.place);
    let lamps = [];
    roomIn([r], () => {
      if (still) g.drawImage(still, r.x0, r.top, r.x1 - r.x0, F - r.top + HULL.plate);  // its still picture (portRoomImage), under its turn
      else { portCeilingInto = []; roomShell(g, r, ROOM_WEAR[layout.place], layout.place, portCold(rm, layout.place)); PORT_ROOMS[rm.kind](g, r, F, time / 1000, open); lamps = portCeilingInto; portCeilingInto = null; }
      if (PORT_LIVE[rm.kind]) PORT_LIVE[rm.kind](g, r, F, portClock(time), open);  // and what moves in it, on the rooms' own clock (portClock)
      const L = portRoomLight(g, rm, r, F, hour, still ? still.lamps : lamps, time / 1000);  // its ceiling lamps light it (#1445)
      const air = portClock(time), up = AIR_UP[layout.place] !== undefined ? AIR_UP[layout.place] : 1;  // its air (#1449), on the held clock
      if (L && !rm.dark) (still ? still.lamps : lamps).forEach(([x], i) => roomMotes(g, x, F - 100, F, air, hash(rm.id) + i, L.pool, Math.min(1, L.k)));
      if (PORT_AIR[rm.kind]) PORT_AIR[rm.kind](g, r, F, air, up);
      const here = cast.filter(c => portRoomAt(layout, c) === rm.id);
      for (const y of new Set(here.filter(c => c.via === 'car').map(c => portFloor(layout, c.lv)))) portCar(g, layout.well.car, y);  // the car, where it is in the well
      for (const c of here) {  // the people in this room, in their postures (figures.js), each as look gives them; a walk's stride by the ground covered
        const frames = POSTURES[c.name].frames, fps = POSTURES[c.name].fps, frame = c.name === 'walk' ? Math.floor((c.walked || 0) / 10) % frames : fps ? Math.floor(time / 1000 * fps + c.x) % frames : 0;
        const clock = performance.now() / 1000, seed = ((hash(c.who) >>> 0) % 997) / 997, still = Settings.reduceMotion, beat = c.work ? workBeat(c.work, clock, seed, still) : 0;  // a worker's place in their work (figures.js WORK, #1451)
        const pose0 = motionApply(c.who, { name: c.name, view: c.view, face: c.face, frame, ...(c.work ? { work: c.work } : {}), ...(c.name === 'walk' ? { phase: (c.walked || 0) / 10 / frames } : {}) }, clock, seed, still), pose = c.work ? workPose(pose0, clock, seed, still) : pose0, y = portFloor(layout, c.lv) - (c.name === 'work' || c.name === 'work-sit' ? 2 : 0);  // through the motion layer (figures.js motionApply, #1444), each on their own timing
        const lk = L ? { ...look(c), light: personLight(c.x, L) } : look(c);  // the room's lamps on them (#1445)
        const post = (px, py) => { if (c.work) workProp(g, c.work, workAt(c.work, px, py, c.face || pose.face), beat, still ? 0 : clock); };  // their post, changing with the work (rooms.js workProp), on its own side while they turn to it (#1472)
        if (!m) { post(c.x, y); drawPerson(g, pose, c.x, y, lk); continue; }
        // upright where they stand, so the burn view's figure images serve (figures.js figKept, which takes no turn): the room's turn is a degree or two
        const at = g.getTransform().transformPoint(new DOMPoint(c.x, y));
        g.save(); g.setTransform(sc, 0, 0, sc, at.x, at.y);
        figSprites = FIG_SPRITE_CACHE;
        try { post(0, 0); drawPerson(g, pose, 0, 0, lk); } finally { figSprites = null; g.restore(); }
      }
      // the dark over its people too, less than over the room (#1445; a room with no ceiling lamps dark as before): the closed half unlit at every
      // hour, its heaters glowing at the doors (#1424); the rim's lights down at night, the bar's up
      const dim = rm.dark ? (L ? PORT_PEOPLE_DIM.closed : 0.62) : portDark(hour) && rm.id !== 'bar' ? (L ? PORT_PEOPLE_DIM.night : 0.5) : 0;
      if (dim) { g.fillStyle = `rgba(2,4,8,${dim})`; g.fillRect(r.x0, r.top, r.x1 - r.x0, F - r.top); }
      if (rm.dark) portGlow(g, r, F, hour);
      // their breath in the cold (#1449): from in front of the mouth, on the side they face, clear of the head (a standing figure's head is
      // centred about 66 over the floor, FIG_TALL at FIG_SCALE; nobody sits in the closed half)
      if (rm.kind === 'closed') for (const c of here) roomSteam(g, c.x + (c.face === -1 ? -8 : 8), portFloor(layout, c.lv) - 63, air, (hash(c.who) >>> 0) % 7, up, 3, 0.7);
    });
    g.restore();
  }
  g.restore();
  // where each room was drawn, its box on the curve near enough for a click
  const boxes = layout.rooms.map(rm => {
    const lift = sag((rm.x0 + rm.x1) / 2, rm.level), top = oy + (layout.levels[rm.to !== undefined ? rm.to : rm.level] - 100 - lift) * zoom, floor = oy + (layout.levels[rm.level] - lift) * zoom;
    return { id: rm.id, page: rm.page || null, x: X(rm.x0), y: top, w: (rm.x1 - rm.x0) * zoom, h: floor - top };
  });
  for (const c of cast) if (c.kind === 'folk' || c.kind === 'patron') boxes.push({ who: c.who, x: X(c.x) - 14 * zoom, y: oy + (portFloor(layout, c.lv) - 88 - sag(c.x, c.lv)) * zoom, w: 28 * zoom, h: 88 * zoom });  // and the port's own people and the bar's patrons, for a click on one (#1426)
  for (const c of cast) boxes.push({ head: { id: c.who, x: X(c.x), y: oy + (portFloor(layout, c.lv) - 92 - sag(c.x, c.lv)) * zoom } });  // and where everyone's head is, for an offer's tag over them (#1192)
  // the near frame above and below the rooms, nearer than they are (#1448)
  for (const b of portForeBands(layout, cam, w, h)) {
    g.save(); if (b.flip) { g.translate(0, b.y0 + b.y1); g.scale(1, -1); }
    portForeRun(g, 0, w, b.y0, b.y1, ox * DEPTH.near, b.flip ? 4 : 3, zoom);
    g.restore();
  }
  // the room names on their plates, and the frame's bar, at screen size
  g.font = `600 12px ${roomFont}`; g.textBaseline = 'alphabetic';
  for (const rm of layout.rooms) {
    const F = layout.levels[rm.to !== undefined ? rm.to : rm.level], x = X(rm.x0) + 6, y = oy + (F - 100 - sag((rm.x0 + rm.x1) / 2, rm.level)) * zoom + 18, name = rm.label.toUpperCase(), tw = g.measureText(name).width;
    g.fillStyle = 'rgba(6,13,22,0.85)'; g.fillRect(x - 4, y - 13, tw + 8, 17); g.fillStyle = '#7f97b0'; g.fillText(name, x, y);
  }
  g.fillStyle = 'rgba(8,14,22,0.92)'; g.fillRect(0, 0, w, PORT_BAR);
  g.font = `600 13px ${roomFont}`; g.fillStyle = '#7f95ab';
  // the place, the clock and the berth; in a narrow view (a page docked beside it, #1132) the section goes, then the berth, then the place, so none run together
  const hh = Math.floor(hour) % 24, mm = Math.floor((hour % 1) * 6) * 10, clock = `${layout.clock || 'LAGOS TIME'} ${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
  const fits = (l, r) => g.measureText(l).width + g.measureText(clock).width / 2 + 24 < w / 2 && g.measureText(r).width + g.measureText(clock).width / 2 + 24 < w / 2;
  const full = `${layout.place.toUpperCase()}  -  ${layout.section.toUpperCase()}`, berth = layout.berth.toUpperCase(), place = layout.place.toUpperCase();
  const [left, right] = fits(full, berth) ? [full, berth] : fits(place, berth) ? [place, berth] : fits(place, '') ? [place, ''] : ['', ''];
  g.fillText(left, 16, 20); if (right) g.fillText(right, w - 16 - g.measureText(right).width, 20);
  g.fillText(clock, (w - g.measureText(clock).width) / 2, 20);
  return boxes;
}
// The room with a page at a point in the view's px (the boxes drawPortView returned), or null: a click there opens the page (#1132, ports.md The screen in port).
const portRoomAtPoint = (boxes, x, y) => (boxes || []).find(b => b.page && x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) || null;
// One of the port's own people at a point, before any room: a click on them opens their word for the day (#1103).
const portFolkAtPoint = (boxes, x, y) => (boxes || []).find(b => b.who && x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) || null;

// The view's people and clock, from the game (the one place that reads G): the port's own records, the bar's patrons and the ship's crew ashore, and the hour.
// The hour runs while the port is on screen with nothing open, at the burn view's pace (a day in SHIP_DAY seconds), and stops at night (ports.md).
const CIVIL = ['#8a6a4a', '#5a6a5a', '#7a5a6a', '#6a7a8a', '#9a8a6a', '#5a5a6a', '#8a4a3a', '#4a6a7a'];  // the port's own wear their own colours, not a ship's
// Who is ashore to be cast: the bar's patrons and the ship's crew, each { id, role, p }.
function portAshore(st, patrons) {
  return { patrons: (patrons || []).filter(x => !x.cast).map(x => ({ id: patronKey(x), p: x.p })), crew: st.crew.map(person).filter(c => c && c.id && !c.dead).map(c => ({ id: c.id, role: c.role, p: c })) };
}
// The scene's people as the view knows them: one of the port's own by their key, a patron of the bar, or one of the crew by id.
function portSceneWho(planet, people) {
  const folk = Object.fromEntries(Object.entries(((G.state.portFolk || {})[planet.name]) || {}).map(([k, id]) => [id, k])), arcs = G.state.arcPeople || {};
  for (const f of (PORT_LAYOUTS[planet.name] || { folk: [] }).folk) if (f.arc && arcs[f.arc]) folk[arcs[f.arc]] = f.key;  // an arc's person who lives here, by the arc's record (Hob Strand, #1441)
  return people.flatMap(p => { const pat = (G.patrons || []).find(x => x.p === p || (p.id && x.p.id === p.id)); return [folk[p.id], p.id, pat ? patronKey(pat) : `patron:${p.id || p.first}`]; }).filter(Boolean);
}
function portViewNow(planet, layout) {
  const st = G.state, hour = G.portHour === null ? arrivalHour(planet, st.day) : G.portHour;
  const folk = Object.fromEntries(layout.folk.map(f => [f.key, portFolkPerson(planet, f)]));
  const { patrons, crew } = portAshore(st, G.patrons);
  const byId = Object.fromEntries([...patrons, ...crew].map(x => [x.id, x.p]));
  const cast = G.portWalkers || portWalk(null, portCast(layout, hour, patrons, crew, st.day), layout, 0, true);
  const look = c => {
    const p = c.kind === 'folk' ? folk[c.who] : byId[c.who], id = p ? p.id || `${p.first}${p.last}` : c.who;
    return { color: c.kind === 'crew' ? ROLE_COLORS[c.role] || '#9aa7b5' : CIVIL[Math.abs(hash(String(id))) % CIVIL.length], ...portraitLook({ id }) };
  };
  return { hour, cast, look };
}

// ---------- a landing's scenes as offers on the view (#1192, ports.md, A landing's scenes at a port with a view) ----------
// At a port with a view, a landing's scenes after the customs, the settling up and the mourning (transit.js landingScenesPlay) wait here as offers: a tag
// on the view over the one they are about, or on their room, taken with a click. At most four show; one about someone shows only while the view has them
// in it, in their hours. They lapse when the port's day turns at a night, or when the ship sails: a people scene comes round at a later landing at the same
// port, business and the port's happenings do not. Each is { kind (offerScene's rank), ev (the scene, made at the landing), planet, label }. Not saved,
// as the burn's offers are not (game.js save).
const PORT_OFFERS_SHOWN = 4;
const PORT_OFFER_ROOM = { business: 'yard' };  // business is at the yard office; anything else with nobody the view has, where its scene happens or the market
function portOfferPut(kind, ev, planet) {
  if (!ev) return;
  G.portOffers = G.portOffers || [];
  G.portOffers.push({ kind, ev, planet: planet && planet.name, label: ev.title });
}
// The people scenes that lapsed at this port, taken out to come round again at this landing.
function portOffersBack(planet) {
  const here = (G.portLater || []).filter(o => planet && o.planet === planet.name);
  G.portLater = (G.portLater || []).filter(o => !here.includes(o));
  return here;
}
// The port's day turns, or the ship sails: every offer goes, the people's kept to come round again, and an away job's back on its page.
function portOffersLapse() {
  for (const o of G.portOffers || []) awayBack(o.ev);  // an away job's is put back on the Missions page (awayjobs.js, #1430)
  G.portLater = [...(G.portLater || []), ...(G.portOffers || []).filter(o => o.kind === 'people')];
  G.portOffers = [];
}
// Where an offer shows (pure): over one of its people the view has in it now (`castIds`, the cast's ids, portSceneWho's terms); not at all while its
// people are ones the view can have (`castable`) but has not now, outside their hours; else on its room (`rooms`, the layout's room ids): where its
// scene happens, business at the yard office, the rest in the market.
function portOfferWhere(o, ids, castIds, castable, rooms) {
  const on = ids.find(id => castIds.includes(id));
  if (on) return { id: on };
  if (ids.some(id => castable.includes(id))) return null;
  const room = [o.room, o.ev && o.ev.place, PORT_OFFER_ROOM[o.kind], 'market'].find(r => r && rooms.includes(r));
  return room ? { room } : null;
}
// The offers that show (pure): the first PORT_OFFERS_SHOWN, in the order made, of those that can show; `whoOf` gives an offer's people's ids. The day
// down's lanes on the spoke lift (`lift`) count as one between them, as one place to go down from (#1193).
function portOffersShown(offers, whoOf, castIds, castable, rooms) {
  const out = [];
  let n = 0, lift = false;
  for (const o of offers || []) {
    const at = portOfferWhere(o, whoOf(o), castIds, castable, rooms);
    if (!at) continue;
    const counts = !o.lift || !lift;
    if (counts && n >= PORT_OFFERS_SHOWN) continue;
    if (counts) n++;
    if (o.lift) lift = true;
    out.push({ offer: o, label: o.label, ...at });
  }
  return out;
}
// The view's offers now, from the game: who each is about, who the view has and can have.
function portOffersNow(planet, layout, cast) {
  const st = G.state, castIds = cast.map(c => c.who);
  const castable = [...layout.folk.map(f => f.key), ...st.crew, ...(G.patrons || []).filter(x => !x.cast).map(patronKey)];
  const standing = [...ashoreOffers(st, planet), ...downOffers(st, planet)];  // the day ashore's and the day down's, after the landing's (#1193)
  return portOffersShown([...(G.portOffers || []), ...standing], o => (o.ev ? portSceneWho(planet, scenePeople(o.ev)) : o.who ? [o.who] : []), castIds, castable, layout.rooms.map(r => r.id));
}
// Midnight on a port's view (#1275): the day turns as a night passed does. With a stay on, it is a night of the stay (stay.js passNight); without one the
// date moves on, the bar fills again and the night can bring something to the dock, and the ship's contract counts the day. The view's clock runs on after.
function portMidnight() {
  if (passNight()) return;
  const st = G.state, planet = currentPlanet();
  st.day++; Mods.emit('newDay', st.day);
  fillBar(planet);
  const ev = pickHappening('port', planet);
  if (ev) openEvent(ev);
}
// A click on an offer's tag takes it: it leaves the queue and its scene opens, its people walked to it (#1103).
function portOfferTake(o) {
  if (o.take) return o.take();  // the day ashore's and the day down's, which say what taking them does (#1193)
  G.portOffers = (G.portOffers || []).filter(x => x !== o);
  if (o.ev) openEvent(o.ev);
}

// The pan's target, clamped to the view's ends; by a step (the keys, game.js); the view's size in px and its zoom, from the canvas (#1188).
let panSeen = null;  // the scene the camera last moved to, so it moves once a scene
const portViewSize = () => { const c = typeof document !== 'undefined' && document.getElementById('vs'); return c ? { w: c.clientWidth, h: c.clientHeight } : { w: 1280, h: 800 }; };
const portViewWidth = () => portViewSize().w / portViewZoom();
const portViewZoom = () => { const { w, h } = portViewSize(), l = portLayout(currentPlanet(), G.state); return l ? portCamera(l, w, h, 0).zoom : 1; };
function portPanTo(x) {
  const { w, h } = portViewSize(), l = portLayout(currentPlanet(), G.state);
  if (!G.portPan || !l) return;
  const cam = portCamera(l, w, h, 0);
  G.portPan.to = Math.max(cam.min, Math.min(cam.max, x));
}
const portPanBy = n => { if (G.portPan) portPanTo(G.portPan.to + n); };

Mods.register({
  id: 'portview', name: 'The port view', builtin: true,
  init(M) {
    M.on('landed', planet => { G.portHour = portLayout(planet) ? arrivalHour(planet, G.state.day) : null; G.portWalkers = null; G.portPan = null; G.state.portArrived = G.state.day; if (G.portHour !== null) G.speed = G.speedBefore = 1; });  // each landing's clock starts at normal speed, as a burn does  // everyone in place as the view opens; the day of the visit, for what is once a visit
    M.on('onStation', () => { G.portPan = null; });  // a site fires no 'landed': no wide port's pan left to take its keys (#1441)
    if (typeof window !== 'undefined') window.addEventListener('resize', () => { if (G.portPan) portPanTo(G.portPan.to); });  // a wider window, a nearer far end (#1441)
    M.on('newDay', () => { if (G.portHour !== null) G.portHour = PORT_MORNING; G.portWalkers = null; portOffersLapse(); });  // a night passed in port; the day's offers lapse (#1192)
    // A click on a room with a page opens it, as its entry on the rail does, and only when the rail would (a shut entry stays shut); the pointer shows where.
    // A click on one of the port's own people opens their word for the day (#1103), before the room they stand in.
    const point = (e, find) => { const c = e.target; if (!c || c.id !== 'vs' || !c.classList.contains('view') || G.mode !== 'landed' || G.dialog) return null; const r = c.getBoundingClientRect(); return find(G.portRooms, e.clientX - r.left, e.clientY - r.top); };
    const open = room => { const e = room && RAIL.find(x => x.tab === room.page); return e && (!e.shown || e.shown(UI.planet)) && e.ready(UI.planet) === true ? e : null; };
    const word = b => {
      if (!b) return null;
      const pat = b.who.startsWith('patron:') && (G.patrons || []).find(x => !x.cast && patronKey(x) === b.who);  // a patron's talk, as the Bar page's Talk (#1426)
      if (pat) return talkEvent(pat);
      const planet = currentPlanet(), layout = portLayout(planet, G.state), f = layout && layout.folk.find(x => x.key === b.who);
      return f && PORT_WORDS[f.key] ? portWordEvent(f, portFolkPerson(planet, f), G.state) : null;
    };  // one with no words opens nothing  // nothing hit, nothing read (the title screen has no game)
    const tag = (boxes, x, y) => (boxes || []).find(b => b.offer && x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) || null;  // an offer's tag (#1192)
    // a drag pans a wide port (#1188): more than 4 px between down and up is a drag, and the click it ends opens nothing
    let drag = null, dragged = false;
    document.addEventListener('mousedown', e => { dragged = false; drag = e.button === 0 && e.target && e.target.id === 'vs' && G.portPan && !G.dialog ? { x: e.clientX, to: G.portPan.to } : null; });  // every press starts afresh, the left button's only: a drag that ended elsewhere swallows no later click
    document.addEventListener('mousemove', e => { if (!drag || !G.portPan || !(e.buttons & 1)) { drag = null; return; } const dx = e.clientX - drag.x; if (Math.abs(dx) > 4) dragged = true; if (dragged) portPanTo(drag.to - dx / portViewZoom()); });
    document.addEventListener('mouseup', () => { drag = null; });
    document.addEventListener('click', e => { if (dragged) { dragged = false; e.stopImmediatePropagation(); } }, true);
    document.addEventListener('click', e => { const t = point(e, (b, x, y) => tag(G.portOfferBoxes, x, y)); if (t) return portOfferTake(t.offer); const ev = word(point(e, portFolkAtPoint)); if (ev) return openEvent(ev); const entry = open(point(e, portRoomAtPoint)); if (entry) UI.act('tab', entry.tab); });
    document.addEventListener('mousemove', e => { if (e.target && e.target.id === 'vs') e.target.style.cursor = point(e, (b, x, y) => tag(G.portOfferBoxes, x, y)) || point(e, portFolkAtPoint) || open(point(e, portRoomAtPoint)) ? 'pointer' : ''; });
    M.on('frame', dt => {  // the clock, and anyone it moves walking there; under a scene the clock holds, and the scene's people walk to it (#1103)
      if (G.mode !== 'landed' || G.portHour === null) return;
      const st = G.state, planet = currentPlanet(), layout = portLayout(planet, st), { patrons, crew } = portAshore(st, G.patrons), ev = G.dialog && G.dialog.event;
      const pace = (dt || 0) * (G.speed === undefined ? 1 : G.speed);  // at the speed chosen, as a burn's (burnspeed.js): paused, nothing moves but a scene's people
      if (!G.dialog) {
        G.portHour += pace * 24 / SHIP_DAY;
        if (G.portHour >= 24) {  // the night runs on, and the day turns at midnight (the owner, 2026-11-15, #1275)
          if (G.portMidnight !== st.day) { G.portHour = 24; G.portMidnight = st.day; setBurnSpeed(0); }  // it pauses there first, since a day costs the contract: play turns it
          else if (pace > 0) { const h = G.portHour - 24; portMidnight(); G.portHour = h; }
        }
      }
      if (!layout) return;
      // the camera (#1188): a wide port's pan, from the near end at a landing; a scene opening moves it to its place; it slides there, or cuts under reduced motion
      if (layout.width <= PORT_FIT_MAX) G.portPan = null;
      else {
        G.portPan = G.portPan || { at: 0, to: 0 };
        if (ev && ev !== panSeen) { const rm = layout.rooms.find(r => r.id === ev.place); if (rm) portPanTo((rm.stage !== undefined ? rm.stage : (rm.x0 + rm.x1) / 2) - portViewWidth() / 2); }
        G.portPan.at = Settings.reduceMotion ? G.portPan.to : G.portPan.at + (G.portPan.to - G.portPan.at) * Math.min(1, (dt || 0) * 8);
      }
      panSeen = ev || null;
      const cast = portCast(layout, G.portHour, patrons, crew, st.day);
      G.portWalkers = portWalk(G.portWalkers, ev ? portStage(cast, portSceneWho(planet, scenePeople(ev)), layout, ev.place) : cast, layout, ev ? dt || 0 : pace, Settings.reduceMotion);
    });
  },
});
