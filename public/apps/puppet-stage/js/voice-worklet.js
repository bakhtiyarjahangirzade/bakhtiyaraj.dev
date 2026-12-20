import { VoiceShifter } from './voice-dsp.js';

class PuppetVoice extends AudioWorkletProcessor {
  constructor() {
    super();
    this.shifter = new VoiceShifter(sampleRate);
    this.port.onmessage = e => this.shifter.set(e.data);
  }
  process(inputs, outputs) {
    const input = inputs[0][0], out = outputs[0];
    if (!input) return true;
    this.shifter.process(input, out[0]);
    for (let c = 1; c < out.length; c++) out[c].set(out[0]);
    return true;
  }
}
registerProcessor('puppet-voice', PuppetVoice);
