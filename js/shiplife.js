'use strict';

// Life aboard during a burn: a cutaway of your ship in place of the outside view,
// with you, your crew, and your passengers moving between the engine room, hold,
// berths, galley, and bridge. Everyone is strapped in for the hard burns at each end
// and floats at the flip. Crew doing something visible sometimes says so on comms.
// A few times in a burn (every couple of days of the leg, the first before the flip and the last after), you can pick a downtime activity. Loaded
// before game.js; only calls into it at runtime.

// The tower's rooms (js/layouts.js, #972): seven decks from the nose (deck 0, the bridge) to the drive (deck 6, under the water tank), each room's
// x0 and x1 shares of the tower's width. A person's x is a share of the width and their dk a deck index, fractional on the ladder in the well.
const ROOMS = layoutRooms(LAYOUTS.freighter);
const LADDER = LAYOUTS.freighter.well.x;
// A share of the old lengthwise hull (1600 units) as a share of the tower's width, the same distance in world units: every distance below
// written in shares is `share * CUT_K`, so a step, a gap between two people and a walking pace stay a person's size however wide the hull.
const CUT_K = 1600 / LAYOUTS.freighter.width;
// Seats (#925): where a room has something to sit on, as fractions of the room. rooms.js draws a stool at each, the table and the posts at the
// bridge and the guns are these places (routineTarget), and a seated pose needs one under it (posture): anyone stopped elsewhere stands.
const SEATS = LAYOUTS.freighter.seats;  // the table seats seven; the bridge its four posts
const onSeat = p => { const r = roomAt(p.room); return !!r && Math.abs(p.dk - r.deck) < 0.05 && (SEATS[p.room] || []).some(f => Math.abs(p.x - (r.x0 + r.w * f)) < 0.004 * CUT_K); };
for (const r of ROOMS) { r.w = r.x1 - r.x0; r.mid = (r.x0 + r.x1) / 2; }
const roomAt = id => ROOMS.find(r => r.id === id);

// ---------- scenes staged ----------
// Where a scene open in a burn is acted out, and who goes there (docs/superpowers/specs/2026-11-05-scenes-staged-design.md): the room the scene
// sets, else the first room its words name, else the bridge for the captain, the berths for a passenger, the galley otherwise. `aboard` is the
// cutaway's people ({ id, role }), `staged` the ids the scene names (scenePeople, character.js). null when nobody it names is aboard, for a fight, or
// for the downtime scene: it lists what is going on around the ship, tagged where each is, so those it names carry on where they are (#1169).
const SCENE_ROOM_WORDS = {
  galley: /\b(galley|the mess|the table)\b/i, bridge: /\b(bridge|cockpit)\b/i, engine: /\b(engine room|the drive)\b/i, hold: /\b(the hold|cargo bay)\b/i,
  medbay: /\b(medbay|clinic bunk)\b/i, berths: /\b(berths?|bunks?)\b/i, gunnery: /\b(gunnery|the guns)\b/i,
  head: /\bthe head\b(?! of\b)/i, workshop: /\bworkshop\b/i, airlock: /\b(airlock|the lock)\b/i, lifesupport: /\b(life support|air recycler|the scrubbers)\b/i,  // the tower's rooms (#973): the head of something is not the head, and the galley's water recycler is not life support
};
function sceneStage(ev, aboard, staged) {
  if (!ev || ev.board || ev.downtime) return null;
  const by = new Map(aboard.map(p => [p.id, p])), named = staged.filter(id => id !== 'you' && by.has(id));
  if (!named.length) return null;
  const words = `${ev.title || ''} ${ev.text || ''}`, said = Object.entries(SCENE_ROOM_WORDS).map(([room, re]) => [room, words.search(re)]).filter(([, at]) => at >= 0).sort((a, b) => a[1] - b[1]);
  const has = role => named.some(id => by.get(id).role === role);
  const room = (ev.room && roomAt(ev.room) && ev.room) || (said[0] && said[0][0]) || (G.transit && handWatchPost()) || (has('captain') ? 'bridge' : has('passenger') ? 'berths' : 'galley');  // at night on the hand's watch, where they keep it (#1034)
  return { room, ids: ['you', ...named] };
}
// The room under a point on the screen: the outline's first, then the rooms in view, from what the last cutaway drawing recorded.
function roomAtPoint(x, y) {
  const r = (G.cutRooms || []).find(b => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
  return (G.cutOutline && outlineRoomAt(G.cutOutline, x, y)) || (r ? r.id : null);
}

// Where each kind of person likes to spend a burn.
const HAUNTS = {
  you: { bridge: 4, galley: 2, hold: 1, engine: 1, berths: 1, gunnery: 1, medbay: 1 },
  engineer: { engine: 5, galley: 2, berths: 1 },
  pilot: { bridge: 5, galley: 2, berths: 1 },
  gunner: { gunnery: 5, hold: 1, galley: 2, berths: 1 },
  quartermaster: { hold: 5, galley: 2, berths: 1 },
  slicer: { bridge: 3, berths: 2, galley: 2 },
  medic: { medbay: 5, berths: 2, galley: 2 },
  xo: { bridge: 4, hold: 2, galley: 2, engine: 1 },
  cook: { galley: 6, hold: 1, berths: 1 },
  icehand: { hold: 5, galley: 2, berths: 2 },
  passenger: { berths: 4, galley: 3, medbay: 1 },
  captain: { bridge: 6, galley: 2, berths: 1 },  // the hired captain (hired.js)
  cat: { engine: 4, galley: 3, berths: 2, bridge: 1, hold: 1 },
};
const ROLE_COLORS = { you: '#d9d4cc', captain: '#b9c4d0', engineer: '#ffa24a', pilot: '#6fb0ff', gunner: '#ff6b5a', quartermaster: '#f0d060', slicer: '#c08cff', medic: '#6fd08c', xo: '#e8e8f0', cook: '#e8a0a0', icehand: '#8fd8e8', passenger: '#9aa7b5', cat: '#b8aca0' };

// The ship's day: every SHIP_DAY seconds of a burn the lights go down for a night, and everyone who is not on watch turns in.
// 0 in the day, 1 at night, and a ramp at dusk and dawn. A burn starts in the morning.
const SHIP_DAY = 80;
// The watch bill (#1034, docs/superpowers/specs/2026-11-11-watch-bill-design.md): two watches a night, the bridge and the engine room, each going
// round its roles one a night. 'you' is the hand, whatever their post; the captain is not on it.
const WATCH_ORDER = { bridge: ['pilot', 'slicer', 'you', 'xo'], engine: ['engineer', 'icehand'] };
// Who stands each watch on night `night` (the game's day plus the ship's days into the burn), from `roster` ([{ id, role, hurt }], in crew order):
// round each watch's roles from night % its length, the first role with an able holder, and of a role its first. Nobody able: null.
function watchBill(roster, night) {
  const out = {};
  for (const [post, order] of Object.entries(WATCH_ORDER)) {
    out[post] = null;
    for (let k = 0; k < order.length && !out[post]; k++) {
      const role = order[(night + k) % order.length], p = roster.find(q => q.role === role && !q.hurt);
      if (p) out[post] = p.id;
    }
  }
  return out;
}
// The bill's people: the hand and the crew, from the game's state (not the cutaway's people, which a scene's conditions are read before).
const crewRoster = st => [{ id: 'you', role: 'you' }, ...st.crew.map(id => (st.people || {})[id]).filter(Boolean).map(p => ({ id: p.id, role: p.role }))];
// The bill for `night` with the ship's state `s` ({ hurt, you, watch }): whoever a scene's record puts on watch tonight is left off the rota,
// so the next in order covers the post they would have kept (#1034 review).
const billFor = (st, s, night) => watchBill(rosterOf(crewRoster(st), s).filter(r => !(s.watch && r.id === s.watch.stands)), night);
// The roster for the bill: the hurt from the ship's state (`hurt`, and `you` for the hand).
const rosterOf = (people, state) => people.filter(p => p.id && p.role !== 'cat').map(p => ({ id: p.id, role: p.role, hurt: p.role === 'you' ? !!state.you : (state.hurt || []).includes(p.id) }));
// Whether `p` stands a watch tonight, by the bill or a scene's record (#951) on that watch's room: 'bridge', 'engine', or null. A record on
// another room (the guns) leaves the bill as it is.
function onWatchTonight(p, state) {
  if (!p.id || !state) return null;
  const w = state.watch, b = state.bill || {};
  for (const post of Object.keys(WATCH_ORDER)) if ((w && w.post === post ? w.stands : b[post]) === p.id) return post;
  return null;
}
function nightLevel() {
  const t = G.transit;
  if (!t) return 0;
  const f = (((t.elapsed || 0) + 6) / SHIP_DAY) % 1;
  return f < 0.55 ? 0 : f < 0.65 ? (f - 0.55) / 0.1 : f < 0.9 ? 1 : 1 - (f - 0.9) / 0.1;
}
const isDark = () => nightLevel() > 0.3;

// Ship life's own dice (docs/superpowers/specs/2026-11-05-working-routine-design.md): everything that only changes the cutaway (where someone
// walks, a seat, a comms flavour line) rolls these and not Math.random, so ship life never moves the game's dice. The state is a 32-bit number
// on the burn, seeded from the burn's facts (no draw of the game's); a burn from an older save seeds itself on first use.
function shipRand(t, st) {
  if (typeof t.lifeRng !== 'number') { let h = 2166136261; for (const ch of `${st.day}|${t.to}|${t.days}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); t.lifeRng = h >>> 0; }
  let x = (t.lifeRng = (t.lifeRng + 0x6D2B79F5) >>> 0);  // mulberry32
  x = Math.imul(x ^ (x >>> 15), x | 1); x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
  return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
}
const lifeRnd = () => shipRand(G.transit, G.state), lifeRand = (a, b) => a + lifeRnd() * (b - a), lifePick = arr => arr[Math.floor(lifeRnd() * arr.length)];

// The ship's timetable (docs/superpowers/specs/2026-11-05-working-routine-design.md): the blocks of the day by the same share of it as nightLevel,
// and where each kind of person belongs in a block. A post is the room they like best; the watch keeps theirs through the dusk and the night.
const SHIP_TIMETABLE = [
  { block: 'breakfast', from: 0, to: 0.08 }, { block: 'shift', from: 0.08, to: 0.3 }, { block: 'meal', from: 0.3, to: 0.38 }, { block: 'shift', from: 0.38, to: 0.48 },
  { block: 'supper', from: 0.48, to: 0.55 }, { block: 'handover', from: 0.55, to: 0.65 }, { block: 'night', from: 0.65, to: 0.9 }, { block: 'wake', from: 0.9, to: 1 },
];
function shipDay(elapsed) {
  const f = (((elapsed || 0) + 6) / SHIP_DAY) % 1;
  return { block: SHIP_TIMETABLE.find(b => f >= b.from && f < b.to).block, f, day: Math.floor(((elapsed || 0) + 6) / SHIP_DAY) };  // day: the ship's days since the burn began
}
// The kind of work each role does at their post (#1451, look.md rule 18, figures.js WORK): the bridge, the guns and the medbay's desk at a
// console, the drive at a panel, the cook at the stove, the hold taking stock. First aid is care and a repair is panel work, whoever does it.
const WORK_OF = { pilot: 'console', slicer: 'console', xo: 'console', captain: 'console', gunner: 'console', medic: 'console', engineer: 'panel', cook: 'stove', quartermaster: 'stock', icehand: 'stock' };
const workOf = p => (p.at === 'aid' ? 'care' : p.at === 'repair' ? 'panel' : p.at === 'stove' ? 'stove' : WORK_OF[p.role] || null);
// Which way someone standing at work in a room faces (#1451): toward its work, the galley's hob, the drive's panels, the hold's crates, the
// medbay's cot. Seated, they face the way the chair does (SEAT_FACE); at a repair, the room's middle.
const WORK_FACE = { galley: -1, engine: 1, hold: 1, medbay: -1 };
const postOf = role => (role === 'captain' ? 'bridge' : Object.entries(HAUNTS[role] || HAUNTS.passenger).sort((a, b) => b[1] - a[1])[0][0]);
// The ship's state (docs/superpowers/specs/2026-11-06-ship-state-design.md): the hull's damage marked on one to three rooms (the share of armor lost: up
// to a third one, up to two thirds two, more three), picked with ship life's dice and kept on the burn in the order added, so they stay put and the
// last added clears first; never the medbay. The hurt, those having a hard time, you hurt, and whoever gives first aid, read from the game.
function marksFor(t, d, rnd) {
  const n = d <= 0 ? 0 : d <= 1 / 3 ? 1 : d <= 2 / 3 ? 2 : 3, marks = (t.marks = t.marks || []);
  while (marks.length > n) marks.pop();
  while (marks.length < n) { const free = ROOMS.map(r => r.id).filter(id => id !== 'medbay' && !marks.includes(id)); marks.push(free[Math.floor(rnd() * free.length)]); }
  return marks;
}
// The hull's patches (#935): a room whose damage mark clears (the armor back, by a repair in flight or the port's patch on a scrape) keeps a
// welded plate on its wall, one to a room, the oldest first, until a shipyard's repair clears them all. From the patches there were, the marks
// before and after, and whether it is the yard's repair.
function patchesFor(patches, was, now, yard) {
  if (yard) return [];
  const out = [...(patches || [])];
  for (const id of was || []) if (!(now || []).includes(id) && !out.includes(id)) out.push(id);
  return out;
}
// The callers' side: the game's state st keeps the patches (st.patches, room ids) and the marks the hull carries (st.hullMarks, so the port's
// patch on the way in knows where they were once the burn is over), each left off while it is empty, so a save from before them has none.
function mendHull(st, was, now, yard = false) {
  const got = patchesFor(st.patches, was, now, yard);
  if (got.length) st.patches = got; else delete st.patches;
  if (now.length) st.hullMarks = [...now]; else delete st.hullMarks;
}
// Another hull (#935): her patches and marks are not this one's.
const dropPatches = st => { delete st.patches; delete st.hullMarks; };
// How old the trip looks (#935): the burn done (total less left, which a delay lengthens both of alike, so it only grows) over the burn's
// planned length (its days of SHIP_DAY, as transitSeconds), 0 at its start and 1 at its planned end, held there through any delay. Never
// backwards within a burn: a delay adds to what is left, not to the age. A transit with no days is read against its total.
const tripAge = t => { const base = t && (t.days > 0 ? t.days * SHIP_DAY : t.total); return base > 0 ? Math.min(1, Math.max(0, (t.total - t.left) / base)) : 0; };
// Who works at which mark: the repair hands (the engineer and deckhands) not hurt, in the order aboard, each to the free mark nearest their post.
const REPAIR_HANDS = ['engineer', 'icehand'];
function repairsFor(people, state) {
  const free = [...state.marks], out = {};
  for (const h of people.filter(p => REPAIR_HANDS.includes(p.role) && p.id && !state.hurt.includes(p.id))) {
    if (!free.length) break;
    const post = roomAt(postOf(h.role)), far = id => { const r = roomAt(id); return Math.abs(r.mid - post.mid) + (r.deck !== post.deck ? 1 : 0); };
    out[h.id] = free.sort((a, b) => far(a) - far(b)).shift();
  }
  return out;
}
// How a person's face reads in the cutaway (figures.js figHead, #958): hurt while injured, else low or in good spirits while a mood lasts
// (family.js moodLow, moodHigh); you are hurt when the game says so (handHurt), given as youHurt.
function figureMood(st, id, youHurt) {
  if (id === 'you') return youHurt ? 'hurt' : undefined;
  if ((st.injured || {})[id]) return 'hurt';
  const m = ((st.people || {})[id] || {}).mood;
  return m && m.until > st.day ? { low: 'low', high: 'good' }[m.kind] : undefined;
}
// The crew's spirits (#936), from the game state st and the crew's ids, by their faces (figureMood): good when at least two are in good spirits
// and more are than are low or hurt; low: who is low, whose bunk's curtain is drawn. Pure: no dice.
function crewSpirits(st, crew) {
  const moods = (crew || []).map(id => [id, figureMood(st, id)]), n = m => moods.filter(([, k]) => k === m).length;
  return { good: n('good') >= 2 && n('good') > n('low') + n('hurt'), low: moods.filter(([, k]) => k === 'low').map(([id]) => id) };
}
// The watch a scene hands out (#951): a record for one night of the burn, t.watch = { night, stands, post, relieved, relievedAt }, written by
// standWatch (the scenes' effect, storylets.js). `day` is the ship's day now (shipDay(t.elapsed).day); its night is its handover and night, so a
// record made in the wake, when that night is over, is for the next one.
function standWatch(t, day, stands, post, relieved, relievedAt) {
  t.watch = { night: shipDay(t.elapsed).block === 'wake' ? day + 1 : day, stands, post, relieved, relievedAt };
}
// The record that holds now: tonight's, in the day or the night of its ship's day. Once its night is over (the wake of its day, or a later day)
// it is dropped.
function watchTonight(t) {
  const w = t && t.watch, now = t && shipDay(t.elapsed);
  if (!w) return null;
  if (now.day > w.night) { delete t.watch; return null; }  // kept through the wake, so the morning excuses who stood it (#1056)
  return now.day === w.night ? w : null;
}
// A scene's record with its stander able by the ship's state `s` ({ hurt, you }): one hurt that night keeps no watch, as on the rota (#1052).
const ableWatch = (w, s) => (w && !(w.stands === 'you' ? s.you : (s.hurt || []).includes(w.stands)) ? w : null);
// `who` is what the game decides elsewhere: { aid } the first-aid giver's id (roleHolder('medic')) and { you } whether you are hurt (handHurt).
// The crew who are hurt, by id: those aboard with an injury (the ship's state and tonight's, #1055).
const crewHurt = st => st.crew.filter(id => (st.people || {})[id] && (st.injured || {})[id]);
function shipState(st, t, maxArmor, rnd, who) {
  const crew = st.crew.map(id => (st.people || {})[id]).filter(Boolean), hurt = crewHurt(st);
  const low = crew.filter(c => !hurt.includes(c.id) && c.mood && c.mood.kind === 'low' && c.mood.until > st.day).map(c => c.id);  // as moodLow
  const d = maxArmor > 0 ? 1 - hullLeftOf(st.armor, maxArmor) : 0;  // past the skin (HULL_SKIN, #1208)
  const out = { marks: marksFor(t, d, rnd), severe: d > 2 / 3, hurt, low, you: !!who.you, aid: who.aid || null };
  out.watch = ableWatch(watchTonight(t), out);
  out.bill = billFor(st, out, st.day + shipDay(t.elapsed).day);  // tonight's watch bill (#1034)
  return out;
}

// With the ship's state (shipState, and `repairs`: who works at which mark), ahead of the timetable: the hurt in a medbay bed, you hurt there at night,
// first aid by the bunks in a shift while anyone is hurt, the repair hands at the marks in a shift, and someone low alone in the berths when the
// timetable would sit them at the table, and in the evening.
function routineSpot(p, block, state) {
  const role = p.role, id = p.id;
  if (role === 'cat') return { rounds: true };
  if (state) {
    if (id && state.hurt.includes(id)) return { room: 'medbay', at: 'bed' };
    if (role === 'you' && state.you && (block === 'night' || block === 'handover')) return { room: 'medbay', at: 'bed' };
    const w = state.watch;
    if (w && (block === 'handover' || block === 'night')) {  // the watch a scene handed out (#951)
      if (id && id === w.stands) return { room: w.post, at: 'post' };
      if (id && id === w.relieved) return w.relievedAt === 'bunk' ? { room: 'berths', at: 'bunk' } : { room: w.relievedAt, at: w.relievedAt === 'galley' ? 'table' : 'post' };
    }
    if (block === 'handover' || block === 'night') { const on = onWatchTonight(p, state); if (on) return { room: on, at: 'post' }; }  // tonight's watch bill (#1034)
    if (block === 'shift' && id && id === state.aid && state.hurt.length) return { room: 'medbay', at: 'aid' };
    if (block === 'shift' && id && state.repairs && state.repairs[id]) return { room: state.repairs[id], at: 'repair' };
    if (block === 'wake' && state.morning !== undefined && p.washed !== state.morning && !onWatchTonight(p, state) && washesToday(p, state.morning)) return { room: 'head', at: 'head' };  // last night's watch goes without
    const plain = routineSpot(p, block);
    if (id && state.low.includes(id) && (plain.at === 'table' || (block === 'handover' && plain.at === 'bunk'))) return { room: 'berths', at: 'alone' };
    return plain;
  }
  if (block === 'supper' && role === 'captain') return { room: 'bridge', at: 'post' };  // the bridge is not left empty: the captain eats there, for the watch to take it
  if (['wake', 'breakfast', 'meal', 'supper'].includes(block)) return role === 'cook' ? { room: 'galley', at: 'stove' } : { room: 'galley', at: 'table' };
  if (block === 'shift') return role === 'you' || role === 'passenger' ? { rounds: true } : role === 'cook' ? { room: 'galley', at: 'stove' } : { room: postOf(role), at: 'post' };
  return { room: 'berths', at: 'bunk' };  // the handover and the night: the watch is the bill's (#1034, with the ship's state above)
}
// The head in the morning (#973): in the wake block about half the crew use it, a different half each day, by their own share and the morning's
// number (the game's day and the ship's days into the burn: `state.morning`), with no draw of any dice. Not the cook, at the stove, nor the night
// watch (the bill's, with the ship's state), nor you, the passengers or the captain. Once washed (`p.washed`, the morning) they go on to the galley.
const HEAD_SKIPS = ['you', 'passenger', 'captain', 'cat', 'cook'];
// A person's own share for a morning (salt: what it is for), mixed with the morning (murmur's finish) so it is drawn anew each day, with no dice.
function morningShare(p, morning, salt) {
  let h = (personShare(p, salt) * 4294967296) ^ Math.imul(morning + 1, 0x9E3779B1);
  h = Math.imul(h ^ (h >>> 16), 0x85EBCA6B); h = Math.imul(h ^ (h >>> 13), 0xC2B2AE35); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
const washesToday = (p, morning) => !HEAD_SKIPS.includes(p.role) && morningShare(p, morning, 4) < 0.5;
// The head holds one at a time, in its middle. Someone come to it (`p.queue` unset) goes in when nobody is in it or waiting; else waits by the door,
// a spot just inside its galley-side edge, while fewer than HEAD_WAIT wait there; else goes without. Someone waiting goes in when it is free and
// nobody has waited longer (`p.ticket`); someone in it is done when their wait runs out. `first`: the first in this morning (the hot water).
const HEAD_WAIT = 2, HEAD_STAGGER = 4.5;
const headDoorX = k => { const r = roomAt('head'); return r.x0 + r.w * (0.1 + 0.06 * k); };
// Whether someone is in the head, at its middle (headTurn's inside, arrived there, not staged in a scene): the head's door lamp lights for them
// (rooms.js roomHead). Arrived means at the middle, not only without a target: the strap-in at the flip clears targets where people stand.
const headTaken = people => people.some(p => p.room === 'head' && p.at === 'head' && !p.staged && p.queue === 'inside' && p.tx === null && Math.abs(p.x - roomAt('head').mid) < 0.002 * CUT_K);
function headTurn(p, people, morning) {
  const here = people.filter(o => o !== p && o.room === 'head' && o.at === 'head'), door = here.filter(o => o.queue === 'door'), taken = here.some(o => o.queue === 'inside');
  const goIn = () => Object.assign(p, { queue: 'inside', tx: roomAt('head').mid, first: !people.some(o => o !== p && o.washed === morning) });
  const done = () => Object.assign(p, { washed: morning, queue: undefined, block: undefined, at: undefined, first: false });
  if (p.queue === 'inside') return done();
  if (p.queue === 'door') {
    if (!taken && door.every(o => o.ticket > p.ticket)) return goIn();
    p.wait = 0.4; return;
  }
  if (!taken && !door.length) return goIn();
  if (door.length >= HEAD_WAIT) return done();
  const k = [...Array(HEAD_WAIT).keys()].find(i => !door.some(o => o.doorAt === i));
  Object.assign(p, { queue: 'door', doorAt: k, ticket: Math.max(0, ...door.map(o => o.ticket)) + 1, tx: headDoorX(k) });
}
const nightHaunts = role => (role === 'cat' ? { engine: 3, berths: 3 } : { berths: 9, galley: 1 });
// The bill for night `night` with a scene's record (#951) on its post put in, as said and shown: { bridge, engine }.
function billWithWatch(bill, w, night) {
  const out = { ...bill };
  if (w && w.night === night && w.post in out) out[w.post] = w.stands;
  return out;
}
// The handover line (#1034): who has the bridge and who the engine room, by `names` (an id to a first name, the hand 'you'). Pure.
function billLine(bill, names) {
  const say = (key, vars) => sceneSay('scene:watch-bill', key, vars), n = id => names[id] || id;
  if (bill.bridge && bill.engine) return say('tonight', { bridge: n(bill.bridge), engine: n(bill.engine) });
  if (bill.bridge) return say('tonight.bridge', { bridge: n(bill.bridge) });
  return bill.engine ? say('tonight.engine', { engine: n(bill.engine) }) : '';
}
const billNames = people => Object.fromEntries(people.filter(p => p.id).map(p => [p.id, p.role === 'you' ? 'you' : p.name]));
// How many of the next three nights a burn at `elapsed` lasts into, arriving at `arrive` (both in burn seconds): a night counts when its handover
// begins before arrival (#1053). Pure.
function nightsAhead(elapsed, arrive) {
  const day = shipDay(elapsed).day, at = SHIP_TIMETABLE.find(b => b.block === 'handover').from;
  let k = 0;
  while (k < 3 && (day + k + 1 + at) * SHIP_DAY - 6 < arrive) k++;
  return k;
}
// The bill on a night of this burn, `ahead` nights after tonight, with a scene's record in (the card, the handover line), from the game state `st`,
// the burn `t` and tonight's ship state `s` (nightStateOf). Null with no burn. Later nights: tonight's hurt, which holds to port (the day moves at
// arrival, a clinic heals the crew).
function billOnOf(st, t, s, ahead = 0) {
  if (!t || !s) return null;
  const night = st.day + shipDay(t.elapsed).day + ahead;
  return billWithWatch(billFor(st, ahead ? { ...s, watch: null } : s, night), ableWatch(t.watch, s), shipDay(t.elapsed).day + ahead);
}
// The galley's sheet of tonight's bill (#936, rooms.js roomWatchBill): a row for each post (WATCH_ORDER) with the suit's colour (ROLE_COLORS)
// of whoever stands it, by the bill or a scene's record on that post for this night (billWithWatch, as onWatchTonight reads it), null for
// nobody; and the middle watch, the hand's colour when they asked Cato for it (asked). From the roster ([{ id, role }]), the bill, the scene's
// record, the night (the ship's day it is for) and asked. Pure.
function billSheet(roster, bill, watch, night, asked) {
  const b = billWithWatch(bill || {}, watch, night), roleOf = id => (roster.find(r => r.id === id) || {}).role;
  return { rows: Object.keys(WATCH_ORDER).map(post => ({ post, col: b[post] ? ROLE_COLORS[roleOf(b[post])] || null : null })), middle: asked ? ROLE_COLORS.you : null };
}
// Whether the hand asked Cato for the middle watch (#914), while he is aboard: the game keeps the ask only as the memory his choice leaves on him
// (cast.js like), so `asks` are its words, as written and as the scene editor's file has them (CAST.cato.middleAsk), any of which a memory may
// hold. From the game state. Pure.
const askedMiddle = (st, asks) => {
  const rec = (st.cast || {}).cato, p = rec && (st.people || {})[rec.pid], words = (asks || []).filter(Boolean);
  return !!(p && (st.crew || []).includes(rec.pid) && words.length && (p.memories || []).some(m => words.some(a => m.endsWith(a))));
};
// Where the hand keeps a watch tonight, by the bill or a scene's record (#951), with the lights down (`dark`): a room, or null.
function handWatchPostOf(t, s, dark) {
  if (!t || !s || !dark) return null;
  const w = s.watch;
  if (w && w.stands === 'you') return w.post;
  return onWatchTonight({ id: 'you', role: 'you' }, s);
}
// Tonight's bill and a scene's record, from the game state, the burn and whether the hand is hurt (`you`), for what reads them outside the frame's
// ship state (isAsleep, the dusk). Null with no burn.
function nightStateOf(st, t, you) {
  if (!t) return null;
  const s = { hurt: crewHurt(st), you: !!you };
  s.watch = ableWatch(watchTonight(t), s); s.bill = billFor(st, s, st.day + shipDay(t.elapsed).day);
  return s;
}
// The same, read from the game (G) by their callers (#1055).
const nightState = () => nightStateOf(G.state, G.transit, typeof handHurt === 'function' && handHurt());
const billOn = (ahead = 0) => billOnOf(G.state, G.transit, nightState(), ahead);
const handWatchPost = () => handWatchPostOf(G.transit, nightState(), isDark());
const isAsleep = p => !p.staged && p.at !== 'alone' && isDark() && p.room === 'berths' && p.tx === null && p.dk === roomAt('berths').deck && p.role !== 'cat' && !onWatchTonight(p, nightState()) && phase() !== 'couch';  // asleep through the straps and the float too: strapped into the bunk (#927)

// What someone is seen doing, by room and (optionally) role. {n} is their name, {m} someone else here.
const LIFE_LINES = {
  engine: { cat: ['{n} is asleep on the reactor housing, where it\'s warm.', '{n} is stretched full length along a warm pipe.', '{n} is watching a dripping valve without blinking.', '{n} is wedged behind the coolant manifold, where the pipes are warmest.', '{n} bats a loose cable tie across the deck and loses it under the housing.', '{n} is sitting in the middle of the walkway. Anyone who comes through steps over.'],
    engineer: [
      '{n} is elbow-deep in the reactor housing again.',
      '{n} is rerunning the injector timing against last week\'s log.',
      '{n} is lying on their back under the coolant manifold with a torch and a mirror.',
      '{n} is tapping a pipe with a wrench, listening to the note it makes, and frowning.',
      '{n} is reading the coolant pressure off a gauge and writing it on the back of their hand.',
      '{n} is tightening a clamp a quarter turn and listening to the pump.',
      '{n} is checking the reactor log against the board, line by line.',
      '{n} has the injector cover off and is counting bolts back in.',
      '{n} is wiping a drip from the coolant line and following it to the fitting.',
      '{n} is holding a torch in their teeth and a wrench in each hand.'
    ],
    any: ['{n} is watching the reactor telltales.', '{n} is leaning on the engine room hatch, feeling the drive hum through the deck.', '{n} is warming their hands on the coolant housing.', '{n} is reading the reactor log on the wall slate, line by line.', '{n} has a hand flat on the bulkhead, counting the pulses of the drive.', '{n} is wiping coolant off a fitting with the hem of their shirt.',
      '{n} is checking the engine room temperature gauge and tapping it.',
      '{n} is reading the coolant pressure off the wall slate.',
      '{n} is standing in the passage outside the engine room, listening to the pumps cycle.',
      '{n} is holding a rag and a wrench for the engineer.'] },
  hold: { cat: ['{n} is stalking something between the crates.', '{n} has found a box and is asleep in it.', '{n} sits on the highest crate in the hold, upright, watching the hatch.', '{n} is squeezed into the gap between two crates, tail out.', '{n} is pushing a loose bolt across the deck with one paw.', '{n} is asleep on a coil of mooring line.'],
    quartermaster: ['{n} re-straps the cargo and counts it twice.', '{n} is reading the manifest against the crates and coming up one short.', '{n} is walking the rows with a clipboard, tapping each crate in turn.', '{n} is sniffing a crate of food and writing something down.',
      '{n} is checking the seal numbers on a pallet against the manifest.',
      '{n} is weighing a crate on the hold scale and writing the figure in the margin.',
      '{n} is re-tagging a drum of reaction mass with a new date.',
      '{n} is shifting a pallet a hand\'s width to balance the load for the flip.',
      '{n} is signing the hold log at the foot of the ladder.',
      '{n} is prying the lid off a crate to check the count, then pressing it back down.'],
    gunner: ['{n} is dry-firing at a chalk mark on the far bulkhead.', '{n} is cleaning a gun by feel in the half-dark.', '{n} has a paper target taped to a crate and is counting the holes.', '{n} is oiling the bolt of a rifle laid across two crates.', '{n} is pacing the hold and counting the steps to each hatch.', '{n} is checking the lock on the small-arms locker, and then checking it again.',
      '{n} is checking the straps on the ammunition crates.',
      '{n} is counting spare barrels in the rack against the list.',
      '{n} is sitting on a crate, stripping a pistol onto a cloth.',
      '{n} is marking the exits on a card with a pencil.'],
    any: ['{n} is checking the cargo straps.', '{n} is standing among the crates with a hand on a lashing.', '{n} is reading the labels on the cargo, one by one.', '{n} is sitting on a crate with a mug, looking at the lashings.', '{n} is reading the stencil on a drum of reaction mass: tonnage, date, the yard.', '{n} is shifting a crate a hand\'s width to clear the walkway.',
      '{n} is tightening a lashing a notch and testing it with a hand.',
      '{n} is sitting on a drum of reaction mass, eating from a ration pack.',
      '{n} is walking the aisle between the pallets with a hand trailing along the netting.',
      '{n} is reading a seal tag aloud: the number, the yard, the date.',
      '{n} is wiping frost from the inside of the hold hatch.',
      '{n} is leaning on a crate with an ear against the hull.'] },
  berths: { cat: ['{n} has claimed somebody\'s pillow. Nobody moves it.', '{n} is curled in the center of a freshly made bunk and watches whoever comes near.', '{n} is asleep on a pair of boots in a shaft of dim light, twitching.', '{n} is asleep in the laundry bag, where the bag is still warm.', '{n} is sitting at the end of a bunk, watching the one who\'s awake.', '{n} is kneading a blanket with both paws.'],
    medic: ['{n} is checking the sleeping faces in the berths.', '{n} stops at each bunk and listens for breathing.', '{n} is writing up the day\'s notes in their bunk, the pad on their knees.', '{n} is asleep in their boots with the kit bag under their head.', '{n} sets a cup of water on the shelf by a sleeper, and goes out.',
      '{n} is replacing a sleeper\'s blanket and drawing the curtain across.',
      '{n} is checking a sleeper\'s pulse at the wrist without waking them.',
      '{n} is hanging the kit bag on the bunk hook with the strap looped twice.',
      '{n} is stretching in the aisle between the berths with a hand on the bulkhead.'],
    passenger: ['{n} is writing letters in their bunk.', '{n} is lying in their bunk with their eyes shut.', '{n} is looking through a pile of photographs, and putting them back, one at a time.', '{n} is sitting on the edge of their bunk, looking at the wall.',
      '{n} is sitting on the bunk with a boarding pass held in both hands.',
      '{n} is counting the days to the port on their fingers.',
      '{n} is reading the berth rules card bolted to the wall.',
      '{n} is repacking a bag that was packed an hour ago.',
      '{n} is lying with their face to the wall and their shoes on.',
      '{n} is writing the arrival date at the top of a page, and nothing below it.',
      '{n} is asking the nearest crew member which way the galley is.'],
    any: ['{n} is catching a few hours in their bunk.', '{n} is asleep with an arm thrown over their eyes and a book open on their chest.', '{n} is reading, by the light of a small lamp, with their lips moving.', '{n} is lying awake, counting the rivets in the ceiling plate.', '{n} is mending a sock by the light of a handlamp.', '{n} is asleep with their boots still on.',
      '{n} is writing a letter on a hand terminal with the brightness turned down.',
      '{n} is sorting a kit bag on the bunk: socks, a razor, a folded photograph, a tin of tea.',
      '{n} is pulling the berth door shut by the handle and letting the closer hiss it home.',
      '{n} is asleep sitting up, one arm through the bunk strap.',
      '{n} is taping a list of things to do at the next port inside the locker door.',
      '{n} is lying on top of the blanket with boots on the rail, watching the ceiling plate.',
      '{n} is passing a shift swap to a neighbor through the gap in the curtains, in whispers.',
      '{n} is folding a shirt to fit the locker, and then folding it smaller.',
      '{n} is asleep with a mug wedged between the mattress and the wall.',
      '{n} is listening to the pumps through the pillow.',
      '{n} is reading the safety card on the berth door for the second time this burn.',
      '{n} is holding a water cup a quarter full and taking small mouthfuls.'] },
  galley: { cat: ['{n} is sitting by the food locker, staring at it.', '{n} is licking a drop of milk from the galley floor.', '{n} has taken a seat at the table. Nobody moves it.', '{n} is sitting under the table, watching feet.', '{n} walks at the heel of whoever carries the tray, hot plate to table, and sits under it.', '{n} has found the one warm patch on the galley deck, next to the oven vent.'],
    any: [
      '{n} is making coffee from the cheap tin, a scoop more than the sheet says.',
      '{n} and {m} are playing cards in the galley for ration bars.',
      '{n} is telling {m} about the last ship they were on, over a bowl of rice.',
      '{n} and {m} are washing up at the galley tap, drawing the water ration cup by cup, and not talking.',
      '{n} is trying to teach {m} a card trick, and the deck is on the floor.',
      '{n} is frying something from a tin with the label gone.',
      '{n} is leaning on the counter with a mug while {m} resets the water recycler.',
      '{n} is wiping the hot plate down before the change, and {m} is waiting to use it.',
      '{n} is reading the water ration off the sheet on the cabinet door, aloud.',
      '{n} is eating at the table with the watch bill propped against the salt.',
      '{n} and {m} are sharing the one hot plate, taking turns with the pan.',
      '{n} is warming a ration pack in the steam, turning it by the corner.',
      '{n} is drawing the day\'s water ration into a flask, one mark at a time.',
      '{n} is stirring a pot that smells of onions while {m} holds the lid.',
      '{n} is counting mugs on the shelf and finding one too many.',
      '{n} is eating standing at the counter, boots braced against the thrust.',
      '{n} is rinsing a mug under the tap and watching the gauge on the recycler.',
      '{n} and {m} are splitting a dried fruit bar into two unequal halves.'
    ] },
  gunnery: { cat: ['{n} is asleep on the warm side of the fire-control cabinet.', '{n} is sitting in the gunner\'s seat with the harness hanging off it.', '{n} is lying across the targeting console with its tail over the display.', '{n} has curled up in an empty bay of the magazine rack.', '{n} is washing a paw on the gunner\'s seat.'],
    gunner: [
      '{n} is running the fire-control checks. Each one goes in the log.',
      '{n} is wiping down the feed tray of the close-defense turret.',
      '{n} is counting rounds in the magazine rack and writing the number on the rack.',
      '{n} has a drill up on the targeting display and is tracking a dot across it.',
      '{n} is running the turret through its full arc, slowly, and listening to the motor.',
      '{n} is seating a belt of rounds in the feed and closing the cover.',
      '{n} is reading the firing log from the last contact, line by line.',
      '{n} is sighting along the barrel at the mark on the far bulkhead.',
      '{n} is writing the ammunition count in the log and initialing it.',
      '{n} is cleaning the turret optics with a lens cloth.',
      '{n} is running a dry drill on the fire-control board, calling each step aloud.',
      '{n} is checking the safety pin on the torpedo rack.'
    ],
    any: ['{n} is reading the range tables taped above the console.', '{n} is checking the latch on the weapons locker.', '{n} is watching the tracking screen. It shows the sun and nothing else.', '{n} is looking at the range tables and moving their lips.', '{n} is sitting in the gunner\'s seat with the harness off and their hands in their lap.', '{n} is wiping dust off the targeting screen with a sleeve.',
      '{n} is reading the weapons log on the console, from the bottom up.',
      '{n} is tapping the glass of the range finder.',
      '{n} is checking that the turret lock pin is in.',
      '{n} is running a thumb along the seam of the ammunition locker.'] },
  medbay: { cat: ['{n} is asleep on the exam bed, on a folded blanket.', '{n} is sitting in front of the cabinet, looking at the lock.', '{n} is sitting on the supply scale, which reads four kilos.', '{n} is asleep in the sink, which is dry.', '{n} is washing in the middle of the floor, in the light of the exam lamp.'],
    medic: ['{n} is counting the ampoules in the cabinet and writing the count on the door.', '{n} is labeling vials in small, even handwriting.', '{n} is wiping down the exam bed in long strokes.', '{n} is reading the date stamped on each sterile pack.',
      '{n} is checking the date on a bottle of antiseptic and putting it back on the shelf.',
      '{n} is rolling a bandage and setting it in the tray with the others.',
      '{n} is reading the dosage chart taped inside the cabinet door.',
      '{n} is counting the sealed field dressings against the list on the wall.',
      '{n} is strapping the kit bag shut and clipping it to the rail for the flip.'],
    any: ['{n} is sitting on the edge of the exam bed with a cup of tea.', '{n} is reading the dosage chart on the wall.', '{n} is standing at the sink, running the water over their hands.', '{n} is reading the label on a bottle and putting it back.', '{n} is on the stool with a bandage rolled around one hand.', '{n} is waiting on the exam bed for someone to find the tape.',
      '{n} is reading the first aid card on the wall.',
      '{n} is looking for the tape in the third drawer.',
      '{n} is rinsing a cup at the sink and setting it upside down on the rack.',
      '{n} is waiting by the cabinet for the medic to come back.'] },
  bridge: { cat: ['{n} is sitting on the nav console again.', '{n} has settled directly on the flight controls, and looks at you.', '{n} is watching the stars through the forward window, ears up.', '{n} is asleep on the top of the comms rack, where the fans blow warm.', '{n} is watching the pilot\'s hands move on the controls.', '{n} is sitting in the copilot\'s seat with the harness slack around it.'],
    pilot: ['{n} is double-checking the flip solution.', '{n} is tracing a line on the nav chart with one finger, and nodding.', '{n} is flying with their hands off the controls and their eyes on every readout.', '{n} is flying with one hand and eating with the other.', '{n} is checking the burn clock against the nav chart, and again against the wall.', '{n} has the flip solution up on the display and is working it by hand to see if it agrees.',
      '{n} is reading the fuel margin aloud and writing it on the board.',
      '{n} is holding the burn on the attitude readout with a finger above the trim switch.',
      '{n} is checking the transponder code against the traffic list.',
      '{n} is logging the watch: the hour, the heading, the fuel.'],
    slicer: ['{n} is combing through the comms traffic.', '{n} is reading a long stream of code with a finger on the screen.', '{n} is listening to a dozen channels at once with their eyes closed, fingers moving.', '{n} has the comms log scrolling past on two screens and is reading both.', '{n} is writing a filter for the dock chatter and testing it on last night\'s log.', '{n} is listening to the carrier hiss between two stations.',
      '{n} is sorting the comms log by sender and reading the top of each pile.',
      '{n} is checking a packet header against the station list.',
      '{n} is tracing a dropped signal back to the antenna mount on the display.',
      '{n} is transcribing a weather report off the port beacon.'],
    any: ['{n} is staring out the forward window.', '{n} is standing at the viewport, watching the plume.', '{n} is leaning on the nav console, chin on their hands, watching the little green line crawl.', '{n} is reading the burn clock and working out the sum for arrival.', '{n} is in the jump seat with their feet up on a locker.', '{n} is watching the pilot\'s hands and not saying anything.',
      '{n} is copying the burn clock figure onto a slip of paper.',
      '{n} is reading the nav chart upside down from the jump seat.',
      '{n} is checking the date on the watch bill against the board.',
      '{n} is holding a mug against the console rail with a hand over the top.'] },
  // the tower's rooms (#973); `first` in the head is for the first one in it on a morning (headTurn)
  head: { first: ['{n} is first in the shower, while there\'s still hot water.', '{n} is first in the shower, and has the hot water off again in three minutes.'],
    any: ['{n} is shaving at the mirror over the basin, one cheek at a time.', '{n} is brushing their teeth with the tap off between rinses.', '{n} is wiping the steam off the mirror with a sleeve.',
      '{n} is rinsing a pair of socks in the basin and hanging them on the rail.', '{n} is adding soap to the stores list on the back of the door.', '{n} is in the shower, and the timer on the door is counting down.'] },
  workshop: { engineer: ['{n} has a valve in pieces on the bench, laid out in the order it came apart.', '{n} is checking a pump bearing on the bench and writing the wear on its tag.',
      '{n} is testing a relay on the bench. It fails, and goes in the box for the next yard.', '{n} is weighing the fabricator\'s stock spool and writing the figure on the side.'],
    gunner: ['{n} is cleaning a pistol on the bench, the parts in a row on a rag.', '{n} is checking the spare feed tray for the turret against the parts list.',
      '{n} is trying to print a firing pin on the fabricator. It wants a licence code.', '{n} is sharpening a knife on the bench stone.'],
    any: ['{n} is sorting bolts from a tin into the drawers by size.', '{n} is at the fabricator, reading the time left on a print.', '{n} is filing the burr off a bracket at the vice.',
      '{n} is signing a torque wrench out on the tool board.', '{n} is sweeping filings off the bench into a cup.'] },
  airlock: { any: ['{n} is sitting on the bench by the airlock, lacing a boot.', '{n} is running a finger round the seal of the inner door and checking it for grit.', '{n} is reading the pressure on both sides of the inner door.',
    '{n} is counting the suits on the rack and checking the date on each tag.', '{n} is wiping the window in the inner door with a cloth from the suit rack.'] },
  lifesupport: { engineer: ['{n} is swapping a scrubber cartridge in the air recycler and writing the date on the new one.', '{n} is reading the air recycler\'s log back a week, fan by fan.',
      '{n} is tightening the clamp on the condensate line under the recycler.', '{n} is counting the spare scrubber cartridges. Four. The last yard wanted ninety apiece.'],
    any: ['{n} is reading the carbon dioxide figure off the panel by the air recycler.', '{n} is standing by the air recycler with a hand on the casing.', '{n} is changing a dust filter on the air intake and bagging the old one.',
      '{n} is listening to the fans in the ducts, one after another.', '{n} is writing the cabin pressure on the slate by the hatch.'] },
};

// What someone is seen doing in a room with no lines of its own (every room of the tower has its own since #973: the fallback for a new one).
const LIFE_ANY = { any: ['{n} is passing through.', '{n} stops to check something on the wall, and moves on.', '{n} is here for a minute, then gone again.'] };

// The lights going down and coming up, a line each, in the ship's log of the burn.
const LIFE_NOTES = { dusk: 'The lights go down for the night.', dawn: 'The lights come up.' };

// Idle talk waits while the ship is hurt: someone aboard is injured, the hand is laid up, someone was lost in the last ten days, or the ice went badly this run.
const LIFE_HUSH_DAYS = 10;
const lifeHushed = ({ injured, handHurt, lostDay, day, iceEdge }) => injured > 0 || handHurt || (lostDay !== null && day - lostDay <= LIFE_HUSH_DAYS) || iceEdge <= -2;
function lifeState() {
  const st = G.state, h = hired(), lost = (st.memorial || []).map(m => m.day);
  return { injured: st.crew.filter(id => (st.injured || {})[id]).length, handHurt: handHurt(), lostDay: lost.length ? Math.max(...lost) : null, day: st.day, iceEdge: h && h.run && h.run.ice ? h.run.ice.edge : 0 };
}

// Chatter by place (#987): a list of chatter is plain (said anywhere) or grouped by room, { any: [...], <room>: [...] }, as LIFE_LINES are. The
// lines a speaker may say in `room` (a ROOMS id), none with `room` null (asleep, or strapped in), and all of them with `room` undefined (no
// burn, so no cutaway to contradict: a preview, or a test).
function chatterAt(lines, room) {
  if (!lines || room === null) return [];
  if (Array.isArray(lines)) return lines;
  return room === undefined ? Object.values(lines).flat() : [...(lines.any || []), ...(lines[room] || [])];
}
// Where the cutaway shows the person with this id (the captain by 'captain'), for their chatter: undefined when the cutaway does not hold them
// (no burn, its people not built yet, or not among them), so there is nothing to contradict; null outside the move phase (the couches and
// the flip) or asleep.
function chatterRoom(id) {
  const t = G.transit, p = t && (t.aboard || []).find(q => (id === 'captain' ? q.role === 'captain' : q.id === id));
  if (!p) return undefined;
  return phase() !== 'move' || isAsleep(p) ? null : p.room;
}

// The pools are read through the editor's words (lines:ship-life, lines:ship-lights; js/linetables.js).
function lifeLine(p, crowd, rnd = Math.random) {  // rnd: ship life's dice in a burn (lifeTick)
  const room = linedText('lines:ship-life', LIFE_LINES)[p.room] || LIFE_ANY, pool = (p.first && p.queue === 'inside' && room.first) || room[p.role] || room.any;  // a room with no lines of its own: the generic ones; the first in the head that morning, its own (#973)
  if (!pool) return null;
  const others = crowd.filter(o => o !== p && o.room === p.room && o.role !== 'you' && o.role !== 'cat');
  const line = pickFresh(pool.filter(l => !l.includes('{m}') || others.length), rnd);
  return line && line.replace('{n}', p.name).replace('{m}', others.length ? others[Math.floor(rnd() * others.length)].name : '');
}

// ---------- the people aboard ----------
function shipPeople() {
  const t = G.transit;
  if (t.aboard) return (t.aboard = t.aboard.filter(p => p.role === 'you' || p.role === 'cat' || p.role === 'passenger' || p.role === 'captain' || G.state.crew.includes(p.id)));  // the burn keeps its people's places, but someone lost on the way is no longer aboard
  const people = [{ name: 'You', role: 'you', id: 'you' }];
  for (const c of crewMembers()) people.push({ name: c.first, role: c.role, id: c.id });
  for (const m of paxAboard().slice(0, 4)) {
    const p = m.pid && G.state.people[m.pid];
    people.push({ name: p ? p.first : m.who.split(' ').slice(-1)[0], role: 'passenger', pid: m.pid, id: p ? m.pid : null });
  }
  if (G.state.home && G.state.home.cat) people.push({ name: G.state.home.cat, role: 'cat' });  // family.js
  // A hand's captain is aboard too: placed without a draw of the game's dice (their walks about the ship draw, as everyone's do).
  const cap = hiredCaptain(), all = cap ? [...people, { name: cap.first, role: 'captain', id: cap.id }] : people;
  // Everyone starts strapped in for the burn out, on their couch (couchPlan).
  const owners = bunkOwners(all, all.length).filter(Boolean), nb = Math.min(12, ship().berths), job = hired(), plan = couchPlan(owners.map(p => p.role), job ? POSTS[job.post].role : null, nb);
  for (const p of all) {
    const k = owners.indexOf(p), c = k < 0 ? { room: 'berths', x: CAT_SPOT / LAYOUTS.freighter.width, dk: roomAt('berths').deck, lift: 0, couchAt: null, station: null } : couchPlace(plan[k], k, nb);
    Object.assign(p, { room: c.room, x: c.x, dk: c.dk, tdk: c.dk, seatDk: c.dk, tx: null, wait: p.role === 'captain' ? 3 : lifeRand(1, 4), seat: c.x, couch: 1, lift: c.lift, couchAt: c.couchAt, station: c.station, bunk: c.bunk === undefined ? null : c.bunk });
  }
  return (t.aboard = all);
}

// A share from 0 to 1 that is the person's own (#924): the same each time for the same person and salt, with no draw of any dice. It gives
// each their own moment to set off when the day moves on, and their own pace.
const personShare = (p, salt) => { let h = 2166136261 ^ salt; for (const c of String(p.id || p.name || p.role)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h >>> 0) / 4294967296; };
// Where someone heading to x in their room stops so as not to stand on anyone (#924): x, or a step either side of it, clear of where the others
// in the room stand or are going.
function clearOf(p, x, people = []) {
  const r = roomAt(p.room), well = LAYOUTS.freighter.well, half = well.w / 2 + 12 / LAYOUTS.freighter.width;  // the well's opening, widened by half a person
  const inWell = c => r.x0 < well.x && r.x1 > well.x && Math.abs(c - well.x) < half;
  if (inWell(x)) x = x < well.x ? well.x - half : well.x + half;  // not on the hole: to its nearer side (#972)
  for (const o of [0, 0.014, -0.014, 0.028, -0.028]) {
    const c = x + o * CUT_K;
    if (c < r.x0 + 0.005 * CUT_K || c > r.x1 - 0.005 * CUT_K || inWell(c)) continue;
    if (!people.some(q => q !== p && q.role !== 'cat' && q.room === p.room && q.tdk === p.tdk && Math.abs((q.tx !== null ? q.tx : q.x) - c) < 0.01 * CUT_K)) return c;
  }
  return x;
}

// Who lies where in the hard burn (#990), for the ship's company in its standing order (bunkOwners: roles, the hand as 'you', whose post's role
// is handRole): a bridge station's own on its couch first (the slicer at comms, the pilot at the helm, the captain at the captain's post, the
// hand at theirs), and the hand with no station there at a free one; then everyone else on the berths' rack in order (rooms.js couchPlaces);
// then a bridge station left free; then a bunk, strapped in as a sleeper is at the flip (#927). The gunnery's posts are crash seats that stay
// upright (no room to lie one back between its consoles and the torpedo rack), so a gunner is not at the guns. Each place: { at: 'station',
// room, seat } (SEATS' index), { at: 'rack', k }, or { at: 'bunk', b }: bunk b of the nb, their own (the k-th of the company has bunk k,
// bunkOwners), or past the bunks a free one, spare or its owner on a couch, the first first. This is where they walk to (couchPlace) and where
// the cutaway lays them (drawCutaway).
function couchPlan(roles, handRole, nb = 12) {
  const n = SEATS.bridge.length, racks = couchPlaces().length, taken = new Set(), plan = roles.map(() => null), own = { ...POST_SEAT.bridge, captain: 2 };  // the captain's post, the third (#972)
  const seat = (i, k) => { taken.add(k); plan[i] = { at: 'station', room: 'bridge', seat: k }; }, free = () => [...Array(n).keys()].find(k => !taken.has(k));
  roles.forEach((r, i) => { const k = own[r === 'you' ? handRole : r]; if (k !== undefined && !taken.has(k)) seat(i, k); });
  const hand = roles.indexOf('you');
  if (hand >= 0 && !plan[hand] && free() !== undefined) seat(hand, free());
  let k = 0;
  roles.forEach((r, i) => { if (!plan[i]) { if (k < racks) plan[i] = { at: 'rack', k: k++ }; else if (free() !== undefined) seat(i, free()); else plan[i] = { at: 'bunk' }; } });
  const open = [...Array(nb).keys()].filter(b => b >= roles.length).concat([...Array(nb).keys()].filter(b => b < roles.length && plan[b].at !== 'bunk'));  // spare bunks, then those whose owner is on a couch
  plan.forEach((q, i) => { if (q.at === 'bunk') q.b = i < nb ? i : open.length ? open.shift() : i % Math.max(1, nb); });
  return plan;
}
// Where the place q (couchPlan) of the k-th of the company is: room, dk, and x (a share of the width) where they go; lift, how high over the
// deck they lie; station, the bridge seat's index, or couchAt, the rack couch's number; in a bunk, its number, bunk (q.b, of the nb).
function couchPlace(q, k, nb) {
  const lay = LAYOUTS.freighter, W = lay.width, none = { station: null, couchAt: null };
  if (q.at === 'station') { const r = roomAt(q.room); return { ...none, room: q.room, x: r.x0 + r.w * SEATS[q.room][q.seat] - STATION_LIE / W, dk: r.deck, lift: STATION_PAD, station: q.seat }; }
  if (q.at === 'rack') { const c = couchPlaces()[q.k]; return { ...none, room: c.room, x: c.x / W, dk: roomAt(c.room).deck, lift: c.lift, couchAt: q.k }; }
  const n = Math.max(1, nb), well = { x0: (lay.well.x - lay.well.w / 2) * W, x1: (lay.well.x + lay.well.w / 2) * W }, b = q.b !== undefined ? q.b : (k < n ? k : k - n) % n;
  return { ...none, room: 'berths', x: berthSleeper(berthBunk(layoutBox(lay, 'berths'), n, b, well)).x / W, dk: roomAt('berths').deck, lift: 0, bunk: b };
}
// How far each bridge station's couch is reclined (#990), by its seat: as far as its person has strapped in on it (p.couch, eased in the hard
// burn, at once under reduced motion); one with no one on it as far as `idle` has it (reclineStep: eased the same way, flat through the hard
// burn and up after).
const stationRecline = (people, idle = []) => SEATS.bridge.map((f, i) => { const p = people.find(q => q.station === i); return p ? p.couch || 0 : idle[i] || 0; });
const reclineStep = (v, on, dt, still) => (still ? +on : Math.max(0, Math.min(1, v + (on ? 1 : -1) * dt * 1.5)));  // the couches' ramp (lifeTick's p.couch)
const CAT_SPOT = 60;  // where the cat curls up on the berths' deck in the hard burn, under the lockers and clear of the couches

// Sent somewhere by a downtime activity you chose: the timetable takes them back when they have been there a while (lifeTick).
const toActivity = (p, roomId) => { goTo(p, roomId); Object.assign(p, { block: 'activity', errand: false, at: undefined, relief: undefined }); };
// Where in its room a place of the timetable is (routineSpot): place i of the n who share a post there, the stove at the galley's end, seat i of n
// along the table, a bunk in the berths.
function routineTarget(p, spot, r, i, n, rnd) {
  const seats = SEATS[r.id] || [];
  if ((spot.at === 'post' || spot.at === 'table') && i >= 0 && i < seats.length) return r.x0 + r.w * seats[i];  // a seat, while there are seats (#925)
  if (spot.at === 'post') return r.x0 + r.w * (0.15 + 0.7 * (n > 1 ? i / (n - 1) : 0.5));  // place i of the n whose post is this room
  if (spot.at === 'stove') return r.x0 + r.w * GALLEY_HOB(r.w * LAYOUTS.freighter.width) - WORK_FACE.galley * WORK_REACH.stove[0] / LAYOUTS.freighter.width;  // at the hob, the pot an arm's reach in front (#1451)
  if (spot.at === 'bed') return r.x0 + r.w * (0.34 + 0.16 * (n > 1 ? i / (n - 1) : 0));  // on the medbay's cot (rooms.js roomMedCot: from 46 before 0.34 of the room, 108 long), the head toward its pillow end; a second patient lies at 0.5, past its foot
  if (spot.at === 'aid') return r.x0 + r.w * 0.6;
  if (spot.at === 'repair') return r.x0 + r.w * 0.5;
  if (spot.at === 'alone') return r.x0 + r.w * (BERTH_NAME + 14) / LAYOUTS.freighter.width;  // on the edge of the first bunk, at its head end (rooms.js berthBunk)
  if (spot.at === 'table') return Math.max(r.x0 + 0.01 * CUT_K, Math.min(r.x1 - 0.01 * CUT_K, r.x0 + r.w * (0.3 + 0.6 * (n > 1 ? i / (n - 1) : 0.5))));
  return r.x0 + r.w * (0.25 + 0.5 * rnd());  // a bunk
}
// The posts a role keeps in a room (#933): on the bridge the slicer at the comms station (the aft post), the pilot at the helm (the next, with the
// throttle). Whoever else holds the room takes the posts left, in order, and a station whose role is not aboard is free for them.
const POST_SEAT = { bridge: { slicer: 0, pilot: 1 } };
// Which of a room's seats the k-th of `roles` (who hold its post, in order) sits at; when the seats run out, a place past them (routineTarget).
function postSeat(room, roles, k) {
  const st = POST_SEAT[room] || {}, n = (SEATS[room] || []).length, own = (x, i) => x in st && roles.indexOf(x) === i;  // the first of a role keeps its station
  if (k < 0) return k;
  if (own(roles[k], k)) return st[roles[k]];
  const taken = roles.filter(own).map(x => st[x]), free = [...Array(n).keys()].filter(i => !taken.includes(i)), j = roles.slice(0, k).filter((x, i) => !own(x, i)).length;
  return j < free.length ? free[j] : n + j - free.length;  // past the seats: placed along the room, apart
}
// To where the timetable has `p` in `block`: their place in it, or the rounds (a room they like, as before the timetable).
function routineGo(p, block, people, dark, rnd, state) {
  p.relief = undefined;
  if (block === 'handover' && state && !onWatchTonight(p, state) && p.at === 'post' && p.tx === null && !p.errand) {  // at a post tonight's watch keeps: wait to hand it over
    const w = people.find(q => q !== p && onWatchTonight(q, state) === p.room && !q.staged);
    if (w) { Object.assign(p, { block, relief: w.id, reliefT: 0 }); return; }
  }
  const spot = routineSpot(p, block, state), moved = !!p.block && p.block !== block && p.block !== 'activity' && p.block !== 'linger';  // the day moved on: each sets off in their own moment, not all at once (#924)
  Object.assign(p, { block, errand: false, at: spot.at, queue: undefined, leave: !moved ? 0 : spot.room === 'head' ? morningShare(p, state.morning, 5) * HEAD_STAGGER : personShare(p, 1) * 3 });  // to the head at their own moment that morning, in the wake block (#973)
  if (spot.rounds) { goTo(p, weighted(dark ? nightHaunts(p.role) : HAUNTS[p.role], rnd), rnd, people); return; }
  const holds = q => (s => s.at === 'post' && s.room === spot.room)(routineSpot(q, 'shift'));  // a post's places are numbered by who holds it in a shift, the same in every block
  const seated = state && { ...state, morning: undefined };  // a seat at the table is kept for anyone in the head first (#973)
  const r = roomAt(spot.room), mates = spot.at === 'table' || spot.at === 'bed' ? people.filter(q => routineSpot(q, block, seated).at === spot.at) : spot.at === 'post' ? people.filter(holds) : [];  // who shares the table or the post
  const w = state && state.watch, standing = state && (block === 'handover' || block === 'night') && ((w && p.id === w.stands) || onWatchTonight(p, state));
  if (spot.at === 'post' && standing && !mates.includes(p)) {  // a watch kept by someone who does not hold the post (#951, #1034): the relieved one's seat, else the pilot's if off, else any off
    const off = q => !onWatchTonight(q, state) && !(w && q.id === w.stands);
    let k = w && p.id === w.stands ? mates.findIndex(q => q.id === w.relieved) : -1;
    if (k < 0) k = mates.findIndex(q => off(q) && q.role === 'pilot');
    if (k < 0) k = mates.findIndex(off);
    if (k >= 0) mates[k] = p; else mates.push(p);
  }
  const tx = spot.at === 'head' ? headDoorX(0) : routineTarget(p, spot, r, spot.at === 'post' ? postSeat(spot.room, mates.map(q => q.role), mates.indexOf(p)) : mates.indexOf(p), mates.length, rnd), placed = ['table', 'post', 'bed', 'stove'].includes(spot.at);  // a seat, a cot or the stove is its own place
  Object.assign(p, { room: spot.room, tdk: r.deck });
  p.tx = placed ? tx : clearOf(p, tx, people);
}
// A shift's errand from the post: the chance at each wait, and the share of it for an errand on another deck, which takes the ladder (#972).
const ERRAND = { chance: 0.25, ladder: 0.5 };
// The rounds (#973): the rooms a role's errands go to, in place of the two nearest the post. The airlock is left idle: no errand goes there (#940).
const ROUNDS = { engineer: ['lifesupport', 'workshop'], gunner: ['workshop'] }, IDLE_ROOMS = ['airlock'];
// When a wait at a place runs out: in a shift someone at their post now and then goes on a short errand to a room near it, and from it back to the
// post; someone let go by a scene or done with an activity goes back to the timetable; the rounds go on; at the table, the stove or a bunk they stay.
function routineWait(p, block, dark, rnd, state, people = []) {
  if (p.block === 'activity' || p.block === 'linger' || p.errand) { p.block = undefined; p.errand = false; return; }  // the next frame takes them back
  if (p.aside) { p.wait = 5 + 7 * rnd(); return; }  // out of a scene's way until it closes (stageScene)
  if (p.at === 'head' && block === 'wake' && state) return headTurn(p, people, state.morning);  // in the head, or waiting for it (#973)
  const spot = routineSpot(p, block, state);
  if (spot.rounds) goTo(p, weighted(dark ? nightHaunts(p.role) : HAUNTS[p.role], rnd), rnd);
  else if (block === 'shift' && spot.at === 'post') {
    const u = rnd();
    if (u < ERRAND.chance) {
      const post = roomAt(spot.room), far = r => Math.abs(r.deck - post.deck) + Math.abs(r.mid - post.mid);
      const near = ROUNDS[p.role] ? ROUNDS[p.role].map(roomAt) : ROOMS.filter(r => r.id !== spot.room && !IDLE_ROOMS.includes(r.id)).sort((a, b) => far(a) - far(b)).slice(0, 2);  // the rounds, else a short errand: one of the two rooms nearest the post, by decks and across, so a deck of one room finds them on the decks either side
      const to = near.length && near[Math.floor(rnd() * near.length)];
      if (to && (to.deck === post.deck || u < ERRAND.chance * ERRAND.ladder)) { goTo(p, to.id, rnd); p.errand = true; p.at = undefined; }  // one up or down the ladder half as often: it keeps them from the post a while (#972)
    }
  }
  p.wait = 5 + 7 * rnd();
}

// The watch handed over at dusk: the one going off waits at the post until the watch-keeper is there, they face each other for 2 seconds, and then the
// one going off turns in. A watch-keeper who does not come (held in a scene, or no longer aboard) leaves them to turn in when the block ends.
function handOver(p, people, dt, block, rnd) {
  const w = people.find(q => q.id === p.relief);
  if (!w || block !== 'handover') { p.relief = undefined; return; }
  if (w.room !== p.room || w.tx !== null || w.dk !== w.tdk) return;
  p.face = Math.sign(w.x - p.x) || p.face; w.face = Math.sign(p.x - w.x) || w.face;
  if ((p.reliefT += dt) >= 2) { p.relief = undefined; p.at = undefined; Object.assign(p, { block, room: 'berths', tdk: roomAt('berths').deck }); p.tx = clearOf(p, routineTarget(p, { at: 'bunk' }, roomAt('berths'), 0, 1, rnd), people); }
}

function goTo(p, roomId, rnd = lifeRnd, people = (G.transit && G.transit.aboard) || []) {
  const r = roomAt(roomId);
  p.room = roomId;
  p.tdk = r.deck;
  p.tx = clearOf(p, r.x0 + r.w * (p.role === 'captain' ? 0.6 : 0.25 + 0.5 * rnd()), people);  // clear of anyone already there (#924)
}

function weighted(table, rnd = Math.random) {
  const entries = Object.entries(table), total = entries.reduce((s, [, w]) => s + w, 0);
  let r = rnd() * total;
  for (const [k, w] of entries) if ((r -= w) <= 0) return k;
  return entries[0][0];
}

// Hard burn at each end (on the couches), strapped in at a station either side of the flip (secure), weightless at the flip, free to move
// otherwise.
function phase() {
  const t = G.transit;
  return stageAt(t.days, 1 - t.left / t.total, t.hard);  // the stages in ship time (burnspeed.js, #992)
}

// A patient lying in the medbay bed: they stay on the cot through the hard burn and are strapped down on it at the flip, as sleepers are in
// their bunks (#976); someone still on the way to it, or stopped short of the medbay by the straps, is not lying down.
const inBed = p => { const m = roomAt('medbay'); return p.at === 'bed' && p.room === 'medbay' && p.tx === null && p.dk === p.tdk && !p.staged && p.dk === m.deck && p.x >= m.x0 && p.x <= m.x1; };
// What a person is doing, by name from POSTURES (js/figures.js), for the sprite to be drawn: where, which way, and which frame.
// A pose's frame: a walk's by the ground covered and a climb's by the rungs, so the feet do not slide; the rest by the clock. Each starts at a
// point of their own in the cycle (personShare), so two people in the same pose do not move as one.
const CLIMB_RUNG = (HULL.deck + HULL.plate) / 4;  // world units a climb's frame: four a deck's height, six a second at the climbing pace (climbRate)
function poseFrame(p, name, time) {
  const { frames, fps } = POSTURES[name], own = Math.floor(personShare(p, 7) * frames);
  if (name === 'walk' && p.walked !== undefined) return Math.floor(p.walked * 160 / CUT_K) % frames;
  if (name === 'climb') return (Math.floor((p.climbed || 0) / CLIMB_RUNG) + own) % frames;
  return fps ? (Math.floor(time * fps) + own) % frames : 0;
}
// How far through its cycle a walk or a climb is, for the motion layer (figures.js motionApply): by the ground covered or the rungs climbed, as
// poseFrame's frames are, so the feet do not slide. A phase the pose brings (the dock's people, dock.js dockAlong) is kept.
const motionPhase = (p, pose, time) => (pose.phase !== undefined ? pose : pose.name === 'walk' ? { ...pose, phase: p.walked !== undefined ? p.walked * 160 / CUT_K / 8 : time * POSTURES.walk.fps / 8 } : pose.name === 'climb' ? { ...pose, phase: (p.climbed || 0) / CLIMB_RUNG / 4 } : pose);
function posture(p, ph, time, asleep) {
  let name;
  if (p.role === 'cat') name = ph === 'float' ? 'cat-float' : ph !== 'move' ? 'cat-sleep' : p.tx !== null ? 'cat-walk' : 'cat-sit';
  else if (asleep || inBed(p)) name = 'bunk';  // asleep, or a patient in the medbay (on the cot in every phase, #976)
  else if ((ph === 'couch' || ph === 'move') && p.dk !== p.tdk && (Math.abs(p.x - LADDER) <= 0.003 * CUT_K || p.dk !== Math.round(p.dk))) name = 'climb';  // on the ladder in the well, or between decks, on the way to a couch too (#972)
  else if (ph === 'couch') name = (p.couch || 0) >= 0.6 ? 'couch' : Math.abs(p.x - p.seat) > 0.004 * CUT_K ? 'walk' : 'stand';  // on the couch once strapped in on it (#925, #990)
  else if (ph === 'secure') name = 'strap';
  else if (ph === 'float') name = p.role === 'engineer' ? 'tether' : 'strap';
  else if (p.tx !== null || p.dk !== p.tdk) name = 'walk';  // along a deck, to the well too
  else if (p.staged) name = p.staged === 'berths' || ((p.staged === 'galley' || (p.role === 'captain' && SEATED_STATIONS.includes(p.staged))) && onSeat(p)) ? 'sit' : 'stand';  // on a seat at the table, a bunk's edge; the captain at the station
  else if (!p.staged && !p.errand && ((p.block === 'shift' && ['post', 'aid', 'repair'].includes(p.at)) || p.at === 'stove')) name = p.at === 'post' && SEATED_STATIONS.includes(p.room) && onSeat(p) ? 'work-sit' : 'work';  // at work: seated at the bridge, the guns and the medbay's desk, where there is a seat (#1451)
  else name = p.at === 'alone' || (p.at !== 'stove' && onSeat(p)) ? 'sit' : 'stand';  // on a seat; someone alone sits on a bunk's edge; anyone else stands (#925)
  const chair = (name === 'sit' || name === 'work-sit') && p.room !== 'galley' && onSeat(p) ? SEAT_FACE[p.room] : 0;  // on a chair: side-on, the way the chair faces (rooms.js, #985)
  const view = name === 'climb' ? 'back' : chair ? 'side' : ph === 'move' && FIG_FACING.includes(name) && !name.startsWith('work') ? 'front' : 'side';  // on the ladder facing it; facing you to stand and sit; side-on to the work at work (#1451, rule 18); side-on on the move and in the burn (#978)
  const kind = name.startsWith('work') ? workOf(p) : null, work = kind && !!WORK[kind].sit === (name === 'work-sit') ? kind : null, faceWork = !work ? null : p.at === 'repair' ? Math.sign(roomAt(p.room).mid - p.x) || 1 : WORK_FACE[p.room] || null;  // the kind of work, if it is worked the way they are (seated or standing), and toward it (#1451)
  const seat = name === 'sit' && p.at === 'alone' && p.room === 'berths' && !p.staged ? { seat: BERTH_FRAME + 5 } : {};  // on the bottom bunk's edge, its mattress (rooms.js berthBunk) under the bench's height (figures.js figLowHip, #1023)
  return { name, view, x: p.x, deck: p.dk, face: chair || faceWork || p.face || 1, ...seat, ...(work ? { work } : {}), frame: poseFrame(p, name, time), ...(name === 'bunk' && (ph === 'secure' || ph === 'float' || (ph === 'couch' && asleep)) ? { strapped: true } : {}) };  // strapped into a bunk in the hard burn too, past the couches (#990)
}

// The scene open in a burn, acted out: when it opens (or the next one in a chain opens) those it stages walk to spots in its room, a little
// apart, each facing the group's middle (the one in the middle faces you); those not in it are let go, and when it closes everyone is, to go
// back to their routine after a few seconds. Only in the move phase: at the couches, the straps and the flip nobody gets up.
const SEATED_STATIONS = ['bridge', 'gunnery', 'medbay'];
function stageScene(people, ph, t, open) {
  if (open === t.stageOf) return;
  t.stageOf = open; t.stageSpan = null;
  for (const p of people) if (p.aside) Object.assign(p, { aside: false, block: 'linger', wait: 3 });  // out of the last scene's way: back to the timetable
  const stage = open && ph === 'move' ? sceneStage(open, people, scenePeople(open).map(c => c.id)) : null, ids = new Set(stage ? stage.ids : []);
  for (const p of people) if (p.staged && !ids.has(p.id)) { p.staged = undefined; p.faceTo = undefined; p.wait = 3; p.block = 'linger'; }  // a fixed linger: staging draws none of the game's dice
  if (!stage) return;
  const r = roomAt(stage.room), cast = stage.ids.map(id => people.find(q => q.id === id)).filter(Boolean), n = cast.length;
  const seats = SEATS[stage.room] || [], from = Math.floor((seats.length - n) / 2);  // the room's seats when there are enough, the middle ones (#925)
  const spots = n <= seats.length ? seats.slice(from, from + n).map(f => r.x0 + r.w * f) : cast.map((_, i) => Math.max(r.x0 + 0.01 * CUT_K, Math.min(r.x1 - 0.01 * CUT_K, r.mid + (i - (n - 1) / 2) * 0.03 * CUT_K))), mid = spots.reduce((a, b) => a + b, 0) / n;
  cast.forEach((p, i) => { Object.assign(p, { staged: stage.room, room: stage.room, tdk: r.deck, tx: spots[i], at: undefined, relief: undefined, errand: false }); p.faceTo = Math.sign(mid - spots[i]) || Math.sign(spots[0] - spots[i]) || 1; });
  t.stageSpan = { room: stage.room, deck: r.deck, lo: spots[0] - 0.03 * CUT_K, hi: spots[n - 1] + 0.03 * CUT_K, sent: {} };  // where they gather: kept clear (stepAside)
}

// Anyone standing or heading where a scene's people gather, who is not in it, leaves for their next-favourite room, to a spot a little apart from
// the others sent there (no draw of the game's dice): a word with the captain or a hard letter is given the room. Someone asleep there sleeps on, and the wounded stay in bed.
function stepAside(p, span) {
  if (!span || p.staged || isAsleep(p) || p.at === 'bed' || p.room !== span.room || p.tdk !== span.deck) return;
  const at = p.tx !== null ? p.tx : p.x;  // where they are, or where they are going in that room
  if (at <= span.lo || at >= span.hi) return;
  const alt = Object.entries(HAUNTS[p.role] || HAUNTS.passenger).filter(([id]) => id !== span.room).sort((a, b) => b[1] - a[1])[0][0], r = roomAt(alt), k = (span.sent[alt] = (span.sent[alt] || 0) + 1) - 1;
  Object.assign(p, { room: alt, tdk: r.deck, tx: Math.min(r.x1 - 0.01 * CUT_K, r.x0 + r.w * 0.3 + 0.02 * CUT_K * k), aside: true, at: undefined, errand: false });
}

// Up or down the ladder: decks a second at deck dk going dir (+1 toward the drive), a deck and its plate in two thirds of a second, so the
// climb through the tube in the water tank (the plant deck's floor to the drive deck's) takes as long as its height (#972).
function climbRate(lay, dk, dir) {
  const lo = Math.max(0, Math.min(lay.decks.length - 2, dir > 0 ? Math.floor(dk) : Math.ceil(dk) - 1));
  return 1.5 * (HULL.deck + HULL.plate) / (deckFloor(lay, lo + 1) - deckFloor(lay, lo));
}
// A frame's climb from dk toward the deck tdk.
const climbStep = (dk, tdk, dt) => { const v = dt * climbRate(LAYOUTS.freighter, dk, Math.sign(tdk - dk)); return dk + Math.max(-v, Math.min(v, tdk - dk)); };
// Someone's climb this frame, from dk to their deck tdk, with how far they have gone on the ladder kept (p.climbed, world units), so the hands
// and feet keep time with the rungs, as a walk's stride does with the deck (posture).
function climbOn(p, dt) {
  const was = p.dk; p.dk = climbStep(p.dk, p.tdk, dt);
  p.climbed = (p.climbed || 0) + Math.abs(towerDeckY(LAYOUTS.freighter, p.dk) - towerDeckY(LAYOUTS.freighter, was));
}

function lifeTick(dt) {
  if (G.mode !== 'transit' || !G.transit) return;
  const people = shipPeople(), ph = phase(), dark = isDark();
  if (dark !== !!G.transit.dark) {  // dusk or dawn
    G.transit.dark = dark;
    comm(`[Ship] ${lineWords('lines:ship-lights', dark ? 'dusk' : 'dawn', LIFE_NOTES[dark ? 'dusk' : 'dawn'])}`);
    const h = hired();
    if (!dark && h && h.letter && G.state.day > h.letter.day) { comm(homeReply(G.state)); delete h.letter; }  // the reply to a message home, on a later burn (#1073)
    const ns = nightState();
    for (const p of people) if (!onWatchTonight(p, ns)) p.wait = Math.min(p.wait, lifeRand(0.2, 3));
  }
  const today = shipDay(G.transit.elapsed);
  if (today.block === 'handover' && G.transit.billSaid !== today.day) {  // the watch bill, said once as the handover begins (#1034)
    G.transit.billSaid = today.day;
    const line = billLine(billOn(0), billNames(people));
    if (line) comm(`[Ship] ${line}`);
  }
  stageScene(people, ph, G.transit, (G.dialog && G.dialog.event) || null);
  const t = G.transit, now = shipDay(t.elapsed).block, prev = t.lifeBlock, prevPh = t.lifePh;  // downtime's offers, once a slot at a change of the ship's day
  t.lifeBlock = now; t.lifePh = ph;
  const free = !isDark() && ph === 'move' && !t.event && !G.dialog && G.speed !== RUN_AHEAD;  // an offer is let go while running ahead (burnspeed.js, #1186)
  if (t.offers && t.offers.some(o => o.slot)) t.offers = t.offers.filter(o => !o.slot || (o.slot === lifeSlotOf(t) && lifeFree(t)));  // a slot spent, or gone: the rest of its activities lapse (#1185)
  if (prev !== undefined && downtimeDue(t, now, prev, ph, prevPh) && free) downtimeOffers(t);  // a burn just loaded (no block seen yet) waits for a real change
  { const now = { burn: t.elapsed || 0, real: G.time }, last = t.offerClock || now; t.offerClock = now;  // the offers on the ship age while shown (#1183)
    if (t.offers && t.offers.length) {
      if (ph === 'couch') for (const o of t.offers) o.shown = false;  // none shown or ageing on the couches: the hard burns run on by themselves, and what is drawn there waits for the cruise (#1195)
      else t.offers = offersTick(t.offers, people, Math.max(0, now.burn - last.burn), G.dialog ? 0 : Math.max(0, now.real - last.real));
    } }
  const was = [...(G.transit.marks || [])], block = shipDay(G.transit.elapsed).block, state = shipState(G.state, G.transit, ship().armor, lifeRnd, { aid: (roleHolder('medic') || {}).id, you: handHurt() });
  mendHull(G.state, was, state.marks);  // a mark the armor came back over leaves its patch (#935)
  state.repairs = repairsFor(people, state); state.morning = G.state.day + shipDay(G.transit.elapsed).day;
  const key = JSON.stringify([state.marks, state.hurt, state.low, state.you, state.aid, state.repairs, state.watch]);
  if (key !== G.transit.stateKey) {  // the ship's state changed: whoever's place moved with it goes there
    G.transit.stateKey = key;
    for (const p of people) {
      if (p.staged || p.errand || p.block !== block) continue;
      const spot = routineSpot(p, block, state);
      if (spot.rounds ? p.at !== undefined : spot.at !== p.at || spot.room !== p.room) p.block = undefined;
    }
  }
  t.recline = SEATS.bridge.map((f, i) => reclineStep((t.recline || [])[i] || 0, ph === 'couch', dt, Settings.reduceMotion));  // the bridge's couches nobody lies on, eased flat in the hard burn and up after (#990)
  for (const p of people) {
    const atCouch = ph === 'couch' && Math.abs(p.x - p.seat) < 0.004 * CUT_K && Math.abs(p.dk - p.seatDk) < 0.05;  // at their couch in the hard burn, they strap in on it, and out after (#925, #990)
    p.couch = reclineStep(p.couch || 0, atCouch, dt, Settings.reduceMotion);
    if (ph === 'secure' || ph === 'float') {  // strap in where they are; someone on the ladder finishes onto a deck
      p.tx = null; p.tdk = Math.round(p.dk); p.block = undefined; p.relief = undefined;  // strapped in: under way again, the timetable sends them on
      if (Math.abs(p.tdk - p.dk) < 0.01) p.dk = p.tdk; else climbOn(p, dt);
      continue;
    }
    if (ph !== 'move' && inBed(p)) continue;  // a patient stays on the cot through the hard burn (#976)
    if (ph !== 'move') {  // to the couch: on its deck, eased onto it; from another deck, a walk like any other, by the ladder in the well (#972)
      p.block = undefined; p.relief = undefined;
      if (p.dk === p.seatDk) { const k = Math.min(1, dt * 2); p.x += (p.seat - p.x) * k; p.tx = null; p.tdk = p.seatDk; continue; }
      Object.assign(p, { tdk: p.seatDk, tx: p.seat, leave: 0, room: layoutRoomAt(LAYOUTS.freighter, p.seatDk, p.seat * LAYOUTS.freighter.width) || p.room });
    }
    if (ph === 'move') stepAside(p, G.transit.stageSpan);
    if (ph === 'move' && !p.staged && p.block !== block && p.block !== 'activity' && p.block !== 'linger' && !p.errand) routineGo(p, block, people, dark, lifeRnd, state);  // the timetable: a new block, or back to it
    if (p.relief && !p.staged) { handOver(p, people, dt, block, lifeRnd); continue; }
    if (p.leave > 0 && !p.staged && p.tx !== null) { p.leave -= dt; continue; }  // their own moment to set off (#924)
    p.go = Math.min(1, (p.go || 0) + dt * 4);  // easing into the stride over a quarter of a second
    const pace = p.staged ? 1 : 0.85 + 0.3 * personShare(p, 2);  // their own pace, a little either side of the ship's
    const step = (p.staged ? 0.09 : 0.06) * CUT_K * pace * p.go * (p.role === 'you' && state.you ? 2 / 3 : 1) * dt;  // to a scene a little faster; you, hurt, slower
    const before = p.x;
    // Where they are walking to on this deck (the ladder first, to change deck), and anyone walking the same way just in front of them, kept
    // a body's width behind and not walked through (#924); two who set off from the same spot are told apart by their own share.
    const dest = q => (q.dk !== q.tdk ? LADDER : q.tx), dir = Math.sign(dest(p) - p.x) || p.face;
    const front = q => { const d = q.x - p.x; return Math.abs(d) < 1e-4 ? personShare(q, 3) > personShare(p, 3) : Math.sign(d) === dir; };
    const ahead = people.filter(q => q !== p && q.role !== 'cat' && Math.abs(q.dk - p.dk) < 0.1 && q.tx !== null && Math.abs(dest(q) - q.x) > 0.002 * CUT_K && Math.sign(dest(q) - q.x) === dir && front(q) && Math.abs(q.x - p.x) < 0.02 * CUT_K);
    const room = ahead.length ? Math.max(0, Math.min(...ahead.map(q => Math.abs(q.x - p.x))) - 0.015 * CUT_K) : Infinity;
    if (p.dk !== p.tdk) {  // to the ladder, then up or down it
      if (Math.abs(LADDER - p.x) > 0.003 * CUT_K) { p.face = dir; const s2 = Math.min(step, room); p.x += Math.max(-s2, Math.min(s2, LADDER - p.x)); }
      else climbOn(p, dt);
    } else if (p.tx !== null) {
      p.face = dir;
      const ease = Math.min(1, 0.35 + Math.abs(p.tx - p.x) / (0.01 * CUT_K));  // and ease out of the stride at the end
      const s2 = Math.min(step * ease, room);
      p.x += Math.max(-s2, Math.min(s2, p.tx - p.x));
      if (Math.abs(p.tx - p.x) < 0.002 * CUT_K) {
        p.tx = null; p.go = 0;
        if (p.staged) { p.face = p.faceTo || p.face; continue; }  // in place for the scene, facing the others: no draw of the game's dice
        if (ph !== 'move') continue;  // at the couch: no wait, and nothing said
        if (p.at === 'head' && p.queue !== 'inside' && block === 'wake') { headTurn(p, people, state.morning); continue; }  // at the head's door: in, or wait, or go without; nothing said (#973)
        p.wait = p.errand ? lifeRand(1.5, 3) : p.at === 'head' ? lifeRand(2, 3) : lifeRand(5, 12);  // an errand is in and out, and so is the head
        if (p.role !== 'you' && lifeRnd() < 0.18 && !lifeHushed(lifeState())) {
          const line = lifeLine(p, people, lifeRnd);
          if (line) comm(`[Ship] ${line}`);
        }
      }
    } else if (!p.staged && (p.wait -= dt) <= 0) {
      routineWait(p, block, dark, lifeRnd, state, people);
    }
    p.walked = (p.walked || 0) + Math.abs(p.x - before);  // the ground covered, for the stride (posture)
  }
}

// Time-lapse under fast-forward: at 16x the crew keep the routine on the burn's clock, but a walk is not drawn. Each is drawn where they last
// rested (`p.lapse`, with what their posture reads there); one who goes somewhere else fades out of the old place and, once there, into the new, over
// LAPSE_FADE real seconds each way. A small move (easing onto a seat, a step aside) is followed. At 1x and 2x, in the flip's slow motion and under a scene
// they are drawn as they are. `dt` is real seconds.
const LAPSE_FADE = 0.35, LAPSE_NEAR = 0.02, LAPSE_FROM = 2;  // #1083: the fade each way; the fastest rate a walk is drawn at; under this share of the cutaway's width, a move is followed, not faded
const restOf = p => ({ x: p.x, dk: p.dk, at: p.at, room: p.room, block: p.block, staged: p.staged, errand: p.errand, face: p.face });
function lapseTick(people, lapse, dt) {
  const k = Settings.reduceMotion ? 1 : dt / LAPSE_FADE;
  for (const p of people) {
    if (!lapse) { p.lapse = null; continue; }
    const s = p.lapse || (p.lapse = { ...restOf(p), a: 1 }), rest = p.tx === null && p.dk === p.tdk;
    const far = Math.abs(p.x - s.x) > LAPSE_NEAR * CUT_K || Math.abs(p.dk - s.dk) > 0.05;
    if (far && s.a > 0) s.a = Math.max(0, s.a - k);  // gone from where they were
    else if (far) { if (rest) Object.assign(s, restOf(p)); }  // out of sight until they are somewhere, then there
    else { if (rest || Math.abs(p.x - s.x) > 0) Object.assign(s, rest ? restOf(p) : { x: p.x }); s.a = Math.min(1, s.a + k); }
  }
}
const lapseOn = () => { const t = G.transit; return !!t && !t.event && !G.dialog && burnRate(t, G.speed, burnSpeed()) > LAPSE_FROM; };  // the burn's clock running faster than a walk can be watched

// ---------- the cutaway ----------
// The drive plume down from the bell: its length as a share of the tower's height (growing with the burn's peak), the flicker in world units,
// and the halo and the cone's half-width as shares of the tower's width.
const PLUME = { base: 0.28, gain: 0.32, flicker: 14, halo: 0.2, cone: 0.08 };
// The drive bell under the drive deck (#972): its throat and mouth widths and its height, world units.
const TOWER_BELL = { throat: 70, mouth: 150, h: 70 };

// The world y of a fractional deck dk: a deck's floor, linear between two floors, so a climber in the tube through the tank is drawn inside it.
function towerDeckY(lay, dk) {
  const a = Math.floor(dk), b = Math.ceil(dk), ya = deckFloor(lay, a);
  return a === b ? ya : ya + (deckFloor(lay, b) - ya) * (dk - a);
}
// The tower's skin as a box in world units (its outer edges, HULL.skin thick round the rooms), the top of the nose's cap over the flight deck,
// and the tank's band between the plant deck's plate and the drive deck's ceiling.
function towerOutline(lay) {
  const sk = HULL.skin, top = -sk;
  return { x0: -sk, x1: lay.width + sk, top, bottom: towerHeight(lay) + HULL.plate + sk, noseTop: top - 60,
    tank: { top: deckFloor(lay, lay.tankAfter) + HULL.plate, bottom: deckFloor(lay, lay.tankAfter + 1) - HULL.deck } };
}
// A bulkhead at x from top to the floor F, with a hatch at the floor if it has one.
function cutBulkhead(ctx, x, top, F, hatch) {
  ctx.fillStyle = '#1a3048'; ctx.fillRect(x - 6, top, 12, F - top);
  if (hatch) { ctx.fillStyle = '#060d16'; ctx.fillRect(x - 4, F - 92, 8, 92); ctx.fillStyle = '#2a4664'; ctx.fillRect(x - 6, F - 96, 12, 4); ctx.fillStyle = '#c9a227'; ctx.fillRect(x - 4, F - 4, 4, 4); }
}
// ---------- the camera the player moves (#1182, docs/bible/burn.md, The camera) ----------
// Where the burn camera aims down the tower's run (camRun's terms, as camTarget): a scene's room while one has it (stageDeck, its deck), else
// the one it follows (view.follow, an id), else where the player left it (view.y), else where it is (held), and the hand's deck on a first look.
// `still`: reduced motion holds on a deck. Pure: the view, the cutaway's people and the layout come in.
function camAim(view, people, lay, stageDeck, held, still) {
  const deck = p => { const q = p.lapse || p; return still ? Math.round(q.dk) : q.dk; };
  if (stageDeck !== null && stageDeck !== undefined) return camTarget(lay, stageDeck);
  const f = view.follow && people.find(p => p.id === view.follow);
  if (f) return camTarget(lay, deck(f));
  if (view.y !== null && view.y !== undefined) return view.y;
  return held !== null && held !== undefined ? held : camTarget(lay, deck(people[0]));
}
const CAM_PAN = 2 * HULL.deck;  // world units a second the arrows pan
// The player pans: by dy world units from `from` (where the camera aims now), held inside the run; it follows nobody after.
function camPan(dy, from) {
  const v = G.camView, len = camRun(LAYOUTS.freighter).len, base = v.y !== null && v.y !== undefined && !v.follow ? v.y : from;
  v.follow = null; v.y = Math.max(0, Math.min(len, (base === null || base === undefined ? len / 2 : base) + dy));
}
// The camera follows someone (an id from the cutaway's people): a click on them, or H for the hand.
function camFollow(id) { G.camView.follow = id; G.camView.y = null; }

// The ladder well on a deck, x0 to x1 from top to the floor F (#1024): a shaft too narrow for a box, its back wall darker than a room's, a
// bulkhead each side with a hatch at the floor, and the cut under it.
function cutShaft(ctx, x0, x1, top, F) {
  ctx.fillStyle = '#060c14'; ctx.fillRect(x0, top, x1 - x0, F - top);
  ctx.fillStyle = '#0b1622'; for (const x of [x0 + 7, x1 - 9]) ctx.fillRect(x, top, 2, F - top);
  roomCut(ctx, x0, x1, F);
  for (const x of [x0, x1]) cutBulkhead(ctx, x, top, F, true);
}
// Each bay's shell (rooms.js roomShell) drawn once into an offscreen canvas at the zoom and the device's pixel ratio, then as one image every
// frame after (#1024): the burn view redraws every frame. A new zoom or pixel ratio starts the cache again; a new layout gives new bays.
const SHELLS = { scale: 0, bays: new Map() };
const ROOM_SPRITE_CACHE = new Map();  // the rooms' part sprites (rooms.js roomSprite, #1117), kept across frames
const DECK_SPRITES = new Map(), FIG_SPRITE_CACHE = new Map();  // the ladder shaft on each deck and the hull's seams as images (#1122); the people's figures (figures.js figKept)
function cachedShell(zoom) {
  const px = zoom * (window.devicePixelRatio || 1);
  if (SHELLS.scale !== px) { SHELLS.scale = px; SHELLS.bays.clear(); }
  return (ctx, bay, cold) => {  // keyed on the box and its cold (#1449): one box can be drawn at two colds
    const id = `${bay.x0},${bay.x1},${bay.top},${bay.floor},${cold}`;
    let c = SHELLS.bays.get(id);
    if (!c) {
      c = document.createElement('canvas'); c.width = Math.ceil((bay.x1 - bay.x0) * px); c.height = Math.ceil((bay.floor + HULL.plate - bay.top) * px);
      const g = c.getContext('2d', { alpha: false }); g.setTransform(px, 0, 0, px, -bay.x0 * px, -bay.top * px); roomShell(g, bay, undefined, undefined, cold);  // opaque: it covers its bay, and draws faster
      SHELLS.bays.set(id, c);
    }
    ctx.drawImage(c, bay.x0, bay.top, c.width / px, c.height / px);
  };
}
// The water tank in cutaway (#972): its ribs, the water up to her reaction mass (fuel, 0 to 1) lying toward the drive, and the tube
// through it for the ladder.
function towerTank(ctx, lay, tk, fuel, s) {
  const W = lay.width, h = tk.bottom - tk.top, lvl = tk.bottom - h * Math.max(0, Math.min(1, fuel)), wx = lay.well.x * W, tw = lay.well.w * W / 2;
  ctx.fillStyle = '#0a1622'; ctx.fillRect(0, tk.top, W, h);
  const water = ctx.createLinearGradient(0, lvl, 0, tk.bottom);
  water.addColorStop(0, 'rgba(70,140,190,0.55)'); water.addColorStop(1, 'rgba(30,70,120,0.75)');
  ctx.fillStyle = water; ctx.fillRect(0, lvl, W, tk.bottom - lvl);
  const ripple = s.still ? 0 : (1.5 * s.w.cruise + 5 * s.w.flip) * Math.sin(s.time * 1.3);
  ctx.strokeStyle = 'rgba(160,210,240,0.7)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(0, lvl); ctx.quadraticCurveTo(W / 2, lvl + ripple, W, lvl); ctx.stroke();
  ctx.fillStyle = '#16283a'; for (let x = 110; x < W; x += 110) if (Math.abs(x - wx) > tw + 10) ctx.fillRect(x - 3, tk.top, 6, h);  // the ribs
  ctx.fillStyle = '#060d16'; ctx.fillRect(wx - tw, tk.top, tw * 2, h);  // the tube
  ctx.fillStyle = '#2a4664'; ctx.fillRect(wx - tw - 4, tk.top, 4, h); ctx.fillRect(wx + tw, tk.top, 4, h);
  worldText(ctx, s.zoom, 'WATER', 16, tk.top + 30, 13, '#7f97b0');
}

// The cutaway in the screen box { x, y, w, h }: the tower in world units (x from 0 to the layout's width, y down from the flight deck's
// ceiling, the nose up), a camera close in on the hand, and the outline of the whole tower in the corner. The turn shows in the stars, the
// windows and the thrusters.
// Leaves G.cutRooms (the rooms in view, screen boxes clipped to the box), G.cutHits (the people in view), G.cutRack (the comms rack in view) and
// G.cutOutline for a tap (game.js).
// Offers' tags (#1183; the downtime scene's first, docs/superpowers/specs/2026-11-12-downtime-scene-design.md), in screen space: a place's on its room, in the top right
// corner opposite the room's name; a person's over their head, when they are drawn in view (`hits`). Returns the boxes drawn, with what each tags.
const TAG_COLOR = '#e8b84a';

// ---------- offers on the ship (#1183, docs/bible/burn.md, Offers on the ship) ----------
// An offer is something the hand could do or join, shown on the ship as a tag where it is happening and taken with a click; let go, it lapses
// and costs nothing. { key, label, who (the id of the one it is about) or room, at (where its words put them: a room id, or a function giving
// one), make (the scene it opens) }. The burn keeps them in order (t.offers); a burn is never saved (game.js save), so `make` is kept as it is.
const OFFER_LIFE = SHIP_DAY, OFFER_REAL = 20, OFFERS_SHOWN = 4;  // a ship's day of the burn and 20 real seconds, both; at most four at once
function offerOnShip(t, o) {
  if (!t) return null;
  t.offers = t.offers || [];
  if (o.key && t.offers.some(x => x.key === o.key)) return null;  // one of each at a time
  const e = { ...o, life: 0, real: 0, shown: false };
  t.offers.push(e);
  return e;
}
// Whether an offer can show: one about someone only while they are in the cutaway, and where its words put them if they say (as downtimeThere).
const offerThere = (o, people) => { if (!o.who) return true; const p = people.find(q => q.id === o.who); return !!p && (!o.at || p.room === (typeof o.at === 'function' ? o.at() : o.at)); };
// A step of the offers, dBurn burn seconds and dReal real seconds on: at most OFFERS_SHOWN are shown, in the order made, each only where it can
// show; one waiting for a place, or for its person, does not age. A shown one lapses once it has had OFFER_LIFE of the burn and OFFER_REAL real
// seconds both. Returns those left. Pure but for the offers' own fields.
function offersTick(offers, people, dBurn, dReal) {
  let n = 0;
  return (offers || []).filter(o => {
    o.shown = n < OFFERS_SHOWN && offerThere(o, people);
    if (!o.shown) return true;
    o.life += dBurn; o.real += dReal;
    if (o.life >= OFFER_LIFE && o.real >= OFFER_REAL) return false;
    n++;
    return true;
  });
}
// A click on an offer's tag takes it: it leaves the queue and its scene opens. A click on its marker at the cutaway's edge pans there: to follow
// the one it is about, or to its room.
function offerClick(box) {
  const t = G.transit, o = box.offer;
  if (!t || !o) return;
  if (box.mark) { if (o.who) camFollow(o.who); else { G.camView.follow = null; G.camView.y = camTarget(LAYOUTS.freighter, roomAt(o.room).deck); } return; }
  t.offers = (t.offers || []).filter(x => x !== o);
  if (o.take) return o.take();  // downtime's, which say what taking them does (#1185)
  const ev = o.make && o.make();
  if (ev) openEvent(ev);
}
// The markers for shown offers out of view (`out`: [{ offer, up }], up above the view), at the clear part's top or bottom edge: a small arrow and
// the label. Along the top from its middle rightward (the speed buttons hold the top right); along the bottom from its right edge leftward (the
// comms lines hold the bottom left). Returns their boxes.
function drawOfferMarks(out, clear) {
  const fs = 12, pad = 4, h = fs + pad * 2, boxes = [];
  let top = clear.x + clear.w / 2, bottom = clear.x + clear.w - 4;
  ctx.save(); ctx.font = `600 ${fs}px ${roomFont}`; ctx.textBaseline = 'middle';
  for (const m of out) {
    const w = ctx.measureText(m.offer.label).width + pad * 3 + 8, x = m.up ? Math.min(top, clear.x + clear.w - w - 4) : bottom - w, y = m.up ? clear.y + 4 : clear.y + clear.h - h - 4;
    if (x < clear.x + 4) continue;
    if (m.up) top = x + w + 4; else bottom = x - 4;
    ctx.fillStyle = 'rgba(6,13,22,0.85)'; ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = TAG_COLOR; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    ctx.fillStyle = TAG_COLOR; ctx.beginPath();  // the arrow, up or down
    const ax = x + pad + 4, ay = y + h / 2;
    if (m.up) { ctx.moveTo(ax - 4, ay + 2); ctx.lineTo(ax + 4, ay + 2); ctx.lineTo(ax, ay - 3); } else { ctx.moveTo(ax - 4, ay - 2); ctx.lineTo(ax + 4, ay - 2); ctx.lineTo(ax, ay + 3); }
    ctx.fill();
    ctx.fillText(m.offer.label, x + pad * 2 + 8, ay);
    boxes.push({ offer: m.offer, mark: true, x, y, w, h });
  }
  ctx.restore();
  return boxes;
}
function drawDowntimeTags(tags, rooms, hits, clear, c = ctx) {  // clear: the part of the ship box a scene's dialog leaves clear, which a person's tag keeps inside; c: the canvas drawn on (the port view draws on its own, #1192)
  const out = [], fs = 12, pad = 4, h = fs + pad * 2, step = h + 3;
  const meets = (x, y, w) => out.some(o => x < o.x + o.w && o.x < x + w && y < o.y + o.h && o.y < y + h);  // one drawn already: the next steps past it
  c.save(); c.font = `600 ${fs}px ${roomFont}`; c.textBaseline = 'middle';
  for (const g of tags) {
    const w = c.measureText(g.label).width + pad * 2;
    let x, y;
    if (g.room) {  // stepping down the room, while it fits
      const b = rooms.find(r => r.id === g.room); if (!b || b.w < w + 12) continue;
      x = b.x + b.w - w - 6; y = b.y + 6;
      for (let k = 0; k < 8 && meets(x, y, w); k++) y += step;
      if (y + h > b.y + b.h - 6 || meets(x, y, w)) continue;
    } else {  // stepping up over their head
      const p = hits.find(q => q.id === g.id); if (!p) continue;
      x = Math.max(clear.x + 4, Math.min(clear.x + clear.w - w - 4, p.head.x - w / 2)); y = p.head.y - h - 10;
      for (let k = 0; k < 8 && meets(x, y, w); k++) y -= step;
      if (y < clear.y + 4) {  // no room over them inside the clear part (#1087): at its top, stepping down past the others, never over the burn bar
        y = clear.y + 4;
        for (let k = 0; k < 8 && meets(x, y, w); k++) y += step;
        if (meets(x, y, w)) continue;
      }
    }
    c.fillStyle = 'rgba(6,13,22,0.85)'; c.fillRect(x, y, w, h);
    c.strokeStyle = TAG_COLOR; c.lineWidth = 1; c.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    c.fillStyle = TAG_COLOR; c.fillText(g.label, x + pad, y + h / 2);
    out.push({ ...g, x, y, w, h });
  }
  c.restore();
  return out;
}

// dock: the ship at the dock in place of a burn (dock.js drawDockView, #940): { t, people, focus, clock, sign, lock, seal, ... }: a stand-in for the
// burn's t, its people placed and posed, where the camera looks ({ x, dk }), its clock, the thrust sign's words and what the rooms show. No
// thrust: no plume, shake or thrusters, the cruise's light, and the camera on the beat's place instead of the hand.
function drawCutaway(box, clear = box, dock = null) {
  const t = dock ? dock.t : G.transit, st = G.state, people = dock ? dock.people : shipPeople(), ph = dock ? 'move' : phase(), still = Settings.reduceMotion, now = dock ? dock.clock : G.time, time = still ? 0 : now, clock = performance.now() / 1000;  // clock: the real one, for how people move (motionApply)
  const lay = LAYOUTS.freighter, W = lay.width, o = towerOutline(lay), ol = outlineLayout(box, lay), left = outlineLeft(box, ol), view = viewOf(box, lay, left), zoom = view.zoom, half = view.span / 2;
  const pr = Math.min(1, Math.max(0, 1 - t.left / t.total)), w = dock ? { burn: 0, cruise: 1, flip: 0 } : phaseWeights(pr, burnStages(t.days, t.hard));  // the stages in ship time (#992)
  // The tower stands across the middle of the part of the box a docked dialog leaves clear (all of it with none) right of the outline's
  // strip, and the camera pans up and down it after the hand's deck (camTarget): it steps in that part's own terms, its centre and its
  // height, down the run from the top of the nose's cap to the first of the plume (camRun), offset from the box's centre by offX and offY.
  // Where a docked dialog leaves the part narrower than the tower (its width and 40 each side, as viewOf fits it), the camera pans across
  // too, as camStep does down, to keep the hand and the scene's people in the part (#972); with none open it stays on the tower's middle.
  // Reduced motion snaps, and holds on a deck: one cut as the hand reaches the next, still on the ladder between. In time-lapse it follows the hand as drawn.
  const rx0 = Math.max(clear.x, box.x + left), offX = (box.x + box.w / 2 - (rx0 + clear.x + clear.w) / 2) / zoom, offY = (box.y + box.h / 2 - (clear.y + clear.h / 2)) / zoom, run = camRun(lay);
  const held = G.cam && !still ? G.cam.y - offY - run.top : null, hand = people[0].lapse || people[0], dt = G.cam ? Math.max(0, now - G.cam.t) : 0;
  const v = G.camView, stageDeck = !dock && G.dialog && t.stageSpan ? t.stageSpan.deck : null;
  if (!dock) {  // a scene has the camera while it is open, and gives it back where it was (#1182)
    if (stageDeck !== null && v.before === undefined) v.before = G.cam && G.cam.aim !== undefined ? G.cam.aim : held;  // the last frame's aim: `held` is already in the docked dialog's terms
    else if (stageDeck === null && v.before !== undefined) { if (!v.follow && v.before !== null) v.y = v.before; v.before = undefined; }
    const pan = (G.keys.reverse ? 1 : 0) - (G.keys.thrust ? 1 : 0);  // the arrows, held
    if (pan && !G.dialog && G.cam) camPan(pan * CAM_PAN * dt, (G.cam.aim !== undefined ? G.cam.aim : held));
  }
  const target = dock ? camTarget(lay, dock.focus.dk) : camAim(v, people, lay, stageDeck, held, still);  // at the dock the beat's place (#940)
  const free = !dock && stageDeck === null && !(v.follow && people.some(p => p.id === v.follow));  // a free camera goes where it is put, with no dead zone
  const aim = camStep(held, target, dt, clear.h / zoom, run.len, free ? 0 : undefined), camY = aim + run.top + offY;
  const followed = !dock && v.follow && people.find(p => p.id === v.follow);
  const seenX = dock ? [dock.focus.x] : people.filter((p, i) => (followed ? p === followed : i === 0) || p.staged).map(p => (p.lapse || p).x * W), focusX = (Math.min(...seenX) + Math.max(...seenX)) / 2;
  const xLo = dock ? -DOCK_OUT : -40;  // how far left of the tower the camera may pan: at the dock, over the gangway
  const partX = camStep(G.cam && G.cam.x !== undefined && !still ? G.cam.x - xLo : null, focusX - xLo, dt, (clear.x + clear.w - rx0) / zoom, W + 40 - xLo) + xLo, camX = partX + offX;
  G.cam = { x: partX, y: camY, t: now, aim, zoom, span: clear.h / zoom };  // aim: down the run, held inside it for a view `span` tall (camStep)
  const burning = !dock && !t.event && Math.abs(t.angle - (t.flipped ? Math.PI / 2 : -Math.PI / 2)) < 0.05;
  const spin = t.angle + Math.PI / 2;  // the ship's turn, 0 to pi
  const X = f => f * W, H = towerHeight(lay), deck = i => { const floor = deckFloor(lay, i); return { top: floor - HULL.deck, floor }; };
  const bcx = box.x + box.w / 2, bcy = box.y + box.h / 2, toScreen = (x, y) => ({ x: bcx + (x - camX) * zoom, y: bcy + (y - camY) * zoom });
  const speed = 0.05 + Math.sin(Math.PI * pr) * 0.6, shake = !still && !t.event && speed > 0.2 ? speed * 0.9 : 0;
  const seen = (a, b) => b >= camY - half && a <= camY + half;  // a span of world y in view

  if (!dock) radarOpened(clock);
  const alert = shipAlert(!dock && radarShowing() ? G.radar : null, dock ? null : G.hullHit, clock, still);  // the fight's alarm, the power's dim and a hit's shake (#1450)
  ctx.save();
  ctx.beginPath(); ctx.rect(box.x, box.y, box.w, box.h); ctx.clip();
  ctx.translate(bcx + Math.sin(G.time * 53) * 0.5 * shake + alert.shake.x * zoom, bcy + Math.sin(G.time * 71 + 1) * 0.8 * shake + alert.shake.y * zoom);  // a hit's shake on top (#1450)  // a shiver, not a random draw: the game's random is seeded in the tests
  ctx.scale(zoom, zoom); ctx.translate(-camX, -camY);

  // The drive plume down from the bell while the drive deck is in view, and the thrusters puffing at the nose and the drive while the ship turns.
  const mid = W / 2, mouth = o.bottom + TOWER_BELL.h;
  if (burning && w.flip < 1 && seen(deck(lay.decks.length - 1).top, mouth)) {  // it fades with the flip
    const pl = (H * (PLUME.base + PLUME.gain * Math.sin(Math.PI * pr)) + Math.sin(time * 23) * PLUME.flicker) * (1 - w.flip), hr = W * PLUME.halo, c = W * PLUME.cone;
    ctx.save(); ctx.globalAlpha = 1 - w.flip;
    const halo = ctx.createRadialGradient(mid, mouth, 0, mid, mouth, hr);
    halo.addColorStop(0, 'rgba(140,190,255,0.3)'); halo.addColorStop(1, 'rgba(60,90,255,0)');
    ctx.fillStyle = halo; ctx.fillRect(mid - hr, mouth - hr, hr * 2, hr * 2);
    const g = ctx.createLinearGradient(0, mouth, 0, mouth + pl);  // white-hot for the first 40 units, then blue fading out
    g.addColorStop(0, 'rgba(255,255,255,0.95)'); g.addColorStop(Math.min(0.5, 40 / pl), 'rgba(140,190,255,0.75)'); g.addColorStop(1, 'rgba(60,90,255,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(mid - c, mouth); ctx.quadraticCurveTo(mid - c * 0.4, mouth + pl * 0.25, mid, mouth + pl); ctx.quadraticCurveTo(mid + c * 0.4, mouth + pl * 0.25, mid + c, mouth); ctx.fill();
    ctx.restore();
  } else if (!burning && !t.event && !dock) {
    const on = Math.sin(time * 3) > 0, a = 0.5 + 0.5 * Math.abs(Math.sin(time * 9)), ny = o.top + 20, dy = o.bottom - 40;
    ctx.fillStyle = `rgba(230,240,255,${a})`;
    for (const [x, y] of on ? [[o.x1 + 14, ny], [o.x0 - 14, dy]] : [[o.x0 - 14, ny], [o.x1 + 14, dy]]) { ctx.beginPath(); ctx.ellipse(x, y, 14, 6, 0, 0, Math.PI * 2); ctx.fill(); }
  }
  ctx.fillStyle = '#16283a';
  ctx.beginPath(); ctx.moveTo(mid - TOWER_BELL.throat / 2, o.bottom); ctx.lineTo(mid + TOWER_BELL.throat / 2, o.bottom); ctx.lineTo(mid + TOWER_BELL.mouth / 2, mouth); ctx.lineTo(mid - TOWER_BELL.mouth / 2, mouth); ctx.fill();

  // The hull: the skin round the decks and the tank, the nose's cap over the flight deck, lit from above; everything inside is clipped to it.
  const shade = ctx.createLinearGradient(0, o.noseTop, 0, o.bottom);
  shade.addColorStop(0, '#132338'); shade.addColorStop(1, '#08111c');
  ctx.fillStyle = shade; ctx.strokeStyle = '#3d5f82'; ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(o.x0, o.bottom); ctx.lineTo(o.x0, o.top);
  ctx.quadraticCurveTo(o.x0, o.noseTop, o.x0 + 160, o.noseTop); ctx.lineTo(o.x1 - 160, o.noseTop); ctx.quadraticCurveTo(o.x1, o.noseTop, o.x1, o.top);
  ctx.lineTo(o.x1, o.bottom); ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = 'rgba(61,95,130,0.55)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(W, 0); ctx.stroke();  // the seam where the cap meets the flight deck

  // The rooms, the tank, the ladder well and its ladder full height (the tube through the tank), and the bulkheads beside the well.
  const cap = ship().cargo, nb = Math.min(12, ship().berths), owners = bunkOwners(people.filter(p => !p.visitor), nb), slots = new Map(), job = hired();  // a visitor has no bunk (dock.js)
  const bunked = p => p.role !== 'cat' && p.couchAt === null && p.station === null && ph === 'couch' && (p.couch || 0) >= 0.6;  // past the couches, strapped into a bunk in the hard burn (couchPlan, #990)
  bunkSlots(people, owners, dock ? () => false : isAsleep).forEach((k, p) => slots.set(p, k));  // nobody turns in at the dock  // whoever is turned in lies in their own bunk (#934), or a free one
  for (const p of people) if (bunked(p) && p.bunk !== null && p.bunk < nb) slots.set(p, p.bunk);  // the bunk they walked to (couchPlan; nobody sleeps in the hard burn)
  const lain = new Set(slots.values()), bunks = owners.map((p, k) => p && { slept: lain.has(k), ...bunkKit(p.role === 'you' ? { id: 'you', role: job ? POSTS[job.post].role : 'rating', culture: st.background } : { ...((p.id && st.people[p.id]) || p), role: p.role, id: p.id || p.name }) });
  const mood = crewSpirits(st, st.crew), night = nightStateOf(st, t, handHurt()), ask = typeof CAST === 'object' && CAST.cato ? CAST.cato.middleAsk() : [];
  bunks.forEach((b, k) => { if (b && owners[k].id && mood.low.includes(owners[k].id)) b.low = true; });  // a low person's own curtain drawn (#936)
  const s = { bunks, w, alert: { alarm: alert.alarm, dim: alert.dim }, spirits: mood.good, registry: SHIP_REGISTRY[st.shipId] || null, bill: billSheet(crewRoster(st), night.bill, night.watch, shipDay(t.elapsed).day, askedMiddle(st, ask)), time: now, zoom, spin, still, berths: ship().berths, well: { x0: (lay.well.x - lay.well.w / 2) * W, x1: (lay.well.x + lay.well.w / 2) * W }, shell: cachedShell(zoom), cargo: cap ? Math.min(cap, cargoUsed()) / cap : 0, goods: holdGoods(st.cargo, st.missions), pr, places: { to: placeColour(placeOf(t.to), st.route && st.route.dock), from: placeColour(placeOf(st.systemId), st.planet) }, torpedoes: Math.max(0, Math.min(TORP_MAX, G.state.torpedoes || 0)), screen: galleyScreenOn(shipDay(t.elapsed).block), fuel: G.state.fuel / ship().fuel || 0, burning, night: dock ? 0 : nightLevel(), asleep: slots.size, couched: people.filter(p => ph === 'couch' && typeof p.couchAt === 'number' && (p.couch || 0) >= 0.6).map(p => p.couchAt), recline: stationRecline(people, t.recline),
    damage: { marks: new Set(t.marks || []), severe: 1 - hullLeftOf(G.state.armor, ship().armor) > 2 / 3, patches: new Set(G.state.patches || []) }, age: Math.round(tripAge(t) * 64) / 64, patient: G.state.crew.some(id => (G.state.injured || {})[id]) || handHurt(), headIn: headTaken(people),
    ...(dock ? { lock: dock.lock, seal: dock.seal } : {}) };  // the marks lifeTick keeps (shipState); the trip's age in 64ths, so a room kept as an image is drawn again only when it shows (#1123)
  roomSprites = ROOM_SPRITE_CACHE;  // each prop part drawn once, then copied (#1117)
  try {
    for (const r of ROOMS) {
      const q = layoutBox(lay, r.id);
      if (!seen(q.top, q.floor + HULL.plate)) continue;
      drawRoom(ctx, r.id, q, s);  // with its cut, as the shaft is (#1024)
      if (alert.dust !== null) roomDust(ctx, q, alert.dust, hash(r.id));  // a hit's dust down from its ceiling (#1450)
    }
  } finally { roomSprites = null; }
  towerTank(ctx, lay, o.tank, s.fuel, s);
  const lx = X(LADDER), ww = lay.well.w * W / 2, last = lay.decks.length - 1;
  for (let i = 0; i <= last; i++) {
    const d = deck(i);
    if (seen(d.top, d.floor + HULL.plate)) {
      const bars = i === roomAt('bridge').deck, shaft = c => {
        cutShaft(c, lx - ww, lx + ww, d.top, d.floor);  // the shaft on every deck, between its rooms or its bays, and a hatch through each wall into it (#1024)
        if (bars) roomHatchBars(c, lx - ww, lx + ww, d.floor);  // the bridge's grab bars on its bulkheads, beside the ladder's opening
      };
      if (!worldSprite(ctx, DECK_SPRITES, `shaft|${lx}|${ww}|${d.top}|${d.floor}|${bars}`, [lx - ww - 10, d.top, lx + ww + 10, d.floor + HULL.plate], shaft)) shaft(ctx);  // kept as an image (#1122)
    }
    if (i < last) { ctx.fillStyle = '#060d16'; ctx.fillRect(lx - 14, d.floor, 28, HULL.plate); }  // the opening in the floor plate
  }
  ctx.strokeStyle = '#4a6a8a'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(lx - 8, deckFloor(lay, 0)); ctx.lineTo(lx - 8, deckFloor(lay, last)); ctx.moveTo(lx + 8, deckFloor(lay, 0)); ctx.lineTo(lx + 8, deckFloor(lay, last)); ctx.stroke();
  ctx.lineWidth = 1.5; ctx.beginPath();
  for (let y = deckFloor(lay, 0) + 8; y < deckFloor(lay, last); y += 14) { ctx.moveTo(lx - 8, y); ctx.lineTo(lx + 8, y); }
  ctx.stroke();
  ctx.font = `600 13px ${roomFont}`;
  for (const r of ROOMS) {  // each name at 13px on a dark plate, so it reads over the props behind it
    const name = r.name.toUpperCase(), { x: nx, y: ny } = roomNameAt(layoutBox(lay, r.id), zoom), fs = 13 / zoom, pad = 4 / zoom;
    ctx.fillStyle = 'rgba(6,13,22,0.8)'; ctx.fillRect(nx - pad, ny - fs, ctx.measureText(name).width / zoom + pad * 2, fs * 1.3);
    worldText(ctx, zoom, name, nx, ny, fs, '#7f97b0');
  }
  // The thrust sign over the galley's right end on the mess deck, scaled up where the camera is far enough out that its text would be under
  // 12px; kept whole inside the clear part's edges when a docked dialog covers the galley's end.
  const galley = layoutBox(lay, 'galley'), sk = Math.max(1, 1.05 / zoom), signHalf = 56 * sk + 4, toWorldX = sx => camX + (sx - bcx) / zoom, signX = Math.min(toWorldX(clear.x + clear.w) - signHalf, Math.max(toWorldX(rx0) + signHalf, galley.x1 - 6 - 56 * sk));
  ctx.save(); ctx.translate(signX, galley.top + 8); ctx.scale(sk, sk); drawThrustSign(ctx, 0, 0, dock ? 0 : burnState().g, w, time, zoom * sk, dock ? dock.sign : null); ctx.restore();

  // The people: each in their posture, sleepers on the bunks the berths drew; names on the deck plate under them where they fit.
  ctx.font = `600 12px ${roomFont}`;
  const berths = layoutBox(lay, 'berths'), labels = [], racked = [], dots = [], hits = [];
  const fl = burnStages(t.days, t.hard).float, floatW = burnRamp(pr, 0.5 - fl, 0.5 - fl / 3) - burnRamp(pr, 0.5 + fl / 3, 0.5 + fl);  // how far the float has built at the flip, 0 to 1 and back (#927), in ship time (#992)
  const youHurt = handHurt();
  const roomLit = new Map(), personLightIn = (dk, x) => {  // a person's light (figures.js personLight) from the lamps of the room they stand in, its light worked out once a frame
    const r = ROOMS.find(q => { const b = q.deck === dk && layoutBox(lay, q.id); return b && x >= b.x0 && x <= b.x1; }); if (!r) return null;
    if (!roomLit.has(r.id)) roomLit.set(r.id, roomLightOf(r.id, layoutBox(lay, r.id), s));
    return personLight(x, roomLit.get(r.id));
  };
  figSprites = FIG_SPRITE_CACHE;  // each figure in a pose seen before copied from an image (figures.js figKept)
  try {
    const press = !dock && ph === 'couch' ? couchPress(burnState().g) : 0;  // the hard burn's g on the couches (#1450)
    for (const p0 of people) {
      const asleep = slots.has(p0), lap = p0.lapse;
      if (lap && lap.a <= 0) continue;  // in time-lapse, between places
      const p = lap ? { ...p0, ...lap, tx: null, tdk: lap.dk } : p0;  // in time-lapse, as they were where they last rested
      ctx.globalAlpha = lap ? lap.a : 1;  // fading out of a place or into one (set back after the people)
      if (p.outside) continue;  // on the gangway, outside the hull (dock.js drawDockOutside)
      const want = motionPhase(p, p.pose ? { x: p.x, deck: p.dk, ...p.pose } : posture(p, ph, time, asleep), now), moved = motionApply(p.id || p.name, want, clock, personShare(p, 7), still), worked = moved.work ? workPose(moved, clock, personShare(p, 7), still) : moved, pose = worked.name === 'couch' && press ? { ...worked, press } : worked, bunk = asleep && berthBunk(berths, nb, slots.get(p0), s.well);
      const med = roomAt('medbay'), cot = pose.name === 'bunk' && !bunk && Math.round(p.dk) === med.deck && p.x >= med.x0 && p.x <= med.x1;  // a patient on the medbay's cot (rooms.js roomMedbay), not the floor
      const lift = pose.name === 'couch' ? p.lift || 0 : 0;  // on a couch, as high as its pad (#990)
      const x = bunk ? berthSleeper(bunk).x : X(p.x), y = bunk ? berthSleeper(bunk).y : towerDeckY(lay, p.dk) - (cot ? MED_COT : 0) - lift, dk = Math.round(p.dk);
      dots.push({ x: X(p.x), dk: p.dk, color: p.color || ROLE_COLORS[p.role] });
      if (!seen(y - 160, y + 60)) continue;  // out of view (a little margin, so no one pops in at the edge)
      const inView = seen(y - 60, y);
      if (pose.name === 'strap') roomJumpSeat(ctx, x, y, pose.face, w.flip);  // a jump seat folded down from the wall behind them (#927)
      const lit = p.role !== 'cat' && !bunk && ph !== 'float' && FIG_GROUNDED.includes(pose.name) && personLightIn(dk, x);  // the room's lamps on them (#1445)
      if (pose.work && p.at !== 'repair') workProp(ctx, pose.work, workAt(pose.work, x, y, want.face || pose.face), workBeat(pose.work, clock, personShare(p, 7), still), still ? 0 : clock);  // the post, changing with the work (#1451), on its own side while they turn to it (#1472); at a repair the mark is their fitting (#935)
      const tap = drawPerson(ctx, pose, x, y, { color: p.color || ROLE_COLORS[p.role], floating: ph === 'float' ? floatW : 0, ...(p.role === 'cat' ? {} : { ...portraitLook({ id: p.id, name: p.name }), mood: figureMood(st, p.id, youHurt) }), ...(p.look || {}), ...(lit ? { light: lit } : {}) });  // look: what a visitor wears and carries (dock.js)
      if ((p.room === 'bridge' || p.room === 'gunnery') && p.role !== 'cat' && pose.view === 'side' && /sit/.test(pose.name)) roomScreenGlow(ctx, tap.head, pose.face);  // seated at a post, the console's screen on the face (#932)
      if (pose.name === 'tether') {  // a line to a ring on the nearest room wall on their deck
        const walls = ROOMS.filter(r => r.deck === dk).flatMap(r => [X(r.x0), X(r.x1)]), bx = walls.reduce((a, b) => (Math.abs(b - x) < Math.abs(a - x) ? b : a)), rx = bx + Math.sign(x - bx) * 6, ry = deckFloor(lay, dk) - 60;
        ctx.strokeStyle = 'rgba(201,162,39,0.9)'; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.moveTo(tap.x, tap.y); ctx.quadraticCurveTo((tap.x + rx) / 2, Math.max(tap.y, ry) + 12 + Math.sin(time) * 6, rx, ry); ctx.stroke();
        ctx.beginPath(); ctx.arc(rx, ry, 3, 0, Math.PI * 2); ctx.stroke();
      }
      if (!inView) continue;
      if (p.id) hits.push({ ...toScreen(tap.x, tap.y), id: p.id, head: toScreen(tap.head.x, tap.head.y), foot: toScreen(tap.foot.x, tap.foot.y) });  // the body, head to foot, for a tap (game.js)
      if ((p.role !== 'passenger' || p.pid) && p.name) {
        const nw = ctx.measureText(p.name).width / zoom;
        if (pose.name === 'couch' && typeof p.couchAt === 'number') { racked.push({ name: p.name, x, w: nw, dk, y: y + lift, k: p.couchAt }); continue; }  // on a rack: named in a row under it, after (#990)
        if (!labels.some(b => b.dk === dk && Math.abs(b.x - x) < (b.w + nw) / 2 + 4 / zoom)) {
          labels.push({ x, w: nw, dk });
          worldText(ctx, zoom, p.name, x, (bunk ? berths.floor : y + lift) + 10, 12 / zoom, '#9fb4c9', 'center');
        }
      }
    }
  } finally { figSprites = null; }
  ctx.globalAlpha = 1;
  // those on a rack share its x (#990): their names in a row on the deck plate under it, the lowest couch's first, centred on the rack
  for (const x0 of [...new Set(racked.map(q => q.x))]) {
    const row = racked.filter(q => q.x === x0).sort((a, b) => a.k - b.k), gap = 8 / zoom;
    let at = x0 - (row.reduce((t, q) => t + q.w, 0) + gap * (row.length - 1)) / 2;
    for (const q of row) { labels.push({ x: at + q.w / 2, w: q.w, dk: q.dk }); worldText(ctx, zoom, q.name, at + q.w / 2, q.y + 10, 12 / zoom, '#9fb4c9', 'center'); at += q.w + gap; }
  }
  if (seen(galley.top, galley.floor)) roomMessTable(ctx, galley, s);  // the mess table in front of those sitting at it (#978)
  hullSeams(o, seen);  // plating, rivets and scars (hulldetail.js)
  hullName(ctx, o, zoom, hullPlate(st, cleanName(home().name)));  // her name and registry on the nose's cap (#936)
  ctx.restore();
  hullFittings(o, deck);  // mast, fins, turrets and the airlock's door
  if (dock) for (const q of drawDockOutside(ctx, o, lay, deck, dock, zoom)) if (seen(q.foot.y - 90, q.foot.y)) hits.push({ ...toScreen(q.x, q.y), id: q.id, head: toScreen(q.head.x, q.head.y), foot: toScreen(q.foot.x, q.foot.y) });  // the pad, the clamps and the gangway, and who is on it (#940)
  if (time % 1.6 < 0.2) {  // running lights, blinking
    ctx.fillStyle = '#ff5a5a'; ctx.fillRect(o.x0 - 4, o.top + 2, 4, 4);
    ctx.fillStyle = '#5aff8a'; ctx.fillRect(o.x1, o.top + 2, 4, 4);
  }
  ctx.restore();

  // What a tap can find: the rooms in view, the people in view, and the outline with everyone it shows; in the clear part, as the part
  // under a dialog belongs to the dialog.
  const cx0 = Math.max(box.x, clear.x), cy0 = Math.max(box.y, clear.y), cx1 = Math.min(box.x + box.w, clear.x + clear.w), cy1 = Math.min(box.y + box.h, clear.y + clear.h);
  G.cutRooms = ROOMS.map(r => {
    const q = layoutBox(lay, r.id), a = toScreen(q.x0, q.top), b = toScreen(q.x1, q.floor);
    const x0 = Math.max(cx0, a.x), y0 = Math.max(cy0, a.y), x1 = Math.min(cx1, b.x), y1 = Math.min(cy1, b.y);
    return { id: r.id, x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  }).filter(b => b.w > 0 && b.h > 0);
  G.cutHits = hits.filter(h => h.x >= cx0 && h.x <= cx1 && h.y >= cy0 && h.y <= cy1);
  // The offers on the ship, with no scene open (#1183): a tag where each is, or a marker at the edge for one out of view.
  const shown = !dock && !G.dialog && t.offers ? t.offers.filter(o => o.shown) : [], clearPart = { x: cx0, y: cy0, w: cx1 - cx0, h: cy1 - cy0 };
  const tags = shown.length ? drawDowntimeTags(shown.map(o => (o.who ? { label: o.label, id: o.who, offer: o } : { label: o.label, room: o.room, offer: o })), G.cutRooms, G.cutHits, clearPart) : [];
  const worldY = o => { const p = o.who && people.find(q => q.id === o.who), q = !o.who && layoutBox(lay, o.room); return p ? towerDeckY(lay, (p.lapse || p).dk) - HULL.deck / 2 : q ? (q.top + q.floor) / 2 : null; };
  const away = shown.filter(o => !tags.some(g => g.offer === o)).map(o => ({ offer: o, sy: worldY(o) === null ? null : toScreen(0, worldY(o)).y })).filter(m => m.sy !== null && (m.sy < cy0 || m.sy > cy1)).map(m => ({ offer: m.offer, up: m.sy < cy0 }));
  G.cutOffers = [...tags.map(g => ({ offer: g.offer, x: g.x, y: g.y, w: g.w, h: g.h })), ...(away.length ? drawOfferMarks(away, clearPart) : [])];
  const rack = commsRackBox(layoutBox(lay, 'bridge')), ra = toScreen(rack.x, rack.y), rb = toScreen(rack.x + rack.w, rack.y + rack.h);  // the comms rack, whole in the clear part or not at all
  G.cutRack = ra.x >= cx0 && rb.x <= cx1 && ra.y >= cy0 && rb.y <= cy1 ? { x: ra.x, y: ra.y, w: rb.x - ra.x, h: rb.y - ra.y } : null;
  const seenPart = { y: camY - offY, span: clear.h / zoom };  // the outline's frame is what is in view: the clear part, not what a dialog covers
  G.cutOutline = { ...ol, ids: people.filter(p => p.id).map(p => p.id), view: seenPart };
  drawOutline(ctx, G.cutOutline, dots, seenPart.y, seenPart.span, lay);
}

// Who has which bunk (#934): the ship's company in its standing order, the hand first, then the captain, the crew in the order they signed on
// (st.crew, as shipPeople keeps them) and the passengers, but not the cat. The k-th of them has bunk k of the n (berthBunk), and the bunks past
// them are spare. When someone leaves, those after them move up a bunk, and the next to sign on comes in after the crew. people: shipPeople's.
const BUNK_RANK = { you: 0, captain: 1, passenger: 3 };  // the crew 2
function bunkOwners(people, n) {
  const rank = p => (p.role in BUNK_RANK ? BUNK_RANK[p.role] : 2), company = people.filter(p => p.role !== 'cat').map((p, i) => [p, i]).sort((a, b) => rank(a[0]) - rank(b[0]) || a[1] - b[1]);
  return Array.from({ length: n }, (_, k) => (company[k] ? company[k][0] : null));
}

// Who lies in which bunk tonight (#934): a Map of each sleeper to a bunk. Each owner (bunkOwners) in their own; anyone asleep with no bunk of
// their own (a company larger than the bunks) in a free one, a spare bunk first and then one whose owner is up, so no one sleeps standing.
// asleep: whether a person is turned in (isAsleep).
function bunkSlots(people, owners, asleep) {
  const slots = new Map();
  owners.forEach((p, k) => { if (p && asleep(p)) slots.set(p, k); });
  const free = [...owners.keys()].filter(k => !owners[k]).concat([...owners.keys()].filter(k => owners[k] && !slots.has(owners[k])));
  for (const p of people) if (p.role !== 'cat' && !slots.has(p) && free.length && asleep(p)) slots.set(p, free.shift());
  return slots;
}

// ---------- downtime activities ----------
const lifeSay = (key, vars) => sceneSay('scene:shiplife', key, vars);  // the words of these are the lines of scene:shiplife (hiredscenes.js)
const ACTIVITIES = {
  meal: {
    get label() { return lifeSay('meal.label'); }, can: () => true, on: () => lifeSay('meal.on'), where: 'galley',
    run() {
      for (const p of shipPeople()) if (p.role !== 'you') toActivity(p, 'galley');
      toActivity(shipPeople()[0], 'galley');
      for (const id of G.state.crew) if (G.state.people[id]) likeAmbient(G.state.people[id], 1, lifeSay('meal.crew.memory'));
      for (const m of paxAboard()) if (m.pid) likeAmbient(G.state.people[m.pid], 1, lifeSay('meal.pax.memory'));
      return pick([lifeSay('meal.result.0'), lifeSay('meal.result.1')]);
    },
  },
  drills: {
    get label() { return lifeSay('drills.label'); }, can: () => !G.transit.drilled, on: () => lifeSay('drills.on'), where: 'bridge',
    run() {
      G.transit.drilled = true;
      for (const p of shipPeople()) toActivity(p, p.role === 'you' ? 'bridge' : p.role === 'captain' ? 'bridge' : lifePick(['hold', 'bridge', 'engine']));
      return lifeSay(tellingOn('drills.result', G.state.day));
    },
  },
  repair: {
    get label() { return lifeSay('repair.label'); }, can: () => G.state.armor < ship().armor, on: () => lifeSay('repair.on'), where: 'engine',
    run() {
      const max = ship().armor, amount = Math.round(hullPast(max) * (roleSkill('engineer') ? 0.4 : 0.2)), before = G.state.armor;
      G.state.armor = Math.min(max, before + amount);
      for (const p of shipPeople()) toActivity(p, p.role === 'passenger' ? 'galley' : p.role === 'captain' ? 'bridge' : lifePick(['engine', 'hold']));
      const day = G.state.day;  // the result and its tail are one version, taken by the day
      return `${lifeSay(tellingOn('repair.result', day), { before, after: G.state.armor, max })} ${roleHolder('engineer') && roleSkill('engineer') ? lifeSay(tellingOn('repair.skilled', day), { name: roleName('engineer') }) : lifeSay(tellingOn('repair.alone', day))}`;  // a crewmate engineer's hand on it; a hand at that post works alone
    },
  },
  visit: {
    get label() { return lifeSay('visit.label'); }, can: () => paxAboard().length > 0, on: () => lifeSay('visit.on'), where: () => (paxAboard().find(m => m.pid) || {}).pid, at: 'berths',
    run() {
      toActivity(shipPeople()[0], 'berths');
      for (const m of paxAboard()) if (m.pid) like(G.state.people[m.pid], 1, lifeSay('visit.memory'));
      return pick([lifeSay('visit.result.0'), lifeSay('visit.result.1')]);
    },
  },
};

// A downtime pick every couple of days of the leg: lifeSlotCount(days) of them, two on a short leg and five on a long one, spaced over the burn. The first is `before`, the last `after`
// (what the sitting chats and the owed watch spend, family.js), the ones between m1, m2 ... A slot opens when the burn reaches its share; with two the second opens at the flip.
const lifeSlotCount = days => Math.max(2, Math.min(5, Math.round(days / 2)));
const lifeSlotKeys = n => ['before', ...Array.from({ length: n - 2 }, (_, i) => `m${i + 1}`), 'after'];
// The slot the burn is in: the latest one open, so a slot not taken is gone when the next opens. Takes the transit, so it runs in plain Node.
function lifeSlotOf(t) {
  const n = t.slots || 2, p = Math.max(t.total ? 1 - t.left / t.total : 0, t.flipped ? 0.5 : 0);
  return lifeSlotKeys(n)[Math.min(n - 1, Math.floor(p * n))];
}
const lifeSlot = () => lifeSlotOf(G.transit);
// Whether the slot the burn is in is still to take, and taking it (`key` for one the sitting chats and the owed watch spend ahead: before, after).
const lifeFree = t => !(t.lifeUsed || {})[lifeSlotOf(t)];
const spendLife = (t, key = lifeSlotOf(t)) => { (t.lifeUsed = t.lifeUsed || {})[key] = true; };

// Downtime as offers (#1185, docs/bible/burn.md, Offers on the ship). A slot's activities are offered once a slot, at a change of the ship's day to
// one of these blocks, or as the crew come off the couches (phase `ph` back to 'move' from `prevPh`: after the flip, the only moment a one-day
// burn's second slot can have), while the slot is free and not yet offered (t.lifeOffered). The caller checks the lights and any open scene.
const DOWNTIME_BLOCKS = ['breakfast', 'shift', 'meal', 'supper'];
const downtimeDue = (t, block, prevBlock, ph, prevPh) => ((block !== prevBlock && DOWNTIME_BLOCKS.includes(block)) || (ph === 'move' && prevPh !== undefined && prevPh !== 'move'))
  && lifeFree(t) && !(t.lifeOffered || {})[lifeSlotOf(t)];
// Whether a choice's line matches the cutaway: an activity with `at` (the room its line puts the one it names in: a room id, or a function giving one)
// is offered only when that person is there. `people` are the cutaway's (a person's `room` is where they are, or where they are going). With no `at`,
// no person, or one not drawn, it is offered.
function downtimeThere(a, people) {
  if (!a.at || typeof a.where !== 'function') return true;
  const id = a.where(people), p = id && people.find(q => q.id === id);
  return !p || p.room === (typeof a.at === 'function' ? a.at() : a.at);
}
// Who Sit with someone names: of the candidates ([{ id, low, hurt }], in the picker's order) one having a hard time or hurt first, else by the day.
const sitPerson = (cands, day) => cands.find(c => c.low || c.hurt) || cands[day % cands.length] || null;
// Where each of the scene's choices is tagged: an activity's `where` is a room id (a tag on the room) or a function of the people aboard
// returning a person's id (a tag over them). With no where, or no one, no tag.
function onDeck(acts, people) {
  const out = [];
  for (const a of acts) {
    const label = activityLabel(a);
    if (typeof a.where === 'string') out.push({ label, room: a.where });
    else if (typeof a.where === 'function') { const id = a.where(people); if (id) out.push({ label, id, at: a.at }); }  // at: where its line puts them, which its offer keeps to (offerThere)
  }
  return out;
}

const activityLabel = a => (typeof a.label === 'function' ? a.label() : a.label);

// Downtime is a menu: one activity a slot of the burn. There are many to choose from, so it shows five at a
// time, mixed from the three kinds (the ship's own, a hand's, and what is on now) and turned on each time, so everything
// comes round. The same five stay while that slot of the burn is open.
const MENU_SHOWN = 5;
// Five of the lanes' entries, one from each lane in turn, each lane started at the turn's place in it, so everything comes round (the downtime menu's turn is its count, the day ashore's is the day: dayashore.js).
// Fewer than five are all shown. Takes the lanes and the turn, so it runs in plain Node.
function menuFive(lanes, turn) {
  const spun = lanes.map(l => (l.length ? l.slice(turn % l.length).concat(l.slice(0, turn % l.length)) : l)), out = [];
  for (let i = 0; out.length < MENU_SHOWN && spun.some(l => l.length > i); i++) for (const l of spun) if (l[i] && out.length < MENU_SHOWN) out.push(l[i]);
  return out;
}
// How the slot remembers what it showed: by label, but keeping the guns by a fixed key, since its label says the trim, which a fight in the slot can move (#1413).
const shownKey = a => (a === ACTIVITIES.guns ? 'guns' : activityLabel(a));
const baseActivities = () => Object.entries(ACTIVITIES).filter(([id, a]) => role().mayDowntime(id, a, hired() && hired().post)).map(([, a]) => a);  // role.js
function downtimeFive() {
  const t = G.transit, st = G.state, half = lifeSlot(), ok = a => !a.can || a.can();
  const lanes = [baseActivities().filter(ok), handDowntime().filter(ok), onNow().filter(ok)], every = lanes.flat();
  if (every.length <= MENU_SHOWN) return every;
  t.lifeShown = t.lifeShown || {};
  const kept = (t.lifeShown[half] || []).map(l => every.find(a => shownKey(a) === l)).filter(Boolean);
  if (kept.length) return kept;
  const turn = st.lifeTurn = (st.lifeTurn || 0) + 1;
  // A move the crew would show you (moves.js) is never left out of the five: the rotation could hide it for a chapter (#850); nor is keeping the guns while
  // they are out of true (guns.js), or the burn's choice between the guns, practice and the crew would come and go with the rotation.
  const due = lanes[0].filter(a => a === ACTIVITIES.teach || a === ACTIVITIES.guns);
  const out = due.length ? [...due, ...menuFive(lanes.map(l => l.filter(a => !due.includes(a))), turn)].slice(0, MENU_SHOWN) : menuFive(lanes, turn);
  t.lifeShown[half] = out.map(shownKey);
  return out;
}

// The downtime scene (docs/superpowers/specs/2026-11-12-downtime-scene-design.md), no longer opened as a menu: the slot's five, each a choice that
// downtimeOffers makes an offer of (#1185), with one line for each that can run. A choice spends the slot, logs it and sends the hand where it
// happens. `tags` are where each is happening; `able` how many can run. `all` lists every option instead of five (for tests and the editor).
function downtimeScene(all) {
  const t = G.transit, people = shipPeople(), block = shipDay(t.elapsed).block, cap = hired() && hired().captain, named = new Set();
  // A choice that would name a shipmate an earlier choice names is left out, so nobody is offered twice (the captain may be: advice and the figures).
  const once = a => { const g = onDeck([a], people)[0]; if (!g || !g.id || g.id === cap) return true; if (named.has(g.id)) return false; named.add(g.id); return true; };
  const every = [...baseActivities(), ...handDowntime(), ...onNow()], drawn = all ? every : downtimeFive();
  const due = drawn.find(a => a === ACTIVITIES.teach && a.can());  // a move the crew would show you keeps its place (#850): its teacher is named first
  if (due) once(due);
  const here = a => all || downtimeThere(a, people);  // a line about someone somewhere else is not offered (all: every option, for the tests and the editor)
  const five = drawn.filter(a => a === due || (a.can && !a.can()) || (here(a) && once(a)));
  for (let left = drawn.length - five.length, i = 0; !all && left > 0 && i < every.length; i++) {  // each one left out: the next that is where its line says and names nobody twice
    const a = every[i];
    if (!drawn.includes(a) && (!a.can || a.can()) && here(a) && once(a)) { five.push(a); left--; }
  }
  const able = five.filter(a => !a.can || a.can()), tags = onDeck(able, people);
  const placeOf = label => { const g = tags.find(x => x.label === label); return g && (g.room || (people.find(p => p.id === g.id) || {}).room); };
  const scene = {
    title: lifeSay(DOWNTIME_BLOCKS.includes(block) ? `title.${block}` : 'title'), personal: true,  // a hand's savings are their own, not the ship's purse
    text: able.map(a => (a.on ? a.on() : '')).filter(Boolean).join(' '),
    downtime: true, tags, able: able.length,
    choices: [
      ...five.map(a => (what => ({  // what: the label as drawn, handed to can and run, so a teaching does the move it named (moves.js)
        label: what, can: a.can && (() => a.can(what)),
        run() {
          spendLife(t);
          if (hired()) hired().did = { ...hired().did, downtime: true };  // the first run's steps (tutorial.js)
          const you = people.find(p => p.role === 'you'), room = placeOf(what);
          if (you && room) toActivity(you, room);
          const text = a.run(what);
          // Comms gets one line, what was done and what it taught. One that leads straight into a scene (Sit with someone) has nothing to say yet.
          const taught = text && (text.match(/\([^()]*\)$/) || [''])[0];
          if (text) comm(`[Ship] ${lifeSay('log', { what })}${taught ? ` ${taught}` : ''}`);
          return text;
        },
      }))(activityLabel(a))),
    ],
  };
  return scene;
}

// The slot's activities as offers on the ship (#1185): each that can run is its own tag, where the scene's choice is tagged, kept to the slot
// (lifeTick lets the rest go once one is taken or the slot ends). Taken, it runs as its choice did, its result page after. Returns how many.
function downtimeOffers(t) {
  const e = downtimeScene(), slot = lifeSlotOf(t);
  (t.lifeOffered = t.lifeOffered || {})[slot] = true;
  const take = c => () => { t.offers = (t.offers || []).filter(o => o.slot !== slot); openEvent({ ...e, choices: [c] }); UI.act('choose', 0); };
  return e.choices.filter(c => !c.can || c.can()).map(c => {
    const g = e.tags.find(x => x.label === c.label);
    return g && offerOnShip(t, { key: `down:${slot}:${c.label}`, slot, label: c.label, who: g.id, room: g.room, at: g.at, take: take(c) });
  }).filter(Boolean).length;
}

Mods.register({
  id: 'shiplife', name: 'Life aboard', builtin: true,
  init(M) {
    M.on('frame', dt => { lifeTick(lifeDt(dt)); if (G.mode === 'transit' && G.transit) lapseTick(shipPeople(), lapseOn(), dt); });  // at the burn's speed (burnspeed.js, #992); drawn in time-lapse above 1x
  },
});
