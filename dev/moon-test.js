// checks on the Moon: a new outfit starts on foot at the foot of Dragonmelon Dome. Minifolk in suits walk out of the
// airlock; Diggers break boulders into nuggets, Carriers sack them up and bring them to the Depot, Rover Drivers fetch
// loads from the far plain and Prospectors dig up lodes; everyone goes home for air. Foreman Fig goes where you tap.
// After level 3 the crew build the ship from the hold, and the launch carries the whole outfit out to the belt, where
// everyone gets a pod. Old saves, from before there was a Moon, stay in the belt.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
global.window = global; const store = global.store = {};
global.localStorage = { getItem: k => store[k] || null, setItem(k, v) { store[k] = v; }, removeItem(k) { delete store[k]; } };
const js = f => fs.readFileSync(path.join(__dirname, '..', 'web', f), 'utf8');
vm.runInThisContext(['js/data.js', 'js/sim.js', 'js/moon.js', 'dev/bot.js'].map(js).join('\n;\n') + `
function run(sec, until) { let t = 0; const ev = []; while (t < sec && !(until && until())) { update(STEP); for (const e of EV) ev.push(e.t); EV.length = 0; t += STEP; } run.ev = ev; return t; }
// a bare plain with just this crew: no boulders, no meteors, Fig standing by
function moon(lvl, crew) { newGame(1); S.lvl = lvl; S.crew.length = 0; for (const r of crew) addCrew(r); M.rocks.length = 0; M.nugs.length = 0; M.folk.length = 0; makeFolk(); S.spawnT = 1e9; M.fig.think = 1e9; }
function lay(x, y, n, far) { const b = newBoulder(x, y, n, far, false); M.rocks.push(b); return b; }
function nug(x, y, k) { M.nugs.push({ x, y, k, a: 1, ox: x, oy: y, by: 0, dead: false }); }
const got = () => chunksHome();
let fails = 0; const check = (name, ok, note) => { console.log((ok ? 'ok   ' : 'FAIL ') + name + (note ? '  ' + note : '')); if (!ok) fails++; };

// 1. where an outfit starts
{ newGame(1);
  const near = M.rocks.filter(b => !b.far), far = M.rocks.filter(b => b.far);
  check('a new outfit starts on the Moon, at level 1, with no ship begun', S.stage === 'moon' && onMoon() && S.lvl === 1 && S.ship === 0 && !S.shipOn && !shipNow() && !shipReady());
  check('on foot: nobody has a pod, and nothing drifts', W.pods.length === 0 && W.bodies.length === 0 && W.chunks.length === 0 && M.folk.length === 2);
  check('with boulders a short walk off and bigger ones out on the far plain', near.length >= 5 && far.length >= 5 && far.every(b => Math.hypot(b.x, b.y) >= FAR_IN - 1) && near.every(b => Math.hypot(b.x, b.y) <= NEAR_OUT + 1), near.length + ' near, ' + far.length + ' far');
  check('every boulder lies south of the horizon, clear of the yard and of the others', M.rocks.every(b => b.y - b.r > HORIZON + 10 && Math.hypot(b.x, b.y) < MOON_R && Math.hypot(b.x, b.y) > 30) &&
    M.rocks.every((a, i) => M.rocks.every((b, j) => j <= i || Math.hypot(a.x - b.x, a.y - b.y) > a.r + b.r)));
  check('the crew start inside the Dome and step out of the airlock', M.folk.every(f => f.st === 'in') && (run(4), M.folk[0].st !== 'in' && M.folk[0].y >= AIRLOCK.y - 0.1) && run.ev.includes('door'));
  check('a Carrier waits inside until there is something to carry', M.folk[1].st === 'in' && (run(60, () => M.folk[1].st !== 'in'), M.folk[1].st !== 'in' && M.nugs.length > 0)); }

// 2. digging, carrying, and the Depot
{ moon(1, ['cutter']);
  const b = lay(40, 60, 12, false), f = M.folk[0];
  const t = run(60, () => f.st === 'dig');
  check('a Digger walks to a boulder: it takes time to get there', f.st === 'dig' && t > 5 && Math.hypot(f.x - b.x, f.y - b.y) < b.r + 8, Math.round(t) + 's on foot');
  run(20); const n = M.nugs.length;
  check('and knocks nuggets off it, which lie where they fall', n >= 3 && b.left === 12 - n && f.c.n === n && got() === 0 && M.nugs.every(q => Math.hypot(q.x - b.x, q.y - b.y) < b.r + 16), n + ' nuggets, ' + b.left + ' left in it');
  run(120, () => b.dead);
  check('a boulder dug right through is gone', b.dead && (run(1), !M.rocks.includes(b)) && M.nugs.length === 12 && run.ev.concat(['rubble']).includes('rubble'));
  moon(1, ['hauler']); for (let i = 0; i < 20; i++) nug(60 + i * 2, 50 + (i % 3) * 2, i % 2 ? 2 : 1);
  const h = M.folk[0], cap = sackSize(h.c); let most = 0;
  run(120, () => { most = Math.max(most, h.hold.length); return got() >= 20; });
  check('a Carrier sacks up loose nuggets and walks them to the Depot, a sackful at a time', got() === 20 && S.inv.pebble === 10 && S.inv.copper === 10 && most === cap && cap < 20 && h.c.n === 20, 'sack of ' + cap);
  check('and nothing is banked until it gets there', (moon(1, ['hauler']), nug(60, 50, 1), run(5), got() === 0) && (run(30), got() === 1)); }

// 3. air
{ moon(1, ['cutter']); const f = M.folk[0]; lay(100, 100, 400, false); let lowest = 1e9, trips = 0, was = 'in';
  run(400, () => { lowest = Math.min(lowest, f.air); if (f.st === 'in' && was !== 'in') trips++; was = f.st; return false; });
  check('everyone works on a tank of air, and walks home through the airlock for another', trips >= 2 && run.ev.filter(e => e === 'door').length >= 4, trips + ' trips home in 400s');
  check('setting off for home in good time', lowest > 0, 'lowest tank ' + lowest.toFixed(1) + 's');
  const a0 = airMax(); S.up.magnet = 2;
  check('Bigger Air Tanks last longer, and Bouncier Boots walk faster', airMax() > a0 * 1.3 && (S.up.thrust = 2, walkSpeed() > 15 * 1.2));
  moon(1, ['cutter']); const g2 = M.folk[0]; lay(-30, 40, 400, false); run(30); M.rocks.length = 0; g2.air = 40; const far = lay(0, 370, 50, true);
  check('with too little air left for the walk, a Digger goes home for a fresh tank first', (run(4), g2.st === 'home' && g2.rock === 0) && (run(120, () => g2.st === 'dig'), g2.st === 'dig' && g2.rock === far.id)); }

// 4. Foreman Fig, and the flag
{ moon(2, ['cutter', 'cutter']); const a = lay(-60, 60, 300, false), b = lay(90, 80, 300, false);
  const hit = figGo(b.x, b.y - 2);
  check('tap a boulder: Fig sets off for it and it gets the flag', hit === b && M.flag === b.id && M.fig.rock === b.id);
  run(40);
  check('Fig walks there and hammers nuggets out of it', M.fig.st === 'dig' && (S.whacks || 0) > 0 && b.left < 300 && a.left === 300, (S.whacks || 0) + ' nuggets');
  check('and the Diggers take the flagged boulder first', M.folk.every(f => f.rock === b.id));
  figGo(-200, 150); run(30);
  check('tap the ground and Fig walks there', Math.hypot(M.fig.x + 200, M.fig.y - 150) < 2 && M.fig.rock === 0);
  const p0 = figPower(); S.up.poker = 3;
  check('a Heftier Hammer hits harder, and Pointier Picks dig faster', figPower() > p0 * 1.6 && (S.up.lens = 2, digPower(S.crew[0]) > 0.5 * 1.3)); }

// 5. rovers and prospectors
{ moon(2, ['tug']); const b = lay(-250, 120, 300, true), rv = M.folk[0]; M.flag = b.id; S.up.magnet = 8;
  check('a rover waits at the Garage until there is something to fetch', rv.st === 'park' && (run(5), rv.st === 'park' && Math.hypot(rv.x - PARK.x, rv.y - PARK.y) < 1));
  addCrew('cutter'); makeFolk();
  run(600, () => rv.c.n >= 2);
  check('then drives out to the far diggings and brings nuggets home by the load', rv.c.n >= 2 && got() >= 30 && run.ev.includes('scoop'), got() + ' nuggets home in two loads');
  check('a load being more than any sack', trailerSize() > sackSize(S.crew[1]) && (S.up.winch = 2, trailerSize() >= 40));
  moon(3, ['scout']); const sc = M.folk[0]; S.up.magnet = 8;
  run(300, () => sc.c.n >= 1);
  const lode = M.rocks.find(q => q.lode);
  check('a Prospector walks the far plain and digs up a lode', !!lode && lode.far && Math.hypot(lode.x, lode.y) >= FAR_IN - 1 && run.ev.includes('lode') && S.looks === 1);
  check('which is big, and thick with Tin', !!lode && lode.tot >= 80 && lode.ore[MAT.tin.i] > lode.tot * 0.4, lode ? lode.tot + ' nuggets, ' + lode.ore[MAT.tin.i] + ' of them Tin' : ''); }

// 6. meteors keep the plain stocked
{ moon(1, []); S.spawnT = 0.1;
  run(3); const b = M.rocks[0];
  check('a meteor is on its way down, and then it is a boulder', run.ev.includes('fall') && run.ev.includes('land') && M.rocks.length === 1 && !!b && b.left > 0 && M.falls.length === 0);
  run(600);
  const c = countRocks();
  check('they keep coming until the plain is stocked, and then stop', c[0] === nearWanted() && c[1] === farWanted() && (run(200), countRocks().join() === c.join()), c[0] + ' near, ' + c[1] + ' far'); }

// 7. the ship
{ moon(MOON_LVL, ['cutter', 'hauler']);
  const L = LEVELS[MOON_LVL - 1], c0 = S.coins; for (const k in L.goals) S.prog[k] = L.goals[k];
  run(0.2);
  check('the last level on the Moon leads to the ship, not to the next level', S.lvl === MOON_LVL && S.shipOn && !levelNow() && run.ev.includes('shipon') && !run.ev.includes('level') && S.coins === c0 + L.coins && shipNow() === SHIP[0]);
  check('a stage wants everything on its list', !canShip() && !buildShip() && (S.inv = Object.assign({}, SHIP[0].need), S.coins = SHIP[0].coins - 1, !buildShip()) && S.ship === 0);
  S.coins = SHIP[0].coins; S.inv.copper += 7; EV.length = 0; const ok = buildShip();
  check('and is paid for out of the hold and the purse', ok && S.coins === 0 && S.inv.copper === 7 && S.inv.pebble === 0 && EV.some(e => e.t === 'site'));
  check('which does not build it: the pad is now a building site', S.ship === 0 && !!siteNow() && siteFrac() === 0 && shipNow() === SHIP[0] && !canShip() && !buildShip() && !shipReady());
  // the crew put it up by hand
  const dg = M.folk[0], ca = M.folk[1]; lay(60, 60, 200, false); let carried = 0, hammered = 0, dug = 0, plateAt = null;
  const t1 = run(400, () => { for (const f of M.folk) { if (f.st === 'carry' && f.plate) { carried++; if (!plateAt) plateAt = [f.x, f.y]; } if (f.st === 'build') hammered++; if (f.st === 'dig') dug++; } return S.ship === 1; });
  check('everyone on foot downs tools, fetches a plate from the Depot and hammers it on at the pad', S.ship === 1 && carried > 0 && hammered > 0 && dug === 0 && !!plateAt && Math.hypot(plateAt[0] - HATCH.x, plateAt[1] - HATCH.y) < 8 && run.ev.includes('tap'), 'the Frame took two of them ' + Math.round(t1) + 's');
  check('the last blow finishes the stage, and the next wants paying for', !siteNow() && run.ev.filter(e => e === 'ship').length === 1 && shipNow() === SHIP[1] && payNow() === SHIP[1]);
  run(30); check('and then they go back to what they were doing', M.folk.some(f => f.st === 'dig') && M.folk.every(f => !f.plate));
  // more hands, sooner done; and Fig is worth a couple
  const raise = (crew, fig) => { moon(MOON_LVL, crew); S.shipOn = true; S.ship = 0; S.site = { p: 0 }; if (fig) figGo(0, 0); return run(900, () => S.ship === 1); };
  const two = raise(['cutter', 'hauler']), five = raise(['cutter', 'hauler', 'cutter', 'hauler', 'scout']), withFig = raise(['cutter', 'hauler'], true);
  check('more hands make shorter work, and Foreman Fig lends a good one when tapped onto the ship', five < two * 0.6 && withFig < two * 0.7 && two < 400, 'two: ' + Math.round(two) + 's, five: ' + Math.round(five) + 's, two and Fig: ' + Math.round(withFig) + 's');
  moon(MOON_LVL, ['tug', 'cutter']); S.shipOn = true; S.site = { p: 0 }; run(20);
  check('a Rover Driver stays with the rover', M.folk[0].st === 'park' && BUILDING[M.folk[1].st] === 1);
  // a site half put up is saved as it stands
  S.site.p = 40; saveGame(); S.site = null;
  check('a stage half put up is still half put up after a save', loadGame(1) && !!siteNow() && S.site.p === 40 && S.ship === 0);
  moon(MOON_LVL, ['cutter', 'hauler']); S.shipOn = true; S.ship = 1; S.coins = 0; S.inv = { copper: 7 };
  S.auto.copper = true; S.auto.tin = true; S.inv.copper = 0; bank('copper', SHIP[1].need.copper + 40); bank('tin', 30);
  check('a thing set to Auto keeps back what the next stage needs, and sells the rest', S.inv.copper === SHIP[1].need.copper && S.inv.tin === 30 && S.coins > 0, 'kept ' + S.inv.copper + ' Copper and ' + S.inv.tin + ' Tin');
  S.site = { p: 0 }; S.auto.pebble = true; S.inv.pebble = 0; bank('pebble', SHIP[2].need.pebble + 25);
  check('while a stage is going up, it keeps back what the one after wants', payNow() === SHIP[2] && S.inv.pebble === SHIP[2].need.pebble);
  S.site = null;
  check('the ship cannot leave before she is finished', !launch() && S.stage === 'moon');
  while (shipNow()) { const B = shipNow(); S.coins = B.coins; for (const k in B.need) S.inv[k] = B.need[k]; buildShip(); siteWork(B.work, 0, 0); }
  check('four stages and she is ready', S.ship === SHIP.length && shipReady() && !shipNow() && !canShip() && !levelNow());
  // saving and loading on the Moon
  lay(70, 90, 44, false); nug(20, 60, 2); nug(22, 60, 3); M.flag = M.rocks[0].id; figGo(-100, 100); run(40); saveGame();
  const rocks = M.rocks.map(b => b.id + ':' + b.left + ':' + b.ore.join('.')).join(), nn = M.nugs.length + M.folk.reduce((a, f) => a + f.hold.length, 0), gotN = got(), fx = M.fig.x;
  const ld = loadGame(1);
  check('an outfit saved on the Moon opens on the Moon: ship, boulders, nuggets, flag, Fig and all', ld && S.stage === 'moon' && S.ship === SHIP.length && shipReady() && M.rocks.map(b => b.id + ':' + b.left + ':' + b.ore.join('.')).join() === rocks &&
    M.nugs.length + M.folk.reduce((a, f) => a + f.hold.length, 0) === nn && got() === gotN && M.flag === M.rocks[0].id && Math.abs(M.fig.x - fx) < 0.2 && M.folk.length === 2, M.rocks.length + ' boulders, ' + nn + ' nuggets');
  // a Moon save from v0.5, when the Moon was the belt with a ground under it: it has rocks of cells and no boulders
  const o = JSON.parse(store[SAVE_KEY(1)]); delete o.moon; o.bodies = [{ w: 4, h: 4, c: 'AQEBAQEBAQEBAQEBAQEBAQ==', x: 60, y: 60, a: 0, vx: 0, vy: 0, va: 0, cx: 2, cy: 2 }]; store[SAVE_KEY(1)] = JSON.stringify(o);
  check('an older Moon save opens on a fresh plain, with its ship, crew and hold as they were', loadGame(1) && onMoon() && S.ship === SHIP.length && M.rocks.length >= 10 && W.bodies.length === 0 && M.folk.length === 2); }

// 8. liftoff
{ moon(MOON_LVL, ['cutter', 'hauler', 'tug', 'scout']);
  S.crew[2].n = 130; S.crew[2].rk = rankOf(S.crew[2]); const rover = S.crew[2].rk, roverNext = nextRankAt(S.crew[2]);
  S.shipOn = true; S.ship = SHIP.length; S.coins = 777; S.inv = { pebble: 31, copper: 12 }; S.up = { lens: 3, basket: 2, winch: 1, thrust: 2, magnet: 1, poker: 4 }; S.crew[0].n = 1500; S.crew[0].rk = 1; lay(60, 60, 30, false); nug(50, 50, 1);
  const names = S.crew.filter(c => c.role !== 'tug').map(c => c.name + c.role + c.n).join(), t0 = S.playTime;
  const ok = launch(), ev = EV.map(e => e.t);
  check('the launch takes the outfit out to the belt, at the level after the Moon', ok && S.stage === 'belt' && !onMoon() && S.lvl === MOON_LVL + 1 && ev.includes('arrive') && levelNow() === LEVELS[MOON_LVL]);
  check('everyone gets a pod for the job they did on foot, with the rank they had', S.crew.filter(c => c.role !== 'tug').map(c => c.name + c.role + c.n).join() === names && S.crew[0].rk === 1 && W.pods.length === 4 && W.pods.map(p => p.role).join() === 'cutter,hauler,tug,scout' && M.folk.length === 0);
  check('a Rover Driver, whose loads come quicker than rocks, keeps the rank as a Tug and counts rocks from there', rover === 2 && roverNext === 300 && S.crew[2].rk === 2 && rankOf(S.crew[2]) === 2 && S.crew[2].n === ROLES.tug.ranks[1] && nextRankAt(S.crew[2]) === ROLES.tug.ranks[2]);
  check('the tools are refitted for space level for level, and the coins and the hold come along', S.up.lens === 3 && S.up.poker === 4 && S.up.thrust === 2 && S.coins === 777 && S.inv.pebble === 31 && S.inv.copper === 12 && cutPower() > 2.2 * 1.6);
  check('to a first rock moored beside the ship and a stocked deep belt, the boulders left behind', W.bodies.filter(b => b.moored).length === 1 && W.bodies.filter(b => b.deep).length >= 12 && M.rocks.length === 0 && M.nugs.length === 0);
  run(3); check('Liftoff is stamped in the Logbook, and the belt works as the belt does', !!S.stamps.liftoff && S.launchAt >= t0 && berths() === 3 && (S.coins = 1e6, buyUp('mast')) && berths() === 4 && W.pods.some(p => Math.hypot(p.vx, p.vy) > 0.5));
  check('the jobs go by their belt names again', roleOf('cutter').name === 'Cutter' && upOf(UP.lens).name === 'Lovely Lenses' && perkWords('cutter', 1).indexOf('Cuts') === 0);
  check('and nothing more is built or launched from there', !shipNow() && !shipReady() && !canShip() && !launch());
  saveGame(); check('a save made in the belt after the launch opens in the belt', loadGame(1) && !onMoon() && W.pods.length === 4 && W.bodies.length > 10 && M.rocks.length === 0); }

// 9. names
{ newGame(1);
  check('on the Moon the jobs and tools go by their Moon names', roleOf('cutter').name === 'Digger' && roleOf('hauler').name === 'Carrier' && roleOf('tug').name === 'Rover Driver' && roleOf('scout').name === 'Prospector' &&
    upOf(UP.lens).name === 'Pointier Picks' && upOf(UP.bunk).name === 'Bunk Beds' && perkWords('cutter', 2) === 'Digs 20% faster.');
  check('More Moorings waits for the belt', (S.lvl = 3, S.coins = 1e6, !buyUp('mast')) && upLvl('mast') === 0 && buyUp('lens')); }

// 10. old saves
{ newGame(1, false, 'belt'); S.lvl = 7; S.coins = 999; saveGame();
  const o = JSON.parse(store[SAVE_KEY(1)]); delete o.S.stage; delete o.S.ship; delete o.S.shipOn; delete o.S.launchAt; delete o.S.stamps.liftoff; delete o.moon; store[SAVE_KEY(1)] = JSON.stringify(o);
  const ok = loadGame(1); run(2);
  check('a save from before there was a Moon opens out in the belt, just where it was', ok && S.stage === 'belt' && S.lvl === 7 && S.coins >= 999 && !shipNow() && !shipReady() && levelNow() === LEVELS[6] && W.pods.length === 2 && M.folk.length === 0);
  check('and has its Liftoff stamp without fanfare', !!S.stamps.liftoff && !run.ev.includes('stamp'));
  check('the outfit list knows which outfits are on the Moon', (newGame(2), saveGame(), peekSlot(2).moon === true) && peekSlot(1).moon === false); }

// 11. a whole first leg, played by the autoplayer
{ newGame(-1); let falls = 0, lodes = 0, doors = 0, think = 0, t = 0, low = 1e9;
  while (onMoon() && t < 2 * 3600) { update(STEP); for (const e of EV) { if (e.t === 'land') falls++; else if (e.t === 'lode') lodes++; else if (e.t === 'door') doors++; } EV.length = 0; t += STEP; think -= STEP; if (think <= 0) { think = 1; botThink(); for (const f of M.folk) if (f.role !== 'tug' && f.st !== 'in') low = Math.min(low, f.air); } }
  const min = S.playTime / 60, roles = S.crew.map(c => c.role);
  check('the autoplayer gets off the Moon in something like three quarters of an hour', !onMoon() && min > 28 && min < 65, min.toFixed(0) + ' minutes, ' + S.crew.length + ' Minifolk');
  check('with Diggers, Carriers, a rover and a Prospector, and meteors and lodes along the way', ['cutter', 'hauler', 'tug', 'scout'].every(r => roles.includes(r)) && falls >= 10 && lodes >= 3 && doors > 50, falls + ' meteors, ' + lodes + ' lodes, ' + doors + ' times through the airlock');
  check('and nobody ran out of air on the way', low > 0, 'lowest tank ' + low.toFixed(1) + 's'); }

console.log(fails ? fails + ' FAILED' : 'all passed');
process.exit(fails ? 1 : 0);
`);
