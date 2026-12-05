'use strict';

// Transit between locations: a long burn with a flip at the midpoint, plus choice
// events, market rumors, and comms chatter. Loaded before game.js; only calls into
// it at runtime.

const CHATTER_PER_BURN = 3;  // lines of the crew's chatter in one burn, spread over it; the plotted and midpoint lines are not counted

const CHATTER = [  // voice.md (#1302): what the band and the ship's own systems say, as they would say it
  'Nav: trajectory nominal, drift within tolerance.',
  'Ice hauler "Mule\'s Promise", all ships: we\'re short a coolant pump. Will pay at Ceres.',
  'Arcology Pact Navy picket: routine sweep, no contacts.',
  'Someone is playing music on the emergency band again. The picket tells them to clear it.',
  'Crash couch: anti-g drip reservoir at 80 percent.',
  '"...so they docked us the day, and the shift still had to be made up." The rest is static.',
  'Automated beacon: Ceres Station reports all docking bays open. Water ration unchanged.',
  'Courier "Swift Dispatch": running a hard burn, requesting the approach clear.',
  'Life support: CO2 scrubbers cycling.',
  'A voice with no transponder behind it: "Plume off the port side, running dark. Anyone else have it?"',
  'Dome Pact Navy: all vessels, maintain transponders in Martian space.',
  'Static on a Belt band, a few words in a language nobody aboard speaks, then static again.',
  'Reactor: output steady. Drive plume stable.',
  'Freighter "Second Wind", to the band: "Forty days out. If anyone has the Orbitals match, we\'ll trade for it."',
  'An old recorded voice on a lane beacon: "This lane is maintained by the Ceres Water Authority. Lane fees are payable at any Authority office."',
  'Hauler "Long Odds": "Spare berth to Titan. Two hundred a day, and you cook."',
  'Arcology Pact traffic control: lane fees fall due on the first. Ships in arrears will be held at the next Pact port.',
  'A child on an open band, reading out a ship\'s call sign and asking if anyone can hear. A woman comes on and takes the handset back.',
  'Ceres Water Authority relay: the ration at Ceres goes down a litre a head from the first. Ships calling are asked to bring their own.',
  'Belt trader on the band: "Onions, a crate at the flip, Ceres prices. Bring your own bags."',
  'Tug "Old Bess": "Anyone know a clinic at Ganymede that takes Guild cover? My knee\'s gone."',
  'Static, then someone singing a few lines of an old work song on an open channel, until they key off.',
  'Mars traffic: all ships in the Phobos approach corridor, hold your slot. The corridor is running two hours behind.',
  'Someone on the emergency band: "Testing. Is this on?" The picket says it is, and to get off it.',
  'Drive: injector four reading warm. Within limits.',
  'A distant hauler is reading a recipe for fried dough over an open channel, for someone on another ship.',
  'Luna control: Copernicus berths are full until the fourteenth. Inbound ships will be given a slot at Tycho.',
  'Ring-ball commentary, faint, from a ship somewhere behind: the Orbitals are two down at the half.',
  'Nav: micrometeoroid flux low. Hull integrity nominal.',
  'A salvager on the band: "Boots, suit liners, a crate of filters, all off a hull we broke up at Juno. Make an offer."',
  'Enceladus relay: geyser activity is up today. All ships keep clear of the plume.',
  'A young voice on an open channel asks which planet has the ring. Somebody tells them it\'s Saturn.',
  'The hull ticks as it cools in the shadow.',
  'A hauler crew sings "Happy Birthday" on the open band, for a captain who doesn\'t answer.',
  'Eros beacon: the Old Town\'s far half is closed. Ships for the Old Town dock at the near lock.',
  'Galley: the coffee\'s out until Ceres. Somebody has put it on the stores list twice.',
  'A Ceres station on a low band, reading the names of the haulers lost on the ice this year, one at a time.',
];

const RUMORS = {
  up: [
    'Dockworkers on {p} have gone on strike. {c} is suddenly scarce there.',
    'There\'s a fever going round {p}, and people there are buying up {c} while they can.',
    'Customs on {p} seized a shipment of {c}. The buyers there are short.',
    'A company on {p} has bought up the local {c} for a contract of its own.',
    'A warehouse fire on {p} took most of the local stock of {c}.',
    'A festival on {p} has used up the {c}, and the next shipment is a month out.',
    'A ship carrying {c} to {p} was taken by raiders two weeks ago. Nothing\'s come in since.',
    'A new import tax on {c} at {p} has the traders holding back, and the price there is up.',
    'A yard contract on {p} has taken the whole local supply of {c}.',
    'A convoy of {c} for {p} is being held at a picket, and the buyers there are paying more.',
    'A plant on {p} is down for repairs, and they\'re buying {c} wherever they can get it.',
    'The governor\'s office on {p} is buying {c} for a reception, over the odds.',
  ],
  down: [
    'Three haulers just unloaded {c} on {p}. Prices there are collapsing.',
    'Warehouses on {p} are overflowing with {c}. Sellers are dumping it cheap.',
    'A big output of {c} on {p} has the market there swamped.',
    'A strike ended on {p}, and every dock in town is suddenly flooded with {c}.',
    'A trade fair on {p} brought in more {c} than anyone there can buy.',
    'A warehouse on {p} is being cleared in a hurry, and the {c} is going for whatever anyone will pay.',
    'Word on {p} is that a batch of {c} is contaminated. Nobody\'s shown it is, but the price there has dropped.',
    'A company on {p} has folded, and its whole stock of {c} is being sold off at auction.',
  ],
  // What the quartermaster says before the rumor, as the burn begins.
  lead: [
    '{first}: "Heard something at the last port."',
    '{first}: "The dock clerk said something before we cast off."',
    '{first}: "Overheard on the apron. Take it for what it\'s worth."',
    '{first}: "A man at the counter was certain of this. I\'m less certain."',
    '{first}: "Not confirmed, but the person who told me runs a warehouse."',
    '{first}: "The loaders were swapping stories on the way out. One of them was worth hearing."',
    '{first}: "I paid for a coffee and got this for free."',
    '{first}: "Another captain mentioned this at the berth. She had no reason to lie."',
  ],
};

// ---------- effect helpers used by events ----------

function hurt(frac) {
  const p = G.player, dmg = Math.round(hullPast(p.maxArmor) * frac);  // a share of the armor past the skin (HULL_SKIN, #1208)
  p.armor = Math.max(1, p.armor - dmg);
  return dmg;
}

const hasTradeCargo = () => Object.values(G.state.cargo).some(t => t > 0);

// Takes a share of the fullest good out of the hold, at the price paid for it; returns what went.
function shedCargo(frac) {
  const st = G.state;
  const cid = Object.keys(st.cargo).sort((a, b) => st.cargo[b] - st.cargo[a])[0];
  const held = st.cargo[cid], qty = Math.ceil(held * frac);
  if (st.paid[cid] !== undefined) st.paid[cid] *= (held - qty) / held;  // a contract's load has no price paid
  st.cargo[cid] -= qty;
  return { cid, qty };
}

function loseCargo(frac) {
  const { cid, qty } = shedCargo(frac);
  return `You jettison ${qty}t of ${goodName(cid)}.`;
}

function delay(seconds) {
  const t = G.transit, sec = burnStages(t.days, t.hard).secure;
  seconds = seconds / (t.pace || 1);  // seconds of today's burn, the same share of the longer one (burnspeed.js, #992)
  const q = 0.5 - sec - 1e-6;  // the share left at the flip's last instant, a hair past it
  if (t.flipped && seconds > 0) seconds = Math.min(seconds, Math.max(0, (q * t.total - t.left) / (1 - q)));  // past the flip it stays past it
  seconds = Math.max(seconds, 1 - t.left);  // shortening can never skip past arrival
  t.left += seconds;
  t.total += seconds;
}

function addRumor() {
  const st = G.state, days = randInt(12, 30) + (handPerk('long-ear') ? 7 : 0);  // long-ear (picks.js): a week longer
  let sid, p, cid, up, text;
  const plot = storyRumor();  // once the story starts, some shortages are sabotage
  if (plot) {
    ({ sid, cid, up, text } = plot);
    p = SYSTEMS[sid].planets.find(b => b.name === plot.planet);
  } else {
    const markets = Object.entries(SYSTEMS).flatMap(([id, s]) => s.planets.filter(b => b.services.includes('trade')).map(b => ({ sid: id, p: b })));
    ({ sid, p } = pick(markets));
    cid = pick(Object.keys(p.prices));
    up = Math.random() < 0.6;
    text = pickFresh(linedText('lines:market-rumors', RUMORS)[up ? 'up' : 'down'])
      .replace('{p}', p.name)
      .replace('{c}', goodName(cid));
  }
  st.rumors = st.rumors.filter(r => !(r.planet === p.name && r.cid === cid));
  const system = SYSTEMS[sid].name, tipSay = (key, vars) => sceneSay('scene:market-news', key, { text, system, ...vars });  // the words around a rumor are in the text layer too
  st.rumors.push({ planet: p.name, cid, mult: up ? rand(1.35, 1.6) : rand(0.55, 0.7), until: st.day + days, text: tipSay('where') });
  if (role().mayTab('trade')) comm(tipSay('comm', { days }));  // a tip is for a player who trades; a hand's comms are not filled with them (#854), and the inbox keeps it
  noteInbox('station', tipSay('where'), null, 'market');
  return text;
}

// ---------- events ----------

// The four a hired hand meets (#796) have an id, and their words are the lines of 'scene:<id>' (hiredscenes.js), read as they are shown; the game finds
// them by id, so a title the editor changes does not lose them. What a choice does, and its odds, are here.
const roadSay = (id, key, vars) => sceneSay(`scene:${id}`, key, vars);
const TRANSIT_EVENTS = [
  {
    id: 'distress-call',
    get title() { return roadSay('distress-call', 'title'); },
    via: 'ship',
    get text() { return roadSay('distress-call', 'text'); },
    choices: [
      { get label() { return roadSay('distress-call', 'help.label'); }, run() {
        delay(15);
        if (Math.random() < 0.65) {
          chainTo('dc-owner');
          return roadSay('distress-call', 'help.owner');
        }
        chainTo('dc-raiders');
        return roadSay('distress-call', 'help.bait', { armor: hurt(0.3) });
      } },
      { get label() { return roadSay('distress-call', 'stay.label'); }, run: () => (applyEffects({ later: { 'dc-silence': 9 } }), roadSay('distress-call', 'stay.result')) },
    ],
  },
  {
    id: 'pirates',
    get title() { return roadSay('pirates', 'title'); },
    via: 'ship',
    get text() { return roadSay('pirates', 'text'); },
    choices: [
      { get label() { return roadSay('pirates', 'pay.label'); }, cost: true, run() {
        const c = Math.min(G.state.credits, Math.max(5000, Math.round(G.state.credits * 0.1)));
        G.state.credits -= c;
        applyEffects({ later: { 'pi-subscription': 20 } });
        return roadSay('pirates', 'pay.result', { paid: fmt(c) });
      } },
      { get label() { return roadSay('pirates', 'dump.label'); }, ...gated(needGoods), run: () => roadSay('pirates', 'dump.result', { lost: loseCargo(0.5) }) },
      { key: 'fight', get label() { return roadSay('pirates', 'fight.label'); }, run: () => '' },  // a duel: engage.js sets what it does
      { get label() { return roadSay('pirates', 'spoof.label'); }, role: 'slicer', run() {
        if (Math.random() < slicerOdds()) return applyEffects({ later: { 'pi-brother': 12 } }) && roadSay('pirates', 'spoof.win');
        return roadSay('pirates', 'spoof.lose', { armor: hurt(0.2) });
      } },
      { key: 'burn', get label() { return roadSay('pirates', 'burn.label'); }, ...gated(needMass(50)), run: () => '' },  // a duel too (engage.js)
    ],
  },
  {
    title: 'Drifting Cargo Container',
    via: 'ship',
    text: ('Sensors flag an unmarked cargo container tumbling along your trajectory, a battered gray box the size of a small house, spinning, ' +
        'catching the sunlight at each turn. No beacon, no transponder, no markings but a faded serial number and a long white scar down one side. It ' +
        'could have fallen off a freighter last week, or last decade. Everyone in the cockpit is looking at it, and nobody says what they\'re ' +
        'thinking.'),
    choices: [
      { label: 'Grab it', ...gated(needRoom), run() {
        if (Math.random() < 0.2) return `Booby-trapped. The container detonates against your hull, a flat white flash and a slam that throws everything in the cockpit to the deck, for ${hurt(0.2)} points of armor damage. When the ringing stops, someone says, "Well. That's why they call it free."`;
        const c = pick(COMMODITIES), tons = Math.min(cargoFree(), randInt(2, 8));
        G.state.cargo[c.id] = (G.state.cargo[c.id] || 0) + tons;
        chainTo('co-contents');
        return (`You nudge alongside and cut the seal with a torch. For a moment nothing happens. Then the door swings open, and inside, strapped ` +
            `down, shining in the work lights: ${tons}t of ${c.name}, free. Finders keepers. You haul it aboard in a slow line, and that night at ` +
            `dinner somebody raises a glass to whoever lost it.`);
      } },
      { label: 'Leave it', run: () => ('Nothing out here\'s ever really free. You let it tumble past, turning and turning, a small gray moon on its ' +
          'way to nowhere, and watch it until it\'s a dot, and then not even that. Somebody, quietly, in the galley, says they\'d have liked to ' +
          'know what was inside. Nobody answers.') },
    ],
  },
  {
    title: 'Stowaway',
    via: 'crew', owner: 'captain',
    text: ('A skinny station kid unfolds from behind the cargo netting, blinking, cramped and stiff, with a smudge of grease along one cheek and a ' +
        'tattered rucksack clutched to their chest. They\'ve been in there for two days, living on packets of ration paste. They look at you, braced. ' +
        '"I just need to get off that rock," they say. "I can pay a little. Or I know things. I know a lot of things."'),
    choices: [
      { label: 'Charge them passage', run() {
        const c = randInt(3, 8) * 1000;
        G.state.credits += c;
        chainTo('st-where');
        return (`They hand over ${fmt(c)} cr in crumpled scrip, counted out on the galley table in small sticky bills. When the last one is down they ` +
            `let out a long breath. They curl up on the bench, still in their jacket, and are asleep in minutes, one hand closed around the rucksack. ` +
            `Someone puts a blanket over them.`);
      } },
      { label: '"What do you know?"', run: () => (applyEffects({ later: { 'st-tip': 10 } }), chainTo('st-where'), (
          `The kid grins, a quick lopsided grin, and drops their voice. "I sweep floors at the port office," they say. "You'd be amazed what ` +
          `people say around a broom." Then, with great importance: "${addRumor()}" You give the kid a bunk and a meal. In the morning you find they ` +
          `have cleaned the entire galley.`)) },
    ],
  },
  {
    id: 'derelict',
    get title() { return roadSay('derelict', 'title'); },
    via: 'ship',
    get text() { return roadSay('derelict', 'text'); },
    choices: [
      { get label() { return roadSay('derelict', 'strip.label'); }, run() {
        delay(10);
        if (Math.random() < 0.6) {
          const c = randInt(10, 30) * 1000;
          G.state.credits += c;
          chainTo('de-drawing');
          return roadSay('derelict', 'strip.win', { cr: fmt(c) });
        }
        return roadSay('derelict', 'strip.lose', { armor: hurt(0.15) });
      } },
      { get label() { return roadSay('derelict', 'log.label'); }, run: () => (applyEffects({ later: { 'de-claim': 8 } }), roadSay('derelict', 'log.result')) },
    ],
  },
  {
    id: 'coolant-leak',
    get title() { return roadSay('coolant-leak', 'title'); },
    via: 'crew', owner: 'engineer',
    get text() { return roadSay('coolant-leak', 'text'); },
    choices: [
      { get label() { return roadSay('coolant-leak', 'crew.label'); }, role: 'engineer', run: () => roadSay('coolant-leak', 'crew.result') },
      { get label() { return roadSay('coolant-leak', 'patch.label'); }, run() {
        chainTo('cl-aftermath');
        if (Math.random() < 0.5) return roadSay('coolant-leak', 'patch.win');
        const lost = Math.min(G.state.fuel, 50);
        G.state.fuel -= lost;
        return roadSay('coolant-leak', 'patch.lose', { lost });
      } },
      { get label() { return roadSay('coolant-leak', 'throttle.label'); }, run() {
        const lost = Math.min(G.state.fuel, 25);
        G.state.fuel -= lost;
        chainTo('cl-aftermath');
        return roadSay('coolant-leak', 'throttle.result', { lost });
      } },
    ],
  },
  {
    title: 'Merchant Hail',
    via: 'ship',
    text: ('A freighter on a parallel trajectory hails you, close enough that you can see her crew in the cockpit windows, and a cheerful, weathered ' +
        'face, and a cup raised in greeting. "Market tip, friend?" the captain says, in a voice like a well-worn saddle. "I\'ve been up and down ' +
        'these lanes forty years, and I hear things. Five thousand credits and it\'s yours. I promise you won\'t regret it. Usually."'),
    choices: [
      { label: 'Buy the tip (5,000 cr)', cost: true, ...gated(needCr(5000)), run() {
        G.state.credits -= 5000;
        applyEffects({ later: { [Math.random() < 0.6 ? 'me-good' : 'me-bad']: 10 } });
        return `The captain clears their throat and says, solemnly: "${addRumor()}" There's a pause. "That's the good stuff," they add. "I wouldn't sell it to just anyone." They sign off with a wink and a two-fingered salute, and in a few minutes their lights are a distant spark.`;
      } },
      { label: 'No thanks', run: () => (applyEffects({ later: { 'me-regret': 12 } }), '"Your loss," they laugh, not unkindly, and drop off the channel with a click. A few minutes later their running lights wink twice, and dwindle away.') },
    ],
  },
];

// ---------- transit ----------

function comm(text) {
  if (!G.transit) return;  // rumors can also arrive while docked
  if (isQuiet(text)) return;  // muted on the Comms screen
  const t = G.transit;
  // When each line came, in real seconds, to fade it over the ship (burnlayout.js commsShown); kept the length of comms, a line from before
  // (an older save, or comms set by hand) with no time.
  const keep = t.comms.length, old = t.commsAt || [], at = keep && old.length <= keep ? old.slice(-keep) : [];  // longer than comms: set by hand, its times are not these lines' (#1089)
  while (at.length < keep) at.unshift(null);
  t.comms.push(text); at.push(G.time); t.commsAt = at;
  if (t.comms.length > 10) { t.comms.shift(); t.commsAt.shift(); }
  announce(text);
}

function transitSeconds(days) {
  return days * SHIP_DAY;  // a cutaway day for each ship day (#992, burnspeed.js)
}

function enterTransit() {
  const st = G.state, to = st.dest;
  const days = travelDays(st.systemId, to), total = transitSeconds(days), fuelCost = burnFuel(st.systemId, to);
  st.fuel -= fuelCost;
  st.dest = null;
  const count = burnSceneCount(days) + (walkPending() ? 1 : 0);
  const dist = burnDist(st.systemId, to), shape = burnShape(dist, days, ship().cruise);  // hard to the hull's cruise speed, easy between (burnspeed.js, #1195)  // 2 to 4 happenings per burn, as many as on today's shorter burn (#992), one more for the first officer's walk-through (captains.js)
  G.transit = {
    to, days, total, pace: oldBurnSeconds(days) / total, fuelCost, dist, shape, hard: shape.hard, slots: lifeSlotCount(days), left: total, event: null, comms: [], seen: [], flipped: false, angle: -Math.PI / 2,
    times: Array.from({ length: count }, (_, i) => total * (i + rand(0.3, 0.8)) / count),
    chatter: rand(5, 10), chattered: 0,
  };
  if (handOnGuns()) hired().guns = { trim: trimHard(gunTrim(hired()), G.transit.hard) };  // a hard burn wears the guns' trim (guns.js)
  G.mode = 'transit'; G.speed = G.speedBefore = 1;  // each burn starts at normal speed, and a pause on it resumes there (#992)
  G.cam = null;  // each burn starts with the camera snapped to where the player left it, or the hand's deck on a first look (camAim, #1182)
  G.npcs = []; G.shots = []; G.target = null;
  if (!G.transitStars) G.transitStars = Array.from({ length: 150 }, () => ({ x: Math.random(), y: Math.random(), z: rand(0.2, 1) }));
  const run = hired() && hired().run;  // an ice run's first leg says what the run is, once, at the start (icerun.js, #948)
  comm(`Burn plotted for ${placeOf(to).name}: ${days} days. ${run && run.ice && !atSite(st) ? `An ice run: ${ICE_SHIFTS_WORD} shifts on the rock, then home to ${placeOf(run.sid).name} with the hold full.` : 'Crash couches ready.'}`);
  const qm = roleHolder('quartermaster');
  if (qm) {
    const lead = linedText('lines:market-rumors', RUMORS).lead;
    comm(lead[G.state.day % lead.length].replace('{first}', qm.first));  // by the day, and not by a draw, so the dice of the burn are the ones they were
    addRumor();
  }
}

function updateTransit(dt) {
  const t = G.transit;
  const progress = 1 - t.left / t.total, r = burnRate(t, G.speed, burnSpeed());  // burn seconds per real second: the chosen speed, or the flip's slow motion (#992)

  // Stars stream past faster toward the midpoint, then slow as we decelerate.
  const speed = 0.05 + Math.sin(Math.PI * Math.min(1, progress)) * 0.6;
  for (const s of G.transitStars) {
    s.x -= speed * s.z * dt * Math.min(r, 16);  // streaming past the cutaway, bow to the right; still when paused
    if (s.x < 0) { s.x += 1; s.y = Math.random(); }
  }
  const want = t.flipped ? Math.PI / 2 : -Math.PI / 2;
  if (G.speed) t.angle += Math.sign(want - t.angle) * Math.min(Math.abs(want - t.angle), 1.5 * dt);

  if (t.event) return;  // timer waits for the player's decision

  const step = burnStep(t, G.speed, burnSpeed(), dt);  // burn seconds this frame, held at the start of the flip (burnspeed.js)
  t.left -= step * burnSpeed();  // the drive's power sets how fast the burn goes (engineering.js)
  t.elapsed = (t.elapsed || 0) + step;
  if (!t.flipped && progress >= 0.5) {
    t.flipped = true;
    comm('Midpoint. Flip and burn: cutting the drive, rotating, and decelerating.');
  }
  if (t.chattered < CHATTER_PER_BURN && (t.chatter -= dt * r) <= 0) {
    t.chattered++;
    t.chatter = rand(0.7, 1.3) * (t.left / burnSpeed()) / (CHATTER_PER_BURN - t.chattered + 2);  // the next one, a share of what is left of the burn
    const aboard = crewChatter();
    const line = pickFresh(Mods.filter('chatter', aboard.length && Math.random() < 0.6 ? aboard : linedText('lines:comms-chatter', CHATTER)));
    if (!Settings.quiet.chatter) comm(line);
  }
  if (t.times.length && t.total - t.left >= t.times[0]) {
    t.times.shift();
    startHappening();
  }
  if (t.left <= 0) arrive();
}

// The crew's and the passengers' chatter that fits where the cutaway shows each of them (#987, shiplife.js chatterAt, chatterRoom): their own lines
// (a main character's, or the owner crew's), else a line of each of their traits; nothing from anyone asleep or strapped in.
function crewChatter() {
  const fill = (line, c) => line.replace('{first}', c.first).replace('{home}', c.home);
  const said = (c, room) => {
    const own = c.cast ? CAST[c.cast].chatter : c.chatter;
    if (own) return chatterAt(own, room);
    return c.traits.flatMap(t => { const lines = chatterAt(traitChatter(t), room); return lines.length ? [fill(pick(lines), c)] : []; });
  };
  return [
    ...crewMembers().flatMap(c => said(c, chatterRoom(c.id))),
    ...paxAboard().filter(m => m.pid).map(m => G.state.people[m.pid]).flatMap(p => said(p, chatterRoom(p.id)).map(l => `(passenger) ${l}`)),
  ];
}

// What happens on this burn is decided by pickHappening (happenings.js); a quiet
// burn gets a line of market rumor on the comms.
function startHappening() {
  const ev = pickHappening('transit');
  if (ev) return openEvent(ev);
  if (G.handled) { G.handled = false; return; }  // the comms officer took it (happenings.js)
  addRumor();
}

// The choice dialog, shared by transit events and hails (hail.js).
// Choices tagged with a crew role only appear when someone aboard fills it, and
// {crew} in their text becomes that crew member's name.
function openEvent(ev) {
  ev = hiredCall(ev);  // on the captain's ship, the captain's calls are the captain's (hired.js)
  // A choice can need your own trade: `post` is the post you must work, `skill` the level you must have reached there (a hired
  // hand's: hired.js). One for a post you do not work is hidden; one you have not the level for is shown, and cannot be taken.
  const hand = hired(), level = hand ? skillLevel(hand.post) : 0;
  const choices = ev.choices.filter(c => (!c.role || c.own || roleSkill(c.role)) && (c.post === undefined || (hand && hand.post === c.post)) && (c.skill === undefined || hand))
    .map(c => (c.role ? { ...c, label: c.label.replace(/\{crew\}/g, roleName(c.role)) } : c))
    .map(c => (c.skill === undefined ? c : { ...c, can: () => level >= c.skill && (!c.can || c.can()), why: () => (level < c.skill ? `Needs skill ${c.skill} at your post; you have ${level}.` : c.why && (typeof c.why === 'function' ? c.why() : c.why)) }))
    .map(c => (c.opinion === undefined ? c : opinionGate(c))).filter(Boolean);  // a choice that needs someone's regard (captains.js)
  G.dialog = { event: ev, choices };
  Mods.emit('eventOpened', ev);
  if (G.transit) G.transit.event = ev;  // pauses the transit timer
  UI.showEvent(ev, choices);
}

// Scenes waiting their turn (#1096). A landing's handlers hand their scenes to offerScene with a rank instead of opening them; when every handler has
// run (landAt), they play in rank order, the order offered within a rank, none dropped and none written over. A scene offered while another is open
// waits in sceneQueue, which finishEvent opens after a scene's own follow-on (G.nextEvent). Not saved, as G.nextEvent is not.
const SCENE_RANK = { customs: 0, settle: 1, mourn: 2, turn: 3, business: 4, people: 5, ambient: 6 };  // the lock first; the run's settling up; a crewmate mourned; a story's turn; the run's own business; people; what the port brings
// At a port with a view (portview.js), a landing's scenes up to the mourning, and a story's turn, which comes once and sets its course (burn.md, What
// stops the burn), open at once; the rest wait on the view as offers (#1192, ports.md, A landing's scenes at a port with a view). Elsewhere they all open in
// turn, as before.
const SCENE_AT_ONCE = SCENE_RANK.turn;
let sceneQueue = [], landingScenes = null;
function queueScene(ev) { if (!ev) return; if (G.dialog) sceneQueue.push(ev); else openEvent(ev); }
function offerScene(rank, ev) { if (!ev) return; if (landingScenes) landingScenes.push({ rank: SCENE_RANK[rank], kind: rank, ev }); else queueScene(ev); }
const landingSceneCount = () => (landingScenes ? landingScenes.length : 0);
function landingScenesOpen() { if (!G.dialog) sceneQueue = []; landingScenes = []; }  // with nothing open, anything still queued is a game before this one's
function landingScenesPlay() {
  const planet = currentPlanet(), view = !!portLayout(planet), back = portOffersBack(planet);  // people's offers that lapsed here before come round again (portview.js)
  // without a view the mourning is among the people and a story's turn among what the port brings, in their handlers' turns, as before (#1096)
  const key = x => (view ? x.rank : x.kind === 'mourn' ? SCENE_RANK.people : x.kind === 'turn' ? SCENE_RANK.ambient : x.rank);
  const list = [...(landingScenes || []), ...back.map(o => ({ rank: SCENE_RANK.people, kind: 'people', ev: o.ev }))].sort((a, b) => key(a) - key(b));
  landingScenes = null;
  for (const x of list) if (view && x.rank > SCENE_AT_ONCE) portOfferPut(x.kind, x.ev, planet); else queueScene(x.ev);
}

function chooseEvent(i) {
  if (dockShown()) G.dock = dockChose(G.dock, G.dialog.choices[i].dock);  // the dock's result page (dock.js, #940)
  const c = G.dialog.choices[i], result = G.dialog.event.personal ? c.run() : hiredFunds(() => c.run());  // a hired hand's burn events spend the ship's money, not theirs; their own affairs, their own
  return c.role && !c.keep ? result.replace(/\{crew\}/g, roleName(c.role)) : result;
}

function finishEvent() {
  if (dockShown()) G.cam = null;  // the scene at the dock is over: the port screen (dock.js, #940)
  G.dialog = null; G.dock = null;
  if (G.nextEvent) {  // a scene that leads straight into another
    const ev = G.nextEvent;
    G.nextEvent = null;
    return openEvent(ev);
  }
  if (sceneQueue.length) return openEvent(sceneQueue.shift());  // one waiting its turn (#1096)
  if (G.mode === 'landed') return storyNextScene() || UI.show();  // back to the spaceport after a story scene
  if (G.mode === 'hail') G.mode = 'flight';
  else if (G.transit) G.transit.event = null;
  UI.hide();
}

// ---------- rendering ----------

function wrapText(text, maxW) {
  const lines = [];
  let line = '';
  for (const word of text.split(' ')) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = word; } else line = test;
  }
  if (line) lines.push(line);
  return lines;
}

// A translucent panel with a clipped corner, like the port screen's buttons.
// The canvas twin of the panels' glass (style.css, --glass): a clipped-corner plate, the line, and the accent glow from
// the top edge.
function glassPanel(x, y, w, h) {
  const c = 10;
  ctx.beginPath();
  ctx.moveTo(x, y); ctx.lineTo(x + w - c, y); ctx.lineTo(x + w, y + c); ctx.lineTo(x + w, y + h); ctx.lineTo(x, y + h); ctx.closePath();
  ctx.fillStyle = 'rgba(11,17,27,0.86)';
  ctx.fill();
  const glow = ctx.createLinearGradient(0, y, 0, y + 28);
  glow.addColorStop(0, 'rgba(127,180,255,0.10)'); glow.addColorStop(1, 'rgba(127,180,255,0)');
  ctx.fillStyle = glow;
  ctx.fill();
  ctx.strokeStyle = '#22384f';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function transitPanel(x, y, w, h, title) {
  glassPanel(x, y, w, h);
  ctx.fillStyle = '#7fb4ff';
  ctx.fillRect(x, y, 3, h);
  ctx.font = `600 12px ${LABEL_FONT}`;
  ctx.fillStyle = '#8fb0d0';
  ctx.textAlign = 'left';
  ctx.fillText(title, x + 12, y + 16);
  ctx.font = '12px "IBM Plex Mono", monospace';
}

// The route strip: origin, destination, the flip, and where we are.
function drawRoute(cx, y, barW, progress, arrive = null) {
  const t = G.transit, bx = cx - barW / 2;
  const dot = (x, sid) => {
    const place = placeOf(sid); ctx.fillStyle = place.site ? place.color : place.planets[0].color;  // a site has no planets (sites.js)
    ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(207,227,255,0.5)'; ctx.stroke();
  };
  ctx.lineCap = 'round';
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#1a2533';
  ctx.beginPath(); ctx.moveTo(bx, y); ctx.lineTo(bx + barW, y); ctx.stroke();
  const g = ctx.createLinearGradient(bx, 0, bx + barW, 0);
  g.addColorStop(0, '#3d6fb8'); g.addColorStop(1, '#9fd0ff');
  ctx.strokeStyle = g;
  ctx.beginPath(); ctx.moveTo(bx, y); ctx.lineTo(bx + barW * progress, y); ctx.stroke();
  ctx.lineCap = 'butt';
  ctx.lineWidth = 1;
  // The flip point.
  ctx.fillStyle = '#56687a';
  ctx.fillRect(cx - 1, y - 8, 2, 16);
  ctx.font = `600 12px ${LABEL_FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('FLIP', cx, y + 20);
  dot(bx, G.state.systemId);
  dot(bx + barW, t.to);
  // The contract's due date (#686): said under the far end, in the warn color once the arrival is past it, with a tick on the bar where it falls inside the trip.
  const run = hired() && heldContract(hired()), due = run ? run.due : null;
  if (due !== null) {
    const late = transitEta(t) > due, at = (due - (run.day !== undefined ? run.day : G.state.day)) / t.days;
    ctx.fillStyle = late ? '#ff9a3c' : '#9ab';
    if (at > 0 && at < 1) ctx.fillRect(bx + barW * at - 1, y - 8, 2, 16);
    ctx.textAlign = 'right';
    ctx.fillText(`due ${dateOf(due)}`, bx + barW, y + 20);
  } else if (arrive) {  // no contract: the arrival in its place (a phone's bar, which has no dates line)
    ctx.fillStyle = '#9ab'; ctx.textAlign = 'right'; ctx.fillText(arrive, bx + barW, y + 20);
  }
  // Our ship: a chevron pointing the way the drive faces.
  const sx = bx + barW * progress, dir = t.flipped ? -1 : 1;
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.moveTo(sx + 6 * dir, y); ctx.lineTo(sx - 4 * dir, y - 5); ctx.lineTo(sx - 4 * dir, y + 5); ctx.closePath(); ctx.fill();
}

// A line cut to maxW in the current font, with an ellipsis where it was cut.
function fitLine(text, maxW) {
  if (ctx.measureText(text).width <= maxW) return text;
  let lo = 0, hi = text.length;
  while (lo < hi) { const m = Math.ceil((lo + hi) / 2); if (ctx.measureText(`${text.slice(0, m).trimEnd()}...`).width <= maxW) lo = m; else hi = m - 1; }
  return `${text.slice(0, lo).trimEnd()}...`;
}

// The scene dialog in the burn view's dock (burnLayout's dock box, in viewport px), as tall as its content up to the dock's height, or out
// of it when dock is null. Written only when it changed, so a resize with the dialog open follows on the next frame.
function dockEventPanel(el, dock) {
  const want = dock ? { '--dock-x': dock.x, '--dock-y': dock.y, '--dock-w': dock.w, '--dock-h': dock.h } : {};
  let moved = el.classList.contains('docked') !== !!dock;
  for (const k of ['--dock-x', '--dock-y', '--dock-w', '--dock-h']) {
    const v = k in want ? `${Math.round(want[k])}px` : '';
    if (el.style.getPropertyValue(k) !== v) { moved = true; if (v) el.style.setProperty(k, v); else el.style.removeProperty(k); }
  }
  el.classList.toggle('docked', !!dock);
  return moved;
}

// The bar over the ship: the ship and the route at the left, the route strip with its flip and the dates in the middle, and the speed
// over the drive's pull at the right. A phone's bar is too narrow for three columns, so it stacks them over the strip.
function drawBurnBar(b, dates, progress) {
  const t = G.transit, st = G.state, s = burnState(), label = px => `600 ${px}px ${LABEL_FONT}`, mono = px => `${px}px "IBM Plex Mono", monospace`;
  const put = (str, x, y, font, color, align = 'left', maxW = Infinity) => { ctx.font = font; ctx.fillStyle = color; ctx.textAlign = align; ctx.fillText(fitLine(str, maxW), x, y); };
  const width = (str, font) => { ctx.font = font; return ctx.measureText(str).width; };
  glassPanel(b.x, b.y, b.w, b.h);
  const title = `${shipTitle().toUpperCase()} IN TRANSIT`;
  const local = t.to === st.systemId && st.route && st.route.dock;  // a run inside one system (Earth to Luna) names the ports, not the system twice (#854)
  const route = local ? `${st.planet}  >  ${st.route.dock}` : `${system().name}  >  ${placeOf(t.to).name}`;
  const pull = s.phase === 'FLIP' ? 'FLIP: drive off, weightless' : `${s.phase}: ${s.g.toFixed(2)} g thrust`, hot = Math.min(1, s.v / s.peak || 0);
  const speedColor = `rgb(${Math.round(150 + 90 * hot)},${Math.round(200 + 40 * hot)},255)`;
  const secs = Math.max(0, Math.ceil(realLeft(t, G.speed, burnSpeed()))), mss = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;  // real time left at the chosen speed (#992)
  const pace = !G.speed ? 'paused' : burnRate(t, G.speed, burnSpeed()) !== G.speed ? 'flip' : G.speed > 1 ? `${G.speed}x` : '';  // the speed, or the flip's slow motion
  const clock = `${mss} remaining${t.event ? ' (paused)' : pace ? ` ${pace}` : ''}`, short = `${mss}${t.event ? ' paused' : pace ? ` ${pace}` : ''}`;  // the short one beside the speed on a phone
  const L = b.x + 14, R = b.x + b.w - 14;
  if (b.w >= 560) {
    const leftW = Math.min(b.w * 0.28, Math.max(width(route, label(18)), width(title, label(12))));
    const cw = dates ? 0 : width('88:88 paused', mono(12)) + 10;  // without the dates line the clock goes beside the speed
    const rightW = Math.max(width('88,888 km/s', `600 20px "IBM Plex Mono", monospace`) + cw, width('FLIP: drive off, weightless', mono(12)));  // the widest each can read, so the strip does not jump
    put(title, L, b.y + (dates ? 22 : 18), label(12), '#7fb4ff', 'left', leftW);
    put(route, L, b.y + (dates ? 46 : 40), label(18), '#e6f0ff', 'left', leftW);
    put(fmtKms(s.v), R, b.y + (dates ? 28 : 24), `600 20px "IBM Plex Mono", monospace`, speedColor, 'right');
    if (!dates) put(short, R - width(fmtKms(s.v), `600 20px "IBM Plex Mono", monospace`) - 10, b.y + 24, mono(12), '#9ab', 'right');
    put(pull, R, b.y + (dates ? 46 : 41), mono(12), '#8fb0d0', 'right');
    const x0 = L + leftW + 32, x1 = R - rightW - 32;
    drawRoute((x0 + x1) / 2, b.y + (dates ? 20 : 18), x1 - x0, progress);
    // Out to the columns' edges; the clock first, so a cut takes the dates. A tablet (the HUD strip, which shows today's date) says the
    // arrival before today's, so a cut takes today's.
    const now = dateOf(transitNow(t)), eta = dateOf(transitEta(t)), line = G.hudW ? `${clock} - ${now}, arriving ${eta}` : `${clock} - arriving ${eta}, today ${now}`;
    if (dates) put(line, (x0 + x1) / 2, b.y + 58, mono(12), '#9ab', 'center', x1 - x0 + 56);
  } else if (dates) {  // a phone: the title and the clock and speed, the route and the pull, then the strip; no room for the dates (today's is on the HUD strip)
    const sw = width(fmtKms(s.v), `600 15px "IBM Plex Mono", monospace`), cw = width(short, mono(12)), gw = width(pull, mono(12));
    const arr = `arr. ${dateOf(transitEta(t))}`, aw = width(arr, mono(12)), beside = R - L - sw - cw - aw - 34 >= 100;  // beside the clock while the title keeps 100 px
    put(title, L, b.y + 16, label(12), '#7fb4ff', 'left', R - L - sw - cw - 24 - (beside ? aw + 10 : 0));
    put(short, R - sw - 10, b.y + 16, mono(12), '#9ab', 'right');
    if (beside) put(arr, R - sw - cw - 20, b.y + 16, mono(12), '#9ab', 'right');
    put(fmtKms(s.v), R, b.y + 16, `600 15px "IBM Plex Mono", monospace`, speedColor, 'right');
    put(route, L, b.y + 33, label(14), '#e6f0ff', 'left', R - L - gw - 12);
    put(pull, R, b.y + 33, mono(12), '#8fb0d0', 'right');
    drawRoute((L + R) / 2, b.y + 45, R - L - 12, progress, beside ? null : arr);  // else under the strip's far end, where there is no due date
  } else {  // a short phone: the route, the clock and the speed over the strip
    const sw = width(fmtKms(s.v), `600 15px "IBM Plex Mono", monospace`), cw = width(short, mono(12));
    put(route, L, b.y + 15, label(14), '#e6f0ff', 'left', R - L - sw - cw - 24);
    put(short, R - sw - 10, b.y + 15, mono(12), '#9ab', 'right');
    put(fmtKms(s.v), R, b.y + 15, `600 15px "IBM Plex Mono", monospace`, speedColor, 'right');
    drawRoute((L + R) / 2, b.y + 25, R - L - 12, progress);
  }
  ctx.textAlign = 'left';
}

// The ship's log for a burn (it was the canvas box at the bottom left; now the HUD sidebar and the Comms sheet draw it): what the owner has on the books, then what is aboard. The
// carried contract (#686) is the captain's log line: the load, the shipper, the due date, and whether the ship is on time for it. Reads only what it is given.
function shipLogLines(st, t, carried, crewNames = []) {
  const log = [], owner = roleOf(st.hired).canTrade;
  for (const m of st.missions) log.push(`${m.title} (due ${dateOf(m.deadline)})`);
  if (owner) {  // the owner's books: the empty-missions line and the crew (named by the caller)
    if (!st.missions.length) log.push('No active missions.');
    if (crewNames.length) log.push(`Crew: ${crewNames.join(', ')}`);
  }
  const held = COMMODITIES.filter(c => st.cargo[c.id] > 0).map(c => `${st.cargo[c.id]}t ${c.name}`);
  if (carried) {
    const lateBy = transitEta(t) - carried.due;
    log.push(`${carried.tons}t ${goodName(carried.good)} for ${carried.shipper}, due ${dateOf(carried.due)}, ${lateBy > 0 ? `late by ${dayWord(lateBy)}` : 'on time'}`);
  } else log.push(`Cargo: ${held.length ? held.join(', ') : 'empty'}`);
  return log;
}

// The log for the burn in progress, or none: the one place the lines are read from the game (the HUD and the Comms sheet ask here).
const burnShipLog = () => (G.transit ? shipLogLines(G.state, G.transit, hired() && heldContract(hired()), crewMembers().map(c => `${fullName(c)} (${ROLE_NAMES[c.role]})`)) : []);

// The burn view, laid out by burnLayout (burnlayout.js): the bar of the route and the burn on top, the ship cutaway as the stage, and over the
// ship's bottom left the comms lines, fading, and the tutorial's prompt. The Menu and map buttons and the bridge keys are DOM below.

// A star streak's fill along its length (#1121), from 0 to 1: the head, body and tail as hard bands, each fainter, warmer as the ship goes
// faster (hot, 0 to 1, in sixteenths). Drawn with the star's own brightness as the alpha. Kept, one for each sixteenth.
const STREAK_FILLS = new Map();
function streakFill(ctx, hot) {
  const q = Math.round(hot * 16) / 16;
  let g = STREAK_FILLS.get(q);
  if (!g) {
    g = ctx.createLinearGradient(0, 0, 1, 0);
    for (let i = 0; i < 3; i++) {
      const c = `rgba(${200 + 40 * q * (1 - i / 3)},${215 + 30 * q * (1 - i / 3)},255,${0.85 - i * 0.28})`;
      g.addColorStop(i / 3, c); g.addColorStop((i + 1) / 3, c);
    }
    STREAK_FILLS.set(q, g);
  }
  return g;
}
function drawTransit(W, H) {
  const viewW = W - G.hudW, cy = H / 2, t = G.transit;
  const narrow = !G.hudW;  // the HUD strip on top
  const progress = Math.min(1, 1 - t.left / t.total);
  const panel = t.event && document.querySelector('#panel.event');
  const dialogSize = panel ? { h: panel.scrollHeight + panel.offsetHeight - panel.clientHeight } : null;  // the content and the panel's border, which max-height includes (border-box)
  const prompt = tutorialPrompt(viewW - 2 * BURN_GUTTER - 16);  // the tutorial's prompt, at its box's width inside the ship (burnlayout.js)
  const L = burnLayout(W, H, G.hudW, narrow, dialogSize, prompt ? prompt.h : 0), shipBox = L.ship;
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#03060f'); bg.addColorStop(1, '#070b18');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, viewW, H);
  // Faint glow of the destination ahead of us, and the sun behind.
  const glow = (x, y, r, color) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  };
  glow(viewW * 0.92, cy - H * 0.2, H * 0.55, 'rgba(60,90,160,0.16)');
  glow(viewW * 0.05, cy + H * 0.3, H * 0.45, 'rgba(160,110,60,0.08)');

  // Stars streak with our speed: longest at the midpoint, with a fading tail, and a few long lines when we are really moving. They turn
  // with the ship about the cutaway's centre (0 before the flip, half a turn after), wrapped so they fill the view at any angle.
  const speed = 0.05 + Math.sin(Math.PI * progress) * 0.6, still = Settings.reduceMotion, hush = still ? 1 : streakHush(t.days, progress);  // quieter at the flip (burnspeed.js, #962); reduced motion as it was
  const a = t.angle + Math.PI / 2, ca = Math.cos(a), sa = Math.sin(a), ox = shipBox.x + shipBox.w / 2, oy = shipBox.y + shipBox.h / 2, wrap = (v, m) => ((v % m) + m) % m;
  const behind = (x, y) => x > shipBox.x && x < shipBox.x + shipBox.w && y > shipBox.y && y < shipBox.y + shipBox.h;
  const m = ctx.getTransform(), ra = m.a * ca + m.c * sa, rb = m.b * ca + m.d * sa, rc = m.c * ca - m.a * sa, rd = m.d * ca - m.b * sa;  // the turn, once for every streak (#1117)
  const streak = (x, y, draw, k = 1) => {  // draw(dim): dim is how bright a streak is where it passes behind the ship; k: its length's scale along it
    const dx = x - ox, dy = y - oy, px = wrap(ox + dx * ca - dy * sa, viewW), py = wrap(oy + dx * sa + dy * ca - farShift(G.cam), H);  // the far layer, wrapped with them (#1448)
    ctx.setTransform(ra * k, rb * k, rc, rd, m.a * px + m.c * py + m.e, m.b * px + m.d * py + m.f); draw(still || !behind(px, py) ? 1 : 0.4);
  };
  const hot = Math.min(1, speed * 1.4), fill = streakFill(ctx, hot), alpha = ctx.globalAlpha;
  ctx.fillStyle = fill;
  for (const s of G.transitStars) {  // one rectangle each, its length the unit: the head, body and fainter tail are the fill's bands (#1121)
    const len = Math.max(s.z * 2, speed * s.z * s.z * (still ? 8 : 110) * hush), w = s.z > 0.7 ? 2 : 1;
    streak(s.x * viewW, s.y * H, dim => { ctx.globalAlpha = alpha * s.z * hush * dim; ctx.fillRect(0, 0, 1 + 1 / len, w); }, len);
  }
  ctx.globalAlpha = alpha;
  if (!still && speed > 0.2) {
    for (let i = 0; i < 26; i++) {
      const lane = (i * 0.618033) % 1, rate = 0.5 + (i % 5) * 0.22, phase = (i * 0.37 + G.time * speed * 0.35 * rate) % 1, len = speed * (120 + (i % 4) * 70) * hush;
      streak(viewW * (1 - phase), shipBox.y + lane * shipBox.h, dim => { ctx.fillStyle = `rgba(150,195,255,${Math.min(0.3, (speed - 0.2) * 0.5) * hush * dim})`; ctx.fillRect(0, 0, len, 1); });  // across the ship's band, clear of the bar and the keys
    }
  }
  ctx.setTransform(m);

  // The destination ahead, growing with progress: one 40px sprite drawn scaled, lit from the sun behind us. In the ship box's top right,
  // behind the nose, drawn first so the hull covers it. Not on a narrow screen, where the ship takes the box's width.
  let destBox = null;
  if (!narrow) {
    const place = placeOf(t.to), dest = place.site ? siteBody(place, 40) : place.planets[0], dx = shipBox.x + shipBox.w - 56, dy = shipBox.y + 44, k = (8 + 32 * progress) / 40;  // a site is drawn as its rock (sites.js)
    ctx.save(); ctx.translate(dx, dy); ctx.scale(k, k);
    drawBody({ name: dest.name, color: dest.color, r: 40 }, 0, 0, { sun: { angle: Math.PI, strength: 1 } });
    ctx.restore();
    destBox = { x: dx - 40, y: dy - 40, w: 80, h: 80 };
  }

  // Our ship in cutaway, with everyone aboard (shiplife.js), in the box the layout gives it; the camera keeps the hand in the part a
  // docked dialog leaves clear.
  drawCutaway(shipBox, L.clear);
  G.burnBoxes = { bar: L.bar, ship: shipBox };  // where each block was drawn, for the taps and the tests (#262)
  if (L.dock) Object.assign(G.burnBoxes, { dock: L.dock, clear: L.clear });  // a scene's dock (the frame puts the dialog in it) and the ship it leaves clear
  if (destBox) G.burnBoxes.dest = destBox;
  drawBurnBar(L.bar, L.datesLine, progress);

  // Over the bottom left of the ship, in the part a scene's dialog leaves clear: the tutorial's prompt (tutorial.js draws it, #735; hidden while a
  // scene is open, which is what to read then), and above it the newest comms lines, fading (commsShown, burnlayout.js; 2026-11-12).
  const clear = L.clear;
  if (prompt && !L.dock) G.burnBoxes.tutorial = L.tutorial;
  const shown = commsShown(t.comms, t.commsAt, G.time), base = (prompt && !L.dock ? L.tutorial.y : clear.y + clear.h) - 12, lineW = Math.min(clear.w - 24, 760);
  if (!shown.length || lineW < 160) return;
  ctx.save(); ctx.font = '13px "IBM Plex Mono", monospace'; ctx.textAlign = 'left'; ctx.shadowColor = '#000'; ctx.shadowBlur = 3;
  shown.forEach((m, i) => {
    const line = fitLine(m.text, lineW), y = base - (shown.length - 1 - i) * 18;
    ctx.globalAlpha = m.alpha; ctx.shadowBlur = 0; ctx.fillStyle = 'rgba(6,13,22,0.7)'; ctx.fillRect(clear.x + 6, y - 13, ctx.measureText(line).width + 12, 18);  // a dark strip, so it reads over any room
    ctx.shadowBlur = 3; ctx.fillStyle = m.text.startsWith('[Market]') ? '#ffcf7f' : '#d7e2ee';
    ctx.fillText(line, clear.x + 12, y);
  });
  ctx.restore();
  G.burnBoxes.comms = { x: clear.x + 6, y: base - shown.length * 18 + 5, w: lineW + 12, h: shown.length * 18 };
}
