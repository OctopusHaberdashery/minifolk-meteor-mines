// checks on the Moon: a new outfit starts on the plain by Dragonmelon Dome, where rocks lie still and fresh ones fall
// as meteors; Tugs drag rocks to the stands by the pad; after level 3 the crew build the ship from the hold; and the
// launch carries the whole outfit out to the belt. Old saves, from before there was a Moon, stay in the belt.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
global.window = global; const store = global.store = {};
global.localStorage = { getItem: k => store[k] || null, setItem(k, v) { store[k] = v; }, removeItem(k) { delete store[k]; } };
const js = f => fs.readFileSync(path.join(__dirname, '..', 'web', f), 'utf8');
vm.runInThisContext(['js/data.js', 'js/sim.js', 'dev/bot.js'].map(js).join('\n;\n') + `
function run(sec, until) { let t = 0; const ev = []; while (t < sec && !(until && until())) { update(STEP); for (const e of EV) ev.push(e.t); EV.length = 0; t += STEP; } run.ev = ev; return t; }
function quiet() { S.spawnT = 1e9; S.deepT = 1e9; }
function moon(lvl, crew) { newGame(1); S.lvl = lvl; S.crew.length = 0; for (const r of crew) addCrew(r); W.bodies.length = 0; W.chunks.length = 0; W.falls.length = 0; makePods(); quiet(); }
function lay(r, x, y, o) { const b = genRock(r, S.lvl, o); b.x = x; b.y = y; addRock(b); return b; }
const apart = () => W.bodies.every((a, i) => W.bodies.every((b, j) => j <= i || Math.hypot(a.x - b.x, a.y - b.y) >= a.r + b.r));
let fails = 0; const check = (name, ok, note) => { console.log((ok ? 'ok   ' : 'FAIL ') + name + (note ? '  ' + note : '')); if (!ok) fails++; };

// 1. where an outfit starts
{ newGame(1);
  const far = W.bodies.filter(b => b.deep), near = W.bodies.filter(b => b.moored);
  check('a new outfit starts on the Moon, at level 1, with no ship begun', S.stage === 'moon' && onMoon() && S.lvl === 1 && S.ship === 0 && !S.shipOn && !shipNow() && !shipReady());
  check('with one rock on a stand by the pad and more out on the plain', near.length === 1 && far.length >= 8, near.length + ' on a stand, ' + far.length + ' far');
  check('every rock lies south of the horizon, on the plain, and clear of the others', W.bodies.every(b => b.y - b.r >= MOON_N - 0.01 && Math.hypot(b.x, b.y) < MOON_R) && apart());
  check('far rocks are bigger the farther out they lie', (() => { const s = far.slice().sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y)), h = s.length >> 1, avg = a => a.reduce((t, b) => t + b.n, 0) / a.length; return avg(s.slice(h)) > avg(s.slice(0, h)); })());
  newGame(-1, true); check('the busy outfit behind the title is out in the belt', S.stage === 'belt' && !onMoon());
  newGame(1, false, 'belt'); check('and a game can still be started in the belt, for the tests', S.stage === 'belt'); }

// 2. on the ground a rock lies where it is
{ newGame(1); quiet(); S.crew.length = 0; makePods();
  const at = W.bodies.map(b => [b.x, b.y, b.a]); run(120);
  check('rocks do not drift or turn on the Moon', W.bodies.length === at.length && W.bodies.every((b, i) => Math.hypot(b.x - at[i][0], b.y - at[i][1]) < 0.01 && Math.abs(b.a - at[i][2]) < 1e-6)); }

// 3. meteors
{ moon(2, []); lay(16, 0, 120);
  const b = spawnRock(false);
  check('a fresh rock for the yard comes down as a meteor', !!b && W.falls.length === 1 && W.bodies.length === 1 && EV.some(e => e.t === 'fall')); EV.length = 0;
  const t = run(5, () => !W.falls.length);
  check('and lands in the yard, off the other rocks', t > 1 && t < 2.5 && W.bodies.length === 2 && run.ev.includes('land') && Math.hypot(b.x, b.y) < WORK_R && b.y - b.r >= MOON_N - 0.01 && apart(), 'after ' + t.toFixed(1) + 's, ' + Math.round(Math.hypot(b.x, b.y)) + ' from the pad');
  const d = spawnDeep(true); run(3);
  check('a far one lands out on the plain, unlooked-at', !!d && d.deep && !d.seen && W.bodies.includes(d) && Math.hypot(d.x, d.y) > FAR_IN && Math.hypot(d.x, d.y) < MOON_R && apart(), Math.round(Math.hypot(d.x, d.y)) + ' from the pad');
  moon(2, []); quiet(); S.spawnT = 1; run(60);
  check('the yard is kept stocked: with nothing loose in it, meteors bring two rocks worth having', W.bodies.filter(b => !b.deep).length === 2, W.bodies.filter(b => !b.deep).length + ' in the yard'); }

// 4. chunks skitter and stop
{ const slide = stage => { newGame(1, false, stage); quiet(); S.crew.length = 0; W.bodies.length = 0; W.chunks.length = 0; makePods(); W.chunks.push({ x: 150, y: 150, vx: 10, vy: 0, k: 1, age: 0 }); run(20); const c = W.chunks[0]; return c ? [c.x - 150, Math.hypot(c.vx, c.vy)] : [1e9, 1e9]; };
  const m = slide('moon'), s = slide('belt');
  check('a loose chunk skitters to a stop on the ground, where in the belt it would drift on', m[1] < 0.5 && m[0] < 60 && s[1] > 3 && s[0] > 100, 'Moon: ' + m[0].toFixed(0) + ' on and stopped; belt: ' + s[0].toFixed(0) + ' on and still going'); }

// 5. Tugs drag a rock in to a stand
{ moon(2, ['tug', 'tug']); const b = lay(20, -120, 330, { rich: 1.5 }); b.deep = true;
  setWant(b, 2); const t = run(600, () => b.moored), ang = Math.atan2(b.y, b.x);
  check('two Tugs drag a far rock in and set it on a stand', b.moored && run.ev.includes('moor') && MOON_BERTHS.some(q => Math.abs(q - ang) < 0.08), 'in ' + Math.round(t) + 's, at ' + (ang * 180 / Math.PI).toFixed(0) + ' degrees');
  run(60); const x = b.x, y = b.y, a = b.a; run(60);              // the Tugs nudge it square on the stand, and then it does not stir
  check('where it settles and stays put, with its back to the horizon', Math.hypot(b.x - x, b.y - y) < 0.1 && Math.abs(b.a - a) < 0.01 && b.y - b.r > HORIZON && Math.abs(Math.hypot(b.x, b.y) - (ST_R + 34 + b.r)) < 1);
  castOff(b); run(15);
  const d = Math.hypot(b.x, b.y) - (ST_R + 34 + b.r); const x2 = b.x, y2 = b.y; run(20);
  check('rolled away, it trundles clear of the stand and stops', !b.moored && d > 40 && b.y - b.r > HORIZON && Math.hypot(b.x - x2, b.y - y2) < 0.5, Math.round(d) + ' clear');
  check('there are three stands, and More Moorings waits for the belt', berths() === 3 && (S.coins = 1e6, !buyUp('mast')) && upLvl('mast') === 0); }

// 6. the ship
{ moon(MOON_LVL, ['cutter']); S.coins = 0;
  const L = levelNow(); for (const k in L.goals) S.prog[k] = L.goals[k]; run(1);
  check('the last level on the Moon leads to the ship, not to the next level', S.lvl === MOON_LVL && S.shipOn && !levelNow() && run.ev.includes('shipon') && !run.ev.includes('level') && S.coins === L.coins && shipNow() === SHIP[0]);
  check('a stage wants everything on its list', !canShip() && !buildShip() && (S.inv = Object.assign({}, SHIP[0].need), S.coins = SHIP[0].coins - 1, !buildShip()) && S.ship === 0);
  S.coins = SHIP[0].coins; S.inv.copper += 7; const ok = buildShip(); EV.length = 0;
  check('and is built out of the hold and the purse', ok && S.ship === 1 && S.coins === 0 && S.inv.copper === 7 && S.inv.pebble === 0 && shipNow() === SHIP[1]);
  S.auto.copper = true; S.auto.tin = true; S.inv = {}; bank('copper', SHIP[1].need.copper + 40); bank('tin', 30);
  check('a thing set to Auto keeps back what the next stage needs, and sells the rest', S.inv.copper === SHIP[1].need.copper && S.inv.tin === 30 && S.coins > 0, 'kept ' + S.inv.copper + ' Copper and ' + S.inv.tin + ' Tin');
  check('the ship cannot leave before she is finished', !launch() && S.stage === 'moon');
  for (let i = 1; i < SHIP.length; i++) { S.inv = Object.assign({}, SHIP[i].need); S.coins = SHIP[i].coins; buildShip(); }
  check('four stages and she is ready', S.ship === SHIP.length && shipReady() && !shipNow() && !canShip() && !levelNow());
  saveGame(); const ld = loadGame(1);
  check('an outfit saved on the Moon opens on the Moon, ship and all', ld && S.stage === 'moon' && S.ship === SHIP.length && shipReady() && W.bodies.every(b => Math.hypot(b.vx, b.vy) < 0.01)); }

// 7. liftoff
{ moon(MOON_LVL, ['cutter', 'hauler', 'tug', 'scout']); lay(20, 0, 150); W.chunks.push({ x: 60, y: 60, vx: 0, vy: 0, k: 1, age: 0 });
  S.shipOn = true; S.ship = SHIP.length; S.coins = 432; S.inv = { pebble: 12, tin: 5 }; S.up.lens = 3; S.crew[0].n = ROLES.cutter.ranks[0] + 5; S.crew[0].rk = 1; S.prog = { tin: 3 };
  const names = S.crew.map(c => c.name + c.role + c.n).join(), t0 = S.playTime; EV.length = 0;
  const ok = launch(), ev = EV.map(e => e.t); EV.length = 0;
  check('the launch takes the outfit out to the belt, at the level after the Moon', ok && S.stage === 'belt' && !onMoon() && S.lvl === MOON_LVL + 1 && ev.includes('arrive') && levelNow() === LEVELS[MOON_LVL] && !S.shipOn);
  check('with its crew and their ranks, its tools, its coins and its hold', S.crew.map(c => c.name + c.role + c.n).join() === names && S.crew[0].rk === 1 && W.pods.length === 4 && S.up.lens === 3 && S.coins === 432 && S.inv.pebble === 12 && S.inv.tin === 5 && Object.keys(S.prog).length === 0);
  check('to a first rock moored beside the ship and a stocked deep belt, the Moon rocks left behind', W.bodies.filter(b => b.moored).length === 1 && W.bodies.filter(b => b.deep).length >= 12 && !W.chunks.length && !W.falls.length && W.bodies.every(b => !b.roll), W.bodies.length + ' rocks');
  run(3); check('Liftoff is stamped in the Logbook, and the belt works as the belt does', !!S.stamps.liftoff && S.launchAt >= t0 && berths() === 3 && (S.coins = 1e6, buyUp('mast')) && berths() === 4 && W.bodies.some(b => Math.hypot(b.vx, b.vy) > 0.01));
  check('and nothing more is built or launched from there', !shipNow() && !shipReady() && !canShip() && !launch()); }

// 8. saves from before there was a Moon
{ newGame(1, false, 'belt'); S.lvl = 7; S.coins = 999; addCrew('tug'); makePods(); run(2); saveGame();
  const o = JSON.parse(store[SAVE_KEY(1)]); delete o.S.stage; delete o.S.ship; delete o.S.shipOn; delete o.S.launchAt; delete o.S.stamps.liftoff; store[SAVE_KEY(1)] = JSON.stringify(o);
  const ok = loadGame(1); run(3);
  check('an older save opens out in the belt, just where it was', ok && S.stage === 'belt' && S.lvl === 7 && S.coins >= 999 && !shipNow() && !shipReady() && levelNow() === LEVELS[6]);
  check('and has its Liftoff stamp without fanfare', !!S.stamps.liftoff && !run.ev.includes('stamp'));
  check('the outfit list knows which outfits are on the Moon', (newGame(2), saveGame(), peekSlot(2).moon === true) && peekSlot(1).moon === false); }

// 9. the whole opening, played by the autoplayer
{ newGame(-1, false, 'moon'); const t0 = Date.now(); let th = 0, moors = 0, falls = 0;
  while (onMoon() && S.playTime < 1.5 * 3600) { update(STEP); for (const e of EV) { if (e.t === 'moor') moors++; if (e.t === 'land') falls++; } EV.length = 0; th -= STEP; if (th <= 0) { th = 1; botThink(); } }
  const min = S.playTime / 60;
  check('the autoplayer gets off the Moon in something like half an hour to an hour', !onMoon() && min > 20 && min < 60, min.toFixed(0) + ' minutes, ' + S.crew.length + ' Minifolk, ' + moors + ' rocks dragged in, ' + falls + ' meteors (' + ((Date.now() - t0) / 1000).toFixed(0) + 's to run)');
  check('having dragged rocks in and seen meteors land along the way', moors >= 5 && falls >= 5); }
console.log(fails ? fails + ' FAILED' : 'all passed'); process.exitCode = fails ? 1 : 0;
`, { filename: 'bundle.js' });
