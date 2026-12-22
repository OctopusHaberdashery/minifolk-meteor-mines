// does a drawn cut line split a rock, and does a save come back the same?
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
global.window = global; const store = global.store = {};
global.localStorage = { getItem: k => store[k] || null, setItem(k, v) { store[k] = v; }, removeItem(k) { delete store[k]; } };
const js = f => fs.readFileSync(path.join(__dirname, '..', 'web', f), 'utf8');
vm.runInThisContext(['js/data.js', 'js/sim.js', 'js/moon.js'].map(js).join('\n;\n') + `
for (let run = 0; run < 8; run++) {
  newGame(1, false, 'belt'); S.lvl = 3; addCrew('cutter'); makePods(); S.spawnT = 1e9;
  const b = W.bodies[0], n0 = b.n, an = run * 0.7;
  const ok = addPlan(b, b.x - Math.cos(an) * 40, b.y - Math.sin(an) * 40, b.x + Math.cos(an) * 40, b.y + Math.sin(an) * 40);
  let t = 0; while (t < 240 && S.splits === 0) { update(STEP); t += STEP; EV.length = 0; }
  console.log('run', run, 'plan', ok, 'cells', n0, 'split after', t.toFixed(1) + 's', 'bodies', W.bodies.map(x => x.n).join(','), 'plans left', W.bodies.map(x => x.plans.length).join(','));
}
for (let i = 0; i < 300; i++) { update(STEP); EV.length = 0; }
// save, load, compare
const before = { coins: S.coins, lvl: S.lvl, crew: S.crew.length, bodies: W.bodies.map(x => [x.n, +x.x.toFixed(1), +x.y.toFixed(1)]), inv: JSON.stringify(S.inv) };
console.log('saved', saveGame(), 'bytes', store[SAVE_KEY(1)].length);
console.log('peek', JSON.stringify(peekSlot(1)));
loadGame(1);
const after = { coins: S.coins, lvl: S.lvl, crew: S.crew.length, bodies: W.bodies.map(x => [x.n, +x.x.toFixed(1), +x.y.toFixed(1)]), inv: JSON.stringify(S.inv) };
console.log('same after load', JSON.stringify(before) === JSON.stringify(after)); if (JSON.stringify(before) !== JSON.stringify(after)) console.log(JSON.stringify(before), JSON.stringify(after));
for (let i = 0; i < 3000; i++) { update(STEP); EV.length = 0; }
console.log('ran on after load: bodies', W.bodies.length, 'pods', W.pods.map(p => p.role + ':' + p.st).join(' '));
S.seenAt = Date.now() - 3600e3; S.rate = { copper: 0.5, pebble: 1 }; saveGame = saveGame; localStorage.setItem(SAVE_KEY(1), JSON.stringify({ S, bodies: [], chunks: [] })); loadGame(1); console.log('away', JSON.stringify(AWAY));
`, { filename: 'bundle.js' });
