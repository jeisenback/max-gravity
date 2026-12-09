'use strict';

// The mod API. A mod is a script loaded after the built-in systems and before
// game.js (see index.html) that calls Mods.register({ id, name, init(M) { ... } }).
// Inside init it can:
//   M.on(event, fn)         run fn when the game announces an event (EVENTS below)
//   M.filter(name, fn)      change a value the game is about to use (FILTERS below)
//   M.action(name, fn)      handle a port-screen button with data-action="name"
//   M.addSystem / addShip / addOutfit / addCommodity / addEvent   add content
//   M.addStorylet(def)      add a storylet (see js/storylets.js)
//   M.addAction(name, fn)   code a storylet can run with the `do` effect
//   M.state()               an object saved with the game, private to this mod
//   M.note(text)            tell the player: a port-screen note when docked, else the flight log
// A mod that throws is switched off with a console error; the game keeps running.
// The README has the full guide. Built-in systems (sound, tutorial, story) use the same API.

const MOD_EVENTS = [
  'frame',        // (dt) every frame, in every mode
  'drawOverlay',  // (viewW) after the world, HUD, or map is drawn; draw with ctx
  'drawWorld',    // (toScreen) in flight, after ships and shots; toScreen(o) gives [x, y] on screen
  'key',          // (code) a key was pressed (not repeats)
  'uiClick',      // (action, arg) a port-screen button was clicked
  'fire',         // (ship) a ship fired its guns; ship === G.player for the player
  'damage',       // (ship, byPlayer, hullDamage)
  'destroyed',    // (ship, byPlayer)
  'enterSystem',  // (systemId) the local space was populated, after takeoff or arrival
  'landing',      // (planet) as landAt begins, before the port is set up: the ship as it came in
  'landed',       // (planet)
  'onStation',    // (site) the ship is on station at a site (sites.js landAtSite), which fires no 'landed'
  'arrived',      // (planet) after every 'landed' handler has run and the landing's scenes are queued (#1096)
  'takeoff',      // (planet)
  'burnStart',    // (destSystemId)
  'arrive',       // (systemId)
  'eventOpened',  // (event) a choice dialog opened (transit event, hail, story scene)
  'stateReady',   // () a game was started or loaded; restore anything kept outside the save (the outpost's planet)
  'newDay',       // (day) a game day passed (days pass in transit and are ticked on arrival)
  'trade',        // (planet, commodityId, tons, dir) the player bought (dir 1) or sold (dir -1)
  'missionDone',  // (mission) delivered or passenger dropped off
  'missionFailed', // (mission) deadline passed
];
const MOD_FILTERS = [
  'price',        // (credits, planet, commodityId) buy/sell price per ton
  'canDock',      // (allowed, planet) false when your standing is Hostile
  'portBanner',   // (html) shown under the port tabs
  'dockButtons',  // (html) buttons left of System map / Take off
  'missionPay',   // (credits, offer, planet) pay for a mission offered at this port
  'happenings',   // (list, where, planet) candidates for a burn ('transit') or landing ('port'): { tier, weight, make() }
  'transitEvent', // (event or null) an event to play on a burn; ranks with the things due now
  'orders',       // (list, post) the orders a post ('pilot', 'gunner', 'engineer', 'comms') offers: { id, name, desc, can(), run(ok, doer, skill) -> text }
  'chatter',      // (lines) the pool the next line of comms chatter in transit is picked from
];

const Mods = {
  list: [],
  hooks: {},     // event or filter name -> [{ mod, fn }]
  actions: {},
  DRAWN: Object.freeze({}),  // an action's handler that does its own save and redraw (or wants neither) returns this, and UI.act does not add its own (#1339)
  storyActions: {},  // named code actions storylets can run (M.addAction, the `do` effect)

  register(def) {
    if (!def || !def.id || typeof def.init !== 'function') return console.error('Mods.register needs { id, init(M) }', def);
    if (this.list.some(m => m.id === def.id)) return console.error(`Mod "${def.id}" is already registered`);
    const mod = { id: def.id, name: def.name || def.id, version: def.version || '', builtin: !!def.builtin, failed: false };
    this.list.push(mod);
    this.guard(mod, 'init', () => def.init(this.api(mod)));
  },

  api(mod) {
    const add = (name, fn) => {
      if (!this.hooks[name]) this.hooks[name] = [];
      this.hooks[name].push({ mod, fn });
    };
    return {
      on: (event, fn) => MOD_EVENTS.includes(event) ? add(event, fn) : console.error(`Mod "${mod.id}": unknown event "${event}"`),
      filter: (name, fn) => MOD_FILTERS.includes(name) ? add(name, fn) : console.error(`Mod "${mod.id}": unknown filter "${name}"`),
      action: (name, fn) => { this.actions[name] = { mod, fn }; },
      // A line on the port screen when docked, or in the flight log otherwise.
      note: text => {
        if (G.mode !== 'landed') return msg(text);
        UI.notes.push(text);
        if (!G.dialog) UI.render();
      },
      state: () => {
        const st = G.state;
        st.mods = st.mods || {};
        return (st.mods[mod.id] = st.mods[mod.id] || {});
      },
      addSystem: (id, def) => this.add(mod, 'system', SYSTEMS, id, def),
      addShip: (id, def) => this.add(mod, 'ship', SHIPS, id, def),
      addOutfit: (id, def) => this.add(mod, 'outfit', OUTFITS, id, def),
      addCommodity: def => this.add(mod, 'commodity', null, def && def.id, def),
      addEvent: def => this.add(mod, 'event', null, def && def.title, def),
      addStorylet: def => addStorylet(def, mod.id),
      addAction: (name, fn) => { this.storyActions[name] = fn; },
    };
  },

  // Content is checked for the fields the game relies on, so a typo fails loudly
  // at load time instead of mid-flight.
  add(mod, kind, table, id, def) {
    const need = {
      system: ['name', 'au', 'angle', 'gov', 'planets'],
      ship: ['name', 'price', 'cargo', 'fuel', 'armor', 'accel', 'maxSpeed', 'turn', 'guns', 'size'],
      outfit: ['name', 'price', 'space', 'max', 'desc', 'mod'],
      commodity: ['id', 'name', 'base'],
      event: ['title', 'text', 'choices'],
    }[kind];
    const missing = need.filter(k => !def || def[k] === undefined);
    if (kind === 'system' && def && Array.isArray(def.planets)) {
      def.planets.forEach((p, i) => ['name', 'x', 'y', 'r', 'color', 'services'].forEach(k => {
        if (p[k] === undefined) missing.push(`planets[${i}].${k}`);
      }));
    }
    if (!id || missing.length) return console.error(`Mod "${mod.id}": ${kind} "${id}" is missing ${missing.join(', ') || 'an id'}`);
    if (table && table[id]) return console.error(`Mod "${mod.id}": ${kind} "${id}" already exists`);
    if (kind === 'system') {
      def.pirates = def.pirates || 0;
      def.planets.forEach(p => { p.prices = p.prices || {}; p.desc = p.desc || ''; });
      if (!GOV_COLORS[def.gov]) GOV_COLORS[def.gov] = def.govColor || '#9aa7b5';
    }
    if (kind === 'ship') Object.assign(def, { berths: def.berths || 0, forSale: def.forSale !== false });
    if (kind === 'commodity') COMMODITIES.push(def);
    else if (kind === 'event') TRANSIT_EVENTS.push(def);
    else table[id] = def;
  },

  emit(event, ...args) {
    for (const h of this.hooks[event] || []) if (!h.mod.failed) this.guard(h.mod, event, () => h.fn(...args));
  },

  filter(name, value, ...args) {
    for (const h of this.hooks[name] || []) {
      if (h.mod.failed) continue;
      this.guard(h.mod, name, () => { value = h.fn(value, ...args); });
    }
    return value;
  },

  // Returns true when a mod handled the button.
  act(action, arg) {
    const a = this.actions[action];
    if (!a || a.mod.failed || !role().mayAct(action)) return false;  // the role's rule, asked here for every action (role.js, #1339)
    let r;
    this.guard(a.mod, `action ${action}`, () => { r = a.fn(arg); });
    return r === this.DRAWN ? r : true;
  },

  guard(mod, where, fn) {
    try { fn(); } catch (e) {
      mod.failed = true;
      console.error(`Mod "${mod.id}" failed in ${where} and was switched off:`, e);
      if (typeof msg === 'function' && G.state) msg(`Mod "${mod.name}" hit an error and was switched off.`);
    }
  },
};
