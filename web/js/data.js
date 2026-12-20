// Minifolk Meteor Mines — the numbers: ores, levels, crew, upgrades, and the Belt Beacon.
'use strict';

const VERSION = '0.2';
const SAVE_KEY = s => 'minifolk_meteor_mines_save_' + s;
const SETTINGS_KEY = 'minifolk_meteor_mines_settings';
const SLOTS = [1, 2, 3];
const TAU = Math.PI * 2;
const INK = '#3d2a1f';
const STEP = 1 / 30;               // one tick of the belt, in seconds
const FIELD_R = 900;               // the whole belt
const WORK_R = 215;                // the yard: Cutters and Haulers stay within this of the station
const POKE_R = 250;                // how far the station's own laser reaches
const DEEP_IN = WORK_R + 110;      // the deep belt, where the big rocks turn, starts here
const ST_R = 17;                   // the station's hull
const GOAL_BASE = 60, GOAL_GROW = 1.65;

// ---------------------------------------------------------------- small helpers
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a, b) => a + Math.random() * (b - a);
const randInt = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const pick = arr => arr[(Math.random() * arr.length) | 0];
function fmt(n) {
  n = Math.floor(n);
  if (n < 10000) return n.toLocaleString('en-US');
  if (n < 1e6) return (n / 1000).toFixed(n < 1e5 ? 1 : 0) + 'k';
  if (n < 1e9) return (n / 1e6).toFixed(2) + 'M';
  return (n / 1e9).toFixed(2) + 'B';
}
function fmtTime(s) {
  s = Math.max(0, Math.round(s));
  if (s < 60) return s + 's';
  if (s < 3600) return Math.floor(s / 60) + 'm' + (s % 60 ? ' ' + (s % 60) + 's' : '');
  return Math.floor(s / 3600) + 'h ' + Math.floor((s % 3600) / 60) + 'm';
}
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// a round, friendly price: 1,234 -> 1,200
function nice(n) {
  if (n < 20) return Math.max(1, Math.round(n));
  const p = Math.pow(10, Math.floor(Math.log10(n)) - 1);
  return Math.round(n / p) * p;
}

// ---------------------------------------------------------------- what rocks are made of
// A rock is a grid of cells; the number in a cell is an index into this list (0 is empty space).
// hard: laser-seconds to cut one cell.  val: coins for one chunk.  lvl: the level it starts turning up in rocks.
// New materials are only ever added at the end: saves store these numbers.
const MATS = [null,
  { id: 'pebble', name: 'Plain Pebbles', one: 'Plain Pebble', hard: 1, val: 1, lvl: 1, cols: ['#a89c8a', '#80766a', '#5c544c'] },
  { id: 'copper', name: 'Copper Crumbs', one: 'Copper Crumb', hard: 1.4, val: 3, lvl: 1, cols: ['#f6ab68', '#d67c3a', '#a25424'] },
  { id: 'tin', name: 'Tin Twinkles', one: 'Tin Twinkle', hard: 1.6, val: 5, lvl: 3, cols: ['#e6eef2', '#aebcc8', '#7c8a98'] },
  { id: 'nickel', name: 'Nickel Nuggets', one: 'Nickel Nugget', hard: 2, val: 8, lvl: 4, cols: ['#d4dc9c', '#9eac62', '#6c7a40'] },
  { id: 'comet', name: 'Comet Crystals', one: 'Comet Crystal', hard: 1.2, val: 11, lvl: 5, cols: ['#eafcff', '#a4e2f4', '#62b4dc'], gem: true },
  { id: 'silver', name: 'Silver Slivers', one: 'Silver Sliver', hard: 2.4, val: 16, lvl: 6, cols: ['#ffffff', '#ccd6e6', '#94a2ba'] },
  { id: 'gold', name: 'Golden Gravel', one: 'Golden Gravel', hard: 2.8, val: 26, lvl: 7, cols: ['#fff29a', '#f2c23a', '#c08a1a'] },
  { id: 'ruby', name: 'Ruby Rubble', one: 'Ruby Rubble', hard: 3.4, val: 42, lvl: 8, cols: ['#ff94a2', '#e83a50', '#a81a34'], gem: true },
  { id: 'sapphire', name: 'Sapphire Sprinkles', one: 'Sapphire Sprinkle', hard: 4, val: 68, lvl: 9, cols: ['#90b8ff', '#3a6ae8', '#1a3aa8'], gem: true },
  { id: 'diamond', name: 'Diamond Dust', one: 'Diamond Dust', hard: 5, val: 110, lvl: 10, cols: ['#ffffff', '#b4f2ee', '#62ccd6'], gem: true },
  // not an ore: a tough rind round some of the deep rocks. Ordinary lasers barely scratch it, and it leaves nothing worth keeping.
  { id: 'husk', name: 'Hard Husk', one: 'Hard Husk', hard: 6, val: 0, lvl: 6, cols: ['#9a94c8', '#625c94', '#3c3668'], husk: true },
];
const NM = MATS.length;
const MAT = {};
MATS.forEach((m, i) => { if (m) { m.i = i; MAT[m.id] = m; } });
const HUSK = MAT.husk.i, HUSK_LVL = MAT.husk.lvl;
const isOre = v => v > 1 && v !== HUSK;

// ---------------------------------------------------------------- levels
// goals count chunks brought home while on that level; nothing is taken away
// Each level asks for a good haul of the ore before, and a first taste of the newest one. PACE stretches or shrinks them all.
const PACE = 1;
const LEVEL_NAMES = ['Pebble Pickers', 'Copper Crew', 'Tin Tinkers', 'Nickel Nibblers', 'Comet Catchers', 'Silver Sifters', 'Gold Gatherers', 'Ruby Rustlers', 'Sapphire Seekers', 'Diamond Diggers', 'Belt Barons', 'Meteor Masters'];
const LEVEL_ORES = [['pebble', 'copper'], ['pebble', 'copper'], ['copper', 'tin'], ['tin', 'nickel'], ['nickel', 'comet'], ['comet', 'silver'], ['silver', 'gold'], ['gold', 'ruby'], ['ruby', 'sapphire'], ['sapphire', 'diamond'], ['sapphire', 'diamond'], ['ruby', 'sapphire', 'diamond']];
const LEVELS = LEVEL_NAMES.map((name, i) => {
  const big = nice(GOAL_BASE * Math.pow(GOAL_GROW, i) * PACE), o = LEVEL_ORES[i], goals = {};
  if (i === 0) { goals.pebble = 12; goals.copper = 8; }
  else if (o.length === 3) o.forEach((k, n) => { goals[k] = n ? big : nice(big * 0.35); });
  else { goals[o[0]] = big; goals[o[1]] = i === 1 ? big : i === 10 ? big : nice(big * 0.35); }
  return { name, goals, coins: nice(30 * Math.pow(1.75, i + 1)) };
});
const CUT_LVL = 3;                 // the level that opens cut lines
const FETCH_LVL = 2;               // the level that opens fetching rocks from the deep belt

// after the last level: the Belt Beacon, built in stages out of what is in the hold
const LIGHT = [
  { name: 'the Footing', need: { pebble: 2000, nickel: 600 }, coins: 100000 },
  { name: 'the Tower', need: { comet: 800, silver: 800 }, coins: 400000 },
  { name: 'the Lantern Room', need: { gold: 1000, ruby: 1500 }, coins: 1500000 },
  { name: 'the Lamp', need: { sapphire: 3000, diamond: 3000 }, coins: 4000000 },
];

// ---------------------------------------------------------------- crew
const ROLES = {
  cutter: { name: 'Cutter', plural: 'Cutters', desc: 'Flies out to a rock and lasers it into chunks.', did: 'cells cut', lvl: 1, cost: 25, grow: 1.8, col: '#d8463a' },
  hauler: { name: 'Hauler', plural: 'Haulers', desc: 'Scoops up loose chunks and carries them home.', did: 'chunks hauled', lvl: 1, cost: 20, grow: 1.75, col: '#4f7fb8' },
  tug: { name: 'Tug', plural: 'Tugs', desc: 'Hitches to a rock and hauls it home to a mooring. Big rocks want several.', did: 'rocks hitched', lvl: 2, cost: 60, grow: 2.1, col: '#5aa335' },
  scout: { name: 'Scout', plural: 'Scouts', desc: 'Roams the deep belt and dusts off far rocks to show what is inside.', did: 'rocks looked over', lvl: 3, cost: 150, grow: 2.6, col: '#e0b62e' },
  borer: { name: 'Borer', plural: 'Borers', desc: 'Grinds Hard Husk off a rock with a drill that lasers cannot match.', did: 'husk bored', lvl: 6, cost: 2500, grow: 2.2, col: '#8a5ac8' },
  popper: { name: 'Popper', plural: 'Poppers', desc: 'Sets a Pop Pip that cracks a rock into pieces. Stand well back.', did: 'rocks popped', lvl: 8, cost: 12000, grow: 2.6, col: '#e8843a' },
};
const ROLE_ORDER = ['cutter', 'hauler', 'tug', 'scout', 'borer', 'popper'];
// rocks get names, so the crew can tell you which one they mean
const ROCK_NAMES = ['Lumpy Lou', 'Bumpy Bess', 'Craggy Greg', 'Pocky Pete', 'Dusty Dot', 'Knobbly Ned', 'Gritty Gus', 'Rumbly Rae', 'Chunky Chuck', 'Flinty Flo', 'Mossy Moe', 'Speckled Sal',
  'Wobbly Wes', 'Tumbly Tim', 'Crusty Kay', 'Husky Hank', 'Jagged Jo', 'Dimply Dee', 'Nubbly Nan', 'Rugged Rob', 'Pitted Pat', 'Stony Stan', 'Gravelly Gwen', 'Bouldery Bo',
  'Scuffed Sid', 'Mottled Meg', 'Lopsided Len', 'Cratered Kit', 'Shaggy Shay', 'Tubby Tess', 'Freckled Fred', 'Dented Don', 'Portly Pip', 'Blocky Bea', 'Hefty Hal', 'Roly Rose'];

// Minifolk have produce for heads and no faces
const HEADS = [
  { id: 'apple', col: '#d8463a', leaf: '#5aa335' }, { id: 'carrot', col: '#f08a2a', leaf: '#5aa335' }, { id: 'tomato', col: '#e8392e', leaf: '#3f7f25' },
  { id: 'lemon', col: '#f4e04a', leaf: '#5aa335' }, { id: 'blueberry', col: '#4a5ac8', leaf: '#8a6ad8' }, { id: 'plum', col: '#7a3a8a', leaf: '#5aa335' },
  { id: 'lettuce', col: '#8cc84a', leaf: '#3f7f25' }, { id: 'orange', col: '#f5a020', leaf: '#5aa335' }, { id: 'pumpkin', col: '#f08a1a', leaf: '#6a4a2a' },
  { id: 'beet', col: '#a8285a', leaf: '#5aa335' }, { id: 'pear', col: '#c4d24a', leaf: '#6a4a2a' }, { id: 'fig', col: '#6a3a6a', leaf: '#5aa335' },
];
const HEAD = {}; HEADS.forEach(h => { HEAD[h.id] = h; });
const NAMES = ['Bramble', 'Clover', 'Dottie', 'Fennel', 'Juniper', 'Maple', 'Nettle', 'Olive', 'Poppy', 'Rowan', 'Sorrel', 'Tansy', 'Basil', 'Hazel', 'Sage', 'Barley', 'Briar', 'Chive',
  'Cress', 'Dill', 'Fern', 'Flax', 'Heath', 'Linden', 'Moss', 'Myrtle', 'Oakley', 'Pepper', 'Quince', 'Reed', 'Rue', 'Saffron', 'Sedge', 'Tarragon', 'Wren', 'Yarrow', 'Burdock', 'Comfrey', 'Mallow', 'Sorghum'];

// ---------------------------------------------------------------- workshop
const UPG = [
  { id: 'poker', name: 'Pokier Poker', desc: 'Your own laser cuts 20% faster.', cost: 30, grow: 2.1, max: 10, lvl: 1 },
  { id: 'lens', name: 'Lovely Lenses', desc: 'Cutters cut 18% faster.', cost: 45, grow: 2.3, max: 12, lvl: 1 },
  { id: 'basket', name: 'Bigger Baskets', desc: 'Haulers carry 3 more chunks a trip.', cost: 35, grow: 2.2, max: 12, lvl: 1 },
  { id: 'bunk', name: 'Bunk Beds', desc: 'Room for 2 more Minifolk.', cost: 90, grow: 2.5, max: 12, lvl: 1 },
  { id: 'thrust', name: 'Peppy Thrusters', desc: 'Every pod flies 10% faster.', cost: 70, grow: 2.3, max: 10, lvl: 2 },
  { id: 'scoop', name: 'Wider Whiskers', desc: 'Haulers gather chunks from farther off.', cost: 60, grow: 2.4, max: 8, lvl: 2 },
  { id: 'winch', name: 'Wilful Winches', desc: 'Tugs pull 30% harder, so a rock comes home sooner.', cost: 90, grow: 2.4, max: 8, lvl: 2 },
  { id: 'mast', name: 'More Moorings', desc: 'One more mooring for a rock beside the station.', cost: 400, grow: 6, max: 3, lvl: 2 },
  { id: 'magnet', name: 'Hopper Hum', desc: 'The station draws chunks in from farther off.', cost: 80, grow: 2.5, max: 8, lvl: 3 },
  { id: 'radio', name: 'Rock Radio', desc: 'Drifters come by 10% sooner, and idle Tugs go farther out for a rock by themselves.', cost: 150, grow: 2.6, max: 8, lvl: 4 },
  { id: 'pierce', name: 'Piercing Prisms', desc: 'Every laser gets through Hard Husk 45% faster.', cost: 3000, grow: 2.5, max: 8, lvl: 6 },
  { id: 'drill', name: 'Dandy Drills', desc: 'Borers bore 25% faster.', cost: 5000, grow: 2.4, max: 8, lvl: 6 },
  { id: 'pip', name: 'Peppier Pips', desc: 'Poppers are ready again 15% sooner, and crack a rock into more pieces.', cost: 30000, grow: 2.6, max: 6, lvl: 8 },
];
const UP = {}; UPG.forEach(u => { UP[u.id] = u; });
