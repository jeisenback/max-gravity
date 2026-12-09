'use strict';

// The report's clip (#1469, docs/superpowers/specs/2026-12-07-report-clip-design.md, the owner 2026-12-07): Report a problem saves a video of the
// last half minute of the game's main canvas, to drag into the GitHub issue. A recording cannot be cut from its front without encoding it again,
// so two run half a minute apart and each restarts after a minute of play: the older always holds the last 30 to 60 seconds. Times here are
// recorded time, which stands still while the game is paused. Loaded before report.js and menu.js.
// The webm a MediaRecorder writes carries no duration, so a player shows no length and seeks poorly until the file has loaded; left as is (the owner, #1470).

const CLIP = { SPAN: 30, FPS: 30, BPS: 1e6, TYPE: 'video/webm', WIDTH: 960, CAP: 4.5e6 };  // SPAN: seconds between the two recordings' starts; BPS keeps a minute under 8 MB;
// WIDTH: the clip's width, a small copy of the canvas (two encoders at the screen's pixels cost a frame a player feels, review of #1469); CAP: the
// bytes past which a recording starts again, so a clip stays well under GitHub's 10 MB whatever the bitrate does

// Which recording to keep at recorded time now: the earlier started of `starts` (each a start time, or null for none yet), -1 with none.
function clipKeep(starts, now) {
  let k = -1;
  starts.forEach((s, i) => { if (s !== null && s <= now && (k < 0 || s < starts[k])) k = i; });
  return k;
}
// The recordings due to start or restart at recorded time now: the first at once, the second when the first has run SPAN, and each again
// after 2 * SPAN or once its bytes (bytes, by recording) pass CLIP.CAP.
function clipDue(starts, now, bytes = []) {
  const ran = starts.filter(s => s !== null), out = [];
  starts.forEach((s, i) => {
    if (s === null) { if (i === starts.indexOf(null) && ran.every(r => now - r >= CLIP.SPAN)) out.push(i); }  // the next not yet started, once the others have run SPAN
    else if (now - s >= 2 * CLIP.SPAN || (bytes[i] || 0) > CLIP.CAP) out.push(i);
  });
  return out;
}

// The recordings in the page: the small copy of the canvas and its stream, two recordings ({ start, rec, chunks, bytes }, null before their first
// start), the recorded clock (real seconds while on), when it last ticked, whether the last frame recorded, and the game they are of (a new game
// or a load starts them afresh).
let clipCanvas = null, clipStream = null, clipRecs = [null, null], clipClock = 0, clipLast = 0, clipWasOn = false, clipOf = null, clipOk = null;
// Whether this browser can record a canvas as webm (false for good once a recorder has failed).
const clipCan = () => (clipOk !== null ? clipOk : (clipOk = typeof MediaRecorder === 'function' && typeof HTMLCanvasElement === 'function'
  && typeof HTMLCanvasElement.prototype.captureStream === 'function' && MediaRecorder.isTypeSupported(CLIP.TYPE)));
// A test run records only where a test asks (window.clipTest true): the tests' page helper sets it false (tests/helpers.js), and an automated
// browser without it (navigator.webdriver, as menu.js's title skip) records nothing; two encoders a page slow the suite and its timed journeys.
const clipWanted = () => (typeof window.clipTest === 'boolean' ? window.clipTest : !navigator.webdriver);
function clipStop() {
  for (const r of clipRecs) if (r && r.rec.state !== 'inactive') r.rec.stop();
  if (clipStream) clipStream.getTracks().forEach(t => t.stop());
  clipRecs = [null, null]; clipClock = 0; clipWasOn = false; clipStream = null; clipCanvas = null;
}
function clipStart(i) {
  if (!clipStream) {  // the small copy, its height from the game's canvas when the recordings begin
    const g = document.getElementById('game');
    clipCanvas = document.createElement('canvas'); clipCanvas.width = CLIP.WIDTH; clipCanvas.height = Math.max(2, Math.round(CLIP.WIDTH * g.height / Math.max(1, g.width) / 2) * 2);
    clipStream = clipCanvas.captureStream(CLIP.FPS);
  }
  const old = clipRecs[i]; if (old && old.rec.state !== 'inactive') old.rec.stop();
  const r = { start: clipClock, rec: new MediaRecorder(clipStream, { mimeType: CLIP.TYPE, videoBitsPerSecond: CLIP.BPS }), chunks: [], bytes: 0 };
  r.rec.ondataavailable = e => { if (e.data && e.data.size) { r.chunks.push(e.data); r.bytes += e.data.size; } };
  r.rec.start(1000);  // a chunk each second
  clipRecs[i] = r;
}
// Each frame (game.js): on while a game is being played (not the title, not paused, the tab not hidden); game the game's state, whose change
// starts the recordings afresh. On, the frame is copied into the small canvas and the clock runs on real time; off, the recordings pause, their
// data so far handed over, so a note typed in the report adds nothing. A recorder that throws ends the clip for the session, not the game.
function clipStep(on, game) {
  if (!clipCan() || !clipWanted()) return;
  try {
    if (game !== clipOf) { clipStop(); clipOf = game; }
    if (!on) {
      if (clipWasOn) for (const r of clipRecs) if (r && r.rec.state === 'recording') { r.rec.pause(); r.rec.requestData(); }
      clipWasOn = false; return;
    }
    const now = performance.now() / 1000;
    if (!clipWasOn) { for (const r of clipRecs) if (r && r.rec.state === 'paused') r.rec.resume(); clipLast = now; }
    clipWasOn = true; clipClock += now - clipLast; clipLast = now;
    for (const i of clipDue(clipRecs.map(r => (r ? r.start : null)), clipClock, clipRecs.map(r => (r ? r.bytes : 0)))) clipStart(i);
    if (clipCanvas) clipCanvas.getContext('2d').drawImage(document.getElementById('game'), 0, 0, clipCanvas.width, clipCanvas.height);
  } catch (e) { clipOk = false; try { clipStop(); } catch (e2) { /* the clip is off for the session either way */ } }
}
if (typeof document === 'object') document.addEventListener('visibilitychange', () => { if (document.hidden) clipStep(false, clipOf); });  // no frames while hidden: pause now
const clipKept = () => clipRecs[clipKeep(clipRecs.map(r => (r ? r.start : null)), clipClock)] || null;
// The recorded time the kept recording holds, and its data as a file (null with none yet).
const clipSeconds = () => { const r = clipKept(); return r ? clipClock - r.start : 0; };
const clipBlob = () => { const r = clipKept(); return r && r.chunks.length ? new Blob(r.chunks, { type: CLIP.TYPE }) : null; };

// The clip's file name, for the day and the minute it is saved in local time: max-gravity-YYYY-MM-DD-HHMM.webm.
const clipName = d => { const p = n => String(n).padStart(2, '0'); return `max-gravity-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}.webm`; };
// Saves the kept recording to the player's downloads as name, through a link clicked in the report's own click (no wait first, so the issue's
// window that follows is not blocked); false, and nothing saved, with no recording yet.
function clipSave(name) {
  try {
    const b = clipBlob();
    if (!b) return false;
    const a = document.createElement('a'), url = URL.createObjectURL(b);
    a.href = url; a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    return true;
  } catch (e) { return false; }  // the issue opens all the same
}
