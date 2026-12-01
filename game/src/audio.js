// Sound: tiny Web Audio synth blips for planting, watering, harvesting and
// selling, plus a soft birdsong-ish chirp now and then. No audio files.

let ctx = null;
let muted = false;

function ensureContext() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, start, dur, type = 'sine', gain = 0.08) {
  const ac = ensureContext();
  if (!ac || muted) return;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ac.currentTime + start);
  amp.gain.setValueAtTime(gain, ac.currentTime + start);
  amp.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + start + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(ac.currentTime + start);
  osc.stop(ac.currentTime + start + dur);
}

export function playPlant() { tone(392, 0, 0.12, 'triangle'); tone(523, 0.07, 0.14, 'triangle'); }
export function playWater() {
  const ac = ensureContext();
  if (!ac || muted) return;
  const buffer = ac.createBuffer(1, ac.sampleRate * 0.35, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) * 0.4;
  const src = ac.createBufferSource(); src.buffer = buffer;
  const filter = ac.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 900;
  const amp = ac.createGain(); amp.gain.value = 0.12;
  src.connect(filter).connect(amp).connect(ac.destination);
  src.start();
}
export function playHarvest() { tone(659, 0, 0.1, 'triangle'); tone(784, 0.06, 0.1, 'triangle'); tone(988, 0.12, 0.16, 'triangle'); }
export function playSell() { tone(880, 0, 0.09, 'square', 0.04); tone(1175, 0.07, 0.14, 'square', 0.04); }
export function playTill() { tone(180, 0, 0.09, 'sawtooth', 0.05); }
export function playError() { tone(220, 0, 0.14, 'sine', 0.06); }
export function playChirp() { tone(2400, 0, 0.06, 'sine', 0.02); tone(2900, 0.08, 0.07, 'sine', 0.02); }
export function playFestival() { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, i * 0.11, 0.18, 'triangle', 0.07)); }

export function toggleMute() { muted = !muted; return muted; }
