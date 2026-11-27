'use strict';
// Tiny synthesized sound effects (no audio files needed)
const Sfx = (() => {
  let ac = null, master = null, noiseBuf = null, lastMunch = 0;
  let muted = Store.get('gb.mute', false);

  function unlock() {
    if (!ac) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ac = new AC();
      master = ac.createGain();
      master.gain.value = muted ? 0 : 0.6;
      master.connect(ac.destination);
      noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ac.state === 'suspended') ac.resume();
  }

  function tone(freq, dur, type = 'sine', vol = 0.3, slideTo = null, delay = 0) {
    if (!ac || muted) return;
    const t = ac.currentTime + delay;
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + dur + 0.05);
  }

  function noise(dur, vol, freq, q = 1, type = 'bandpass', delay = 0) {
    if (!ac || muted) return;
    const t = ac.currentTime + delay;
    const s = ac.createBufferSource(); s.buffer = noiseBuf;
    const f = ac.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = ac.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(master);
    s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
  }

  // ---------- generative background music ----------
  const KEYS = [[60, 'maj'], [57, 'min'], [55, 'min'], [62, 'maj'], [64, 'min'], [59, 'maj']];
  const PROG = { maj: [[0, 4, 7], [9, 12, 16], [5, 9, 12], [7, 11, 14]], min: [[0, 3, 7], [8, 12, 15], [5, 8, 12], [7, 10, 14]] };
  let mGain = null, mDelay = null, mTimer = 0, mStep = 0, mNext = 0, mWorld = 0, mOn = Store.get('gb.music', true), mIntensity = 0, padVoices = [];
  const hz = m => 440 * Math.pow(2, (m - 69) / 12);
  function mInit() {
    if (mGain || !ac) return;
    mGain = ac.createGain(); mGain.gain.value = mOn ? 0.55 : 0; mGain.connect(ac.destination);
    mDelay = ac.createDelay(1); mDelay.delayTime.value = 0.32;
    const fb = ac.createGain(); fb.gain.value = 0.32;
    const df = ac.createBiquadFilter(); df.type = 'lowpass'; df.frequency.value = 2200;
    mDelay.connect(df); df.connect(fb); fb.connect(mDelay); df.connect(mGain);
  }
  function mNote(freq, t, dur, type, vol, dest, attack = 0.01) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.05);
    return o;
  }
  function mTick() {
    if (!ac || !mGain) return;
    const spb = 60 / 92 / 2; // eighth notes at 92 bpm
    while (mNext < ac.currentTime + 0.25) {
      const [root, mode] = KEYS[mWorld % KEYS.length], prog = PROG[mode];
      const chord = prog[Math.floor(mStep / 16) % 4], t = mNext, st = mStep % 16;
      if (st === 0) { // pad
        const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900; f.connect(mGain);
        for (const n of chord) for (const det of [-6, 6]) { const o = mNote(hz(root - 12 + n), t, spb * 16 + 0.6, 'sawtooth', 0.018, f, 0.8); o.detune.value = det; }
      }
      if (st % 4 === 0) mNote(hz(root - 24 + chord[0]), t, spb * 3, 'sine', 0.12, mGain, 0.02);
      const pat = [0, 1, 2, 1, 2, 0, 1, 2];
      if (Math.random() < 0.72) {
        const n = chord[pat[st % 8]] + (st >= 8 ? 12 : 0);
        mNote(hz(root + n), t, spb * 1.6, 'triangle', 0.045, mDelay);
        mNote(hz(root + n), t, spb * 1.4, 'triangle', 0.05, mGain);
      }
      if (mIntensity > 0 && st % 2 === 1 && noiseBuf) {
        const sN = ac.createBufferSource(); sN.buffer = noiseBuf;
        const hp = ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 7000;
        const g = ac.createGain(); g.gain.setValueAtTime(0.05 * Math.min(2, mIntensity), t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
        sN.connect(hp); hp.connect(g); g.connect(mGain); sN.start(t, Math.random()); sN.stop(t + 0.06);
      }
      mNext += spb; mStep++;
    }
  }
  const Music = {
    start(world) {
      if (!ac) return; mInit();
      if (world !== undefined) mWorld = world;
      if (!mTimer) { mNext = ac.currentTime + 0.1; mStep = 0; mTimer = setInterval(mTick, 60); }
    },
    stop() { clearInterval(mTimer); mTimer = 0; },
    setWorld(w) { if (w !== mWorld) { mWorld = w; mStep = 0; } },
    setIntensity(n) { mIntensity = n; },
    get on() { return mOn; },
    toggle() { mOn = !mOn; Store.set('gb.music', mOn); if (mGain) mGain.gain.value = mOn ? 0.55 : 0; return mOn; }
  };

  return {
    Music,
    zap() { tone(1800, 0.25, 'sawtooth', 0.08, 300); noise(0.2, 0.25, 4000, 0.8, 'highpass'); },
    hiveHit() { tone(120, 0.3, 'square', 0.12, 70); noise(0.2, 0.3, 900, 1); },
    hiveBreak() { noise(0.9, 0.6, 500, 0.5, 'lowpass'); tone(90, 0.8, 'sine', 0.4, 30); [523, 784, 1047].forEach((f, i) => tone(f, 0.5, 'triangle', 0.12, null, 0.15 + i * 0.1)); },
    unlockJingle() { [659, 784, 988, 1319].forEach((f, i) => tone(f, 0.4, 'triangle', 0.14, null, i * 0.09)); },
    whistle() { tone(1400, 0.35, 'sine', 0.06, 500); },
    unlock,
    get muted() { return muted; },
    toggle() {
      muted = !muted;
      Store.set('gb.mute', muted);
      if (master) master.gain.value = muted ? 0 : 0.6;
      return muted;
    },
    munch() {
      const now = performance.now();
      if (now - lastMunch < 85) return;
      lastMunch = now;
      noise(0.045, 0.07, 700 + Math.random() * 900, 2.5);
    },
    pop(depth = 0, size = 1) {
      const base = 300 + depth * 85;
      tone(base * 1.7, 0.2, 'triangle', 0.32, base * 0.45);
      noise(0.28 + size * 0.1, 0.45, 2200, 0.7, 'lowpass');
      tone(base * 2.6, 0.14, 'sine', 0.14, base * 4.2, 0.03);
    },
    chain(n) { tone(520 + n * 140, 0.22, 'sine', 0.16); tone(780 + n * 210, 0.2, 'sine', 0.08, null, 0.05); },
    ripe() { tone(988, 0.25, 'sine', 0.11); tone(1480, 0.32, 'sine', 0.07, null, 0.07); },
    chomp() { noise(0.08, 0.3, 500, 1.5); tone(180, 0.15, 'square', 0.08, 90); },
    boom() { noise(0.5, 0.55, 600, 0.6, 'lowpass'); tone(140, 0.45, 'sine', 0.35, 45); tone(900, 0.15, 'triangle', 0.08, 300, 0.02); },
    sip() { tone(820, 0.12, 'sine', 0.14, 1400); tone(1240, 0.14, 'sine', 0.08, 1800, 0.06); },
    combo(n) { const f = 520 * Math.pow(1.122, Math.min(n, 12)); tone(f, 0.16, 'square', 0.05); tone(f * 1.5, 0.2, 'sine', 0.08, null, 0.04); },
    milestone() { [784, 988, 1319].forEach((f, i) => tone(f, 0.25, 'triangle', 0.12, null, i * 0.07)); },
    arm() { tone(300, 0.12, 'sine', 0.07, 600); },
    gulp() { tone(280, 0.2, 'sine', 0.26, 105); },
    drop() { tone(700, 0.09, 'sine', 0.09, 420); },
    boop() { tone(430, 0.1, 'square', 0.05, 680); },
    fling() { noise(0.12, 0.12, 1200, 1.2, 'bandpass'); },
    molt() { tone(620, 0.5, 'sine', 0.08, 1500); tone(930, 0.4, 'sine', 0.05, 2000, 0.08); },
    clear() { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.4, 'triangle', 0.17, null, i * 0.1)); },
    fail() { [392, 330, 262].forEach((f, i) => tone(f, 0.45, 'sine', 0.14, null, i * 0.17)); }
  };
})();

const Music = Sfx.Music;
