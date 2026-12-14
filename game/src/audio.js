// audio.js — tiny WebAudio synth: no files, no network. Cast whoosh, bobber
// plips, the bite ding, reel clicks, splashes and coin chimes, plus a soft
// water ambience that follows the daypart.

let ctx = null;
let master = null;
let ambience = null;
let muted = false;

export function setMuted(value) {
  muted = value;
  if (master) master.gain.value = muted ? 0 : 0.9;
}
export const isMuted = () => muted;

// Browsers require a user gesture before audio; call from any input handler.
export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.9;
  master.connect(ctx.destination);
  startAmbience();
}

function tone(freq, dur, type = 'sine', gain = 0.15, slideTo = null, delay = 0) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(master);
  osc.start(t0); osc.stop(t0 + dur + 0.05);
}

function noise(dur, gain = 0.12, filterFreq = 900, delay = 0, type = 'lowpass') {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buffer;
  const filter = ctx.createBiquadFilter(); filter.type = type; filter.frequency.value = filterFreq;
  const g = ctx.createGain(); g.gain.value = gain;
  src.connect(filter).connect(g).connect(master);
  src.start(t0);
}

// Looping filtered noise = water against the pier. Gain follows daypart.
function startAmbience() {
  if (!ctx || ambience) return;
  const len = ctx.sampleRate * 3;
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
    const white = Math.random() * 2 - 1;
    last = (last + 0.02 * white) / 1.02;
    data[i] = last * 3.2;
  }
  const src = ctx.createBufferSource(); src.buffer = buffer; src.loop = true;
  const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 420;
  const g = ctx.createGain(); g.gain.value = 0.05;
  const lfo = ctx.createOscillator(); lfo.frequency.value = 0.09;
  const lfoGain = ctx.createGain(); lfoGain.gain.value = 0.025;
  lfo.connect(lfoGain).connect(g.gain);
  src.connect(filter).connect(g).connect(master);
  src.start(); lfo.start();
  ambience = g;
}

export function setAmbienceLevel(level) {
  if (ambience) ambience.gain.value = 0.02 + level * 0.05;
}

export const sfx = {
  cast() { noise(0.35, 0.08, 2400, 0, 'bandpass'); },
  plip() { tone(620, 0.14, 'sine', 0.12, 240); noise(0.08, 0.05, 1200); },
  nibble() { tone(880, 0.07, 'sine', 0.06, 660); },
  bite() { tone(1180, 0.16, 'triangle', 0.18); tone(1560, 0.22, 'triangle', 0.16, null, 0.09); noise(0.18, 0.1, 900); },
  hook() { tone(520, 0.12, 'square', 0.07, 880); noise(0.25, 0.12, 700); },
  reel() { tone(1900 + Math.random() * 500, 0.03, 'square', 0.025); },
  surge() { noise(0.4, 0.1, 600); tone(180, 0.35, 'sawtooth', 0.04, 90); },
  splash(big = false) { noise(big ? 0.7 : 0.35, big ? 0.22 : 0.12, 800); tone(300, 0.3, 'sine', 0.08, 90); },
  snap() { tone(2400, 0.08, 'square', 0.12, 300); noise(0.15, 0.1, 3000, 0, 'highpass'); },
  coin() { tone(1320, 0.1, 'triangle', 0.12); tone(1760, 0.18, 'triangle', 0.12, null, 0.07); },
  buy() { tone(880, 0.1, 'triangle', 0.12); tone(1174, 0.14, 'triangle', 0.12, null, 0.08); tone(1568, 0.2, 'triangle', 0.1, null, 0.16); },
  feat() { [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.24, 'triangle', 0.11, null, i * 0.1)); },
  error() { tone(220, 0.18, 'square', 0.06, 160); },
  page() { noise(0.12, 0.05, 1800, 0, 'bandpass'); },
  sleep() { [523, 440, 349].forEach((f, i) => tone(f, 0.4, 'sine', 0.09, null, i * 0.22)); },
};
