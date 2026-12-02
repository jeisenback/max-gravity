'use strict';

// Sails the hired hand's captain for N runs with random answers and reports runs, days and pay: the tuning tool for the
// chapter's economy (HIRED_FUND, HIRED_WAGE, HIRED_SHARE, HIRED_TARGET in js/hired.js).
//   node tools/soak.js --seeds 1,2,3 --legs 40 [--captain hester] [--real-draw] [--post engineer] [--frames] [--engineer favor-drive] [--scenes] [--messages] [--jobs]
// --jobs works the Missions page at every landing: a station job where the board has one (jobs.js), and every job elsewhere put to the captain once a stop (awayjobs.js),
// answered at random like any scene. It reports the jobs worked and offered, what they paid the hand's own savings (the clinic bill of a hurt counted against it), and the
// hurts they cost, so the pay of jobs can be read against the chapter's price. Without it no job is taken, as before.
// --scenes adds a report of which scenes played over the seeds (#512): each scene of the editor's index that the narrow build keeps, with its plays and the seeds it
// played in; the ones that never played; and the titles with the largest share of all plays. A scene is matched to a play by its title, so scenes that share a title
// share a count. It reports and sets no threshold. It also counts the storylet plays by kind (landing, port, road, and the road scenes of the ship's night) and how many
// scenes each landing opened or queued. Each draw of a burn's events is made at the second of the burn it would fall on, so the ship's night is in the sample.
// The totals line also gives how often the hand was hurt, and hurt again while still hurt.
// The bar is played at every landing as before (one patron, one choice at random), and every run reports what it gave and cost: the talks by topic, the credits
// spent or won, the points learned at the post, how much the people there came to think of the hand, and the rumors heard.
// --frames plays each burn's seconds (the drive's speed, the reactor's heat and the reaction mass, engineering.js) and the burn's contact, which the
// per-frame loop raises in play, and reports raids, scrams, hull lost and extra reaction mass; without it a burn is one jump, as before. It also plays 20 seconds of the
// live flight loop in each system on arrival (update(), as the frame does), with the autopilot docking her, so what that loop says is in the message report (#656).
// --engineer ORDER gives the Engineer post that order (a key of POWER_PRESETS) before every sail (#292); it needs --post engineer and --frames to show.
// --messages reports the ship messages (the flight log) and the port notes a chapter writes, the means across the seeds and the lines that come most often (the arrival
// is the game's own, arrive() in game.js; with --frames the whole burn runs in the game's transit update, so the comms chatter of a burn is counted, and the live flight loop
// is played in each system too, so the traffic's sensors, kills and hails are).
// With no captain named, the narrow build's captain (Hester, with Cato) sails every seed, as a gunner.
// A ship fight is fought on the radar with the hand's post on its opening orders (radarui.js), a cycle at a time to its end, and a deck fight on the deck
// plan by the fight tool's answer (tools/answer.js answerPlan: tools/planfights.js), each turn, to its close.
// Each chapter also reports who was lost or left, when (days since sign-on) and why, and how it ended if it ended early (#357):
// the hand's death (The Last Run), the captain's loss (Without a Captain) or the hand put ashore (Put Ashore). Each starts a new game, so the chapter is over
// and the soak stops there. The totals follow the last seed. Not part of `npm test`.

const { open, closeBrowser } = require('../tests/helpers');
const { answerPlan } = require('./answer');

// A page that has not answered one evaluate in this long fails with what the browser was doing (tests/helpers.js open's `stall`), as the distribution tests' pages do, rather than waiting forever.
const SOAK_STALL = 900000;
// realDraw: the two main characters come from the pool as in the game; tests start from the pair they knew (tests/helpers.js).
// The player's profile (#1199): what they do with what is optional on a burn, the offers on the ship (#1183) and downtime. `attentive` takes every
// offer at once and one of downtime's offers each slot (#1185), as a player at 1x would; `hurried` runs ahead and takes nothing optional; `between`
// takes every other offer, downtime's among them. Which offers `between` takes is by count, not a roll. A distribution test says which profiles its bands hold for.
// At a port with a view, a landing's business is taken by every profile, as a player takes the yard and the agent; its people and the port's own
// are offers like the burn's (#1192).
const SOAK_PROFILES = ['attentive', 'hurried', 'between'];
async function soak({ seed = 1, legs = 40, scope = 'earth-hired', captainKey = null, realDraw = false, post = 'gunner', frames = false, engineer = null, jobs = false, profile = 'attentive', slots = 'random' } = {}) {
  if (!SOAK_PROFILES.includes(profile)) throw new Error(`no soak profile '${profile}': ${SOAK_PROFILES.join(', ')}`);
  const { ev, errors, ctx } = await open({ scope, seed, debt: true, brief: true, stall: SOAK_STALL });  // the chapter's economy includes the hiring hall's bond
  const r = await ev(chapter, [legs, captainKey, realDraw, post, frames, engineer, jobs, null, answerPlan.toString(), profile, slots]);
  await ctx.close();
  return { seed, ...r, errors };
}

// The chapter's driver, run in the page: it starts the hired game, sails the legs, lands, answers every dialog and reads the chapter's end. The soak runs it with no hooks,
// and every step is made at once. tools/playthrough.js names an object of hooks on window (hooksName): its policy picks the choices (pick), it is told of each scene, result,
// burn, landing and port (scene, result, burn, port), it stops the chapter (done), and between the steps of a burn or of the flight it yields to the page's frames (tick), so
// the game draws what is happening. With hooks.live a burn's events are not drawn up front: they are left on the burn's clock and the burn's contact on its own, and each opens
// when the transit update reaches it. The port hook is played at every landing (the day ashore, the buy-in); the chapter ends when the hand has bought a ship.
// `slots` is how a downtime slot is spent (the guns' trim, docs/superpowers/specs/2026-11-28-gunner-keeps-the-guns-design.md): 'random' among its picks, as before;
// 'guns', 'practise' or 'crew' (the picks other than those and the figures) when one is offered, else at random (never the guns, but for 'guns'); 'never' never keeps the guns; 'mixed' keeps them
// when the trim is under a half and else practises. `trims` and `levels` are the trim and the hand's gunner level at each ship fight's start.
async function chapter([maxLegs, key, real, postKey, play, order, takeJobs, hooksName, deckSrc, profile = 'attentive', slots = 'random']) {
    const H = hooksName ? window[hooksName] : null, live = !!(H && H.live);
    const deckAnswer = deckSrc ? (0, eval)(`(${deckSrc})`) : null;  // the deck fight's plan each turn, as the fight tool's answer policy plays it (tools/answer.js answerPlan); without it, the page's plan as it stands
    const planRules = { PLAN, planChoices, planUp, planAt, planHeld, spotLinks, spotPath, spotHatch };  // what the answer reads of the rules (tools/planfights.js passes the same names)
    if (real) window.drawCastPair = realDrawCastPair;
    const scenes = {}, bad = [], paid = [], losses = [], ending = { v: null };
    let offersSeen = 0;  // the offers the profile has met, for `between`'s every other one (#1199)
    // Every ship message (the flight log, msg) and port note (UI.notes) the chapter writes, by its text with the numbers and the names taken out.
    const messages = { log: 0, note: 0, comm: 0, lines: {} };
    { const places = new RegExp(`\\b(${Object.values(SYSTEMS).flatMap(y => [y.name, ...y.planets.map(p => p.name)]).join('|')})\\b`, 'g');
      const tally = (kind, t) => { messages[kind]++; const k = `${kind}: ${String(t).replace(/[0-9][0-9,.]*/g, '#').replace(places, 'X').replace(/\([^)]*\)/g, '(g)').replace(/\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\b/g, 'M').replace(/\b[A-Z][a-z]+(?: [A-Z][a-z]+)+\b/g, 'N').slice(0, 80)}`; messages.lines[k] = (messages.lines[k] || 0) + 1; };
      const m0 = window.msg; window.msg = function (t) { tally('log', t); return m0.apply(this, arguments); };
      const c0 = window.comm; window.comm = function (t) { if (G.transit && !isQuiet(t)) tally('comm', t); return c0.apply(this, arguments); };  // the comms feed of a burn (transit.js)
      const np = UI.notes.push.bind(UI.notes); UI.notes.push = function (...x) { for (const t of x) tally('note', t); return np(...x); }; }
    const byId = {}, byTitle = {};  // the plays of a storylet by its id, and of every other scene by its title (the report of --scenes)
    { const real = window.storyletEvent; window.storyletEvent = s => { const e = real(s); e.soakId = s.id; return e; }; }
    const odd = t => /undefined|NaN|\[object|\{[a-z]+\}/.test(String(t));
    const hand = { hurt: 0, again: 0 }, landed = { on: false, opened: 0, mix: {} };  // the hand's hurts, and how many scenes each landing opened or queued
    { const rh = window.hurtHand; window.hurtHand = function (s) { hand.hurt++; if ((s && s.youHurt) || handHurt()) hand.again++; return rh.apply(this, arguments); };
      const oe = window.openEvent; window.openEvent = function (e) { if (landed.on) landed.opened++; return oe.apply(this, arguments); };
      // a scene queued behind an open one (transit.js queueScene) is counted when it is queued; one with nothing open is counted by openEvent
      const qs = window.queueScene; window.queueScene = function (e) { if (landed.on && e && G.dialog) landed.opened++; return qs.apply(this, arguments); };
      // a scene that waits as an offer on a port's view (#1192) is still the landing's: it is counted when it is put
      const pp = window.portOfferPut; window.portOfferPut = function (kind, e) { if (landed.on && e) landed.opened++; return pp.apply(this, arguments); };
      // the whole of landAt, not only the 'landed' emit: its handlers offer their scenes, which open after the emit, in rank order (landingScenesPlay, #1096, #1160)
      const la = window.landAt; window.landAt = function () { const had = !!G.nextEvent; landed.on = true; landed.opened = 0; try { return la.apply(this, arguments); } finally { landed.on = false; const n = landed.opened + (G.nextEvent && !had ? 1 : 0); landed.mix[n] = (landed.mix[n] || 0) + 1; } }; }
    // The jobs (--jobs): how many were worked at the station and played at the far end of a job elsewhere, what each kind paid the hand (applyJob moves the credits, and a
    // hurt's clinic bill comes out inside it), the hurts, and the jobs elsewhere offered, put to the captain and agreed to.
    const work = { station: 0, away: 0, pay: { station: 0, away: 0 }, hurt: 0, offered: 0, pitched: 0, booked: 0, current: 'station', leads: { offered: 0, taken: 0, played: 0 } };
    // The freight (contracts.js): boards drawn, how many were empty, contracts offered, and from the ledger how many runs were contracts, delivered late, or lost the load.
    const freight = { boards: 0, empty: 0, offered: 0, taken: 0, late: 0, lost: 0 };
    { const rd = window.drawContracts; window.drawContracts = function () { const list = rd.apply(this, arguments); freight.boards++; if (!list.length) freight.empty++; freight.offered += list.length; return list; }; }
    { const rj = window.jobStage; window.jobStage = function (job, i) { work.current = AWAY.includes(job) ? 'away' : 'station'; if (i === 0) work[work.current]++; return rj.apply(this, arguments); };
      const ra = window.applyJob; window.applyJob = function () { const c0 = G.state.credits, h0 = hand.hurt; const out = ra.apply(this, arguments); work.pay[work.current] += G.state.credits - c0; work.hurt += hand.hurt - h0; return out; };
      const ro = window.awayOffer; window.awayOffer = function () { const o = ro.apply(this, arguments); if (o) work.offered++; return o; };
      // the part hunt's leads (parts.js, #1422): the clerk's scene made (offered), its name taken, and the job played at the breaker's lot
      const rl = window.partLeadEvent; window.partLeadEvent = function () { const e = rl.apply(this, arguments); if (e) { work.leads.offered++; const c = e.choices[0], run = c.run; c.run = function () { work.leads.taken++; return run.apply(this, arguments); }; } return e; };
      const rs = window.startAway; window.startAway = function (h, i) { if (h.away[i] && h.away[i].tpl === 'part') work.leads.played++; return rs.apply(this, arguments); }; }
    // The bar: each choice made in a talk at a table (a topic by its id, a follow-up scene's choice, or leaving them), and what the talks moved: credits, points at the post,
    // the sum of what the people in the registry think of the hand, and rumors heard. A main character's bar scene is its own scene, counted apart.
    const bar = { talks: 0, cast: 0, topics: {}, credits: 0, xp: 0, opinion: 0, rumors: 0, in: false };
    for (const t of BAR_TOPICS) { const m = t.make; t.make = function () { const o = m.apply(this, arguments); o.soakId = t.id; return o; }; }
    { const rr = window.addRumor; window.addRumor = function () { if (bar.in) bar.rumors++; return rr.apply(this, arguments); }; }
    const opinions = () => Object.values(G.state.people).reduce((t, p) => t + (p.opinion || 0), 0);
    startGame({ slot: 1, background: 'earth', captain: 'Sam Rowe', mode: 'hired', post: postKey, captainKey: key });
    const st = G.state;
    const LIVE_SECONDS = 20, LIVE_STEP = 0.05;  // the live flight played in each system with --frames (#656): the frame step is the game's own cap
    const fr = { raids: 0, scrams: 0, hull: 0, fuel: 0, planned: 0, seen: 0, live: 0, lost: 0 };
    const lose = loseBurnDays; loseBurnDays = (t, n) => { fr.lost += n; return lose(t, n); };  // the days a run adds to a burn (engage.js) are counted, so the days as sailed can be told from them
    const trims = [], levels = [];  // at each ship fight's start: the guns' trim, and the hand's gunner level (the marksman pick in it), so what practice earns is scored too
    if (play) for (const name of ['startShipFight', 'overload']) { const real = window[name]; window[name] = function (...a) { fr[name === 'startShipFight' ? 'raids' : 'scrams']++; if (name !== 'startShipFight') return real.apply(this, a);
      const trim = gunTrim(hired()), level = skillLevel('gunner') + (handPerk('marksman') ? 1 : 0), had = G.nextEvent, out = real.apply(this, a);
      if (handOnGuns() && G.nextEvent && G.nextEvent !== had) { trims.push(trim); levels.push(level); }  // a fight fought (a run that got away opens none), with the hand on the guns (#1414)
      return out; }; }
    const target = typeof HIRED_TARGET === 'undefined' ? 190000 : HIRED_TARGET;
    // The deck fights (deckplanui.js planFightEvent) begun: each is played to its close (planClose sets s.won) or to the hand's death, or the run is bad (below).
    const decks = [];
    { const df = window.planFightEvent; window.planFightEvent = function (s) { if (s && !decks.includes(s)) decks.push(s); return df.apply(this, arguments); }; }
    const answer = async () => {
      let kept = false;  // the dialog is a kept choice's redraw (a fight panel's next turn, or an order changed): a step of the same scene, not a new one
      const most = H ? 40 : 8;  // the scenes one answer plays before the rest are closed unanswered (with hooks, they are reported: H.stuck)
      for (let k = 0, redraws = 0, panel = false; G.dialog && k < most && redraws < 8 * 2 * PLAN.TURNS; kept || panel ? redraws++ : k++) {  // a deck fight's panels do not count against the scenes: nor do a card duel's exchanges (up to DUEL_ROUNDS of them, before any boarding)
        const d = G.dialog; panel = /^Contact: exchange \d/.test(d.event.title);
        if (/^(The Last Run|Without a Captain|Put Ashore)$/.test(d.event.title)) { if (H) await H.scene(d, -1, false); ending.v = { day: G.state.day - hired().since, title: d.event.title, how: (hired().died || hired().captainLost || {}).how }; G.dialog = null; return; }  // the endings start a new game: the chapter is over
        if (!kept) {  // a redraw is counted once, with its scene
          scenes[d.event.title] = (scenes[d.event.title] || 0) + 1;
          if (d.event.soakId) byId[d.event.soakId] = (byId[d.event.soakId] || 0) + 1; else byTitle[d.event.title] = (byTitle[d.event.title] || 0) + 1;
        }
        kept = false;
        if (odd(d.event.title + d.event.text)) bad.push('text: ' + d.event.title);
        if (radarShowing()) {  // the ship fight on the radar has no choices: it is run to its end, a cycle at a time, through each of its pauses (radarui.js)
          for (let n = 0; radarShowing() && n < 8 * RADAR.TURNS; n++) { if (H) await H.scene(d, -1, false); G.radar.running = true; radarRun(G.radar, RADAR.TURN_S); }
          if (radarShowing()) { bad.push('radar fight left open'); G.radar = null; finishEvent(); }
          continue;  // its end opened the next scene (shipFightEnd)
        }
        const fighting = () => { const s = planShowing(); return s && !('won' in s) && !s.handDied ? s : null; };  // the deck fight's page, before its close (which is a scene of its own)
        if (fighting()) {  // the deck fight on the deck plan has no choices: each turn the answer's plan, then Fight (deckplanui.js planGo), to its close
          for (let n = 0; fighting() && n < 2 * PLAN.TURNS; n++) {
            const s = fighting();
            if (H) await H.scene(G.dialog, -1, false);
            if (deckAnswer) s.pick = deckAnswer(planRules, s.state, { theirs: s.theirs, intent: s.intent });
            planGo(s);
          }
          if (fighting()) { bad.push('deck fight left open'); finishEvent(); }
          continue;  // its close opened the next scene (planClose)
        }
        const ok = d.choices.map((c, i) => i).filter(i => !d.choices[i].can || d.choices[i].can());
        if (ok.length) {
          const i = H ? H.pick(d, ok) : pick(ok), c = d.choices[i], atBar = !!(G.barState && d.event.title.startsWith(`${G.barState.name}: `));
          if (H) await H.scene(d, i, kept);
          const c0 = G.state.credits, x0 = skillXp(postKey), o0 = atBar ? opinions() : 0;
          bar.in = atBar;
          const res = chooseEvent(i);
          bar.in = false;
          if (H) await H.result(d, c, res);
          if (c.keep && res) { openEvent(res); kept = true; continue; }  // a kept choice redraws its dialog in place (ui.js)
          if (odd(res)) bad.push('result: ' + String(res).slice(0, 80));
          if (atBar) { const id = c.soakId || (/^Leave/.test(c.label) ? 'leave' : 'follow-up'); bar.talks++; bar.topics[id] = (bar.topics[id] || 0) + 1; bar.credits += G.state.credits - c0; bar.xp += skillXp(postKey) - x0; bar.opinion += opinions() - o0; }
        } else if (H) { H.stuck(d, 'no choice is open'); return; }
        finishEvent();
      }
      if (G.dialog && G.dialog.event.fight) bad.push(`fight left open: ${G.dialog.event.title}`);  // the step cap closed a fight with no settle
      if (G.dialog && H) { H.stuck(G.dialog, 'the step cap was reached'); return; }
      while (G.dialog) finishEvent();
    };
    await answer();
    // Who is gone from the crew since the last look: dead (the memorial or the fallen) or walked off.
    let seen = [...st.crew], marksSeen = 0;
    const tally = () => {
      const day = st.day - hired().since;
      for (const id of seen.filter(id => !st.crew.includes(id))) {
        const c = person(id), name = fullName(c), m = (st.memorial || []).find(m => m.key === id || (c.cast && m.key === c.cast)), f = (st.fallen || []).find(f => f.name === name);
        losses.push({ day, who: name, what: m || f || (c.cast && castDead(c.cast)) ? 'died' : 'left', why: m ? m.cause : f ? 'killed repelling boarders' : (dep => dep ? `opinion, at ${dep.place}` : 'opinion')((st.departed || []).find(x => x.key === c.cast)) });
      }
      seen = [...st.crew];
      const marks = Object.values(st.cast || {}).reduce((t, c) => t + (c.marks || []).length, 0);
      if (marks > marksSeen) losses.push({ day, who: `${marks - marksSeen} named`, what: 'marked', why: 'a skill point lost' });
      marksSeen = marks;
    };
    let runs = 0, stuck = 0, reached = null, offerDay = null, nights = 0;
    const plans = [];  // what the captain's plan at each landing pays the ship a day (0 for a light run; an ice run is marked), for tuning the wait for the market (stay.js)
    const beatDays = [], xoDays = [], waits = [], burns = [], dueBurns = {}, introRun = {};  // introRun: the run in which each main character's first scene played  // waits: days from a captain scene becoming due to its playing; burns: burns sailed with it due, the playing one included  // the day each of the captain's scenes played, and when the used ship was offered
    const since = hired().since;
    while (runs < maxLegs && stuck < 5 && !reached && !ending.v && !(H && H.done())) {
      try {
        UI.tab = atSite(st) ? 'site' : 'bar'; UI.render();  // on station at a rock there is no bar (sites.js)
        const talk = async () => { if (!atSite(st) && G.patrons && G.patrons.length) { const pat = pick(G.patrons); if (pat.cast) bar.cast++; openEvent(talkEvent(pat)); await answer(); } };
        // a landing's scenes at a port with a view wait as offers (#1192): the yard's and the run's business is taken as a player would take it, the
        // people's and the port's own by the profile, as the burn's offers are
        const takePortOffers = async () => {
          while (!G.dialog && (G.portOffers || []).length) {
            const o = G.portOffers[0], take = o.kind === 'business' || profile === 'attentive' || (profile === 'between' && offersSeen++ % 2 === 0);
            if (take) { portOfferTake(o); await answer(); } else G.portOffers = G.portOffers.filter(x => x !== o);
          }
        };
        await takePortOffers();
        await talk();
        while (stayOf(hired()) && !ending.v) { if (!passNight()) break; nights++; await answer(); await talk(); }  // a stay in port (the yard, a wait for the market) or the shifts on a rock (icerun.js)  // a stay in port (the yard, a wait for the market): each night, the bar again and what the dock brings
        if (ending.v) break;  // a scene in port ended the chapter (Put Ashore, say, on a night of a stay): there is no sail to try
        if (order) Object.assign(power(), POWER_PRESETS[order].to);  // the order, before every sail
        const armor0 = st.armor;
        if (!sail()) { stuck++; st.day += 1; continue; }
        const to = hired().run.sid, runPlanet = hired().run.planet, creditsBefore = st.credits;
        const dayOut = st.day, lostOut = fr.lost;  // the burn's days as sailed are the days from here to the arrival, less those a run added
        if (!atSite(st)) plans.push({ perDay: Math.round(hired().run.profit / Math.max(1, hired().run.days)), expected: hired().run.profit, days: hired().run.days, ice: !!hired().run.ice, light: !!hired().run.ballast });  // the leg home from a rock is the same plan
        await answer();
        if (!G.transit) { G.player.x = BURN_DIST + 40; G.player.y = 0; tryBurn(); enterTransit(); }  // clear of local traffic, as the autopilot leaves her (autopilot.js); from a rock, sail() is already in the burn (icerun.js sailHome)
        const drawAt = G.transit.times.slice(), draws = drawAt.length; if (!live) G.transit.times = [];  // as many draws as the burn would make (live: left on the burn's clock)
        if (H) await H.burn(G.transit, runPlanet);
        planOccasions();
        if (play) {  // the burn's own contact, planned and seen only if the drive is hot enough (engage.js), then answered at random
          G.transit.interceptPlanned = false; G.transit.event = null; planIntercept();
          if (G.transit.intercept && !live) {
            fr.planned++; const sp = G.transit.intercept.spec; G.transit.intercept = null;
            if (!(sp.kind === 'pirate' && Math.random() > scanVisibility() / SCAN_MAX)) { fr.seen++; G.dialog = null; openEvent(contactEvent(sp)); await answer(); }
          } else if (G.transit.intercept) fr.planned++;
        }
        for (const o of G.transit.occasions) { openEvent(occasionEvent(o)); await answer(); }
        const due = captainBeat(); if (due) dueBurns[due] = (dueBurns[due] || 0) + 1;  // a burn sailed with the scene due
        // An offer on the ship (#1184): the profile takes it at once (its scene opens and is answered) or lets it go (#1199).
        const takeOffers = async () => {
          const tr = G.transit;
          while (tr && !G.dialog && (tr.offers || []).length) {
            const o = tr.offers[0], take = profile === 'attentive' || (profile === 'between' && offersSeen++ % 2 === 0);
            if (take) { offerClick({ offer: o }); await answer(); } else tr.offers = tr.offers.filter(x => x !== o);
          }
        };
        if (!live) for (let h = 0; h < draws; h++) { G.transit.elapsed = drawAt[h] / burnSpeed(); startHappening(); await answer(); await takeOffers(); }  // each draw at the second of the burn it would fall on, so the ship's night (shiplife.js) can come into it
        for (const c of castAboard()) if ((castRec(c.cast).arc || 0) >= 1 && !(c.cast in introRun)) introRun[c.cast] = runs + 1;
        while (beatDays.length < (hired().beats || 0)) {  // read on the day she left, before the burn's days pass
          const name = CAPTAIN_BEATS[beatDays.length];
          beatDays.push(st.day - hired().since); waits.push(st.day - hired().since - CAPTAIN_BEAT_DAYS[name]); burns.push(dueBurns[name] || 1);  // due and played in the same burn: one burn
        }
        // Downtime (#1185): each of the burn's slots puts up its activities as offers; the profile takes one a slot, at random among them, or lets them go
        // (a hurried player spends none, #1199). The slot is the burn's at its middle; the burn is put back after.
        { const t = G.transit, was = { left: t.left, flipped: t.flipped }, n = t.slots || 2;
          for (let k = 0; k < n && profile !== 'hurried' && G.transit === t; k++) {
            t.left = t.total * (1 - (k + 0.5) / n); t.flipped = (k + 0.5) / n >= 0.5;
            const e = downtimeScene(), able = e.choices.filter(c => !c.can || c.can());
            const is = (c, a) => ACTIVITIES[a] && c.label === activityLabel(ACTIVITIES[a]), want = slots === 'mixed' ? (gunTrim(hired()) < 0.5 ? 'guns' : 'practise') : slots;
            const chosen = slots === 'random' ? able : slots === 'never' ? able.filter(c => !is(c, 'guns')) : slots === 'crew' ? able.filter(c => !['guns', 'practise', 'figures'].some(a => is(c, a)))
              : able.filter(c => is(c, want));
            const offered = chosen.length ? chosen : ['never', 'practise', 'crew'].includes(slots) ? able.filter(c => !is(c, 'guns')) : able;  // a policy that does not keep the guns never falls back on them
            if (offered.length && (profile === 'attentive' || offersSeen++ % 2 === 0)) { openEvent({ ...e, choices: offered }); await answer(); }
          }
          if (G.transit === t) Object.assign(t, was); }
        const rs = relationshipScene(); if (rs) { openEvent(rs); await answer(); }
        if (play) {  // the whole burn, in the game's own transit update: speed, heat and reaction mass tick as the frame loop would, the comms talk, and she arrives when the burn is done
          const t = G.transit, fuel0 = st.fuel, dt = 0.25;
          G.mode = 'transit'; G.dialog = null; t.event = null; t.elapsed = 0;
          // live: the contact opens when the burn reaches its second, and is seen only if the drive is hot enough, as the frame loop has it (engage.js)
          const contact = () => { const ic = t.intercept; if (!ic || t.event || G.dialog || t.total - t.left < ic.at) return; t.intercept = null; if (!(ic.spec.kind === 'pirate' && Math.random() > scanVisibility() / SCAN_MAX)) { fr.seen++; openEvent(contactEvent(ic.spec)); } };
          for (let k = 0; G.transit === t && k < 100000 && !ending.v; k++) {
            engineeringTick(dt); updateTransit(dt);
            if (live && G.transit === t) contact();
            if (!G.dialog) await takeOffers();
            if (H) { if (G.dialog) await answer(); await H.tick('burn', t); }
          }
          fr.fuel += fuel0 - st.fuel;
        }
        fr.hull += Math.max(0, armor0 - st.armor);  // before the ship is made whole again for the next run
        if (G.transit) arrive();  // the game's own arrival: the days, the crew's pay, the arrival line (game.js); a played burn has arrived already
        if (play) {  // a few seconds of the live flight loop in the system: its traffic speaks, the autopilot docks her, a contact may open (#656)
          for (let t = 0; t < LIVE_SECONDS && G.mode === 'flight' && !ending.v; t += LIVE_STEP) { update(LIVE_STEP); fr.live += LIVE_STEP; if (G.dialog) await answer(); if (H) await H.tick('flight'); }
        }
        if (G.mode !== 'landed') {  // the autopilot may have docked her already
          G.player = makeShip(st.shipId, 0, 0, 0); G.npcs = [];
          land(system().planets.find(p => p.name === runPlanet) || pick(system().planets));
        }
        if (H) await H.landed();
        await answer();
        if (takeJobs && !ending.v) {  // the Missions page: one station job where the board has one, and each job elsewhere put to the captain once a stop
          if (currentPlanet().services.includes('missions') && !jobBoard().done) { Mods.act('takeJob', pick(jobBoard().ids)); await answer(); }
          const away = hired().away || [], n = away.length;  // as forEach walks it: the length at the start, and an index still there
          for (let i = 0; i < n && !ending.v; i++) { if (!(i in away)) continue; const a = away[i]; if (a.booked || pitchedNow(a)) continue; work.pitched++; Mods.act('pitchJob', i); await answer(); if (a.booked) work.booked++; }
        }
        if (G.state !== st) { ending.v = ending.v || { day: st.day - since, title: 'a new game' }; break; }  // the chapter ended in a scene the titles above do not name: never read the new game as the old
        tally();
        if (plans.length) plans[plans.length - 1].sailed = (plans[plans.length - 1].sailed || 0) + st.day - dayOut - (fr.lost - lostOut);  // the burn's days as sailed, against the days planned (shorter with a hot drive, --frames); the days a run added are left out; both legs of an ice run
        if (atSite(st)) continue;  // on station at the rock (sites.js): an ice run is two legs with a stop, one run, counted and paid when it lands at its port
        runs++;
        paid.push(st.credits - creditsBefore);
        { const led = hired().ledger[0]; if (led && plans.length && led.day === st.day) { plans[plans.length - 1].realized = led.profit; if (led.shipper) { freight.taken++; if (led.late) freight.late++; if (!led.tons) freight.lost++; } } }  // what the run cleared against what she planned on
        if (hired().deal && offerDay === null) offerDay = hired().deal.day - hired().since;
        const xoKey = CAPTAINS[hired().captainKey] && CAPTAINS[hired().captainKey].xo;
        while (xoKey && xoDays.length < (castRec(xoKey).arc || 0)) xoDays.push(st.day - hired().since);
        const d = hired().deal, open = d && dealOpen(), price = open ? d.price : target;  // she is bought when the deal's price is in hand, or the chapter's if it lapsed
        // With the deal open she is bought at a yard, as the game has it: with the price in hand at a port without one she sails on (planRun heads for a yard), and
        // that burn is where the ladder's set piece comes (fightladder.js).
        if (st.credits >= price && !H && (!open || currentPlanet().services.includes('shipyard'))) reached = { runs, day: st.day, days: st.day - hired().since, credits: st.credits, regard: (st.people[hired().captain] || {}).opinion, deal: d ? { price: d.price, offered: d.day, lapsed: !dealOpen() } : null };
        for (const n of UI.notes) if (odd(n)) bad.push('note: ' + n.slice(0, 80));
        if (H && !ending.v) await H.port(answer);  // the day ashore and the buy-in
        if (!hired()) { ending.v = { day: st.day - since, title: 'Bought in', bought: true }; break; }  // the hand bought a ship: the chapter's own close
      } catch (e) { bad.push('threw: ' + String(e).slice(0, 120) + (H ? ` ${String(e.stack || '').slice(0, 600)}` : '')); break; }
    }
    const avg = (a, n) => Math.round(a / Math.max(1, n));
    if (!ending.v && hired()) tally();
    delete work.current; delete bar.in;
    if (hired()) freight.standing = { ...(hired().standing || {}) };  // each shipper's regard for the ship at the chapter's end (shippers.js)
    const deck = { begun: decks.length, settled: decks.filter(s => 'won' in s).length, died: decks.filter(s => !('won' in s) && s.handDied).length };
    return { trims, levels, messages, frames: fr, deck, hand, work, bar, nights, plans, freight, landings: landed.mix, losses, ending: ending.v, runs, days: st.day, credits: st.credits, reached, stuck, scenes, byId, byTitle, bad, beatDays, xoDays, waits, burns, introRun, firstOfficers: Object.keys(CAST).filter(k => CAST[k].xo), offerDay,
      avgPayPerRun: avg(paid.reduce((a, b) => a + b, 0), paid.length), avgDaysPerRun: Math.round(10 * st.day / Math.max(1, runs)) / 10 };
}

// The games of a distribution test, `width` at a time: each has its own browser context and its own seeded dice, so the numbers are the ones
// the seeds play one after another, and a four-core box plays them in about half the time. The results come back in the order of `seeds`.
async function soaks(seeds, opts = {}, width = 4) {
  const out = [], queue = seeds.map((seed, i) => [i, seed]);
  const worker = async () => { for (let next = queue.shift(); next; next = queue.shift()) out[next[0]] = await soak({ ...opts, seed: next[1] }); };
  await Promise.all(Array.from({ length: Math.min(width, queue.length) }, worker));
  return out;
}

// The means across the seeds of the numbers the order is judged by (#292). A chapter that ended early (the hand's death or the captain's loss)
// is left out of the days and pay, which would read short; reached is how many got to the ship's price.
function framesReport(runs, label = '') {
  const whole = runs.filter(r => !r.ending), mean = (list, f) => (list.length ? list.reduce((t, r) => t + f(r), 0) / list.length : 0);
  const one = x => Math.round(x * 10) / 10, reached = whole.filter(r => r.reached);
  console.log(`${label}${runs.length} chapters, ${whole.length} whole, ${reached.length} reached the price: runs ${one(mean(whole, r => r.runs))}, days ${one(mean(whole, r => r.days))}, ` +
    `pay/run ${Math.round(mean(whole, r => r.avgPayPerRun))}, pay/day ${one(mean(whole, r => r.credits / r.days))}, days to the price ${one(mean(reached, r => r.reached.days))}, ` +
    `the captain trusts the hand at the price in ${reached.filter(r => r.reached.regard >= 3).length} of ${reached.length} (her regard ${one(mean(reached, r => r.reached.regard || 0))} on the mean) ` +  // the vouch (#1059, #1045)
    `| per chapter: raids ${one(mean(runs, r => r.frames.raids))}, scrams ${one(mean(runs, r => r.frames.scrams))}, hull lost ${one(mean(runs, r => r.frames.hull))}, ` +
    `extra reaction mass ${one(mean(runs, r => r.frames.fuel))}, contacts seen ${one(mean(runs, r => r.frames.seen))} of ${one(mean(runs, r => r.frames.planned))}`);
}

// The jobs a chapter worked (--jobs), the means across the seeds: how many at the station and at the far end of a job elsewhere, what each paid, the share of the
// chapter's credits that was job pay, the hurts, how the jobs elsewhere went from offer to the captain's yes, and the part hunt's leads (#1422).
function jobsReport(runs) {
  const n = Math.max(1, runs.length), one = x => Math.round(x * 10) / 10, mean = f => one(runs.reduce((t, r) => t + f(r.work), 0) / n);
  const pay = runs.reduce((t, r) => t + r.work.pay.station + r.work.pay.away, 0), credits = runs.reduce((t, r) => t + r.credits, 0);
  return `jobs, a chapter's mean over ${runs.length} seeds: station ${mean(w => w.station)} worked for ${mean(w => w.pay.station)} cr, elsewhere ${mean(w => w.away)} played for ${mean(w => w.pay.away)} cr ` +
    `(offered ${mean(w => w.offered)}, put to the captain ${mean(w => w.pitched)}, agreed ${mean(w => w.booked)}); job pay ${Math.round(100 * pay / Math.max(1, credits))} percent of the credits in hand at the end; hurt by a job ${mean(w => w.hurt)} times; ` +
    `the part hunt's leads: offered ${mean(w => w.leads.offered)}, taken ${mean(w => w.leads.taken)}, played ${mean(w => w.leads.played)}`;
}

// The freight over the chapters, the means across the seeds: boards drawn and empty, contracts offered, taken, late and lost.
function freightReport(runs) {
  const n = Math.max(1, runs.length), one = x => Math.round(x * 10) / 10, mean = f => one(runs.reduce((t, r) => t + f(r.freight || {}), 0) / n);
  return `freight, a chapter's mean over ${runs.length} seeds: ${mean(f => f.boards)} boards drawn, ${mean(f => f.empty)} empty, ${mean(f => f.offered)} contracts offered, ${mean(f => f.taken)} delivered, ${mean(f => f.late)} late, ${mean(f => f.lost)} lost; at the end ${standingsLine(runs)}`;
}
// The shippers' regard for the ship at the chapter's end, the means across the seeds: how many had moved, and the best and the worst.
function standingsLine(runs) {
  const n = Math.max(1, runs.length), one = x => Math.round(x * 10) / 10, vals = r => Object.values((r.freight || {}).standing || {});
  return `${one(runs.reduce((t, r) => t + vals(r).filter(v => v !== 0).length, 0) / n)} shippers moved, best ${one(runs.reduce((t, r) => t + Math.max(0, ...vals(r)), 0) / n)}, worst ${one(runs.reduce((t, r) => t + Math.min(0, ...vals(r)), 0) / n)}`;
}

// The captain's runs over the chapters: what she planned on and what they cleared (the plans of each soak result), for tuning what she sails for (WORTH_THE_FUEL, stay.js).
function plansReport(runs) {
  const all = runs.flatMap(r => r.plans || []), trade = all.filter(p => !p.ice && !p.light && p.realized !== undefined), one = x => Math.round(x);
  const mean = f => (trade.length ? trade.reduce((t, p) => t + f(p), 0) / trade.length : 0), pct = f => Math.round(100 * trade.filter(f).length / Math.max(1, trade.length));
  const perDay = all.filter(p => !p.ice && !p.light).map(p => p.perDay).sort((a, b) => a - b), q = f => perDay[Math.floor(f * Math.max(0, perDay.length - 1))] || 0;
  return `runs over ${runs.length} seeds: ${all.length} planned (${all.filter(p => p.ice).length} ice, ${all.filter(p => p.light).length} light); a trade run planned on ${one(mean(p => p.perDay))} cr a day ` +
    `(p10 ${q(0.1)}, median ${q(0.5)}) and cleared ${one(mean(p => p.realized / Math.max(1, p.days || 1)))} a day; ${pct(p => p.realized < p.expected)} percent cleared less than planned, ${pct(p => p.realized < 0)} percent lost money`;
}

// The bar over the chapters, the means across the seeds: the talks and what they moved, and the choices by topic, most often first.
function barReport(runs) {
  const n = Math.max(1, runs.length), one = x => Math.round(x * 10) / 10, mean = f => one(runs.reduce((t, r) => t + f(r.bar), 0) / n), topics = {};
  for (const r of runs) for (const [k, c] of Object.entries(r.bar.topics)) topics[k] = (topics[k] || 0) + c;
  return `bar, a chapter's mean over ${runs.length} seeds: ${mean(b => b.talks)} choices at a table and ${mean(b => b.cast)} scenes with a main character; the talks moved ${mean(b => b.credits)} cr, ` +
    `${mean(b => b.xp)} points at the post, ${mean(b => b.opinion)} of opinion over everyone known, ${mean(b => b.rumors)} rumors heard; by topic: ` +
    Object.entries(topics).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).map(([k, c]) => `${k} ${one(c / n)}`).join(', ');
}

// The ship messages and port notes a chapter writes (the `messages` of each soak result): the means across the seeds, then the lines that come most often, as lines to print.
// `top` is how many lines are listed; a line is counted by its text with the numbers and the names taken out.
function messagesReport(runs, top = 12) {
  const n = runs.length, one = x => Math.round(x * 10) / 10, sum = f => runs.reduce((t, r) => t + f(r.messages), 0);
  const days = runs.reduce((t, r) => t + (r.days || 0), 0), lines = {};
  for (const r of runs) for (const [k, c] of Object.entries(r.messages.lines)) lines[k] = (lines[k] || 0) + c;
  const out = [`messages: ${one(sum(m => m.log) / n)} flight-log lines, ${one(sum(m => m.comm || 0) / n)} comms lines of a burn and ${one(sum(m => m.note) / n)} port notes a chapter over ${n} seeds${days ? `, ${one(100 * sum(m => m.log + (m.comm || 0) + m.note) / days)} every 100 days` : ''}`, `the most often, a chapter's mean:`];
  for (const [k, c] of Object.entries(lines).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, top)) out.push(`  ${one(c / n)}  ${k}`);
  return out;
}

// Who was lost, left or marked, per chapter, and the totals across the seeds.
function report(runs) {
  const total = {};
  for (const r of runs) {
    const items = r.losses.map(l => `${l.who} ${l.what} day ${l.day} (${l.why})`);
    if (r.ending) items.push(`ENDED day ${r.ending.day}: ${r.ending.title}${r.ending.how ? ' (' + r.ending.how + ')' : ''}`);
    console.log(`seed ${r.seed} lost or left: ${items.join('; ') || 'nobody'}`);
    const seen = new Set();
    for (const l of r.losses) { const k = `${l.what} ${/^(Ines|Tomas|Cato)/.test(l.who) ? l.who.split(' ')[0] : l.who.endsWith('named') ? 'a main character' : 'crew'}`; if (!seen.has(k)) { seen.add(k); total[k] = (total[k] || 0) + 1; } }
    if (r.ending) total[r.ending.title] = (total[r.ending.title] || 0) + 1;
  }
  const hurt = runs.reduce((n, r) => n + (r.hand ? r.hand.hurt : 0), 0), again = runs.reduce((n, r) => n + (r.hand ? r.hand.again : 0), 0), died = runs.filter(r => r.ending && r.ending.title === 'The Last Run').length;
  const nights = runs.reduce((n, r) => n + (r.nights || 0), 0);
  console.log(`${runs.length} chapters, chapters with: ${Object.entries(total).sort().map(([k, v]) => `${k} ${v}`).join(', ') || 'no losses'}${runs.some(r => r.hand) ? `; the hand was hurt ${hurt} times (${again} while still hurt) and died in ${died}` : ''}; nights in port ${Math.round(10 * nights / Math.max(1, runs.length)) / 10} a chapter`);
}

// The scene index the editor shows (editor.html), as { id, title, off, storylet } for each scene with a title; off is a scene the narrow build leaves out, storylet one that is data outside the hired chapter's registry.
async function sceneRows() {
  const { ctx, url } = await open({ scope: 'full', stall: SOAK_STALL });
  const page = await ctx.newPage();
  await page.goto(url.replace(/index\.html$/, 'editor.html'));
  await page.waitForFunction(() => window.SceneIndex && SceneIndex.rows, null, { timeout: 60000 });
  const rows = await page.evaluate(() => SceneIndex.rows.filter(r => r.title).map(r => ({ id: r.id, title: r.title, off: !!r.off, storylet: r.kind === 'data' && !r.registry, table: !!r.table })));
  await ctx.close();
  return rows;
}

// Which scenes played over the chapters, as lines to print (#512). `runs` are soak results (each holds `byId`, the plays of a storylet by its id, and `byTitle`, the plays of every other
// scene by its title) and `rows` the index (sceneRows). A storylet is found by its id; any other scene is matched by its title, so scenes that share a title share a count.
function scenesReport(runs, rows, legs, top = 10) {
  const played = new Map(), add = (key, label, n) => { const p = played.get(key) || { label, plays: 0, seeds: 0 }; p.plays += n; p.seeds++; played.set(key, p); };
  for (const r of runs) { for (const [id, n] of Object.entries(r.byId)) add(`id:${id}`, id, n); for (const [title, n] of Object.entries(r.byTitle)) add(`title:${title}`, title, n); }
  // A row the plays cannot be matched to is not judged: a table of words (scene:, lines:, beats:), a label of a family of scenes (social, family, bar) and a title with a {word} in it (the plays carry the filled one).
  const unmatched = r => !r.storylet && (r.table || /^(scene|lines|beats|social|family|bar):/.test(r.id) || /\{\w+\}/.test(r.title));
  const total = [...played.values()].reduce((t, p) => t + p.plays, 0), all = rows.filter(r => !r.off), kept = all.filter(r => !unmatched(r)), shared = new Map(), none = { plays: 0, seeds: 0 };
  const keyOf = r => (r.storylet ? `id:${r.id}` : `title:${r.title}`);
  for (const r of kept.filter(r => !r.storylet)) shared.set(r.title, (shared.get(r.title) || 0) + 1);
  const line = r => { const p = played.get(keyOf(r)) || none; return `  ${r.id}  ${r.title}${shared.get(r.title) > 1 && !r.storylet ? ' (title shared)' : ''}: ${p.plays} plays, ${p.seeds} of ${runs.length} seeds`; };
  const dead = kept.filter(r => !played.has(keyOf(r)));
  const out = [`scenes: ${total} plays over ${runs.length} seeds (${runs.map(r => r.seed).join(', ')}), up to ${legs} legs each; a storylet is found by its id, any other scene by its title`];
  out.push(`${kept.length} scenes in the narrow build (${rows.length - all.length} left out of it are not counted):`, ...kept.map(line));
  out.push(`not judged, since the plays cannot be matched to them (words tables, labels of scene families, titles with a {word}): ${all.length - kept.length}`);
  out.push(`never played in this sample: ${dead.length} of ${kept.length}`, ...dead.map(r => `  ${r.id}  ${r.title}`));
  const label = ([key, p]) => (key.startsWith('id:') ? `${(rows.find(r => r.id === p.label) || {}).title || p.label} (${p.label})` : p.label);
  out.push(`largest share of all plays:`, ...[...played].sort((a, b) => b[1].plays - a[1].plays || (a[0] < b[0] ? -1 : 1)).slice(0, top).map(e => `  ${label(e)}: ${e[1].plays} plays, ${Math.round(1000 * e[1].plays / Math.max(1, total)) / 10} percent, ${e[1].seeds} of ${runs.length} seeds`));
  const kinds = { landing: /^land-/, port: /^port-/, road: /^road-/ }, plays = re => [...played].filter(([k]) => k.startsWith('id:') && re.test(k.slice(3))).reduce((t, [, p]) => t + p.plays, 0);
  if (runs.some(r => r.landings)) {
    const mix = [0, 1, 2].map(n => runs.reduce((t, r) => t + Object.entries(r.landings || {}).filter(([k]) => (n === 2 ? Number(k) >= 2 : Number(k) === n)).reduce((s, [, c]) => s + c, 0), 0)), landings = mix[0] + mix[1] + mix[2];
    out.push(`storylet plays by kind: ${Object.entries(kinds).map(([k, re]) => `${k} ${plays(re)}`).join(', ')} (of which at night ${plays(/^road-night-/)})`,
      `landings: ${landings}, with no scene ${mix[0]}, one ${mix[1]}, two or more ${mix[2]}`);
  }
  const listed = new Set(rows.map(r => (r.storylet ? `id:${r.id}` : `title:${r.title}`))), unknown = [...played].filter(([key]) => !listed.has(key));
  // every one, with its plays, the most played first: a scene built in code (customs, the errand) is counted only here (#777)
  out.push(`played but not listed in the index: ${unknown.length}`, ...unknown.sort((a, b) => b[1].plays - a[1].plays || (a[0] < b[0] ? -1 : 1)).map(e => `  ${label(e)}: ${e[1].plays} plays`));
  return out;
}

module.exports = { SOAK_PROFILES, soak, soaks, chapter, report, framesReport, messagesReport, jobsReport, sceneRows, scenesReport, barReport, plansReport, freightReport };

if (require.main === module) {
  const arg = n => { const i = process.argv.indexOf('--' + n); return i > 0 ? process.argv[i + 1] : null; };
  const seeds = (arg('seeds') || '1').split(',').map(Number), legs = Number(arg('legs') || 40), captainKey = arg('captain'), realDraw = process.argv.includes('--real-draw'), post = arg('post') || 'gunner', frames = process.argv.includes('--frames'), engineer = arg('engineer'), jobs = process.argv.includes('--jobs');
  (async () => {
    const all = [];
    for (const seed of seeds) {
      const r = await soak({ seed, legs, captainKey, realDraw, post, frames, engineer, jobs });
      all.push(r);
      console.log(`seed ${seed} runs ${r.runs} days ${r.days} credits ${r.credits} reached ${JSON.stringify(r.reached)} pay/run ${r.avgPayPerRun} days/run ${r.avgDaysPerRun} stuck ${r.stuck} trouble ${r.beatDays[0] ?? '-'} secret ${r.beatDays[1] ?? '-'} (due ${r.waits.join(',') || '-'} days, ${r.burns.join(',') || '-'} burns) offer ${r.offerDay ?? '-'} intros ${Object.entries(r.introRun).map(([k, v]) => `${k}:${v}`).join(',') || '-'} xo [${r.xoDays.join(',')}] (days since sign-on)${jobs ? ` jobs station ${r.work.station} (${r.work.pay.station} cr) away ${r.work.away} (${r.work.pay.away} cr) hurt ${r.work.hurt}` : ''} bad ${r.bad.length} errors ${r.errors.length}`);
    }
    report(all);
    console.log(barReport(all));
    console.log(plansReport(all));
    console.log(freightReport(all));
    if (jobs) console.log(jobsReport(all));
    if (frames) framesReport(all, engineer ? `${post} with ${engineer}: ` : `${post}: `);
    if (process.argv.includes('--messages')) console.log(messagesReport(all).join('\n'));
    if (process.argv.includes('--scenes')) console.log(scenesReport(all, await sceneRows(), legs).join('\n'));
    await closeBrowser();
  })();
}
