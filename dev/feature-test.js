// checks on the v0.2 features: more Tugs bring a big rock sooner, Hard Husk is slow for plain lasers and quick for a
// Borer, a Pop cracks a rock into pieces, and a save keeps moorings, orders and names
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
global.window = global; const store = global.store = {};
global.localStorage = { getItem: k => store[k] || null, setItem(k, v) { store[k] = v; }, removeItem(k) { delete store[k]; } };
const js = f => fs.readFileSync(path.join(__dirname, '..', 'web', f), 'utf8');
vm.runInThisContext(['js/data.js', 'js/sim.js', 'js/moon.js'].map(js).join('\n;\n') + `
function fresh(lvl, crew) { newGame(1, false, 'belt'); S.lvl = lvl; S.crew.length = 0; for (const r of crew) addCrew(r); W.bodies.length = 0; W.chunks.length = 0; makePods(); S.spawnT = 1e9; S.deepT = 1e9; }
function run(sec, until) { let t = 0; while (t < sec && !(until && until())) { update(STEP); EV.length = 0; t += STEP; } return t; }
let fails = 0; const check = (name, ok, note) => { console.log((ok ? 'ok   ' : 'FAIL ') + name + (note ? '  ' + note : '')); if (!ok) fails++; };

// 1. towing: the same big rock, 600 out, with 1, 2 and 4 Tugs
const times = [];
for (const k of [1, 2, 4]) {
  fresh(4, ['tug', 'tug', 'tug', 'tug']);
  const b = genRock(34, 4); b.x = 600; b.y = 0; b.deep = true; b.orbit = 600; addRock(b); setWant(b, k);
  const t = run(4000, () => b.moored); times.push(t);
  console.log('     ' + k + ' Tug' + (k > 1 ? 's' : '') + ': ' + b.mass + ' cells moored after ' + fmtTime(t) + (b.moored ? '' : ' (NOT moored)'));
}
check('more Tugs bring a big rock home sooner', times[0] > times[1] * 1.5 && times[1] > times[2] * 1.5, times.map(t => Math.round(t)).join(' > '));
fresh(4, ['tug']); { const b = genRock(13, 4); b.x = 600; b.y = 0; b.deep = true; b.orbit = 600; addRock(b); setWant(b, 1); const t = run(4000, () => b.moored); check('a small rock comes quickly behind one Tug', t < times[0] / 3, b.mass + ' cells in ' + fmtTime(t)); }

// 2. husk: how long until the ore under it starts coming out
function huskRun(crew, ups) {
  fresh(7, crew); Object.assign(S.up, ups);
  const b = genRock(26, 7, { rich: 1.6, husk: 3 }); b.x = 0; b.y = -(ST_R + 34 + b.r); b.moored = true; b.berth = 0; addRock(b);
  const ore0 = b.oreN, h0 = b.ore[HUSK]; const t = run(1800, () => { let n = 0; for (const o of W.bodies) n += o.oreN; return n < ore0 - 40; });
  return { t, h0, ore0 };
}
const plain = huskRun(['cutter', 'cutter', 'cutter', 'hauler'], { lens: 6 }), prism = huskRun(['cutter', 'cutter', 'cutter', 'hauler'], { lens: 6, pierce: 5 }), bore = huskRun(['cutter', 'cutter', 'borer', 'hauler'], { lens: 6 });
fresh(7, ['cutter', 'cutter', 'cutter', 'hauler']); S.up.lens = 6; { const b = genRock(26, 7, { rich: 1.6 }); b.x = 0; b.y = -(ST_R + 34 + b.r); b.moored = true; b.berth = 0; addRock(b); const o0 = b.oreN; var bare = run(1800, () => b.oreN < o0 - 40); }
console.log('     first 40 ore out: no husk ' + fmtTime(bare) + ' · husk, plain lasers ' + fmtTime(plain.t) + ' · husk, Piercing Prisms 5 ' + fmtTime(prism.t) + ' · husk, one Borer ' + fmtTime(bore.t) + '  (husk cells ' + plain.h0 + ')');
check('husk is hard going for plain lasers', plain.t > bare * 3);
check('Piercing Prisms help', prism.t < plain.t * 0.6);
check('a Borer helps', bore.t < plain.t * 0.6);

// 3. a Pop
fresh(9, ['popper']);
{ const b = genRock(30, 9, { husk: 3 }); b.x = 0; b.y = -(ST_R + 34 + b.r); b.moored = true; b.berth = 0; addRock(b); const n0 = b.n;
  const t = run(120, () => S.splits > 0); run(2);
  check('a Popper cracks a moored husked rock by itself', S.splits >= 2, W.bodies.length + ' pieces after ' + fmtTime(t) + ': ' + W.bodies.map(o => o.n).join(', ') + ' of ' + n0); }

// 4. saving
fresh(5, ['tug', 'tug', 'scout']);
{ const a = genRock(20, 5); a.x = 0; a.y = -(ST_R + 34 + a.r); a.moored = true; a.berth = 0; addRock(a);
  const b = genRock(30, 5, { husk: 2 }); b.x = -500; b.y = 100; b.deep = true; b.orbit = 510; b.seen = false; addRock(b); setWant(b, 2); run(20);
  const snap = () => JSON.stringify(W.bodies.map(o => [o.name, o.n, o.moored, o.berth, o.want, o.deep, o.seen, o.ore[HUSK]]));
  const before = snap(); saveGame(); const bytes = store[SAVE_KEY(1)].length; loadGame(1);
  check('a save keeps names, moorings, orders and husk', before === snap(), bytes + ' bytes'); if (before !== snap()) console.log(before + '\\n' + snap());
  const t = run(3000, () => W.bodies.some(o => o.name === b.name && o.moored)); check('after loading, the Tugs carry on and moor the rock', W.bodies.some(o => o.name === b.name && o.moored), fmtTime(t)); }
// 5. an old save (v0.1 shape) still opens
{ const o = JSON.parse(store[SAVE_KEY(1)]); o.S.v = 1; delete o.S.deepT; delete o.S.moors; o.bodies = o.bodies.slice(0, 1).map(q => ({ w: q.w, h: q.h, c: b64(unrle(unb64(q.c), q.w * q.h)), x: q.x, y: q.y, a: q.a, vx: 0, vy: 0, va: 0, cx: q.cx, cy: q.cy, plans: [] }));
  store[SAVE_KEY(1)] = JSON.stringify(o); const ok = loadGame(1); run(30); check('a v0.1 save opens and the deep belt fills in', ok && W.bodies.length > 8, W.bodies.length + ' rocks'); }
console.log(fails ? fails + ' FAILED' : 'all passed'); process.exitCode = fails ? 1 : 0;
`, { filename: 'bundle.js' });
