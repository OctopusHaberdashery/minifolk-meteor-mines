// Minifolk Meteor Mines — boot, main loop, app lifecycle.
'use strict';

// ?dev=N runs the game N times faster, for testing
const DEV = (() => { const m = /[?&]dev=(\d+)/.exec(location.search); return m ? Math.max(1, +m[1]) : 0; })();
let DEV_SPEED = DEV || 1;
const LIVE_STEP = 1 / 60;
let lastT = 0, acc = 0, saveT = 0, fpsN = 0, fpsT = 0, hidden = false, titleT = 0, liveT = 0;

function startGame(slot, fresh) {
  if (!fresh) {
    let ok = false; try { ok = loadGame(slot); } catch (e) { console.error(e); ok = false; }
    if (!ok) { demoWorld(); toast("That save couldn't be opened.", true, 'warn'); return; }
  } else newGame(slot);
  SET.lastSlot = slot; saveSettings();
  UI.inGame = true; UI.paused = false; UI.cut = false; UI.sel = null; R.parts.length = 0; R.cutLine = null; R.lift = null; camLimits();
  $('title').classList.add('hidden'); document.querySelector('.ver').classList.add('hidden'); $('hud').classList.remove('hidden');
  closePanel(); buildHud();
  CAM.x = 0; CAM.y = onMoon() ? (MOON_R + HORIZON - SKY_UP) / 2 : 0; CAM.z = CAM.zMin; fitView();       // open on the whole patch, then swoop in on the station
  saveT = 0; acc = 0; saveGame(); keepAwake();
  if (!fresh) setTimeout(awayNote, 900);
}
function toTitle() {
  UI.inGame = false; UI.paused = false; UI.cut = false; UI.sel = null; POKE.on = false;
  closePanel(); $('hud').classList.add('hidden');
  $('title').classList.remove('hidden'); document.querySelector('.ver').classList.remove('hidden');
  demoWorld(); buildTitleMenu();
}
// behind the title: a busy little outfit going about its day
function demoWorld() { newGame(-1, true); R.lift = null; camLimits(); R.parts.length = 0; CAM.x = 0; CAM.y = 0; CAM.z = R.z0 * 0.85; CAM.fly = false; clampCam(); titleT = 0; }

function frame(now) {
  requestAnimationFrame(frame);
  if (hidden) { lastT = now; return; }
  let dt = (now - lastT) / 1000; lastT = now;
  if (!(dt > 0)) return;
  dt = Math.min(dt, 0.25);
  const running = !UI.inGame || !UI.paused;
  if (running) {
    acc += dt * (UI.inGame ? DEV_SPEED : 1);
    let n = 0;
    while (acc >= LIVE_STEP && n < 300) { update(LIVE_STEP); acc -= LIVE_STEP; n++; }
    if (n >= 300) acc = 0;
    for (const e of EV) { try { renderEvent(e); if (UI.inGame) { uiEvent(e); AUDIO.event(e); } } catch (err) { console.error(err); } }
    EV.length = 0;
  }
  if (UI.inGame) {
    updateHud(dt);
    liveT += dt; if (liveT >= 0.25) { liveT = 0; liveTick(); rockCard(); radarTick(); }
    if (running) { liftTick(dt); saveT += dt; if (saveT >= SET.autosave) { saveT = 0; saveGame(); } }
  } else { titleT += dt; CAM.x = Math.sin(titleT * 0.05) * 46; CAM.y = Math.cos(titleT * 0.04) * 26; }
  render(dt);
  let beams = POKE.on && POKE.hit ? 2 : 0; for (const p of W.pods) if (p.beam === 1) beams++;
  AUDIO.tick(UI.inGame && running ? beams : 0);
  fpsN++; fpsT += dt;
  if (fpsT >= 0.5) { if (SET.showFps) $('fps').textContent = Math.round(fpsN / fpsT) + ' fps · ' + R.bw + '×' + R.bh + (DEV ? ' ×' + DEV_SPEED : ''); fpsN = 0; fpsT = 0; }
}

// ---------------------------------------------------------------- lifecycle
function appPause() { if (hidden) return; hidden = true; if (UI.inGame) saveGame(); AUDIO.suspend(); }
function appResume() { if (!hidden) return; hidden = false; lastT = performance.now(); acc = 0; AUDIO.resume(); keepAwake(); }
document.addEventListener('visibilitychange', () => { if (document.hidden) appPause(); else appResume(); });
window.addEventListener('pagehide', appPause);
window.addEventListener('pageshow', appResume);
window.addEventListener('beforeunload', () => { if (UI.inGame) saveGame(); });

let wakeLock = null;
function keepAwake() {
  try {
    if (!('wakeLock' in navigator)) return;
    if (SET.keepAwake && UI.inGame && !document.hidden) { if (!wakeLock) navigator.wakeLock.request('screen').then(l => { wakeLock = l; l.addEventListener('release', () => { wakeLock = null; }); }).catch(() => { }); }
    else if (wakeLock) { wakeLock.release().catch(() => { }); wakeLock = null; }
  } catch (e) { }
}
function refit() { if (R.cv) resizeView(); UI.last = {}; }
window.addEventListener('resize', refit);
window.addEventListener('orientationchange', () => { setTimeout(refit, 120); setTimeout(refit, 500); });
if (window.visualViewport) window.visualViewport.addEventListener('resize', refit);
document.addEventListener('contextmenu', e => e.preventDefault());
// Safari: stop the page itself zooming; a trackpad pinch zooms the belt instead
let gz = 1;
document.addEventListener('gesturestart', e => { e.preventDefault(); gz = CAM.z; });
document.addEventListener('gesturechange', e => { e.preventDefault(); if (UI.inGame && !PTR.size) zoomAt(gz * e.scale, e.clientX || innerWidth / 2, e.clientY || innerHeight / 2); });
document.addEventListener('gestureend', e => e.preventDefault());
// no rubber-band scrolling of the page under the game
document.addEventListener('touchmove', e => { if (!e.target.closest || !e.target.closest('.pb,.mbox')) e.preventDefault(); }, { passive: false });
let lastTouchEnd = 0;
document.addEventListener('touchend', e => { const n = Date.now(); if (n - lastTouchEnd < 320 && e.target === R.cv) e.preventDefault(); lastTouchEnd = n; }, { passive: false });

// ---------------------------------------------------------------- boot
function boot() {
  const stage = s => (window.__stage = window.__stage || []).push(s);
  stage('boot');
  loadSettings();
  R.cv = $('game'); R.ctx = R.cv.getContext('2d', { alpha: false });
  stage('view'); resizeView(); applySettings();
  stage('input'); setupInput();
  stage('title'); toTitle();
  stage('first frame'); render(0.016);
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) { }
  const ld = $('loading'); if (ld) ld.remove();
  window.__booted = true;
  lastT = performance.now(); requestAnimationFrame(frame);
  stage('running');
}
let bootStarted = false;
function startBoot() {
  if (bootStarted) return; bootStarted = true;
  try { boot(); } catch (e) { if (window.__bootError) window.__bootError(e); console.error(e); throw e; }
}
if (document.readyState !== 'loading') setTimeout(startBoot, 0);
else { document.addEventListener('DOMContentLoaded', startBoot); window.addEventListener('load', startBoot); setTimeout(startBoot, 300); }
