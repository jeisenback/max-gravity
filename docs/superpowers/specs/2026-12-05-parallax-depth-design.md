# Parallax depth (#1448, graphics 5 of 8)

## Intent

Part of the graphics overhaul. When the camera moves, everything in view moves with it at one speed, or not at all, so the views read as flat
pictures. #1448 asks that the stars, the hull, the room interiors and the foreground move at their own speeds as the camera pans, so the views
read in depth. This covers the burn view's camera and the port camera (#1188). As for the earlier graphics projects, it starts with a rule for
`docs/bible/look.md`, approved by the owner over a throwaway mockup, and is then built to that rule.

## What is there today

- **The burn view** (`drawTransit` in `js/transit.js`, then `drawCutaway` in `js/shiplife.js`):
  - The camera pans up and down the tower after the hand, and across where a docked dialog leaves the view narrower than the tower.
  - The hull, the rooms, the plume and the people are drawn in world units under one transform, so they all move at the camera's speed.
  - The backdrop, the stars (`G.transitStars`, which streak with the ship's speed and turn with it) and the destination's body are drawn
    first in screen units. They do not move with the camera at all.
  - Nothing is drawn in front of the hull.
- **The dock view** (`drawDockView`, `js/dock.js`) draws the same cutaway at the dock over still stars (`drawStars` at a camera of 0). Its
  margins are already full: `drawDockOutside` draws the pad, the clamp arms, the gangway, the boarding tower and the people on the gangway with
  their names. Its camera can pan 360 units left, over the gangway (`DOCK_OUT`).
- **The ports** (`drawPortView`, `js/portview.js`):
  - Only a port wider than `PORT_FIT_MAX` pans (`portCamera`, `G.portPan`). Today that is Eros. Lagos Ring and Ceres Station fit the window and
    never move.
  - The same 90 stars are drawn, screen-fixed, behind every port (under Eros's rock and Ceres's crater). Eros's backdrop (`portRock`) is
    screen-fixed, and is a flat fill with full-width stripes, so a sideways shift would not show. Lagos's Earth is screen-fixed. Ceres's
    crater is drawn with the layout's own x, so it moves at the rooms' speed.
- **`look.md` rule 3:** the cut through the hull is the nearest thing and the darkest. Things are not set back at different depths inside a
  room (the owner chose the room box).

## Goals

- **Each view has layers at their own depths.** A layer at depth k moves k times as far on screen as the hull and rooms when the camera
  moves (the rooms are k = 1). Proposed depths (my call; the mockup is where the owner corrects them):
  - **Far (k about 0.1):** the stars in the burn view and the dock view, and the ports' stars. The destination's body stays where it is,
    in the ship box's top right: it marks the trip's progress, and a single body cannot wrap the way the stars do over a long pan (my call).
  - **Middle (k about 0.5):** Eros's rock backdrop, redrawn with some upright detail (bore marks, seams in the rock) so a sideways shift
    shows (my call: without it the layer is empty).
  - **The ship or the port itself (k = 1):** as now.
  - **Near (k about 1.3):** the foreground run, below.
- **A foreground run that never crosses a room** (the owner chose this, 2026-12-05). Dark pipes, conduit and struts, nearer than the cut, drawn
  only in the margins:
  - **The burn view in flight:** to the left and right of the tower, in the space the view leaves beside it. What is there has to be plausible
    in open space, so it is the ship's own outer frame standing off the hull nearer to the camera: a truss boom, a radiator's edge, a line of
    conduit. Being nearer, it moves faster than the hull as the camera pans.
  - **The dock view gets no near layer** (my call). Its margins already hold the pad, the gangway and the people on it, and a near layer
    there would cover them. It gets the far layer only.
  - **The ports:** conduit and struts running above the top level's ceiling and below the bottom floor, where the view leaves space.
- **Rule 3 still holds inside every room.** The cut stays the nearest thing over a room. The foreground run never covers a room, a person or
  a tag.
- A new rule 15 in `look.md`, with a target picture, approved by the owner over the mockup.

## Non-goals

- Making Lagos Ring or Ceres Station pan. Their camera never moves, so their layers sit still. They get the layers so that a later pan shows
  them.
- Depth inside a room (rule 3 keeps furniture at one depth).
- Changing how the camera chooses where to look, how it eases, or the stars' streaking and turning.
- Blur. Depth is shown by speed, darkness and size, not by blurring.

## Anti-goals (a failure even if it works)

- **Anything in front of a person or a tag.** A foreground run that covers someone at any camera position fails.
- **Seasickness.** Layers sliding far and fast against each other. The near layer is dark, sparse and only a little faster than the ship.
- **Implausible things.** A pipe floating in open space with nothing holding it. Every near thing is held by something (the ship's frame, the
  dock, the rock).
- **A frame cost.** One offset and one extra pass per layer. Nothing is redrawn into the cached room pictures.
- **Text under 12 px.** There is no text in this.

## Constraints

- **Shared pieces in `js/rooms.js`, used by both views:**
  - `depthShift(cam, k)` gives a layer's offset from the camera's position and the layer's depth, in the view's own units. It is pure.
  - `drawForeRun(ctx, x0, y0, x1, y1, seed, opts)` draws a run of pipes, conduit and struts filling a box, from a seed, with nothing moving.
- **The burn view:**
  - The far layer reads `G.cam.y` from the last frame, since `drawTransit` draws the stars before `drawCutaway` sets the camera. A frame's lag
    is below what shows. `G.cam.y` is the transform's own y (it includes a dialog's offset). `G.cam.x` is not the transform's x (it leaves
    out `offX`), and the sideways pan is small, so the far layer shifts in y only (my call). `G.cam` is null at a burn's start and as a dock
    scene opens: on those frames the offset is 0.
  - The near layer is drawn in `drawCutaway` after the hull and its fittings, and before the tags and the outline. Its x is held to the
    margins beside the hull's sides (`o.x0`, `o.x1`), so it can never reach a room.
  - The camera's `y` runs over the tower's height. The far layer's offset wraps (the stars already wrap), so a long pan never runs out of
    stars.
- **The ports:** `drawPortView` gets the pan from its `cam` (its `ox`) and draws the middle layer before the rooms and the near layer after
  them. It is held to the bands above the top level and below the bottom floor.
- **Reduced motion:** nothing moves on its own. The camera already cuts rather than slides under `Settings.reduceMotion` (the burn view's
  `still`, the port's `G.portPan`), and the layers keep their offsets, so a cut lands on the same picture a slide would end on.
- Nothing new is kept on `G`. New top-level names are only the two shared pieces and their depth table (`tests/globals.test.js`).
- Desktop only, at least 1000 px wide.

## Approaches

1. **Each view draws its own layers, with small shared pieces (chosen by the owner).** One offset helper and one foreground drawer in
   `rooms.js`. Each view shifts its existing backdrop and adds a near pass in the margins. Small, and in step with how #1446 and #1447 were
   built.
2. **One layer list for both views.** Each view describes its layers (a depth and a draw function) and one loop draws them. Tidier to test, but
   it rewrites how both views draw their backgrounds, which is more than the issue asks.

## The mockup and the rule

As for #1445 to #1447: a throwaway script patches the drawers in the page and records short clips of the camera panning: the burn view going
from the bridge down to the drive deck, the dock view, and Eros panned end to end. It is shown to the owner with the rule's draft, and the
owner corrects the depths and the near layer's look. The approved still goes in `docs/bible/` as `depth-target.png`, named by rule 15. The
order is this design, then the mockup and the rule, then the plan, then the build, test first.

## Tests

- **Node:**
  - `depthShift` gives 0 offset at depth 1 relative to the rooms, k times the camera's move at depth k, and wraps where asked.
  - `drawForeRun` draws the same calls twice for the same seed, and every mark stays inside its box.
- **Browser:**
  - The burn view: with the camera moved down a deck, the far layer moves about a tenth as far as the rooms, and the near layer about 1.3 times.
  - The burn view: at camera positions down the whole run, the near layer's marks never fall inside a room's box or a person's box.
  - The dock view: its stars shift with the camera, and nothing new is drawn in its margins.
  - Eros: panned by a step, the rock moves half as far as the rooms and the near layer 1.3 times. Its near layer never falls inside a room.
  - Reduced motion: the same camera position gives the same picture whether it was reached by a cut or a slide.
- **Planted bug:** the near layer moves at the rooms' speed (k = 1), so the depth is lost.
- The draw budget test holds.

## Left to the builder

The exact depths within "far, middle, near" above; the near run's parts, sizes and colours, within "dark, sparse, plausible"; how the margins
are measured at each window size; what is drawn where a margin is too narrow (nothing).
