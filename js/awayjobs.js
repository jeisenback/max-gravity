'use strict';

// Jobs somewhere else: a contact at a port offers work at another one, and the hand has to get the captain to fly them there. The
// captain picks the run, so you put it to them (once a stop per job) with an argument: the pay, what they owe you, that it is right,
// or a dare. How it lands is the captain's own character (barReact on their traits against what each argument loves and hates), then
// how far they trust you and your wit, and a roll. If they agree the run is set to that port (a light run if nothing there pays);
// if not, the job waits. At the far end the job plays like a station job (jobs.js): checks, danger, and your own pay. Loaded after jobs.js.

const AWAY_MAX = 2, AWAY_CHANCE = 0.5, AWAY_NEAR_DAYS = 6;  // work is offered at ports a few days out, when there are any

const AWAY = [
  // A used part at a breaker's lot (the part hunt, #1419 and #1420; docs/superpowers/specs/2026-11-29-keeping-up-the-system-design.md): never offered by a
  // contact (awayOffer), only by the yard clerk's lead (parts.js partLead). Its checks are on the hand's own post ('own', jobs.js jobStage), the post the
  // system answers to; a won haggle or pull fits the part, from the ship's money (fitPart, jobs.js applyJob).
  { id: 'part', title: 'A Used Part on {dest}', blurb: 'A breaker on {dest} has a used {part} part that would fit, for about {price} cr.',
    stages: [
      { text: ('The breaker\'s lot on {dest} is a field of hulls with their plating off. The breaker, a woman with a cutting torch on her belt, walks you ' +
          'to a rack at the back and pulls a tarp off the {part} part: {used}. "{price} cr," she says. "As it is."'),
        choices: [
          { label: 'Go over it before you say anything', check: { post: 'own' },
            win: { text: 'You go over it the way you would your own. The seals are good and the wear is what she says it is. She sees that you know, and the price stays where it was.', next: 1 },
            lose: { text: 'You go over it, and you spend too long on the good parts. She watches you want it. "The price I said was for someone in a hurry," she says.', full: true, next: 1 } },
          { label: 'Walk away', win: { text: 'You put the tarp back yourself and walk out past the hulls. The {part} will have to do as it is.' } },
        ] },
      { text: 'She puts it on the bench between you. "{price} cr," she says, and waits.',
        choices: [
          { label: 'Talk her down', check: { post: 'comms' },
            win: { text: 'You talk about the lot, and the hulls, and what a part like this sits on a rack for. She takes what she said first, and helps you carry it to the ship.', fitPart: true },
            lose: { text: 'She has heard it all before. You pay what the used parts cost anywhere, and she helps you carry it to the ship.', fitPart: 'full' } },
          { label: 'Pull it out of the next hull yourself, for less', check: { post: 'own' },
            win: { text: 'There is another in a hull at the end of the row. You take it out yourself, with her tools, in an afternoon, and she charges you for the tools.', fitPart: 'pull' },
            lose: { text: 'The mount in the hull at the end of the row is rusted through. It lets go while you are under it.', hurt: true } },
          { label: 'Walk away', win: { text: 'You leave it on the bench. "It\'ll be here," she says, "or it won\'t."' } },
        ] },
    ] },
  { id: 'package', title: 'A Package for {dest}', blurb: '{who} has a sealed package for a contact on {dest}, and doesn\'t trust the post.',
    stages: [
      { text: 'The contact is waiting at the dock gate on {dest}, a man in a long coat who looks at your ship before he looks at you. He\'s not the one {who} described. He\'s too easy, too well dressed, and he knows your name. "I\'ll take that off your hands," he says, and holds out both of them.',
        choices: [
          { label: 'Ask him what {who} said to say', check: { post: 'comms' },
            win: { text: ('You ask the question {who} made you carry, the one with no right answer for a stranger. He doesn\'t have it. He smiles, ' +
                'and doesn\'t try, and is gone into the crowd before you\'ve finished putting the package away. You find the real contact an hour ' +
                'later, a woman in a grocery stall, and the pay with her.'), pay: 6600, xp: 'comms', next: 1 },
            lose: { text: 'You ask, and he answers well enough, and you hand it over. It\'s not until the evening, when the real contact asks where it is, that you know the answer was a good guess. You\'re paid a fee for the trip, and nothing for the package.', pay: 1300, rep: -2 } },
          { label: 'Walk him to a crowded place before you hand it over', check: { post: 'gunner' },
            win: { text: ('You steer him to the market square, one hand on the package and the other on the rail. In the open he changes his mind ' +
                'about what he wanted, and walks away with his hands in his coat. The real contact finds you at the next stall, laughing, and paying.'), pay: 6200, xp: 'gunner', next: 1 },
            lose: { text: 'The market square isn\'t as crowded as you thought. He steps close and the case leaves your hands in a movement you don\'t quite see, and the elbow that comes with it leaves you with a cracked rib. The fee is the fee, at least.', hurt: true, pay: 1800 } },
          { label: 'Hand it over and take the fee', win: { text: 'You hand it over, and he thanks you in a voice you won\'t remember, and the fee is exactly what {who} promised. It\'s not until you\'re back on the ship that you think about his hands.', pay: 2600 } },
        ] },
      { text: 'The woman at the grocery stall wraps the package in a cloth. "{who} said you\'d be careful," she says. "I\'d like to say thank you in a way that costs something."',
        choices: [
          { label: 'Take the extra credits ', win: { text: 'She counts it out into your palm from a tin of coins. You take it. It\'s a small, honest pleasure.', pay: 2200 } },
          { label: 'Take a name for the next time', win: { text: 'She writes it on a scrap, and a street, and a time of day. "Tell them I sent you," she says. It\'s not cash, but you won\'t forget where it leads.', rep: 3 } },
        ] },
    ] },
  { id: 'stranded', title: 'A Hauler Down on {dest}', blurb: '{who}\'s brother is stuck on {dest} with a failed drive and no money for the yard. {who} can\'t go. You could.',
    stages: [
      { text: ('The hauler sits at the far end of the apron on {dest}, listing a degree to port, with her drive housing open to the sky and a man ' +
          'underneath it who hasn\'t slept in a day. He climbs out when you hail. "{who} sent you," he says. "I\'ve been telling the yard it\'s the ' +
          'injector, and the yard has been telling me it\'s thirty thousand credits."'),
        choices: [
          { label: 'Rebuild the injector', check: { post: 'engineer' },
            win: { text: ('It\'s the injector, and a cracked housing behind it that the yard didn\'t mention. You spend a long afternoon in the ' +
                'housing with a torch in your teeth, and at dusk the drive lights on the first try. He doesn\'t say anything for a long time, and then ' +
                'he gives you what he has.'), pay: 7500, xp: 'engineer', next: 1 },
            lose: { text: 'You get it half rebuilt before a feed line lets go and sprays you with hot coolant. He gets you out and wraps your arm in a wet cloth. The drive is no better, and you\'re in worse shape than it is. He gives you what he can for the effort.', hurt: true, pay: 1800 } },
          { label: 'Tow her to the yard and argue the price down', check: { post: 'pilot' },
            win: { text: 'You take her in tow with a line you don\'t entirely trust, and drag her the length of the apron at a crawl. At the yard you argue, in her captain\'s name, for a price he can pay, and win. He pays you from what\'s left.', pay: 5700, xp: 'pilot', next: 1 },
            lose: { text: 'The line parts a hundred meters from the yard, and the hauler\'s bow swings into a post. It\'s nobody\'s fault, and everybody says so. He pays for the post. You get a bill for the line.', cost: 600, opinion: 0 } },
          { label: 'Give him what you can spare and wish him luck (500 cr)', win: { text: 'You count five hundred credits onto the hatch cover and wish him luck. He takes it the way a man takes a handhold, and doesn\'t say what he\'s thinking.', cost: 500 } },
        ] },
      { text: 'When the drive is running he walks you to the ramp. "I can\'t pay you what it was worth," he says. "I can give you a berth on her any time you want one, if she\'s still flying. Or I can give you this."',
        choices: [
          { label: 'Take the credits ', win: { text: 'He puts it into your hand and closes your fingers over it. "It\'s what I have," he says. It\'s enough.', pay: 3300 } },
          { label: 'Take the offer of a berth', win: { text: 'He shakes your hand on it. You can\'t spend it, and you don\'t need to. A hauler\'s captain with a standing offer is worth more on the lanes than the credits would have been.', rep: 4 } },
        ] },
    ] },
  { id: 'witness', title: 'A Witness on {dest}', blurb: '{who} knows a dockworker on {dest} who saw something and needs an escort to give a statement. Nobody there\'ll do it.',
    stages: [
      { text: ('The dockworker is waiting in the back room of a noodle stall on {dest}, a small woman with her coat buttoned to the neck and her ' +
          'hands flat on the table. "{who} said you\'d come," she says. "The office is four streets away. I\'ve been told, twice, that I wouldn\'t ' +
          'make it there." She looks at you. "I\'d like to make it there."'),
        choices: [
          { label: 'Walk her through the streets', check: { post: 'gunner' },
            win: { text: ('You take the middle of the street and keep her on the inside. A man steps out of a doorway ahead of you, and sees your ' +
                'face, and steps back into it. At the office she gives her statement for an hour, and when she comes out she takes your hand in both ' +
                'of hers.'), pay: 7000, xp: 'gunner', next: 1 },
            lose: { text: 'They\'re waiting at the third corner, two of them, and it\'s short and ugly. You get her into a doorway and keep her there, and you get a broken tooth and a cut on the scalp for it. The office gets her statement after dark.', hurt: true, pay: 2600 } },
          { label: 'Arrange a quiet meeting by relay instead', check: { post: 'comms' },
            win: { text: ('You make a call you shouldn\'t be able to make, in a voice that sounds like an authorized one, and an officer from the ' +
                'office comes to the noodle stall in plain clothes and takes the statement over the counter. Nobody who was watching the street sees ' +
                'anything.'), pay: 6200, xp: 'comms', next: 1 },
            lose: { text: ('The call goes through somebody else\'s relay. By the time the officer arrives, there\'s a man across the street with a ' +
                'good view of the stall, and the dockworker has gone out the back and hasn\'t come back. You get a fee for the trouble, and a lasting ' +
                'dislike of relays.'), rep: -3, pay: 1300 } },
          { label: 'Tell her you can\'t do this', win: { text: '"I understand," she says. She doesn\'t look surprised, and that\'s somehow the worst of it. You leave her at the table with her tea.' } },
        ] },
      { text: 'Before you go, the dockworker presses something into your hand: a key on a loop of string. "It\'s the locker at the back of the stall," she says. "{who} knows. It\'s for whoever comes."',
        choices: [
          { label: 'Open the locker (1,500 cr in a tin)', win: { text: 'The locker has a tin of credits and a folded note that says thank you in three languages. You take the credits and leave the note.', pay: 3300 } },
          { label: 'Leave the locker for the next one', win: { text: 'You give her back the key and say it should stay for whoever comes. She puts it in her pocket with the look of someone who was going to say the same.', rep: 3 } },
        ] },
    ] },
];

const WHO = ['Mrs. Adeyemi', 'Old Tomas Reyes', 'Janek at the noodle counter', 'The woman at the pump', 'A man named Osei', 'Dr. Halloran'];

// ---------- offers ----------
function awayOffer() {
  const h = hired(), st = G.state, reach = Object.keys(SYSTEMS).filter(id => id !== st.systemId && inRange(st.systemId, id));
  if (!reach.length) return null;
  const near = reach.filter(id => travelDays(st.systemId, id) <= AWAY_NEAR_DAYS), sid = pick(near.length ? near : reach), dest = pick(SYSTEMS[sid].planets.filter(p => p.services.includes('trade') || p.services.includes('missions')) || SYSTEMS[sid].planets);
  const tpl = pick(AWAY.filter(t => t.id !== 'part' && !(h.away || []).some(a => a.tpl === t.id)));  // the part job comes only from the yard clerk (parts.js)
  if (!tpl || !dest) return null;
  const days = Math.max(1, travelDays(st.systemId, sid));
  return { tpl: tpl.id, ctx: { dest: dest.name, from: st.planet, who: pick(WHO), system: SYSTEMS[sid].name, scale: Math.max(0.8, Math.min(1.6, days / 4)) }, sid, planet: dest.name, days, until: st.day + days * 2 + 14, pitched: null, booked: false };
}
const awayJob = a => AWAY.find(t => t.id === a.tpl) || arcJob(a);  // an arc's offer (arcs.js) has no stages of its own

// ---------- putting it to the captain ----------
const PITCH = [  // the four ways of putting it; their words (the button, and what the captain does when it lands well or badly) are the lines of scene:pitch (hiredscenes.js)
  { id: 'pay', loves: ['greedy', 'secretive'], hates: ['pious', 'generous'] },
  { id: 'owed', opinion: { who: 'captain', min: OPINION.FRIEND }, loves: ['generous', 'kind', 'brave'], hates: ['greedy', 'rude'] },
  { id: 'right', loves: ['kind', 'pious', 'brave', 'homesick'], hates: ['greedy', 'rude'] },
  { id: 'dare', loves: ['brave', 'drunk', 'talkative'], hates: ['nervous', 'pious'] },
];
function pitchOdds(arg, a) {
  const h = hired(), cap = hiredCaptain(), r = barReact(cap, arg.loves, arg.hates), plan = currentPlan();
  const fit = plan && plan.sid === a.sid ? 0.1 : 0, trust = 0.06 * Math.max(-3, Math.min(4, cap.opinion));
  return handCheck('wit', 0, 'word', 0.2 * (r.n - 1) + trust + fit);  // a word, not the post's work: the hand's wit and the captain's trust
}
// The run to the job's port: the one already planned, one of the runners-up, or a light run if nothing there pays.
// `plan` is the stop's plan (hired.js currentPlan, which books it again when it is remade).
function bookRun(a, plan = (currentPlan(), hired().plan)) {
  if (!plan) return null;  // at a rock the run home is fixed (hired.js currentPlan): the job stays booked, and the next port's plan takes it
  const same = o => o && o.sid === a.sid && o.planet === a.planet;
  if (same(plan.run)) return plan.run;
  const alt = (plan.alts || []).find(same);
  const dest = SYSTEMS[a.sid].planets.find(p => p.name === a.planet);
  plan.run = alt ? { ...alt, ballast: false } : { sid: a.sid, planet: a.planet, yard: dest.services.includes('shipyard'), days: a.days, good: null, tons: 0, cost: 0, profit: 0, ballast: true };
  return plan.run;
}
function pitchScene(a) {
  const h = hired(), st = G.state, cap = hiredCaptain(), job = awayJob(a), say = (key, vars) => sceneSay('scene:pitch', key, { last: cap.last, first: cap.first, ...vars });
  const choices = PITCH.map(p => {
    const odds = pitchOdds(p, a), r = barReact(cap, p.loves, p.hates);  // an argument they hate costs their regard when it fails
    return { label: `${say(`${p.id}.label`)}${costNote({ marks: r.n < 0 }, odds)}`, opinion: p.opinion, run() {
      a.pitched = `${st.day}@${st.planet}`;
      const ok = Math.random() < odds;
      if (ok) {
        bookRun(a); a.booked = true;
        return say('win', { react: r.n === 2 ? say(`${p.id}.yes`) : say('win.weighs'), line: r.line, system: SYSTEMS[a.sid].name, planet: a.planet }).replace(/\s+/g, ' ');
      }
      like(cap, r.n < 0 ? -1 : 0, say('lose.memory'));
      return say('lose', { react: r.n < 0 ? say(`${p.id}.no`) : say('lose.weighs'), line: r.n < 0 ? r.line : '' }).replace(/\s+/g, ' ');  // on a no, only a line of dislike: a liking reads as an offer (#854)
    } };
  });
  choices.push({ label: say('never.label'), run: () => say('never.result') });
  const plan = currentPlan(), instead = !plan ? '' : plan.ballast ? say('instead.light', { planet: plan.planet }) : say('instead', { run: runWord(plan), days: plan.days });  // what the pitch would replace (#848)
  return { title: say('title'), personal: true, place: 'yard', text: `${say('text', { blurb: fill2(jobBlurb(job, true), a.ctx), dest: a.ctx.dest, system: a.ctx.system, days: a.days, instead }).replace(/\s{2,}/g, ' ')}`, choices };  // place: at the yard office, on a port's view (portview.js, #1103)
}
const fill2 = (t, ctx) => t.replace(/\{(\w+)\}/g, (m, k) => (ctx[k] !== undefined ? ctx[k] : m));
const pitchedNow = a => a.pitched === `${G.state.day}@${G.state.planet}`;
const bookedJob = h => (h.away || []).find(a => a.booked);  // one run agreed at a time: a second pitch waits until it is flown (#848)
const atJob = a => a.planet === G.state.planet && a.sid === G.state.systemId;
// The far end: the job's first scene, in the landing's queue or now.
function startAway(h, i) {
  const a = h.away.splice(i, 1)[0], ev = a.arc ? arcBeginning(a) : jobStage(awayJob(a), 0, a.tpl === 'part' ? { ...a.ctx, sys: a.sys, fit: a.quirk, buy: a.price } : a.ctx);  // a part job's system, part and price (#1420)  // an arc begins with its own first scene (arcs.js)
  if (ev) ev.away = a;  // the job it is, for a tag on a port's view that lapses untaken (awayBack)
  offerScene('business', ev);  // at a landing, in its turn (#1096); from the Missions page, at once
}
// A job's first scene that waited as a tag on a port's view and lapsed untaken, at the night or as the ship sails, goes back on the Missions page,
// still agreed: Go to it there, or the next landing at its port plays it again (#1430).
function awayBack(ev) {
  const a = ev && ev.away, h = a && hired();
  if (h && !(h.away || []).includes(a)) (h.away = h.away || []).push(a);
}

// ---------- the board and the far end ----------
function awayHtml() {
  const hd = hired(), list = hd.away || [];
  if (!list.length) return '';
  const act = (a, i) => (a.booked && atJob(a) ? h`<button data-action="awayGo" data-arg="${i}">Go to it</button>`
    : a.booked ? h`<span class="tag good">the captain is flying you there</span>`
    : h`<button data-action="pitchJob" data-arg="${i}" ${pitchedNow(a) || bookedJob(hd) ? 'disabled' : ''}>Put it to the captain</button>`);
  return String(h`<div class="post"><div class="eyebrow">Work elsewhere &middot; you'd need the captain to fly you there</div>
    ${listHtml(list, (a, i) => h`<div class="row"><span><b>${fill2(jobTitle(awayJob(a)), a.ctx)}</b> <span class="hint">${fill2(jobBlurb(awayJob(a)), a.ctx)} ${a.ctx.dest}, ${a.ctx.system}, ${a.days} days. Until day ${a.until}.</span></span>
      ${act(a, i)}</div>`)}
    <p class="hint">Once a stop for each. The captain decides, by who they are and how they feel about you.</p></div>`);
}
const awayView = UI.views.missions;
UI.views.missions = function () { return (hired() ? awayHtml() : '') + awayView.call(this); };

Mods.register({
  id: 'awayjobs', name: 'Work elsewhere', builtin: true,
  init(M) {
    M.action('pitchJob', i => {
      const h = hired(), a = h && (h.away || [])[Number(i)];
      if (!a || G.mode !== 'landed' || G.dialog || a.booked || pitchedNow(a) || bookedJob(h)) return;
      openEvent(pitchScene(a));
    });
    M.action('awayGo', i => {
      const h = hired(), a = h && (h.away || [])[Number(i)];
      if (!a || G.mode !== 'landed' || G.dialog || !atJob(a)) return;
      startAway(h, Number(i));
    });
    M.on('landed', planet => {
      const h = hired(), st = G.state;
      if (!h) return;
      h.away = (h.away || []).filter(a => { if (a.until >= st.day) return true; UI.notes.push(`The offer of work on ${a.planet} has lapsed.`); return false; });
      // the far end: a job for this port, wherever it was agreed
      const here = h.away.findIndex(a => a.planet === planet.name && a.sid === st.systemId);
      if (here >= 0) { startAway(h, here); return; }  // in the landing's turn for business (#1096)
      // a contact offers something, now and then, at a port with a board
      if (planet.services.includes('missions') && h.away.length < AWAY_MAX && Math.random() < AWAY_CHANCE) { const o = awayOffer(); if (o) { h.away.push(o); UI.notes.push(`${o.ctx.who} has work for someone who's going to ${o.planet}. It's on the Missions page.`); } }
    });
  },
});
