# Eros Old Town's port view (#1424)

Date: 2026-12-02. Status: approved by the owner, 2026-12-02. The approaches and the camera's control are the owner's choices (2026-12-02).

Part of #1099, which sets the order for port views: Earth, then Ceres, then the others one place at a time. Earth (the Lagos Ring) and Ceres are built. Eros Old Town is next because it is the most visited port without a view: 14 of 112 landings over eight soak chapters, after Ceres (20) and Earth (15).

## Intent

The place is written and approved (`docs/bible/eros-old-town.md`, 2026-11-04). It is the first Belt boomtown, worked out. Half the town is lit and rented from the trust. The other half is closed: dark, cold, and lived in off the books. The view is about those two halves (the owner, 2026-12-02). A hand standing in it should see where the light stops, and should be able to meet the people on both sides of that line.

## Goals

1. **One long corridor, light to dark** (the owner, 2026-12-02). Read left to right:
   - the berth and the lock, with the traders' stalls, the hiring board, the Old Town traders' desk and the trust's office (Marcus Feld);
   - the lit half: the Last Strike, the repair bays, the clinic, the rooms let by the old families, the fence;
   - the air plant, Hob Strand's, as the seam;
   - the closed half: the same corridor with its lights out, its old signs (assayers, dance halls) still up, and a few doors with a heater's glow behind them.
2. **The closed half's people are met in person** (the owner, 2026-12-02), as the Ring's and Ceres's are. Hob Strand stands at the air plant, and one closed-half resident is on the view at their hours. Each has words for the day, and a click opens their word, as with Ngozi or Mei Tan. Their scenes in the story are the ones the arc already has; nothing new is written for them (builder check, my call).
3. **The camera** (#1188). The corridor is wider than the view at a readable size. The player pans along it, and it moves to a scene's people when one opens; under reduced motion it cuts instead of sliding. A port that fits, the Ring and Ceres among them, draws as now.
4. **The port works as the others do.** Its scenes and offers play from the view; its rooms open their pages; its people keep their hours; and a landing at Eros shows the view.

## Non-goals

- **Entering the closed half is not a noticed act.** There is no standing with the trust. The inspectors' rota is pinned on the board in the trust's office, as the bible has it (`ports.md`, Eros Old Town), but nothing on the view checks who crosses the line (#1441). The air at Eros arc (`chapter-1.md`) already carries that tension.
- **No new systems.** The closed half's people use the folk words, offers and scenes the views already have.
- **No outfitter.** Eros's services are trade, missions and refuel (`js/data.js`). The repair bays are a place for scenes and scenery, not a parts counter.
- **No new arcs or story beats.** Odile Marchetti (the Dome Pact's auditor) and the arc's people keep the scenes they have, gathered on the view where those scenes happen.
- **No change to the Ring's or Ceres's views,** other than the camera's no-op where they fit.

## Anti-goals

- **The closed half as a wall.** A dark end with nothing in it would miss what the place is about.
- **The closed half as a game of sneaking.** It is people's homes, not a stealth area.
- **A busier screen.** The offers' cap of four stays, and offers start from people, as at the Ring and Ceres (#1426).

## Constraints

- The process the Ring and Ceres went through (#1424):
  1. a section of `docs/bible/ports.md` for Eros Old Town, written to the same rules as theirs;
  2. a reference cut, `docs/bible/eros-target.png`, drawn with the game's own room and figure drawing in a throwaway mockup and corrected by the owner over mockup rounds;
  3. the view built to that section and cut.
- The view is data in `PORT_LAYOUTS` (`js/portview.js`), with a drawer for each new room. People are `PORT_WORDS` and their offers are `PORT_OFFERS`. Lines are read through the editor's words (`lines:port-folk`, `lines:port-offers`).
- Desktop only, at least 1000 px wide; signs and labels at 12 px or more (#265).
- Words in the voice (`docs/bible/voice.md`), checked against `eros-old-town.md`, `regulars.md` and `powers-people.md`.
- Every new line is read by a test, every new action is pressed by one, and a planted bug is added for what the feature is most about.

## Approaches

**How the view cuts the town.**
1. **One long corridor, light to dark (chosen, the owner, 2026-12-02).** The two halves read as one walk to the point where the lights stop. It is wider than the screen, so it brings in the camera (#1188).
2. **Two levels,** the lit half above and the closed half below, joined by the air plant's shaft. It fits the screen with no camera, but the line reads as "below" rather than "where the light stops".
3. **The lit half only,** with the closed half a sealed hatch met only in scenes. It is the smallest, but it hides what the place is about.

**What the hand can do in the closed half.**
1. **Meet its people, through the person (chosen, the owner, 2026-12-02).** Hob Strand and one closed-half resident have words, offers and scenes, as the views' people do. It reuses what exists, and leads into the story's existing beats.
2. **Only see it.** It is the cheapest, but it leaves the half the view is about as scenery.
3. **Entering is a noticed choice,** with standing with the trust. It is a new mechanic, and the air arc already carries that tension.

## The design

### The bible section (`docs/bible/ports.md`, "Eros Old Town")

It follows the Ring's and Ceres's sections.

- **The reference frame:** `eros-target.png`, what it gets right and what it leaves for the real drawing.
- **What the view cuts through,** in the order a hand walks it (Goal 1). The closed half's end is cold, unlit and lived in.
- **Its people.**
  - The fixed people, the same on every visit:
    - the Last Strike's keeper;
    - the trader at the lock's stall;
    - Marcus Feld at the trust's office;
    - Hob Strand at the air plant;
    - the doctor at the clinic, "who takes what you have";
    - the repairer at the bays;
    - one closed-half resident.
  - The regulars on the Last Strike's two stools (`regulars.md`).
  - Passing crews at the berth and the stalls.
  - The ship's crew ashore.
- **Its hours:** Eros's day, with the lit half's lights and the Last Strike's late hours, and the closed half as dark at every hour.
- **Its scenes' places:**
  - the bar's talk at the Last Strike;
  - the day ashore at the stalls;
  - business at the traders' desk;
  - the air at Eros arc at the air plant and in the closed half;
  - a landing's arrivals at the lock.

### The reference cut (`docs/bible/eros-target.png`)

A throwaway mockup page draws the corridor with the game's room and figure drawing, at 1280x800 for the frame the camera shows, and the whole corridor as a strip. It goes to the owner for rounds of corrections, as Ceres's did (two rounds). The mockup is not kept.

### The camera (#1188)

- At a port whose layout does not fit the view at a readable zoom, the view draws at that zoom and moves along the corridor. **The player pans it** (the owner, 2026-12-02): the arrow keys or a drag scroll the corridor, and when a scene opens the view moves to where its people gather. The hand is never drawn on a port view, so this replaces "follows the hand" in `ports.md`, The screen in port, which the bible section updates. The pan keys are pressed by a test, as every player action is.
- Under reduced motion it cuts to where the hand is.
- At the Ring and Ceres, which fit, it draws as now.

### The build (`js/portview.js`)

- **`PORT_LAYOUTS` gets Eros Old Town:**
  - its rooms, with drawers for the new ones: the closed half's dark rooms, the air plant, the stalls, the trust's office and the fence;
  - its folk and their hours;
  - its name tables, for names the bible does not give.
- **Rooms open their pages as now:** the Last Strike the Bar, the hiring board or the traders' desk Missions, and the stalls the Port page. A room with no page opens nothing.
- **`PORT_WORDS`:** three words for the day for each fixed person.
- **Offers through the person (#1426):**
  - the Last Strike's keeper sells the round;
  - the traders' desk's clerk gives the day's station jobs;
  - the doctor gives care while the hand is hurt;
  - Hob Strand and the closed-half resident have their words for the day. Hob is one person: the view uses his record from the air at Eros arc (`ARC_PEOPLE.hob`, `js/arcs.js`), so he remembers the hand, and his words stay neutral to where the arc stands (builder check, my call).
- **The arc's scenes** gather where they already happen; someone not at Eros (Odile, at Mars) is not drawn, and the scene opens as now (builder check, my call).

### How we know it worked

- Browser tests in the shape of `tests/ceresview.test.js`:
  - a hand landing at Eros sees the view;
  - its people keep their hours;
  - each fixed person has three words that change by the day;
  - the offers work;
  - a click on the closed-half resident and on Strand opens their word;
  - the rooms open their pages.
- The camera's tests (#1188): the keys and a drag pan it at Eros, a scene moves it to its people, it cuts under reduced motion, and the Ring and Ceres draw as now.
- Every new line is read; `npm test` and `npm run test:editor` pass.
- **Planted bug:** the closed half drawn lit. A test reads the closed half's light at night and by day.

## Order of the work

The bible section and the mockup rounds with the owner come first. The camera does not depend on the cut, so it can be built while the owner looks at the mockups. The layout is built after the owner approves the cut (builder check, my call).

## Left to the builder

- The closed-half resident's name and words, and every other line, in the voice.
- The corridor's exact rooms, widths and order within each half, settled in the mockup rounds with the owner.
- The readable zoom below which the camera follows.
