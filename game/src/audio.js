// audio.js — synthesized sound: engine hum tied to throttle, ring chimes,
// scrape and crash thuds, landing roll. No audio files, no network.
let ctx = null;
let engine = null;
let engineGain = null;
let muted = false;

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  engine = ctx.createOscillator();
  engine.type = 'sawtooth';
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 420;
  engineGain = ctx.createGain();
  engineGain.gain.value = 0;
  engine.connect(filter).connect(engineGain).connect(ctx.destination);
  engine.start();
}

export function setEngine(throttle, speed, flying) {
  if (!ctx || !engine) return;
  const t = ctx.currentTime;
  engine.frequency.setTargetAtTime(52 + throttle * 88 + speed * 0.22, t, 0.08);
  engineGain.gain.setTargetAtTime(muted || !flying ? 0 : 0.028 + throttle * 0.05, t, 0.1);
}

function tone(freq, dur, type = 'sine', gain = 0.16, slideTo = null) {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(ctx.destination);
  osc.start(t); osc.stop(t + dur + 0.02);
}

export function ringChime(streak) {
  const base = 660 + Math.min(streak, 8) * 55;
  tone(base, 0.34, 'sine', 0.2);
  tone(base * 1.5, 0.42, 'sine', 0.14);
}

export function missBuzz() { tone(196, 0.3, 'square', 0.07, 147); }
export function scrapeNoise() { tone(110, 0.4, 'sawtooth', 0.16, 55); }
export function crashThud() {
  tone(72, 0.9, 'sine', 0.4, 34);
  tone(160, 0.5, 'sawtooth', 0.16, 48);
}
export function landingChime() {
  [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.5, 'sine', 0.16), i * 130));
}
export function toggleMute() { muted = !muted; return muted; }
