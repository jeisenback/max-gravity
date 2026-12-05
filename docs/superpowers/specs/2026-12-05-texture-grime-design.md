# Texture and grime (#1447, graphics 4 of 8)

## Intent

Part of the graphics overhaul. Every room's walls and floor are drawn by one shell, `roomShell` in `js/rooms.js`: evenly spaced seams, no
rivets, no grime. So every room in the burn view and in the ports has the same bare walls. #1447 asks for panel seams, rivets, scuffs, stains
and peeling paint, drawn by code so each room differs, and plausible (`look.md` rule 9: wear is plausible, not decorative). As for the earlier
graphics projects, this starts with a rule for `docs/bible/look.md`, approved by the owner over a throwaway mockup, and is then built to that rule.

## What is there today

- `roomShell(ctx, bay)` draws a bay's back wall, side walls, ceiling sliver and floor strip in perspective. It is used by:
  - the burn view, drawn once per bay into `cachedShell`'s images (`js/shiplife.js`);
  - the ports, once per room into its still picture (`portRoomImage`), or directly where there is no canvas (Node).
- Wear today is placed by hand:
  - in the burn view, on the props (scuffs where boots go, worn paint, tape, the damage patches);
  - in the ports, a few `portScuff`, `portStain` and `portPatch` per room.
- The light map (#1445) is drawn over all of it.

## Goals

- **Every room's shell carries wear drawn from a seed.** The seed is the bay's position (and the place, for ports), so two rooms differ but a
  room looks the same every visit and every frame. The wear:
  - **Panels.** The back wall is split into panels of uneven widths along the hull's existing turn seams. Some have a horizontal seam, and the
    panels' shade differs a little, like replacements.
  - **Rivets.** Small dots in a row along each seam, at a steady pitch.
  - **Grime.** A dark band low on every wall that fades upward, darker in the back corners and along the floor's edge against the walls.
  - **Scuffs.** Worn, lighter streaks in the floor's walking lane (its middle, along the room) and on the back wall at boot height.
  - **Stains.** One or two runs down the back wall from the cable run along its top, fading as they fall.
  - **Peeling paint.** A few small patches at panel edges and seams, where the paint has lifted to the bare metal under it.
- **A wear level for each place, from 0 to 1,** scales how much of the grime, scuffs, stains and peeling is drawn. The panels and rivets are always
  there. Proposed levels (my call; the mockup is where the owner corrects them):
  - Eros Old Town 1 (a dying town);
  - the ship 0.6 (a working hauler);
  - Ceres Station 0.6 (a co-op station);
  - Lagos Ring 0.3 (the cleanest).
- A new rule 14 in `look.md`, with a target picture, approved by the owner over the mockup.

## Non-goals

- Wear placed per room by hand. The existing hand-placed wear on props and in the ports stays as it is.
- Damage. The ship's damage marks and patches (#1123, `PATCH_AT`) are their own system.
- Texture on the props themselves.
- Motion: nothing here moves.

## Anti-goals (a failure even if it works)

- **Decorative noise.** Marks scattered evenly at random read as a pattern, not as use. Every mark sits where real wear goes: low, in corners,
  where feet go, under the cable run, at seams.
- **Busier walls than props.** Rule 10 has walls dark, props in the middle and people brightest, so the texture stays low in contrast. A wall
  must still read as darker and quieter than what stands in front of it.
- **A frame cost.** The shell is drawn into cached images, and it stays there.
- **Text under 12 px.** There is no text in this.

## Constraints

- All of it is drawn in `roomShell`, from a small deterministic random in `rooms.js` seeded with `util.js`'s `hash()`, so a cached bay and a bay
  drawn directly match. (`shipRand` keeps state on `G.transit`, and `official.js`'s `seededRandom` loads after `rooms.js` and is not loaded by
  the Node tests, so neither will do. My call.)
- `roomShell(ctx, bay, wear = 0.6, seed = 0)`. The bay's box is mixed into the seed. `cachedShell` passes the ship's level and seed 0. The
  ports pass the place's level and a seed from the place's name, because port rooms sit at the same boxes in all three ports (the lift at x0 0,
  the market at x0 120). The levels are a constant table by place, `ROOM_WEAR`, with no new field on `G`.
- **Cache keys.** `cachedShell` keys on the box, which is enough for the ship. `portRoomImage` keys on the room's id, the scale and the shut
  bays, with no place, so one port's market picture can be served at another (#1455). The wear makes that visible, so the place goes into the
  key here, and this closes #1455. (My call: the fix is one key and is needed for this to be right.)
- No golden copy photographs the shell (`tests/fixtures` holds pages and pins). Three tests read near it:
  - `livingship.test.js` records `roomShell`'s faces;
  - `lightview.test.js` needs a person's torso at least 8 luma brighter than the back wall behind it at floor - 52 to floor - 40, so the wear
    there must stay dark and low in contrast;
  - `portview.test.js` counts the ports' still pictures.

## Approaches

1. **Texture in the shell, seeded by the room (chosen by the owner).** One function draws every room's wear, from the room's position, each mark
   placed where real wear goes. It covers every room in both views, it is cached so it costs nothing a frame, and it needs no per-room data.
2. **The same, plus a short list of marks placed per room.** More exact (a stain under the stove), but it means data for 11 burn rooms and 25
   port kinds, and the props already carry the placed wear.

## The mockup and the rule

As for #1445 and #1446: a throwaway script draws the game with the new shell. It shows burn view rooms and one room in each port, at each place's
level. The owner corrects the look and the levels, and the approved still goes in `docs/bible/` as `wear-target.png`, named by rule 14. The
order is the design, then the mockup and the rule, then the plan, then the build test first.

## Tests

- **Node:**
  - `roomShell` draws the same calls twice for the same bay and level.
  - Two bays at different positions draw differently.
  - Level 0 draws no grime, scuffs, stains or peeling, but still draws the panels and rivets.
  - A higher level draws more marks than a lower one.
  - Every mark lies inside its bay's faces (the back wall, side walls or floor strip).
- **Browser:** the burn view's frame budget holds (it is cached, so no change is expected), and the ports' still pictures are made once per
  scale, as now.
- **Node:** a port room at the same box in two ports draws differently.
- **Browser:** a port's room picture is not served at another port (#1455).
- **Planted bug:** the seed ignores the bay's position, so every room looks the same.

## Left to the builder

The exact sizes, colours, alphas and counts, within "low contrast" and the levels above; the random source; how marks are kept inside the
faces.
