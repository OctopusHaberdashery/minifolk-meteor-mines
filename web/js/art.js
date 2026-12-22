// Minifolk Meteor Mines — every picture is drawn here, pixel by pixel: rocks, pods, the station, icons and the sky.
'use strict';

function newCanvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function hexRgb(h) { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
// towards white (a > 0) or black (a < 0)
function shadeRgb(c, a) { const f = a < 0 ? 0 : 255, t = Math.abs(a); return [Math.round(c[0] + (f - c[0]) * t), Math.round(c[1] + (f - c[1]) * t), Math.round(c[2] + (f - c[2]) * t)]; }
function shade(col, a) { const c = shadeRgb(hexRgb(col), a); return 'rgb(' + c[0] + ',' + c[1] + ',' + c[2] + ')'; }
const css = c => 'rgb(' + c[0] + ',' + c[1] + ',' + c[2] + ')';
const px = (g, x, y, col) => { g.fillStyle = col; g.fillRect(x, y, 1, 1); };
// a filled circle of whole pixels; col may be a function of (dx, dy) for shading
function disc(g, cx, cy, r, col) {
  for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
    const dx = x + 0.5 - cx, dy = y + 0.5 - cy; if (dx * dx + dy * dy <= r * r) px(g, x, y, typeof col === 'function' ? col(dx, dy) : col);
  }
}

// five tones for every material: glint, light, mid, dark, deep
const PAL = MATS.map(m => { if (!m) return null; const c = m.cols.map(hexRgb); return [shadeRgb(c[0], 0.4), c[0], c[1], c[2], shadeRgb(c[2], -0.35)]; });
const PAL_CSS = PAL.map(p => p && p.map(css));

// ---------------------------------------------------------------- rocks
// Paint a rock's cells onto its own little canvas. Edges facing up-left catch the light, edges facing down-right fall into shade.
function paintBody(b) {
  if (!b.cv) { b.cv = newCanvas(b.w, b.h); b.g = b.cv.getContext('2d'); b.im = b.g.createImageData(b.w, b.h); }
  const d = b.im.data, w = b.w, h = b.h, c = b.cells, seed = b.id * 977, dusty = !b.seen;
  for (let j = 0, idx = 0; j < h; j++) for (let i = 0; i < w; i++, idx++) {
    let v = c[idx]; const o = idx * 4;
    if (!v) { d[o + 3] = 0; continue; }
    if (dusty && isOre(v)) v = 1;              // until somebody has had a proper look, the ore is hidden under dust
    const hs = (((i * 374761393) ^ (j * 668265263) ^ seed) >>> 0) % 23;
    let t = v === 1 ? (hs < 3 ? 1 : hs < 15 ? 2 : 3) : v === HUSK ? (hs < 2 ? 1 : hs < 15 ? 2 : 3) : (hs < 6 ? 1 : hs < 16 ? 2 : 3);
    if (j === 0 || !c[idx - w] || i === 0 || !c[idx - 1]) t--;
    if (j === h - 1 || !c[idx + w] || i === w - 1 || !c[idx + 1]) t++;
    if (v === HUSK) { if ((i * 3 + j * 5 + seed) % 11 === 0) t++; }            // seams between the plates
    else if (v > 1 && hs === 22) t = 0;        // a glint in the ore
    const p = PAL[v][t < 0 ? 0 : t > 4 ? 4 : t];
    d[o] = p[0]; d[o + 1] = p[1]; d[o + 2] = p[2]; d[o + 3] = 255;
  }
  b.g.putImageData(b.im, 0, 0); b.pix = false;
}

// ---------------------------------------------------------------- pods
// A pod is a round hull with a bubble, and in the bubble a Minifolk: a produce head and no face.
const _pod = {};
function podSprite(role, headId) {
  const key = role + headId; if (_pod[key]) return _pod[key];
  const c = newCanvas(15, 14), g = c.getContext('2d'), col = ROLES[role].col, hd = HEAD[headId] || HEADS[0], cx = 7, cy = 6.5;
  const box = (x, y, w, h, co) => { g.fillStyle = co; g.fillRect(x, y, w, h); };
  if (role === 'cutter') { box(10, 5, 4, 3, INK); px(g, 11, 6, '#aab4c0'); px(g, 12, 6, '#ff8a70'); px(g, 13, 6, '#ffe9a0'); }
  if (role === 'hauler') { box(3, 10, 9, 4, INK); box(4, 11, 7, 2, '#b07a42'); box(4, 11, 7, 1, '#d8a05a'); px(g, 5, 10, '#f2c23a'); px(g, 8, 10, '#aebcc8'); }
  if (role === 'tug') { box(10, 3, 5, 3, INK); box(10, 8, 5, 3, INK); box(11, 4, 3, 1, '#cfd5dc'); box(11, 9, 3, 1, '#cfd5dc'); px(g, 13, 5, '#cfd5dc'); px(g, 13, 8, '#cfd5dc'); }
  if (role === 'scout') { box(10, 5, 4, 3, INK); px(g, 11, 6, '#aab4c0'); px(g, 12, 6, '#7ee0f0'); box(8, 0, 5, 3, INK); box(9, 1, 3, 1, '#dfe6ee'); px(g, 10, 0, '#7ee0f0'); px(g, 9, 2, INK); }
  if (role === 'borer') { box(10, 3, 2, 7, INK); box(12, 4, 2, 5, INK); px(g, 14, 6, INK); box(10, 4, 2, 5, '#aab4c0'); box(12, 5, 1, 3, '#dfe6ee'); px(g, 13, 6, '#aab4c0'); px(g, 11, 5, '#6a7482'); px(g, 11, 7, '#6a7482'); px(g, 12, 6, '#6a7482'); }
  if (role === 'popper') { disc(g, 12, 10.5, 2.9, INK); disc(g, 12, 10.5, 1.9, '#4a4658'); px(g, 11, 9, '#8f86b4'); px(g, 13, 7, INK); px(g, 14, 6, '#ffe48a'); }
  disc(g, cx, cy, 5.2, INK);
  disc(g, cx, cy, 4.2, (dx, dy) => { const s = dx + dy; return s < -2.5 ? shade(col, 0.4) : s > 2.5 ? shade(col, -0.32) : col; });
  box(3, 4, 6, 4, shade(col, -0.45));                     // the bubble's rim
  box(4, 4, 4, 4, '#bfe6f8'); px(g, 4, 4, '#ffffff'); px(g, 7, 7, '#8cc4e0');
  box(5, 5, 3, 3, hd.col); px(g, 5, 5, shade(hd.col, 0.4)); px(g, 7, 7, shade(hd.col, -0.3)); px(g, 6, 4, hd.leaf);
  return _pod[key] = { c, ax: 7, ay: 7 };
}

// ---------------------------------------------------------------- the station
// A snug round hull in barn red and cream, with a lit row of windows, a hopper mouth underneath and bunk pods that
// are added as the crew grows. The Belt Beacon is built up on its roof, and the Smelter sits beside it.
const _st = {};
const SMELT_AT = { x: 9.5, y: -ST_R - 9 };     // the top of the Smelter's chimney, from the middle of the station
function stationSprite(bunk, light, smelter) {
  const key = bunk + '.' + light + (smelter ? '.s' : ''); if (_st[key]) return _st[key];
  const W0 = 60, H0 = 84, ax = 30, ay = 56, c = newCanvas(W0, H0), g = c.getContext('2d'), R0 = ST_R;
  const box = (x, y, w, h, co) => { g.fillStyle = co; g.fillRect(ax + x, ay + y, w, h); };
  // bunk pods round the rim
  for (let n = 0; n < Math.min(8, bunk); n++) {
    const a = [Math.PI, 0, Math.PI * 0.8, Math.PI * 0.2, Math.PI * 1.2, -Math.PI * 0.2, Math.PI * 0.62, Math.PI * 0.38][n], x = ax + Math.cos(a) * (R0 + 3), y = ay + Math.sin(a) * (R0 + 3);
    disc(g, x, y, 4.4, INK); disc(g, x, y, 3.4, (dx, dy) => dx + dy < -1.5 ? '#f4ecd8' : dx + dy > 2 ? '#b8a888' : '#dcd0b4'); px(g, Math.floor(x), Math.floor(y), '#ffe48a');
  }
  // the beacon on the roof
  if (light > 0) { box(-5, -R0 - 3, 10, 5, INK); box(-4, -R0 - 2, 8, 3, '#8a8478'); box(-4, -R0 - 2, 8, 1, '#b0a898'); }
  if (light > 1) { box(-4, -R0 - 16, 8, 14, INK); for (let s = 0; s < 4; s++) box(-3, -R0 - 15 + s * 3, 6, 3, s % 2 ? '#d8463a' : '#fbf3df'); box(1, -R0 - 15, 2, 12, 'rgba(0,0,0,.14)'); }
  if (light > 2) { box(-5, -R0 - 22, 10, 7, INK); box(-4, -R0 - 21, 8, 5, '#9ad0e8'); box(-4, -R0 - 21, 2, 5, '#cfefff'); box(-6, -R0 - 23, 12, 2, INK); box(-5, -R0 - 23, 10, 1, '#d8463a'); }
  if (light > 3) { box(-2, -R0 - 20, 4, 3, '#ffe48a'); box(-1, -R0 - 20, 2, 2, '#ffffff'); box(-2, -R0 - 26, 4, 3, INK); box(-1, -R0 - 25, 2, 2, '#d8463a'); }
  // the Smelter: a squat brick furnace with a glowing door and a chimney (the hull covers its foot)
  if (smelter) {
    box(8, -R0 - 9, 3, 6, INK); box(9, -R0 - 8, 1, 5, '#8a8478'); box(8, -R0 - 9, 3, 1, INK); box(7, -R0 - 9, 5, 1, INK);
    box(6, -R0 - 4, 7, 9, INK); box(7, -R0 - 3, 5, 7, '#a25424'); box(7, -R0 - 3, 5, 1, '#d67c3a'); box(11, -R0 - 2, 1, 6, '#7a3a18');
    box(8, -R0 - 1, 3, 3, '#2a1d16'); box(8, -R0, 3, 2, '#ff9a4a'); box(9, -R0, 1, 1, '#ffe48a');
  }
  // aerial
  box(-9, -R0 - 6, 1, 7, INK); box(-10, -R0 - 7, 3, 2, INK);
  // hopper mouth
  box(-7, R0 - 3, 14, 7, INK); box(-6, R0 - 2, 12, 5, '#f2c23a'); box(-4, R0 - 1, 8, 4, '#2a1d16'); box(-6, R0 - 2, 12, 1, '#ffe48a');
  hullPaint(g, ax, ay, true);
  return _st[key] = { c, ax, ay };
}
// the round hull itself. painted: with its red band, lit windows and roof hatch; otherwise bare plates, as it is on
// the pad before the cabin is fitted
function hullPaint(g, ax, ay, painted) {
  const R0 = ST_R, box = (x, y, w, h, co) => { g.fillStyle = co; g.fillRect(ax + x, ay + y, w, h); };
  disc(g, ax, ay, R0 + 1, INK);
  disc(g, ax, ay, R0, (dx, dy) => {
    const s = dx * 0.7 + dy;
    if (painted && dy > -4.5 && dy < 4.5) { if (dy < -3.5 || dy > 3.5) return '#fbf3df'; return s > 9 ? '#9c2c24' : s < -10 ? '#e86a5a' : '#c8463a'; }
    if (!painted && (Math.floor(dx + 60) % 7 === 0 || Math.floor(dy + 60) % 8 === 0)) return s > 6 ? '#a8987a' : '#c8b894';      // seams between the plates
    return s < -12 ? '#fffaf0' : s > 12 ? '#b8a482' : s > 6 ? '#d4c4a0' : '#eaddbe';
  });
  if (painted) {
    for (let n = -2; n <= 2; n++) { box(n * 6 - 1, -2, 3, 4, INK); box(n * 6 - 1, -1, 3, 2, '#ffe48a'); box(n * 6 - 1, -1, 1, 1, '#fff8d0'); }
    box(-3, -R0 + 2, 6, 3, '#b8a482'); box(-3, -R0 + 2, 6, 1, '#fffaf0');      // roof hatch
  }
  for (const a of [0.7, 1.4, 2.1, 2.8, -0.7, -1.4, -2.1, -2.8]) px(g, Math.floor(ax + Math.sin(a) * (R0 - 3)), Math.floor(ay - Math.cos(a) * (R0 - 3)), 'rgba(61,42,31,.45)');
}

// ---------------------------------------------------------------- the yard on the Moon
// A round landing pad with a gantry beside it. The ship is built on it a stage at a time:
// 1 the Frame (ribs), 2 the Hull (bare plates), 3 the Cabin (paint, windows, aerial), 4 the Engines. Finished, it is the
// station of the belt, sitting on its legs. hull: false leaves the ship off, for when it has just left.
const _yard = {};
function yardSprite(stage, hull) {
  const key = stage + (hull ? 'h' : ''); if (_yard[key]) return _yard[key];
  const W0 = 64, H0 = 84, ax = 32, ay = 56, c = newCanvas(W0, H0), g = c.getContext('2d'), R0 = ST_R;
  const box = (x, y, w, h, co) => { g.fillStyle = co; g.fillRect(ax + x, ay + y, w, h); };
  // the pad: poured stone, a ring of hazard marks, a landing circle
  disc(g, ax, ay, 23, INK);
  disc(g, ax, ay, 22, (dx, dy) => { const s = dx + dy; return s < -18 ? '#8d87a6' : s > 18 ? '#5a5674' : '#726d8c'; });
  for (let n = 0; n < 24; n++) { const a = n / 24 * TAU, x = Math.floor(ax + Math.cos(a) * 20), y = Math.floor(ay + Math.sin(a) * 20); g.fillStyle = n % 2 ? '#f2c23a' : '#3d2a1f'; g.fillRect(x, y, 2, 2); }
  for (let n = 0; n < 40; n++) { const a = n / 40 * TAU; if (n % 2) px(g, Math.floor(ax + Math.cos(a) * 13), Math.floor(ay + Math.sin(a) * 13), '#a8a2c0'); }
  if (!hull || stage < 1) { box(-1, -5, 2, 10, '#a8a2c0'); box(-5, -1, 10, 2, '#a8a2c0'); }          // the cross in the middle of an empty pad
  // gantry: a lattice tower beside the pad with an arm over it
  box(21, -R0 - 12, 5, R0 + 22, INK); box(22, -R0 - 11, 3, R0 + 20, '#8a8478');
  for (let y = -R0 - 10; y < 9; y += 4) { box(22, y, 3, 1, '#5c5648'); px(g, ax + 23, ay + y + 2, '#c8c0ac'); }
  box(10, -R0 - 13, 16, 3, INK); box(11, -R0 - 12, 14, 1, '#b0a898'); box(11, -R0 - 10, 1, 4, INK); px(g, ax + 11, ay - R0 - 6, '#f2c23a');
  if (!hull || stage < 1) return _yard[key] = { c, ax, ay };
  // landing legs, splayed out from under the hull
  for (const sx of [-1, 1]) { box(sx * 15 - 2, 11, 5, 5, INK); box(sx * 15 - 1, 12, 3, 3, '#8a8478'); box(sx * 15 - 1, 12, 3, 1, '#c8c0ac'); box(sx * 18 - 2, 15, 5, 3, INK); box(sx * 18 - 1, 16, 3, 1, '#b0a898'); }
  if (stage >= 4) {                             // engine bells
    for (const sx of [-1, 1]) { box(sx * 9 - 3, R0 - 4, 6, 8, INK); box(sx * 9 - 2, R0 - 3, 4, 6, '#6a7482'); box(sx * 9 - 2, R0 - 3, 4, 1, '#aab4c0'); box(sx * 9 - 1, R0 + 1, 2, 2, '#2a1d16'); }
  }
  if (stage === 1) {                            // just the ribs: you can see the pad through them
    for (let y = -R0 - 1; y <= R0 + 1; y++) for (let x = -R0 - 1; x <= R0 + 1; x++) {
      const q = (x + 0.5) * (x + 0.5) + (y + 0.5) * (y + 0.5); if (q > (R0 + 1) * (R0 + 1)) continue;
      const rim = q > (R0 - 1.2) * (R0 - 1.2), rib = Math.abs(x) % 8 < 1 || Math.abs(y) % 8 < 1; if (!rim && !rib) continue;
      px(g, ax + x, ay + y, q > R0 * R0 ? INK : rim ? (x + y < -8 ? '#dfe6ee' : x + y > 8 ? '#6a7482' : '#aab4c0') : (Math.abs(x) % 8 < 1 && Math.abs(y) % 8 < 1 ? '#dfe6ee' : '#8f99a6'));
    }
    return _yard[key] = { c, ax, ay };
  }
  hullPaint(g, ax, ay, stage >= 3);
  if (stage === 2) { box(-12, -9, 6, 5, '#f2c23a'); box(-12, -9, 6, 1, '#ffe48a'); box(-11, -7, 4, 2, '#3d2a1f'); }      // a hatch still open, and work to do
  return _yard[key] = { c, ax, ay };
}

// ---------------------------------------------------------------- the Moon underfoot, and what is on its horizon
// The ground: fine dust in three tones with craters, lit from the upper left like everything else. It repeats every
// GROUND units, and wraps so that the join does not show.
const GROUND = 512;
function groundTile() {
  const N = GROUND, c = newCanvas(N, N), g = c.getContext('2d'), im = g.createImageData(N, N), d = im.data, rnd = seeded(8128), G = 16;
  const lat = () => { const a = []; for (let i = 0; i < G * G; i++) a.push(rnd()); return a; };
  const l1 = lat(), l2 = lat();
  const samp = (a, x, y, k) => { const fx = x / N * G * k, fy = y / N * G * k, i = Math.floor(fx), j = Math.floor(fy), tx = fx - i, ty = fy - j, sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty), q = (u, v) => a[((v % G + G) % G) * G + ((u % G + G) % G)];
    return lerp(lerp(q(i, j), q(i + 1, j), sx), lerp(q(i, j + 1), q(i + 1, j + 1), sx), sy); };
  const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5], tone = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) tone[y * N + x] = samp(l1, x, y, 1) * 0.7 + samp(l2, x, y, 2) * 0.3 + (bayer[(y & 3) * 4 + (x & 3)] / 16 - 0.5) * 0.16;
  // craters: a dish (darker, in shadow under its upper-left lip) with a bright lip lower right
  const mark = new Int8Array(N * N);
  for (let n = 0; n < 46; n++) {
    const big = n < 3, r = big ? 14 + rnd() * 12 : 2.5 + rnd() * 7, cx = rnd() * N, cy = rnd() * N;
    for (let dy = -Math.ceil(r) - 2; dy <= Math.ceil(r) + 2; dy++) for (let dx = -Math.ceil(r) - 2; dx <= Math.ceil(r) + 2; dx++) {
      const q = Math.hypot(dx, dy) / r; if (q > 1.12) continue;
      const idx = ((Math.floor(cy + dy) % N + N) % N) * N + ((Math.floor(cx + dx) % N + N) % N), s = (dx + dy) / r;
      mark[idx] = q > 0.9 ? (s > 0.25 ? 3 : s < -0.25 ? -2 : mark[idx]) : (s < -0.55 ? -3 : s > 0.75 ? 1 : -1);
    }
  }
  const PALG = [[74, 69, 100], [98, 93, 124], [114, 109, 141], [129, 124, 156], [154, 149, 180], [190, 185, 212]];      // deep shade .. bright lip
  for (let i = 0; i < N * N; i++) {
    const t = tone[i]; let k = t < 0.4 ? 1 : t < 0.62 ? 2 : 3;
    const m = mark[i]; if (m === 3) k = 5; else if (m === 1) k = 4; else if (m === -1) k = Math.max(1, k - 1); else if (m === -2) k = 1; else if (m === -3) k = 0;
    else if (rnd() < 0.004) k = 4;              // a pebble catching the light
    const p = PALG[k], o = i * 4; d[o] = p[0]; d[o + 1] = p[1]; d[o + 2] = p[2]; d[o + 3] = 255;
  }
  g.putImageData(im, 0, 0); return c;
}
// far hills along the horizon, to tile sideways
function hillStrip() {
  const N = 512, H = 30, c = newCanvas(N, H), g = c.getContext('2d'), rnd = seeded(31), ph = [rnd() * TAU, rnd() * TAU, rnd() * TAU, rnd() * TAU];
  for (let x = 0; x < N; x++) {
    const a = x / N * TAU, top = Math.round(H - 7 - 7 * Math.sin(a * 2 + ph[0]) - 5 * Math.sin(a * 5 + ph[1]) - 3 * Math.sin(a * 11 + ph[2]) - 1.5 * Math.sin(a * 23 + ph[3]));
    for (let y = Math.max(0, top); y < H; y++) px(g, x, y, y === top ? '#b0aaca' : y < top + 3 && Math.sin(a * 5 + ph[1]) > 0 ? '#8a84a8' : '#6a6588');
  }
  return c;
}
// the Earth, three-quarters lit
function earthSprite() {
  const R0 = 21, c = newCanvas(R0 * 2 + 4, R0 * 2 + 4), g = c.getContext('2d'), cx = R0 + 2, cy = R0 + 2, rnd = seeded(1969), land = [];
  for (let n = 0; n < 9; n++) land.push([cx + (rnd() - 0.5) * R0 * 1.6, cy + (rnd() - 0.5) * R0 * 1.6, 3 + rnd() * 6]);
  const cloud = []; for (let n = 0; n < 7; n++) cloud.push([cx + (rnd() - 0.5) * R0 * 1.8, cy + (rnd() - 0.5) * R0 * 1.8, 2 + rnd() * 5]);
  const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  disc(g, cx, cy, R0, (dx, dy) => {
    const x = cx + dx, y = cy + dy, s = (dx * 0.8 + dy * 0.6) / R0 + (bayer[((y | 0) & 3) * 4 + ((x | 0) & 3)] / 16 - 0.5) * 0.25, night = s > 0.55;
    if (cloud.some(q => (x - q[0]) * (x - q[0]) * 0.35 + (y - q[1]) * (y - q[1]) < q[2])) return night ? '#3a4a6a' : s > 0.1 ? '#c8d8ea' : '#ffffff';
    if (land.some(q => (x - q[0]) * (x - q[0]) + (y - q[1]) * (y - q[1]) < q[2] * q[2])) return night ? '#1c3a34' : s > 0.1 ? '#3f8a4a' : '#6ab85a';
    return night ? '#162a54' : s > 0.1 ? '#2f62b8' : s > -0.5 ? '#4a8ae0' : '#7ab4f4';
  });
  return c;
}
// Dragonmelon Dome: a great glass bubble on a low wall, with gardens, little houses and dragonmelon vines inside, and
// the airlock the crew come out of in the middle of the wall. Anchored at the middle of its foot.
function domeSprite() {
  const W0 = 200, H0 = 86, c = newCanvas(W0, H0), g = c.getContext('2d'), cx = W0 / 2, base = H0 - 12, rx = 94, ry = 70, rnd = seeded(2026);
  const box = (x, y, w, h, co) => { g.fillStyle = co; g.fillRect(Math.round(x), Math.round(y), w, h); };
  const inside = (x, y) => { const ex = (x + 0.5 - cx) / rx, ey = (y + 0.5 - base) / ry; return y < base && ex * ex + ey * ey <= 1; };
  const hill = x => base - 12 - 6 * Math.sin((x - 20) / 31) - 3 * Math.sin(x / 13 + 1.3);
  // air and ground
  for (let y = 0; y < base; y++) for (let x = 0; x < W0; x++) {
    if (!inside(x, y)) continue; const h = hill(x);
    px(g, x, y, y > h + 5 ? ((x + y) % 5 === 0 ? '#4a9030' : '#3f7f25') : y > h + 1 ? '#5aa335' : y > h ? '#9ad870' : y > base - 44 ? ((x + y * 2) % 3 === 0 && y > base - 32 ? '#3a7286' : '#2f6278') : '#274f68');
  }
  const put = (x, y, w, h, co) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (inside(Math.round(x) + i, Math.round(y) + j)) px(g, Math.round(x) + i, Math.round(y) + j, co); };
  // trees, houses, vines
  for (let n = 0; n < 10; n++) {
    const x = cx - 80 + n * 17 + rnd() * 6, h = hill(x), kind = n % 3;
    if (kind === 0) {                           // a round tree
      put(x, h - 7, 2, 8, '#6a4a2a'); for (let j = -6; j <= 3; j++) for (let i = -5; i <= 5; i++) if (i * i + j * j * 1.3 <= 27) put(x + 1 + i, h - 11 + j, 1, 1, i + j < -3 ? '#9ad870' : i + j > 3 ? '#2f6a1c' : '#5aa335');
    } else if (kind === 1) {                    // a little house, barn red and cream
      const w = 11 + (n % 2) * 3, hh = 7 + (n % 4);
      put(x - 1, h - hh, w + 2, hh + 1, INK); put(x, h - hh + 1, w, hh, '#fbf3df'); put(x + w - 3, h - hh + 1, 3, hh, '#d4c4a0');
      for (let j = 0; j < 5; j++) { put(x - 2 + j, h - hh - j - 1, w + 4 - j * 2, 1, j ? '#c8463a' : '#9c2c24'); }
      put(x + 2, h - hh + 3, 2, 2, '#ffe48a'); if (w > 11) put(x + 7, h - hh + 3, 2, 2, '#ffe48a'); put(x + w - 5, h - 4, 3, 4, '#8a5a32');
    } else {                                    // a dragonmelon vine on a pole
      put(x, h - 15, 1, 16, '#3f7f25'); put(x - 3, h - 12, 3, 1, '#5aa335'); put(x + 1, h - 9, 3, 1, '#5aa335'); put(x - 2, h - 6, 2, 1, '#5aa335');
      for (const q of [[-4, -15], [2, -12], [-3, -8]]) { put(x + q[0], h + q[1], 4, 4, '#e83a8a'); put(x + q[0], h + q[1], 2, 1, '#ff8ac0'); put(x + q[0] + 3, h + q[1] + 3, 1, 1, '#a81a5a'); put(x + q[0] + 1, h + q[1] - 1, 2, 1, '#9ad870'); }
    }
  }
  // glass: ribs, a sheen on the upper left, and the rim
  for (let y = 0; y < base; y++) for (let x = 0; x < W0; x++) {
    if (!inside(x, y)) continue;
    const ex = (x + 0.5 - cx) / rx, ey = (y + 0.5 - base) / ry, q = ex * ex + ey * ey, w = Math.sqrt(Math.max(1e-6, 1 - ey * ey)), lon = ex / w;
    const rim = !inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1);
    if (rim) px(g, x, y, ex + ey < -0.6 ? '#ffffff' : '#bfe6f8');
    else if (q > 0.93) px(g, x, y, 'rgba(191,230,248,.55)');
    else if (Math.abs(lon * 5 - Math.round(lon * 5)) < 0.035 / w || Math.abs(ey * -4 - Math.round(ey * -4)) < 0.03) px(g, x, y, 'rgba(210,240,255,.34)');
    else if (ex * 0.8 + ey < -0.72 && ex * 0.8 + ey > -1.02 && (x + y) % 2 === 0) px(g, x, y, 'rgba(255,255,255,.3)');
  }
  // the wall it stands on, and the airlock
  box(cx - rx - 4, base, rx * 2 + 8, 12, INK); box(cx - rx - 3, base + 1, rx * 2 + 6, 10, '#8e88a8'); box(cx - rx - 3, base + 1, rx * 2 + 6, 2, '#c4bedc'); box(cx - rx - 3, base + 8, rx * 2 + 6, 3, '#6a6588');
  for (let x = cx - rx + 5; x < cx + rx - 4; x += 14) { box(x, base + 4, 5, 3, '#3d2a1f'); box(x + 1, base + 5, 3, 1, x % 28 < 14 ? '#ffe48a' : '#7ee0f0'); }
  box(cx - 13, base - 9, 26, 21, INK); box(cx - 12, base - 8, 24, 20, '#b8b2cc'); box(cx - 12, base - 8, 24, 2, '#e4def4');
  box(cx - 8, base - 4, 16, 16, '#3d2a1f'); box(cx - 7, base - 3, 14, 15, '#57506e'); box(cx - 1, base - 3, 1, 15, '#3d2a1f'); box(cx - 7, base - 3, 14, 1, '#7a7494');
  for (let x = -12; x < 12; x += 4) box(cx + x, base - 10, 2, 2, (x / 4) % 2 ? '#f2c23a' : '#3d2a1f');
  box(cx - 16, base - 12, 3, 3, '#ff5a4a'); box(cx + 13, base - 12, 3, 3, '#9ad870');
  return { c, ax: cx, ay: H0 };
}


// ---------------------------------------------------------------- icons
const _MAPCOL = { '#': INK, w: '#ffffff', p: '#fbf3df', y: '#f2c23a', Y: '#ffe48a', r: '#d8463a', R: '#f08070', b: '#4f7fb8', B: '#9ac4f0', g: '#5aa335', G: '#9ad870', o: '#e8843a',
  s: '#aab4c0', S: '#dfe6ee', d: '#6a7482', n: '#8a5a32', N: '#b07a42', k: '#2a1d16' };
const ICON_MAPS = {
  // the same tools as they are on the Moon, where everything is done by hand
  m_poker: ['............', '...######...', '..#sSSSSs#..', '..#ssssss#..', '..#dsssdd#..', '...##nN##...', '....#nN#....', '....#nN#....', '....#nN#....', '....#nN#....', '....#nN#....', '.....##.....'],
  m_lens: ['............', '..#######...', '.#SSssssd#..', '#Ss##nN##d#.', '#s#.#nN#.#d#', '.#..#nN#..#.', '....#nN#....', '....#nN#....', '....#nN#....', '....#nN#....', '....#nN#....', '.....##.....'],
  m_basket: ['............', '....#..#....', '...#N##N#...', '....#nn#....', '...#NNNN#...', '..#NNNNnn#..', '.#NNNNNnnn#.', '.#NNNNnnnn#.', '.#NNNnnnnn#.', '.#NNnnnnnn#.', '..#nnnnnn#..', '...######...'],
  m_thrust: ['............', '...#####....', '...#ppp#....', '...#ppp#....', '...#ppp#....', '...#rrr#....', '...#ppp###..', '...#pppppp#.', '..#ppppppp#.', '..#ddddddd#.', '..#########.', '............'],
  m_scoop: ['.........##.', '........#N#.', '.......#N#..', '......#N#...', '.....#N#....', '....#N#.....', '...#N#......', '.#####......', '#sssss#.....', '#s#s#s#.....', '#.#.#.#.....', '............'],
  m_winch: ['............', '...#.##.#...', '..#N#yy#o#..', '.#NnNyyoo#..', '############', '#SSSSSSSSSS#', '#ssssssssss#', '#dddddddddd#', '############', '.#k#....#k#.', '#kSk#..#kSk#', '.###....###.'],
  m_magnet: ['....####....', '...#dssd#...', '....#ss#....', '...######...', '..#SSsssd#..', '..#SBBBsd#..', '..#SBwBsd#..', '..#SBBBsd#..', '..#Sssssd#..', '..#Sssssd#..', '..#Sssssd#..', '...######...'],
  star: ['.....##.....', '.....##.....', '....#YY#....', '....#YY#....', '#####YY#####', '#YYYYYYyyyy#', '.#YYYYyyyy#.', '..#YYyyyy#..', '..#Yyyyyy#..', '.#Yyy##yyy#.', '.#yy#..#yy#.', '.###....###.'],
  shop: ['........##..', '.......#s#..', '......#s#..#', '......#ss##s', '.....#Sssss#', '....#Sss###.', '...#Sss#....', '..#Sss#.....', '.#nNs#......', '#nN##.......', '#N#.........', '.#..........'],
  magnet: ['.####..####.', '#www#..#www#', '#www#..#www#', '#rRr#..#rRr#', '#rRr#..#rRr#', '#rRr####rRr#', '#rRrrrrrrRr#', '#rRRRRRRRRr#', '.#rrrrrrrr#.', '..########..', '............', '............'],
  radio: ['.#........#.', '#..#....#..#', '#.#..##..#.#', '#.#.#yy#.#.#', '#.#..##..#.#', '#..#.##.#..#', '.#...##...#.', '.....##.....', '....#ss#....', '....#ss#....', '...#ssss#...', '...######...'],
  winch: ['....####....', '...#ssss#...', '...#s##s#...', '....#ss#....', '....#ss#....', '....#ss#....', '.##.#ss#....', '#sS##ss#....', '#sS#.#s#....', '#sSs##s#....', '.#sSSSs#....', '..#####.....'],
  bunk: ['............', '#...........', '#b#.........', '#b#.......#.', '#b########b#', '#bwwRRRRRRb#', '#bwwRRRRRRb#', '#bbbbbbbbbb#', '############', '#b#......#b#', '###......###', '............'],
  beacon: ['.....##.....', '....#rr#....', '...#YYYY#...', '...#YwwY#...', '...######...', '....#ww#....', '....#rr#....', '....#ww#....', '...#rrrr#...', '...#wwww#...', '..#rrrrrr#..', '..########..'],
  thrust: ['...######...', '...#sSSs#...', '...#ssss#...', '..#dssssd#..', '..########..', '...#oYYo#...', '...#oYYo#...', '...#oYyo#...', '....#oy#....', '....#oo#....', '.....##.....', '............'],
  basket: ['...######...', '..#......#..', '.#..y.S...#.', '.#.yyrSS..#.', '############', '#NnNnNnNnNn#', '#nNnNnNnNnN#', '#NnNnNnNnNn#', '.#nNnNnNnN#.', '.#NnNnNnNn#.', '..########..', '............'],
  scoop: ['............', '..B.........', '.B..B.......', 'B..B..B.....', 'B.B..B..###.', 'B.B.B..#bbb#', 'B.B.B..#bBb#', 'B.B..B.#bbb#', 'B..B..B.###.', '.B..B.......', '..B.........', '............'],
  lens: ['....####....', '..##BBBB##..', '.#BBwwBBBB#.', '.#BwwBBBBb#.', '#BBwBBBBBbb#', '#BBBBBBBBbb#', '#BBBBBBBbbb#', '#BBBBBBbbbb#', '.#BBBbbbbb#.', '.#bbbbbbbb#.', '..##bbbb##..', '....####....'],
  poker: ['.........w.w', '..........Y.', '.........YwY', '........Y.Y.', '.......Y....', '......Y.....', '.....Y......', '....Y.......', '.###Y.......', '#ss#........', '#sSs#.......', '#####.......'],
  hold: ['............', '.##########.', '#NNNNNNNNNN#', '############', '#nN#nNnN#nN#', '#nN#NnNn#nN#', '#nN#nNnN#nN#', '#nN#NnNn#nN#', '#nN#nNnN#nN#', '############', '............', '............'],
  cut: ['r...........', '.r....###...', '...r.#sss#..', '....r#ssss#.', '.###..rsss#.', '#sss#..r.#..', '#ssss#..r...', '#ssss#...r..', '.#sss#......', '..###.....r.', '...........r', '............'],
  fit: ['....####....', '..##....##..', '.#........#.', '.#...##...#.', '#...#..#...#', '#..#.rr.#..#', '#..#.rr.#..#', '#...#..#...#', '.#...##...#.', '.#........#.', '..##....##..', '....####....'],
  gear: ['....####....', '.##.#ss#.##.', '#ss##ss##ss#', '#sSSsssssss#', '.#Ss####ss#.', '##s#....#s##', '#ss#....#sd#', '##s#....#d##', '.#ss####dd#.', '#sssssssddd#', '#ss##sd##dd#', '.##.#dd#.##.'],
  mast: ['....####....', '....#NN#....', '.####Nn####.', '.#pp#Nn#pp#.', '.####Nn####.', '....#Nn#....', '....#Nn#....', '....#Nn#....', '...##Nn##...', '..#ssssss#..', '..#sdddds#..', '..########..'],
  pierce: ['.....##.....', '....#Bw#....', '....#BB#....', '...#BwBb#...', '...#BBBb#...', 'rr#BBBBbb#YY', 'rr#BBBBbb#YY', '.#BBBBBbbb#.', '.#BBBBbbbb#.', '############', '............', '............'],
  drill: ['............', '.####.......', '#sSs##......', '#sSsdS##....', '#sSsdSsd##..', '#sSsdSsdSs##', '#sSsdSsdSs##', '#sSsdSsd##..', '#sSsdS##....', '#sSs##......', '.####.......', '............'],
  pip: ['.........Y..', '........#o#.', '.......#....', '...#####....', '..#ddddd#...', '.#dSdddkk#..', '.#dSddkkk#..', '.#dddkkkk#..', '.#ddkkkkk#..', '..#kkkkk#...', '...#####....', '............'],
  smelter: ['.......###..', '.......#s#..', '.......#s#..', '..########..', '.#NNNNNNNN#.', '.#nnnnnnnn#.', '.#n######n#.', '.#n#oYYo#n#.', '.#n#YwwY#n#.', '.#n#oYYo#n#.', '.#nnnnnnnn#.', '.##########.'],
  hearth: ['.....#......', '....#o#.....', '....#o#.#...', '...#oo##o#..', '..#ooYoooo#.', '..#oYYYooo#.', '.#ooYwYYoo#.', '.#oYYwwYoo#.', '.#oYwwwYoo#.', '..#oYwwYo#..', '...#oooo#...', '....####....'],
  ship: ['....####....', '..##pppp##..', '.#pppppppp#.', '#pppppppppp#', '#rrrrrrrrrr#', '#rYrYrYrYrr#', '#rrrrrrrrrr#', '#pppppppppp#', '.#pppppppp#.', '..##pppp##..', '...#oYYo#...', '....#oo#....'],
  warn: ['.....##.....', '....#YY#....', '....#YY#....', '...#Y##Y#...', '...#Y##y#...', '..#YY##yy#..', '..#YY##yy#..', '.#YYY##yyy#.', '.#YYYYyyyy#.', '#YYYY##yyyy#', '#YYYyyyyyyy#', '############'],
};
const _ico = {};
function iconCanvas(k) {
  const c = newCanvas(16, 16), g = c.getContext('2d');
  if (ICON_MAPS[k]) { ICON_MAPS[k].forEach((row, y) => { for (let x = 0; x < row.length; x++) { const co = _MAPCOL[row[x]]; if (co) px(g, x + 2, y + 2, co); } }); }
  else if (MAT[k]) {                           // a little heap of the stuff
    const m = MAT[k], P = PAL_CSS[m.i];
    const lump = (x, y, r) => {
      if (m.gem) { for (let dy = -r - 1; dy <= r + 1; dy++) for (let dx = -r - 1; dx <= r + 1; dx++) { const q = Math.abs(dx) + Math.abs(dy); if (q <= r + 1) px(g, x + dx, y + dy, q > r ? INK : dx + dy < -1 ? P[0] : dx + dy > 1 ? P[3] : dx < 0 ? P[1] : P[2]); } }
      else { disc(g, x + 0.5, y + 0.5, r + 1, INK); disc(g, x + 0.5, y + 0.5, r, (dx, dy) => dx + dy < -r * 0.7 ? P[1] : dx + dy > r * 0.7 ? P[3] : P[2]); px(g, x - 1, y - 1, P[0]); }
    };
    lump(4, 10, 3); lump(11, 10, 3); lump(8, 5, 3);
  }
  else if (k.slice(0, 4) === 'bar_' && MAT[k.slice(4)]) {      // two bars of the stuff, stacked
    const P = PAL_CSS[MAT[k.slice(4)].i];
    const bar = (x, y) => {
      g.fillStyle = INK; g.fillRect(x + 1, y, 9, 1); g.fillRect(x, y + 1, 11, 4); g.fillRect(x + 1, y + 5, 9, 1);
      g.fillStyle = P[2]; g.fillRect(x + 1, y + 1, 9, 4); g.fillStyle = P[1]; g.fillRect(x + 2, y + 1, 7, 1); g.fillStyle = P[3]; g.fillRect(x + 1, y + 4, 9, 1);
      px(g, x + 2, y + 2, P[0]); px(g, x + 3, y + 2, P[0]);
    };
    bar(4, 9); bar(1, 4);
  }
  else if (k === 'coin') { disc(g, 8, 8, 7, INK); disc(g, 8, 8, 6, (dx, dy) => dx + dy < -4 ? '#fff29a' : dx + dy > 4 ? '#c08a1a' : '#f2c23a'); disc(g, 8, 8, 3.2, '#ffe48a'); disc(g, 8.3, 8.3, 2.2, '#f2c23a'); }
  else if (k.slice(0, 5) === 'suit_') { const s = suitSprite(k.slice(5), k === 'suit_fig' ? 'fig' : 'apple', 'stand', 0, 0); g.drawImage(s.c, -1, -3); }      // the job as it is done on the Moon, on foot
  else if (ROLES[k]) { const s = podSprite(k, 'apple'); g.drawImage(s.c, 0, 1); }
  return c;
}
function iconURL(k) { return _ico[k] || (_ico[k] = iconCanvas(k).toDataURL()); }
const _podURL = {};
function podURL(role, head) { const key = role + head; if (!_podURL[key]) { const c = newCanvas(16, 16); c.getContext('2d').drawImage(podSprite(role, head).c, 0, 1); _podURL[key] = c.toDataURL(); } return _podURL[key]; }

// ---------------------------------------------------------------- the sky
function seeded(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
function starTile(seed, n, bright) {
  const c = newCanvas(256, 256), g = c.getContext('2d'), rnd = seeded(seed);
  for (let i = 0; i < n; i++) {
    const x = (rnd() * 256) | 0, y = (rnd() * 256) | 0, t = rnd();
    px(g, x, y, t < 0.6 ? 'rgba(200,190,230,' + (0.25 + bright * 0.3) + ')' : t < 0.9 ? 'rgba(255,240,210,' + (0.5 + bright * 0.4) + ')' : '#ffffff');
  }
  return c;
}
// soft clouds of colour, banded and dithered so they stay pixel art
function nebula(seed) {
  const N = 256, c = newCanvas(N, N), g = c.getContext('2d'), im = g.createImageData(N, N), d = im.data, rnd = seeded(seed), G = 9;
  const lat = (oct) => { const a = []; for (let i = 0; i < (G * oct + 1) * (G * oct + 1); i++) a.push(rnd()); return a; };
  const l1 = lat(1), l2 = lat(2), l3 = lat(1);
  const samp = (a, oct, x, y) => { const n = G * oct, fx = x / N * (n - 1), fy = y / N * (n - 1), i = fx | 0, j = fy | 0, tx = fx - i, ty = fy - j, sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty), w = n + 1;
    return lerp(lerp(a[j * w + i], a[j * w + i + 1], sx), lerp(a[(j + 1) * w + i], a[(j + 1) * w + i + 1], sx), sy); };
  const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const ex = (x - N / 2) / (N / 2), ey = (y - N / 2) / (N / 2), edge = Math.max(0, 1 - (ex * ex + ey * ey));
    const v = (samp(l1, 1, x, y) * 0.65 + samp(l2, 2, x, y) * 0.35) * edge + (bayer[(y & 3) * 4 + (x & 3)] / 16 - 0.5) * 0.09, hue = samp(l3, 1, x, y);
    const o = (y * N + x) * 4; let col = null;
    if (v > 0.58) col = hue > 0.5 ? [92, 52, 118] : [44, 88, 116];
    else if (v > 0.48) col = hue > 0.5 ? [64, 40, 94] : [36, 62, 98];
    else if (v > 0.38) col = [40, 29, 68];
    if (col) { d[o] = col[0]; d[o + 1] = col[1]; d[o + 2] = col[2]; d[o + 3] = 255; }
  }
  g.putImageData(im, 0, 0); return c;
}
// the Moon, far off, with the glass of Dragonmelon Dome catching the light
function moonSprite() {
  const R0 = 30, c = newCanvas(R0 * 2 + 4, R0 * 2 + 4), g = c.getContext('2d'), cx = R0 + 2, cy = R0 + 2, rnd = seeded(77);
  const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  disc(g, cx, cy, R0, (dx, dy) => { const s = (dx * 0.8 + dy * 0.6) / R0 + (bayer[((dy + 64) & 3) * 4 + ((dx + 64) & 3)] / 16 - 0.5) * 0.3; return s > 0.5 ? '#5c5870' : s > 0.12 ? '#8e88a0' : s > -0.45 ? '#b8b2c4' : '#d8d2dc'; });
  for (let n = 0; n < 9; n++) {
    const a = rnd() * TAU, dd = rnd() * (R0 - 7), x = cx + Math.cos(a) * dd, y = cy + Math.sin(a) * dd, r = 1.5 + rnd() * 3.5;
    disc(g, x, y, r, 'rgba(60,54,84,.5)'); disc(g, x + 0.6, y + 0.6, r * 0.7, 'rgba(60,54,84,.35)');
  }
  // the Dome
  const dx = cx - 10, dy = cy - 15;
  for (let y = -5; y <= 0; y++) for (let x = -5; x <= 5; x++) { const q = (x + 0.5) * (x + 0.5) + (y + 0.5) * (y + 0.5); if (q <= 21) px(g, dx + x, dy + y, q > 13 ? '#dff6ff' : '#7ec8d8'); }
  px(g, dx - 2, dy - 1, '#5aa335'); px(g, dx, dy - 2, '#5aa335'); px(g, dx + 1, dy - 1, '#e83a8a'); px(g, dx - 1, dy, '#8cc84a'); px(g, dx + 2, dy, '#5aa335');
  for (let x = -5; x <= 5; x++) px(g, dx + x, dy + 1, '#8e88a0');
  return c;
}
// a soft round light, for the glow of lasers and windows on better machines
function glowSprite(col) {
  const c = newCanvas(64, 64), g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32), rgb = hexRgb(col).join(',');
  gr.addColorStop(0, 'rgba(' + rgb + ',.85)'); gr.addColorStop(0.35, 'rgba(' + rgb + ',.3)'); gr.addColorStop(1, 'rgba(' + rgb + ',0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return c;
}
