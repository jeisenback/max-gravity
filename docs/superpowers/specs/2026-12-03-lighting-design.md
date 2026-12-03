# Lighting: lamps light the room, shadows fall away (#1445)

Date: 2026-12-03. Status: approved (the owner, 2026-12-03). The approach (B, a light map) and people staying the brightest thing are the owner's choices (2026-12-03). The second of the graphics overhaul's eight projects (#1443), after movement (#1444).

## Intent

The owner, 2026-12-03, on playing: the game looks "pretty flat and a little lifeless". This project is about light. Today a lamp is a glow painted over a room. When this is done, a lamp should light the room it hangs in: the walls, the floor and the props near it bright and warm, the far ends and corners falling into the cold dark, and things casting soft shadows away from it. This is `docs/bible/look.md` rule 10 ("warm light in a cold hull") made real, and the base that the ship's reactions (#1450: dimming, red alarms) and atmosphere (#1449) build on.

## What exists today

- **The burn view** (`js/rooms.js`, `drawPhaseLight`, drawn over each room after its contents):
  - `roomLight` works out a room's light from the phase weights (burn, cruise, flip), the night (0 to 1), whether the room keeps its lights at night, and its lamps (`roomLamps`, a third and two thirds of the way across, or the middle).
  - Two layers are cached per room as images (`roomLightLayer`):
    - the dark (`roomDark`): toward the ends away from the lamps, and toward the ceiling;
    - the pools (`roomPools`): a wash from each lamp down to the floor, a glow round the fitting, and an oval on the floor.
  - The pools are red in the burn, warm in cruise and amber at the flip, where they pulse (`time * 6`). They dim at night unless the room keeps its lights.
  - The galley's pool is warmer and wider (`ROOM_GLOW`), and warmer still with the crew in good spirits (`GALLEY_SPIRITS`).
  - A bunk's reading lamp is a small screen-blended glow inside its bunk (`berthReading`).
  - A seated face at a console gets a cool glow from its screen (`roomScreenGlow`).
- **The people** are drawn after the room and its light, so the light never touches them. Each grounded person has a fixed contact shadow under the feet (`drawPerson`, `FIG_GROUNDED`).
- **The port views** (`js/portview.js`): `portLamp(ctx, x, y, rad, a)` draws a radial warm glow and a fitting. It is called about forty times, placed by hand inside each room's drawing (`PORT_ROOMS`). Night darkens the rim (`portDark`); the bar keeps its lights; the closed half at Eros is dark at every hour (`rm.dark`).
- **No shadows** are cast by anything.

## Goals

1. **A light map per room.** Each room's light is one image: dark where no lamp reaches, bright and warm around each lamp, falling off with distance. Drawn over the room, it darkens the walls, floor and props away from the lamps and lights them near the lamps, so they look lit rather than tinted.
2. **Props cast soft shadows.** The bigger standing props cast a soft shadow away from each lamp that reaches them, onto the floor and the back wall. The shadows are part of the light map, so they cost nothing per frame.
3. **People stay the brightest thing** (the owner, 2026-12-03). They are drawn after the light map, so it does not darken them. The light adds to them:
   - **a warm side:** the side toward the nearest lit lamp catches its colour, stronger the nearer the lamp;
   - **a shadow:** their shadow on the floor falls away from that lamp, longer the further they stand from it.
4. **Everything the light does today carries over,** now through the map:
   - the phase colours (red in the burn, warm in cruise, amber pulsing at the flip);
   - dimming at night, and the rooms that keep their lights;
   - the galley's warmer pool, and its spirits;
   - the reading lamps;
   - the screen's cool light on a seated face.
5. **Both places.** The burn view's rooms and the port views' rooms. In the ports, each room's ceiling lamps become a list the light map reads, in place of the glows placed by hand; a port's night, the bar's kept lights and Eros's closed half carry over.
   - **People in a port's dark keep some dimming** (the owner, 2026-12-03). At night, and in Eros's closed half, people are dimmed a little so the dark reads as dark, but less than the room: they stay brighter than what is behind them. Today they are dimmed as much as the room (0.5 at night, 0.62 in the closed half).
6. **The damage flicker carries over on the room** (my call). Today a badly damaged ship's lamps go out for some frames (`drawPhaseLight`'s `o.off`). The room's light map keeps doing that, with a second, lamps-out map per room. People's warm side and shadow do not flicker with it, so the figure cache does not churn at the flicker's rate.

## Non-goals

- **Lighting people for real.** People are not darkened by the room; they only gain the warm side and the shadow (the owner, 2026-12-03).
- **Light that moves.** Flicker, swinging lamps, alarms and dimming are later projects (#1450 the ship reacts, #1446 ambient motion). The flip's existing pulse stays as it is.
- **Atmosphere** (haze, light shafts, dust): #1449.
- **Texture and grime**: #1447.
- **Light through doors and hatches** between rooms, and light from outside the hull.

## Anti-goals

- **Murk.** A room so dark that the player cannot read what is in it, or find a person. The far ends get darker, not black; every prop stays readable.
- **Stage lighting.** Hard-edged cones or theatrical contrast. The light is soft, low and warm, and the shadows are soft-edged.
- **People lost in it.** A person must never be darker than what is behind them (rule 10).
- **Slower.** The burn view must not drop frames on the machines it runs on today.

## Constraints

- Classic scripts in one global scope. New logic takes its state as parameters and returns a value, testable in plain Node (`tests/nodecontext.js`).
- A field kept on `G` is declared in `js/game.js`'s literal. The light needs no saved state.
- **The draw budget.** `tests/drawbudget.test.js` holds at its current ceilings (#1444). The light map is cached per room and redrawn only when its inputs change, as today's two layers are. If the ceilings cannot hold, the owner is asked before any rises.
- **Reduced motion.** The light does not move, so nothing new changes under it. The flip's pulse keeps today's behaviour.
- **Nothing under 12 px** (`look.md`).
- **The figure cache.** A person's warm side changes how they are drawn, so it joins the cached figure's key (`figKept`), in a few steps, so the cache keeps serving.
- **Tests.** Every player action is pressed by a test (no new actions are expected); there is a planted bug for what the feature is most about; and `npm test` and `npm run test:editor` pass. The golden copies and pins that record drawn pixels are rewritten only where their difference is the light, and the difference is read.

## Approaches

1. **A light map per room (chosen, the owner, 2026-12-03).**
   - Each room gets one cached image of its light: dark everywhere, bright around each lamp, with the props' shadows cut in as soft shapes cast away from the lamps.
   - It is drawn over the room's contents. People are drawn after it, with a warm side and a floor shadow.
   - It costs one image per room per frame, about what today's two layers cost, and the port views use the same map from each room's lamp list.
2. **Stronger overlays.** Keep today's glows and gradients, but stronger, and add stretched shadows under people and props. It is the cheapest, but walls and props stay under a tinted wash, so the flat look mostly stays.
3. **Shading every prop by hand.** Recolour each prop's top and sides by where its lamp is. It gives the most control, but touches hundreds of drawings in both views, and every new prop must remember to do it.

## The design

### The mockup, and the rule (the owner's gate)

The light map, the shadow casters and the people's light are built first as pure functions in `js/rooms.js` and `js/figures.js`, tested in Node, and not yet called by the views (my call, as movement did in #1444): they are the mockup's engine. The mockup page itself is throwaway, in the scratchpad, and reaches the owner as images.

A throwaway page draws a few rooms with the game's own drawing, before and after, as still images:
- the burn view's galley and berths, in cruise by day and at night;
- the same galley in the hard burn (red);
- a port room (the Ring's bar, or Eros's stalls) by day and at night;
- people standing near a lamp and far from it.

It is sent to the owner, who corrects it over rounds. The falloff, the darkness of the ends, the shadows' length and softness, and the warm side's strength are tuned there. When the owner approves it, a rule goes into `look.md` (a new rule, "Lamps light the room"), and rule 10's last sentence is kept. Nothing is built into the game before that.

### The parts

- **The light map** (`js/rooms.js`). A pure function gives a room's light from its box, its lamps (position and colour), the phase weights, the night and whether it keeps its lights, and the room's shadow casters. It is drawn once into an offscreen image at the screen's scale and cached as today's layers are (`roomLightLayer`, keyed on its rounded inputs), then drawn over the room's contents each frame. The flip's pulse dims the light's bright part, as it dims the pools today.
- **Shadow casters.** A small table per room kind of the bigger standing props that cast a shadow: their span across the room and their height (the mess table, the stove, lockers, bunk frames, consoles, crates in the hold; in the ports, the bar, stalls, counters). A caster's shadow is a soft shape on the floor and up the back wall, on the far side from each lamp that reaches it, fainter for a farther lamp. Small props cast none.
- **The people's light** (`js/figures.js`, and the views that draw people). From a person's place and the room's lamps, a pure function gives:
  - the warm side: which side the nearest lit lamp is on, its colour, and how strong (in a few steps);
  - the shadow: which way it falls, and how long.

  `drawPerson` takes these as part of the look. The warm side is drawn on the figure, and the shadow replaces today's fixed contact shadow, still under the feet. It holds for all three views (side-on, facing you, facing the wall).
- **The port views.** Each port room's ceiling lamps (today's `portLamp` calls under the ceiling, at `F - 98`) become a list (position, and how bright), which the light map reads in place of the glows drawn by hand. The fittings themselves are still drawn. The other glows stay small glows that light nothing else, as the burn view's reading lamps do (my call): the stall and counter lamps, a port's bunk lamps, the shelf glints, the lamps at the closed half's doors, and the lift car's lamp (which moves with the car).
- **What carries over.** The burn view's phase colours, night, kept lights, galley glow and spirits, reading lamps and screen glow; the port's night, the bar's lights and Eros's closed half, through the same map.

## How we know it worked

- **Node tests:**
  - the light map is brighter under a lamp than at a room's far end, and its falloff is smooth;
  - a caster's shadow falls on the far side from the lamp, and the side toward it is not shadowed;
  - a person's warm side is on the side of the nearest lit lamp, and is off when the lamps are off (night, in a room that does not keep its lights);
  - a person's shadow falls away from the lamp, and is longer the further they stand from it;
  - the phase colours, night dimming, kept lights and the galley's glow give the same inputs to the light as today: `roomLight`'s colour, strength and spread for each phase and hour are unchanged (my call). What is drawn from them changes; that is the point.
- **Browser tests:**
  - in the burn view and a port view, the floor under a lamp is brighter than at the room's end;
  - a person is brighter than the wall behind them, lit or in the dark (rule 10), in a port at night and in Eros's closed half too;
  - the draw budget holds at its current ceilings;
  - the existing room, view and figure tests pass, with any golden copy rewritten only for the light.
- **The owner approves** the mockup and the rule.
- **Planted bug:** shadows cast toward the lamp instead of away from it.

## Left to the builder

- The falloff curve, how dark the ends go, and the shadows' length and softness, tuned in the mockup rounds with the owner.
- Which props cast shadows, room by room, within "the bigger standing props".
- How a lamp's light reaches the floor and the back wall (one gradient, or a wash plus a floor oval as today), as long as it reads as lit and passes the tests.
- How many steps the warm side takes for the figure cache, by measurement against the draw budget.
