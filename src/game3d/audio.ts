export type SpeechMood = 'patrol' | 'investigate' | 'chase' | 'caught' | 'victory';

class HorrorAudioEngine {
  private ctx: AudioContext | null = null;
  private enabled = true;
  private droneGain: GainNode | null = null;
  private droneOsc: OscillatorNode | null = null;
  private heartbeatTimer = 0;
  private ruVoice: SpeechSynthesisVoice | null = null;
  private speechListenerAttached = false;

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (this.droneGain && this.ctx) {
      this.droneGain.gain.setTargetAtTime(enabled ? 0.032 : 0.0, this.ctx.currentTime, 0.15);
    }
    if (!enabled) {
      this.stopSpeech();
    }
  }

  private pickRussianVoice(): void {
    try {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
      const voices = window.speechSynthesis.getVoices();
      if (!voices || voices.length === 0) return;
      const ruVoices = voices.filter((v) => v.lang.toLowerCase().startsWith('ru'));
      if (ruVoices.length === 0) {
        this.ruVoice = null;
        return;
      }
      // Prefer male-sounding Russian voices when available
      const maleHints = /dmitr|pavel|yuri|yury|aleksandr|alexander|maxim|sergey|ivan|nikolay|andrey|male|муж/i;
      this.ruVoice =
        ruVoices.find((v) => maleHints.test(v.name)) ||
        ruVoices.find((v) => /google/i.test(v.name)) ||
        ruVoices[0];
    } catch {
      // Ignore speechSynthesis errors in restricted environments
    }
  }

  stopSpeech(): void {
    try {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    } catch {
      // Ignore
    }
  }

  speakAndrey(text: string, mood: SpeechMood = 'patrol'): void {
    if (!this.enabled || !text) return;
    try {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
      const synth = window.speechSynthesis;
      if (!this.ruVoice) this.pickRussianVoice();

      const urgent = mood === 'chase' || mood === 'caught' || mood === 'victory';
      if (urgent) {
        synth.cancel();
      } else if (synth.speaking) {
        return;
      }

      // Normalize shouting ALL CAPS so Russian TTS reads natural words instead of letters
      const cleaned = text.replace(/[«»]/g, '').replace(/\s+/g, ' ').trim();
      const spokenText = cleaned === cleaned.toUpperCase() && cleaned.length > 4
        ? cleaned.charAt(0) + cleaned.slice(1).toLowerCase()
        : cleaned;

      const utter = new SpeechSynthesisUtterance(spokenText);
      utter.lang = 'ru-RU';
      if (this.ruVoice) utter.voice = this.ruVoice;

      if (mood === 'chase') {
        utter.pitch = 0.78;
        utter.rate = 1.15;
        utter.volume = 1.0;
      } else if (mood === 'caught') {
        utter.pitch = 0.72;
        utter.rate = 0.96;
        utter.volume = 1.0;
      } else if (mood === 'investigate') {
        utter.pitch = 0.88;
        utter.rate = 1.02;
        utter.volume = 0.96;
      } else if (mood === 'victory') {
        utter.pitch = 0.86;
        utter.rate = 0.96;
        utter.volume = 0.95;
      } else {
        utter.pitch = 0.84;
        utter.rate = 0.95;
        utter.volume = 0.9;
      }

      synth.resume();
      synth.speak(utter);
    } catch {
      // Ignore speechSynthesis errors on unsupported WebViews
    }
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
    // Prime Russian speechSynthesis voices on first user gesture
    try {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        this.pickRussianVoice();
        if (!this.speechListenerAttached && 'addEventListener' in window.speechSynthesis) {
          this.speechListenerAttached = true;
          window.speechSynthesis.addEventListener('voiceschanged', () => this.pickRussianVoice());
        }
        window.speechSynthesis.resume();
      }
    } catch {
      // Ignore
    }
    this.startDrone();
  }

  private startDrone(): void {
    if (!this.ctx || this.droneOsc) return;
    try {
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.value = 46;
      filter.type = 'lowpass';
      filter.frequency.value = 115;
      gain.gain.value = this.enabled ? 0.028 : 0;
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start();
      this.droneOsc = osc;
      this.droneGain = gain;
    } catch {
      // Ignore audio restriction errors
    }
  }

  updateTension(dt: number, proximity01: number, chasing: boolean): void {
    if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
    if (this.droneGain && this.droneOsc) {
      const targetVol = 0.022 + proximity01 * 0.055 + (chasing ? 0.035 : 0);
      this.droneGain.gain.setTargetAtTime(targetVol, this.ctx.currentTime, 0.25);
      this.droneOsc.frequency.setTargetAtTime(chasing ? 58 : 44 + proximity01 * 12, this.ctx.currentTime, 0.35);
    }

    if (proximity01 > 0.35 || chasing) {
      const beatInterval = chasing ? 0.42 : Math.max(0.48, 1.05 - proximity01 * 0.52);
      this.heartbeatTimer -= dt;
      if (this.heartbeatTimer <= 0) {
        this.heartbeatTimer = beatInterval;
        this.playHeartbeat(0.055 + proximity01 * 0.085);
      }
    }
  }

  private playHeartbeat(vol: number): void {
    this.tone(62, 34, 0.14, 'sine', vol, 0);
    this.tone(54, 30, 0.12, 'sine', vol * 0.72, 0.14);
  }

  private tone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType = 'sine',
    volume = 0.06,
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
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
      }
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(volume, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    } catch {
      // Ignore glitches
    }
  }

  playPlayerStep(crouching: boolean): void {
    const vol = crouching ? 0.018 : 0.045;
    this.tone(95 + Math.random() * 20, 48, 0.075, 'triangle', vol);
  }

  playAndreyStep(volume01: number): void {
    if (volume01 <= 0.03) return;
    const v = Math.min(0.14, volume01 * 0.13);
    // Crisp dress-shoe tap on parquet/concrete
    this.tone(180 + Math.random() * 35, 62, 0.085, 'triangle', v);
    this.tone(520, 180, 0.03, 'square', v * 0.25);
  }

  playDoorCreak(open: boolean): void {
    const start = open ? 240 : 320;
    const end = open ? 390 : 190;
    this.tone(start, end, 0.28, 'sawtooth', 0.032, 0);
    this.tone(start * 1.12, end * 0.94, 0.22, 'triangle', 0.025, 0.08);
  }

  playLockedRattle(): void {
    this.tone(160, 110, 0.07, 'square', 0.055, 0);
    this.tone(145, 95, 0.07, 'square', 0.055, 0.09);
  }

  playPickup(): void {
    this.tone(660, 880, 0.11, 'triangle', 0.08, 0);
    this.tone(880, 1320, 0.16, 'sine', 0.075, 0.07);
  }

  playUnlock(): void {
    this.tone(420, 620, 0.09, 'triangle', 0.075, 0);
    this.tone(720, 960, 0.16, 'triangle', 0.08, 0.09);
  }

  playIntercomBeep(): void {
    this.tone(1040, 1040, 0.08, 'square', 0.055, 0);
    this.tone(1320, 1320, 0.08, 'square', 0.055, 0.11);
    this.tone(1560, 1560, 0.26, 'sine', 0.065, 0.22);
  }

  playFlashlight(): void {
    this.tone(920, 420, 0.035, 'square', 0.03);
  }

  playTvStatic(): void {
    this.tone(120, 90, 0.3, 'sawtooth', 0.04, 0);
    this.tone(640, 580, 0.18, 'square', 0.022, 0.05);
  }

  playChaseSting(): void {
    this.tone(185, 160, 0.55, 'sawtooth', 0.095, 0);
    this.tone(262, 233, 0.55, 'sawtooth', 0.08, 0.02);
    this.tone(130, 68, 0.72, 'triangle', 0.12, 0.05);
  }

  playCaughtScare(): void {
    this.tone(290, 72, 0.42, 'sawtooth', 0.14, 0);
    this.tone(410, 92, 0.46, 'sawtooth', 0.12, 0.03);
    this.tone(110, 42, 0.65, 'square', 0.1, 0.05);
    try {
      if (typeof navigator !== 'undefined' && navigator.vibrate) {
        navigator.vibrate([120, 40, 90, 40, 260]);
      }
    } catch {
      // Ignore
    }
  }

  playGrabShake(): void {
    this.tone(140, 68, 0.13, 'triangle', 0.13, 0);
    this.tone(90, 52, 0.11, 'square', 0.06, 0.02);
  }

  playSlapImpact(): void {
    this.tone(520, 88, 0.14, 'sawtooth', 0.18, 0);
    this.tone(190, 42, 0.24, 'square', 0.15, 0.01);
    this.tone(72, 28, 0.36, 'sine', 0.2, 0.02);
    try {
      if (typeof navigator !== 'undefined' && navigator.vibrate) {
        navigator.vibrate([220, 60, 140]);
      }
    } catch {
      // Ignore
    }
  }

  playFloorThud(): void {
    this.tone(92, 26, 0.42, 'sine', 0.22, 0);
    this.tone(130, 38, 0.22, 'triangle', 0.14, 0.01);
  }

  playHeavyPunch(): void {
    this.tone(240, 38, 0.24, 'sawtooth', 0.2, 0);
    this.tone(120, 28, 0.28, 'square', 0.16, 0.01);
    this.tone(64, 24, 0.32, 'sine', 0.24, 0);
    try {
      if (typeof navigator !== 'undefined' && navigator.vibrate) {
        navigator.vibrate([160, 40, 120]);
      }
    } catch {
      // Ignore
    }
  }

  playKnockoutBoom(): void {
    // Deep sub-bass slam + subtle eerie ear-ringing sine for Day 3 finale!
    this.tone(86, 22, 0.72, 'sine', 0.28, 0);
    this.tone(145, 34, 0.45, 'sawtooth', 0.16, 0);
    this.tone(1980, 1820, 1.45, 'sine', 0.025, 0.12);
    try {
      if (typeof navigator !== 'undefined' && navigator.vibrate) {
        navigator.vibrate([280, 60, 260, 60, 340]);
      }
    } catch {
      // Ignore
    }
  }

  playFinalReach(): void {
    this.tone(310, 64, 0.42, 'sawtooth', 0.18, 0);
    this.tone(160, 40, 0.5, 'square', 0.14, 0.03);
  }

  playVictory(): void {
    this.tone(392, 392, 0.18, 'triangle', 0.08, 0);
    this.tone(494, 494, 0.18, 'triangle', 0.08, 0.16);
    this.tone(587, 587, 0.22, 'triangle', 0.08, 0.32);
    this.tone(784, 784, 0.55, 'sine', 0.09, 0.48);
  }

  dispose(): void {
    this.stopSpeech();
    try {
      this.droneOsc?.stop();
      this.droneOsc?.disconnect();
      this.ctx?.close();
    } catch {
      // Ignore
    }
    this.droneOsc = null;
    this.droneGain = null;
    this.ctx = null;
  }
}

export const horrorAudio = new HorrorAudioEngine();
