// Minifolk Meteor Mines — every picture is drawn here, pixel by pixel: rocks, pods, the station, icons and the sky.
'use strict';

function newCanvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function hexRgb(h) { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
// towards white (a > 0) or black (a < 0)
function shadeRgb(c, a) { const f = a < 0 ? 0 : 255, t = Math.abs(a); return [Math.round(c[0] + (f - c[0]) * t), Math.round(c[1] + (f - c[1]) * t), Math.round(c[2] + (f - c[2]) * t)]; }
function shade(col, a) { const c = shadeRgb(hexRgb(col), a); return 'rgb(' + c[0] + ',' + c[1] + ',' + c[2] + ')'; }
const css = c => 'rgb(' + c[0] + ',' + c[1] + ',' + c[2] + ')';
const px = (g, x, y, col) => { g.fillStyle = col; g.fillRect(x, y, 1, 1); };
// a filled circle of whole pixels; col may be a function of (dx, dy) for shading
function disc(g, cx, cy, r, col) {
  for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
    const dx = x + 0.5 - cx, dy = y + 0.5 - cy; if (dx * dx + dy * dy <= r * r) px(g, x, y, typeof col === 'function' ? col(dx, dy) : col);
  }
}

// five tones for every material: glint, light, mid, dark, deep
const PAL = MATS.map(m => { if (!m) return null; const c = m.cols.map(hexRgb); return [shadeRgb(c[0], 0.4), c[0], c[1], c[2], shadeRgb(c[2], -0.35)]; });
const PAL_CSS = PAL.map(p => p && p.map(css));

// ---------------------------------------------------------------- rocks
// Paint a rock's cells onto its own little canvas. Edges facing up-left catch the light, edges facing down-right fall into shade.
function paintBody(b) {
  if (!b.cv) { b.cv = newCanvas(b.w, b.h); b.g = b.cv.getContext('2d'); b.im = b.g.createImageData(b.w, b.h); }
  const d = b.im.data, w = b.w, h = b.h, c = b.cells, seed = b.id * 977, dusty = !b.seen;
  for (let j = 0, idx = 0; j < h; j++) for (let i = 0; i < w; i++, idx++) {
    let v = c[idx]; const o = idx * 4;
    if (!v) { d[o + 3] = 0; continue; }
    if (dusty && isOre(v)) v = 1;              // until somebody has had a proper look, the ore is hidden under dust
    const hs = (((i * 374761393) ^ (j * 668265263) ^ seed) >>> 0) % 23;
    let t = v === 1 ? (hs < 3 ? 1 : hs < 15 ? 2 : 3) : v === HUSK ? (hs < 2 ? 1 : hs < 15 ? 2 : 3) : (hs < 6 ? 1 : hs < 16 ? 2 : 3);
    if (j === 0 || !c[idx - w] || i === 0 || !c[idx - 1]) t--;
    if (j === h - 1 || !c[idx + w] || i === w - 1 || !c[idx + 1]) t++;
    if (v === HUSK) { if ((i * 3 + j * 5 + seed) % 11 === 0) t++; }            // seams between the plates
    else if (v > 1 && hs === 22) t = 0;        // a glint in the ore
    const p = PAL[v][t < 0 ? 0 : t > 4 ? 4 : t];
    d[o] = p[0]; d[o + 1] = p[1]; d[o + 2] = p[2]; d[o + 3] = 255;
  }
  b.g.putImageData(b.im, 0, 0); b.pix = false;
}

// ---------------------------------------------------------------- pods
// A pod is a round hull with a bubble, and in the bubble a Minifolk: a produce head and no face.
const _pod = {};
function podSprite(role, headId) {
  const key = role + headId; if (_pod[key]) return _pod[key];
  const c = newCanvas(15, 14), g = c.getContext('2d'), col = ROLES[role].col, hd = HEAD[headId] || HEADS[0], cx = 7, cy = 6.5;
  const box = (x, y, w, h, co) => { g.fillStyle = co; g.fillRect(x, y, w, h); };
  if (role === 'cutter') { box(10, 5, 4, 3, INK); px(g, 11, 6, '#aab4c0'); px(g, 12, 6, '#ff8a70'); px(g, 13, 6, '#ffe9a0'); }
  if (role === 'hauler') { box(3, 10, 9, 4, INK); box(4, 11, 7, 2, '#b07a42'); box(4, 11, 7, 1, '#d8a05a'); px(g, 5, 10, '#f2c23a'); px(g, 8, 10, '#aebcc8'); }
  if (role === 'tug') { box(10, 3, 5, 3, INK); box(10, 8, 5, 3, INK); box(11, 4, 3, 1, '#cfd5dc'); box(11, 9, 3, 1, '#cfd5dc'); px(g, 13, 5, '#cfd5dc'); px(g, 13, 8, '#cfd5dc'); }
  if (role === 'scout') { box(10, 5, 4, 3, INK); px(g, 11, 6, '#aab4c0'); px(g, 12, 6, '#7ee0f0'); box(8, 0, 5, 3, INK); box(9, 1, 3, 1, '#dfe6ee'); px(g, 10, 0, '#7ee0f0'); px(g, 9, 2, INK); }
  if (role === 'borer') { box(10, 3, 2, 7, INK); box(12, 4, 2, 5, INK); px(g, 14, 6, INK); box(10, 4, 2, 5, '#aab4c0'); box(12, 5, 1, 3, '#dfe6ee'); px(g, 13, 6, '#aab4c0'); px(g, 11, 5, '#6a7482'); px(g, 11, 7, '#6a7482'); px(g, 12, 6, '#6a7482'); }
  if (role === 'popper') { disc(g, 12, 10.5, 2.9, INK); disc(g, 12, 10.5, 1.9, '#4a4658'); px(g, 11, 9, '#8f86b4'); px(g, 13, 7, INK); px(g, 14, 6, '#ffe48a'); }
  disc(g, cx, cy, 5.2, INK);
  disc(g, cx, cy, 4.2, (dx, dy) => { const s = dx + dy; return s < -2.5 ? shade(col, 0.4) : s > 2.5 ? shade(col, -0.32) : col; });
  box(3, 4, 6, 4, shade(col, -0.45));                     // the bubble's rim
  box(4, 4, 4, 4, '#bfe6f8'); px(g, 4, 4, '#ffffff'); px(g, 7, 7, '#8cc4e0');
  box(5, 5, 3, 3, hd.col); px(g, 5, 5, shade(hd.col, 0.4)); px(g, 7, 7, shade(hd.col, -0.3)); px(g, 6, 4, hd.leaf);
  return _pod[key] = { c, ax: 7, ay: 7 };
}

// ---------------------------------------------------------------- the station
// A snug round hull in barn red and cream, with a lit row of windows, a hopper mouth underneath and bunk pods that
// are added as the crew grows. The Belt Beacon is built up on its roof, and the Smelter sits beside it.
const _st = {};
const SMELT_AT = { x: 9.5, y: -ST_R - 9 };     // the top of the Smelter's chimney, from the middle of the station
function stationSprite(bunk, light, smelter) {
  const key = bunk + '.' + light + (smelter ? '.s' : ''); if (_st[key]) return _st[key];
  const W0 = 60, H0 = 84, ax = 30, ay = 56, c = newCanvas(W0, H0), g = c.getContext('2d'), R0 = ST_R;
  const box = (x, y, w, h, co) => { g.fillStyle = co; g.fillRect(ax + x, ay + y, w, h); };
  // bunk pods round the rim
  for (let n = 0; n < Math.min(8, bunk); n++) {
    const a = [Math.PI, 0, Math.PI * 0.8, Math.PI * 0.2, Math.PI * 1.2, -Math.PI * 0.2, Math.PI * 0.62, Math.PI * 0.38][n], x = ax + Math.cos(a) * (R0 + 3), y = ay + Math.sin(a) * (R0 + 3);
    disc(g, x, y, 4.4, INK); disc(g, x, y, 3.4, (dx, dy) => dx + dy < -1.5 ? '#f4ecd8' : dx + dy > 2 ? '#b8a888' : '#dcd0b4'); px(g, Math.floor(x), Math.floor(y), '#ffe48a');
  }
  // the beacon on the roof
  if (light > 0) { box(-5, -R0 - 3, 10, 5, INK); box(-4, -R0 - 2, 8, 3, '#8a8478'); box(-4, -R0 - 2, 8, 1, '#b0a898'); }
  if (light > 1) { box(-4, -R0 - 16, 8, 14, INK); for (let s = 0; s < 4; s++) box(-3, -R0 - 15 + s * 3, 6, 3, s % 2 ? '#d8463a' : '#fbf3df'); box(1, -R0 - 15, 2, 12, 'rgba(0,0,0,.14)'); }
  if (light > 2) { box(-5, -R0 - 22, 10, 7, INK); box(-4, -R0 - 21, 8, 5, '#9ad0e8'); box(-4, -R0 - 21, 2, 5, '#cfefff'); box(-6, -R0 - 23, 12, 2, INK); box(-5, -R0 - 23, 10, 1, '#d8463a'); }
  if (light > 3) { box(-2, -R0 - 20, 4, 3, '#ffe48a'); box(-1, -R0 - 20, 2, 2, '#ffffff'); box(-2, -R0 - 26, 4, 3, INK); box(-1, -R0 - 25, 2, 2, '#d8463a'); }
  // the Smelter: a squat brick furnace with a glowing door and a chimney (the hull covers its foot)
  if (smelter) {
    box(8, -R0 - 9, 3, 6, INK); box(9, -R0 - 8, 1, 5, '#8a8478'); box(8, -R0 - 9, 3, 1, INK); box(7, -R0 - 9, 5, 1, INK);
    box(6, -R0 - 4, 7, 9, INK); box(7, -R0 - 3, 5, 7, '#a25424'); box(7, -R0 - 3, 5, 1, '#d67c3a'); box(11, -R0 - 2, 1, 6, '#7a3a18');
    box(8, -R0 - 1, 3, 3, '#2a1d16'); box(8, -R0, 3, 2, '#ff9a4a'); box(9, -R0, 1, 1, '#ffe48a');
  }
  // aerial
  box(-9, -R0 - 6, 1, 7, INK); box(-10, -R0 - 7, 3, 2, INK);
  // hopper mouth
  box(-7, R0 - 3, 14, 7, INK); box(-6, R0 - 2, 12, 5, '#f2c23a'); box(-4, R0 - 1, 8, 4, '#2a1d16'); box(-6, R0 - 2, 12, 1, '#ffe48a');
  // hull
  disc(g, ax, ay, R0 + 1, INK);
  disc(g, ax, ay, R0, (dx, dy) => {
    const s = dx * 0.7 + dy;
    if (dy > -4.5 && dy < 4.5) { if (dy < -3.5 || dy > 3.5) return '#fbf3df'; return s > 9 ? '#9c2c24' : s < -10 ? '#e86a5a' : '#c8463a'; }
    return s < -12 ? '#fffaf0' : s > 12 ? '#b8a482' : s > 6 ? '#d4c4a0' : '#eaddbe';
  });
  for (let n = -2; n <= 2; n++) { box(n * 6 - 1, -2, 3, 4, INK); box(n * 6 - 1, -1, 3, 2, '#ffe48a'); box(n * 6 - 1, -1, 1, 1, '#fff8d0'); }
  // roof hatch and rivets
  box(-3, -R0 + 2, 6, 3, '#b8a482'); box(-3, -R0 + 2, 6, 1, '#fffaf0');
  for (const a of [0.7, 1.4, 2.1, 2.8, -0.7, -1.4, -2.1, -2.8]) px(g, Math.floor(ax + Math.sin(a) * (R0 - 3)), Math.floor(ay - Math.cos(a) * (R0 - 3)), 'rgba(61,42,31,.45)');
  return _st[key] = { c, ax, ay };
}

// ---------------------------------------------------------------- icons
const _MAPCOL = { '#': INK, w: '#ffffff', p: '#fbf3df', y: '#f2c23a', Y: '#ffe48a', r: '#d8463a', R: '#f08070', b: '#4f7fb8', B: '#9ac4f0', g: '#5aa335', G: '#9ad870', o: '#e8843a',
  s: '#aab4c0', S: '#dfe6ee', d: '#6a7482', n: '#8a5a32', N: '#b07a42', k: '#2a1d16' };
const ICON_MAPS = {
  star: ['.....##.....', '.....##.....', '....#YY#....', '....#YY#....', '#####YY#####', '#YYYYYYyyyy#', '.#YYYYyyyy#.', '..#YYyyyy#..', '..#Yyyyyy#..', '.#Yyy##yyy#.', '.#yy#..#yy#.', '.###....###.'],
  shop: ['........##..', '.......#s#..', '......#s#..#', '......#ss##s', '.....#Sssss#', '....#Sss###.', '...#Sss#....', '..#Sss#.....', '.#nNs#......', '#nN##.......', '#N#.........', '.#..........'],
  magnet: ['.####..####.', '#www#..#www#', '#www#..#www#', '#rRr#..#rRr#', '#rRr#..#rRr#', '#rRr####rRr#', '#rRrrrrrrRr#', '#rRRRRRRRRr#', '.#rrrrrrrr#.', '..########..', '............', '............'],
  radio: ['.#........#.', '#..#....#..#', '#.#..##..#.#', '#.#.#yy#.#.#', '#.#..##..#.#', '#..#.##.#..#', '.#...##...#.', '.....##.....', '....#ss#....', '....#ss#....', '...#ssss#...', '...######...'],
  winch: ['....####....', '...#ssss#...', '...#s##s#...', '....#ss#....', '....#ss#....', '....#ss#....', '.##.#ss#....', '#sS##ss#....', '#sS#.#s#....', '#sSs##s#....', '.#sSSSs#....', '..#####.....'],
  bunk: ['............', '#...........', '#b#.........', '#b#.......#.', '#b########b#', '#bwwRRRRRRb#', '#bwwRRRRRRb#', '#bbbbbbbbbb#', '############', '#b#......#b#', '###......###', '............'],
  beacon: ['.....##.....', '....#rr#....', '...#YYYY#...', '...#YwwY#...', '...######...', '....#ww#....', '....#rr#....', '....#ww#....', '...#rrrr#...', '...#wwww#...', '..#rrrrrr#..', '..########..'],
  thrust: ['...######...', '...#sSSs#...', '...#ssss#...', '..#dssssd#..', '..########..', '...#oYYo#...', '...#oYYo#...', '...#oYyo#...', '....#oy#....', '....#oo#....', '.....##.....', '............'],
  basket: ['...######...', '..#......#..', '.#..y.S...#.', '.#.yyrSS..#.', '############', '#NnNnNnNnNn#', '#nNnNnNnNnN#', '#NnNnNnNnNn#', '.#nNnNnNnN#.', '.#NnNnNnNn#.', '..########..', '............'],
  scoop: ['............', '..B.........', '.B..B.......', 'B..B..B.....', 'B.B..B..###.', 'B.B.B..#bbb#', 'B.B.B..#bBb#', 'B.B..B.#bbb#', 'B..B..B.###.', '.B..B.......', '..B.........', '............'],
  lens: ['....####....', '..##BBBB##..', '.#BBwwBBBB#.', '.#BwwBBBBb#.', '#BBwBBBBBbb#', '#BBBBBBBBbb#', '#BBBBBBBbbb#', '#BBBBBBbbbb#', '.#BBBbbbbb#.', '.#bbbbbbbb#.', '..##bbbb##..', '....####....'],
  poker: ['.........w.w', '..........Y.', '.........YwY', '........Y.Y.', '.......Y....', '......Y.....', '.....Y......', '....Y.......', '.###Y.......', '#ss#........', '#sSs#.......', '#####.......'],
  hold: ['............', '.##########.', '#NNNNNNNNNN#', '############', '#nN#nNnN#nN#', '#nN#NnNn#nN#', '#nN#nNnN#nN#', '#nN#NnNn#nN#', '#nN#nNnN#nN#', '############', '............', '............'],
  cut: ['r...........', '.r....###...', '...r.#sss#..', '....r#ssss#.', '.###..rsss#.', '#sss#..r.#..', '#ssss#..r...', '#ssss#...r..', '.#sss#......', '..###.....r.', '...........r', '............'],
  fit: ['....####....', '..##....##..', '.#........#.', '.#...##...#.', '#...#..#...#', '#..#.rr.#..#', '#..#.rr.#..#', '#...#..#...#', '.#...##...#.', '.#........#.', '..##....##..', '....####....'],
  gear: ['....####....', '.##.#ss#.##.', '#ss##ss##ss#', '#sSSsssssss#', '.#Ss####ss#.', '##s#....#s##', '#ss#....#sd#', '##s#....#d##', '.#ss####dd#.', '#sssssssddd#', '#ss##sd##dd#', '.##.#dd#.##.'],
  mast: ['....####....', '....#NN#....', '.####Nn####.', '.#pp#Nn#pp#.', '.####Nn####.', '....#Nn#....', '....#Nn#....', '....#Nn#....', '...##Nn##...', '..#ssssss#..', '..#sdddds#..', '..########..'],
  pierce: ['.....##.....', '....#Bw#....', '....#BB#....', '...#BwBb#...', '...#BBBb#...', 'rr#BBBBbb#YY', 'rr#BBBBbb#YY', '.#BBBBBbbb#.', '.#BBBBbbbb#.', '############', '............', '............'],
  drill: ['............', '.####.......', '#sSs##......', '#sSsdS##....', '#sSsdSsd##..', '#sSsdSsdSs##', '#sSsdSsdSs##', '#sSsdSsd##..', '#sSsdS##....', '#sSs##......', '.####.......', '............'],
  pip: ['.........Y..', '........#o#.', '.......#....', '...#####....', '..#ddddd#...', '.#dSdddkk#..', '.#dSddkkk#..', '.#dddkkkk#..', '.#ddkkkkk#..', '..#kkkkk#...', '...#####....', '............'],
  smelter: ['.......###..', '.......#s#..', '.......#s#..', '..########..', '.#NNNNNNNN#.', '.#nnnnnnnn#.', '.#n######n#.', '.#n#oYYo#n#.', '.#n#YwwY#n#.', '.#n#oYYo#n#.', '.#nnnnnnnn#.', '.##########.'],
  hearth: ['.....#......', '....#o#.....', '....#o#.#...', '...#oo##o#..', '..#ooYoooo#.', '..#oYYYooo#.', '.#ooYwYYoo#.', '.#oYYwwYoo#.', '.#oYwwwYoo#.', '..#oYwwYo#..', '...#oooo#...', '....####....'],
  warn: ['.....##.....', '....#YY#....', '....#YY#....', '...#Y##Y#...', '...#Y##y#...', '..#YY##yy#..', '..#YY##yy#..', '.#YYY##yyy#.', '.#YYYYyyyy#.', '#YYYY##yyyy#', '#YYYyyyyyyy#', '############'],
};
const _ico = {};
function iconCanvas(k) {
  const c = newCanvas(16, 16), g = c.getContext('2d');
  if (ICON_MAPS[k]) { ICON_MAPS[k].forEach((row, y) => { for (let x = 0; x < row.length; x++) { const co = _MAPCOL[row[x]]; if (co) px(g, x + 2, y + 2, co); } }); }
  else if (MAT[k]) {                           // a little heap of the stuff
    const m = MAT[k], P = PAL_CSS[m.i];
    const lump = (x, y, r) => {
      if (m.gem) { for (let dy = -r - 1; dy <= r + 1; dy++) for (let dx = -r - 1; dx <= r + 1; dx++) { const q = Math.abs(dx) + Math.abs(dy); if (q <= r + 1) px(g, x + dx, y + dy, q > r ? INK : dx + dy < -1 ? P[0] : dx + dy > 1 ? P[3] : dx < 0 ? P[1] : P[2]); } }
      else { disc(g, x + 0.5, y + 0.5, r + 1, INK); disc(g, x + 0.5, y + 0.5, r, (dx, dy) => dx + dy < -r * 0.7 ? P[1] : dx + dy > r * 0.7 ? P[3] : P[2]); px(g, x - 1, y - 1, P[0]); }
    };
    lump(4, 10, 3); lump(11, 10, 3); lump(8, 5, 3);
  }
  else if (k.slice(0, 4) === 'bar_' && MAT[k.slice(4)]) {      // two bars of the stuff, stacked
    const P = PAL_CSS[MAT[k.slice(4)].i];
    const bar = (x, y) => {
      g.fillStyle = INK; g.fillRect(x + 1, y, 9, 1); g.fillRect(x, y + 1, 11, 4); g.fillRect(x + 1, y + 5, 9, 1);
      g.fillStyle = P[2]; g.fillRect(x + 1, y + 1, 9, 4); g.fillStyle = P[1]; g.fillRect(x + 2, y + 1, 7, 1); g.fillStyle = P[3]; g.fillRect(x + 1, y + 4, 9, 1);
      px(g, x + 2, y + 2, P[0]); px(g, x + 3, y + 2, P[0]);
    };
    bar(4, 9); bar(1, 4);
  }
  else if (k === 'coin') { disc(g, 8, 8, 7, INK); disc(g, 8, 8, 6, (dx, dy) => dx + dy < -4 ? '#fff29a' : dx + dy > 4 ? '#c08a1a' : '#f2c23a'); disc(g, 8, 8, 3.2, '#ffe48a'); disc(g, 8.3, 8.3, 2.2, '#f2c23a'); }
  else if (ROLES[k]) { const s = podSprite(k, 'apple'); g.drawImage(s.c, 0, 1); }
  return c;
}
function iconURL(k) { return _ico[k] || (_ico[k] = iconCanvas(k).toDataURL()); }
const _podURL = {};
function podURL(role, head) { const key = role + head; if (!_podURL[key]) { const c = newCanvas(16, 16); c.getContext('2d').drawImage(podSprite(role, head).c, 0, 1); _podURL[key] = c.toDataURL(); } return _podURL[key]; }

// ---------------------------------------------------------------- the sky
function seeded(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
function starTile(seed, n, bright) {
  const c = newCanvas(256, 256), g = c.getContext('2d'), rnd = seeded(seed);
  for (let i = 0; i < n; i++) {
    const x = (rnd() * 256) | 0, y = (rnd() * 256) | 0, t = rnd();
    px(g, x, y, t < 0.6 ? 'rgba(200,190,230,' + (0.25 + bright * 0.3) + ')' : t < 0.9 ? 'rgba(255,240,210,' + (0.5 + bright * 0.4) + ')' : '#ffffff');
  }
  return c;
}
// soft clouds of colour, banded and dithered so they stay pixel art
function nebula(seed) {
  const N = 256, c = newCanvas(N, N), g = c.getContext('2d'), im = g.createImageData(N, N), d = im.data, rnd = seeded(seed), G = 9;
  const lat = (oct) => { const a = []; for (let i = 0; i < (G * oct + 1) * (G * oct + 1); i++) a.push(rnd()); return a; };
  const l1 = lat(1), l2 = lat(2), l3 = lat(1);
  const samp = (a, oct, x, y) => { const n = G * oct, fx = x / N * (n - 1), fy = y / N * (n - 1), i = fx | 0, j = fy | 0, tx = fx - i, ty = fy - j, sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty), w = n + 1;
    return lerp(lerp(a[j * w + i], a[j * w + i + 1], sx), lerp(a[(j + 1) * w + i], a[(j + 1) * w + i + 1], sx), sy); };
  const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const ex = (x - N / 2) / (N / 2), ey = (y - N / 2) / (N / 2), edge = Math.max(0, 1 - (ex * ex + ey * ey));
    const v = (samp(l1, 1, x, y) * 0.65 + samp(l2, 2, x, y) * 0.35) * edge + (bayer[(y & 3) * 4 + (x & 3)] / 16 - 0.5) * 0.09, hue = samp(l3, 1, x, y);
    const o = (y * N + x) * 4; let col = null;
    if (v > 0.58) col = hue > 0.5 ? [92, 52, 118] : [44, 88, 116];
    else if (v > 0.48) col = hue > 0.5 ? [64, 40, 94] : [36, 62, 98];
    else if (v > 0.38) col = [40, 29, 68];
    if (col) { d[o] = col[0]; d[o + 1] = col[1]; d[o + 2] = col[2]; d[o + 3] = 255; }
  }
  g.putImageData(im, 0, 0); return c;
}
// the Moon, far off, with the glass of Dragonmelon Dome catching the light
function moonSprite() {
  const R0 = 30, c = newCanvas(R0 * 2 + 4, R0 * 2 + 4), g = c.getContext('2d'), cx = R0 + 2, cy = R0 + 2, rnd = seeded(77);
  const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  disc(g, cx, cy, R0, (dx, dy) => { const s = (dx * 0.8 + dy * 0.6) / R0 + (bayer[((dy + 64) & 3) * 4 + ((dx + 64) & 3)] / 16 - 0.5) * 0.3; return s > 0.5 ? '#5c5870' : s > 0.12 ? '#8e88a0' : s > -0.45 ? '#b8b2c4' : '#d8d2dc'; });
  for (let n = 0; n < 9; n++) {
    const a = rnd() * TAU, dd = rnd() * (R0 - 7), x = cx + Math.cos(a) * dd, y = cy + Math.sin(a) * dd, r = 1.5 + rnd() * 3.5;
    disc(g, x, y, r, 'rgba(60,54,84,.5)'); disc(g, x + 0.6, y + 0.6, r * 0.7, 'rgba(60,54,84,.35)');
  }
  // the Dome
  const dx = cx - 10, dy = cy - 15;
  for (let y = -5; y <= 0; y++) for (let x = -5; x <= 5; x++) { const q = (x + 0.5) * (x + 0.5) + (y + 0.5) * (y + 0.5); if (q <= 21) px(g, dx + x, dy + y, q > 13 ? '#dff6ff' : '#7ec8d8'); }
  px(g, dx - 2, dy - 1, '#5aa335'); px(g, dx, dy - 2, '#5aa335'); px(g, dx + 1, dy - 1, '#e83a8a'); px(g, dx - 1, dy, '#8cc84a'); px(g, dx + 2, dy, '#5aa335');
  for (let x = -5; x <= 5; x++) px(g, dx + x, dy + 1, '#8e88a0');
  return c;
}
// a soft round light, for the glow of lasers and windows on better machines
function glowSprite(col) {
  const c = newCanvas(64, 64), g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32), rgb = hexRgb(col).join(',');
  gr.addColorStop(0, 'rgba(' + rgb + ',.85)'); gr.addColorStop(0.35, 'rgba(' + rgb + ',.3)'); gr.addColorStop(1, 'rgba(' + rgb + ',0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return c;
}
