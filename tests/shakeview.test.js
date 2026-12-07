'use strict';

// A hit on our ship shakes the burn view's cutaway briefly (#1450, look.md rule 17), and not under reduced motion.

const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const { open, closeBrowser } = require('./helpers');

after(closeBrowser);

test('a hit moves the cutaway, the shake is gone half a second later, and reduced motion does not shake', async () => {
  const { ev, errors, done } = await open();
  const r = await ev(() => {
    startGame({ slot: 1, background: 'earth', captain: 'Sam Rowe', mode: 'hired', post: 'gunner', captainKey: 'hester' }); while (G.dialog) finishEvent();
    G.state.story.next = 1e9; G.state.tutorial = null; uatBurn('Earth', 'mars'); G.transit.left = G.transit.total * 0.7; for (let i = 0; i < 30; i++) update(1 / 60);
    let fake = 5000; const realNow = performance.now; performance.now = () => fake * 1000;
    const c = document.querySelector('canvas'), P = CanvasRenderingContext2D.prototype, realT = P.translate, realS = P.scale;
    const moves = () => {  // the cutaway's own translate: the one just before its zoom (drawCutaway), not the people's
      const seq = []; P.translate = function (...a) { if (this.canvas === c) seq.push(['t', a]); return realT.apply(this, a); }; P.scale = function (...a) { if (this.canvas === c) seq.push(['s', a]); return realS.apply(this, a); };
      try { render(); } finally { P.translate = realT; P.scale = realS; }
      const i = seq.findIndex((q, k) => q[0] === 's' && q[1][0] === q[1][1] && q[1][0] > 0.5 && k > 0 && seq[k - 1][0] === 't');
      return i < 0 ? 'none' : seq[i - 1][1].map(v => Math.round(v * 100) / 100).join(',');
    };
    G.hullHit = null; const calm = moves();
    G.hullHit = { at: fake + 0.05, size: 1 }; fake += 0.1; const hit = moves();
    fake += 0.5; const later = moves();
    G.hullHit = { at: fake - 0.05, size: 1 }; Settings.reduceMotion = true; const stillHit = moves(); G.hullHit = null; const stillCalm = moves(); Settings.reduceMotion = false;
    performance.now = realNow;
    return { calm, hit, later, stillHit, stillCalm };
  });
  assert.notEqual(r.calm, 'none', 'the cutaway\'s translate is found');
  assert.notEqual(r.hit, r.calm, 'a hit moves the cutaway');
  assert.equal(r.later, r.calm, 'half a second on, it is still');
  assert.equal(r.stillHit, r.stillCalm, 'under reduced motion, a hit does not move it');
  assert.deepEqual(errors, []);
  await done();
});

test('on the couches in the hard burn, people are pressed flatter at its peak g than as it starts (#1450)', async () => {
  const { ev, errors, done } = await open();
  const r = await ev(() => {
    startGame({ slot: 1, background: 'earth', captain: 'Sam Rowe', mode: 'hired', post: 'gunner', captainKey: 'hester' }); while (G.dialog) finishEvent();
    G.state.story.next = 1e9; G.state.tutorial = null; uatBurn('Earth', 'mars'); const t = G.transit;
    const at = f => { t.left = t.total * (1 - f); for (let i = 0; i < 400; i++) { update(1 / 60); t.left = t.total * (1 - f); } };
    const presses = () => { const seen = [], real = figDraw; window.figDraw = (ctx, pose, ...a) => { if (pose.name === 'couch') seen.push(pose.press || 0); return real(ctx, pose, ...a); }; try { render(); } finally { window.figDraw = real; } return seen; };
    at(t.hard / 3); const peak = { g: burnState().g, want: couchPress(burnState().g), phase: phase(), seen: presses() };
    return { peak, low: couchPress(0.3) };
  });
  assert.equal(r.peak.phase, 'couch', 'on the couches');
  assert.ok(r.peak.seen.length > 0, 'someone is on a couch');
  assert.ok(r.peak.seen.every(p => p === r.peak.want) && r.peak.seen[0] > r.low, `pressed at ${r.peak.g} g: ${r.peak.seen}`);
  assert.deepEqual(errors, []);
  await done();
});
