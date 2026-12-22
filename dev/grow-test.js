// checks on the v0.4 features: Minifolk earn ranks and work better for them, the Smelter presses chunks into bars
// (minding the Beacon and Auto), feats earn stamps, the biggest rocks moored are remembered, and old saves still open
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
global.window = global; const store = global.store = {};
global.localStorage = { getItem: k => store[k] || null, setItem(k, v) { store[k] = v; }, removeItem(k) { delete store[k]; } };
const js = f => fs.readFileSync(path.join(__dirname, '..', 'web', f), 'utf8');
vm.runInThisContext(['js/data.js', 'js/sim.js', 'js/moon.js'].map(js).join('\n;\n') + `
function fresh(lvl, crew) { newGame(1, false, 'belt'); S.lvl = lvl; S.crew.length = 0; for (const r of crew) addCrew(r); W.bodies.length = 0; W.chunks.length = 0; makePods(); S.spawnT = 1e9; S.deepT = 1e9; }
function run(sec, until) { let t = 0; const ev = []; while (t < sec && !(until && until())) { update(STEP); for (const e of EV) if (e.t === 'rank' || e.t === 'stamp' || e.t === 'bar') ev.push(e); EV.length = 0; t += STEP; } run.ev = ev; return t; }
function moorRock(r, lvl, o) { const b = genRock(r, lvl, o); b.x = 0; b.y = -(ST_R + 34 + b.r); b.moored = true; b.berth = 0; addRock(b); return b; }
let fails = 0; const check = (name, ok, note) => { console.log((ok ? 'ok   ' : 'FAIL ') + name + (note ? '  ' + note : '')); if (!ok) fails++; };

// 1. ranks: the numbers
{ const c = { role: 'cutter', n: 0, rk: 0 }, at = ROLES.cutter.ranks;
  check('a rank is earned at each of the counts on the role', [0, at[0] - 1, at[0], at[1], at[2], at[2] * 9].map(n => rankOf({ role: 'cutter', n })).join() === '0,0,1,2,3,3');
  check('every role has three ranks to earn and words for them', ROLE_ORDER.every(r => ROLES[r].ranks.length === RANKS.length - 1 && ROLES[r].ranks.every((v, i, a) => !i || v > a[i - 1]) && perkWords(r, 2).length > 5), perkWords('hauler', 3) + ' ' + perkWords('tug', 1)); }

// 2. a Cutter is promoted while it works, once, and says so
fresh(3, ['cutter']);
{ const c = S.crew[0]; c.n = ROLES.cutter.ranks[0] - 3; moorRock(16, 3);
  run(120, () => c.rk > 0); const ev = run.ev.filter(e => e.t === 'rank'); run(20);
  check('a Cutter becomes a Steady Hand at the count, and it is announced once', c.rk === 1 && ev.length === 1 && ev[0].name === c.name && !run.ev.some(e => e.t === 'rank'), c.name + ' after ' + c.n + ' cells'); }

// 3. rank makes the work go faster: the same rock, a Greenhorn against a Belt Legend
// (counted over a fixed minute, on rocks with ore to spare, so a rock running dry cannot muddy it)
function cutRun(rk) { let n = 0; for (let k = 0; k < 4; k++) { fresh(3, ['cutter']); const c = S.crew[0]; c.n = rk ? ROLES.cutter.ranks[rk - 1] : 0; c.rk = rk; const n0 = c.n; moorRock(18, 3, { rich: 2 }); run(60); n += c.n - n0; } return n / 4; }
{ const a = cutRun(0), z = cutRun(3); check('a Belt Legend cuts faster than a Greenhorn', z > a * 1.12, 'cells in a minute: ' + Math.round(a) + ' against ' + Math.round(z)); }
{ fresh(3, ['hauler']); const c = S.crew[0]; const a = basketOf(c); c.rk = 2; check('an Old Hand Hauler carries more', basketOf(c) === a + 2 * ROLES.hauler.step, a + ' -> ' + basketOf(c)); }
function towRun(rk) { fresh(4, ['tug', 'tug']); for (const c of S.crew) { c.n = rk ? ROLES.tug.ranks[rk - 1] : 0; c.rk = rk; } const b = genRock(30, 4); b.x = 500; b.y = 0; b.deep = true; b.orbit = 500; addRock(b); setWant(b, 2); return run(4000, () => b.moored); }
{ const a = towRun(0), z = towRun(3); check('seasoned Tugs bring a rock home sooner', z < a * 0.85, fmtTime(a) + ' against ' + fmtTime(z)); }

// 4. the Smelter
fresh(5, []);
{ S.coins = SMELT.cost - 1; check('the Smelter cannot be built without the coins', !buildSmelter() && !S.smelt.built);
  S.coins = SMELT.cost + 5; S.lvl = SMELT.lvl - 1; check('nor before its level', !buildSmelter()); S.lvl = 5;
  check('it is built once, for its price', buildSmelter() && S.smelt.built && S.coins === 5 && !buildSmelter());
  S.inv = { copper: 20, nickel: 9, pebble: 10 }; const t = run(SMELT.time + 0.5, () => S.barsMade > 0);
  check('it takes the dearest ore first, with grit, and pours a bar', S.bars.nickel === 1 && S.inv.nickel === 9 - SMELT.batch && S.inv.pebble === 10 - SMELT.grit && S.inv.copper >= 20 - SMELT.batch, 'after ' + t.toFixed(1) + 's: ' + JSON.stringify(S.inv) + ' ' + JSON.stringify(S.bars));
  run(SMELT.time * 3);
  check('then the next, and stops when the grit runs out', S.bars.copper === 1 && S.inv.copper === 12 && S.inv.pebble === 2 && !S.smelt.cur && smeltIdle() === 'grit', JSON.stringify(S.inv) + ' ' + JSON.stringify(S.bars));
  const c0 = S.coins, got = sellBars('nickel'); check('a bar sells for half as much again as its ore', got === MAT.nickel.val * SMELT.batch * SMELT.bonus && S.coins === c0 + got && !S.bars.nickel, got + ' coins');
  S.smelt.on.copper = false; S.inv.pebble = 40; run(SMELT.time * 2); check('an ore switched off is left alone, and Plain Pebbles are not pressed unless asked', S.inv.copper === 12 && S.inv.pebble === 40 && smeltIdle() === 'ore');
  for (const m of MATS) if (m) S.smelt.on[m.id] = false; check('with everything switched off it says so', smeltIdle() === 'off');
  S.smelt.on.pebble = true; run(SMELT.time * 2, () => S.bars.pebble >= 1); check('Plain Pebbles press into bricks when asked', S.bars.pebble === 1 && S.inv.pebble === 40 - SMELT.batch - SMELT.grit && barWorth('pebble') === 18);
  S.up.hearth = 3; check('Hotter Hearth pours sooner', Math.abs(smeltTime() - SMELT.time * 0.512) < 1e-9, smeltTime().toFixed(2) + 's a bar'); }
// Auto keeps a little back for the Smelter and sells the rest; bars from an Auto ore sell as they are poured
fresh(5, []);
{ S.smelt.built = true; S.auto.tin = true; S.inv.pebble = 100; const c0 = S.coins; bank('tin', 100);
  check('Auto keeps three bars\\' worth for the Smelter and sells the rest', S.inv.tin === SMELT.batch * 3 && S.coins > c0, S.inv.tin + ' kept');
  const c1 = S.coins; run(SMELT.time + 0.5); check('and the bar sells itself', S.barsMade === 1 && !S.bars.tin && Math.abs(S.coins - c1 - barWorth('tin')) < 1e-6);
  S.smelt.built = false; S.inv.tin = 0; bank('tin', 10); check('with no Smelter, Auto sells everything as before', S.inv.tin === 0); }
// the Beacon's stores are not melted down
fresh(LEVELS.length + 1, []);
{ S.smelt.built = true; const B = lightNow(); S.inv = { pebble: B.need.pebble + 3, nickel: B.need.nickel + SMELT.batch - 1 }; run(SMELT.time * 2);
  check('the Smelter leaves what the Beacon needs', S.barsMade === 0 && S.inv.nickel === B.need.nickel + SMELT.batch - 1 && smeltIdle() === 'beacon');
  S.inv.nickel += 1; S.inv.pebble += 1; run(SMELT.time + 0.5); check('and presses only what is over', S.barsMade === 1 && S.inv.nickel === B.need.nickel && S.inv.pebble === B.need.pebble); }
// the Workshop line waits for the Smelter
fresh(6, []); { S.coins = 1e9; check('Hotter Hearth wants a Smelter first', !buyUp('hearth') && buildSmelter() && buyUp('hearth') && upLvl('hearth') === 1); }

// 5. stamps
fresh(4, ['hauler']);
{ run(2); check('a new outfit has no stamps', stampCount() === 0);
  spawnChunk(ST_R + 4, 0, 0, 0, MAT.copper.i); run(30, () => S.stamps.first); const ev = run.ev.filter(e => e.t === 'stamp');
  check('the first chunk home earns First Find, announced once', !!S.stamps.first && ev.length === 1 && ev[0].id === 'first', ev.map(e => e.name).join());
  run(3); check('a stamp is not given twice', !run.ev.some(e => e.t === 'stamp'));
  check('every stamp has a name, an icon and a test', STAMPS.every(st => st.id && st.name && st.desc && st.ico && typeof st.test() === 'boolean' || st.test() === false || st.test() === true) && new Set(STAMPS.map(st => st.id)).size === STAMPS.length, STAMPS.length + ' stamps'); }
// mooring: the hall of fame, and the Whopper stamp
fresh(8, ['tug', 'tug', 'tug', 'tug', 'tug']); S.up.mast = 3; S.up.winch = 8;
{ const sizes = [14, 42, 20, 16, 24, 18], names = [];
  for (let n = 0; n < sizes.length; n++) { const b = genRock(sizes[n], 8); const a = n * 1.05; b.x = Math.cos(a) * 320; b.y = Math.sin(a) * 320; b.deep = true; b.orbit = 320; addRock(b); names.push([b.name, b.n]); }
  let done = 0; const t = run(6000, () => { for (const b of W.bodies) { if (b.moored && !b.famed) { b.famed = true; done++; castOff(b); b.deep = false; b.x *= 60; b.y *= 60; } else if (!b.moored && !b.famed && !b.want && b.n >= TUG_MIN) setWant(b, 5); } return done >= sizes.length; });
  const top = names.slice().sort((a, b) => b[1] - a[1]).slice(0, 5);
  check('the five biggest rocks moored are remembered, biggest first', S.fame.length === 5 && S.fame.every((f, i) => !i || f.n <= S.fame[i - 1].n) && S.fame[0].nm === top[0][0], S.fame.map(f => f.nm + ' ' + f.n).join(', ') + '  (' + done + ' moored in ' + fmtTime(t) + ')');
  run(2); check('mooring a Whopping rock earns Whopper, and five Tugs on one rock All Together Now', !!S.stamps.whopper === (S.best.moor >= 3200) && S.best.moor >= 3200 && !!S.stamps.five && !!S.stamps.moor1, 'biggest ' + S.best.moor + ', most Tugs ' + S.best.tugs); }

// 6. saving: ranks, the Smelter, bars and stamps all come back
fresh(6, ['cutter', 'hauler']);
{ S.coins = 1e6; buildSmelter(); S.crew[0].n = ROLES.cutter.ranks[1] + 5; S.inv = { gold: 30, pebble: 30 }; S.smelt.on.gold = true; S.smelt.on.silver = false; moorRock(14, 6); run(SMELT.time * 1.5);
  const snap = () => JSON.stringify([S.crew.map(c => [c.name, c.n, c.rk]), S.smelt, S.bars, S.barsMade, S.stamps, S.fame, S.best, S.inv]);
  const before = snap(); saveGame(); loadGame(1);
  check('a save keeps ranks, the Smelter and what is in it, bars and stamps', before === snap() && S.crew[0].rk === 2 && S.smelt.cur === 'gold' && S.bars.gold === 1); if (before !== snap()) console.log(before + '\\n' + snap());
  run(SMELT.time); check('and the bar that was in the furnace is finished after loading', S.bars.gold === 2); }
// 7. a save from before v0.4 opens: ranks and stamps it has already earned are given quietly
{ const o = JSON.parse(store[SAVE_KEY(1)]);
  for (const k of ['smelt', 'bars', 'barsMade', 'stamps', 'fame', 'best', 'huskN', 'pops', 'looks', 'bonkAt']) delete o.S[k];
  for (const c of o.S.crew) delete c.rk; o.S.crew[1].n = ROLES.hauler.ranks[2] + 1; o.S.got = { pebble: 900, copper: 400 }; o.S.moors = 3; o.S.bonks = 2; o.S.playTime = 9000;
  store[SAVE_KEY(1)] = JSON.stringify(o); const ok = loadGame(1), n0 = stampCount(); run(5);
  check('a v0.3 save opens with its ranks worked out', ok && S.crew[0].rk === 2 && S.crew[1].rk === 3 && !S.smelt.built && S.barsMade === 0, S.crew.map(c => c.name + ' ' + RANKS[c.rk]).join(', '));
  check('and is given the stamps it had already earned, without fanfare', !!S.stamps.k1 && !!S.stamps.moor1 && !!S.stamps.bonk && !!S.stamps.legend && !S.stamps.steady && !run.ev.some(e => e.t === 'stamp' || e.t === 'rank') && stampCount() === n0, n0 + ' stamps: ' + Object.keys(S.stamps).join(' ')); }
console.log(fails ? fails + ' FAILED' : 'all passed'); process.exitCode = fails ? 1 : 0;
`, { filename: 'bundle.js' });
