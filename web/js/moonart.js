// Minifolk Meteor Mines — pictures for the Moon: Minifolk in space suits with a walk of their own, the boulders they
// dig, the rover and its trailer, and the little yard at the foot of the Dome. Drawn pixel by pixel, like art.js.
'use strict';

// ---------------------------------------------------------------- Minifolk in suits
// A bubble helmet with the produce head inside it (and no face), a stubby cream suit with a stripe in the colour of
// the job, an air tank on the back, and two short legs. Drawn facing right; the picture is flipped to face left.
// pose: 'stand'; 'walk' (frames 0-5); 'dig' (0 pick up, 1 half way, 2 struck); 'rake'; 'scan' (0, 1); 'sit' (driving).
// sack: 0 none, 1-3 how full the sack on the back is. Foreman Fig ('fig') has a yellow helmet and a hammer.
const SUIT_W = 26, SUIT_H = 23, SUIT_AX = 9, SUIT_AY = 22, WALK_FRAMES = 6;
const _suit = {};
function suitSprite(role, headId, pose, frame, sack) {
  frame = frame || 0; sack = sack || 0;
  const key = role + '|' + headId + '|' + pose + frame + '|' + sack; if (_suit[key]) return _suit[key];
  const c = newCanvas(SUIT_W, SUIT_H), g = c.getContext('2d'), fig = role === 'fig', col = fig ? '#8a5ac8' : ROLES[role].col, hd = HEAD[headId] || HEADS[0];
  const box = (x, y, w, h, co) => { g.fillStyle = co; g.fillRect(x, y, w, h); };
  const SU = '#f4ecd8', SU_D = '#cdbf9e', SU_L = '#fffaf0', BOOT = '#7a7494', shell = fig ? '#f2c23a' : SU, shellD = fig ? '#c08a1a' : SU_D;
  const walk = pose === 'walk' || pose === 'carry', ph = walk ? frame / WALK_FRAMES * TAU : 0;
  const carry = pose === 'carry', build = pose === 'build';
  const bob = walk ? (Math.cos(ph * 2) > 0.3 ? -1 : 0) : (pose === 'dig' || build) && frame === 2 ? 1 : 0;          // a little hop at each step
  const by = 3 + bob;                                       // top of the helmet
  // legs: the far one first, and darker
  if (pose !== 'sit') for (let n = 0; n < 2; n++) {
    const p = ph + n * Math.PI, dx = walk ? Math.round(Math.sin(p) * 1.7) : 0, up = walk && Math.cos(p) > 0.25 ? 1 : 0, lx = (n ? 10 : 7) + dx, ly = 17;
    box(lx - 1, ly, 4, 5 - up, INK); box(lx, ly, 2, 3 - up, n ? SU : SU_D); box(lx, ly + 3 - up, 3, 1, BOOT); px(g, lx + 3, ly + 3 - up, INK); px(g, lx + 3, ly + 4 - up, INK);
  }
  // the tank, or the sack
  if (sack) { const r = 2.2 + sack * 0.7; disc(g, 4.5, by + 10 - sack * 0.4, r + 1, INK); disc(g, 4.5, by + 10 - sack * 0.4, r, (dx, dy) => dx + dy < -1 ? '#d8a05a' : dx + dy > 1.5 ? '#8a5a32' : '#b07a42'); px(g, 5, Math.round(by + 9 - r - sack * 0.4), '#8a5a32'); }
  else { box(3, by + 7, 4, 7, INK); box(4, by + 8, 2, 5, '#aab4c0'); box(4, by + 8, 1, 5, '#dfe6ee'); px(g, 4, by + 8, '#9ad870'); }
  // body
  box(5, by + 8, 8, 7, INK); box(6, by + 8, 6, 6, SU); box(10, by + 8, 2, 6, SU_D); box(6, by + 8, 1, 5, SU_L);
  box(6, by + 10, 6, 2, col); px(g, 6, by + 10, shade(col, 0.35)); box(10, by + 10, 2, 2, shade(col, -0.25));
  // helmet: a shell with a round window, and the head in the window
  disc(g, 9, by + 4.5, 5.4, INK); disc(g, 9, by + 4.5, 4.4, (dx, dy) => dx + dy < -3.5 ? SU_L : dx + dy > 3.5 ? shellD : shell);
  disc(g, 9.9, by + 4.6, 3.3, (dx, dy) => dx + dy > 3 ? '#8cc4e0' : '#bfe6f8');
  disc(g, 10, by + 5.1, 2.3, (dx, dy) => dx + dy < -1.6 ? shade(hd.col, 0.4) : dx + dy > 1.8 ? shade(hd.col, -0.3) : hd.col);
  px(g, 10, by + 2, hd.leaf); px(g, 9, by + 2, hd.leaf); px(g, 8, by + 2, '#ffffff'); px(g, 7, by + 3, '#ffffff');
  box(6, by + 9 - 1, 6, 1, shellD);                         // the collar
  // the near arm and whatever is in its hand
  const arm = (x0, y0, x1, y1) => { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)); for (let i = 0; i <= n; i++) { const x = Math.round(x0 + (x1 - x0) * i / (n || 1)), y = Math.round(y0 + (y1 - y0) * i / (n || 1)); box(x - 1, y - 1, 3, 3, INK); } for (let i = 0; i <= n; i++) { const x = Math.round(x0 + (x1 - x0) * i / (n || 1)), y = Math.round(y0 + (y1 - y0) * i / (n || 1)); px(g, x, y, i === n ? shade(col, -0.2) : SU); } };
  const stick = (x0, y0, x1, y1, co) => { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)); for (let i = 0; i <= n; i++) px(g, Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n), co); };
  const sy = by + 9;
  if (pose === 'dig' || build) {
    // a pick (or Fig's hammer) swung from over the shoulder down onto the rock
    const A = [[12, sy - 2, 13, 2], [14, sy, 19, sy - 5], [14, sy + 2, 19, sy + 6]][frame], hx = A[2], hy = A[3];
    arm(11, sy, A[0], A[1]); stick(A[0], A[1], hx, hy, '#8a5a32');
    if (fig || build) { const q = [[-2, -2], [0, -3], [0, 0]][frame]; box(hx + q[0] - 1, hy + q[1] - 1, 6, 5, INK); box(hx + q[0], hy + q[1], 4, 3, '#aab4c0'); box(hx + q[0], hy + q[1], 4, 1, '#dfe6ee'); }
    else if (frame === 0) { stick(hx - 3, hy + 1, hx - 1, hy - 1, INK); stick(hx - 1, hy - 1, hx + 2, hy - 1, INK); stick(hx + 2, hy - 1, hx + 4, hy + 1, INK); stick(hx - 2, hy, hx, hy - 1, '#dfe6ee'); stick(hx, hy - 1, hx + 3, hy, '#aab4c0'); }
    else if (frame === 1) { stick(hx - 2, hy - 3, hx + 1, hy - 1, '#dfe6ee'); stick(hx + 1, hy - 1, hx + 2, hy + 3, '#aab4c0'); px(g, hx + 2, hy + 4, INK); px(g, hx - 3, hy - 3, INK); }
    else { stick(hx - 3, hy - 2, hx, hy, '#aab4c0'); stick(hx, hy, hx + 3, hy - 1, '#dfe6ee'); px(g, hx + 1, hy + 1, INK); px(g, hx + 4, hy - 1, INK); px(g, hx - 4, hy - 2, INK); }
  } else if (carry) {
    // a hull plate carried over the head, one hand up to steady it
    arm(12, sy, 14, sy - 5); box(3, by - 3, 15, 4, INK); box(4, by - 2, 13, 2, '#aab4c0'); box(4, by - 2, 13, 1, '#dfe6ee'); px(g, 6, by - 1, '#6a7482'); px(g, 14, by - 1, '#6a7482');
  } else if (pose === 'rake') {
    arm(11, sy, 13, sy + 3); stick(13, sy + 3, 18, sy + 8, '#8a5a32'); box(17, sy + 8, 4, 1, '#aab4c0'); px(g, 17, sy + 9, '#6a7482'); px(g, 19, sy + 9, '#6a7482'); px(g, 20, sy + 9, '#6a7482');
  } else if (pose === 'scan') {
    arm(11, sy, 14, sy + 2); stick(14, sy + 2, 18, sy + 7, '#6a7482'); box(16, sy + 8, 6, 2, INK); box(17, sy + 8, 4, 1, frame ? '#7ee0f0' : '#3a8aa0'); px(g, 15, sy + 1, frame ? '#ff5a4a' : '#7a2a24');
  } else if (pose === 'sit') {
    arm(11, sy, 14, sy + 1);
  } else {
    const sw = walk ? Math.round(Math.sin(ph + Math.PI) * 1.6) : 0; arm(11, sy, 11 + sw, sy + 4);
  }
  return _suit[key] = { c, ax: SUIT_AX, ay: SUIT_AY };
}
// the face for a card in the Crew panel
const _folkURL = {};
function folkURL(role, head) {
  const key = role + head; if (_folkURL[key]) return _folkURL[key];
  const c = newCanvas(16, 16), s = suitSprite(role, head, 'stand', 0, 0); c.getContext('2d').drawImage(s.c, -1, -3);
  return _folkURL[key] = c.toDataURL();
}

// ---------------------------------------------------------------- boulders
// A lumpy boulder, lit from the upper left, flecked with whatever ore is left in it. It is painted again each time
// it has been dug enough to shrink. b.cv is the picture; (b.ax, b.ay) the point on it that sits at (b.x, b.y).
function paintBoulder(b) {
  const r = b.r, rx = r, ry = r * 0.82, W0 = Math.ceil(rx * 2) + 4, H0 = Math.ceil(ry * 2) + 4, cx = W0 / 2, cy = ry + 2, rnd = seeded(b.seed || 7);
  if (!b.cv || b.cv.width !== W0 || b.cv.height !== H0) { b.cv = newCanvas(W0, H0); b.g = b.cv.getContext('2d'); }
  const g = b.g; g.clearRect(0, 0, W0, H0);
  const lump = []; for (let n = 0; n < 7; n++) lump.push(0.82 + rnd() * 0.3);
  const edge = a => { const t = ((a / TAU) % 1 + 1) % 1 * 7, i = Math.floor(t), f = t - i, s = f * f * (3 - 2 * f); return lerp(lump[i], lump[(i + 1) % 7], s); };
  const inside = (x, y) => { const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry; if (dy > 0.72) return false; const q = Math.hypot(dx, dy); return q <= edge(Math.atan2(dy, dx)) * (dy > 0.3 ? 1.04 : 1); };
  // flecks of ore: so many for each kind, in little clumps
  const fleck = new Uint8Array(W0 * H0), area = rx * ry * 2.6;
  for (let k = NM - 1; k > 1; k--) {
    if (!b.ore[k]) continue;
    for (let n = Math.max(1, Math.round(b.ore[k] / Math.max(1, b.left) * area / 7)); n > 0; n--) {
      const a = rnd() * TAU, d = Math.sqrt(rnd()) * 0.78, x = Math.floor(cx + Math.cos(a) * d * rx), y = Math.floor(cy + Math.sin(a) * d * ry * 0.8 - ry * 0.1);
      for (let j = 0; j < 2; j++) for (let i = 0; i < 2 + (n % 2); i++) if (x + i < W0 && y + j < H0 && rnd() < 0.85) fleck[(y + j) * W0 + x + i] = k;
    }
  }
  const base = b.lode ? ['#c9c0d8', '#a79eb8', '#857c98', '#625a78', '#463e5c'] : PAL_CSS[1];
  for (let y = 0; y < H0; y++) for (let x = 0; x < W0; x++) {
    if (!inside(x, y)) { if (inside(x - 1, y) || inside(x + 1, y) || inside(x, y - 1) || inside(x, y + 1)) px(g, x, y, INK); continue; }
    const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry, s = dx * 0.75 + dy * 1.05, hs = (((x * 374761393) ^ (y * 668265263) ^ b.seed) >>> 0) % 17;
    let t = s < -0.62 ? 1 : s < 0.1 ? 2 : s < 0.62 ? 3 : 4; if (hs === 0 && t > 1) t--; else if (hs === 1 && t < 4) t++;
    if (!inside(x - 1, y - 1) && t > 0) t--;                              // a lit rim along the top left
    if (Math.abs(dx * 0.9 - dy * 0.6 + (lump[2] - 1)) < 0.05 && rx > 7 && dy > -0.5) t = Math.min(4, t + 1);      // a crack
    const k = fleck[y * W0 + x];
    px(g, x, y, k ? PAL_CSS[k][Math.max(0, Math.min(4, t - (hs === 2 ? 2 : 1)))] : base[t]);
  }
  b.ax = cx; b.ay = cy + ry * 0.72 - r * 0.45; b.pr = r; b.pl = b.left;
}

// ---------------------------------------------------------------- the rover
// A buggy with a bubble cab and three fat wheels, pulling a trailer. frame: 0 or 1, for the wheels going round.
// load: 0 empty to 3 heaped. k: the kind of nugget on top of the heap.
const _rover = {};
function roverSprite(headId, frame, load, k) {
  const key = headId + frame + '|' + load + '|' + k; if (_rover[key]) return _rover[key];
  const c = newCanvas(40, 22), g = c.getContext('2d'), hd = HEAD[headId] || HEADS[0], col = ROLES.tug.col;
  const box = (x, y, w, h, co) => { g.fillStyle = co; g.fillRect(x, y, w, h); };
  const wheel = (x, y) => { disc(g, x, y, 3.6, INK); disc(g, x, y, 2.6, '#57506e'); px(g, Math.floor(x), Math.floor(y), '#dfe6ee'); px(g, Math.floor(x) + (frame ? 1 : -1), Math.floor(y) + (frame ? -1 : 1), '#aab4c0'); px(g, Math.floor(x) + (frame ? -1 : 1), Math.floor(y) + (frame ? 1 : -1), '#8a84a0'); };
  // trailer
  if (load) { const P = PAL_CSS[k || 1]; for (let n = 0; n < load * 5; n++) { const x = 4 + ((n * 7) % 11), y = 11 - Math.min(load * 1.6, ((n * 5) % 7) * 0.5 * load) - (Math.abs(x - 9) < 3 ? 1 : 0); box(x - 1, y - 1, 4, 4, INK); } for (let n = 0; n < load * 5; n++) { const x = 4 + ((n * 7) % 11), y = 11 - Math.min(load * 1.6, ((n * 5) % 7) * 0.5 * load) - (Math.abs(x - 9) < 3 ? 1 : 0); box(x, y, 2, 2, n % 3 === 0 ? PAL_CSS[1][2] : P[2]); px(g, x, y, n % 3 === 0 ? PAL_CSS[1][1] : P[1]); } }
  box(2, 11, 15, 6, INK); box(3, 12, 13, 4, '#8e88a8'); box(3, 12, 13, 1, '#c4bedc'); box(3, 15, 13, 1, '#6a6588'); for (let x = 5; x < 16; x += 4) box(x, 13, 1, 2, '#6a6588');
  box(17, 14, 4, 2, INK); box(17, 14, 4, 1, '#aab4c0');
  // the buggy
  box(20, 9, 17, 8, INK); box(21, 10, 15, 6, col); box(21, 10, 15, 1, shade(col, 0.4)); box(21, 14, 15, 2, shade(col, -0.25)); box(33, 11, 3, 2, '#ffe48a'); px(g, 36, 12, '#fff8d0');
  box(21, 12, 6, 2, '#fbf3df'); box(21, 12, 6, 1, '#fffaf0');
  if (headId !== 'none') {                      // nobody at the wheel: left behind at liftoff
  disc(g, 28.5, 7.5, 5.4, INK); disc(g, 28.5, 7.5, 4.4, (dx, dy) => dx + dy < -3 ? '#ffffff' : dx + dy > 3 ? '#8cc4e0' : '#bfe6f8');
  disc(g, 28.5, 8.3, 2.5, (dx, dy) => dx + dy < -1.6 ? shade(hd.col, 0.4) : dx + dy > 1.8 ? shade(hd.col, -0.3) : hd.col); px(g, 28, 5, hd.leaf); px(g, 29, 5, hd.leaf);
  }
  box(22, 3, 1, 7, INK); box(21, 2, 3, 2, INK); px(g, 22, 2, frame ? '#ff5a4a' : '#9a2a24');                    // an aerial with a light on it
  wheel(6, 18); wheel(13, 18); wheel(23, 18); wheel(33, 18);
  return _rover[key] = { c, ax: 20, ay: 21 };
}

// ---------------------------------------------------------------- the yard at the foot of the Dome
// The Depot: a little barn in cream and red, like the ones in the meadow, with a hatch the nuggets are tipped into.
function depotSprite() {
  const W0 = 40, H0 = 38, c = newCanvas(W0, H0), g = c.getContext('2d');
  const box = (x, y, w, h, co) => { g.fillStyle = co; g.fillRect(x, y, w, h); };
  box(3, 16, 30, 21, INK); box(4, 17, 28, 19, '#fbf3df'); box(26, 17, 6, 19, '#d4c4a0'); box(4, 34, 28, 2, '#b8a482');
  for (let x = 8; x < 32; x += 5) box(x, 17, 1, 17, x > 25 ? '#b8a482' : '#e6dcc0');                  // planks
  // the roof: red shingles, with a pale ridge
  for (let j = 0; j < 11; j++) { const w = 36 - j * 2, x = 1 + j; box(x - 1, 16 - j, w + 2, 1, INK); box(x, 16 - j, w, 1, j % 2 ? '#c8463a' : '#9c2c24'); for (let i = x + (j % 2) * 2; i < x + w; i += 4) px(g, i, 16 - j, j % 2 ? '#e86a5a' : '#c8463a'); }
  box(10, 5, 18, 2, INK); box(11, 5, 16, 1, '#fbf3df');
  box(1, 17, 36, 1, INK);
  // the hatch: a dark mouth with a yellow lip, and a chute out to the front
  box(12, 22, 14, 13, INK); box(13, 23, 12, 11, '#2a1d16'); box(13, 23, 12, 2, '#f2c23a'); box(13, 23, 12, 1, '#ffe48a'); box(15, 27, 8, 1, '#4a3a2c'); box(15, 30, 8, 1, '#4a3a2c');
  box(10, 34, 18, 3, INK); box(11, 34, 16, 2, '#aab4c0'); box(11, 34, 16, 1, '#dfe6ee');
  // a round window, and a sign with a heap on it
  disc(g, 8, 25, 2.6, INK); disc(g, 8, 25, 1.6, '#ffe48a'); px(g, 7, 24, '#fff8d0');
  box(27, 20, 5, 5, INK); box(28, 21, 3, 3, '#f2c23a'); px(g, 29, 22, '#a25424');
  // crates and a barrel beside it
  box(33, 28, 7, 9, INK); box(34, 29, 5, 7, '#b07a42'); box(34, 29, 5, 1, '#d8a05a'); box(34, 32, 5, 1, '#8a5a32'); box(36, 29, 1, 7, '#8a5a32');
  box(34, 23, 5, 6, INK); box(35, 24, 3, 4, '#8cc84a'); px(g, 35, 24, '#c4e88a');
  return { c, ax: 18, ay: 37 };
}
// The Rover Garage: a round-topped hut of ribbed tin with a striped awning over its door.
function garageSprite() {
  const W0 = 36, H0 = 30, c = newCanvas(W0, H0), g = c.getContext('2d');
  const box = (x, y, w, h, co) => { g.fillStyle = co; g.fillRect(x, y, w, h); };
  for (let x = 0; x < 34; x++) {
    const dx = (x + 0.5 - 17) / 17, top = Math.round(29 - Math.sqrt(Math.max(0, 1 - dx * dx)) * 22);
    for (let y = top; y < 29; y++) px(g, 1 + x, y, y === top || x === 0 || x === 33 ? INK : (x % 4 === 0 ? '#8e88a8' : dx < -0.45 ? '#e4def4' : dx > 0.5 ? '#9a94b4' : '#c4bedc'));
  }
  box(1, 28, 34, 1, INK);
  box(9, 15, 18, 14, INK); box(10, 16, 16, 12, '#3a3450'); box(10, 16, 16, 2, '#57506e'); box(12, 24, 12, 4, '#2a2540');      // the door, with the dark of the shed behind it
  for (let i = 0; i < 11; i++) { box(7 + i * 2, 11, 2, 4, i % 2 ? '#fbf3df' : '#d8463a'); px(g, 7 + i * 2, 15, i % 2 ? '#d4c4a0' : '#9c2c24'); px(g, 8 + i * 2, 15, i % 2 ? '#d4c4a0' : '#9c2c24'); }
  box(6, 10, 24, 1, INK); box(6, 11, 1, 5, INK); box(29, 11, 1, 5, INK);
  disc(g, 30.5, 22.5, 3.2, INK); disc(g, 30.5, 22.5, 2.2, '#57506e'); px(g, 30, 22, '#aab4c0');                  // a spare wheel on the wall
  return { c, ax: 18, ay: 29 };
}
// a lamp post for the track, a flag for the boulder you have picked, and the apron in front of the airlock
function lampSprite() {
  const c = newCanvas(7, 18), g = c.getContext('2d'), box = (x, y, w, h, co) => { g.fillStyle = co; g.fillRect(x, y, w, h); };
  box(2, 5, 3, 13, INK); box(3, 5, 1, 12, '#8e88a8'); box(1, 16, 5, 2, INK); box(2, 16, 3, 1, '#c4bedc');
  box(0, 0, 7, 6, INK); box(1, 1, 5, 4, '#ffe48a'); box(2, 2, 3, 2, '#fff8d0');
  return { c, ax: 3, ay: 17 };
}
const _flag = [];
function flagSprite(frame) {
  if (_flag[frame]) return _flag[frame];
  const c = newCanvas(12, 20), g = c.getContext('2d'), box = (x, y, w, h, co) => { g.fillStyle = co; g.fillRect(x, y, w, h); };
  box(1, 0, 3, 20, INK); box(2, 1, 1, 18, '#dfe6ee');
  for (let i = 0; i < 7; i++) { const w = frame ? (i < 2 || i > 4 ? 6 : 8) : (i < 2 || i > 4 ? 8 : 6); box(4, 1 + i, w, 1, INK); }
  for (let i = 0; i < 5; i++) { const w = (frame ? (i < 1 || i > 3 ? 5 : 7) : (i < 1 || i > 3 ? 7 : 5)) - 1; box(4, 2 + i, w, 1, i < 2 ? '#f08070' : '#d8463a'); }
  px(g, 5, 3, '#ffe48a'); px(g, 6, 4, '#ffe48a');
  return _flag[frame] = { c, ax: 2, ay: 19 };
}
function apronSprite() {
  const c = newCanvas(30, 12), g = c.getContext('2d'), box = (x, y, w, h, co) => { g.fillStyle = co; g.fillRect(x, y, w, h); };
  box(2, 0, 26, 9, '#3d2a1f'); box(3, 0, 24, 8, '#a8a2c0'); box(3, 0, 24, 1, '#c4bedc'); for (let x = 5; x < 26; x += 5) box(x, 1, 1, 7, '#8e88a8');
  for (let x = 3; x < 27; x += 4) box(x, 7, 2, 1, '#f2c23a');
  box(0, 8, 30, 3, '#3d2a1f'); box(1, 8, 28, 2, '#8e88a8'); box(1, 8, 28, 1, '#b8b2cc');
  return { c, ax: 15, ay: 1 };
}
// what somebody has to say: a little bubble with one picture in it, the way they do it in the meadow
const EMOTE = {
  air: ['.bbbb.', 'bBwBBb', 'bBBBBb', 'bBBBBb', '.bbbb.'],
  find: ['..yy..', '..yy..', '..yy..', '......', '..yy..'],
  star: ['..yy..', 'yyYYyy', '.yYYy.', '.yyyy.', 'yy..yy'],
};
const _emote = {};
function emoteSprite(kind) {
  if (_emote[kind]) return _emote[kind];
  const c = newCanvas(12, 12), g = c.getContext('2d'), box = (x, y, w, h, co) => { g.fillStyle = co; g.fillRect(x, y, w, h); }, m = EMOTE[kind] || EMOTE.find;
  box(1, 0, 10, 9, INK); box(0, 1, 12, 7, INK); box(1, 1, 10, 7, '#fffaf0'); box(4, 9, 3, 1, INK); box(5, 10, 2, 1, INK); px(g, 5, 9, '#fffaf0'); px(g, 5, 8, '#fffaf0');
  m.forEach((row, y) => { for (let x = 0; x < row.length; x++) { const co = _MAPCOL[row[x]]; if (co) px(g, 3 + x, 2 + y, co); } });
  return _emote[kind] = { c, ax: 5, ay: 11 };
}
