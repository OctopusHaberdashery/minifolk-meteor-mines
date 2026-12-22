// Pacing test: plays the game with the autoplayer, without a browser.   node dev/run-bot.js [hours]
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
global.window = global;
global.localStorage = { getItem: () => null, setItem() { }, removeItem() { } };
const js = f => fs.readFileSync(path.join(__dirname, '..', 'web', f), 'utf8');
const src = ['js/data.js', 'js/sim.js', 'js/moon.js', 'dev/bot.js'].map(js).join('\n;\n') +
  `\n;newGame(-1); const t0 = Date.now(); const rep = botRun(${+process.argv[2] || 2}); console.log(JSON.stringify(rep, null, 1)); console.log('took ' + ((Date.now() - t0) / 1000).toFixed(1) + 's');`;
vm.runInThisContext(src, { filename: 'meteor-mines-bundle.js' });
