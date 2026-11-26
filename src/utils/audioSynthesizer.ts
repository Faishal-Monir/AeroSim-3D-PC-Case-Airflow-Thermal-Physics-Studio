/**
 * Web Audio API based acoustic simulator for PC fan hum and wind whoosh
 */
class FanAudioSynthesizer {
  private ctx: AudioContext | null = null;
  private pinkNoiseBuffer: AudioBuffer | null = null;
  private noiseNode: AudioBufferSourceNode | null = null;
  private filterNode: BiquadFilterNode | null = null;
  private gainNode: GainNode | null = null;
  private stopTimerId: ReturnType<typeof setTimeout> | null = null;
  private isPlaying = false;

  private init() {
    if (this.ctx) return;
    const AudioContextClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return;

    this.ctx = new AudioContextClass();

    // Generate smooth pink-noise buffer (reused cleanly across start/stop cycles)
    const bufferSize = this.ctx.sampleRate * 2;
    const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const output = noiseBuffer.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;

    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      output[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.05;
      b6 = white * 0.115926;
    }

    this.pinkNoiseBuffer = noiseBuffer;

    this.filterNode = this.ctx.createBiquadFilter();
    this.filterNode.type = 'lowpass';
    this.filterNode.frequency.setValueAtTime(600, this.ctx.currentTime);

    this.gainNode = this.ctx.createGain();
    this.gainNode.gain.setValueAtTime(0.0, this.ctx.currentTime);

    this.filterNode.connect(this.gainNode);
    this.gainNode.connect(this.ctx.destination);
  }

  public setParams(rpmAvg: number, dba: number, enabled: boolean) {
    if (!enabled) {
      this.stop();
      return;
    }

    if (!this.isPlaying) {
      this.start();
    }

    if (!this.ctx || !this.filterNode || !this.gainNode) return;

    const targetFreq = Math.min(2200, Math.max(300, (rpmAvg / 1500) * 850));
    const targetGain = Math.min(0.25, Math.max(0.01, Math.pow(10, (dba - 45) / 20) * 0.08));

    this.filterNode.frequency.setTargetAtTime(targetFreq, this.ctx.currentTime, 0.1);
    this.gainNode.gain.setTargetAtTime(targetGain, this.ctx.currentTime, 0.1);
  }

  private start() {
    if (this.stopTimerId !== null) {
      clearTimeout(this.stopTimerId);
      this.stopTimerId = null;
    }

    this.init();
    if (!this.ctx || !this.filterNode || !this.pinkNoiseBuffer || this.isPlaying) return;

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }

    this.noiseNode = this.ctx.createBufferSource();
    this.noiseNode.buffer = this.pinkNoiseBuffer;
    this.noiseNode.loop = true;
    this.noiseNode.connect(this.filterNode);
    this.noiseNode.start();
    this.isPlaying = true;
  }

  public stop() {
    if (!this.isPlaying || !this.gainNode || !this.ctx) return;
    this.gainNode.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
    if (this.stopTimerId !== null) {
      clearTimeout(this.stopTimerId);
    }
    this.stopTimerId = setTimeout(() => {
      if (this.noiseNode) {
        try {
          this.noiseNode.stop();
          this.noiseNode.disconnect();
        } catch {
          // AudioBufferSourceNode already stopped
        }
        this.noiseNode = null;
      }
      this.isPlaying = false;
      this.stopTimerId = null;
    }, 100);
  }
}

export const fanAudio = new FanAudioSynthesizer();
