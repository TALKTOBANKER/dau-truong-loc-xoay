/**
 * musicEngine — fully procedural background music (no network, no files).
 *
 * The old BGM streamed from a Google Storage URL (Playground asset) which
 * fails offline / in the packaged webview — the user reported "mất nhạc".
 * This engine synthesizes a light, energetic looping track with WebAudio:
 * chord pads + bass line + pentatonic melody + soft hats, scheduled with a
 * lookahead timer so the loop is seamless. Starts after the first user tap
 * (autoplay policy), respects the persisted music mute toggle, and ducks to
 * 22% while voice guidance speaks ('voiceguide-duck' event).
 */

type NoteName = number; // MIDI note number

const TEMPO_BPM = 112;
const STEP_SEC = 60 / TEMPO_BPM / 2; // eighth notes
const STEPS_PER_BAR = 8;
const BARS = 4;

// Chord progression C – G – Am – F (roots + chord tones, MIDI)
const PROGRESSION: Array<{root: NoteName; chord: NoteName[]; melody: NoteName[]}> = [
  {root: 48, chord: [60, 64, 67], melody: [72, 76, 79, 76, 74, 72, 69, 72]},
  {root: 43, chord: [59, 62, 67], melody: [71, 74, 79, 74, 71, 69, 67, 69]},
  {root: 45, chord: [57, 60, 64], melody: [69, 72, 76, 72, 69, 67, 64, 67]},
  {root: 41, chord: [57, 60, 65], melody: [72, 69, 65, 69, 72, 74, 72, 69]},
];

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

class MusicEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private nextStepTime = 0;
  private step = 0;
  private wantPlaying = false;
  private muted = false;
  private ducked = false;
  private unlocked = false;
  /** QC/debug counters */
  notesScheduled = 0;
  startedAt = 0;

  constructor() {
    if (typeof window !== 'undefined') {
      window.addEventListener('voiceguide-duck', (e: Event) => {
        const detail = (e as CustomEvent<{ducked: boolean}>).detail;
        if (typeof detail?.ducked === 'boolean') this.setDucked(detail.ducked);
      });
      const unlock = () => this.unlock();
      window.addEventListener('pointerdown', unlock, {passive: true});
      window.addEventListener('touchstart', unlock, {passive: true});
      window.addEventListener('keydown', unlock);
      (window as any).__musicEngine = this;
    }
  }

  private ensureCtx(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AC = window.AudioContext || (window as any).webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0;
      // Gentle lowpass keeps the loop soft under voice/SFX.
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 5200;
      this.master.connect(lp);
      lp.connect(this.ctx.destination);
    }
    return this.ctx;
  }

  unlock(): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    if (ctx.state !== 'running') {
      void ctx.resume().then(() => {
        this.unlocked = ctx.state === 'running';
        if (this.unlocked && this.wantPlaying) this.beginScheduling();
      }).catch(() => undefined);
    } else {
      this.unlocked = true;
      if (this.wantPlaying) this.beginScheduling();
    }
  }

  setPlaying(playing: boolean): void {
    this.wantPlaying = playing;
    if (playing) {
      this.unlock();
      if (this.unlocked) this.beginScheduling();
    } else {
      this.stopScheduling();
    }
    this.applyGain();
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    this.applyGain();
  }

  setDucked(ducked: boolean): void {
    this.ducked = ducked;
    this.applyGain();
  }

  isPlaying(): boolean {
    return Boolean(this.ctx && this.ctx.state === 'running' && this.timer !== null && !this.muted);
  }

  debugState(): Record<string, unknown> {
    return {
      ctxState: this.ctx?.state ?? 'none',
      wantPlaying: this.wantPlaying,
      muted: this.muted,
      ducked: this.ducked,
      unlocked: this.unlocked,
      scheduling: this.timer !== null,
      notesScheduled: this.notesScheduled,
      gain: this.master?.gain.value ?? 0,
    };
  }

  private applyGain(): void {
    if (!this.ctx || !this.master) return;
    const target = !this.wantPlaying || this.muted ? 0 : 0.16 * (this.ducked ? 0.22 : 1);
    this.master.gain.setTargetAtTime(target, this.ctx.currentTime, 0.08);
  }

  private beginScheduling(): void {
    const ctx = this.ensureCtx();
    if (!ctx || this.timer !== null) return;
    this.nextStepTime = ctx.currentTime + 0.06;
    this.step = 0;
    this.startedAt = performance.now();
    this.timer = setInterval(() => this.scheduleAhead(), 40);
    this.applyGain();
  }

  private stopScheduling(): void {
    if (this.timer !== null) {
      clearInterval(this.timer);
      this.timer = null;
    }
    this.applyGain();
  }

  private scheduleAhead(): void {
    const ctx = this.ctx;
    if (!ctx || !this.master) return;
    while (this.nextStepTime < ctx.currentTime + 0.18) {
      this.scheduleStep(this.step, this.nextStepTime);
      this.nextStepTime += STEP_SEC;
      this.step = (this.step + 1) % (STEPS_PER_BAR * BARS);
    }
  }

  private scheduleStep(step: number, t: number): void {
    const ctx = this.ctx!;
    const bar = Math.floor(step / STEPS_PER_BAR);
    const inBar = step % STEPS_PER_BAR;
    const prog = PROGRESSION[bar];

    // Chord pad at bar start (soft triangle triad, whole bar)
    if (inBar === 0) {
      for (const n of prog.chord) this.tone(n, t, STEP_SEC * STEPS_PER_BAR, 'triangle', 0.05, 0.25);
    }
    // Bass: root on beats 1 & 3, fifth pickup on 4.5
    if (inBar === 0 || inBar === 4) this.tone(prog.root, t, STEP_SEC * 1.8, 'sine', 0.16, 0.02);
    if (inBar === 7) this.tone(prog.root + 7, t, STEP_SEC * 0.9, 'sine', 0.1, 0.02);
    // Melody (skip some steps for groove)
    if (inBar !== 3 && inBar !== 6) {
      this.tone(prog.melody[inBar], t, STEP_SEC * 0.95, 'triangle', 0.09, 0.01);
    }
    // Soft hat on offbeats
    if (inBar % 2 === 1) this.hat(t, 0.018);
    if (inBar === 0) this.hat(t, 0.012);
    this.notesScheduled++;
  }

  private tone(midi: number, t: number, dur: number, type: OscillatorType, vol: number, attack: number): void {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.value = midiToFreq(midi);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    osc.connect(g);
    g.connect(this.master!);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  private hat(t: number, vol: number): void {
    const ctx = this.ctx!;
    const len = Math.floor(ctx.sampleRate * 0.04);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 7000;
    const g = ctx.createGain();
    g.gain.value = vol;
    src.connect(hp);
    hp.connect(g);
    g.connect(this.master!);
    src.start(t);
  }
}

export const musicEngine = new MusicEngine();
