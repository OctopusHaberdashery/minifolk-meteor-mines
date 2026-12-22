// Minifolk Meteor Mines — the belt itself: rocks made of cells, how they break, drift and bump,
// the loose chunks, the pods and what they earn. Nothing in this file touches the page, so it also runs headless.
'use strict';

let S = null;                                  // everything that is saved
const W = { bodies: [], chunks: [], pods: [], falls: [], t: 0 };   // falls: meteors on their way down to the Moon
// S.stage is 'moon' or 'belt'. The same crew, tools and rocks work in both; what differs is that on the Moon a rock
// lies where it is put, new ones fall out of the sky, and everything is south of the horizon.
const onMoon = () => !!S && S.stage === 'moon';
const fieldR = () => onMoon() ? MOON_R : FIELD_R;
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
const CHUNK_MAX = 1400, BODY_MAX = 72, HOVER = 7, CRUMBLE_V = 1.1, SPLIT_PUSH = 0.22;
const MAX_HITCH = 5;         // the most Tugs that can pull one rock
const TOW_K = 6;             // tow speed is this times pull over weight: a big rock crawls behind one Tug
const DEEP_MAX = 28;         // rocks turning in the deep belt at most

// ---------------------------------------------------------------- what the workshop changes
const upLvl = id => S.up[id] || 0;
const cutPower = () => 2.2 * Math.pow(1.18, upLvl('lens'));
const pokePower = () => 3.2 * Math.pow(1.2, upLvl('poker'));
const POD_SPEED = { cutter: 20, hauler: 26, tug: 22, scout: 34, borer: 16, popper: 24 };
const podSpeed = role => POD_SPEED[role] * Math.pow(1.1, upLvl('thrust'));
const basketSize = () => 8 + 3 * upLvl('basket');
const scoopR = () => 9 * (1 + 0.2 * upLvl('scoop'));
const magnetR = () => ST_R + 8 + 9 * upLvl('magnet');
const crewCap = () => 3 + 2 * upLvl('bunk');
const spawnEvery = () => 50 * Math.pow(0.9, upLvl('radio'));
const tugPull = () => 260 * Math.pow(1.3, upLvl('winch'));
const towSpeed = (b, tugs) => clamp(TOW_K * tugs * tugPull() / b.mass, 0.3, 4.5);
const berths = () => onMoon() ? 3 : 3 + upLvl('mast');
const MOON_BERTHS = [Math.PI / 2, Math.PI / 12, Math.PI * 11 / 12];         // the stands by the pad: south, east, west
const berthAng = k => onMoon() ? MOON_BERTHS[k % 3] : -Math.PI / 2 + k * TAU / berths();
const autoReach = () => WORK_R + 70 + 85 * upLvl('radio');       // how far an idle Tug goes for a rock nobody asked for
const popReload = () => 45 * Math.pow(0.85, upLvl('pip'));
const popRays = () => 3 + (upLvl('pip') >> 1);
const deepWanted = () => onMoon() ? Math.round(8 + S.lvl * 2) : Math.min(DEEP_MAX, Math.round(12 + S.lvl * 1.5));
// ---------------------------------------------------------------- what a Minifolk's rank changes
// c.n is the work one Minifolk has done; c.rk is the rank that has earned (0 is a Greenhorn). The rank is kept on the
// crew member, so reaching a new one can be noticed and announced.
const rankOf = c => { const t = ROLES[c.role].ranks; let r = 0; while (r < t.length && c.n >= t[r]) r++; return r; };
const rankBoost = c => ROLES[c.role].step * (c.rk || 0);         // per cent, or for a Hauler so many chunks
const rankMul = c => 1 + rankBoost(c) / 100;
const basketOf = c => basketSize() + (c.role === 'hauler' ? rankBoost(c) : 0);
const perkWords = (role, rk) => rk > 0 ? ROLES[role].perk.replace('{n}', ROLES[role].step * rk) + '.' : '';
const nextRankAt = c => ROLES[c.role].ranks[c.rk || 0] || 0;     // the count that earns the next rank; 0 at the top

// How fast a tool gets through one cell, in cells a second. Hard Husk shrugs off ordinary laser upgrades: only
// Piercing Prisms and a Borer's drill make a real dent in it.
function cutRate(tool, v) {
  if (v === HUSK) return tool === 'borer' ? 2 * Math.pow(1.25, upLvl('drill')) : (tool === 'poke' ? 0.2 : 0.14) * Math.pow(1.45, upLvl('pierce'));
  return (tool === 'poke' ? pokePower() : tool === 'borer' ? 1.6 : cutPower()) / MATS[v].hard;
}

// ---------------------------------------------------------------- rocks
function newBody(w, h, cells) {
  return { id: _bid++, w, h, cells, x: 0, y: 0, a: 0, vx: 0, vy: 0, va: 0, co: 1, si: 0, cx: undefined, cy: 0, n: 0, mass: 1, inertia: 1, r: 1,
    ore: new Int32Array(NM), oreN: 0, surf: null, surfDirty: true, oreList: null, oreDirty: true, oreT: 0, pix: true, plans: [], cut: 0, cutP: 0,
    needSplit: false, needProps: false, splitT: 0, propT: 0, dead: false, free: 0, rub: 0, cv: null,
    // tugs: the Tugs hitched or on their way. held: how many are pulling, and pull: how hard between them (a seasoned
    // Tug counts for more than one). want: how many the player asked for.
    // moored: tied up at a berth by the station. deep: turning with the deep belt. seen: somebody has had a proper look inside.
    name: '', tugs: [], held: 0, pull: 0, want: 0, moored: false, berth: -1, rel: 0, deep: false, orbit: 0, seen: true, scan: 0, scout: 0, scoutT: 0,
    pop: false, popped: 0, popper: 0, popT: 0, fuse: 0, roll: 0, rx: 0, ry: 0 };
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
  b.n = n; b.oreN = n - ore[1] - ore[HUSK]; b.needProps = false;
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
  for (let idx = 0, N = c.length; idx < N; idx++) if (isOre(c[idx])) out.push(idx);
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

// o.rich: how thick the veins run (1 is usual). o.husk: how many cells of Hard Husk wrap it (0 for none).
function genRock(r, lvl, o) {
  const rich = o && o.rich || 1, husk = o && o.husk || 0;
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
  const ores = []; for (let k = 2; k < NM; k++) if (k !== HUSK && MATS[k].lvl <= lvl) ores.push(k);
  const wts = ores.map((k, n) => { const age = ores.length - 1 - n; return age === 0 ? 5 : age === 1 ? 4 : age === 2 ? 2 : 1; });
  const tot = wts.reduce((a, v) => a + v, 0);
  for (let nv = Math.max(2, Math.round(r * r / 85 * rand(0.8, 1.25) * rich)); nv > 0 && ores.length; nv--) {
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
  // the husk: every cell that touches open space turns to husk, then every cell that touches those, and so on inwards
  const rim = [];
  for (let t = 0; t < husk; t++) {
    rim.length = 0;
    for (let j = 0, idx = 0; j < h; j++) for (let i = 0; i < w; i++, idx++) {
      if (!c[idx] || c[idx] === HUSK) continue;
      const l = i > 0 ? c[idx - 1] : 0, rt = i < w - 1 ? c[idx + 1] : 0, u = j > 0 ? c[idx - w] : 0, dn = j < h - 1 ? c[idx + w] : 0;
      if (!l || !rt || !u || !dn || l === HUSK || rt === HUSK || u === HUSK || dn === HUSK) rim.push(idx);
    }
    for (const idx of rim) c[idx] = HUSK;
  }
  bodyProps(b);
  return b;
}
function addRock(b) {
  const used = {}; for (const o of W.bodies) used[o.name] = 1;
  const free = ROCK_NAMES.filter(n => !used[n]); b.name = free.length ? pick(free) : pick(ROCK_NAMES);
  b.a = rand(0, TAU); b.co = Math.cos(b.a); b.si = Math.sin(b.a);
  W.bodies.push(b); return b;
}
// near: tied up at a berth beside the station (the very first rock). Otherwise a drifter: a small rock that wanders
// in from just outside the yard on a path that passes the station by.
// ---- the Moon: a clear place for a rock between d0 and d1 from the pad, south of the horizon and off the stands
function moonSpot(b, d0, d1) {
  for (let tries = 0; tries < 40; tries++) {
    const an = rand(-0.3, Math.PI + 0.3), d = lerp(d0, d1, Math.random()), x = Math.cos(an) * d, y = Math.sin(an) * d;
    if (y - b.r < MOON_N) continue;
    if (d < 150 && MOON_BERTHS.some(q => Math.abs(an - q) < 0.4)) continue;
    if (W.bodies.some(o => Math.hypot(o.x - x, o.y - y) < o.r + b.r + 12) || W.falls.some(f => Math.hypot(f.b.x - x, f.b.y - y) < f.b.r + b.r + 12)) continue;
    b.x = x; b.y = y; return true;
  }
  return false;
}
// a meteor on its way down: it is a rock like any other once it has landed
function fallRock(b) { W.falls.push({ b, t: 1.6 }); EV.push({ t: 'fall', x: b.x, y: b.y, r: b.r }); return b; }
function spawnRock(near, berth) {
  const b = genRock(clamp(12 + S.lvl * 0.9 + rand(-1, 3), 12, 24), S.lvl);
  if (near) { const an = berthAng(berth || 0), d = ST_R + 34 + b.r; b.x = Math.cos(an) * d; b.y = Math.sin(an) * d; b.va = onMoon() ? 0 : rand(0.02, 0.05) * (Math.random() < 0.5 ? -1 : 1); b.moored = true; b.berth = berth || 0; }
  else if (onMoon()) return moonSpot(b, 95, WORK_R - 25) ? fallRock(b) : null;       // a small meteor comes down in the yard
  else {
    const an = rand(0, TAU), d = WORK_R + 80 + b.r; b.x = Math.cos(an) * d; b.y = Math.sin(an) * d;
    const side = Math.random() < 0.5 ? -1 : 1, off = rand(ST_R + b.r + 25, ST_R + b.r + 110), ax = -Math.sin(an) * off * side, ay = Math.cos(an) * off * side;
    const dx = ax - b.x, dy = ay - b.y, dl = Math.hypot(dx, dy) || 1, sp = rand(1.1, 1.7);
    b.vx = dx / dl * sp; b.vy = dy / dl * sp; b.va = rand(-0.07, 0.07);
  }
  return addRock(b);
}
// A rock for the deep belt. The farther out its orbit, the bigger and richer it is, and (from the level husks turn up)
// the likelier it is to be wrapped in Hard Husk. edge: it starts beyond the rim and settles in to its orbit.
function spawnDeep(edge) {
  if (onMoon()) {                              // out on the plain: the farther from the pad, the bigger and richer
    const t = Math.pow(Math.random(), 0.8), b = genRock(clamp(13 + t * 12 + S.lvl * (0.8 + 2.4 * t) + rand(-2, 4), 12, 40), S.lvl, { rich: 1 + t * 0.7 });
    const d = lerp(FAR_IN + b.r, MOON_R - 30 - b.r, t);
    if (!moonSpot(b, d - 30, d + 30)) return null;
    b.deep = true; b.seen = false;
    if (edge) return fallRock(b);
    addRock(b); return b;
  }
  const lvl = S.lvl, far = FIELD_R - 60, orbit = lerp(DEEP_IN, far, Math.pow(Math.random(), 0.8)), t = (orbit - DEEP_IN) / (far - DEEP_IN);
  const r = clamp(13 + t * 12 + lvl * (0.8 + 2.4 * t) + rand(-2, 4), 12, 58);
  const husked = lvl >= HUSK_LVL && Math.random() < clamp(0.1 + t * 0.55 + (lvl - HUSK_LVL) * 0.05, 0, 0.85);
  const b = genRock(r, lvl, { rich: 1 + t * 0.7 + (husked ? 0.6 : 0), husk: husked ? clamp(Math.round(1.5 + t * 2 + (lvl - HUSK_LVL) * 0.25 + rand(-0.5, 0.5)), 2, 5) : 0 });
  b.deep = true; b.orbit = orbit; b.seen = false; b.va = rand(-0.03, 0.03);
  for (let tries = 0; tries < 14; tries++) {
    const an = rand(0, TAU), d = edge ? FIELD_R + 40 + b.r : orbit; b.x = Math.cos(an) * d; b.y = Math.sin(an) * d;
    if (!W.bodies.some(o => Math.hypot(o.x - b.x, o.y - b.y) < o.r + b.r + 14)) break;
  }
  const d = Math.hypot(b.x, b.y) || 1; b.vx = -b.y / d * 0.3 - (edge ? b.x / d * 0.6 : 0); b.vy = b.x / d * 0.3 - (edge ? b.y / d * 0.6 : 0);
  return addRock(b);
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
  W.chunks.push({ x, y, vx, vy, k, age: 0, far: 0, skipT: 0, pullT: 0, dead: false });
}
// cut one cell out of a rock. kx,ky: which way the chunk is kicked
function removeCell(b, i, j, kx, ky) {
  const idx = j * b.w + i, v = b.cells[idx]; if (!v) return 0;
  b.cells[idx] = 0; b.n--; b.ore[v]--; if (isOre(v)) b.oreN--; else if (v === HUSK) S.huskN++;
  b.pix = true; b.surfDirty = true; b.oreDirty = true; b.needProps = true;
  g2w(b, i + 0.5, j + 0.5, _p); const wx = _p[0], wy = _p[1], rx = wx - b.x, ry = wy - b.y, pvx = b.vx - b.va * ry, pvy = b.vy + b.va * rx;
  if (isOre(v) || (v === 1 && Math.random() < PEBBLE_P)) spawnChunk(wx, wy, pvx + kx + rand(-0.5, 0.5), pvy + ky + rand(-0.5, 0.5), v);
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
        if (isOre(v) || (v === 1 && Math.random() < PEBBLE_P)) spawnChunk(_p[0], _p[1], b.vx - b.va * ry + rand(-0.4, 0.4), b.vy + b.va * rx + rand(-0.4, 0.4), v);
        EV.push({ t: 'cell', x: _p[0], y: _p[1], k: v });
      }
      continue;
    }
    const nw = cp.i1 - cp.i0 + 1, nh = cp.j1 - cp.j0 + 1, nc = new Uint8Array(nw * nh);
    for (let j = cp.j0; j <= cp.j1; j++) for (let i = cp.i0; i <= cp.i1; i++) if (_lab[j * w + i] === cp.id) { nc[(j - cp.j0) * nw + (i - cp.i0)] = c[j * w + i]; c[j * w + i] = 0; }
    const nb = newBody(nw, nh, nc); bodyProps(nb);
    g2w(b, cp.i0 + nb.cx, cp.j0 + nb.cy, _p); nb.x = _p[0]; nb.y = _p[1]; nb.a = b.a; nb.co = b.co; nb.si = b.si;
    const rx = nb.x - b.x, ry = nb.y - b.y, d = Math.hypot(rx, ry) || 1;
    const sp = onMoon() ? 3 : SPLIT_PUSH;      // on the ground the pieces are shoved apart, or they would lie touching
    nb.vx = b.vx - b.va * ry + rx / d * sp; nb.vy = b.vy + b.va * rx + ry / d * sp; nb.va = b.va + rand(-0.02, 0.02);
    for (const pl of b.plans) nb.plans.push({ x1: pl.x1 - cp.i0, y1: pl.y1 - cp.j0, x2: pl.x2 - cp.i0, y2: pl.y2 - cp.j0 });
    nb.seen = b.seen; nb.popped = b.popped;
    addRock(nb); nb.a = b.a; nb.co = b.co; nb.si = b.si; S.splits++; if (cp.n > S.best.piece) S.best.piece = cp.n;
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
    if (-vn > 0.6 && b.n >= 60 && S.bonk <= 0) { S.bonk = 8; S.bonks++; S.bonkAt = S.playTime; EV.push({ t: 'bonk', x: px, y: py }); }
    if (-vn > CRUMBLE_V) crumbleAt(b, px, py, Math.min(3, 1 - vn));
  }
  const push = Math.min(0.6, ST_R - nl + 0.1); if (push > 0) { b.x += nx * push; b.y += ny * push; }
}

// ---------------------------------------------------------------- the player's laser
function pokeTick(dt) {
  POKE.hit = false; if (!POKE.on) return;
  const d = Math.hypot(POKE.x, POKE.y); if (d < ST_R + 2) { POKE.hx = POKE.x; POKE.hy = POKE.y; return; }
  const ux = POKE.x / d, uy = POKE.y / d;
  POKE.w += dt;
  const reach = Math.min(d + 2, POKE_R), ex0 = ux * Math.min(d, POKE_R), ey0 = uy * Math.min(d, POKE_R);
  for (let guard = 0; guard < 4; guard++) {
    let hb = null, hi = 0, hj = 0, hs = 0;
    for (let s = ST_R; s <= reach && !hb; s += 0.7) {
      const wx = ux * s, wy = uy * s;
      for (const b of W.bodies) {
        const ex = wx - b.x, ey = wy - b.y; if (ex * ex + ey * ey > b.r * b.r) continue;
        w2g(b, wx, wy, _p); const i = Math.floor(_p[0]), j = Math.floor(_p[1]);
        if (i >= 0 && j >= 0 && i < b.w && j < b.h && b.cells[j * b.w + i]) { hb = b; hi = i; hj = j; hs = s; break; }
      }
    }
    if (!hb) { POKE.hx = ex0; POKE.hy = ey0; POKE.w = Math.min(POKE.w, 0.3); return; }
    POKE.hit = true; POKE.hx = ux * hs; POKE.hy = uy * hs;
    const v = hb.cells[hj * hb.w + hi], need = 1 / cutRate('poke', v); POKE.husk = v === HUSK; if (POKE.w < need) return;
    const kick = onMoon() ? 9 : 2.6;             // on the ground a chunk needs a good flick to skitter home
    POKE.w -= need; removeCell(hb, hi, hj, -ux * kick, -uy * kick); S.poked++;
  }
}

// ---------------------------------------------------------------- loose chunks
function chunkTick(dt) {
  const moon = onMoon(), cs = W.chunks, mr = magnetR(), mr2 = mr * mr, drag = 1 - (moon ? 0.22 : 0.04) * dt, lim = (fieldR() + 50) * (fieldR() + 50), far2 = (WORK_R + 40) * (WORK_R + 40), bodies = W.bodies;
  let dead = 0;
  for (let n = 0; n < cs.length; n++) {
    const ch = cs[n]; if (ch.dead) { dead++; continue; }
    ch.age += dt; ch.vx *= drag; ch.vy *= drag;
    // a chunk a Hauler was drawing in, and then left (basket full, or called away), settles instead of sailing off
    if (ch.pullT && ch.pullT < W.t) { if (W.t - ch.pullT < 1.5) { const brake = 1 - 4 * dt; ch.vx *= brake; ch.vy *= brake; } else ch.pullT = 0; }
    const d2 = ch.x * ch.x + ch.y * ch.y;
    if (d2 < mr2) {
      const d = Math.sqrt(d2) || 1;
      if (d < ST_R + 1.5) { ch.dead = true; dead++; collect(ch.k, ch.x, ch.y); continue; }
      const pull = 16 * dt, damp = 1 - 1.5 * dt; ch.vx = ch.vx * damp - ch.x / d * pull; ch.vy = ch.vy * damp - ch.y / d * pull;
    } else if (d2 > lim) { ch.dead = true; dead++; S.lost++; continue; }
    else if (d2 > far2) { ch.far += dt; if (ch.far > 150) { ch.dead = true; dead++; S.lost++; continue; } }   // nobody comes this far out for one chunk
    const ox = ch.x, oy = ch.y; ch.x += ch.vx * dt; ch.y += ch.vy * dt;
    if (moon && ch.y < HORIZON + 6 && ch.vy < 0) ch.vy *= -0.5;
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
    b: null, job: null, beam: 0, bx: 0, by: 0, work: 0, hold: [], ch: null, un: 0, la: 0, lr: 0, lt: 0, thr: 0, slot: 0, auto: false, cd: 0, fuse: 0,
    side: 0, sideT: 0, hk: 0, pd: 1e9, pt: 0, pl: 0, ax: 0, ay: 0, fall: false };
}
function makePods() {
  const have = {}; for (const p of W.pods) have[p.id] = p;
  W.pods = S.crew.map(c => have[c.id] || newPod(c));
}
// Feeling the way: when the straight line ahead runs into solid rock, turn until it does not, and keep turning the same
// way for a while so the pod works its way round instead of dithering. Leaves the heading to take in _p.
const _nearB = [];
function wayClear(p, ux, uy, look) {
  for (let s = 2.5; s <= look; s += 2.5) {
    const x = p.x + ux * s, y = p.y + uy * s;
    for (const b of _nearB) { const ex = x - b.x, ey = y - b.y; if (ex * ex + ey * ey < b.r * b.r && cellAt(b, x, y)) return false; }
  }
  return true;
}
function feelWay(p, ux, uy, d, dt) {
  _nearB.length = 0;
  for (const b of W.bodies) { const ex = p.x - b.x, ey = p.y - b.y, R0 = b.r + 13; if (ex * ex + ey * ey < R0 * R0) _nearB.push(b); }
  const look = Math.min(d, 10);
  if (!_nearB.length || wayClear(p, ux, uy, look)) { if (p.sideT > 0) p.sideT -= dt; else p.side = 0; return false; }
  const first = p.side || (ux * p.y - uy * p.x > 0 ? 1 : -1);          // by default, round the side away from the station
  for (let m = 0; m < 2; m++) for (let k = 1; k <= 5; k++) {
    const sg = m ? -first : first, a = sg * k * 0.45, c = Math.cos(a), sn = Math.sin(a), vx = ux * c - uy * sn, vy = ux * sn + uy * c;
    if (wayClear(p, vx, vy, Math.max(look, 5))) { p.side = sg; p.sideT = 1.2; _p[0] = vx; _p[1] = vy; return true; }
  }
  return false;
}
// fly towards a point, going round rocks that are in the way. own: the rock this pod is working on, which it may hug.
// feel: also feel the way past solid rock close by (Haulers, who go in among the rocks after chunks).
function podFly(p, tx, ty, dt, own, feel) {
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
  let wl = Math.hypot(wx, wy) || 1;
  if (feel && feelWay(p, wx / wl, wy / wl, d, dt)) { wx = _p[0]; wy = _p[1]; wl = 1; }
  const slow = Math.min(1, d / 8), k = Math.min(1, 5 * dt);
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
    if (p.role === 'borer') s += b.ore[HUSK] > 0 ? 400 : -150;
    if (b.moored || b.held) s += 60;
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
  const husked = b.ore[HUSK] > 0;
  if (husked && p.role === 'borer') {                    // a Borer goes for the husk itself: whatever bit of it is nearest, so it peels
    const sf = surface(b); let bd = 1e9;                 // the rock from wherever it first bit in, like an orange
    for (let n = Math.min(60, sf.length); n > 0; n--) {
      const idx = sf[(Math.random() * sf.length) | 0]; if (b.cells[idx] !== HUSK) continue;
      const i = idx % b.w, j = (idx / b.w) | 0; g2w(b, i + 0.5, j + 0.5, _p);
      const dd = (p.x - _p[0]) * (p.x - _p[0]) + (p.y - _p[1]) * (p.y - _p[1]); if (dd < bd) { bd = dd; gx = i + 0.5; gy = j + 0.5; found = true; }
    }
  }
  const ol = found ? [] : oreCells(b);
  if (ol.length) {                                       // otherwise the nearest ore, straight in from outside
    let bd = 1e9;
    for (let n = Math.min(24, ol.length); n > 0; n--) {
      const idx = ol[(Math.random() * ol.length) | 0]; if (!isOre(b.cells[idx])) continue;
      const i = idx % b.w, j = (idx / b.w) | 0; g2w(b, i + 0.5, j + 0.5, _p);
      let dd = (p.x - _p[0]) * (p.x - _p[0]) + (p.y - _p[1]) * (p.y - _p[1]);
      if (husked) {                                      // ore with husk still in the way comes last
        const ex = i + 0.5 - b.cx, ey = j + 0.5 - b.cy, el = Math.hypot(ex, ey), R1 = b.r + 2;
        if (el > 0.5 && rayGrid(b, b.cx + ex / el * R1, b.cy + ey / el * R1, -ex / el, -ey / el, R1) && _hit.v === HUSK) dd += 1e7;
      }
      if (dd < bd) { bd = dd; gx = i + 0.5; gy = j + 0.5; found = true; }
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
    p.work = Math.min(2, p.work + cutRate(p.role, hv) * rankMul(p.c) * dt); p.husk = hv === HUSK;
    if (p.work >= 1) {
      p.work -= 1; const kx = p.x - cx, ky = p.y - cy, kl = Math.hypot(kx, ky) || 1; removeCell(b, hi, hj, kx / kl * 1.3, ky / kl * 1.3); if (p.role !== 'borer' || hv === HUSK) p.c.n++;
      if (p.role === 'borer' && hv === HUSK) {            // a drill bit is wide: it takes the husk all round where it bites
        for (let j = Math.max(0, hj - 2); j <= Math.min(b.h - 1, hj + 2); j++) for (let i = Math.max(0, hi - 2); i <= Math.min(b.w - 1, hi + 2); i++)
          if (b.cells[j * b.w + i] === HUSK && (i - hi) * (i - hi) + (j - hj) * (j - hj) <= 3) { removeCell(b, i, j, kx / kl, ky / kl); p.c.n++; }
        p.t = Math.min(p.t, 0.4);                         // and move straight on to the next bit
      }
    }
    if (p.role === 'borer' && hv !== HUSK && b.ore[HUSK] > 0) p.t = Math.min(p.t, 0.3);   // through: leave the ore to the Cutters
  }
}

// ---- haulers
// A Hauler does not chase the nearest single chunk. Loose chunks are sorted into squares of the yard ("heaps"), and a
// Hauler heads for the heap that will fill most of its basket for the least flying, leaving alone what other Haulers are
// already going for. It gives up on a chunk it cannot get any nearer to, and marks it so nobody else wastes a trip.
const HEAP = 14;
const _heaps = new Map(); let _heapT = 0;
const heapKey = (x, y) => ((Math.floor(x / HEAP) + 512) << 10) | (Math.floor(y / HEAP) + 512);
function buildHeaps() {
  _heaps.clear(); let any = false; for (const p of W.pods) if (p.role === 'hauler') { any = true; break; }
  if (!any) return;
  const mr = magnetR() + 2, mr2 = mr * mr, lim = (WORK_R + 30) * (WORK_R + 30);
  for (const ch of W.chunks) {
    if (ch.dead || ch.skipT > W.t) continue;
    const d0 = ch.x * ch.x + ch.y * ch.y; if (d0 < mr2 || d0 > lim) continue;         // the hopper will draw it in, or it is too far out
    const key = heapKey(ch.x, ch.y); let h = _heaps.get(key);
    if (!h) { h = { key, n: 0, x: 0, y: 0, by: new Uint16Array(NM), claim: 0 }; _heaps.set(key, h); }
    h.n++; h.x += ch.x; h.y += ch.y; h.by[ch.k]++;
  }
  for (const h of _heaps.values()) { h.x /= h.n; h.y /= h.n; }
  for (const p of W.pods) if (p.role === 'hauler' && p.hk && p.st === 'idle') { const h = _heaps.get(p.hk); if (h) h.claim += basketOf(p.c) - p.hold.length; }
}
// What a Hauler has been told to fetch (c.pick): 'near' is whatever is handiest, 'goal' is anything the goal still
// needs, and an ore's id is that ore alone. An ore that is no longer part of the goal counts as 'goal'.
function goalKinds() { const L = levelNow(), B = buildNow(); return L ? Object.keys(L.goals) : B ? Object.keys(B.need) : []; }
function goalShort(id) { const L = levelNow(), B = buildNow(); return L ? (S.prog[id] || 0) < L.goals[id] : B ? (S.inv[id] || 0) < B.need[id] : false; }
function pickOf(c) { const pk = c.pick || 'near'; return pk === 'near' || pk === 'goal' || goalKinds().includes(pk) ? pk : 'goal'; }
function tidyPicks() { for (const c of S.crew) if (c.pick) c.pick = pickOf(c); }
const _want = new Uint8Array(NM);
// fills _want with a yes or no for each kind of chunk; false means anything will do
function haulerWant(c) {
  const pk = pickOf(c); if (pk === 'near') return false;
  _want.fill(0); if (pk !== 'goal') { _want[MAT[pk].i] = 1; return true; }
  let any = false; for (const id of goalKinds()) if (goalShort(id)) { _want[MAT[id].i] = 1; any = true; }
  return any;
}
function findChunk(p, want, room) {
  const home = Math.hypot(p.x, p.y);
  for (let tries = 0; tries < 3; tries++) {
    let best = null, bs = 0;
    for (const h of _heaps.values()) {
      let n = h.n; if (want) { n = 0; for (let k = 1; k < NM; k++) if (want[k]) n += h.by[k]; }
      const own = h.key === p.hk, avail = n - h.claim + (own ? room : 0); if (avail <= 0) continue;
      // most chunks for the least flying: out to the heap, and (counted lighter) the trip home from it
      const sc = Math.min(avail, room) / (Math.hypot(h.x - p.x, h.y - p.y) + 0.35 * Math.hypot(h.x, h.y) + 15) * (own ? 1.3 : 1);
      if (sc > bs) { bs = sc; best = h; }
    }
    if (best && best.key !== p.hk) { const o = _heaps.get(p.hk); if (o) o.claim = Math.max(0, o.claim - room); best.claim += room; }
    p.hk = best ? best.key : 0; if (!best) return null;
    let ch = null, bd = 1e18;
    for (const c of W.chunks) {
      if (c.dead || c.skipT > W.t || (want && !want[c.k]) || heapKey(c.x, c.y) !== best.key) continue;
      const d = (c.x - p.x) * (c.x - p.x) + (c.y - p.y) * (c.y - p.y); if (d < bd) { bd = d; ch = c; }
    }
    if (ch) return ch;
    best.n = 0; best.by.fill(0); p.hk = 0;      // that heap has gone since it was counted: look again
  }
  return null;
}
function scoop(p, dt, cap, want) {
  const R = scoopR(), R2 = R * R;
  for (const ch of W.chunks) {
    if (ch.dead || (want && !want[ch.k])) continue;
    const dx = p.x - ch.x, dy = p.y - ch.y, d2 = dx * dx + dy * dy; if (d2 > R2) continue;
    if (p.hold.length >= cap) return;
    if (d2 < 6.5) { p.hold.push(ch.k); ch.dead = true; EV.push({ t: 'scoop', x: ch.x, y: ch.y, k: ch.k }); }
    else { const d = Math.sqrt(d2), damp = 1 - 3 * dt; ch.vx = ch.vx * damp + dx / d * 60 * dt + p.vx * 3 * dt; ch.vy = ch.vy * damp + dy / d * 60 * dt + p.vy * 3 * dt; ch.pullT = W.t + 0.12; }
  }
}
// nothing to fetch: wait beside whichever rock is being cut hardest, on its station side, so the next chunks are close
function haulWait(p, dt) {
  let best = null, bc = 0; for (const b of W.bodies) if (b.cutP > bc && !b.dead) { bc = b.cutP; best = b; }
  if (!best) { podIdle(p, dt); return; }
  const d = Math.hypot(best.x, best.y) || 1, k = (best.r + 11) / d, a = p.id * 1.7;
  podFly(p, best.x * (1 - k) + Math.cos(a) * 5, best.y * (1 - k) + Math.sin(a) * 5, dt, null, true);
}
function haulerTick(p, dt) {
  const cap = basketOf(p.c); let want = haulerWant(p.c) ? _want : null; if (p.fall) want = null;
  if (p.st === 'home' || p.st === 'unload') {
    const d = Math.hypot(p.x, p.y) || 1;
    podFly(p, p.x / d * (ST_R + 3), p.y / d * (ST_R + 3), dt, null, true);
    if (p.st === 'home') { if (p.hold.length < cap) scoop(p, dt, cap, want); if (d < ST_R + 7) { p.st = 'unload'; p.un = 0.15; } return; }
    if (S.bonk > 0) return;                    // the hopper is jammed
    p.un -= dt;
    while (p.un <= 0 && p.hold.length) { collect(p.hold.pop(), p.x, p.y); p.c.n++; p.un += Math.min(0.07, 0.9 / cap); }
    if (!p.hold.length) { p.st = 'idle'; p.t = 0; p.ch = null; }
    return;
  }
  if (p.hold.length >= cap) { p.st = 'home'; p.ch = null; p.hk = 0; return; }
  p.t -= dt;
  if (!p.ch || p.ch.dead || p.ch.skipT > W.t || p.t <= 0) {
    p.t = 0.5; const was = p.ch, room = cap - p.hold.length; want = haulerWant(p.c) ? _want : null;
    let ch = findChunk(p, want, room); p.fall = false;
    if (!ch && want) { ch = findChunk(p, null, room); p.fall = !!ch; want = null; }      // none of that kind about: take what there is
    if (ch !== was) { p.pd = 1e9; p.pt = 0; p.pl = 0; p.ax = p.x; p.ay = p.y; }
    p.ch = ch;
  }
  const ch = p.ch;
  if (!ch) { if (p.hold.length) { p.st = 'home'; p.hk = 0; } else haulWait(p, dt); return; }
  const dx = ch.x - p.x, dy = ch.y - p.y, d = Math.hypot(dx, dy);
  // half full, and the next chunk is farther off than home: drop this load first
  if (p.hold.length >= cap * 0.5 && d > Math.hypot(p.x, p.y) + 20) { p.st = 'home'; p.ch = null; p.hk = 0; return; }
  // not getting any nearer? It is walled in or wedged: leave it, and mark it so nobody else tries for a while
  // (hanging about one spot for a couple of seconds, or twelve seconds of flying round with nothing to show for it).
  // It is left alone for longer each time that happens.
  if (d < p.pd - 1) { p.pd = d; p.pt = 0; p.pl = 0; p.ax = p.x; p.ay = p.y; }
  else {
    if ((p.x - p.ax) * (p.x - p.ax) + (p.y - p.ay) * (p.y - p.ay) > 30) { p.ax = p.x; p.ay = p.y; p.pt = 0; }
    p.pt += dt; p.pl += dt;
    if (p.pt > 2.5 || p.pl > 12) { ch.skipN = (ch.skipN || 0) + 1; ch.skipT = W.t + Math.min(240, 15 * Math.pow(2, ch.skipN)); S.skips = (S.skips || 0) + 1; p.ch = null; p.t = 0; p.pt = 0; p.pl = 0; return; }
  }
  const lead = Math.min(1.2, d / podSpeed('hauler'));      // aim where a drifting chunk will be
  podFly(p, ch.x + ch.vx * lead, ch.y + ch.vy * lead, dt, null, true);
  scoop(p, dt, cap, want);
}

// ---- towing and mooring
function freeBerth() {
  const used = []; for (const b of W.bodies) if (b.berth >= 0) used[b.berth] = 1;
  for (let k = 0, n = berths(); k < n; k++) if (!used[k]) return k;
  return -1;
}
// push a rock towards its berth: in to the mooring ring on the side it is already on, then round the ring to its own
// spot, never across the station. pull: how hard. vmax: how fast it may go.
function steerRock(b, pull, vmax, dt) {
  const moon = onMoon(), ang = berthAng(b.berth), pr = ST_R + 34 + b.r, ba = Math.atan2(b.y, b.x); let da = ang - ba; while (da > Math.PI) da -= TAU; while (da < -Math.PI) da += TAU;
  if (moon) {                                  // on the Moon always round the south side: the Dome is behind the pad
    const fromS = a => { a -= Math.PI / 2; while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU; return a; };
    da = fromS(ang) - fromS(ba);
  }
  const ta = ba + clamp(da, -0.7, 0.7), px = Math.cos(ta) * pr, py = Math.sin(ta) * pr;
  let wx = (px - b.x) * 0.12, wy = (py - b.y) * 0.12; const wl = Math.hypot(wx, wy); if (wl > vmax) { wx *= vmax / wl; wy *= vmax / wl; }
  const dvx = wx - b.vx, dvy = wy - b.vy, dl = Math.hypot(dvx, dvy), amax = pull / b.mass * dt;
  if (dl > 1e-4) { const f = Math.min(dl, amax) / dl; b.vx += dvx * f; b.vy += dvy * f; }
  const tv = moon ? 0 : 0.03 * (b.va < 0 ? -1 : 1), lim = pull * b.r / b.inertia * dt; b.va += clamp(tv - b.va, -lim, lim);
}
function berthDist(b) { const ang = berthAng(b.berth), pr = ST_R + 34 + b.r; return Math.hypot(b.x - Math.cos(ang) * pr, b.y - Math.sin(ang) * pr); }
// let a moored rock go. It is shoved clear, and if there is still ore in it, it settles back into the deep belt.
function castOff(b) {
  const d = Math.hypot(b.x, b.y) || 1;
  b.moored = false; b.berth = -1; b.want = 0; b.rel = 0; b.free = W.t + 120;
  if (onMoon()) { let ux = b.x / d, uy = Math.max(0.15, b.y / d); const ul = Math.hypot(ux, uy); b.rx = ux / ul; b.ry = uy / ul; b.roll = 6; return; }   // rolled clear of the stand
  b.vx += b.x / d * 1.6; b.vy += b.y / d * 1.6;
  if (b.oreN >= 40) { b.deep = true; b.orbit = DEEP_IN + rand(0, 200); }
}
// ask for n Tugs on a rock (0 calls them off)
function setWant(b, n) {
  n = clamp(n, 0, MAX_HITCH); if (b.moored || b.n < TUG_MIN) n = 0;
  b.want = n;
  if (!n) { b.free = W.t + 120; for (const p of b.tugs) p.auto = false; }
}
function pickTow(p) {
  let best = null, bs = -1e9; const fb = freeBerth(), ar = autoReach(), ar2 = ar * ar;
  for (const b of W.bodies) {
    if (b.dead || b.moored || b.n < TUG_MIN) continue;
    if (b.berth < 0 && fb < 0) continue;                 // nowhere to put it
    const dist = Math.hypot(b.x - p.x, b.y - p.y); let s;
    if (b.want > 0) { if (b.tugs.length >= b.want) continue; s = 1e5 - dist; }   // rocks the player picked out come first
    else {
      if (b.tugs.length || b.n < 60 || !b.seen || b.free > W.t || b.x * b.x + b.y * b.y > ar2 || (!b.oreN && !b.plans.length)) continue;
      s = b.oreN + (b.plans.length ? 50 : 0) + 20 - dist * 0.3;
    }
    if (s > bs) { bs = s; best = b; }
  }
  if (best) { if (best.berth < 0) best.berth = fb; p.slot = best.tugs.length; best.tugs.push(p); }
  return best;
}
function tugTick(p, dt) {
  let b = p.b; p.thr = 0;
  if (b && (b.dead || b.moored || b.n < TUG_MIN || (b.want > 0 ? p.slot >= b.want : !p.auto))) { b = p.b = null; p.st = 'idle'; }
  if (!b) {
    p.t -= dt;
    if (p.t <= 0) { p.t = 0.7; b = pickTow(p); if (b) { p.b = b; p.auto = !b.want; p.st = 'go'; } }
    if (!b) { podIdle(p, dt); return; }
  }
  if (p.st === 'go') {                         // fly out and hitch on, on the side facing home, each Tug in its own place
    const k = Math.max(1, b.want), ha = Math.atan2(-b.y, -b.x) + (p.slot - (k - 1) / 2) * 0.5, tx = b.x + Math.cos(ha) * (b.r + 1), ty = b.y + Math.sin(ha) * (b.r + 1);
    podFly(p, tx, ty, dt, b);
    if ((tx - p.x) * (tx - p.x) + (ty - p.y) * (ty - p.y) < 30) { p.st = 'hold'; p.la = ha - b.a; p.lt = 0; p.c.n++; EV.push({ t: 'latch', x: p.x, y: p.y }); }
    return;
  }
  // hitched: ride on the rock. The pulling is done once for the whole rock, in towTick.
  p.lt -= dt;
  if (p.lt <= 0) { p.lt = 2; const ux = Math.cos(p.la), uy = Math.sin(p.la), R0 = b.r + 2; p.lr = rayGrid(b, b.cx + ux * R0, b.cy + uy * R0, -ux, -uy, R0) ? R0 - _hit.s + 3 : 3; }
  const a = p.la + b.a; p.x = b.x + Math.cos(a) * p.lr; p.y = b.y + Math.sin(a) * p.lr; p.vx = b.vx; p.vy = b.vy; p.face = Math.cos(a) > 0 ? -1 : 1;
  b.held++; b.pull += rankMul(p.c); p.thr = 0.7;
}
// every rock with Tugs pulling: the more Tugs for its weight, the faster it comes (tugs may be a fraction: see b.pull)
function towTick(dt) {
  for (const b of W.bodies) {
    if (b.held && !b.moored && b.berth >= 0) {
      b.deep = false;
      steerRock(b, b.pull * tugPull(), towSpeed(b, b.pull), dt);
      if (b.held > S.best.tugs) S.best.tugs = b.held;
      if (berthDist(b) < 6 && Math.hypot(b.vx, b.vy) < 0.8) { b.moored = true; b.want = 0; b.seen = true; b.pix = true; b.rel = 0; S.moors = (S.moors || 0) + 1; fameAdd(b); EV.push({ t: 'moor', x: b.x, y: b.y, name: b.name }); }
    }
    if (!b.moored && b.berth >= 0 && !b.tugs.length && !b.want) b.berth = -1;      // nobody is bringing it after all
  }
}

// ---- scouts: out to the nearest rock nobody has looked at, and dust it off
function scoutTick(p, dt) {
  p.beam = 0; let b = p.b;
  if (b && (b.dead || b.seen)) b = p.b = null;
  if (!b) {
    p.t -= dt;
    if (p.t <= 0) {
      p.t = 1; let bd = 1e18;
      for (const o of W.bodies) {
        if (o.dead || o.seen || (o.scout && o.scout !== p.id && o.scoutT > W.t)) continue;
        const d = (o.x - p.x) * (o.x - p.x) + (o.y - p.y) * (o.y - p.y) - (o.want ? 1e9 : 0); if (d < bd) { bd = d; b = o; }
      }
      p.b = b;
    }
    if (!b) { podIdle(p, dt); return; }
  }
  b.scout = p.id; b.scoutT = W.t + 2;
  const dx = p.x - b.x, dy = p.y - b.y, d = Math.hypot(dx, dy) || 1;
  podFly(p, b.x + dx / d * (b.r + 8), b.y + dy / d * (b.r + 8), dt, b);
  if (d < b.r + 14) {
    p.beam = 2; p.bx = b.x; p.by = b.y; p.face = b.x > p.x ? 1 : -1; b.scan += dt * rankMul(p.c);
    if (b.scan >= 5) { b.seen = true; b.pix = true; p.c.n++; S.looks++; p.b = null; p.t = 0; EV.push({ t: 'seen', x: b.x, y: b.y, name: b.name }); }
  }
}

// ---- poppers: set a Pop Pip on a rock, back off, and it cracks into pieces along a few jagged lines
function popRock(b) {
  const rays = popRays(), a0 = rand(0, TAU), ox = b.cx + rand(-0.12, 0.12) * b.r, oy = b.cy + rand(-0.12, 0.12) * b.r, w = b.w, h = b.h;
  g2w(b, ox, oy, _q); const wx = _q[0], wy = _q[1];
  for (let n = 0; n < rays; n++) {
    let a = a0 + n * TAU / rays + rand(-0.3, 0.3), x = ox, y = oy;
    for (let s = b.r * 1.25; s > 0; s--) {
      a += rand(-0.14, 0.14); x += Math.cos(a); y += Math.sin(a);
      for (let j = Math.max(0, Math.floor(y - 1.1)); j <= Math.min(h - 1, Math.floor(y + 1.1)); j++)
        for (let i = Math.max(0, Math.floor(x - 1.1)); i <= Math.min(w - 1, Math.floor(x + 1.1)); i++)
          if (b.cells[j * w + i] && (i + 0.5 - x) * (i + 0.5 - x) + (j + 0.5 - y) * (j + 0.5 - y) <= 1.3) removeCell(b, i, j, rand(-0.6, 0.6), rand(-0.6, 0.6));
    }
  }
  crumbleAt(b, wx, wy, 2.6);
  b.popped++; b.pop = false; b.fuse = 0; S.pops++;
  EV.push({ t: 'pop', x: wx, y: wy, r: b.r });
  splitBody(b);
  const reach = b.r * 1.7;
  for (const o of W.bodies) {                   // every piece is shoved away from the bang, light ones hardest
    const dx = o.x - wx, dy = o.y - wy, d = Math.hypot(dx, dy) || 1; if (d > reach + o.r) continue;
    const k = 0.7 * Math.min(1.6, Math.sqrt(500 / o.mass)) * (o.moored ? 0.4 : 1);
    o.vx += dx / d * k; o.vy += dy / d * k; o.va += rand(-0.04, 0.04);
  }
  for (const ch of W.chunks) { const dx = ch.x - wx, dy = ch.y - wy, d2 = dx * dx + dy * dy; if (d2 < reach * reach) { const d = Math.sqrt(d2) || 1, k = rand(0.5, 3); ch.vx += dx / d * k; ch.vy += dy / d * k; } }
}
function popperTick(p, dt) {
  p.cd -= dt; let b = p.b;
  if (b && (b.dead || b.n < 60)) { b = p.b = null; p.st = 'idle'; }
  if (!b) {
    p.t -= dt;
    if (p.cd <= 0 && p.t <= 0 && W.bodies.length < BODY_MAX - 10) {
      p.t = 1; let bd = 1e18;
      for (const o of W.bodies) {
        if (o.dead || o.n < 120 || (o.popper && o.popper !== p.id && o.popT > W.t)) continue;
        // without being asked, a Popper only cracks husked rocks that are safely moored, and only the once
        if (!o.pop && !(o.moored && !o.popped && o.ore[HUSK] > 60 && o.oreN > 0)) continue;
        const d = (o.x - p.x) * (o.x - p.x) + (o.y - p.y) * (o.y - p.y) - (o.pop ? 1e12 : 0); if (d < bd) { bd = d; b = o; }
      }
      if (b) { p.b = b; p.st = 'go'; }
    }
    if (!b) { podIdle(p, dt); return; }
  }
  b.popper = p.id; b.popT = W.t + 2;
  const dx = p.x - b.x, dy = p.y - b.y, d = Math.hypot(dx, dy) || 1;
  if (p.st === 'go') {
    podFly(p, b.x + dx / d * (b.r + 2), b.y + dy / d * (b.r + 2), dt, b);
    if (d < b.r + 8) { p.st = 'fuse'; p.fuse = 2.4; EV.push({ t: 'fuse', x: p.x, y: p.y }); }
    return;
  }
  p.fuse -= dt; b.fuse = Math.max(0.01, p.fuse);                 // the Pip is ticking: back away
  podFly(p, b.x + dx / d * (b.r + 34), b.y + dy / d * (b.r + 34), dt, null);
  if (p.fuse <= 0) { popRock(b); p.c.n++; p.cd = popReload() * (1 - rankBoost(p.c) / 100); p.b = null; p.st = 'idle'; p.t = 0; }
}

function podTick(dt) {
  for (const b of W.bodies) { b.cutP = b.cut; b.cut = 0; b.tugs.length = 0; b.held = 0; b.pull = 0; }
  _heapT -= dt; if (_heapT <= 0) { _heapT = 0.25; buildHeaps(); }
  for (const p of W.pods) if (p.role === 'tug' && p.b && !p.b.dead) { p.slot = p.b.tugs.length; p.b.tugs.push(p); }
  for (const p of W.pods) {
    if (p.role === 'cutter' || p.role === 'borer') cutterTick(p, dt);
    else if (p.role === 'hauler') haulerTick(p, dt);
    else if (p.role === 'tug') tugTick(p, dt);
    else if (p.role === 'scout') scoutTick(p, dt);
    else popperTick(p, dt);
  }
  towTick(dt);
  // anyone who has just earned a rank
  for (const p of W.pods) { const c = p.c, rk = rankOf(c); if (rk !== (c.rk || 0)) { c.rk = rk; EV.push({ t: 'rank', id: c.id, name: c.name, role: c.role, rk, x: p.x, y: p.y }); } }
}

// ---------------------------------------------------------------- money and levels
// the Moon Market's price for one chunk; it wanders a quarter either side of the usual
function price(id) { const m = MAT[id]; return m.val * (1 + 0.25 * Math.sin(S.playTime / (140 + m.i * 37) + m.i * 1.7)); }
function priceTrend(id) { const m = MAT[id]; return Math.cos(S.playTime / (140 + m.i * 37) + m.i * 1.7); }
function bank(id, n) {
  S.got[id] = (S.got[id] || 0) + n; S.prog[id] = (S.prog[id] || 0) + n;
  if (S.auto[id]) {                            // sells itself as it comes in, bar what the Smelter is waiting for
    const B = buildNow(), keep = Math.min(n, Math.max(0, smeltKeep(id) + (B && B.need[id] || 0) - (S.inv[id] || 0))), c = price(id) * (n - keep);
    if (keep) S.inv[id] = (S.inv[id] || 0) + keep;
    S.coins += c; S.earned += c;
  } else S.inv[id] = (S.inv[id] || 0) + n;
}
function collect(k, x, y) { const id = MATS[k].id; bank(id, 1); _rate[id] = (_rate[id] || 0) + 1; EV.push({ t: 'got', k, x, y }); }
function sell(id, n) {
  n = Math.min(n === undefined ? 1e9 : n, S.inv[id] || 0); if (n <= 0) return 0;
  const c = price(id) * n; S.inv[id] -= n; S.coins += c; S.earned += c;
  if (n > S.best.top && price(id) >= MAT[id].val * 1.24) S.best.top = n;       // sold at the very top of the market
  return c;
}
function sellAll() { let c = 0; for (let k = 1; k < NM; k++) c += sell(MATS[k].id) + sellBars(MATS[k].id); return c; }
function roleCount(role) { let n = 0; for (const c of S.crew) if (c.role === role) n++; return n; }
function hireCost(role) { const R = ROLES[role]; return nice(R.cost * Math.pow(R.grow, roleCount(role))); }
function addCrew(role) {
  const used = {}; for (const c of S.crew) used[c.name] = 1;
  const free = NAMES.filter(n => !used[n]), c = { id: S.cid++, name: free.length ? pick(free) : pick(NAMES) + ' ' + S.cid, head: pick(HEADS).id, role, n: 0, rk: 0 };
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
  if (S.lvl < u.lvl || upLvl(id) >= u.max || S.coins < cost || (u.needs === 'smelter' && !S.smelt.built) || (u.belt && onMoon())) return false;
  S.coins -= cost; S.up[id] = upLvl(id) + 1; return true;
}
// On the Moon the levels stop at MOON_LVL: with that one done the crew build the ship (S.shipOn), and the level after
// it starts when the ship arrives in the belt.
const levelNow = () => (onMoon() && S.shipOn ? null : LEVELS[S.lvl - 1]) || null;
function checkLevel() {
  const L = levelNow(); if (!L) return;
  for (const k in L.goals) if ((S.prog[k] || 0) < L.goals[k]) return;
  S.prog = {}; S.coins += L.coins; S.earned += L.coins;
  if (onMoon() && S.lvl >= MOON_LVL) { S.shipOn = true; tidyPicks(); EV.push({ t: 'shipon', coins: L.coins }); return; }
  S.lvl++; tidyPicks();
  EV.push({ t: 'level', lvl: S.lvl, coins: L.coins, name: L.name });
}
// the ship: built on the pad a stage at a time, then launched
const shipNow = () => (onMoon() && S.shipOn && SHIP[S.ship]) || null;
const shipReady = () => onMoon() && S.ship >= SHIP.length;
function canShip() { const L = shipNow(); if (!L || S.coins < L.coins) return false; for (const k in L.need) if ((S.inv[k] || 0) < L.need[k]) return false; return true; }
function buildShip() {
  if (!canShip()) return false; const L = shipNow();
  S.coins -= L.coins; for (const k in L.need) S.inv[k] -= L.need[k];
  S.ship++; tidyPicks();
  EV.push({ t: 'ship', stage: S.ship, name: L.name }); return true;
}
// Off to the belt. The crew and their ranks, the tools, the coins and the hold all come along; the rocks and loose
// chunks on the plain stay behind, and the next level starts with a first rock moored beside the ship.
function launch() {
  if (!shipReady()) return false;
  S.stage = 'belt'; S.lvl = MOON_LVL + 1; S.prog = {}; S.shipOn = false; S.launchAt = Math.max(1, S.playTime); S.bonk = 0; S.spawnT = 12; S.deepT = 20;
  W.bodies.length = 0; W.chunks.length = 0; W.falls.length = 0; W.pods.length = 0; POKE.on = false; _heapT = 0;
  tidyPicks(); spawnRock(true, 0); stockDeep(); makePods();
  EV.push({ t: 'arrive', lvl: S.lvl }); return true;
}
const lightNow = () => (!onMoon() && !levelNow() && LIGHT[S.light]) || null;
const buildNow = () => shipNow() || lightNow();            // whatever is being built out of the hold just now
function canLight() { const L = lightNow(); if (!L || S.coins < L.coins) return false; for (const k in L.need) if ((S.inv[k] || 0) < L.need[k]) return false; return true; }
function buildLight() {
  if (!canLight()) return false; const L = lightNow();
  S.coins -= L.coins; for (const k in L.need) S.inv[k] -= L.need[k];
  S.light++; if (S.light >= LIGHT.length) S.won = true; tidyPicks();
  EV.push({ t: 'light', stage: S.light, name: L.name }); return true;
}
// a share of the usual haul for the time the game was closed: half pace, two hours at most
let _rate = {}, _rateT = 0;
function awayGains(sec) {
  sec = Math.min(sec, 7200); const out = {}; let any = false;
  for (const id in S.rate) { const n = Math.floor(S.rate[id] * sec * 0.5); if (n > 0 && MAT[id]) { out[id] = n; bank(id, n); any = true; } }
  return any ? out : null;
}

// ---------------------------------------------------------------- the smelter
// One bar at a time. The chunks for it leave the hold when it goes in, and the bar comes out when it is done, so a
// save in the middle loses nothing. It always takes the dearest ore that is switched on and that the hold can spare.
const smeltTime = () => SMELT.time * Math.pow(0.8, upLvl('hearth'));
const smeltOn = id => S.smelt.on[id] === undefined ? id !== 'pebble' : !!S.smelt.on[id];
const smeltNeed = id => id === 'pebble' ? SMELT.batch + SMELT.grit : SMELT.batch;
const barWorth = id => Math.round(MAT[id].val * smeltNeed(id) * SMELT.bonus);
// what the hold can spare: everything but what the next Beacon stage is built from
function spare(id) { const B = buildNow(); return (S.inv[id] || 0) - (B && B.need[id] || 0); }
// An ore set to Auto still sells as it comes in, but three bars' worth is kept back for the Smelter first.
function smeltKeep(id) {
  if (!S.smelt.built) return 0;
  let k = smeltOn(id) ? smeltNeed(id) * 3 : 0;
  if (id === 'pebble' && MATS.some(m => m && !m.husk && m.id !== 'pebble' && m.lvl <= S.lvl && smeltOn(m.id))) k += SMELT.grit * 3;
  return k;
}
function smeltPick() {
  for (let k = NM - 1; k >= 1; k--) {
    const m = MATS[k]; if (m.husk || !smeltOn(m.id)) continue;
    if (spare(m.id) >= smeltNeed(m.id) && (m.id === 'pebble' || spare('pebble') >= SMELT.grit)) return m.id;
  }
  return null;
}
// why nothing is in the furnace: 'off' nothing is switched on, 'beacon' the hold is being kept for the Beacon,
// 'grit' there is ore but not the Plain Pebbles to go with it, 'ore' there is simply not enough yet
function smeltIdle() {
  let on = false, kept = false, grit = false;
  for (let k = 1; k < NM; k++) {
    const m = MATS[k]; if (m.husk || !smeltOn(m.id)) continue; on = true;
    if (spare(m.id) >= smeltNeed(m.id)) grit = true; else if ((S.inv[m.id] || 0) >= smeltNeed(m.id)) kept = true;
  }
  return !on ? 'off' : grit ? ((S.inv.pebble || 0) >= SMELT.grit ? 'beacon' : 'grit') : kept ? 'beacon' : 'ore';
}
let _smeltWait = 0;
function smeltTick(dt) {
  const M = S.smelt; if (!M.built) return;
  if (!M.cur) {
    _smeltWait -= dt; if (_smeltWait > 0) return;
    const id = smeltPick(); if (!id) { _smeltWait = 0.5; return; }
    S.inv[id] -= smeltNeed(id); if (id !== 'pebble') S.inv.pebble -= SMELT.grit;
    M.cur = id; M.t = 0;
  }
  M.t += dt;
  if (M.t >= smeltTime()) {
    const id = M.cur; M.cur = null; M.t = 0; S.barsMade++;
    if (S.auto[id]) { const c = barWorth(id); S.coins += c; S.earned += c; } else S.bars[id] = (S.bars[id] || 0) + 1;
    EV.push({ t: 'bar', id });
  }
}
function sellBars(id, n) {
  n = Math.min(n === undefined ? 1e9 : n, S.bars[id] || 0); if (n <= 0) return 0;
  const c = barWorth(id) * n; S.bars[id] -= n; S.coins += c; S.earned += c; return c;
}
function buildSmelter() {
  if (S.smelt.built || S.lvl < SMELT.lvl || S.coins < SMELT.cost) return false;
  S.coins -= SMELT.cost; S.smelt.built = true; _smeltWait = 0; EV.push({ t: 'smelter' }); return true;
}

// ---------------------------------------------------------------- stamps and the hall of fame
const chunksHome = () => { let n = 0; for (const k in S.got) n += S.got[k]; return n; };
const stampCount = () => { let n = 0; for (const st of STAMPS) if (S.stamps[st.id]) n++; return n; };
// A stamp remembers how far into the game it was earned. quiet: for a save from before there were stamps, which is
// given what it has already earned without the fanfare.
function checkStamps(quiet) {
  for (const st of STAMPS) if (!S.stamps[st.id] && st.test()) { S.stamps[st.id] = Math.max(1, Math.round(S.playTime)); if (!quiet) EV.push({ t: 'stamp', id: st.id, name: st.name }); }
}
// the five biggest rocks ever moored, by name
function fameAdd(b) {
  if (b.n > S.best.moor) S.best.moor = b.n;
  S.fame.push({ nm: b.name, n: b.n, h: b.ore[HUSK] > 0 ? 1 : 0, t: Math.round(S.playTime) });
  S.fame.sort((a, c) => c.n - a.n); if (S.fame.length > 5) S.fame.length = 5;
}
let _stampT = 0;

// ---------------------------------------------------------------- one tick
function update(dt) {
  W.t += dt; S.playTime += dt;
  if (S.bonk > 0) S.bonk -= dt;
  const bodies = W.bodies;
  // a drifter wanders by whenever fewer than two rocks worth having are loose in the yard, and the deep belt is kept stocked
  let loose = 0, deep = 0;
  const moon = onMoon(), out2 = moon ? WORK_R * WORK_R : (WORK_R + 150) * (WORK_R + 150);
  for (let n = W.falls.length - 1; n >= 0; n--) {           // meteors landing
    const f = W.falls[n]; f.t -= dt; if (f.t > 0) continue;
    W.falls.splice(n, 1); addRock(f.b); EV.push({ t: 'land', x: f.b.x, y: f.b.y, r: f.b.r });
  }
  for (const b of bodies) { if (b.deep) { if (b.oreN >= 40) deep++; } else if (!b.moored && !b.held && b.oreN >= 8 && b.n >= 60 && b.x * b.x + b.y * b.y < out2) loose++; }
  if (loose < 2 && bodies.length < BODY_MAX - 14) { S.spawnT -= dt; if (S.spawnT <= 0) { S.spawnT = spawnEvery(); spawnRock(false); } }
  if (deep < deepWanted() && bodies.length < BODY_MAX - 14) { S.deepT -= dt; if (S.deepT <= 0) { S.deepT = spawnEvery() * 0.6; spawnDeep(true); } }
  pokeTick(dt);
  let anyDead = false; const see2 = (WORK_R + 40) * (WORK_R + 40);
  for (let n = 0; n < bodies.length; n++) {
    const b = bodies[n];
    b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.va * dt; b.co = Math.cos(b.a); b.si = Math.sin(b.a);
    if (b.propT > 0) b.propT -= dt; if (b.splitT > 0) b.splitT -= dt;
    if (b.needSplit && b.splitT <= 0) { splitBody(b); b.splitT = 0.15; }
    if (b.needProps && b.propT <= 0) { bodyProps(b); b.propT = 0.3; }
    const d2 = b.x * b.x + b.y * b.y, busy = b.moored || b.held > 0 || b.tugs.length > 0 || b.want > 0 || b.plans.length > 0;
    if (!b.seen && d2 < see2) { b.seen = true; b.pix = true; }
    if (b.oreN < 8 && !busy) b.rub += dt; else b.rub = 0;          // next to nothing left in it, and nobody wants it
    // a spent scrap falls to pebbles; a bigger empty shell just wears away to dust
    if (b.n < FRAG_MIN || (b.rub > 14 && b.n < RUBBLE)) { crumbleAll(b); b.dead = true; anyDead = true; if (b.rub > 14) EV.push({ t: 'rubble', x: b.x, y: b.y, r: b.r }); continue; }
    if (b.rub > 50) { b.dead = true; anyDead = true; EV.push({ t: 'rubble', x: b.x, y: b.y, r: b.r }); continue; }
    if (b.moored) {
      steerRock(b, 300 + b.mass * 0.4, 2.5, dt);
      if (b.oreN === 0 && !b.plans.length) { b.rel += dt; if (b.rel > 4) castOff(b); } else b.rel = 0;       // spent: make room for the next
    } else if (b.held) { /* the Tugs have it */ }
    else if (moon) {                             // on the ground a rock lies where it is left, unless it is being rolled clear
      if (b.roll > 0) { b.roll -= dt; const k = Math.min(1, 2 * dt); b.vx += (b.rx * 14 - b.vx) * k; b.vy += (b.ry * 14 - b.vy) * k; }
      else { const f = Math.max(0, 1 - 3 * dt); b.vx *= f; b.vy *= f; }
      b.va *= Math.max(0, 1 - 4 * dt);
      if (b.vy < 0 && b.y - b.r < HORIZON + 10) b.vy = 0;
    }
    else if (b.deep) {                           // the deep belt turns slowly, each rock keeping to its own orbit
      const d = Math.sqrt(d2) || 1, ux = b.x / d, uy = b.y / d, rad = clamp((b.orbit - d) * 0.01, -0.6, 0.6), k = 0.04 * dt;
      b.vx += (-uy * 0.3 + ux * rad - b.vx) * k; b.vy += (ux * 0.3 + uy * rad - b.vy) * k;
    } else if (b.oreN === 0) { const d = Math.sqrt(d2) || 1; b.vx += b.x / d * 0.03 * dt; b.vy += b.y / d * 0.03 * dt; }   // spent rock eases away on the belt's breeze
    else if (d2 > out2 && b.x * b.vx + b.y * b.vy > 0 && !b.tugs.length && !b.want) {      // a drifter nobody caught: a good one joins the deep belt, a scrap is gone
      if (b.oreN >= 40 && b.n >= 150) { b.deep = true; b.orbit = clamp(Math.sqrt(d2) + rand(30, 220), DEEP_IN, FIELD_R - 60); }
      else { b.dead = true; anyDead = true; continue; }
    }
    const lim = fieldR() + 160 + b.r;
    if (d2 > lim * lim) { b.dead = true; anyDead = true; }
  }
  for (let n = 0; n < bodies.length; n++) {
    const a = bodies[n]; if (a.dead) continue;
    for (let m = n + 1; m < bodies.length; m++) if (!bodies[m].dead) collide(a, bodies[m]);
    if (a.x * a.x + a.y * a.y < (ST_R + a.r) * (ST_R + a.r)) hitStation(a);
  }
  if (anyDead) { let k = 0; for (let n = 0; n < bodies.length; n++) { const b = bodies[n]; if (!b.dead) bodies[k++] = b; } bodies.length = k; }
  chunkTick(dt);
  podTick(dt);
  _rateT += dt;
  if (_rateT >= 10) { for (const m of MATS) if (m) S.rate[m.id] = (S.rate[m.id] || 0) * 0.8 + ((_rate[m.id] || 0) / _rateT) * 0.2; _rate = {}; _rateT = 0; }
  smeltTick(dt);
  _stampT -= dt; if (_stampT <= 0) { _stampT = 1; checkStamps(false); }
  checkLevel();
}

// ---------------------------------------------------------------- new game, saving
// stage: where the outfit starts. A new one starts on the Moon; the busy outfit behind the title is out in the belt.
function newGame(slot, demo, stage) {
  _bid = 1; _rate = {}; _rateT = 0; AWAY = null; _heapT = 0; _smeltWait = 0; _stampT = 0;
  S = { v: 2, slot, stage: demo ? 'belt' : stage || 'moon', ship: 0, shipOn: false, launchAt: 0, coins: 15, earned: 0, lvl: 1, prog: {}, inv: {}, got: {}, auto: {}, crew: [], up: {}, light: 0, won: false, playTime: 0, seen: {}, rate: {},
    spawnT: 25, deepT: 20, bonk: 0, bonks: 0, cid: 1, poked: 0, lost: 0, splits: 0, moors: 0, seenAt: Date.now(),
    // smelt.on: which ores go in the Smelter (an ore not listed does, Plain Pebbles do not). cur, t: the bar in the furnace.
    smelt: { built: false, on: {}, cur: null, t: 0 }, bars: {}, barsMade: 0,
    // stamps: id -> when it was earned. fame: the biggest rocks moored. best: records some stamps are given for.
    stamps: {}, fame: [], best: { moor: 0, tugs: 0, piece: 0, top: 0 }, huskN: 0, pops: 0, looks: 0, bonkAt: 0 };
  W.bodies.length = 0; W.chunks.length = 0; W.pods.length = 0; W.falls.length = 0; W.t = 0; EV.length = 0; POKE.on = false; POKE.w = 0;
  addCrew('cutter'); addCrew('hauler');
  if (demo) {                                  // behind the title: a busier outfit, a few levels in
    S.lvl = 6; S.up.bunk = 3; S.up.magnet = 1; S.spawnT = 4;
    addCrew('cutter'); addCrew('cutter'); addCrew('hauler'); addCrew('tug'); addCrew('tug'); addCrew('scout');
    spawnRock(true, 0); spawnRock(true, 1);
  } else spawnRock(true, 0);
  stockDeep();
  makePods();
}
function stockDeep() { for (let n = deepWanted(); n > 0; n--) spawnDeep(false); }
function b64(u8) { let s = ''; for (let i = 0; i < u8.length; i += 8192) s += String.fromCharCode.apply(null, u8.subarray(i, i + 8192)); return btoa(s); }
function unb64(str) { const s = atob(str), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; }
// rocks are mostly long runs of the same stuff, so a save stores them as (how many, what) pairs: about a tenth the size
function rle(u8) { const out = []; for (let i = 0; i < u8.length;) { const v = u8[i]; let n = 1; while (n < 255 && i + n < u8.length && u8[i + n] === v) n++; out.push(n, v); i += n; } return Uint8Array.from(out); }
function unrle(u8, len) { const out = new Uint8Array(len); let k = 0; for (let i = 0; i + 1 < u8.length && k < len; i += 2) { const n = u8[i]; out.fill(u8[i + 1], k, Math.min(len, k + n)); k += n; } return out; }
const r2 = v => Math.round(v * 100) / 100;
function saveGame() {
  if (!S || S.slot < 0) return false;
  S.seenAt = Date.now();
  const o = { S, bodies: W.bodies.filter(b => !b.dead && b.n > 0).map(b => ({ w: b.w, h: b.h, z: 1, c: b64(rle(b.cells)), x: r2(b.x), y: r2(b.y), a: r2(b.a), vx: b.vx, vy: b.vy, va: b.va, cx: b.cx, cy: b.cy, plans: b.plans.map(q => ({ x1: q.x1, y1: q.y1, x2: q.x2, y2: q.y2 })),
      nm: b.name, deep: b.deep ? 1 : 0, orbit: r2(b.orbit), seen: b.seen ? 1 : 0, want: b.want, moored: b.moored ? 1 : 0, berth: b.berth, popped: b.popped, pop: b.pop ? 1 : 0 })),
    chunks: W.chunks.filter(c => !c.dead).slice(-500).map(c => [r2(c.x), r2(c.y), r2(c.vx), r2(c.vy), c.k]) };
  try { localStorage.setItem(SAVE_KEY(S.slot), JSON.stringify(o)); return true; } catch (e) { return false; }
}
function readSlot(slot) { try { const raw = localStorage.getItem(SAVE_KEY(slot)); return raw ? JSON.parse(raw) : null; } catch (e) { return null; } }
function peekSlot(slot) { const o = readSlot(slot); return o && o.S ? { moon: o.S.stage === 'moon', lvl: o.S.lvl, coins: o.S.coins, crew: o.S.crew.length, time: o.S.playTime, won: o.S.won } : null; }
function loadGame(slot) {
  const o = readSlot(slot); if (!o || !o.S) return false;
  newGame(slot); const fresh = S, old = (o.S.v || 1) < 2, unstamped = !o.S.stamps;
  S = Object.assign(fresh, o.S); S.slot = slot; S.v = 2;
  S.stage = o.S.stage === 'moon' ? 'moon' : 'belt';        // a save from before there was a Moon is out in the belt
  if (!o.S.stage) S.stamps.liftoff = S.stamps.liftoff || S.playTime || 1;                    // and has its Liftoff stamp, without a fuss
  S.best = Object.assign({ moor: 0, tugs: 0, piece: 0, top: 0 }, S.best);
  for (const c of S.crew) c.rk = rankOf(c);    // ranks are worked out afresh, so a save from before there were ranks has them
  W.bodies.length = 0; W.chunks.length = 0; W.pods.length = 0; W.falls.length = 0;
  for (const s of o.bodies || []) {
    const b = newBody(s.w, s.h, s.z ? unrle(unb64(s.c), s.w * s.h) : unb64(s.c)); if (b.cells.length !== s.w * s.h) continue;
    b.cx = s.cx; b.cy = s.cy; b.x = s.x; b.y = s.y; b.a = s.a; b.vx = s.vx; b.vy = s.vy; b.va = s.va; b.co = Math.cos(b.a); b.si = Math.sin(b.a); b.plans = s.plans || [];
    bodyProps(b); if (b.n < FRAG_MIN) continue;
    addRock(b); b.a = s.a; b.co = Math.cos(b.a); b.si = Math.sin(b.a); if (s.nm) b.name = s.nm;
    b.deep = !!s.deep; b.orbit = s.orbit || 0; b.seen = s.seen === undefined ? true : !!s.seen; b.want = s.want || 0; b.popped = s.popped || 0; b.pop = !!s.pop;
    if (s.berth >= 0 && s.berth < berths() && !W.bodies.some(q => q !== b && q.berth === s.berth)) { b.berth = s.berth; b.moored = !!s.moored; }
  }
  if (old) stockDeep();                        // a save from before the belt grew: fill the deep belt in
  for (const c of o.chunks || []) if (MATS[c[4]]) spawnChunk(c[0], c[1], c[2], c[3], c[4]);
  makePods();
  if (unstamped) { if (S.bonks) S.bonkAt = S.playTime; checkStamps(true); }
  const gone = (Date.now() - (S.seenAt || Date.now())) / 1000;
  AWAY = gone > 90 ? { sec: gone, got: awayGains(gone) } : null;
  return true;
}
function deleteSlot(slot) { try { localStorage.removeItem(SAVE_KEY(slot)); } catch (e) { } }
