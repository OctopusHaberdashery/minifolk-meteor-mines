// Minifolk Meteor Mines — the first leg: on foot on the Moon. Nothing flies here. Suited Minifolk come out of the
// airlock of Dragonmelon Dome and walk to the boulders that lie about the plain; Diggers break them up with picks,
// Carriers bring the nuggets back to the Depot in sacks, Rover Drivers fetch them by the load from the far diggings,
// and Prospectors find buried lodes. Everyone works on a tank of air, and walks home for another when it runs low.
// You are Foreman Fig, with the big hammer. The coins, the hold, the levels and the ship are the same ones the belt
// uses (sim.js); like that file, nothing here touches the page.
'use strict';

const M = { rocks: [], nugs: [], folk: [], falls: [], fig: null, flag: 0, rid: 1, t: 0, fallN: 0, tk: 0 };
const AIRLOCK = { x: 0, y: HORIZON + 5 };                  // where the crew step out, at the foot of the Dome
const DEPOT = { x: -44, y: -30 }, HATCH = { x: -37, y: -23 };   // the Depot, and the hatch the nuggets are tipped into
const GARAGE = { x: 47, y: -32 }, PARK = { x: 50, y: -21 };    // the Rover Garage, and where a rover waits
// things nobody walks through: the pad, the Depot, the Garage
const BLOCKS = [[0, 0, 25], [DEPOT.x, DEPOT.y - 5, 13], [GARAGE.x, GARAGE.y - 5, 13]];
const NUG_MAX = 700;               // more loose nuggets than this and the oldest are trodden into the dust
const SWING = 0.7;                 // seconds for one swing of a pick
const REFILL = 3;                  // seconds in the airlock for a fresh tank

const walkSpeed = () => 15 * Math.pow(1.1, upLvl('thrust'));
const roverSpeed = c => 30 * Math.pow(1.1, upLvl('thrust')) * rankMul(c);
const airMax = () => 90 * (1 + 0.2 * upLvl('magnet'));
const rakeR = () => 8 * (1 + 0.2 * upLvl('scoop'));
const trailerSize = () => Math.round(24 * Math.pow(1.3, upLvl('winch')));
const digPower = c => 0.5 * Math.pow(1.18, upLvl('lens')) * rankMul(c);        // Plain Pebbles a second
const figPower = () => 0.75 * Math.pow(1.2, upLvl('poker'));
const sackSize = c => basketOf(c) + 4;                    // a sack holds a little more than a pod's basket
const lodeTime = c => 10 / rankMul(c);
const rockR = left => 4 + Math.sqrt(Math.max(1, left)) * 1.05;
const rockRoom = b => b.r < 8 ? 1 : b.r < 12 ? 2 : 3;      // how many Diggers can get at it at once

// ---------------------------------------------------------------- boulders
// A boulder is so many nuggets, of so many kinds (ore[k], by the same numbers the belt's rocks use). far: it lies out
// on the far plain. lode: a Prospector dug it up. (x, y) is the middle of where it sits on the ground.
function oreMix(n, far, lode) {
  const ore = new Array(NM).fill(0), lv = S.lvl, tin = lv >= MAT.tin.lvl;
  let c = lode ? (tin ? 0.3 : 0.6) : far ? (tin ? 0.4 : 0.5) : lv < 2 ? 0.3 : 0.36, t = !tin ? 0 : lode ? 0.55 : far ? 0.34 : 0.18;
  if (S.shipOn) { c += 0.05; t += far || lode ? 0.08 : 0.06; }                // the crew know where to look by now
  ore[MAT.copper.i] = Math.round(n * c); ore[MAT.tin.i] = Math.round(n * t); ore[1] = Math.max(0, n - ore[MAT.copper.i] - ore[MAT.tin.i]);
  return ore;
}
function nextKind(b) { let n = Math.random() * b.left; for (let k = 1; k < NM; k++) { n -= b.ore[k]; if (n < 0) return k; } for (let k = NM - 1; k > 0; k--) if (b.ore[k] > 0) return k; return 1; }
function newBoulder(x, y, n, far, lode) {
  const b = { id: M.rid++, x, y, tot: n, left: n, ore: oreMix(n, far, lode), r: rockR(n), seed: (Math.random() * 1e9) | 0, name: pick(ROCK_NAMES), far: !!far, lode: !!lode, prog: 0, nk: 1, dead: false, crew: 0, fresh: 0 };
  b.nk = nextKind(b); return b;
}
const boulderSize = (far, lode) => lode ? randInt(80, 120) : far ? randInt(55, 100) : randInt(18, 38);
function rockById(id) { if (!id) return null; for (const b of M.rocks) if (b.id === id && !b.dead) return b; return null; }
function rockAt(x, y) {
  let best = null, bd = 1e9;
  for (const b of M.rocks) { if (b.dead) continue; const dx = x - b.x, dy = (y - (b.y - b.r * 0.35)) * 1.25, d = Math.hypot(dx, dy) - b.r; if (d < 4 && d < bd) { bd = d; best = b; } }
  return best;
}
const inYard = (x, y, pad) => (Math.abs(x) < 66 + pad && y < 10 + pad) || Math.hypot(x, y) < 30 + pad;
// somewhere to put a boulder: clear of the yard, the horizon and the other boulders
function moonSpot(r, far) {
  for (let tries = 0; tries < 60; tries++) {
    const a = rand(0, TAU), d = far ? Math.sqrt(rand(FAR_IN * FAR_IN, (MOON_R - 24) * (MOON_R - 24))) : rand(NEAR_IN + r, NEAR_OUT), x = Math.cos(a) * d, y = Math.sin(a) * d;
    if (y < HORIZON + (far ? 34 : 26) + r || inYard(x, y, r)) continue;
    let ok = true; for (const b of M.rocks) if (!b.dead && Math.hypot(b.x - x, b.y - y) < b.r + r + 14) { ok = false; break; }
    for (const f of M.falls) if (Math.hypot(f.b.x - x, f.b.y - y) < f.b.r + r + 14) { ok = false; break; }
    if (ok) return [x, y];
  }
  return null;
}
function layBoulder(far, lode) { const n = boulderSize(far, lode), p = moonSpot(rockR(n), far); if (!p) return null; const b = newBoulder(p[0], p[1], n, far, lode); M.rocks.push(b); return b; }
// a meteor: it is on its way down for a moment, then it is a boulder
function fallBoulder(far) { const n = boulderSize(far, false), p = moonSpot(rockR(n), far); if (!p) return null; const b = newBoulder(p[0], p[1], n, far, false); M.falls.push({ b, t: 1.6 }); EV.push({ t: 'fall', x: b.x, y: b.y, r: b.r }); return b; }
const nearWanted = () => 7, farWanted = () => S.lvl >= 3 ? 12 : S.lvl >= 2 ? 9 : 6;
function countRocks() { let near = 0, far = 0; for (const b of M.rocks) if (!b.dead) { if (b.far) far++; else near++; } for (const f of M.falls) { if (f.b.far) far++; else near++; } return [near, far]; }

// one blow: amt is Plain Pebbles' worth of work. Whoever struck it is credited with the nuggets (c: a crew member, or
// nothing for Foreman Fig).
function digHit(b, amt, c, hx, hy) {
  if (b.dead) return;
  b.prog += amt / MATS[b.nk].hard;
  EV.push({ t: 'chip', x: hx, y: hy, k: b.nk });
  while (b.prog >= 1 && b.left > 0) {
    b.prog -= 1; const k = b.nk; b.ore[k]--; b.left--;
    popNug(b, k); if (c) c.n++; else S.whacks = (S.whacks || 0) + 1;
    if (b.left > 0) b.nk = nextKind(b);
  }
  b.r = rockR(b.left);
  if (b.left <= 0) { b.dead = true; if (M.flag === b.id) M.flag = 0; EV.push({ t: 'rubble', x: b.x, y: b.y - b.r * 0.3, r: b.r + 3 }); }
}
// a nugget hops off the boulder and comes to rest close by. (ox, oy) is where it started, for the hop.
function popNug(b, k) {
  const a = rand(-0.25, 1.25) * Math.PI, d = b.r + rand(3, 11);
  let x = b.x + Math.cos(a) * d, y = b.y + Math.sin(a) * d * 0.55 + 2; if (y < HORIZON + 8) y = HORIZON + 8;
  M.nugs.push({ x, y, k, a: 0, ox: b.x + Math.cos(a) * b.r * 0.6, oy: b.y - b.r * 0.5, by: 0, dead: false });
  if (M.nugs.length > NUG_MAX) { let n = 0; for (const q of M.nugs) if (!q.dead && !q.by) { q.dead = true; S.lost++; if (++n >= 20) break; } }
}

// ---------------------------------------------------------------- getting about
// one step towards (tx, ty), sliding round the pad and the buildings. True once there.
function stepTo(f, tx, ty, sp, dt) {
  const dx = tx - f.x, dy = ty - f.y, d = Math.hypot(dx, dy);
  if (d < 0.8) { f.mv = false; return true; }
  const s = Math.min(d, sp * dt); let nx = f.x + dx / d * s, ny = f.y + dy / d * s;
  for (const B of BLOCKS) {
    const bx = nx - B[0], by = ny - B[1], q = Math.hypot(bx, by);
    if (q < B[2] && Math.hypot(tx - B[0], ty - B[1]) >= B[2] && Math.hypot(f.x - B[0], f.y - B[1]) >= B[2] - 1) {          // in the way: slip round it, the shorter way (someone on the pad already just walks off it)
      const side = (dx * by - dy * bx) > 0 ? -1 : 1, k = B[2] / (q || 1);
      nx = B[0] + bx * k - by / (q || 1) * side * s * 0.9; ny = B[1] + by * k + bx / (q || 1) * side * s * 0.9;
    }
  }
  if (ny < HORIZON + 4) ny = HORIZON + 4;
  if (Math.abs(nx - f.x) > 0.02) f.face = nx > f.x ? 1 : -1;
  f.x = nx; f.y = ny; f.mv = true; f.step += s * 0.42;
  return false;
}
const homeTime = f => Math.hypot(f.x - AIRLOCK.x, f.y - AIRLOCK.y) / walkSpeed();
function say(f, what, sec) { f.em = what; f.et = sec || 1.6; }

// ---------------------------------------------------------------- the crew
function newFolk(c, n) {
  const f = { c, id: c.id, role: c.role, x: AIRLOCK.x, y: AIRLOCK.y, st: 'in', t: 0.5 + n * 0.8, air: airMax(), face: 1, step: 0, mv: false, sw: 0, hit: false, hold: [], rock: 0, nug: null, slot: 0, sx: 0, sy: 0,
    em: null, et: 0, think: 0, wait: 0, site: 0, tip: 0, scan: 0, cx: 0, cy: 0, plate: false, hits: 0, bslot: -1, cheer: 0 };
  if (c.role === 'tug') { f.x = PARK.x + (n % 3) * 9; f.y = PARK.y + ((n / 3) | 0) * 9; f.st = 'park'; f.t = 0; f.face = -1; }
  return f;
}
function makeFolk() {
  const have = {}; for (const f of M.folk) have[f.id] = f;
  let n = 0; M.folk = S.crew.map(c => have[c.id] || newFolk(c, n++));
}
function leaveRock(f) { const b = rockById(f.rock); if (b && b.crew > 0) b.crew--; f.rock = 0; }
function dropClaim(f) { if (f.nug) { if (f.nug.by === f.id) f.nug.by = 0; f.nug = null; } }
function goHome(f, why) { leaveRock(f); dropClaim(f); f.st = 'home'; if (why) say(f, why, 2.2); }
// the best boulder for a Digger: the one you have flagged, else the best worth for the walk
function findRock(f) {
  const fl = rockById(M.flag); if (fl && fl.crew < rockRoom(fl)) return fl;
  let best = null, bs = -1e9;
  for (const b of M.rocks) {
    if (b.dead || b.crew >= rockRoom(b)) continue;
    const d = Math.hypot(b.x - HATCH.x, b.y - HATCH.y) + 0.5 * Math.hypot(b.x - f.x, b.y - f.y);
    if (2 * Math.hypot(b.x - AIRLOCK.x, b.y - AIRLOCK.y) / walkSpeed() + 25 > airMax()) continue;      // too far to get there, work and get back on one tank
    const rich = (b.ore[MAT.copper.i] * 2 + b.ore[MAT.tin.i] * 4) / b.left, sc = rich * 30 + (b.crew ? 12 : 0) - d * 0.5;
    if (sc > bs) { bs = sc; best = b; }
  }
  return best;
}
const SLOTS_AT = [Math.PI, 0, Math.PI * 0.5];              // left of it, right of it, in front of it
function slotSpot(b, slot, out) {
  const a = SLOTS_AT[slot % 3];
  out[0] = b.x + Math.cos(a) * (b.r + 4.5); out[1] = b.y + Math.sin(a) * (b.r * 0.5 + 4) + 1;
}
const _sp = [0, 0];
function diggerTick(f, dt) {
  const b = rockById(f.rock);
  if (!b) {
    if (f.rock) f.rock = 0;
    f.think -= dt; if (f.think > 0) { f.mv = false; return; }
    const nb = findRock(f);
    if (!nb) { f.think = 1.5; f.wait += 1.5; if (f.wait > 4) goHome(f); return; }
    // not on what is left in this tank: home for a fresh one first
    if ((Math.hypot(nb.x - f.x, nb.y - f.y) + Math.hypot(nb.x - AIRLOCK.x, nb.y - AIRLOCK.y)) / walkSpeed() + 15 > f.air) { goHome(f, 'air'); return; }
    let slot = 0; while (slot < 3 && M.folk.some(q => q !== f && q.rock === nb.id && q.slot === slot)) slot++;       // the first place round it nobody is standing
    f.wait = 0; f.rock = nb.id; f.slot = slot; nb.crew++; f.st = 'go'; return;
  }
  slotSpot(b, f.slot, _sp);
  if (f.st === 'go') { if (stepTo(f, _sp[0], _sp[1], walkSpeed(), dt)) { f.st = 'dig'; f.sw = 0; f.hit = false; f.face = b.x >= f.x ? 1 : -1; } return; }
  if (Math.hypot(f.x - _sp[0], f.y - _sp[1]) > 2.5) { f.st = 'go'; return; }       // the boulder has shrunk away from the pick: step in
  f.mv = false; f.face = b.x >= f.x ? 1 : -1;
  f.sw += dt / SWING;
  if (!f.hit && f.sw >= 0.55) { f.hit = true; digHit(b, SWING * digPower(f.c), f.c, f.x + f.face * 5, f.y - 4); }
  if (f.sw >= 1) { f.sw -= 1; f.hit = false; }
}
// the nearest loose nugget a Carrier may take
function findNug(f, want) {
  let best = null, bd = 1e9;
  for (const q of M.nugs) {
    if (q.dead || q.by || q.a < 0.45 || (want && !want[q.k])) continue;
    const d = Math.hypot(q.x - f.x, q.y - f.y) + (f.hold.length ? 0 : 0.35 * Math.hypot(q.x - HATCH.x, q.y - HATCH.y)); if (d < bd) { bd = d; best = q; }
  }
  return best;
}
// a rover waiting for loads closer than the Depot
function roverNear(f) {
  let best = null, bd = Math.hypot(f.x - HATCH.x, f.y - HATCH.y) - 30;
  for (const r of M.folk) if (r.role === 'tug' && r.st === 'load' && r.hold.length < trailerSize()) { const d = Math.hypot(r.x - f.x, r.y - f.y); if (d < bd) { bd = d; best = r; } }
  return best;
}
function carrierTick(f, dt) {
  const cap = sackSize(f.c);
  if (f.st === 'haul') {
    const rv = f.site ? M.folk.find(r => r.id === f.site && r.st === 'load') : null;
    if (f.site && !rv) f.site = 0;
    const tx = rv ? rv.x - rv.face * 9 : HATCH.x, ty = rv ? rv.y + 3 : HATCH.y;
    if (!stepTo(f, tx, ty, walkSpeed(), dt)) return;
    f.c.n += f.hold.length;
    if (rv) { for (const k of f.hold) rv.hold.push(k); EV.push({ t: 'tip', x: rv.x, y: rv.y }); }
    else { for (const k of f.hold) collect(k, HATCH.x, HATCH.y - 6); }
    f.hold.length = 0; f.site = 0; f.st = 'idle'; f.think = 0.3; return;
  }
  if (f.nug) {
    const q = f.nug;
    if (q.dead || q.by !== f.id) { f.nug = null; return; }
    if (Math.hypot(q.x - f.x, q.y - f.y) > rakeR()) { stepTo(f, q.x, q.y, walkSpeed(), dt); return; }
    f.mv = false; f.sw += dt / 0.13;
    if (f.sw >= 1) { f.sw = 0; q.dead = true; f.hold.push(q.k); f.nug = null; EV.push({ t: 'scoop', x: q.x, y: q.y }); }
    return;
  }
  if (f.hold.length >= cap) { const rv = roverNear(f); f.site = rv ? rv.id : 0; f.st = 'haul'; return; }
  f.think -= dt; if (f.think > 0) { f.mv = false; return; }
  let q = findNug(f, haulerWant(f.c) ? _want : null); if (!q && pickOf(f.c) !== 'near') q = findNug(f, null);
  if (q && (Math.hypot(q.x - AIRLOCK.x, q.y - AIRLOCK.y) + Math.hypot(q.x - f.x, q.y - f.y)) / walkSpeed() + 8 > f.air && !f.hold.length) q = null;      // not on what is left in this tank
  if (q) { q.by = f.id; f.nug = q; f.sw = 0; f.wait = 0; return; }
  if (f.hold.length) { const rv = roverNear(f); f.site = rv ? rv.id : 0; f.st = 'haul'; return; }
  f.think = 1; f.wait += 1; if (f.wait > 3) goHome(f);
}
// A rover goes where the nuggets are piling up, far from the Depot, and loads whatever lies within reach of its
// trailer; Carriers working there tip their sacks into it too. Full, or with nothing left to load, it drives home.
const ROVER_REACH = 42;
function roverSite(f) {
  let best = null, bs = 5.5;
  const score = (x, y, extra, id) => {
    if (Math.hypot(x - HATCH.x, y - HATCH.y) < 110) return;
    for (const r of M.folk) if (r !== f && r.role === 'tug' && (r.st === 'out' || r.st === 'load') && Math.hypot(r.sx - x, r.sy - y) < 50) return;
    let n = extra; for (const q of M.nugs) if (!q.dead && Math.hypot(q.x - x, q.y - y) < ROVER_REACH) n++;
    if (n > bs) { bs = n; best = [x, y, id]; }
  };
  for (const b of M.rocks) if (!b.dead) score(b.x, b.y, b.crew ? Math.min(10, b.left * 0.3) : 0, b.id);
  let far = null, fd = 110; for (const q of M.nugs) if (!q.dead) { const d = Math.hypot(q.x - HATCH.x, q.y - HATCH.y); if (d > fd) { fd = d; far = q; } }
  if (far) score(far.x, far.y, 0, 0);
  return best;
}
function roverTick(f, dt) {
  const cap = trailerSize(), sp = roverSpeed(f.c);
  if (f.st === 'park') {
    f.mv = false; f.think -= dt; if (f.think > 0) return; f.think = 1;
    const s = roverSite(f); if (!s) return;
    const b = rockById(s[2]), side = s[0] > 0 ? -1 : 1;
    f.sx = s[0] + (b ? side * (b.r + 28) : 0); f.sy = s[1] + (b ? 8 : 0); f.cx = s[0]; f.cy = s[1]; f.rock = s[2]; f.st = 'out'; return;
  }
  if (f.st === 'out') { if (stepTo(f, f.sx, f.sy, sp, dt)) { f.st = 'load'; f.t = 0; f.wait = 0; } return; }
  if (f.st === 'load') {
    f.mv = false; f.t += dt; f.sw += dt;
    if (f.sw >= 0.25 && f.hold.length < cap) {
      f.sw = 0; let best = null, bd = ROVER_REACH;
      for (const q of M.nugs) { if (q.dead || q.a < 0.45) continue; const d = Math.hypot(q.x - f.cx, q.y - f.cy); if (d < bd) { bd = d; best = q; } }       // whatever lies round the diggings it has parked by
      if (best) { best.dead = true; f.hold.push(best.k); f.wait = 0; EV.push({ t: 'scoop', x: best.x, y: best.y }); }
    }
    const b = rockById(f.rock); f.wait += dt;
    if (f.hold.length >= cap || (f.wait > (b && b.crew ? 14 : 5)) || f.t > 75) { if (f.hold.length) f.st = 'back'; else { f.st = 'park0'; } }
    return;
  }
  if (f.st === 'back') { if (stepTo(f, HATCH.x + 13, HATCH.y + 5, sp, dt)) { f.st = 'tip'; f.sw = 0; f.face = -1; } return; }
  if (f.st === 'tip') {
    f.mv = false; f.sw += dt;
    while (f.sw >= 0.1 && f.hold.length) { f.sw -= 0.1; collect(f.hold.pop(), HATCH.x, HATCH.y - 6); }
    if (!f.hold.length) { f.c.n++; f.st = 'park'; f.think = 0.4; }
    return;
  }
  if (f.st === 'park0') { if (stepTo(f, PARK.x, PARK.y, sp, dt)) { f.st = 'park'; f.think = 2; f.face = -1; } return; }
  f.st = 'park';
}
// A Prospector walks out to the far plain, sweeps a patch with the bleeper, and up comes a lode.
function prospectorTick(f, dt) {
  if (f.st === 'scan') {
    f.mv = false; f.scan += dt; f.sw += dt;
    if (f.sw > 0.8) { f.sw = 0; EV.push({ t: 'bleep', x: f.x, y: f.y, k: f.scan / lodeTime(f.c) }); }
    if (f.scan >= lodeTime(f.c)) {
      const n = boulderSize(true, true), b = newBoulder(f.sx, f.sy, n, true, true); b.fresh = 1; M.rocks.push(b);
      f.c.n++; S.looks++; say(f, 'find', 2.4); EV.push({ t: 'lode', x: b.x, y: b.y, r: b.r }); f.st = 'idle'; f.think = 1.2;
    }
    return;
  }
  if (f.st === 'go') { if (stepTo(f, f.sx - 12, f.sy + 3, walkSpeed(), dt)) { f.st = 'scan'; f.scan = 0; f.sw = 0; f.face = 1; } return; }
  f.think -= dt; if (f.think > 0) { f.mv = false; return; }
  let far = 0; for (const b of M.rocks) if (!b.dead && b.far) far++;
  if (far >= farWanted() + 5) { f.think = 2; f.wait += 2; if (f.wait > 4) goHome(f); return; }
  // the next patch: close to here if this tank will stretch to it, else anywhere on the far plain
  for (let tries = 0; tries < 8; tries++) {
    const p = moonSpot(13, true); if (!p) break;
    const walk = (Math.hypot(p[0] - f.x, p[1] - f.y) + Math.hypot(p[0] - AIRLOCK.x, p[1] - AIRLOCK.y)) / walkSpeed();
    if (walk + lodeTime(f.c) + 6 < f.air) { f.sx = p[0]; f.sy = p[1]; f.st = 'go'; f.wait = 0; return; }
  }
  goHome(f, f.air < airMax() * 0.6 ? 'air' : null);
}
function folkTick(f, dt) {
  if (f.et > 0) { f.et -= dt; if (f.et <= 0) f.em = null; }
  if (f.role === 'tug') { roverTick(f, dt); return; }      // a rover's cab has its own air
  if (f.st === 'in') {                                      // inside, getting a fresh tank: out again when there is something to do
    f.t -= dt; if (f.t > 0) return;
    if (!hasWork(f)) { f.t = 1.5; return; }
    f.air = airMax(); f.st = 'idle'; f.think = 0; f.wait = 0; f.x = AIRLOCK.x + rand(-3, 3); f.y = AIRLOCK.y; EV.push({ t: 'door', x: AIRLOCK.x, y: AIRLOCK.y }); return;
  }
  f.air -= dt;
  if (f.st === 'home') {
    const tx = f.hold.length ? HATCH.x : AIRLOCK.x, ty = f.hold.length ? HATCH.y : AIRLOCK.y;
    if (stepTo(f, tx, ty, walkSpeed() * (f.air < 0 ? 1.25 : 1), dt)) {
      if (f.hold.length) { f.c.n += f.hold.length; for (const k of f.hold) collect(k, HATCH.x, HATCH.y - 6); f.hold.length = 0; return; }
      f.st = 'in'; f.t = REFILL; f.mv = false; EV.push({ t: 'door', x: AIRLOCK.x, y: AIRLOCK.y });
    }
    return;
  }
  if (f.air < homeTime(f) + 5) { downTools(f); goHome(f, 'air'); return; }
  if (siteNow()) { builderTick(f, dt); return; }             // a stage of the ship is going up: every free pair of hands helps there first
  if (BUILDING[f.st]) { downTools(f); f.st = 'idle'; f.think = 1.4; f.wait = 0; f.cheer = 1.4; say(f, 'star', 1.8); return; }      // done! a cheer, and back to work
  if (f.cheer > 0) f.cheer -= dt;
  if (f.role === 'cutter') diggerTick(f, dt);
  else if (f.role === 'hauler') carrierTick(f, dt);
  else if (f.role === 'scout') prospectorTick(f, dt);
  else { f.wait += dt; if (f.wait > 3) goHome(f); }
}
// is there anything out there for this one? (asked at the airlock door)
function hasWork(f) {
  if (siteNow()) return true;
  if (f.role === 'cutter') { for (const b of M.rocks) if (!b.dead && b.crew < rockRoom(b)) return true; return false; }
  if (f.role === 'hauler') { if (f.hold.length) return true; for (const q of M.nugs) if (!q.dead && !q.by) return true; return false; }
  if (f.role === 'scout') { let far = 0; for (const b of M.rocks) if (!b.dead && b.far) far++; return far < farWanted() + 5; }
  return false;
}

// ---------------------------------------------------------------- the building site
// A stage of the ship that has been paid for is put up by hand, the way a barn is raised back home. Everyone on foot
// downs tools, fetches a hull plate from the Depot, carries it to the pad and hammers it on, then goes for another.
// More hands, sooner done. Rover Drivers stay with their rovers.
// where the builders stand: at either side of the ship and by its feet, so that the work itself can be seen
const SITE_AT = [[-25, 8], [27, 13], [-27, 15], [24, 21], [-24, 22], [19, 27], [-19, 27], [9, 29], [-9, 29]];
const BUILDING = { fetch: 1, carry: 1, build: 1 }, PLATE_HITS = 8, SITE_SPOTS = SITE_AT.length, FIG_SPOT = [0, 31];
const siteSpot = n => SITE_AT[n % SITE_SPOTS];
function downTools(f) { f.plate = false; f.bslot = -1; f.hits = 0; }
function builderTick(f, dt) {
  if (!BUILDING[f.st]) { leaveRock(f); dropClaim(f); f.st = 'fetch'; f.plate = false; f.bslot = -1; }
  if (f.st === 'fetch') {                                   // to the Depot for a plate (and to empty a sack, if there is one)
    if (!stepTo(f, HATCH.x + 2 + (f.id % 3) * 2, HATCH.y + 2, walkSpeed(), dt)) return;
    if (f.hold.length) { f.c.n += f.hold.length; for (const k of f.hold) collect(k, HATCH.x, HATCH.y - 6); f.hold.length = 0; }
    const used = {}; for (const q of M.folk) if (q !== f && BUILDING[q.st] && q.bslot >= 0) used[q.bslot] = 1;
    let n = 0; for (let i = 0; i < SITE_SPOTS && used[n]; i++) n = (n + 1) % SITE_SPOTS;
    f.bslot = n; f.plate = true; f.st = 'carry'; return;
  }
  const p = siteSpot(f.bslot);
  if (f.st === 'carry') { if (stepTo(f, p[0], p[1], walkSpeed() * 0.9, dt)) { f.st = 'build'; f.sw = 0; f.hit = false; f.hits = 0; f.plate = false; f.face = p[0] > 2 ? -1 : 1; } return; }
  f.mv = false; f.sw += dt / SWING;                         // hammering it on
  if (!f.hit && f.sw >= 0.55) { f.hit = true; f.hits++; if (siteWork(1, f.x + f.face * 6, f.y - 5, f.face)) return; }
  if (f.sw >= 1) { f.sw -= 1; f.hit = false; if (f.hits >= PLATE_HITS) { f.st = 'fetch'; f.hits = 0; } }
}

// ---------------------------------------------------------------- Foreman Fig
// That is you. Tap a boulder and Fig walks over and sets about it with the hammer, and the crew take the flag on it to
// mean "this one first". Tap the ground and Fig walks there.
function figGo(x, y) {
  const F = M.fig, b = rockAt(x, y);
  if (!b && siteNow() && Math.hypot(x, y) < 26) { F.rock = 0; F.st = 'site'; F.auto = false; return null; }       // tap the ship going up, and Fig lends a hand
  if (b) { M.flag = b.id; F.rock = b.id; F.st = 'go'; F.auto = false; EV.push({ t: 'flag', x: b.x, y: b.y }); return b; }
  F.rock = 0; F.st = 'walk'; F.tx = clamp(x, -MOON_R, MOON_R); F.ty = clamp(y, HORIZON + 6, MOON_R); return null;
}
function figTick(dt) {
  const F = M.fig; let b = rockById(F.rock);
  if (F.cheer > 0) F.cheer -= dt;
  if (F.st === 'site') {                                    // hammering at the ship: the foreman is worth a couple of hands
    if (!siteNow()) { F.st = 'idle'; F.think = 1.6; F.cheer = 1.4; F.mv = false; return; }
    const p = FIG_SPOT;
    if (Math.hypot(F.x - p[0], F.y - p[1]) > 1 && !stepTo(F, p[0], p[1], walkSpeed() * 1.25, dt)) return;
    F.mv = false; F.face = 1; F.sw += dt / SWING;
    if (!F.hit && F.sw >= 0.55) { F.hit = true; siteWork(1, F.x + 6, F.y - 5, 1); }
    if (F.sw >= 1) { F.sw -= 1; F.hit = false; }
    return;
  }
  if (F.st === 'walk') { if (stepTo(F, F.tx, F.ty, walkSpeed() * 1.25, dt)) F.st = 'idle'; return; }
  if (!b) {
    F.mv = false; if (F.rock) { F.rock = 0; F.st = 'idle'; F.think = 0.6; }
    F.think -= dt; if (F.think > 0) return; F.think = 0.8;
    if (siteNow()) { F.st = 'site'; F.auto = true; return; }             // nothing in hand and the ship going up: to the pad
    // nothing in hand: the nearest boulder within a short walk will do
    let best = null, bd = 95; for (const q of M.rocks) if (!q.dead) { const d = Math.hypot(q.x - F.x, q.y - F.y); if (d < bd) { bd = d; best = q; } }
    if (best) { F.rock = best.id; F.st = 'go'; F.auto = true; }
    return;
  }
  const side = F.x < b.x ? -1 : 1, tx = b.x + side * (b.r * 0.72 + 4), ty = b.y + b.r * 0.5 + 6;
  if (F.st !== 'dig' || Math.hypot(F.x - tx, F.y - ty) > 3) {
    if (stepTo(F, tx, ty, walkSpeed() * 1.25, dt)) { F.st = 'dig'; F.sw = 0; F.hit = false; }
    else { F.st = 'go'; return; }
  }
  F.mv = false; F.face = b.x >= F.x ? 1 : -1; F.sw += dt / 0.6;
  if (!F.hit && F.sw >= 0.55) { F.hit = true; digHit(b, 0.6 * figPower(), null, F.x + F.face * 6, F.y - 4); EV.push({ t: 'whack', x: F.x + F.face * 6, y: F.y - 4 }); }
  if (F.sw >= 1) { F.sw -= 1; F.hit = false; }
}

// ---------------------------------------------------------------- the tick
function moonTick(dt) {
  M.t += dt;
  // meteors keep the plain stocked: by turns one near the Dome and one far out, wherever boulders are short
  S.spawnT -= dt;
  if (S.spawnT <= 0) {
    S.spawnT = spawnEvery() * 0.5; M.fallN++;
    const c = countRocks(), near = c[0] < nearWanted(), far = c[1] < farWanted();
    if (near && (M.fallN % 2 || !far)) fallBoulder(false); else if (far) fallBoulder(true);
  }
  for (let n = M.falls.length - 1; n >= 0; n--) {
    const f = M.falls[n]; f.t -= dt;
    if (f.t <= 0) { M.falls.splice(n, 1); f.b.fresh = 1; M.rocks.push(f.b); EV.push({ t: 'land', x: f.b.x, y: f.b.y, r: f.b.r }); }
  }
  for (const b of M.rocks) if (b.fresh > 0) b.fresh = Math.max(0, b.fresh - dt * 1.5);
  for (const q of M.nugs) if (q.a < 1) q.a += dt;
  figTick(dt);
  for (const f of M.folk) folkTick(f, dt);
  // tidy up, and see who has earned a rank
  M.tk -= dt;
  if (M.tk <= 0) {
    M.tk = 0.5;
    let k = 0; for (const b of M.rocks) if (!b.dead) M.rocks[k++] = b; M.rocks.length = k;
    k = 0; for (const q of M.nugs) if (!q.dead) M.nugs[k++] = q; M.nugs.length = k;
    for (const b of M.rocks) b.crew = 0;
    for (const f of M.folk) { if (f.role === 'cutter' && f.rock) { const b = rockById(f.rock); if (b) b.crew++; else f.rock = 0; } }
    for (const f of M.folk) { const c = f.c, rk = rankOf(c); if (rk !== (c.rk || 0)) { c.rk = rk; say(f, 'star', 3); EV.push({ t: 'rank', id: c.id, name: c.name, role: c.role, rk, x: f.x, y: f.y - 14 }); } }
  }
}

// ---------------------------------------------------------------- a new plain, saving
function moonClear() { M.rocks.length = 0; M.nugs.length = 0; M.folk.length = 0; M.falls.length = 0; M.flag = 0; M.rid = 1; M.t = 0; M.fallN = 0; M.tk = 0; M.fig = { x: -14, y: -40, st: 'idle', rock: 0, tx: 0, ty: 0, face: 1, step: 0, mv: false, sw: 0, hit: false, think: 1.5, auto: false, id: 0, cheer: 0 }; }
function moonNew() {
  // a first boulder right by the track, a handful a short walk off, and the big ones far out
  const b0 = newBoulder(-34, 34, 22, false, false); M.rocks.push(b0);
  for (let n = 1; n < nearWanted(); n++) layBoulder(false, false);
  for (let n = farWanted(); n > 0; n--) layBoulder(true, false);
  S.spawnT = 30; makeFolk();
}
const r1 = v => Math.round(v * 10) / 10;
function moonSave() {
  return { rid: M.rid, flag: M.flag, fig: [r1(M.fig.x), r1(M.fig.y)],
    rocks: M.rocks.filter(b => !b.dead).map(b => ({ id: b.id, x: r1(b.x), y: r1(b.y), tot: b.tot, ore: b.ore, seed: b.seed, nm: b.name, far: b.far ? 1 : 0, lode: b.lode ? 1 : 0 })),
    nugs: M.nugs.filter(q => !q.dead).slice(-500).map(q => [r1(q.x), r1(q.y), q.k]),
    held: M.folk.filter(f => f.hold.length).map(f => [f.id, f.hold]) };
}
// o: what moonSave returned. A Moon save from before the crew went on foot (v0.5) has none, and gets a fresh plain.
function moonLoad(o) {
  if (!o || !o.rocks) { moonNew(); return; }
  M.rid = o.rid || 1; M.flag = o.flag || 0;
  if (o.fig) { M.fig.x = o.fig[0]; M.fig.y = o.fig[1]; }
  for (const s of o.rocks) {
    const ore = new Array(NM).fill(0); let left = 0; for (let k = 1; k < NM; k++) { ore[k] = Math.max(0, (s.ore && s.ore[k]) | 0); left += ore[k]; }
    if (left <= 0) continue;
    const b = { id: s.id, x: s.x, y: s.y, tot: Math.max(left, s.tot | 0), left, ore, r: rockR(left), seed: s.seed | 0, name: s.nm || pick(ROCK_NAMES), far: !!s.far, lode: !!s.lode, prog: 0, nk: 1, dead: false, crew: 0, fresh: 0 };
    b.nk = nextKind(b); M.rocks.push(b); if (b.id >= M.rid) M.rid = b.id + 1;
  }
  for (const q of o.nugs || []) if (MATS[q[2]]) M.nugs.push({ x: q[0], y: q[1], k: q[2], a: 1, ox: q[0], oy: q[1], by: 0, dead: false });
  makeFolk();
  for (const h of o.held || []) { const f = M.folk.find(q => q.id === h[0]); if (f && Array.isArray(h[1])) f.hold = h[1].filter(k => MATS[k]); }
}
