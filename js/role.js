'use strict';

// The role (#685, #575): what the player may trade, decide and pay for. The game is played in one of two roles, the hired hand's (a hand on the captain's ship, st.hired) and the
// owner's (the captain of a ship of their own, which chapter two returns to), and the places where the two meet ask the role instead of asking whether there is a hand. Each role
// is an object with the same four answers: which tabs it may open (mayTab) and which actions it may take (mayAct), whether the call on a road event is the player's (decides),
// and whose money a road event spends (paysFrom). roleOf takes the hand's record (or null) and returns the role, so it runs in plain Node (tests/role.test.js); role() reads
// the save. A new check is written as a question here, and not as a new `hired()` in the middle of the code that asks it. Loaded after hired.js; only called into at runtime.

// What stays the captain's to do: the cargo, the ship itself, the company, the course and the burn. (Contracts are the captain's too, but the board still has errands.)
const OWNER_TABS = ['trade', 'company'];
const OWNER_ACTIONS = ['takeoff', 'buy', 'buymax', 'sell', 'sellall', 'buyship', 'cbuy', 'refuel', 'repair', 'overhaul', 'buyout', 'sellout', 'torpbuy', 'hire', 'interviewHire', 'dismiss', 'plot', 'burn'];

const ROLES = {
  // A hand: the trade, the ship and the company are not theirs, a road event is theirs to decide only if it is their own affair or their post's, and the money it spends is the ship's fund.
  hand: {
    id: 'hand',
    canTrade: false,
    mayTab: id => !OWNER_TABS.includes(id),
    mayAct: action => !OWNER_ACTIONS.includes(action),
    // The call on an event is the player's if the event says so ('you'), or it is the call of the post they work. The rest are the captain's or the first officer's (hired.js hiredCall).
    decides: (ev, post) => { const owner = ev.owner || (ev.via === 'ship' ? 'captain' : 'you'); return owner === 'you' || owner === post; },
    paysFrom: () => 'fund',
    purse: 'your own savings',  // what the player's own credits are called: a job ashore pays into it (jobs.js)
    // Downtime on a burn (shiplife.js ACTIVITIES): practising their own post, and not the captain's drills or rounds of the berths; the hull is the engineer's.
    mayDowntime: (id, a, post) => !!a.hiredOnly || (!['drills', 'visit'].includes(id) && (id !== 'repair' || post === 'engineer')),
    canDie: true,  // a fight can end the hand's story (stakes.js)
    captain: 'npc',  // the ship has a captain person, whose regard, words and range in a fight are hers (#1045)
    hatch: true,  // the hand argues at an inspection by their post (inspection.js)
    record: true,  // the player keeps a hand's record: the HUD shows its readouts (readouts.js) and keeps calm when the ship is docked or on a burn (game.js, #1341)
  },
  // The co-op (chapter two, #891): the player is the hull's captain (#1045), flies, trades and fights her and makes every call, on the co-op's fund; the hull is
  // the co-op's only one, so no ship is bought, and the company, the stakes and hiring are not the co-op's (who joins is the members' vote).
  // The player is still the hand, a member with a post: the hand's downtime, and a fight can end the hand's story.
  coop: {
    id: 'coop',
    canTrade: true,
    mayTab: id => id !== 'company',
    mayAct: action => !COOP_BARRED.includes(action),
    decides: () => true,
    paysFrom: () => 'credits',
    purse: 'the co-op\'s fund',
    mayDowntime: (id, a, post) => ROLES.hand.mayDowntime(id, a, post),
    canDie: true,
    captain: 'you',  // the hand holds the bridge (#1045, docs/bible/chapter-2.md): no captain person, and the range in a fight is the player's
    hatch: true,
    record: true,  // still the hand, with the hand's record and readouts
  },
  // An owner: everything is theirs, and the money is their own.
  owner: {
    id: 'owner',
    canTrade: true,
    mayTab: () => true,
    mayAct: () => true,
    decides: () => true,
    paysFrom: () => 'credits',
    purse: 'your credits',
    mayDowntime: (id, a) => !a.hiredOnly,  // all of it but a hand's practice of a post
    canDie: false,  // the owner is hurt and laid up, and the game goes on
    captain: 'you',
    hatch: false,  // an owner, even one who kept a post, only pays an inspector
    record: false,  // an owner's HUD shows the credits and the cargo, and the radar and Nav whenever she flies
  },
};

const COOP_BARRED = ['buyship', 'cbuy', 'hire', 'interviewHire', 'dismiss'];  // what the co-op may not do: buy a ship, buy one for the company, hire (buyout and sellout are outfits, which it fits)
const chapterOf = st => (st.hired && st.hired.chapter) || 1;  // chapter two keeps the hand's record, marked (hired.js signOn)
const roleOf = hand => (hand ? (hand.chapter === 2 ? ROLES.coop : ROLES.hand) : ROLES.owner);
const role = () => roleOf(hired());
