# Port scenes from the people on the view (#1426)

Date: 2026-11-30. Status: approved by the owner, 2026-11-30. Amended in planning (below).

## Intent

Depth over width (the owner, 2026-11-28): deepen the two port views that exist, at Earth's Lagos Ring and at Ceres, before adding more. Four port scenes that today start only from a page move onto the view, each starting from a person there. The owner chose all four (2026-11-30, on #1426):

- a talk with any patron;
- the station's jobs;
- a booked away job's "Go to it";
- a round at the bar.

The pages stay as a second way in.

## Approaches

1. **Through the person, not new tags (chosen, the owner, 2026-11-30).** Tapping someone on the view already opens their scene, as the folk's words and the plate do. The new scenes go there. The view shows at most `PORT_OFFERS_SHOWN` (4) tags, and only the away job takes one of them.
2. **A tag for each.** Every patron, job, round and away job would get its own tag, all competing for four places. That means raising the cap (a busier screen) or hiding some by rotation.

## The design

- **A patron.** Tapping a patron on the view opens the talk, `talkEvent(patron)`, as the Bar page's Talk button does (`barTalk`).
  - Today `portFolkAtPoint` finds patrons, but the click handler (`word`, `js/portview.js`) opens only the layout's folk.
  - It opens a patron's talk when the box found is `patron:<id>`.
  - The crew's boxes stay as they are.
- **The clerk.** The clerk's scene (`portWordEvent`) offers today's station jobs as its choices, one per job on the board (`jobBoard()`). Each opens the job as the Missions page's Take it does (`takeJob`).
  - They are shut, with the reason, once a job has been worked today (`board.done`).
  - They replace "Ask about work", which opened the Missions page. The page is still reachable from the rail.
- **The keeper.** The bar keeper's scene gains the Bar page's own button, "Buy a round for the house ({cost} cr)" (`scene:bar-round`, no new words). It runs the Bar page's round (`barRound`), and is shut, with the reason, once a round has been bought this visit or when the hand cannot pay.
  - The round's logic moves out of its `M.action` into functions both use, `roundCost()` and `buyRound(st)`.
- **A booked away job at its port: already there (found in planning).** On landing at the job's port, `startAway` (`js/awayjobs.js`) puts the job's first scene in the landing's queue as business, and at a port with a view business is a tag at the yard office (`portOfferPut`, `PORT_OFFER_ROOM`). Nothing is built for it. That tag lapses at the night like any business offer, and the job, already taken off `h.away`, is lost with it: filed as a follow-up, not fixed here.
- **Who.** The jobs are the hand's, as on the Missions page (`jobBoard` is the hand's). The talk and the round are whoever's, as on the Bar page. The owner's pages are unchanged.

## Not in this

- No change to the pages, which stay as they are.
- No new ports.
- No change to what the jobs, talks, rounds or away jobs do once opened.

## How we know it worked

Browser tests:
- a tap on a patron's box opens their talk;
- the clerk's scene lists today's jobs and opens one, and they are shut after a job is worked;
- the keeper's scene buys a round, shut once bought and when the hand cannot pay;

The golden copies of the pages are unchanged. Every new line is read, and `npm test` and `npm run test:editor` pass.
