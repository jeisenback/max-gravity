# Atmosphere (#1449, graphics 6 of 8)

## Intent

Part of the graphics overhaul. The rooms are lit (#1445), they move (#1446), their walls show use (#1447) and the views have depth (#1448), but
the air in them is empty: a lamp lights the floor and nothing between. #1449 asks for the air to read as air: haze, steam from the galley,
dust in the lamp light, condensation on cold walls, and Eros's closed half visibly colder. As for the earlier graphics projects, this starts
with a rule for `docs/bible/look.md`, approved by the owner over a throwaway mockup, and is then built to that rule, for the burn view and the
ports.

## What is there today

- **The light** (`js/rooms.js`, #932, #1445):
  - Each room's light is a map drawn once into cached images (`roomLightLayer`): the dark, the lamps' soft light and its core. It is drawn
    over the props and under the people.
  - The code says each lamp makes "a soft wash ... no cone and no edge". Rule 12 says a lamp lights what is near it, "not a glow laid over the
    room".
  - Ports light their rooms the same way (`portview.js`, `roomLight` with the port's lamps).
- **Steam** exists in two places: a mug on the galley's table in cruise (`roomMug`, drawn straight from the clock), and the Ceres noodle pot
  (`PORT_LIVE.coop`, #1446). The kettle's burner ring is lit in cruise, but nothing rises from it. In the burn the mug is held in its ring and at
  the flip clipped in, with no steam: nobody boils water in a hard burn or in free fall.
- **The walls** are drawn by `roomShell(ctx, bay, wear, seed)` (#1447), cached in the burn view per bay box (`shiplife.js` `cachedShell`) and
  in the ports into each room's still picture (`portRoomImage`).
- **Moving parts** are drawn each frame through `roomLive` in the burn view and `PORT_LIVE[kind]` in the ports, on a held clock under reduced
  motion (#1446). Both run inside the room's props, before the light, so anything faint drawn there sits under the dark layer (up to 0.88
  alpha). `PORT_LIVE` is not given the people; their head points are worked out after the rooms, in screen px.
- **The burn view's walls** are drawn per bay (`roomWalls` calls `shell(ctx, bay)` for each bay of the room `r`, the bays being the room split
  by the well), so each bay belongs to one room.
- **Eros's closed half** (`PORT_ROOMS.closed`) is drawn darker (its light's `floor`), with heaters glowing behind a few doors. Nothing says it is
  cold.
- **Gravity:** "up" on the ship is the thrust. The burn is hard, cruise light, the flip is free fall (the phase weights, `w`). Lagos Ring has
  spin gravity; Ceres and Eros almost none.

## Goals

- **Lit air under each lamp** (the owner chose this, 2026-12-06). A faint, soft haze just below each ceiling lamp, fading with no edge, so the
  air shows only where the light passes. Rule 12 holds: it is the lamp's own air, not a glow laid over the room.
- **Dust motes** drifting slowly in that lit air: a few per lamp, small, faint, never in step, and never under 1 px wide.
- **Steam** that rises from its source, bends and fades, and obeys the gravity where it is. It takes how strong "up" is, `g`, from 0 (free
  fall: it spreads in a slow ball) to 1 (the ship's cruise and Lagos's spin: it rises):
  - on the ship, steam shows only in cruise, where its sources are (my call: the galley's behaviour stays; nobody boils water in a hard burn
    or in free fall), so it rises at the cruise's `g`;
  - at Lagos it rises, under spin gravity;
  - at Ceres and Eros it rises very slowly and spreads, under almost none (a small `g`).
  - Its sources: the galley's kettle while its ring is lit and the mug (given the new look), the head's shower while it runs (my call, if the
    shower has a running state; otherwise not), the Ceres noodle pot (given the new look), and in Eros's closed half the heaters' lit doors.
- **Condensation and cold.** A cold level for each room, like the wear levels (`ROOM_WEAR`), from 0 to 1. It draws beads and short runs of
  water low on the walls and in the corners, away from the lamps, where cold metal meets warm air. Proposed levels (my call; the mockup is where
  the owner corrects them):
  - the hold and the airlock 0.7, the drive deck 0.3, the rest of the ship 0.2;
  - Lagos Ring 0.1, Ceres Station 0.4, Eros Old Town 0.4;
  - Eros's closed half 1: frost in the corners as well as beads, and a faint cold blue cast over the room.
- **People's breath shows only where it is cold:** in Eros's closed half (level 1). Nowhere else. A small faint puff in front of the mouth,
  drawn after the people (my call: before them it would hide behind the head and under the closed half's dimming), never over the face.
- **The closed half** has its lamps off, so it has no lamp haze or motes (my call). The warmth that shows there is the heaters' doors and their
  steam.
- A new rule 16 in `look.md`, with a target picture, approved by the owner over the mockup.

## Non-goals

- Beams or cones from the lamps (rule 12).
- A haze over the whole room or the whole view.
- Weather, fire, smoke from damage, or the drive's exhaust inside the ship. Damage is graphics 7 (#1450).
- Sound.

## Anti-goals (a failure even if it works)

- **People losing contrast.** Rule 10 has people the brightest thing. Haze and steam are drawn under the people, and steam that rises past a
  head is faint enough that the person still reads.
- **A milky view.** If the rooms read as foggy, it has failed. The haze is barely there; it shows the light, it is not seen for itself.
- **Busy air.** A few motes and one or two wisps of steam per source. Rule 13's "small and slow" holds.
- **Flashing or fast motion.** Nothing changes faster than rule 13 allows.
- **A frame cost.** The haze and the condensation are in cached images. Only the motes and the steam are drawn each frame, and the draw budget
  test holds.
- **Text under 12 px.** There is no text in this.

## Constraints

- **The haze** is drawn as part of the light map, a fourth layer of `roomLightLayer` (or its image), so it is cached with the light and costs
  nothing a frame. It follows the lamps' colour and the night, as the light does, and is gone where a lamp is off.
- **The motes, the steam and the cold blue cast** are drawn in a new pass after the light and before the people, in both views (my call:
  `roomLive` and `PORT_LIVE` run before the light, where the dark would bury them). In the burn view it follows `drawPhaseLight` in the room's
  drawing; in the ports it follows `portRoomLight`, per room, as `PORT_AIR[kind]` beside `PORT_LIVE`. Breath is drawn in `drawPortView` after
  the people, at their head points. All of it holds still on the held clock under reduced motion (`s.still`, `Settings.reduceMotion`), as rule
  13 has it.
- **The blue cast** is drawn over the closed half's room in that pass, under its people, so they keep their contrast (my call: in the cached
  walls it would sit under the dark and barely show).
- **Shared pieces in `js/rooms.js`**, used by both views:
  - `roomMotes(ctx, lamp, time, seed)` draws a lamp's motes in its lit air.
  - `roomSteam(ctx, x, y, time, seed, g)` draws a source's steam, where `g` is how strong "up" is (0 for free fall) and its direction.
  - `roomCold(ctx, bay, e, ..., cold, seed)` draws the condensation and, at 1, the frost, called by `roomShell` after the wear (`roomShell(ctx,
    bay, wear, seed, cold)`), so it is cached with the walls.
- **The cold levels** are a constant table, `ROOM_COLD`, by room id on the ship and by place (and the closed half's kind) in the ports. Nothing
  new is kept on `G`.
- **Caches:** the shell's cache key in the burn view (`cachedShell`, keyed by the bay's box) and the ports' room pictures (keyed by place,
  room, scale and shut bays) must include the cold level where it differs for a box.
- **Breath** is drawn by the port for its people standing in the closed half, at each head (the cast's head points), not inside `figures.js`.
- **The burn view's cold** is passed by the room's drawer to `roomWalls`, which passes it to the shell for each of the room's bays; the shell's
  cache key includes it.
- Classic scripts in one global scope, with unique top-level names. Desktop only.

## Approaches

1. **Small shared pieces, each drawn where its kind already lives (chosen by the owner).** The haze cached with the light, the condensation
   with the walls, the motes and the steam through the moving-parts hooks. In step with #1445 to #1447, with no frame cost for what does not
   move.
2. **One atmosphere pass per room.** A table of each room's steam sources and cold walls, and one function that draws all of it after the light
   in both views. More uniform, but it needs entries for 11 ship rooms and 25 port kinds, and it works around the caches and hooks that exist.

## The mockup and the rule

As for #1445 to #1448: a throwaway script patches the drawers in the page and records short clips: the galley in cruise (the kettle's and
the mug's steam), the hold (the cold), the Lagos Gravity Well (haze and motes), the Ceres Warren (the noodle pot's slow steam) and
Eros's closed half at night (frost, the blue cast, breath). It is shown to the owner with the rule's draft, and the owner corrects the levels
and the look. The approved still goes in `docs/bible/` as `air-target.png`, named by rule 16. The order is this design, then the mockup and the
rule, then the plan, then the build, test first.

## Tests

- **Node:**
  - `roomSteam` rises against `g` and spreads when `g` is 0; the same calls for the same time and seed; nothing drawn past its fade height.
  - `roomMotes` stay inside their lamp's lit air, are the same on a held clock, and differ between two times.
  - `roomCold` at 0 draws nothing; more cold draws more marks; frost only at 1; every mark inside the room; the same calls twice.
  - The light map's haze layer is present under a lit lamp and absent with the lamp off.
- **Browser:**
  - A burn room and a port room hold still under reduced motion (two times, the same picture).
  - People stay brighter than the air behind them (`tests/lightview.test.js`'s check, run with the haze in).
  - The draw budget holds.
  - Eros's closed half's back wall is bluer than the open half's at the same hour, and its people are no dimmer than before.
- **Planted bug:** the steam ignores gravity (it rises at Eros as it does at Lagos).

## Left to the builder

The exact sizes, colours, alphas and counts within "barely there", "a few" and "small and slow"; how the haze layer is shaped under each lamp;
where on each wall the condensation sits within "low, in the corners, away from the lamps"; whether the head's shower has a running state to
steam from.
