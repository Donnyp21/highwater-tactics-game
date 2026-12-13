// Procedural WebAudio: sea wash, move ticks, hits, splashes, victory bells.
let ctx = null, muted = false;
export function setMuted(v) { muted = v; }
export const isMuted = () => muted;
function ac() {
  if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; } }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
function tone(freq, dur = 0.12, type = 'sine', gain = 0.08, slide = 0) {
  if (muted) return;
  const c = ac(); if (!c) return;
  const o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.value = freq;
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), c.currentTime + dur);
  g.gain.setValueAtTime(gain, c.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
  o.connect(g).connect(c.destination); o.start(); o.stop(c.currentTime + dur);
}
function noise(dur = 0.25, gain = 0.06, freq = 800) {
  if (muted) return;
  const c = ac(); if (!c) return;
  const buf = c.createBuffer(1, c.sampleRate * dur, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const src = c.createBufferSource(); src.buffer = buf;
  const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq;
  const g = c.createGain(); g.gain.value = gain;
  src.connect(f).connect(g).connect(c.destination); src.start();
}
export const sfx = {
  select: () => tone(660, 0.06, 'triangle', 0.05),
  move: () => { tone(330, 0.08, 'triangle', 0.04, 120); },
  hit: () => { noise(0.15, 0.1, 1600); tone(160, 0.15, 'square', 0.05, -60); },
  miss: () => noise(0.12, 0.04, 3000),
  splash: () => { noise(0.45, 0.12, 700); tone(220, 0.3, 'sine', 0.05, -140); },
  skill: () => { tone(523, 0.12, 'triangle', 0.07); setTimeout(() => tone(784, 0.16, 'triangle', 0.07), 90); },
  heal: () => tone(880, 0.2, 'sine', 0.06, 220),
  flood: () => { noise(0.9, 0.14, 500); tone(98, 0.8, 'sine', 0.09, -30); },
  victory: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.28, 'triangle', 0.08), i * 140)),
  defeat: () => [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.32, 'triangle', 0.08), i * 170)),
};
