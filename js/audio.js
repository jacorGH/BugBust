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

  return {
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
