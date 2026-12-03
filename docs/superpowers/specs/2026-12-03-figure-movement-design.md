# Figure movement and idle life (#1444)

Date: 2026-12-03. Status: approved by the owner, 2026-12-03. The approach (A) and how a turn looks are the owner's choices (2026-12-03). The first of the graphics overhaul's eight projects (#1443).

## Intent

The owner, 2026-12-03, on playing: the game looks "pretty flat and a little lifeless", and its people move "like marionettes". This project is about the people's movement, in the burn view and the port views. When it is done, a person on screen should move as if they had weight: easing in and out, shifting their weight while they stand, slowing to a stop, turning before they walk off, lowering themselves into a seat, and never quite still.

## What exists today

- **Poses as formulas.** `js/figures.js` `figPose(name, frame, frames)` gives a person's joint angles (hip height, body lean, the two arms' and two legs' upper and lower angles, the head's tilt, a squash) from a phase. It is called with a whole frame number:
  - `stand` has 2 frames at 1 a second, and `sit` the same;
  - `walk` has 8 frames, its frame taken from the ground covered so the feet do not slide;
  - `work` and `work-sit` have 4 frames at 3 a second.

  Between frames nothing moves, and then everything jumps.
- **Snapped poses.** A change of posture (`js/shiplife.js` `posture`, and the port views' cast) swaps one set of angles for another in a single frame.
- **Rigid limbs.** Limbs swing from fixed angles. There is no weight shift, no follow-through, and no lag of the head behind the body.
- **Three views.** A person is drawn side-on (`figJoints`, the limb angles) or facing you or the wall (`FIG_VIEW_ARMS`, `figViewLimb`; standing, sitting and working can face).
- **Cached figures.** For speed, the burn view keeps each figure as an image keyed by its pose, frame and look (`figKept`, `figSprites`, #1130). The port views use the same cache (`FIG_SPRITE_CACHE`).

## Goals

1. **Keyframed poses with easing (the owner chose approach A, 2026-12-03).** Each posture is a few key poses, not one formula. A person eases from key to key over time, so nothing is held and then jumps. The postures:
   - `stand`: neutral, weight on the left hip, weight on the right hip, and a breath.
   - `walk`: the four classic keys a step (contact, down, passing, up), on each side, still advanced by the ground covered.
   - `sit`: settled, a lean forward, and an adjustment.
   - `work` and `work-sit`: a reach, a press, and a pause.
   - `climb`: hand over hand on the rungs, keyed the same way.
2. **Blended transitions.** Each person keeps a small animation state, so a change of posture blends over about a third of a second, never one frame. Three transitions need their own shape:
   - **Stopping:** a walk slows over its last step into the stand.
   - **Turning:** a change of facing holds side-on for a beat, then flips to the new way (the owner, 2026-12-03). No new in-between drawings: a walker reversing pauses side-on and turns; someone stopping to stand facing you holds side-on, then faces you.
   - **Sitting down and getting up:** the hip lowers into the seat and rises from it.
3. **Weight.**
   - In a walk, the hips sway and the shoulders counter them.
   - Standing, the hip moves over the planted foot, and the feet stay where they are.
   - The head settles a moment after the body.
4. **Idle life.** A layer added over `stand`, `sit`, `work` and `work-sit`:
   - breathing;
   - a glance now and then;
   - an occasional fidget, such as a hand adjusting or a weight change.

   Each person has their own timing, seeded by who they are (as `personShare` seeds a pose's start today), so two people never move as one.
5. **All three views.** Side-on, facing you and facing the wall all move this way.
6. **Both places.** The burn view's people and the port views' people (the folk, the patrons and the crew ashore).

## Non-goals

- **The cat.** Its poses are untouched here; a later issue if the owner wants it.
- **The float and the tether.** The postures in the flip's float (`strap`, `tether`) already drift continuously, and stay as they are.
- **Lying down.** `couch` and `bunk` stay still, apart from breathing if it falls out of the idle layer for free.
- **Faces and expressions,** beyond the head's turn and tilt.
- **New activities or postures.** Showing people doing their jobs is project 8 (#1451).
- **Lighting, texture, and the rest of the overhaul** (#1445 to #1451).

## Anti-goals

- **Busy.** People who never stop moving read as nervous. Idle motion is small and occasional, and a person mostly holds still between moments.
- **In step.** Two people breathing or glancing together is the marionette look again.
- **Sliding.** A walk's feet must still not slide across the floor.
- **Slower.** The burn view must not drop frames on the machines it runs on today (#1130's budget).

## Constraints

- Classic scripts in one global scope; new logic takes its state as parameters and returns a value, testable in plain Node (`tests/nodecontext.js`).
- A field kept on `G` is declared in `js/game.js`'s literal. The animation state is transient: it is not saved, and it starts fresh on a load.
- **Reduced motion.** Under it, the idle layer is off and posture changes cut (my call: it keeps people still, as reduced motion keeps the camera and the flip still). In the burn view a walk's step still moves, since it shows the person going somewhere; the port views put people straight in place, as they do now (`portWalk`).
- **Real time.** Breathing, glances, fidgets and blends run on the real clock, passed in as a parameter, not on the game's clock, so a time-lapse does not turn a breath into a flicker (builder check, my call). A walk's step still follows the ground covered.
- **The look.** `docs/bible/look.md` rule 4 (how people face) and the one prop scale stand. The new rule goes into `look.md`, approved by the owner over a mockup clip.
- **Tests.** Every player action is pressed by a test; there is a planted bug for what the feature is most about; and `npm test` and `npm run test:editor` pass.

## Approaches

1. **Keyframed poses with easing and blending (chosen, the owner, 2026-12-03).** Each posture's key poses are written as joint-angle sets and eased between, with a blend on a change of posture and an idle layer over it. Each key can be tuned until it looks right, so it gives the most control over how people feel.
2. **The formulas made continuous.** Feed `figPose` a smooth phase, and add blending and the idle layer. There is less to author, but the motion stays wave-shaped and mechanical: it cures the snapping more than the marionette feel.
3. **More frames.** Raise the frame counts and rates. It is the cheapest, but poses still snap into each other and the limbs stay rigid.

## The design

### The mockup clip, and the rule (the owner's gate)

A throwaway page draws a few people with the game's own figure drawing, old and new side by side:
- walking, stopping and standing;
- turning;
- sitting down and getting up;
- working at a panel;
- two people idling together.

It is recorded as a short clip (`ffmpeg` is on the machine) and sent to the owner, who corrects it over rounds. The keys' angles and timings are tuned there. When the owner approves it, a rule goes into `look.md` ("People move with weight"), with the approved clip's frames as its reference. Nothing is built into the game before that.

### The parts (`js/figures.js`, `js/shiplife.js`, `js/portview.js`)

- **Key poses as data.** A table of each posture's keys: joint angles and each key's length in seconds.
- **Easing.** A pure function gives a posture's angles at a time, eased between keys. A walk takes a distance in place of a time.
- **The animation state.** Kept per person in memory, not saved:
  - the posture blended from, and where it was;
  - the blend's start;
  - the head's lagged angle.

  A pure function steps it each frame from the posture the game asks for, and gives the angles to draw.
- **The idle layer.** A pure function of the person, the time and the posture adds breathing, glances and fidgets to the angles. Its timings are seeded by the person.
- **The views.** The front and back views (`FIG_VIEW_ARMS`, `figClimbArms`) measure arms across the picture, not forward and back, so they get small key sets of their own: standing, sitting and working facing you or the wall, and climbing from behind (builder check, my call). A weight shift over the planted foot shows in the front view.
- **The cache.** `figKept` keys on the angles, rounded to a few steps, so cached figures keep working. The gate is the canvas calls per frame that `tests/drawbudget.test.js` holds (#1120, #1130), and its limits hold (builder check, my call); if rounding cannot keep inside them, the owner is asked before any limit rises.

## How we know it worked

- **Node tests:**
  - every posture's angles change by no more than a small bound between two frames a sixtieth of a second apart, through its keys and through every transition: no jumps;
  - a blend takes its length, not one frame;
  - a walk's angles at a distance repeat with the step, so the feet do not slide;
  - the idle layer stays within its bounds and is off under reduced motion;
  - two people's idle timings differ.
- **Browser tests:**
  - the burn view and a port view draw with people moving, and the existing figure and view tests pass;
  - the frame time stays within #1130's budget.
- **The owner approves** the clip and the rule.
- **Planted bug:** the blend switched off, so a change of posture snaps.

## Left to the builder

- The keys' exact angles and timings, tuned in the mockup rounds with the owner.
- The blend's length and easing curve, within "about a third of a second".
- How fine to round the angles for the cache, or whether to draw people in motion directly, by measurement.
- Where the per-person state lives (a map in `js/figures.js` or `js/shiplife.js`, or a declared `G` field), as long as it is not saved.
