import type { AppSettings } from '../types/game';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private settings: AppSettings = { masterVolume: 70, sfxVolume: 80, colorblindMode: false, gameSpeed: 1 };

  updateSettings(next: AppSettings) {
    this.settings = next;
  }

  private getGain(): number {
    return Math.max(0, Math.min(1, (this.settings.masterVolume / 100) * (this.settings.sfxVolume / 100)));
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playTone(
    freq: number,
    durationSec: number,
    type: OscillatorType = 'triangle',
    volMultiplier = 0.25,
    endFreq?: number,
    delaySec = 0
  ) {
    const gainVal = this.getGain() * volMultiplier;
    if (gainVal <= 0.005) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const startTime = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), startTime + durationSec);
    }

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(gainVal, startTime + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(startTime);
    osc.stop(startTime + durationSec + 0.02);
  }

  click() {
    const jitter = 0.96 + Math.random() * 0.08;
    this.playTone(720 * jitter, 0.045, 'triangle', 0.12, 460);
  }

  hover() {
    this.playTone(540, 0.028, 'sine', 0.06, 620);
  }

  cardPlay(stackLevel = 0) {
    const pitchBoost = Math.min(280, stackLevel * 12);
    this.playTone(210, 0.06, 'sine', 0.24, 90);
    this.playTone(340 + pitchBoost, 0.09, 'triangle', 0.22, 580 + pitchBoost, 0.018);
  }

  bluffDeclare() {
    this.playTone(460, 0.1, 'sawtooth', 0.16, 300);
    this.playTone(300, 0.14, 'triangle', 0.16, 230, 0.08);
  }

  callBluff() {
    this.playTone(780, 0.1, 'square', 0.22, 1080);
    this.playTone(1080, 0.16, 'square', 0.2, 600, 0.09);
  }

  cashOut() {
    this.playTone(523.25, 0.09, 'triangle', 0.22);
    this.playTone(659.25, 0.09, 'triangle', 0.22, undefined, 0.075);
    this.playTone(783.99, 0.12, 'triangle', 0.24, undefined, 0.15);
    this.playTone(1046.5, 0.22, 'sine', 0.22, undefined, 0.22);
  }

  exact21() {
    this.playTone(523.25, 0.1, 'triangle', 0.24);
    this.playTone(659.25, 0.1, 'triangle', 0.24, undefined, 0.08);
    this.playTone(783.99, 0.1, 'triangle', 0.24, undefined, 0.16);
    this.playTone(1046.5, 0.35, 'triangle', 0.3, undefined, 0.24);
    this.playTone(1318.5, 0.35, 'sine', 0.2, undefined, 0.28);
  }

  overload() {
    this.playTone(170, 0.42, 'sawtooth', 0.34, 42);
    this.playTone(115, 0.46, 'square', 0.26, 36, 0.05);
  }

  shield() {
    this.playTone(400, 0.14, 'sine', 0.24, 960);
    this.playTone(960, 0.18, 'triangle', 0.2, 740, 0.1);
  }

  dangerTick() {
    this.playTone(920, 0.045, 'sine', 0.13, 860);
  }
}

export const sound = new SoundEngine();
