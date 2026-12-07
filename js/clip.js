'use strict';

// The report's clip (#1469, docs/superpowers/specs/2026-12-07-report-clip-design.md, the owner 2026-12-07): Report a problem saves a video of the
// last half minute of the game's main canvas, to drag into the GitHub issue. A recording cannot be cut from its front without encoding it again,
// so two run half a minute apart and each restarts after a minute of play: the older always holds the last 30 to 60 seconds. Times here are
// recorded time, which stands still while the game is paused. Loaded before report.js and menu.js.

const CLIP = { SPAN: 30, FPS: 30, BPS: 1e6, TYPE: 'video/webm' };  // SPAN: seconds between the two recordings' starts; BPS keeps a minute under 8 MB

// Which recording to keep at recorded time now: the earlier started of `starts` (each a start time, or null for none yet), -1 with none.
function clipKeep(starts, now) {
  let k = -1;
  starts.forEach((s, i) => { if (s !== null && s <= now && (k < 0 || s < starts[k])) k = i; });
  return k;
}
// The recordings due to start or restart at recorded time now: the first at once, the second when the first has run SPAN, and each again
// after 2 * SPAN.
function clipDue(starts, now) {
  const ran = starts.filter(s => s !== null), out = [];
  starts.forEach((s, i) => {
    if (s === null) { if (i === starts.indexOf(null) && ran.every(r => now - r >= CLIP.SPAN)) out.push(i); }  // the next not yet started, once the others have run SPAN
    else if (now - s >= 2 * CLIP.SPAN) out.push(i);
  });
  return out;
}
