export class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private musicVol = 0.35;
  private sfxVol = 0.7;
  private musicTimer: number | null = null;
  private musicStep = 0;

  public unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    try {
      this.ctx = new AudioCtx();
    } catch {
      this.ctx = null;
    }
  }

  public configure(muted: boolean, musicVol: number, sfxVol: number): void {
    this.muted = muted;
    this.musicVol = Math.max(0, Math.min(1, musicVol));
    this.sfxVol = Math.max(0, Math.min(1, sfxVol));
    if (muted) this.stopMusic();
  }

  public startMusic(): void {
    if (this.muted || this.musicTimer !== null || !this.ctx) return;
    // Playful upbeat school-adventure marimba loop
    const notes = [523.25, 659.25, 783.99, 659.25, 587.33, 739.99, 880.0, 659.25, 523.25, 659.25, 783.99, 1046.5, 987.77, 783.99, 659.25, 587.33];
    this.musicTimer = window.setInterval(() => {
      if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
      const freq = notes[this.musicStep % notes.length];
      this.musicStep += 1;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = this.musicStep % 4 === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.055 * this.musicVol, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.24);
    }, 260);
  }

  public stopMusic(): void {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType = 'triangle',
    gainPeak = 0.14,
  ): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(gainPeak * this.sfxVol, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playJump(isDouble = false): void {
    const jitter = 0.94 + Math.random() * 0.12;
    this.playTone((isDouble ? 420 : 280) * jitter, (isDouble ? 780 : 540) * jitter, 0.16, 'sine', 0.16);
  }

  public playFlyToggle(on: boolean): void {
    if (on) this.playTone(260, 880, 0.26, 'triangle', 0.15);
    else this.playTone(620, 220, 0.18, 'triangle', 0.1);
  }

  public playCoin(): void {
    const j = 0.96 + Math.random() * 0.08;
    this.playTone(987.77 * j, 1318.5 * j, 0.12, 'sine', 0.14);
  }

  public playPower(kind: 'speed' | 'invisible' | 'teleport' | 'trick' | 'pickup'): void {
    if (kind === 'speed') this.playTone(320, 920, 0.28, 'sawtooth', 0.09);
    else if (kind === 'invisible') this.playTone(760, 320, 0.34, 'sine', 0.13);
    else if (kind === 'teleport') this.playTone(1100, 180, 0.2, 'square', 0.09);
    else if (kind === 'trick') {
      this.playTone(523, 1046, 0.18, 'triangle', 0.16);
      window.setTimeout(() => this.playTone(784, 1568, 0.2, 'sine', 0.14), 70);
    } else {
      this.playTone(587, 1174, 0.22, 'triangle', 0.16);
    }
  }

  public playWhistle(): void {
    this.playTone(1850, 2120, 0.16, 'sine', 0.11);
    window.setTimeout(() => this.playTone(2100, 1750, 0.18, 'sine', 0.09), 110);
  }

  public playCatch(): void {
    this.playTone(220, 95, 0.35, 'sawtooth', 0.17);
  }

  public playMissionComplete(): void {
    [523.25, 659.25, 783.99, 1046.5].forEach((n, idx) => {
      window.setTimeout(() => this.playTone(n, n * 1.03, 0.22, 'triangle', 0.15), idx * 80);
    });
  }

  public playVictory(): void {
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((n, idx) => {
      window.setTimeout(() => this.playTone(n, n * 1.02, 0.3, 'triangle', 0.16), idx * 95);
    });
  }

  public playBlaster(): void {
    const j = 0.94 + Math.random() * 0.12;
    this.playTone(860 * j, 220 * j, 0.11, 'square', 0.085);
  }

  public playHit(): void {
    this.playTone(460, 140, 0.09, 'sawtooth', 0.11);
  }

  public playKnockout(): void {
    [440, 350, 260, 520].forEach((n, idx) => {
      window.setTimeout(() => this.playTone(n, n * 0.92, 0.16, 'triangle', 0.14), idx * 70);
    });
  }

  public dispose(): void {
    this.stopMusic();
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
