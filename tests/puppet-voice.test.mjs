import test from 'node:test';
import assert from 'node:assert/strict';
import { VoiceShifter } from '../public/apps/puppet-stage/js/voice-dsp.js';

const SR = 48000;

// A voice-like test tone: harmonics of f0 shaped by one formant peak.
function voice(f0, formantHz, seconds = 1) {
  const out = new Float32Array(SR * seconds);
  for (let h = 1; h * f0 < 5000; h++) {
    const amp = 1 / (1 + ((h * f0 - formantHz) / 250) ** 2) + 0.02;
    for (let i = 0; i < out.length; i++) out[i] += 0.1 * amp * Math.sin(2 * Math.PI * h * f0 * i / SR);
  }
  return out;
}

function run(input, params, block = 128) {
  const s = new VoiceShifter(SR); s.set(params);
  const out = new Float32Array(input.length);
  for (let i = 0; i + block <= input.length; i += block) s.process(input.subarray(i, i + block), out.subarray(i, i + block));
  return out.subarray(SR / 2);
}

// Autocorrelation pitch estimate.
function pitchOf(x) {
  let best = 0, bestLag = 0;
  for (let lag = Math.floor(SR / 600); lag < SR / 60; lag++) {
    let sum = 0;
    for (let i = 0; i < 8192; i++) sum += x[i] * x[i + lag];
    if (sum > best * 1.02) { best = sum; bestLag = lag; }
  }
  return SR / bestLag;
}

function power(x, hz) {
  let re = 0, im = 0;
  for (let i = 0; i < 16384; i++) { const a = 2 * Math.PI * hz * i / SR; re += x[i] * Math.cos(a); im += x[i] * Math.sin(a); }
  return re * re + im * im;
}
// Power of the harmonics of f0 that fall inside a band.
const bandPower = (x, f0, lo, hi) => { let s = 0; for (let f = f0; f <= hi; f += f0) if (f >= lo) s += power(x, f); return s; };
const rms = x => Math.sqrt(x.reduce((s, v) => s + v * v, 0) / x.length);

test('passes the voice through unchanged at neutral settings', () => {
  const input = voice(120, 700), out = run(input, {});
  assert.ok(Math.abs(pitchOf(out) - 120) < 4);
  assert.ok(Math.abs(rms(out) / rms(input.subarray(SR / 2)) - 1) < 0.15);
});

test('raises pitch while the formant stays in place', () => {
  const out = run(voice(120, 700), { pitch: 1.8 });
  assert.ok(Math.abs(pitchOf(out) - 216) < 9, `pitch ${pitchOf(out)}`);
  assert.ok(bandPower(out, 216, 450, 950) > 3 * bandPower(out, 1000, 1500), 'formant should stay near 700 Hz');
});

test('moves the formant without changing pitch', () => {
  const plain = run(voice(120, 700), {}), out = run(voice(120, 700), { formant: 1.5 });
  assert.ok(Math.abs(pitchOf(out) - 120) < 4, `pitch ${pitchOf(out)}`);
  assert.ok(bandPower(out, 120, 950, 1500) > 3 * bandPower(plain, 120, 950, 1500), 'energy should move above the original formant');
  assert.ok(bandPower(out, 120, 400, 800) < bandPower(plain, 120, 400, 800), 'the original formant should weaken');
});

test('lowers pitch for deep voices', () => {
  const out = run(voice(200, 900), { pitch: 0.6 });
  assert.ok(Math.abs(pitchOf(out) - 120) < 6, `pitch ${pitchOf(out)}`);
});

test('the noise gate silences a quiet room', () => {
  const hiss = Float32Array.from({ length: SR }, () => (Math.random() - 0.5) * 0.002);
  assert.ok(rms(run(hiss, { pitch: 1.5 })) < 1e-5);
});
