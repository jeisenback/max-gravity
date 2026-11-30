'use strict';

// The bar at every port: a Bar tab with the room's mood (from local conditions, the
// feeds, and your crew), a few patrons to talk to, people you already know who are
// in town, and crew looking for a ship. Strangers become people you know once you
// deal with them (st.people), so they can turn up again. Loaded before game.js;
// only calls into it at runtime.

const DRINK = 200, CARDS = 2000;

const BARS = {
  'Hermes Foundry': [
    'The Heat Sink',
    'The company\'s bar, two decks under the quarters, open by the company\'s clock. The hazard crews drink at the long tables, most of them two years into a two-year contract and renewing. The fin crews have the corner by the door. The prices are on a board in company scrip, and the call booth at the back is metered by the minute.'
  ],
  'Earth': [
    'The Gravity Well',
    'Off the market on the Ring: a long copper counter, travel posters from a dozen ports curling on the walls, and the drinks priced in scrip and in trade notes. A drink is two hundred. It fills at the yard\'s shift change.'
  ],
  'Luna': [
    'Copernicus Lounge',
    'By the public pads. Pact officers in civilian jackets have the front tables, and the dust towns\' day hands have the back ones, with the dust still on their boots. A window behind the bar looks out on the drydocks and, past them, Earth. At the front, people keep their voices down.'
  ],
  'Mars': [
    'The Red Line',
    'In the hub. The bar top is one slab of basalt, and someone has chalked a countdown on the wall: DAYS UNTIL THE FIRST RAIN. It goes down by one every morning. The talk at the bar is the air bill and the water share, and who\'s been cut.'
  ],
  'Phobos Yards': [
    'Dry Dock',
    'A bar with a window on the yard: gantries, and the ribs of a half-built hull. There\'s next to no weight here. The stools have straps, the drinks come in bulbs with clips, and everyone keeps a hand on the rail along the bar. The shipwright families sit by the window, and the transfer-dock hands by the door.'
  ],
  'Ceres Station': [
    'The Warren',
    'Three deep at the bar at a shift change, and louder when the yard crews come down the long stair. The water ration is posted over the taps, with the price of a glass of water next to it. The floor tilts with the ring\'s curve, and the regulars lean with it.'
  ],
  'Ring Nine': [
    'Auntie Ade\'s',
    'A noodle counter with a still behind it, in a corner of an old cargo bay, under string lights and somebody\'s laundry. Day workers in off the Ceres shuttle sit on fuel drums. The menu is one board. Auntie feeds you before she asks your business, and then she asks it.'
  ],
  'Pallas Refinery': [
    'The Slag Heap',
    'The company\'s bar, by the shift blocks. The tables are cut from old casting molds, and there\'s a jacket on the wall for every crew that lost someone. The shifts change on the hour, and the room fills and empties with them. A round goes on your store account, against the next pay.'
  ],
  'The Hollows': [
    'The Chute',
    'A bar in an old ore chute, kept by Mags Fennimore: quilts on the rock, dominoes at the back, a fiddle played badly. Mags puts a cup of hot tea in front of you before she asks anything. Then she asks a great deal.'
  ],
  'The Rook': [
    'The Gallows',
    'The dock families\' bar, and their tables at the back. A sign over the counter says no weapons and no trouble, in a dozen languages. The bartenders are very polite. The dock takes a cut of any deal made in here, and the sign says that too.'
  ],
  'Boneyard': [
    'The Wreck Room',
    'Built inside the bridge of a dead ore hauler, in the hull of the family that towed it in. The captain\'s chair is still bolted to the floor, and the old registry plate is on the hatch. Salvage crews and tug hands trade word of fresh wrecks over coffee, and settle their shares at the bar.'
  ],
  'Ironheart': [
    'Co-op Hall',
    'Half bar, half the co-op\'s meeting hall, with a long table down the middle and the assays pinned on the wall. Most nights there\'s a session, and it takes as long as it takes. The members vote. The families on worked-out claims sit along the wall, with their drinks on the co-op\'s account. Children sit at the back.'
  ],
  'Juno Commons': [
    'The Greenhouse',
    'Tables among the tomato vines in one of the greenhouse rings. The air is warm and wet and smells of leaves. The members\' families have the tables under the lemon trees. The new families, who have been here twenty years, have the ones by the door.'
  ],
  'Eros Old Town': [
    'The Last Strike',
    'In the lit half. Sepia holos of the boom years run on the walls, and the regulars are old enough to be in them. The trust\'s service charge for air, heat and light is printed on the back of the menu.'
  ],
  'Ganymede': [
    'Harvest Moon',
    'A skylight full of Jupiter, with the mirror arrays under it. Leasehold families at the tables, and seasonal hands from the bunkhouses at the bar. The drinks are made from what came in that week: peach, pear, honey. The leaseholders watch how you pay.'
  ],
  'Europa': [
    'The Crack',
    'A dock canteen that serves drinks after the shift. Water Authority staff sit at one end, with the blue pin on their collars. The hose crews sit at the other, still in their insulated jackets, some with their fingertips taped. The walls sweat. Under it all, the ice hums.'
  ],
  'Titan': [
    'Orange Sky',
    'Long tables under a window of slow amber rain. The scientists sit at one end and the support crews at the other, and the middle is wherever the gossip is. A visitor gets a seat in the middle, for the news and any fresh vegetables they brought.'
  ],
  'Enceladus': [
    'Geyser Bar',
    'Six stools in the dock module, and a window onto the plumes. The bartender is also the dock crew\'s slot clerk, and the queue for water slots is chalked on the wall behind the bottles. The dock families say very little. The haulers say more, mostly about the queue.'
  ],
  'Triton Outpost': [
    'The Long Night',
    'The settlement\'s one bar, in the main dome: the last bar in the solar system, according to a hand-painted sign. Everyone here knows everyone\'s business. The talk is the next supply ship, and what the carrier is charging this time.'
  ]
};


const OPENERS = {
  talkative: [
    'They\'re halfway through a story when you sit down, and start it again for you from the top.',
    '"You\'re off a ship? Which?" They don\'t wait. "I did six years on a bulk carrier. Don\'t, ever."',
    'They\'ve been talking to the bartender, and turn to you without stopping.'
  ],
  nervous: [
    'They keep looking at the departures board behind the bar.',
    'They move their bag off the stool for you, and then hold it on their lap.',
    'They\'ve torn the label off their bottle in strips and started on the coaster.'
  ],
  generous: [
    'They push the bowl of nuts your way.',
    '"I ordered two by mistake," they say, and slide one over.',
    'They\'re splitting a plate of dumplings with whoever sits down, which is you.'
  ],
  greedy: [
    'They\'re going down a pay slip line by line, with a pen.',
    '"What\'s the day rate on your ship?" they ask, before your name.',
    'They ask the bartender what the second round costs before they\'ve finished the first.'
  ],
  pious: [
    'There\'s a prayer cord round their wrist, worn smooth.',
    'They say a few words over the glass before they drink.',
    'They have a small book open on the bar, and close it on a finger to keep the place.'
  ],
  rude: [
    '"That one\'s taken." It isn\'t.',
    'They look at you, and then at the empty stools further down.',
    '"If you\'re selling something, no."'
  ],
  curious: [
    '"What are you on? What\'s she burn?" they ask, before you\'ve sat down.',
    'They want to know where you came in from, how long it took, and what the dock charged.',
    'They read the patch on your jacket and ask what it\'s for.'
  ],
  drunk: [
    'They\'re a few drinks ahead of you, and pleased about it.',
    'They call you by someone else\'s name, and then decide that\'s fine.',
    'They hold up a finger for you to wait, finish telling the bartender something, and lose it.'
  ],
  secretive: [
    'They turn their terminal face down when you sit.',
    'They ask where you\'re in from, and when you ask back, they say "Around."',
    'They pay for each drink as it comes, in cash.'
  ],
  kind: [
    '"Have you eaten?" they ask. "The soup\'s all right here."',
    'They pour you a glass of water from their jug before they say anything.',
    'They move along the bench to make room, and move their coat.'
  ],
  brave: [
    'There\'s a new burn scar up one forearm, still pink.',
    'They did an outside job on a hull this morning and are still in the undersuit.',
    'They have a fresh dressing on one hand. "Clamp," they say. "My fault. I\'d do it the same."'
  ],
  homesick: [
    'They\'re watching a message on their terminal, an old woman talking in a kitchen. They play it again.',
    'They have a photo taped inside the lid of their lunch tin, and the lid is open.',
    '"Where\'s home?" they ask, and tell you theirs before you can answer.'
  ]
};

const SECRET_TALK = {
  contraband: [
    'keeps their voice down: "If you ever need something moved and not looked at, I know people."',
    'asks whether your hold gets inspected at every port, or just some.'
  ],
  wanted: [
    'goes quiet when a patrol officer comes in, and looks at their drink until the officer leaves.',
    'stops talking every time the door opens.'
  ],
  ill: [
    'coughs into their sleeve. "Recyclers on my last ship," they say. "It\'ll pass."',
    'coughs, and folds the cloth away before you can see it.'
  ],
  spy: [
    'asks a lot about your routes, and says nothing about theirs.',
    'asks small, exact things: which ports, which days, how long you sat in the queue.'
  ],
  debt: [
    'says, three drinks in, that they owe more than they\'ll make this year, and not to a bank.',
    'checks their messages, and puts the terminal away without answering any.'
  ]
};

const CREW_AT_BAR = {
  engineer: [
    '{n} is drawing the coolant loop on a napkin for a yard engineer, who keeps taking the pen.',
    '{n} has found the one other engineer in here. They\'re comparing what their yards charge for a pump seal.',
    '{n} is reading the port\'s spares list on their terminal and doesn\'t look up.',
    '{n} has been handed a spanner by the bartender and is under the tap.',
    '{n} is asking a dock hand which yard here does honest work, and writing down the answer.',
    '{n} is nursing a coffee and going through the ship\'s maintenance log.'
  ],
  pilot: [
    '{n} is at the window, watching a freighter on its approach, and doesn\'t like it.',
    '{n} and another pilot are arguing about lane times, with their hands.',
    '{n} is reading the traffic notices on the board by the door.',
    '{n} is telling a story about a docking, and the docking gets harder each time.',
    '{n} is asking around about the pilotage fee here, and how long the queue is.',
    '{n} is losing at darts and blaming the spin.'
  ],
  gunner: [
    '{n} is arm-wrestling a docker, and winning.',
    '{n} sits where they can see the door.',
    '{n} is at a table with an old navy hand. Neither has said much. Both are on their second.',
    '{n} has won a small bet on the darts and won\'t take the money.',
    '{n} is reading the insurers\' notices on the board, the ones about the lanes.',
    '{n} is telling a quiet story about a jammed feed and a captain who never found out.'
  ],
  quartermaster: [
    '{n} is going round the room and not buying anyone a drink.',
    '{n} is haggling with the bartender over a case of something.',
    '{n} is making a list on the back of a receipt.',
    '{n} is talking to a grain broker. A price has come up twice.',
    '{n} is reading the market board on their terminal and frowning at one line.',
    '{n} has a bag of dried figs from the market and is handing them round.'
  ],
  slicer: [
    '{n} is doing something to the bar\'s music, and nobody has noticed yet.',
    '{n} is on their terminal with their back to the room.',
    '{n} is showing the bartender why the till keeps freezing.',
    '{n} is watching the port\'s traffic board on a very small screen.',
    '{n} is fixing a docker\'s terminal for the price of a drink.',
    '{n} is at the end of the bar, reading.'
  ],
  medic: [
    '{n} is cleaning a cut on a docker\'s hand with the bar\'s first-aid kit.',
    '{n} is having one drink and watching how much everyone else has.',
    '{n} has been cornered by somebody with a rash.',
    '{n} is telling a table of dockers to drink some water.',
    '{n} is asking the bartender where the clinic is, and what it charges.',
    '{n} is showing the bartender how to dress a burn, with a napkin.'
  ]
};

// What happens at the table, so the same four doors do not open onto the same rooms. Variants are picked by the person (a hash of
// their name, so no random draw) where they are about who someone is, and at random where they are about the night.
const WORK_GROUP = [[/dock|rigger|salvag|miner|ore |ice |haul|crane|freight/i, 'hands'], [/engineer|tech|weld|chemist|hydro|model|architect|mechanic/i, 'tech'], [/navy|veteran|pilot|guard|officer/i, 'service']];
const BAR_WORK = {
  hands: [
    '"Twelve hours. Two on the crane, ten waiting for the crane," {n} says. "They pay the waiting at half." They hold up their terminal with the pay slip on it.',
    '{n} shows you a hand with two fingers that don\'t close all the way. "Clamp," they say. "Supervisor signed it off as checked." They don\'t say his name.',
    '"There\'s a union on the next dock over," {n} says. "Not on ours. Ours pays a bit more, so there won\'t be."'
  ],
  tech: [
    '"The board wants four hundred to renew my licence," {n} says. "Every three years. It\'s the same exam I passed."',
    '{n} puts a pump seal on the bar. "Rated for two years. That came out at eight months." They put it back in their pocket.',
    '"Half the job\'s the log," {n} says. "If it isn\'t in the log you didn\'t do it. If it is, you did it wrong."'
  ],
  service: [
    '{n} did nine years in the navy and won\'t say where. They\'ll say the food was better than this.',
    '"Guard contract. Ninety days, renewable," {n} says. "It\'s been renewed four times. Every time it\'s ninety days."',
    '"They keep your record," {n} says. "Every posting, every mark. I\'ve got one mark, from my second year. It\'s still the first thing anyone reads."'
  ],
  other: [
    '"It\'s the hours, mostly," {n} says. "And the people. Mostly the hours."',
    '"I wasn\'t going to do this for long," {n} says. "That was nine years ago."',
    '{n} tells you about a shipment logged to the wrong bay, and who got the mark for it, which was them. "It was the system\'s mistake," they say. "The system doesn\'t have a record."'
  ]
};
const BAR_SILENCE = [
  'You sit with {n} and neither of you says anything. After a while {n} pushes the bowl along the bar toward you.',
  'You share the table. {n} reads something on their terminal, and you watch the room. Twenty minutes go by.',
  '{n} turns the glass a quarter turn on the bar, and again. You don\'t ask.',
  'Neither of you has anywhere to be. When you stand to go, {n} lifts a hand without looking up.'
];
const BAR_PLACE = [
  '"{bar}\'s been here longer than the owners," {n} says. "They\'re the third lot. It\'s the same bartender."',
  '"Don\'t have the fish," {n} says. "The bartender says it\'s from a tank. Ask which tank."',
  '{n} points out the table where the agency man sits on Fridays, when he does the sign-ons.',
  '"They put the prices up when a big ship\'s in," {n} says. "There\'s a board. Look, they\'ve changed it since you sat down."',
  '"They tried to close {bar} twice," {n} says. "The first time the regulars paid the rent. The second time nobody could find the owner."'
];
const BAR_CARD_WIN = [
  'Three hands, slow and close. On the last one you take {cr} cr off {n}, who says you were counting.',
  '{n} plays fast and bets on everything. You wait them out, and take {cr} cr.',
  'You let {n} talk, and they talk themselves into a bad bet. {cr} cr.',
  'The cards run your way. {n} changes seats, then decks. {cr} cr to you.'
];
const BAR_CARD_LOSE = [
  '{n} takes {cr} cr off you, and spends some of it on your next drink.',
  '{n} plays like someone who learned on long watches, slow and never in a hurry. {cr} cr, and you can\'t find where you went wrong.',
  'You have the better hand most of the night, and not at the end. {cr} cr.',
  '{n} shows you their last hand. You\'d have folded it. {cr} cr.'
];
const BAR_HOME_TALK = [
  '"{home}?" {n} shrugs. "My mum\'s still there. My sister. She sends a message every week, and every week it\'s the lease." They drink. "It went up again."',
  '"I send most of it home," {n} says. "My kids are with my mother. The little one thinks I live in the terminal."',
  '{n} plays you a message from {home}: an old man in a kitchen, reading out the football scores. "My dad. He records them twice, in case the first one doesn\'t go."',
  '"I\'ll go back when the lease comes up," {n} says. "If they renew it. They don\'t renew many."'
];
const BAR_BLESS = [
  '{n} asks the ship\'s name, and says a few words over it, quietly, in a language you don\'t know. Then they touch your hand.',
  '{n} takes a cord from their wrist, knots it three times, and gives it to you for the ship. "Hang it by the lock," they say. "It won\'t stop a rock."',
  '{n} doesn\'t close their eyes. They say it in an ordinary voice, like directions: where the ship should go if it\'s lost, and who to ask.'
];
const BAR_LEAVE = [
  'You leave {n} to their drink.',
  'You nod, and {n} nods.',
  '"Safe burn," {n} says, to your back.',
  'You finish what\'s in your glass. {n} has already turned back to the bar.'
];
const BAR_DRINK_TALK = [
  '"{home}\'s all right," {n} says. "My dad\'s still in the same flat. The agency had my first eleven months before I saw a credit, so that\'s where the first year went." They order another.',
  '{n} shows you the deductions on their last pay slip: agency, berth, air, kit hire. "Kit hire," they say. "It\'s a pair of boots."',
  '{n} asks which agency you came through, and makes a face. "They held my pay for three ports once. Said the ship hadn\'t paid them yet."',
  '"Last ship paid us two weeks late," {n} says, "and took berth off us for the two weeks."',
  '{n} tells you about a captain they had who paid for the crew\'s relay slot on birthdays. "Only one I\'ve had who did."'
];

// What the person is like colors what they say: a line for each of their first two traits (70% of the time, else the shared pool),
// for the kinds of thing that used to be the same for everyone.
const BAR_TRAIT = {
  talkative: {
    win: '{n} talks all through the hand, mostly about their last captain, and bets without looking at their cards. You take {cr} cr.',
    lose: '{n} keeps talking, and keeps winning. "Sorry, was that a raise? That\'s {cr}, then."',
    drink: '{n} had the berth next to the recycler on their last ship. "Every forty minutes. You could set your watch by it." They think. "I did, actually."',
    leave: '"Oh, one more thing," {n} says, and it\'s three more things, and you\'re at the door before the last one.',
    quiet: '{n} lasts about a minute. "Sorry. Is this a quiet thing? I can do quiet." They last another minute.'
  },
  nervous: {
    win: '{n} plays small, folds early, and checks the time twice. You take {cr} cr.',
    lose: '{n} plays every hand the same careful way, and it works. They count the {cr} cr twice before they put it away.',
    drink: '{n} holds the glass in both hands. "My contract\'s up at the next port," they say. "They said they\'d tell me by now."',
    leave: '{n} half stands when you do, and sits again. "Right. Yes. Safe burn."',
    quiet: '{n} sits with their hands flat on the bar. After a while they stop checking the board.'
  },
  generous: {
    win: 'You take {cr} cr off {n}, who laughs and orders a round anyway.',
    lose: '{n} wins {cr} cr and tries to give half of it back. You won\'t take it, so they buy the drinks.',
    drink: '{n} won\'t let you pay. "I had a bosun who stood me drinks for a year while I was paying off the agency," they say. "I\'m still working through it."',
    leave: '{n} wraps the rest of the dumplings in a napkin and pushes them at you. "Take them. I\'ll only eat them."',
    quiet: '{n} slides the bowl across, and then their water.'
  },
  greedy: {
    win: '{n} watches the {cr} cr go across the table, and writes the figure on the back of a pay slip.',
    lose: '{n} takes the {cr} cr and counts it. "A pleasure," they say.',
    drink: '{n} knows the price of everything in here, and what it was last month. "The drinks went up four percent when the new berth fees came in," they say.',
    leave: '"Your round next time," {n} says.',
    quiet: '{n} does sums on a pay slip for twenty minutes, and at the end underlines one figure twice.'
  },
  pious: {
    win: '{n} touches the cord at their wrist before each hand, and loses {cr} cr to you anyway. "It isn\'t for cards," they say.',
    lose: '{n} wins {cr} cr and puts some of it in a separate pocket. "For the shrine."',
    drink: '{n} says a few words over the glass. "My mother says it over the water ration every day," they say. "I do the drinks."',
    leave: '"Go safe," {n} says, and touches two fingers to the bar.',
    quiet: '{n} bows their head at the watch change, and you sit with them, and after a while they lift it again.'
  },
  rude: {
    win: '{n} loses {cr} cr and says the deck\'s marked. It isn\'t. They pay.',
    lose: '{n} takes the {cr} cr. "That wasn\'t close," they say.',
    drink: '"This is the worst bar on the dock," {n} says, "and I\'ve been in all of them." They order another.',
    leave: '"Don\'t let me keep you," {n} says.',
    quiet: '{n} says nothing for a long time. "You\'re all right," they say in the end. "For a hand."'
  },
  curious: {
    win: '{n} wants to know how you knew, and plays the next hand to find out. You take {cr} cr.',
    lose: '{n} wins {cr} cr and asks you to show them where you went wrong. You can\'t.',
    drink: '{n} asks about your ship: the drive, the crew, the run, what the captain pays. When you tell them what a hand clears after deductions, they work it out again on a napkin.',
    leave: '"Which way are you headed?" {n} asks, as you go.',
    quiet: '{n} tries saying nothing too. They last four minutes, and then ask what you were thinking about.'
  },
  drunk: {
    win: '{n} forgets which cards they kept, and laughs when you show them. You take {cr} cr. They order another.',
    lose: '{n} wins {cr} cr and can\'t tell you what the game was.',
    drink: '{n} tells you the same story twice, about a captain who paid them in fuel vouchers, and it ends differently each time.',
    leave: '{n} waves, a little to your left. "Safe burn."',
    quiet: '{n} falls asleep with their head on their arm. The bartender takes the glass away.'
  },
  secretive: {
    win: '{n} loses {cr} cr without a word, and turns their terminal face down.',
    lose: '{n} wins {cr} cr, and asks what your ship\'s carrying, and who for.',
    drink: '{n} asks most of the questions. By the end of the drink they know your ship, your run and your captain, and you know they came in on the last shuttle.',
    leave: '"We didn\'t talk," {n} says.',
    quiet: '{n} puts the terminal away. They don\'t ask you anything.'
  },
  kind: {
    win: '{n} loses {cr} cr, and asks if you\'ve slept. "You look like you came off a long watch."',
    lose: '{n} wins {cr} cr and spends some of it on soup for you.',
    drink: '{n} asks about you, and waits for the answer. By the end of the glass you\'ve told them about your last watch.',
    leave: '"Look after yourself," {n} says.',
    quiet: '{n} moves along the bench and pours you a cup from their pot of tea.'
  },
  brave: {
    win: '{n} puts everything on the last hand and loses {cr} cr to you. "Again?"',
    lose: '{n} wins {cr} cr on a bluff, and shows you the hand: nothing.',
    drink: '{n} tells you about a hull job that went wrong: a tether clip that wasn\'t seated, and four seconds before they got a hand on the rail. "I check the clip twice now," they say.',
    leave: '"If you need a hand outside," {n} says, "I\'m on the board here till the tenth."',
    quiet: '{n} sits easy, with their back to the room.'
  },
  homesick: {
    win: '{n} isn\'t watching the cards. You take {cr} cr off them, and it\'s a moment before they notice.',
    lose: '{n} wins {cr} cr, and puts it in an envelope with a name on it.',
    drink: '{n} plays you a message from {home}: a kid reading a school report out loud. {n} knows the words.',
    leave: '"If you\'re ever on {home}," {n} says, and doesn\'t finish.',
    quiet: '{n} sets a photo on the bar between you, and you both look at it.'
  }
};
const BAR_GOAL = {
  home: '{n} has the route home written on the back of a ticket: three more ports, maybe four.',
  family: '{n} has a present for a niece in a bag on the bar. "Do twelve-year-olds still like these?"',
  job: '{n} has an interview at the end of the trip, and the questions they think they\'ll get open on their terminal.',
  fresh: '{n} is starting again somewhere else. They don\'t say from what.',
  research: '{n} has an instrument case between their feet, and keeps a foot against it.',
  pilgrim: '{n} is travelling to a shrine a long way out, on the cheapest berth every leg.',
  medical: '{n} is going to see a specialist a long way out. They sit carefully, one hand at their side.',
  vague: '{n} is travelling. Asked where, they name the next port and no further.'
};
const barTrait = (kind, p, generic) => {
  const trait = barLines('trait'), own = p.traits.slice(0, 2).map(t => (trait[t] || {})[kind]).filter(Boolean);
  return own.length && Math.random() < 0.7 ? pick(own) : pick(generic);
};
// How they take you, for someone you know: a friend teases, an enemy keeps it stiff.
const barTone = (pat, p) => (!pat.known ? '' : p.opinion >= OPINION.FRIEND ? ` ${p.first} grins. "Same again, next port."` : p.opinion <= OPINION.ENEMY ? ` ${p.first} keeps it short.` : '');

const workGroup = job => (WORK_GROUP.find(([re]) => re.test(job || '')) || [null, 'other'])[1];
const byName = (p, salt, n) => Math.abs(hash(`${p.first}${p.last}${salt}`)) % n;  // the person's own pick, the same every time
const barSays = (line, p, extra = {}) => line.replace(/\{n\}/g, p.first).replace(/\{home\}/g, p.home).replace(/\{bar\}/g, (G.barState || {}).name || 'this place').replace(/\{cr\}/g, extra.cr || '');

function barOf(planet) {
  const b = BARS[planet.name];
  return b ? { name: b[0], vibe: b[1] } : { name: `The ${pick(TITLE_A)} ${pick(TITLE_N)}`, vibe: 'A dockside bar like a hundred others: bad light, cheap drinks, and everybody\'s business.' };
}

// Who is in tonight: people you know who are in town, and a few strangers.
function fillBar(planet) {
  const st = G.state, sid = st.systemId, aboard = new Set(paxAboard().map(m => m.pid));
  const regulars = barRegulars(planet).filter(x => !aboard.has(x.p.id) && !st.crew.includes(x.p.id));
  const known = Object.values(st.people).filter(p => p.location === planet.name && !p.regular && !p.official && !p.portFolk && !p.agent && !p.arcPerson && !st.crew.includes(p.id) && !aboard.has(p.id) && !p.ship)  // the dock's official is at the dock (official.js)
    .sort((a, b) => Math.abs(b.opinion) - Math.abs(a.opinion)).slice(0, 2);
  G.patrons = [
    ...castPatrons(),  // the main characters with a scene due (castbar.js)
    ...regulars,
    ...known.map(p => ({ p, known: true })),
    ...Array.from({ length: randInt(2, 4) }, (_, i) => ({ p: makePerson(Math.random() < 0.75 ? cultureOf(sid) : undefined), known: false, key: `stranger${i}` })),  // a stranger's key for the visit: no id until met, and a first name two may share (#1431)
  ];
  G.barState = { round: false, name: barOf(planet).name, planet: planet.name };
  barLeads(planet);
}

// Who a patron is on a port's view (portview.js) and to the day ashore's tags (dayashore.js): a stranger by their key for the visit, which stays when
// they are met, and anyone else by their id; a first name only for a patron from a save made before the key (#1431).
const patronKey = x => `patron:${x.key || x.p.id || x.p.first}`;

// A stranger you deal with becomes someone you know.
function met(pat) {
  if (!pat.p.id) registerPerson(pat.p);
  pat.p.location = G.state.planet;
}

function roomLines(planet) {
  const out = [], sid = G.state.systemId, c = culture(), day = cultureToday(), show = pick(airing(day)), book = pick(newBooks(day)), ls = pick(LEAGUES), last = season(ls).last;
  for (const x of conditions(sid)) {
    if (x.id === 'shortage-water') out.push('The water ration\'s been cut. There\'s a new card by the taps, and the price of a beer has gone up on it.');
    else if (x.id === 'war') out.push('A navy recruiter has a table by the door and a stack of contracts. The first drink\'s on the navy.');
    else if (x.id === 'raids') out.push('The insurers have put the lane rates up again. Someone has the new figures on a terminal, and the table is passing it round.');
    else if (x.id === 'boom') out.push('A big contract paid out today. Somebody at the back is buying rounds for people they don\'t know.');
    else if (x.id === 'slump') out.push('Half the stools are empty. The board by the door has three jobs on it, all of them from last week.');
  }
  out.push(pick([
    `The screens over the bar are showing "${show.title}". Someone shushes the next table.`,
    last ? `${ls.sport[0].toUpperCase()}${ls.sport.slice(1)} on every screen: ${last.a} ${last.sa}, ${last.b} ${last.sb}. ${pick([`The ${last.winner} fans are buying.`, `Someone here lost money on the ${last.loser}.`])}` : `The ${ls.name} has no games on tonight. Everyone has an opinion anyway.`,
    `"${c.song.title}" by ${c.song.band} comes on again. Someone at the bar sings the chorus.`,
    `Two people at the bar are arguing about the ending of "${book.title}".`,
    'A man at the end of the bar is telling the joke he told an hour ago. Somebody laughs.',
    'A game of dominoes has been going for an hour at the corner table. The stake is the next round.',
    'The bartender is restocking the fridge and checking each bottle off on a tablet.',
    'An old couple are dancing in the corner to something on one of their terminals.',
    'The lights dip when the dock cranes start up. Nobody looks up.',
    'A kid is asleep in a booth on a rolled-up coat. Her parents are going through a lease on a terminal, line by line.',
  ]));
  for (const cm of crewMembers()) {
    const lines = barLines('crew')[cm.role];
    if (lines && Math.random() < 0.6) out.push(pickFresh(lines).replace(/\{n\}/g, `<button class="link" data-action="person" data-arg="${esc(cm.id)}">${esc(cm.first)}</button>`));  // the name opens their page
  }
  return out;
}

function travelOffer(p) {
  const st = G.state, reachable = Object.keys(SYSTEMS).filter(id => id !== st.systemId && inRange(st.systemId, id));
  if (!reachable.length) return null;
  const sid = pick(reachable), dest = pick(SYSTEMS[sid].planets), days = baseDays(st.systemId, sid);
  const o = makePassengerOffer(st.systemId, sid, dest, days, st.day + days * 2 + 5);
  return Object.assign(o, { person: p, who: `${p.first} ${p.last}`, pax: 1, title: `Carry ${p.first} ${p.last} to ${dest.name}`, blurb: `Met at the bar. ${describe(p)}` });
}

function talkEvent(pat) {
  if (pat.cast) return castBarEvent(pat);
  const p = pat.p, st = G.state, bar = G.barState.name, t0 = p.traits[0], opener = barLines('openers');
  const mem = p.memories.length ? p.memories[p.memories.length - 1].replace(/^(Day \d+|\d+ \w+ \d+): /, '') : null;
  const who = `${p.first} ${p.last}, ${/^[aeiou]/i.test(p.job) ? 'an' : 'a'} ${p.job} from ${p.home}.`, rest = `${pick(opener[t0])} ${barSays(barLines('goal')[p.goal] || '', p)}`.trim();
  const text = pat.known
    ? `${p.first} ${p.last} ${p.opinion >= OPINION.FRIEND ? 'waves you over' : p.opinion <= OPINION.ENEMY ? 'sees you, and turns back to the bar' : 'nods at you'}.${pat.regular && p.gossip ? ` Since you were last here, ${p.first} ${p.gossip}` : ''}${mem ? ` Last time: "${mem}"` : ''}`
    : `${byName(p, 'intro', 2) ? 'Somebody has taken the stool next to yours: ' : ''}${who} ${rest}`;  // who they are, an opener that shows their first trait, and what they are travelling for (#1278)
  const choices = barMenu(pat, p, { st, bar });  // a rotating few from the pool in bartopics.js
  choices.push({ label: 'Leave them to their drink', run: () => barSays(barTrait('leave', p, barLines('leave')), p) + barTone(pat, p) });
  return { title: `${bar}: ${p.first} ${p.last}`, text, choices, place: 'bar' };  // at the counter, at a port drawn as a place (portview.js, #1103)
}

function barHtml() {
  const st = G.state, planet = currentPlanet();
  if (!G.patrons || G.barState.planet !== planet.name) fillBar(planet);
  const b = barOf(planet), round = roundCost();
  const rows = listHtml(G.patrons, ({ p, known, cast, regular }, i) => h`<div class="mission">
      <div><b>${p.first} ${p.last}</b>${known ? h` <span class="hint">(${opinionWord(p.opinion)})</span>` : ''}
        <div class="hint">${cast ? 'Aboard with you, and at the bar tonight.' : known ? h`${regular ? 'A regular here.' : 'Someone you know.'} ${regular && p.gossip ?
        h`${p.first} ${p.gossip} ` : ''}${p.memories.length ? p.memories[p.memories.length - 1] : ''}` : h`${TRAITS[p.traits[0]].adj[0].toUpperCase()}${TRAITS[p.traits[0]].adj.slice(1)} ${p.job} from ${p.home}.`}</div></div>
      <button data-action="barTalk" data-arg="${i}">Talk</button>
    </div>`);
  const hire = listHtml(G.bar, (c, i) => h`<div class="mission">
      <div><b>${fullName(c)}</b> &middot; ${ROLE_NAMES[c.role]}, skill ${c.skill}/3<div class="hint">${describe(c).replace(GOALS[c.goal], 'looking for a ship')}</div></div>
      ${raw(interviewButton(i))}<button data-action="hire" data-arg="bar:${i}" ${berthsFree() > 0 && st.credits >= c.fee ? '' : 'disabled'}>Hire (${fmt(c.fee)} cr)</button>
    </div>`);
  return String(h`
    <h3>${raw(b.name)}</h3>
    ${raw(barRoomHtml(G.patrons, b.name))}
    <p class="desc">${raw(b.vibe)}</p>
    ${matchNight() ? h`<div class="hint">${raw(matchNight().text)}</div>` : ''}
    ${(G.barState.lines = G.barState.lines || roomLines(planet)).map(l => h`<div class="hint">${raw(l)}</div>`)}
    ${G.barState.note ? h`<p class="desc">${raw(G.barState.note)}</p>` : ''}
    <div class="row"><button data-action="barRound" ${st.credits >= round && !G.barState.round ? '' : 'disabled'}>${G.barState.round ? sceneSay('scene:bar-round', 'label.done') : sceneSay('scene:bar-round', 'label', { cost: fmt(round) })}</button></div>
    ${raw(barWorkHtml())}
    <h3>Tonight</h3>
    ${G.patrons.length ? rows : raw('<p class="hint">Just you and the bartender.</p>')}
    ${G.bar.length && !hired() ? h`<h3>Looking for a ship</h3>${hire}` : ''}`);
}

// A round for the house: its price, by the room (the cast are not the room), and buying it, once a visit; what the room says, or null when it is
// bought already or the savings do not run to it. The Bar page's button and the keeper on a port's view (portview.js, #1426) both buy it here.
const roundCost = () => 250 * (4 + G.patrons.filter(x => !x.cast).length);
function buyRound(st) {
  const cost = roundCost();
  if (G.barState.round || st.credits < cost) return null;
  G.barState.round = true;
  st.credits -= cost;
  for (const pat of G.patrons.filter(x => !x.cast)) { met(pat); like(pat.p, 1, sceneSay('scene:bar-round', 'memory', { bar: G.barState.name })); }
  if (isFaction(localGov())) changeRep(localGov(), 1);
  return (G.barState.note = sceneSay('scene:bar-round', 'note', { rumor: addRumor() }));
}

Mods.register({
  id: 'bar', name: 'Bars', builtin: true,
  init(M) {
    UI.views.bar = barHtml;
    M.on('landed', fillBar);
    M.action('barTalk', i => openEvent(talkEvent(G.patrons[Number(i)])));
    M.action('barRound', () => { buyRound(G.state); });
  },
});
