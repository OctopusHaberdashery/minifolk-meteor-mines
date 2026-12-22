// Minifolk Meteor Mines — the numbers: ores, levels, crew, upgrades, and the Belt Beacon.
'use strict';

const VERSION = '0.7';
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
// An outfit starts on the Moon, on foot, on a plain at the foot of Dragonmelon Dome, and builds the ship that takes it
// to the belt. Everything out there is walked to: the pad is the middle of the plain, with the Dome's airlock north of it.
const MOON_R = 400;                // the plain
const NEAR_IN = 50, NEAR_OUT = 140;   // boulders a short walk from the airlock lie between these
const FAR_IN = 190;                // and the big ones, and the buried lodes, from here out
const HORIZON = -74;               // the plain ends at a horizon this far north of the pad, with the Dome on it
const MOON_LVL = 3;                // the levels done on the Moon; after them the crew build the ship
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
// bar: what the Smelter presses it into.
// New materials are only ever added at the end: saves store these numbers.
const MATS = [null,
  { id: 'pebble', bar: 'Pebble Brick', name: 'Plain Pebbles', one: 'Plain Pebble', hard: 1, val: 1, lvl: 1, cols: ['#a89c8a', '#80766a', '#5c544c'] },
  { id: 'copper', bar: 'Copper Bar', name: 'Copper Crumbs', one: 'Copper Crumb', hard: 1.4, val: 3, lvl: 1, cols: ['#f6ab68', '#d67c3a', '#a25424'] },
  { id: 'tin', bar: 'Tin Bar', name: 'Tin Twinkles', one: 'Tin Twinkle', hard: 1.6, val: 5, lvl: 3, cols: ['#e6eef2', '#aebcc8', '#7c8a98'] },
  { id: 'nickel', bar: 'Nickel Bar', name: 'Nickel Nuggets', one: 'Nickel Nugget', hard: 2, val: 8, lvl: 4, cols: ['#d4dc9c', '#9eac62', '#6c7a40'] },
  { id: 'comet', bar: 'Comet Block', name: 'Comet Crystals', one: 'Comet Crystal', hard: 1.2, val: 11, lvl: 5, cols: ['#eafcff', '#a4e2f4', '#62b4dc'], gem: true },
  { id: 'silver', bar: 'Silver Bar', name: 'Silver Slivers', one: 'Silver Sliver', hard: 2.4, val: 16, lvl: 6, cols: ['#ffffff', '#ccd6e6', '#94a2ba'] },
  { id: 'gold', bar: 'Gold Bar', name: 'Golden Gravel', one: 'Golden Gravel', hard: 2.8, val: 26, lvl: 7, cols: ['#fff29a', '#f2c23a', '#c08a1a'] },
  { id: 'ruby', bar: 'Ruby Block', name: 'Ruby Rubble', one: 'Ruby Rubble', hard: 3.4, val: 42, lvl: 8, cols: ['#ff94a2', '#e83a50', '#a81a34'], gem: true },
  { id: 'sapphire', bar: 'Sapphire Block', name: 'Sapphire Sprinkles', one: 'Sapphire Sprinkle', hard: 4, val: 68, lvl: 9, cols: ['#90b8ff', '#3a6ae8', '#1a3aa8'], gem: true },
  { id: 'diamond', bar: 'Diamond Block', name: 'Diamond Dust', one: 'Diamond Dust', hard: 5, val: 110, lvl: 10, cols: ['#ffffff', '#b4f2ee', '#62ccd6'], gem: true },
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

// after the Moon's levels: the ship, built in stages on the pad out of what is in the hold. Finished, it is the
// station the outfit works from in the belt. A stage that has been paid for is put up by hand: work is how many hammer
// blows it takes.
const SHIP = [
  { name: 'the Frame', need: { pebble: 150, copper: 120 }, coins: 200, work: 110 },
  { name: 'the Hull', need: { copper: 250, tin: 120 }, coins: 400, work: 170 },
  { name: 'the Cabin', need: { pebble: 300, tin: 220 }, coins: 800, work: 230 },
  { name: 'the Engines', need: { copper: 350, tin: 320 }, coins: 1400, work: 300 },
];
// after the last level: the Belt Beacon, built in stages out of what is in the hold
const LIGHT = [
  { name: 'the Footing', need: { pebble: 2000, nickel: 600 }, coins: 100000 },
  { name: 'the Tower', need: { comet: 800, silver: 800 }, coins: 400000 },
  { name: 'the Lantern Room', need: { gold: 1000, ruby: 1500 }, coins: 1500000 },
  { name: 'the Lamp', need: { sapphire: 3000, diamond: 3000 }, coins: 4000000 },
];

// ---------------------------------------------------------------- crew
const ROLES = {
  cutter: { name: 'Cutter', plural: 'Cutters', desc: 'Flies out to a rock and lasers it into chunks.', did: 'cells cut', lvl: 1, cost: 25, grow: 1.8, col: '#d8463a',
    ranks: [1000, 12000, 50000], step: 10, perk: 'Cuts {n}% faster',
    moon: { name: 'Digger', plural: 'Diggers', desc: 'Walks out to a boulder and swings a pick at it until the nuggets fly.', did: 'nuggets dug', perk: 'Digs {n}% faster' } },
  hauler: { name: 'Hauler', plural: 'Haulers', desc: 'Scoops up loose chunks and carries them home.', did: 'chunks hauled', lvl: 1, cost: 20, grow: 1.75, col: '#4f7fb8',
    ranks: [1000, 12000, 50000], step: 2, perk: 'Carries {n} more chunks a trip',
    moon: { name: 'Carrier', plural: 'Carriers', desc: 'Rakes loose nuggets into a sack and carries them back to the Depot.', did: 'nuggets carried', perk: 'Carries {n} more nuggets a trip' } },
  tug: { name: 'Tug', plural: 'Tugs', desc: 'Hitches to a rock and hauls it home to a mooring. Big rocks want several.', did: 'rocks hitched', lvl: 2, cost: 60, grow: 2.1, col: '#5aa335',
    ranks: [5, 30, 70], step: 15, perk: 'Pulls {n}% harder',
    moon: { name: 'Rover Driver', plural: 'Rover Drivers', desc: 'Drives a rover and trailer out to the far diggings and brings the nuggets home by the load.', did: 'loads brought home', perk: 'Drives {n}% faster', ranks: [20, 120, 300] } },
  scout: { name: 'Scout', plural: 'Scouts', desc: 'Roams far out and dusts off rocks to show what is inside.', did: 'rocks looked over', lvl: 3, cost: 150, grow: 2.6, col: '#e0b62e',
    ranks: [10, 45, 90], step: 20, perk: 'Looks a rock over {n}% quicker',
    moon: { name: 'Prospector', plural: 'Prospectors', desc: 'Walks the far plain with a bleeper and digs up buried lodes, rich in the best ore going.', did: 'lodes found', perk: 'Finds a lode {n}% quicker' } },
  borer: { name: 'Borer', plural: 'Borers', desc: 'Grinds Hard Husk off a rock with a drill that lasers cannot match.', did: 'husk bored', lvl: 6, cost: 2500, grow: 2.2, col: '#8a5ac8',
    ranks: [800, 10000, 40000], step: 10, perk: 'Bores {n}% faster' },
  popper: { name: 'Popper', plural: 'Poppers', desc: 'Sets a Pop Pip that cracks a rock into pieces. Stand well back.', did: 'rocks popped', lvl: 8, cost: 12000, grow: 2.6, col: '#e8843a',
    ranks: [4, 15, 40], step: 10, perk: 'Ready again {n}% sooner' },
};
const ROLE_ORDER = ['cutter', 'hauler', 'tug', 'scout', 'borer', 'popper'];
// On the Moon the same jobs are done on foot and go by other names (see roleOf in sim.js). At launch a Digger takes a
// Cutter's pod, a Carrier a Hauler's, a Rover Driver a Tug's and a Prospector a Scout's.
const ROLES_MOON = {}; for (const r in ROLES) ROLES_MOON[r] = Object.assign({}, ROLES[r], ROLES[r].moon);
// A Minifolk gets better at the job by doing it. The count the Crew panel shows (cells cut, chunks hauled...) is what
// earns a rank: `ranks` on the role gives the counts for the three ranks after Greenhorn, and each rank adds `step`
// to that one Minifolk's own knack (a percentage, or for Haulers a number of chunks).
const RANKS = ['Greenhorn', 'Steady Hand', 'Old Hand', 'Belt Legend'];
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
  { id: 'poker', name: 'Pokier Poker', desc: 'Your own laser cuts 20% faster.', cost: 30, grow: 2.1, max: 10, lvl: 1, moon: { name: 'Heftier Hammer', desc: 'Foreman Fig\'s hammer hits 20% harder.' } },
  { id: 'lens', name: 'Lovely Lenses', desc: 'Cutters cut 18% faster.', cost: 45, grow: 2.3, max: 12, lvl: 1, moon: { name: 'Pointier Picks', desc: 'Diggers dig 18% faster.' } },
  { id: 'basket', name: 'Bigger Baskets', desc: 'Haulers carry 3 more chunks a trip.', cost: 35, grow: 2.2, max: 12, lvl: 1, moon: { name: 'Stouter Sacks', desc: 'Carriers carry 3 more nuggets a trip.' } },
  { id: 'bunk', name: 'Bunk Beds', desc: 'Room for 2 more Minifolk.', cost: 90, grow: 2.5, max: 12, lvl: 1 },
  { id: 'thrust', name: 'Peppy Thrusters', desc: 'Every pod flies 10% faster.', cost: 70, grow: 2.3, max: 10, lvl: 2, moon: { name: 'Bouncier Boots', desc: 'Everyone walks 10% faster, and the rovers roll faster too.' } },
  { id: 'scoop', name: 'Wider Whiskers', desc: 'Haulers gather chunks from farther off.', cost: 60, grow: 2.4, max: 8, lvl: 2, moon: { name: 'Longer Rakes', desc: 'Carriers rake nuggets in from farther off.' } },
  { id: 'winch', name: 'Wilful Winches', desc: 'Tugs pull 30% harder, so a rock comes home sooner.', cost: 90, grow: 2.4, max: 8, lvl: 2, moon: { name: 'Taller Trailers', desc: 'A rover brings home 30% more in a load.' } },
  { id: 'mast', name: 'More Moorings', desc: 'One more mooring for a rock beside the station.', cost: 400, grow: 6, max: 3, lvl: 2, belt: true },
  { id: 'magnet', name: 'Hopper Hum', desc: 'The station draws chunks in from farther off.', cost: 80, grow: 2.5, max: 8, lvl: 3, moon: { name: 'Bigger Air Tanks', desc: 'Everyone stays out 20% longer on a tank of air.' } },
  { id: 'radio', name: 'Rock Radio', desc: 'Drifters come by 10% sooner, and idle Tugs go farther out for a rock by themselves.', cost: 150, grow: 2.6, max: 8, lvl: 4 },
  { id: 'pierce', name: 'Piercing Prisms', desc: 'Every laser gets through Hard Husk 45% faster.', cost: 3000, grow: 2.5, max: 8, lvl: 6 },
  { id: 'drill', name: 'Dandy Drills', desc: 'Borers bore 25% faster.', cost: 5000, grow: 2.4, max: 8, lvl: 6 },
  { id: 'hearth', name: 'Hotter Hearth', desc: 'The Smelter pours each bar 20% sooner.', cost: 900, grow: 2.4, max: 8, lvl: 4, needs: 'smelter' },
  { id: 'pip', name: 'Peppier Pips', desc: 'Poppers are ready again 15% sooner, and crack a rock into more pieces.', cost: 30000, grow: 2.6, max: 6, lvl: 8 },
];
const UP = {}; UPG.forEach(u => { UP[u.id] = u; });

// ---------------------------------------------------------------- the smelter
// A furnace on the station roof, built once from the Hold. It presses `batch` chunks of one ore, with `grit` Plain
// Pebbles, into a bar that sells for `bonus` times what the ore would at its usual price, and a bar's price never wanders.
// Plain Pebbles by themselves press into bricks. `time` is the seconds one bar takes before any Hotter Hearth.
const SMELT = { lvl: 4, cost: 1200, batch: 8, grit: 4, time: 10, bonus: 1.5 };

// ---------------------------------------------------------------- stamps for the Logbook
// One for each feat. `test` is looked at about once a second until the stamp is earned; it reads the saved game (S),
// so a stamp can never be lost. New stamps can be added anywhere: a save only stores the ids it has earned.
const STAMPS = [
  { id: 'first', ico: 'pebble', name: 'First Find', desc: 'Bring a chunk home.', test: () => chunksHome() >= 1 },
  { id: 'k1', ico: 'hold', name: 'A Thousand Home', desc: 'Bring home 1,000 chunks.', test: () => chunksHome() >= 1000 },
  { id: 'k100', ico: 'basket', name: 'Mountain Mover', desc: 'Bring home 100,000 chunks.', test: () => chunksHome() >= 100000 },
  { id: 'every', ico: 'diamond', name: 'One of Everything', desc: 'Bring home every kind of ore.', test: () => MATS.every(m => !m || m.husk || S.got[m.id] > 0) },
  { id: 'moor1', ico: 'mast', name: 'Tied Up Tidy', desc: 'Moor a rock beside the station.', test: () => S.moors >= 1 },
  { id: 'moor50', ico: 'tug', name: 'Harbour Master', desc: 'Moor 50 rocks.', test: () => S.moors >= 50 },
  { id: 'whopper', ico: 'winch', name: 'Whopper', desc: 'Moor a Whopping rock: 3,200 cells or more.', test: () => S.best.moor >= 3200 },
  { id: 'five', ico: 'tug', name: 'All Together Now', desc: 'Have five Tugs pulling one rock.', test: () => S.best.tugs >= 5 },
  { id: 'split', ico: 'cut', name: 'Clean Break', desc: 'Break a piece of 500 cells or more off a rock.', test: () => S.best.piece >= 500 },
  { id: 'husk', ico: 'husk', name: 'Nut Cracker', desc: 'Clear 10,000 cells of Hard Husk.', test: () => S.huskN >= 10000 },
  { id: 'pop', ico: 'pip', name: 'Stand Well Back', desc: 'Pop 10 rocks.', test: () => S.pops >= 10 },
  { id: 'looks', ico: 'scout', name: 'Eyes Everywhere', desc: 'Have Scouts look over 100 rocks.', test: () => S.looks >= 100 },
  { id: 'bonk', ico: 'warn', name: 'Bonk!', desc: 'Get the hopper jammed by a rock.', test: () => S.bonks >= 1 },
  { id: 'steady', ico: 'magnet', name: 'Steady as She Goes', desc: 'Go two hours without a jammed hopper.', test: () => S.playTime - S.bonkAt >= 7200 },
  { id: 'old', ico: 'cutter', name: 'Old Hand', desc: 'See a Minifolk reach Old Hand.', test: () => S.crew.some(c => c.rk >= 2) },
  { id: 'legend', ico: 'star', name: 'Belt Legend', desc: 'See a Minifolk reach Belt Legend.', test: () => S.crew.some(c => c.rk >= 3) },
  { id: 'full', ico: 'popper', name: 'Full House', desc: 'Have one of every job in the crew.', test: () => ROLE_ORDER.every(r => roleCount(r) > 0) },
  { id: 'crowd', ico: 'bunk', name: 'Quite a Crowd', desc: 'Have 20 Minifolk in the crew.', test: () => S.crew.length >= 20 },
  { id: 'kit', ico: 'shop', name: 'Top Shelf', desc: 'Take one Workshop line all the way.', test: () => UPG.some(u => upLvl(u.id) >= u.max) },
  { id: 'bar1', ico: 'smelter', name: 'First Pour', desc: 'Press a bar in the Smelter.', test: () => S.barsMade >= 1 },
  { id: 'bar500', ico: 'bar_gold', name: 'Foundry Folk', desc: 'Press 500 bars.', test: () => S.barsMade >= 500 },
  { id: 'top', ico: 'coin', name: 'Sold at the Top', desc: 'Sell 50 chunks of one ore at the very top of its price.', test: () => S.best.top >= 50 },
  { id: 'rich', ico: 'coin', name: 'Moneybags', desc: 'Earn a million coins.', test: () => S.earned >= 1e6 },
  { id: 'liftoff', ico: 'ship', name: 'Liftoff', desc: 'Build the ship and leave the Moon.', test: () => S.launchAt > 0 },
  { id: 'lit', ico: 'beacon', name: 'Light in the Dark', desc: 'Light the Belt Beacon.', test: () => S.won },
];
