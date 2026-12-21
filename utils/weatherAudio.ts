/**
 * weatherAudio — ambient weather sound per map, synthesized with WebAudio
 * noise (no files, no network):
 *   rain   — filtered noise patter + random droplet blips (Island, City rain)
 *   snow   — very soft lowpassed hush with slow wind swells (Snow map)
 *   desert — dry band-passed wind gusts sweeping in pitch (Desert map)
 *   farm   — gentle breeze + occasional bird chirps (Farm map)
 *   city   — faint breeze only (City, when not raining)
 * Follows the SFX mute toggle; ducks under voice guidance. Starts after the
 * first user tap (autoplay policy) and only while a match is running.
 */

export type WeatherKind = 'rain' | 'snow' | 'desert' | 'farm' | 'city' | 'none';

class WeatherAudio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private nodes: AudioNode[] = [];
  private timers: Array<ReturnType<typeof setInterval>> = [];
  private kind: WeatherKind = 'none';
  private muted = false;
  private ducked = false;
  private active = false;
  private unlocked = false;
  /** QC/debug */
  startedKinds: WeatherKind[] = [];

  constructor() {
    if (typeof window !== 'undefined') {
      window.addEventListener('voiceguide-duck', (e: Event) => {
        const detail = (e as CustomEvent<{ducked: boolean}>).detail;
        if (typeof detail?.ducked === 'boolean') {
          this.ducked = detail.ducked;
          this.applyGain();
        }
      });
      const unlock = () => this.unlock();
      window.addEventListener('pointerdown', unlock, {passive: true});
      window.addEventListener('touchstart', unlock, {passive: true});
      (window as any).__weatherAudio = this;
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
      this.master.connect(this.ctx.destination);
    }
    return this.ctx;
  }

  unlock(): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    if (ctx.state !== 'running') {
      void ctx.resume().then(() => {
        this.unlocked = ctx.state === 'running';
        if (this.unlocked && this.active) this.rebuild();
      }).catch(() => undefined);
    } else {
      this.unlocked = true;
      if (this.active) this.rebuild();
    }
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    this.applyGain();
  }

  /** active=true while a match runs; kind selects the ambience. */
  setWeather(kind: WeatherKind, active: boolean): void {
    const changed = kind !== this.kind || active !== this.active;
    this.kind = kind;
    this.active = active;
    if (!active) {
      this.teardown();
      this.applyGain();
      return;
    }
    if (changed) {
      this.unlock();
      if (this.unlocked) this.rebuild();
    }
    this.applyGain();
  }

  debugState(): Record<string, unknown> {
    return {
      kind: this.kind,
      active: this.active,
      muted: this.muted,
      ctxState: this.ctx?.state ?? 'none',
      nodeCount: this.nodes.length,
      startedKinds: [...this.startedKinds],
      gain: this.master?.gain.value ?? 0,
    };
  }

  private applyGain(): void {
    if (!this.ctx || !this.master) return;
    const base = this.kind === 'rain' ? 0.14 : this.kind === 'snow' ? 0.07 : 0.09;
    const target = !this.active || this.muted || this.kind === 'none' ? 0 : base * (this.ducked ? 0.35 : 1);
    this.master.gain.setTargetAtTime(target, this.ctx.currentTime, 0.25);
  }

  private noiseBuffer(sec = 2): AudioBuffer {
    const ctx = this.ctx!;
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * sec), ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  private noiseLoop(): AudioBufferSourceNode {
    const src = this.ctx!.createBufferSource();
    src.buffer = this.noiseBuffer(2);
    src.loop = true;
    this.nodes.push(src);
    return src;
  }

  private lfo(freq: number, depth: number, base: number, param: AudioParam): void {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    osc.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.value = depth;
    param.value = base;
    osc.connect(g);
    g.connect(param);
    osc.start();
    this.nodes.push(osc, g);
  }

  private rebuild(): void {
    this.teardown();
    const ctx = this.ensureCtx();
    if (!ctx || !this.master || !this.active || this.kind === 'none') return;
    this.startedKinds.push(this.kind);
    const out = this.master;

    if (this.kind === 'rain') {
      // Patter: band-limited noise with gentle amplitude flutter
      const src = this.noiseLoop();
      const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 500;
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 6500;
      const g = ctx.createGain();
      src.connect(hp); hp.connect(lp); lp.connect(g); g.connect(out);
      this.lfo(0.7, 0.18, 0.85, g.gain);
      src.start();
      this.nodes.push(hp, lp, g);
      // Droplet blips
      const drop = setInterval(() => {
        if (!this.active || this.muted) return;
        const t = ctx.currentTime;
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        const f = 1400 + Math.random() * 1600;
        osc.frequency.setValueAtTime(f, t);
        osc.frequency.exponentialRampToValueAtTime(f * 0.55, t + 0.07);
        const dg = ctx.createGain();
        dg.gain.setValueAtTime(0.05, t);
        dg.gain.exponentialRampToValueAtTime(0.0008, t + 0.09);
        osc.connect(dg); dg.connect(out);
        osc.start(t); osc.stop(t + 0.1);
      }, 260);
      this.timers.push(drop);
    } else if (this.kind === 'snow') {
      const src = this.noiseLoop();
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 380;
      const g = ctx.createGain();
      src.connect(lp); lp.connect(g); g.connect(out);
      this.lfo(0.08, 0.35, 0.6, g.gain);
      src.start();
      this.nodes.push(lp, g);
    } else if (this.kind === 'desert') {
      const src = this.noiseLoop();
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 0.7;
      const g = ctx.createGain();
      src.connect(bp); bp.connect(g); g.connect(out);
      this.lfo(0.06, 260, 520, bp.frequency);
      this.lfo(0.11, 0.3, 0.55, g.gain);
      src.start();
      this.nodes.push(bp, g);
    } else {
      // farm / city: soft breeze; farm adds bird chirps
      const src = this.noiseLoop();
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 700;
      const g = ctx.createGain();
      src.connect(lp); lp.connect(g); g.connect(out);
      this.lfo(0.09, 0.25, 0.5, g.gain);
      src.start();
      this.nodes.push(lp, g);
      if (this.kind === 'farm') {
        const chirp = setInterval(() => {
          if (!this.active || this.muted || Math.random() < 0.45) return;
          const t0 = ctx.currentTime;
          const n = 2 + Math.floor(Math.random() * 3);
          for (let i = 0; i < n; i++) {
            const t = t0 + i * 0.14;
            const osc = ctx.createOscillator();
            osc.type = 'sine';
            const f = 2400 + Math.random() * 900;
            osc.frequency.setValueAtTime(f, t);
            osc.frequency.exponentialRampToValueAtTime(f * 1.25, t + 0.05);
            osc.frequency.exponentialRampToValueAtTime(f * 0.9, t + 0.1);
            const cg = ctx.createGain();
            cg.gain.setValueAtTime(0.028, t);
            cg.gain.exponentialRampToValueAtTime(0.0008, t + 0.11);
            osc.connect(cg); cg.connect(out);
            osc.start(t); osc.stop(t + 0.12);
          }
        }, 3400);
        this.timers.push(chirp);
      }
    }
    this.applyGain();
  }

  private teardown(): void {
    for (const t of this.timers) clearInterval(t);
    this.timers = [];
    for (const n of this.nodes) {
      try {
        (n as AudioBufferSourceNode).stop?.();
      } catch { /* already stopped */ }
      try { n.disconnect(); } catch { /* already disconnected */ }
    }
    this.nodes = [];
  }
}

export const weatherAudio = new WeatherAudio();
