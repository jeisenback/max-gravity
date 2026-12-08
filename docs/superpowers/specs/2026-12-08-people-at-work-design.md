# People doing their jobs visibly (#1451, graphics 8 of 8)

## Intent

This is the last part of the graphics overhaul (#1443). The owner's complaint (2026-12-03) was that the game looks flat and that people move
"like marionettes". Movement (#1444) gave people weight and an idle life, but everyone at work still plays the same generic loop of "hands on
a panel". From across the room the gunner, the engineer and the cook look alike, and the work itself is not visible.

#1451 makes each person's job show. The gunner tracks a contact on the console, the engineer works with a panel open, and the cook cooks. Each
has their own tool in hand, and things at the post change as they work. This covers the burn view and the ports, as the earlier projects did.

As before, the look was approved first: a throwaway mockup clip and rule 18 for `docs/bible/look.md`, both approved by the owner on 2026-12-08.

## The approved rule and mockup

Rule 18, as the owner approved it on 2026-12-08, goes into `look.md` word for word:

> 18. **People do their jobs where you can see them** (#1451). At a post a person is side-on to their work and faces it, so the hands and what
> they hold show. Each kind of work has its own loop of a few key poses with a pause in it. At a console: the hands on the board, a reach to tap
> the screen, a lean in to watch. At a panel: a driver in the hand, reaching into the open panel, a turn or two, a step back to check. At a
> stove: a ladle stirring, now and then the lid lifted. At stock: a slate held up, a look at the crates, a look down to tick one off. At care: a
> scanner passed over the bed. The tool is the job's own and is held, never floating. One thing at the post changes in step with the work: the
> bracket closing on the gunner's contact, the panel's lamp going green when the work holds, the pot's steam, the tick on the slate, the
> monitor's trace. The same five kinds serve the ship's posts and the ports' workers: the food bays cook, the repair bays work a panel, the
> clerks a console, the stalls take stock. No two people are ever in step. Under reduced motion the tool stays in the hand and the post shows
> its state, but nothing loops.

The mockup's side-on keys, which the build starts from. The arms are `[front upper, front fore, back upper, back fore]` in radians from
straight down. The beats are in seconds. Each key is merged over `motionKey`'s defaults, and console keys also over the seated base
`{ hip: 18, rot: -0.04, legs: [1.57, 0, 1.5, -0.05] }`.

| Kind | Keys (`arms`, `head`, `rot` where it differs) | Beats |
|------|-----------------------------------------------|-------|
| console | `[0.75,1.95,0.55,1.7]` h 0.12; `[0.95,2.35,0.55,1.7]` h 0 (the tap); `[0.75,1.95,0.6,1.8]` h 0.14; `[0.62,1.7,0.5,1.6]` h 0.22 rot -0.1 (lean in) | 0.6, 0.5, 0.8, 1.6 |
| panel | `[1.0,2.3,0.45,1.5]` h -0.1; `[1.06,2.5,0.45,1.5]` h -0.12; `[0.98,2.2,0.45,1.5]` h -0.1; `[0.45,1.3,0.3,0.9]` h 0.05 rot -0.03 (step back) | 0.7, 0.45, 0.45, 1.5 |
| stove | stir: `[0.75,1.15]`, `[0.88,1.32]`, `[0.8,1.55]`, `[0.68,1.3]`, twice round, back arm `[0.5,1.3]`, h about 0.35; lid: `[0.4,0.7,0.95,1.95]` h 0.25, held | 0.35 each stir key, 0.6 and 0.9 on the lid |
| stock | `[0.2,0.4,0.65,2.0]` h -0.28 (at the crates); same h 0.38 (at the slate); `[0.5,1.95,0.65,2.0]` h 0.4 (the tap); `[0.3,0.8,0.65,2.0]` h 0.36 | 1.4, 0.5, 0.4, 0.8 |
| care | `[1.15,1.45,0.3,0.6]` h 0.42; `[1.32,1.62,0.3,0.6]` h 0.45; `[1.05,1.3,0.3,0.6]` h 0.4; `[0.4,0.9,0.3,0.6]` h 0.1 (step back) | 0.9, 0.9, 0.9, 1.4 |

The prop changes on these keys:
- console: the bracket closes on the tap and the key after it.
- panel: the lamp shows green on the step back.
- stove: the lid is up on the two lid keys.
- stock: the tick appears from the key after the tap.
- care: the trace beats larger through the scan keys.

The tools from the mockup are drawn in the front hand along the forearm:
- a driver: an orange handle with a steel shaft past the fingers;
- a ladle down into the pot;
- a white scanner with a small green lamp;
- the slate, held in the back hand at the chest.

## What is there today

- **Postures.** Two postures cover all work (`js/figures.js`):
  - `work`: standing, the forearms on a panel.
  - `work-sit`: seated at the controls.
  - Each has three key poses in the motion layer (`MOTION_KEYS`, `motionStep`, `motionApply`, #1444): a reach, a press and a pause. They are
    the same for every job. The idle layer (a breath, glances, fidgets) runs over them, on a per-person seed.
- **Who works where on the ship** (`js/shiplife.js`). `posture()` picks:
  - `work-sit` at a seat on the bridge and in the gunnery.
  - `work` for anyone else at their post in a shift, and for a cook at the stove at any time.
  - The places come from `routineSpot`: `post` (the role's room, `postOf`), `stove` (the cook), `aid` (whoever gives first aid in the medbay)
    and `repair` (the repair hands at a damage mark, #935).
  - The roles at a post are pilot, slicer, xo and captain (bridge), gunner (gunnery), engineer (engine), quartermaster and ice hand (hold),
    medic (medbay) and cook (galley stove).
- **Facing.** Standing at work, a person faces the wall (`view: 'back'`, #978), so the hands and anything in them are hidden. Seated at a
  station they are side-on, facing the way the chair faces (`SEAT_FACE`, #985).
- **The ports** (`js/portview.js`). Each port's `folk` entries name a job, a room, an x, a posture and a view. About a dozen work:
  - Lagos: the food bay, the phone-repair bay, the repair bay, the yard clerk.
  - Ceres: the noodle stall, the Guild's desk, the parts stall.
  - Eros: the stalls at the drop, the trust's agent, the air steward, the repair bays.
  - The standing ones face the wall. The port view draws each through `motionApply` with a seed from their key.
- **Something in the hand.** A person can already carry a slate, papers or a seal gun (`look.carry`, `figCarry`), drawn upright in the front
  hand.
- **The figure cache** (`figKept`, #1130) keeps the burn view's figures as images, keyed by pose and look. The motion layer rounds its angles
  (`motionRound`) so the cache sees a few steps of a movement. `tests/drawbudget.test.js` holds the burn view's frame cost.

## Goals

These follow the approved rule 18.

- **Five kinds of work.** Every job maps to one of them:

  | Kind | Ship | Ports |
  |------|------|-------|
  | **console** | pilot, slicer, xo, captain, gunner; the medic at the medbay's desk | the clerks' and agents' desks |
  | **panel** | engineer; repair hands at a damage mark | repair bays, phone repair, the air steward |
  | **stove** | cook | food bay, noodle stall |
  | **stock** | quartermaster, ice hand | parts stall, the stalls at the drop |
  | **care** | whoever gives first aid at the cot while someone is hurt (`aid`) | none |

  My call: who works, and when, is exactly as today (`posture()`'s test is unchanged): in a shift at a post, the cook at the stove, first aid
  and repair. The hand on rounds and the night watch-keepers are not at work today and stay that way. The dock's junior at the crates (`js/dock.js`)
  takes stock. Today's generic `work` and `work-sit` keys stay as the fallback for a work pose with no kind.
  My call: the repair hands at a damage mark work the panel loop with the driver, and the mark (#935) is their fitting. No room gains a
  standing service panel for them, and their post shows no extra prop.
- **Each kind has its own loop.** It is a few key poses with a pause in it, as the mockup showed:
  - **console**, seated: the hands on the board, a reach up to tap the screen, a lean in to watch.
  - **panel**: reach into the open panel with a driver, a turn or two, then a step back to check.
  - **stove**: a ladle stirring the pot, then now and then the other hand lifts the lid.
  - **stock**: a slate held up, a look at the crates, a look down and a tap to tick one off.
  - **care**: a scanner passed over the bed, then a step back.

  Each person runs on their own seed, so no two are ever in step. The idle layer still runs over the loop.
- **The kind's own tool, held in the hand:** a driver (panel), a ladle (stove), a slate (stock) or a scanner (care). Console work has no tool.
  The tool is drawn in the hand along the forearm and never floats.
- **One thing at the post changes in step with the loop:**
  - console: a bracket closes on a contact on the screen at the tap.
  - panel: the cover stands open and the board's lamp blinks amber while they work, then shows green at the step back.
  - stove: the lid lifts and the steam thickens.
  - stock: a tick appears on the slate.
  - care: the monitor's trace answers the scan.
- **Facing.** At work a person is side-on to their work and faces it, standing as well as seated, so the hands and the tool show. This
  replaces "the wall at work" from #978 for people at work, standing or seated. Rule 4 gets a line pointing to rule 18.
- **Reduced motion.** The tool stays in the hand and the post shows its state, but nothing loops. The pose holds the kind's first key and the
  prop holds that key's state.
- **Rule 18** is added to `look.md` as approved, with a target picture (`docs/bible/work-target.png`, a still from the build), and rule 4
  gets its pointer.

The medic (the owner, 2026-12-08): at their post, the medbay's desk seat, the medic works the desk as console work, seated. Care, with the
scanner, is for whoever gives first aid at the cot (`at: 'aid'`), which is how the game already places them while someone is hurt.
Today `posture()` seats work only on the bridge and in the gunnery, so the medic stands at the desk seat. The medbay joins them as a room where
work at a seat is seated (`work-sit`, facing `SEAT_FACE.medbay`).

## Non-goals

- **Work that follows the game's state** (the owner chose option A, 2026-12-08). For example, the gunner does not track harder in a fight, and
  the cook's pot does not follow mealtimes. Each kind's loop is the same every day.
- New jobs, posts or port workers. Only those who already work get a kind.
- People not at work (walking, at the table, on the couches, asleep) are unchanged.
- The people standing at the port's boards, the bar's keeper and the clinic nurse stand facing you (`stand`), not at work. They are unchanged.
- The owner's game (parked): nothing forks on `hired()`.

## Anti-goals (a failure even if it works)

- **Marionettes again.** The loops share no keys with each other, and nobody works in step with anyone else.
- **Floating props.** The tool is in the hand. The changing part of the post sits on the post's own fitting (the console's screen, the
  engine's panel, the galley's hob, the cot's monitor), not in the air beside it.
- **Drawing the eye.** The props are small and slow, like rule 13's small things: no light changes more than twice a second, and nothing is
  brighter than the people (rule 10).
- **A frame cost.** The figure cache still sees few poses: the job's keys go through the same rounding, and the tool is part of the cached
  figure. The draw budget test holds.
- **Motion under reduced motion.**

## Constraints

- **The work table** is one constant in `js/figures.js`, `WORK` (my name): for each kind, its keys (the same shape as `MOTION_KEYS`, seated or
  standing), their beats, its tool, and which key the prop changes on.
  - The motion layer takes the kind from the pose (`pose.work`) and runs that kind's keys in place of `work` or `work-sit`'s.
  - A pure `workBeat(kind, now, seed)` (my name) gives the key the loop is in, from the same clock and seed as the motion layer, so the prop
    and the pose agree. Under reduced motion it gives the first key.
- **Which kind:**
  - On the ship, a role-to-kind table: `posture()` adds `work` to the pose wherever it picks `work` or `work-sit`.
  - In the ports, each working `folk` entry gains a `work` field in `js/portview.js`'s layouts, and the port view passes it into the pose.
    Job names are not parsed.
- **The facing toward the work:**
  - Seated, it is the chair's (`SEAT_FACE`), as today.
  - Standing on the ship, it is toward the room's work fitting. Each room that has standing work names where its fitting is, as rooms already
    name their seats.
  - In the ports, it is the folk entry's `face`. The entries that work standing get a face and `view: 'side'`.
- **The changing part of the post** is drawn by the post's own drawing, from the worker's beat:
  - in `js/rooms.js` for the ship's rooms;
  - in the port's room drawing for the ports.
  It sits on the fitting the room already draws (screen, panel, hob, cot monitor). Where a room has no such fitting at the worker's place, the
  room gains one, small. The beat reaches the drawing as a parameter. Nothing new is kept on `G`.
- **Purity.** New logic takes what it reads as parameters and returns a value (`workBeat`, the kind tables). It runs under
  `tests/nodecontext.js`.
- **Shared drawing.** The tool and the keys are in `js/figures.js`, used by the burn view, the dock and the ports.

## Testing

Tests are written first. A test asserts a tuned number through its constant (`WORK.panel.beats`), not a literal.

- **Node** (`tests/work.test.js`, my name):
  - every ship role that `posture()` puts at work has a kind;
  - every port folk entry in `work` or `work-sit` has a `work` field naming a kind;
  - each kind's keys differ from the others' and from today's generic `work`;
  - two seeds give different poses at the same moment;
  - `workBeat` steps through the keys in order with the beats;
  - under reduced motion the pose and the beat hold still.
- **Browser:**
  - in the burn view, a worker at the engine's panel is drawn side-on, facing the panel, with the driver (checked through the drawing
    calls, as the earlier graphics tests do);
  - the panel's lamp state follows the worker's beat;
  - the cook at the stove holds the ladle, and the lid is up on the lid key;
  - a port worker at Lagos's food bay is side-on with the ladle;
  - under reduced motion two frames a second apart are the same;
  - `tests/drawbudget.test.js` still holds.
- **Planted bug** (`tools/mutants.json`): the motion layer ignores `pose.work`, so everyone falls back to the generic loop.
- `tests/motion.test.js` and `tests/moves.test.js` keep passing. Any of their assertions on standing workers facing the wall are updated to
  rule 18's side-on, naming #1451.

## Approaches considered

1. **Job loops plus a moving prop** (chosen by the owner, 2026-12-08). Each kind has its own keys, a tool in hand, and one thing at the post
   that changes with the loop. It stops the marionette look with one small addition to each post's drawing.
2. **Tools only.** Today's motion stays and a tool is added to the hand. This is cheapest, but people still pat the air, so it misses the point.
3. **The hand drives the prop.** Each prop follows the hand's exact position. It looks best, but costs the most code, and the figure cache would
   have to keep many more poses.

## Left to the builder

- The keys' exact angles and beats, starting from the mockup's. They must keep the mockup's look, which the owner approved.
- The tools' and the props' exact shapes and colours, within rules 5, 6 and 10.
- Where each room's work fitting sits, and the worker's place in front of it.
- How the beat is passed from the people pass to the room's drawing, as long as it is a parameter and the room is drawn as now.
