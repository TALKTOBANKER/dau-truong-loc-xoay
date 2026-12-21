/**
 * voiceGuide — Vietnamese voice-guidance clips for Đấu Trường Lốc Xoáy.
 *
 * Plays short pre-recorded MP3 clips through a persistent HTMLAudioElement
 * (real audio files only — never speechSynthesis, which is unreliable in
 * phone webviews). Clips live in assets/voice/*.mp3 and are inlined into
 * the single-file build as data URIs by Vite (assetsInlineLimit is huge in
 * vite.single.config.ts). If a clip file is missing the call logs and skips
 * — the game never crashes because of voice guidance.
 *
 * Clip keys:
 *   home     — first home-screen visit
 *   welcome  — match start (welcome + how to play)
 *   vehicle  — storm-chaser vehicle appears
 *   levelup  — player reaches a new EF level
 *   last30   — 30 seconds remaining
 *   finish   — match end
 *
 * Priority rules (higher wins):
 *   finish(5) > last30(4) > vehicle(3) = levelup(3) > welcome(2) > home(1)
 * A new clip interrupts the playing one only when its priority is strictly
 * higher; otherwise it waits in a small queue. Clips never overlap.
 *
 * While a clip plays, background music is ducked via a window CustomEvent
 * ('voiceguide-duck', detail {ducked: boolean}) that BackgroundMusic hears.
 */

export type VoiceClipKey =
  | 'home'
  | 'welcome'
  | 'vehicle'
  | 'levelup'
  | 'chased'
  | 'swallowed'
  | 'prey'
  | 'last30'
  | 'finish';

export type VoiceLang = 'vi' | 'en';

export const VOICE_MUTE_STORAGE_KEY = 'tornado_arena_voice_muted';
export const VOICE_DUCK_EVENT = 'voiceguide-duck';

const CLIP_PRIORITY: Record<VoiceClipKey, number> = {
  home: 1,
  welcome: 2,
  // prey is a friendly hint: below chased/swallowed, never interrupts them
  prey: 3,
  levelup: 3,
  vehicle: 3,
  // chased warns urgently but must never interrupt swallowed/finish
  chased: 4,
  last30: 5,
  swallowed: 6,
  finish: 7,
};

// Eager globs: every assets/voice/*.mp3 (VN) and assets/voice-en/*.mp3 (EN)
// becomes a URL (data URI in the single-file build). Missing files simply
// produce an empty map entry.
const clipModulesVi = import.meta.glob<string>('../assets/voice/*.mp3', {
  eager: true,
  query: '?url',
  import: 'default',
});
const clipModulesEn = import.meta.glob<string>('../assets/voice-en/*.mp3', {
  eager: true,
  query: '?url',
  import: 'default',
});

function buildClipMap(modules: Record<string, string>): Partial<Record<VoiceClipKey, string>> {
  const map: Partial<Record<VoiceClipKey, string>> = {};
  for (const [path, url] of Object.entries(modules)) {
    const base = path.split('/').pop()?.replace(/\.mp3$/i, '') ?? '';
    if (base in CLIP_PRIORITY) {
      map[base as VoiceClipKey] = url;
    }
  }
  return map;
}

const CLIP_URLS_BY_LANG: Record<VoiceLang, Partial<Record<VoiceClipKey, string>>> = {
  vi: buildClipMap(clipModulesVi),
  en: buildClipMap(clipModulesEn),
};

interface QueuedClip {
  key: VoiceClipKey;
  priority: number;
  seq: number;
}

class VoiceGuide {
  private audio: HTMLAudioElement | null = null;
  private unlocked = false;
  private unlocking = false;
  private muted: boolean;
  private playingKey: VoiceClipKey | null = null;
  private queue: QueuedClip[] = [];
  private pendingUnlock: QueuedClip | null = null;
  private seq = 0;
  private warnedMissing = new Set<VoiceClipKey>();
  /** Keys actually started (for QC / debugging). */
  readonly playedLog: VoiceClipKey[] = [];
  /** "lang:key" entries actually started (for QC / debugging). */
  readonly playedDetailLog: string[] = [];
  private lang: VoiceLang = 'vi';

  setLanguage(lang: VoiceLang): void {
    this.lang = lang;
  }

  getLanguage(): VoiceLang {
    return this.lang;
  }

  private clipUrl(key: VoiceClipKey): string | undefined {
    return CLIP_URLS_BY_LANG[this.lang][key] ?? CLIP_URLS_BY_LANG.vi[key];
  }

  constructor() {
    this.muted = this.readMuted();
  }

  private readMuted(): boolean {
    try {
      return window.localStorage.getItem(VOICE_MUTE_STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  hasClip(key: VoiceClipKey): boolean {
    return Boolean(this.clipUrl(key));
  }

  availableClips(): VoiceClipKey[] {
    return Object.keys(CLIP_URLS_BY_LANG[this.lang]) as VoiceClipKey[];
  }

  clipCounts(): Record<VoiceLang, number> {
    return {
      vi: Object.keys(CLIP_URLS_BY_LANG.vi).length,
      en: Object.keys(CLIP_URLS_BY_LANG.en).length,
    };
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    try {
      window.localStorage.setItem(VOICE_MUTE_STORAGE_KEY, muted ? '1' : '0');
    } catch {
      // localStorage may be unavailable in some webviews; keep in-memory state.
    }
    if (muted) this.stopAll();
  }

  toggleMuted(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  /**
   * Prime the audio element inside a user gesture so later programmatic
   * plays are allowed by autoplay policies (esp. phone webviews).
   * Safe to call repeatedly; only the first successful call matters.
   */
  unlock(): void {
    if (this.unlocked || this.unlocking) return;
    const audio = this.ensureAudio();
    if (!audio) return;
    this.unlocking = true;
    // Play a hair of silence through the element to bless it for later use.
    const silentSrc =
      'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';
    const prevMuted = audio.muted;
    audio.muted = true;
    audio.src = silentSrc;
    const p = audio.play();
    const finish = () => {
      this.unlocking = false;
      // Only stop the silent primer; never clobber a real clip.
      if (audio.src === silentSrc) audio.pause();
      audio.muted = prevMuted;
      this.unlocked = true;
      if (this.pendingUnlock) {
        const pending = this.pendingUnlock;
        this.pendingUnlock = null;
        this.enqueueOrPlay(pending.key);
      }
    };
    if (p && typeof p.then === 'function') {
      p.then(finish).catch(() => {
        this.unlocking = false;
        audio.muted = prevMuted;
        // Still blocked (no real gesture yet); a later unlock() retries.
      });
    } else {
      finish();
    }
  }

  play(key: VoiceClipKey): void {
    if (this.muted) return;
    if (!this.clipUrl(key)) {
      if (!this.warnedMissing.has(key)) {
        this.warnedMissing.add(key);
        console.warn(`[voiceGuide] Missing clip "${key}.mp3" — skipped.`);
      }
      return;
    }
    if (!this.unlocked) {
      // Hold the most relevant clip until the first tap unlocks audio.
      const item: QueuedClip = {key, priority: CLIP_PRIORITY[key], seq: this.seq++};
      if (!this.pendingUnlock || item.priority >= this.pendingUnlock.priority) {
        this.pendingUnlock = item;
      }
      return;
    }
    this.enqueueOrPlay(key);
  }

  stopAll(): void {
    this.queue = [];
    this.pendingUnlock = null;
    if (this.audio && this.playingKey) {
      this.audio.pause();
      try {
        this.audio.currentTime = 0;
      } catch {
        // Ignore seek errors on data-URI sources.
      }
    }
    this.playingKey = null;
    this.setDuck(false);
  }

  private ensureAudio(): HTMLAudioElement | null {
    if (typeof window === 'undefined') return null;
    if (!this.audio) {
      const audio = new Audio();
      audio.preload = 'auto';
      audio.setAttribute('playsinline', '');
      audio.addEventListener('ended', () => this.onClipEnded());
      audio.addEventListener('error', () => {
        console.warn(
          `[voiceGuide] Clip "${this.playingKey ?? '?'}" failed to play — skipped.`,
        );
        this.onClipEnded();
      });
      this.audio = audio;
    }
    return this.audio;
  }

  private enqueueOrPlay(key: VoiceClipKey): void {
    const priority = CLIP_PRIORITY[key];
    if (this.playingKey) {
      const currentPriority = CLIP_PRIORITY[this.playingKey];
      if (priority > currentPriority) {
        // Higher priority interrupts (vehicle/levelup over home/welcome,
        // last30/finish over everything).
        this.startClip(key);
        return;
      }
      // Same clip already playing or queued: do not stack duplicates.
      if (this.playingKey === key || this.queue.some((q) => q.key === key)) {
        return;
      }
      this.queue.push({key, priority, seq: this.seq++});
      // Keep the queue tiny: drop the lowest-priority oldest entry.
      if (this.queue.length > 3) {
        this.queue.sort((a, b) => b.priority - a.priority || a.seq - b.seq);
        this.queue.length = 3;
      }
      return;
    }
    this.startClip(key);
  }

  private startClip(key: VoiceClipKey): void {
    const url = this.clipUrl(key);
    const audio = this.ensureAudio();
    if (!url || !audio) return;
    this.playingKey = key;
    this.playedLog.push(key);
    this.playedDetailLog.push(`${this.lang}:${key}`);
    audio.src = url;
    try {
      audio.currentTime = 0;
    } catch {
      // Ignore seek errors on data-URI sources.
    }
    this.setDuck(true);
    const p = audio.play();
    if (p && typeof p.catch === 'function') {
      p.catch((err) => {
        console.warn(`[voiceGuide] play("${key}") blocked:`, err);
        this.unlocked = false;
        this.onClipEnded();
      });
    }
  }

  private onClipEnded(): void {
    this.playingKey = null;
    this.setDuck(false);
    if (this.muted) {
      this.queue = [];
      return;
    }
    const next = this.queue.shift();
    if (next) this.startClip(next.key);
  }

  private setDuck(ducked: boolean): void {
    try {
      window.dispatchEvent(
        new CustomEvent(VOICE_DUCK_EVENT, {detail: {ducked}}),
      );
    } catch {
      // Ducking is best-effort only.
    }
  }
}

export const voiceGuide = new VoiceGuide();

// Debug/QC handle (lets headless tests inspect played clips).
if (typeof window !== 'undefined') {
  (window as any).__voiceGuide = voiceGuide;
}
