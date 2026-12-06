# The look

Status: approved by the owner on 2026-11-11, written from fourteen rounds of a mockup the owner corrected in conversation. It covers the burn view, the cutaway of the ship in flight. The interface, the ports and the people's portraits come later. `voice.md` is how the game reads; this page is how the burn view looks.

The ship is drawn the way the bible describes her: an old working hull, cramped, owned by a finance house on paper and lived in by people who rent everything else. The drawing should let a player tell who sleeps where without reading a name.

## The direction

**A clean frame around a worn ship.** The frame is the instruments a crew reads: the hull in section, the cut through the bulkheads and decks, the room labels, the burn bar. It is drawn like a cutaway illustration: clean lines, cold blue, every room readable at once. Inside the frame the ship is a used freighter: cramped, practical, patched, and personal. The contrast carries the setting.

The owner's references: used-future freighters of film for the inside, and technical cutaway illustration for the frame. They are for mood. Nothing is copied.

## The reference frame

![The galley, the head and shower, and the berths of the Ice Hauler, as the target frame](look-target.png)

`look-target.png` is the galley, the head and shower, and the berths, at 1280x800 in the game's own renderer. It was drawn as extras over the game's flat drawing in a throwaway mockup, so treat it as a sketch of the target, not a pixel target. What it gets right: the cramped space, the room box in depth, the light, the overhead runs, the stowage, and bunks that each belong to someone. What it gets wrong: the galley's own furniture is the game's flat drawing, and the depth is laid over the rooms rather than built into them. The burn view passes (#932 to #936) draw the real thing.

## The rules

1. **Cramped.** People live on top of each other. Every wall carries stowage, the overhead carries pipe runs, cable trays and ducts, and there is little headroom over a standing person. A person stands about 85 of a deck's 100 units, so the space is shrunk across, not down. The hull is 720 units wide, about 15 m, the mockup's width since #1023. Bunks stack three high.
2. **Every room is a box in perspective.** One-point perspective, the vanishing point at the room's centre at eye height. Each room shows a strip of floor receding to its back wall, a sliver of ceiling, and side walls angled in. The back wall is shaded as a curve, because the hull is a cylinder (#988).
3. **Solid things show their depth.** A table, a worktop, a hob, a basin, a desk, a locker or a bunk frame shows its top, and the side toward the centre (the side the perspective shows, as the reference frame's locker does; corrected 2026-11-11, #1024). Things stand on the floor with a contact shadow under them. The cut through the hull is the nearest thing and the darkest. Things are not set back at different depths (the owner chose the room box, 2026-11-11).
4. **Not everything faces square on.** Folding chairs lean, a desk is angled, a screen turns on its arm. Standing and sitting people face you, except on a chair: there they are side-on and face the way the chair faces (#978, #985).
5. **Things are mounted the way real ones are.** A screen on a wall is fixed flush to the bulkhead. A screen on an arm has a plate, the arm's joints, and the arm meeting its back. A shelf has brackets, a curtain has a rail, laundry has pegs. Nothing floats.
6. **Objects read as the real thing.** A mug has a handle. A locker has vents, a number plate and a handle. A shirt is a shirt's shape, not a rectangle. A blanket is rumpled and turned down at the edge.
7. **One plan for each kind of space, its own contents.** Every bunk has the same plan: the pillow and a small shelf over it at the head end, with a reading lamp under the shelf; photos pinned in a row on the back wall, at eye level lying down; the screen on the back wall at the foot end; a towel over the end rail; the curtain on its rail in front. What fills it is the occupant's own. The galley's notes, calendar and drawings are pinned to one board, not scattered.
8. **The clutter is someone's.** A few things that belong to one person, not a share of everything. One bunk has a row of family photos, a child's drawing and a call home on the screen. Another has prayer beads and an icon, another a controller and a game. One bunk has nothing out at all, and one is stripped because someone left at the last port. A person's things come from their sheet in `people/` (#934).
9. **Wear is plausible, not decorative.** The deck is scuffed where feet go and the paint worn where hands go. The bulkhead is stained by the stove, a panel patched, a fitting mismatched.
10. **Warm light in a cold hull.** Warm lamps make pools of light: over the mess table, at the stove, the reading lamps in the bunks. Against them the hull is cold blue, with dark corners. A screen casts cool light on the person watching it. People are the brightest thing, props are in the middle, and walls are dark (#959).
11. **People move with weight** (#1444, approved over a mockup clip 2026-12-03; `move-target.png`, a walk, a seat and a weight shift facing you). A posture is a few key poses eased into each other, never a fixed frame held and then jumped. A walk runs through its keys without stopping, by the ground covered, so the feet do not slide; standing, sitting and working ease from key to key and rest at each, so a person mostly holds still. A change of posture blends over about a third of a second, and a change of facing holds side-on for a beat before it turns. Standing, the weight moves from hip to hip, and facing you the hips and the body over them shift over one foot while the feet stay planted. Over all of it an idle layer breathes, glances now and then and fidgets now and then, each person on their own timing, never two in step. Under reduced motion the idle layer is off, changes cut, and only a walk's step still moves.
12. **Lamps light the room** (#1445, approved over a mockup 2026-12-04; `light-target.png`, the galley and the berths in cruise by day). A ceiling lamp lights what is near it, not a glow laid over the room: under it the walls, the floor and the props are warm and bright, and away from it they fall into the hull's cold dark, deepest at the far ends and toward the ceiling, never black, so every prop still reads. The bigger standing props (a table, a counter, bunk frames, consoles, crates) throw a soft shadow on the floor and up the back wall, away from each lamp that reaches them, fainter for a farther lamp. People are drawn over the light and stay the brightest thing: the nearest lit lamp warms their side toward it, and their shadow falls away from it, longer the farther they stand. In a port, only the ceiling lamps light a room; at night and in a dark quarter people are dimmed a little, less than the room behind them. The light's colour is the phase's (warm in cruise, red in the burn, amber at the flip) and it goes down at night, as rule 10 has it.
13. **Small things move** (#1446, approved over a mockup clip 2026-12-04; `motion-target.png`, the Lagos clinic's monitor and the ring channel over the Gravity Well's bar). Every room has something small moving all the time, whatever the phase or the hour: an indicator blinking, a screen scrolling or flickering, a fan turning, a cable or a lamp swaying, a tap dripping, steam off a pot, a candle. Each runs on its own clock, so no two are in step. All of it is slow: no light changes more than twice a second. It is background and never draws the eye from the people. A fitting in a shut bay is still and dark, and a dead place has at most one failing light. Under reduced motion all of it holds still.
14. **Walls and floors show their use** (#1447, approved over a mockup 2026-12-05; `wear-target.png`, Eros's repair bays). Every room's walls and floor are built of panels of uneven widths, a few of them replacements a shade off, with rivets along the seams. Wear sits where use puts it, drawn from the room's own seed so no two rooms match: grime low on the walls and in the corners, the floor worn lighter where feet go, boot scuffs at the foot of the wall, stains run down from the cable run, paint lifting at the seams. How much depends on the place: Eros Old Town the most, the ship and Ceres in between, Lagos Ring the least. It stays low in contrast, so the walls remain darker and quieter than the props and people (rule 10).
15. **Depth shows when the camera moves** (#1448, approved over a mockup 2026-12-05; `depth-target.png`, Eros at the middle of its pan). Things farther away move slower: the stars at about a tenth of the rooms' speed (`DEPTH.far`), a port's rock at half (`DEPTH.mid`). Near things move faster: the frame of conduit, truss and struts in front of a port moves at about 1.3 times (`DEPTH.near`). The near frame is dark, sparse and held by something. It stays in the margins, above and below the rooms, and never crosses a room, a person or a tag, so the cut is still the nearest thing over a room (rule 3). The burn view has no room beside the tower for it and keeps its stars only, and the ring at Lagos has none, since under its hull is open space. Nothing moves on its own: under reduced motion the camera cuts, and the layers land where a slide would have left them.
16. **The air shows where light and warmth meet it** (#1449, approved over a mockup 2026-12-06; `air-target.png`, Eros's closed half at 22:00). Under each lit lamp the air is a faint veil with no edge, and a few motes drift in it, small and slow. A lamp that is off has no veil. Steam rises from what is hot (a kettle, a mug, a pot, a heater) and follows the gravity where it is: it rises on the ship in cruise and on the Ring, and creeps up and spreads at Ceres and Eros. Cold walls carry beads of water low down and in the corners, more where it is colder: the hold and the airlock on the ship, and Ceres and Eros ashore. Eros's closed half is the coldest place: frost in its corners, a cold blue over the room, and people's breath showing. The air is drawn under the people and never hides them. Nothing in it moves under reduced motion.

These rules stand from earlier decisions:
- Nothing is drawn under 12 px.
- One scale for the props (#960).
- Reduced motion keeps the camera and the flip still.
- Desktop only (#937).

## Checking a burn view change

Before a change to the burn view ships, look at a screenshot at 1280x800 next to `look-target.png`, and ask:

- Does a new object read as the real thing, mounted or standing where it would be?
- Does it fit its space's plan, and its owner?
- Does it show its depth (a top, a side, a shadow)?
- Is it lit as the room is lit, warm or cold?
- Is anything new floating, square on where it would turn, or the same as its neighbours?

## What this asks of the game

The owner decided all four on 2026-11-11. Each is its own piece of work:

- **A narrower hull, and bunks three high (#1023).** The Ice Hauler's layout narrows from 880 units to 720 (`LAYOUTS.freighter`, `js/layouts.js`). Rooms, seats and routines are laid out in shares of the width, so the change is mostly in the data, but every burn view pin and screenshot moves. The crew's bunks stack three high instead of two (`berthBunk`, `js/rooms.js`), each sleeper in their own tier and each bunk at least 80 long (#976).
- **The room box in depth (#1024).** Each room's floor, ceiling and side walls in perspective, and solid faces on its furniture. This is a change to how `js/rooms.js` draws every room, with a spec first. It goes with the lighting pass (#932) and the detail pass (#933).
- **The occupants' things (#934).** Each crew member's bunk is filled from their sheet in `people/`, by the bunk's plan.
