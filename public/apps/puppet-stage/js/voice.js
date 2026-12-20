// Microphone chain: mic -> voice shifter (AudioWorklet) -> tone and echo -> speakers, a chosen output device, and the recorder.
export const VOICES = [
  { id: 'kendi', name: 'Kendi sesim', note: 'Değişiklik yok', pitch: 1, formant: 1 },
  { id: 'kadin', name: 'Kadın', note: 'Yumuşak, tiz', pitch: 1.72, formant: 1.17 },
  { id: 'kiz', name: 'Kız çocuk', note: 'İnce ve neşeli', pitch: 2.1, formant: 1.34 },
  { id: 'oglan', name: 'Erkek çocuk', note: 'Cıvıl cıvıl', pitch: 1.72, formant: 1.3 },
  { id: 'kalin', name: 'Kalın erkek', note: 'Tok baba sesi', pitch: 0.82, formant: 0.9 },
  { id: 'dede', name: 'Dede', note: 'Titrek, yaşlı', pitch: 0.94, formant: 0.95, tremor: 1, bright: -5 },
  { id: 'nine', name: 'Nine', note: 'Titrek, ince', pitch: 1.5, formant: 1.1, tremor: 1, bright: -3 },
  { id: 'sincap', name: 'Sincap', note: 'Çizgi film', pitch: 2.5, formant: 1.65 },
  { id: 'dev', name: 'Dev', note: 'Gürleyen', pitch: 0.6, formant: 0.72, echo: 0.2 },
  { id: 'robot', name: 'Robot', note: 'Tek düze', pitch: 1, formant: 1, robot: 1 },
  { id: 'fisilti', name: 'Fısıltı', note: 'Hayalet', pitch: 1, formant: 1.05, whisper: 1, echo: 0.25 }
];
export const voiceOf = v => ({ pitch: 1, formant: 1, tremor: 0, robot: 0, whisper: 0, echo: 0, bright: 0, ...(VOICES.find(p => p.id === v?.preset) || VOICES[0]), ...(v?.custom || {}) });

export class VoiceChanger {
  constructor() { this.level = 0; this.monitor = true; this.volume = 1; }

  async start(deviceId) {
    this.stop();
    this.stream = await navigator.mediaDevices.getUserMedia({ audio: { deviceId: deviceId ? { exact: deviceId } : undefined, echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } });
    const ctx = this.ctx = new AudioContext({ latencyHint: 'interactive' });
    await ctx.audioWorklet.addModule('/apps/puppet-stage/js/voice-worklet.js');
    const src = ctx.createMediaStreamSource(this.stream);
    this.analyser = ctx.createAnalyser(); this.analyser.fftSize = 1024; this.buf = new Float32Array(1024);
    const highpass = ctx.createBiquadFilter(); highpass.type = 'highpass'; highpass.frequency.value = 70;
    this.node = new AudioWorkletNode(ctx, 'puppet-voice', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1] });
    this.shelf = ctx.createBiquadFilter(); this.shelf.type = 'highshelf'; this.shelf.frequency.value = 3200;
    this.delay = ctx.createDelay(1); this.delay.delayTime.value = 0.17;
    this.feedback = ctx.createGain(); this.feedback.gain.value = 0.35; this.wet = ctx.createGain(); this.wet.gain.value = 0;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 3;
    this.out = ctx.createGain(); this.speaker = ctx.createGain();
    this.record = ctx.createMediaStreamDestination();
    src.connect(this.analyser); src.connect(highpass).connect(this.node).connect(this.shelf).connect(comp);
    this.shelf.connect(this.delay).connect(this.wet).connect(comp); this.delay.connect(this.feedback).connect(this.delay);
    comp.connect(this.out); this.out.connect(this.record); this.out.connect(this.speaker).connect(ctx.destination);
    this.setMonitor(this.monitor); this.setVolume(this.volume);
    if (this.voice) this.setVoice(this.voice);
    if (this.sink) await this.setOutput(this.sink).catch(() => {});
    return this.stream.getAudioTracks()[0].getSettings().deviceId;
  }
  stop() { this.stream?.getTracks().forEach(t => t.stop()); this.ctx?.close(); this.stream = this.ctx = this.node = null; this.level = 0; }
  get running() { return !!this.ctx; }
  get audioTrack() { return this.record?.stream.getAudioTracks()[0]; }
  get latencyMs() { return this.ctx ? Math.round((2048 / this.ctx.sampleRate + this.ctx.baseLatency + (this.ctx.outputLatency || 0)) * 1000) : 0; }

  setVoice(v) {
    this.voice = v;
    if (!this.node) return;
    this.node.port.postMessage({ pitch: v.pitch, formant: v.formant, tremor: v.tremor, robot: v.robot, whisper: v.whisper });
    const t = this.ctx.currentTime;
    this.shelf.gain.setTargetAtTime(v.bright, t, 0.05); this.wet.gain.setTargetAtTime(v.echo, t, 0.05);
  }
  setMonitor(on) { this.monitor = on; this.speaker?.gain.setTargetAtTime(on ? 1 : 0, this.ctx.currentTime, 0.03); }
  setVolume(v) { this.volume = v; this.out?.gain.setTargetAtTime(v, this.ctx.currentTime, 0.03); }
  // Route the changed voice to a chosen device, for example a virtual cable that other apps read as a microphone.
  async setOutput(id) { this.sink = id; if (this.ctx?.setSinkId) await this.ctx.setSinkId(id === 'default' ? '' : id || ''); }
  get canPickOutput() { return 'setSinkId' in AudioContext.prototype; }

  // Loudness of the raw microphone, 0..1, used to open the puppet's mouth.
  update() {
    if (!this.analyser) return 0;
    this.analyser.getFloatTimeDomainData(this.buf);
    let sum = 0; for (const s of this.buf) sum += s * s;
    const target = Math.min(1, Math.max(0, (Math.sqrt(sum / this.buf.length) - 0.012) * 9));
    this.level += (target - this.level) * (target > this.level ? 0.6 : 0.25);
    return this.level;
  }
}
