# Ambient motion (#1446, graphics 3 of 8)

## Intent

Part of the graphics overhaul. A room drawn still reads as a picture, not a place someone works in. Small things should always be moving, in
every room of the burn view and the ports: indicator lights blinking, screens flickering and scrolling, fans turning, cables swaying, a tap
dripping. Like the ports, movement and lighting before it, this starts with a rule for `docs/bible/look.md`. The owner approves the rule over a
throwaway mockup, and then it is built to that rule.

## What is there today

- **The burn view** already moves (#1123). Each room is cached as images. What moves with the clock is drawn by `roomLive(ctx, s, fn)` every
  frame, in its place between them. The engine, bridge, galley, gunnery, hold, berths and medbay each have 2 to 5 moving things, and life
  support has its fans. **The head, the workshop and the airlock have none.** Under reduced motion `s.still` is set and the clock the rooms draw
  from is held.
- **The ports** are nearly still. Each room is a cached picture (`portRoomImage`), and `PORT_LIVE[kind]` draws over it each frame. Only two of
  the 25 kinds have an entry: the market (the menu screen, the port in the floor) and the yard (the clerk's screen). **Reduced motion is not
  respected inside the rooms.** The screens still run on the real clock. Only the floor port's Earth checks `Settings.reduceMotion`. The station's
  turn, the camera pan and the people already hold. (In the burn view the clock is held in `rooms.js`, where `s.still` sets it to 0.)

## Goals

- Every room in both views has at least one small thing that moves all the time, whatever the phase or hour. The exceptions are a room that is
  dead by design (below) and a fitting that belongs to a bay that is shut.
- Each moving thing runs on its own clock (a seed from its place), so no two are ever in step.
- Under reduced motion, all of it holds still in the ports, as it already does in the burn view.
- A new rule 13 in `look.md`, with a target picture, approved by the owner over the mockup.

## Non-goals

- People's motion (#1444) and the light (#1445). Motion the burn view already has is left as it is.
- Sound.
- New furniture. A fitting is added only where a room has nothing that could move. It is small (a status light, a screen, a hung cable) and
  fits what `ports.md` or the room's comment already says is there.

## Anti-goals (a failure even if it works)

- Busy rooms. Motion is small and slow, and it is background. A room stays a place to look at, not a light show.
- Flashing. No light changes more than twice a second, well under the three flashes a second that are an accessibility limit.
- Things blinking in step. That reads as a machine, not a ship.
- Text under 12 px. Nothing here adds text, and any marks on screens are shapes.
- A frame budget lost. The draw budget test holds.

## Constraints

- Burn view: motion goes through `roomLive` inside the room's drawer, so the cached images stay valid.
- Ports: motion goes in `PORT_LIVE[kind]`, drawn over the still picture and under the light.
- Shared pieces live in `js/rooms.js` and are used by both views.
- Classic scripts in one global scope, with unique top-level names. Nothing new is kept on `G`.

## Approaches

1. **Reuse what is there (chosen by the owner).** A few small shared pieces in `rooms.js`. Burn rooms draw them through `roomLive`, as #1123's
   motion does, and each port kind gets a `PORT_LIVE` entry. Small, and in step with the existing code.
2. **A list of moving things per room, drawn by one loop for both views.** More uniform and easier to test. But it either rewrites #1123's motion
   or leaves two systems side by side, which is more than the issue needs.

## The shared pieces (rooms.js)

Each one takes the clock `time` and a `seed`, and draws in a few calls.

- `roomBlink(ctx, x, y, r, col, time, seed)` is an indicator light. It is lit for part of a period of 1 to 4 s, both set by the seed. Off, it shows
  its dark lens.
- `roomDrip(ctx, x, y, time, seed)` is a drop that swells under a tap over 2 to 4 s, falls, and is gone at the basin or floor `fall` units below.
- `roomCable(ctx, x0, y0, x1, y1, sag, time, seed)` is a loop of cable hung between two points. It sways slowly (a period of 5 to 9 s) by a few
  units at its lowest point.
- `roomFan` is the life support fan's turning blades, taken out of `roomLifeSupport` so the ports can use it. The burn view's picture of it does
  not change.
- `roomScreen` is used as it is, for screens.

## What moves where (a proposal; the mockup is where the owner corrects it)

Burn view, the three still rooms:

- **Head:** the push tap drips into the basin.
- **Workshop:** the fabricator's run light blinks, and the bench screen's marks scroll.
- **Airlock:** the cycle panel's standby light blinks slowly. At the dock, the lit cycle lamp is left as it is.

Ports:

| Kind | What moves |
|---|---|
| well | the call panel's light blinks |
| market | as now, plus the repair bay's soldering lamp flickers while it is open |
| bar (the Gravity Well) | the ring channel on a screen over the bar (the bar's text already says it is on) |
| yard | as now |
| clinic, infirmary | a monitor behind the window, a slow trace |
| bunks | a cable hung along the bunk rail sways |
| coop | steam rises off the noodle pot |
| lockroom | the hatch's cycle light blinks |
| stalls | the open stalls' card readers blink, and a cable hung across the ceiling sways all the time, so the floor moves at night with every stall shut |
| kaur | the price board's last figure flicks over now and then |
| guild | a desk screen |
| warren | the shrine's candles flicker, and a tap drips at the counter |
| docks | the lock office's screen, and the collar's light |
| trust | Feld's desk screen |
| shutdocks | dead by design: one berth light stutters, dark for most of a long period (about 7 s), then two short flickers inside the two-a-second limit |
| tradestalls | a work lamp's cable sways |
| desk | the traders' desk screen |
| strike | the sepia holos flicker |
| bays | the welder's arc sparks for a moment now and then |
| fence | the case's light hums (a faint pulse) |
| flats | a door's light blinks where someone is home |
| airplant | the fan turns |
| closed | the heaters behind the lit doors flicker |
| pad | outside, nothing (the backdrop is the crater's) |

A fitting in a bay that is shut by the hour holds still and dark. Only rooms with `bays` (the market, the stalls) are shut by the hour; it is
their keepers' `open` keys that do it. Every other room is drawn as open at all hours, as it is today. (My call.)

## Reduced motion

Burn view: no change, it already holds. Ports: `drawPortView` passes a held clock (0) to `PORT_LIVE` under `Settings.reduceMotion`. Only
`PORT_LIVE` gets it. The still picture and the light keep the clock they have, since neither moves with it in a port. The floor port keeps its own
check (Earth held at a turn of 0.5), so the held pictures the existing tests see do not change. (My call.)

## The mockup and the rule

The order, as for #1445: this design is approved, then the mockup, then the plan is written and it is built test first. The mockup comes
before any product code. A throwaway script, like #1445's, patches the drawers in the page and records a short clip from the game (a few seconds each) of the head, workshop and airlock, and of one room
from each port with the new motion. It is shown to the owner with the rule's draft. The approved still goes in `docs/bible/` as
`motion-target.png`, and rule 13 names it.

## Tests

- **Node:**
  - Every port kind except `pad` has a `PORT_LIVE` entry.
  - Each entry draws differently at two times and the same under a held clock.
  - Each burn room draws through `roomLive`.
  - `roomBlink` holds no light for less than half a second.
  - Two pieces with different seeds are not in step.
- **Browser:** a port drawn twice under reduced motion is the same picture, and without it is not.
- **Planted bug:** the ports ignore reduced motion.
- The draw budget test holds.

## Left to the builder

The exact places, colours and seeds of each fitting. The clip's length and the rooms chosen for it. Whether a piece is simpler drawn inline
where only one room uses it.
