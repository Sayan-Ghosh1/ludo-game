type SoundEffect = 'click' | 'dice' | 'move' | 'capture' | 'homeColumn' | 'finish' | 'win' | 'turn';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted: boolean = false;

  constructor() {
    try {
      const saved = localStorage.getItem('ludocrown_muted');
      if (saved === 'true') this.muted = true;
    } catch {
      // ignore storage errors
    }
  }

  private getContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  isMuted(): boolean {
    return this.muted;
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    try {
      localStorage.setItem('ludocrown_muted', String(muted));
    } catch {
      // ignore
    }
  }

  play(effect: SoundEffect): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime;

    switch (effect) {
      case 'click': {
        this.tone(ctx, 560, 0.04, 'triangle', 0.06, now);
        break;
      }
      case 'dice': {
        const freqs = [240, 320, 410, 290, 480];
        freqs.forEach((f, i) => {
          this.tone(ctx, f, 0.045, 'square', 0.035, now + i * 0.055);
        });
        break;
      }
      case 'move': {
        this.tone(ctx, 420, 0.06, 'sine', 0.08, now);
        this.tone(ctx, 580, 0.07, 'sine', 0.07, now + 0.055);
        break;
      }
      case 'capture': {
        this.tone(ctx, 520, 0.09, 'sawtooth', 0.07, now);
        this.tone(ctx, 360, 0.11, 'sawtooth', 0.07, now + 0.08);
        this.tone(ctx, 210, 0.18, 'triangle', 0.09, now + 0.16);
        break;
      }
      case 'homeColumn': {
        this.tone(ctx, 523.25, 0.09, 'sine', 0.08, now);
        this.tone(ctx, 659.25, 0.12, 'sine', 0.08, now + 0.08);
        break;
      }
      case 'finish': {
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
          this.tone(ctx, f, 0.12, 'triangle', 0.08, now + i * 0.07);
        });
        break;
      }
      case 'win': {
        const fanfare = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5];
        const delays = [0, 0.1, 0.2, 0.3, 0.44, 0.56];
        fanfare.forEach((f, i) => {
          this.tone(ctx, f, i === fanfare.length - 1 ? 0.45 : 0.13, 'triangle', 0.1, now + delays[i]);
        });
        break;
      }
      case 'turn': {
        this.tone(ctx, 680, 0.07, 'sine', 0.05, now);
        break;
      }
    }
  }

  private tone(
    ctx: AudioContext,
    freq: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    startTime: number
  ): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.exponentialRampToValueAtTime(volume, startTime + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }
}

export const soundEngine = new SoundEngine();
