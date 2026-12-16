// Small synthesized sound set (Web Audio). No audio files; nothing plays before the visitor acts.
import { soundPref } from './visitor.js';

let ctx = null, master = null, pad = null;
let on = soundPref.get();

function ensure() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = on ? 0.5 : 0;
  master.connect(ctx.destination);
  return ctx;
}

function noise(seconds) {
  const buf = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * seconds), ctx.sampleRate);
  const d = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; last = (last + 0.04 * w) / 1.04; d[i] = w * 0.5 + last * 6; }
  const src = ctx.createBufferSource();
  src.buffer = buf;
  return src;
}

function env(gain, t0, attack, hold, release, peak) {
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(peak, t0 + attack);
  gain.gain.setValueAtTime(peak, t0 + attack + hold);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + attack + hold + release);
}

function burst({ at = 0, dur = 0.05, freq = 2400, q = 1.2, peak = 0.2, type = 'bandpass', sweep }) {
  const t0 = ctx.currentTime + at;
  const src = noise(dur + 0.1), f = ctx.createBiquadFilter(), g = ctx.createGain();
  f.type = type; f.frequency.setValueAtTime(freq, t0); f.Q.value = q;
  if (sweep) f.frequency.exponentialRampToValueAtTime(sweep, t0 + dur);
  env(g, t0, Math.min(0.02, dur * 0.3), dur * 0.3, dur * 0.6, peak);
  src.connect(f).connect(g).connect(master);
  src.start(t0); src.stop(t0 + dur + 0.1);
}

function tone({ at = 0, freq = 440, dur = 0.6, peak = 0.08, type = 'sine', slide }) {
  const t0 = ctx.currentTime + at;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t0);
  if (slide) o.frequency.exponentialRampToValueAtTime(slide, t0 + dur);
  env(g, t0, 0.01, 0.02, dur, peak);
  o.connect(g).connect(master);
  o.start(t0); o.stop(t0 + dur + 0.1);
}

const play = fn => (...a) => { if (!ensure()) return; if (ctx.state === 'suspended') ctx.resume(); if (on) fn(...a); };

export const sound = {
  get on() { return on; },
  set(value) {
    on = !!value; soundPref.set(on);
    if (!ensure()) return;
    if (ctx.state === 'suspended') ctx.resume();
    master.gain.setTargetAtTime(on ? 0.5 : 0, ctx.currentTime, 0.05);
  },
  unlock() { if (ensure() && ctx.state === 'suspended') ctx.resume(); },
  print: play(() => {
    tone({ freq: 92, dur: 2.2, peak: 0.035, type: 'sawtooth' });
    for (let i = 0; i < 15; i++) burst({ at: i * 0.153, dur: 0.045, freq: 2600 + (i % 3) * 300, peak: 0.16 });
  }),
  cut: play(() => {
    burst({ dur: 0.09, freq: 420, type: 'lowpass', peak: 0.5 });
    burst({ at: 0.01, dur: 0.03, freq: 5200, peak: 0.12 });
    tone({ at: 0.12, freq: 1318, dur: 0.9, peak: 0.05 });
  }),
  doors: play(() => {
    burst({ dur: 3.3, freq: 130, q: 0.7, type: 'lowpass', peak: 0.55 });
    burst({ at: 0.2, dur: 2.2, freq: 320, sweep: 760, q: 9, peak: 0.07 });
    tone({ freq: 58, slide: 39, dur: 3.2, peak: 0.16 });
    tone({ at: 3.1, freq: 46, dur: 0.5, peak: 0.22 });
  }),
  flight: play(() => {
    burst({ dur: 1.1, freq: 500, sweep: 3200, q: 1.4, peak: 0.1 });
    [1318.5, 1568, 1975.5, 2349.3, 2637, 3136].forEach((f, i) => tone({ at: 0.15 + i * 0.09, freq: f, dur: 1.3, peak: 0.028 }));
  }),
  tick: play(() => tone({ freq: 1760, dur: 0.12, peak: 0.02 })),
  ambience(start) {
    if (!ensure()) return;
    if (start && !pad) {
      const g = ctx.createGain(); g.gain.value = 0.0001; g.connect(master);
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420; f.connect(g);
      const oscs = [110, 164.8, 220.6].map(freq => { const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = freq; o.connect(f); o.start(); return o; });
      const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 0.07; lg.gain.value = 120; lfo.connect(lg).connect(f.frequency); lfo.start();
      g.gain.exponentialRampToValueAtTime(0.045, ctx.currentTime + 4);
      pad = { g, oscs: [...oscs, lfo] };
    } else if (!start && pad) {
      const p = pad; pad = null;
      p.g.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.4);
      setTimeout(() => p.oscs.forEach(o => o.stop()), 2000);
    }
  }
};
