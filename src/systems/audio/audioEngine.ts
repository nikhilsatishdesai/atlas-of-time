/**
 * Procedural sound. No audio assets are shipped or fetched — the drone, the
 * granular scrub ticks and the chapter accents are all synthesised, so the
 * experience stays a single static bundle and silence costs nothing.
 *
 * Audio is off by default and only ever initialised from a user gesture.
 */
class AudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private tickAccumulator = 0;
  private failed = false;

  enabled = false;

  async enable(): Promise<boolean> {
    if (this.failed) return false;
    try {
      if (!this.ctx) this.build();
      if (!this.ctx) return false;
      if (this.ctx.state === 'suspended') await this.ctx.resume();
      this.enabled = true;
      this.master?.gain.setTargetAtTime(0.5, this.ctx.currentTime, 1.4);
      return true;
    } catch {
      this.failed = true;
      return false;
    }
  }

  disable(): void {
    this.enabled = false;
    if (this.ctx && this.master) {
      this.master.gain.setTargetAtTime(0, this.ctx.currentTime, 0.35);
    }
  }

  private build(): void {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) {
      this.failed = true;
      return;
    }
    const ctx = new Ctor();
    this.ctx = ctx;

    const master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);
    this.master = master;

    // Low atmospheric bed: two slightly detuned voices under a gentle filter.
    const droneGain = ctx.createGain();
    droneGain.gain.value = 0.22;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 360;
    filter.Q.value = 0.6;
    droneGain.connect(filter);
    filter.connect(master);

    for (const [frequency, gain] of [
      [55, 0.5],
      [82.4, 0.28],
      [110, 0.16],
    ] as const) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = frequency;
      const voice = ctx.createGain();
      voice.gain.value = gain;
      osc.connect(voice);
      voice.connect(droneGain);
      osc.start();

      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = 0.035 + frequency / 4000;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = gain * 0.5;
      lfo.connect(lfoGain);
      lfoGain.connect(voice.gain);
      lfo.start();
    }

    const length = Math.floor(ctx.sampleRate * 0.4);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 3);
    }
    this.noiseBuffer = buffer;
  }

  /** Granular ticking whose density follows how fast the timeline is moving. */
  scrub(deltaMs: number, speed: number): void {
    if (!this.enabled || !this.ctx || !this.noiseBuffer || !this.master) return;
    const intensity = Math.min(1, Math.abs(speed));
    if (intensity < 0.02) {
      this.tickAccumulator = 0;
      return;
    }
    this.tickAccumulator += deltaMs * intensity;
    const interval = 90 - intensity * 55;
    if (this.tickAccumulator < interval) return;
    this.tickAccumulator = 0;

    const ctx = this.ctx;
    const source = ctx.createBufferSource();
    source.buffer = this.noiseBuffer;
    source.playbackRate.value = 2.4 + Math.random() * 1.6;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1800 + Math.random() * 2600;
    filter.Q.value = 6;
    const gain = ctx.createGain();
    gain.gain.value = 0.05 + intensity * 0.06;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    source.start();
    source.stop(ctx.currentTime + 0.2);
  }

  /** Restrained tonal accent for chapter transitions and selections. */
  accent(semitone = 0, level = 0.12): void {
    if (!this.enabled || !this.ctx || !this.master) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = 220 * Math.pow(2, semitone / 12);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(level, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.6);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + 2.7);
  }

  dispose(): void {
    this.ctx?.close().catch(() => undefined);
    this.ctx = null;
    this.master = null;
    this.enabled = false;
  }
}

export const audioEngine = new AudioEngine();
