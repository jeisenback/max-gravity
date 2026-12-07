# The ship reacts (#1450, graphics 7 of 8)

## Intent

This is part of the graphics overhaul. The rooms are lit (#1445), they move (#1446), their walls show use (#1447), the views have depth (#1448) and
the air reads (#1449). But the drawing does not answer what is happening to the ship: a fight looks like any watch, and a hard burn looks like
cruise with people lying down. #1450 ties the drawing to the game's state. A hard burn presses people into their couches, the hull shakes
when hit, the lights dim on low power, and alarms paint the rooms red.

As for the earlier graphics projects, the work starts with a rule for `docs/bible/look.md`, approved by the owner over a throwaway mockup. It is
then built to that rule, test first.

## What is there today

- **The radar fight** (`js/radar.js` rules, `js/radarui.js` scene) is the only place the ship is hit. It runs as a page docked beside the burn
  view, so the burn view is on screen throughout.
  - The running fight is `G.radar` (declared in `js/game.js`), null when no fight's scene is open.
  - Each step's events go through `radarAfter`, then `fightTook` (`js/fightui.js`). A hit on our hull is an event with `who: 'foe'`,
    `part: 'hull'` and its `dmg`.
  - Fight time runs at 1x, 2x or 16x (`RADAR.SPEEDS`), so a shake timed in fight time would vanish at 16x.
- **The fight's power** (`s.state.power: { drive, guns, pdc }`) is a fixed 6 units (`RADAR.POWER`), split by the captain's orders each cycle.
  An even split is 2 each.
- **The burn view never shakes.** Only the flight view does (`G.shake`, `js/art.js`, `js/game.js`). The cutaway's camera transform is set in
  `drawCutaway` (`js/shiplife.js`, `G.cam`).
- **The rooms' light** (`roomLight`, `drawPhaseLight`, `roomLightLayer` in `js/rooms.js`) takes the phase weights, the night and each room's
  glow. Its colour (`pool`) and strength (`k`) are part of the cached light map's key, rounded (`roomLightStep`). The people take their light
  from the same map (`personLight`). The lamps' fittings are drawn in the phase's lamp colour.
- **Damage** already shows after a hit: marks in the rooms, and severe damage flickers the lamps (`s.damage`, #935).
- **The hard burn:** people lie strapped to the crash couches (`couch` posture, `js/figures.js`, squash 0.95). The g reading is
  `burnState().g` (`js/burnpanel.js`, shown on the thrust sign). Nothing in the pose follows it.

## Goals

The owner chose the fight as what drives all of this (2026-12-07).

- **Alarm.** While a fight's scene is open (`G.radar`), every room in the burn view goes to red alarm light. The lamps turn red and the light
  they cast is red. The rooms stay readable, and the people stay the brightest thing in them (rule 10).
  - My call: it comes up over about a second when the fight opens, and snaps off when the scene closes (the page changing is the end). It is read
    through `radarShowing()`, so it cannot outlive the fight's page.
  - At night (my call): the alarm brings the lamps up as well as turning them red. Emergency lighting does not wait for the morning, and red
    night lamps at their night strength would leave the rooms near black. So under the alarm the night's dimming of the lamps is lifted, and
    the alarm changes both the lamps' colour and their strength.
- **Hits.** The ship shakes on each hit on it, harder for a heavier hit.
  - Which hits (my call): every enemy hit on our ship, whatever she aimed at (hull, drive or weapons), and her torpedoes that land. She aims
    at our drive or weapons for much of a fight, and a hit there still lands on the ship.
  - A hit counts if it does any damage (more than 0), including damage the hull's skin takes (`HULL_SKIN`, #1208). The skin stands for the old
    shields in the numbers, but the ship is still struck. "Heavier" is the hit's damage against our ship's maximum armour.
  - The hit that ends a fight shakes too (my call). Its time and size are kept where the fight's close does not clear them: a field declared
    on `G` (`G.hullHit`, with a comment), set when a step holds a hit, read by the shake. It is the one field this adds.
  - My call: the shake is short (under half a second of real time), decays, and moves the whole cutaway a few units. A little dust falls from
    the ceilings of the rooms in view.
  - It is timed in real time, not fight time, so it shows the same at 16x.
- **Low power** (the owner, 2026-12-07). While any one of drive, guns and PDC has more than its even share (over 2 units), the lights sit lower
  for that cycle. The more lopsided the split, the lower, down to a floor that still lights the rooms. An even split is full light.
- **The hard burn.** People on the couches sink into their pads as the g reading climbs, their arms and heads pressed down, and ease back as it
  falls. This is the burn's own, not the fight's.
- A new rule 17 in `look.md`, with a target picture, approved by the owner over the mockup.

## Non-goals

- **The ports.** There are no fights or burns in port, so the ports are unchanged (my call).
- An alarm state outside the fight: boarders, scenes such as the coolant leak. These can come later on the same path.
- Sound.
- Changing the fight's rules or its page.
- New damage marks. Damage is drawn as it is (#935).

## Anti-goals (a failure even if it works)

- **Flashing.** No strobe or rotating beacon. The alarm is a steady red, and nothing changes faster than twice a second (rule 13).
- **People lost in red.** Faces and figures must read under the alarm, and stay brighter than the wall behind them.
- **Seasickness.** The shake is brief and small. It never runs on, and never moves the page beside the view.
- **Anything under reduced motion that moves.** Under reduced motion there is no shake and no falling dust, and the alarm comes up at once.
  The red and the dimming stay, since they are states, not motion.
- **A frame cost.** The light maps are cached by colour and strength, so the alarm and the dim reuse a few images. The draw budget test holds.

## Constraints

- **One reading of the fight a frame.** A pure function, `shipAlert(radar, now, still) -> { alarm, dim, shake }` (my name), reads the fight's
  scene (`G.radar`) and the real clock:
  - `alarm` runs 0 to 1, rising from the fight's opening.
  - `dim` runs 0 to 1, from the power split.
  - `shake` gives the offset now, in world units, from the last hit's time and size.
- **The last hit's real time and size are kept in `G.hullHit`** (declared in `js/game.js`), set by `radarAfter` from a step's hits on our
  ship before the fight can close, so the last hit shakes. The fight's opening time is kept on the fight's scene (`G.radar`, documented in its
  comment), since the alarm ends with the scene.
- **The light:** the burn view passes `alarm` and `dim` into each room's light, as it passes the night and the phase. Under the alarm the lamps'
  colour (`pool`, the fittings' colour) moves toward red. Under the dim the lamps' strength (`k`) goes down. Both are rounded like the light's
  other inputs, so a ramp reuses a few cached images.
- **The shake** is a translate of the whole cutaway after the camera (`drawCutaway`), not of the page.
- **The press:** the couch pose takes a strength from the g reading, passed down to `drawPerson` as part of the pose. More g, less squash.
- Classic scripts in one global scope, with unique top-level names. New logic takes its state as parameters and returns a value, so it runs in
  Node (`tests/nodecontext.js`). Desktop only. No text under 12 px (none is added).

## Approaches

1. **Through the light the rooms already have (chosen by the owner).** The fight's state becomes two more inputs to each room's light, and
   the shake a transform. The people stay lit by the lamps, so rules 10 and 12 hold, and the cached maps keep the cost down.
2. **A wash laid over the whole view.** A red layer and a dark layer over the cutaway after the rooms. Simpler, but it is the "glow laid over
   the room" rule 12 forbids, and it darkens the people as much as the walls (rule 10).

## The mockup and the rule

As for #1445 to #1449, a throwaway script patches the drawers in the page and records short clips:
- the burn view during a fight at the alarm, at an even split, at a lopsided split, and through a hit;
- the hard burn's couches at rising g.

It is shown to the owner with rule 17's draft. The owner corrects the red, the dim's floor, the shake's size and the press. The approved still
goes in `docs/bible/` as `alarm-target.png`.

## Tests

- **Node:**
  - `shipAlert` with no fight gives all zeros.
  - The alarm rises from the opening and is full after about a second.
  - The dim is 0 at an even split, grows with the most lopsided share, and stays under its floor.
  - The shake decays to 0 within its time, is larger for a larger hit, and is 0 under reduced motion.
  - A step with a hit on our drive or weapons sets the hit as a hull hit does; a step that ends the fight on a hit still leaves it.
  - At night the alarm's light is as strong as by day.
  - The same inputs give the same outputs.
- **Browser:**
  - In a fight, a room's light is redder than the same room out of it.
  - People stay brighter than the wall behind them under the alarm, at full dim (`tests/lightview.test.js`'s check).
  - A hit moves the cutaway and the shake is gone half a second later; under reduced motion it does not move.
  - The draw budget holds in a fight.
  - The couch's person is flatter at peak g than at low g.
- **Planted bug:** the alarm does not reach the rooms' light (the rooms stay their phase's colour in a fight).

## Left to the builder

- The exact red and how far the lamps move toward it.
- The dim's floor and curve.
- The shake's size, decay and pattern, and the dust's amount.
- How the press shows in the couch pose.
- All within the mockup's corrections and the anti-goals above.
