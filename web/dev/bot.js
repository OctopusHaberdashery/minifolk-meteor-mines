// Minifolk Meteor Mines — an autoplayer for pacing tests. It pokes the nearest rock without rest, sells what it does not
// need and buys the cheapest thing on offer, so it is quicker than a person: read its hours as a floor.
'use strict';

function botThink() {
  if (onMoon()) {                              // on foot: keep Foreman Fig at a boulder near the Depot
    if (siteNow()) { if (M.fig.st !== 'site') figGo(0, 0); }      // the ship is going up: Fig lends a hand
    else if (!rockById(M.fig.rock)) { let pk = null, pd = 1e9; for (const b of M.rocks) { const d = Math.hypot(b.x - HATCH.x, b.y - HATCH.y); if (!b.dead && d < pd) { pd = d; pk = b; } } if (pk) figGo(pk.x, pk.y - pk.r * 0.35); }
  }
  // point the Poker at ore in the nearest rock
  let best = null, bd = 1e9;
  for (const b of W.bodies) { const d = Math.hypot(b.x, b.y); if (d < 200 && b.n > 0 && d - (b.oreN ? 60 : 0) < bd) { bd = d - (b.oreN ? 60 : 0); best = b; } }
  if (best) {
    POKE.on = true; POKE.x = best.x; POKE.y = best.y;
    const ol = oreCells(best);
    if (ol.length) { const idx = ol[(Math.random() * ol.length) | 0]; g2w(best, idx % best.w + 0.5, ((idx / best.w) | 0) + 0.5, _p); POKE.x = _p[0]; POKE.y = _p[1]; }
  } else POKE.on = false;
  // pick out rocks in the deep belt for the Tugs: the most ore for the trip, with enough Tugs to keep it moving
  const nt = onMoon() ? 0 : roleCount('tug');
  if (nt) {
    let asked = 0, mooredN = 0; for (const b of W.bodies) { if (b.want > 0) asked++; if (b.moored) mooredN++; }
    while (asked + mooredN < berths() && asked < nt) {
      let pk = null, ps = 0;
      for (const b of W.bodies) {
        if (b.dead || b.moored || b.want > 0 || b.tugs.length || b.n < 60) continue;
        const worth = b.seen ? b.oreN : b.n * 0.08, sc = worth / (120 + Math.hypot(b.x, b.y)); if (worth > 40 && sc > ps) { ps = sc; pk = b; }
      }
      if (!pk) break;
      setWant(pk, clamp(Math.ceil(2 * pk.mass / (TOW_K * tugPull())), 1, Math.min(MAX_HITCH, nt))); asked++;
    }
  }
  // sell, keeping back what the Beacon needs and a little for the Smelter to be getting on with
  const B = buildNow();
  for (let k = 1; k < NM; k++) { const id = MATS[k].id; sell(id, Math.max(0, (S.inv[id] || 0) - (B && B.need[id] || 0) - smeltKeep(id))); sellBars(id); }
  if (B && canLight()) buildLight();
  if (B && canShip()) buildShip();
  if (shipReady()) launch();
  // buy the cheapest thing going, keeping the crew balanced
  for (let guard = 0; guard < 20; guard++) {
    let pickF = null, pc = 1e18;
    if (S.crew.length < crewCap()) {
      const nc = roleCount('cutter'), nh = roleCount('hauler'), ntg = roleCount('tug'), ns = roleCount('scout'), nb = roleCount('borer'), np = roleCount('popper');
      const want = onMoon() ? (S.lvl >= 2 && nc >= 2 && ntg < (nc >= 5 ? 2 : 1) ? 'tug' : S.lvl >= 3 && ns < 1 ? 'scout' : nh < nc + (ntg ? 0 : 1) ? 'hauler' : 'cutter') : S.lvl >= 2 && ntg < Math.max(1, Math.min(7, nc - 1)) ? 'tug' : S.lvl >= ROLES.scout.lvl && ns < (S.lvl >= 7 ? 2 : 1) ? 'scout'
        : S.lvl >= ROLES.borer.lvl && nb < Math.min(3, Math.floor(nc / 3)) ? 'borer' : S.lvl >= ROLES.popper.lvl && np < 1 ? 'popper' : nh < nc ? 'hauler' : 'cutter';
      const c = hireCost(want); if (c < pc) { pc = c; pickF = () => hire(want); }
    }
    if (!S.smelt.built && S.lvl >= SMELT.lvl && SMELT.cost < pc) { pc = SMELT.cost; pickF = buildSmelter; }
    for (const u of UPG) { if (S.lvl < u.lvl || upLvl(u.id) >= u.max || (u.needs === 'smelter' && !S.smelt.built) || (u.belt && onMoon())) continue; if (u.id === 'bunk' && S.crew.length < crewCap()) continue; const c = upCost(u.id); if (c < pc) { pc = c; pickF = () => buyUp(u.id); } }
    if (!pickF || S.coins < pc * (B ? 3 : 1)) break;
    pickF();
  }
}
// play for up to `hours` of game time and report when each level was reached
function botRun(hours, step) {
  step = step || STEP;
  const rep = { levels: [], end: null }, t0 = S.playTime; let think = 0, lvl = S.lvl, light = S.light, ship = S.ship, stage = S.stage, shipOn = S.shipOn;
  while (S.playTime - t0 < hours * 3600 && !S.won) {
    update(step); EV.length = 0;
    think -= step; if (think <= 0) { think = 1; botThink(); }
    if (S.lvl !== lvl) { lvl = S.lvl; rep.levels.push({ lvl, h: +((S.playTime - t0) / 3600).toFixed(2), crew: S.crew.length, coins: Math.round(S.coins), rocks: W.bodies.length, chunks: W.chunks.length }); }
    const hNow = () => +((S.playTime - t0) / 3600).toFixed(2);
    if (S.shipOn !== shipOn) { shipOn = S.shipOn; if (shipOn) rep.levels.push({ shipStarted: hNow(), crew: S.crew.length, coins: Math.round(S.coins) }); }
    if (S.ship !== ship) { ship = S.ship; rep.levels.push({ ship, h: hNow() }); }
    if (S.stage !== stage) { stage = S.stage; rep.levels.push({ launched: hNow(), crew: S.crew.length, coins: Math.round(S.coins), up: JSON.stringify(S.up) }); }
    if (S.light !== light) { light = S.light; rep.levels.push({ beacon: light, h: +((S.playTime - t0) / 3600).toFixed(2) }); }
  }
  rep.end = { h: +((S.playTime - t0) / 3600).toFixed(2), lvl: S.lvl, light: S.light, won: S.won, crew: S.crew.map(c => c.role[0]).join(''), up: S.up, earned: Math.round(S.earned), lost: S.lost, splits: S.splits, bonks: S.bonks, moors: S.moors, rocks: W.bodies.length, chunks: W.chunks.length,
    bars: S.barsMade, stamps: stampCount() + '/' + STAMPS.length, ranks: S.crew.map(c => c.role[0] + c.rk).join(' '), missing: STAMPS.filter(st => !S.stamps[st.id]).map(st => st.id).join(',') };
  return rep;
}
