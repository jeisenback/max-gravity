'use strict';

// The bridge: the ship's stations. At port they are the keys across the landed screen
// (Operations holds the port's own tabs); during a burn a key bar along the bottom opens
// a status sheet for each station. Every station only shows what the ship already has;
// the crew orders and manual/crewed modes come later (issue #27).
// Loaded before game.js; only calls into it at runtime.

// The burn's keys go by the rail's names (shell.js RAIL), so a room is called one thing in port and on a burn (#853); the hold has no rail entry.
const STATIONS = [
  { id: 'nav', name: 'Bridge', short: 'Bridge' },
  { id: 'weapons', name: 'Gunnery', short: 'Guns' },
  { id: 'eng', name: 'Engine', short: 'Eng' },
  { id: 'interior', name: 'Crew', short: 'Crew' },
  { id: 'comms', name: 'Comms', short: 'Comms' },
  { id: 'ops', name: 'Operations', short: 'Ops' },
];
// The console each room of the cutaway opens in a burn (#323): the same sheets as the key bar's keys, so a tap on a room and a press of its key are one thing.
const ROOM_SHEETS = { bridge: 'nav', gunnery: 'weapons', engine: 'eng', berths: 'interior', medbay: 'interior', galley: 'interior', hold: 'ops', head: 'interior', airlock: 'interior', workshop: 'eng', lifesupport: 'eng' };
const roomSheet = id => ROOM_SHEETS[id];

const tabReady = (p, id) => (!role().mayTab(id) || (scopeOff('owner') && id === 'company')) ? false : id === 'trade' ? p.services.includes('trade')
  : id === 'missions' ? p.services.includes('missions')
  : id === 'shipyard' ? p.services.includes('shipyard') || p.services.includes('outfitter')
  : true;

// ---------- station views at port ----------

// The route on a top-down plot of the system, zoomed to what the route spans (and a little more), radii on a square-root scale.
// The ship's mark moves along the line by the burn's progress, rounded so the sheet is not rebuilt every frame.
function routeSvg(from, to, progress, flipped) {
  const reach = Math.max(2, 1.3 * Math.max(placeOf(from).au, to ? placeOf(to).au : 0)), K = 135 / Math.sqrt(reach);
  const ids = [...Object.keys(SYSTEMS).filter(id => placeOf(id).au <= reach), ...[from, to].filter(id => isSite(id))];  // a site on the route is plotted too (sites.js)
  const P = id => { const o = orbitPos(id), a = Math.atan2(o.y, o.x), r = Math.sqrt(placeOf(id).au) * K; return [320 + Math.cos(a) * r, 150 + Math.sin(a) * r]; };
  const rings = [...new Set(ids.filter(id => !isSite(id)).map(id => placeOf(id).au))].map(au => `<circle cx="320" cy="150" r="${(Math.sqrt(au) * K).toFixed(1)}" fill="none" stroke="#14243a"/>`).join('');
  const dots = ids.map(id => { const [x, y] = P(id); return (`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3" ` +
      `fill="#7f95ab"/>${id === from || id === to ? '' : `<text class="lbl" x="${(x + 6).toFixed(1)}" y="${(y + 3).toFixed(1)}" fill="#4b617a" font-size="13">${placeOf(id).name}</text>`}`); }).join('');
  let course = '';
  const [fx, fy] = P(from);
  course += `<circle cx="${fx.toFixed(1)}" cy="${fy.toFixed(1)}" r="6" fill="none" stroke="#5fd35f" stroke-width="2"/><text x="${(fx + 9).toFixed(1)}" y="${(fy - 8).toFixed(1)}" fill="#d4e4f5" font-size="16">${placeOf(from).name}</text>`;
  if (to && to !== from) {
    const [tx, ty] = P(to), sx = fx + (tx - fx) * progress, sy = fy + (ty - fy) * progress, mx = (fx + tx) / 2, my = (fy + ty) / 2;
    course += `<line x1="${fx.toFixed(1)}" y1="${fy.toFixed(1)}" x2="${tx.toFixed(1)}" y2="${ty.toFixed(1)}" stroke="#6fb0ff" stroke-dasharray="5 5" opacity=".6"/>
      ${progress > 0 ? `<line x1="${fx.toFixed(1)}" y1="${fy.toFixed(1)}" x2="${sx.toFixed(1)}" y2="${sy.toFixed(1)}" stroke="#6fb0ff" stroke-width="2"/>` : ''}
      <circle cx="${mx.toFixed(1)}" cy="${my.toFixed(1)}" r="2.5" fill="${flipped ? '#ff9a3c' : '#4b617a'}"/>
      <circle cx="${tx.toFixed(1)}" cy="${ty.toFixed(1)}" r="8" fill="none" stroke="#6fb0ff" stroke-width="2"/><text x="${(tx + 11).toFixed(1)}" y="${(ty - 9).toFixed(1)}" fill="#d4e4f5" font-size="16">${placeOf(to).name}</text>
      ${progress > 0 ? `<circle cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="4" fill="#d4e4f5"/>` : ''}`;
  }
  return `<rect width="640" height="300" fill="#050a11"/>${rings}<circle cx="320" cy="150" r="5" fill="#e8d17a"/>${dots}${course}
    <text x="14" y="24" fill="#7f95ab" font-size="11" letter-spacing="2">ROUTE</text>`;
}

// The burn's peak speed and the distance covered, in the course card (they were the BURN panel's footer).
function burnReads() {
  const b = burnState();
  return conRead('Peak', fmtKms(b.peak)) + conRead('Distance', `${(b.covered / 1e6).toFixed(1)} of ${(b.dist / 1e6).toFixed(1)} million km`);
}

// The Navigation station as a console: the route on the display, the course beside it, and the helm along the bottom.
function navigationPanel() {
  const st = G.state, t = G.transit, plots = role().mayAct('plot'), plan = !plots && !t ? currentPlan() : null;  // the owner and the co-op plot their own course on the system map; a hand's is the captain's plan (#1358)
  const to = t ? t.to : !plots ? (plan && (plan.site || plan.sid)) : (st.dest && st.dest !== st.systemId ? st.dest : null);  // an ice run's first leg is to the rock (#979)
  const progress = t ? Math.round(Math.min(1, 1 - t.left / t.total) * 100) / 100 : 0;
  const helm = notYours('pilot') ? `${roleHolder('pilot') ? roleName('pilot') : 'The helm'} has the helm`
    : postMode('pilot') === 'manual' ? 'You have the helm' : `${roleName('pilot')} has the helm`;
  const course = t
    ? conRead('Destination', placeOf(t.to).name) + conRead('Burn', `${Math.round(progress * 100)}%, ${t.flipped ? 'braking' : 'accelerating'}`) + burnReads() + conRead('Arrival', dateOf(transitEta(t))) + conRead('Reaction mass', `${st.fuel}/${ship().fuel}`)
    : to ? conRead('Destination', placeOf(to).name) + conRead('Distance', `${distAU(st.systemId, to).toFixed(2)} AU`) + conRead('Burn', `${travelDays(st.systemId, to)} days`)
        + (!plots ? '' : conRead('Reaction mass', `${burnFuel(st.systemId, to)} of ${st.fuel}`))
    : '<p class="hint">No course set.</p>';
  return consoleHtml({
    title: 'Navigation', status: helm,
    screen: `<svg class="con-plant" viewBox="0 0 640 300" role="img" aria-label="Route plot">${routeSvg(st.systemId, to, progress, t && t.flipped)}</svg>`,
    side: conCard('Course', course),
    controls: !plots ? `${t ? '' : '<p class="hint">The captain picks where she goes, and sails when you are ready.</p>'}${postHtml('pilot')}`
      : `${t ? '' : `<div class="row"><button data-action="map">System map</button></div><p class="hint">${to ? '' : 'Open the system map and pick a destination. '}Take off from the bar below, fly clear of the planet, and start the burn.</p>`}${routeHtml()}${postHtml('pilot')}`,
  });
}

UI.views.nav = navigationPanel;

const armament = () => {
  const st = G.state, s = ship();
  const fitted = Object.entries(st.outfits).filter(([id, n]) => n > 0 && OUTFITS[id]).map(([id, n]) => `${OUTFITS[id].name}${n > 1 ? ` x${n}` : ''}`);
  return `<p class="desc">${s.guns} gun${s.guns > 1 ? 's' : ''}. Armor ${st.armor}/${s.armor}.</p>
    <p class="hint">${fitted.length ? `Fitted: ${fitted.join(', ')}.` : 'No outfits fitted.'}</p>`;
};

// What the ship carries to a fight, on the hull: the guns along the spine (colored by the fire control's condition),
// the close-defense turrets underneath, and the torpedo tubes in the bow, filled for each torpedo held.
function gunnerySvg() {
  const st = G.state, s = ship(), fire = condColor(condition().fire), pdc = Math.min(2, (st.outfits || {}).pdc || 0);
  const guns = Math.min(6, s.guns), spineY = x => 112 - (x - 110) * 12 / 360, keelY = x => 188 + (x - 110) * 12 / 360;
  const mounts = Array.from({ length: guns }, (_, i) => { const x = 180 + i * 48; return (`<rect x="${x}" y="${(spineY(x) - 16).toFixed(1)}" ` +
      `width="22" height="14" rx="3" fill="#0a1320" stroke="${fire}" stroke-width="2"/><line x1="${x + 22}" y1="${(spineY(x) - 9).toFixed(1)}" ` +
      `x2="${x + 44}" y2="${(spineY(x + 22) - 9).toFixed(1)}" stroke="${fire}" stroke-width="3"/>`); }).join('');
  const turrets = Array.from({ length: pdc }, (_, i) => { const x = 210 + i * 80; return (`<circle cx="${x}" cy="${(keelY(x) + 9).toFixed(1)}" r="8" ` +
      `fill="#0a1320" stroke="#5fd35f" stroke-width="2"/><line x1="${x - 5}" y1="${(keelY(x) + 9).toFixed(1)}" x2="${x + 5}" ` +
      `y2="${(keelY(x) + 9).toFixed(1)}" stroke="#5fd35f"/><line x1="${x}" y1="${(keelY(x) + 4).toFixed(1)}" x2="${x}" ` +
      `y2="${(keelY(x) + 14).toFixed(1)}" stroke="#5fd35f"/>`); }).join('');
  const held = Math.min(TORP_MAX, st.torpedoes || 0);
  const tubes = s.launcher ? `<rect x="494" y="139" width="${TORP_MAX * 11 + 8}" height="22" rx="3" fill="#0a1320" stroke="#34506e"/>${Array.from({ length: TORP_MAX }, (_, i) => `<circle cx="${503 + i * 11}" cy="150" r="4" fill="${i < held ? '#6fb0ff' : 'none'}" stroke="#6fb0ff"/>`).join('')}` : '';
  return `${hullSvg()}${mounts}${turrets}${tubes}
  <text x="14" y="24" fill="#7f95ab" font-size="11" letter-spacing="2">ARMAMENT</text>
  <g class="lbl" font-size="11" fill="#7f95ab" letter-spacing="1">
    <text x="180" y="${(spineY(180) - 26).toFixed(0)}">${guns} GUN${guns === 1 ? '' : 'S'}</text>
    ${pdc ? `<text x="180" y="${(keelY(180) + 34).toFixed(0)}">${pdc} POINT DEFENSE</text>` : ''}
    ${s.launcher ? `<text x="494" y="178">TORPEDOES ${torpsShown()}</text>` : '<text x="494" y="150">NO LAUNCHER</text>'}
  </g>`;
}

// The Weapons station as a console: the armament on the display, the fire deck beside it, and the gunner's post along the bottom.
// The parts of the fight a hand plays on the radar (radar.js, radarui.js), with this ship's numbers (#851).
function fightCard() {
  const me = ship(), moves = knownMoves(career());
  return conCard('The fight', [
    conRead('Guns', `${me.guns}, aimed at her hull or a part by a mark on her contact`),
    conRead('Gun trim', trimWord(fightTrim()), `style="color:${condColor({ kept: 100, letGo: 0 }[trimMark(fightTrim())] ?? 50)}"`),  // the guns' trim (guns.js): the hand's, or the crew gunner's held one, colored by the marks its word is (#1413)
    conRead('Heat', `over ${RADAR.HEAT_CAP} the gun locks until it bleeds off, ${FIGHT.HEAT_VENT} a cycle`),
    ...(me.launcher ? [conRead('Torpedoes', role().canTrade ? `${Math.min(TORP_MAX, G.state.torpedoes || 0)} of ${TORP_MAX}` : `${torpsShown()}, ${sceneSay('scene:screens', 'torps.kept', { n: HAND_TORPS })}`)] : []),  // on a captain's ship, hers (#956)
    conRead('Point defence', me.pdc ? `reaches ${handPerk('pd-watch') ? RADAR.PDC_WATCH : RADAR.PDC_R} km; the fire control runs the gun or it each cycle, never both` : 'none fitted'),
    conRead('Moves', moves.length ? `${moves.map(id => fightSay(`move.name.${id}`)).join(', ')}: learned, and not yet offered on the radar` : 'none yet: the crew teach them on a burn'),
  ].join(''));
}

function weaponsPanel() {
  const st = G.state, c = condition(), deck = playerCounts();
  const status = notYours('gunner') ? `${roleHolder('gunner') ? roleName('gunner') : 'The gunner'} has the guns`
    : postMode('gunner') === 'manual' ? 'You have the guns' : `${roleName('gunner')} has the guns`;
  const cards = ts => ts.map(t => conRead(DUEL_CARDS[t].name, deck[t])).join('');
  return consoleHtml({
    title: 'Weapons', status,
    screen: `<svg class="con-plant" viewBox="0 0 640 300" role="img" aria-label="Armament diagram">${gunnerySvg()}</svg>`,
    side: (hired() ? fightCard() : conCard('Fire deck', `<div class="hint">Threats</div>${cards(DUEL_THREATS)}<div class="hint">Answers</div>${cards(DUEL_ANSWERS)}`))  // a hand fights turn by turn; the deck is an owner's (#851)
      + conCard('Gun systems', `${conRead('Weapons power', `${power().weapons}%`)}${conRead('Fire control', `${Math.round(c.fire)}%`)}${armament()}`),
    controls: `${projectsHtml('gunner')}${postHtml('gunner')}${fitHtml()}`,
  });
}

UI.views.weapons = weaponsPanel;

// Who is at a post: the crew member who has it, or you when you do it yourself. A post nobody holds and you do not run is empty.
function postOccupant(id) {
  const h = postHolder(id);
  if (notYours(id)) return h ? { who: h } : null;
  return postMode(id) === 'crewed' ? { who: h } : { you: true };
}

// A deck plan of the cutaway's tower (shiplife.js, #972): nose up, each deck a row of its rooms, the water tank a band over the drive deck and
// the ladder down the middle, with each person in the room they spend their time in, and the posts nobody holds left empty. A ring shows
// how someone is doing: blue is well, amber is having a hard time or hurt (an injured hand holds no post). In svg units: the plan 640 wide,
// a deck's row 50 tall at a step of 54 from the first at top, the tank's band 30.
const DECK_PLAN = { top: 48, row: 50, step: 54, tank: 30 };
const deckPlanH = lay => DECK_PLAN.top + lay.decks.length * DECK_PLAN.step + DECK_PLAN.tank + 12;
function deckSvg() {
  const lay = LAYOUTS.freighter, P = DECK_PLAN, H = deckPlanH(lay), last = lay.decks.length - 1, X = f => 30 + f * 580;
  const rowY = i => P.top + i * P.step + (i > lay.tankAfter ? P.tank : 0), tankY = rowY(lay.tankAfter) + P.row + 2, bottom = rowY(last) + P.row + 4;
  const ring = c => moodLow(c) || (G.state.injured || {})[c.id] ? '#ff9a3c' : '#6fb0ff';
  const homeRoom = role => HAUNTS[role] ? Object.entries(HAUNTS[role]).sort((a, b) => b[1] - a[1])[0][0] : 'berths';
  const placed = Object.keys(POSTS).map(id => ({ room: homeRoom(POSTS[id].role), o: postOccupant(id) }));
  placed.push({ room: 'bridge', o: role().captain === 'npc' ? { who: hiredCaptain() } : { you: true } });  // the captain's place is the bridge: the hand's, on their own (#1045)
  const holders = new Set(Object.keys(POSTS).map(postHolder).filter(Boolean));
  for (const c of crewMembers()) if (!holders.has(c)) placed.push({ room: homeRoom(c.role), o: { who: c } });
  const rooms = ROOMS.map(r => {
    const y0 = rowY(r.deck), y1 = y0 + P.row, floor = y1 - 14, w = (r.x1 - r.x0) * 580, across = r.x0 < LADDER && r.x1 > LADDER;
    const cx0 = across ? X((r.x0 + LADDER) / 2) : X(r.mid), room = across ? (LADDER - r.x0) * 580 : w;  // a room the well runs through keeps its people in its left half
    let out = `<rect x="${X(r.x0) + 1}" y="${y0}" width="${w - 2}" height="${P.row}" rx="4" fill="#0a1320" stroke="#34506e"/><text class="lbl" x="${X(r.x0) + 6}" y="${y0 + 13}" fill="#7f95ab" font-size="12" letter-spacing="1">${r.name.toUpperCase()}</text>`;
    if (r.id === 'berths') {  // the bunks in its right half
      const n = Math.min(6, ship().berths), used = berthsUsed(), cols = Math.ceil(n / 2), bx = X(LADDER) + 12, bw = X(r.x1) - 12 - bx;
      out += Array.from({ length: n }, (_, i) => `<rect x="${(bx + bw * (Math.floor(i / 2) + 0.5) / cols - 12).toFixed(1)}" y="${y0 + 18 + (i % 2) * 16}" width="24" height="12" rx="2" fill="${i < used ? '#1d3a5c' : 'none'}" stroke="#34506e"/>`).join('');
    }
    const here = placed.filter(q => q.room === r.id), seen = new Set(), who = here.filter(q => { const k = q.o && q.o.you ? 'you' : null; return !k || !seen.has(k) && seen.add(k); });
    const perRow = Math.max(1, Math.floor((room - 8) / 24));  // a crowded room stacks its people in rows
    return out + who.map((q, i) => {
      const row = Math.floor(i / perRow), inRow = Math.min(perRow, who.length - row * perRow), cx = (cx0 + ((i % perRow) - (inRow - 1) / 2) * 24).toFixed(1), cy = floor - row * 24;
      if (!q.o) return `<circle cx="${cx}" cy="${cy}" r="10" fill="none" stroke="#4b617a" stroke-dasharray="4 4"/>`;
      if (q.o.you) return `<circle class="person" cx="${cx}" cy="${cy}" r="10" fill="#12202f" stroke="#5fd35f" stroke-width="3"/><text x="${cx}" y="${cy + 3}" fill="#d4e4f5" font-size="11" text-anchor="middle">YOU</text>`;
      const c = q.o.who;
      const clip = `face-${String(c.id).replace(/\W/g, '')}-${i}`;  // the portrait, cut to the token's circle, inside the mood ring
      return (`<clipPath id="${clip}"><circle cx="${cx}" cy="${cy}" r="10"/></clipPath><g class="face" ` +
          `clip-path="url(#${clip})">${portraitSvg(c).replace('<svg class="char-portrait"', (
          `<svg class="char-portrait" x="${cx - 10}" y="${cy - 10}" width="20" height="20" ` +
          `style="width:20px;height:20px;max-width:none;border:0;border-radius:0"`))}</g><circle ` +
          `class="person" cx="${cx}" cy="${cy}" r="10" fill="none" stroke="${ring(c)}" stroke-width="3"/>`);
    }).join('');
  }).join('');
  const lx = X(LADDER), ly0 = rowY(0) + 6, ly1 = rowY(last) + P.row - 4;
  const ladder = `<line x1="${lx - 5}" y1="${ly0}" x2="${lx - 5}" y2="${ly1}" stroke="#4a6a8c"/><line x1="${lx + 5}" y1="${ly0}" x2="${lx + 5}" y2="${ly1}" stroke="#4a6a8c"/>` +
    Array.from({ length: Math.floor((ly1 - ly0) / 11) + 1 }, (_, i) => `<line x1="${lx - 5}" y1="${ly0 + i * 11}" x2="${lx + 5}" y2="${ly0 + i * 11}" stroke="#4a6a8c"/>`).join('');
  const tank = `<rect x="${X(0) + 1}" y="${tankY}" width="578" height="${P.tank - 4}" rx="4" fill="#12304a" stroke="#34506e"/><text class="lbl" x="${X(0) + 6}" y="${tankY + 17}" fill="#7f95ab" font-size="12" letter-spacing="1">WATER</text>`;
  return `<rect x="0" y="0" width="640" height="${H}" fill="#050a11"/>
    <path d="M${X(0) - 6} ${bottom} L${X(0) - 6} ${P.top - 2} Q${X(0) - 6} 34 ${X(0.2)} 34 L${X(0.8)} 34 Q${X(1) + 6} 34 ${X(1) + 6} ${P.top - 2} L${X(1) + 6} ${bottom} Z" fill="#0e1826" stroke="#34506e" stroke-width="2"/>${tank}${rooms}${ladder}
    <text x="30" y="26" fill="#7f95ab" font-size="11" letter-spacing="2">DECK PLAN</text>`;
}

// The Interior station as a console: the deck plan and who has which post.
function interiorPanel() {
  const st = G.state, t = G.transit, crew = crewMembers();
  const captainRow = conRead('Captain', raw(role().captain === 'npc' ? personLink(hiredCaptain()) : `${youLink()}, in command`));
  const posts = captainRow + Object.keys(POSTS).map(id => {
    const o = postOccupant(id), h = postHolder(id);
    const mood = h && ((st.injured || {})[h.id] ? ', injured' : moodLow(h) ? ', having a hard time' : '');
    return conRead(POSTS[id].name, o ? raw(o.you ? youLink() : `${personLink(o.who)}${mood}`) : 'Nobody');
  }).join('');
  // Crew who hold no post: the roles without one, a second hand, or someone too hurt to work.
  const holders = new Set(Object.keys(POSTS).map(postHolder).filter(Boolean));
  const off = crew.filter(c => !holders.has(c)).map(c => conRead(raw(personLink(c)), `${ROLE_NAMES[c.role]}${(st.injured || {})[c.id] ? ', injured' : moodLow(c) ? ', having a hard time' : ''}`)).join('');
  return consoleHtml({
    title: 'Interior', status: `${crew.length} crew, ${berthsUsed()}/${ship().berths} berths`,
    screen: `<svg class="con-plant" viewBox="18 14 604 ${deckPlanH(LAYOUTS.freighter) - 14}" role="img" aria-label="Deck plan">${deckSvg()}</svg>`,
    side: conCard('Posts', posts) + (off ? conCard('Off post', off) : ''),
  });
}

const crewViewBase = UI.views.crew;
UI.views.crew = function () { return interiorPanel() + crewViewBase.call(this); };

// The cargo bay: a cell for each ton the hold takes, filled in a color for each commodity aboard, in the order of the manifest.
const CARGO_COLORS = ['#6fb0ff', '#5fd35f', '#ff9a3c', '#b08fff', '#e8d17a', '#9fb4c2', '#ff6a8a'];
// `booked`: a contract's load not yet aboard ({ id, tons }, #686), drawn as dashed cells in its color after what is held.
function bayGrid(booked = null) {
  const st = G.state, cap = ship().cargo, cols = cap > 60 ? 20 : 10, rows = Math.ceil(cap / cols), cell = Math.min(34, Math.floor(580 / cols) - 3);  // the last column ends inside the 640-wide plan
  const fill = COMMODITIES.flatMap((c, i) => Array(Math.max(0, Math.round(st.cargo[c.id] || 0))).fill(i));
  const dashed = booked ? Array(Math.max(0, Math.round(booked.tons))).fill(COMMODITIES.findIndex(c => c.id === booked.id)) : [];
  const cells = Array.from({ length: cap }, (_, i) => {
    const x = 40 + (i % cols) * (cell + 3), y = 50 + Math.floor(i / cols) * (cell + 3), c = fill[i], b = dashed[i - fill.length];
    return c === undefined ? (b === undefined ? `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="3" fill="none" stroke="#22384f"/>`
      : `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="3" fill="none" stroke="${CARGO_COLORS[b % CARGO_COLORS.length]}" stroke-dasharray="3 2" data-booked="${booked.id}"/>`)
      : `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="3" fill="${CARGO_COLORS[c % CARGO_COLORS.length]}" opacity=".85" data-bay="${COMMODITIES[c].id}"/>`;
  }).join('');
  return { svg: `<svg class="con-plant" viewBox="0 0 640 ${Math.max(150, 62 + rows * (cell + 3))}" role="img" aria-label="Cargo bay"><text x="40" y="30" fill="#7f95ab" font-size="11" letter-spacing="2">CARGO BAY</text>${cells}</svg>`, fill };
}

// The Operations station as a console: the cargo bay on the display, the manifest and the contracts beside it.
function operationsPanel() {
  const st = G.state, s = ship(), hand = hired() && chapterOf(st) === 1 ? hired() : null, held = hand && heldContract(hand);  // the captain's hold is chapter one's; the co-op's hold is its own (#891)
  const booked = held && !hand.run && !(st.cargo[held.good] > 0) ? { id: held.good, tons: held.tons, shipper: held.shipper } : null;  // the contract at the dock: its load goes aboard at sailing (hired.js sail)
  const bay = bayGrid(booked);
  const bookedRow = booked ? String(h`<div class="con-read"><span><i class="con-swatch booked" style="border-color:${CARGO_COLORS[COMMODITIES.findIndex(c => c.id === booked.id) % CARGO_COLORS.length]}"></i>${goodName(booked.id)}</span><b>${booked.tons}t booked</b></div><p class="hint">Loads at sailing, for ${booked.shipper}.</p>`) : '';
  const manifest = String(listHtml(COMMODITIES.filter(c => st.cargo[c.id] > 0), c => h`<div class="con-read"><span><i class="con-swatch" style="background:${CARGO_COLORS[COMMODITIES.indexOf(c) % CARGO_COLORS.length]}"></i>${c.name}</span><b>${st.cargo[c.id]}t</b></div>`));
  const jobs = String(listHtml(st.missions, m => h`<div class="hint">${m.title} (due ${dateOf(m.deadline)})</div>`));
  return consoleHtml({
    title: 'Operations', status: hand ? String(h`The captain's hold: ${cargoUsed()}/${s.cargo}t, Capt. ${hiredCaptain().first} ${hiredCaptain().last}`) : `Hold ${cargoUsed()}/${s.cargo}t`,
    screen: bay.svg,
    side: (held ? contractPaperHtml(held, st.day) : '') + conCard('Manifest', manifest + bookedRow || '<p class="hint">The hold is empty.</p>') + (jobs || !hand ? conCard('Contracts', jobs || '<p class="hint">No active contracts.</p>') : ''),  // the paper (readouts.js); a hand with no errand has no contracts to show
    controls: G.transit ? '<p class="hint">Trade, contracts, and the bar open when you dock.</p>' : '',
  });
}

const portView = UI.views.port;
UI.views.port = function () { return (hired() && chapterOf(G.state) === 1 ? (forShare() ? buyInHtml() : '') + runHtml() : '') + operationsPanel() + portView.call(this); };  // a hand's first question is what the captain will do next, so the run leads, after the co-op's Sign on at Ceres while the berth is held (#994); the co-op's runs are its own (#891)

// The shipyard is Engineering's page at port; the engineer's post leads it.
const shipyardView = UI.views.shipyard;
UI.views.shipyard = function () { return engineerPanel() + (hired() && chapterOf(G.state) === 1 ? (forShare() ? '' : buyInHtml()) : shipyardView.call(this)); };  // the share's offer is chapter one's, and at the co-op's office it is on the Port page, not here too (#1098); the co-op refuels, repairs and fits out (#891)

// ---------- the viewscreen at port ----------

const VISTA_R = 360;  // the vista body's sprite radius; the strip gets it scaled
const bridgeStars = Array.from({ length: 90 }, (_, i) => ({ x: (i * 0.6180339) % 1, y: (i * 0.4142135 + 0.13) % 1, z: 0.3 + (i * 0.7071) % 0.7 }));

// A hand-made backdrop for a port (VISTA_IMAGES, js/data.js), once it has loaded; null until then, or when there is none
// or it failed to load, and the painted scene is drawn instead.
function vistaImage(name) {
  const src = VISTA_IMAGES[name];
  if (!src) return null;
  if (!VISTA_IMAGE_CACHE[name]) { const img = new Image(); img.src = src; VISTA_IMAGE_CACHE[name] = img; }
  const img = VISTA_IMAGE_CACHE[name];
  return img.complete && img.naturalWidth ? img : null;
}

// The port seen from the dock: the docked body painted large, its limb across the bottom of the strip and sky above
// (a station, not being a world, hangs whole in the middle), lit by the sun, with the parent world behind a moon or
// a station and the station ring turning ahead. A dock faces the day side: a sun below the horizon is mirrored above it.
function drawViewscreen(time) {
  const c = document.getElementById('vs');
  if (!c || G.mode !== 'landed') return;
  const d = Math.min(window.devicePixelRatio || 1, 2), w = c.clientWidth, h = c.clientHeight;
  if (!w || !h) return;
  if (c.width !== Math.round(w * d) || c.height !== Math.round(h * d)) { c.width = Math.round(w * d); c.height = Math.round(h * d); }
  const g = c.getContext('2d'), st = G.state, sys = system(), p = currentPlanet();
  g.setTransform(d, 0, 0, d, 0, 0);
  g.fillStyle = '#03070a'; g.fillRect(0, 0, w, h);
  if (!p) return;  // a save whose port is unknown: the sky alone
  const view = c.classList.contains('view') && portLayout(p, st);
  if (view) {
    const now = portViewNow(p, view); G.portRooms = drawPortView(g, w, h, view, time, now.hour, now.cast, now.look, portCamera(view, w, h, G.portPan ? G.portPan.at : 0));  // a wide port pans (portview.js, #1188)
    const seen = b => { const x0 = Math.max(0, Math.min(b.x, w - 240)), x1 = Math.min(w, Math.max(b.x + b.w, 240)); return { ...b, x: x0, w: Math.max(240, x1 - x0) }; };  // at a wide port, a room's tag goes on the part of it in view, or the edge nearest it (#1424)
    const rooms = G.portRooms.filter(b => b.id && b.w).map(b => (G.portPan ? seen(b) : b)), heads = G.portRooms.filter(b => b.head).map(b => ({ id: b.head.id, head: b.head }));  // a landing's offers as tags (portview.js, #1192)
    G.portOfferBoxes = drawDowntimeTags(portOffersNow(p, view, now.cast), rooms, heads, { x: 0, y: PORT_BAR, w, h: h - PORT_BAR }, g);
    return;
  }  // a port drawn as a place, on its Port page, with its people (portview.js, #1101, #1102)
  if (p.site) { const r = sunLight(); return drawSiteVista(g, w, h, p, { angle: Math.sin(r.angle) > 0 ? -r.angle : r.angle, strength: r.strength }); }  // on station: the rock (sites.js)
  const img = vistaImage(p.name);
  if (img) {  // cover the strip, centred
    const k = Math.max(w / img.naturalWidth, h / img.naturalHeight), iw = img.naturalWidth * k, ih = img.naturalHeight * k;
    g.drawImage(img, (w - iw) / 2, (h - ih) / 2, iw, ih);
    return;
  }
  for (const s of bridgeStars) { g.fillStyle = `rgba(215,229,233,${0.2 + s.z * 0.6})`; g.fillRect(s.x * w, s.y * h, Math.max(1, s.z * 1.6), Math.max(1, s.z * 1.6)); }
  const real = sunLight(), sun = { angle: Math.sin(real.angle) > 0 ? -real.angle : real.angle, strength: real.strength };
  const back = BACKDROPS[st.systemId] || (sys.planets[0].name !== p.name ? sys.planets[0] : null);
  if (back) {
    const br = h * 0.22, bx = w * 0.78, by = h * 0.3;
    drawBody({ name: back.name, color: back.color, r: br }, bx, by, { g, sun });
    g.fillStyle = 'rgba(3,7,10,0.35)';  // distance haze
    g.beginPath(); g.arc(bx, by, br * 1.02, 0, Math.PI * 2); g.fill();
  }
  // The body is one sprite at a fixed radius, drawn scaled to the strip, so a resize does not fill the cache with a sprite
  // per width (VISTA_R, and 64 for a station).
  const art = BODY_ART[p.name] || {}, scaled = (pl, x, y, r) => { g.save(); g.translate(x, y); g.scale(r / pl.r, r / pl.r); drawBody(pl, 0, 0, { g, sun }); g.restore(); };
  if (art.type === 'station') scaled({ name: p.name, color: p.color, r: 64 }, w * 0.32, h * 0.5, h * 0.42);
  else {
    // An asteroid's lumpy outline runs under the radius, so it sits higher. The pole faces the dock, so a world's polar
    // cap is left off this sprite: a cap would be a white band across the whole limb.
    const R = Math.min(w * 0.7, VISTA_R);
    scaled({ name: p.name, color: p.color, r: VISTA_R, art: art.caps ? { caps: null } : undefined }, w * 0.32, h + R * (art.type === 'asteroid' ? 0.6 : 0.72), R);
  }
  // The station ring turning ahead.
  const ox = w * 0.74, oy = h * 0.46, rx = Math.min(w * 0.14, h * 0.9), ry = rx * 0.32, tilt = -0.25, a = Settings.reduceMotion ? 0 : time / 6000;
  g.strokeStyle = '#7f97a1'; g.lineWidth = 3; g.beginPath(); g.ellipse(ox, oy, rx, ry, tilt, 0, 7); g.stroke();
  g.fillStyle = '#d7e5e9';
  for (let i = 0; i < 12; i++) {
    const t = a + i * Math.PI / 6, ex = Math.cos(t) * rx, ey = Math.sin(t) * ry;
    g.fillRect(ox + ex * Math.cos(tilt) - ey * Math.sin(tilt) - 2, oy + ex * Math.sin(tilt) + ey * Math.cos(tilt) - 2, 4, 4);
  }
}

// ---------- the key bar and status sheets during a burn ----------

function transitSheet(id) {
  switch (id) {
    case 'nav': return navigationPanel();
    case 'weapons': return weaponsPanel();
    case 'eng': return `${engineerPanel()}<p class="hint">Full repairs and outfits are done at a shipyard.</p>`;
    case 'interior': return interiorPanel();
    case 'comms': return commsPanel();
    case 'person': return characterPanel();
    default: return operationsPanel();
  }
}

function buildBridgeKeys() {
  const keys = Object.assign(document.createElement('div'), { id: 'bkeys', className: 'scroll', hidden: true });
  keys.innerHTML = STATIONS.map(s => `<button data-bst="${s.id}" aria-label="${s.name}"><span class="full">${s.name}</span><span class="short" aria-hidden="true">${s.short}</span></button>`).join('');
  const sheet = Object.assign(document.createElement('div'), { id: 'bsheet', hidden: true });
  document.body.append(sheet, keys);
  const click = e => {
    const k = e.target.closest('[data-bst]'), act = e.target.closest('[data-action]');
    if (e.target.closest('[data-bclose]')) { Sfx.click(); G.bridgeOpen = null; syncBridge(true); }  // the sheet's own close button (#913)
    else if (act && !act.disabled) { Sfx.click(); Mods.act(act.dataset.action, act.dataset.arg); syncBridge(true); }
    else if (k) { G.bridgeOpen = G.bridgeOpen === k.dataset.bst ? null : k.dataset.bst; Sfx.click(); syncBridge(true); }
  };
  keys.addEventListener('click', click);
  sheet.addEventListener('click', click);
  sheet.addEventListener('input', powerInput);
}

function syncBridge(force) {
  const keys = document.getElementById('bkeys'), sheet = document.getElementById('bsheet');
  if (!keys) return;
  const show = G.mode === 'transit' && G.transit && !G.transit.event && !G.dialog && !G.paused;
  if (!show) G.bridgeOpen = null;
  keys.hidden = !show;
  sheet.hidden = !show || !G.bridgeOpen;
  if (!show) return;
  const tut = (tutorialAt() || {}).key;  // the walk-through's step points at this key (tutorial.js, #1383)
  for (const b of keys.querySelectorAll('[data-bst]')) b.classList.toggle('tut', b.dataset.bst === tut);
  const view = G.W - G.hudW;  // the part of the screen not taken by the HUD sidebar
  keys.style.right = `${G.hudW}px`;
  keys.classList.toggle('compact', view < 700);  // short names when the keys would not fit
  sheet.style.right = `${G.hudW}px`;
  sheet.style.left = `${view / 2}px`;
  sheet.style.width = `${Math.min(['nav', 'eng', 'weapons', 'comms', 'ops', 'person'].includes(G.bridgeOpen) ? 720 : 520, view - 24)}px`  // a console is wide enough for its two columns;
  keys.querySelectorAll('[data-bst]').forEach(b => b.classList.toggle('active', b.dataset.bst === G.bridgeOpen));
  if (G.bridgeOpen) {
    const html = transitSheet(G.bridgeOpen);
    if (force || !sheet.dataset.html || (G.bridgeOpen !== 'eng' && sheet.dataset.html !== html)) {  // the engineering console updates itself, so a slider is not rebuilt mid-drag
      sheet.dataset.html = html; sheet.innerHTML = `<button class="bsheet-close" data-bclose aria-label="Close">Close</button><div class="bsheet-body">${html}</div>`;  // the body scrolls; the close button stays put above it (#913)
    }
  }
}

Mods.register({
  id: 'bridge', name: 'Bridge', builtin: true,
  init(M) {
    buildBridgeKeys();
    M.on('frame', () => { syncBridge(); drawViewscreen(performance.now()); });
    M.on('landed', () => syncBridge());
  },
});
