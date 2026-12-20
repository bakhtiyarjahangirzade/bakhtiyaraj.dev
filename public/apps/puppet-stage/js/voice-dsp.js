// Real-time voice shifter: a phase vocoder that moves pitch and formants independently.
// Pure DSP with no Web Audio dependency, so the AudioWorklet and the Node tests share it.

function fft(re, im, inverse) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (inverse ? 2 : -2) * Math.PI / len, wr = Math.cos(ang), wi = Math.sin(ang), half = len >> 1;
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < half; k++) {
        const a = i + k, b = a + half;
        const xr = re[b] * cr - im[b] * ci, xi = re[b] * ci + im[b] * cr;
        re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi;
        const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t;
      }
    }
  }
}

export const VOICE_DEFAULTS = { pitch: 1, formant: 1, tremor: 0, robot: 0, whisper: 0, gate: 0.004 };

export class VoiceShifter {
  constructor(sampleRate = 48000, size = 2048, overlap = 8) {
    this.sr = sampleRate; this.n = size; this.os = overlap; this.hop = size / overlap; this.half = size / 2;
    this.params = { ...VOICE_DEFAULTS };
    const n = size, h = this.half + 1;
    this.window = new Float32Array(n);
    for (let i = 0; i < n; i++) this.window[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / n);
    this.inFifo = new Float32Array(n); this.outAcc = new Float32Array(n * 2); this.outFifo = new Float32Array(this.hop);
    this.re = new Float32Array(n); this.im = new Float32Array(n);
    this.lastPhase = new Float32Array(h); this.sumPhase = new Float32Array(h);
    this.mag = new Float32Array(h); this.bin = new Float32Array(h); this.env = new Float32Array(h); this.tmp = new Float32Array(h);
    this.synMag = new Float32Array(h); this.synBin = new Float32Array(h);
    this.rover = n - this.hop; this.outPos = 0; this.time = 0; this.jitter = 0; this.gateGain = 0;
    // Envelope smoothing spans about 320 Hz, wider than the gap between voice harmonics.
    this.envWidth = Math.max(2, Math.round(160 / (sampleRate / n)));
    this.latency = n;
  }

  set(params) { Object.assign(this.params, params); }

  // Any block size. Output is delayed by `latency` samples.
  process(input, output) {
    const { hop, n } = this;
    for (let i = 0; i < input.length; i++) {
      this.inFifo[this.rover] = input[i];
      output[i] = this.outFifo[this.outPos];
      this.rover++; this.outPos++;
      if (this.rover >= n) {
        this.rover = n - hop; this.outPos = 0;
        this.frame();
        this.inFifo.copyWithin(0, hop);
      }
    }
  }

  // Spectral envelope: the running peak across neighbouring harmonics, then averaged.
  smoothEnvelope() {
    const h = this.half + 1, w = this.envWidth, { mag, env, tmp } = this;
    for (let k = 0; k < h; k++) {
      let m = 0;
      for (let j = Math.max(0, k - w), end = Math.min(h - 1, k + w); j <= end; j++) if (mag[j] > m) m = mag[j];
      tmp[k] = m;
    }
    let sum = 0, count = 0;
    for (let k = 0; k <= w && k < h; k++) { sum += tmp[k]; count++; }
    for (let k = 0; k < h; k++) {
      env[k] = sum / count + 1e-9;
      const add = k + w + 1, drop = k - w;
      if (add < h) { sum += tmp[add]; count++; }
      if (drop >= 0) { sum -= tmp[drop]; count--; }
    }
  }

  frame() {
    const { n, os, hop, half, re, im, window: win, mag, bin, env, synMag, synBin, lastPhase, sumPhase } = this;
    const p = this.params, h = half + 1, expected = 2 * Math.PI * hop / n;
    let energy = 0;
    for (let i = 0; i < n; i++) { const s = this.inFifo[i]; energy += s * s; re[i] = s * win[i]; im[i] = 0; }
    const rms = Math.sqrt(energy / n);
    this.gateGain += ((rms > p.gate ? 1 : 0) - this.gateGain) * (rms > p.gate ? 0.6 : 0.12);

    this.time += hop / this.sr;
    this.jitter += ((Math.random() * 2 - 1) - this.jitter) * 0.18;
    const wobble = p.tremor * (0.028 * Math.sin(2 * Math.PI * 5.3 * this.time) + 0.03 * this.jitter);
    const pitch = Math.min(4, Math.max(0.25, p.pitch * (1 + wobble)));
    const formant = Math.min(2.5, Math.max(0.4, p.formant));

    fft(re, im, false);
    for (let k = 0; k < h; k++) {
      const phase = Math.atan2(im[k], re[k]);
      mag[k] = Math.hypot(re[k], im[k]);
      let d = phase - lastPhase[k] - k * expected;
      lastPhase[k] = phase;
      d -= 2 * Math.PI * Math.round(d / (2 * Math.PI));
      bin[k] = k + os * d / (2 * Math.PI);
    }
    this.smoothEnvelope();

    synMag.fill(0); synBin.fill(0);
    for (let k = 0; k < h; k++) {
      const t = Math.round(k * pitch);
      if (t >= h) break;
      const e = mag[k] / env[k];
      if (e > synMag[t]) synBin[t] = bin[k] * pitch;
      synMag[t] += e;
    }
    const shimmer = 1 - p.tremor * 0.18 * (0.5 + 0.5 * Math.sin(2 * Math.PI * 6.1 * this.time + 1));
    for (let k = 0; k < h; k++) {
      const src = k / formant, i0 = Math.floor(src);
      const e = i0 + 1 < h ? env[i0] + (env[i0 + 1] - env[i0]) * (src - i0) : 0;
      const m = synMag[k] * e * shimmer;
      sumPhase[k] += 2 * Math.PI * (synBin[k] - k) / os + k * expected;
      let phase = sumPhase[k];
      if (p.robot > 0) phase *= 1 - p.robot;
      if (p.whisper > 0) phase += p.whisper * Math.random() * 2 * Math.PI;
      re[k] = m * Math.cos(phase); im[k] = m * Math.sin(phase);
      if (k > 0 && k < half) { re[n - k] = re[k]; im[n - k] = -im[k]; }
    }
    im[0] = 0; im[half] = 0;
    fft(re, im, true);

    const scale = this.gateGain / (n * 0.375 * os), acc = this.outAcc;
    for (let i = 0; i < n; i++) acc[i] += re[i] * win[i] * scale;
    for (let i = 0; i < hop; i++) this.outFifo[i] = acc[i];
    acc.copyWithin(0, hop);
    acc.fill(0, n - hop, n);
  }
}
