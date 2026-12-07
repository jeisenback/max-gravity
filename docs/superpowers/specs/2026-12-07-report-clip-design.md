# The report clip (#1469)

## Intent

When the owner reports a problem from the game (F8 or the pause menu's Report a problem, `js/report.js`), they also get a video of what
led up to it, to attach to the GitHub issue with their note. Asked and approved by the owner, 2026-12-07.

## What there is today

Report a problem takes a note, shows the snapshot of where the game is (`reportSnapshot`), and Open on GitHub opens a pre-filled new
issue (`reportUrl`). The game is a static site with no server, and GitHub's new-issue page takes no file through its link, so the game
cannot attach a file itself.

## Goals

- Open on GitHub also saves `max-gravity-<date>-<time>.webm` to the player's downloads, then opens the pre-filled issue as today. The
  player drags the file into the issue.
- The issue's text gains one line saying a clip of the last half minute was saved, to drag in.
- A tick box in the report panel, "Save a clip of the last half minute", on by default (my call: a player other than the owner may not
  expect a file to be saved).
- Where the browser has no recorder (`MediaRecorder`, `canvas.captureStream`), no tick box and no clip; the report works as now.

## Non-goals

- The HTML panels, the fight's radar (its own canvas in the panel) and sound are not in the clip. The report's text already carries the
  open scene's words and the fight's last lines.
- No upload, and no clip outside the report.

## Anti-goals

- A clip over GitHub's 10 MB.
- A frame cost a player feels, or anything leaving the computer unasked.

## Approaches

1. **The main canvas, always kept (chosen by the owner).** No prompt; the issue carries the words.
2. The whole window (`getDisplayMedia`): shows the panels, but the browser asks to share the tab each time the game opens, and there is
   no clip if the prompt is dismissed.
3. Drawing the panels into the canvas each frame: shows everything with no prompt, but much code and frame cost.

## How (my calls)

- The game's main canvas at 30 frames a second, about 1 Mbps, while a game is running, kept in memory only.
- A recording cannot be cut from the front without re-encoding, so two recordings run half a minute apart, each restarting every
  minute; the older one always holds the last 30 to 60 seconds (at most about 8 MB). Which one to keep is a pure function of their start
  times and now.

## Tests

- Node: which recording is kept, at any moment.
- Browser: after a few seconds of play, Open on GitHub saves a webm that is not empty, and the issue's line is there; unticked, no file.
- Planted bug: the newer recording is kept (the clip too short).
