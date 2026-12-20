// Minifolk Meteor Mines — the belt itself: rocks made of cells, how they break, drift and bump,
// the loose chunks, the pods and what they earn. Nothing in this file touches the page, so it also runs headless.
'use strict';

let S = null;                                  // everything that is saved
const W = { bodies: [], chunks: [], pods: [], t: 0 };
const EV = [];                                 // things that happened this tick, for the picture and the sound
const POKE = { on: false, x: 0, y: 0, hx: 0, hy: 0, hit: false, w: 0 };   // the player's own laser
let AWAY = null;                               // what came in while the game was closed
let _bid = 1;
const _p = [0, 0], _q = [0, 0];
const _hit = { i: 0, j: 0, s: 0, v: 0 };

const PEBBLE_P = 0.25;       // chance a cut cell of plain rock leaves a pebble worth keeping
const FRAG_MIN = 8;          // anything smaller than this falls apart into chunks
const TUG_MIN = 30;          // a tug lets go of what is left below this
const RUBBLE = 70;           // a spent scrap smaller than this soon falls to pebbles by itself
const CHUNK_MAX = 1400, BODY_MAX = 26, HOVER = 7, CRUMBLE_V = 1.1, SPLIT_PUSH = 0.22;

// ---------------------------------------------------------------- what the workshop changes
const upLvl = id => S.up[id] || 0;
const cutPower = () => 2.2 * Math.pow(1.18, upLvl('lens'));
const pokePower = () => 3.2 * Math.pow(1.2, upLvl('poker'));
const podSpeed = role => (role === 'hauler' ? 26 : role === 'tug' ? 22 : 20) * Math.pow(1.1, upLvl('thrust'));
const basketSize = () => 8 + 3 * upLvl('basket');
const scoopR = () => 9 * (1 + 0.2 * upLvl('scoop'));
const magnetR = () => ST_R + 8 + 9 * upLvl('magnet');
const crewCap = () => 3 + 2 * upLvl('bunk');
const spawnEvery = () => 50 * Math.pow(0.9, upLvl('radio'));
const tugPull = () => 260 * Math.pow(1.3, upLvl('winch'));

// ---------------------------------------------------------------- rocks
function newBody(w, h, cells) {
  return { id: _bid++, w, h, cells, x: 0, y: 0, a: 0, vx: 0, vy: 0, va: 0, co: 1, si: 0, cx: undefined, cy: 0, n: 0, mass: 1, inertia: 1, r: 1,
    ore: new Int32Array(NM), oreN: 0, surf: null, surfDirty: true, oreList: null, oreDirty: true, oreT: 0, pix: true, plans: [], tug: null, cut: 0,
    needSplit: false, needProps: false, splitT: 0, propT: 0, dead: false, free: 0, rub: 0, cv: null };
}
// grid position <-> place in the belt
function g2w(b, gx, gy, out) { const lx = gx - b.cx, ly = gy - b.cy; out[0] = b.x + lx * b.co - ly * b.si; out[1] = b.y + lx * b.si + ly * b.co; }
function w2g(b, wx, wy, out) { const dx = wx - b.x, dy = wy - b.y; out[0] = dx * b.co + dy * b.si + b.cx; out[1] = -dx * b.si + dy * b.co + b.cy; }
function cellAt(b, wx, wy) {
  const dx = wx - b.x, dy = wy - b.y, i = Math.floor(dx * b.co + dy * b.si + b.cx), j = Math.floor(-dx * b.si + dy * b.co + b.cy);
  return i >= 0 && j >= 0 && i < b.w && j < b.h ? b.cells[j * b.w + i] : 0;
}
// weight, balance point and reach, worked out again from the cells. The rock stays exactly where it is on screen:
// only the point it turns about moves.
function bodyProps(b) {
  const c = b.cells, w = b.w, h = b.h, ore = b.ore; ore.fill(0);
  let n = 0, sx = 0, sy = 0;
  for (let j = 0, idx = 0; j < h; j++) for (let i = 0; i < w; i++, idx++) { const v = c[idx]; if (v) { n++; sx += i; sy += j; ore[v]++; } }
  b.n = n; b.oreN = n - ore[1]; b.needProps = false;
  if (!n) return;
  const cx = sx / n + 0.5, cy = sy / n + 0.5;
  if (b.cx !== undefined) {
    const dx = cx - b.cx, dy = cy - b.cy, wx = dx * b.co - dy * b.si, wy = dx * b.si + dy * b.co;
    b.x += wx; b.y += wy; b.vx -= b.va * wy; b.vy += b.va * wx;
  }
  b.cx = cx; b.cy = cy;
  let I = 0, r2 = 0;
  for (let j = 0, idx = 0; j < h; j++) for (let i = 0; i < w; i++, idx++) if (c[idx]) { const ex = i + 0.5 - cx, ey = j + 0.5 - cy, d2 = ex * ex + ey * ey; I += d2; if (d2 > r2) r2 = d2; }
  b.mass = n; b.inertia = I + n / 6; b.r = Math.sqrt(r2) + 0.75;
}
function surface(b) {
  if (!b.surfDirty && b.surf) return b.surf;
  const out = [], c = b.cells, w = b.w, h = b.h;
  for (let j = 0, idx = 0; j < h; j++) for (let i = 0; i < w; i++, idx++)
    if (c[idx] && (i === 0 || !c[idx - 1] || i === w - 1 || !c[idx + 1] || j === 0 || !c[idx - w] || j === h - 1 || !c[idx + w])) out.push(idx);
  b.surf = out; b.surfDirty = false; return out;
}
function oreCells(b) {
  if (b.oreList && (!b.oreDirty || b.oreT > W.t)) return b.oreList;
  const out = [], c = b.cells;
  for (let idx = 0, N = c.length; idx < N; idx++) if (c[idx] > 1) out.push(idx);
  b.oreList = out; b.oreDirty = false; b.oreT = W.t + 0.8; return out;
}
// the first solid cell along a line through a rock's grid
function rayGrid(b, ox, oy, dx, dy, len) {
  const c = b.cells, w = b.w, h = b.h;
  for (let s = 0; s <= len; s += 0.5) {
    const i = Math.floor(ox + dx * s), j = Math.floor(oy + dy * s);
    if (i >= 0 && j >= 0 && i < w && j < h) { const v = c[j * w + i]; if (v) { _hit.i = i; _hit.j = j; _hit.s = s; _hit.v = v; return true; } }
  }
  return false;
}

// how far along the same line a pod-sized thing could go before bumping rock: a pod waits at the mouth of a narrow
// cut and shines its laser down it, rather than squeezing in
function rayFat(b, ox, oy, dx, dy, len) {
  const c = b.cells, w = b.w, h = b.h;
  for (let s = 0; s <= len; s += 0.5) {
    const x = ox + dx * s, y = oy + dy * s;
    for (let k = -1; k <= 1; k++) {
      const i = Math.floor(x - dy * k * 2.6), j = Math.floor(y + dx * k * 2.6);
      if (i >= 0 && j >= 0 && i < w && j < h && c[j * w + i]) return s;
    }
  }
  return len;
}

// label the joined-up pieces of a rock (cells touching edge to edge)
let _lab = new Int32Array(0), _stack = new Int32Array(0);
function labelComps(b) {
  const w = b.w, h = b.h, c = b.cells, N = w * h, comps = [];
  if (_lab.length < N) { _lab = new Int32Array(N); _stack = new Int32Array(N); } else _lab.fill(0, 0, N);
  for (let s = 0; s < N; s++) if (c[s] && !_lab[s]) {
    const id = comps.length + 1; let sp = 0, cnt = 0, i0 = w, i1 = 0, j0 = h, j1 = 0;
    _stack[sp++] = s; _lab[s] = id;
    while (sp) {
      const q = _stack[--sp], i = q % w, j = (q / w) | 0; cnt++;
      if (i < i0) i0 = i; if (i > i1) i1 = i; if (j < j0) j0 = j; if (j > j1) j1 = j;
      if (i > 0 && c[q - 1] && !_lab[q - 1]) { _lab[q - 1] = id; _stack[sp++] = q - 1; }
      if (i < w - 1 && c[q + 1] && !_lab[q + 1]) { _lab[q + 1] = id; _stack[sp++] = q + 1; }
      if (j > 0 && c[q - w] && !_lab[q - w]) { _lab[q - w] = id; _stack[sp++] = q - w; }
      if (j < h - 1 && c[q + w] && !_lab[q + w]) { _lab[q + w] = id; _stack[sp++] = q + w; }
    }
    comps.push({ id, n: cnt, i0, i1, j0, j1 });
  }
  return comps;
}

function genRock(r, lvl) {
  const d = Math.ceil(r * 2.5) + 4, w = d, h = d, c = new Uint8Array(w * h), mx = w / 2, my = h / 2;
  const waves = []; for (let i = 0; i < 5; i++) waves.push([i + 2, rand(0, TAU), rand(0.03, 0.12) / (1 + i * 0.35)]);
  const sq = rand(0.78, 1), tilt = rand(0, TAU), ct = Math.cos(tilt), st = Math.sin(tilt);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const x0 = i + 0.5 - mx, y0 = j + 0.5 - my, x = x0 * ct + y0 * st, y = (-x0 * st + y0 * ct) / sq, an = Math.atan2(y, x);
    let rr = r; for (const wv of waves) rr += r * wv[2] * Math.sin(an * wv[0] + wv[1]);
    if (x * x + y * y < rr * rr) c[j * w + i] = 1;
  }
  // craters bitten out of the rim
  for (let m = randInt(2, 5); m > 0; m--) {
    const an = rand(0, TAU), cr = r * rand(0.14, 0.32), cd = r * rand(0.85, 1.1), qx = mx + Math.cos(an) * cd, qy = my + Math.sin(an) * cd;
    for (let j = Math.max(0, Math.floor(qy - cr)); j <= Math.min(h - 1, Math.ceil(qy + cr)); j++)
      for (let i = Math.max(0, Math.floor(qx - cr)); i <= Math.min(w - 1, Math.ceil(qx + cr)); i++)
        if ((i + 0.5 - qx) * (i + 0.5 - qx) + (j + 0.5 - qy) * (j + 0.5 - qy) < cr * cr) c[j * w + i] = 0;
  }
  // veins of ore: the newest find is the commonest, and sits deepest
  const ores = []; for (let k = 2; k < NM; k++) if (MATS[k].lvl <= lvl) ores.push(k);
  const wts = ores.map((k, n) => { const age = ores.length - 1 - n; return age === 0 ? 5 : age === 1 ? 4 : age === 2 ? 2 : 1; });
  const tot = wts.reduce((a, v) => a + v, 0);
  for (let nv = Math.max(2, Math.round(r * r / 85 * rand(0.8, 1.25))); nv > 0 && ores.length; nv--) {
    let pk = Math.random() * tot, n = 0; while (n < ores.length - 1 && pk >= wts[n]) { pk -= wts[n]; n++; }
    const k = ores[n], deep = n === ores.length - 1 && ores.length > 1;
    let x = mx, y = my, tries = 0;
    do { const an = rand(0, TAU), dd = r * Math.sqrt(Math.random()) * (deep ? 0.6 : 0.9); x = mx + Math.cos(an) * dd; y = my + Math.sin(an) * dd; } while (!c[(y | 0) * w + (x | 0)] && ++tries < 20);
    let an = rand(0, TAU);
    for (let s = randInt(4, 6 + Math.round(r / 2)); s > 0; s--) {
      const br = rand(0.7, 1.7);
      for (let j = Math.max(0, Math.floor(y - br)); j <= Math.min(h - 1, Math.ceil(y + br)); j++)
        for (let i = Math.max(0, Math.floor(x - br)); i <= Math.min(w - 1, Math.ceil(x + br)); i++)
          if (c[j * w + i] && (i + 0.5 - x) * (i + 0.5 - x) + (j + 0.5 - y) * (j + 0.5 - y) < br * br) c[j * w + i] = k;
      an += rand(-0.9, 0.9); x += Math.cos(an) * 1.4; y += Math.sin(an) * 1.4;
    }
  }
  const b = newBody(w, h, c);
  // a crater can cut a sliver clean off: keep the main lump only
  const comps = labelComps(b);
  if (comps.length > 1) { let big = comps[0]; for (const cp of comps) if (cp.n > big.n) big = cp; for (let s = 0; s < w * h; s++) if (c[s] && _lab[s] !== big.id) c[s] = 0; }
  bodyProps(b);
  return b;
}
const rockRadius = () => clamp(13 + S.lvl * 2.2 + rand(-2, 3), 12, 42);
// near: set down gently beside the station (the very first rock). Otherwise it drifts in from the edge on a path that passes the station by.
function spawnRock(near, ang) {
  const b = genRock(rockRadius(), S.lvl), an = ang === undefined ? rand(0, TAU) : ang;
  if (near) { const d = ST_R + 30 + b.r; b.x = Math.cos(an) * d; b.y = Math.sin(an) * d; b.va = rand(0.02, 0.05) * (Math.random() < 0.5 ? -1 : 1); }
  else {
    const d = FIELD_R + b.r; b.x = Math.cos(an) * d; b.y = Math.sin(an) * d;
    const side = Math.random() < 0.5 ? -1 : 1, off = rand(ST_R + b.r + 25, ST_R + b.r + 110), ax = -Math.sin(an) * off * side, ay = Math.cos(an) * off * side;
    const dx = ax - b.x, dy = ay - b.y, dl = Math.hypot(dx, dy) || 1, sp = rand(1.1, 1.7);
    b.vx = dx / dl * sp; b.vy = dy / dl * sp; b.va = rand(-0.07, 0.07);
  }
  b.a = rand(0, TAU); b.co = Math.cos(b.a); b.si = Math.sin(b.a);
  W.bodies.push(b);
  return b;
}

// ---------------------------------------------------------------- breaking rock
const RING = [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]];
// With the cell at i,j gone, how many separate clumps of its neighbours used to be joined through it?
// More than one means the rock may have come apart there.
function ringGroups(b, i, j) {
  let s = 0;
  for (let k = 0; k < 8; k++) { const x = i + RING[k][0], y = j + RING[k][1]; if (x >= 0 && y >= 0 && x < b.w && y < b.h && b.cells[y * b.w + x]) s |= 1 << k; }
  if (s === 255) return 1; if (!s) return 0;
  let start = 0; while (s & (1 << start)) start++;
  let groups = 0, run = false, orth = false;
  for (let n = 1; n <= 8; n++) {
    const k = (start + n) & 7;
    if (s & (1 << k)) { run = true; if (!(k & 1)) orth = true; }
    else { if (run && orth) groups++; run = false; orth = false; }
  }
  return groups;
}
function spawnChunk(x, y, vx, vy, k) {
  if (W.chunks.length >= CHUNK_MAX) { W.chunks.shift(); S.lost++; }
  W.chunks.push({ x, y, vx, vy, k, age: 0, claim: 0, claimT: 0, dead: false });
}
// cut one cell out of a rock. kx,ky: which way the chunk is kicked
function removeCell(b, i, j, kx, ky) {
  const idx = j * b.w + i, v = b.cells[idx]; if (!v) return 0;
  b.cells[idx] = 0; b.n--; b.ore[v]--; if (v > 1) b.oreN--;
  b.pix = true; b.surfDirty = true; b.oreDirty = true; b.needProps = true;
  g2w(b, i + 0.5, j + 0.5, _p); const wx = _p[0], wy = _p[1], rx = wx - b.x, ry = wy - b.y, pvx = b.vx - b.va * ry, pvy = b.vy + b.va * rx;
  if (v > 1 || Math.random() < PEBBLE_P) spawnChunk(wx, wy, pvx + kx + rand(-0.5, 0.5), pvy + ky + rand(-0.5, 0.5), v);
  EV.push({ t: 'cell', x: wx, y: wy, k: v });
  if (ringGroups(b, i, j) > 1) b.needSplit = true;
  return v;
}
function crumbleAt(b, wx, wy, rad) {
  w2g(b, wx, wy, _q); const gx = _q[0], gy = _q[1], ex = wx - b.x, ey = wy - b.y, el = Math.hypot(ex, ey) || 1;
  for (let j = Math.max(0, Math.floor(gy - rad)); j <= Math.min(b.h - 1, Math.floor(gy + rad)); j++)
    for (let i = Math.max(0, Math.floor(gx - rad)); i <= Math.min(b.w - 1, Math.floor(gx + rad)); i++)
      if (b.cells[j * b.w + i] && (i + 0.5 - gx) * (i + 0.5 - gx) + (j + 0.5 - gy) * (j + 0.5 - gy) <= rad * rad) removeCell(b, i, j, ex / el * 0.8, ey / el * 0.8);
}
function crumbleAll(b) {
  for (let j = 0; j < b.h; j++) for (let i = 0; i < b.w; i++) if (b.cells[j * b.w + i]) removeCell(b, i, j, 0, 0);
  b.needSplit = false;
}
// a rock that has been cut right through becomes two rocks (or more), each keeping the motion it had
function splitBody(b) {
  b.needSplit = false;
  const comps = labelComps(b); if (comps.length < 2) return;
  const w = b.w, c = b.cells;
  let big = comps[0]; for (const cp of comps) if (cp.n > big.n) big = cp;
  for (const cp of comps) if (cp !== big) {
    if (cp.n < FRAG_MIN || W.bodies.length >= BODY_MAX) {
      for (let j = cp.j0; j <= cp.j1; j++) for (let i = cp.i0; i <= cp.i1; i++) if (_lab[j * w + i] === cp.id) {
        const idx = j * w + i, v = c[idx]; c[idx] = 0;
        g2w(b, i + 0.5, j + 0.5, _p); const rx = _p[0] - b.x, ry = _p[1] - b.y;
        if (v > 1 || Math.random() < PEBBLE_P) spawnChunk(_p[0], _p[1], b.vx - b.va * ry + rand(-0.4, 0.4), b.vy + b.va * rx + rand(-0.4, 0.4), v);
        EV.push({ t: 'cell', x: _p[0], y: _p[1], k: v });
      }
      continue;
    }
    const nw = cp.i1 - cp.i0 + 1, nh = cp.j1 - cp.j0 + 1, nc = new Uint8Array(nw * nh);
    for (let j = cp.j0; j <= cp.j1; j++) for (let i = cp.i0; i <= cp.i1; i++) if (_lab[j * w + i] === cp.id) { nc[(j - cp.j0) * nw + (i - cp.i0)] = c[j * w + i]; c[j * w + i] = 0; }
    const nb = newBody(nw, nh, nc); bodyProps(nb);
    g2w(b, cp.i0 + nb.cx, cp.j0 + nb.cy, _p); nb.x = _p[0]; nb.y = _p[1]; nb.a = b.a; nb.co = b.co; nb.si = b.si;
    const rx = nb.x - b.x, ry = nb.y - b.y, d = Math.hypot(rx, ry) || 1;
    nb.vx = b.vx - b.va * ry + rx / d * SPLIT_PUSH; nb.vy = b.vy + b.va * rx + ry / d * SPLIT_PUSH; nb.va = b.va + rand(-0.02, 0.02);
    for (const pl of b.plans) nb.plans.push({ x1: pl.x1 - cp.i0, y1: pl.y1 - cp.j0, x2: pl.x2 - cp.i0, y2: pl.y2 - cp.j0 });
    W.bodies.push(nb); S.splits++;
    EV.push({ t: 'split', x: nb.x, y: nb.y, n: cp.n });
  }
  b.pix = true; b.surfDirty = true; b.oreDirty = true;
  bodyProps(b);
}
// the player draws a line across a rock; it is stored as a chord right through it, in the rock's own grid
function addPlan(b, wx1, wy1, wx2, wy2) {
  if (b.plans.length >= 3) return false;
  w2g(b, wx1, wy1, _p); const ax = _p[0], ay = _p[1]; w2g(b, wx2, wy2, _p);
  let ux = _p[0] - ax, uy = _p[1] - ay; const ul = Math.hypot(ux, uy); if (ul < 2) return false; ux /= ul; uy /= ul;
  const t0 = (b.cx - ax) * ux + (b.cy - ay) * uy, perp = Math.abs((b.cx - ax) * uy - (b.cy - ay) * ux); if (perp >= b.r) return false;
  const half = Math.sqrt(b.r * b.r - perp * perp) + 3;
  const pl = { x1: ax + ux * (t0 - half), y1: ay + uy * (t0 - half), x2: ax + ux * (t0 + half), y2: ay + uy * (t0 + half) };
  if (!rayGrid(b, pl.x1, pl.y1, ux, uy, half * 2)) return false;
  b.plans.push(pl); return true;
}

// ---------------------------------------------------------------- bumps
function collide(A, B) {
  const ddx = B.x - A.x, ddy = B.y - A.y, rr = A.r + B.r; if (ddx * ddx + ddy * ddy > rr * rr) return;
  if (A.n > B.n) { const t = A; A = B; B = t; }
  const sf = surface(A), w = A.w, br2 = B.r * B.r; let cnt = 0, px = 0, py = 0;
  for (let n = 0; n < sf.length; n++) {
    const idx = sf[n]; g2w(A, (idx % w) + 0.5, ((idx / w) | 0) + 0.5, _p);
    const ex = _p[0] - B.x, ey = _p[1] - B.y; if (ex * ex + ey * ey > br2) continue;
    if (cellAt(B, _p[0], _p[1])) { cnt++; px += _p[0]; py += _p[1]; }
  }
  if (!cnt) return;
  px /= cnt; py /= cnt;
  let nx = A.x - B.x, ny = A.y - B.y; const nl = Math.hypot(nx, ny) || 1; nx /= nl; ny /= nl;
  const rax = px - A.x, ray = py - A.y, rbx = px - B.x, rby = py - B.y;
  const vn = ((A.vx - A.va * ray) - (B.vx - B.va * rby)) * nx + ((A.vy + A.va * rax) - (B.vy + B.va * rbx)) * ny;
  if (vn < 0) {
    const ran = rax * ny - ray * nx, rbn = rbx * ny - rby * nx, j = -1.25 * vn / (1 / A.mass + 1 / B.mass + ran * ran / A.inertia + rbn * rbn / B.inertia);
    A.vx += j * nx / A.mass; A.vy += j * ny / A.mass; A.va += ran * j / A.inertia;
    B.vx -= j * nx / B.mass; B.vy -= j * ny / B.mass; B.va -= rbn * j / B.inertia;
    if (-vn > 0.4) EV.push({ t: 'thud', x: px, y: py, s: -vn });
    if (-vn > CRUMBLE_V) { const rad = Math.min(3.2, 0.8 - vn * 0.9); crumbleAt(A, px, py, rad); crumbleAt(B, px, py, rad); }
  }
  const push = Math.min(0.5, 0.06 * cnt), fa = B.mass / (A.mass + B.mass);
  A.x += nx * push * fa; A.y += ny * push * fa; B.x -= nx * push * (1 - fa); B.y -= ny * push * (1 - fa);
}
function hitStation(b) {
  const d = Math.hypot(b.x, b.y); if (d > ST_R + b.r) return;
  const sf = surface(b), w = b.w; let cnt = 0, px = 0, py = 0;
  for (let n = 0; n < sf.length; n++) { const idx = sf[n]; g2w(b, (idx % w) + 0.5, ((idx / w) | 0) + 0.5, _p); if (_p[0] * _p[0] + _p[1] * _p[1] < ST_R * ST_R) { cnt++; px += _p[0]; py += _p[1]; } }
  if (!cnt) return;
  px /= cnt; py /= cnt; const nl = Math.hypot(px, py) || 1, nx = px / nl, ny = py / nl;
  const rx = px - b.x, ry = py - b.y, vn = (b.vx - b.va * ry) * nx + (b.vy + b.va * rx) * ny;
  if (vn < 0) {
    const rn = rx * ny - ry * nx, j = -1.35 * vn / (1 / b.mass + rn * rn / b.inertia);
    b.vx += j * nx / b.mass; b.vy += j * ny / b.mass; b.va += rn * j / b.inertia;
    if (-vn > 0.6 && b.n >= 60 && S.bonk <= 0) { S.bonk = 8; S.bonks++; EV.push({ t: 'bonk', x: px, y: py }); }
    if (-vn > CRUMBLE_V) crumbleAt(b, px, py, Math.min(3, 1 - vn));
  }
  const push = Math.min(0.6, ST_R - nl + 0.1); if (push > 0) { b.x += nx * push; b.y += ny * push; }
}

// ---------------------------------------------------------------- the player's laser
function pokeTick(dt) {
  POKE.hit = false; if (!POKE.on) return;
  const d = Math.hypot(POKE.x, POKE.y); if (d < ST_R + 2) { POKE.hx = POKE.x; POKE.hy = POKE.y; return; }
  const ux = POKE.x / d, uy = POKE.y / d;
  POKE.w += pokePower() * dt;
  for (let guard = 0; guard < 4; guard++) {
    let hb = null, hi = 0, hj = 0, hs = 0;
    for (let s = ST_R; s <= d + 2 && !hb; s += 0.7) {
      const wx = ux * s, wy = uy * s;
      for (const b of W.bodies) {
        const ex = wx - b.x, ey = wy - b.y; if (ex * ex + ey * ey > b.r * b.r) continue;
        w2g(b, wx, wy, _p); const i = Math.floor(_p[0]), j = Math.floor(_p[1]);
        if (i >= 0 && j >= 0 && i < b.w && j < b.h && b.cells[j * b.w + i]) { hb = b; hi = i; hj = j; hs = s; break; }
      }
    }
    if (!hb) { POKE.hx = POKE.x; POKE.hy = POKE.y; POKE.w = Math.min(POKE.w, 1); return; }
    POKE.hit = true; POKE.hx = ux * hs; POKE.hy = uy * hs;
    const hard = MATS[hb.cells[hj * hb.w + hi]].hard; if (POKE.w < hard) return;
    POKE.w -= hard; removeCell(hb, hi, hj, -ux * 2.6, -uy * 2.6); S.poked++;
  }
}

// ---------------------------------------------------------------- loose chunks
function chunkTick(dt) {
  const cs = W.chunks, mr = magnetR(), mr2 = mr * mr, drag = 1 - 0.04 * dt, lim = (FIELD_R + 50) * (FIELD_R + 50), bodies = W.bodies;
  let dead = 0;
  for (let n = 0; n < cs.length; n++) {
    const ch = cs[n]; if (ch.dead) { dead++; continue; }
    ch.age += dt; ch.vx *= drag; ch.vy *= drag;
    const d2 = ch.x * ch.x + ch.y * ch.y;
    if (d2 < mr2) {
      const d = Math.sqrt(d2) || 1;
      if (d < ST_R + 1.5) { ch.dead = true; dead++; collect(ch.k, ch.x, ch.y); continue; }
      const pull = 16 * dt, damp = 1 - 1.5 * dt; ch.vx = ch.vx * damp - ch.x / d * pull; ch.vy = ch.vy * damp - ch.y / d * pull;
    } else if (d2 > lim) { ch.dead = true; dead++; S.lost++; continue; }
    const ox = ch.x, oy = ch.y; ch.x += ch.vx * dt; ch.y += ch.vy * dt;
    for (let m = 0; m < bodies.length; m++) {
      const b = bodies[m], ex = ch.x - b.x, ey = ch.y - b.y; if (ex * ex + ey * ey > b.r * b.r) continue;
      if (cellAt(b, ch.x, ch.y)) {            // bounced off a rock
        const pvx = b.vx - b.va * ey, pvy = b.vy + b.va * ex;
        ch.x = ox + pvx * dt; ch.y = oy + pvy * dt; ch.vx = pvx - (ch.vx - pvx) * 0.35; ch.vy = pvy - (ch.vy - pvy) * 0.35;
        if (cellAt(b, ch.x, ch.y)) { const el = Math.hypot(ex, ey) || 1; ch.x += ex / el * 0.6; ch.y += ey / el * 0.6; }   // the rock turned onto it: squeeze out
        break;
      }
    }
  }
  if (dead > 40 || dead > cs.length / 3) { let k = 0; for (let n = 0; n < cs.length; n++) if (!cs[n].dead) cs[k++] = cs[n]; cs.length = k; }
}

// ---------------------------------------------------------------- pods
function newPod(c) {
  const a = rand(0, TAU);
  return { c, id: c.id, role: c.role, x: Math.cos(a) * (ST_R + 6), y: Math.sin(a) * (ST_R + 6), vx: 0, vy: 0, face: 1, dock: c.id * 2.4, st: 'idle', t: rand(0, 0.4), rt: 0,
    b: null, job: null, beam: 0, bx: 0, by: 0, work: 0, hold: [], ch: null, un: 0, la: 0, lr: 0, lt: 0, rel: 0, thr: 0 };
}
function makePods() {
  const have = {}; for (const p of W.pods) have[p.id] = p;
  W.pods = S.crew.map(c => have[c.id] || newPod(c));
}
// fly towards a point, going round rocks that are in the way. own: the rock this pod is working on, which it may hug.
function podFly(p, tx, ty, dt, own) {
  const sp = podSpeed(p.role); let dx = tx - p.x, dy = ty - p.y; const d = Math.hypot(dx, dy) || 1e-6; dx /= d; dy /= d;
  let wx = dx, wy = dy;
  for (const b of W.bodies) {
    const cx = b.x - p.x, cy = b.y - p.y, cd = Math.hypot(cx, cy) || 1e-6, R0 = b.r + 5;
    const ex = tx - b.x, ey = ty - b.y, tIn = ex * ex + ey * ey < R0 * R0;
    if (b === own) { const el = Math.hypot(ex, ey) || 1e-6; if ((-cx * ex - cy * ey) / (cd * el) > 0.72) continue; }   // already on the right side of its own rock
    else if (tIn) continue;                    // what it is after is tucked in beside this rock: go in
    const cross = cx * dy - cy * dx, sgn = cross > 0 ? 1 : -1;
    if (cd < R0) {                             // too close: slide round it, easing outwards
      const out = (R0 - cd) / R0 * 2;
      wx = -cy / cd * sgn - cx / cd * out; wy = cx / cd * sgn - cy / cd * out; break;
    }
    const proj = cx * dx + cy * dy; if (proj <= 0 || proj > d) continue;
    if (Math.abs(cross) < R0) { const k = (1 - Math.abs(cross) / R0) * 1.6; wx += -dy * sgn * k; wy += dx * sgn * k; }
  }
  const wl = Math.hypot(wx, wy) || 1, slow = Math.min(1, d / 8), k = Math.min(1, 5 * dt);
  let ovx = 0, ovy = 0; if (own && d < 30) { const rx = tx - own.x, ry = ty - own.y; ovx = own.vx - own.va * ry; ovy = own.vy + own.va * rx; }
  p.vx += (wx / wl * sp * slow + ovx - p.vx) * k; p.vy += (wy / wl * sp * slow + ovy - p.vy) * k;
  p.x += p.vx * dt; p.y += p.vy * dt;
  for (const b of W.bodies) {                  // never inside solid rock
    const cx = p.x - b.x, cy = p.y - b.y; if (cx * cx + cy * cy > b.r * b.r) continue;
    if (cellAt(b, p.x, p.y)) { const cd = Math.hypot(cx, cy) || 1; p.x += cx / cd * sp * dt * 1.5; p.y += cy / cd * sp * dt * 1.5; }
  }
  if (Math.abs(p.vx) > 1.5) p.face = p.vx > 0 ? 1 : -1;
}
function podIdle(p, dt) { const a = p.dock + W.t * 0.12; podFly(p, Math.cos(a) * (ST_R + 9), Math.sin(a) * (ST_R + 9), dt, null); }

// which rock should a cutter work on?
function pickRock(p) {
  let best = null, bs = -1e9;
  for (const b of W.bodies) {
    if (b.dead) continue;
    const d0 = Math.hypot(b.x, b.y); if (d0 > WORK_R) continue;
    let s = -Math.hypot(b.x - p.x, b.y - p.y) * 0.4 - d0 * 0.2 - b.cut * 40 * 150 / (b.n + 150);
    if (b.plans.length) s += 500;
    if (b.oreN > 0) s += 200 + Math.min(100, b.oreN * 0.2); else s -= 100;
    if (b.tug) s += 60;
    if (b === p.b) s += 30;
    if (s > bs) { bs = s; best = b; }
  }
  return best;
}
// what exactly to cut: a line into the rock. The first solid cell along it is the one that goes.
function findJob(p, b) {
  for (let n = b.plans.length - 1; n >= 0; n--) {       // a cut line the player drew comes first
    const pl = b.plans[n];
    g2w(b, pl.x1, pl.y1, _p); const d1 = (p.x - _p[0]) * (p.x - _p[0]) + (p.y - _p[1]) * (p.y - _p[1]);
    g2w(b, pl.x2, pl.y2, _p); const d2 = (p.x - _p[0]) * (p.x - _p[0]) + (p.y - _p[1]) * (p.y - _p[1]);
    // one cutter works in from each end; the rest carry on with the ore
    const free1 = !(pl.c1 && pl.c1 !== p.id && pl.t1 > W.t), free2 = !(pl.c2 && pl.c2 !== p.id && pl.t2 > W.t); if (!free1 && !free2) continue;
    const fw = free1 && (!free2 || d1 <= d2), ox = fw ? pl.x1 : pl.x2, oy = fw ? pl.y1 : pl.y2, ex = fw ? pl.x2 : pl.x1, ey = fw ? pl.y2 : pl.y1, len = Math.hypot(ex - ox, ey - oy) || 1;
    const dx = (ex - ox) / len, dy = (ey - oy) / len;
    if (rayGrid(b, ox, oy, dx, dy, len)) { if (fw) { pl.c1 = p.id; pl.t1 = W.t + 3.5; } else { pl.c2 = p.id; pl.t2 = W.t + 3.5; } return { ox, oy, dx, dy, len, plan: pl }; }
    b.plans.splice(n, 1);
  }
  let gx = 0, gy = 0, found = false;
  const ol = oreCells(b);
  if (ol.length) {                                       // otherwise the nearest ore, straight in from outside
    let bd = 1e9;
    for (let n = Math.min(24, ol.length); n > 0; n--) {
      const idx = ol[(Math.random() * ol.length) | 0]; if (b.cells[idx] < 2) continue;
      const i = idx % b.w, j = (idx / b.w) | 0; g2w(b, i + 0.5, j + 0.5, _p);
      const dd = (p.x - _p[0]) * (p.x - _p[0]) + (p.y - _p[1]) * (p.y - _p[1]); if (dd < bd) { bd = dd; gx = i + 0.5; gy = j + 0.5; found = true; }
    }
  }
  if (!found) { const sf = surface(b); if (!sf.length) return null; const idx = sf[(Math.random() * sf.length) | 0]; gx = idx % b.w + 0.5; gy = ((idx / b.w) | 0) + 0.5; }
  let ux = gx - b.cx, uy = gy - b.cy, ul = Math.hypot(ux, uy);
  if (ul < 0.5) { const a = rand(0, TAU); ux = Math.cos(a); uy = Math.sin(a); ul = 0; } else { ux /= ul; uy /= ul; }
  const R0 = b.r + 2;
  return { ox: b.cx + ux * R0, oy: b.cy + uy * R0, dx: -ux, dy: -uy, len: R0 - ul + 0.8, plan: null };
}
function cutterTick(p, dt) {
  p.beam = 0; p.t -= dt; p.rt -= dt;
  let b = p.b;
  if (b && (b.dead || b.n < 1 || b.x * b.x + b.y * b.y > WORK_R * WORK_R)) { b = p.b = null; p.job = null; }
  if (!b || p.rt <= 0) { p.rt = 5; const nb = pickRock(p); if (nb !== b) { b = p.b = nb; p.job = null; } }
  if (!b) { podIdle(p, dt); return; }
  b.cut++;
  if (!p.job || p.t <= 0) { p.t = 2.5; p.job = findJob(p, b); if (!p.job) { p.b = null; p.rt = 0.5; podIdle(p, dt); return; } }
  const j = p.job;
  if (!rayGrid(b, j.ox, j.oy, j.dx, j.dy, j.len)) { if (j.plan) { const n = b.plans.indexOf(j.plan); if (n >= 0) b.plans.splice(n, 1); } p.job = null; return; }
  const hi = _hit.i, hj = _hit.j, hv = _hit.v, hs = Math.min(_hit.s, rayFat(b, j.ox, j.oy, j.dx, j.dy, _hit.s)) - HOVER;
  g2w(b, j.ox + j.dx * hs, j.oy + j.dy * hs, _q); const tx = _q[0], ty = _q[1];
  podFly(p, tx, ty, dt, b);
  if ((tx - p.x) * (tx - p.x) + (ty - p.y) * (ty - p.y) < 20) {
    g2w(b, hi + 0.5, hj + 0.5, _p); const cx = _p[0], cy = _p[1];
    p.beam = 1; p.bx = cx; p.by = cy; p.face = cx > p.x ? 1 : -1;
    p.work += cutPower() * dt; const hard = MATS[hv].hard;
    if (p.work >= hard) { p.work -= hard; const kx = p.x - cx, ky = p.y - cy, kl = Math.hypot(kx, ky) || 1; removeCell(b, hi, hj, kx / kl * 1.3, ky / kl * 1.3); p.c.n++; }
  }
}

function nearestChunk(p) {
  let best = null, bd = 1e9; const mr = magnetR(), mr2 = mr * mr, lim = (WORK_R + 30) * (WORK_R + 30);
  for (const ch of W.chunks) {
    if (ch.dead || (ch.claim && ch.claim !== p.id && ch.claimT > W.t)) continue;
    const d0 = ch.x * ch.x + ch.y * ch.y; if (d0 < mr2 || d0 > lim) continue;
    const d = (ch.x - p.x) * (ch.x - p.x) + (ch.y - p.y) * (ch.y - p.y); if (d < bd) { bd = d; best = ch; }
  }
  if (best) { best.claim = p.id; best.claimT = W.t + 3; }
  return best;
}
function scoop(p, dt, cap) {
  const R = scoopR(), R2 = R * R;
  for (const ch of W.chunks) {
    if (ch.dead) continue;
    const dx = p.x - ch.x, dy = p.y - ch.y, d2 = dx * dx + dy * dy; if (d2 > R2) continue;
    if (p.hold.length >= cap) return;
    if (d2 < 6.5) { p.hold.push(ch.k); ch.dead = true; EV.push({ t: 'scoop', x: ch.x, y: ch.y, k: ch.k }); }
    else { const d = Math.sqrt(d2), damp = 1 - 3 * dt; ch.vx = ch.vx * damp + dx / d * 60 * dt + p.vx * 3 * dt; ch.vy = ch.vy * damp + dy / d * 60 * dt + p.vy * 3 * dt; }
  }
}
function haulerTick(p, dt) {
  const cap = basketSize();
  if (p.st === 'home' || p.st === 'unload') {
    const d = Math.hypot(p.x, p.y) || 1;
    podFly(p, p.x / d * (ST_R + 3), p.y / d * (ST_R + 3), dt, null);
    if (p.st === 'home') { if (p.hold.length < cap) scoop(p, dt, cap); if (d < ST_R + 7) { p.st = 'unload'; p.un = 0.2; } return; }
    if (S.bonk > 0) return;                    // the hopper is jammed
    p.un -= dt;
    while (p.un <= 0 && p.hold.length) { collect(p.hold.pop(), p.x, p.y); p.c.n++; p.un += 0.07; }
    if (!p.hold.length) { p.st = 'idle'; p.t = 0; }
    return;
  }
  if (p.hold.length >= cap) { p.st = 'home'; p.ch = null; return; }
  p.t -= dt;
  if (!p.ch || p.ch.dead || p.t <= 0) { p.t = 0.5; p.ch = nearestChunk(p); }
  if (!p.ch) { if (p.hold.length) p.st = 'home'; else podIdle(p, dt); return; }
  podFly(p, p.ch.x, p.ch.y, dt, null);
  scoop(p, dt, cap);
}

function pickTow(p) {
  let best = null, bs = 0;
  for (const b of W.bodies) {
    if (b.tug || b.dead || b.n < 60 || b.free > W.t || b.x * b.x + b.y * b.y > FIELD_R * FIELD_R) continue;
    if (!b.oreN && !b.plans.length) continue;
    const s = b.oreN + (b.plans.length ? 50 : 0) + 20 - Math.hypot(b.x - p.x, b.y - p.y) * 0.05;
    if (s > bs) { bs = s; best = b; }
  }
  return best;
}
function tugTick(p, dt, ang) {
  let b = p.b; p.thr = 0;
  if (b && (b.dead || b.n < TUG_MIN || b.tug !== p)) { if (b.tug === p) b.tug = null; b = p.b = null; p.st = 'idle'; }
  if (!b) {
    p.t -= dt;
    if (p.t <= 0) { p.t = 0.7; b = pickTow(p); if (b) { p.b = b; b.tug = p; p.st = 'go'; } }
    if (!b) { podIdle(p, dt); return; }
  }
  if (p.st === 'go') {                         // fly out and take hold of its near side
    const dx = p.x - b.x, dy = p.y - b.y, d = Math.hypot(dx, dy) || 1;
    podFly(p, b.x + dx / d * (b.r + 1), b.y + dy / d * (b.r + 1), dt, b);
    if (d < b.r + 5) { p.st = 'hold'; p.la = Math.atan2(dy, dx) - b.a; p.lt = 0; p.c.n++; EV.push({ t: 'latch', x: p.x, y: p.y }); }
    return;
  }
  // holding: ride on the rock, haul it to a parking spot and steady its spin
  p.lt -= dt;
  if (p.lt <= 0) { p.lt = 2; const ux = Math.cos(p.la), uy = Math.sin(p.la), R0 = b.r + 2; p.lr = rayGrid(b, b.cx + ux * R0, b.cy + uy * R0, -ux, -uy, R0) ? R0 - _hit.s + 3 : 3; }
  const a = p.la + b.a; p.x = b.x + Math.cos(a) * p.lr; p.y = b.y + Math.sin(a) * p.lr; p.vx = b.vx; p.vy = b.vy; p.face = Math.cos(a) > 0 ? -1 : 1;
  // bring it in to parking distance on the side it is already on, then walk it round the ring to its own spot: never across the station
  const pr = ST_R + 34 + b.r, ba = Math.atan2(b.y, b.x); let da = ang - ba; while (da > Math.PI) da -= TAU; while (da < -Math.PI) da += TAU;
  const ta = ba + clamp(da, -0.7, 0.7), px = Math.cos(ta) * pr, py = Math.sin(ta) * pr;
  let wx = (px - b.x) * 0.12, wy = (py - b.y) * 0.12; const wl = Math.hypot(wx, wy); if (wl > 3.5) { wx *= 3.5 / wl; wy *= 3.5 / wl; }
  const dvx = wx - b.vx, dvy = wy - b.vy, dl = Math.hypot(dvx, dvy), amax = tugPull() / b.mass * dt;
  if (dl > 1e-4) { const f = Math.min(dl, amax) / dl; b.vx += dvx * f; b.vy += dvy * f; p.thr = Math.min(1, dl * 2); }
  const tv = 0.03 * (b.va < 0 ? -1 : 1), lim = tugPull() * b.r / b.inertia * dt; b.va += clamp(tv - b.va, -lim, lim);
  // a spent rock is bowled off as soon as a better one is drifting by
  if (b.oreN === 0 && !b.plans.length) {
    p.rel += dt;
    if (p.rel > 4 && W.bodies.some(o => !o.tug && !o.dead && o.oreN > 10 && o.n >= 60 && o.x * o.x + o.y * o.y < FIELD_R * FIELD_R)) {
      const d = Math.hypot(b.x, b.y) || 1; b.vx += b.x / d * 2.2; b.vy += b.y / d * 2.2; b.tug = null; b.free = W.t + 90; p.b = null; p.st = 'idle'; p.rel = 0;
    }
  } else p.rel = 0;
}
function podTick(dt) {
  for (const b of W.bodies) b.cut = 0;
  let nt = 0, ti = 0; for (const p of W.pods) if (p.role === 'tug') nt++;
  for (const p of W.pods) {
    if (p.role === 'cutter') cutterTick(p, dt);
    else if (p.role === 'hauler') haulerTick(p, dt);
    else tugTick(p, dt, -Math.PI / 2 + (ti++) * TAU / nt);
  }
}

// ---------------------------------------------------------------- money and levels
// the Moon Market's price for one chunk; it wanders a quarter either side of the usual
function price(id) { const m = MAT[id]; return m.val * (1 + 0.25 * Math.sin(S.playTime / (140 + m.i * 37) + m.i * 1.7)); }
function priceTrend(id) { const m = MAT[id]; return Math.cos(S.playTime / (140 + m.i * 37) + m.i * 1.7); }
function bank(id, n) {
  S.got[id] = (S.got[id] || 0) + n; S.prog[id] = (S.prog[id] || 0) + n;
  if (S.auto[id]) { const c = price(id) * n; S.coins += c; S.earned += c; } else S.inv[id] = (S.inv[id] || 0) + n;
}
function collect(k, x, y) { const id = MATS[k].id; bank(id, 1); _rate[id] = (_rate[id] || 0) + 1; EV.push({ t: 'got', k, x, y }); }
function sell(id, n) {
  n = Math.min(n === undefined ? 1e9 : n, S.inv[id] || 0); if (n <= 0) return 0;
  const c = price(id) * n; S.inv[id] -= n; S.coins += c; S.earned += c; return c;
}
function sellAll() { let c = 0; for (let k = 1; k < NM; k++) c += sell(MATS[k].id); return c; }
function roleCount(role) { let n = 0; for (const c of S.crew) if (c.role === role) n++; return n; }
function hireCost(role) { const R = ROLES[role]; return nice(R.cost * Math.pow(R.grow, roleCount(role))); }
function addCrew(role) {
  const used = {}; for (const c of S.crew) used[c.name] = 1;
  const free = NAMES.filter(n => !used[n]), c = { id: S.cid++, name: free.length ? pick(free) : pick(NAMES) + ' ' + S.cid, head: pick(HEADS).id, role, n: 0 };
  S.crew.push(c); return c;
}
function hire(role) {
  const cost = hireCost(role);
  if (S.lvl < ROLES[role].lvl || S.crew.length >= crewCap() || S.coins < cost) return null;
  S.coins -= cost; const c = addCrew(role); makePods(); return c;
}
function upCost(id) { const u = UP[id]; return nice(u.cost * Math.pow(u.grow, upLvl(id))); }
function buyUp(id) {
  const u = UP[id], cost = upCost(id);
  if (S.lvl < u.lvl || upLvl(id) >= u.max || S.coins < cost) return false;
  S.coins -= cost; S.up[id] = upLvl(id) + 1; return true;
}
const levelNow = () => LEVELS[S.lvl - 1] || null;
function checkLevel() {
  const L = levelNow(); if (!L) return;
  for (const k in L.goals) if ((S.prog[k] || 0) < L.goals[k]) return;
  S.lvl++; S.prog = {}; S.coins += L.coins; S.earned += L.coins;
  EV.push({ t: 'level', lvl: S.lvl, coins: L.coins, name: L.name });
}
const lightNow = () => (!levelNow() && LIGHT[S.light]) || null;
function canLight() { const L = lightNow(); if (!L || S.coins < L.coins) return false; for (const k in L.need) if ((S.inv[k] || 0) < L.need[k]) return false; return true; }
function buildLight() {
  if (!canLight()) return false; const L = lightNow();
  S.coins -= L.coins; for (const k in L.need) S.inv[k] -= L.need[k];
  S.light++; if (S.light >= LIGHT.length) S.won = true;
  EV.push({ t: 'light', stage: S.light, name: L.name }); return true;
}
// a share of the usual haul for the time the game was closed: half pace, two hours at most
let _rate = {}, _rateT = 0;
function awayGains(sec) {
  sec = Math.min(sec, 7200); const out = {}; let any = false;
  for (const id in S.rate) { const n = Math.floor(S.rate[id] * sec * 0.5); if (n > 0 && MAT[id]) { out[id] = n; bank(id, n); any = true; } }
  return any ? out : null;
}

// ---------------------------------------------------------------- one tick
function update(dt) {
  W.t += dt; S.playTime += dt;
  if (S.bonk > 0) S.bonk -= dt;
  const bodies = W.bodies;
  // a new rock drifts in whenever fewer than two worth having are loose
  let loose = 0; for (const b of bodies) if (!b.tug && b.oreN > 0 && b.n >= 60) loose++;
  if (loose < 2 && bodies.length < BODY_MAX - 4) { S.spawnT -= dt; if (S.spawnT <= 0) { S.spawnT = spawnEvery(); spawnRock(false); } }
  pokeTick(dt);
  let anyDead = false;
  for (let n = 0; n < bodies.length; n++) {
    const b = bodies[n];
    b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.va * dt; b.co = Math.cos(b.a); b.si = Math.sin(b.a);
    if (b.propT > 0) b.propT -= dt; if (b.splitT > 0) b.splitT -= dt;
    if (b.needSplit && b.splitT <= 0) { splitBody(b); b.splitT = 0.15; }
    if (b.needProps && b.propT <= 0) { bodyProps(b); b.propT = 0.3; }
    if (b.oreN === 0 && b.n < RUBBLE && !b.tug && !b.plans.length) b.rub += dt; else b.rub = 0;
    if (b.n < FRAG_MIN || b.rub > 14) { crumbleAll(b); b.dead = true; anyDead = true; if (b.rub > 14) EV.push({ t: 'rubble', x: b.x, y: b.y }); continue; }
    const d2 = b.x * b.x + b.y * b.y;
    if (!b.tug && b.oreN === 0) { const d = Math.sqrt(d2) || 1; b.vx += b.x / d * 0.03 * dt; b.vy += b.y / d * 0.03 * dt; }   // spent rock eases away on the belt's breeze
    const lim = FIELD_R + b.r + 40;
    if (d2 > lim * lim && b.x * b.vx + b.y * b.vy > 0) { b.dead = true; anyDead = true; if (b.oreN > 20) EV.push({ t: 'gone', n: b.oreN }); }
  }
  for (let n = 0; n < bodies.length; n++) {
    const a = bodies[n]; if (a.dead) continue;
    for (let m = n + 1; m < bodies.length; m++) if (!bodies[m].dead) collide(a, bodies[m]);
    hitStation(a);
  }
  if (anyDead) { let k = 0; for (let n = 0; n < bodies.length; n++) { const b = bodies[n]; if (!b.dead) bodies[k++] = b; else if (b.tug) b.tug = null; } bodies.length = k; }
  chunkTick(dt);
  podTick(dt);
  _rateT += dt;
  if (_rateT >= 10) { for (const m of MATS) if (m) S.rate[m.id] = (S.rate[m.id] || 0) * 0.8 + ((_rate[m.id] || 0) / _rateT) * 0.2; _rate = {}; _rateT = 0; }
  checkLevel();
}

// ---------------------------------------------------------------- new game, saving
function newGame(slot, demo) {
  _bid = 1; _rate = {}; _rateT = 0; AWAY = null;
  S = { v: 1, slot, coins: 15, earned: 0, lvl: 1, prog: {}, inv: {}, got: {}, auto: {}, crew: [], up: {}, light: 0, won: false, playTime: 0, seen: {}, rate: {},
    spawnT: 25, bonk: 0, bonks: 0, cid: 1, poked: 0, lost: 0, splits: 0, seenAt: Date.now() };
  W.bodies.length = 0; W.chunks.length = 0; W.pods.length = 0; W.t = 0; EV.length = 0; POKE.on = false; POKE.w = 0;
  addCrew('cutter'); addCrew('hauler');
  if (demo) {                                  // behind the title: a busier outfit, a few levels in
    S.lvl = 6; S.up.bunk = 3; S.up.magnet = 1; S.spawnT = 4;
    addCrew('cutter'); addCrew('cutter'); addCrew('hauler'); addCrew('tug'); addCrew('tug');
    spawnRock(true, -0.6); spawnRock(true, 2.4);
  } else spawnRock(true, -Math.PI / 2 + rand(-0.5, 0.5));
  makePods();
}
function b64(u8) { let s = ''; for (let i = 0; i < u8.length; i += 8192) s += String.fromCharCode.apply(null, u8.subarray(i, i + 8192)); return btoa(s); }
function unb64(str) { const s = atob(str), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; }
const r2 = v => Math.round(v * 100) / 100;
function saveGame() {
  if (!S || S.slot < 0) return false;
  S.seenAt = Date.now();
  const o = { S, bodies: W.bodies.filter(b => !b.dead && b.n > 0).map(b => ({ w: b.w, h: b.h, c: b64(b.cells), x: r2(b.x), y: r2(b.y), a: r2(b.a), vx: b.vx, vy: b.vy, va: b.va, cx: b.cx, cy: b.cy, plans: b.plans.map(q => ({ x1: q.x1, y1: q.y1, x2: q.x2, y2: q.y2 })) })),
    chunks: W.chunks.filter(c => !c.dead).slice(-500).map(c => [r2(c.x), r2(c.y), r2(c.vx), r2(c.vy), c.k]) };
  try { localStorage.setItem(SAVE_KEY(S.slot), JSON.stringify(o)); return true; } catch (e) { return false; }
}
function readSlot(slot) { try { const raw = localStorage.getItem(SAVE_KEY(slot)); return raw ? JSON.parse(raw) : null; } catch (e) { return null; } }
function peekSlot(slot) { const o = readSlot(slot); return o && o.S ? { lvl: o.S.lvl, coins: o.S.coins, crew: o.S.crew.length, time: o.S.playTime, won: o.S.won } : null; }
function loadGame(slot) {
  const o = readSlot(slot); if (!o || !o.S) return false;
  newGame(slot); const fresh = S;
  S = Object.assign(fresh, o.S); S.slot = slot;
  W.bodies.length = 0; W.chunks.length = 0; W.pods.length = 0;
  for (const s of o.bodies || []) {
    const b = newBody(s.w, s.h, unb64(s.c)); if (b.cells.length !== s.w * s.h) continue;
    b.cx = s.cx; b.cy = s.cy; b.x = s.x; b.y = s.y; b.a = s.a; b.vx = s.vx; b.vy = s.vy; b.va = s.va; b.co = Math.cos(b.a); b.si = Math.sin(b.a); b.plans = s.plans || [];
    bodyProps(b); if (b.n >= FRAG_MIN) W.bodies.push(b);
  }
  for (const c of o.chunks || []) if (MATS[c[4]]) spawnChunk(c[0], c[1], c[2], c[3], c[4]);
  makePods();
  const gone = (Date.now() - (S.seenAt || Date.now())) / 1000;
  AWAY = gone > 90 ? { sec: gone, got: awayGains(gone) } : null;
  return true;
}
function deleteSlot(slot) { try { localStorage.removeItem(SAVE_KEY(slot)); } catch (e) { } }
