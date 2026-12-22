// Minifolk Meteor Mines — the picture of the Moon. Unlike the belt, this is a place with a ground to stand on: things
// are drawn from the back of the plain to the front, so that whoever is nearer stands in front of what is behind.
'use strict';

const MV = { prints: [], pings: [], door: 0, art: null, list: [] };
const LAMPS = [[-10, -58], [10, -58], [-10, -38], [10, -38]];
const GAITS = [1.3, 2.3, 0.7, 1.8, 1.0];        // everybody bounces along in a way of their own

function moonEvent(e) {
  const rich = quality().parts > 500;
  if (e.t === 'chip') { const P = PAL_CSS[e.k]; for (let n = rich ? 4 : 2; n > 0; n--) part(e.x, e.y, rand(-9, 9), rand(-12, -2), rand(0.3, 0.8), n % 2 ? P[2] : '#c4bedc', false); if (e.k > 1 && Math.random() < 0.5) part(e.x, e.y, rand(-3, 3), rand(-8, -3), 0.4, '#ffffff', false); }
  else if (e.t === 'whack') { for (let n = rich ? 7 : 4; n > 0; n--) part(e.x, e.y, rand(-14, 14), rand(-14, 0), rand(0.3, 0.9), n % 2 ? '#ffe48a' : '#c4bedc', n % 3 === 0); R.shake = Math.max(R.shake, 0.1); }
  else if (e.t === 'lode') { for (let n = rich ? 40 : 18; n > 0; n--) { const a = rand(0, TAU), v = rand(4, 16); part(e.x + Math.cos(a) * e.r, e.y + Math.sin(a) * e.r * 0.5, Math.cos(a) * v, Math.sin(a) * v * 0.5 - 6, rand(0.6, 1.6), n % 3 === 0 ? '#7ee0f0' : n % 3 === 1 ? '#c4bedc' : '#8e88a8', n % 2 === 0); } R.boom = { x: e.x, y: e.y, r: e.r, t: 0 }; }
  else if (e.t === 'door') MV.door = 0.8;
  else if (e.t === 'flag') for (let n = 10; n > 0; n--) { const a = n / 10 * TAU; part(e.x + Math.cos(a) * 6, e.y + Math.sin(a) * 3 - 4, Math.cos(a) * 8, Math.sin(a) * 5 - 3, 0.6, n % 2 ? '#f08070' : '#ffe48a', false); }
  else if (e.t === 'bleep') MV.pings.push({ x: e.x + 8, y: e.y + 2, t: 0 });
  else if (e.t === 'tip') for (let n = 5; n > 0; n--) part(e.x + rand(-6, 0), e.y - 8, rand(-4, 4), rand(-8, -2), rand(0.3, 0.7), '#c4bedc', false);
}
// feet and wheels leave marks in the dust, which the next lot of feet wear away
function printAt(x, y, wheel) { const P = MV.prints; if (P.length >= 520) P.shift(); P.push({ x, y, t: R.t, w: wheel }); }

function moonScene(g, bw, bh, z, ox, oy, dt, q, ps, thin) {
  const A = MV.art || (MV.art = { depot: depotSprite(), garage: garageSprite(), lamp: lampSprite(), apron: apronSprite() });
  const lift = R.lift, tiny = z < 0.85, u = Math.max(1, Math.round(z));
  const put = (s, x, y, flip, sc) => { const k = z * (sc || 1); g.setTransform(flip ? -k : k, 0, 0, k, Math.round(x * z + ox), Math.round(y * z + oy)); g.drawImage(s.c, -s.ax, -s.ay); g.setTransform(1, 0, 0, 1, 0, 0); };
  const shadow = (x, y, w, h, a) => { g.fillStyle = 'rgba(22,16,40,' + (a || 0.34) + ')'; const W0 = Math.max(2, Math.round(w * z)), H0 = Math.max(1, Math.round(h * z)); g.fillRect(Math.round(x * z + ox - W0 / 2), Math.round(y * z + oy - H0 / 2), W0, H0); if (H0 > 2) g.fillRect(Math.round(x * z + ox - W0 / 2) + u, Math.round(y * z + oy - H0 / 2) - u, W0 - 2 * u, H0 + 2 * u); };
  const seen = (x, y, m) => { const sx = x * z + ox, sy = y * z + oy, r = m * z; return sx > -r && sy > -r && sx < bw + r && sy < bh + r; };

  // the airlock: its apron, and the light that spills out when the door opens
  put(A.apron, AIRLOCK.x, HORIZON);
  if (MV.door > 0) {
    MV.door = Math.max(0, MV.door - dt);
    g.globalAlpha = Math.min(1, MV.door * 2.5); g.fillStyle = '#fff2b8'; g.fillRect(Math.round(ox - 7 * z), Math.round(oy + (HORIZON - 15) * z), Math.round(14 * z), Math.round(15 * z));
    if (q.glow) { const r = 26 * z; g.globalCompositeOperation = 'lighter'; g.drawImage(R.sky.warm, ox - r, oy + (HORIZON - 6) * z - r, r * 2, r * 2); g.globalCompositeOperation = 'source-over'; }
    g.globalAlpha = 1;
  }
  // marks in the dust
  if (!tiny) for (const p of MV.prints) {
    const age = R.t - p.t; if (age > 40) continue;
    g.fillStyle = age < 12 ? 'rgba(40,34,62,.5)' : age < 26 ? 'rgba(40,34,62,.32)' : 'rgba(40,34,62,.16)';
    g.fillRect(Math.round(p.x * z + ox), Math.round(p.y * z + oy), p.w ? thin : Math.max(1, Math.round(z * 1.4)), Math.max(1, Math.round(z * (p.w ? 0.6 : 0.8))));
  }
  // a Prospector's bleeper: rings spreading over the ground
  for (let n = MV.pings.length - 1; n >= 0; n--) {
    const p = MV.pings[n]; p.t += dt; if (p.t > 0.7) { MV.pings.splice(n, 1); continue; }
    g.fillStyle = 'rgba(126,224,240,' + (1 - p.t / 0.7).toFixed(2) + ')';
    for (let i = 0; i < 18; i++) { const a = i / 18 * TAU, r = 3 + p.t * 22; g.fillRect(Math.round((p.x + Math.cos(a) * r) * z + ox), Math.round((p.y + Math.sin(a) * r * 0.5) * z + oy), thin, thin); }
  }

  // everything that stands on the ground, back to front
  const L = MV.list; L.length = 0;
  L.push([DEPOT.y, 1, null], [GARAGE.y, 2, null], [1, 3, null]);
  for (const p of LAMPS) L.push([p[1], 4, p]);
  for (const b of M.rocks) if (!b.dead && seen(b.x, b.y, b.r + 16)) L.push([b.y + b.r * 0.45, 5, b]);
  if (!tiny) for (const n of M.nugs) if (!n.dead && seen(n.x, n.y, 4)) L.push([n.y, 6, n]);
  for (const f of M.folk) if (f.st !== 'in' && seen(f.x, f.y, 30)) L.push([f.y, f.role === 'tug' ? 8 : 7, f]);
  L.push([M.fig.y, 9, M.fig]);
  L.sort((a, b) => a[0] - b[0]);

  const aboard = lift ? clamp(lift.t / (LIFT_GO - 0.3), 0, 1) : 0, ak = aboard * aboard * (3 - 2 * aboard), flown = lift && lift.t > LIFT_GO;
  let up = 0;
  if (lift) {                                   // liftoff: a rumble and a lot of dust, then up and away past the Dome
    const t = lift.t; up = t > LIFT_GO ? 0.5 * 44 * (t - LIFT_GO) * (t - LIFT_GO) : 0;
    R.shake = Math.max(R.shake, t > LIFT_GO ? 0.5 : 0.2 + 0.2 * t / LIFT_GO);
    for (let n = q.parts > 500 ? 5 : 2; n > 0; n--) {
      if (t > LIFT_GO) part(rand(-11, 11), ST_R + 3 - up, rand(-5, 5), rand(18, 44), rand(0.3, 0.8), n % 3 === 0 ? '#ffffff' : n % 3 === 1 ? '#ffe48a' : '#ff9a4a', true);
      if (up < 60) { const a = rand(0, Math.PI), v = rand(8, 26); part(Math.cos(a) * 14, ST_R + 2, Math.cos(a) * v, Math.sin(a) * v * 0.35 - 1, rand(0.8, 2), n % 2 ? '#c4bedc' : '#8e88a8', true); }
    }
  }
  const walker = (f, role, head, sc) => {
    let x = f.x, y = f.y;
    if (ak > 0) { if (ak >= 1) return; x = lerp(x, 0, ak); y = lerp(y, 8, ak); }
    if (tiny) { const sx = Math.round(x * z + ox), sy = Math.round(y * z + oy); g.fillStyle = INK; g.fillRect(sx - 2, sy - 5, 4, 6); g.fillStyle = role === 'fig' ? '#f2c23a' : ROLES[role].col; g.fillRect(sx - 1, sy - 2, 2, 2); g.fillStyle = '#fbf3df'; g.fillRect(sx - 1, sy - 4, 2, 2); return; }
    const moving = f.mv || ak > 0, digging = f.st === 'dig' && !f.mv;
    let pose = 'stand', fr = 0, sack = 0;
    if (moving) { pose = 'walk'; fr = Math.floor(ak > 0 ? R.t * 14 : f.step) % WALK_FRAMES; }
    else if (digging) { pose = 'dig'; fr = f.sw < 0.34 ? 0 : f.sw < 0.55 ? 1 : f.sw < 0.82 ? 2 : 0; }
    else if (role === 'hauler' && f.nug) pose = 'rake';
    else if (f.st === 'scan') { pose = 'scan'; fr = Math.floor(R.t * 5) % 2; }
    if (role === 'hauler' && f.hold.length) sack = clamp(Math.ceil(f.hold.length / sackSize(f.c) * 3), 1, 3);
    const hop = moving ? Math.abs(Math.sin((ak > 0 ? R.t * 7 : f.step * Math.PI / 3))) * GAITS[f.id % GAITS.length] : 0;
    shadow(x, y + 0.5, 9 * sc - hop, 2);
    put(suitSprite(role, head, pose, fr, sack), x, y - hop, f.face < 0, sc);
    // footprints as they go
    if (f.mv && !lift) { const k = Math.floor(f.step / 3); if (k !== f.pk) { f.pk = k; printAt(f.x + (k % 2 ? 1.2 : -1.2), f.y + 0.4, false); } }
    const c = f.c;
    if (c && c.rk > 0) {                        // rank pips over the helmet
      const s = u, n = c.rk, x0 = Math.round(x * z + ox - (n * (s + 1) - 1) / 2), y0 = Math.round((y - hop - 21 * sc) * z + oy) - s;
      g.fillStyle = INK; g.fillRect(x0 - 1, y0 - 1, n * (s + 1) + 1, s + 2); g.fillStyle = n > 2 ? '#fff29a' : '#f2c23a'; for (let i = 0; i < n; i++) g.fillRect(x0 + i * (s + 1), y0, s, s);
    }
    if (f.em && !lift) put(emoteSprite(f.em), x + 1, y - 22 * sc - (c && c.rk ? 3 : 0) + Math.sin(R.t * 5) * 0.5);
  };
  for (const it of L) {
    const kind = it[1], o = it[2];
    if (kind === 1) { shadow(DEPOT.x + 4, DEPOT.y + 0.5, 40, 3); put(A.depot, DEPOT.x, DEPOT.y); if (R.flash > 0) { g.fillStyle = 'rgba(255,240,170,' + (R.flash * 0.7).toFixed(2) + ')'; g.fillRect(Math.round((DEPOT.x - 5) * z + ox), Math.round((DEPOT.y - 14) * z + oy), Math.round(12 * z), Math.round(9 * z)); R.flash = Math.max(0, R.flash - dt * 3); } }
    else if (kind === 2) { shadow(GARAGE.x + 3, GARAGE.y + 0.5, 38, 3); put(A.garage, GARAGE.x, GARAGE.y); }
    else if (kind === 3) {                      // the pad, with as much of the ship on it as has been built
      const st = yardSprite(Math.min(S.ship, SHIP.length), !flown), sx = Math.round(ox), sy = Math.round(oy);
      g.globalAlpha = 0.4; g.fillStyle = '#16102a'; g.fillRect(Math.round(sx + 20.5 * z), Math.round(sy - 6 * z), Math.round(9 * z), Math.round(18 * z)); g.globalAlpha = 1;
      g.setTransform(z, 0, 0, z, sx, sy); g.drawImage(st.c, -st.ax, -st.ay); g.setTransform(1, 0, 0, 1, 0, 0);
      if (flown) {
        const fl = stationSprite(0, 0, false), uy = Math.round(sy - up * z);
        for (const ex of [-9, 9]) for (let i = 0; i < 7; i++) {          // two engine flames, white at the bell and red at the tip
          const w = Math.max(1, Math.round((6 - i * 0.8 + (Math.floor(R.t * 30 + i + ex) % 2)) * z)), y = uy + Math.round((ST_R + 2 + i * 3) * z);
          if (i === 6 && Math.floor(R.t * 18) % 2) continue;
          g.fillStyle = i < 2 ? '#ffffff' : i < 4 ? '#ffe48a' : i < 6 ? '#ffb040' : '#ff7a3a'; g.fillRect(Math.round(sx + ex * z - w / 2), y, w, Math.round(3 * z) + u);
        }
        g.setTransform(z, 0, 0, z, sx, uy); g.drawImage(fl.c, -fl.ax, -fl.ay); g.setTransform(1, 0, 0, 1, 0, 0);
        if (q.glow) { const gr = 30 * z; g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.8; g.drawImage(R.sky.gold, sx - gr, uy + (ST_R + 8) * z - gr, gr * 2, gr * 2); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
      }
      if (S.shipOn && S.ship < SHIP.length && !lift && Math.random() < dt * 3) part(rand(-ST_R, ST_R), rand(-ST_R, ST_R), rand(-3, 3), rand(-8, -2), rand(0.2, 0.5), Math.random() < 0.5 ? '#ffe48a' : '#ffffff', false);      // a welder's spark
      if (R.t % 1.6 < 0.25) { g.fillStyle = '#ff5a4a'; g.fillRect(Math.round(sx - 10 * z), Math.round(sy - (ST_R + 8) * z), Math.max(1, Math.round(z * 2)), u); }
    }
    else if (kind === 4) { shadow(o[0] + 1, o[1] + 0.5, 5, 2); put(A.lamp, o[0], o[1]); }
    else if (kind === 5) {
      const b = o; if (!b.cv || Math.abs(b.pr - b.r) > 0.45 || (b.pl - b.left) > b.left * 0.25) paintBoulder(b);
      const drop = b.fresh > 0 ? b.fresh * b.fresh * 5 : 0;                 // newly come up, or come down: it settles
      shadow(b.x + 1.5, b.y + b.r * 0.42, b.r * 2.1, Math.max(2, b.r * 0.5), 0.38);
      g.setTransform(z, 0, 0, z, Math.round(b.x * z + ox), Math.round((b.y - (b.lode ? -drop : drop)) * z + oy)); g.drawImage(b.cv, -b.ax, -b.ay); g.setTransform(1, 0, 0, 1, 0, 0);
      if (b.id === M.flag) put(flagSprite(Math.floor(R.t * 4) % 2), b.x + b.r * 0.35, b.y - b.r * 1.05);
      if (b === UI.sel) { g.fillStyle = '#ffffff'; for (let i = 0; i < 28; i++) { const a = i / 28 * TAU + R.t * 0.5; g.fillRect(Math.round((b.x + Math.cos(a) * (b.r + 4)) * z + ox), Math.round((b.y - b.r * 0.2 + Math.sin(a) * (b.r * 0.8 + 3)) * z + oy), thin, thin); } }
    }
    else if (kind === 6) {
      const n = o, P = PAL_CSS[n.k], s = Math.max(2, Math.round(z * 2.2)); let x = n.x, y = n.y, h = 0;
      if (n.a < 0.45) { const k = n.a / 0.45; x = lerp(n.ox, n.x, k); y = lerp(n.oy, n.y, k); h = Math.sin(k * Math.PI) * 9; }
      const sx = Math.round(x * z + ox), sy = Math.round(y * z + oy);
      g.fillStyle = 'rgba(22,16,40,.4)'; g.fillRect(sx - (s >> 1) + 1, sy, s, Math.max(1, s >> 1));
      const ty = sy - Math.round(h * z) - s + 1;
      g.fillStyle = INK; g.fillRect(sx - (s >> 1) - 1, ty - 1, s + 2, s + 2); g.fillStyle = P[2]; g.fillRect(sx - (s >> 1), ty, s, s); g.fillStyle = P[1]; g.fillRect(sx - (s >> 1), ty, Math.max(1, s - 1), Math.max(1, s - 1)); g.fillStyle = P[3]; g.fillRect(sx - (s >> 1) + s - 1, ty + s - 1, 1, 1);
      if (n.k > 1 && ((R.t * 2 + n.x * 0.37) % 3) < 0.2) { g.fillStyle = '#ffffff'; g.fillRect(sx - (s >> 1), ty, 1, 1); }
    }
    else if (kind === 7) walker(o, o.role, o.c.head, 1);
    else if (kind === 8) {                      // a rover and its trailer
      const f = o, cap = trailerSize(), load = f.hold.length ? clamp(Math.ceil(f.hold.length / cap * 3), 1, 3) : 0;
      if (tiny) { const sx = Math.round(f.x * z + ox), sy = Math.round(f.y * z + oy); g.fillStyle = INK; g.fillRect(sx - 4, sy - 4, 8, 5); g.fillStyle = ROLES.tug.col; g.fillRect(sx - 3, sy - 3, 6, 3); continue; }
      if (ak > 0) {                             // liftoff: it races in to the pad, and the driver hops out and aboard
        const tx = f.x < 0 ? -44 : 44, x = lerp(f.x, tx, ak), y = lerp(f.y, 12, ak), go = ak < 1, fr = go ? Math.floor(R.t * 10) % 2 : 0;
        shadow(x, y + 0.5, 38, 3); put(roverSprite(go ? f.c.head : 'none', fr, load, load ? f.hold[f.hold.length - 1] : 1), x, y - (fr ? 0.5 : 0), tx < f.x); continue;
      }
      shadow(f.x, f.y + 0.5, 38, 3);
      put(roverSprite(f.c.head, f.mv ? Math.floor(f.step * 0.8) % 2 : 0, load, load ? f.hold[f.hold.length - 1] : 1), f.x, f.y - (f.mv && Math.floor(f.step * 0.8) % 2 ? 0.5 : 0), f.face < 0);
      if (f.mv) { const k = Math.floor(f.step / 1.2); if (k !== f.pk) { f.pk = k; printAt(f.x - f.face * 4, f.y - 0.8, true); printAt(f.x - f.face * 4, f.y + 1, true); if (Math.random() < 0.5) part(f.x - f.face * 18, f.y - 1, -f.face * rand(2, 8), rand(-5, -1), rand(0.4, 0.9), '#a8a2c0', false); } }
      if (f.c.rk > 0) { const s = u, n = f.c.rk, x0 = Math.round((f.x + f.face * 8) * z + ox - (n * (s + 1) - 1) / 2), y0 = Math.round((f.y - 23) * z + oy) - s; g.fillStyle = INK; g.fillRect(x0 - 1, y0 - 1, n * (s + 1) + 1, s + 2); g.fillStyle = n > 2 ? '#fff29a' : '#f2c23a'; for (let i = 0; i < n; i++) g.fillRect(x0 + i * (s + 1), y0, s, s); }
    }
    else if (kind === 9) walker(o, 'fig', 'fig', 1.15);
  }

  // meteors on their way down: a mark where each will land, a shadow that gathers under it, and the rock itself, burning
  for (const f of M.falls) {
    const b = f.b, k = clamp(f.t / 1.6, 0, 1), tx = b.x * z + ox, ty = b.y * z + oy, fx = b.x - k * 170, fy = b.y - k * 400;
    if (!b.cv) paintBoulder(b);
    if (Math.floor(R.t * 8) % 2) { g.fillStyle = '#ff9a4a'; for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; g.fillRect(Math.round(tx + Math.cos(a) * (b.r + 3) * z), Math.round(ty + Math.sin(a) * (b.r * 0.5 + 2) * z), thin, thin); } }
    shadow(b.x + 1.5, b.y + b.r * 0.42, b.r * 2.1 * (1 - k * 0.6), Math.max(2, b.r * 0.5 * (1 - k * 0.6)), 0.4 * (1 - k));
    const mx = fx * z + ox, my = fy * z + oy, fl = Math.floor(R.t * 24) % 3, zz = z * (1 + 0.3 * k);
    for (let n = 0; n < 5; n++) {
      const off = (n - 2) * b.r * 0.34 * z, len = (1.6 + ((n * 7 + fl * 3) % 5) * 0.5) * b.r * z * (n === 2 ? 1.4 : 1);
      pixLine(g, mx + off * 0.92, my - off * 0.39, mx + off * 0.92 - len * 0.39, my - off * 0.39 - len * 0.92, Math.max(1, Math.round(z * (n === 2 ? 2 : 1.2))), (n + fl) % 3 === 0 ? '#ffe48a' : (n + fl) % 3 === 1 ? '#ffb040' : '#ff7a3a');
    }
    g.setTransform(zz, 0, 0, zz, Math.round(mx), Math.round(my)); g.drawImage(b.cv, -b.ax, -b.ay); g.setTransform(1, 0, 0, 1, 0, 0);
    if (q.glow) { const gr = b.r * 2.2 * z; g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.75; g.drawImage(R.sky.red, mx - gr, my - gr, gr * 2, gr * 2); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
    for (let n = q.parts > 500 ? 4 : 2; n > 0; n--) part(fx + rand(-b.r, b.r) * 0.7, fy + rand(-b.r, b.r) * 0.7, rand(-10, 4), rand(-20, -4), rand(0.4, 1.1), n % 2 ? '#ffb040' : '#ffe48a', true);
  }
  if (R.boom) { const B = R.boom; B.t += dt; if (B.t > 0.45) R.boom = null; else { g.fillStyle = 'rgba(255,236,170,' + (1 - B.t / 0.45).toFixed(2) + ')'; const r = B.r * (0.4 + B.t * 3.4); for (let i = 0; i < 40; i++) { const a = i / 40 * TAU; g.fillRect(Math.round((B.x + Math.cos(a) * r) * z + ox), Math.round((B.y + Math.sin(a) * r * 0.55) * z + oy), ps, ps); } } }
  // lamplight
  if (q.glow) {
    g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.32 + 0.04 * Math.sin(R.t * 1.3);
    for (const p of LAMPS) { const r = 13 * z; g.drawImage(R.sky.warm, p[0] * z + ox - r, (p[1] - 14) * z + oy - r, r * 2, r * 2); }
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  }
}
