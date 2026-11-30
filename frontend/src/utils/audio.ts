/**
 * Sintetizador procedural via Web Audio API.
 * Inicializa sob demanda dentro de gestos do usuário e nunca depende de arquivos de áudio externos.
 */

class ProceduralAudioEngine {
  private ctx: AudioContext | null = null;
  private enabled = true;

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  private ensureContext(): AudioContext | null {
    if (!this.enabled || typeof window === 'undefined') return null;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      if (!this.ctx) {
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  private tone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType = 'sine',
    gainPeak = 0.14,
    delay = 0,
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    try {
      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(40, freqStart), now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(gainPeak, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    } catch {
      // Ignora falhas de áudio em ambientes restritos
    }
  }

  public playTap(): void {
    this.tone(520, 680, 0.055, 'triangle', 0.08);
  }

  public playSlide(): void {
    this.tone(420, 920, 0.14, 'sine', 0.12);
  }

  public playError(): void {
    this.tone(190, 120, 0.18, 'sawtooth', 0.11);
  }

  public playHint(): void {
    this.tone(587, 880, 0.16, 'sine', 0.1);
  }

  public playSplash(): void {
    this.tone(360, 140, 0.16, 'sine', 0.1);
  }

  public playExplosion(): void {
    this.tone(240, 65, 0.22, 'sawtooth', 0.15);
    this.tone(150, 50, 0.26, 'square', 0.08, 0.03);
  }

  public playSink(): void {
    this.tone(280, 70, 0.3, 'sawtooth', 0.16);
    this.tone(520, 780, 0.16, 'triangle', 0.12, 0.18);
  }

  public playCardFlip(): void {
    this.tone(440, 620, 0.045, 'triangle', 0.07);
  }

  public playCardPlace(): void {
    this.tone(330, 440, 0.06, 'sine', 0.08);
  }

  public playSequenceComplete(): void {
    this.tone(523, 523, 0.1, 'triangle', 0.11, 0);
    this.tone(659, 659, 0.1, 'triangle', 0.11, 0.08);
    this.tone(784, 1046, 0.22, 'triangle', 0.13, 0.16);
  }

  public playKick(intensity = 1): void {
    const vol = Math.min(0.18, Math.max(0.05, 0.12 * intensity));
    this.tone(220, 95, 0.09, 'triangle', vol);
  }

  public playBallBounce(intensity = 1): void {
    const vol = Math.min(0.12, Math.max(0.03, 0.08 * intensity));
    this.tone(480, 320, 0.05, 'sine', vol);
  }

  public playGoal(): void {
    this.tone(523, 523, 0.12, 'triangle', 0.14, 0);
    this.tone(659, 659, 0.12, 'triangle', 0.14, 0.1);
    this.tone(784, 784, 0.12, 'triangle', 0.14, 0.2);
    this.tone(1046, 1046, 0.35, 'sine', 0.16, 0.3);
  }

  public playVictory(): void {
    this.tone(523, 523, 0.11, 'triangle', 0.13, 0);
    this.tone(659, 659, 0.11, 'triangle', 0.13, 0.09);
    this.tone(784, 784, 0.11, 'triangle', 0.13, 0.18);
    this.tone(1046, 1174, 0.28, 'sine', 0.15, 0.27);
  }

  public playDefeat(): void {
    this.tone(392, 349, 0.16, 'triangle', 0.12, 0);
    this.tone(330, 261, 0.28, 'sine', 0.12, 0.15);
  }
}

export const audioEngine = new ProceduralAudioEngine();
