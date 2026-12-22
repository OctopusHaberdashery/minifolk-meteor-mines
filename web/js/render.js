// Minifolk Meteor Mines — the picture. Everything is drawn small onto a low canvas and shown enlarged with hard edges,
// so a turning rock is re-cut into square pixels every frame. Better machines get a finer canvas, more dust and a glow.
'use strict';

const R = { cv: null, ctx: null, bw: 0, bh: 0, px: 1, z0: 0, t: 0, parts: [], sky: null, cutLine: null, flash: 0, shift: 0, hy: -1e9, lift: null, shake: 0 };
const CAM = { x: 0, y: 0, z: 1, zMin: 0.4, zMax: 6, tx: 0, ty: 0, tz: 0, fly: false };
const QUALITY = {
  low: { name: 'Chunky', short: 300, parts: 160, glow: false },
  med: { name: 'Crisp', short: 400, parts: 450, glow: false },
  high: { name: 'Fine', short: 540, parts: 1000, glow: true },
  ultra: { name: 'Finest', short: 760, parts: 2600, glow: true },
};
const quality = () => QUALITY[SET.quality] || QUALITY.med;

function resizeView() {
  const q = quality(), dpr = window.devicePixelRatio || 1, dw = innerWidth * dpr, dh = innerHeight * dpr;
  const s = Math.max(1, Math.round(Math.min(dw, dh) / q.short));
  R.px = s; R.bw = Math.ceil(dw / s); R.bh = Math.ceil(dh / s);
  R.cv.width = R.bw; R.cv.height = R.bh; R.cv.style.width = (R.bw * s / dpr) + 'px'; R.cv.style.height = (R.bh * s / dpr) + 'px';
  R.ctx.imageSmoothingEnabled = false;
  const short = Math.min(R.bw, R.bh), old = R.z0;
  R.z0 = short / 200; camLimits();
  CAM.z = clamp(old ? CAM.z * R.z0 / old : R.z0, CAM.zMin, CAM.zMax); CAM.fly = false;
  if (!R.sky) R.sky = { far: starTile(11, 110, 0), near: starTile(29, 46, 1), neb: nebula(5), moon: moonSprite(), ground: null, hills: null, earth: null, dome: null, red: glowSprite('#ff6a4a'), gold: glowSprite('#ffd870'), warm: glowSprite('#ffe9a0'), tw: [] };
  if (!R.sky.tw.length) { const rnd = seeded(404); for (let i = 0; i < 26; i++) R.sky.tw.push([rnd(), rnd(), rnd() * TAU, 0.6 + rnd() * 1.6]); }
}
// screen point (CSS pixels) -> place in the belt
function s2w(sx, sy) { const k = (window.devicePixelRatio || 1) / R.px; return { x: (sx * k - R.bw / 2) / CAM.z + CAM.x, y: (sy * k - R.bh / 2 - R.shift) / CAM.z + CAM.y }; }
// how far out the view can stand: far enough for the whole belt, or the whole plain with the Dome on its horizon
const SKY_UP = 150;                // how much sky the far view of the Moon keeps over the horizon
function camLimits() {
  CAM.zMin = onMoon() ? Math.min(R.bw / (MOON_R * 2 + 60), R.bh / (MOON_R - HORIZON + SKY_UP + 30)) : Math.min(R.bw, R.bh) / (FIELD_R * 2 + 60);
  CAM.zMax = R.z0 * 4;
}
function clampCam() {
  CAM.z = clamp(CAM.z, CAM.zMin, CAM.zMax);
  if (onMoon()) { CAM.x = clamp(CAM.x, -MOON_R, MOON_R); CAM.y = clamp(CAM.y, HORIZON - 60, MOON_R); }
  else { CAM.x = clamp(CAM.x, -FIELD_R, FIELD_R); CAM.y = clamp(CAM.y, -FIELD_R, FIELD_R); }
}
function zoomAt(nz, sx, sy) { const a = s2w(sx, sy); CAM.z = clamp(nz, CAM.zMin, CAM.zMax); const b = s2w(sx, sy); CAM.x += a.x - b.x; CAM.y += a.y - b.y; CAM.fly = false; clampCam(); }
function flyTo(x, y, z) { CAM.tx = x; CAM.ty = y; CAM.tz = clamp(z, CAM.zMin, CAM.zMax); CAM.fly = true; }
// frame the station and whatever is parked or resting beside it
function fitAt() {
  let r = 62;
  if (onMoon()) {                              // the pad and its stands, with the foot of the Dome over them
    for (const b of W.bodies) if (b.moored) r = Math.max(r, Math.hypot(b.x, b.y) + b.r);
    const top = HORIZON - 90, bot = r + 16;
    return { x: 0, y: (top + bot) / 2, z: Math.min(R.bw / ((r + 16) * 2), R.bh / (bot - top)) };
  }
  for (const b of W.bodies) { const d = Math.hypot(b.x, b.y) + b.r; if (d > r && d < 200 && (b.moored || Math.hypot(b.vx, b.vy) < 0.4)) r = d; }
  return { x: 0, y: 0, z: Math.min(R.bw, R.bh) / ((r + 16) * 2) };
}
function fitView() { const f = fitAt(); flyTo(f.x, f.y, f.z); }
// stand right back and take in the whole belt, or the whole plain
function beltView() { if (onMoon()) flyTo(0, (MOON_R + HORIZON - SKY_UP) / 2, CAM.zMin); else flyTo(0, 0, CAM.zMin); }
const yardZoom = () => { const f = fitAt(); return CAM.z > f.z * 0.55 && Math.hypot(CAM.x - f.x, CAM.y - f.y) < 40; };

// ---------------------------------------------------------------- dust and sparks
function part(x, y, vx, vy, life, col, big) {
  const P = R.parts, cap = quality().parts;
  if (P.length >= cap) P[(Math.random() * P.length) | 0] = { x, y, vx, vy, life, max: life, col, big }; else P.push({ x, y, vx, vy, life, max: life, col, big });
}
function renderEvent(e) {
  const rich = quality().parts > 500;
  if (e.t === 'cell') { const P = PAL_CSS[e.k]; for (let n = rich ? 4 : 2; n > 0; n--) part(e.x, e.y, rand(-5, 5), rand(-5, 5), rand(0.4, 1.1), P[n % 2 ? 3 : 2], false); if (e.k > 1) part(e.x, e.y, rand(-2, 2), rand(-2, 2), 0.5, '#ffffff', false); }
  else if (e.t === 'got') { const P = PAL_CSS[e.k]; part(e.x, e.y, rand(-3, 3), rand(-9, -4), 0.7, P[1], true); if (e.k > 1) R.flash = Math.min(1, R.flash + 0.25); }
  else if (e.t === 'scoop') part(e.x, e.y, 0, -4, 0.35, '#ffffff', false);
  else if (e.t === 'thud' || e.t === 'bonk') for (let n = e.t === 'bonk' ? 26 : Math.min(16, 4 + e.s * 4); n > 0; n--) { const a = rand(0, TAU), v = rand(2, 14); part(e.x, e.y, Math.cos(a) * v, Math.sin(a) * v, rand(0.5, 1.4), e.t === 'bonk' ? '#ffe48a' : '#a89c8a', n % 3 === 0); }
  else if (e.t === 'split') for (let n = rich ? 30 : 14; n > 0; n--) { const a = rand(0, TAU), v = rand(1, 9); part(e.x + rand(-4, 4), e.y + rand(-4, 4), Math.cos(a) * v, Math.sin(a) * v, rand(0.6, 1.6), n % 2 ? '#d8d0c0' : '#80766a', n % 4 === 0); }
  else if (e.t === 'latch') for (let n = 8; n > 0; n--) { const a = rand(0, TAU); part(e.x, e.y, Math.cos(a) * 6, Math.sin(a) * 6, 0.5, '#9ad870', false); }
  else if (e.t === 'pop') { for (let n = rich ? 70 : 30; n > 0; n--) { const a = rand(0, TAU), v = rand(4, 34); part(e.x, e.y, Math.cos(a) * v, Math.sin(a) * v, rand(0.5, 1.8), n % 3 === 0 ? '#ffe48a' : n % 3 === 1 ? '#ff9a4a' : '#d8d0c0', n % 2 === 0); } R.boom = { x: e.x, y: e.y, r: e.r, t: 0 }; }
  else if (e.t === 'moor' || e.t === 'seen') for (let n = 14; n > 0; n--) { const a = n / 14 * TAU; part(e.x + Math.cos(a) * 8, e.y + Math.sin(a) * 8, Math.cos(a) * 9, Math.sin(a) * 9, 0.7, e.t === 'moor' ? '#ffe48a' : '#7ee0f0', false); }
  else if (e.t === 'bar') { const P = PAL_CSS[MAT[e.id].i]; for (let n = rich ? 12 : 6; n > 0; n--) part(SMELT_AT.x + rand(-1, 1), SMELT_AT.y, rand(-5, 5), rand(-13, -4), rand(0.5, 1.2), n % 3 ? P[1] : '#ffe48a', n % 2 === 0); }
  else if (e.t === 'rank') for (let n = 12; n > 0; n--) { const a = n / 12 * TAU; part(e.x + Math.cos(a) * 3, e.y + Math.sin(a) * 3, Math.cos(a) * 7, Math.sin(a) * 7 - 3, 0.9, n % 2 ? '#ffe48a' : '#ffffff', n % 3 === 0); }
  else if (e.t === 'land') {                   // a meteor has come down: a ring of dust thrown out along the ground
    for (let n = Math.min(rich ? 70 : 30, 14 + e.r * 2); n > 0; n--) { const a = rand(0, TAU), v = rand(6, 16 + e.r); part(e.x + Math.cos(a) * e.r, e.y + Math.sin(a) * e.r * 0.8, Math.cos(a) * v, Math.sin(a) * v * 0.7 - 2, rand(0.7, 2), n % 3 === 0 ? '#c4bedc' : n % 3 === 1 ? '#8e88a8' : '#6a6588', n % 2 === 0); }
    R.boom = { x: e.x, y: e.y, r: e.r, t: 0 }; R.shake = Math.min(1, 0.25 + e.r / 40);
  }
  else if (e.t === 'ship') for (let n = rich ? 50 : 24; n > 0; n--) { const a = rand(0, TAU), d = rand(4, ST_R + 4); part(Math.cos(a) * d, Math.sin(a) * d, Math.cos(a) * rand(2, 12), Math.sin(a) * rand(2, 12) - 4, rand(0.6, 1.6), n % 3 ? '#ffe48a' : '#ffffff', n % 2 === 0); }
  else if (e.t === 'rubble') for (let n = Math.min(40, 8 + (e.r || 6) * 1.5); n > 0; n--) { const a = rand(0, TAU), d = rand(0, e.r || 6); part(e.x + Math.cos(a) * d, e.y + Math.sin(a) * d, rand(-3, 3), rand(-3, 3), rand(0.6, 1.8), n % 2 ? '#a89c8a' : '#5c544c', n % 3 === 0); }
}

// ---------------------------------------------------------------- drawing
function pixLine(g, x0, y0, x1, y1, s, col) {
  g.fillStyle = col;
  x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
  const dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0), n = Math.max(1, Math.ceil(Math.max(dx, dy) / s)), h = s >> 1;
  for (let i = 0; i <= n; i++) g.fillRect(Math.round(x0 + (x1 - x0) * i / n) - h, Math.round(y0 + (y1 - y0) * i / n) - h, s, s);
}
function dotRing(g, ox, oy, r, z, n, col, s, spin) {
  g.fillStyle = col;
  for (let i = 0; i < n; i++) { const a = i / n * TAU + spin, y = Math.round(oy + Math.sin(a) * r * z); if (y > R.hy) g.fillRect(Math.round(ox + Math.cos(a) * r * z), y, s, s); }
}
function drawSky(g, bw, bh, z, moon) {
  const sk = R.sky, m = Math.max(1, Math.round(Math.min(bw, bh) / 300));
  g.globalAlpha = 0.6;
  const ns = Math.max(bw, bh) * 1.3, nx = (bw - ns) / 2 - CAM.x * z * 0.05, ny = (bh - ns) / 2 - CAM.y * z * 0.05;
  g.drawImage(sk.neb, Math.round(nx), Math.round(ny), ns, ns);
  g.globalAlpha = 1;
  for (let layer = 0; layer < 2; layer++) {
    const im = layer ? sk.near : sk.far, par = layer ? 0.16 : 0.07, T = 256 * m;
    let sx = -((CAM.x * z * par) % T), sy = -((CAM.y * z * par) % T); if (sx > 0) sx -= T; if (sy > 0) sy -= T;
    for (let y = Math.round(sy); y < bh; y += T) for (let x = Math.round(sx); x < bw; x += T) g.drawImage(im, x, y, T, T);
  }
  for (const t of sk.tw) {                     // a few that twinkle
    const a = 0.5 + 0.5 * Math.sin(R.t * t[3] + t[2]); if (a < 0.35) continue;
    const x = Math.round(t[0] * bw), y = Math.round(t[1] * bh);
    g.fillStyle = 'rgba(255,246,220,' + a.toFixed(2) + ')'; g.fillRect(x, y, m, m);
    if (a > 0.8) { g.fillRect(x - m, y, m * 3, m); g.fillRect(x, y - m, m, m * 3); }
  }
  if (moon) return;
  const mw = sk.moon.width * m;
  g.drawImage(sk.moon, Math.round(bw * 0.8 - mw / 2 - CAM.x * z * 0.03), Math.round(bh * 0.2 - mw / 2 - CAM.y * z * 0.03), mw, mw);
}
// The Moon: the Earth and far hills over the horizon, Dragonmelon Dome standing on it, and the dusty plain below with
// the track the crew have worn from the airlock to the pad.
function drawMoon(g, bw, bh, z, ox, oy) {
  const sk = R.sky, hy = R.hy;
  if (!sk.ground) { sk.ground = groundTile(); sk.hills = hillStrip(); sk.earth = earthSprite(); sk.dome = domeSprite(); }
  if (hy > 0) {
    const e = sk.earth; g.setTransform(z, 0, 0, z, Math.round(ox + 150 * z), Math.round(hy - 66 * z)); g.drawImage(e, -e.width / 2, -e.height / 2); g.setTransform(1, 0, 0, 1, 0, 0);
    const hl = sk.hills, T = hl.width * z, hh = Math.ceil(hl.height * z); let x0 = (ox * 0.8) % T; if (x0 > 0) x0 -= T;        // the hills are farther off still, and slide by more slowly
    for (let x = x0; x < bw; x += T) g.drawImage(hl, Math.round(x), hy - hh, Math.round(x + T) - Math.round(x), hh);
    const d = sk.dome; g.setTransform(z, 0, 0, z, Math.round(ox), hy); g.drawImage(d.c, -d.ax, -d.ay); g.setTransform(1, 0, 0, 1, 0, 0);
  }
  if (hy >= bh) return;
  const y0 = Math.max(0, hy);
  g.save(); g.beginPath(); g.rect(0, y0, bw, bh - y0); g.clip();
  const T = GROUND * z; let gx = ox % T, gy = oy % T; if (gx > 0) gx -= T; if (gy > 0) gy -= T; while (gy + T < y0) gy += T;
  for (let y = gy; y < bh; y += T) for (let x = gx; x < bw; x += T) g.drawImage(sk.ground, Math.round(x), Math.round(y), Math.round(x + T) - Math.round(x), Math.round(y + T) - Math.round(y));
  g.restore();
  if (hy >= 0) { const t = Math.max(1, Math.round(z)); g.fillStyle = '#2e2a48'; g.fillRect(0, hy, bw, t * 2); g.fillStyle = '#b0aaca'; g.fillRect(0, hy - t, bw, t); }      // the lip of the horizon
  // the track from the airlock, two ruts worn by a lot of little wheels
  const s = Math.max(1, Math.round(z * 0.9));
  for (let y = HORIZON + 3; y < -25; y += 2.4) for (const sx of [-3.2, 3.2]) {
    const wob = Math.sin(y * 0.11) * 2.4; g.fillStyle = (Math.floor(y / 2.4) & 1) ? '#3e3a58' : '#4c4768'; g.fillRect(Math.round(ox + (sx + wob) * z), Math.round(oy + y * z), s, s);
  }
}

function render(dt) {
  const g = R.ctx, bw = R.bw, bh = R.bh, q = quality();
  R.t += dt;
  if (CAM.fly) { const k = Math.min(1, dt * 3.2); CAM.x += (CAM.tx - CAM.x) * k; CAM.y += (CAM.ty - CAM.y) * k; CAM.z += (CAM.tz - CAM.z) * k; if (Math.abs(CAM.tz - CAM.z) < 0.002 && Math.abs(CAM.tx - CAM.x) < 0.2 && Math.abs(CAM.ty - CAM.y) < 0.2) CAM.fly = false; }
  // on a narrow screen an open panel covers the lower half, so the belt slides up out from under it
  const want = UI.panel && innerWidth <= 700 ? -bh * 0.25 : 0; R.shift += (want - R.shift) * Math.min(1, dt * 7);
  const moon = onMoon(), lift = R.lift;
  let shx = 0, shy = 0;                         // a landing meteor or a lit engine shakes the picture
  if (R.shake > 0) { R.shake = Math.max(0, R.shake - dt * 2.2); const a = R.shake * R.shake * 5; shx = Math.round(rand(-a, a)); shy = Math.round(rand(-a, a)); }
  const z = CAM.z, ox = bw / 2 - CAM.x * z + shx, oy = bh / 2 - CAM.y * z + R.shift + shy, ps = Math.max(1, Math.round(z * 0.9)), thin = Math.max(1, Math.round(z * 0.45));
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  g.fillStyle = '#17102a'; g.fillRect(0, 0, bw, bh);
  R.hy = moon ? Math.round(HORIZON * z + oy) : -1e9;
  drawSky(g, bw, bh, z, moon);
  if (moon) drawMoon(g, bw, bh, z, ox, oy);

  // the edge of the patch, and how far the hopper reaches
  dotRing(g, ox, oy, fieldR(), z, 260, moon ? 'rgba(255,240,200,.3)' : 'rgba(255,240,200,.16)', thin, moon ? 0 : R.t * 0.004);
  dotRing(g, ox, oy, WORK_R, z, 90, moon ? 'rgba(190,230,255,.26)' : 'rgba(160,220,255,.12)', thin, moon ? 0 : -R.t * 0.008);
  // mooring lines, and a post where each berth is
  for (let k = 0, nb = berths(); k < nb; k++) { const a = berthAng(k), d = ST_R + 30; g.fillStyle = 'rgba(255,240,200,.5)'; g.fillRect(Math.round(ox + Math.cos(a) * d * z), Math.round(oy + Math.sin(a) * d * z), thin, thin); }
  for (const b of W.bodies) if (b.moored) {
    const d = Math.hypot(b.x, b.y) || 1, n = Math.max(2, Math.round(d * z / (thin * 4)));
    g.fillStyle = 'rgba(255,240,200,.3)';
    for (let i = 1; i < n; i++) { const f = ST_R / d + (1 - ST_R / d) * i / n; g.fillRect(Math.round(b.x * f * z + ox), Math.round(b.y * f * z + oy), thin, thin); }
  }
  dotRing(g, ox, oy, magnetR(), z, 28, 'rgba(255,228,138,' + (0.16 + 0.1 * Math.sin(R.t * 2)).toFixed(2) + ')', thin, -R.t * 0.3);

  // rocks; on the Moon each lies on its shadow
  if (moon) {
    g.globalAlpha = 0.42;
    for (const b of W.bodies) {
      const bx = (b.x + 1.6) * z + ox, by = (b.y + 2.6) * z + oy, rr = (b.r + 4) * z;
      if (bx < -rr || by < -rr || bx > bw + rr || by > bh + rr) continue;
      if (b.pix || !b.cv || !b.sh) paintBody(b);
      g.setTransform(z * b.co, z * b.si, -z * b.si, z * b.co, bx, by); g.drawImage(b.sh, -b.cx, -b.cy);
    }
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1;
  }
  for (const b of W.bodies) {
    const bx = b.x * z + ox, by = b.y * z + oy, rr = (b.r + 2) * z;
    if (bx < -rr || by < -rr || bx > bw + rr || by > bh + rr) continue;
    if (b.pix || !b.cv) paintBody(b);
    g.setTransform(z * b.co, z * b.si, -z * b.si, z * b.co, bx, by);
    g.drawImage(b.cv, -b.cx, -b.cy);
  }
  g.setTransform(1, 0, 0, 1, 0, 0);
  // meteors on their way down: a mark where each will land, a shadow that gathers under it, and the rock itself, burning
  for (const f of W.falls) {
    const b = f.b, k = clamp(f.t / 1.6, 0, 1), tx = b.x * z + ox, ty = b.y * z + oy, fx = b.x - k * 170, fy = b.y - k * 400;
    if (b.pix || !b.cv || !b.sh) paintBody(b);
    if (Math.floor(R.t * 8) % 2) dotRing(g, tx, ty, b.r + 3, z, Math.max(10, Math.round(b.r * z / (thin * 2))), '#ff9a4a', thin, 0);
    g.globalAlpha = 0.42 * (1 - k); g.setTransform(z * b.co, z * b.si, -z * b.si, z * b.co, tx + 1.6 * z, ty + 2.6 * z); g.drawImage(b.sh, -b.cx, -b.cy); g.globalAlpha = 1;
    // a tail of fire back along the way it came, and the rock a touch bigger while it is still high
    const mx = fx * z + ox, my = fy * z + oy, fl = Math.floor(R.t * 24) % 3, zz = z * (1 + 0.3 * k);
    for (let n = 0; n < 5; n++) {
      const off = (n - 2) * b.r * 0.34 * z, len = (1.6 + ((n * 7 + fl * 3) % 5) * 0.5) * b.r * z * (n === 2 ? 1.4 : 1);
      pixLine(g, mx + off * 0.92, my - off * 0.39, mx + off * 0.92 - len * 0.39, my - off * 0.39 - len * 0.92, Math.max(1, Math.round(z * (n === 2 ? 2 : 1.2))), (n + fl) % 3 === 0 ? '#ffe48a' : (n + fl) % 3 === 1 ? '#ffb040' : '#ff7a3a');
    }
    g.setTransform(zz * b.co, zz * b.si, -zz * b.si, zz * b.co, mx, my); g.drawImage(b.cv, -b.cx, -b.cy); g.setTransform(1, 0, 0, 1, 0, 0);
    if (q.glow) { const gr = b.r * 2.2 * z; g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.75; g.drawImage(R.sky.red, mx - gr, my - gr, gr * 2, gr * 2); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
    for (let n = q.parts > 500 ? 4 : 2; n > 0; n--) part(fx + rand(-b.r, b.r) * 0.7, fy + rand(-b.r, b.r) * 0.7, rand(-10, 4), rand(-20, -4), rand(0.4, 1.1), n % 2 ? '#ffb040' : '#ffe48a', true);
  }
  // marks on rocks: the one you have picked, the ones Tugs are wanted for, a ticking Pop Pip
  for (const b of W.bodies) {
    const bx = b.x * z + ox, by = b.y * z + oy, rr = (b.r + 6) * z; if (bx < -rr || by < -rr || bx > bw + rr || by > bh + rr) continue;
    if (b === UI.sel) {                         // picked out: a turning ring, and corner marks that stay big enough to see from far off
      dotRing(g, bx, by, b.r + 3, z, Math.max(12, Math.round(b.r * z / (thin * 1.5))), '#ffffff', thin, R.t * 0.5);
      const e = Math.max(7, (b.r + 5) * z), L = Math.max(3, Math.round(e * 0.3)), t2 = Math.max(1, thin); g.fillStyle = '#ffffff';
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) { const cx = Math.round(bx + sx * e), cy = Math.round(by + sy * e); g.fillRect(sx < 0 ? cx : cx - L + t2, cy, L, t2); g.fillRect(cx, sy < 0 ? cy : cy - L + t2, t2, L); }
    }
    if (b.want > 0 || (b.tugs.length && !b.moored)) {
      const m = Math.max(3, thin * 3), n = Math.max(b.want, b.tugs.length), x0 = Math.round(bx - (n * (m + 1)) / 2), y0 = Math.round(by - Math.max(8, (b.r + 6) * z) - m);
      for (let i = 0; i < n; i++) { g.fillStyle = INK; g.fillRect(x0 + i * (m + 1) - 1, y0 - 1, m + 2, m + 2); g.fillStyle = i < b.held ? '#9ad870' : i < b.tugs.length ? '#f2c23a' : '#6a7482'; g.fillRect(x0 + i * (m + 1), y0, m, m); }
    }
    if (b.pop && !b.fuse) { g.fillStyle = Math.floor(R.t * 2) % 2 ? '#ff9a4a' : '#ffe48a'; g.fillRect(Math.round(bx - thin), Math.round(by - thin), thin * 2, thin * 2); }
    if (b.fuse > 0) { const on = Math.floor(R.t * (b.fuse < 1 ? 16 : 7)) % 2, s = Math.max(2, Math.round(z * 2)); g.fillStyle = INK; g.fillRect(Math.round(bx - s / 2) - 1, Math.round(by - s / 2) - 1, s + 2, s + 2); g.fillStyle = on ? '#ffffff' : '#ff5a4a'; g.fillRect(Math.round(bx - s / 2), Math.round(by - s / 2), s, s); }
  }
  if (R.boom) {                                // the ring of a Pop
    const B = R.boom; B.t += dt;
    if (B.t > 0.45) R.boom = null; else dotRing(g, B.x * z + ox, B.y * z + oy, B.r * (0.4 + B.t * 3.4), z, 48, 'rgba(255,236,170,' + (1 - B.t / 0.45).toFixed(2) + ')', ps, 0);
  }
  // cut lines waiting to be made
  for (const b of W.bodies) for (const pl of b.plans) {
    g2w(b, pl.x1, pl.y1, _p); const x1 = _p[0] * z + ox, y1 = _p[1] * z + oy; g2w(b, pl.x2, pl.y2, _p); const x2 = _p[0] * z + ox, y2 = _p[1] * z + oy;
    const n = Math.max(2, Math.round(Math.hypot(x2 - x1, y2 - y1) / (thin * 3))), ph = Math.floor(R.t * 4) % 2;
    g.fillStyle = '#ff7a62';
    for (let i = 0; i <= n; i++) if ((i + ph) % 2 === 0) g.fillRect(Math.round(x1 + (x2 - x1) * i / n), Math.round(y1 + (y2 - y1) * i / n), thin, thin);
  }

  // loose chunks
  for (const ch of W.chunks) {
    if (ch.dead) continue;
    const x = Math.round(ch.x * z + ox), y = Math.round(ch.y * z + oy); if (x < -4 || y < -4 || x > bw + 4 || y > bh + 4) continue;
    const P = PAL_CSS[ch.k];
    if (moon) { g.fillStyle = 'rgba(22,16,40,.5)'; g.fillRect(x + 1, y + 1, ps, ps); }
    g.fillStyle = P[2]; g.fillRect(x, y, ps, ps);
    if (ps > 1) { g.fillStyle = P[1]; g.fillRect(x, y, ps - 1, ps - 1); g.fillStyle = P[3]; g.fillRect(x + ps - 1, y + ps - 1, 1, 1); }
    if (ch.k > 1 && ((ch.age * 3 + ch.x) % 2.2) < 0.25) { g.fillStyle = '#ffffff'; g.fillRect(x, y, Math.max(1, ps - 1), Math.max(1, ps - 1)); }
  }

  // the station
  // On the Moon it is the pad, with as much of the ship on it as has been built. At liftoff the ship leaves the pad:
  // a rumble and a lot of smoke, then up and away past the Dome.
  let up = 0;
  if (lift && moon) {
    const t = lift.t; up = t > LIFT_GO ? 0.5 * 44 * (t - LIFT_GO) * (t - LIFT_GO) : 0;
    R.shake = Math.max(R.shake, t > LIFT_GO ? 0.5 : 0.2 + 0.2 * t / LIFT_GO);
    for (let n = q.parts > 500 ? 5 : 2; n > 0; n--) {
      if (t > LIFT_GO) part(rand(-11, 11), ST_R + 3 - up, rand(-5, 5), rand(18, 44), rand(0.3, 0.8), n % 3 === 0 ? '#ffffff' : n % 3 === 1 ? '#ffe48a' : '#ff9a4a', true);
      if (up < 60) { const a = rand(0, Math.PI), v = rand(8, 26); part(Math.cos(a) * 14, ST_R + 2, Math.cos(a) * v, Math.sin(a) * v * 0.35 - 1, rand(0.8, 2), n % 2 ? '#c4bedc' : '#8e88a8', true); }
    }
  }
  const flown = lift && moon && lift.t > LIFT_GO;
  const st = moon ? yardSprite(Math.min(S.ship, SHIP.length), !flown) : stationSprite(upLvl('bunk'), S.light, S.smelt.built), sx = Math.round(ox), sy = Math.round(oy);
  if (moon) { g.globalAlpha = 0.4; g.fillStyle = '#16102a'; g.fillRect(Math.round(sx + 20.5 * z), Math.round(sy - 6 * z), Math.round(9 * z), Math.round(18 * z)); g.globalAlpha = 1; }      // the gantry's shadow
  if (S.won) {                                 // the Belt Beacon sweeps the belt
    g.globalCompositeOperation = 'lighter';
    for (let n = 0; n < 2; n++) {
      const a = R.t * 0.5 + n * Math.PI, lx = sx, ly = sy - (ST_R + 18.5) * z, L = FIELD_R * z;
      const gr = g.createLinearGradient(lx, ly, lx + Math.cos(a) * L, ly + Math.sin(a) * L); gr.addColorStop(0, 'rgba(255,232,150,.34)'); gr.addColorStop(1, 'rgba(255,232,150,0)');
      g.fillStyle = gr; g.beginPath(); g.moveTo(lx, ly); g.lineTo(lx + Math.cos(a - 0.11) * L, ly + Math.sin(a - 0.11) * L); g.lineTo(lx + Math.cos(a + 0.11) * L, ly + Math.sin(a + 0.11) * L); g.closePath(); g.fill();
    }
    g.globalCompositeOperation = 'source-over';
  }
  g.setTransform(z, 0, 0, z, sx, sy); g.drawImage(st.c, -st.ax, -st.ay); g.setTransform(1, 0, 0, 1, 0, 0);
  if (flown) {
    const fl = stationSprite(0, 0, false), uy = Math.round(sy - up * z), u = Math.max(1, Math.round(z));
    for (const ex of [-9, 9]) for (let i = 0; i < 7; i++) {          // two engine flames, white at the bell and red at the tip
      const w = Math.max(1, Math.round((6 - i * 0.8 + (Math.floor(R.t * 30 + i + ex) % 2)) * z)), y = uy + Math.round((ST_R + 2 + i * 3) * z);
      if (i === 6 && Math.floor(R.t * 18) % 2) continue;
      g.fillStyle = i < 2 ? '#ffffff' : i < 4 ? '#ffe48a' : i < 6 ? '#ffb040' : '#ff7a3a'; g.fillRect(Math.round(sx + ex * z - w / 2), y, w, Math.round(3 * z) + u);
    }
    g.setTransform(z, 0, 0, z, sx, uy); g.drawImage(fl.c, -fl.ax, -fl.ay); g.setTransform(1, 0, 0, 1, 0, 0);
    if (q.glow) { const gr = 30 * z; g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.8; g.drawImage(R.sky.gold, sx - gr, uy + (ST_R + 8) * z - gr, gr * 2, gr * 2); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
  }
  if (moon && S.shipOn && S.ship < SHIP.length && !lift && Math.random() < dt * 3) part(rand(-ST_R, ST_R), rand(-ST_R, ST_R), rand(-3, 3), rand(-8, -2), rand(0.2, 0.5), Math.random() < 0.5 ? '#ffe48a' : '#ffffff', false);      // a welder's spark
  if (R.t % 1.6 < 0.25) { g.fillStyle = '#ff5a4a'; g.fillRect(Math.round(sx - 10 * z), Math.round(sy - (ST_R + 8) * z), Math.max(1, Math.round(z * 2)), Math.max(1, Math.round(z))); }
  if (S.smelt.cur) {                           // the furnace is lit: its door flickers and the chimney smokes
    g.fillStyle = Math.floor(R.t * 9) % 2 ? '#ffe48a' : '#ffb040'; g.fillRect(Math.round(sx + 8 * z), Math.round(sy - ST_R * z), Math.max(1, Math.round(3 * z)), Math.max(1, Math.round(2 * z)));
    if (Math.random() < dt * 5) part(SMELT_AT.x + rand(-0.5, 0.5), SMELT_AT.y, rand(-1, 1.5), rand(-6, -3), rand(1, 2.2), Math.random() < 0.5 ? '#b8b0c8' : '#8a8498', true);
  }
  if (S.bonk > 0 && Math.floor(R.t * 5) % 2) { g.fillStyle = '#ff5a4a'; g.fillRect(Math.round(sx - 4 * z), Math.round(sy + (ST_R - 1) * z), Math.round(8 * z), Math.round(3 * z)); }
  if (R.flash > 0) { g.fillStyle = 'rgba(255,240,170,' + (R.flash * 0.55).toFixed(2) + ')'; g.fillRect(Math.round(sx - 4 * z), Math.round(sy + (ST_R - 1) * z), Math.round(8 * z), Math.round(4 * z)); R.flash = Math.max(0, R.flash - dt * 3); }

  // the player's laser
  const hits = [];
  if (POKE.on) {
    const d = Math.hypot(POKE.hx, POKE.hy) || 1, ux = POKE.hx / d, uy = POKE.hy / d, x0 = sx + ux * ST_R * z, y0 = sy + uy * ST_R * z, x1 = POKE.hx * z + ox, y1 = POKE.hy * z + oy, fl = Math.floor(R.t * 30) % 2;
    pixLine(g, x0, y0, x1, y1, thin + 1, fl ? '#ffb040' : '#ffe48a'); pixLine(g, x0, y0, x1, y1, thin, '#fffbe8');
    g.fillStyle = INK; g.fillRect(Math.round(x0 - 2 * thin), Math.round(y0 - 2 * thin), 4 * thin, 4 * thin); g.fillStyle = '#f2c23a'; g.fillRect(Math.round(x0 - thin), Math.round(y0 - thin), 2 * thin, 2 * thin);
    if (POKE.hit) { hits.push([x1, y1, 1]); if (Math.random() < 0.6) part(POKE.hx, POKE.hy, -ux * rand(4, 16) + rand(-6, 6), -uy * rand(4, 16) + rand(-6, 6), rand(0.2, 0.5), fl ? '#ffe48a' : '#ffffff', false); }
  }

  // pods
  const zs = Math.max(1, z * 0.62), tiny = z * 0.62 < 0.6;
  const aboard = lift && moon ? clamp(lift.t / (LIFT_GO - 0.4), 0, 1) : 0, ak = aboard * aboard * (3 - 2 * aboard);       // at liftoff everyone nips aboard
  for (const p of W.pods) {
    if (aboard >= 1) break;
    const pxw = p.x * (1 - ak), pyw = p.y * (1 - ak);
    const x = pxw * z + ox, y = pyw * z + oy + Math.sin(R.t * 2.4 + p.id) * 0.5 * z; if (x < -20 || y < -20 || x > bw + 20 || y > bh + 20) continue;
    if (tiny) {                                // from far off a pod is a bright speck
      g.fillStyle = INK; g.fillRect(Math.round(x) - 2, Math.round(y) - 2, 4, 4); g.fillStyle = ROLES[p.role].col; g.fillRect(Math.round(x) - 1, Math.round(y) - 1, 2, 2);
      if (p.beam && !aboard) pixLine(g, x, y, p.bx * z + ox, p.by * z + oy, 1, p.beam === 2 ? '#7ee0f0' : '#ff9a7a');
      continue;
    }
    if (moon && !tiny) { const w = Math.max(2, Math.round(7 * zs)), h = Math.max(1, Math.round(2 * zs)); g.fillStyle = 'rgba(22,16,40,.4)'; g.fillRect(Math.round(x - w / 2), Math.round(p.y * (1 - ak) * z + oy + 8 * zs), w, h); }      // it hovers, so its shadow lies a little below it
    if (aboard > 0) { /* no lasers on the way aboard */ }
    else if (p.beam === 2) {                        // a Scout looking a rock over
      const x1 = p.bx * z + ox, y1 = p.by * z + oy, n = Math.max(3, Math.round(Math.hypot(x1 - x, y1 - y) / (thin * 3))), ph = Math.floor(R.t * 8) % 2;
      g.fillStyle = '#7ee0f0'; for (let i = 0; i <= n; i++) if ((i + ph) % 2 === 0) g.fillRect(Math.round(x + (x1 - x) * i / n), Math.round(y + (y1 - y) * i / n), thin, thin);
    } else if (p.beam) {
      const x1 = p.bx * z + ox, y1 = p.by * z + oy, fl = Math.floor(R.t * 30 + p.id) % 2;
      const drill = p.role === 'borer';         // a Borer's bit is steel, not light
      pixLine(g, x + p.face * 5 * zs, y, x1, y1, drill ? thin + 1 : thin, drill ? (fl ? '#aab4c0' : '#6a7482') : fl ? '#ff5a4a' : '#ff9a7a'); if (thin > 1 || drill) pixLine(g, x + p.face * 5 * zs, y, x1, y1, Math.max(1, thin - 1), drill ? '#dfe6ee' : '#ffe9d8');
      hits.push([x1, y1, 0]);
      if (Math.random() < 0.35) part(p.bx, p.by, rand(-9, 9), rand(-9, 9), rand(0.15, 0.4), fl ? '#ffb090' : '#ffffff', false);
    }
    const sp = Math.hypot(p.vx, p.vy), spr = podSprite(p.role, p.c.head);
    if ((sp > 3 && p.st !== 'hold') || p.thr > 0.2) {       // thruster flicker, behind it
      const fx = p.st === 'hold' ? -p.face : -p.vx / (sp || 1), fy = p.st === 'hold' ? 0 : -p.vy / (sp || 1), f = Math.floor(R.t * 20 + p.id) % 2;
      g.fillStyle = f ? '#ffe48a' : '#ff9a4a'; g.fillRect(Math.round(x + fx * 6 * zs - ps / 2), Math.round(y + fy * 6 * zs - ps / 2), ps, ps);
    }
    g.setTransform(p.face * zs, 0, 0, zs, Math.round(x), Math.round(y)); g.drawImage(spr.c, -spr.ax, -spr.ay); g.setTransform(1, 0, 0, 1, 0, 0);
    if (p.c.rk > 0) {                                       // rank pips over the pod: one for each rank earned
      const s = Math.max(1, Math.round(zs)), n = p.c.rk, x0 = Math.round(x - (n * (s + 1) - 1) / 2), y0 = Math.round(y - 9 * zs) - s;
      g.fillStyle = INK; g.fillRect(x0 - 1, y0 - 1, n * (s + 1) + 1, s + 2);
      g.fillStyle = n > 2 ? '#fff29a' : '#f2c23a'; for (let i = 0; i < n; i++) g.fillRect(x0 + i * (s + 1), y0, s, s);
    }
    if (p.role === 'hauler' && p.hold.length) {             // how full the basket is
      const cap = basketOf(p.c), wd = Math.round(9 * zs), f = Math.round(wd * Math.min(1, p.hold.length / cap));
      g.fillStyle = INK; g.fillRect(Math.round(x - wd / 2) - 1, Math.round(y + 8 * zs), wd + 2, thin + 2); g.fillStyle = PAL_CSS[p.hold[p.hold.length - 1]][1]; g.fillRect(Math.round(x - wd / 2), Math.round(y + 8 * zs) + 1, f, thin);
    }
  }

  // dust
  const P = R.parts;
  for (let n = P.length - 1; n >= 0; n--) {
    const a = P[n]; a.life -= dt; if (a.life <= 0) { P[n] = P[P.length - 1]; P.pop(); continue; }
    a.x += a.vx * dt; a.y += a.vy * dt; a.vx *= 1 - 1.5 * dt; a.vy *= 1 - 1.5 * dt;
    const s = a.big ? ps : thin; g.globalAlpha = Math.min(1, a.life / a.max * 1.6); g.fillStyle = a.col; g.fillRect(Math.round(a.x * z + ox), Math.round(a.y * z + oy), s, s);
  }
  g.globalAlpha = 1;

  // a line being drawn across a rock
  if (R.cutLine) { const c = R.cutLine; pixLine(g, c.x0 * z + ox, c.y0 * z + oy, c.x1 * z + ox, c.y1 * z + oy, thin, c.ok ? '#ff7a62' : 'rgba(255,255,255,.5)'); }

  if (q.glow) {
    g.globalCompositeOperation = 'lighter';
    const sk = R.sky;
    g.globalAlpha = 0.6;
    for (const h of hits) { const r = (h[2] ? 7 : 5) * z * (0.8 + Math.random() * 0.4); g.drawImage(h[2] ? sk.gold : sk.red, h[0] - r, h[1] - r, r * 2, r * 2); }
    g.globalAlpha = 0.3 + 0.05 * Math.sin(R.t * 1.3); const wr = 26 * z; g.drawImage(sk.warm, sx - wr, sy - wr, wr * 2, wr * 2);
    if (S.won) { g.globalAlpha = 0.8; const lr = 16 * z; g.drawImage(sk.gold, sx - lr, sy - (ST_R + 18.5) * z - lr, lr * 2, lr * 2); }
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  }
  if (lift) {                                  // the picture goes dark as the ship climbs away, and comes up again in the belt
    const a = moon ? clamp((lift.t - LIFT_DARK) / (LIFT_END - LIFT_DARK), 0, 1) : clamp(1 - (lift.t - LIFT_END) / 1.6, 0, 1);
    if (a > 0) { g.globalAlpha = a; g.fillStyle = '#17102a'; g.fillRect(0, 0, bw, bh); g.globalAlpha = 1; }
  }
}
// liftoff, in seconds: the engines light, the ship goes, the picture darkens, and then the belt
const LIFT_GO = 1.8, LIFT_DARK = 4.2, LIFT_END = 5.4;
