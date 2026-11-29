# Keeping up the system: the part hunt and the field repair

Date: 2026-11-29. Status: approved by the owner, 2026-11-29. Closes the idea in #928, the owner's player report: "Maintaining the post a person is accountable for seems like an interesting system and source of scenes and missions".

## Intent

Keeping up the system the player answers for becomes work with stakes: a mission that sends the ship somewhere, and a repair that is the player's own when it breaks. This follows the depth-over-width rule (the owner, 2026-11-28): no new system, only new ways for the parts, the routing, the captain's regard and the fights to feed each other.

The owner chose two pieces (2026-11-29):

1. **The part hunt.** A lead on a better used part at another port, a run there, and a job to get it.
2. **The field repair.** When the player's own system breaks on a burn, the fix is theirs.

They are wanted for the hired hand and the owner. This piece builds the hand's; the owner's comes with the owner game (Non-goals).

## What exists today

- **Systems and parts** (`js/wear.js`, `js/parts.js`).
  - Each system wears, and its condition scales what it does.
  - Each system has one fitted part: yard, used or printed.
  - A used part (`PART_QUIRKS`) has a history line (`from`) and a quirk, a plus and a minus.
  - `PART_POST` names the post that answers for a system. The fire control is the gunner's; the rest are the engineer's.
- **The yard's parts scene** (`partsEvent`).
  - On landing at a port with an outfitter in chapter one, the worst system under `REPAIR_BELOW` is offered: a yard part, a used one if the port has one that day (`usedPartAt`), and a printed one.
  - The captain picks by her card, and the hand may argue for another.
  - `h.partsArgued` remembers the argued part, and the captain's regard moves when it holds or breaks.
- **Away jobs** (`js/awayjobs.js`).
  - Work at another port is offered on the Missions page, with an `until` day.
  - The hand puts it to the captain (`pitchScene`), and an agreed run is routed there (`bookRun`).
  - At the port it plays as a staged job (`jobStage`, `js/jobs.js`), with checks on a post, danger, and outcomes (`pay`, `rep`, `xp`, `hurt`, `cost`, `opinion`, `next`).
- **Breakdowns** (`breakdownEvent`, `js/wear.js`).
  - A system that has gone bad plays a scene on a burn.
  - Its careful fix is `role: 'engineer'` for every system, the fire control included, and a flat +30 with a day's delay. A rig (a roll) and nursing it along are the other choices.
- **The owner game is parked** (`ROADMAP.md`, CLAUDE.md). New code is written for the hand.

## Goals

1. **A lead comes when the hand's own system is down.** The trigger:
   - the ship lands in chapter one at a port with an outfitter;
   - the hand's own post's system (`partPost(sys) === h.post`) is under `REPAIR_BELOW`, whether or not it is the worst system aboard (the owner, 2026-11-29);
   - this port has no used part for it today (`usedPartAt` is null);
   - no lead for that system is already in the hand's away jobs, and the hand's away jobs are fewer than `AWAY_MAX`.

   Then, by a chance `PART_HUNT.CHANCE`, the yard's clerk names a breaker at another port with a used part for it.
2. **The lead is an away job.** "Take the name" adds it to the Missions page as an away job of a new kind, `part`. It carries the system, the port, the used part (its quirk and its history), its price and an `until` day.
3. **The run is put to the captain** with the existing pitch, and booked with `bookRun`.
4. **At the port, a staged job gets the part**, in the shape of the other away jobs.
   - **Inspect it** (a check on the system's post). A win shows its history true. A loss changes only the words and the price: the breaker sees you are keen, so the price at stage 2 starts at the full used price, not the discount.
   - **Haggle** (a word). A win buys it at the price. A loss buys it at the full used price. Either way the part is fitted.
   - **Pull it yourself** (the post's hands). A win buys it at a deeper discount and fits it. A loss means you are `hurt`, nothing is fitted, and nothing is paid.
   - **Walk away.** Nothing.
   - **No sale.** If the system is by then at or above what the used part would restore (`PART_SOURCES.used.restore`), the job ends as a no-sale, a line, with nothing fitted or paid.

   A fit uses `fitPart` (source `used`, with its quirk), takes the price from the ship's money (`moveMoney`, as the yard does) and marks the part as the hand's (`h.partsArgued = { sys, day }`). So the captain's regard moves when it holds or breaks, as at the yard. (These outcomes are the builder check's calls, 2026-11-29.)
5. **The field repair is the post's.** When the hand's own post's system breaks on a burn:
   - The careful fix's role is `partPost(part)`, not `'engineer'`, so a gunner's fire control calls the gunner.
   - The careful fix becomes a check on that post. A win is the +30 as today. A loss is a smaller gain and the day.
   - Breakdowns of other systems are unchanged. (This is a call made in the builder check, 2026-11-29.)

## Non-goals

- **The owner and the co-op.** No owner or co-op version now (the owner, 2026-11-29). The yard's parts scene, the pitch and the captain's pick are chapter one's. The owner and the co-op get the part hunt when the owner game returns, through `role()` as a gate at the edge, and not through a `hired()` fork.
- **Spares in the field repair.** Spares come only from salvage in chapter two, so a chapter-one hand could never see the choice.
- **Other sources of leads.** No leads from the bar, from contacts or from wrecks.
- **No new page, tracker or board.**
- **No change to the existing systems.** Wear rates, yard prices, the captain's pick and the yard's parts scene stay as they are.

## Anti-goals

- **A chore.** Leads are rare and only for the hand's own post's system.
- **A trap.** Ignoring every lead leaves the chapter as it is today.
- **A second away-job system.** The part hunt uses the pitch, the booking, the Missions row and the job stages as they are.

## Approaches

1. **A part hunt as a new kind of away job (chosen, the owner, 2026-11-29).** The lead is pitched and booked like any away job and plays as a staged job at the port. It is mostly new content on existing machinery.
2. **A separate leads tracker.** It would have its own Missions entry, deadline and ask. It is a second system beside away jobs, against the depth-over-width rule.
3. **A wreck to strip.** In chapter one the captain doesn't fly to sites, so the hand mostly couldn't play it.

The field repair had one sensible way: change the existing `breakdownEvent`.

## The design

### The lead (`js/parts.js`)

- A pure function decides whether a lead is due.
  - Its signature: `partLeadDue(st, h, planet, day) -> sys | null`. It applies the trigger in Goal 1, with its chance drawn from a hash of the port and the day (as `usedPartAt` does).
  - Its companion: `partLead(st, sys, day) -> entry`. It builds the away entry:
    - `tpl: 'part'`;
    - `ctx` (`dest`, `system`, the part's name, its history `from`, its quirk in words);
    - `sid`, `planet`, `days`, and `until` as `awayOffer` computes it;
    - `sys`, the `quirk`, and `price: Math.round(partPrice(cond, 'used') * PART_HUNT.DISCOUNT)`.

    The used part comes from `PART_QUIRKS` for the system. The port is one in reach with an outfitter, chosen as `awayOffer` chooses ports and seeded the same way.
- On landing, when a lead is due, the yard's clerk plays a short scene of the port's business, offered as the repair scene is (`offerScene('business', ...)`, `js/repairs.js`). It has two choices:
  - **"Take the name"**, which pushes the entry onto `h.away`;
  - **"Leave it"**.

  Its words are new lines in `scene:parts`.

### The far end (`js/awayjobs.js`, `js/jobs.js`)

- The new `AWAY` entry is `part`, with the stages in Goal 4, written in the voice (`docs/bible/voice.md`) and checked against `docs/bible/ship.md` and `technology.md`.
- `startAway` passes the entry's `sys`, `quirk` and `price` through `ctx`.
- A new job outcome, `fitPart: true` (or `fitPart: 'full'` for the full used price), is read by `applyJob`:
  - it fits the entry's part;
  - it takes the price from the ship's money;
  - it sets `h.partsArgued`.

  It plays as a no-sale (Goal 4) when the system is already at or above the used part's restore.
- The pitch and booking are as for any away job.

### The field repair (`js/wear.js`, `breakdownEvent`)

- The careful fix's role is `partPost(part)`.
- When the hand's post is `partPost(part)`, the careful fix is a check (`handCheck('hands', skillLevel(h.post), 'post')`). It gives +30 on a win and `PART_HUNT.FIX_LOSE` on a loss, with the day's delay either way. Its loss line is new in `scene:trouble`.
- Otherwise the scene is unchanged.

## How we know it worked

- **Tests:**
  - A lead is due only for the hand's own post's system under `REPAIR_BELOW`, when the port has no used part for it, and is not due twice. These are Node tests of `partLeadDue`.
  - Taking it adds one `part` away entry, and the pitch and booking work as for other away jobs.
  - Each far-end outcome fits or does not, and pays or does not, as Goal 4 says, including the no-sale.
  - A fire-control breakdown's careful fix is the gunner's and is a check. An engine breakdown is unchanged.
- **A journey**, through the interface only:
  - at a landing, take the lead;
  - on the Missions page, put it to the captain;
  - at the port, play the job;
  - see the Weapons console's fire control rise.
- **The soak:** the pacing check (`tests/distribution/pacing.test.js`) still passes. A soak report says how often a lead is offered, taken and played over a chapter. It is a report, not a threshold, until the owner has seen it.
- **A planted bug:** the far end's win does not fit the part.
- **Lines and actions:** every new line is read (`tests/scenelines.test.js`), and every new action is pressed (`tests/actions.test.js`).

## Constraints

- Classic scripts in one global scope. New logic takes the state it reads and returns a value, testable in plain Node.
- The owner game stays parked: no `hired()` fork for it.
- No emojis. Desktop only.
- A save from before this change loads, with no `part` entries.

## Left to the builder

- These named constants:
  - `PART_HUNT.CHANCE`, the chance a due lead is offered, tuned so leads are rare;
  - `PART_HUNT.DISCOUNT`, and the deeper discount for pulling it yourself;
  - `PART_HUNT.FIX_LOSE`.
- The exact words, in the voice.
