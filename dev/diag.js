// where does the time go late on? plays to a given hour, then samples what everyone is doing for half an hour
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
global.window = global; global.localStorage = { getItem: () => null, setItem() { }, removeItem() { } };
const js = f => fs.readFileSync(path.join(__dirname, '..', 'web', f), 'utf8');
const H = +process.argv[2] || 5;
vm.runInThisContext(['js/data.js', 'js/sim.js', 'js/moon.js', 'dev/bot.js'].map(js).join('\n;\n') + `
newGame(1, false, 'belt'); botRun(${H}, 1 / 30);
const acc = { n: 0, moored: 0, mooredOre: 0, towing: 0, asked: 0, husk: 0, deepSeen: 0, deepOre: 0 }, st = {};
let think = 0; const g0 = Object.assign({}, S.got), t0 = S.playTime;
while (S.playTime - t0 < 1800 && !S.won) {
  update(1 / 30); EV.length = 0; think -= 1 / 30; if (think <= 0) { think = 1; botThink();
    acc.n++;
    for (const b of W.bodies) { if (b.moored) { acc.moored++; acc.mooredOre += b.oreN; acc.husk += b.ore[HUSK]; } if (b.held) acc.towing++; if (b.want) acc.asked++; if (b.deep) { acc.deepOre += b.oreN; if (b.seen) acc.deepSeen++; } }
    for (const p of W.pods) { const k = p.role + ':' + (p.role === 'cutter' || p.role === 'borer' ? (p.beam ? (p.husk ? 'husk' : 'cut') : p.b ? 'fly' : 'idle') : p.role === 'hauler' ? (p.st === 'idle' && !p.ch ? 'idle' : 'busy') : p.b ? p.st : 'idle'); st[k] = (st[k] || 0) + 1; }
  }
}
const per = {}; for (const k in st) per[k] = +(st[k] / acc.n).toFixed(2);
const got = {}; for (const k in S.got) { const d = S.got[k] - (g0[k] || 0); if (d) got[k] = Math.round(d * 2) + '/h'; }
console.log(JSON.stringify({ lvl: S.lvl, light: S.light, berths: berths(), moored: +(acc.moored / acc.n).toFixed(2), oreMoored: Math.round(acc.mooredOre / acc.n), huskMoored: Math.round(acc.husk / acc.n), towing: +(acc.towing / acc.n).toFixed(2), asked: +(acc.asked / acc.n).toFixed(2), deepSeen: +(acc.deepSeen / acc.n).toFixed(1), deepOre: Math.round(acc.deepOre / acc.n), bodies: W.bodies.length, chunks: W.chunks.length }));
console.log(JSON.stringify(per)); console.log(JSON.stringify(got)); console.log(JSON.stringify(S.up), S.crew.map(c => c.role[0]).join(''));
`, { filename: 'bundle.js' });
