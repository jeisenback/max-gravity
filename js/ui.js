'use strict';

// DOM panels shown while landed on a planet, plus the game-over screen.
// Loaded before game.js; only calls into it at runtime.

// Shared helpers (loaded first, so every later script can use them): esc makes text safe
// to show as HTML; store is localStorage that never throws (a blocked browser just
// forgets, and the game runs on).
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// A field marked data-select selects its text when clicked, so a code or link can be copied (no inline handler: the page's
// Content Security Policy in index.html does not allow them).
document.addEventListener('click', e => { const el = e.target.closest && e.target.closest('[data-select]'); if (el && el.select) el.select(); }, true);
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } },  // false: storage blocked, session only
  raw(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
  del(k) { try { localStorage.removeItem(k); } catch (e) { /* storage blocked */ } },
};

// Names the player types (captain, ship, outpost, heir) are shown as HTML, so
// they lose the characters that could make markup. Imported saves lose < and >
// in every string (Saves.import in menu.js), and migrate() cleans the names of the people in
// them. The rule: markup characters come out when a string enters; text that is HTML by design
// (scenes, port notes) is left alone; and anything that goes inside an attribute value is
// passed through esc() where it is written, because stripTags leaves quotes in, and an event
// title is built from a person's name (see the aria-label in showEvent).
const cleanName = s => String(s || '').replace(/[<>"`]/g, '').replace(/\s+/g, ' ').trim().slice(0, 30);
const stripTags = v => (typeof v === 'string' ? v.replace(/[<>]/g, '')
  : Array.isArray(v) ? v.map(stripTags)
  : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, stripTags(x)])) : v);

const UI = {
  el: document.getElementById('panel'),
  tab: 'port',
  pageOpen: true,  // at a port drawn as a place, whether a page is docked beside the view or the view has the stage (shell.js, #1132)
  planet: null,
  notes: [],

  openLanded(planet, notes, tab = 'port') {
    this.planet = planet;
    this.notes = notes || [];
    this.tab = tab;
    this.pageOpen = true;
    this.tradeNote = null;
    this.show();
  },

  show() {
    this.render();
    this.el.classList.remove('hidden', 'event', 'staged');
    releaseDialog();
  },

  // Accent color for the panel: the local faction's, or a neutral blue.
  setAccent(color) {
    this.el.style.setProperty('--accent', color || '#6fb0ff');
  },

  // Where the sun is, across the panel: the header's glow falls from that side (style.css, --light-x).
  setLight(angle) {
    this.el.style.setProperty('--light-x', `${Math.round(50 + 50 * Math.cos(angle))}%`);
  },

  // A choice's button; shut, it says why as text (js/gates.js). Built on the view helpers (js/views.js): the label and the reason are text.

  // At a port drawn as a place (portview.js) a scene opens docked beside the view, or under it on a narrower window, and the view stays live
  // (#1103, ports.md The screen in port); elsewhere it is the panel. Its body is what scrolls when it is docked.
  stagedScene() { return !!(G.state && G.mode === 'landed' && portLayout(currentPlanet())); },
  sceneHtml(body) {
    const staged = this.stagedScene();
    this.el.classList.toggle('staged', staged);
    this.el.innerHTML = staged ? `<div class="scene-stage"><canvas id="vs" class="vs view" aria-hidden="true"></canvas>${body}</div>` : body;
  },
  scroller() { return (this.el.classList.contains('staged') && this.el.querySelector('.event-body')) || this.el; },

  showEvent(ev, choices) {
    const opener = document.activeElement;  // read before the panel is rebuilt
    const where = G.mode === 'hail' ? 'Comms channel' : G.mode === 'transit' ? 'In transit' : G.state.planet;
    this.setAccent(G.mode === 'hail' ? '#6fb0ff' : G.mode === 'transit' ? '#9fb4ff' : GOV_COLORS[system().gov]);
    this.setLight(G.state ? sunLight().angle : TITLE_SUN.angle);
    this.sceneHtml(String(h`
      <div class="event-body" role="dialog" aria-modal="true" aria-label="${ev.title}">
        <div class="eyebrow">${ev.via ? raw(`${VIA_LABELS[ev.via]} &middot; `) : ''}${where}</div>
        ${raw(sceneFacesHtml(ev))}
        <h1>${ev.title}</h1>
        ${ev.bars ? h`<div class="fight-bars">${raw(ev.bars)}${ev.read ? h`<p class="read">${raw(ev.read)}</p>` : ''}</div>` : ev.read ? h`<p class="read">${raw(ev.read)}</p>` : ''}
        ${ev.board ? raw(ev.board) : ''}
        ${ev.legend ? h`<p class="hint">${ev.legend}</p>` : ''}
        <p>${raw(ev.text)}</p>
        ${choices.some(c => c.pin) ? h`${choiceBlockHtml(choices, c => !c.pin, 'choices flow')}${choiceBlockHtml(choices, c => c.pin)}` : choiceBlockHtml(choices)}
      </div>`));  // a pinned choice (a fight's Fire, #846): the others flow with the scene, so the board and bars above them stay in view
    this.el.classList.remove('hidden');
    this.el.classList.add('event');
    this.el.onscroll = null;
    this.scroller().scrollTop = 0;
    this.scroller().onscroll = () => this.moreCue();
    const pinned = this.el.querySelector('.choices:not(.flow)');
    if (pinned) pinned.onscroll = () => this.moreCue();
    this.moreCue();
    trapDialog(opener);
  },

  // A keep choice's event drawn in place: the same scene (a fight's next plan or turn) stays where it was scrolled, rather than jump to the top or to its first choice (#970).
  redraw(ev) {
    const was = G.dialog.event, same = ev.fight ? ev.fight === was.fight : ev.title === was.title, pinned = () => this.el.querySelector('.choices:not(.flow)');
    const at = this.scroller().scrollTop, list = pinned() ? pinned().scrollTop : 0;
    openEvent(ev);
    if (!same) return;
    this.scroller().scrollTop = at;
    if (pinned()) pinned().scrollTop = list;
    this.moreCue();
  },

  // Whether text of the scene remains below the dialog's fold (style.css shows the cue).
  moreCue() {
    const el = this.el, sc = this.scroller();
    el.classList.toggle('more', el.classList.contains('event') && !!el.querySelector('.choices > *') && sc.scrollHeight - sc.clientHeight - sc.scrollTop > 40);  // the cue sits above the choices: none on a scene with none (the radar fight)
    const pinned = el.querySelector('.choices:not(.flow)');  // and more choices than the pinned block shows, until the last is in view (#737)
    if (pinned) pinned.classList.toggle('rest', el.classList.contains('event') && pinned.scrollHeight - pinned.clientHeight - pinned.scrollTop > 8);
  },

  showEventResult(title, text, shifts) {
    this.sceneHtml(String(h`
      <div class="event-body">
        <div class="eyebrow">${G.mode === 'hail' ? 'Comms channel' : G.mode === 'transit' ? 'In transit' : G.state.planet}</div>
        ${raw(sceneFacesHtml(G.dialog && G.dialog.event))}
        <h1>${title}</h1>
        <p id="event-result">${raw(text)}</p>
        ${raw(shiftLines(shifts || []))}
        <div class="choices"><button data-action="continue" class="primary" aria-describedby="event-result">Continue</button></div>
      </div>`));
    this.scroller().scrollTop = 0;
    this.scroller().onscroll = () => this.moreCue();
    this.moreCue();  // the scene before it may have been long, and its cue must not stay on a short result
    this.el.querySelector('[data-action="continue"]').focus();
  },

  hide() {
    this.el.classList.add('hidden');
    releaseDialog();
  },

  showDead() {
    this.el.innerHTML = `
      <div class="dead">
        <div class="eyebrow">Transponder lost</div>
        <h1>Ship Destroyed</h1>
        <p>Captain ${esc(captain().name)}'s ${ship().name} breaks apart in a silent bloom of fire. The insurance company is not returning your calls.</p>
        <p class="hint">Your heir inherits the company, its ships, stakes, and outpost, and half of everything else.</p>
        <button data-action="heir" class="primary">Go on as your heir</button>
        <button data-action="load">Load last save</button>
        <button data-action="newgame" data-arg="force">New game</button>
      </div>`;
    this.el.classList.remove('hidden', 'event', 'staged');
  },

  // The port's name, government, date, ship and stores: the top of a landed screen, and of the shell's (js/shell.js).
  // Each line of the stats is a span, which a phone runs together (style.css); a hand's money is the strip's (readouts.js), so not here (#852).
  headerHtml(p) {
    const st = G.state, sys = system(), s = ship(), cap = hired() && hiredCaptain();
    return String(h`
      <div class="hdr">
        <div>
          <div class="eyebrow">${p.site ? 'On station' : h`Docked &middot; ${sys.name}`}</div>
          <h1>${p.name}</h1>
          <div class="sub" style="color:${p.site ? '#9ab' : GOV_COLORS[sys.gov]}">${p.site ? siteHeader(p) : sys.gov}</div>
        </div>
        <div class="stats">
          <span class="ln">${dateOf()} &middot; ${shipTitle()}, ${s.name}${cap ? h` &middot; <span class="nowrap">Capt. ${cap.first} ${cap.last}</span>` : ''}</span>
          ${stripHtml() ? '' : h`<span class="ln"><b>${fmt(st.credits)} cr</b></span>`}
          <span class="ln hold">Cargo ${cargoUsed()}/${s.cargo}t &middot; Berths ${berthsUsed()}/${s.berths} &middot; Mass ${st.fuel}/${s.fuel}</span>
        </div>
      </div>`);
  },

  // The bottom bar: the map, and the way off the ground.
  dockHtml() {
    return `
      <div class="dock">
        ${Mods.filter('dockButtons', '')}
        <button data-action="map">System map</button>
        ${atSite(G.state) && chapterOf(G.state) === 2 ? salvageDockHtml(G.state) : hired() && chapterOf(G.state) === 1 ? (stayOf(hired()) ? `<button data-action="night" class="primary">${nightLabel(stayOf(hired()))} (T)</button>` : `<button data-action="sail" class="primary">${atSite(G.state) && hired().run ? `Burn for ${hired().run.planet}` : 'Sail with the captain'} (T)</button>`) : `<button data-action="takeoff" class="primary">Take off (T)</button>`}
      </div>`;
  },

  render() {
    const p = this.planet;
    this.setAccent(GOV_COLORS[system().gov]);
    this.setLight(sunLight().angle);
    this.el.innerHTML = shellHtml(this, p);  // the ship-interface shell (js/shell.js)
    if (this.lastTab !== this.tab) { this.lastTab = this.tab; focusPage(); }  // a room change, not a re-render of the same page
  },

  conditionList(list, none) {
    if (!list.length) return none ? String(h`<p class="hint">${none}</p>`) : '';
    return String(listHtml(list, c => h`<div class="cond ${c.bad ? 'bad' : 'good'}">${c.text}</div>`));
  },

  views: {
    company: () => companyView(),

    port() {
      const st = G.state, s = ship(), p = this.planet;
      const fuelNeed = s.fuel - st.fuel, armorNeed = s.armor - st.armor;
      const canService = p.services.includes('refuel') && role().mayAct('refuel');  // a hired ship is topped up by the captain; the owner and the co-op buy their own
      return String(h`
        <p class="desc">${p.desc}</p>
        ${listHtml(this.notes, n => h`<div class="note">${n}</div>`)}
        ${canService ? h`
        <div class="row">
          <button data-action="refuel" ${fuelNeed > 0 ? '' : 'disabled'}>Refill reaction mass (${fmt(fuelNeed * FUEL_PRICE)} cr)</button>
          <button data-action="repair" ${armorNeed > 0 ? '' : 'disabled'}>Repair hull (${fmt(armorNeed * REPAIR_PRICE)} cr)</button>
        </div>` : ''}
        ${raw(ownerBoardHtml())}${raw(chapterTwoHtml())}${raw(roomCardHtml())}${raw(dayAshoreHtml())}${p.services.includes('missions') ? '' : h`<h3>Active missions</h3>${raw(this.missionList(st.missions, 'abort', 'Abandon'))}`}
        ${story().stage !== 0 ? h`<h3>Story: Cold Water</h3><p class="desc">${storyObjective()}</p>${story().stage === 'end' ? raw('<div class="row"><button data-action="epilogue">Read the epilogue</button></div>') : ''}` : ''}
        ${!role().canTrade || scopeOff('owner') ? '' : raw(stakeOffer())}
        <h3>Local conditions</h3>
        ${raw(this.conditionList(conditions(st.systemId), 'Nothing unusual. Trade is flowing normally.'))}
        ${scopeOff('community') ? '' : raw(communityHtml())}
        <p class="hint">New games, saves, and settings are in the Menu (below, or Esc in flight).</p>`);
    },

    trade() {
      const st = G.state, p = this.planet, known = chapterOf(st) > 1;
      const rows = COMMODITIES.map(c => {
        const freight = freightHeld(c.id), pr = price(p, c.id), held = Math.max(0, (st.cargo[c.id] || 0) - freight);  // a shipper's freight in the hold is not for sale (ownerboard.js)
        const tag = { L: 'low', M: 'med', H: 'high' }[p.prices[c.id]] || '';
        const best = known ? null : bestSale(p, c.id), seen = known ? bestSeen(st, c.id, p.name) : null;  // the co-op knows only what it has seen (#891); the owner game reads every market
        const avg = held ? Math.round((st.paid[c.id] || 0) / held) : 0;
        const mp = pr === null ? 0 : Math.round(pressure(p, c.id) * 100);
        const moved = Math.abs(mp) >= 3 ? ` <span class="hint">${mp > 0 ? `scarce +${mp}%` : `surplus ${mp}%`}</span>` : '';
        const off = pr === null ? 'disabled' : '', none = pr === null || !held ? 'disabled' : '';
        return `<div class="trow">
          <div class="tname">${c.name}</div>
          <div class="tprice">${pr === null ? '--' : `${fmt(pr)}<span class="mlabel"> cr/t</span>`} <span class="tag ${tag}">${tag}</span>${moved}</div>
          <div class="theld"><span class="mlabel">Held </span>${held}${held ? ` <span class="hint">@${fmt(avg)}</span>` : ''}${freight ? ` <span class="hint">+${freight}t freight</span>` : ''}</div>
          <div class="tbest">${seen ? `<span class="mlabel">Last seen </span>${seen.planet} ${fmt(seen.price)}, <span class="hint">${seen.age ? `${seen.age} day${seen.age > 1 ? 's' : ''} ago` : 'today'}</span>` : best ? `<span class="mlabel">Sell at </span>${best.planet.name} <span class="tag low">+${fmt(best.profit)}/t</span> <span class="hint">${best.days ? `${best.days}d` : 'local'}</span>` : '<span class="hint">--</span>'}</div>
          <div class="tact">
            <button data-action="buy" data-arg="${c.id}" ${off}>Buy 1</button>
            <button data-action="buymax" data-arg="${c.id}" ${off}>Max</button>
            <button data-action="sell" data-arg="${c.id}" ${none}>Sell 1</button>
            <button data-action="sellall" data-arg="${c.id}" ${none}>All</button>
          </div>
        </div>`;
      }).join('');
      return `
        ${this.tradeNote ? `<div class="note">${this.tradeNote}</div>` : ''}
        <div class="trow thead"><div class="tname">Commodity</div><div class="tprice">Price/t</div><div class="theld">Held</div><div class="tbest">${known ? 'Best last seen' : 'Best market (in range)'}</div><div class="tact"></div></div>
        ${rows}
        <p class="hint">Free cargo space: ${cargoFree()}t. Buying raises a market's price and selling lowers it; NPC haulers bring prices back as their deliveries arrive. Best market is based on today's prices.</p>`;
    },

    missions() {
      // A hand with errands off sees a heading only once there is something under it.
      const bare = hired() && scopeOff('errands'), part = (title, list, action, label) => bare && !list.length ? '' : h`<h3>${title}</h3>${raw(this.missionList(list, action, label))}`;
      return String(h`${part('Available work', G.offers, 'accept', 'Accept')}${part('Active missions', G.state.missions, 'abort', 'Abandon')}`);
    },

    crew() {
      const st = G.state, here = this.planet.name;
      const traits = c => (c.traits ? ` &middot; ${c.traits.map(t => TRAITS[t].adj).join(', ')}` : '');
      const skill = c => `${ROLE_NAMES[c.role]}, skill ${c.skill}/3`;
      const mine = listHtml(st.crew, (id, i) => {
        const c = person(id);
        const mood = CREW[id] ? '' : ` &middot; ${opinionWord(c.opinion)}`;
        const hurt = !!(st.injured || {})[id], ring = hurt || moodLow(c) ? 'warn' : moodHigh(c) ? 'good' : '';
        return personCardHtml(c, {
          ring,
          sub: h`${hurt ? raw(' <span class="tag high">injured</span>') : ''}${moodLow(c) ? raw(' <span class="char-chip warn">having a hard time</span>') : moodHigh(c) ? raw(' <span class="char-chip good">in high spirits</span>') : ''} &middot; ${skill(c)}${raw(traits(c))}${raw(mood)}
            <div class="hint">${CREW[id] ? c.perk : ROLE_PERKS[c.role](c.skill)} Wage ${fmt(wage(id))} cr/day.</div>${raw(marksHtml(c))}`,
          actions: role().mayAct('dismiss') ? raw(`<button data-action="dismiss" data-arg="${i}">Dismiss</button>`) : '',
        });
      });
      const unique = Object.entries(CREW).filter(([id, c]) => c.home === here && !st.crew.includes(id))
        .map(([id, c]) => ({ c, arg: id, bio: c.bio, perk: c.perk }));
      const locals = G.bar.map((c, i) => ({ c, arg: `bar:${i}`, bio: describe(c).replace(GOALS[c.goal], 'looking for a ship'), perk: ROLE_PERKS[c.role](c.skill) }));
      const forHire = listHtml([...unique, ...locals], ({ c, arg, bio, perk }) => {
        const ok = berthsFree() > 0 && st.credits >= c.fee;
        return h`<div class="mission">
          <div><b>${fullName(c)}</b> &middot; ${skill(c)}<div class="hint">${bio}</div><div class="hint">${perk} Wage ${fmt(c.wage)} cr/day.</div></div>
          ${arg.startsWith('bar:') ? raw(interviewButton(arg.slice(4))) : ''}<button data-action="hire" data-arg="${arg}" ${ok ? '' : 'disabled'}>Hire (${fmt(c.fee)} cr)</button>
        </div>`;
      });
      const known = listHtml(alivePeople().filter(p => p.opinion !== 0 && !st.crew.includes(p.id))
        .sort((a, b) => Math.abs(b.opinion) - Math.abs(a.opinion)).slice(0, 12), p => h`<div class="hint"><b>${raw(personLink(p))}</b> (${opinionWord(p.opinion)}, ${p.ship ? h`captain of the ${p.ship.name}, flies around ${SYSTEMS[p.haunt].name}` : p.location ?
              h`last seen at ${p.location}` : 'whereabouts unknown'})${p.location === here ? raw(' <b>- here now</b>') : ''}: ${p.memories.length ?
              p.memories[p.memories.length - 1] : ''}</div>`);
      const elsewhere = Object.values(CREW).filter(c => c.home !== here).map(c => `${c.name} (${ROLE_NAMES[c.role]}) at ${c.home}`);
      return String(h`
        <h3>${hired() ? 'The crew' : 'Your crew'}</h3>
        ${st.crew.length ? mine : raw('<p class="hint">Just you. Crew take a berth each and are paid daily wages in transit.</p>')}
        ${hired() ? '' : h`<p class="hint">Berths: ${berthsUsed()}/${ship().berths} used by crew and passengers. Unhappy crew will walk off the ship.</p>`}
        ${raw(homeHtml())}
        ${raw(memorialHtml())}
        ${raw(bondsHtml())}
        ${hired() ? '' : h`<h3>Looking for work here</h3>
        ${unique.length + locals.length ? forHire : raw('<p class="hint">Nobody in the bar is looking for a ship right now.</p>')}`}
        <h3>People you know</h3>
        ${known.html ? known : raw('<p class="hint">Nobody yet. Passengers and crew remember how you treated them.</p>')}
        <h3>Legends of the spaceways</h3>
        <p class="hint">${elsewhere.join('; ')}.</p>`);
    },

    shipyard() {
      const st = G.state, p = this.planet, gov = localGov(), standing = repOf(gov);
      const tradeIn = Math.round(SHIPS[st.shipId].price * 0.6);
      const govName = gov === 'Pirate' ? 'the pirates' : `the ${gov}`;
      let html = '';
      if (p.services.includes('shipyard') && role().mayAct('buyship')) {  // the co-op has one hull and buys no other (role.js, #891)
        const rows = Object.entries(SHIPS).filter(([, s]) => s.forSale).map(([id, s]) => {
          const cost = s.price - tradeIn, owned = id === st.shipId, eff = shipStats(id);
          const locked = s.req && standing < s.req;
          const ok = !owned && !locked && st.credits >= cost && cargoUsed() <= eff.cargo && berthsUsed() <= eff.berths;
          return `<tr>
            <td><b>${s.name}</b><div class="hint">${s.desc}</div>${locked ? `<div class="hint">Needs Trusted standing with ${govName}.</div>` : ''}</td>
            <td class="num">${s.cargo}t</td>
            <td class="num">${s.berths}</td>
            <td class="num">${s.armor}</td>
            <td class="num">${s.fuel}</td>
            <td class="num">${s.maxSpeed}</td>
            <td class="num">${s.guns}</td>
            <td class="num">${fmt(s.price)}</td>
            <td class="act">${owned ? '<i>Flying it</i>' : `<button data-action="buyship" data-arg="${id}" ${ok ? '' : 'disabled'}>Fly it (${fmt(cost)})</button>`}
              ${scopeOff('owner') ? '' : `<button data-action="cbuy" data-arg="${id}" ${!locked && st.credits >= s.price ? '' : 'disabled'}>For company (${fmt(s.price)})</button>`}</td>
          </tr>`;
        }).join('');
        html += `
          <h3>Ships</h3>
          <div class="scroll"><table>
            <tr><th>Ship</th><th class="num">Cargo</th><th class="num">Berths</th><th class="num">Armor</th><th class="num">Mass</th><th class="num">Speed</th><th class="num">Guns</th><th class="num">Price</th><th></th></tr>
            ${rows}
          </table></div>
          <p class="hint">Fly it: your ${SHIPS[st.shipId].name} is worth ${fmt(tradeIn)} cr as a trade-in, and your outfits move to the new ship. For company: the ship comes with a captain and runs a trade route for you (Company page). Hull stats shown without outfits.</p>`;
      }
      if (p.services.includes('outfitter')) {
        const items = Object.entries(OUTFITS).filter(([, o]) => (!o.pirate || gov === 'Pirate') && (!o.kit || ((career() || {}).kit || []).includes(o.kit))).map(([id, o]) => {
          const have = st.outfits[id] || 0, locked = o.req && standing < o.req;
          const ok = !locked && have < o.max && st.credits >= o.price && cargoFree() >= o.space;
          return `<div class="mission">
            <div><b>${o.name}</b> <span class="hint">${have}/${o.max} fitted</span>
              <div class="hint">${o.desc} ${o.space ? `Uses ${o.space}t of cargo space.` : ''} ${fmt(o.price)} cr.${locked ? ` Needs Trusted standing with ${govName}.` : ''}</div></div>
            <div class="row" style="margin:0">
              <button data-action="sellout" data-arg="${id}" ${have ? '' : 'disabled'}>Sell (${fmt(o.price / 2)})</button>
              <button data-action="buyout" data-arg="${id}" ${ok ? '' : 'disabled'}>Buy</button>
            </div>
          </div>`;
        }).join('');
        html += `
          <h3>Outfitter</h3>
          ${this.tradeNote ? `<div class="note">${this.tradeNote}</div>` : ''}
          ${items}
          ${torpedoShopHtml()}
          <p class="hint">Free cargo space: ${cargoFree()}t. Outfits sell back for half price.</p>`;
      }
      return html;
    },
  },

  missionList(list, action, label) {
    if (!list.length) return '<p class="hint">None.</p>';
    return String(listHtml(list, (m, i) => {
      const sid = m.destSystem || m.targetSystem;
      const where = sid === G.state.systemId ? 'Local' : `${SYSTEMS[sid].name}, ${travelDays(G.state.systemId, sid)} days away`;
      const noCargo = m.type === 'delivery' && cargoFree() < m.tons, noBerths = m.type === 'passenger' && berthsFree() < m.pax;
      const blocked = action === 'accept' && (noCargo || noBerths);
      const need = m.tons ? raw(` &middot; ${m.tons}t cargo`) : m.pax ? raw(` &middot; ${m.pax} berth${m.pax > 1 ? 's' : ''}`) : '';
      return h`<div class="mission">
        <div><b>${m.title}</b>${m.blurb ? h`<div class="hint">${m.blurb}</div>` : ''}<div class="hint">${where} &middot; pays ${fmt(m.pay)} cr &middot; due by ${dateOf(m.deadline)}${need}</div></div>
        <button data-action="${action}" data-arg="${i}" ${blocked || m.story ? raw(`disabled title="${m.story ? 'Story passenger' : `Not enough ${noCargo ? 'cargo space' : 'berths'}`}"`) : ''}>${label}</button>
      </div>`;
    }));
  },

  // The one way a player action runs (#1339): a button's click, a test's press, a page's own call. The action's handler is an M.action
  // (mods.js), which asks the role whether the action is the player's; then the game is saved and a landed page with nothing over it is redrawn,
  // unless the handler returned Mods.DRAWN, having done its own.
  act(action, arg) {
    const r = Mods.act(action, arg);
    if (r && r !== Mods.DRAWN) { save(); if (G.mode === 'landed' && !G.dialog && !G.paused) this.render(); }
  },
};

// The port screen's own actions, the ones that were UI.act's switch (#1339). Each keeps the switch's own ending: the page's changes are saved and
// drawn (`shown`), or a scene or the flight takes over and nothing is (Mods.DRAWN), and UI.act adds nothing after them.
const shown = () => { save(); UI.render(); return Mods.DRAWN; };
Mods.register({
  id: 'port', name: 'The port screen', builtin: true,
  init(M) {
    M.action('tab', arg => { UI.tab = arg; UI.pageOpen = true; UI.tradeNote = null; return shown(); });
    M.action('closePage', () => { UI.pageOpen = false; return shown(); });  // the view has the stage (shell.js, #1132)
    M.action('choose', arg => {
      const title = G.dialog.event.title, before = G.state, kept = G.dialog.choices[Number(arg)].keep; G.shifts = []; const text = chooseEvent(Number(arg)), shifts = G.shifts;
      G.shifts = null; if (G.state !== before || G.mode === 'title') return Mods.DRAWN;  /* a new game began (stakes.js): its first scene is up; or the choice went to the title (hired.js chapterOverScene) */
      if (kept) { if (text) UI.redraw(text); else finishEvent(); return Mods.DRAWN; }  // keep: the choice returned the event to show next, drawn in place of this one
      if (text == null && G.nextEvent) { finishEvent(); return Mods.DRAWN; }  // nothing to show, and a scene to go on to: it opens at once (the picker of Sit with someone)
      UI.showEventResult(title, text, shifts);
      return Mods.DRAWN;
    });
    M.action('continue', () => { finishEvent(); return Mods.DRAWN; });
    M.action('epilogue', () => { openEvent(epilogueEvent()); return Mods.DRAWN; });
    M.action('takeoff', () => { takeOff(); return Mods.DRAWN; });
    M.action('map', () => { openMap(); return Mods.DRAWN; });
    M.action('load', () => { loadGame(); return Mods.DRAWN; });
    M.action('newgame', () => { Menu.showTitle(); Menu.view = 'new'; Menu.render(); return Mods.DRAWN; });  // from the death screen: the New game page of the title screen
    M.action('refuel', () => {
      const st = G.state, amt = Math.min(ship().fuel - st.fuel, Math.floor(st.credits / FUEL_PRICE));
      st.fuel += amt; st.credits -= amt * FUEL_PRICE;
      return shown();
    });
    M.action('repair', () => {
      const st = G.state, amt = Math.min(ship().armor - st.armor, Math.floor(st.credits / REPAIR_PRICE));
      st.armor += amt; st.credits -= amt * REPAIR_PRICE;
      return shown();
    });
    const buy = all => arg => {
      const st = G.state, p = UI.planet;
      let qty = all ? cargoFree() : 1;
      while (qty > 0 && tradeTotal(p, arg, qty, 1) > st.credits) qty--;
      qty = Math.min(qty, cargoFree());
      const cost = tradeTotal(p, arg, qty, 1);
      recordTrade(p, arg, qty, 1);
      st.cargo[arg] = (st.cargo[arg] || 0) + qty;
      st.paid[arg] = (st.paid[arg] || 0) + cost;
      st.credits -= cost;
      UI.tradeNote = null;
      return shown();
    };
    M.action('buy', buy(false));
    M.action('buymax', buy(true));
    const sell = all => arg => {
      const st = G.state, p = UI.planet, held = Math.max(0, (st.cargo[arg] || 0) - freightHeld(arg)), qty = all ? held : 1;  // a shipper's freight in the hold is not for sale (ownerboard.js)
      if (!held || price(p, arg) === null) return shown();  // a double tap after the last ton went
      const income = tradeTotal(p, arg, qty, -1), cost = (st.paid[arg] || 0) * qty / held;
      recordTrade(p, arg, qty, -1);
      const profit = income - cost;
      st.cargo[arg] -= qty;
      st.paid[arg] -= cost;
      st.credits += income;
      UI.tradeNote = `Sold ${qty}t of ${goodName(arg)} for ${fmt(income)} cr (${profit >= 0 ? `profit +${fmt(profit)}` : `loss ${fmt(-profit)}`} cr).`;
      return shown();
    };
    M.action('sell', sell(false));
    M.action('sellall', sell(true));
    M.action('accept', arg => {
      const st = G.state, m = G.offers.splice(Number(arg), 1)[0];
      m.id = st.nextId++;
      if (m.person) {
        m.pid = registerPerson(m.person).id;
        delete m.person;
      }
      st.missions.push(m);
      return shown();
    });
    M.action('hire', arg => {
      const st = G.state, c = arg.startsWith('bar:') ? registerPerson(G.bar.splice(Number(arg.slice(4)), 1)[0]) : CREW[arg];
      st.credits -= c.fee;
      st.crew.push(c.id || arg);
      return shown();
    });
    M.action('dismiss', arg => {
      const st = G.state, p = UI.planet, [id] = st.crew.splice(Number(arg), 1);
      if (!CREW[id]) {
        st.people[id].location = p.name;
        like(st.people[id], -1, sceneSay('scene:screens', 'dismiss.memory', { planet: p.name }));
      }
      return shown();
    });
    M.action('abort', arg => {
      const st = G.state, p = UI.planet, [m] = st.missions.splice(Number(arg), 1);
      if (m.pid) {
        st.people[m.pid].location = p.name;
        like(st.people[m.pid], -3, sceneSay('scene:screens', 'abort.memory', { planet: p.name }));
      }
      return shown();
    });
    M.action('buyship', arg => {
      const st = G.state, cost = SHIPS[arg].price - Math.round(ship().price * 0.6);
      st.credits -= cost;
      st.shipId = arg;
      st.fuel = ship().fuel;
      st.armor = ship().armor;
      return shown();
    });
    M.action('buyout', arg => {
      const st = G.state, armor = ship().armor;
      st.credits -= OUTFITS[arg].price;
      st.outfits[arg] = (st.outfits[arg] || 0) + 1;
      st.armor += ship().armor - armor;  // new plating arrives intact
      UI.tradeNote = `Fitted: ${OUTFITS[arg].name}.`;
      return shown();
    });
    M.action('sellout', arg => {
      const st = G.state;
      st.outfits[arg] -= 1;
      const s2 = ship();
      if (cargoUsed() > s2.cargo || berthsUsed() > s2.berths) {
        st.outfits[arg] += 1;
        UI.tradeNote = `Cannot remove the ${OUTFITS[arg].name}: clear some cargo or berths first.`;
        return shown();
      }
      st.credits += OUTFITS[arg].price / 2;
      st.armor = Math.min(st.armor, s2.armor);
      st.fuel = Math.min(st.fuel, s2.fuel);
      UI.tradeNote = `Removed: ${OUTFITS[arg].name}.`;
      return shown();
    });
  },
});

UI.el.addEventListener('click', e => {
  const b = e.target.closest('[data-action]');
  if (b && !b.disabled) {
    Mods.emit('uiClick', b.dataset.action, b.dataset.arg);
    UI.act(b.dataset.action, b.dataset.arg);
  }
});

// The panel is rebuilt with innerHTML, which drops keyboard focus to the page. Put it
// back on the button that was used (or the nearest useful one) so Tab and Enter keep
// working. Not while flying: Space fires the guns and would press a focused button.
{
  let last = null;
  UI.el.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (b) last = { at: performance.now(), action: b.dataset.action, arg: b.dataset.arg, id: b.id };
  }, true);
  new MutationObserver(() => {
    const a = document.activeElement;
    if (!last || performance.now() - last.at > 300 || (a && a !== document.body)) return;
    if (!G.paused && ['flight', 'departing'].includes(G.mode)) return;
    const buttons = [...UI.el.querySelectorAll('button:not(:disabled)')];
    const same = buttons.find(b => (last.id && b.id === last.id) || (last.action && b.dataset.action === last.action && b.dataset.arg === last.arg));
    const target = same || UI.el.querySelector('.rail button.active') || buttons[0];
    if (target) target.focus({ preventScroll: true });
  }).observe(UI.el, { childList: true });
}
