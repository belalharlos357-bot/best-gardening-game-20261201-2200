// WebAudio synthesis: every sound is generated, no audio files. A soft
// plucked-string loop follows the seasons; tools, harvests, bees and coins
// each have their own little voice. M toggles mute.

export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;
  let musicTimer = 0;
  let noteIdx = 0;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
      return true;
    } catch {
      return false;
    }
  }

  function tone(freq, dur, type = 'sine', vol = 0.2, slideTo = null, delay = 0) {
    if (!ctx || muted) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  function noise(dur, vol = 0.15, freq = 1200, delay = 0) {
    if (!ctx || muted) return;
    const t0 = ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    filter.Q.value = 0.7;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start(t0);
  }

  const SCALES = {
    spring: [261.6, 293.7, 329.6, 392, 440, 523.3],
    summer: [293.7, 329.6, 370, 440, 493.9, 587.3],
    autumn: [220, 261.6, 293.7, 329.6, 392, 440],
    winter: [196, 220, 261.6, 293.7, 329.6, 392],
  };

  return {
    unlock() {
      ensure();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
    // Gentle seasonal plucks, one note every ~0.9s of play.
    stepMusic(dt, seasonId) {
      if (!ctx || muted) return;
      musicTimer -= dt;
      if (musicTimer > 0) return;
      musicTimer = 0.9;
      const scale = SCALES[seasonId] || SCALES.spring;
      const pattern = [0, 2, 4, 3, 5, 4, 2, 1];
      const note = scale[pattern[noteIdx % pattern.length] % scale.length];
      noteIdx += 1;
      tone(note, 0.7, 'triangle', 0.07);
      if (noteIdx % 4 === 0) tone(note / 2, 1.4, 'sine', 0.05);
    },
    till() { noise(0.16, 0.2, 500); },
    sow() { tone(520, 0.09, 'sine', 0.14, 760); },
    water() { noise(0.5, 0.13, 1800); noise(0.4, 0.07, 2600, 0.08); },
    compost() { tone(180, 0.14, 'sine', 0.16, 120); },
    harvest(stars = 1) {
      tone(523.3, 0.14, 'triangle', 0.16);
      tone(659.3, 0.16, 'triangle', 0.16, null, 0.07);
      if (stars >= 2) tone(784, 0.2, 'triangle', 0.16, null, 0.14);
      if (stars >= 3) tone(1046.5, 0.3, 'triangle', 0.18, null, 0.21);
    },
    pop() { tone(300, 0.08, 'square', 0.1, 90); },
    cross() {
      tone(659.3, 0.16, 'sine', 0.16);
      tone(880, 0.2, 'sine', 0.16, null, 0.09);
      tone(1318.5, 0.34, 'sine', 0.14, null, 0.18);
    },
    hybridSeed() {
      tone(880, 0.14, 'triangle', 0.16);
      tone(1174.7, 0.26, 'triangle', 0.16, null, 0.08);
    },
    coin() {
      tone(987.8, 0.09, 'square', 0.07);
      tone(1318.5, 0.16, 'square', 0.07, null, 0.06);
    },
    buy() { tone(740, 0.08, 'triangle', 0.12, 980); },
    upgrade() {
      tone(392, 0.14, 'triangle', 0.15);
      tone(523.3, 0.14, 'triangle', 0.15, null, 0.08);
      tone(659.3, 0.24, 'triangle', 0.15, null, 0.16);
    },
    refill() { noise(0.35, 0.1, 900); tone(420, 0.18, 'sine', 0.08, 640, 0.05); },
    ripe() { tone(1046.5, 0.18, 'sine', 0.1); },
    pest() { tone(220, 0.12, 'sawtooth', 0.05, 170); },
    crow() { tone(480, 0.1, 'sawtooth', 0.08, 300); tone(480, 0.1, 'sawtooth', 0.08, 300, 0.14); },
    day() { tone(392, 0.2, 'triangle', 0.12); tone(523.3, 0.3, 'triangle', 0.12, null, 0.12); },
    festival() {
      [523.3, 659.3, 784, 1046.5, 784, 1046.5].forEach((f, i) => tone(f, 0.32, 'triangle', 0.15, null, i * 0.13));
    },
    click() { tone(660, 0.05, 'sine', 0.08); },
  };
}
