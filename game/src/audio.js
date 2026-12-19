// Gugu Sky Patrol — synthesised WebAudio sound. No audio files: engine hum,
// cannon fire, ring chimes, explosions and fanfares are all generated.
'use strict';

const Audio8 = (() => {
  let ctx = null, master = null, engineOsc = null, engineGain = null, engineFilter = null;
  let muted = false;

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain(); master.gain.value = muted ? 0 : 0.5;
      master.connect(ctx.destination);
      // Engine: two detuned saws through a lowpass, pitch follows airspeed.
      engineFilter = ctx.createBiquadFilter();
      engineFilter.type = 'lowpass'; engineFilter.frequency.value = 420;
      engineGain = ctx.createGain(); engineGain.gain.value = 0;
      engineFilter.connect(engineGain); engineGain.connect(master);
      engineOsc = [ctx.createOscillator(), ctx.createOscillator()];
      engineOsc[0].type = 'sawtooth'; engineOsc[1].type = 'square';
      engineOsc[0].frequency.value = 82; engineOsc[1].frequency.value = 41;
      engineOsc.forEach((o) => { o.connect(engineFilter); o.start(); });
      return true;
    } catch { return false; }
  }

  function tone(freq, dur, type = 'sine', vol = 0.2, slideTo = null, delay = 0) {
    if (!ensure()) return;
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02);
  }

  function noise(dur, vol = 0.3, freq = 900, delay = 0) {
    if (!ensure()) return;
    const t = ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource(); src.buffer = buf;
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq;
    const g = ctx.createGain(); g.gain.value = vol;
    src.connect(f); f.connect(g); g.connect(master); src.start(t);
  }

  return {
    unlock: ensure,
    setMuted(m) { muted = m; if (master) master.gain.value = m ? 0 : 0.5; },
    isMuted: () => muted,
    engine(speedNorm, boosting, on) {
      if (!ctx || !engineGain) return;
      const t = ctx.currentTime;
      engineGain.gain.setTargetAtTime(on ? 0.05 + speedNorm * 0.05 : 0, t, 0.15);
      const f = 62 + speedNorm * 95 + (boosting ? 38 : 0);
      engineOsc[0].frequency.setTargetAtTime(f, t, 0.1);
      engineOsc[1].frequency.setTargetAtTime(f / 2, t, 0.1);
      engineFilter.frequency.setTargetAtTime(320 + speedNorm * 700, t, 0.15);
    },
    click() { tone(660, 0.07, 'triangle', 0.12); },
    shoot() { tone(1180, 0.09, 'square', 0.05, 320); noise(0.05, 0.04, 3200); },
    enemyShoot() { tone(520, 0.12, 'sawtooth', 0.04, 210); },
    ring(combo = 1) {
      const base = 784 * Math.pow(1.059, Math.min(combo, 12));
      tone(base, 0.16, 'sine', 0.22); tone(base * 1.5, 0.24, 'sine', 0.18, null, 0.07);
    },
    fish() { tone(990, 0.1, 'triangle', 0.16, 1480); },
    hit() { noise(0.18, 0.22, 700); tone(140, 0.18, 'sawtooth', 0.14, 60); },
    explosion(big = false) {
      noise(big ? 0.7 : 0.4, big ? 0.4 : 0.28, 520);
      tone(90, big ? 0.6 : 0.35, 'sine', 0.3, 34);
    },
    miss() { tone(300, 0.2, 'triangle', 0.1, 190); },
    warning() { tone(880, 0.12, 'square', 0.07); tone(880, 0.12, 'square', 0.07, null, 0.16); },
    buy() { tone(880, 0.1, 'triangle', 0.16); tone(1320, 0.18, 'triangle', 0.16, null, 0.08); },
    denied() { tone(220, 0.18, 'square', 0.1, 160); },
    victory() {
      [523, 659, 784, 1047, 784, 1047].forEach((f, i) =>
        tone(f, 0.32, 'triangle', 0.2, null, i * 0.14));
      noise(0.5, 0.05, 6000, 0.2);
    },
    defeat() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.4, 'triangle', 0.18, null, i * 0.2)); },
    countdown(go) { tone(go ? 1047 : 523, go ? 0.35 : 0.14, 'square', 0.1); },
  };
})();
