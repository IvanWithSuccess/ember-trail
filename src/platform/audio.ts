class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  public unlock(): void {
    if (typeof AudioContext === 'undefined') return;
    if (!this.ctx) {
      this.ctx = new AudioContext();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    return this.muted;
  }

  private tone(freq: number, endFreq: number, duration: number, type: OscillatorType, gain = 0.08): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const vol = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);

    vol.gain.setValueAtTime(gain, now);
    vol.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(vol);
    vol.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  public playFire(): void {
    this.tone(240, 480, 0.22, 'triangle', 0.09);
  }

  public playBuild(): void {
    this.tone(330, 520, 0.16, 'square', 0.06);
  }

  public playRescue(): void {
    this.tone(440, 660, 0.22, 'sine', 0.09);
  }

  public playAlert(): void {
    this.tone(280, 180, 0.26, 'sawtooth', 0.07);
  }

  public playThunder(): void {
    this.tone(110, 52, 0.45, 'triangle', 0.1);
  }

  public playChop(): void {
    this.tone(360, 540, 0.1, 'triangle', 0.06);
  }
}

export const soundEngine = new SoundEngine();

