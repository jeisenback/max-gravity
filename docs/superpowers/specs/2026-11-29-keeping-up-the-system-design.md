# Keeping up the system: the part hunt and the field repair

Date: 2026-11-29. Status: draft, for the owner's approval. Closes the idea in #928 (the owner's player report: "Maintaining the post a person is accountable for seems like an interesting system and source of scenes and missions").

## Intent

Keeping up the system the player answers for becomes work with stakes: a mission that sends the ship somewhere, and a repair that is the player's own when it breaks. This follows the depth-over-width rule (the owner, 2026-11-28): no new system, only new ways for the parts, the routing, the captain's regard and the fights to feed each other.

The owner chose two pieces (2026-11-29):

1. **The part hunt.** A lead on a better used part at another port, a run there, and a job to get it.
2. **The field repair.** When the player's own system breaks on a burn, the fix is theirs.

They are wanted for the hired hand and for the owner.

## What exists today

- **Systems and parts** (`js/wear.js`, `js/parts.js`):
  - Each system wears. Its condition scales what it does.
  - Each system has one fitted part: yard, used or printed. A used part (`PART_QUIRKS`) has a history line (`from`) and a quirk, a plus and a minus.
  - `PART_POST` names the post that answers for a system. The fire control is the gunner's, and the rest are the engineer's.
- **The yard's parts scene** (`partsEvent`):
  - On landing at a port with an outfitter, the worst system under `REPAIR_BELOW` is offered: a yard part, a used one if the port has one that day (`usedPartAt`), and a printed one.
  - The captain picks by her card. The hand may argue for another part.
  - `h.partsArgued` remembers the argued part, and the captain's regard moves when it holds or breaks.
- **Away jobs** (`js/awayjobs.js`):
  - Work at another port is offered on the Missions page, with an `until` day.
  - The hand puts it to the captain (`pitchScene`, odds by her character and trust). Agreed, the run is routed there (`bookRun`).
  - At the port it plays as a staged job (`jobStage`, `js/jobs.js`): checks on a post, danger, and outcomes (`pay`, `rep`, `xp`, `hurt`, `cost`, `opinion`, `next`).
- **Breakdowns** (`breakdownEvent`, `js/wear.js`):
  - A system that has gone bad plays a scene on a burn. Its careful fix is `role: 'engineer'` for every system, the fire control included.
  - It also offers a rig (a roll) and nursing it along.
- **Spares** (`st.spares`, `spareFit`, `js/parts.js`): parts cut from wrecks, fitted or sold at an outfitter.
- **The owner game is parked** (`ROADMAP.md`, CLAUDE.md). New code is written for the hand, and what only an owner does is a gate at its edge, put to `role()` (`js/role.js`). The co-op (chapter two, the full build) is the role in which the player holds the bridge: `role().captain === 'you'`.

## Goals

1. **A lead comes from the yard.** When the yard's offer for the hand's own post's system is poor, the yard has a lead on a better used part at another port in reach. Poor means the yard has no used part, or the captain picks the printed one.
2. **The lead is an away job.** "Take the name" adds it to the Missions page as an away job of a new kind, `part`. It carries the system, the port, the used part (its quirk and its history), its price and an `until` day.
3. **The run is put to the captain** with the existing pitch, and booked with `bookRun`.
4. **At the port, a staged job gets the part**, in the shape of the other away jobs:
   - inspect it (a check on the system's post);
   - then haggle (a word) or pull it yourself (the post's hands, with a risk of hurt).

   A win fits the part (`fitPart`, source `used`, with its quirk) and pays the breaker's price from the ship's fund. It marks the part as the hand's (`h.partsArgued = { sys, day }`), so the captain's regard moves when it holds or breaks, as at the yard. A loss means the part is gone, or bought at a worse price.
5. **The field repair is the post's.** When the hand's own post's system breaks on a burn, the careful fix is the hand's post's (`partPost(part)`), not the engineer's. If the ship carries a spare for that system, fitting it is a choice.
6. **The player who holds the bridge skips the pitch.** When `role().captain === 'you'`, the run is not put to a captain. The lead's port is plotted like any destination, and the far end plays the same. That is the co-op in this build, and the owner when the owner game returns.

## Non-goals

- No new page, tracker or board. The lead lives in the hand's away jobs.
- No leads from the bar, from contacts or from wrecks in this piece. The yard is the one source.
- No owner-game build now. The owner gets the part hunt through the `role()` gate when that game returns. Nothing in this piece adds a `hired()` fork for it.
- No change to how systems wear, to the parts' prices at the yard, or to the captain's pick.

## Anti-goals

- **A chore.** If a lead is offered at every landing, it is noise. Leads are rare and only for the hand's own post's system.
- **A trap.** Ignoring every lead must leave the chapter as it is today (the yard still repairs).
- **A second away-job system.** The part hunt must use the pitch, the booking, the Missions row and the job stages as they are.

## Approaches

1. **A part hunt as a new kind of away job (chosen, the owner, 2026-11-29).** The lead comes from the yard, is pitched and booked like any away job, and plays as a staged job at the port. Most of it is new content on existing machinery.
2. **A separate leads tracker.** It would have its own Missions entry, deadline and ask. That is more control, but it builds a second system beside away jobs, against the depth-over-width rule.
3. **A wreck to strip.** The lead would be a wreck at a site. But in chapter one the captain doesn't fly to sites, so the hand mostly couldn't play it.

The field repair had one sensible way: the existing `breakdownEvent`, with the post's role and the spare.

## The design

### The lead (`js/parts.js`, in `partsEvent`)

- A lead is offered only when the system is the hand's own post's (`h.post === partPost(sys)`), and the yard's offer is poor (no used part, or the captain's pick is printed).
- It is not offered when a part lead for that system is already in the hand's away jobs, or when `(h.away || []).length >= AWAY_MAX`.
- The used part comes from `PART_QUIRKS` for the system. The port is one in reach with an outfitter, by the same rule as `awayOffer`'s ports, and the choice is seeded by the port and the day, as `usedPartAt` is.
- The lead is one more choice in the yard scene, "Take the name", alongside the existing ones. It does not replace the repair: the captain's pick is still fitted now. The lead is for a better part on the next run.
- Taking it adds an away entry:
  - `tpl: 'part'`, with `ctx` holding the destination, the system, the part's name and its history line (`from`), and the quirk in words (`usedWords`);
  - `sid`, `planet`, `days`, and `until` as `awayOffer` computes it;
  - `sys`, `quirk` and `price`. The price is `partPrice(cond, 'used')` times a breaker's discount, `PART_HUNT.DISCOUNT`.
- The scene's words are new lines in `scene:parts`.

### The far end (`js/awayjobs.js`)

- The new `AWAY` entry is `part`, with stages written in the voice (`docs/bible/voice.md`) and checked against `docs/bible/ship.md` and `technology.md`:
  - **Stage 1, the breaker's lot:** inspect the part. This is a check on the system's post. A win shows its history true; a loss lets you see it as it is, worse. Then go to stage 2.
  - **Stage 2:** haggle (a word: the price at the discount, or the full used price on a loss), or pull it yourself (the post's hands: the price at a deeper discount, or `hurt` on a loss), or walk away.
- A new job outcome, `fitPart: true`, is read by `applyJob`. It fits the entry's part (`fitPart(st, sys, 'used', quirk, day)`), takes the price from the ship's money (`moveMoney`, as the yard does), and sets `h.partsArgued = { sys, day }`.
- `startAway` passes the entry's `sys`, `quirk` and `price` through `ctx`, so the stages can read them.
- Its pitch and booking are as for any away job. `bookRun` routes the run.

### Who holds the bridge (`js/awayjobs.js`, at the edge)

- When `role().captain === 'you'`, the Missions row has no pitch button. It reads "plot the run there", and the entry counts as booked. Arriving at its port offers "Go to it" as for a booked job.
- This is a gate at the edge, not a fork inside the job: the job's stages and the fit are the same.

### The field repair (`js/wear.js`, `breakdownEvent`)

- The careful fix's role is `partPost(part)`, not `'engineer'`. For the fire control it is the gunner, so a gunner hand's own system calls the hand.
- When `st.spares` holds a spare for the system, a choice fits it (`spareFit`). Its words are a new line in `scene:trouble`.
- The rig and the nursing choices are unchanged.

## How we know it worked

- **Tests**:
  - a lead is offered at the yard only for the hand's own post's system, and only when the offer is poor;
  - taking it adds one `part` away entry with its part;
  - pitching and booking work as for other away jobs;
  - the far end's win fits the used part with its quirk and history, takes the price and marks it argued;
  - a loss does neither;
  - the co-op's row has no pitch;
  - a fire-control breakdown's careful fix is the gunner's;
  - a spare is offered when one is carried.
- **A journey:** at the yard, take the lead; on the Missions page, put it to the captain; at the port, play the job; the Weapons console's fire control rises. Through the interface only.
- **The soak:** the pacing check (`tests/distribution/pacing.test.js`) still passes, and a soak run reports how often a lead is offered and taken over a chapter. This is a report, not a threshold, until the owner has seen it.
- **A planted bug:** the far end's win does not fit the part.
- **Every new line is read** (`tests/scenelines.test.js`), and every new action is pressed (`tests/actions.test.js`).

## Constraints

- Classic scripts in one global scope. New logic takes the state it reads and returns a value, testable in plain Node, as CLAUDE.md asks.
- The owner game stays parked. The bridge gate asks `role()`, and no `hired()` fork goes into the job.
- No emojis. The game is desktop only.
- A save from before this change loads, with no `part` entries.

## Left to the builder

- `PART_HUNT.DISCOUNT` and the deeper discount for pulling it yourself, as named constants.
- The exact words, in the voice.
- The chance a poor yard offer carries a lead, if not every time. It is a named constant, tuned so leads are rare (see Anti-goals).
