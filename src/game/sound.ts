/**
 * Cozy Web Audio API synthesizer for Butter Stack.
 * Produces warm marimba-like sound effects and a cheerful sunlit background loop
 * with zero external audio files.
 */
export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private sfxMuted = false;
  private musicMuted = false;
  private musicTimer: number | null = null;
  private musicStep = 0;
  private unlocked = false;

  constructor() {
    try {
      this.sfxMuted = localStorage.getItem('butter_stack_sfx_muted') === '1';
      this.musicMuted = localStorage.getItem('butter_stack_music_muted') === '1';
    } catch {
      // ignore storage errors
    }
  }

  public isSfxMuted(): boolean {
    return this.sfxMuted;
  }

  public isMusicMuted(): boolean {
    return this.musicMuted;
  }

  public unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.85;
      this.masterGain.connect(this.ctx.destination);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.sfxMuted ? 0 : 0.9;
      this.sfxGain.connect(this.masterGain);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.musicMuted ? 0 : 0.24;
      this.musicGain.connect(this.masterGain);

      this.createNoiseBuffer();
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    if (!this.unlocked) {
      this.unlocked = true;
      this.startMusicLoop();
    }
  }

  private createNoiseBuffer(): void {
    if (!this.ctx) return;
    const length = this.ctx.sampleRate * 0.6;
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
  }

  public toggleSfx(): boolean {
    this.unlock();
    this.sfxMuted = !this.sfxMuted;
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(this.sfxMuted ? 0 : 0.9, this.ctx.currentTime, 0.03);
    }
    try {
      localStorage.setItem('butter_stack_sfx_muted', this.sfxMuted ? '1' : '0');
    } catch {
      // ignore
    }
    if (!this.sfxMuted) {
      this.playClick();
    }
    return this.sfxMuted;
  }

  public toggleMusic(): boolean {
    this.unlock();
    this.musicMuted = !this.musicMuted;
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(this.musicMuted ? 0 : 0.24, this.ctx.currentTime, 0.06);
    }
    try {
      localStorage.setItem('butter_stack_music_muted', this.musicMuted ? '1' : '0');
    } catch {
      // ignore
    }
    return this.musicMuted;
  }

  /** Soft bouncy whistle-whoosh when a pancake drops off the spatula */
  public playDrop(): void {
    if (!this.ctx || !this.sfxGain || this.sfxMuted) return;
    const t = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(420, t);
    osc.frequency.exponentialRampToValueAtTime(195, t + 0.14);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.14, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.18);

    // subtle air puff
    if (this.noiseBuffer) {
      const n = this.ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1100, t);
      filter.frequency.exponentialRampToValueAtTime(480, t + 0.13);
      filter.Q.value = 1.4;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.001, t);
      ng.gain.linearRampToValueAtTime(0.06, t + 0.02);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      n.connect(filter);
      filter.connect(ng);
      ng.connect(this.sfxGain);
      n.start(t);
      n.stop(t + 0.15);
    }
  }

  /** Soft fluffy squish-thump when pancake lands on the stack */
  public playLand(height: number): void {
    if (!this.ctx || !this.sfxGain || this.sfxMuted) return;
    const t = this.ctx.currentTime;
    const pitchBoost = Math.min(height * 4, 80);

    // Warm body thump
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(175 + pitchBoost * 0.4, t);
    osc.frequency.exponentialRampToValueAtTime(72, t + 0.13);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.32, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.18);

    // Fluffy pop overtone
    const pop = this.ctx.createOscillator();
    const pg = this.ctx.createGain();
    pop.type = 'sine';
    pop.frequency.setValueAtTime(310 + pitchBoost, t + 0.02);
    pop.frequency.exponentialRampToValueAtTime(460 + pitchBoost, t + 0.08);
    pg.gain.setValueAtTime(0.001, t + 0.015);
    pg.gain.linearRampToValueAtTime(0.11, t + 0.03);
    pg.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
    pop.connect(pg);
    pg.connect(this.sfxGain);
    pop.start(t + 0.015);
    pop.stop(t + 0.15);
  }

  /** Sparkling ascending chime on Perfect alignment, rises with combo streak */
  public playPerfect(combo: number): void {
    if (!this.ctx || !this.sfxGain || this.sfxMuted) return;
    const t = this.ctx.currentTime;
    const semitoneShift = Math.min((combo - 1) * 2, 7);
    const mult = Math.pow(2, semitoneShift / 12);
    const notes = [523.25 * mult, 659.25 * mult, 783.99 * mult, 1046.5 * mult];

    notes.forEach((freq, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const start = t + i * 0.045;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = i === notes.length - 1 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      g.gain.setValueAtTime(0.001, start);
      g.gain.linearRampToValueAtTime(0.16, start + 0.012);
      g.gain.exponentialRampToValueAtTime(0.001, start + 0.34);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(start);
      osc.stop(start + 0.36);
    });
  }

  /** Subtle wobble creak warning when the tower leans dangerously */
  public playWobble(): void {
    if (!this.ctx || !this.sfxGain || this.sfxMuted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(260, t);
    osc.frequency.linearRampToValueAtTime(220, t + 0.07);
    osc.frequency.linearRampToValueAtTime(255, t + 0.14);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.07, t + 0.03);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.2);
  }

  /** Playful descending marimba tumble on game over */
  public playGameOver(): void {
    if (!this.ctx || !this.sfxGain || this.sfxMuted) return;
    const t = this.ctx.currentTime;

    // Gentle thump-splat
    const splat = this.ctx.createOscillator();
    const sg = this.ctx.createGain();
    splat.type = 'triangle';
    splat.frequency.setValueAtTime(160, t);
    splat.frequency.exponentialRampToValueAtTime(55, t + 0.22);
    sg.gain.setValueAtTime(0.001, t);
    sg.gain.linearRampToValueAtTime(0.28, t + 0.015);
    sg.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
    splat.connect(sg);
    sg.connect(this.sfxGain);
    splat.start(t);
    splat.stop(t + 0.28);

    // Cute descending cartoon cadence (E5 -> C5 -> A4 -> G4)
    const freqs = [392, 349.23, 329.63, 261.63];
    freqs.forEach((f, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const start = t + 0.08 + idx * 0.11;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = idx === freqs.length - 1 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(f, start);
      if (idx === freqs.length - 1) {
        osc.frequency.linearRampToValueAtTime(f * 0.94, start + 0.36);
      }
      g.gain.setValueAtTime(0.001, start);
      g.gain.linearRampToValueAtTime(0.14, start + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, start + (idx === 3 ? 0.42 : 0.22));
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(start);
      osc.stop(start + (idx === 3 ? 0.45 : 0.25));
    });
  }

  /** Celebration fanfare when completing a daily challenge */
  public playChallengeComplete(): void {
    if (!this.ctx || !this.sfxGain || this.sfxMuted) return;
    const t = this.ctx.currentTime;
    const fanfare = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    fanfare.forEach((f, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const start = t + i * 0.075;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, start);
      g.gain.setValueAtTime(0.001, start);
      g.gain.linearRampToValueAtTime(0.18, start + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, start + 0.45);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(start);
      osc.stop(start + 0.48);
    });
  }

  /** Cute berry/strawberry pop sound */
  public playToppingPop(pitchOffset = 0): void {
    if (!this.ctx || !this.sfxGain || this.sfxMuted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    const base = 480 + pitchOffset * 32;
    osc.frequency.setValueAtTime(base, t);
    osc.frequency.exponentialRampToValueAtTime(base * 1.48, t + 0.07);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.15, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.13);
  }

  /** Smooth glossy drizzle / whipped cream swirl sound */
  public playDrizzle(kind: 'syrup' | 'cream'): void {
    if (!this.ctx || !this.sfxGain || this.sfxMuted) return;
    const t = this.ctx.currentTime;
    const steps = kind === 'syrup' ? 6 : 4;
    for (let i = 0; i < steps; i++) {
      const start = t + i * 0.065;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      const f = kind === 'syrup' ? 290 + Math.sin(i * 1.3) * 55 + i * 28 : 540 + i * 65;
      osc.frequency.setValueAtTime(f, start);
      osc.frequency.exponentialRampToValueAtTime(f * (kind === 'syrup' ? 0.85 : 1.18), start + 0.09);
      g.gain.setValueAtTime(0.001, start);
      g.gain.linearRampToValueAtTime(0.09, start + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, start + 0.11);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(start);
      osc.stop(start + 0.12);
    }
  }

  /** Friendly soft button click */
  public playClick(): void {
    if (!this.ctx || !this.sfxGain || this.sfxMuted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(620, t);
    osc.frequency.exponentialRampToValueAtTime(420, t + 0.05);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.11, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.07);
  }

  /** Cheerful sunlit breakfast loop (F major pentatonic marimba + bass + soft shaker) */
  private startMusicLoop(): void {
    if (this.musicTimer !== null) return;
    const stepMs = 195; // ~154 BPM eighth-note bounce feel -> cozy upbeat tempo

    // 32-step melodic loop (F major / D minor sunny diner vibe)
    const melody: (number | null)[] = [
      523.25, null, 659.25, 698.46, 783.99, null, 659.25, null,
      587.33, null, 523.25, null, 440.0, null, null, null,
      523.25, null, 659.25, 783.99, 880.0, null, 783.99, null,
      698.46, null, 659.25, 587.33, 523.25, null, null, null,
    ];
    const bass: (number | null)[] = [
      174.61, null, null, null, 261.63, null, null, null,
      196.0, null, null, null, 261.63, null, null, null,
      220.0, null, null, null, 174.61, null, null, null,
      196.0, null, 261.63, null, 174.61, null, null, null,
    ];

    this.musicTimer = window.setInterval(() => {
      if (!this.ctx || !this.musicGain || this.musicMuted || this.ctx.state !== 'running') {
        return;
      }
      const step = this.musicStep % melody.length;
      const t = this.ctx.currentTime + 0.02;

      // Soft marimba melody pluck
      const mFreq = melody[step];
      if (mFreq) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(mFreq, t);
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.18, t + 0.01);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
        osc.connect(g);
        g.connect(this.musicGain);
        osc.start(t);
        osc.stop(t + 0.24);
      }

      // Warm upright bass note
      const bFreq = bass[step];
      if (bFreq) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(bFreq, t);
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.22, t + 0.018);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
        osc.connect(g);
        g.connect(this.musicGain);
        osc.start(t);
        osc.stop(t + 0.36);
      }

      // Gentle brushed shaker on off-beats
      if (this.noiseBuffer && (step % 2 === 1)) {
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const hp = this.ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.value = 5200;
        const ng = this.ctx.createGain();
        ng.gain.setValueAtTime(0.001, t);
        ng.gain.linearRampToValueAtTime(step % 4 === 3 ? 0.045 : 0.025, t + 0.008);
        ng.gain.exponentialRampToValueAtTime(0.001, t + 0.045);
        src.connect(hp);
        hp.connect(ng);
        ng.connect(this.musicGain);
        src.start(t);
        src.stop(t + 0.05);
      }

      this.musicStep++;
    }, stepMs);
  }

  public dispose(): void {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
