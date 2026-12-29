class GameAudio {
  private ctx: AudioContext | null = null;
  private enabled = true;
  private hapticsEnabled = true;
  private coinCombo = 0;
  private lastCoinTime = 0;

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  setHapticsEnabled(enabled: boolean): void {
    this.hapticsEnabled = enabled;
  }

  unlock(): void {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  vibrate(pattern: number | number[]): void {
    if (!this.hapticsEnabled) return;
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(pattern);
      }
    } catch {
      // Ignore unsupported vibrate
    }
  }

  private tone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType = 'sine',
    volume = 0.08,
    delay = 0
  ): void {
    if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
    try {
      const now = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq !== freq) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
      }
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(volume, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    } catch {
      // Ignore audio glitches
    }
  }

  playClick(): void {
    this.tone(520, 380, 0.055, 'triangle', 0.05);
  }

  playLaneSwitch(): void {
    this.tone(240, 360, 0.06, 'sine', 0.045);
  }

  playJump(): void {
    this.tone(230, 520, 0.14, 'triangle', 0.08);
    this.vibrate(12);
  }

  playSlide(): void {
    this.tone(280, 120, 0.15, 'sawtooth', 0.035);
    this.vibrate(10);
  }

  playCoin(): void {
    const now = performance.now();
    if (now - this.lastCoinTime < 650) {
      this.coinCombo = Math.min(8, this.coinCombo + 1);
    } else {
      this.coinCombo = 0;
    }
    this.lastCoinTime = now;
    const base = 740 + this.coinCombo * 48;
    this.tone(base, base * 1.25, 0.09, 'sine', 0.065);
    this.tone(base * 1.5, base * 1.5, 0.07, 'triangle', 0.03, 0.035);
  }

  playShawarma(): void {
    this.tone(440, 660, 0.11, 'triangle', 0.09, 0);
    this.tone(554, 880, 0.13, 'triangle', 0.085, 0.06);
    this.tone(660, 990, 0.18, 'sine', 0.08, 0.12);
    this.vibrate([20, 30, 20]);
  }

  playPowerup(): void {
    this.tone(523, 784, 0.12, 'triangle', 0.08, 0);
    this.tone(659, 988, 0.12, 'triangle', 0.08, 0.06);
    this.tone(784, 1175, 0.2, 'sine', 0.09, 0.12);
    this.vibrate([25, 25, 35]);
  }

  playShieldBreak(): void {
    this.tone(620, 180, 0.24, 'sawtooth', 0.075, 0);
    this.tone(360, 110, 0.2, 'triangle', 0.06, 0.04);
    this.vibrate([40, 20, 40]);
  }

  playStumble(): void {
    this.tone(170, 58, 0.2, 'sawtooth', 0.095, 0);
    this.tone(110, 48, 0.16, 'square', 0.05, 0.03);
    this.vibrate([55, 25, 30]);
  }

  playZoneChange(): void {
    this.tone(392, 523, 0.18, 'triangle', 0.07, 0);
    this.tone(523, 659, 0.22, 'triangle', 0.07, 0.11);
    this.tone(659, 784, 0.34, 'sine', 0.075, 0.22);
  }

  playStartWhistle(): void {
    this.tone(1050, 1320, 0.12, 'sine', 0.055, 0);
    this.tone(1320, 1180, 0.14, 'sine', 0.05, 0.13);
    this.vibrate(25);
  }

  playCaught(): void {
    this.tone(310, 240, 0.18, 'sawtooth', 0.075, 0);
    this.tone(240, 185, 0.22, 'sawtooth', 0.075, 0.16);
    this.tone(185, 95, 0.42, 'sawtooth', 0.08, 0.34);
    this.vibrate([120, 60, 180]);
  }

  playAchievement(): void {
    this.tone(587, 587, 0.1, 'triangle', 0.075, 0);
    this.tone(784, 784, 0.12, 'triangle', 0.08, 0.08);
    this.tone(1046, 1175, 0.26, 'sine', 0.085, 0.17);
  }
}

export const gameAudio = new GameAudio();
