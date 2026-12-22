// Minifolk Meteor Mines — sound, all made on the spot: soft clicks for cut rock, a chime for each chunk brought home,
// a hum under the lasers, and a slow drift of notes for music.
'use strict';

const AUDIO = {
  ctx: null, out: null, sfxG: null, musG: null, hum: null, humG: null, noise: null, last: {}, nextNote: 0, on: false,
  SCALE: [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24],
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended' && !document.hidden) this.ctx.resume().catch(() => { }); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    try {
      const c = this.ctx = new AC();
      this.out = c.createGain(); this.out.connect(c.destination);
      this.sfxG = c.createGain(); this.sfxG.connect(this.out);
      this.musG = c.createGain();
      const dl = c.createDelay(1.5), fb = c.createGain(), wet = c.createGain(); dl.delayTime.value = 0.46; fb.gain.value = 0.42; wet.gain.value = 0.5;
      this.musG.connect(this.out); this.musG.connect(dl); dl.connect(fb); fb.connect(dl); dl.connect(wet); wet.connect(this.out);
      const nb = c.createBuffer(1, c.sampleRate * 0.5, c.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      this.noise = nb;
      const o = this.hum = c.createOscillator(), lp = c.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.value = 92; lp.type = 'lowpass'; lp.frequency.value = 420;
      this.humG = c.createGain(); this.humG.gain.value = 0; o.connect(lp); lp.connect(this.humG); this.humG.connect(this.sfxG); o.start();
      this.on = true; this.volumes(); this.nextNote = c.currentTime + 1;
    } catch (e) { this.ctx = null; }
  },
  volumes() { if (!this.on) return; this.sfxG.gain.value = SET.sound * 0.9; this.musG.gain.value = SET.music * 0.55; },
  suspend() { if (this.ctx) this.ctx.suspend().catch(() => { }); },
  resume() { if (this.ctx) this.ctx.resume().catch(() => { }); },
  // no more than one of each kind of sound every `gap` seconds
  ok(k, gap) { const t = this.ctx.currentTime; if ((this.last[k] || 0) + gap > t) return false; this.last[k] = t; return true; },
  tone(f, dur, type, vol, slide, dest, at) {
    const c = this.ctx, t = (at || c.currentTime), o = c.createOscillator(), g = c.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, f * slide), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest || this.sfxG); o.start(t); o.stop(t + dur + 0.02);
  },
  hiss(dur, vol, freq, q) {
    const c = this.ctx, t = c.currentTime, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise; s.playbackRate.value = 0.6 + Math.random() * 0.8; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q || 1;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(this.sfxG); s.start(t); s.stop(t + dur + 0.02);
  },
  note(semi) { return 261.63 * Math.pow(2, semi / 12); },
  event(e) {
    if (!this.on || this.ctx.state !== 'running') return;
    if (e.t === 'cell') { if (this.ok('cell', 0.055)) this.hiss(0.05, 0.1, 1400 + Math.random() * 1800 + e.k * 150, 2); }
    else if (e.t === 'got') { if (this.ok('got', 0.06)) this.tone(this.note(12 + this.SCALE[Math.min(10, e.k - 1)] + (Math.random() < 0.3 ? 12 : 0)), 0.22, 'triangle', 0.1); }
    else if (e.t === 'scoop') { if (this.ok('scoop', 0.09)) this.tone(900 + Math.random() * 300, 0.05, 'sine', 0.035, 1.5); }
    else if (e.t === 'thud') { if (this.ok('thud', 0.25)) { this.tone(80, 0.3, 'sine', Math.min(0.3, 0.1 + e.s * 0.08), 0.5); this.hiss(0.2, 0.1, 300, 0.7); } }
    else if (e.t === 'bonk') { this.tone(140, 0.5, 'triangle', 0.3, 0.4); this.tone(98, 0.6, 'sine', 0.3, 0.5); this.hiss(0.3, 0.2, 500, 0.6); }
    else if (e.t === 'split') { if (this.ok('split', 0.3)) { this.hiss(0.4, 0.28, 700, 0.5); this.tone(120, 0.45, 'sine', 0.22, 0.4); } }
    else if (e.t === 'rubble') { if (this.ok('rubble', 0.2)) this.hiss(0.3, 0.12, 900, 0.5); }
    else if (e.t === 'latch') this.tone(330, 0.12, 'square', 0.05, 1.5);
    else if (e.t === 'fuse') [0, 0.5, 1, 1.4, 1.7, 1.95, 2.15].forEach(d => this.tone(1250, 0.05, 'square', 0.04, 1, null, this.ctx.currentTime + d));
    else if (e.t === 'pop') { this.tone(70, 0.7, 'sine', 0.4, 0.4); this.tone(160, 0.25, 'triangle', 0.2, 0.3); this.hiss(0.7, 0.4, 420, 0.5); this.hiss(0.25, 0.25, 2400, 0.8); }
    else if (e.t === 'moor') { this.tone(this.note(7), 0.18, 'triangle', 0.12); this.tone(this.note(12), 0.3, 'triangle', 0.12, 0, null, this.ctx.currentTime + 0.12); }
    else if (e.t === 'seen') { if (this.ok('seen', 0.5)) { this.tone(1400, 0.07, 'sine', 0.05, 1.3); this.tone(1900, 0.1, 'sine', 0.05, 1.2, null, this.ctx.currentTime + 0.08); } }
    else if (e.t === 'bar') { if (this.ok('bar', 0.5)) { this.hiss(0.18, 0.07, 3200, 1.5); this.tone(this.note(19), 0.25, 'triangle', 0.07, 0, null, this.ctx.currentTime + 0.05); this.tone(this.note(31), 0.35, 'sine', 0.04, 0, null, this.ctx.currentTime + 0.05); } }
    else if (e.t === 'smelter') { this.tone(90, 0.6, 'sine', 0.25, 0.6); this.hiss(0.6, 0.15, 600, 0.6); [7, 12, 19].forEach((s, i) => this.tone(this.note(s), 0.4, 'triangle', 0.12, 0, null, this.ctx.currentTime + 0.25 + i * 0.1)); }
    else if (e.t === 'rank') [7, 12, 16].forEach((s, i) => this.tone(this.note(s + 12), 0.3, 'triangle', 0.11, 0, null, this.ctx.currentTime + i * 0.1));
    else if (e.t === 'stamp') { this.tone(110, 0.12, 'square', 0.08, 0.6); [12, 19, 24].forEach((s, i) => this.tone(this.note(s + 12), 0.35, 'triangle', 0.1, 0, null, this.ctx.currentTime + 0.12 + i * 0.08)); }
    // on the Moon: picks, Fig's hammer, the airlock door, a Prospector's bleeper and what it finds
    else if (e.t === 'chip') { if (this.ok('chip', 0.07)) { this.tone(1500 + Math.random() * 900 + e.k * 120, 0.06, 'triangle', 0.045, 0.7); this.hiss(0.04, 0.05, 2600, 2); } }
    else if (e.t === 'tap') { if (this.ok('tap', 0.09)) { this.tone(900 + Math.random() * 500, 0.05, 'square', 0.03, 0.6); this.hiss(0.03, 0.04, 3200, 2); } }
    else if (e.t === 'site') { this.tone(this.note(7), 0.18, 'triangle', 0.12); this.tone(this.note(12), 0.3, 'triangle', 0.12, 0, null, this.ctx.currentTime + 0.12); }
    else if (e.t === 'whack') { if (this.ok('whack', 0.1)) { this.tone(190, 0.14, 'triangle', 0.13, 0.5); this.hiss(0.07, 0.09, 1200, 1); } }
    else if (e.t === 'door') { if (this.ok('door', 0.6)) { this.hiss(0.35, 0.06, 3400, 0.8); this.tone(520, 0.1, 'sine', 0.03, 1.4, null, this.ctx.currentTime + 0.05); } }
    else if (e.t === 'bleep') { if (this.ok('bleep', 0.4)) this.tone(1100 + e.k * 700, 0.07, 'square', 0.018); }
    else if (e.t === 'lode') { this.hiss(0.4, 0.12, 500, 0.6); [0, 4, 7, 12].forEach((s, i) => this.tone(this.note(s + 12), 0.3, 'triangle', 0.1, 0, null, this.ctx.currentTime + 0.1 + i * 0.07)); }
    else if (e.t === 'flag') this.tone(this.note(19), 0.12, 'triangle', 0.08);
    else if (e.t === 'tip') { if (this.ok('tip', 0.3)) this.hiss(0.2, 0.07, 1500, 0.8); }
    else if (e.t === 'fall') { if (this.ok('fall', 0.4)) this.tone(1500, 1.5, 'sine', 0.06, 0.18); }
    else if (e.t === 'land') { this.tone(64, 0.7, 'sine', Math.min(0.4, 0.2 + e.r * 0.008), 0.45); this.hiss(0.6, 0.22, 260, 0.6); this.hiss(0.2, 0.12, 1800, 0.8); }
    else if (e.t === 'ship') { this.tone(190, 0.1, 'square', 0.07, 0.7); this.hiss(0.25, 0.1, 2600, 1.2); [0, 7, 12, 16].forEach((s, i) => this.tone(this.note(s + 12), 0.45, 'triangle', 0.13, 0, null, this.ctx.currentTime + 0.15 + i * 0.1)); }
    else if (e.t === 'level' || e.t === 'light' || e.t === 'shipon' || e.t === 'arrive') [0, 4, 7, 12, 16].forEach((s, i) => this.tone(this.note(s + 12), 0.5, 'triangle', 0.14, 0, null, this.ctx.currentTime + i * 0.09));
  },
  ui(kind) {
    if (!this.on || this.ctx.state !== 'running') return;
    if (kind === 'buy') { this.tone(this.note(12), 0.12, 'triangle', 0.12); this.tone(this.note(19), 0.2, 'triangle', 0.12, 0, null, this.ctx.currentTime + 0.07); }
    else if (kind === 'sell') { this.tone(this.note(24), 0.1, 'triangle', 0.1); this.tone(this.note(28), 0.18, 'triangle', 0.1, 0, null, this.ctx.currentTime + 0.05); }
    else if (kind === 'lift') {                 // engines: a long low roar that climbs, under a rush of air
      const c = this.ctx, t = c.currentTime;
      this.tone(46, 5.6, 'sawtooth', 0.2, 2.6); this.tone(69, 5.6, 'triangle', 0.16, 2.4);
      for (let i = 0; i < 8; i++) { const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), at = t + i * 0.65; s.buffer = this.noise; s.playbackRate.value = 0.5 + i * 0.06; f.type = 'lowpass'; f.frequency.value = 300 + i * 120;
        g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(0.1 + Math.min(i, 4) * 0.05, at + 0.3); g.gain.exponentialRampToValueAtTime(0.0001, at + 1.1); s.connect(f); f.connect(g); g.connect(this.sfxG); s.loop = true; s.start(at); s.stop(at + 1.15); }
    }
    else if (kind === 'no') this.tone(130, 0.14, 'square', 0.05, 0.8);
    else this.tone(660, 0.05, 'sine', 0.05);
  },
  // once a frame: the laser hum follows how many beams are lit, and the music drops its next note when it is due
  tick(beams) {
    if (!this.on || this.ctx.state !== 'running') return;
    const c = this.ctx, t = c.currentTime;
    this.humG.gain.setTargetAtTime(Math.min(0.05, beams * 0.014), t, 0.12);
    if (t >= this.nextNote) {
      const s = this.SCALE[(Math.random() * 8) | 0] - 12, len = 2.6 + Math.random() * 2;
      this.tone(this.note(s), len, 'sine', 0.1, 0, this.musG); this.tone(this.note(s) * 1.003, len, 'triangle', 0.03, 0, this.musG);
      if (Math.random() < 0.4) this.tone(this.note(s + (Math.random() < 0.5 ? 7 : 12)), len * 0.8, 'sine', 0.05, 0, this.musG, t + 0.23);
      this.nextNote = t + 1.6 + Math.random() * 2.6;
    }
  },
};
