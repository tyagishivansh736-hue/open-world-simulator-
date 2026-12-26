export type MusicMood = 'menu' | 'explore' | 'sooryavansham';

class GameAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;

  private masterVolume = 0.7;
  private musicVolume = 0.45;
  private sfxVolume = 0.75;

  private musicTimer: number | null = null;
  private musicMood: MusicMood = 'menu';
  private chordStep = 0;

  // Engine continuous nodes
  private engineOsc1: OscillatorNode | null = null;
  private engineOsc2: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;
  private engineActive = false;

  // Horn nodes
  private hornOsc1: OscillatorNode | null = null;
  private hornOsc2: OscillatorNode | null = null;
  private hornGain: GainNode | null = null;

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();

      this.masterGain.gain.value = this.masterVolume;
      this.musicGain.gain.value = this.musicVolume;
      this.sfxGain.gain.value = this.sfxVolume;

      this.musicGain.connect(this.masterGain);
      this.sfxGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  public setVolumes(master: number, music: number, sfx: number): void {
    this.masterVolume = master;
    this.musicVolume = music;
    this.sfxVolume = sfx;
    if (!this.ctx || !this.masterGain || !this.musicGain || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(master, now, 0.05);
    this.musicGain.gain.setTargetAtTime(music, now, 0.05);
    this.sfxGain.gain.setTargetAtTime(sfx, now, 0.05);
  }

  public startMusic(mood: MusicMood): void {
    this.unlock();
    if (this.musicTimer !== null && this.musicMood === mood) return;
    this.musicMood = mood;
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    this.playNextChord();
    const intervalMs = mood === 'sooryavansham' ? 1800 : 3200;
    this.musicTimer = window.setInterval(() => {
      this.playNextChord();
    }, intervalMs);
  }

  public stopMusic(): void {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  private playNextChord(): void {
    if (!this.ctx || !this.musicGain || this.ctx.state !== 'running') return;
    if (this.musicVolume <= 0.01 || this.masterVolume <= 0.01) return;

    const now = this.ctx.currentTime;
    const menuChords = [
      [110.0, 164.81, 220.0, 261.63], // Am9 feel
      [98.0, 146.83, 196.0, 246.94],  // G6
      [87.31, 130.81, 174.61, 220.0], // Fmaj7
      [82.41, 123.47, 164.81, 246.94], // Em7
    ];
    const exploreChords = [
      [130.81, 196.0, 246.94, 329.63], // Cmaj7
      [110.0, 164.81, 220.0, 293.66],  // Am11
      [87.31, 130.81, 174.61, 261.63], // Fadd9
      [98.0, 146.83, 196.0, 293.66],   // Gsus4
    ];
    const sooryaChords = [
      [73.42, 110.0, 146.83, 220.0, 277.18], // Dramatic D minor/harmonic
      [65.41, 98.0, 130.81, 196.0, 246.94],  // Cm/G
      [58.27, 87.31, 116.54, 174.61, 233.08], // Bbmaj
      [82.41, 123.47, 164.81, 207.65, 246.94], // E7 dramatic resolution
    ];

    const bank =
      this.musicMood === 'sooryavansham'
        ? sooryaChords
        : this.musicMood === 'explore'
          ? exploreChords
          : menuChords;

    const chord = bank[this.chordStep % bank.length];
    this.chordStep++;

    const duration = this.musicMood === 'sooryavansham' ? 1.9 : 3.3;

    chord.forEach((freq, idx) => {
      if (!this.ctx || !this.musicGain) return;
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      osc.type =
        this.musicMood === 'sooryavansham'
          ? idx === 0
            ? 'sawtooth'
            : 'triangle'
          : idx === 0
            ? 'triangle'
            : 'sine';
      osc.frequency.setValueAtTime(freq, now);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(this.musicMood === 'sooryavansham' ? 950 : 620, now);

      const peak = this.musicMood === 'sooryavansham' ? 0.085 / (idx + 1) : 0.06 / (idx + 1);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(peak, now + 0.45);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.musicGain);

      osc.start(now);
      osc.stop(now + duration + 0.05);
    });
  }

  public startEngine(isBike: boolean): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain || this.engineActive) return;
    const now = this.ctx.currentTime;

    this.engineOsc1 = this.ctx.createOscillator();
    this.engineOsc2 = this.ctx.createOscillator();
    this.engineFilter = this.ctx.createBiquadFilter();
    this.engineGain = this.ctx.createGain();

    this.engineOsc1.type = 'sawtooth';
    this.engineOsc2.type = 'triangle';

    const baseFreq = isBike ? 72 : 44;
    this.engineOsc1.frequency.setValueAtTime(baseFreq, now);
    this.engineOsc2.frequency.setValueAtTime(baseFreq * 1.5, now);

    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.setValueAtTime(220, now);
    this.engineFilter.Q.value = 3.2;

    this.engineGain.gain.setValueAtTime(0.001, now);
    this.engineGain.gain.linearRampToValueAtTime(0.09, now + 0.25);

    this.engineOsc1.connect(this.engineFilter);
    this.engineOsc2.connect(this.engineFilter);
    this.engineFilter.connect(this.engineGain);
    this.engineGain.connect(this.sfxGain);

    this.engineOsc1.start(now);
    this.engineOsc2.start(now);
    this.engineActive = true;
  }

  public updateEngine(speedRatio: number, isBike: boolean): void {
    if (!this.ctx || !this.engineActive || !this.engineOsc1 || !this.engineOsc2 || !this.engineFilter || !this.engineGain) {
      return;
    }
    const now = this.ctx.currentTime;
    const clamped = Math.min(1.2, Math.max(0, speedRatio));
    const idle = isBike ? 68 : 42;
    const maxF = isBike ? 215 : 138;
    const freq = idle + clamped * (maxF - idle);

    this.engineOsc1.frequency.setTargetAtTime(freq, now, 0.06);
    this.engineOsc2.frequency.setTargetAtTime(freq * (isBike ? 2.0 : 1.5), now, 0.06);
    this.engineFilter.frequency.setTargetAtTime(180 + clamped * 900, now, 0.08);
    this.engineGain.gain.setTargetAtTime(0.065 + clamped * 0.08, now, 0.08);
  }

  public stopEngine(): void {
    if (!this.engineActive) return;
    try {
      this.engineOsc1?.stop();
      this.engineOsc2?.stop();
      this.engineOsc1?.disconnect();
      this.engineOsc2?.disconnect();
      this.engineFilter?.disconnect();
      this.engineGain?.disconnect();
    } catch {
      // ignore
    }
    this.engineOsc1 = null;
    this.engineOsc2 = null;
    this.engineFilter = null;
    this.engineGain = null;
    this.engineActive = false;
  }

  public playHorn(active: boolean): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;

    if (active && !this.hornOsc1) {
      this.hornOsc1 = this.ctx.createOscillator();
      this.hornOsc2 = this.ctx.createOscillator();
      this.hornGain = this.ctx.createGain();
      this.hornOsc1.type = 'sawtooth';
      this.hornOsc2.type = 'sawtooth';
      this.hornOsc1.frequency.setValueAtTime(415, now);
      this.hornOsc2.frequency.setValueAtTime(523, now);

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 1600;

      this.hornGain.gain.setValueAtTime(0.001, now);
      this.hornGain.gain.linearRampToValueAtTime(0.11, now + 0.03);

      this.hornOsc1.connect(filter);
      this.hornOsc2.connect(filter);
      filter.connect(this.hornGain);
      this.hornGain.connect(this.sfxGain);

      this.hornOsc1.start(now);
      this.hornOsc2.start(now);
    } else if (!active && this.hornOsc1) {
      try {
        this.hornGain?.gain.setTargetAtTime(0.0001, now, 0.03);
        this.hornOsc1.stop(now + 0.08);
        this.hornOsc2?.stop(now + 0.08);
      } catch {
        // ignore
      }
      this.hornOsc1 = null;
      this.hornOsc2 = null;
      this.hornGain = null;
    }
  }

  public playClick(): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.045);
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.055);
  }

  public playIndicatorTick(on: boolean): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(on ? 980 : 760, now);
    gain.gain.setValueAtTime(0.03, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.025);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.03);
  }

  public playDoorLatch(): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(75, now + 0.09);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  public playRewardChime(): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain) return;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    const now = this.ctx.currentTime;
    notes.forEach((freq, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.09;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.12, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.38);
    });
  }

  public playTrainWhistle(): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    [311.13, 392.0, 466.16].forEach((freq) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.07, now + 0.15);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 1.3);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 1.35);
    });
  }

  public playJetTakeoff(): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(85, now);
    osc.frequency.exponentialRampToValueAtTime(290, now + 3.0);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(250, now);
    filter.frequency.exponentialRampToValueAtTime(1600, now + 3.0);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.12, now + 1.0);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 4.5);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 4.6);
  }
}

export const gameAudio = new GameAudioEngine();
