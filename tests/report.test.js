'use strict';

// Reporting a problem from the game (the owner, 2026-11-07): the pause menu opens a note and a snapshot of where the game is, and sends them to a new GitHub
// issue, pre-filled, for the player to read and submit. The snapshot and the link are pure (js/report.js); the menu is a page test.

const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./nodecontext');
const { open, closeBrowser } = require('./helpers');

after(closeBrowser);

const { reportUrl, REPORT_REPO, REPORT_MAX } = load(['js/report.js'], {}, ['reportUrl', 'REPORT_REPO', 'REPORT_MAX']);

test('the link opens a new issue on the repository, titled by the note, with the note and the snapshot in the body', () => {
  const url = new URL(reportUrl('The guns never hit', ['Version: 0.9.0-dev', 'Day: 31']));
  assert.equal(`${url.origin}${url.pathname}`, `https://github.com/${REPORT_REPO}/issues/new`);
  assert.equal(url.searchParams.get('title'), 'Player report: The guns never hit');
  const body = url.searchParams.get('body');
  assert.match(body, /The guns never hit/); assert.match(body, /Version: 0\.9\.0-dev/); assert.match(body, /Day: 31/);
});

test('a long note is cut in the title, and the link stays under the length a browser takes, the snapshot trimmed from its end', () => {
  const long = 'x'.repeat(500), lines = Array.from({ length: 400 }, (_, i) => `Line ${i}: ${'y'.repeat(60)}`);
  const url = reportUrl(long, lines);
  assert.ok(url.length <= REPORT_MAX, `${url.length}`);
  const u = new URL(url);
  assert.ok(u.searchParams.get('title').length <= 90);
  assert.match(u.searchParams.get('body'), /Line 0:/); assert.doesNotMatch(u.searchParams.get('body'), /Line 399:/);
});

test('with a clip saved, the issue says to drag it in, by its name; without, it says nothing of one (#1469)', () => {
  const name = 'max-gravity-2026-12-07-1030.webm';
  assert.ok(new URL(reportUrl('x', ['Day: 1'], name)).searchParams.get('body').includes(`saved to your downloads as ${name}: drag it in here`));
  assert.doesNotMatch(new URL(reportUrl('x', ['Day: 1'])).searchParams.get('body'), /clip/);
});

test('an empty note still makes a report', () => {
  assert.equal(new URL(reportUrl('  ', ['Day: 1'])).searchParams.get('title'), 'Player report');
});

test('the pause menu has Report a problem: a note, what will be sent, and Open on GitHub, which opens the pre-filled issue', async () => {
  const { page, ev, done } = await open();
  await ev(() => {
    startGame({ slot: 1, background: 'earth', captain: 'Sam Rowe', mode: 'hired', post: 'gunner', captainKey: 'hester' }); while (G.dialog) finishEvent();
    window.opened = []; window.open = (u, t) => { window.opened.push([u, t]); return null; };
  });
  await page.click('[data-action="menuPause"]');
  await page.click('[data-action="menuView"][data-arg="report"]');
  await page.fill('textarea[data-report-note]', 'The fight never ends');
  const shown = await page.textContent('.report-snapshot');
  await page.click('[data-action="menuReport"]');
  const r = await ev(() => window.opened);
  await done();
  assert.match(shown, /Version: /); assert.match(shown, /Day: /); assert.match(shown, /Chapter: 1/); assert.match(shown, /Where: /);
  assert.equal(r.length, 1); assert.equal(r[0][1], '_blank');
  const u = new URL(r[0][0]); assert.equal(u.searchParams.get('title'), 'Player report: The fight never ends'); assert.match(u.searchParams.get('body'), /Chapter: 1/);
});

test('F8 opens Report a problem anywhere in a game, in the middle of a fight too, with the fight in the snapshot', async () => {
  const { page, ev, done } = await open();
  await ev(() => {
    startGame({ slot: 1, background: 'earth', captain: 'Sam Rowe', mode: 'hired', post: 'gunner', captainKey: 'hester' }); while (G.dialog) finishEvent();
    G.state.story.next = 1e9; hired().raidTold = true; G.mode = 'flight'; G.player = makeShip(G.state.shipId, 0, 0, 0);
    startShipFight({ kind: 'pirate', shipId: 'corsair' }); if (!G.dialog && G.nextEvent) finishEvent();
  });
  await page.keyboard.press('F8');
  const shown = await page.textContent('.report-snapshot');
  await page.click('[data-action="menuBack"]');
  const after = await ev(() => ({ paused: !!G.paused, dialog: G.dialog && G.dialog.event.title, buttons: [...document.querySelectorAll('#panel:not(.hidden) button[data-action="radarPlay"]')].length }));
  await page.keyboard.press('F8'); await page.keyboard.press('Escape');  // the other way out (#910)
  const escaped = await ev(() => ({ paused: !!G.paused, buttons: [...document.querySelectorAll('#panel:not(.hidden) button[data-action="radarPlay"]')].length }));
  await page.click('#panel button[data-action="radarPlay"]');  // and the fight still takes a click
  const clicked = await ev(() => ({ title: G.dialog && G.dialog.event.title, running: !!(G.radar && G.radar.running) }));
  await done();
  assert.match(shown, /Open: Battle Stations/);
  assert.equal(after.paused, false); assert.equal(after.dialog, 'Battle Stations', 'Back returns to the fight');
  assert.ok(after.buttons > 0, 'the fight is drawn again, its controls on screen (#910)');
  assert.equal(escaped.paused, false); assert.ok(escaped.buttons > 0, 'Escape returns to the fight too');
  assert.deepEqual(clicked, { title: 'Battle Stations', running: true });
});

test('a scene\'s text is read as plain text by the browser\'s parser: tags gone, entities read once, nothing run', async () => {
  const { ev, done } = await open();
  const r = await ev(() => [reportText('<p>She closes</p><p>fast &amp; low</p>'), reportText('<scr<script>ipt>alert(1)</script>x &amp;lt;b&amp;gt;'), window.__ran === undefined]);
  await done();
  assert.equal(r[0], 'She closes / fast & low');
  assert.doesNotMatch(r[1], /<script/i); assert.match(r[1], /&lt;b&gt;/, 'an escaped entity is read once, not twice'); assert.equal(r[2], true);
});

// ---------- the clip (#1469): Open on GitHub also saves the last half minute, to drag in ----------

// The game records in a test only where the test asks (clip.js clipWanted); the link the clip is saved through, and the issue opened, caught.
const recording = () => { window.clipTest = true; };
const catching = () => {
  window.opened = []; window.open = (u, t) => { window.opened.push([u, t]); return null; };
  window.blobs = new Map(); const make = URL.createObjectURL; URL.createObjectURL = b => { const u = make(b); window.blobs.set(u, b); return u; };
  window.saved = []; HTMLAnchorElement.prototype.click = function () { if (this.download) window.saved.push({ name: this.download, href: this.href }); };
};
const report = async (page, ev, untick = false) => {
  await page.keyboard.press('F8');
  const box = await page.$('input[data-report-clip]'), checked = box ? await box.isChecked() : null;
  if (untick && box) await box.uncheck();
  await page.click('[data-action="menuReport"]');
  return { box: !!box, checked, ...(await ev(() => ({
    saved: window.saved.map(s => { const b = window.blobs.get(s.href); return { name: s.name, size: b ? b.size : 0, type: b ? b.type : '' }; }),
    body: new URL(window.opened[0][0]).searchParams.get('body'),
  }))) };
};

test('Open on GitHub saves the clip of the last half minute and the issue names it; unticked, nothing is saved (#1469)', async () => {
  const { page, ev, errors, done } = await open({ init: recording });
  await ev(catching);
  await page.waitForFunction(() => clipSeconds() >= 2, null, { timeout: 20000, polling: 100 });
  const r = await report(page, ev);
  await page.keyboard.press('Escape');
  await ev(() => { window.saved = []; window.opened = []; });
  const off = await report(page, ev, true);
  assert.equal(r.box, true); assert.equal(r.checked, true, 'on by default');
  assert.equal(r.saved.length, 1);
  assert.match(r.saved[0].name, /^max-gravity-\d{4}-\d{2}-\d{2}-\d{4}\.webm$/); assert.ok(r.saved[0].size > 0); assert.match(r.saved[0].type, /^video\/webm/);
  assert.ok(r.body.includes(r.saved[0].name), 'the issue names the file');
  assert.equal(off.saved.length, 0); assert.doesNotMatch(off.body, /clip/);
  assert.deepEqual(errors, []);
  await done();
});

test('before any of the game is recorded, the report has no tick box, promises no clip and saves none (#1469, #1470)', async () => {
  const { page, ev, errors, done } = await open();  // the browser can record, but this run has not (clip.js clipWanted): no recording yet
  await ev(catching);
  await page.keyboard.press('F8');
  const desc = await page.textContent('.menu .desc');
  await page.keyboard.press('Escape');
  const r = await report(page, ev);
  assert.equal(r.box, false, 'no tick box with nothing recorded');
  assert.doesNotMatch(desc, /clip/, 'the panel promises no clip');
  assert.equal(r.saved.length, 0); assert.doesNotMatch(r.body, /clip/);
  assert.deepEqual(errors, []);
  await done();
});

test('where the browser cannot record there is no tick box, and the report works as before (#1469)', async () => {
  const { page, ev, errors, done } = await open({ init: () => { window.clipTest = true; delete window.MediaRecorder; } });
  await ev(catching);
  const r = await report(page, ev);
  assert.equal(r.box, false); assert.equal(r.saved.length, 0); assert.doesNotMatch(r.body, /clip/);
  assert.deepEqual(errors, []);
  await done();
});

test('the tick box has the menu\'s check style, and keeps its state when the report view is drawn again (#1470)', async () => {
  const { page, ev, errors, done } = await open({ init: recording });
  await ev(catching);
  await page.waitForFunction(() => clipSeconds() >= 2, null, { timeout: 20000, polling: 100 });
  await page.keyboard.press('F8');
  const style = await page.$eval('label.check', el => { const c = getComputedStyle(el); return { display: c.display, row: c.flexDirection, gap: c.columnGap }; });
  assert.deepEqual(style, { display: 'flex', row: 'row', gap: '8px' }, 'styled as the menu form\'s tick boxes');
  await page.uncheck('input[data-report-clip]');
  await page.click('[data-action="menuReport"]');  // the view is drawn again after the click
  assert.equal(await page.isChecked('input[data-report-clip]'), false, 'still unticked after the redraw');
  assert.deepEqual(errors, []);
  await done();
});
