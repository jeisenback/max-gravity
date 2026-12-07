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

// The recordings in the page: the main canvas's stream, two recordings ({ start, rec, chunks }, null before their first start), the recorded
// clock, whether the last frame recorded, and the game they are of (a new game or a load starts them afresh).
let clipStream = null, clipRecs = [null, null], clipClock = 0, clipWasOn = false, clipOf = null, clipOk = null;
// Whether this browser can record the canvas as webm.
const clipCan = () => (clipOk !== null ? clipOk : (clipOk = typeof MediaRecorder === 'function' && typeof HTMLCanvasElement === 'function'
  && typeof HTMLCanvasElement.prototype.captureStream === 'function' && MediaRecorder.isTypeSupported(CLIP.TYPE)));
function clipStop() {
  for (const r of clipRecs) if (r && r.rec.state !== 'inactive') r.rec.stop();
  clipRecs = [null, null]; clipClock = 0; clipWasOn = false;
}
function clipStart(i) {
  if (!clipStream) clipStream = document.getElementById('game').captureStream(CLIP.FPS);
  const old = clipRecs[i]; if (old && old.rec.state !== 'inactive') old.rec.stop();
  const r = { start: clipClock, rec: new MediaRecorder(clipStream, { mimeType: CLIP.TYPE, videoBitsPerSecond: CLIP.BPS }), chunks: [] };
  r.rec.ondataavailable = e => { if (e.data && e.data.size) r.chunks.push(e.data); };
  r.rec.start(1000);  // a chunk each second
  clipRecs[i] = r;
}
// Each frame (game.js): dt the frame's seconds; on while a game is being played (not the title, not paused); game the game's state, whose
// change starts the recordings afresh. Off, the recordings pause, their data so far handed over, so a note typed in the report adds nothing.
// An automated test run (navigator.webdriver, as menu.js's title skip) records only where a test asks (window.clipTest): two encoders a page
// made the suite about half again as slow.
const clipWanted = () => !navigator.webdriver || window.clipTest === true;
function clipStep(dt, on, game) {
  if (!clipCan() || !clipWanted()) return;
  if (game !== clipOf) { clipStop(); clipOf = game; }
  if (!on) {
    if (clipWasOn) for (const r of clipRecs) if (r && r.rec.state === 'recording') { r.rec.pause(); r.rec.requestData(); }
    clipWasOn = false; return;
  }
  if (!clipWasOn) for (const r of clipRecs) if (r && r.rec.state === 'paused') r.rec.resume();
  clipWasOn = true; clipClock += dt;
  for (const i of clipDue(clipRecs.map(r => (r ? r.start : null)), clipClock)) clipStart(i);
}
const clipKept = () => clipRecs[clipKeep(clipRecs.map(r => (r ? r.start : null)), clipClock)] || null;
// The recorded time the kept recording holds, and its data as a file (null with none yet).
const clipSeconds = () => { const r = clipKept(); return r ? clipClock - r.start : 0; };
const clipBlob = () => { const r = clipKept(); return r && r.chunks.length ? new Blob(r.chunks, { type: CLIP.TYPE }) : null; };

// The clip's file name, for the day and the minute it is saved in local time: max-gravity-YYYY-MM-DD-HHMM.webm.
const clipName = d => { const p = n => String(n).padStart(2, '0'); return `max-gravity-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}.webm`; };
// Saves the kept recording to the player's downloads as name, through a link clicked in the report's own click (no wait first, so the issue's
// window that follows is not blocked); false, and nothing saved, with no recording yet.
function clipSave(name) {
  const b = clipBlob();
  if (!b) return false;
  const a = document.createElement('a'), url = URL.createObjectURL(b);
  a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  return true;
}
