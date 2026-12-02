// Tiny synthesized sound: no audio files, no network. WebAudio oscillators
// and filtered noise; muted with M. Everything is best-effort: silence when
// the browser blocks audio.
export function createAudio() {
  let ctx = null;
  let muted = false;
  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      return ctx;
    } catch { return null; }
  }
  function tone(freq, dur, type, vol, when = 0) {
    if (muted) return;
    const c = ensure(); if (!c) return;
    try {
      const t0 = c.currentTime + when;
      const o = c.createOscillator();
      const g = c.createGain();
      o.type = type; o.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(vol, t0 + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g); g.connect(c.destination);
      o.start(t0); o.stop(t0 + dur + 0.05);
    } catch { /* audio is decoration */ }
  }
  function noise(dur, vol, freq) {
    if (muted) return;
    const c = ensure(); if (!c) return;
    try {
      const len = Math.floor(c.sampleRate * dur);
      const buf = c.createBuffer(1, len, c.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = c.createBufferSource(); src.buffer = buf;
      const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq;
      const g = c.createGain(); g.gain.value = vol;
      src.connect(f); f.connect(g); g.connect(c.destination);
      src.start();
    } catch { /* audio is decoration */ }
  }
  return {
    plant() { tone(420, 0.12, 'triangle', 0.12); tone(630, 0.14, 'triangle', 0.1, 0.06); },
    water() { noise(0.35, 0.15, 1800); },
    harvest() { tone(523, 0.1, 'sine', 0.14); tone(659, 0.1, 'sine', 0.14, 0.07); tone(784, 0.18, 'sine', 0.14, 0.14); },
    golden() { tone(784, 0.1, 'sine', 0.14); tone(988, 0.1, 'sine', 0.14, 0.08); tone(1175, 0.22, 'sine', 0.14, 0.16); },
    click() { tone(700, 0.05, 'square', 0.05); },
    weed() { noise(0.15, 0.12, 900); },
    day() { tone(392, 0.15, 'triangle', 0.1); tone(523, 0.2, 'triangle', 0.1, 0.1); },
    over(win) {
      if (win) { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.25, 'triangle', 0.12, i * 0.12)); }
      else { [392, 330, 262].forEach((f, i) => tone(f, 0.3, 'triangle', 0.1, i * 0.15)); }
    },
    toggleMute() { muted = !muted; return muted; },
    isMuted() { return muted; },
  };
}
