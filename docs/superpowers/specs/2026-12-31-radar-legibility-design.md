# The radar fight, readable

The radar fight's page (`js/radarui.js`) redrawn so a player can read what is happening and what they can do about it. It is also where the
gunner gets a way to urge the captain to run. The fight's rules (`js/radar.js`) do not change, apart from that one suggestion. Parent design:
`docs/superpowers/specs/2026-11-16-radar-ship-fight-design.md`.

## Why

The owner played the fight and found it hard to read (2026-12-10): "visual isn't parsable, actions on view and actions user can take are hard
to understand". What the page shows today:

- **The radar has no key.** Its rings carry no ranges, and nothing names the two lines from our nose (the gun's bearing), the blue wedge
  (the point defence's cover), the blue dots (the ends of that arc, to drag), or the small squares round her contact (her parts, to click).
- **The status is one line of run-together text:** cycle, state, her range, inbound, order, hulls and heat.
- **The gunner's console is a grid of settings**: an aim row per contact (hull, weapons, drive, lock, launcher), fire control (gun or point
  defence), the gun (fire when she bears or hold fire) and the torpedo. Each choice shows which option is on, but nothing says what each
  option does, what it costs or when it is worth it. "Fire when she bears" reads like a timing rule; it is the gun's on switch, and every
  shot costs heat.
- **Breakage:** the readout under the console runs together ("Solution 0 to 2%Spread 3.3 km") and the dialog's "The scene continues.
  Scroll to read the rest." overlaps it.

What matters in the fight is also not what the page puts first. The best play the fight tool found (`tools/answer.js answerRadar`) is about
timing: the point defence just before her torpedo arrives, the gun the rest of the time, a torpedo when it counts. The aim at a part matters
only close in (a part shot past 12 km does 40% damage or less, `FIGHT.AIM_MULT`). The page leads with the part buttons.

## What the gunner decides (the owner, 2026-12-10)

A good gunner decides, moment to moment, **whether to shoot her, shoot down what's coming, or urge the captain to run.** Targeting a part
from far away is possible, but it cannot be the whole decision. Urging the captain is a suggestion she may refuse, as the parent design has
it (Calls and suggestions): the hand suggests, the captain decides.

## Goals

- The gunner's console leads with those three decisions. Each says, where it is chosen, whether it is worth doing now and what it costs.
- The radar labels the marks that bear on those decisions, so it reads without a legend.
- A plain sentence above the radar says what is happening and what comes next.
- The gunner can urge the captain to break off, once a cycle. The odds are shown on the button, and the captain answers in the timeline.
- The breakage is gone: nothing overlaps or runs together.

## Non-goals

- **No retuning.** The rules, `RADAR`'s numbers and the targets in `tests/distribution/radarfights.test.js` stay as they are. The
  policies in `tools/radarfights.js` do not suggest. The pilot's open design question (#1347) stays open and separate.
- **The pilot's post is not redrawn in this round.** It keeps its console. It gets the same treatment later, once the gunner's has been
  played. The narrow build's hand is a gunner (`scopeOff('posts')`, `js/hired.js`).
- **No other suggestions.** Only "break off", only from the gunner. The engineer's and comms posts, calls between posts and "Needs you"
  stay with #1371.
- **No new controls on the radar itself.** Clicking her parts and dragging the point defence's arc keep working as today; nothing new is
  made clickable there.

## Anti-goals

- **A commander game.** The urge is a suggestion with odds, and a refusal is ordinary. If the gunner could make the captain run at will,
  the design has failed (parent design, Non-goals).
- **Hiding the fight's numbers.** The hit chance, heat and impact times stay on the page. They move next to the choice they bear on.
- **A wall of explanation.** Each label is a few words. If the page needs a paragraph to be understood, the layout is wrong.

## Approaches

Three were considered (2026-12-10):

1. **The console only.** The three choices replace the rows of settings, and the narrow fixes from mockup A go in (ranges on the rings,
   labelled status, the breakage). Smallest; the radar still does not explain itself.
2. **The console, and a page that says what is happening.** Everything in 1, plus the plain sentence at the top and the radar labelling
   its own marks. Fixes all three of the owner's complaints: the picture, what is happening, and what the player can do.
3. **Acting on the radar.** Click her to shoot, a torpedo to shoot it down, a button for the captain. Most direct, but a new player
   cannot tell what is clickable, which is the problem being fixed.

**The owner chose 2.** The mockups are at https://claude.ai/artifact/T9x6nWeiZXnpX4Nb8dG92S (A, B and C there are page layouts; the
approaches here are how to build).

## The design

### The page, top to bottom

```
Battle Stations
She's 160 km out and closing. Nothing is coming at us. The gun bears on her in about 2 cycles.
Paused. Captain's order: hold at 20 km.
[Play] [1x 2x 16x] [Auto zoom 50 150 400 km]
+--------------------------- radar ---------------------------+
|  rings labelled 50 / 100 / 150 / 200 km                      |
|  her contact: "Rusted Widow, 160 km"                         |
|  the gun's two lines: "gun bears"                            |
|  the point defence's wedge: "point defence"                  |
|  her torpedo: "torpedo, impact in 2-3 cycles"                |
+--------------------------------------------------------------+
Ours 100%   Hers 53%   Heat 2 of 5
YOUR POST: GUNNER
( ) Shoot her                  0-2% to hit at 160 km, +1 heat a shot
( ) Shoot down what's coming   nothing inbound
(*) Hold fire                  the gun cools
[ Urge the captain to run ]    about 40% she will
    Shooting at: her hull   (close in, a part: what it stops)
    [ Fire a torpedo (2 left) ]  best inside 60 km
--- timeline (as today) ---
```

### The sentence at the top

One or two short sentences, rebuilt as the fight runs, from what the page already computes (`radarSitHtml`, `radarProject`):

- her range and whether she is closing or opening;
- what is inbound: none, or how many, and the first impact in cycles;
- when the gun next bears on her, or that it bears now;
- on a second line, smaller: running or paused (and why it paused), and the captain's order.

It replaces the run-together status line. The words go in the fight's word file with the rest (`js/hiredscenes.js`, `radar.*`), written to
`docs/bible/voice.md`: what someone on the bridge could see, stated flatly.

### The radar

Today's drawing, with labels on the marks that bear on the three decisions. Each label is drawn where there is room. The hover labels stay
as they are.

- Each ring carries its range.
- Her contact keeps its name and range. A second contact keeps the label it shows on hover today.
- The gun's two lines are labelled once: gun bears.
- The point defence's wedge is labelled once: point defence.
- Her torpedoes: the nearest is labelled with its impact (as today); the others on hover.
- The aimed part keeps its ring.
- The "400 km to the edge" note goes; the rings carry the ranges.

### The gunner's console

**One choice of three for the gun and the point defence:**

- **Shoot her:** the gun on and firing (`fc: 'gun'`, `fire: true`). Beside it: the chance to hit now (the solution the page already shows)
  and the heat a shot adds. When the gun does not bear: when it next will.
- **Shoot down what's coming:** the point defence on, the gun stowed (`fc: 'pdc'`). Beside it: what is inbound and when, or "nothing
  inbound".
- **Hold fire:** the gun on, not firing (`fc: 'gun'`, `fire: false`). Beside it: the heat, and that it cools.

The owner named three decisions, and the third is urging the captain. Hold fire is a third weapon state, kept because heat makes it
matter. It sits with the two weapon states, not as a separate switch.

**Urge the captain to run:** a button, under the three. Its label carries the odds ("about 40% she will"). Pressed, it is put to the
captain at the end of the cycle and answered in the timeline. It can be pressed once a cycle; after that it reads as asked until the next
cycle. It is hidden on the hand's own bridge (`role().captain === 'you'`), where the hand gives orders already (`radarCallHtml`).

**Shooting at:** the aim, under the three, quieter. It reads "her hull" unless changed. With two contacts it names the ship and offers
the other as a choice, as today's console has a row per contact (builder's call; "Shoot her" means the ship aimed at). Each of her other parts is offered once she is
close enough for it to count, each with what it stops (weapons: her guns; drive: her chasing and coming alongside; lock: her boarding;
launcher: her torpedoes). Clicking a part mark on the radar sets the aim, as today.

**Torpedo:** as today, with "best inside 60 km" beside it (the range the crew launch at, `RADAR.JINK`).

The readout row (solution, spread, heat) goes. Its numbers move beside the choices they bear on.

### Urging the captain: the rule

The parent design's suggestion, for the one order: break off.

- **The odds** follow the deck fight's suggestion (`planSuggestOdds`, `js/deckplan.js`), which already reads the parent design's four
  inputs: `RADAR.SUGGEST[0]` at gunner level 0 to `RADAR.SUGGEST[1]` at level 5, plus the captain's opinion of the hand, plus a share when
  the board supports the call (our hull below hers), less one for a bold captain. Held between 5% and 95%, as there. (Builder's call: the
  run suggestion at a port, `js/suggest.js`, shuts for a captain who does not yet listen; the fight's suggestions do not, and this one
  follows the fight's.)
- **The roll** is made once, at the end of the cycle it was asked in, from the random the page already passes the rules. It draws only
  when the gunner urges, so the seeded pins and the fight tool's runs are unchanged.
- **Taken:** break off becomes the captain's standing order for the rest of the fight, in place of the order `radarCaptain` would pick.
  An imminent torpedo still sends her to evade for that cycle, as it does under any order, and she goes back to breaking off after.
  (Builder's call: running on with a weak point defence through a salvo would be a worse captain than today's.) The fight then ends as a
  break-off does today.
- **Refused:** the order stands. The hand may ask again next cycle.
- Both answers go in the timeline, in one pair of lines in the fight's word file (the narrow build has one captain; per-captain lines can
  come with the other captains, #1156).
- **Pauses:** a taken urge changes the order to break off, which pauses the fight once by today's rule (`radarPauses`, under
  `PAUSE_GAP`). A refusal does not pause: the answer is in the timeline, and the button reads that she said no until the next cycle.
  (Builder's call, for the owner's ruling against nagging pauses, 2026-11-20.)
- The captain's regard for the hand does not move on a suggestion. Regard moves only where it does today, at the end of the fight
  (parent design).

## Constraints

- **Desktop only** (CLAUDE.md, #937): a window at least 1000px wide. No phone or touch layout.
- **The page keeps its parts as `radarPaint` puts them back in place** (`.radar-sit`, `.radar-post`, `.radar-line`), so a focused button or
  a hover is not lost to a redraw.
- **Markup on the `h` template** (`js/views.js`), as the page is today.
- **State as parameters:** the suggestion's rule takes the fight's state and returns its result, in `js/radar.js`, testable in Node
  (`tests/nodecontext.js`). Any field it keeps on `G` is declared in `js/game.js`.
- **Every new action is pressed by a test** (`tests/actions.test.js`), and the feature adds a planted bug for what it is most about
  (`tools/mutants.json`).
- **The words follow `docs/bible/voice.md`.**

## Left to the builder

- The exact odds formula within the inputs above, and the size of the board and nerve adjustments, stated in `RADAR` with a comment.
- How close "close enough for a part to count" is. The rules suggest inside her gun range (35 km) for her weapons, and inside 12 km for the
  small parts, where they take full damage.
- The sentence's exact words and the captain's answers, in the voice.
- Where each radar label sits, and how labels avoid each other.
- Keyboard keys for the three choices and the urge, if they fit the page's existing keys.
