// How well do the Haulers haul? The same yard every time: three moored rocks with chunks strewn round them, a few
// chunks tucked behind rock and a few sealed inside it, and four Haulers with nobody else about.
// Usage: node dev/haul-test.js [path to another sim.js, to compare]
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
global.window = global; global.localStorage = { getItem: () => null, setItem() { }, removeItem() { } };
const web = path.join(__dirname, '..', 'web'), simPath = process.argv[2] || path.join(web, 'js', 'sim.js');
vm.runInThisContext(fs.readFileSync(path.join(web, 'js', 'data.js'), 'utf8') + '\n;\n' + fs.readFileSync(simPath, 'utf8') + '\n;\n' + fs.readFileSync(path.join(web, 'js', 'moon.js'), 'utf8') + `
let seed = 12345; Math.random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
function yard(nHaul) {
  newGame(1, false, 'belt'); S.lvl = 8; S.crew.length = 0; for (let i = 0; i < nHaul; i++) addCrew('hauler'); S.up.basket = 4; S.up.scoop = 2; S.up.thrust = 2; S.up.bunk = 3;
  W.bodies.length = 0; W.chunks.length = 0; makePods(); S.spawnT = 1e9; S.deepT = 1e9;
  const rocks = [];
  for (let k = 0; k < 3; k++) { const b = genRock(30, 8), an = -Math.PI / 2 + k * TAU / 3, d = ST_R + 34 + b.r; b.x = Math.cos(an) * d; b.y = Math.sin(an) * d; b.va = 0.03; b.moored = true; b.berth = k; if (typeof addRock === 'function') addRock(b); else W.bodies.push(b); rocks.push(b); }
  return rocks;
}
function strew(rocks, n) {
  let made = 0, guard = 0;
  while (made < n && guard++ < n * 50) {
    const b = rocks[made % 3], an = rand(0, TAU), d = b.r * rand(0.75, 1.5), x = b.x + Math.cos(an) * d, y = b.y + Math.sin(an) * d;
    if (W.bodies.some(o => cellAt(o, x, y)) || Math.hypot(x, y) < magnetR() + 6) continue;
    spawnChunk(x, y, rand(-0.3, 0.3), rand(-0.3, 0.3), 1 + ((made * 7) % 9)); made++;
  }
}
// seal a chunk in a little chamber in the middle of each rock, where nothing can get at it
function seal(rocks) { for (const b of rocks) { const i = Math.round(b.cx), j = Math.round(b.cy); for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) b.cells[(j + dj) * b.w + i + di] = 0; b.surfDirty = true; g2w(b, i + 0.5, j + 0.5, _p); spawnChunk(_p[0], _p[1], 0, 0, 9); } }
function left() { let n = 0; for (const c of W.chunks) if (!c.dead) n++; return n; }
function carried() { let n = 0; for (const p of W.pods) n += p.hold.length; return n; }
const rocks = yard(4); strew(rocks, 600); seal(rocks);
const total = left(), marks = {}; let t = 0, done = 0, idleStuck = 0;
while (t < 600) {
  update(STEP); EV.length = 0; t += STEP;
  for (const s of [60, 120, 180, 300]) if (!marks[s] && t >= s) marks[s] = total - left() - carried();
  if (!done && left() <= 3 && carried() === 0) done = t;
  // a Hauler is stuck if it has hung about one spot away from the station for over four seconds without picking anything up
  for (const p of W.pods) {
    if (!p.an || Math.hypot(p.x - p.an.x, p.y - p.an.y) > 10 || p.hold.length !== p.an.h || Math.hypot(p.x, p.y) < ST_R + 14) p.an = { x: p.x, y: p.y, h: p.hold.length, t: 0 };
    else if ((p.an.t += STEP) > 4) idleStuck += STEP;
  }
}
console.log(JSON.stringify({ chunks: total, homeBy: marks, allHomeAfter: done ? Math.round(done) + 's' : 'never', left: left(), stuckSeconds: Math.round(idleStuck), lost: S.lost, skipped: S.skips || 0, pods: W.pods.map(p => p.st + (p.ch ? '>chunk' : '')).join(' ') }));
const fails = [];
if (!done || done > 150) fails.push('the yard was not cleared in 150 s');
if (idleStuck > 5) fails.push('Haulers spent ' + Math.round(idleStuck) + ' s stuck');
// ---- orders: every Hauler told to fetch rubies should have the rubies home far sooner than Haulers left to themselves
// (a Hauler whose rubies are all spoken for by the others takes what else is handy, so other kinds do come home too)
function rubyRun(pick) {
  seed = 777; const rk = yard(4); strew(rk, 600); const RUBY = MAT.ruby.i; for (const c of S.crew) c.pick = pick;
  const about = () => { let n = 0; for (const c of W.chunks) if (!c.dead && c.k === RUBY && c.skipT <= W.t) n++; for (const p of W.pods) for (const q of p.hold) if (q === RUBY) n++; return n; };
  const rubies = about(); let tt = 0; while (tt < 200 && about() > 0) { update(STEP); EV.length = 0; tt += STEP; }
  return { rubies, t: tt };
}
{ const free = rubyRun('near'), told = rubyRun('ruby'); let tt = 0; while (tt < 60) { update(STEP); EV.length = 0; tt += STEP; }
  console.log(JSON.stringify({ rubies: told.rubies, allRubiesHome: { nearest: Math.round(free.t) + 's', rubyOrders: Math.round(told.t) + 's' }, leftAMinuteLater: left() }));
  if (told.t > free.t * 0.5) fails.push('ruby orders did not bring the rubies home in half the time');
  if (left() > 150) fails.push('Haulers did not go on to other chunks once the rubies were gone');
  // orders are kept in a save, and an ore that leaves the goal turns into "what the goal needs"
  S.crew[0].pick = 'gold'; S.crew[1].pick = 'near'; S.crew[2].pick = 'goal'; const st = {}; global.localStorage = { getItem: k => st[k] || null, setItem(k, v) { st[k] = v; }, removeItem(k) { delete st[k]; } };
  saveGame(); loadGame(1); const back = S.crew.map(c => c.pick).join(','); if (back !== 'gold,near,goal,ruby') fails.push('orders not kept in a save: ' + back);
  S.lvl = 10; S.prog = {}; tidyPicks(); const after = S.crew.map(c => pickOf(c)).join(','); if (after !== 'goal,near,goal,goal') fails.push('orders after the goal changed: ' + after);
  console.log(JSON.stringify({ savedOrders: back, afterGoalChanged: after })); }
console.log(fails.length ? 'FAILED: ' + fails.join('; ') : 'all passed'); process.exitCode = fails.length ? 1 : 0;
`, { filename: 'bundle.js' });
