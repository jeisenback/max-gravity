'use strict';

// The figures aboard in the burn view: the postures a person or the cat can be drawn in (shiplife.js posture() picks one),
// each with its frame count and frames per second. The sprite sheets are drawn to this list.
const POSTURES = {
  couch: { frames: 1, fps: 0 },
  stand: { frames: 2, fps: 1 },
  walk: { frames: 8, fps: 10 },
  climb: { frames: 4, fps: 6 },
  sit: { frames: 2, fps: 1 },
  work: { frames: 4, fps: 3 },  // at a panel, the hands moving (shiplife.js: at a post in a shift, the cook at the stove)
  'work-sit': { frames: 4, fps: 3 },  // seated at the controls, the hands moving (the bridge and the guns)
  bunk: { frames: 1, fps: 0 },
  strap: { frames: 8, fps: 2 },  // strapped into a jump seat; the float drifts the arms and the legs (#927)
  tether: { frames: 8, fps: 4 },
  'cat-walk': { frames: 6, fps: 8 },
  'cat-sit': { frames: 2, fps: 1 },
  'cat-sleep': { frames: 1, fps: 0 },
  'cat-float': { frames: 6, fps: 4 },
};

// A person drawn from parts (#958): drawPerson(ctx, pose, x, y, look) draws one person or the cat from a posture (shiplife.js posture()
// gives pose = { name, face, frame }; pose.q, when set, is the side-on angles to draw in place of figPose's, from the motion layer, motionStep). x, y are the place on the deck and the floor under them (the bunk's mattress for bunk). A standing
// person is 72 units tall. look = { color, floating, skin, hair, cut, v, mood, cap, carry, trim }: skin, hair, its cut and v as character.js portraitLook gives
// them, mood as figureMood (shiplife.js) reads it, cap, carry and trim a port's people's (figCarry, #940). Limb angles are absolute radians from straight down. Returns the point a tap should aim
// at (the torso's middle), with the head and the front foot, so a tap can be tested against the whole body.
//
// Each part is an outline in SVG path syntax (M, L, C, Q, Z; absolute) in its own frame: the joint at the origin, the limb running down +y,
// the way the person faces +x. They are drawn by figPath, not Path2D, so the figures draw in tests without a browser.
const FIG_TALL = 89, FIG_SCALE = 72 / FIG_TALL;  // a standing figure is 89 units from the floor to the top of the head
const FIG_LEN = { upperArm: 13, foreArm: 12, thigh: 20, shin: 19, ankle: 3.6, torso: 29, neck: 3.2, head: 7 };
const FIG_PART = {
  upperArm: 'M -3.3 -0.5 C -3.4 -3.6 3.4 -3.6 3.3 -0.5 L 2.5 12.2 C 2.4 14.2 -2.4 14.2 -2.5 12.2 Z',  // the shoulder's cap to the elbow
  foreArm: 'M -2.5 0 C -2.5 -1.6 2.5 -1.6 2.5 0 L 2.1 10.8 L -2.1 10.8 Z',
  cuff: 'M -2.3 9.4 L 2.3 9.4 L 2.2 11.6 L -2.2 11.6 Z',
  hand: 'M -1.9 -0.3 C -2.9 1.6 -2.6 4.4 -0.4 4.9 C 1.6 5.1 2.6 3.4 2.2 1.4 L 3.4 1.0 C 3.6 2.0 2.9 2.8 2.2 2.6 L 2.0 -0.3 Z',  // a glove, the thumb forward
  thigh: 'M -4.3 -1 C -4.4 -3.5 4.2 -3.5 4.3 -1 C 4.6 6 3.6 14 3.1 19.6 C 2.8 21.4 -2.8 21.4 -3.1 19.6 C -3.6 14 -4.7 6 -4.3 -1 Z',
  shin: 'M -3.1 0 C -3.1 -1.8 3.0 -1.8 3.0 0 C 3.0 6 2.5 12 2.2 18.6 L -2.2 18.6 C -2.6 13 -4.6 7 -3.1 0 Z',  // the calf behind
  boot: 'M -2.8 -2.2 L 2.6 -2.2 L 3.0 0.4 C 5.6 0.6 8.0 1.4 8.0 3.0 L 8.0 3.8 L -3.4 3.8 L -3.4 0.8 Z',  // the ankle at the origin, the sole on 3.8
};
const FIG_LINE = 'rgba(10,13,18,0.85)';  // the outline round every part, so a figure stands off the wall behind it
const figTokens = {};
function figPath(ctx, d) {
  const t = figTokens[d] || (figTokens[d] = d.match(/[MLCQZ]|-?\d*\.?\d+/g));
  ctx.beginPath();
  for (let i = 0; i < t.length;) {
    const c = t[i++], n = k => t.slice(i, i += k).map(Number);
    if (c === 'M') ctx.moveTo(...n(2)); else if (c === 'L') ctx.lineTo(...n(2)); else if (c === 'C') ctx.bezierCurveTo(...n(6)); else if (c === 'Q') ctx.quadraticCurveTo(...n(4)); else ctx.closePath();
  }
}
function figShade(hex, k) { const n = parseInt(hex.slice(1), 16), f = v => Math.max(0, Math.min(255, Math.round(v * k))); return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`; }
function figSeg(ctx, pts) { ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (const p of pts.slice(1)) ctx.lineTo(p[0], p[1]); ctx.stroke(); }
function figDot(ctx, x, y, r, col) { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); }
// One part at a joint, turned to the limb's angle and widened by the person's build: filled, then outlined.
function figPart(ctx, d, at, ang, col, build) {
  ctx.save(); ctx.translate(at[0], at[1]); ctx.rotate(-ang); ctx.scale(build, 1);
  figPath(ctx, d); ctx.fillStyle = col; ctx.fill(); ctx.lineWidth = 0.9; ctx.strokeStyle = FIG_LINE; ctx.stroke();
  ctx.restore();
}
function figLeg(ctx, L, col, boot, build) {
  figPart(ctx, FIG_PART.thigh, L[0], L[3], col, build); figPart(ctx, FIG_PART.shin, L[1], L[4], col, build);
  figPart(ctx, FIG_PART.boot, L[2], L[4] * 0.35, boot, 1);  // the boot stays near level, following the shin only a little
}
function figArm(ctx, A, col, glove, build) {
  figPart(ctx, FIG_PART.upperArm, A[0], A[3], col, build); figPart(ctx, FIG_PART.foreArm, A[1], A[4], col, build);
  figPart(ctx, FIG_PART.cuff, A[1], A[4], figShade(col, 0.7), build); figPart(ctx, FIG_PART.hand, A[2], A[4], glove, 1);
}

// What a person looks like, from the portrait's cut and v (character.js portraitLook): the same every time they are drawn. The hair follows
// the cut, so the bust and the figure agree: cut 0 short (a crop or curls), cut 1 long (tied back, a bun or loose), cut 2 close (buzzed or bald).
// Facial hair only with the short and close cuts.
// Each trait is picked by v mixed with the trait's own number, so the traits do not follow each other (the id's hash, util.js, varies
// mostly in its low bits).
function figStyle(look) {
  const v = look.v || 0, cut = look.cut || 0, pick = (k, list) => {
    let x = Math.imul(v + k * 374761393, 668265263); x = Math.imul(x ^ (x >>> 13), 1274126177);
    return list[((x ^ (x >>> 16)) >>> 0) % list.length];
  };
  const style = pick(1, cut === 0 ? ['crop', 'curls'] : cut === 1 ? ['tail', 'bun', 'loose'] : ['buzz', 'bald']);
  const face = cut === 1 ? 'none' : pick(2, ['none', 'none', 'stubble', 'beard', 'moustache', 'none']);
  return { style, face, nose: pick(3, [0, 0.9, 1.8]), build: pick(4, [0.88, 1, 1.16]), brow: pick(5, [0.8, 1.2]) };
}

// The torso in its own frame: the hip at the origin, the neck at (0, -T), the chest forward, the back flatter; a collar, zip, belt, buckle,
// shoulder patch and chest pocket, the back in shade and the light on the chest.
function figTorso(ctx, j, col, build) {
  const T = FIG_LEN.torso, body = `M -5.8 2.4 C -7.2 -6 -6.6 ${8 - T} -7.0 ${3 - T} C -6.8 ${-T - 0.8} -2.4 ${-T - 1.4} 0 ${-T - 1.2} C 3 ${-T - 1.4} 6.8 ${-T} 7.6 ${5 - T} C 8.2 ${11 - T} 6.0 -13 5.8 -6 C 5.8 -2 6.0 0.4 5.6 2.4 Z`;
  ctx.save(); ctx.translate(j.hip[0], j.hip[1]); ctx.rotate(j.rot); ctx.scale(build, 1);
  figPath(ctx, body); ctx.fillStyle = col; ctx.fill();
  ctx.save(); ctx.clip();
  ctx.fillStyle = figShade(col, 0.78); ctx.fillRect(-8, -T - 2, 3.8, T + 6);  // the back in shade
  ctx.fillStyle = figShade(col, 1.15); ctx.fillRect(5.2, 4 - T, 2.8, T - 8);  // light on the chest
  ctx.fillStyle = figShade(col, 0.5); ctx.fillRect(-8, -1.2, 16, 2.6);  // the belt
  ctx.fillStyle = '#9aa3ad'; ctx.fillRect(3.2, -1, 2.2, 2.2);  // the buckle
  ctx.fillStyle = figShade(col, 0.66); ctx.fillRect(-1.6, 7 - T, 3.6, 2.6);  // the shoulder patch
  ctx.strokeStyle = figShade(col, 0.62); ctx.lineWidth = 0.7; figSeg(ctx, [[4.4, 1 - T], [4.0, -2]]); figSeg(ctx, [[0, 15 - T], [4.4, 15 - T]]);  // the zip, the pocket
  ctx.restore();
  figPath(ctx, body); ctx.lineWidth = 0.9; ctx.strokeStyle = FIG_LINE; ctx.stroke();
  ctx.fillStyle = figShade(col, 0.72); figPath(ctx, `M -3.6 ${-T - 0.4} L 2.6 ${-T - 0.6} L 1.4 ${2.6 - T} L -2.4 ${2.4 - T} Z`); ctx.fill();  // the collar
  ctx.restore();
}

// The hair in the head's frame (the centre at the origin, up -y, the face +x): the mass over the crown, then for some styles a part behind
// the head (a tail, a bun, loose hair), drawn first. Curls are drawn as circles (figHead).
function figHair(style, r) {
  const cap = `M ${-r - 0.6} 1.8 C ${-r - 1.2} ${-r * 1.3} ${r * 0.9} ${-r * 1.45} ${r + 0.6} -2.6 C ${r * 0.6} ${-r * 0.75} ${r * 0.1} ${-r * 0.7} -1 ${-r * 0.45} C -2.2 -1 -3 0.6 -3.6 2.6 C -4.6 2.6 ${-r} 3.2 ${-r - 0.6} 1.8 Z`;
  const flat = `M ${-r - 0.3} 1.4 C ${-r - 0.6} ${-r * 1.2} ${r * 0.85} ${-r * 1.3} ${r + 0.2} -3.2 C ${r * 0.4} ${-r * 0.95} -1 ${-r * 0.8} -3 -1 C -4 1 ${-r} 2.4 ${-r - 0.3} 1.4 Z`;
  return {
    crop: [cap], buzz: [flat], bald: [], curls: [],
    tail: [flat, `M ${0.5 - r} -3.4 C ${-r - 4} -3 ${-r - 5.6} 4 ${-r - 3.4} 10.5 C ${-r - 2} 8 ${-r - 1.4} 2 ${-r} 0 Z`],
    bun: [flat, `M ${-r + 5} ${1.6 - r} C ${-r + 5} ${-2.9 - r} ${-r - 1.8} ${-2.9 - r} ${-r - 1.8} ${1.6 - r} C ${-r - 1.8} ${5.9 - r} ${-r + 5} ${5.9 - r} ${-r + 5} ${1.6 - r} Z`],
    loose: [cap, `M ${-r - 0.6} -2 C ${-r - 2.4} 4 ${-r - 1.6} 9 ${-r - 0.6} 11.5 L -1.6 11 C -2.6 7 -2.8 4 -2.6 1.6 Z`],
  }[style];
}
const FIG_CURLS = [[-6.4, 1.2, 2.6], [-6.8, -2.4, 2.8], [-5.2, -5.6, 2.9], [-2, -7.6, 3], [1.6, -7.8, 2.9], [4.8, -6.4, 2.6], [6.6, -4, 2.1], [-3.6, -3, 3]];

// The head in profile facing +x, and the neck: the hair by style, facial hair, the nose's shape, and the eye, brow and mouth by mood.
// Low hangs the head, hurt drops it a little, good lifts the chin. Floating (#927), the hair lifts off the head as one soft mass.
function figHead(ctx, j, look, st, ph) {
  const r = FIG_LEN.head, mood = look.mood, n = st.nose, skin = look.skin || '#c9a98a', hair = look.hair || '#3a2f28', f = +look.floating || 0;
  const up = Math.atan2(j.head[1] - j.neck[1], j.head[0] - j.neck[0]) + Math.PI / 2, tilt = { low: 0.38, hurt: 0.16, good: -0.1 }[mood] || 0;
  ctx.save(); ctx.translate(j.neck[0], j.neck[1]); ctx.rotate(up); ctx.fillStyle = figShade(skin, 0.82); ctx.fillRect(-2.2, -FIG_LEN.neck - 2, 4.2, FIG_LEN.neck + 3); ctx.restore();
  ctx.save(); ctx.translate(j.head[0], j.head[1]); ctx.rotate(up + tilt); ctx.lineWidth = 0.9; ctx.strokeStyle = FIG_LINE;
  const lifts = f > 0 && st.style !== 'bald' && st.style !== 'buzz', hairs = figHair(st.style, r);
  if (lifts) {  // floating: a soft cloud over the crown and two smaller masses drifting either way (#927), in place of the tail or the loose hair
    const sway = Math.sin(ph) * 0.25 * f; ctx.save(); ctx.rotate(sway); ctx.fillStyle = hair;
    for (const [cx, cy, rx, ry, rot] of [[-1.5, -5 - 1.5 * f, 7.8, 3 + 2.2 * f, 0], [-4.5 + sway * 3, -7.5 - 3 * f, 4.5, 2.2 + 1.9 * f, -0.3], [2.2 - sway * 3, -8 - 3 * f, 3.7, 1.9 + 1.5 * f, 0.3]]) { ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, rot, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
  } else for (const d of hairs.slice(1)) { figPath(ctx, d); ctx.fillStyle = hair; ctx.fill(); ctx.stroke(); }  // a tail, a bun or loose hair, behind
  const skull = `M ${-r} 0 C ${-r} ${-r * 1.1} ${r * 0.9} ${-r * 1.15} ${r * 0.95} -1.2 L ${r + 1.2 + n} ${1.2 + n * 0.3} L ${r + 0.4} 2.2 C ${r + 0.3} 3.6 ${r - 0.4} ${r * 0.9} ${r * 0.35} ${r * 1.05} C -1 ${r * 1.1} -3 ${r * 0.6} -3.4 ${r * 0.5} C ${-r} 3 ${-r} 1.5 ${-r} 0 Z`;
  figPath(ctx, skull); ctx.fillStyle = skin; ctx.fill(); ctx.stroke();
  if (st.style === 'bald') { ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.beginPath(); ctx.ellipse(1, -r * 0.7, 2.4, 1.1, -0.3, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = figShade(skin, 0.8); ctx.beginPath(); ctx.ellipse(-1.2, 0.8, 1.3, 1.8, 0, 0, Math.PI * 2); ctx.fill();  // the ear
  ctx.fillStyle = hair;
  if (st.style === 'curls' && !lifts) for (const [cx, cy, cr] of FIG_CURLS) { ctx.beginPath(); ctx.arc(cx, cy, cr, 0, Math.PI * 2); ctx.fill(); }
  else if (hairs[0] && !(lifts && st.style !== 'curls')) { ctx.save(); if (st.style === 'buzz') ctx.globalAlpha = 0.7; figPath(ctx, hairs[0]); ctx.fill(); if (st.style !== 'buzz') ctx.stroke(); ctx.restore(); }
  else if (lifts) { figPath(ctx, figHair('buzz', r)[0]); ctx.fill(); }  // the hair close at the roots under the floating mass
  ctx.fillStyle = hair;  // facial hair
  if (st.face === 'beard') { ctx.beginPath(); ctx.moveTo(-1.2, 3); ctx.quadraticCurveTo(-0.5, r * 1.25, r * 0.4, r * 1.15); ctx.quadraticCurveTo(r * 0.95, r * 0.95, r + 0.2, 3.4); ctx.lineTo(r * 0.5, 4.6); ctx.lineTo(0.6, 3.2); ctx.closePath(); ctx.fill(); }
  if (st.face === 'beard' || st.face === 'moustache') ctx.fillRect(r * 0.5, 2.8, r * 0.5, 1.1);
  if (st.face === 'stubble') { ctx.save(); ctx.globalAlpha = 0.35; ctx.beginPath(); ctx.moveTo(-1, 3); ctx.quadraticCurveTo(0, r * 1.15, r * 0.4, r * 1.05); ctx.quadraticCurveTo(r * 0.95, r * 0.9, r + 0.2, 3.2); ctx.lineTo(0.6, 2.8); ctx.closePath(); ctx.fill(); ctx.restore(); }
  const ex = r * 0.62, ey = -0.6;  // the eye
  ctx.fillStyle = '#14171c'; ctx.strokeStyle = '#14171c'; ctx.lineCap = 'round';
  if (mood === 'hurt') { ctx.lineWidth = 0.9; figSeg(ctx, [[ex - 1.1, ey - 0.5], [ex + 0.2, ey + 0.1], [ex - 0.9, ey + 0.6]]); }  // screwed shut
  else if (mood === 'good') { ctx.lineWidth = 0.9; ctx.beginPath(); ctx.arc(ex, ey + 0.5, 1, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); }  // smiling eyes
  else { ctx.beginPath(); ctx.ellipse(ex, ey, 0.8, 1, 0, 0, Math.PI * 2); ctx.fill(); if (mood === 'low') { ctx.fillStyle = figShade(skin, 0.85); ctx.fillRect(ex - 1.2, ey - 1.4, 2.4, 1.3); } }  // a heavy lid when low
  ctx.strokeStyle = figShade(hair, 0.9); ctx.lineWidth = st.brow; ctx.beginPath();  // the brow: raised inside when low, pulled down when hurt
  if (mood === 'low') { ctx.moveTo(r * 0.3, -2); ctx.lineTo(r * 0.95, -2.7); } else if (mood === 'hurt') { ctx.moveTo(r * 0.3, -2.6); ctx.lineTo(r * 0.95, -1.8); }
  else if (mood === 'good') { ctx.moveTo(r * 0.3, -2.4); ctx.quadraticCurveTo(r * 0.62, -3, r * 0.95, -2.4); } else { ctx.moveTo(r * 0.3, -2.2); ctx.lineTo(r * 0.95, -2.1); }
  ctx.stroke();
  if (st.face !== 'beard') {  // the mouth: a grin, turned down, a grimace with the teeth set, or flat
    const mx = r * 0.45, my = 3.9; ctx.strokeStyle = '#3a1f1a'; ctx.lineWidth = 0.8; ctx.beginPath();
    if (mood === 'good') { ctx.moveTo(mx - 0.6, my - 0.9); ctx.quadraticCurveTo(mx + 0.4, my + 1.3, r + 0.3, my - 0.6); ctx.stroke(); }
    else if (mood === 'low') { ctx.moveTo(mx - 0.2, my + 0.9); ctx.quadraticCurveTo(mx + 0.6, my - 0.6, r * 0.98, my + 0.5); ctx.stroke(); }
    else if (mood === 'hurt') { ctx.fillStyle = '#3a1f1a'; figPath(ctx, `M ${mx - 0.2} ${my - 0.4} L ${r} ${my - 0.6} L ${r - 0.2} ${my + 0.9} L ${mx} ${my + 0.7} Z`); ctx.fill(); ctx.fillStyle = '#e9e4da'; ctx.fillRect(mx + 0.4, my - 0.3, r - mx - 0.9, 0.6); }
    else { ctx.moveTo(mx, my); ctx.lineTo(r * 0.95, my - 0.1); ctx.stroke(); }
  }
  if (look.cap) figCapSide(ctx, r, look.cap);
  ctx.restore();
}
const FIG_GROUNDED = ['stand', 'walk', 'sit', 'strap', 'work', 'work-sit'];  // the postures with their feet (or seat) on the deck, which cast a shadow

// The joint angles of a person's posture at a frame, for a figure facing right (a figure facing left is the same drawn mirrored).
// hip is how high the hip is above the floor; rot leans the whole body (0 upright, negative back, -pi/2 lying with the head to the left).
function figPose(name, frame, frames, float = 0, press = 0) {  // float: how far the flip's float has built, 0 to 1 (the strap pose); press: the hard burn's g on the couch, 0 to 1 (#1450)
  const ph = Math.PI * 2 * frame / frames, S = Math.sin, wave = S(ph);
  const base = { hip: 36, rot: 0, arms: [0.1, 0.15, -0.1, 0.05], legs: [0.04, 0, -0.04, 0], head: 0, squash: 1, strap: 0 };
  switch (name) {
    case 'couch': { const P = press; return { ...base, hip: 10 - 1.5 * P, rot: -1.57, arms: [1.3 + 0.25 * P, 2.3 + 0.3 * P, 1.2 + 0.25 * P, 2.2 + 0.3 * P], legs: [1.57, 1.57, 1.52, 1.6], squash: 0.95 - 0.1 * P, strap: 1, head: -0.12 * P || 0 }; }  // pressed into the pad by the g (#1450, approved over the mockup 2026-12-07)  // flat on the back on the couch's pad, face up toward the nose, the head to the left (#972)
    case 'stand': return { ...base, arms: [0.1 + wave * 0.05, 0.2, -0.1 - wave * 0.05, 0.1], squash: 1 + wave * 0.01 };
    case 'walk': return { ...base, rot: 0.05, arms: [-wave * 0.45, -wave * 0.45 + 0.45, wave * 0.45, wave * 0.45 + 0.45], legs: [wave * 0.42, wave * 0.42 - 0.75 * Math.max(0, S(ph + 1.5)), -wave * 0.42, -wave * 0.42 - 0.75 * Math.max(0, S(ph + 4.6))], hip: 35 - Math.abs(wave) * 1.2 };  // a short stride, the knee bending as the foot comes through
    case 'climb': return { ...base, arms: [2.55 + wave * 0.4, 3.0 + wave * 0.2, 2.55 - wave * 0.4, 3.0 - wave * 0.2], legs: [0.35 + wave * 0.45, -0.25 + wave * 0.35, 0.35 - wave * 0.45, -0.25 - wave * 0.35], hip: 36 + wave * 2 };  // hand over hand on the rungs, a knee up as the other reaches
    case 'sit': { const k = wave * 0.08; return { ...base, hip: 18, rot: -0.06, arms: [0.35 + k, 1.5 + k, 0.25 - k, 1.4 - k], legs: [1.57, 0, 1.5, -0.05], head: 0.1 }; }  // the hands on the thighs
    case 'work': return { ...base, arms: [0.55 + wave * 0.08, 1.75 + wave * 0.2, 0.45 - wave * 0.08, 1.65 - S(ph + 1) * 0.15], head: 0.08 };  // the elbows bent, the forearms on the panel, working
    case 'work-sit': return { ...base, hip: 18, rot: -0.04, arms: [0.6 + wave * 0.08, 1.7 + wave * 0.2, 0.5 - wave * 0.08, 1.6 - S(ph + 1) * 0.15], legs: [1.57, 0, 1.5, -0.05], head: 0.12 };
    case 'bunk': return { ...base, hip: 5, rot: -1.57, arms: [1.4, 1.5, 1.3, 1.5], legs: [1.57, 1.57, 1.5, 1.62], head: 0 };
    case 'strap': {  // seated in a jump seat, the hands on the harness; as the float builds the arms and the legs lift and drift against the straps (#927)
      const f = float, d = wave * f;
      return { ...base, hip: 18 + f * 2 + d * 1.5, rot: -0.06, arms: [0.5 + f * 1.8 + d * 0.25, 1.2 + f * 1.4 - d * 0.2, 0.4 + f * 1.6 - d * 0.2, 1.1 + f * 1.3 + d * 0.15],
        legs: [1.57 - f * 0.6 + d * 0.1, -0.1 + f * 0.4, 1.5 - f * 0.5 - d * 0.1, -0.1 + f * 0.3], head: 0.1 - f * 0.15, strap: 1 };
    }
    case 'tether': return { ...base, hip: 70 + wave * 3, rot: 1.25, arms: [2.1, 1.4, 1.0, 1.6], legs: [-1.4 + wave * 0.25, -1.6 + S(ph + 1) * 0.3, -1.2 + S(ph + 2) * 0.25, -1.0 + S(ph * 2) * 0.3], head: 0.1 };
  }
  return null;
}

// Sitting low (#1023): pose.seat is the height of what a seated person sits on, in world units over the deck, when it is under the seat the sit
// pose is drawn for (FIG_SEAT, the bench's and a chair's), as the bottom bunk's mattress is. The hip goes down by the difference, the knees come
// up and the feet are drawn back under them, still on the deck. figLowHip: the hip's height in the figure's units, or null for an ordinary seat.
const FIG_SEAT = 23;
const figLowHip = pose => (pose.name === 'sit' && pose.seat !== undefined && pose.seat < FIG_SEAT ? Math.max(2, FIG_VIEW.seatHip - (FIG_SEAT - pose.seat) / FIG_SCALE) : null);
function figSitLow(q, hip) {
  const leg = a1 => { const knee = hip - Math.cos(a1) * FIG_LEN.thigh; return [a1, -Math.acos(Math.max(-1, Math.min(1, (knee - 4.5) / FIG_LEN.shin)))]; };  // the foot as high as on a bench
  return { ...q, hip, legs: [...leg(2.5), ...leg(2.4)] };  // under 10, figJoints leaves the hip where it is
}

// The joints of a pose. A standing pose's hip is measured on the old 36-unit legs, so it is moved up by what the longer legs add; a seated
// one (hip between 10 and 30) is raised 5.5 to sit the longer thigh on the seat; a sleeper's stays on the mattress.
// figHipH: the hip's drawn height from a pose (q.hipH, when the motion layer blends it, else from q.hip).
function figHipH(q) { const leg = FIG_LEN.thigh + FIG_LEN.shin + FIG_LEN.ankle; return q.hipH !== undefined ? q.hipH : q.hip >= 30 ? q.hip + leg - 36 : q.hip > 10 ? q.hip + 5.5 : q.hip; }
function figJoints(q) {
  const S = Math.sin, C = Math.cos, L = FIG_LEN, hipH = figHipH(q);
  const c = C(q.rot), s = S(q.rot), hip = [0, -hipH], at = (dx, dy) => [hip[0] + dx * c - dy * s, hip[1] + dx * s + dy * c];
  const torso = L.torso * q.squash, shoulder = at(0.5, 3 - torso);
  const limb = (from, a1, a2, l1, l2) => { const e = [from[0] + S(a1) * l1, from[1] + C(a1) * l1]; return [from, e, [e[0] + S(a2) * l2, e[1] + C(a2) * l2], a1, a2]; };
  return { hip, rot: q.rot, neck: at(0, -torso), mid: at(0, -torso * 0.5), head: at(S(q.head) * 2, -torso - L.neck - L.head), perp: [c, s],
    armF: limb(shoulder, q.arms[0], q.arms[1], L.upperArm, L.foreArm), armB: limb(shoulder, q.arms[2], q.arms[3], L.upperArm, L.foreArm),
    legF: limb(hip, q.legs[0], q.legs[1], L.thigh, L.shin), legB: limb(hip, q.legs[2], q.legs[3], L.thigh, L.shin) };
}

function figCat(ctx, name, frame, frames) {
  const S = Math.sin, C = Math.cos, ph = Math.PI * 2 * frame / frames;
  const c = name === 'cat-walk' ? { y: -9, rot: 0, legs: [S(ph) * 0.7, S(ph + 2) * 0.7, S(ph + 1) * 0.7, S(ph + 3) * 0.7], tail: 0.3 }
    : name === 'cat-sit' ? { y: -14, rot: -0.9, legs: [0.9, 0.9, -0.3, -0.3], tail: S(ph) }
    : name === 'cat-sleep' ? { y: -7, rot: 0, legs: [1.5, 1.5, 1.4, 1.4], tail: 0 }
    : { y: -40, rot: S(ph) * 1.2, legs: [S(ph * 3) * 0.7, S(ph * 3 + 2) * 0.7, S(ph * 3 + 1) * 0.7, S(ph * 3 + 3) * 0.7], tail: S(ph * 2) };
  ctx.save(); ctx.translate(0, c.y); ctx.rotate(c.rot); ctx.strokeStyle = '#d98c3a'; ctx.lineCap = 'round'; ctx.lineWidth = 2.6;
  [[-8, 0], [-5, 1], [7, 2], [9, 3]].forEach(([lx], k) => figSeg(ctx, [[lx, 3], [lx + S(c.legs[k]) * 8, 3 + C(c.legs[k]) * 8]]));
  ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(-12, -1); ctx.quadraticCurveTo(-22, -4 + c.tail * 6, -24 + c.tail * 3, -12); ctx.stroke();
  ctx.fillStyle = '#e09a48'; ctx.beginPath(); ctx.ellipse(0, 0, 13, 6.5, 0, 0, Math.PI * 2); ctx.fill();
  figDot(ctx, 13, -4, 6, '#e09a48');
  ctx.beginPath(); ctx.moveTo(9, -8); ctx.lineTo(10, -14); ctx.lineTo(13, -9); ctx.moveTo(14, -9); ctx.lineTo(17, -14); ctx.lineTo(18, -7); ctx.fill();
  ctx.strokeStyle = '#a8662a'; ctx.lineWidth = 1.2; for (const sx of [-6, -1, 4]) figSeg(ctx, [[sx, -6], [sx + 1, -2]]);
  figDot(ctx, 16, -5, 1, '#101418'); ctx.restore();
  return { x: 0, y: c.y };
}

// ---- Seen from the front and from the back (#978) ----
// Standing, sitting and at work, a person can face you or the wall, not only left or right: the same lengths, hair styles, faces and moods as
// in profile. The frame: the feet's middle at the origin, up -y, the person's left on -x. Limbs are drawn as one stroked line each, the
// outline first, so the joints do not show.
const FIG_VIEW = { shoulder: 8.6, waist: 6.2, hip: 6.6, legGap: 3.3, seatHip: 23.5 };
const FIG_FACING = ['stand', 'sit', 'work', 'work-sit'];  // the poses that can face you or the wall; the rest are always side-on
const FIG_VIEW_ARMS = {  // each arm: [side, the upper arm's angle out from straight down, the forearm's, length scale]; a negative angle turns in
  stand: [[-1, 0.16, 0.02], [1, 0.16, 0.02]],
  sit: [[-1, 0.22, -1.25, 0.9], [1, 0.22, -1.25, 0.9]],  // the forearms in, on the table
  work: [[-1, 0.45, -2.3, 0.85], [1, 0.45, -2.3, 0.85]],  // from behind: the hands on the panel at chest height
};
// What a port's people wear and carry (#940): look.cap = { col, band } is a peaked cap, its crown in col and its band in the port owner's colour;
// look.carry is what is held in the front hand ('slate', 'seal' for the seal gun, 'papers'), look.trim the owner's colour on the seal gun's roll.
// Drawn as the parts are: filled, the top lit and the side in shade, outlined. In the figure's own units, at the hand (x, y).
function figCarry(ctx, kind, x, y, trim) {
  ctx.save(); ctx.translate(x, y); ctx.lineWidth = 0.9; ctx.strokeStyle = FIG_LINE;
  const part = (d, col) => { figPath(ctx, d); ctx.fillStyle = col; ctx.fill(); ctx.stroke(); };
  if (kind === 'slate') {  // a tablet in a rubber case, its screen lit, held upright by its edge
    part('M -3.6 -7 L 3.6 -7 L 4.2 -6.4 L 4.2 4.4 L 3.6 5 L -3.6 5 L -4.2 4.4 L -4.2 -6.4 Z', '#2e3640');
    ctx.fillStyle = figShade('#2e3640', 1.3); ctx.fillRect(-3.6, -6.6, 7.2, 0.8);  // its top edge catches the light
    ctx.fillStyle = '#7fb0c4'; ctx.fillRect(-2.8, -5.4, 5.6, 8.4);  // the screen
    ctx.fillStyle = '#4a7a90'; for (const ly of [-3.8, -2.2, -0.6, 1]) ctx.fillRect(-2.2, ly, 4.4, 0.5);  // the manifest's lines
  } else if (kind === 'papers') {  // the ship's papers in a folder, a sheet showing over its edge
    part('M -4 -6 L 3.4 -6 L 4 -5.4 L 4 4.4 L -4 4.4 Z', '#8a7a58');
    part('M -3 -7.2 L 3 -7.2 L 3 -5 L -3 -5 Z', '#d6cdb2');
    ctx.fillStyle = figShade('#8a7a58', 1.2); ctx.fillRect(-3.8, -5.6, 7.6, 0.8);
  } else if (kind === 'seal') {  // the seal gun: the body forward of the grip, its nozzle, and the roll of seals on top in the owner's colour
    part('M -3 -3.4 L 7.6 -3.4 C 8.6 -3.4 9 -2.6 9 -1.6 L 9 0.6 L -3 0.6 Z', '#565c64');
    ctx.fillStyle = figShade('#565c64', 1.25); ctx.fillRect(-2.6, -3, 11, 0.8);
    part('M -1.8 0.6 L 1.4 0.6 L 2 6 L -1.2 6 Z', '#33373d');  // the grip in the hand
    part('M 9 -2.6 L 11.4 -2.4 L 11.4 -0.2 L 9 0 Z', '#26292e');  // the nozzle
    part('M 0.6 -6 L 6 -6 L 6 -3.4 L 0.6 -3.4 Z', trim || '#ff8a4a');
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(4.6, -5.8, 1.2, 2.2);  // the roll's shaded end
  }
  ctx.restore();
}
// The work's tool (#1451), in the figure's frame: the driver, the ladle and the scanner in the front hand along the forearm (armF: figJoints'
// limb, the hand at [2], the forearm's angle at [4]); the slate in the back hand, upright at the chest, its list ticked from the key after the tap.
function workTool(ctx, kind, armF, armB, lit) {
  const tool = WORK[kind].tool, part = (x, y, w, h, col) => { ctx.fillStyle = col; ctx.fillRect(x, y, w, h); ctx.strokeRect(x, y, w, h); };
  ctx.save(); ctx.lineWidth = 0.9; ctx.strokeStyle = FIG_LINE;
  if (tool === 'slate') {
    ctx.translate(armB[2][0] + 2, armB[2][1] - 3);
    part(-1, -8, 3.4, 13, '#2e3640'); ctx.fillStyle = '#7fb0c4'; ctx.fillRect(-0.4, -7, 2.2, 11);
    const ticked = lit ? 2 : 1;
    for (let k = 0; k < 3; k++) { ctx.fillStyle = k < ticked ? '#3f8a5a' : '#4a7a90'; ctx.fillRect(0, -5.6 + k * 3, 1.4, 0.8); }  // the list's lines, the done ones green
  } else {
    ctx.translate(armF[2][0], armF[2][1]); ctx.rotate(-armF[4]);
    if (tool === 'driver') { part(-1.6, -1, 3.2, 6, '#d8762a'); ctx.fillStyle = '#c9ced6'; ctx.fillRect(-0.5, 5, 1, 6); }  // the handle in the fist, the shaft past the fingers
    else if (tool === 'ladle') { ctx.fillStyle = '#9aa2ab'; ctx.fillRect(-0.6, -2, 1.2, 15); ctx.beginPath(); ctx.ellipse(0, 14, 2.6, 1.6, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }  // down into the pot
    else if (tool === 'scanner') { part(-2.2, 1, 4.4, 8, '#e8ecef'); ctx.fillStyle = lit ? '#7fe0a0' : '#3a8a5a'; ctx.fillRect(-1.2, 7, 2.4, 1.4); }  // its lamp lit while it reads
  }
  ctx.restore();
}
// The peaked cap in profile, in the head's frame (its middle at the origin, the face +x): the crown over the hair, the band, the peak over the eyes.
function figCapSide(ctx, r, cap) {
  const band = -r * 0.42, top = -r - 3.4;
  ctx.lineWidth = 0.9; ctx.strokeStyle = FIG_LINE;
  figPath(ctx, `M ${-r - 1} ${band + 0.6} L ${-r - 2} ${top + 1.6} Q 0 ${top - 1.6} ${r + 1.8} ${top + 1.2} L ${r + 0.6} ${band} Z`); ctx.fillStyle = cap.col; ctx.fill(); ctx.stroke();
  ctx.fillStyle = figShade(cap.col, 1.25); ctx.fillRect(-r - 0.8, top + 0.6, r * 2, 1);  // the crown's top lit
  figPath(ctx, `M ${-r - 1} ${band - 2.2} L ${r + 0.8} ${band - 2.4} L ${r + 0.6} ${band - 0.2} L ${-r - 1} ${band + 0.2} Z`); ctx.fillStyle = cap.band; ctx.fill(); ctx.stroke();
  figPath(ctx, `M ${r - 1} ${band - 0.2} L ${r + 5.4} ${band + 1.6} L ${r - 1} ${band + 1.9} Z`); ctx.fillStyle = '#1a1c20'; ctx.fill(); ctx.stroke();  // the peak
}
// The cap from the front or from behind, in the head's frame (rx, ry its half-width and height): the crown flaring a little over the band, the band,
// and from the front the peak and the badge.
function figCapView(ctx, rx, ry, cap, back) {
  const top = -ry - 3.4, band = -ry * 0.42;
  ctx.lineWidth = 0.9; ctx.strokeStyle = FIG_LINE;
  figPath(ctx, `M ${-rx - 1.2} ${band} L ${-rx - 2.4} ${top + 1.4} Q 0 ${top - 1.8} ${rx + 2.4} ${top + 1.4} L ${rx + 1.2} ${band} Z`); ctx.fillStyle = cap.col; ctx.fill(); ctx.stroke();
  ctx.fillStyle = figShade(cap.col, 1.25); ctx.fillRect(-rx - 1.2, top + 0.8, rx * 2 + 2.4, 1);
  figPath(ctx, `M ${-rx - 1.2} ${band - 2.2} L ${rx + 1.2} ${band - 2.2} L ${rx + 1.2} ${band} L ${-rx - 1.2} ${band} Z`); ctx.fillStyle = cap.band; ctx.fill(); ctx.stroke();
  if (back) return;
  figPath(ctx, `M ${-rx - 0.6} ${band} Q 0 ${band + 3.4} ${rx + 0.6} ${band} Z`); ctx.fillStyle = '#1a1c20'; ctx.fill(); ctx.stroke();  // the peak
  ctx.fillStyle = '#a89660'; ctx.fillRect(-1, top + 2.4, 2, 2);  // the badge
}
function figViewLimb(ctx, pts, ws, col) {
  for (const [c, add] of [[FIG_LINE, 1.8], [col, 0]]) for (let i = 1; i < pts.length; i++) { ctx.strokeStyle = c; ctx.lineWidth = ws[i - 1] + add; figSeg(ctx, [pts[i - 1], pts[i]]); }
}
function figFrontHead(ctx, cx, cy, look, st) {
  const r = FIG_LEN.head, skin = look.skin || '#c9a98a', hair = look.hair || '#3a2f28', mood = look.mood, rx = r * 0.86, ry = r * 1.04;
  ctx.save(); ctx.translate(cx, cy + (mood === 'low' ? 1.2 : 0)); ctx.lineWidth = 0.9; ctx.strokeStyle = FIG_LINE;
  ctx.fillStyle = hair;  // long hair behind the head
  if (st.style === 'loose') { ctx.beginPath(); ctx.roundRect(-rx - 1.6, -ry * 0.6, rx * 2 + 3.2, ry * 1.9, 3); ctx.fill(); ctx.stroke(); }
  if (st.style === 'tail') { ctx.beginPath(); ctx.ellipse(0, -0.5, rx + 1.2, ry + 0.6, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
  for (const sx of [-1, 1]) { ctx.fillStyle = figShade(skin, 0.85); ctx.beginPath(); ctx.ellipse(sx * rx, 0.6, 1.4, 2, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }  // the ears
  ctx.fillStyle = skin; ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = 'rgba(0,0,0,0.08)'; ctx.beginPath(); ctx.ellipse(-rx * 0.5, 0.5, rx * 0.45, ry * 0.85, 0, 0, Math.PI * 2); ctx.fill();  // the shaded side
  ctx.fillStyle = hair;
  if (['crop', 'tail', 'loose', 'bun'].includes(st.style)) {  // the crown and the fringe
    ctx.beginPath(); ctx.ellipse(0, -ry * 0.42, rx + 0.7, ry * 0.72, 0, Math.PI, Math.PI * 2); ctx.lineTo(rx + 0.6, -1.2);
    ctx.quadraticCurveTo(rx * 0.3, -ry * 0.55, -rx * 0.2, -ry * 0.5); ctx.quadraticCurveTo(-rx * 0.7, -ry * 0.45, -rx - 0.6, -1); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  if (st.style === 'bun') { ctx.beginPath(); ctx.arc(0, -ry - 2.2, 3.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
  if (st.style === 'curls') for (let a = Math.PI * 0.95; a <= Math.PI * 2.05; a += Math.PI / 7) { ctx.beginPath(); ctx.arc(Math.cos(a) * (rx + 0.6), -1 + Math.sin(a) * (ry + 0.4), 2.7, 0, Math.PI * 2); ctx.fill(); }
  if (st.style === 'buzz') { ctx.save(); ctx.globalAlpha = 0.7; ctx.beginPath(); ctx.ellipse(0, -ry * 0.35, rx + 0.2, ry * 0.68, 0, Math.PI, Math.PI * 2); ctx.closePath(); ctx.fill(); ctx.restore(); }
  if (st.style === 'bald') { ctx.fillStyle = 'rgba(255,255,255,0.2)'; ctx.beginPath(); ctx.ellipse(1.2, -ry * 0.62, 2.2, 1, -0.2, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = hair;  // facial hair
  if (st.face === 'beard') { ctx.beginPath(); ctx.moveTo(-rx, 1); ctx.quadraticCurveTo(-rx, ry + 1.6, 0, ry + 1.4); ctx.quadraticCurveTo(rx, ry + 1.6, rx, 1); ctx.lineTo(rx * 0.7, 2.4); ctx.quadraticCurveTo(0, 6.2, -rx * 0.7, 2.4); ctx.closePath(); ctx.fill(); }
  if (st.face === 'beard' || st.face === 'moustache') { ctx.beginPath(); ctx.ellipse(0, 3.1, 2.6, 0.9, 0, 0, Math.PI * 2); ctx.fill(); }
  if (st.face === 'stubble') { ctx.save(); ctx.globalAlpha = 0.3; ctx.beginPath(); ctx.ellipse(0, 3.4, rx * 0.85, ry * 0.6, 0, 0, Math.PI); ctx.fill(); ctx.restore(); }
  ctx.strokeStyle = figShade(skin, 0.7); ctx.lineWidth = 0.8; figSeg(ctx, [[0.4, -0.6], [0.8, 1.4 + st.nose * 0.4], [-0.3, 1.6 + st.nose * 0.4]]);  // the nose, longer as the profile's is bigger
  ctx.lineCap = 'round';
  for (const sx of [-1, 1]) {  // the eyes and brows by mood, as in profile, mirrored
    const ex = sx * 2.6, ey = -1.2, bin = sx * 1.2, bout = sx * 4;
    ctx.fillStyle = '#14171c'; ctx.strokeStyle = '#14171c';
    if (mood === 'hurt') { ctx.lineWidth = 0.8; figSeg(ctx, [[ex - sx * 0.9, ey - 0.5], [ex + sx * 0.3, ey], [ex - sx * 0.9, ey + 0.5]]); }
    else if (mood === 'good') { ctx.lineWidth = 0.8; ctx.beginPath(); ctx.arc(ex, ey + 0.5, 0.9, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); }
    else { ctx.beginPath(); ctx.ellipse(ex, ey, 0.75, 0.95, 0, 0, Math.PI * 2); ctx.fill(); if (mood === 'low') { ctx.fillStyle = figShade(skin, 0.85); ctx.fillRect(ex - 1.1, ey - 1.3, 2.2, 1.2); } }
    ctx.strokeStyle = figShade(hair, 0.9); ctx.lineWidth = st.brow; ctx.beginPath();
    if (mood === 'low') { ctx.moveTo(bin, -3.3); ctx.lineTo(bout, -2.6); } else if (mood === 'hurt') { ctx.moveTo(bin, -2.4); ctx.lineTo(bout, -3.1); }
    else if (mood === 'good') { ctx.moveTo(bin, -2.9); ctx.quadraticCurveTo((bin + bout) / 2, -3.5, bout, -2.8); } else { ctx.moveTo(bin, -2.8); ctx.lineTo(bout, -2.8); }
    ctx.stroke();
  }
  if (st.face !== 'beard') {  // the mouth
    const my = 4.1; ctx.strokeStyle = '#3a1f1a'; ctx.lineWidth = 0.8; ctx.beginPath();
    if (mood === 'good') { ctx.moveTo(-2.2, my - 0.6); ctx.quadraticCurveTo(0, my + 1.6, 2.2, my - 0.6); ctx.stroke(); }
    else if (mood === 'low') { ctx.moveTo(-1.8, my + 0.6); ctx.quadraticCurveTo(0, my - 0.7, 1.8, my + 0.6); ctx.stroke(); }
    else if (mood === 'hurt') { ctx.fillStyle = '#3a1f1a'; ctx.beginPath(); ctx.roundRect(-2.2, my - 0.8, 4.4, 1.8, 0.6); ctx.fill(); ctx.fillStyle = '#e9e4da'; ctx.fillRect(-1.8, my - 0.3, 3.6, 0.6); }
    else { ctx.moveTo(-1.6, my); ctx.lineTo(1.6, my); ctx.stroke(); }
  }
  if (look.cap) figCapView(ctx, rx, ry, look.cap, false);
  ctx.restore();
}
// From behind the hair covers the head: curls, a bun, a tail tied with a band, loose hair to the shoulders; the ears either side.
function figBackHead(ctx, cx, cy, look, st) {
  const r = FIG_LEN.head, skin = look.skin || '#c9a98a', hair = look.hair || '#3a2f28', rx = r * 0.86, ry = r * 1.04;
  ctx.save(); ctx.translate(cx, cy); ctx.lineWidth = 0.9; ctx.strokeStyle = FIG_LINE;
  for (const sx of [-1, 1]) { ctx.fillStyle = figShade(skin, 0.85); ctx.beginPath(); ctx.ellipse(sx * rx, 0.6, 1.4, 2, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
  ctx.fillStyle = skin; ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = hair;
  if (st.style === 'curls') for (let a = 0; a < Math.PI * 2; a += Math.PI / 6) { ctx.beginPath(); ctx.arc(Math.cos(a) * rx * 0.7, -1.4 + Math.sin(a) * ry * 0.7, 3, 0, Math.PI * 2); ctx.fill(); }
  else if (st.style !== 'bald') {
    ctx.save(); if (st.style === 'buzz') ctx.globalAlpha = 0.7;
    ctx.beginPath(); ctx.ellipse(0, -0.8, rx + 0.6, ry + 0.2, 0, Math.PI * 0.95, Math.PI * 2.05); ctx.quadraticCurveTo(0, ry * 0.75, -rx - 0.6, 1); ctx.closePath(); ctx.fill(); if (st.style !== 'buzz') ctx.stroke(); ctx.restore();
  }
  if (st.style === 'bun') { ctx.beginPath(); ctx.arc(0, -ry + 0.5, 3.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
  if (st.style === 'tail') { ctx.beginPath(); ctx.moveTo(-1.6, 1); ctx.quadraticCurveTo(-2.4, 8, 0, 12); ctx.quadraticCurveTo(2.4, 8, 1.6, 1); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#c84a3a'; ctx.fillRect(-1.5, 1.5, 3, 1.1); }
  if (st.style === 'loose') { ctx.beginPath(); ctx.roundRect(-rx - 1, -1, rx * 2 + 2, ry * 1.6, 2.5); ctx.fill(); ctx.stroke(); }
  if (look.cap) figCapView(ctx, rx, ry, look.cap, true);
  ctx.restore();
}
// The torso face-on, the hip's middle at (0, -hipH): from the front the zip, buckle, pocket and the collar's V; from the back the collar and
// a name strip across the shoulders.
function figViewTorso(ctx, hipH, col, build, back) {
  const T = FIG_LEN.torso, S = FIG_VIEW.shoulder * build, W = FIG_VIEW.waist * build, H = FIG_VIEW.hip * build, y0 = -hipH, yT = y0 - T;
  const d = `M ${-H} ${y0 + 2} C ${-W - 0.6} ${y0 - 8} ${-W - 0.4} ${y0 - 14} ${-S + 0.4} ${yT + 5} C ${-S} ${yT + 1} ${-S + 2} ${yT - 0.6} -4 ${yT - 0.8} L 4 ${yT - 0.8} C ${S - 2} ${yT - 0.6} ${S} ${yT + 1} ${S - 0.4} ${yT + 5} C ${W + 0.4} ${y0 - 14} ${W + 0.6} ${y0 - 8} ${H} ${y0 + 2} Z`;
  figPath(ctx, d); ctx.fillStyle = col; ctx.fill();
  ctx.save(); ctx.clip();
  ctx.fillStyle = figShade(col, 0.8); ctx.fillRect(-S - 1, yT - 2, 3.4, T + 6);  // the shaded side
  ctx.fillStyle = figShade(col, 1.12); ctx.fillRect(S - 3, yT + 4, 2.2, T - 10);
  ctx.fillStyle = figShade(col, 0.5); ctx.fillRect(-S - 1, y0 - 1.2, S * 2 + 2, 2.6);  // the belt
  if (!back) {
    ctx.fillStyle = '#9aa3ad'; ctx.fillRect(-1.3, y0 - 1.1, 2.6, 2.4);
    ctx.strokeStyle = figShade(col, 0.62); ctx.lineWidth = 0.7; figSeg(ctx, [[0.3, yT + 2], [0.3, y0 - 1.4]]); figSeg(ctx, [[1.8, yT + 12], [5.2, yT + 12]]);
    ctx.fillStyle = figShade(col, 0.72); figPath(ctx, `M -3.6 ${yT - 0.8} L 0 ${yT + 4} L 3.6 ${yT - 0.8} Z`); ctx.fill();
  } else { ctx.fillStyle = figShade(col, 0.72); ctx.fillRect(-3.8, yT - 0.8, 7.6, 2.2); ctx.fillStyle = figShade(col, 0.66); ctx.fillRect(-4, yT + 7, 8, 3); }
  ctx.restore();
  figPath(ctx, d); ctx.lineWidth = 0.9; ctx.strokeStyle = FIG_LINE; ctx.stroke();
}
function figViewLegs(ctx, hipH, col, boot, build, seated, low, lift = null, sway = 0) {  // low: on a low seat, the knees up over the hip (figLowHip); lift: on a ladder, how far each foot is up a rung (0 to 1, left and right); sway: the hips moved over, the feet where they were
  for (const sx of [-1, 1]) {
    const up = lift ? lift[sx < 0 ? 0 : 1] : 0, hx = sx * FIG_VIEW.legGap * build, fx = hx * (seated ? 1.15 : 1.08), knee = low ? [hx * 1.4, -hipH - 10] : seated ? [fx, -hipH + 4] : [hx * 1.05, -hipH + FIG_LEN.thigh - up * FIG_CLIMB.knee], fy = -up * FIG_CLIMB.foot;
    figViewLimb(ctx, [[hx + sway, -hipH], [knee[0] + sway / 2, knee[1]], [fx, fy - 3.8]], [(seated ? 8.2 : 7.6) * build, 5.4 * build], col);  // seated, the thigh comes toward you, short
    figPath(ctx, `M ${fx - 2.8} ${fy - 4.4} L ${fx + 2.8} ${fy - 4.4} L ${fx + 3.6} ${fy} L ${fx - 3.6} ${fy} Z`); ctx.fillStyle = boot; ctx.fill(); ctx.lineWidth = 0.9; ctx.strokeStyle = FIG_LINE; ctx.stroke();
  }
}
// Climbing, seen from behind, facing the ladder: each hand in turn reaches up a rung while the other pulls, and the opposite foot steps up
// (figView). `s` is where the cycle is, -1 to 1. The arms as FIG_VIEW_ARMS has them: [side, upper arm, forearm, length], up being PI.
const FIG_CLIMB = { knee: 11, foot: 13, reach: [Math.PI - 0.25, Math.PI - 0.05], pull: [Math.PI - 1.45, Math.PI + 0.75] };
const figClimbArms = s => [-1, 1].map(sx => { const t = (1 + sx * s) / 2, [r1, r2] = FIG_CLIMB.reach, [p1, p2] = FIG_CLIMB.pull; return [sx, p1 + (r1 - p1) * t, p2 + (r2 - p2) * t, 1]; });
const figClimbLift = s => [-1, 1].map(sx => Math.max(0, -sx * s));  // the foot opposite the reaching hand
function figViewArms(ctx, hipH, col, glove, build, arms, back, wave) {  // returns where each hand is
  const y = -hipH - FIG_LEN.torso + 3, at = (p, a, l) => [p[0] + Math.sin(a) * l, p[1] + Math.cos(a) * l], hands = [];
  for (const [sx, a1, a2, k = 1] of arms) {
    const sh = [sx * (FIG_VIEW.shoulder * build - 1.6), y], el = at(sh, sx * a1, FIG_LEN.upperArm * k), wr = at(el, sx * (a2 + wave * sx * 0.12), FIG_LEN.foreArm * k);
    figViewLimb(ctx, [sh, el, wr], [5.4 * build, 4.4 * build], (back ? sx > 0 : sx < 0) ? figShade(col, 0.88) : col);
    ctx.fillStyle = glove; ctx.beginPath(); ctx.ellipse(wr[0], wr[1] + 1, 2.2, 2.6, 0, 0, Math.PI * 2); ctx.fill(); ctx.lineWidth = 0.9; ctx.strokeStyle = FIG_LINE; ctx.stroke();
    hands.push(wr);
  }
  return hands;
}
const FIG_CARRY_ARM = [1, 0.3, -1.3, 0.95];  // facing you, the arm that carries something bent to hold it at the chest
// A person facing you ('front') or the wall ('back'), standing, seated, or at work (the hands at the panel, seated or not); from behind, also on a
// ladder (climb). pose.va, when set, is the arms to draw (the motion layer's, motionStep) in place of the posture's own. Returns the tap
// point, the head and the foot in the person's own frame.
function figView(ctx, pose, look, frames) {
  const st = figStyle(look), b = st.build, col = look.color, seated = pose.name === 'sit' || pose.name === 'work-sit', back = pose.view === 'back', climb = pose.name === 'climb', s = climb ? Math.sin(Math.PI * 2 * pose.frame / frames) : 0;
  const low = figLowHip(pose), hipH = low !== null ? low : seated ? FIG_VIEW.seatHip : FIG_LEN.thigh + FIG_LEN.shin + FIG_LEN.ankle, neck = -hipH - FIG_LEN.torso, headY = neck - FIG_LEN.neck - FIG_LEN.head;
  const arms0 = pose.va ? pose.va : climb ? figClimbArms(s) : FIG_VIEW_ARMS[pose.name.startsWith('work') ? 'work' : pose.name === 'sit' ? 'sit' : 'stand'], arms = look.carry && pose.name === 'stand' && !back ? [arms0[0], FIG_CARRY_ARM] : arms0, wave = !pose.va && pose.name.startsWith('work') ? Math.sin(Math.PI * 2 * pose.frame / frames) : 0;
  const sway = !seated && !climb && pose.q ? pose.q.sway || 0 : 0;  // the weight over one foot: the hips and all above them move over, the feet stay
  const hx = pose.q ? Math.sin(pose.q.vglance || 0) * 3 : 0, hy = headY - (pose.q ? pose.q.vlift || 0 : 0);  // the idle layer's glance and breath (motionStep)
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  if (!climb && !look.floating && !figNoShadow) { const o = figCast(look.light, pose); ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(o.dx, 0, 12 + o.dw, 2.4, 0, 0, Math.PI * 2); ctx.fill(); }  // a shadow on the deck (none on the ladder or afloat, as figShadowOnly, #1456), away from the lamp (#1445)
  figViewLegs(ctx, hipH, figShade(col, 0.92), '#262b33', b, seated, low !== null, climb ? figClimbLift(s) : null, sway);
  ctx.save(); ctx.translate(sway, 0);
  if (back) figViewArms(ctx, hipH, col, '#2c3139', b, arms, true, wave);  // from behind, the hands at the panel, or on the rungs, are on the far side of the body
  figViewTorso(ctx, hipH, col, b, back);
  ctx.fillStyle = figShade(look.skin || '#c9a98a', 0.82); ctx.fillRect(-2.2, neck - FIG_LEN.neck - 1, 4.4, FIG_LEN.neck + 2);
  if (back) figBackHead(ctx, hx, hy, look, st);
  else {
    const hands = figViewArms(ctx, hipH, col, '#2c3139', b, arms, false, wave);
    figFrontHead(ctx, hx, hy, look, st);
    if (look.carry) figCarry(ctx, look.carry, hands[1][0], hands[1][1] + 1, look.trim);  // in the right hand, in front
  }
  ctx.restore();
  return { tap: { x: sway, y: -hipH - FIG_LEN.torso / 2 }, head: { x: sway + hx, y: hy }, foot: { x: 0, y: 0 } };
}

// ---- How people move (#1444, docs/superpowers/specs/2026-12-03-figure-movement-design.md) ----
// Each posture a person moves in is a few key poses (figPose's shape) with how long each is held, in seconds; a walk's and a climb's keys are
// one cycle, run by the ground covered (or the rungs climbed) in cycles, and pass through their keys without stopping. The rest ease from key
// to key and rest at each, so a person mostly holds still. The front and back views have their own keys, arms in FIG_VIEW_ARMS's shape.
// motionStep keeps a person's small state: a change of posture blends from the last drawn angles; a change of facing holds side-on, then turns.
const MOTION = { BLEND: 0.33, TURN_HOLD: 0.2, GAP: 1.5, ROUND: 0.08, HIP: 1.4 };  // ROUND: a hand moves under a pixel a step, and the figure cache keeps the burn near its budget (#1444)  // seconds, seconds, seconds, radians, units a frame at 60 a second
const motionKey = (q, d) => ({ hip: 36, rot: 0, arms: [0.1, 0.2, -0.1, 0.1], legs: [0.04, 0, -0.04, 0], head: 0, squash: 1, strap: 0, sway: 0, ...q, ...d });  // sway: facing you or the wall, how far the hips are over one foot (figView)
const motionCycle = (name, n, d = () => ({})) => ({ loop: true, keys: [...Array(n).keys()].map(i => motionKey(figPose(name, i, n), d(i, n))), beats: Array(n).fill(1 / n) });
const MOTION_SIT = { hip: 18, rot: -0.06, legs: [1.57, 0, 1.5, -0.05], head: 0.1 }, MOTION_WORK_SIT = { hip: 18, rot: -0.04, legs: [1.57, 0, 1.5, -0.05], head: 0.12 };
const MOTION_KEYS = {
  stand: { keys: [motionKey({}), motionKey({ hip: 35.6, rot: -0.02, legs: [0.08, -0.06, -0.04, 0], sway: -1.8 }), motionKey({ hip: 35.6, rot: 0.02, legs: [0.04, 0, -0.08, -0.06], sway: 1.8 }), motionKey({ squash: 1.01, arms: [0.13, 0.22, -0.13, 0.12] })], beats: [2.6, 1.8, 2.4, 1.6] },  // neutral, the weight on one hip, on the other, a breath
  walk: motionCycle('walk', 8, (i, n) => ({ rot: 0.05 + 0.015 * Math.cos(Math.PI * 4 * i / n) })),  // contact, down, passing, up, on each side; the body dips forward at each contact
  climb: motionCycle('climb', 4),
  sit: { keys: [motionKey({ ...MOTION_SIT, arms: [0.35, 1.5, 0.25, 1.4] }), motionKey({ ...MOTION_SIT, rot: 0.04, arms: [0.45, 1.6, 0.35, 1.5], head: 0.16 }), motionKey({ ...MOTION_SIT, arms: [0.3, 1.3, 0.25, 1.45], legs: [1.52, 0.05, 1.5, -0.05], head: 0.06 })], beats: [3, 1.6, 2.2] },  // settled, a lean forward, an adjustment
  work: { keys: [motionKey({ arms: [0.63, 1.95, 0.45, 1.65], head: 0.08 }), motionKey({ arms: [0.55, 1.75, 0.53, 1.82], head: 0.1 }), motionKey({ arms: [0.5, 1.6, 0.42, 1.55], head: 0.04 })], beats: [0.7, 0.6, 1.2] },  // a reach, a press, a pause
  'work-sit': { keys: [motionKey({ ...MOTION_WORK_SIT, arms: [0.68, 1.9, 0.5, 1.6] }), motionKey({ ...MOTION_WORK_SIT, arms: [0.6, 1.7, 0.58, 1.78], head: 0.14 }), motionKey({ ...MOTION_WORK_SIT, arms: [0.55, 1.55, 0.47, 1.5], head: 0.08 })], beats: [0.7, 0.6, 1.2] },
};
const MOTION_VIEW_KEYS = {
  stand: { keys: [[[-1, 0.16, 0.02, 1], [1, 0.16, 0.02, 1]], [[-1, 0.12, 0, 1], [1, 0.2, 0.05, 1]], [[-1, 0.2, 0.05, 1], [1, 0.12, 0, 1]], [[-1, 0.19, 0.04, 1], [1, 0.19, 0.04, 1]]], beats: MOTION_KEYS.stand.beats },
  sit: { keys: [[[-1, 0.22, -1.25, 0.9], [1, 0.22, -1.25, 0.9]], [[-1, 0.26, -1.35, 0.9], [1, 0.26, -1.35, 0.9]], [[-1, 0.2, -1.15, 0.9], [1, 0.24, -1.3, 0.9]]], beats: MOTION_KEYS.sit.beats },
  work: { keys: [[[-1, 0.5, -2.4, 0.85], [1, 0.42, -2.25, 0.85]], [[-1, 0.43, -2.25, 0.85], [1, 0.5, -2.4, 0.85]], [[-1, 0.45, -2.3, 0.85], [1, 0.45, -2.3, 0.85]]], beats: MOTION_KEYS.work.beats },
};
// The kinds of work (#1451, look.md rule 18, approved over the mockup 2026-12-08): each its own loop of side-on keys (over motionKey's defaults,
// and the seated base for the console), the beats in seconds, the tool in the hand, and the keys on which the post's thing changes (rooms.js
// workProp). A pose at work names its kind (pose.work); one with none plays the generic work keys above.
const WORK = {
  console: { sit: true, tool: null, change: [1, 2], beats: [0.6, 0.5, 0.8, 1.6], keys: [{ arms: [0.75, 1.95, 0.55, 1.7], head: 0.12 }, { arms: [0.95, 2.35, 0.55, 1.7], head: 0 }, { arms: [0.75, 1.95, 0.6, 1.8], head: 0.14 }, { arms: [0.62, 1.7, 0.5, 1.6], head: 0.22, rot: -0.1 }] },  // the hands on the board, a reach to tap the screen, back to the board, a lean in to watch
  panel: { sit: false, tool: 'driver', change: [3], beats: [0.7, 0.45, 0.45, 1.5], keys: [{ arms: [1.0, 2.3, 0.45, 1.5], head: -0.1 }, { arms: [1.06, 2.5, 0.45, 1.5], head: -0.12 }, { arms: [0.98, 2.2, 0.45, 1.5], head: -0.1 }, { arms: [0.45, 1.3, 0.3, 0.9], head: 0.05, rot: -0.03 }] },  // the driver into the open panel, a turn, a turn back, a step back to check
  stove: { sit: false, tool: 'ladle', change: [6, 7], beats: [0.35, 0.35, 0.35, 0.35, 0.35, 0.35, 0.6, 0.9], keys: [{ arms: [0.75, 1.15, 0.5, 1.3], head: 0.35 }, { arms: [0.88, 1.32, 0.5, 1.3], head: 0.33 }, { arms: [0.8, 1.55, 0.5, 1.3], head: 0.36 }, { arms: [0.68, 1.3, 0.5, 1.3], head: 0.35 }, { arms: [0.75, 1.15, 0.5, 1.3], head: 0.35 }, { arms: [0.88, 1.32, 0.5, 1.3], head: 0.33 }, { arms: [0.4, 0.7, 0.95, 1.95], head: 0.25 }, { arms: [0.4, 0.7, 0.95, 1.95], head: 0.3 }] },  // the ladle round the pot, and the lid lifted with the other hand
  stock: { sit: false, tool: 'slate', change: [3], beats: [1.4, 0.5, 0.4, 0.8], keys: [{ arms: [0.2, 0.4, 0.65, 2.0], head: -0.28 }, { arms: [0.2, 0.4, 0.65, 2.0], head: 0.38 }, { arms: [0.5, 1.95, 0.65, 2.0], head: 0.4 }, { arms: [0.3, 0.8, 0.65, 2.0], head: 0.36 }] },  // a look at the crates, at the slate, a tap on it, the tick shown
  care: { sit: false, tool: 'scanner', change: [0, 1, 2], beats: [0.9, 0.9, 0.9, 1.4], keys: [{ arms: [1.15, 1.45, 0.3, 0.6], head: 0.42 }, { arms: [1.32, 1.62, 0.3, 0.6], head: 0.45 }, { arms: [1.05, 1.3, 0.3, 0.6], head: 0.4 }, { arms: [0.4, 0.9, 0.3, 0.6], head: 0.1 }] },  // the scanner along the bed, and a step back
};
// Each beat of a work rests at its key and then moves to the next in WORK_MOVE seconds at most, or three quarters of a short beat (rule 11: rest at each key; rule 18: a pause in it),
// so the beat workBeat gives is the key the body is at or leaving.
const WORK_MOVE = 0.5;
const WORK_RUN = Object.fromEntries(Object.entries(WORK).map(([k, d]) => [k, {
  keys: d.keys.flatMap(q => { const key = motionKey({ ...(d.sit ? MOTION_WORK_SIT : {}), ...q }); return [key, key]; }),
  beats: d.beats.flatMap(b => { const move = Math.min(WORK_MOVE, b * 0.75); return [b - move, move]; }) }]));
// The key a worker's loop is in at `now` (seconds of the motion layer's clock), on their seed as motionStep runs it; under reduced motion the first.
function workBeat(kind, now, seed, reduce) {
  if (reduce || !WORK[kind]) return 0;
  const { beats } = WORK[kind], total = beats.reduce((a, b) => a + b, 0);
  let at = (((now + seed * total) % total) + total) % total, i = 0;
  while (at >= beats[i] && i < beats.length - 1) { at -= beats[i]; i++; }
  return i;
}
// A worker's pose with whether they are at a change key of the work on it (pose.lit), where the tool in the hand shows it (workTool: the slate's
// tick, the scanner's lamp); left off for the rest, so their figures are not kept once more for it (figKept).
const WORK_LIT_SHOWN = ['slate', 'scanner'];
const workPose = (pose, now, seed, reduce) => (WORK_LIT_SHOWN.includes(WORK[pose.work].tool) ? { ...pose, lit: WORK[pose.work].change.includes(workBeat(pose.work, now, seed, reduce)) } : pose);
const motionEase = u => u * u * (3 - 2 * u);
const motionMix = (a, b, u) => (Array.isArray(a) ? a.map((v, i) => motionMix(v, b[i], u)) : typeof a === 'number' ? a + (b - a) * u : a && typeof a === 'object' ? Object.fromEntries(Object.keys(a).map(k => [k, motionMix(a[k], b[k], u)])) : a);
const motionSpline = (p0, p1, p2, p3, u) => (Array.isArray(p1) ? p1.map((v, i) => motionSpline(p0[i], v, p2[i], p3[i], u)) : typeof p1 === 'number' ? p1 + 0.5 * u * (p2 - p0 + u * (2 * p0 - 5 * p1 + 4 * p2 - p3 + u * (3 * (p1 - p2) + p3 - p0))) : p1 && typeof p1 === 'object' ? Object.fromEntries(Object.keys(p1).map(k => [k, motionSpline(p0[k], p1[k], p2[k], p3[k], u)])) : p1);
function motionRun(set, t, seed) {  // a key set at time t (a looping set: t in cycles), offset by the seed
  if (!set) return null;
  const { keys, beats, loop } = set, n = keys.length, total = beats.reduce((a, b) => a + b, 0);
  let at = (((t + seed * total) % total) + total) % total, i = 0;
  while (at >= beats[i] && i < n - 1) { at -= beats[i]; i++; }
  const u = Math.min(1, at / beats[i]), k = j => keys[((j % n) + n) % n];
  return loop ? motionSpline(k(i - 1), k(i), k(i + 1), k(i + 2), u) : motionMix(k(i), k(i + 1), motionEase(u));
}
const motionAt = (name, t, seed) => motionRun(MOTION_KEYS[name], t, seed);
const motionViewName = name => (name.startsWith('work') ? 'work' : name);
const motionViewAt = (name, t, seed) => motionRun(MOTION_VIEW_KEYS[motionViewName(name)], t, seed);
// The idle layer over standing, sitting and working: a breath, now and then a glance, and now and then a hand's fidget, each person on their own
// timing (the seed). Each moment is a smooth bump in a window of its own period, so between them the person holds still.
const MOTION_IDLE = ['stand', 'sit', 'work', 'work-sit'];
const motionBump = (t, period, len, off) => { const u = ((((t + off) % period) + period) % period) / len; return u < 1 ? Math.sin(Math.PI * u) ** 2 : 0; };
function motionIdle(q, name, t, seed, reduce) {
  if (reduce || !MOTION_IDLE.includes(name)) return q;
  const breath = Math.sin(Math.PI * 2 * (t / (3.4 + seed * 1.2) + seed)), gp = 6 + 5 * ((seed * 7.31) % 1), fp = 9 + 6 * ((seed * 3.17) % 1);
  const glance = motionBump(t, gp, 1.4, seed * gp) * (Math.floor((t + seed * gp) / gp) % 2 ? 0.18 : -0.12), fidget = motionBump(t, fp, 1.6, seed * 13.7) * 0.15;
  return { ...q, squash: q.squash + breath * 0.009, head: q.head + glance, arms: [q.arms[0] + fidget, q.arms[1] + fidget * 1.2, q.arms[2], q.arms[3]] };
}
// One frame of a person's movement: want is posture()'s pose (name, face, view, and a walk's or a climb's phase in cycles); state is what the
// last frame left, or null. Returns the state to keep, the side-on angles q, the front or back view's arms va, and the face and view to draw.
// Unkeyed postures give q null (drawn as before). A gap in the clock longer than MOTION.GAP starts afresh; under reduce nothing blends or holds.
function motionStep(state, want, now, seed, reduce) {
  const name = want.name, view = want.view || 'side', face = want.face;
  if (!MOTION_KEYS[name]) return { state: null, q: null, va: null, face, view };
  const t = name === 'walk' || name === 'climb' ? want.phase || 0 : reduce ? 0 : now, low = figLowHip(want);
  const job = want.work && WORK_RUN[want.work], q0 = job ? motionRun(job, reduce ? 0 : now, reduce ? 0 : seed) : motionAt(name, t, seed), qi = motionIdle(q0, name, now, seed, reduce);
  let q = { ...qi, vglance: qi.head - q0.head, vlift: (qi.squash - q0.squash) * FIG_LEN.torso };  // the glance and the breath, for the front and back views (figView)
  if (low !== null) q = figSitLow(q, low);
  let va = view === 'side' || name === 'climb' ? null : motionViewAt(name, t, seed);  // on the ladder from behind, the arms keep step with the feet from the frame (figView)
  if (va) { const fidget = qi.arms[0] - q0.arms[0]; va = va.map((a, i) => (i ? a : [a[0], a[1] + fidget, a[2], a[3]])); }  // the idle layer's fidget, in a hand facing you
  const fresh = !state || now - state.seen > MOTION.GAP || reduce;
  const s = fresh ? { name, face, view, from: null, at: -Infinity, turnAt: null } : { ...state };
  if (!fresh && name !== s.name) { s.from = { q: state.q, va: state.va }; s.at = now; s.name = name; s.dur = Math.max(MOTION.BLEND, 1.5 * Math.abs(figHipH(q) - figHipH(state.q)) / (MOTION.HIP * 60)); }  // a deep drop (a low seat) takes longer, the hip no faster than MOTION.HIP a frame
  if (s.from && now - s.at < s.dur) {
    const u = motionEase((now - s.at) / s.dur);
    const h0 = figHipH(s.from.q), h1 = figHipH(q);
    q = { ...motionMix(s.from.q, q, u), hipH: h0 + (h1 - h0) * u };  // the drawn hip height blends, not q.hip: figJoints' bands would jump it
    if (va && s.from.va) va = motionMix(s.from.va, va, u);
  } else s.from = null;
  if (face !== s.face || view !== s.view) {  // a turn: side-on as they were for a beat, then the new way
    if (s.turnAt === null) s.turnAt = now;
    if (now - s.turnAt >= MOTION.TURN_HOLD - 1e-9) { s.face = face; s.view = view; s.turnAt = null; }
  } else s.turnAt = null;
  const drawView = s.turnAt !== null ? 'side' : s.view, drawFace = s.turnAt !== null && s.view !== 'side' ? face : s.face;
  if (drawView === 'side') va = null;
  return { state: { ...s, q, va, seen: now }, q, va, face: drawFace, view: drawView };
}
// The angles rounded, so the figure cache (figKept) sees a few steps of a movement and not every frame's own: the hip to half a unit, the squash to
// a hundredth, every angle to MOTION.ROUND.
const motionRound = q => JSON.parse(JSON.stringify(q, (k, v) => (typeof v !== 'number' ? v : +(k === 'hip' ? Math.round(v * 2) / 2 : k === 'squash' ? Math.round(v * 100) / 100 : Math.round(v / MOTION.ROUND) * MOTION.ROUND).toFixed(4))));

// Each person's movement kept from frame to frame, by their id (motionStep's state): in memory only, not on G and not saved. Someone not drawn
// for longer than MOTION.GAP is dropped. motionApply gives the pose to draw: the angles (rounded, so the figure cache sees a few steps of a
// movement, not every frame's own), the arms facing you, and the face and view a turn holds; an unkeyed posture comes back as it was.
const MOTION_STATE = new Map();
function motionApply(id, pose, now, seed, reduce) {
  for (const [k, s] of MOTION_STATE) if (now - s.seen > MOTION.GAP) MOTION_STATE.delete(k);
  const r = motionStep(MOTION_STATE.get(id) || null, pose, now, seed, reduce);
  if (!r.q) { MOTION_STATE.delete(id); return pose; }
  MOTION_STATE.set(id, r.state);
  const { phase, ...rest } = pose;
  return { ...rest, frame: pose.name === 'climb' ? pose.frame : 0, face: r.face, view: r.view, q: motionRound(r.q), ...(r.va ? { va: r.va.map(([side, up, fore, len]) => [side, ...motionRound([up, fore]), len]) } : {}) };  // facing you, only an arm's two angles rounded: its side and length kept whole (#1453)  // on the ladder the frame still steps the feet (figView)
}

// The burn view's figures kept as images (#1130): while drawCutaway draws its people (figSprites a Map), a figure in a pose and a look seen before is
// drawn once into an image at the screen's scale (rooms.js keptImage) and copied in after; one seen for the first time is drawn as it is and
// noted, so a pose that does not come again (a float at the flip) is not kept. Under a rotation, a stretch, a fade or a blend it is drawn as it is.
let figSprites = null;
const FIG_SEEN = new Set(), FIG_KEPT_MAX = 600, FIG_BOX = [-90, -140, 90, 40];  // the box round a figure's feet that its image is cropped from
function figKept(ctx, pose, x, y, look) {
  const m = ctx.getTransform(), a = m.a;
  if (m.b || m.c || Math.abs(a - m.d) > 1e-9 || a <= 0 || ctx.globalAlpha !== 1 || ctx.globalCompositeOperation !== 'source-over') return null;
  const { x: at, deck, ...p } = pose, key = JSON.stringify([p, look, a]);  // where they stand is not how they look
  let e = figSprites.get(key);
  if (!e) {
    if (!FIG_SEEN.has(key)) { if (FIG_SEEN.size > 4000) FIG_SEEN.clear(); FIG_SEEN.add(key); return null; }
    if (figSprites.size > FIG_KEPT_MAX) figSprites.clear();
    const kept = figSprites; figSprites = null;
    try { e = keptImage(a, FIG_BOX, g => drawPerson(g, pose, 0, 0, look)); } finally { figSprites = kept; }
    figSprites.set(key, e);
  }
  if (e.c) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(e.c, Math.round(a * (x + e.x0) + m.e), Math.round(a * (y + e.y0) + m.f)); ctx.setTransform(m); }  // on whole pixels, one to one: small details stay sharp
  const r = e.ret, to = q => ({ x: x + q.x, y: y + q.y });
  return { ...to(r), head: to(r.head), foot: to(r.foot) };
}
// A person's light (#1445, look.md rule 10): people are drawn over the room's light map and stay the brightest thing, but the nearest lit lamp
// warms their side toward it and throws their shadow away from it. From where they stand (x, world) and the room's light (L, rooms.js
// roomLight, before the damage flicker): side, which side the lamp is on (0 under it, or with the lamps down); warm, how strongly, 0 to 3;
// col, the lamp's colour; cast, the shadow's reach along the floor, away from the lamp, longer the farther they stand. In steps, so the figure
// images (figKept) are few.
function personLight(x, L) {
  const col = L.pool.join(','), near = L.at.reduce((a, b) => (Math.abs(b - x) < Math.abs(a - x) ? b : a)), d = Math.abs(near - x);
  if (L.k < 0.15 || d <= 12) return { side: 0, warm: 0, col, cast: 0 };
  const side = Math.sign(near - x), base = d <= 60 ? 1 + Math.round(2 * (d - 12) / 48) : d >= 240 ? 1 : 3 - Math.round((d - 60) / 90);  // weakest just off the lamp, strongest a lamp's length away, then less again
  return { side, warm: Math.max(1, Math.round(base * Math.min(1, L.k))), col, cast: -side * Math.min(24, 4 * Math.round(d / 40)) || 0 };
}
// The shadow's shift and its added half-length (light.cast, personLight) in the figure's own units: turned by its facing, and scaled by FIG_SCALE.
function figCast(light, pose) {
  if (!light || !light.cast) return { dx: 0, dw: 0 };
  const face = pose.face < 0 && pose.name !== 'bunk' && pose.name !== 'couch' ? -1 : 1;
  return { dx: light.cast / 2 * face / FIG_SCALE, dw: Math.abs(light.cast) / 2 / FIG_SCALE };
}
// While a figure is drawn into figWarm's scratch image its floor shadow is left out (drawn under it on the room), so the warmth does not tint it.
let figNoShadow = false, FIG_WARM = null;
// A person drawn with the lamp's warmth on their side toward it (look.light, personLight): the figure into a scratch image, the lamp's colour
// laid over it from that side (on the figure only), then copied in over their shadow. Under a turn or a skew, drawn plain (null).
function figWarm(ctx, pose, x, y, look) {
  const m = ctx.getTransform(), a = m.a;
  if (m.b || m.c || a <= 0 || Math.abs(a - m.d) > 1e-9) return null;
  const { light, ...plain } = look, b = FIG_BOX, W = Math.ceil((b[2] - b[0]) * a), H = Math.ceil((b[3] - b[1]) * a);
  if (!FIG_WARM) FIG_WARM = document.createElement('canvas');
  const c = FIG_WARM; if (c.width < W || c.height < H) { c.width = Math.max(c.width, W); c.height = Math.max(c.height, H); }
  const g = c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height); g.setTransform(a, 0, 0, a, -b[0] * a, -b[1] * a);
  figNoShadow = true; let ret;
  try { ret = figDraw(g, pose, 0, 0, plain); } finally { figNoShadow = false; }
  g.globalCompositeOperation = 'source-atop';
  const s = light.side, q = g.createLinearGradient(s * 16, 0, -s * 8, 0);
  q.addColorStop(0, `rgba(${light.col},${0.12 * light.warm})`); q.addColorStop(1, `rgba(${light.col},0)`);
  g.fillStyle = q; g.fillRect(b[0], b[1], b[2] - b[0], b[3] - b[1]); g.globalCompositeOperation = 'source-over';
  figShadowOnly(ctx, pose, x, y, look);
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(c, 0, 0, W, H, Math.round(a * (x + b[0]) + m.e), Math.round(a * (y + b[1]) + m.f), W, H); ctx.restore();
  const at = p => ({ x: x + p.x, y: y + p.y });
  return { ...at(ret), head: at(ret.head), foot: at(ret.foot) };
}
// Only a figure's floor shadow, as drawPerson would draw it (for figWarm, whose image leaves it out).
function figShadowOnly(ctx, pose, x, y, look) {
  const face = pose.face < 0 && pose.name !== 'bunk' && pose.name !== 'couch' ? -1 : 1, view = (pose.view === 'front' || pose.view === 'back') && FIG_FACING.includes(pose.name);
  if (pose.name === 'climb' || pose.name.startsWith('cat') || look.floating || (!view && !FIG_GROUNDED.includes(pose.name))) return;
  ctx.save(); ctx.translate(x, y); ctx.scale(face, 1); ctx.scale(FIG_SCALE, FIG_SCALE);
  const o = figCast(look.light, pose); ctx.fillStyle = view ? 'rgba(0,0,0,0.3)' : 'rgba(0,0,0,0.32)'; ctx.beginPath();
  if (view) ctx.ellipse(o.dx, 0, 12 + o.dw, 2.4, 0, 0, Math.PI * 2); else ctx.ellipse(2 + o.dx, 0, 15 + o.dw, 2.8, 0, Math.PI, Math.PI * 2);
  ctx.fill(); ctx.restore();
}
function drawPerson(ctx, pose, x, y, look) {
  if (figSprites) { const kept = figKept(ctx, pose, x, y, look); if (kept) return kept; }
  if (look.light && look.light.warm && typeof document === 'object' && !figNoShadow) { const lit = figWarm(ctx, pose, x, y, look); if (lit) return lit; }
  return figDraw(ctx, pose, x, y, look);
}
// A person drawn from their parts, as drawPerson draws them when no kept image or scratch image serves.
function figDraw(ctx, pose, x, y, look) {
  const frames = POSTURES[pose.name].frames, face = pose.face < 0 && pose.name !== 'bunk' && pose.name !== 'couch' ? -1 : 1;  // a sleeper lies head to the left; so does someone on a crash couch, its head end on the left (#949, #972)
  ctx.save(); ctx.translate(x, y); ctx.scale(face, 1);
  let tap, head, foot;
  if (pose.name.startsWith('cat')) head = foot = tap = figCat(ctx, pose.name, pose.frame, frames);
  else if (((pose.view === 'front' || pose.view === 'back') && FIG_FACING.includes(pose.name)) || (pose.name === 'climb' && pose.view === 'back')) {  // facing you or the wall (#978), or the ladder
    const k = FIG_SCALE; ctx.scale(k, k); ({ tap, head, foot } = figView(ctx, pose, look, frames));
    for (const p of [tap, head, foot]) { p.x *= k; p.y *= k; }
  } else {
    const k = FIG_SCALE, low = figLowHip(pose), q0 = pose.q || figPose(pose.name, pose.frame, frames, +look.floating || 0, pose.press || 0), q = (pose.q || low === null) ? q0 : figSitLow(q0, low), j = figJoints(q), col = look.color, st = figStyle(look), b = st.build;
    ctx.scale(k, k); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const boot = '#262b33', glove = '#2c3139';
    if (!look.floating && !figNoShadow && FIG_GROUNDED.includes(pose.name)) { const o = figCast(look.light, pose); ctx.fillStyle = 'rgba(0,0,0,0.32)'; ctx.beginPath(); ctx.ellipse(2 + o.dx, 0, 15 + o.dw, 2.8, 0, Math.PI, Math.PI * 2); ctx.fill(); }  // a shadow on the floor's strip, behind the feet (#1024), away from the lamp (#1445)
    figLeg(ctx, j.legB, figShade(col, 0.66), figShade(boot, 0.85), b);
    figArm(ctx, j.armB, figShade(col, 0.6), figShade(glove, 0.85), b);
    figLeg(ctx, j.legF, col, boot, b);
    figTorso(ctx, j, col, b);
    if (q.strap > 0 || pose.strapped) {  // the straps across the chest, and the buckle (a sleeper is strapped into the bunk at the flip)
      ctx.strokeStyle = 'rgba(18,22,28,1)'; ctx.lineWidth = 2.2;
      const n = j.neck, h = j.hip, px = j.perp[0] * 5 * b, py = j.perp[1] * 5 * b;
      figSeg(ctx, [[n[0] - px, n[1] - py], [h[0] + px, h[1] + py]]); figSeg(ctx, [[n[0] + px, n[1] + py], [h[0] - px, h[1] - py]]);
      ctx.fillStyle = 'rgba(200,205,212,1)'; ctx.fillRect(j.mid[0] - 2, j.mid[1] - 2, 4, 4);
    }
    figHead(ctx, j, look, st, Math.PI * 2 * pose.frame / frames);
    figArm(ctx, j.armF, col, glove, b);
    if (pose.work && WORK[pose.work] && WORK[pose.work].tool) workTool(ctx, pose.work, j.armF, j.armB, !!pose.lit);  // the work's own tool (#1451), in place of what is carried
    else if (look.carry && pose.name !== 'climb') figCarry(ctx, look.carry, j.armF[2][0] + 1, j.armF[2][1] + 2, look.trim);  // in the front hand (on the ladder, both hands are on the rungs)
    tap = { x: j.mid[0] * k, y: j.mid[1] * k }; head = { x: j.head[0] * k, y: j.head[1] * k }; foot = { x: j.legF[2][0] * k, y: j.legF[2][1] * k };
  }
  ctx.restore();
  const at = p => ({ x: x + p.x * face, y: y + p.y });
  return { ...at(tap), head: at(head), foot: at(foot) };
}
