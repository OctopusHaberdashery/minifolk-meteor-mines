// Minifolk Meteor Mines — the picture of the Moon. Unlike the belt, this is a place with a ground to stand on: things
// are drawn from the back of the plain to the front, so that whoever is nearer stands in front of what is behind.
'use strict';

const MV = { prints: [], pings: [], door: 0, art: null, list: [] };
const LAMPS = [[-10, -58], [10, -58], [-10, -38], [10, -38]];
const GAITS = [1.3, 2.3, 0.7, 1.8, 1.0];        // everybody bounces along in a way of their own

function moonEvent(e) {
  const rich = quality().parts > 500;
  if (e.t === 'chip') { const P = PAL_CSS[e.k]; for (let n = rich ? 4 : 2; n > 0; n--) part(e.x, e.y, rand(-9, 9), rand(-12, -2), rand(0.3, 0.8), n % 2 ? P[2] : '#c4bedc', false); if (e.k > 1 && Math.random() < 0.5) part(e.x, e.y, rand(-3, 3), rand(-8, -3), 0.4, '#ffffff', false); }
  else if (e.t === 'whack') { for (let n = rich ? 7 : 4; n > 0; n--) part(e.x, e.y, rand(-14, 14), rand(-14, 0), rand(0.3, 0.9), n % 2 ? '#ffe48a' : '#c4bedc', n % 3 === 0); R.shake = Math.max(R.shake, 0.1); }
  else if (e.t === 'lode') { for (let n = rich ? 40 : 18; n > 0; n--) { const a = rand(0, TAU), v = rand(4, 16); part(e.x + Math.cos(a) * e.r, e.y + Math.sin(a) * e.r * 0.5, Math.cos(a) * v, Math.sin(a) * v * 0.5 - 6, rand(0.6, 1.6), n % 3 === 0 ? '#7ee0f0' : n % 3 === 1 ? '#c4bedc' : '#8e88a8', n % 2 === 0); } R.boom = { x: e.x, y: e.y, r: e.r, t: 0 }; }
  else if (e.t === 'door') MV.door = 0.8;
  else if (e.t === 'flag') for (let n = 10; n > 0; n--) { const a = n / 10 * TAU; part(e.x + Math.cos(a) * 6, e.y + Math.sin(a) * 3 - 4, Math.cos(a) * 8, Math.sin(a) * 5 - 3, 0.6, n % 2 ? '#f08070' : '#ffe48a', false); }
  else if (e.t === 'bleep') MV.pings.push({ x: e.x + 8, y: e.y + 2, t: 0 });
  else if (e.t === 'tap') { SITE.from.push({ x: e.x, y: e.y, t: R.t }); if (SITE.from.length > 24) SITE.from.shift(); for (let n = rich ? 3 : 2; n > 0; n--) part(e.x, e.y, e.face * rand(2, 12) + rand(-4, 4), rand(-13, -3), rand(0.25, 0.6), n % 2 ? '#ffe48a' : '#ffffff', false); }
  else if (e.t === 'ship') {                  // a stage is up: the scaffolding comes clattering down, and the ship settles with a bounce
    SITE.stage = 0; SITE.pop = 0.9; SITE.fl.length = 0; SITE.flash.length = 0; R.boom = { x: 0, y: SITE_GY - 4, r: 16, t: 0 }; R.shake = Math.max(R.shake, 0.3);
    for (let n = 0; n < 16; n++) { const sd = n % 2 ? 1 : -1; part(sd * 21, rand(-14, SITE_GY), sd * rand(6, 22), rand(-16, 4), rand(0.6, 1.3), n % 3 ? '#c0905a' : '#e0b878', true); }
    for (let n = rich ? 14 : 6; n > 0; n--) part(rand(-26, 26), SITE_GY + rand(-2, 3), rand(-10, 10), rand(-5, -1), rand(0.5, 1.2), '#c4bedc', n % 2 === 0);
  }
  else if (e.t === 'tip') for (let n = 5; n > 0; n--) part(e.x + rand(-6, 0), e.y - 8, rand(-4, 4), rand(-8, -2), rand(0.3, 0.7), '#c4bedc', false);
}
// feet and wheels leave marks in the dust, which the next lot of feet wear away
function printAt(x, y, wheel) { const P = MV.prints; if (P.length >= 520) P.shift(); P.push({ x, y, t: R.t, w: wheel }); }

// ---------------------------------------------------------------- the ship going up
// A stage is raised the way buildings are raised in the Meadows. What the stage adds to the ship is cut into little
// squares, ordered from the ground up with a ragged front, and set one by one as the hammering goes on: most fly in
// from whoever just struck a blow, the rest drop into place, and each glints as it lands. A faint ghost shows the plan.
// Scaffolding stands behind and rises with the work; in front is a plank to work from with a ladder up to it; the gantry
// hoists a bucket; a stack of plates beside the pad goes down, and a sign says how far along it is.
const SITE = { stage: 0, cv: null, g: null, ghost: null, cells: null, cs: 2, n: 0, fl: [], flash: [], from: [], top: 0, tmp: null, tg: null, pop: 0 };
const SITE_GY = 18, SITE_XL = -22, SITE_XR = 19;           // the ground line under the ship, and where the two poles stand
const _lay = {}, _cells = {};
const _img = s => s.c.getContext('2d').getImageData(0, 0, s.c.width, s.c.height).data;
// just the ship, as it stands after this many stages, without the pad under it
function shipLayer(stage) {
  if (_lay[stage]) return _lay[stage];
  const b = yardSprite(stage, true), W = b.c.width, H = b.c.height, c = newCanvas(W, H), g = c.getContext('2d');
  if (stage > 0) {
    const da = _img(yardSprite(0, true)), db = _img(b), im = g.createImageData(W, H), d = im.data;
    for (let o = 0; o < d.length; o += 4) if (da[o] !== db[o] || da[o + 1] !== db[o + 1] || da[o + 2] !== db[o + 2] || da[o + 3] !== db[o + 3]) { d[o] = db[o]; d[o + 1] = db[o + 1]; d[o + 2] = db[o + 2]; d[o + 3] = db[o + 3]; }
    g.putImageData(im, 0, 0);
  }
  return _lay[stage] = { c, ax: b.ax, ay: b.ay };
}
// the squares that this stage adds, in the order they are set. A stage that adds little is cut finer.
function siteCells(stage) {
  if (_cells[stage]) return _cells[stage];
  const bS = yardSprite(stage, true), a = _img(yardSprite(stage - 1, true)), b = _img(bS), W = bS.c.width, H = bS.c.height;
  const cut = cs => {
    const cells = []; let low = 0;
    for (let cy = 0; cy * cs < H; cy++) for (let cx = 0; cx * cs < W; cx++) {
      let hit = 0, n = 0, r = 0, gr = 0, bl = 0;
      for (let y = cy * cs; y < Math.min(H, cy * cs + cs); y++) for (let x = cx * cs; x < Math.min(W, cx * cs + cs); x++) {
        const o = (y * W + x) * 4; if (a[o] !== b[o] || a[o + 1] !== b[o + 1] || a[o + 2] !== b[o + 2] || a[o + 3] !== b[o + 3]) hit++;
        if (b[o + 3] > 60) { n++; r += b[o]; gr += b[o + 1]; bl += b[o + 2]; }
      }
      if (!hit) continue;
      cells.push({ cx, cy, row: 0, key: 0, col: n ? 'rgb(' + ((r / n) | 0) + ',' + ((gr / n) | 0) + ',' + ((bl / n) | 0) + ')' : '#aab4c0' }); if (cy > low) low = cy;
    }
    for (const c of cells) { const h = (((c.cx * 73856093) ^ (c.cy * 19349663)) >>> 0) % 997 / 997; c.row = low - c.cy; c.key = c.row + h * (2.6 * 2 / cs) + ((c.row & 1) ? c.cx : -c.cx) * 0.012; }
    cells.sort((p, q) => p.key - q.key);
    return cells;
  };
  let cs = 2, cells = cut(2); if (cells.length < 70) { cs = 1; cells = cut(1); }
  return _cells[stage] = { cells, cs };
}
function siteReset(stage) {
  const F = SITE, y0 = yardSprite(0, true), W = y0.c.width, H = y0.c.height, C = siteCells(stage);
  if (!F.cv) { F.cv = newCanvas(W, H); F.g = F.cv.getContext('2d'); F.ghost = newCanvas(W, H); F.tmp = newCanvas(W, H); F.tg = F.tmp.getContext('2d'); }
  F.stage = stage; F.cells = C.cells; F.cs = C.cs; F.n = 0; F.fl.length = 0; F.flash.length = 0; F.top = 0;
  F.g.clearRect(0, 0, W, H); F.g.drawImage(shipLayer(stage - 1).c, 0, 0);
  const gg = F.ghost.getContext('2d'), full = yardSprite(stage, true).c; gg.clearRect(0, 0, W, H);
  for (const c of C.cells) gg.drawImage(full, c.cx * C.cs, c.cy * C.cs, C.cs, C.cs, c.cx * C.cs, c.cy * C.cs, C.cs, C.cs);
}
function siteStamp(c) { const F = SITE, cs = F.cs, x = c.cx * cs, y = c.cy * cs; F.g.clearRect(x, y, cs, cs); F.g.drawImage(yardSprite(F.stage, true).c, x, y, cs, cs, x, y, cs, cs); }
// g: the picture; z, sx, sy: zoom and where the middle of the pad is on it
function drawSite(g, z, sx, sy, dt) {
  const F = SITE, stage = S.ship + 1, f = siteFrac();
  if (F.stage !== stage || !F.cv) siteReset(stage);
  const cells = F.cells, cs = F.cs, want = Math.min(cells.length, Math.floor(f * cells.length)), y0 = yardSprite(0, true), AX = y0.ax, AY = y0.ay;
  if (want < F.n) siteReset(stage);
  const blit = (c, a) => { if (a != null) g.globalAlpha = a; g.setTransform(z, 0, 0, z, sx, sy); g.drawImage(c, -AX, -AY); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; };
  const t = F.tg, tb = (x, y, w, h, co) => { t.fillStyle = co; t.fillRect(AX + x, AY + y, w, h); };
  const GY = SITE_GY, xL = SITE_XL, xR = SITE_XR;
  // how high the work has got above the ground, and the scaffolding that goes a little higher
  const hgt = want > 0 ? GY - (cells[want - 1].cy * cs - AY) : 0;
  F.top += (hgt - F.top) * Math.min(1, dt * 4);
  const top = F.top, yTop = Math.round(GY - Math.max(15, top + 9));
  // behind the ship: two poles, ledgers between them and a brace at each level
  t.clearRect(0, 0, F.tmp.width, F.tmp.height);
  let lv = 0;
  for (let y = GY - 8; y > yTop + 1; y -= 8, lv++) {
    tb(xL + 1, y, xR - xL - 1, 1, '#b0844e');
    for (let i = 0; i < 8; i++) { if (lv % 2) tb(xR - 1 - i, y + 7 - i, 1, 1, '#8a6238'); else tb(xL + 1 + i, y + 7 - i, 1, 1, '#8a6238'); }
  }
  for (const x of [xL, xR]) { tb(x - 1, yTop - 1, 3, GY - yTop + 2, INK); tb(x, yTop, 1, GY - yTop, '#c0905a'); tb(x, yTop, 1, 1, '#e8c48a'); for (let y = GY - 8; y > yTop + 1; y -= 8) tb(x, y, 1, 1, '#f2c23a'); }
  blit(F.tmp);
  // what has been put up so far, and the plan for the rest
  blit(F.cv);
  blit(F.ghost, 0.15 + 0.04 * Math.sin(R.t * 2.2));
  // set the squares that are due: most fly in from whoever just struck a blow
  while (F.from.length && R.t - F.from[0].t > 1.2) F.from.shift();
  let budget = 6;
  while (F.n < want) {
    const c = cells[F.n++];
    if (budget > 0 && F.from.length && F.fl.length < 40 && want - F.n < 60) { budget--; const o = F.from[(Math.random() * F.from.length) | 0]; F.fl.push({ c, x0: o.x, y0: o.y - 6, t: 0, d: 0.26 + Math.random() * 0.22 }); }
    else siteStamp(c);
  }
  // in front: the plank to work from, just under the newest row, and a ladder up to it
  t.clearRect(0, 0, F.tmp.width, F.tmp.height);
  const py = Math.round(GY - Math.max(5, top - 2));
  if (top > 9) { const lx = xL + 4; tb(lx - 1, py + 2, 6, GY - py - 1, INK); tb(lx, py + 2, 4, GY - py - 2, '#57506e'); tb(lx, py + 2, 1, GY - py - 2, '#c89858'); tb(lx + 3, py + 2, 1, GY - py - 2, '#a67a48'); for (let y = GY - 2; y > py + 2; y -= 3) tb(lx + 1, y, 2, 1, '#d8b070'); }
  tb(xL - 3, py - 1, xR - xL + 7, 4, INK); tb(xL - 2, py, xR - xL + 5, 2, '#b8884a'); tb(xL - 2, py, xR - xL + 5, 1, '#e0b878'); for (let x = xL + 6; x < xR; x += 9) tb(x, py, 1, 2, '#8a6238');
  // the hoist: a bucket on a rope from the gantry's arm, going up full and coming down empty
  const ph = (R.t * 0.4) % 1, tri = ph < 0.5 ? ph * 2 : 2 - ph * 2, e = tri * tri * (3 - 2 * tri), hy = Math.round(lerp(GY - 1, Math.min(GY - 8, py - 3), e)), hx = 11, ay0 = -ST_R - 9;
  tb(hx, ay0, 1, hy - 4 - ay0, '#3d2a1f');
  tb(hx - 3, hy - 4, 7, 5, INK); tb(hx - 2, hy - 3, 5, 3, '#b8884a'); tb(hx - 2, hy - 3, 5, 1, '#d8a868');
  if (ph < 0.5 && cells.length) { t.fillStyle = cells[Math.min(cells.length - 1, want)].col; t.fillRect(AX + hx - 1, AY + hy - 5, 2, 1); t.fillRect(AX + hx + 1, AY + hy - 4, 1, 1); }
  blit(F.tmp);
  // squares on their way, and a glint where each has just been set
  const s = Math.max(2, Math.round(cs * z));
  for (let i = F.fl.length - 1; i >= 0; i--) {
    const q = F.fl[i]; q.t += dt;
    const tx = (q.c.cx + 0.5) * cs - AX, ty = (q.c.cy + 0.5) * cs - AY;
    if (q.t >= q.d) { siteStamp(q.c); F.flash.push({ x: tx, y: ty, t: 0 }); F.fl.splice(i, 1); continue; }
    const p = q.t / q.d, x = Math.round(lerp(q.x0, tx, p) * z + sx), y = Math.round((lerp(q.y0, ty, p) - Math.sin(p * Math.PI) * 9) * z + sy);
    g.fillStyle = INK; g.fillRect(x - (s >> 1) - 1, y - (s >> 1) - 1, s + 2, s + 2); g.fillStyle = q.c.col; g.fillRect(x - (s >> 1), y - (s >> 1), s, s);
  }
  for (let i = F.flash.length - 1; i >= 0; i--) {
    const q = F.flash[i]; q.t += dt; if (q.t > 0.28) { F.flash.splice(i, 1); continue; }
    g.fillStyle = 'rgba(255,251,224,' + (0.9 * (1 - q.t / 0.28)).toFixed(2) + ')'; g.fillRect(Math.round(q.x * z + sx) - (s >> 1) - 1, Math.round(q.y * z + sy) - (s >> 1) - 1, s + 2, s + 2);
  }
}
// beside the pad: the plates that are left, and the sign
const _sign = {}, _mats = {};
const DIGITS = { 0: '111101101101111', 1: '010110010010111', 2: '111001111100111', 3: '111001111001111', 4: '101101111001001', 5: '111100111001111', 6: '111100111101111', 7: '111001010010010', 8: '111101111101111', 9: '111101111001111', '%': '101001010100101' };
function signSprite(pct) {
  if (_sign[pct]) return _sign[pct];
  const c = newCanvas(21, 19), g = c.getContext('2d'), box = (x, y, w, h, co) => { g.fillStyle = co; g.fillRect(x, y, w, h); }, txt = pct + '%';
  box(9, 9, 3, 10, INK); box(10, 9, 1, 9, '#b8884a');
  box(0, 0, 21, 11, INK); box(1, 1, 19, 9, '#fff6dc'); box(1, 9, 19, 1, '#e4d4ae');
  let x = Math.round((21 - (txt.length * 4 - 1)) / 2);
  for (const ch of txt) { const m = DIGITS[ch]; for (let i = 0; i < 15; i++) if (m[i] === '1') px(g, x + i % 3, 3 + ((i / 3) | 0), '#4a3020'); x += 4; }
  return _sign[pct] = { c, ax: 10, ay: 18 };
}
function matSprite(plates, crates) {
  const key = plates + '|' + crates; if (_mats[key]) return _mats[key];
  const c = newCanvas(24, 20), g = c.getContext('2d'), box = (x, y, w, h, co) => { g.fillStyle = co; g.fillRect(x, y, w, h); };
  for (let i = 0; i < plates; i++) { const x = 1 + (i % 2), y = 16 - i * 3; box(x, y, 14, 4, INK); box(x + 1, y + 1, 12, 2, i % 2 ? '#8f99a6' : '#aab4c0'); box(x + 1, y + 1, 12, 1, i % 2 ? '#c4ccd6' : '#dfe6ee'); px(g, x + 3, y + 2, '#6a7482'); px(g, x + 10, y + 2, '#6a7482'); }
  for (let i = 0; i < crates; i++) { const X = i ? 17 : 16, Y = i ? 8 : 14; box(X, Y, 7, 6, INK); box(X + 1, Y + 1, 5, 4, '#b8884a'); box(X + 1, Y + 1, 5, 1, '#d8a868'); box(X + 3, Y + 1, 1, 4, '#8a6238'); }
  return _mats[key] = { c, ax: 12, ay: 19 };
}
const SITE_MATS = [-36, 23], SITE_SIGN = [33, 25];

function moonScene(g, bw, bh, z, ox, oy, dt, q, ps, thin) {
  const A = MV.art || (MV.art = { depot: depotSprite(), garage: garageSprite(), lamp: lampSprite(), apron: apronSprite() });
  const lift = R.lift, tiny = z < 0.85, u = Math.max(1, Math.round(z));
  const put = (s, x, y, flip, sc) => { const k = z * (sc || 1); g.setTransform(flip ? -k : k, 0, 0, k, Math.round(x * z + ox), Math.round(y * z + oy)); g.drawImage(s.c, -s.ax, -s.ay); g.setTransform(1, 0, 0, 1, 0, 0); };
  const shadow = (x, y, w, h, a) => { g.fillStyle = 'rgba(22,16,40,' + (a || 0.34) + ')'; const W0 = Math.max(2, Math.round(w * z)), H0 = Math.max(1, Math.round(h * z)); g.fillRect(Math.round(x * z + ox - W0 / 2), Math.round(y * z + oy - H0 / 2), W0, H0); if (H0 > 2) g.fillRect(Math.round(x * z + ox - W0 / 2) + u, Math.round(y * z + oy - H0 / 2) - u, W0 - 2 * u, H0 + 2 * u); };
  const seen = (x, y, m) => { const sx = x * z + ox, sy = y * z + oy, r = m * z; return sx > -r && sy > -r && sx < bw + r && sy < bh + r; };

  // the airlock: its apron, and the light that spills out when the door opens
  put(A.apron, AIRLOCK.x, HORIZON);
  if (MV.door > 0) {
    MV.door = Math.max(0, MV.door - dt);
    g.globalAlpha = Math.min(1, MV.door * 2.5); g.fillStyle = '#fff2b8'; g.fillRect(Math.round(ox - 7 * z), Math.round(oy + (HORIZON - 15) * z), Math.round(14 * z), Math.round(15 * z));
    if (q.glow) { const r = 26 * z; g.globalCompositeOperation = 'lighter'; g.drawImage(R.sky.warm, ox - r, oy + (HORIZON - 6) * z - r, r * 2, r * 2); g.globalCompositeOperation = 'source-over'; }
    g.globalAlpha = 1;
  }
  // marks in the dust
  if (!tiny) for (const p of MV.prints) {
    const age = R.t - p.t; if (age > 40) continue;
    g.fillStyle = age < 12 ? 'rgba(40,34,62,.5)' : age < 26 ? 'rgba(40,34,62,.32)' : 'rgba(40,34,62,.16)';
    g.fillRect(Math.round(p.x * z + ox), Math.round(p.y * z + oy), p.w ? thin : Math.max(1, Math.round(z * 1.4)), Math.max(1, Math.round(z * (p.w ? 0.6 : 0.8))));
  }
  // a Prospector's bleeper: rings spreading over the ground
  for (let n = MV.pings.length - 1; n >= 0; n--) {
    const p = MV.pings[n]; p.t += dt; if (p.t > 0.7) { MV.pings.splice(n, 1); continue; }
    g.fillStyle = 'rgba(126,224,240,' + (1 - p.t / 0.7).toFixed(2) + ')';
    for (let i = 0; i < 18; i++) { const a = i / 18 * TAU, r = 3 + p.t * 22; g.fillRect(Math.round((p.x + Math.cos(a) * r) * z + ox), Math.round((p.y + Math.sin(a) * r * 0.5) * z + oy), thin, thin); }
  }

  // everything that stands on the ground, back to front
  const L = MV.list; L.length = 0;
  L.push([DEPOT.y, 1, null], [GARAGE.y, 2, null], [1, 3, null]);
  if (siteNow() && !R.lift) L.push([SITE_MATS[1], 10, null], [SITE_SIGN[1], 11, null]);
  for (const p of LAMPS) L.push([p[1], 4, p]);
  for (const b of M.rocks) if (!b.dead && seen(b.x, b.y, b.r + 16)) L.push([b.y + b.r * 0.45, 5, b]);
  if (!tiny) for (const n of M.nugs) if (!n.dead && seen(n.x, n.y, 4)) L.push([n.y, 6, n]);
  for (const f of M.folk) if (f.st !== 'in' && seen(f.x, f.y, 30)) L.push([f.y, f.role === 'tug' ? 8 : 7, f]);
  L.push([M.fig.y, 9, M.fig]);
  L.sort((a, b) => a[0] - b[0]);

  const aboard = lift ? clamp(lift.t / (LIFT_GO - 0.3), 0, 1) : 0, ak = aboard * aboard * (3 - 2 * aboard), flown = lift && lift.t > LIFT_GO;
  let up = 0;
  if (lift) {                                   // liftoff: a rumble and a lot of dust, then up and away past the Dome
    const t = lift.t; up = t > LIFT_GO ? 0.5 * 44 * (t - LIFT_GO) * (t - LIFT_GO) : 0;
    R.shake = Math.max(R.shake, t > LIFT_GO ? 0.5 : 0.2 + 0.2 * t / LIFT_GO);
    for (let n = q.parts > 500 ? 5 : 2; n > 0; n--) {
      if (t > LIFT_GO) part(rand(-11, 11), ST_R + 3 - up, rand(-5, 5), rand(18, 44), rand(0.3, 0.8), n % 3 === 0 ? '#ffffff' : n % 3 === 1 ? '#ffe48a' : '#ff9a4a', true);
      if (up < 60) { const a = rand(0, Math.PI), v = rand(8, 26); part(Math.cos(a) * 14, ST_R + 2, Math.cos(a) * v, Math.sin(a) * v * 0.35 - 1, rand(0.8, 2), n % 2 ? '#c4bedc' : '#8e88a8', true); }
    }
  }
  const walker = (f, role, head, sc) => {
    let x = f.x, y = f.y;
    if (ak > 0) { if (ak >= 1) return; x = lerp(x, 0, ak); y = lerp(y, 8, ak); }
    if (tiny) { const sx = Math.round(x * z + ox), sy = Math.round(y * z + oy); g.fillStyle = INK; g.fillRect(sx - 2, sy - 5, 4, 6); g.fillStyle = role === 'fig' ? '#f2c23a' : ROLES[role].col; g.fillRect(sx - 1, sy - 2, 2, 2); g.fillStyle = '#fbf3df'; g.fillRect(sx - 1, sy - 4, 2, 2); return; }
    const moving = f.mv || ak > 0, digging = (f.st === 'dig' || f.st === 'build' || f.st === 'site') && !f.mv;
    let pose = 'stand', fr = 0, sack = 0;
    if (moving) { pose = f.plate && !ak ? 'carry' : 'walk'; fr = Math.floor(ak > 0 ? R.t * 14 : f.step) % WALK_FRAMES; }
    else if (digging) { pose = f.st === 'build' ? 'build' : 'dig'; fr = f.sw < 0.34 ? 0 : f.sw < 0.55 ? 1 : f.sw < 0.82 ? 2 : 0; }
    else if (role === 'hauler' && f.nug) pose = 'rake';
    else if (f.st === 'scan') { pose = 'scan'; fr = Math.floor(R.t * 5) % 2; }
    if (role === 'hauler' && f.hold.length) sack = clamp(Math.ceil(f.hold.length / sackSize(f.c) * 3), 1, 3);
    const hop = moving ? Math.abs(Math.sin((ak > 0 ? R.t * 7 : f.step * Math.PI / 3))) * GAITS[f.id % GAITS.length] : f.cheer > 0 && !lift ? Math.abs(Math.sin(f.cheer * 8)) * 4.5 : 0;      // and a jump for joy when a stage is up
    shadow(x, y + 0.5, 9 * sc - hop, 2);
    put(suitSprite(role, head, pose, fr, sack), x, y - hop, f.face < 0, sc);
    // footprints as they go
    if (f.mv && !lift) { const k = Math.floor(f.step / 3); if (k !== f.pk) { f.pk = k; printAt(f.x + (k % 2 ? 1.2 : -1.2), f.y + 0.4, false); } }
    const c = f.c;
    if (c && c.rk > 0) {                        // rank pips over the helmet
      const s = u, n = c.rk, x0 = Math.round(x * z + ox - (n * (s + 1) - 1) / 2), y0 = Math.round((y - hop - 21 * sc) * z + oy) - s;
      g.fillStyle = INK; g.fillRect(x0 - 1, y0 - 1, n * (s + 1) + 1, s + 2); g.fillStyle = n > 2 ? '#fff29a' : '#f2c23a'; for (let i = 0; i < n; i++) g.fillRect(x0 + i * (s + 1), y0, s, s);
    }
    if (f.em && !lift) put(emoteSprite(f.em), x + 1, y - 22 * sc - (c && c.rk ? 3 : 0) + Math.sin(R.t * 5) * 0.5);
  };
  for (const it of L) {
    const kind = it[1], o = it[2];
    if (kind === 1) { shadow(DEPOT.x + 4, DEPOT.y + 0.5, 40, 3); put(A.depot, DEPOT.x, DEPOT.y); if (R.flash > 0) { g.fillStyle = 'rgba(255,240,170,' + (R.flash * 0.7).toFixed(2) + ')'; g.fillRect(Math.round((DEPOT.x - 5) * z + ox), Math.round((DEPOT.y - 14) * z + oy), Math.round(12 * z), Math.round(9 * z)); R.flash = Math.max(0, R.flash - dt * 3); } }
    else if (kind === 2) { shadow(GARAGE.x + 3, GARAGE.y + 0.5, 38, 3); put(A.garage, GARAGE.x, GARAGE.y); }
    else if (kind === 3) {                      // the pad, with as much of the ship on it as has been built
      const site = siteNow() && !lift, pop = !site && !lift && SITE.pop > 0;
      const st = yardSprite(site || pop ? 0 : Math.min(S.ship, SHIP.length), !flown), sx = Math.round(ox), sy = Math.round(oy);
      g.globalAlpha = 0.4; g.fillStyle = '#16102a'; g.fillRect(Math.round(sx + 20.5 * z), Math.round(sy - 6 * z), Math.round(9 * z), Math.round(18 * z)); g.globalAlpha = 1;
      g.setTransform(z, 0, 0, z, sx, sy); g.drawImage(st.c, -st.ax, -st.ay); g.setTransform(1, 0, 0, 1, 0, 0);
      if (site) drawSite(g, z, sx, sy, dt);     // a stage going up, scaffolding and all
      else if (pop) {                           // just finished: she settles with a bounce
        SITE.pop -= dt; const k = 1 - Math.max(0, SITE.pop) / 0.9, a = Math.sin(k * Math.PI * 3) * 0.13 * (1 - k), ly = shipLayer(Math.min(S.ship, SHIP.length));
        g.setTransform(z * (1 - a), 0, 0, z * (1 + a), sx, sy - SITE_GY * z * a); g.drawImage(ly.c, -ly.ax, -ly.ay); g.setTransform(1, 0, 0, 1, 0, 0);
      }
      if (flown) {
        const fl = stationSprite(0, 0, false), uy = Math.round(sy - up * z);
        for (const ex of [-9, 9]) for (let i = 0; i < 7; i++) {          // two engine flames, white at the bell and red at the tip
          const w = Math.max(1, Math.round((6 - i * 0.8 + (Math.floor(R.t * 30 + i + ex) % 2)) * z)), y = uy + Math.round((ST_R + 2 + i * 3) * z);
          if (i === 6 && Math.floor(R.t * 18) % 2) continue;
          g.fillStyle = i < 2 ? '#ffffff' : i < 4 ? '#ffe48a' : i < 6 ? '#ffb040' : '#ff7a3a'; g.fillRect(Math.round(sx + ex * z - w / 2), y, w, Math.round(3 * z) + u);
        }
        g.setTransform(z, 0, 0, z, sx, uy); g.drawImage(fl.c, -fl.ax, -fl.ay); g.setTransform(1, 0, 0, 1, 0, 0);
        if (q.glow) { const gr = 30 * z; g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.8; g.drawImage(R.sky.gold, sx - gr, uy + (ST_R + 8) * z - gr, gr * 2, gr * 2); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
      }
      if (site && Math.random() < dt * 3) part(rand(-ST_R, ST_R), rand(-ST_R, ST_R), rand(-3, 3), rand(-8, -2), rand(0.2, 0.5), Math.random() < 0.5 ? '#ffe48a' : '#ffffff', false);      // a welder's spark
      if (R.t % 1.6 < 0.25) { g.fillStyle = '#ff5a4a'; g.fillRect(Math.round(sx - 10 * z), Math.round(sy - (ST_R + 8) * z), Math.max(1, Math.round(z * 2)), u); }
    }
    else if (kind === 4) { shadow(o[0] + 1, o[1] + 0.5, 5, 2); put(A.lamp, o[0], o[1]); }
    else if (kind === 5) {
      const b = o; if (!b.cv || Math.abs(b.pr - b.r) > 0.45 || (b.pl - b.left) > b.left * 0.25) paintBoulder(b);
      const drop = b.fresh > 0 ? b.fresh * b.fresh * 5 : 0;                 // newly come up, or come down: it settles
      shadow(b.x + 1.5, b.y + b.r * 0.42, b.r * 2.1, Math.max(2, b.r * 0.5), 0.38);
      g.setTransform(z, 0, 0, z, Math.round(b.x * z + ox), Math.round((b.y - (b.lode ? -drop : drop)) * z + oy)); g.drawImage(b.cv, -b.ax, -b.ay); g.setTransform(1, 0, 0, 1, 0, 0);
      if (b.id === M.flag) put(flagSprite(Math.floor(R.t * 4) % 2), b.x + b.r * 0.35, b.y - b.r * 1.05);
      if (b === UI.sel) { g.fillStyle = '#ffffff'; for (let i = 0; i < 28; i++) { const a = i / 28 * TAU + R.t * 0.5; g.fillRect(Math.round((b.x + Math.cos(a) * (b.r + 4)) * z + ox), Math.round((b.y - b.r * 0.2 + Math.sin(a) * (b.r * 0.8 + 3)) * z + oy), thin, thin); } }
    }
    else if (kind === 6) {
      const n = o, P = PAL_CSS[n.k], s = Math.max(2, Math.round(z * 2.2)); let x = n.x, y = n.y, h = 0;
      if (n.a < 0.45) { const k = n.a / 0.45; x = lerp(n.ox, n.x, k); y = lerp(n.oy, n.y, k); h = Math.sin(k * Math.PI) * 9; }
      const sx = Math.round(x * z + ox), sy = Math.round(y * z + oy);
      g.fillStyle = 'rgba(22,16,40,.4)'; g.fillRect(sx - (s >> 1) + 1, sy, s, Math.max(1, s >> 1));
      const ty = sy - Math.round(h * z) - s + 1;
      g.fillStyle = INK; g.fillRect(sx - (s >> 1) - 1, ty - 1, s + 2, s + 2); g.fillStyle = P[2]; g.fillRect(sx - (s >> 1), ty, s, s); g.fillStyle = P[1]; g.fillRect(sx - (s >> 1), ty, Math.max(1, s - 1), Math.max(1, s - 1)); g.fillStyle = P[3]; g.fillRect(sx - (s >> 1) + s - 1, ty + s - 1, 1, 1);
      if (n.k > 1 && ((R.t * 2 + n.x * 0.37) % 3) < 0.2) { g.fillStyle = '#ffffff'; g.fillRect(sx - (s >> 1), ty, 1, 1); }
    }
    else if (kind === 7) walker(o, o.role, o.c.head, 1);
    else if (kind === 8) {                      // a rover and its trailer
      const f = o, cap = trailerSize(), load = f.hold.length ? clamp(Math.ceil(f.hold.length / cap * 3), 1, 3) : 0;
      if (tiny) { const sx = Math.round(f.x * z + ox), sy = Math.round(f.y * z + oy); g.fillStyle = INK; g.fillRect(sx - 4, sy - 4, 8, 5); g.fillStyle = ROLES.tug.col; g.fillRect(sx - 3, sy - 3, 6, 3); continue; }
      if (ak > 0) {                             // liftoff: it races in to the pad, and the driver hops out and aboard
        const tx = f.x < 0 ? -44 : 44, x = lerp(f.x, tx, ak), y = lerp(f.y, 12, ak), go = ak < 1, fr = go ? Math.floor(R.t * 10) % 2 : 0;
        shadow(x, y + 0.5, 38, 3); put(roverSprite(go ? f.c.head : 'none', fr, load, load ? f.hold[f.hold.length - 1] : 1), x, y - (fr ? 0.5 : 0), tx < f.x); continue;
      }
      shadow(f.x, f.y + 0.5, 38, 3);
      put(roverSprite(f.c.head, f.mv ? Math.floor(f.step * 0.8) % 2 : 0, load, load ? f.hold[f.hold.length - 1] : 1), f.x, f.y - (f.mv && Math.floor(f.step * 0.8) % 2 ? 0.5 : 0), f.face < 0);
      if (f.mv) { const k = Math.floor(f.step / 1.2); if (k !== f.pk) { f.pk = k; printAt(f.x - f.face * 4, f.y - 0.8, true); printAt(f.x - f.face * 4, f.y + 1, true); if (Math.random() < 0.5) part(f.x - f.face * 18, f.y - 1, -f.face * rand(2, 8), rand(-5, -1), rand(0.4, 0.9), '#a8a2c0', false); } }
      if (f.c.rk > 0) { const s = u, n = f.c.rk, x0 = Math.round((f.x + f.face * 8) * z + ox - (n * (s + 1) - 1) / 2), y0 = Math.round((f.y - 23) * z + oy) - s; g.fillStyle = INK; g.fillRect(x0 - 1, y0 - 1, n * (s + 1) + 1, s + 2); g.fillStyle = n > 2 ? '#fff29a' : '#f2c23a'; for (let i = 0; i < n; i++) g.fillRect(x0 + i * (s + 1), y0, s, s); }
    }
    else if (kind === 9) walker(o, 'fig', 'fig', 1.15);
    else if (kind === 10) { const fr = siteFrac(); shadow(SITE_MATS[0], SITE_MATS[1] + 0.5, 22, 2); put(matSprite(Math.ceil((1 - fr) * 5), Math.ceil((1 - fr) * 2)), SITE_MATS[0], SITE_MATS[1]); }
    else if (kind === 11) { shadow(SITE_SIGN[0], SITE_SIGN[1] + 0.5, 5, 2); put(signSprite(Math.floor(siteFrac() * 100)), SITE_SIGN[0], SITE_SIGN[1]); }
  }

  // meteors on their way down: a mark where each will land, a shadow that gathers under it, and the rock itself, burning
  for (const f of M.falls) {
    const b = f.b, k = clamp(f.t / 1.6, 0, 1), tx = b.x * z + ox, ty = b.y * z + oy, fx = b.x - k * 170, fy = b.y - k * 400;
    if (!b.cv) paintBoulder(b);
    if (Math.floor(R.t * 8) % 2) { g.fillStyle = '#ff9a4a'; for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; g.fillRect(Math.round(tx + Math.cos(a) * (b.r + 3) * z), Math.round(ty + Math.sin(a) * (b.r * 0.5 + 2) * z), thin, thin); } }
    shadow(b.x + 1.5, b.y + b.r * 0.42, b.r * 2.1 * (1 - k * 0.6), Math.max(2, b.r * 0.5 * (1 - k * 0.6)), 0.4 * (1 - k));
    const mx = fx * z + ox, my = fy * z + oy, fl = Math.floor(R.t * 24) % 3, zz = z * (1 + 0.3 * k);
    for (let n = 0; n < 5; n++) {
      const off = (n - 2) * b.r * 0.34 * z, len = (1.6 + ((n * 7 + fl * 3) % 5) * 0.5) * b.r * z * (n === 2 ? 1.4 : 1);
      pixLine(g, mx + off * 0.92, my - off * 0.39, mx + off * 0.92 - len * 0.39, my - off * 0.39 - len * 0.92, Math.max(1, Math.round(z * (n === 2 ? 2 : 1.2))), (n + fl) % 3 === 0 ? '#ffe48a' : (n + fl) % 3 === 1 ? '#ffb040' : '#ff7a3a');
    }
    g.setTransform(zz, 0, 0, zz, Math.round(mx), Math.round(my)); g.drawImage(b.cv, -b.ax, -b.ay); g.setTransform(1, 0, 0, 1, 0, 0);
    if (q.glow) { const gr = b.r * 2.2 * z; g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.75; g.drawImage(R.sky.red, mx - gr, my - gr, gr * 2, gr * 2); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
    for (let n = q.parts > 500 ? 4 : 2; n > 0; n--) part(fx + rand(-b.r, b.r) * 0.7, fy + rand(-b.r, b.r) * 0.7, rand(-10, 4), rand(-20, -4), rand(0.4, 1.1), n % 2 ? '#ffb040' : '#ffe48a', true);
  }
  if (R.boom) { const B = R.boom; B.t += dt; if (B.t > 0.45) R.boom = null; else { g.fillStyle = 'rgba(255,236,170,' + (1 - B.t / 0.45).toFixed(2) + ')'; const r = B.r * (0.4 + B.t * 3.4); for (let i = 0; i < 40; i++) { const a = i / 40 * TAU; g.fillRect(Math.round((B.x + Math.cos(a) * r) * z + ox), Math.round((B.y + Math.sin(a) * r * 0.55) * z + oy), ps, ps); } } }
  // lamplight
  if (q.glow) {
    g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.32 + 0.04 * Math.sin(R.t * 1.3);
    for (const p of LAMPS) { const r = 13 * z; g.drawImage(R.sky.warm, p[0] * z + ox - r, (p[1] - 14) * z + oy - r, r * 2, r * 2); }
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  }
}
