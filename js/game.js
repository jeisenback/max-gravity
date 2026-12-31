'use strict';

// Core game: state, flight physics, AI, combat, burns between locations, and rendering.

const HUD_W = 220;          // sidebar width from 1000px; narrower screens get a top strip
const BURN_DIST = 800;      // must be this far out from local traffic to start a long burn
const LAND_SPEED = 140;
const FUEL_PRICE = 20;      // credits per unit of reaction mass
const REPAIR_PRICE = 150;   // credits per armor point
const SHOT_SPEED = 750;
const SHOT_LIFE = 0.9;
const SHOT_DMG = 8;
const SAVE_KEY = 'maxGravity.save.v2';  // v1 was the pre-solar-system galaxy

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const G = {
  state: null,        // persistent, saved to localStorage
  player: null,       // flight physics for the player ship
  npcs: [], shots: [], particles: [], messages: [],
  offers: [],         // mission offers at the current planet
  bar: [],            // procedural crew looking for work at the current planet
  portHour: null,     // the port view's clock (portview.js, #1102): the local hour at a port drawn as a place, null elsewhere
  portMidnight: null, // the game day the port's clock last paused at midnight, so play turns the day on the next (portview.js, #1275)
  portPan: null,      // the port view's camera at a port too wide for it (portview.js, #1188): { at, to }, the layout x at the view's left, where it is and where it is going; null at a port that fits
  portWalkers: null,  // the port view's people where they are now, walking to where the hour puts them (portview.js portWalk, #1124); null puts them in place
  portRooms: null,    // where the port view drew its rooms, in the view's px, for a click on one to open its page (portview.js, #1132)
  portOffers: [],     // a landing's scenes waiting on the port view as offers (portview.js, #1192): { kind, ev, planet, label }, in the order made
  portLater: [],      // the people's offers that lapsed at a port, to come round again at a later landing there (portview.js portOffersBack, #1192)
  portOfferBoxes: null,  // where the port view drew the offers' tags, in the view's px, for a click on one (portview.js, #1192)
  revenge: null,      // someone who hates you has hired a gun, see people.js
  mode: 'landed',     // title | landed | flight | departing | transit | hail | map | dead
  dialog: null,       // open choice dialog (transit event or hail), see transit.js
  mapReturn: null, mapZoom: 0,
  keys: {},
  navPlanet: null,
  target: null,
  burnAngle: 0, departTimer: 0,
  transit: null,      // burn in progress, see transit.js
  transitStars: null,
  flash: 0, shake: 0, time: 0, spawnTimer: 0,
  stars: [], W: 0, H: 0, hudW: HUD_W, mapPos: null,
  // Everything else a script keeps on G, declared here so the list is in one place (tests/gfields.test.js fails on a G.name this literal lacks).
  paused: false,      // the menus are up and the game stands still, see menu.js
  nextEvent: null,    // the scene to open when the current one closes; set by a choice that leads on, read by chooseEvent and the dialog
  pendingScene: null, // a story scene that waits for the next landing or the end of a fight, see story.js
  storyFight: null,   // a story fight in progress and what to do when it ends, see story.js
  handled: false,     // a happening was taken by the comms officer, so the quiet-burn rumor is skipped, see happenings.js
  joinOffer: null,    // a passenger who may ask to join the crew at the next happening, see family.js
  viewPerson: null,   // whose sheet is open: a person id, or 'bar:<n>' for someone at the bar, see character.js
  retireAsk: false,   // the retire dialog is showing, see legacy.js
  shifts: null,       // opinion shifts gathered while a choice runs, shown with its result, see ui.js
  auto: null,         // the autopilot's move in progress ({ kind: 'out' | 'dock', say, ... }; `say` is the pilot's word with the arrival line), see autopilot.js
  duel: null,         // the console fight in progress, see duel.js
  torps: [],          // torpedoes in flight, see torpedoes.js
  bridgeOpen: null,   // which sheet of the burn view is open ('person', a station), see bridge.js
  speed: 1,           // the chosen speed, one of BURN_SPEEDS (0 is paused), of a burn and of a port view's clock (portview.js); each burn and each landing starts at 1, see burnspeed.js
  speedBefore: 1,     // the speed a pause will resume at, see burnspeed.js
  barState: null,     // the bar being visited ({ round, name, planet, ... }), see bar.js
  patrons: null,      // who is at the bar now, filled on arrival; null until a bar is opened, see bar.js
  tutThrust: 0,       // seconds of thrust the tutorial has seen, see tutorial.js
  cutHits: [], cutRooms: [], cutOffers: [],  // where the burn view drew the ship's rooms and what in them can be clicked, see transit.js and shiplife.js; cutOffers: the offers' tags and edge markers, each { offer, x, y, w, h, mark? } (#1183)
  cutRack: null,     // the comms rack's screen box where the burn view drew it whole, or null; a tap on it opens Comms (#919, shiplife.js)
  camView: { follow: null, y: null, before: undefined },  // the burn camera's aim (shiplife.js camAim, #1182): `follow` the id of the one it follows (null: free), `y` where the player left it down the tower's run, `before` that aim kept while a scene has the camera
  cam: null, cutOutline: null,  // the burn view's camera ({ x, y, t }: the world x it centres across the clear part, the world y it centres down the tower, and the G.time of its last step; with aim, zoom and span, what it aims at down the run, its scale and the view's height in world units, #1182; null snaps) and the outline of the tower for a tap ({ ...outlineLayout: its strip, scale and rooms; ids: who it shows; view: the world y and height its frame shows }), see camera.js
  burnBoxes: null,    // where each block of the burn view was drawn (bar, ship, tutorial, comms lines, a downtime scene's tags, dest, and a scene's dock with the part of the ship it leaves clear), for a tap, the dock and the tests, see transit.js
  hudStrip: null,     // where the HUD drew the hand's readouts (the strip, readouts.js), for the tests
  radar: null,        // the ship fight on the radar while its scene is open ({ s: the fight, orders: this cycle's, seen, cost, running, speed, why: the reasons it stopped, lastPause: the fight time it last stopped itself, zoom, feed: what has happened, hover, ring, shown, drawn, opened: the real time in seconds its page first showed, null before (radarOpened, #1467), for the alarm's rise (#1450), urge: the gunner's urge to run ({ cycle asked, odds, took: null until rolled at the cycle's end }) or null, standing: the order the captain took from it ('break') or null }), null otherwise, see radarui.js
  hullHit: null,      // the last enemy hit on our ship in a fight ({ at: real seconds, size: 0 to 1 }, rooms.js shipHitOf), kept past the fight's close so its shake plays (#1450)
  dock: null,         // the port inspection played out in the cutaway at the dock while its scene is open ({ page: 'open' | 'result', t: seconds on the page, clock: seconds since it opened, choice, beat, clamps, sealed }), null otherwise, see dock.js
};

// ---------- helpers ----------

const rand = (a, b) => a + Math.random() * (b - a);
const randInt = (a, b) => Math.floor(rand(a, b + 1));
const pick = arr => arr[Math.floor(Math.random() * arr.length)];
// A line from a pool the player meets often (the chatter, the news, the bar): one draw, as pick makes it, from the lines but those drawn last from this pool (up to three, and never the
// whole pool). The last lines are kept in the save (st.recentLines) so a reload does not forget them.
function pickFresh(lines, rnd = Math.random) {
  const recent = G.state ? (G.state.recentLines = G.state.recentLines || []) : [];
  const keep = Math.min(3, lines.length - 1), avoid = keep > 0 ? recent.filter(l => lines.includes(l)).slice(-keep) : [];  // not slice(-0), which is the whole list
  const left = avoid.length ? lines.filter(l => !avoid.includes(l)) : lines;
  const line = left[Math.floor(rnd() * left.length)];
  if (typeof line === 'string') { recent.push(line); if (recent.length > 30) recent.shift(); }
  return line;
}
const system = (id = G.state.systemId) => placeOf(id);  // a system, or a site (sites.js)
const ship = () => shipStats(G.state.shipId);  // the player's ship, outfits included
const statsOf = o => (o === G.player ? ship() : SHIPS[o.shipId]);
const currentPlanet = () => { const s = system(); return s && s.site ? s : s.planets.find(p => p.name === G.state.planet); };  // at a site, the site is its own port

// The one-line notes of flight and the dock are in the text layer ('scene:flight-notes', js/hiredscenes.js); this reads one.
const flySay = (key, vars) => sceneSay('scene:flight-notes', key, vars);
const noteSay = (key, vars) => sceneSay('scene:contact-notes', key, vars);  // what a contact or a regular at the bar says
const jobSay = (key, vars) => sceneSay('scene:job-titles', key, vars);  // the titles of the jobs offered are in the text layer too

function msg(text) {
  G.messages.push({ text, t: G.time });
  if (G.messages.length > 30) G.messages.shift();
  announce(text);
}

// Day 1 is 9 June 2214.
const START_DATE = Date.UTC(2214, 5, 9), MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function dateOf(day = G.state.day) {
  const d = new Date(START_DATE + (day - 1) * 864e5);
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

function cargoUsed() {
  let t = 0;
  for (const k in G.state.cargo) t += G.state.cargo[k];
  for (const m of G.state.missions) t += m.tons || 0;
  return t;
}
const cargoFree = () => ship().cargo - cargoUsed();

// ---------- persistence ----------

// The save's shape at the start: every top-level field a game has from the first day, with the value it starts with. newState() is
// this, and migrate() (menu.js) gives any field a loaded or imported save lacks, or holds as the wrong kind of thing, the same value, so
// a field added here reaches old saves too. Fields that belong to one feature (the memorial, the outpost, the hired chapter and so on) are
// not here: the module that owns one creates it on first use (`st.x = st.x || ...`), and every reader tolerates it being absent. Put a
// field here when most games have it from the start; leave it lazy when only a feature needs it. `version` is SAVE_VERSION: a save without
// one is from before the shields were retired (#1208), and migrate (menu.js retireShields) rewrites it once. A fresh object each call. `shipId` is the save's own ship, so a save without a full tank gets that ship's. A save
// without a `tutorial` has none (null); a new game starts it.
const SAVE_VERSION = 2;  // 2: shields retired (#1208)
function stateDefaults(shipId) {
  const ship = SHIPS[shipId] || SHIPS.shuttle;
  return {
    credits: 120000, day: 1, systemId: 'earth', planet: 'Earth', shipId: 'shuttle',
    fuel: ship.fuel, armor: ship.armor,
    cargo: {}, paid: {}, market: {}, rumors: [], missions: [], dest: null, nextId: 1,
    version: SAVE_VERSION, crew: [], flags: {}, people: {}, nextPid: 1, rep: {}, outfits: {},
    story: { stage: 0, next: STORY_START_DAY, log: [] }, tutorial: null, tips: null, carried: null,
    recentLines: [],  // the last lines drawn from the pools the player meets often (pickFresh)
  };
}
const newState = () => ({ ...stateDefaults(), tutorial: 0 });

// Saves go to the current slot (menu.js), and only while docked: a burn in progress
// can't be restored, so the last port is the save.
function save() {
  if (G.state && G.mode === 'landed') Saves.write(G.state);
}

function loadSave() {
  return Saves.read(Saves.current);
}

const INTRO = [
  'You have 120,000 credits, a patched-up Dust Skiff, and a solar system full of opportunity.',
  'Buy low, sell high. The Commodity Exchange shows the best market in range for each good.',
  'Tip: Earth sells Electronics cheap, and Mars, a short burn away, pays well for them. Mars sells Refined Metals cheap for the trip back.',
];

function newGame() {
  G.state = newState();
  Mods.emit('stateReady');
  save();
  resetWorld();
  landAt(currentPlanet(), INTRO);
}

function loadGame() {
  G.state = migrate(loadSave() || newState());  // older saves get the fields newer versions expect (menu.js)
  Mods.emit('stateReady');
  dropMissingModContent(G.state);
  resetWorld();
  if (finishedSave()) { G.mode = 'landed'; UI.openLanded(currentPlanet(), []); openEvent(chapterOverScene()); return; }  // chapter one is finished (hired.js, #882) and chapter two not yet begun: its end, with no landing played
  if (atSite(G.state)) return landAtSite(currentPlanet(), ['Save loaded. Welcome back.']);  // a save written on station (sites.js)
  landAt(currentPlanet(), ['Save loaded. Welcome back, captain.']);
}

// A save can name content from a mod that has since been removed. Fall back to
// built-in content rather than crash.
function dropMissingModContent(st) {
  if (!placeOf(st.systemId, st) || !currentPlanet()) Object.assign(st, { systemId: 'earth', planet: 'Earth' });
  if (st.dest && !placeOf(st.dest, st)) st.dest = null;
  if (!SHIPS[st.shipId]) st.shipId = 'shuttle';
  for (const id of Object.keys(st.outfits)) if (!OUTFITS[id]) delete st.outfits[id];
  for (const id of Object.keys(st.cargo)) if (!COMMODITIES.some(c => c.id === id)) delete st.cargo[id];
  st.missions = st.missions.filter(m => placeOf(m.destSystem || m.targetSystem || st.systemId, st));
}

function resetWorld() {
  G.player = null; G.npcs = []; G.shots = []; G.particles = []; G.target = null; G.navPlanet = null;
}

// ---------- ships ----------

// A hull's stats with the player's outfits applied. Outfits use up cargo space.
function shipStats(shipId) {
  const s = { ...SHIPS[shipId], dmgMult: 1, spoofer: false };
  for (const [id, count] of Object.entries(G.state.outfits)) {
    for (let i = 0; i < count; i++) {
      OUTFITS[id].mod(s);
      s.cargo -= OUTFITS[id].space;
    }
  }
  return s;
}

function makeShip(shipId, x, y, angle) {
  const s = SHIPS[shipId];
  return { shipId, x, y, vx: 0, vy: 0, angle, armor: s.armor, maxArmor: s.armor, cooldown: 0, thrusting: false };
}

function turnToward(o, desired, dt) {
  const diff = wrapAngle(desired - o.angle);
  o.angle += Math.sign(diff) * Math.min(Math.abs(diff), SHIPS[o.shipId].turn * dt);
  return Math.abs(diff);
}

function physics(o, dt) {
  const s = statsOf(o);
  if (o.thrusting) {
    o.vx += Math.cos(o.angle) * s.accel * dt;
    o.vy += Math.sin(o.angle) * s.accel * dt;
  }
  const sp = Math.hypot(o.vx, o.vy);
  if (sp > s.maxSpeed) { o.vx *= s.maxSpeed / sp; o.vy *= s.maxSpeed / sp; }
  o.x += o.vx * dt;
  o.y += o.vy * dt;
  o.cooldown -= dt;
}

// `hits` says who a shot can hit: 'npcs' for the player's shots, 'player' for ships
// attacking the player, 'pirates' for patrols fighting pirates.
function fire(o, hits = 'player') {
  if (o.cooldown > 0) return;
  const isPlayer = o === G.player;
  o.cooldown = isPlayer ? 0.22 : 0.35;
  const s = SHIPS[o.shipId], guns = isPlayer ? playerGuns() : s.guns;
  const dmg = isPlayer ? SHOT_DMG * ship().dmgMult : SHOT_DMG;
  for (let i = 0; i < guns; i++) {
    const a = o.angle + (i - (guns - 1) / 2) * 0.08;
    G.shots.push({
      x: o.x + Math.cos(a) * s.size, y: o.y + Math.sin(a) * s.size,
      vx: o.vx + Math.cos(a) * SHOT_SPEED, vy: o.vy + Math.sin(a) * SHOT_SPEED,
      life: SHOT_LIFE, fromPlayer: isPlayer, hits: isPlayer ? 'npcs' : hits, dmg,
      byPlayer: isPlayer || o.kind === 'escort',  // your escorts' kills count as yours
      team: isPlayer ? 'player' : hits === 'player' ? 'hostile' : 'ally',
    });
  }
  Mods.emit('fire', o);
  const m = s.size * 1.9;  // muzzle flash at the nose
  G.particles.push({ type: 'flash', x: o.x + Math.cos(o.angle) * m, y: o.y + Math.sin(o.angle) * m, vx: o.vx, vy: o.vy, life: 0.06, max: 0.06, size: 7 });
}

function burst(x, y, count, colors, speed) {
  for (let i = 0; i < count; i++) {
    const a = rand(0, Math.PI * 2), v = rand(0.2, 1) * speed, life = rand(0.3, 1.1);
    G.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life, max: life, color: pick(colors) });
  }
}

// A hit goes to the armour: there is no deflector field (docs/bible/technology.md; shields retired, #1208).
function damage(o, d, byPlayer = false) {
  o.armor -= d;
  Mods.emit('damage', o, byPlayer, d);
  burst(o.x, o.y, 6, ['#fc6', '#f80', '#fff'], 180);
  if (o === G.player && d > 0) shake(3);
  if (o.armor <= 0) destroy(o, byPlayer);
}

// Rewards, standing, and memory only follow kills the player made.
function destroy(o, byPlayer = false) {
  explode(o);
  Mods.emit('destroyed', o, byPlayer);
  if (G.player) shake(Math.max(0, 10 - dist(o, G.player) / 60));
  if (o === G.player) {
    o.dead = true;
    G.mode = 'dead';
    setTimeout(() => UI.showDead(), 1500);
    return;
  }
  o.dead = true;
  settleKill(o, byPlayer);
}

// What a dead ship is worth: bounty, standing, and the news of it. Also used by fights
// the gunner settles on the console (duel.js), where nothing is drawn exploding.
function settleKill(o, byPlayer) {
  const st = G.state;
  if (o.persona && o.persona.id) delete st.people[o.persona.id];  // a known captain, gone for good
  if (!byPlayer) {
    if (o.kind === 'pirate' || o.enemy) msg(flySay('kill', { name: o.name }));
    return;
  }
  if (o.story) {
    msg(flySay('kill.story', { name: o.name }));
    return;
  }
  if (o.bountyId) {
    const i = st.missions.findIndex(m => m.id === o.bountyId);
    if (i >= 0) {
      const m = st.missions[i];
      st.credits += m.pay;
      st.missions.splice(i, 1);
      Mods.emit('missionDone', m);
      msg(flySay('kill.bounty', { target: m.targetName, pay: fmt(m.pay) }));
      changeRep(m.issuer, 5);
      changeRep('Pirate', -3);
    }
  } else if (o.kind === 'pirate') {
    const b = randInt(2, 6) * 1000;
    st.credits += b;
    msg(flySay('kill.pirate', { pay: fmt(b) }));
    if (localGov() !== 'Pirate') changeRep(localGov(), 1);
    changeRep('Pirate', -2);
  } else if (o.kind === 'patrol') {
    msg(flySay('kill', { name: o.name }));
    changeRep(o.gov, -25);
  } else {
    msg(flySay('kill', { name: o.name }));
    changeRep(localGov(), -10);
  }
}

// ---------- NPCs ----------

function pickGoal(sys, exclude) {
  const opts = sys.planets.filter(p => p !== exclude);
  if (!opts.length || Math.random() < 0.25) {
    const a = rand(0, Math.PI * 2);
    return { x: Math.cos(a) * 2400, y: Math.sin(a) * 2400, r: 150 };
  }
  return pick(opts);
}

// `fresh` skips known captains, for one-off ships like bounty targets and hired guns.
function spawnNpc(kind, atPlanet, fresh = false) {
  const sys = system();
  let x, y, from = null;
  if (atPlanet) {
    from = pick(sys.planets);
    x = from.x; y = from.y;
  } else {
    const a = rand(0, Math.PI * 2);
    x = Math.cos(a) * 1800; y = Math.sin(a) * 1800;
  }
  const known = !fresh && pickKnownCaptain(kind);
  const shipId = known ? known.ship.shipId
    : kind === 'pirate' ? (Math.random() < Math.min(0.5, danger(G.state.systemId)) ? 'corsair' : 'raider')  // heavier pirates in rougher space
    : kind === 'patrol' ? 'cutter' : pick(['shuttle', 'courier', 'freighter']);
  const n = makeShip(shipId, x, y, rand(0, Math.PI * 2));
  n.kind = kind;
  if (known) {
    // A captain you have met before, who remembers you.
    n.persona = known;
    n.name = known.ship.name;
    n.hostile = kind === 'pirate' ? known.opinion < OPINION.TRUSTED : known.opinion <= OPINION.BITTER;
    if (Math.abs(known.opinion) >= OPINION.NOTABLE) msg(`Sensors: the ${n.name} (Capt. ${known.first} ${known.last}, ${opinionWord(known.opinion)}) is in local space.`);
  } else {
    // Wren's ghost transponder, or trust among pirates, can keep a pirate off your back.
    n.hostile = kind === 'pirate' && !(G.state.flags.ghost && Math.random() < 0.5)
      && !(repOf('Pirate') >= 15 && Math.random() < 0.6);
    n.name = kind === 'patrol' ? `${PATROL_NAMES[sys.gov]} "${shipName(false)}"`
      : `${kind === 'pirate' ? 'Pirate ' : ''}"${shipName(kind === 'pirate')}"`;
    n.persona = makePerson(cultureOf(G.state.systemId));  // the captain, for hails
  }
  n.captain = `${n.persona.first} ${n.persona.last}`;
  if (kind === 'patrol') {
    n.gov = sys.gov;
  }
  n.goal = pickGoal(sys, from);
  if (!atPlanet) {
    n.angle = Math.atan2(n.goal.y - y, n.goal.x - x);
    n.vx = Math.cos(n.angle) * 150; n.vy = Math.sin(n.angle) * 150;
  }
  if (!known) boardVoyage(n);
  G.npcs.push(n);
  return n;
}

function populateSystem() {
  const sys = system();
  G.npcs = []; G.shots = []; G.target = null;
  const traders = randInt(1, 3);
  for (let i = 0; i < traders; i++) spawnNpc('trader', Math.random() < 0.5);
  if (PATROL_NAMES[sys.gov] && Math.random() < 0.7) spawnNpc('patrol', Math.random() < 0.5);
  Mods.emit('enterSystem', G.state.systemId);
  G.spawnTimer = 15;
}

// What a ship hunts besides the player: 'pirates', at the Ceres blockade 'enemy'
// (for the player's allies) and 'ally' (for the enemy fleet), in a war 'war:<gov>'
// (that government's patrols; see world.js), 'hostiles' for your escorts, and
// 'escorts' for ships hostile to you while escorts fly with you (see company.js).
const huntsFor = n => n.hunts || (n.enemy ? 'ally' : n.kind === 'patrol' && !n.blockade ? 'pirates'
  : n.hostile && G.npcs.some(o => o.kind === 'escort') ? 'escorts' : null);
function preyOf(hunts, o) {
  if (o.dead || o.disabled) return false;  // nobody finishes off a drifting ship you might board
  if (hunts === 'pirates') return o.kind === 'pirate' && o.hostile;
  if (hunts === 'enemy') return !!o.enemy;
  if (hunts === 'hostiles') return !!o.hostile && o.kind !== 'escort';
  if (hunts === 'escorts') return o.kind === 'escort';
  if (hunts.startsWith('war:')) return o.kind === 'patrol' && o.gov === hunts.slice(4);
  return hunts === 'ally' && o.kind === 'ally';
}

function updateNpc(n, dt) {
  if (n.disabled) {  // drifting, out of the fight (boarding.js)
    n.thrusting = false;
    n.vx *= 1 - 0.3 * dt; n.vy *= 1 - 0.3 * dt;
    n.x += n.vx * dt; n.y += n.vy * dt;
    return;
  }
  const p = G.player;
  const pd = p && !p.dead && G.mode === 'flight' ? dist(n, p) : Infinity;
  let tx, ty, attacking = false;

  // Who this ship is fighting: the nearer of the player (if hostile and close) and the
  // nearest ship it hunts (patrols hunt pirates; at Ceres, the two fleets hunt each other).
  let foe = n.hostile && pd < 1600 ? p : null;
  const hunts = huntsFor(n);
  if (hunts) {
    const prey = G.npcs.filter(o => preyOf(hunts, o) && dist(o, n) < 1500)
      .sort((a, b) => dist(a, n) - dist(b, n))[0];
    if (prey && (!foe || dist(prey, n) < pd)) foe = prey;
  }
  const fd = foe ? dist(n, foe) : Infinity;

  if (foe) {
    if (foe === p && n.kind === 'pirate' && pd < 1400) pirateDemand(n);
    if (foe === p && n.blockade && pd < 1400) blockadeWarning(n);
    else if (foe === p && n.kind === 'patrol' && pd < 1400) patrolWarning(n);
    if (foe === p && n.kind === 'agent' && pd < 1400) agentWarning(n);
    if (n.armor < n.maxArmor * 0.25 && !n.bountyId && n.kind !== 'patrol') {
      tx = n.x * 2 - foe.x; ty = n.y * 2 - foe.y;   // flee directly away
    } else {
      const lead = fd / SHOT_SPEED;
      tx = foe.x + (foe.vx - n.vx) * lead; ty = foe.y + (foe.vy - n.vy) * lead;
      attacking = true;
    }
  } else if (n.kind === 'escort') {
    // Hold formation off the player's flank; once there, match the player's velocity.
    if (!p || p.dead) return physics(n, dt);
    tx = p.x + n.slotX; ty = p.y + n.slotY;
    if (Math.hypot(n.x - tx, n.y - ty) < 90) {
      tx = n.x + p.vx; ty = n.y + p.vy;
      n.formed = Math.hypot(n.vx, n.vy) >= Math.hypot(p.vx, p.vy) - 5;
    } else n.formed = false;
  } else {
    tx = n.goal.x; ty = n.goal.y;
    if (Math.hypot(n.x - tx, n.y - ty) < n.goal.r) {
      if (n.kind === 'trader') { n.dead = true; return; }  // landed or left the system
      n.goal = pickGoal(system(), n.goal);
    }
  }

  // Agile escorts fight with discipline: closing too fast, they burn against their
  // relative velocity so they settle at gun range instead of jousting past the target.
  // Clumsy freighters do better making strafing passes, so they don't.
  let brake = false;
  if (n.kind === 'escort' && attacking && statsOf(n).turn >= 3.5) {
    const rvx = n.vx - foe.vx, rvy = n.vy - foe.vy;
    const closing = (rvx * (foe.x - n.x) + rvy * (foe.y - n.y)) / Math.max(1, fd);
    if (closing > Math.max(200, (fd - 280) * 0.6 + 60)) { tx = n.x - rvx; ty = n.y - rvy; brake = true; }
  }

  const off = turnToward(n, Math.atan2(ty - n.y, tx - n.x), dt);
  n.thrusting = brake ? off < 0.6 : off < 0.6 && (!attacking || fd > 250) && !(n.kind === 'escort' && !foe && n.formed);
  if (attacking && !brake && off < 0.2 && fd < 650) fire(n, foe === p ? 'player' : hunts);
  physics(n, dt);
  if (n.kind !== 'escort' && Math.hypot(n.x, n.y) > 4000) n.dead = true;
}

// ---------- player actions ----------

function nearestPlanet() {
  let best = null;
  system().planets.forEach((pl, index) => {
    const d = dist(pl, G.player);
    if (!best || d < best.d) best = { pl, index, d };
  });
  return best;
}

function tryLand() {
  const n = nearestPlanet();
  if (n.d > n.pl.r + 60) {
    G.navPlanet = n.index;
    msg(flySay('nav', { planet: n.pl.name }));
    return;
  }
  if (Math.hypot(G.player.vx, G.player.vy) > LAND_SPEED) {
    msg(flySay('fast'));
    return;
  }
  if (storyBlockadeGate(n.pl)) return;  // the blockade of Ceres, on the console
  if (!Mods.filter('canDock', repOf(localGov()) > -50, n.pl)) {
    msg(flySay('denied', { gov: localGov() === 'Pirate' ? 'pirates here' : localGov() }));
    return;
  }
  land(n.pl);
}

function land(planet) {
  const st = G.state;
  st.planet = planet.name;
  st.armor = Math.max(1, Math.round(G.player.armor));
  const before = G.messages.length;
  // deliveries
  st.missions = st.missions.filter(m => {
    if (m.type === 'bounty' || m.destSystem !== st.systemId || m.destPlanet !== planet.name) return true;
    if (m.type === 'favor') { Mods.emit('missionDone', m); return false; }  // a promise kept (family.js)
    changeRep(localGov(), m.contract ? 4 : 2);
    Mods.emit('missionDone', m);
    if (m.type === 'errand') {
      st.credits += m.pay;
      if (st.hired) st.hired.fund += m.cut || 0;
      // what the errand carries is kept with it; a save from before has only its title
      msg(flySay('errand', { what: m.what !== undefined ? m.what : m.title.replace(/^Errand: carry /, '').replace(/ to .*/, ''), pay: fmt(m.pay) }));
    } else if (m.type === 'delivery') {
      st.credits += m.pay;
      msg(flySay('delivery', { tons: m.tons, good: m.good, pay: fmt(m.pay) }));
    } else {
      if (m.pid) {
        const p = st.people[m.pid];
        p.location = planet.name;
        like(p, 1, sceneSay('scene:memories', 'landing.memory', { planet: planet.name }));
      }
      const fare = Math.max(0, m.pay + m.bonus);
      st.credits += fare;
      const trip = m.bonus ? flySay('pax.trip', { change: `${m.bonus > 0 ? '+' : '-'}${fmt(Math.abs(m.bonus))}` }) : '';
      msg(flySay(m.pax > 1 ? 'pax.many' : 'pax.one', { who: m.who[0].toUpperCase() + m.who.slice(1), fare: fare ? flySay('pax.fare', { fare: fmt(fare), trip }) : '' }));
    }
    return false;
  });
  expireMissions();
  const farewells = [];
  for (const c of crewMembers().filter(c => c.id && c.opinion <= OPINION.BITTER && !c.loyal)) {
    leaveCrew(c.id);
    c.location = planet.name;
    if (c.cast && CAST[c.cast].farewell) farewells.push(c);  // a scene, once they are in port
    else msg(flySay('walkoff', { name: fullName(c), planet: planet.name }));
  }
  landAt(planet, G.messages.slice(before).map(m => m.text));
  for (const c of farewells) queueScene(walkOffScene(c, planet));
}

function landAt(planet, notes) {
  Mods.emit('landing', planet);  // before the port is set up and before 'landed': the ship as it came in (inspection.js reads the hold before the run is sold)
  G.mode = 'landed';
  G.shots = [];
  G.flash = 0;
  G.offers = generateMissions(planet);
  G.bar = planet.services.includes('missions') || planet.services.includes('shipyard')
    ? Array.from({ length: randInt(1, 3) }, () => makeCrewCandidate(G.state.systemId)) : [];
  notes = notes.concat(meetContacts(planet));
  save();
  UI.openLanded(planet, notes);
  landingScenesOpen();
  try { Mods.emit('landed', planet); } finally { landingScenesPlay(); }  // the handlers offer their scenes; they play in rank order (#1096)
  Mods.emit('arrived', planet);  // after every handler: their notes are all in (comms.js)
}

function takeOff() {
  portOffersLapse();  // the port's offers go as the ship sails; a people scene's comes round at a later landing here (portview.js, #1192)
  sceneQueue = [];  // a port's scenes stay at the port: none can be waiting in play, as the dock's buttons wait for them, but a scripted takeoff can leave some (#1096)
  const pl = currentPlanet();
  const a = rand(0, Math.PI * 2);
  G.player = makeShip(G.state.shipId, pl.x + Math.cos(a) * pl.r * 0.5, pl.y + Math.sin(a) * pl.r * 0.5, a);
  const s = ship();
  Object.assign(G.player, { armor: G.state.armor, maxArmor: s.armor });
  G.mode = 'flight';
  G.navPlanet = null;
  populateSystem();
  Mods.emit('takeoff', pl);
  UI.hide();
}

function expireMissions() {
  const st = G.state;
  st.missions = st.missions.filter(m => {
    if (st.day <= m.deadline) return true;
    msg(flySay('lapsed', { title: m.title }));
    Mods.emit('missionFailed', m);
    if (m.pid) {
      like(st.people[m.pid], -3, sceneSay('scene:memories', 'lapsed.memory'));
      st.people[m.pid].location = st.planet;
    }
    return false;
  });
}

function cycleTarget() {
  if (!G.npcs.length) { G.target = null; return; }
  const sorted = [...G.npcs].sort((a, b) => dist(a, G.player) - dist(b, G.player));
  G.target = sorted[(sorted.indexOf(G.target) + 1) % sorted.length];
}

function tryBurn() {
  const st = G.state;
  if (!st.dest) return msg(flySay('burn.nodest'));
  const need = burnFuel(st.systemId, st.dest) + (isSite(st.dest) ? burnFuel(st.dest, st.systemId) : 0);  // there is no refuel at a site: the mass to come back too
  if (st.fuel < need) return msg(flySay('burn.fuel', { need }));
  if (Math.hypot(G.player.x, G.player.y) < BURN_DIST) return msg(flySay('burn.near'));
  const from = orbitPos(st.systemId), to = orbitPos(st.dest);
  G.burnAngle = Math.atan2(to.y - from.y, to.x - from.x);
  G.departTimer = 1.2;
  G.mode = 'departing';
  Mods.emit('burnStart', st.dest);
  msg(flySay('burn.go', { system: placeOf(st.dest).name }));
}

function updateDeparture(dt) {
  const p = G.player;
  const off = turnToward(p, G.burnAngle, dt);
  p.thrusting = off < 0.05;
  if (p.thrusting) {
    p.vx += Math.cos(p.angle) * 4000 * dt;
    p.vy += Math.sin(p.angle) * 4000 * dt;
    G.departTimer -= dt;
  }
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  if (G.departTimer <= 0) enterTransit();
}

// One line for an arrival: where and when, and the autopilot's word on how the pilot brings her in, if it is docking her (autopilot.js).
const arriveLine = () => [flySay('arrive', { system: system().name, gov: system().gov, date: dateOf() }), G.auto && G.auto.say].filter(Boolean).join(' ');

function arrive() {
  const st = G.state, p = G.player, s = ship(), a = G.burnAngle;
  st.systemId = G.transit.to;
  const days = transitDays(G.transit);
  for (let i = 0; i < days; i++) {
    st.day++;
    Mods.emit('newDay', st.day);
  }
  payCrew(days);
  st.rumors = st.rumors.filter(r => r.until >= st.day);
  if (isSite(G.transit.to)) return landAtSite(siteOf(st, G.transit.to));  // a site has no flight and no dock: the ship is on station (sites.js)
  G.transit = null;
  p.x = -Math.cos(a) * 1100; p.y = -Math.sin(a) * 1100;
  p.vx = Math.cos(a) * s.maxSpeed; p.vy = Math.sin(a) * s.maxSpeed;
  G.mode = 'flight';
  G.flash = 1;
  Mods.emit('arrive', st.systemId);
  G.navPlanet = null;
  msg(arriveLine());
  expireMissions();
  populateSystem();
}

// How many AU the map's radius spans at each zoom level: inner planets, the Belt,
// Jupiter, Saturn, everything.
const MAP_ZOOMS = [1.8, 3.6, 6, 11, 32];

function openMap() {
  G.mapReturn = G.mode;
  G.mode = 'map';
  // Start zoomed to fit where you are and where you are headed.
  const st = G.state, here = G.transit ? G.transit.to : st.systemId;
  const far = Math.max(placeOf(here).au, st.dest ? placeOf(st.dest).au : 0) * 1.1;
  G.mapZoom = MAP_ZOOMS.findIndex(z => z >= far);
  if (G.mapZoom < 0) G.mapZoom = MAP_ZOOMS.length - 1;
  UI.hide();
}

function zoomMap(step) {
  G.mapZoom = Math.max(0, Math.min(MAP_ZOOMS.length - 1, G.mapZoom + step));
}

function closeMap() {
  G.mode = G.mapReturn;
  if (G.mode === 'landed') UI.show();
}

// ---------- missions ----------

function generateMissions(planet) {
  if (!planet.services.includes('missions')) return [];
  const here = G.state.systemId, day = G.state.day, offers = [];
  const reachable = Object.keys(SYSTEMS).filter(id => inRange(here, id));
  const daysTo = id => (id === here ? 1 : baseDays(here, id));
  for (let i = 0; i < 4; i++) {
    const roll = Math.random();
    if (roll >= 0.45 && roll < 0.75) {
      const destSystem = pick(reachable), dest = pick(SYSTEMS[destSystem].planets);
      const days = daysTo(destSystem), deadline = day + Math.ceil(days * 1.5) + randInt(2, 6);
      if (dest === planet) continue;
      // Mostly procedural travelers, occasionally one of the handcrafted groups.
      const pid = pick(Object.keys(PASSENGERS)), P = PASSENGERS[pid];
      if (Math.random() < 0.2 && ![...offers, ...G.state.missions].some(m => m.passenger === pid)) {
        offers.push({
          type: 'passenger', passenger: pid, who: P.name, pax: P.pax, bonus: 0, destSystem, destPlanet: dest.name,
          title: jobSay('carry', { who: P.name, pax: P.pax, dest: dest.name }),
          pay: Math.round((15000 + days * 4000) * P.fare), deadline,
        });
      } else {
        offers.push(makePassengerOffer(here, destSystem, dest, days, deadline));
      }
    } else if (roll < 0.45) {
      const destSystem = pick(reachable);
      const dest = pick(SYSTEMS[destSystem].planets);
      if (dest === planet) continue;
      const days = daysTo(destSystem), tons = randInt(3, 15), good = pick(MISSION_GOODS);
      offers.push({
        type: 'delivery', good, tons, destSystem, destPlanet: dest.name,
        title: jobSay('deliver', { tons, good, dest: dest.name }),
        pay: 10000 + days * 3500 + tons * 1000,
        deadline: day + Math.ceil(days * 1.5) + randInt(2, 6),
      });
    } else {
      const options = reachable.filter(id => SYSTEMS[id].pirates > 0);
      const taken = [...offers, ...G.state.missions].map(m => m.targetName);
      const names = PIRATE_NAMES.filter(n => !taken.includes(n));
      if (!names.length || !options.length) continue;
      const targetSystem = pick(options), targetName = pick(names);
      offers.push({
        type: 'bounty', targetSystem, targetName, issuer: localGov(),
        title: jobSay('bounty', { target: targetName, system: SYSTEMS[targetSystem].name }),
        pay: randInt(8, 16) * 10000,
        deadline: day + daysTo(targetSystem) * 2 + 10,
      });
    }
  }
  // Captains the local government trusts are offered a better-paid contract.
  const gov = localGov(), job = offers.find(o => o.type === 'delivery');
  if (job && gov !== 'Pirate' && repOf(gov) >= 15) {
    Object.assign(job, { contract: true, pay: Math.round(job.pay * 1.6), title: jobSay('contract', { gov, job: job.title[0].toLowerCase() + job.title.slice(1) }) });
  }
  for (const o of offers) o.pay = Math.round(Mods.filter('missionPay', o.pay, o, planet));
  return offers;
}

// ---------- update loop ----------

function updatePlayer(dt) {
  const p = G.player, s = ship(), k = G.keys;
  if (k.left) p.angle -= s.turn * dt;
  if (k.right) p.angle += s.turn * dt;
  if (k.reverse && Math.hypot(p.vx, p.vy) > 5) turnToward(p, Math.atan2(-p.vy, -p.vx), dt);
  p.thrusting = !!k.thrust;
  if (k.fire) fire(p);
  physics(p, dt);
}

function updateShots(dt) {
  const p = G.player;
  for (const sh of G.shots) {
    sh.x += sh.vx * dt; sh.y += sh.vy * dt; sh.life -= dt;
    if (sh.hits === 'player') {
      if (p && !p.dead && dist(sh, p) < SHIPS[p.shipId].size + 2) {
        damage(p, sh.dmg);
        sh.life = 0;
      }
      continue;
    }
    for (const n of G.npcs) {
      if (n.dead || (sh.hits === 'npcs' ? n.kind === 'escort' : !preyOf(sh.hits, n)) || dist(sh, n) >= SHIPS[n.shipId].size + 2) continue;
      if (sh.hits === 'npcs') {
        n.hostile = true;
        if (!n.wasShot) {
          n.wasShot = true;
          feel(n, -2, 'You shot at my ship.');
          if (n.kind === 'patrol') changeRep(n.gov, -8);
          else if (n.kind === 'trader') changeRep(localGov(), -3);
        }
      }
      damage(n, sh.dmg, sh.byPlayer);
      sh.life = 0;
      break;
    }
  }
  G.shots = G.shots.filter(s => s.life > 0);
}

function update(dt) {
  G.time += dt;
  if (G.mode === 'flight') { if (G.auto) updateAutopilot(dt); else { updatePlayer(dt); captainCallsBurn(); } }
  else if (G.mode === 'departing') updateDeparture(dt);
  else if (G.mode === 'transit') return updateTransit(dt);

  for (const n of G.npcs) updateNpc(n, dt);
  updateShots(dt);
  for (const pt of G.particles) {
    pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.life -= dt;
    if (pt.spin) pt.rot += pt.spin * dt;
    if (pt.grow) pt.size += pt.grow * dt;
  }
  // Badly damaged ships trail smoke.
  for (const o of [...G.npcs, G.player]) {
    if (o && !o.dead && o.armor < o.maxArmor * 0.35 && Math.random() < dt * 14) {
      G.particles.push({ type: 'smoke', x: o.x + rand(-4, 4), y: o.y + rand(-4, 4), vx: o.vx * 0.3 + rand(-15, 15), vy: o.vy * 0.3 + rand(-15, 15), life: 1.2, max: 1.2, size: 3, grow: 10 });
    }
  }
  G.shake = Math.max(0, G.shake - dt * 25);
  G.particles = G.particles.filter(pt => pt.life > 0);
  G.npcs = G.npcs.filter(n => !n.dead);
  if (G.target && G.target.dead) G.target = null;
  if (G.flash > 0) G.flash -= dt * 2;

  if (G.mode === 'flight' && (G.spawnTimer -= dt) <= 0) {
    G.spawnTimer = rand(10, 20);
    if (G.npcs.length < 6) {
      if (PATROL_NAMES[localGov()] && Math.random() < 0.25) spawnNpc('patrol', Math.random() < 0.5);
      else if (Math.random() < 0.7) spawnNpc('trader', Math.random() < 0.5);
    }
  }
}

// ---------- rendering ----------

function initStars() {
  G.stars = [0.15, 0.4, 0.8].map((f, i) => ({
    f, size: i + 1, color: ['#445', '#889', '#dde'][i],
    pts: Array.from({ length: 70 }, () => ({ x: Math.random() * 1024, y: Math.random() * 1024 })),
  }));
}

function drawStars(cam, viewW, H, vel) {
  const T = 1024;
  for (const layer of G.stars) {
    ctx.strokeStyle = layer.color;
    ctx.lineWidth = layer.size;
    const offX = ((-cam.x * layer.f) % T + T) % T, offY = ((-cam.y * layer.f) % T + T) % T;
    const lx = -vel.x * 0.02 * layer.f, ly = -vel.y * 0.02 * layer.f;
    ctx.beginPath();
    for (const s of layer.pts) {
      const x0 = (s.x + offX) % T, y0 = (s.y + offY) % T;
      for (let x = x0; x < viewW; x += T) {
        for (let y = y0; y < H; y += T) {
          ctx.moveTo(x, y);
          ctx.lineTo(x + lx - 0.5, y + ly);
        }
      }
    }
    ctx.stroke();
  }
}

function npcColor(n) {
  if (n.kind === 'escort') return '#7fe0a0';
  if (n.disabled) return '#8a96a3';
  if (n.bountyId) return '#ff2d6f';
  if (n.hostile) return '#ff5f5f';
  return n.kind === 'patrol' ? '#7fb4ff' : '#e8d17a';
}

function drawBrackets(x, y, r, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  const c = r * 0.4;
  for (const [dx, dy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    ctx.beginPath();
    ctx.moveTo(x + dx * r, y + dy * (r - c));
    ctx.lineTo(x + dx * r, y + dy * r);
    ctx.lineTo(x + dx * (r - c), y + dy * r);
    ctx.stroke();
  }
}

function drawWorld(W, H) {
  const viewW = W - G.hudW, p = G.player;
  if (atSite(G.state)) return drawStars({ x: 0, y: 0 }, viewW, H, { x: 0, y: 0 });  // on station at a site there is no local space to draw; the rock is the vista (sites.js)
  const cam = p || currentPlanet();
  const toScreen = o => [o.x - cam.x + viewW / 2, o.y - cam.y + H / 2];

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, viewW, H);
  ctx.clip();
  if (G.shake) ctx.translate(rand(-G.shake, G.shake), rand(-G.shake, G.shake));

  drawStars(cam, viewW, H, p ? { x: p.vx, y: p.vy } : { x: 0, y: 0 });
  drawBackdrop(cam, viewW, H);

  system().planets.forEach((pl, i) => {
    const [x, y] = toScreen(pl);
    drawBody(pl, x, y);
    ctx.fillStyle = '#9ab';
    ctx.font = '12px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(pl.name, x, y + pl.r + 16);
    if (G.navPlanet === i) drawBrackets(x, y, pl.r + 10, '#5fd35f');
  });

  for (const n of G.npcs) drawShip(n, npcColor(n), toScreen);
  if (p && !p.dead) drawShip(p, '#9fe0ff', toScreen);

  for (const pt of G.particles) drawParticle(pt, ...toScreen(pt));
  for (const sh of G.shots) drawShot(sh, ...toScreen(sh));
  Mods.emit('drawWorld', toScreen);

  if (G.target) {
    const [x, y] = toScreen(G.target);
    drawBrackets(x, y, SHIPS[G.target.shipId].size + 8, npcColor(G.target));
  }

  // Arrow at the screen edge pointing toward an off-screen nav planet.
  if (p && G.navPlanet !== null) {
    const pl = system().planets[G.navPlanet];
    const [x, y] = toScreen(pl);
    if (x < 0 || x > viewW || y < 0 || y > H) {
      const a = Math.atan2(y - H / 2, x - viewW / 2);
      const ex = viewW / 2 + Math.cos(a) * (Math.min(viewW, H) / 2 - 30);
      const ey = H / 2 + Math.sin(a) * (Math.min(viewW, H) / 2 - 30);
      ctx.save();
      ctx.translate(ex, ey);
      ctx.rotate(a);
      ctx.fillStyle = '#5fd35f';
      ctx.beginPath();
      ctx.moveTo(10, 0); ctx.lineTo(-6, 7); ctx.lineTo(-6, -7);
      ctx.fill();
      ctx.restore();
    }
  }

  // Message log, bottom-left.
  ctx.font = '13px "IBM Plex Mono", monospace';
  ctx.textAlign = 'left';
  const bottom = H - 16;
  const lines = G.messages.filter(m => G.time - m.t < 10).slice(-6)
    .flatMap(m => wrapText(m.text, viewW - 28).map(l => ({ l, m }))).slice(-8);
  lines.forEach(({ l, m }, i) => {
    ctx.globalAlpha = Math.min(1, (10 - (G.time - m.t)) / 2);
    ctx.fillStyle = '#cfe3ff';
    ctx.fillText(l, 14, bottom - (lines.length - 1 - i) * 17);
  });
  ctx.globalAlpha = 1;

  if (G.flash > 0) {
    ctx.fillStyle = `rgba(255,255,255,${G.flash})`;
    ctx.fillRect(0, 0, viewW, H);
  }
  ctx.restore();
}

function drawBar(x, y, w, label, val, max, color) {
  hudLabel(label, x, y);
  ctx.font = '12px "IBM Plex Mono", monospace';
  ctx.fillStyle = '#d4e4f5';
  ctx.textAlign = 'right';
  ctx.fillText(`${Math.max(0, Math.round(val))}/${Math.round(max)}`, x + w, y);
  ctx.textAlign = 'left';
  gauge(x, y + 5, w, 7, val / max, color);
}

function drawRadar(rx, ry, R) {
  const p = G.player, scale = R / 2500, center = p || currentPlanet();
  ctx.fillStyle = '#02070c';
  ctx.strokeStyle = GOV_COLORS[system().gov] || '#23405f';
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(rx, ry, R, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  // Range rings and crosshair.
  ctx.strokeStyle = '#14263a';
  for (const f of [1 / 3, 2 / 3]) { ctx.beginPath(); ctx.arc(rx, ry, R * f, 0, Math.PI * 2); ctx.stroke(); }
  ctx.beginPath(); ctx.moveTo(rx - R, ry); ctx.lineTo(rx + R, ry); ctx.moveTo(rx, ry - R); ctx.lineTo(rx, ry + R); ctx.stroke();
  const blip = (o, color, sz, clamp) => {
    let dx = (o.x - center.x) * scale, dy = (o.y - center.y) * scale;
    const d = Math.hypot(dx, dy);
    if (d > R - 3) { if (!clamp) return; dx *= (R - 3) / d; dy *= (R - 3) / d; }
    ctx.fillStyle = color;
    ctx.fillRect(rx + dx - sz / 2, ry + dy - sz / 2, sz, sz);
  };
  for (const pl of system().planets) blip(pl, '#4a7a4a', R > 50 ? 6 : 4, true);
  for (const n of G.npcs) blip(n, npcColor(n), 3, false);
  if (p) blip(p, '#fff', 3, false);
}

// Phones: a compact strip across the top instead of the sidebar.
function drawHudCompact(W) {
  const p = G.player, st = G.state, s = ship(), sys = system(), inTransit = G.mode === 'transit';
  const h = 78, R = 32, rx = W - R - 12;
  ctx.fillStyle = 'rgba(8,16,24,0.88)';
  ctx.fillRect(0, 0, W, h);
  ctx.fillStyle = '#23405f';
  ctx.fillRect(0, h, W, 1);
  if (!inTransit) drawRadar(rx, h / 2, R);
  const x = 12, w = (inTransit ? W - 12 : rx - R - 14) - x;
  ctx.textAlign = 'left';
  ctx.font = `600 15px ${LABEL_FONT}`;
  ctx.fillStyle = inTransit ? '#7fb4ff' : GOV_COLORS[sys.gov];
  ctx.fillText(inTransit ? `To ${placeOf(G.transit.to).name}` : sys.name, x, 17);
  ctx.font = '11px "IBM Plex Mono", monospace';
  ctx.fillStyle = '#9ab';
  ctx.textAlign = 'right';
  ctx.fillText(`${dateOf(inTransit ? transitNow(G.transit) : st.day)}  ${fmt(st.credits)} cr`, x + w, 17);  // in a burn, the burn's today, as the burn bar prints it (#946)
  ctx.textAlign = 'left';
  const bars = [['ARM', p ? p.armor : st.armor, p ? p.maxArmor : s.armor, '#ff9a3c'], ['RM', st.fuel, s.fuel, '#5fd35f']];
  bars.forEach(([label, v, max, color], i) => {
    const y = 26 + i * 12;
    hudLabel(label, x, y + 7);
    gauge(x + 34, y, w - 34, 7, v / max, color);
  });
  ctx.font = '11px "IBM Plex Mono", monospace';
  ctx.fillStyle = '#cfe3ff';
  const from = G.transit ? G.transit.to : st.systemId;
  const burn = st.dest ? ` · Burn ${placeOf(st.dest).name} ${travelDays(from, st.dest)}d/${burnFuel(from, st.dest)}rm` : '';
  if (role().record) { ctx.fillText(wrapText(stripText(['Hull', 'Savings']), w)[0], x, 72); G.hudStrip = { x, y: 62, w, h: 14 }; }  // the hull and the savings are the bar and the figure above (readouts.js)
  else ctx.fillText(wrapText(`Cargo ${cargoUsed()}/${s.cargo}t${s.launcher ? ` · Torp ${st.torpedoes || 0}` : ''}${burn}`, w)[0], x, 72);
  if (G.target && p && !inTransit) {
    ctx.fillStyle = npcColor(G.target);
    ctx.fillText(wrapText(`Target: ${G.target.name}, ${Math.round(dist(G.target, p))} out`, W - 24)[0], x, h + 16);
  }
}

// A hired hand who is docked or on a burn does not fly or target anything: the radar, the Nav and Target blocks and the key
// legend stay for flight (a pilot-post hand takes the ship out by hand). The same while the crewed pilot flies her out (G.auto, autopilot.js, #692).
const hudCalm = () => role().record && (G.mode === 'landed' || G.mode === 'transit' || (G.mode === 'flight' && !!G.auto));

function drawHud(W, H) {
  if (!G.hudW) return drawHudCompact(W);
  const x0 = W - HUD_W, p = G.player, st = G.state, s = ship(), sys = system();
  const inTransit = G.mode === 'transit', calm = hudCalm();
  ctx.fillStyle = '#081018';
  ctx.fillRect(x0, 0, HUD_W, H);
  ctx.fillStyle = '#23405f';
  ctx.fillRect(x0, 0, 2, H);
  if (calm) { /* no radar: nothing to scan */ }
  else if (!inTransit) drawRadar(x0 + HUD_W / 2, 110, 95);
  else {
    ctx.fillStyle = '#02070c';
    ctx.strokeStyle = '#23405f';
    ctx.beginPath(); ctx.arc(x0 + HUD_W / 2, 110, 95, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }

  ctx.font = '12px "IBM Plex Mono", monospace';
  ctx.textAlign = 'left';
  const x = x0 + 14, w = HUD_W - 28;
  let y = calm ? 40 : 228;
  ctx.fillStyle = inTransit ? '#7fb4ff' : GOV_COLORS[sys.gov];
  ctx.font = `600 17px ${LABEL_FONT}`;
  const atDock = dockShown();  // the inspection at the dock: the port and the clamps (dock.js, #940)
  ctx.fillText(inTransit ? 'In transit' : atDock ? st.planet : sys.name, x, y);
  ctx.font = '12px "IBM Plex Mono", monospace';
  ctx.fillStyle = '#9ab';
  ctx.fillText(inTransit ? `To ${placeOf(G.transit.to).name}` : atDock ? `At the dock, clamps ${G.dock.clamps ? 'on' : 'off'}` : `${sys.gov}`, x, y += 16);
  ctx.fillText(dateOf(inTransit ? transitNow(G.transit) : st.day), x, y += 16);  // the burn's today, not the departure (#946)
  if (hiredCaptain()) ctx.fillText(`Capt. ${hiredCaptain().first} ${hiredCaptain().last}`, x, y += 16);

  y += 26;
  if (p) {
    const [ar, arMax] = hudHull(p, G.dialog);
    drawBar(x, y, w, 'Armor', ar, arMax, '#ff9a3c');
  }
  drawBar(x, y += 30, w, 'Reaction mass', st.fuel, s.fuel, '#5fd35f');

  y += 36;
  ctx.fillStyle = '#cfe3ff';
  if (!role().record) { ctx.fillText(`Credits: ${fmt(st.credits)}`, x, y); y += 18; }  // the owner's purse (role.js); a hand's money is the strip's Fund and Savings, below
  ctx.fillText(`Cargo:   ${cargoUsed()}/${s.cargo}t`, x, y);
  if (s.launcher) ctx.fillText(`Torps:   ${torpsShown()} (F)`, x, y += 18);  // the magazine's size is the owner's (#956)
  if (role().record) {  // the hand's readouts (readouts.js): the hull is the bar above
    const y0 = y + 6;
    for (const [k, v] of stripNow().filter(([k]) => k !== 'Hull')) for (const l of wrapText(`${k}: ${v}`, w)) ctx.fillText(l, x, y += 18);
    G.hudStrip = { x, y: y0, w, h: y + 6 - y0 };
  }

  y += 28;
  hudLabel('Nav', x, y);
  ctx.font = '12px "IBM Plex Mono", monospace';
  ctx.fillStyle = '#cfe3ff';
  const nav = G.navPlanet !== null && p ? system().planets[G.navPlanet] : null;
  if (!calm) ctx.fillText(nav ? `${nav.name} (${Math.round(dist(nav, p))})` : 'none (L)', x, y += 16);
  const from = G.transit ? G.transit.to : st.systemId;
  ctx.fillText(st.dest ? `Burn: ${placeOf(st.dest).name}` : role().mayAct('burn') ? 'Burn: none (M)' : 'Burn: the captain\'s call', x, y += 16);  // the co-op plots its own (#906)
  if (st.dest) {
    const need = burnFuel(from, st.dest);
    ctx.fillStyle = need > st.fuel ? '#ff7f7f' : '#9ab';
    ctx.fillText(`${travelDays(from, st.dest)} days, ${need} mass`, x, y += 16);
  }

  if (inTransit) {  // the ship's log (transit.js), where the burn view's box was
    y += 28;
    hudLabel("Ship's log", x, y);
    ctx.font = '12px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#cfe3ff';
    for (const l of burnShipLog().flatMap(l => wrapText(l, w))) ctx.fillText(l, x, y += 16);
  }

  if (!calm) {
    y += 28;
    hudLabel('Target', x, y);
    ctx.font = '12px "IBM Plex Mono", monospace';
    if (G.target && p) {
      const t = G.target;
      ctx.fillStyle = npcColor(t);
      for (const l of wrapText(t.name, w)) ctx.fillText(l, x, y += 16);
      ctx.fillStyle = '#9ab';
      for (const l of wrapText(`${SHIPS[t.shipId].name}${t.captain ? `, Capt. ${t.captain}` : ''}`, w)) ctx.fillText(l, x, y += 16);
      ctx.fillText(`Dist ${Math.round(dist(t, p))}`, x, y += 16);
      y += 14;
      ctx.fillStyle = '#1a2533'; ctx.fillRect(x, y, w, 5);
      ctx.fillStyle = '#ff9a3c'; ctx.fillRect(x, y, w * Math.max(0, t.armor / t.maxArmor), 5);
    } else {
      ctx.fillStyle = '#cfe3ff';
      ctx.fillText('none (Tab)', x, y += 16);
    }
  }

  if (calm) return;
  ctx.fillStyle = '#56687a';
  ctx.font = '11px "IBM Plex Mono", monospace';
  const help = ['Arrows/WASD fly', 'S/Down  reverse', 'Space   fire', 'Tab     target', 'H  hail target', 'L  select / land', 'M  system map', 'J  burn', 'N  sound'];
  if (!inTransit) help.forEach((h, i) => ctx.fillText(h, x, H - 14 - (help.length - 1 - i) * 14));
}

// How old what the co-op knows of a system's exchanges is (#891): the freshest last-seen prices among its ports, or nothing.
const seenNote = (st, sid) => { const ages = SYSTEMS[sid].planets.map(pl => (st.seen || {})[pl.name]).filter(Boolean).map(s => st.day - s.day); return ages.length ? ` Prices ${Math.min(...ages)} days old.` : ''; };
function drawMap(W, H) {
  ctx.fillStyle = '#050a12';
  ctx.fillRect(0, 0, W, H);
  const st = G.state, ids = [...Object.keys(SYSTEMS), ...foundSites(st)];  // the systems, and the sites that have been found (sites.js)
  const from = G.transit ? G.transit.to : st.systemId;

  // True scale. The zoom level sets how many AU the map's radius spans; places
  // beyond it sit on the rim, pointing the way.
  const narrow = W < 700, span = MAP_ZOOMS[G.mapZoom];
  const cx = W / 2, cy = H / 2 + (narrow ? 20 : 10), R = Math.min(W, H) / 2 - (narrow ? 44 : 70), sc = R / span;
  const P = id => {
    const o = orbitPos(id), a = Math.atan2(o.y, o.x), r = Math.min(R, placeOf(id).au * sc);
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
  };
  G.mapPos = P;

  // Depth: the inner system reads as nearer, under the orbit rings.
  const depth = ctx.createRadialGradient(cx, cy, 0, cx, cy, R);
  depth.addColorStop(0, 'rgba(111,176,255,0.07)'); depth.addColorStop(1, 'rgba(111,176,255,0)');
  ctx.fillStyle = depth;
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fill();

  ctx.strokeStyle = 'rgba(232,209,122,0.07)';
  ctx.lineWidth = Math.max(0, Math.min(R, 3.3 * sc) - Math.min(R, 2.2 * sc));
  ctx.beginPath(); ctx.arc(cx, cy, (Math.min(R, 2.2 * sc) + Math.min(R, 3.3 * sc)) / 2, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = '#14243a';
  ctx.lineWidth = 1;
  for (const au of new Set(ids.filter(id => !isSite(id)).map(id => placeOf(id).au))) {  // a site draws no orbit ring
    if (au > span) continue;
    ctx.beginPath(); ctx.arc(cx, cy, au * sc, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.strokeStyle = '#23405f';
  ctx.setLineDash([2, 6]);
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
  // The Sun at the centre of the map.
  const sun = ctx.createRadialGradient(cx, cy, 0, cx, cy, 40);
  sun.addColorStop(0, 'rgba(255,245,220,0.8)'); sun.addColorStop(0.15, 'rgba(255,220,150,0.25)'); sun.addColorStop(1, 'rgba(255,180,90,0)');
  ctx.fillStyle = sun;
  ctx.beginPath(); ctx.arc(cx, cy, 40, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fffaf0';
  ctx.beginPath(); ctx.arc(cx, cy, 6, 0, Math.PI * 2); ctx.fill();

  const line = (a, b) => { const [x1, y1] = P(a), [x2, y2] = P(b); ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); };
  ctx.lineWidth = 3;
  if (G.transit) {
    ctx.strokeStyle = '#7fb4ff';
    ctx.setLineDash([6, 5]);
    line(st.systemId, G.transit.to);
    ctx.setLineDash([]);
  }
  // A hired hand's map shows the captain's plan, from the same source as the Port tab, and in a burn the course she is on.
  const hand = hired() && chapterOf(st) === 1;  // the captain's map is chapter one's; the co-op plots its own (#891)
  const plan = hand && !G.transit ? currentPlan() : null, bound = hand ? (G.transit ? G.transit.to : plan && (plan.site || plan.sid)) : st.dest;  // an ice run's first leg is to the rock (#979)
  if (bound && bound !== from) {
    ctx.strokeStyle = '#5fd35f';
    line(from, bound);
  }

  const missionSystems = new Set(st.missions.map(m => m.destSystem || m.targetSystem));
  ctx.textAlign = 'center';
  // Boxes labels must avoid: every dot, then each label as it is placed.
  const placed = ids.map(id => { const [x, y] = P(id); return { x: x - 12, y: y - 12, w: 24, h: 24 }; });
  const free = (x, y, w, h) => x > 4 && x + w < W - 4 && !placed.some(b => x < b.x + b.w && x + w > b.x && y < b.y + b.h && y + h > b.y);
  const order = [from, st.dest, ...ids].filter((id, i, a) => id && a.indexOf(id) === i);
  for (const id of order) {
    const [x, y] = P(id), sys = placeOf(id), rim = sys.au > span;
    ctx.globalAlpha = hand || inRange(from, id) ? 1 : 0.35;
    ctx.fillStyle = sys.site ? sys.color : GOV_COLORS[sys.gov];
    if (sys.site && !rim) {  // a found site: a small grey dot, no faction ring (sites.js)
      ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2); ctx.fill();
    } else if (rim) {
      // Off the edge of this zoom: a pointer on the rim.
      const a = Math.atan2(y - cy, x - cx);
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * 9, y + Math.sin(a) * 9);
      ctx.lineTo(x + Math.cos(a + 2.4) * 7, y + Math.sin(a + 2.4) * 7);
      ctx.lineTo(x + Math.cos(a - 2.4) * 7, y + Math.sin(a - 2.4) * 7);
      ctx.fill();
    } else {
      // The system's first body, painted small and lit from the Sun at the centre, ringed in its faction's colour.
      const first = sys.planets[0];
      drawBody({ name: first.name, color: first.color, r: 7 }, x, y, { sun: { angle: Math.atan2(cy - y, cx - x), strength: 1 }, lights: false });
      ctx.strokeStyle = GOV_COLORS[sys.gov]; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(x, y, 9.5, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.fillStyle = '#cfe3ff';
    ctx.font = narrow ? '12px "IBM Plex Mono", monospace' : '13px "IBM Plex Mono", monospace';
    // Beside the dot away from the Sun, else the other side, below, or above; skipped if nothing fits.
    const label = rim ? `${sys.name} ${Math.round(sys.au)} AU` : sys.name, tw = ctx.measureText(label).width;
    const out = x >= cx ? x + 15 : x - 15 - tw, back = x >= cx ? x - 15 - tw : x + 15;
    const spot = [[out, y - 9], [back, y - 9], [x - tw / 2, y + 13], [x - tw / 2, y - 28]].find(([sx, sy]) => free(sx, sy, tw, 14));
    if (spot) {
      placed.push({ x: spot[0], y: spot[1], w: tw, h: 14 });
      ctx.textAlign = 'left';
      ctx.fillText(label, spot[0], spot[1] + 13);
      ctx.textAlign = 'center';
    }
    ctx.globalAlpha = 1;
    if (id === from) {
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, y, 13, 0, Math.PI * 2); ctx.stroke();
    }
    if (excessUnrest(id) > 0.05) {  // pirate raids
      ctx.strokeStyle = '#ff6b5a'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(x, y, 11, 0, Math.PI * 2); ctx.stroke();
    }
    if (hand && id === bound && id !== from) {  // where the captain is taking her
      ctx.strokeStyle = '#5fd35f'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, y, 15, 0, Math.PI * 2); ctx.stroke();
    }
    if (missionSystems.has(id)) {
      ctx.strokeStyle = '#ffa53a'; ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 4]);
      ctx.beginPath(); ctx.arc(x, y, 18, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  // A soft vignette at the rim.
  const far = Math.hypot(Math.max(cx, W - cx), Math.max(cy, H - cy));
  const vignette = ctx.createRadialGradient(cx, cy, R * 0.9, cx, cy, far);
  vignette.addColorStop(0, 'rgba(0,0,0,0)'); vignette.addColorStop(1, 'rgba(0,0,0,0.55)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, W, H);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#cfe3ff';
  ctx.font = `600 20px ${LABEL_FONT}`;
  ctx.fillText('SYSTEM MAP', 16, 36);
  ctx.font = narrow ? '12px "IBM Plex Mono", monospace' : '13px "IBM Plex Mono", monospace';
  ctx.fillStyle = '#9ab';
  const zoom = `True scale, ${span} AU to the rim (scroll or +/- to zoom).`, close = ' M or Esc to close.';
  const help = hand ? `${zoom} The captain picks where she goes. Look around; you can't plot a burn.${close} White ring: you. Green ring: where she's going. Orange: mission. Red: pirate raids.`
    : `${zoom} Click a destination to plot a burn.${close} White ring: you. Orange: mission. Red: pirate raids. Dim: beyond a full tank.`;
  let y = 42;
  for (const l of wrapText(help, W - 150)) ctx.fillText(l, 16, y += 16);  // clear of the Close and zoom buttons
  let status = 'No burn plotted.';
  ctx.fillStyle = '#9ab';
  if (hand) {
    status = bound ? (G.transit ? `The ship is bound for ${placeOf(bound).name}.` : `The captain's run: ${placeOf(from).name} to ${placeOf(bound).name}, ${plan.days} days.`)  // a site, on an ice run (sites.js)
      : 'The captain is waiting for a market worth the fuel.';
  } else if (st.dest) {
    const need = burnFuel(from, st.dest);
    ctx.fillStyle = need > st.fuel ? '#ff7f7f' : '#5fd35f';
    const now = travelDays(from, st.dest), w = bestWindow(from, st.dest);
    status = `Burn to ${placeOf(st.dest).name}: ${now} days, ${need} reaction mass (you have ${st.fuel}). `
      + (w.wait ? `Best window: ${w.days} days, in ${w.wait} days.` : 'Near the best window for this route.')
      + seenNote(st, st.dest);
  }
  const lines = wrapText(status, W - 32);
  lines.forEach((l, i) => ctx.fillText(l, 16, H - 20 - (lines.length - 1 - i) * 16));
}

// The sidebar's armor: the ship's, or while a ship fight is up the fight's own (fightui.js), the numbers its panel shows (the owner, 2026-11-07).
function hudHull(p, dialog) {
  const me = dialog && dialog.event && dialog.event.fight && dialog.event.fight.state && dialog.event.fight.state.me;
  return me && me.maxArmor !== undefined ? [me.armor, me.maxArmor] : [p.armor, p.maxArmor];
}

function render() {
  const { W, H } = G;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, W, H);
  if (G.mode === 'title') return drawTitle(W, H);  // menu.js
  if (G.mode === 'map') drawMap(W, H);
  else {
    const fresh = !G.cam;
    if (G.mode === 'transit') drawTransit(W, H);
    else if (dockShown()) drawDockView(W, H);  // the inspection at the dock (dock.js, #940)
    else drawWorld(W, H);
    if (fresh && G.cam && (G.mode === 'transit' || dockShown())) return render();  // the stars are drawn before the cutaway sets the camera: a frame that set it is drawn again with it, so they do not jump on the next (#1463)
    drawHud(W, H);
  }
  Mods.emit('drawOverlay', G.mode === 'map' ? W : W - G.hudW);
}

// ---------- input & boot ----------

const KEYMAP = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'thrust', KeyW: 'thrust', ArrowDown: 'reverse', KeyS: 'reverse', Space: 'fire',
};

window.addEventListener('keydown', e => {
  if (G.paused || G.mode === 'title') return;  // the menus take no flight keys
  if (KEYMAP[e.code]) { G.keys[KEYMAP[e.code]] = true; e.preventDefault(); }
  if (e.repeat) return;
  Mods.emit('key', e.code);
  if (G.mode === 'flight') {
    if (e.code === 'KeyL') tryLand();
    else if (e.code === 'KeyJ') tryBurn();
    else if (e.code === 'KeyM') openMap();
    else if (e.code === 'KeyH') tryHail();
    else if (e.code === 'Tab') { e.preventDefault(); cycleTarget(); }
  } else if (G.mode === 'transit') {
    if (e.code === 'KeyM' && !G.transit.event) openMap();
    else if (e.code === 'Space' && !G.dialog) { e.preventDefault(); toggleBurnPause(); }  // the burn's speed (burnspeed.js, #992); under a scene Space presses its choice
    else if (BURN_KEYS[e.code] !== undefined && !G.dialog) setBurnSpeed(BURN_KEYS[e.code]);
    else if (e.code === 'KeyH') camFollow(shipPeople()[0].id);  // the camera back on the hand, following them (shiplife.js, #1182)
  } else if (G.mode === 'landed' && PORT_PAN_KEYS[e.code] && G.portPan && !G.dialog && !/^(INPUT|TEXTAREA|SELECT)$/.test((e.target && e.target.tagName) || '')) {  // a wide port's view pans (portview.js, #1188)
    e.preventDefault(); portPanBy(PORT_PAN_KEYS[e.code] * PORT_PAN_STEP);
  } else if (G.mode === 'landed' && (e.code === 'Space' || BURN_KEYS[e.code] !== undefined) && portClockShown() && !G.dialog && !/^(INPUT|TEXTAREA|SELECT)$/.test((e.target && e.target.tagName) || '')) {  // a port's view: its clock at the burn's speeds, but for running ahead
    if (e.code === 'Space') { e.preventDefault(); toggleBurnPause(); }
    else if (BURN_KEYS[e.code] !== RUN_AHEAD) setBurnSpeed(BURN_KEYS[e.code]);
  } else if (G.mode === 'hail') {
    if (e.code === 'Escape') finishEvent();
  } else if (G.mode === 'map') {
    if (e.code === 'KeyM' || e.code === 'Escape') closeMap();
    else if (e.code === 'Equal' || e.code === 'NumpadAdd') zoomMap(-1);
    else if (e.code === 'Minus' || e.code === 'NumpadSubtract') zoomMap(1);
  } else if (G.mode === 'landed') {
    if (e.code === 'KeyT' && !G.dialog) { if (atSite(G.state) && chapterOf(G.state) === 2) siteDockKey(); else if (role().mayAct('takeoff')) takeOff(); else if (stayOf(hired())) passNight(); else Mods.act('sail'); }
  }
});
window.addEventListener('keyup', e => { if (KEYMAP[e.code]) G.keys[KEYMAP[e.code]] = false; });
window.addEventListener('blur', () => { G.keys = {}; });

canvas.addEventListener('wheel', e => {
  if (G.mode === 'transit' && G.cam && !G.dialog) { e.preventDefault(); camPan(e.deltaY / (G.cam.zoom || 1), G.cam.aim); return; }  // the burn camera pans down the tower (shiplife.js, #1182)
  if (G.mode !== 'map') return;
  e.preventDefault();
  zoomMap(e.deltaY > 0 ? 1 : -1);
}, { passive: false });

// A drag on the burn view pans its camera (shiplife.js camPan, #1182); one that moved more than a few pixels is a drag, not a click.
let camDrag = null;
canvas.addEventListener('pointerdown', e => { camDrag = G.mode === 'transit' && G.cam && !G.dialog && e.button === 0 ? { y: e.clientY, aim: G.cam.aim, moved: false } : null; });  // every press starts afresh, so a drag that ended off the canvas swallows no later click
canvas.addEventListener('pointermove', e => {
  if (!camDrag || !(e.buttons & 1) || !G.cam) return;
  if (Math.abs(e.clientY - camDrag.y) > 4) camDrag.moved = true;
  if (camDrag.moved) { G.camView.y = null; G.camView.follow = null; camPan((camDrag.y - e.clientY) / (G.cam.zoom || 1), camDrag.aim); }
});
window.addEventListener('pointerup', () => { if (camDrag && !camDrag.moved) camDrag = null; });

// How far a tap is from a person in the cutaway: from the line head to torso to foot (shiplife.js records them), or the torso alone.
function tapToBody(px, py, h) {
  const seg = (a, b) => { const dx = b.x - a.x, dy = b.y - a.y, l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((px - a.x) * dx + (py - a.y) * dy) / l)) : 0; return Math.hypot(px - a.x - t * dx, py - a.y - t * dy); };
  return Math.min(seg(h.head || h, h), seg(h, h.foot || h));
}

canvas.addEventListener('click', e => {
  // In flight, tap or click a ship to target it, or a planet to set it as the nav target.
  if (G.mode === 'flight') {
    const p = G.player, at = { x: e.clientX - (G.W - G.hudW) / 2 + p.x, y: e.clientY - G.H / 2 + p.y };
    const hit = G.npcs.find(n => dist(n, at) < SHIPS[n.shipId].size + 18);
    if (hit) { G.target = hit; return; }
    const i = system().planets.findIndex(pl => dist(pl, at) < pl.r + 10);
    if (i >= 0) { G.navPlanet = i; msg(flySay('nav', { planet: system().planets[i].name })); }
    return;
  }
  // On a burn, tap or click someone in the cutaway to open their page and follow them, or a room (in view or in the outline) to open its console.
  if (camDrag) { const dragged = camDrag.moved; camDrag = null; if (dragged) return; }  // the end of a drag is not a click
  if (G.mode === 'transit' && G.transit && !G.transit.event) {
    const offer = !G.dialog && (G.cutOffers || []).find(b => e.clientX >= b.x && e.clientX <= b.x + b.w && e.clientY >= b.y && e.clientY <= b.y + b.h);
    if (offer) { Sfx.click(); offerClick(offer); return; }  // an offer's tag takes it; its marker pans to it (shiplife.js, #1183)
    const reach = 14, outlined = G.cutOutline && outlineRoomAt(G.cutOutline, e.clientX, e.clientY);  // the outline is over the view: it comes first
    const near = !outlined && (G.cutHits || []).map(h => ({ h, d: tapToBody(e.clientX, e.clientY, h) })).filter(c => c.d < reach).sort((a, b) => a.d - b.d)[0];
    const rk = !outlined && !near && G.cutRack, onRack = rk && e.clientX >= rk.x && e.clientX <= rk.x + rk.w && e.clientY >= rk.y && e.clientY <= rk.y + rk.h;
    if (near) { camFollow(near.h.id); Mods.act('person', near.h.id); }
    else if (onRack) { G.bridgeOpen = G.bridgeOpen === 'comms' ? null : 'comms'; Sfx.click(); syncBridge(true); }  // the comms rack opens Comms, as its key does
    else {  // no one there: the room, which opens its console as the key bar's key does (a second tap closes it)
      const room = roomAtPoint(e.clientX, e.clientY), sheet = room && roomSheet(room);
      if (sheet) { G.bridgeOpen = G.bridgeOpen === sheet ? null : sheet; Sfx.click(); syncBridge(true); }
    }
    return;
  }
  if (G.mode !== 'map' || !G.mapPos) return;
  for (const id of [...Object.keys(SYSTEMS), ...foundSites(G.state)]) {  // a found site is a place to burn for too (sites.js, #965)
    const [x, y] = G.mapPos(id);
    if (Math.hypot(e.clientX - x, e.clientY - y) < 16) {
      if (!role().mayAct('plot')) { msg(flySay('picks')); return; }  // the map is for looking, to a hired hand
      G.state.dest = id === (G.transit ? G.transit.to : G.state.systemId) ? null : id;
      return;
    }
  }
});

function resize() {
  const dpr = window.devicePixelRatio || 1;
  G.W = window.innerWidth; G.H = window.innerHeight;
  G.hudW = G.W >= 1000 ? HUD_W : 0;
  document.documentElement.style.setProperty('--hud-w', `${G.hudW}px`);  // the panel sits in the area beside the sidebar (style.css)
  canvas.width = G.W * dpr; canvas.height = G.H * dpr;
  canvas.style.width = G.W + 'px'; canvas.style.height = G.H + 'px';
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!G.paused && ['flight', 'departing', 'transit', 'dead'].includes(G.mode)) update(dt);
  render();
  const docked = ((G.mode === 'transit' && G.transit && G.transit.event) || dockShown()) && G.burnBoxes ? G.burnBoxes.dock : null;  // a scene's dialog in the burn view's dock (or the dock's, dock.js), out of it otherwise
  if (dockEventPanel(UI.el, docked)) UI.moreCue();
  MapButtons.sync();
  if (G.mode !== 'title') Mods.emit('frame', G.paused ? 0 : dt);  // paused: time stands still
  clipStep(G.mode !== 'title' && !!G.state && !G.paused && !document.hidden, G.mode === 'title' ? null : G.state);  // the report's clip (clip.js, #1469)
  requestAnimationFrame(frame);
}

resize();
initStars();
MapButtons.build();
// Mods loaded by link (community.js) register before the game starts.
// Players start at the title screen; automated test runs go straight into the last game.
Community.loadMods().then(() => {
  applySettings();
  if (!navigator.webdriver) Menu.showTitle();
  else if (loadSave()) loadGame(); else newGame();
  requestAnimationFrame(frame);
});
