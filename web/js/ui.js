// Minifolk Meteor Mines — everything you tap: the title, the bar along the top, the panels, and pointing at rocks.
'use strict';

const $ = id => document.getElementById(id);
const IS_PC = !!(window.matchMedia && matchMedia('(pointer:fine)').matches) && !/Mobi|Android|iPhone|iPad|iPod/.test(navigator.userAgent);
const UI = { inGame: false, paused: false, panel: null, cut: false, last: {}, hintK: null, hintT: 0, goneT: 0, sel: null, radar: null };
let SET = { sound: 0.7, music: 0.5, quality: null, showFps: false, lastSlot: 0, keepAwake: true, autosave: 20 };

function loadSettings() {
  try { Object.assign(SET, JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}')); } catch (e) { }
  if (!QUALITY[SET.quality]) SET.quality = IS_PC ? 'high' : 'med';
}
function saveSettings() { try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(SET)); } catch (e) { } }
function applySettings() { AUDIO.volumes(); $('fps').classList.toggle('hidden', !SET.showFps); }

// on the Moon a job is shown as a Minifolk in a suit, and a tool as the thing it is down there
const moonIco = k => !onMoon() || !UI.inGame ? k : ROLES[k] ? 'suit_' + k : ICON_MAPS['m_' + k] ? 'm_' + k : k;
const ico = (k, cls) => '<img class="ico ' + (cls || '') + '" src="' + iconURL(moonIco(k)) + '" alt="">';
const faceURL = (role, head) => onMoon() ? folkURL(role, head) : podURL(role, head);
const coin = n => '<span class="cost">' + ico('coin', 'sm') + fmt(n) + '</span>';
function toast(msg, bad, icon) {
  const el = document.createElement('div'); el.className = 'toast' + (bad ? ' bad' : ''); el.innerHTML = (icon ? ico(icon) : '') + '<span>' + msg + '</span>';
  const box = $('toasts'); box.appendChild(el); while (box.children.length > 3) box.firstChild.remove();
  setTimeout(() => el.remove(), 3600);
}
function banner(title, sub, icon) {
  const el = document.createElement('div'); el.className = 'banner big'; el.innerHTML = ico(icon, 'xl') + '<div><b>' + title + '</b><span>' + sub + '</span></div>';
  $('fxl').appendChild(el); setTimeout(() => el.remove(), 2500);
}
function modal(html) { $('modal').innerHTML = '<div class="mbox">' + html + '</div>'; $('modal').classList.remove('hidden'); }
function closeModal() { $('modal').classList.add('hidden'); $('modal').innerHTML = ''; }

// ---------------------------------------------------------------- title
function buildTitleMenu() {
  const last = SET.lastSlot && peekSlot(SET.lastSlot), any = SLOTS.some(s => peekSlot(s));
  $('mainMenu').innerHTML = (last ? '<button class="btn green" data-act="load" data-arg="' + SET.lastSlot + '">Continue</button>' : '') +
    '<button class="btn' + (last ? '' : ' green') + '" data-act="slots">' + (any ? 'Outfits' : 'New outfit') + '</button>' +
    '<button class="btn" data-act="settings">Settings</button><button class="btn" data-act="help">How to play</button>';
  // two on foot, as an outfit starts, and three in the pods it ends up in
  $('logoMinifolks').innerHTML = [['cutter', 'apple', 1], ['hauler', 'lemon', 1], ['tug', 'plum'], ['cutter', 'carrot'], ['hauler', 'lettuce']].map(a => '<img src="' + (a[2] ? folkURL(a[0], a[1]) : podURL(a[0], a[1])) + '" alt="">').join('');
}
function openSlots() {
  let h = '<h2>Your outfits</h2>';
  for (const s of SLOTS) {
    const i = peekSlot(s);
    h += '<div class="card slot">' + (i
      ? ico('cutter', 'lg') + '<div class="grow"><div class="t">Outfit ' + s + ' · Level ' + i.lvl + (i.won ? ' ★' : i.moon ? ' · on the Moon' : '') + '</div><div class="s">' + fmt(i.coins) + ' coins · ' + i.crew + ' Minifolk · ' + fmtTime(i.time) + ' played</div></div>' +
        '<button class="btn green sm" data-act="load" data-arg="' + s + '">Play</button><button class="btn red sm" data-act="del" data-arg="' + s + '">✕</button>'
      : ico('star', 'lg') + '<div class="grow"><div class="t">Outfit ' + s + '</div><div class="s">An empty berth.</div></div><button class="btn green sm" data-act="new" data-arg="' + s + '">Start</button>') + '</div>';
  }
  modal(h + '<div class="btns"><button class="btn" data-act="closeModal">Back</button></div>');
}
function openSettings() {
  const qb = Object.keys(QUALITY).filter(k => k !== 'ultra' || IS_PC).map(k => '<button class="' + (SET.quality === k ? 'on' : '') + '" data-act="setq" data-arg="' + k + '">' + QUALITY[k].name + '</button>').join('');
  modal('<h2>Settings</h2>' +
    '<div class="setrow"><span>Sounds</span><input type="range" min="0" max="100" value="' + Math.round(SET.sound * 100) + '" data-set="sound"></div>' +
    '<div class="setrow"><span>Music</span><input type="range" min="0" max="100" value="' + Math.round(SET.music * 100) + '" data-set="music"></div>' +
    '<div class="setrow"><span>Picture</span><div class="toggle">' + qb + '</div></div>' +
    '<p class="s">Finer pictures cut the rocks into smaller pixels, with more dust and a glow. Chunky is easiest on a battery.</p>' +
    '<div class="setrow"><span>Frame counter</span><div class="toggle"><button class="' + (SET.showFps ? 'on' : '') + '" data-act="fps" data-arg="1">On</button><button class="' + (SET.showFps ? '' : 'on') + '" data-act="fps" data-arg="">Off</button></div></div>' +
    '<div class="btns"><button class="btn green" data-act="closeModal">Done</button></div>');
}
function openHelp() {
  const hold = IS_PC ? 'Hold the mouse button' : 'Hold a finger';
  modal('<h2>How to play</h2><div class="p" style="text-align:left">' +
    '<p><b>Start on the Moon, on foot.</b> A new outfit sets up outside Dragonmelon Dome. You are Foreman Fig: tap a boulder and Fig walks over and sets about it with the hammer, and the flag on it tells the crew to take that one first. Diggers swing picks, Carriers sack up the nuggets and bring them to the Depot, and everyone goes back through the airlock for air now and then. Later, Rover Drivers fetch loads from the far plain and Prospectors dig up buried lodes.</p>' +
    '<p><b>Build the ship.</b> Three levels in, the crew start building a ship on the pad out of what is in the Hold, in four stages. Pay for a stage and everyone on foot downs tools to put it up by hand: plates are carried over from the Depot and hammered on inside the scaffolding, and more hands make shorter work. Tap the ship and Fig joins in. Launch it and the whole outfit moves out to the belt: everyone gets a pod for the job they did on foot, and the tools, coins and hold come along.</p>' +
    '<p><b>Break rocks.</b> Out in the belt, ' + hold.toLowerCase() + ' on a rock and the Poker chips it away. Every rock is made of little cells, and whatever you cut loose really does fly off.</p>' +
    '<p><b>Bring chunks home.</b> Chunks that reach the hopper are yours. Haulers fetch the strays, and Cutters keep cutting while you rest. In <b>Crew</b> you can tell each Hauler what to fetch first: the nearest chunks, whatever the goal still needs, or one ore.</p>' +
    '<p><b>Fetch the big ones.</b> The best rocks turn slowly in the deep belt. Tap one, then ask for Tugs. One Tug can only crawl with a big rock; several together bring it home far sooner. Scouts show what is inside before you commit.</p>' +
    '<p><b>Crack the husks.</b> Later rocks wear Hard Husk that ordinary lasers barely scratch. Borers drill it off, Piercing Prisms help every laser, and a Popper cracks the whole rock open.</p>' +
    '<p><b>Mind the pieces.</b> Cut a rock right through and it comes apart, each piece keeping the spin it had. Out in the belt, a piece that hits the station jams the hopper for a while.</p>' +
    '<p><b>Grow the outfit.</b> Meet a level\'s goals to open new ores, new jobs and new tools. Sell what you haul at the Moon Market, where prices wander.</p>' +
    '<p><b>Keep your old hands.</b> Every Minifolk gets better at the job by doing it. A Greenhorn becomes a Steady Hand, then an Old Hand, then a Belt Legend, each a little quicker or stronger than before. The gold pips over a pod show its rank.</p>' +
    '<p><b>Fire up the Smelter.</b> From level ' + SMELT.lvl + ' the <b>Hold</b> can build a Smelter. It presses ' + SMELT.batch + ' chunks of an ore, with ' + SMELT.grit + ' Plain Pebbles for grit, into a bar worth half as much again, at a price that never wanders.</p>' +
    '<p><b>Fill the Logbook.</b> Feats earn stamps, and the biggest rocks you moor are remembered by name. Tap the goal at the top to see them.</p>' +
    '<p>' + (IS_PC ? 'Drag empty space to look around and roll the wheel to zoom.' : 'Drag empty space to look around and pinch to zoom.') + ' Tap the radar to jump there; Centre swaps between the yard and the whole patch.</p>' +
    '</div><div class="btns"><button class="btn green" data-act="closeModal">Got it</button></div>');
}
function awayNote() {
  if (!AWAY || !AWAY.got || !UI.inGame) { AWAY = null; return; }
  modal('<h2>While you were away</h2><p class="p">The crew kept at it for ' + fmtTime(Math.min(AWAY.sec, 7200)) + ', at an easy pace.</p><div>' +
    Object.keys(AWAY.got).map(k => '<span class="chip">' + ico(k, 'sm') + '+' + fmt(AWAY.got[k]) + '</span>').join('') +
    '</div><div class="btns"><button class="btn green" data-act="closeModal">Lovely</button></div>');
  AWAY = null; UI.last = {};
}

// ---------------------------------------------------------------- the bar along the top, and the tools
const TOOLS = [
  { id: 'crew', name: 'Crew', ico: 'cutter', act: 'panel' }, { id: 'shop', name: 'Workshop', ico: 'shop', act: 'panel' }, { id: 'hold', name: 'Hold', ico: 'hold', act: 'panel' },
  { id: 'cut', name: 'Cut', ico: 'cut', act: 'cut' }, { id: 'fit', name: 'Centre', ico: 'fit', act: 'fit' },
];
function buildHud() {
  $('hCoins').innerHTML = ico('coin') + '<span class="n" id="hCoinN">0</span>';
  $('hMenu').innerHTML = ico('gear');
  $('toolbar').innerHTML = TOOLS.filter(t => t.id !== 'cut' || !onMoon()).map(t => '<button class="btn tool" id="tool_' + t.id + '" data-act="' + t.act + '" data-arg="' + t.id + '">' + ico(t.ico) + '<span>' + t.name + '</span></button>').join('');
  UI.last = {}; UI.hintK = null; $('hint').classList.add('hidden'); UI.sel = null; rockCard();
  if (!UI.radar) { const c = $('radar'); c.width = 72; c.height = 72; UI.radar = c.getContext('2d'); c.addEventListener('click', e => {
    const r = c.getBoundingClientRect(), k = (fieldR() + 60) / 36, x = ((e.clientX - r.left) / r.width * 72 - 36) * k, y = ((e.clientY - r.top) / r.height * 72 - 36) * k;
    if (Math.hypot(x, y) < 70) fitView(); else flyTo(x, y, Math.max(CAM.z, R.z0 * 0.55)); AUDIO.unlock(); AUDIO.ui('tap');
  }); }
}
// the radar: the whole belt in a thumbnail. Each rock is a dot in the colour of the best thing known to be in it.
function radarTick() {
  const g = UI.radar; if (!g) return;
  const moon = onMoon(), k = 36 / (fieldR() + 60), P = (x, y) => [Math.round(36 + x * k), Math.round(36 + y * k)];
  g.fillStyle = '#17102a'; g.fillRect(0, 0, 72, 72);
  if (moon) {                                  // the plain, its horizon, and the Dome standing on it
    const hy = Math.round(36 + HORIZON * k); g.fillStyle = '#5c5780'; g.fillRect(0, hy, 72, 72 - hy); g.fillStyle = '#a8a2c4'; g.fillRect(0, hy, 72, 1);
    g.fillStyle = '#7ec8e0'; g.fillRect(31, hy - 3, 11, 3); g.fillRect(33, hy - 5, 7, 2); g.fillStyle = '#5aa335'; g.fillRect(32, hy - 1, 9, 1);
    const blink = Math.floor(R.t * 3) % 2;
    for (const b of M.rocks) {                 // boulders in the colour of the best thing in them, the crew as bright specks
      if (b.dead) continue; const q = P(b.x, b.y), s = b.r > 11 ? 3 : 2; let top = 1; for (let v = NM - 1; v > 1; v--) if (b.ore[v] > 0) { top = v; break; }
      g.fillStyle = b.id === M.flag && blink ? '#ff8070' : PAL_CSS[top][top === 1 ? 2 : 1]; g.fillRect(q[0] - (s >> 1), q[1] - (s >> 1), s, s);
      if (b === UI.sel) { g.fillStyle = '#ffffff'; g.fillRect(q[0] - 3, q[1] - 3, 7, 1); g.fillRect(q[0] - 3, q[1] + 3, 7, 1); g.fillRect(q[0] - 3, q[1] - 3, 1, 7); g.fillRect(q[0] + 3, q[1] - 3, 1, 7); }
    }
    for (const f of M.falls) if (blink) { const q = P(f.b.x, f.b.y); g.fillStyle = '#ff9a4a'; g.fillRect(q[0] - 1, q[1] - 1, 3, 3); }
    for (const f of M.folk) if (f.st !== 'in') { const q = P(f.x, f.y); g.fillStyle = ROLES[f.role].col; g.fillRect(q[0], q[1], f.role === 'tug' ? 2 : 1, 1); }
    { const q = P(M.fig.x, M.fig.y); g.fillStyle = '#f2c23a'; g.fillRect(q[0], q[1] - 1, 1, 2); }
    g.fillStyle = '#d8463a'; g.fillRect(35, 35, 3, 3); g.fillStyle = '#fbf3df'; g.fillRect(36, 35, 1, 1);
    const hw = R.bw / 2 / CAM.z * k, hh = R.bh / 2 / CAM.z * k, c0 = P(CAM.x, CAM.y), x0 = Math.round(c0[0] - hw), y0 = Math.round(c0[1] - hh), w = Math.max(3, Math.round(hw * 2)), h = Math.max(3, Math.round(hh * 2));
    g.fillStyle = 'rgba(255,255,255,.7)'; g.fillRect(x0, y0, w, 1); g.fillRect(x0, y0 + h - 1, w, 1); g.fillRect(x0, y0, 1, h); g.fillRect(x0 + w - 1, y0, 1, h);
    return;
  }
  g.fillStyle = 'rgba(160,220,255,.35)'; for (let i = 0; i < 28; i++) { const a = i / 28 * TAU; g.fillRect(Math.round(36 + Math.cos(a) * WORK_R * k), Math.round(36 + Math.sin(a) * WORK_R * k), 1, 1); }
  const blink = Math.floor(R.t * 3) % 2;
  for (const b of W.bodies) {
    const q = P(b.x, b.y), s = b.r > 34 ? 3 : b.r > 18 ? 2 : 1; let col = '#6f6888';
    if (b.seen) { let top = b.ore[HUSK] ? HUSK : 1; for (let v = NM - 1; v > 1; v--) if (v !== HUSK && b.ore[v] > 0) { top = v; break; } col = PAL_CSS[top][top === 1 ? 2 : 1]; }
    if (b.want > 0 || (b.tugs.length && !b.moored)) col = blink ? '#9ad870' : '#3f7f25';
    g.fillStyle = col; g.fillRect(q[0] - (s >> 1), q[1] - (s >> 1), s, s);
    if (b === UI.sel) { g.fillStyle = '#ffffff'; g.fillRect(q[0] - 3, q[1] - 3, 7, 1); g.fillRect(q[0] - 3, q[1] + 3, 7, 1); g.fillRect(q[0] - 3, q[1] - 3, 1, 7); g.fillRect(q[0] + 3, q[1] - 3, 1, 7); }
  }
  g.fillStyle = '#d8463a'; g.fillRect(35, 35, 3, 3); g.fillStyle = '#fbf3df'; g.fillRect(36, 35, 1, 1);
  // what the screen is showing
  const hw = R.bw / 2 / CAM.z * k, hh = R.bh / 2 / CAM.z * k, c0 = P(CAM.x, CAM.y), x0 = Math.round(c0[0] - hw), y0 = Math.round(c0[1] - hh), w = Math.max(3, Math.round(hw * 2)), h = Math.max(3, Math.round(hh * 2));
  g.fillStyle = 'rgba(255,255,255,.7)'; g.fillRect(x0, y0, w, 1); g.fillRect(x0, y0 + h - 1, w, 1); g.fillRect(x0, y0, 1, h); g.fillRect(x0 + w - 1, y0, 1, h);
}

// ---------------------------------------------------------------- the rock you have picked
const sizeWord = b => b.n < 400 ? 'Small' : b.n < 1300 ? 'Middling' : b.n < 3200 ? 'Big' : 'Whopping';
function rockState(b) {
  if (b.moored) return b.oreN > 0 ? 'Moored beside the station.' : 'Moored, and nearly spent.';
  const dist = Math.max(0, berthDistGuess(b));
  if (b.held > 0) return b.held + ' of ' + Math.max(b.want, b.tugs.length) + (b.held === 1 && b.tugs.length < 2 ? ' Tug' : ' Tugs') + ' pulling · about ' + fmtTime(dist / towSpeed(b, b.pull || b.held)) + ' to go';
  if (b.tugs.length) return (b.tugs.length === 1 ? 'A Tug is' : b.tugs.length + ' Tugs are') + ' on the way.';
  if (b.want > 0) return roleCount('tug') ? (freeBerth() < 0 && b.berth < 0 ? 'Waiting for a free mooring.' : 'Waiting for a free Tug.') : 'No Tugs in the crew yet.';
  return b.deep ? 'Turning with the deep belt.' : 'Drifting through the yard.';
}
const berthDistGuess = b => Math.hypot(b.x, b.y) - (ST_R + 34 + b.r);
// On the Moon: the boulder you have tapped. What is left in it, who is at it, and the flag that tells the crew to take it first.
const boulderWord = b => b.tot < 34 ? 'Small' : b.tot < 60 ? 'Middling' : b.tot < 85 ? 'Big' : 'Whopping';
function moonCard() {
  const el = $('rock'); let b = UI.sel;
  if (b && (b.dead || b.left === undefined)) b = UI.sel = null;
  if (!b || !UI.inGame) { if (!el.classList.contains('hidden')) { el.classList.add('hidden'); $('hud').classList.remove('has-rock'); } UI.last.rock = null; return; }
  const flagged = M.flag === b.id, key = 'm' + b.id + '|' + (flagged ? 1 : 0);
  if (UI.last.rock !== key) {
    UI.last.rock = key;
    el.innerHTML = '<span class="x" data-act="selx">✕</span><div class="row">' + ico('pebble', 'lg') + '<div class="grow"><div class="t">' + esc(b.name) + '</div><div class="s" data-rk="sub"></div></div></div>' +
      '<div class="ores" data-rk="ores"></div><div class="s st" data-rk="state"></div><div class="rbtns"><button class="btn sm' + (flagged ? ' on' : '') + '" data-act="flag">' + (flagged ? 'Flagged' : 'Flag it') + '</button><button class="btn sm" data-act="look">Look</button></div>';
    el.classList.remove('hidden'); $('hud').classList.add('has-rock');
  }
  const set = (k, t) => { const s = el.querySelector('[data-rk="' + k + '"]'); if (s && s.innerHTML !== t) s.innerHTML = t; };
  const walk = Math.hypot(b.x - AIRLOCK.x, b.y - AIRLOCK.y) / walkSpeed();
  set('sub', boulderWord(b) + (b.lode ? ' lode' : ' boulder') + ' · ' + fmt(b.left) + ' nuggets left · ' + fmtTime(walk) + ' walk from the airlock');
  let ores = ''; for (let v = NM - 1; v > 0; v--) if (b.ore[v] > 0) ores += '<span class="chip">' + ico(MATS[v].id, 'sm') + fmt(b.ore[v]) + '</span>';
  set('ores', ores);
  let n = 0; for (const f of M.folk) if (f.rock === b.id && f.role === 'cutter') n++;
  const fig = M.fig.rock === b.id;
  set('state', (flagged ? 'Flagged: the Diggers take this one first. ' : '') + (n || fig ? (fig ? 'Fig' + (n ? ' and ' : ' is') : '') + (n ? n + (n === 1 ? ' Digger' : ' Diggers') + (fig || n > 1 ? ' are' : ' is') : '') + ' at it.' : walk * 1.6 + 12 > airMax() ? 'A long way on one tank of air.' : b.far ? 'Out on the far plain.' : 'A short walk from the Dome.'));
}
function rockCard() {
  if (onMoon()) { moonCard(); return; }
  const el = $('rock'), b = UI.sel;
  if (b && (b.dead || b.n < FRAG_MIN || b.left !== undefined)) UI.sel = null;
  if (!UI.sel || !UI.inGame) { if (!el.classList.contains('hidden')) { el.classList.add('hidden'); $('hud').classList.remove('has-rock'); } UI.last.rock = null; return; }
  const canFetch = S.lvl >= FETCH_LVL, np = roleCount('popper');
  const key = S.stage + b.id + '|' + b.want + '|' + (b.moored ? 1 : 0) + '|' + (b.seen ? 1 : 0) + '|' + (canFetch ? 1 : 0) + '|' + np + '|' + (b.pop ? 1 : 0) + '|' + (b.ore[HUSK] > 0 ? 1 : 0);
  if (UI.last.rock !== key) {
    UI.last.rock = key;
    let h = '<span class="x" data-act="selx">✕</span><div class="row">' + ico(b.ore[HUSK] > 0 ? 'husk' : 'pebble', 'lg') + '<div class="grow"><div class="t">' + esc(b.name) + '</div><div class="s" data-rk="sub"></div></div></div>' +
      '<div class="ores" data-rk="ores"></div><div class="s st" data-rk="state"></div><div class="rbtns">';
    if (b.moored) h += '<button class="btn sm" data-act="castoff">Cast off</button>';
    else if (canFetch) h += '<div class="stepper"><button class="btn sm" data-act="tugs" data-arg="-1">−</button><span>' + ico('tug', 'sm') + '<b>' + b.want + '</b></span><button class="btn green sm" data-act="tugs" data-arg="1">+</button></div>';
    else h += '<span class="s">Tugs can fetch rocks from level ' + FETCH_LVL + '.</span>';
    if (np) h += '<button class="btn sm' + (b.pop ? ' on' : '') + '" data-act="pop">' + ico('pip', 'sm') + (b.pop ? 'Pip ordered' : 'Pop') + '</button>';
    h += '<button class="btn sm" data-act="look">Look</button></div>' + (!b.moored && canFetch ? '<div class="s" data-rk="eta"></div>' : '');
    el.innerHTML = h; el.classList.remove('hidden'); $('hud').classList.add('has-rock');
  }
  const set = (k, t) => { const s = el.querySelector('[data-rk="' + k + '"]'); if (s && s.innerHTML !== t) s.innerHTML = t; };
  const thick = b.ore[HUSK] > 0;
  set('sub', sizeWord(b) + (thick ? ' husked' : '') + ' rock · ' + fmt(b.n) + ' cells · ' + fmt(Math.max(0, Math.hypot(b.x, b.y) - ST_R)) + ' away');
  let ores = '';
  if (!b.seen) ores = '<span class="s">Nobody has had a proper look yet.' + (roleCount('scout') ? ' A Scout will get to it.' : ' A Scout would know what is inside.') + '</span>';
  else { let shown = 0; for (let v = NM - 1; v > 0 && shown < 5; v--) if (b.ore[v] > 0 && v !== HUSK) { ores += '<span class="chip">' + ico(MATS[v].id, 'sm') + fmt(b.ore[v]) + '</span>'; shown++; } if (thick) ores += '<span class="chip husk">' + ico('husk', 'sm') + fmt(b.ore[HUSK]) + '</span>'; }
  set('ores', ores); set('state', rockState(b));
  if (!b.moored && canFetch) {
    const d = Math.max(0, berthDistGuess(b)), t1 = d / towSpeed(b, 1), n = Math.max(1, b.want);
    set('eta', b.want > 1 ? 'With ' + n + ' Tugs: about ' + fmtTime(d / towSpeed(b, n)) + '. With one: ' + fmtTime(t1) + '.' : 'One Tug would take about ' + fmtTime(t1) + (towSpeed(b, 1) < 1 ? '. More Tugs, more speed.' : '.'));
  }
}
function goalHTML() {
  const req = (k, n, of) => '<div class="req">' + ico(k) + '<span class="n">' + fmt(Math.min(n, of)) + '/' + fmt(of) + '</span><div class="bar' + (n >= of ? ' gold' : '') + '"><i style="width:' + Math.min(100, n / of * 100) + '%"></i></div></div>';
  const L = levelNow();
  if (L) return '<div class="gt">' + ico('star') + '<span>Level ' + S.lvl + ' · ' + L.name + '</span></div><div class="reqs">' + Object.keys(L.goals).map(k => req(k, S.prog[k] || 0, L.goals[k])).join('') + '</div>';
  const Sh = shipNow();
  if (Sh && siteNow()) return '<div class="gt">' + ico('ship') + '<span>The ship · ' + Sh.name + ' is going up</span></div><div class="reqs"><div class="req">' + ico('m_poker') + '<span class="n">' + Math.floor(siteFrac() * 100) + '%</span><div class="bar"><i style="width:' + siteFrac() * 100 + '%"></i></div></div></div>';
  if (Sh) return '<div class="gt">' + ico('ship') + '<span>The ship · ' + Sh.name + '</span></div><div class="reqs">' + Object.keys(Sh.need).map(k => req(k, S.inv[k] || 0, Sh.need[k])).join('') + req('coin', S.coins, Sh.coins) + '</div>';
  if (shipReady()) return '<div class="gt">' + ico('ship') + '<span>The ship is ready to launch!</span></div>';
  const B = lightNow();
  if (B) return '<div class="gt">' + ico('beacon') + '<span>Belt Beacon · ' + B.name + '</span></div><div class="reqs">' + Object.keys(B.need).map(k => req(k, S.inv[k] || 0, B.need[k])).join('') + req('coin', S.coins, B.coins) + '</div>';
  return '<div class="gt">' + ico('beacon') + '<span>The Belt Beacon is lit!</span></div>';
}
function updateHud(dt) {
  const L = UI.last, c = Math.floor(S.coins);
  if (L.coins !== c) { $('hCoinN').textContent = fmt(c); L.coins = c; }
  const lv = levelNow(), B = buildNow();
  const gk = S.stage + S.ship + '|' + S.lvl + '|' + S.light + '|' + (siteNow() ? 's' + Math.floor(siteFrac() * 100) : '') + '|' + (lv ? Object.keys(lv.goals).map(k => S.prog[k] || 0).join(',') : B ? Object.keys(B.need).map(k => S.inv[k] || 0).join(',') + (S.coins >= B.coins) : '');
  if (L.goal !== gk) { $('hGoal').innerHTML = goalHTML(); L.goal = gk; }
  const ak = (S.bonk > 0 ? Math.ceil(S.bonk) : 0) + '|' + (canLight() ? 1 : 0) + (canShip() ? 2 : 0) + (shipReady() && !R.lift ? 4 : 0);
  if (L.alerts !== ak) {
    $('hAlerts').innerHTML = (S.bonk > 0 ? '<div class="pill alert bad">' + ico('warn') + 'Hopper jammed · ' + Math.ceil(S.bonk) + 's</div>' : '') +
      (canLight() ? '<button class="pill alert big" data-act="panel" data-arg="goals">' + ico('beacon') + 'Beacon stage ready</button>' : '') +
      (canShip() ? '<button class="pill alert big" data-act="panel" data-arg="goals">' + ico('ship') + 'Ship stage ready</button>' : '') +
      (shipReady() && !R.lift ? '<button class="pill alert big" data-act="panel" data-arg="goals">' + ico('ship') + 'Ready to launch</button>' : '');
    L.alerts = ak;
  }
  const tk = (UI.cut ? 1 : 0) + '|' + (S.lvl >= CUT_LVL ? 1 : 0) + '|' + UI.panel;
  if (L.tools !== tk) {
    const cb = $('tool_cut'); if (cb) { cb.classList.toggle('on', UI.cut); cb.classList.toggle('poor', S.lvl < CUT_LVL); }
    for (const t of TOOLS) if (t.act === 'panel') $('tool_' + t.id).classList.toggle('on', UI.panel === t.id);
    L.tools = tk;
  }
  hintTick(dt);
}
// a word from the foreman, one thing at a time
function hintTick(dt) {
  let k = null, t = '';
  const tap = IS_PC ? 'Click' : 'Tap';
  if (onMoon()) {                              // the Moon has its own lessons; the belt's come after the launch
    if (!S.seen.n1) { if ((S.whacks || 0) >= 5) S.seen.n1 = 1; else { k = 'n1'; t = 'That is me, in the yellow helmet. ' + tap + ' a <b>boulder</b> and I will walk over and set about it with the hammer.'; } }
    if (!k && S.seen.n1 && !S.seen.n2) { k = 'n2'; t = 'The nuggets lie where they fall. Your <b>Carrier</b> sacks them up and walks them to the Depot, and your <b>Digger</b> keeps digging while you look about. Everyone pops back through the airlock for air.'; }
    else if (!k && !S.seen.h3 && S.seen.n2 && S.crew.length < crewCap() && S.coins >= hireCost('hauler')) { k = 'h3'; t = 'You can afford another pair of hands. Open <b>Crew</b> to hire, or the <b>Workshop</b> to sharpen the tools.'; }
    else if (!k && !S.seen.n3 && S.seen.n2 && S.lvl >= 2) { k = 'n3'; t = 'The boulder I am sent to gets a <b>flag</b>, and the Diggers take a flagged boulder first. The big ones are far out on the plain: drag to look around, or tap the radar.'; }
    else if (!k && !S.seen.n4 && S.lvl >= ROLES.tug.lvl && S.seen.n3) { k = 'n4'; t = '<b>Rover Drivers</b> are in. It is a long walk home from the far plain with a sack. A rover parks by the diggings out there and brings the nuggets back by the load.'; }
    else if (!k && !S.seen.n6 && S.lvl >= ROLES.scout.lvl) { k = 'n6'; t = '<b>Prospectors</b> are in. They walk the far plain with a bleeper and dig up buried <b>lodes</b>: big boulders, thick with Tin.'; }
    else if (!k && !S.seen.m1 && shipNow()) { k = 'm1'; t = 'Time to build the <b>ship</b>. She is made from what is in the <b>Hold</b>, so go easy on the selling. A thing set to Auto keeps back what the next stage needs. Pay for a stage in <b>Goals</b> and everyone downs tools to put it up, plate by plate.'; }
    else if (!k && !S.seen.m2 && shipReady() && !R.lift) { k = 'm2'; t = 'She is ready. Buy what you still want from the Moon, then open <b>Goals</b> and press <b>Launch</b>. Crew, tools, coins and hold all come along.'; }
  }
  else if (!S.seen.m3 && S.launchAt > 0 && S.playTime - S.launchAt < 600) { k = 'm3'; t = 'Welcome to the belt. No more walking: everyone has a <b>pod</b> for the job they did on foot, and my hammer is a laser now, the <b>Poker</b>. Nothing lies still out here. Rocks drift and turn, and a loose piece can bump the station.'; }
  else if (!S.seen.h1) { if (S.poked >= 12) S.seen.h1 = 1; else { k = 'h1'; t = (IS_PC ? 'Hold the mouse button' : 'Hold a finger') + ' on the rock. The <b>Poker</b> will chip it into chunks.'; } }
  if (onMoon() || k) { /* said above */ }
  else if (S.seen.h1 && !S.seen.h2) { k = 'h2'; t = 'Chunks that drift into the station are yours. Your <b>Hauler</b> fetches the strays, and your <b>Cutter</b> keeps chipping while you rest.'; }
  else if (!S.seen.h3 && S.seen.h2 && S.crew.length < crewCap() && S.coins >= hireCost('hauler')) { k = 'h3'; t = 'You can afford another pair of hands. Open <b>Crew</b> to hire, or the <b>Workshop</b> to sharpen the tools.'; }
  else if (!S.seen.h4 && S.lvl >= FETCH_LVL) { k = 'h4'; t = '<b>Tugs</b> fetch rocks. Tap a rock out in the belt, then press <b>+</b> to send Tugs for it. A big rock crawls behind one Tug and comes smartly behind three.'; }
  else if (!S.seen.h5 && S.lvl >= CUT_LVL) { k = 'h5'; t = 'A tool for the belt: <b>Cut</b>. Tap it, then drag across a rock to show the Cutters where to slice. Mind which way the halves tumble!'; }
  else if (!S.seen.h6 && S.lvl >= ROLES.scout.lvl && S.seen.h5) { k = 'h6'; t = 'Far rocks keep their ore under dust. A <b>Scout</b> dusts them off, and the radar then shows each one in the colour of its best ore.'; }
  else if (!S.seen.h7 && S.lvl >= HUSK_LVL) { k = 'h7'; t = 'Some deep rocks now wear <b>Hard Husk</b>. Lasers barely scratch it. Hire a <b>Borer</b>, fit <b>Piercing Prisms</b>, or bump the rock hard enough to chip it.'; }
  else if (!S.seen.h8 && S.lvl >= ROLES.popper.lvl) { k = 'h8'; t = '<b>Poppers</b> are in. Pick a rock and press <b>Pop</b>: it cracks into pieces, husk and all. The pieces go where they please, so mind the station.'; }
  else if (!S.seen.h9 && S.lvl >= SMELT.lvl && !S.smelt.built && S.coins >= SMELT.cost) { k = 'h9'; t = 'We can afford a <b>Smelter</b>. Build it from the <b>Hold</b> and it presses chunks into bars worth half as much again.'; }
  const el = $('hint');
  if (k !== UI.hintK) {
    UI.hintK = k; UI.hintT = 0;
    if (k) { el.innerHTML = '<img class="who" src="' + (onMoon() ? folkURL('fig', 'fig') : podURL('tug', 'fig')) + '" alt=""><span class="x" data-act="hintx">✕</span><b>Foreman Fig</b><br>' + t; el.classList.remove('hidden'); } else el.classList.add('hidden');
  } else if (k) { UI.hintT += dt; if (k !== 'h1' && k !== 'n1' && UI.hintT > 24) S.seen[k] = 1; }
}

// ---------------------------------------------------------------- panels
function unlocksAt(lvl) {
  const out = [];
  for (const m of MATS) if (m && !m.husk && m.lvl === lvl && lvl > 1) out.push((onMoon() ? 'Now in the boulders: ' : 'Now in the rocks: ') + m.name + '.');
  if (lvl === HUSK_LVL) out.push('Some deep rocks now wear Hard Husk.');
  if (lvl === FETCH_LVL && !onMoon()) out.push('Tap a rock in the belt to send Tugs for it.');
  for (const r of ROLE_ORDER) if (ROLES[r].lvl === lvl && lvl > 1) out.push('You can hire ' + roleOf(r).plural + '.');
  for (const u of UPG) if (u.lvl === lvl && lvl > 1 && !(u.belt && onMoon())) out.push('New in the Workshop: ' + upOf(u).name + '.');
  if (lvl === MOON_LVL + 1 && !onMoon() && S.launchAt > 0) out.push('Tap a rock in the belt to send Tugs for it.', 'New in the Workshop: More Moorings.', 'New tool: Cut lines.');
  if (lvl === CUT_LVL && !onMoon()) out.push('New tool: Cut lines.');
  if (lvl === SMELT.lvl) out.push('The Smelter can be built, from the Hold.');
  if (lvl === LEVELS.length + 1) out.push('The crew can start on the Belt Beacon.');
  return out;
}
const PAN = {
  crew: {
    ico: 'cutter', title: 'Crew', sub: () => S.crew.length + ' of ' + crewCap() + ' bunks filled',
    body() {
      let h = ''; const full = S.crew.length >= crewCap();
      const haulers = S.crew.filter(c => c.role === 'hauler'), same = haulers.length && haulers.every(c => pickOf(c) === pickOf(haulers[0])) ? pickOf(haulers[0]) : '';
      for (const r of ROLE_ORDER) {
        const Ro = roleOf(r), lock = S.lvl < Ro.lvl, cost = hireCost(r);
        h += '<div class="card' + (lock ? ' locked' : '') + '"><div class="row">' + ico(r, 'lg') + '<div class="grow"><div class="t">' + Ro.name + ' <span class="s">× ' + roleCount(r) + '</span></div><div class="s">' + (lock ? (onMoon() && Ro.lvl > MOON_LVL ? 'A job for the belt.' : 'Opens at level ' + Ro.lvl + '.') : Ro.desc) + '</div></div>' +
          (lock ? '' : '<button class="btn green sm" data-act="hire" data-arg="' + r + '"' + (full ? '' : ' data-cost="' + cost + '"') + '>' + (full ? 'No bunk free' : 'Hire ' + coin(cost)) + '</button>') + '</div>' +
          // one row to tell every Hauler at once; each has its own row further down
          (r === 'hauler' && haulers.length ? '<div class="row picka"><span class="s">' + (haulers.length > 1 ? 'All fetch' : 'Fetches') + '</span>' + pickRow('all', same) + '</div>' : '') + '</div>';
      }
      h += '<div class="sec">The Minifolk</div>';
      for (const c of S.crew) h += '<div class="card"><div class="row"><img class="ico lg" src="' + faceURL(c.role, c.head) + '" alt=""><div class="grow"><div class="t">' + esc(c.name) + ' <span class="chip rk rk' + (c.rk || 0) + '">' + RANKS[c.rk || 0] + '</span></div>' +
        '<div class="s">' + roleOf(c.role).name + ' · <span data-live="crew:' + c.id + '"></span></div><div class="bar' + (nextRankAt(c) ? '' : ' gold') + '"><i data-bar="rank:' + c.id + '"></i></div><div class="s rkn" data-live="rank:' + c.id + '"></div></div></div>' +
        (c.role === 'hauler' ? pickRow(c.id, pickOf(c)) + '<div class="s pickn">' + pickWords(pickOf(c)) + '</div>' : '') + '</div>';
      return h;
    },
  },
  shop: {
    ico: 'shop', title: 'Workshop', sub: () => 'Better tools for the same Minifolk',
    body() {
      let h = '';
      for (const u of UPG) {
        const need = u.needs === 'smelter' && !S.smelt.built && S.lvl >= u.lvl, wait = u.belt && onMoon(), lock = S.lvl < u.lvl || need || wait, lv = upLvl(u.id), cost = upCost(u.id);
        h += '<div class="card' + (lock ? ' locked' : '') + '"><div class="row">' + ico(u.id, 'lg') + '<div class="grow"><div class="t">' + upOf(u).name + ' <span class="s">' + lv + '/' + u.max + '</span></div><div class="s">' + (wait ? 'Waits for the belt: the ship will have room for more.' : need ? 'Wants a Smelter first. Build one from the Hold.' : lock ? (onMoon() && u.lvl > MOON_LVL ? 'A tool for the belt.' : 'Opens at level ' + u.lvl + '.') : upOf(u).desc) + '</div>' +
          '<div class="bar"><i style="width:' + (lv / u.max * 100) + '%"></i></div></div>' + (lock ? '' : lv >= u.max ? '<span class="chip ok">Done</span>' : '<button class="btn green sm" data-act="up" data-arg="' + u.id + '" data-cost="' + cost + '">' + coin(cost) + '</button>') + '</div></div>';
      }
      return h;
    },
  },
  hold: {
    ico: 'hold', title: 'Hold', sub: () => 'Sell to the Moon Market',
    body() {
      const built = S.smelt.built, early = S.lvl < SMELT.lvl;
      let h = '<p class="p">Prices at the Moon Market wander. Sell when the arrow points up, or set a thing to <b>Auto</b> and it sells itself as it comes in.</p>';
      const recipe = 'Presses ' + SMELT.batch + ' chunks of an ore, with ' + SMELT.grit + ' Plain Pebbles for grit, into a bar. A bar sells for half as much again as its ore, at a price that never wanders.';
      if (built) h += '<div class="card"><div class="row">' + ico('smelter', 'lg') + '<div class="grow"><div class="t">The Smelter</div><div class="s" data-live="smelt"></div><div class="bar gold"><i data-bar="smelt"></i></div></div></div>' +
        '<div class="s rkn">It takes the dearest ore marked <b>Smelt</b>. A thing set to Auto keeps three bars\' worth back for it, and its bars sell as they are poured.</div></div>';
      else h += '<div class="card' + (early ? ' locked' : '') + '"><div class="row">' + ico('smelter', 'lg') + '<div class="grow"><div class="t">The Smelter</div><div class="s">' + (early ? 'Opens at level ' + SMELT.lvl + '.' : recipe) + '</div></div>' +
        (early ? '' : '<button class="btn green sm" data-act="smelter" data-cost="' + SMELT.cost + '">Build ' + coin(SMELT.cost) + '</button>') + '</div></div>';
      for (let k = 1; k < NM; k++) {
        const m = MATS[k]; if (m.husk || (m.lvl > S.lvl && !S.got[m.id])) continue;
        h += '<div class="card"><div class="row">' + ico(m.id, 'lg') + '<div class="grow"><div class="t">' + m.name + '</div><div class="s"><span class="n" data-live="inv:' + m.id + '"></span> in the hold · <span class="n" data-live="price:' + m.id + '"></span> each</div></div>' +
          '<button class="btn sm' + (S.auto[m.id] ? ' on' : '') + '" data-act="auto" data-arg="' + m.id + '">Auto</button><button class="btn gold sm" data-act="sell" data-arg="' + m.id + '">Sell</button></div>' +
          // the bars pressed from it, once there is a Smelter
          (built ? '<div class="row barrow">' + ico('bar_' + m.id) + '<div class="grow s"><span class="n" data-live="bars:' + m.id + '"></span> · <span class="n">' + fmt(barWorth(m.id)) + '</span> each</div>' +
            '<button class="btn sm' + (smeltOn(m.id) ? ' on' : '') + '" data-act="smelt" data-arg="' + m.id + '">Smelt</button><button class="btn gold sm" data-act="sellBars" data-arg="' + m.id + '">Sell</button></div>' : '') + '</div>';
      }
      return h + '<div class="btns"><button class="btn gold" data-act="sellAll">Sell everything · ' + ico('coin', 'sm') + '<span data-live="worth"></span></button></div>' + (buildNow() ? '<p class="s" style="text-align:center">Sell everything keeps back what the next ' + (shipNow() ? 'stage of the ship' : 'Beacon stage') + ' needs.</p>' : '');
    },
  },
  goals: {
    ico: 'star', title: 'Goals', sub: () => levelNow() ? 'Level ' + S.lvl + ' of ' + LEVELS.length + (onMoon() ? ' · on the Moon' : '') : onMoon() ? (shipReady() ? 'Ready to launch' : 'Building the ship') : S.won ? 'All done, and still digging' : 'The Belt Beacon',
    body() {
      let h = ''; const L = levelNow();
      const bar = (k, n, of) => '<div class="hbar">' + ico(k) + '<span class="nm">' + (MAT[k] ? MAT[k].name : 'Coins') + '</span><div class="bar big' + (n >= of ? ' gold' : '') + '"><i style="width:' + Math.min(100, n / of * 100) + '%"></i></div><span class="v n">' + fmt(Math.min(n, of)) + '/' + fmt(of) + '</span></div>';
      const moon = onMoon(), last = moon && S.lvl >= MOON_LVL;         // the last level on the Moon leads to the ship, not to the next level
      if (L) {
        h += '<div class="card"><div class="t">' + L.name + '</div><div class="s">' + (last ? 'Bring these home and the crew can start on the ship.' : 'Bring these home to reach level ' + (S.lvl + 1) + '.') + ' Reward: ' + coin(L.coins) + '</div>' + Object.keys(L.goals).map(k => bar(k, S.prog[k] || 0, L.goals[k])).join('') + '</div>';
        const u = last ? [] : unlocksAt(S.lvl + 1); if (u.length) h += '<div class="sec">Level ' + (S.lvl + 1) + ' brings</div><div class="card">' + u.map(t => '<div class="s">' + t + '</div>').join('') + '</div>';
      }
      if (moon) {
        h += '<div class="sec">The ship</div>';
        if (shipReady()) h += '<div class="card sel"><div class="row">' + ico('ship', 'lg') + '<div class="grow"><div class="t">All aboard?</div><div class="s">She is built and fuelled. Everyone gets a pod for the job they did on foot and keeps their rank, every tool is refitted for space, and the coins and the hold come along. The boulders stay behind, and there is no coming back, so finish up here first.</div></div>' +
          '<button class="btn green" data-act="launch">Launch</button></div></div>';
        else h += '<p class="p">' + (L ? 'After level ' + MOON_LVL + ' the crew build a ship on the pad to take the outfit out to the belt, where the good rocks are.' : 'The crew are building a ship on the pad to take the outfit out to the belt.') + ' She is built from what is in the hold, so do not sell quite everything.</p>';
        SHIP.forEach((B, i) => {
          const done = i < S.ship, now = S.shipOn && i === S.ship, up = now && !!siteNow();
          h += '<div class="card' + (done ? ' sel' : now ? '' : ' locked') + '"><div class="row">' + ico('ship', 'lg') + '<div class="grow"><div class="t">' + (i + 1) + '. ' + B.name.replace(/^the /, 'The ') + (done ? ' ✓' : '') + '</div>' +
            (up ? '<div class="s">Paid for, and going up: <span class="n" data-live="site"></span>. Everyone on foot is at the pad with plates and hammers. Tap the ship and Fig lends a hand.</div><div class="bar"><i data-bar="site"></i></div>' : now ? Object.keys(B.need).map(k => bar(k, S.inv[k] || 0, B.need[k])).join('') + bar('coin', S.coins, B.coins) : '<div class="s">' + Object.keys(B.need).map(k => fmt(B.need[k]) + ' ' + MAT[k].name).join(', ') + ' and ' + fmt(B.coins) + ' coins</div>') + '</div>' +
            (now && !up ? '<button class="btn green sm' + (canShip() ? '' : ' poor') + '" data-act="ship">Build</button>' : '') + '</div></div>';
        });
        h += '<p class="s" style="text-align:center">Out in the belt: ' + (LEVELS.length - MOON_LVL) + ' more levels, eight more ores, and the Belt Beacon.</p>';
      }
      if (!moon) h += '<div class="sec">The Belt Beacon</div>';
      if (L && !moon) h += '<p class="p">When the last level is done, the crew can build a beacon on the station roof to light the whole belt. It is built from what is in the hold, so do not sell quite everything.</p>';
      if (!moon) LIGHT.forEach((B, i) => {
        const done = i < S.light, now = !L && i === S.light;
        h += '<div class="card' + (done ? ' sel' : now ? '' : ' locked') + '"><div class="row">' + ico('beacon', 'lg') + '<div class="grow"><div class="t">' + (i + 1) + '. ' + B.name.replace(/^the /, 'The ') + (done ? ' ✓' : '') + '</div>' +
          (now ? Object.keys(B.need).map(k => bar(k, S.inv[k] || 0, B.need[k])).join('') + bar('coin', S.coins, B.coins) : '<div class="s">' + Object.keys(B.need).map(k => fmt(B.need[k]) + ' ' + MAT[k].name).join(', ') + ' and ' + fmt(B.coins) + ' coins</div>') + '</div>' +
          (now ? '<button class="btn green sm' + (canLight() ? '' : ' poor') + '" data-act="light">Build</button>' : '') + '</div></div>';
      });
      h += '<div class="sec">Logbook</div><div class="tiles">' + [['Chunks home', chunksHome()], ['Rocks moored', S.moors || 0], ['Rocks split', S.splits], ['Coins earned', S.earned], ['Chunks lost', S.lost], ['Time played', fmtTime(S.playTime)],
        ['Bars pressed', S.barsMade], ['Rocks popped', S.pops], ['Hopper jams', S.bonks]]
        .map(a => '<div class="tile"><b>' + (typeof a[1] === 'number' ? fmt(a[1]) : a[1]) + '</b>' + a[0] + '</div>').join('') + '</div>';
      // stamps: the ones earned come first, in the order they were earned
      const got = STAMPS.filter(st => S.stamps[st.id]).sort((a, b) => S.stamps[a.id] - S.stamps[b.id]), todo = STAMPS.filter(st => !S.stamps[st.id]);
      h += '<div class="sec">Stamps · ' + got.length + ' of ' + STAMPS.length + '</div><div class="stamps">' + got.concat(todo).map(st => '<div class="stamp' + (S.stamps[st.id] ? '' : ' off') + '">' + ico(st.ico) +
        '<div class="grow"><div class="t">' + st.name + (S.stamps[st.id] ? ' ✓' : '') + '</div><div class="s">' + st.desc + '</div></div></div>').join('') + '</div>';
      h += '<div class="sec">Hall of fame</div>';
      if (!S.fame.length) h += '<p class="s">The five biggest rocks you moor will be remembered here by name.</p>';
      S.fame.forEach((f, i) => { h += '<div class="card fame"><div class="row"><b class="pl">' + (i + 1) + '</b>' + ico(f.h ? 'husk' : 'pebble') + '<div class="grow"><div class="t">' + esc(f.nm) + '</div><div class="s">' + sizeWord(f) + (f.h ? ' husked' : '') + ' rock · ' + fmt(f.n) + ' cells · moored ' + fmtTime(f.t) + ' in</div></div></div></div>'; });
      return h;
    },
  },
};
// what a Hauler fetches first: the nearest chunks, anything the goal still needs, or one of the goal's ores
function pickRow(who, cur) {
  const b = (k, label, tip) => '<button class="btn sm pick' + (cur === k ? ' green' : '') + '" data-act="pick" data-arg="' + who + ':' + k + '" title="' + tip + '" aria-label="' + tip + '">' + label + '</button>';
  let h = '<div class="picks">' + b('near', 'Nearest', 'Whatever is nearest') + b('goal', ico('star', 'sm') + 'Goal', 'Anything the goal still needs');
  for (const id of goalKinds()) h += b(id, ico(id, 'sm') + (goalShort(id) ? '' : ' ✓'), MAT[id].name + ' only');
  return h + '</div>';
}
function pickWords(pk) {
  return pk === 'near' ? 'Fetches whatever is nearest.' : pk === 'goal' ? 'Fetches what the goal still needs first.' : 'Fetches ' + MAT[pk].name + ' first.';
}
function openPanel(n) { UI.panel = n; $('panel').classList.remove('hidden'); document.body.classList.add('panel-open'); renderPanel(); }
function closePanel() { UI.panel = null; $('panel').classList.add('hidden'); document.body.classList.remove('panel-open'); }
function renderPanel() {
  const P = PAN[UI.panel]; if (!P) return;
  const el = $('panel'), sc = el.querySelector('.pb'), st = sc ? sc.scrollTop : 0;
  el.innerHTML = '<div class="ph">' + ico(P.ico) + '<h2>' + P.title + '<small>' + P.sub() + '</small></h2><button class="btn close" data-act="close">✕</button></div><div class="pb">' + P.body() + '</div>';
  el.querySelector('.pb').scrollTop = st; liveTick();
}
// the numbers in an open panel keep up with the game without the buttons being rebuilt under your finger
function liveTick() {
  if (!UI.inGame || !UI.panel) return;
  const el = $('panel');
  for (const b of el.querySelectorAll('[data-cost]')) b.classList.toggle('poor', S.coins < +b.dataset.cost);
  for (const s of el.querySelectorAll('[data-live]')) {
    const a = s.dataset.live.split(':'); let t = '';
    if (a[0] === 'inv') t = fmt(S.inv[a[1]] || 0);
    else if (a[0] === 'site') t = Math.floor(siteFrac() * 100) + '%';
    else if (a[0] === 'price') { const up = priceTrend(a[1]) > 0; t = price(a[1]).toFixed(1) + (up ? ' <span style="color:#3f7f25">▲</span>' : ' <span style="color:#b03a2a">▼</span>'); }
    else if (a[0] === 'worth') { let w = 0; const B = buildNow(); for (let k = 1; k < NM; k++) { const id = MATS[k].id; w += Math.max(0, (S.inv[id] || 0) - (B && B.need[id] || 0)) * price(id) + (S.bars[id] || 0) * (MATS[k].husk ? 0 : barWorth(id)); } t = fmt(w); }
    else if (a[0] === 'crew') { const c = S.crew.find(x => x.id === +a[1]); if (c) t = fmt(c.n) + ' ' + roleOf(c.role).did; }
    else if (a[0] === 'rank') { const c = S.crew.find(x => x.id === +a[1]); if (c) { const nx = nextRankAt(c), pk = perkWords(c.role, c.rk || 0); t = nx ? (pk ? pk + ' ' : '') + RANKS[(c.rk || 0) + 1] + ' at ' + fmt(nx) + '.' : pk + ' Top of the trade.'; } }
    else if (a[0] === 'bars') { const n = S.bars[a[1]] || 0; t = fmt(n) + ' ' + MAT[a[1]].bar + (n === 1 ? '' : 's'); }
    else if (a[0] === 'smelt') {
      const M = S.smelt, why = M.cur ? '' : smeltIdle();
      t = M.cur ? 'Pressing a ' + MAT[M.cur].bar + ' · one every ' + (Math.round(smeltTime() * 10) / 10) + 's' : why === 'off' ? 'Idle: nothing is marked to smelt.' : why === 'grit' ? 'Waiting for Plain Pebbles: every bar takes ' + SMELT.grit + ' for grit.'
        : why === 'beacon' ? 'Idle: the hold is being kept for the Beacon.' : 'Waiting for ' + SMELT.batch + ' chunks of something to press.';
    }
    if (s.innerHTML !== t) s.innerHTML = t;
  }
  for (const s of el.querySelectorAll('[data-bar]')) {
    const a = s.dataset.bar.split(':'); let f = 0;
    if (a[0] === 'smelt') f = S.smelt.cur ? S.smelt.t / smeltTime() : 0;
    else if (a[0] === 'site') f = siteFrac();
    else if (a[0] === 'rank') { const c = S.crew.find(x => x.id === +a[1]); if (c) { const R0 = ranksOf(c), rk = c.rk || 0, lo = rk ? R0[rk - 1] : 0; f = rk >= R0.length ? 1 : (c.n - lo) / (R0[rk] - lo); } }
    const w = Math.round(clamp(f, 0, 1) * 100) + '%'; if (s.style.width !== w) s.style.width = w;
  }
}

// ---------------------------------------------------------------- what the buttons do
const ACT = {
  load(s) { closeModal(); startGame(+s, false); },
  new(s) { closeModal(); startGame(+s, true); },
  slots() { openSlots(); },
  del(s) { modal('<h2>Scrap outfit ' + s + '?</h2><p class="p">The whole outfit goes, and it cannot be brought back.</p><div class="btns"><button class="btn red" data-act="delYes" data-arg="' + s + '">Scrap it</button><button class="btn" data-act="slots">Keep it</button></div>'); },
  delYes(s) { deleteSlot(+s); if (SET.lastSlot === +s) { SET.lastSlot = 0; saveSettings(); } buildTitleMenu(); openSlots(); },
  settings() { openSettings(); },
  help() { openHelp(); },
  closeModal() { closeModal(); if (UI.inGame) UI.paused = false; },
  menu() {
    UI.paused = true; POKE.on = false;
    modal('<h2>Paused</h2><div class="menu" style="margin:0 auto"><button class="btn green" data-act="closeModal">' + (onMoon() ? 'Back to the Moon' : 'Back to the belt') + '</button><button class="btn" data-act="settings">Settings</button><button class="btn" data-act="help">How to play</button><button class="btn" data-act="quit">Save and leave</button></div>');
  },
  quit() { saveGame(); closeModal(); toTitle(); },
  panel(n) { if (UI.panel === n) closePanel(); else openPanel(n); },
  close() { closePanel(); },
  hire(r) {
    if (S.crew.length >= crewCap()) { AUDIO.ui('no'); toast('Every bunk is taken. Add Bunk Beds in the Workshop.', true, 'bunk'); return; }
    const c = hire(r);
    if (!c) { AUDIO.ui('no'); toast('Not enough coins yet.', true, 'coin'); return; }
    AUDIO.ui('buy'); toast(esc(c.name) + ' has joined as a ' + roleOf(r).name + '.', false, r); renderPanel();
  },
  pick(a) {
    const [who, k] = a.split(':');
    for (const c of S.crew) if (c.role === 'hauler' && (who === 'all' || c.id === +who)) c.pick = k;
    for (const p of W.pods) if (p.role === 'hauler' && (who === 'all' || p.id === +who)) { p.t = 0; p.fall = false; }      // look again straight away
    for (const f of M.folk) if (f.role === 'hauler' && (who === 'all' || f.id === +who)) { dropClaim(f); f.think = 0; }
    AUDIO.ui('tap'); renderPanel();
  },
  up(id) { if (buyUp(id)) { AUDIO.ui('buy'); renderPanel(); } else { AUDIO.ui('no'); toast('Not enough coins yet.', true, 'coin'); } },
  smelter() {
    if (buildSmelter()) { AUDIO.ui('buy'); toast('The Smelter is lit. Mark what it should press with <b>Smelt</b>.', false, 'smelter'); renderPanel(); }
    else { AUDIO.ui('no'); toast('Not enough coins yet.', true, 'coin'); }
  },
  smelt(id) { S.smelt.on[id] = !smeltOn(id); AUDIO.ui('tap'); renderPanel(); },
  sellBars(id) { const c = sellBars(id); if (c > 0) { AUDIO.ui('sell'); toast('Sold for ' + fmt(c) + ' coins.', false, 'coin'); } else AUDIO.ui('no'); liveTick(); },
  sell(id) { const c = sell(id); if (c > 0) { AUDIO.ui('sell'); toast('Sold for ' + fmt(c) + ' coins.', false, 'coin'); } else AUDIO.ui('no'); liveTick(); },
  sellAll() {
    const B = buildNow(); let c = 0;
    for (let k = 1; k < NM; k++) { const id = MATS[k].id, keep = B && B.need[id] || 0; c += sell(id, Math.max(0, (S.inv[id] || 0) - keep)) + sellBars(id); }
    if (c > 0) { AUDIO.ui('sell'); toast('Sold for ' + fmt(c) + ' coins.', false, 'coin'); } else AUDIO.ui('no'); liveTick();
  },
  auto(id) { const B = buildNow(); S.auto[id] = !S.auto[id]; if (S.auto[id]) { sell(id, Math.max(0, (S.inv[id] || 0) - smeltKeep(id) - (B && B.need[id] || 0))); sellBars(id); } AUDIO.ui('tap'); renderPanel(); },
  cut() {
    if (onMoon()) return;
    if (S.lvl < CUT_LVL) { AUDIO.ui('no'); toast('Cut lines open at level ' + CUT_LVL + '.', true, 'cut'); return; }
    UI.cut = !UI.cut; AUDIO.ui('tap');
    if (UI.cut) toast('Drag across a rock to mark a cut. Tap a rock to rub its lines out.', false, 'cut');
  },
  fit() { if (yardZoom() && !CAM.fly) beltView(); else fitView(); AUDIO.ui('tap'); },
  selx() { UI.sel = null; rockCard(); },
  flag() { const b = UI.sel; if (!b || !onMoon()) return; M.flag = M.flag === b.id ? 0 : b.id; AUDIO.ui('tap'); rockCard(); },
  look() { const b = UI.sel; if (b) flyTo(b.x, b.y, Math.max(R.z0 * 0.6, Math.min(R.z0 * 1.4, Math.min(R.bw, R.bh) / (b.r * 5)))); AUDIO.ui('tap'); },
  tugs(d) {
    const b = UI.sel; if (!b || onMoon()) return;
    if (!roleCount('tug')) { AUDIO.ui('no'); toast('There are no Tugs in the crew yet. Hire one first.', true, 'tug'); return; }
    const was = b.want, n = clamp(was + (+d), 0, Math.min(MAX_HITCH, roleCount('tug')));
    if (n === was) { AUDIO.ui('no'); if (+d > 0) toast(was >= MAX_HITCH ? 'No more than ' + MAX_HITCH + ' Tugs can hitch to one rock.' : 'That is every Tug you have.', true, 'tug'); return; }
    setWant(b, n); AUDIO.ui('tap');
    if (!was && n && b.berth < 0 && freeBerth() < 0) toast('Every mooring is taken. The Tugs will set off when one comes free.', false, 'mast');
    rockCard();
  },
  castoff() { const b = UI.sel; if (b && b.moored) { castOff(b); AUDIO.ui('tap'); toast(esc(b.name) + ' has been cast off.', false, 'mast'); rockCard(); } },
  pop() { const b = UI.sel; if (!b) return; b.pop = !b.pop; AUDIO.ui('tap'); rockCard(); },
  ship() { if (buildShip()) { AUDIO.ui('buy'); closePanel(); } else { AUDIO.ui('no'); toast(siteNow() ? 'One stage at a time: this one is still going up.' : 'The crew need everything on the list first.', true, 'ship'); } },
  launch() {
    if (!shipReady() || R.lift) return;
    closePanel(); UI.sel = null; UI.cut = false; POKE.on = false; rockCard(); S.seen.m2 = 1;
    R.lift = { t: 0 }; fitView(); AUDIO.ui('lift'); saveGame();
  },
  light() { if (buildLight()) AUDIO.ui('buy'); else { AUDIO.ui('no'); toast('The crew need everything on the list first.', true, 'beacon'); } },
  setq(q) { SET.quality = q; saveSettings(); resizeView(); openSettings(); },
  fps(v) { SET.showFps = !!v; saveSettings(); applySettings(); openSettings(); },
  hintx() { if (UI.hintK) S.seen[UI.hintK] = 1; },
};
document.addEventListener('click', e => {
  const el = e.target.closest && e.target.closest('[data-act]'); if (!el) return;
  const f = ACT[el.dataset.act]; if (!f) return;
  AUDIO.unlock(); f(el.dataset.arg, el);
});
document.addEventListener('input', e => {
  const k = e.target.dataset && e.target.dataset.set; if (!k) return;
  SET[k] = +e.target.value / 100; AUDIO.unlock(); AUDIO.volumes(); saveSettings();
});

function uiEvent(e) {
  if (e.t === 'level') {
    const L = levelNow();
    banner('Level ' + e.lvl + '!', '+' + fmt(e.coins) + ' coins · ' + (L ? L.name : 'on to the Belt Beacon'), 'star');
    unlocksAt(e.lvl).forEach((t, i) => setTimeout(() => { if (UI.inGame) toast(t, false, 'star'); }, 2500 + i * 1100));
    UI.last = {}; if (UI.panel) renderPanel(); saveGame();
  }
  else if (e.t === 'shipon') {
    banner('Now for the ship!', '+' + fmt(e.coins) + ' coins · built from what is in the hold', 'ship');
    UI.last = {}; if (UI.panel) renderPanel(); saveGame();
  }
  else if (e.t === 'site') {
    toast('The crew are putting up ' + esc(e.name) + '. Tap the ship and Fig lends a hand.', false, 'ship');
    { const f = fitAt(); flyTo(0, 2, Math.max(CAM.z, Math.min(CAM.zMax, f.z * 1.7))); }      // come and watch
    UI.last = {}; if (UI.panel) renderPanel(); saveGame();
  }
  else if (e.t === 'ship') {
    const done = e.stage >= SHIP.length;
    banner(done ? 'The ship is ready!' : 'Ship: ' + e.name + ' is up', done ? 'Open Goals and launch when you like.' : 'Stage ' + e.stage + ' of ' + SHIP.length, 'ship');
    UI.last = {}; if (UI.panel) renderPanel(); saveGame();
  }
  else if (e.t === 'arrive') {
    const L = levelNow();
    banner('Welcome to the belt!', 'Level ' + e.lvl + ' · ' + (L ? L.name : ''), 'star');
    unlocksAt(e.lvl).forEach((t, i) => setTimeout(() => { if (UI.inGame) toast(t, false, 'star'); }, 3200 + i * 1100));
    UI.last = {}; buildHud(); saveGame();
  }
  else if (e.t === 'land') { if (!S.seen.met) { S.seen.met = 1; toast('A meteor! Fresh boulders come down on the plain now and then.', false, 'pebble'); } }
  else if (e.t === 'lode') { if (!S.seen.lode) { S.seen.lode = 1; toast('A lode! A Prospector has dug up a big one out on the far plain.', false, 'scout'); } }
  else if (e.t === 'rank') {
    toast(esc(e.name) + ' is now ' + (/^[AEIOU]/.test(RANKS[e.rk]) ? 'an ' : 'a ') + RANKS[e.rk] + '. ' + perkWords(e.role, e.rk), false, e.role);
    if (UI.panel === 'crew') renderPanel();
  }
  else if (e.t === 'stamp') { const st = STAMPS.find(q => q.id === e.id); toast('A stamp for the Logbook: <b>' + e.name + '</b>', false, st ? st.ico : 'star'); if (UI.panel === 'goals') renderPanel(); }
  else if (e.t === 'bonk') toast('Bonk! A rock has knocked the hopper skew. No unloading until it is set straight.', true, 'warn');
  else if (e.t === 'gone') { if (W.t > UI.goneT) { UI.goneT = W.t + 120; toast('A rock drifted off with ore still in it.' + (S.lvl >= 2 && !roleCount('tug') ? ' A Tug would have caught it.' : ''), false, 'warn'); } }
  else if (e.t === 'moor') { toast(esc(e.name) + ' is moored and ready for cutting.', false, 'mast'); }
  else if (e.t === 'split') { if (!S.seen.split && e.n >= 20) { S.seen.split = 1; toast('Crack! The rock has come apart, and each piece keeps the spin it had.', false, 'cut'); } }
  else if (e.t === 'light') {
    banner(S.won ? 'The Belt Beacon is lit!' : 'Beacon: ' + e.name + ' is up', S.won ? 'Every Minifolk in the belt can see the way home.' : 'Stage ' + e.stage + ' of ' + LIGHT.length, 'beacon');
    UI.last = {}; if (UI.panel) renderPanel(); saveGame();
  }
}

// Liftoff: the picture plays it out (see render), and when it has gone dark the outfit really does move to the belt.
function liftTick(dt) {
  const L = R.lift; if (!L) return;
  L.t += dt;
  if (onMoon()) {
    if (L.t > LIFT_GO) { const f = fitAt(); CAM.fly = false; CAM.x = f.x; CAM.y += (f.y - 0.5 * 44 * (L.t - LIFT_GO) * (L.t - LIFT_GO) * 0.55 - CAM.y) * Math.min(1, dt * 4); CAM.y = Math.max(CAM.y, HORIZON - 60); }
    if (L.t >= LIFT_END) {
      if (!launch()) { R.lift = null; return; }
      R.parts.length = 0; R.shake = 0; camLimits(); CAM.fly = false; CAM.x = 0; CAM.y = 0; CAM.z = CAM.zMin; fitView(); UI.last = {}; L.t = LIFT_END;
    }
  } else if (L.t > LIFT_END + 1.6) R.lift = null;
}

// ---------------------------------------------------------------- pointing at the belt
const PTR = new Map(); let DRAG = null, PINCH = null;
function rockNear(x, y) { for (const b of W.bodies) { const dx = x - b.x, dy = y - b.y, r = b.r + 3; if (dx * dx + dy * dy < r * r) return b; } return null; }
// the rock a drawn line crosses, if any
function cutTarget(c) {
  for (const b of W.bodies) for (let i = 0; i <= 24; i++) if (cellAt(b, lerp(c.x0, c.x1, i / 24), lerp(c.y0, c.y1, i / 24))) return b;
  return null;
}
function endDrag(cancel) {
  const d = DRAG; DRAG = null; if (!d) return;
  if (d.mode === 'poke') POKE.on = false;
  // a quick tap picks a rock out (or, on empty space, puts it back)
  if (!cancel && onMoon() && performance.now() - d.t0 < 320 && Math.hypot(d.lx - d.sx, d.ly - d.sy) < 9) {
    // on the Moon a tap sends Foreman Fig: to that boulder, which gets the flag, or just to that spot
    const w = s2w(d.sx, d.sy), b = w.y > HORIZON + 2 ? figGo(w.x, w.y) : null;
    if (b) AUDIO.ui('tap'); if (b !== UI.sel) { UI.sel = b; rockCard(); }
    return;
  }
  if (!cancel && d.mode !== 'cut' && performance.now() - d.t0 < 320 && Math.hypot(d.lx - d.sx, d.ly - d.sy) < 9) {
    const w = s2w(d.sx, d.sy), b = rockNear(w.x, w.y);
    if (b !== UI.sel) { UI.sel = b; if (b) AUDIO.ui('tap'); rockCard(); }
  }
  if (d.mode === 'cut') {
    const c = R.cutLine; R.cutLine = null; if (cancel || !c) return;
    if (Math.hypot(c.x1 - c.x0, c.y1 - c.y0) < 3) { const b = rockNear(c.x0, c.y0); if (b && b.plans.length) { b.plans.length = 0; toast('Cut lines rubbed out.', false, 'cut'); } return; }
    const b = cutTarget(c); if (!b) return;
    if (addPlan(b, c.x0, c.y0, c.x1, c.y1)) AUDIO.ui('tap'); else { AUDIO.ui('no'); toast('That rock has all the cut lines it can take.', true, 'cut'); }
  }
}
function setupInput() {
  const cv = R.cv;
  cv.addEventListener('pointerdown', e => {
    AUDIO.unlock(); if (!UI.inGame || UI.paused || R.lift) return;
    try { cv.setPointerCapture(e.pointerId); } catch (err) { }
    PTR.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (PTR.size === 2) { endDrag(true); const a = [...PTR.values()]; PINCH = { d: Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) || 1, z: CAM.z }; return; }
    if (PTR.size > 2) return;
    const w = s2w(e.clientX, e.clientY);
    const near = onMoon() ? null : rockNear(w.x, w.y);
    if (onMoon()) DRAG = { mode: 'pan', id: e.pointerId, cx: CAM.x, cy: CAM.y };      // nothing to hold down on the Moon: a drag looks around, a tap sends Fig
    else if (UI.cut) { DRAG = { mode: 'cut', id: e.pointerId }; R.cutLine = { x0: w.x, y0: w.y, x1: w.x, y1: w.y, ok: false }; }
    else if (near && Math.hypot(near.x, near.y) - near.r < POKE_R) { DRAG = { mode: 'poke', id: e.pointerId }; POKE.on = true; POKE.x = POKE.hx = w.x; POKE.y = POKE.hy = w.y; }
    else DRAG = { mode: 'pan', id: e.pointerId, cx: CAM.x, cy: CAM.y };       // a rock too far for the Poker can still be tapped
    DRAG.sx = DRAG.lx = e.clientX; DRAG.sy = DRAG.ly = e.clientY; DRAG.t0 = performance.now();
  });
  cv.addEventListener('pointermove', e => {
    const p = PTR.get(e.pointerId); if (!p) return; p.x = e.clientX; p.y = e.clientY;
    if (PINCH && PTR.size >= 2) { const a = [...PTR.values()], d = Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y); zoomAt(PINCH.z * d / PINCH.d, (a[0].x + a[1].x) / 2, (a[0].y + a[1].y) / 2); return; }
    if (!DRAG || DRAG.id !== e.pointerId) return;
    DRAG.lx = e.clientX; DRAG.ly = e.clientY;
    const w = s2w(e.clientX, e.clientY);
    if (DRAG.mode === 'poke') { POKE.x = w.x; POKE.y = w.y; }
    else if (DRAG.mode === 'cut') { const c = R.cutLine; c.x1 = w.x; c.y1 = w.y; c.ok = !!cutTarget(c); }
    else { const k = (window.devicePixelRatio || 1) / R.px / CAM.z; CAM.x = DRAG.cx - (e.clientX - DRAG.sx) * k; CAM.y = DRAG.cy - (e.clientY - DRAG.sy) * k; CAM.fly = false; clampCam(); }
  });
  const up = e => { PTR.delete(e.pointerId); if (PTR.size < 2) PINCH = null; if (DRAG && DRAG.id === e.pointerId) endDrag(e.type === 'pointercancel'); };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('wheel', e => { e.preventDefault(); if (UI.inGame && !UI.paused) zoomAt(CAM.z * (e.deltaY < 0 ? 1.15 : 1 / 1.15), e.clientX, e.clientY); }, { passive: false });
  window.addEventListener('keydown', e => {
    if (!UI.inGame || e.repeat || (e.target && e.target.tagName === 'INPUT')) return;
    const k = e.key.toLowerCase();
    if (k === 'escape') { if (!$('modal').classList.contains('hidden')) ACT.closeModal(); else if (UI.panel) closePanel(); else if (UI.cut) UI.cut = false; else if (UI.sel) ACT.selx(); else ACT.menu(); }
    else if (UI.paused) return;
    else if (k === '1') ACT.panel('crew'); else if (k === '2') ACT.panel('shop'); else if (k === '3') ACT.panel('hold'); else if (k === 'g') ACT.panel('goals');
    else if (k === 'c') ACT.cut(); else if (k === 'f' || k === ' ') { e.preventDefault(); ACT.fit(); } else if (k === 'm') { beltView(); }
    else if (UI.sel && (k === 'arrowup' || k === 'arrowright')) ACT.tugs(1); else if (UI.sel && (k === 'arrowdown' || k === 'arrowleft')) ACT.tugs(-1);
    else if (k === '+' || k === '=') zoomAt(CAM.z * 1.2, innerWidth / 2, innerHeight / 2); else if (k === '-') zoomAt(CAM.z / 1.2, innerWidth / 2, innerHeight / 2);
  });
}
