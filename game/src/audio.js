// Synthesized sound for Tidepool Turbo — engine hum, pickups, boosts and a
// little steel-drum jingle. No audio files, created on first user gesture.

let ctx = null;
let master = null;
let engineOsc = null;
let engineGain = null;
let muted = false;

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.5;
  master.connect(ctx.destination);
  // Two detuned saws through a lowpass make a puttering kart engine.
  engineOsc = ctx.createOscillator();
  engineOsc.type = 'sawtooth';
  engineOsc.frequency.value = 62;
  const sub = ctx.createOscillator();
  sub.type = 'square';
  sub.frequency.value = 31;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 520;
  engineGain = ctx.createGain();
  engineGain.gain.value = 0;
  engineOsc.connect(filter);
  sub.connect(filter);
  filter.connect(engineGain);
  engineGain.connect(master);
  engineOsc.start();
  sub.start();
  engineOsc._sub = sub;
  engineOsc._filter = filter;
}

export function setEngine(speedRatio, boosting) {
  if (!ctx || !engineOsc) return;
  const t = ctx.currentTime;
  const base = 58 + Math.abs(speedRatio) * 165 + (boosting ? 42 : 0);
  engineOsc.frequency.setTargetAtTime(base, t, 0.06);
  engineOsc._sub.frequency.setTargetAtTime(base / 2, t, 0.06);
  engineOsc._filter.frequency.setTargetAtTime(420 + Math.abs(speedRatio) * 900, t, 0.08);
  engineGain.gain.setTargetAtTime(0.028 + Math.abs(speedRatio) * 0.05, t, 0.09);
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}
export function isMuted() { return muted; }

function tone(freq, dur, type = 'sine', vol = 0.2, slideTo = null, delay = 0) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain);
  gain.connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noiseBurst(dur, vol, freq) {
  if (!ctx || muted) return;
  const n = Math.floor(ctx.sampleRate * dur);
  const buffer = ctx.createBuffer(1, n, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < n; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = freq;
  const gain = ctx.createGain();
  gain.gain.value = vol;
  src.connect(filter);
  filter.connect(gain);
  gain.connect(master);
  src.start();
}

export const sfx = {
  count() { tone(440, 0.16, 'square', 0.14); },
  go() { tone(880, 0.42, 'square', 0.18); tone(1320, 0.42, 'sine', 0.12, null, 0.02); },
  pickup() { tone(784, 0.1, 'triangle', 0.2); tone(1175, 0.16, 'triangle', 0.2, null, 0.07); },
  boost() { noiseBurst(0.5, 0.22, 900); tone(220, 0.45, 'sawtooth', 0.08, 660); },
  driftboost() { noiseBurst(0.35, 0.16, 1300); tone(330, 0.3, 'sawtooth', 0.07, 770); },
  shield() { tone(523, 0.22, 'sine', 0.16, 784); },
  drop() { tone(392, 0.14, 'triangle', 0.14, 262); },
  gust() { noiseBurst(0.55, 0.2, 600); },
  blocked() { tone(1047, 0.18, 'triangle', 0.16, 1568); },
  spin() { tone(660, 0.5, 'square', 0.1, 165); },
  bump() { noiseBurst(0.14, 0.24, 220); tone(98, 0.16, 'sine', 0.24, 65); },
  lap() { tone(659, 0.13, 'triangle', 0.18); tone(988, 0.2, 'triangle', 0.18, null, 0.11); },
  finish(win) {
    const notes = win ? [523, 659, 784, 1047, 784, 1047] : [392, 440, 523, 659];
    notes.forEach((f, i) => tone(f, 0.34, 'triangle', 0.2, null, i * 0.15));
  },
};
