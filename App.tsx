// tslint:disable
/* eslint-disable */
import {
  Activity,
  Building2,
  Check,
  ChevronLeft,
  Gamepad,
  Home,
  Info,
  Languages,
  Lock,
  Palmtree,
  Pause,
  Play,
  RotateCw,
  Settings,
  Snowflake,
  Sun,
  Trophy,
  Volume2,
  VolumeX,
  Wheat,
  Zap,
} from 'lucide-react';
import {ASTRA_VEHICLE_URL} from './astraAssets';
import mapCityArt from './assets/maps/map-city.webp';
import mapDesertArt from './assets/maps/map-desert.webp';
import mapFarmArt from './assets/maps/map-farm.webp';
import mapIslandArt from './assets/maps/map-island.webp';
import mapSnowArt from './assets/maps/map-snow.webp';
import {
  ACCOUNT_TITLE_EN,
  getSavedLang,
  MAP_NAME,
  MAP_TAGLINE,
  MISSION_TITLE,
  saveLang,
  SKIN_NAME,
  SKIN_PERK,
  STRINGS,
  type Lang,
} from './utils/i18n';
import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  DAILY_REWARDS,
  getConfig,
  getSavedMapId,
  getSavedMuted,
  getSavedSkinId,
  LANDSCAPE_STORAGE_KEY,
  MAP_BY_ID,
  MAPS,
  MUSIC_MUTE_STORAGE_KEY,
  saveMapId,
  saveMuted,
  saveSkinId,
  SFX_MUTE_STORAGE_KEY,
  SKIN_BY_ID,
  SKIN_LEVEL_TABLE,
  SKINS,
  type MapId,
  type SkinId,
} from './constants';
import {setStageRotated} from './utils/stageRotation';
import {Game, type GameViewMode} from './Game';
import {createInitialInputSnapshot, type InputSnapshot} from './input';
import {
  applyMatchProgress,
  canClaimDailyReward,
  claimDailyReward,
  getAccountLevelInfo,
  getNextDailyRewardDay,
  getSkinLevelInfo,
  loadProgression,
} from './progression';
import {
  createTouchState,
  FixedJoystick,
  FloatingStick,
  useTouchMode,
  useTouchReset,
} from './TouchControls';
import type {
  EndMatchSummary,
  FloatingPopup,
  HudSnapshot,
  ProgressionData,
} from './types';
import {formatTime, gameAudio, MenuOverlay} from './utils';
import {voiceGuide, type VoiceClipKey} from './utils/voiceGuide';
import {musicEngine} from './utils/musicEngine';
import {weatherAudio, type WeatherKind} from './utils/weatherAudio';
import {type GameState} from './utils/helper';
import {
  usePlayground,
  usePlaygroundGameLifecycle,
  usePlaygroundResume,
} from './utils/usePlayground';

interface CustomWindow extends Window {
  canHandleBackKey?: boolean;
}

const viFmt = new Intl.NumberFormat('vi');

const INITIAL_HUD: HudSnapshot = {
  timeRemaining: 180,
  playerMass: 6,
  playerScore: 0,
  playerEf: 0,
  playerEfColor: '#94a3b8',
  nextEfMass: 32,
  efProgress: 0.18,
  playerRank: 1,
  prevRank: 1,
  rankChangedAt: 0,
  leaderboard: [],
  killFeed: [],
  comboCount: 0,
  comboTimeLeft: 0,
  isRaining: false,
  rainCountdown: 32,
  stormChaserActive: false,
  stormChaserName: 'Xe săn bão',
  stormChaserArrow: {visible: false, xPct: 50, yPct: 50, angleDeg: 0, distance: 0},
  stormBanner: false,
  stormMarkerHud: {visible: false, xPct: 50, yPct: 50, distance: 0},
  respawning: false,
  invulnRemaining: 0,
  highSpeedNorm: 0,
  boostStamina: 1,
  boosting: false,
  preyNear: false,
  preyName: '',
  minimap: {
    arenaRadius: 170,
    dots: [],
    vehicle: {active: false, x: 0, z: 0},
    chased: false,
    chaserName: '',
  },
};

/** Generated glossy artwork for each map card (assets/maps/*.webp). */
const MAP_ART: Record<MapId, string> = {
  city: mapCityArt,
  farm: mapFarmArt,
  island: mapIslandArt,
  desert: mapDesertArt,
  snow: mapSnowArt,
};

const MAP_RIBBON: Record<MapId, {bg: string; Icon: typeof Building2}> = {
  city: {bg: 'linear-gradient(90deg,#2563eb,#38bdf8)', Icon: Building2},
  farm: {bg: 'linear-gradient(90deg,#16a34a,#65a30d)', Icon: Wheat},
  island: {bg: 'linear-gradient(90deg,#0284c7,#22d3ee)', Icon: Palmtree},
  desert: {bg: 'linear-gradient(90deg,#ea580c,#f59e0b)', Icon: Sun},
  snow: {bg: 'linear-gradient(90deg,#0369a1,#38bdf8)', Icon: Snowflake},
};

/** 2D top-down minimap: arena, player, bots (red = bigger threat), vehicle. */
function MinimapCanvas({hud, size, showNames, lang}: {hud: HudSnapshot; size: number; showNames?: boolean; lang: Lang}) {
  const ref = React.useRef<HTMLCanvasElement>(null);
  React.useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const mm = hud.minimap;
    const R = mm.arenaRadius || 170;
    const c = size / 2;
    const scale = (size / 2 - 4) / R;
    ctx.clearRect(0, 0, size, size);
    // arena disc
    ctx.beginPath();
    ctx.arc(c, c, R * scale, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(15,23,42,0.82)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    // range rings
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    for (const f of [0.33, 0.66]) {
      ctx.beginPath();
      ctx.arc(c, c, R * scale * f, 0, Math.PI * 2);
      ctx.stroke();
    }
    const px = (x: number) => c + x * scale;
    const pz = (z: number) => c + z * scale;
    // vehicle marker (orange diamond)
    if (mm.vehicle.active) {
      const vx = px(mm.vehicle.x);
      const vz = pz(mm.vehicle.z);
      ctx.save();
      ctx.translate(vx, vz);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = '#fb923c';
      ctx.strokeStyle = '#fff7ed';
      ctx.lineWidth = 1.2;
      const s = size > 160 ? 7 : 5;
      ctx.fillRect(-s / 2, -s / 2, s, s);
      ctx.strokeRect(-s / 2, -s / 2, s, s);
      ctx.restore();
      if (showNames) {
        ctx.fillStyle = '#fdba74';
        ctx.font = 'bold 10px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(STRINGS[lang].stormChaser, vx, vz - 9);
      }
    }
    // bots then player on top
    const sorted = [...mm.dots].sort((a, b) => Number(a.isPlayer) - Number(b.isPlayer));
    for (const d of sorted) {
      if (!d.alive && !d.isPlayer) continue;
      const x = px(d.x);
      const z = pz(d.z);
      const r = d.isPlayer ? (size > 160 ? 7 : 5) : Math.max(2.5, Math.min(size > 160 ? 8 : 6, 3 + d.massRatio * 2.2));
      ctx.beginPath();
      ctx.arc(x, z, r, 0, Math.PI * 2);
      ctx.fillStyle = d.isPlayer ? '#facc15' : d.massRatio > 1.3 ? '#ef4444' : d.massRatio > 0.8 ? '#f59e0b' : '#38bdf8';
      ctx.fill();
      ctx.strokeStyle = d.isPlayer ? '#ffffff' : 'rgba(255,255,255,0.7)';
      ctx.lineWidth = d.isPlayer ? 2 : 1;
      ctx.stroke();
      if (showNames && d.alive) {
        ctx.fillStyle = d.isPlayer ? '#fde68a' : '#e2e8f0';
        ctx.font = d.isPlayer ? 'bold 11px sans-serif' : '10px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(d.isPlayer ? STRINGS[lang].you : d.name, x, z - r - 3);
      }
    }
    // chased ring pulse around player
    if (mm.chased) {
      const p = mm.dots.find((d) => d.isPlayer);
      if (p) {
        ctx.beginPath();
        ctx.arc(px(p.x), pz(p.z), (size > 160 ? 13 : 10) + Math.sin(Date.now() / 140) * 2, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(239,68,68,0.9)';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }
  }, [hud, size, showNames, lang]);
  return <canvas ref={ref} width={size} height={size} style={{width: size, height: size}} aria-label={STRINGS[lang].overviewAria} />;
}

export default function App() {
  // Bilingual VN/EN (persisted, default VN)
  const [lang, setLang] = useState<Lang>(() => getSavedLang());
  const t = STRINGS[lang];
  const numFmt = lang === 'en' ? new Intl.NumberFormat('en-US') : viFmt;
  const mapName = (id: MapId) => MAP_NAME[lang][id];
  const skinName = (id: SkinId) => SKIN_NAME[lang][id];
  const missionTitle = (m: {id: string; title: string}) =>
    (MISSION_TITLE[lang] as Record<string, string>)[m.id] ?? m.title;
  const accountTitle = (info: {level: number; title: string}) => {
    if (lang === 'vi') return info.title;
    const thresholds = Object.keys(ACCOUNT_TITLE_EN).map(Number).sort((a, b) => b - a);
    const hit = thresholds.find((th) => info.level >= th);
    return hit ? ACCOUNT_TITLE_EN[hit] : info.title;
  };
  const perkShort = (level: number) => SKIN_PERK[lang][level]?.short ?? '';
  const perkLabel = (level: number) => SKIN_PERK[lang][level]?.label ?? '';

  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = t.title;
    saveLang(lang);
    voiceGuide.setLanguage(lang);
  }, [lang, t.title]);

  // Track the real visible rect (mobile browser chrome / webview app bar /
  // gesture bar) so controls never hide under a screen edge. visualViewport
  // can be smaller than — and offset within — the layout viewport; ALL stage
  // sizing (portrait, native landscape, CSS-rotated) derives from this rect.
  const [vp, setVp] = useState(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 390,
    h: typeof window !== 'undefined' ? window.innerHeight : 844,
    ox: 0,
    oy: 0,
  }));
  useEffect(() => {
    const apply = () => {
      const vv = window.visualViewport;
      setVp({
        w: Math.round(vv?.width ?? window.innerWidth),
        h: Math.round(vv?.height ?? window.innerHeight),
        ox: Math.round(vv?.offsetLeft ?? 0),
        oy: Math.round(vv?.offsetTop ?? 0),
      });
    };
    apply();
    window.visualViewport?.addEventListener('resize', apply);
    window.visualViewport?.addEventListener('scroll', apply);
    window.addEventListener('resize', apply);
    window.addEventListener('orientationchange', apply);
    return () => {
      window.visualViewport?.removeEventListener('resize', apply);
      window.visualViewport?.removeEventListener('scroll', apply);
      window.removeEventListener('resize', apply);
      window.removeEventListener('orientationchange', apply);
    };
  }, []);

  // Landscape play: when the webview stays portrait, CSS-rotate the whole
  // stage 90° so the game displays landscape. Native landscape viewports use
  // the normal layout (no rotation). Preference persists.
  const [landscapePref, setLandscapePref] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(LANDSCAPE_STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  });
  const rotated = landscapePref && vp.h > vp.w;
  // Rotated stage is inset 6px per side inside the visible rect so no edge
  // (radar/Menu corner, BOOST corner) can ever clip behind app chrome.
  const stageW = rotated ? Math.max(280, vp.h - 12) : vp.w;
  const stageH = rotated ? Math.max(200, vp.w - 12) : vp.h;
  const wide = stageW >= stageH;
  const shortStage = stageH < 450;
  // rotate(90deg) edge mapping: stage bottom -> screen left,
  // stage right -> screen bottom. Bottom controls get extra padding.
  const bottomPad = rotated
    ? 'calc(env(safe-area-inset-left, 0px) + 24px)'
    : 'calc(env(safe-area-inset-bottom, 0px) + 16px)';
  const rightPad = rotated
    ? 'calc(env(safe-area-inset-bottom, 0px) + 16px)'
    : undefined;
  useEffect(() => {
    setStageRotated(rotated);
  }, [rotated]);
  useEffect(() => {
    document.documentElement.style.setProperty('--app-h', `${Math.round(stageH)}px`);
  }, [stageH]);
  const toggleLandscape = useCallback(() => {
    setLandscapePref((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(LANDSCAPE_STORAGE_KEY, next ? '1' : '0');
      } catch {}
      return next;
    });
    gameAudio.playCrispClick();
  }, []);

  const {sdk, isReady} = usePlayground();
  const sharedInputRef = useRef<InputSnapshot>(createInitialInputSnapshot());
  // Shift key = BOOST (desktop)
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') sharedInputRef.current.boost = true;
    };
    const up = (e: KeyboardEvent) => {
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') sharedInputRef.current.boost = false;
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, []);

  const touchRef = useRef(createTouchState());
  const showTouchControls = useTouchMode(touchRef);

  // Do not remove: Playground save/resume
  const {initialLevel, initialScore, persistenceEnabled, autoStartPending} =
    usePlaygroundResume({
      isReady,
      onAutoStart: () => {
        if (gameStateRef.current.status === 'START') {
          initGame();
        }
      },
    });

  const startLevel = initialLevel;
  const startScore = initialScore;
  const levelStartScoreRef = useRef(startScore);
  const prevLevelRef = useRef(startLevel);
  const runWonRef = useRef(false);

  const [gameState, setGameState] = useState<GameState>({
    status: 'START',
    score: startScore,
    level: startLevel,
  });
  const gameStateRef = useRef(gameState);
  gameStateRef.current = gameState;

  const [gameKey, setGameKey] = useState(0);

  // Sub-screens & overlays
  const [isShopOpen, setIsShopOpen] = useState(false);
  const [isMapSelectOpen, setIsMapSelectOpen] = useState(false);
  const [isDailyOpen, setIsDailyOpen] = useState(false);
  const [isGameMenuOpen, setIsGameMenuOpen] = useState(false);
  const [exitConfirmOpen, setExitConfirmOpen] = useState(false);
  const [isHowToPlayOpen, setIsHowToPlayOpen] = useState(false);
  const [howToReturnTo, setHowToReturnTo] = useState<'HOME' | 'PAUSE'>('HOME');
  const [assistOn, setAssistOn] = useState(false);

  // Mute persisted in localStorage
  const [sfxMuted, setSfxMuted] = useState<boolean>(() => {
    const saved = getSavedMuted(SFX_MUTE_STORAGE_KEY);
    gameAudio.setMuted(saved);
    return saved;
  });
  const [musicMuted, setMusicMuted] = useState<boolean>(() =>
    getSavedMuted(MUSIC_MUTE_STORAGE_KEY),
  );

  // Persistent map, skin, skin leveling, player XP, streak, daily missions, best scores
  const [selectedMap, setSelectedMap] = useState<MapId>(() => getSavedMapId());
  const [equippedSkin, setEquippedSkin] = useState<SkinId>(() => getSavedSkinId());
  const [previewSkin, setPreviewSkin] = useState<SkinId>(() => getSavedSkinId());
  const [progression, setProgression] = useState<ProgressionData>(() => loadProgression());
  const [dailyNotice, setDailyNotice] = useState<string | null>(null);
  // Toast when a skin tier unlocks (XP + player level both met)
  const [skinToast, setSkinToast] = useState<{skinId: SkinId; tier: number} | null>(null);
  useEffect(() => {
    if (!skinToast) return;
    const id = window.setTimeout(() => setSkinToast(null), 8000);
    return () => window.clearTimeout(id);
  }, [skinToast]);
  const homeVoicePlayedRef = useRef(false);
  useEffect(() => {
    const unlockVoice = () => voiceGuide.unlock();
    window.addEventListener('pointerdown', unlockVoice);
    window.addEventListener('touchstart', unlockVoice, {passive: true});
    window.addEventListener('click', unlockVoice);
    window.addEventListener('keydown', unlockVoice);
    return () => {
      window.removeEventListener('pointerdown', unlockVoice);
      window.removeEventListener('touchstart', unlockVoice);
      window.removeEventListener('click', unlockVoice);
      window.removeEventListener('keydown', unlockVoice);
    };
  }, []);
  useEffect(() => {
    if (gameState.status === 'START' && !homeVoicePlayedRef.current) {
      homeVoicePlayedRef.current = true;
      voiceGuide.play('home');
    }
  }, [gameState.status]);

  const selectMap = useCallback((id: MapId) => {
    if (!(id in MAP_BY_ID)) return;
    setSelectedMap(id);
    saveMapId(id);
    gameAudio.playConfirmSelect();
  }, []);

  const equipSkin = useCallback((id: SkinId) => {
    if (!(id in SKIN_BY_ID)) return;
    setEquippedSkin(id);
    setPreviewSkin(id);
    saveSkinId(id);
    gameAudio.playConfirmSelect();
  }, []);

  // Bảo Ngọc voice guidance (recorded MP3 clips, own mute toggle, default ON)
  const [voiceMuted, setVoiceMuted] = useState<boolean>(() => voiceGuide.isMuted());
  const playVoiceClip = useCallback((key: VoiceClipKey) => {
    voiceGuide.play(key);
  }, []);
  const toggleVoice = useCallback(() => {
    const next = voiceGuide.toggleMuted();
    setVoiceMuted(next);
    gameAudio.playCrispClick();
  }, []);
  const speakVi = useCallback((_text: string) => {}, []);

  // Match HUD & effects
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [popups, setPopups] = useState<FloatingPopup[]>([]);
  const [endSummary, setEndSummary] = useState<EndMatchSummary | null>(null);
  const [flashColor, setFlashColor] = useState<string | null>(null);
  const [desaturate, setDesaturate] = useState(false);
  const [levelBanner, setLevelBanner] = useState<{text: string; color: string} | null>(null);
  const [showLeaderboard, setShowLeaderboard] = useState(true);
  const [showMinimap, setShowMinimap] = useState(true);
  const [overviewOpen, setOverviewOpen] = useState(false);
  const [showJoystickHint, setShowJoystickHint] = useState(false);

  // Procedural background music (local WebAudio loop, no network dependency)
  useEffect(() => {
    musicEngine.setMuted(musicMuted);
  }, [musicMuted]);
  useEffect(() => {
    const playing =
      gameState.status === 'PLAYING' ||
      gameState.status === 'PAUSED' ||
      gameState.status === 'START';
    musicEngine.setPlaying(playing);
  }, [gameState.status]);

  // Ambient weather audio per map (rain/snow/wind/breeze), follows SFX mute
  useEffect(() => {
    weatherAudio.setMuted(sfxMuted);
  }, [sfxMuted]);
  useEffect(() => {
    const inMatch = gameState.status === 'PLAYING';
    let kind: WeatherKind = 'none';
    if (inMatch) {
      if (selectedMap === 'island') kind = 'rain';
      else if (selectedMap === 'snow') kind = 'snow';
      else if (selectedMap === 'desert') kind = 'desert';
      else if (selectedMap === 'farm') kind = 'farm';
      else kind = hud.isRaining ? 'rain' : 'city';
    }
    weatherAudio.setWeather(kind, inMatch);
  }, [gameState.status, selectedMap, hud.isRaining]);

  // Instant Loading Screen
  const [loadProgress, setLoadProgress] = useState(12);
  const [sceneReady, setSceneReady] = useState(false);
  const [loadingVisible, setLoadingVisible] = useState(true);
  const [loadingFading, setLoadingFading] = useState(false);

  const handleSceneReady = useCallback(() => {
    setSceneReady(true);
  }, []);

  useEffect(() => {
    if (!loadingVisible) return;
    if (sceneReady) {
      setLoadProgress(100);
      const t1 = window.setTimeout(() => setLoadingFading(true), 120);
      const t2 = window.setTimeout(() => setLoadingVisible(false), 520);
      return () => {
        window.clearTimeout(t1);
        window.clearTimeout(t2);
      };
    }
    const tick = window.setInterval(() => {
      setLoadProgress((prev) => (prev < 90 ? Math.min(90, prev + Math.max(2, (92 - prev) * 0.16)) : prev));
    }, 90);
    const safety = window.setTimeout(() => setSceneReady(true), 5500);
    return () => {
      window.clearInterval(tick);
      window.clearTimeout(safety);
    };
  }, [sceneReady, loadingVisible]);

  useTouchReset(touchRef, gameState.status, showTouchControls, isGameMenuOpen);

  // Brief steering hint at match start: "Kéo vòng tròn để lái".
  useEffect(() => {
    if (gameState.status !== 'PLAYING') {
      setShowJoystickHint(false);
      return;
    }
    setShowJoystickHint(true);
    const timer = window.setTimeout(() => setShowJoystickHint(false), 4500);
    return () => window.clearTimeout(timer);
  }, [gameState.status]);

  useEffect(() => {
    if (gameState.level !== prevLevelRef.current) {
      prevLevelRef.current = gameState.level;
      levelStartScoreRef.current = gameStateRef.current.score;
    }
  }, [gameState.level]);

  useEffect(() => {
    if (gameState.status === 'VICTORY') {
      runWonRef.current = true;
    }
  }, [gameState.status]);

  useEffect(() => {
    const canHandleBackKey = ['PLAYING', 'PAUSED'].includes(gameState.status);
    (window as CustomWindow).canHandleBackKey = canHandleBackKey;
    if (window.parent && window.parent !== window) {
      window.parent.postMessage(
        {type: 'PLAYGROUND_CAN_HANDLE_BACK_KEY', value: canHandleBackKey},
        '*',
      );
    }
  }, [gameState.status]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.key === 'Escape' || e.code === 'Escape' || e.key === 'p' || e.key === 'P') {
        if (exitConfirmOpen) { e.preventDefault(); setExitConfirmOpen(false); return; }
        if (isHowToPlayOpen) { e.preventDefault(); setIsHowToPlayOpen(false); return; }
        if (isDailyOpen) { e.preventDefault(); setIsDailyOpen(false); return; }
        if (isShopOpen) { e.preventDefault(); setIsShopOpen(false); return; }
        if (isMapSelectOpen) { e.preventDefault(); setIsMapSelectOpen(false); return; }
        if (gameStateRef.current.status === 'PLAYING') {
          e.preventDefault();
          setIsGameMenuOpen((v) => !v);
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [exitConfirmOpen, isHowToPlayOpen, isDailyOpen, isShopOpen, isMapSelectOpen]);

  useEffect(() => {
    if (popups.length === 0) return;
    const id = window.setInterval(() => {
      const now = performance.now();
      setPopups((prev) => prev.filter((p) => now - p.createdAt < 1100));
    }, 220);
    return () => window.clearInterval(id);
  }, [popups.length]);

  const startRun = useCallback(
    (level: number, score: number) => {
      levelStartScoreRef.current = score;
      prevLevelRef.current = level;
      runWonRef.current = false;
      setIsShopOpen(false);
      setIsMapSelectOpen(false);
      setIsDailyOpen(false);
      setIsGameMenuOpen(false);
      setExitConfirmOpen(false);
      setOverviewOpen(false);
      setDesaturate(false);
      setFlashColor(null);
      setIsHowToPlayOpen(false);
      setEndSummary(null);
      setPopups([]);
      setHud({...INITIAL_HUD, timeRemaining: getConfig('matchDurationSec')});
      Object.assign(sharedInputRef.current, createInitialInputSnapshot());
      setGameState((prev) => ({...prev, status: 'PLAYING', level, score}));
      setGameKey((prev) => prev + 1);
      gameAudio.resume();
      gameAudio.playCrispClick();
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
      window.requestAnimationFrame(() => {
        document.querySelector<HTMLElement>('.canvas-wrapper')?.focus({preventScroll: true});
      });
      if (sdk) sdk.startGame();
    },
    [sdk],
  );

  const initGame = useCallback(() => {
    if (persistenceEnabled && !runWonRef.current) {
      startRun(gameStateRef.current.level, levelStartScoreRef.current);
    } else {
      startRun(1, 0);
    }
  }, [startRun, persistenceEnabled]);

  const resetGame = useCallback(() => {
    startRun(1, 0);
  }, [startRun]);

  const quitToHome = useCallback(() => {
    setIsGameMenuOpen(false);
    setExitConfirmOpen(false);
    setIsHowToPlayOpen(false);
    setIsShopOpen(false);
    setIsMapSelectOpen(false);
    setIsDailyOpen(false);
    setOverviewOpen(false);
    setEndSummary(null);
    setDesaturate(false);
    setFlashColor(null);
    setLevelBanner(null);
    setPopups([]);
    setHud({...INITIAL_HUD, timeRemaining: getConfig('matchDurationSec')});
    Object.assign(sharedInputRef.current, createInitialInputSnapshot());
    Object.assign(touchRef.current, {stickX: 0, stickY: 0, stickActive: false, held: {}, taps: {}, fixedPointerId: null, floatingPointerId: null});
    gameAudio.stopWindLoop();
    gameAudio.playCrispClick();
    setGameState((prev) => ({...prev, status: 'START'}));
  }, []);

  const doExitMatch = useCallback(() => {
    // Confirmed exit: abandon the match (no score/progress recorded), clean
    // match state, return home. A fresh match can start immediately after.
    setExitConfirmOpen(false);
    quitToHome();
  }, [quitToHome]);

  const openChangeMap = useCallback(() => {
    setIsGameMenuOpen(false);
    setEndSummary(null);
    gameAudio.stopWindLoop();
    gameAudio.playCrispClick();
    setGameState((prev) => ({...prev, status: 'START'}));
    setIsMapSelectOpen(true);
  }, []);

  usePlaygroundGameLifecycle(gameState, sdk);

  const lastReportedScoreRef = useRef(0);
  const handleHudUpdate = useCallback((nextHud: HudSnapshot) => {
    setHud(nextHud);
    if (nextHud.playerScore !== lastReportedScoreRef.current) {
      lastReportedScoreRef.current = nextHud.playerScore;
      setGameState((prev) =>
        prev.status === 'PLAYING' ? {...prev, score: nextHud.playerScore} : prev,
      );
    }
  }, []);

  const handlePopup = useCallback((popup: FloatingPopup) => {
    setPopups((prev) => [...prev.slice(-10), popup]);
  }, []);

  const desaturateTimerRef = useRef(0);
  const handleScreenEffect = useCallback(
    (effect: 'flash' | 'desaturate' | 'levelup', color?: string, label?: string) => {
      if (effect === 'flash') {
        setFlashColor(color ?? '#fef08a');
        window.setTimeout(() => setFlashColor(null), 260);
      } else if (effect === 'desaturate') {
        // Brief death dim only (700ms, partial grayscale). Retriggers restart
        // the single timer so the filter can never stick grey after respawn.
        setDesaturate(true);
        window.clearTimeout(desaturateTimerRef.current);
        desaturateTimerRef.current = window.setTimeout(() => setDesaturate(false), 700);
      } else if (effect === 'levelup' && label) {
        setLevelBanner({text: label, color: color ?? '#fde047'});
        window.setTimeout(() => setLevelBanner(null), 1600);
      }
    },
    [],
  );

  // Colors must be fully back the moment respawn ends.
  useEffect(() => {
    if (!hud.respawning) {
      window.clearTimeout(desaturateTimerRef.current);
      setDesaturate(false);
    }
  }, [hud.respawning]);

  const handleMatchEnd = useCallback(
    (summary: EndMatchSummary) => {
      setProgression((prev) => {
        const {updated, breakdown} = applyMatchProgress(prev, summary);
        setEndSummary({...summary, xpBreakdown: breakdown});
        if (breakdown.skinTierUnlocked) {
          setSkinToast({skinId: summary.skinId, tier: breakdown.skinTierUnlocked});
        }
        return updated;
      });
      setIsGameMenuOpen(false);
      setGameState((prev) => ({
        ...prev,
        score: summary.score,
        status: 'VICTORY',
      }));
    },
    [],
  );

  const handleClaimDaily = useCallback(() => {
    const res = claimDailyReward(progression, equippedSkin);
    if (!res) return;
    setProgression(res.updated);
    if (res.unlockedTier) {
      setSkinToast({skinId: equippedSkin, tier: res.unlockedTier});
    }
    gameAudio.playPowerupChime();
    setDailyNotice(
      STRINGS[lang].dailyClaimedNotice(res.rewardDay, res.skinXp, SKIN_NAME[lang][equippedSkin], res.accountXp),
    );
    speakVi(`Đã nhận quà ngày ${res.rewardDay}.`);
    window.setTimeout(() => setDailyNotice(null), 3200);
  }, [progression, equippedSkin, speakVi, lang]);

  const toggleSfx = useCallback(() => {
    const next = gameAudio.toggleMute();
    setSfxMuted(next);
    saveMuted(SFX_MUTE_STORAGE_KEY, next);
    if (next) voiceGuide.stopAll();
  }, []);

  const toggleMusic = useCallback(() => {
    setMusicMuted((prev) => {
      const next = !prev;
      saveMuted(MUSIC_MUTE_STORAGE_KEY, next);
      return next;
    });
  }, []);

  const accountInfo = getAccountLevelInfo(progression.accountXp);
  const equippedSkinXp = progression.skinProgress[equippedSkin]?.xp ?? 0;
  const equippedSkinLvlInfo = getSkinLevelInfo(equippedSkinXp, accountInfo.level);
  const previewSkinXp = progression.skinProgress[previewSkin]?.xp ?? 0;
  const previewSkinLvlInfo = getSkinLevelInfo(previewSkinXp, accountInfo.level);
  const dailyClaimable = canClaimDailyReward(progression);
  const nextDailyDay = getNextDailyRewardDay(progression);
  const activeMap = MAP_BY_ID[selectedMap];

  const viewMode: GameViewMode =
    gameState.status === 'PLAYING'
      ? 'PLAY'
      : gameState.status === 'VICTORY' || gameState.status === 'GAME_OVER'
        ? 'END'
        : isShopOpen
          ? 'SHOP'
          : isMapSelectOpen
            ? 'MAPS'
            : 'HOME';

  const showFinalCountdown =
    gameState.status === 'PLAYING' &&
    !isGameMenuOpen &&
    hud.timeRemaining > 0 &&
    hud.timeRemaining <= 10.05;
  const rankJustImproved =
    performance.now() - hud.rankChangedAt < 900 && hud.playerRank <= 5;
  const isPausedOverlay = isGameMenuOpen || isHowToPlayOpen;

  return (
    <div
      className="overflow-hidden bg-sky-500"
      style={{
        position: 'fixed',
        left: vp.ox,
        top: vp.oy,
        width: vp.w,
        height: vp.h,
      }}>
    <div
      data-testid="game-stage"
      data-rotated={rotated ? '1' : '0'}
      style={
        rotated
          ? {
              position: 'absolute',
              left: '50%',
              top: '50%',
              width: stageW,
              height: stageH,
              transform: 'translate(-50%, -50%) rotate(90deg)',
            }
          : {position: 'absolute', inset: 0}
      }>
    <div
      className="absolute inset-0 overflow-hidden touch-none flex flex-col bg-gradient-to-b from-sky-500 to-sky-200 text-white select-none"
      style={{
        fontFamily: getConfig('fontFamily'),
        filter: desaturate ? 'grayscale(0.55) contrast(0.97)' : 'none',
        transition: 'filter 320ms ease',
      }}>
      <style>{`
        @keyframes tornadoSpinY {
          0% { transform: scaleX(1) translateY(0px); }
          50% { transform: scaleX(0.86) translateY(-3px); }
          100% { transform: scaleX(1) translateY(0px); }
        }
        @keyframes tornadoSwirl {
          0% { transform: translateX(-8px); }
          50% { transform: translateX(8px); }
          100% { transform: translateX(-8px); }
        }
        @keyframes playPulse {
          0% { box-shadow: 0 0 0 0 rgba(251,191,36,0.55), 0 12px 26px rgba(0,0,0,0.35); }
          70% { box-shadow: 0 0 0 20px rgba(251,191,36,0), 0 12px 26px rgba(0,0,0,0.35); }
          100% { box-shadow: 0 0 0 0 rgba(251,191,36,0), 0 12px 26px rgba(0,0,0,0.35); }
        }
        .play-pulse { animation: playPulse 1.6s ease-out infinite; }
        @keyframes toastIn {
          0% { transform: translate(-50%, 16px); opacity: 0; }
          100% { transform: translate(-50%, 0); opacity: 1; }
        }
        .toast-in { animation: toastIn 260ms ease-out; }
      `}</style>

      {/* Background music: procedural local loop via musicEngine (see effects above) */}

      {/* ====== INSTANT LOADING SCREEN ====== */}
      {loadingVisible && (
        <div
          aria-label={t.loadingAria}
          className={`absolute inset-0 z-[100] flex flex-col items-center justify-center p-6 bg-gradient-to-b from-sky-600 via-sky-400 to-sky-200 transition-opacity duration-300 ${
            loadingFading ? 'opacity-0 pointer-events-none' : 'opacity-100'
          }`}>
          <div className="relative w-28 h-28 flex flex-col items-center justify-center mb-4">
            <div className="flex flex-col items-center gap-1" style={{animation: 'tornadoSpinY 1.1s ease-in-out infinite'}}>
              <div className="h-4 w-24 rounded-full bg-slate-700/90 border border-white/50 shadow-md" style={{animation: 'tornadoSwirl 0.9s ease-in-out infinite'}} />
              <div className="h-4 w-20 rounded-full bg-slate-200/95 border border-white/70 shadow" style={{animation: 'tornadoSwirl 0.75s ease-in-out infinite reverse'}} />
              <div className="h-3.5 w-14 rounded-full bg-sky-100/95 border border-white/70 shadow" style={{animation: 'tornadoSwirl 0.65s ease-in-out infinite'}} />
              <div className="h-3 w-10 rounded-full bg-amber-300/90 border border-white/60 shadow" style={{animation: 'tornadoSwirl 0.55s ease-in-out infinite reverse'}} />
              <div className="h-2.5 w-5 rounded-full bg-amber-500/90 shadow" style={{animation: 'tornadoSwirl 0.45s ease-in-out infinite'}} />
            </div>
            <div className="mt-1 w-16 h-2.5 rounded-full bg-slate-900/25 blur-[2px]" />
          </div>
          <h1 className="text-3xl sm:text-4xl font-black text-white drop-shadow-[0_4px_10px_rgba(15,23,42,0.45)] text-center mb-2">
            {t.title}
          </h1>
          <div className="w-full max-w-[260px] h-4 rounded-full bg-slate-900/40 border-2 border-white/70 overflow-hidden shadow-inner">
            <div
              className="h-full rounded-full bg-gradient-to-r from-amber-300 via-amber-400 to-orange-500 transition-all duration-150"
              style={{width: `${Math.round(loadProgress)}%`}}
            />
          </div>
          <div className="mt-2 text-sm font-black text-slate-950/90">
            {t.loading} {Math.round(loadProgress)}%
          </div>
        </div>
      )}

      {/* ====== GAMEPLAY TOP HEADER ====== */}
      {gameState.status === 'PLAYING' && (
        <header className={`w-full max-w-full overflow-x-hidden flex flex-wrap items-center justify-between gap-x-1.5 gap-y-1 px-2 sm:px-3 py-1.5 bg-slate-950/65 backdrop-blur-sm border-b border-white/15 z-20 shrink-0 transition-opacity duration-150 ${isPausedOverlay ? 'opacity-25 pointer-events-none' : 'pointer-events-auto'}`}>
          <div className="flex flex-wrap items-center gap-1.5 min-w-0 flex-1">
            <div className="px-2 py-0.5 rounded-full font-black text-xs text-slate-950 shadow whitespace-nowrap shrink-0" style={{backgroundColor: hud.playerEfColor}}>
              EF{hud.playerEf}
            </div>
            <div className="flex items-center gap-1.5 min-w-0">
              <div className="w-20 sm:w-28 h-2.5 rounded-full bg-slate-800/90 border border-white/25 overflow-hidden shrink-0">
                <div
                  className="h-full rounded-full transition-all duration-150"
                  style={{
                    width: `${Math.max(4, Math.min(100, Math.round(hud.efProgress * 100)))}%`,
                    backgroundColor: SKIN_BY_ID[equippedSkin].popupColor,
                  }}
                />
              </div>
              <span className="text-[10px] sm:text-xs font-bold text-slate-100 whitespace-nowrap">
                {numFmt.format(hud.playerMass)}
                {hud.nextEfMass !== null ? `/${numFmt.format(hud.nextEfMass)}` : ' MAX'}
              </span>
            </div>
            <div className={`px-2 py-0.5 rounded-full text-[10px] sm:text-xs font-black whitespace-nowrap shrink-0 ${hud.timeRemaining <= 10 ? 'bg-rose-600/90 text-white animate-pulse' : 'bg-white/15 text-amber-300'}`}>
              {formatTime(hud.timeRemaining)}
            </div>
            <div className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-white/10 text-sky-200 whitespace-nowrap max-[420px]:hidden">
              {mapName(activeMap.id)}
            </div>
            {hud.isRaining && (
              <div className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-sky-500/85 text-white whitespace-nowrap max-[380px]:hidden">
                {t.rainBonus}
              </div>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0" style={{paddingRight: rightPad}}>
            <button
              type="button"
              data-testid="exit-button"
              aria-label={t.exitMatch}
              aria-hidden={isPausedOverlay}
              tabIndex={isPausedOverlay ? -1 : 0}
              onClick={() => {
                gameAudio.playCrispClick();
                setIsGameMenuOpen(true);
              }}
              className={`shrink-0 min-h-[48px] min-w-[48px] w-12 h-12 rounded-xl bg-rose-600/90 hover:bg-rose-500 active:bg-rose-700 border border-rose-200/50 text-white font-black text-lg flex items-center justify-center shadow transition-opacity ${isPausedOverlay ? 'invisible pointer-events-none' : 'visible'}`}>
              ✕
            </button>
            <button
              type="button"
              aria-label={t.openPause}
              aria-hidden={isPausedOverlay}
              tabIndex={isPausedOverlay ? -1 : 0}
              onClick={() => {
                gameAudio.playCrispClick();
                setIsGameMenuOpen((v) => !v);
              }}
              className={`shrink-0 min-h-[48px] min-w-[48px] px-3 rounded-xl bg-slate-800/90 hover:bg-slate-700 active:bg-slate-600 border border-white/25 text-white font-bold text-xs flex items-center justify-center gap-1 shadow whitespace-nowrap transition-opacity ${isPausedOverlay ? 'invisible pointer-events-none' : 'visible'}`}>
              <Pause size={16} className="shrink-0" />
              <span>{t.menu}</span>
            </button>
          </div>
        </header>
      )}

      {/* ====== 3D CANVAS CONTAINER ====== */}
      <div className="flex-1 w-full min-h-0 relative overflow-hidden">
        <Game
          key={gameKey}
          gameState={gameState}
          setGameState={setGameState}
          gameStateRef={gameStateRef}
          externalInputRef={sharedInputRef}
          touchRef={touchRef}
          mapId={selectedMap}
          equippedSkin={equippedSkin}
          equippedSkinLevel={equippedSkinLvlInfo.level}
          previewSkin={previewSkin}
          previewSkinLevel={previewSkinLvlInfo.level}
          viewMode={viewMode}
          isPausedOverlay={isPausedOverlay}
          assistOn={assistOn}
          lang={lang}
          endSummary={endSummary}
          onHudUpdate={handleHudUpdate}
          onPopup={handlePopup}
          onScreenEffect={handleScreenEffect}
          onVoiceClip={playVoiceClip}
          onMatchEnd={handleMatchEnd}
          onSceneReady={handleSceneReady}
        />

        {/* Speed vignette */}
        {gameState.status === 'PLAYING' && hud.highSpeedNorm > 0.65 && (
          <div
            className="absolute inset-0 pointer-events-none z-10"
            style={{
              background: 'radial-gradient(circle, rgba(0,0,0,0) 56%, rgba(15,23,42,0.42) 100%)',
              opacity: Math.min(1, (hud.highSpeedNorm - 0.65) * 2.5),
            }}
          />
        )}

        {/* Screen Flash */}
        {flashColor && (
          <div
            className="absolute inset-0 pointer-events-none z-30 transition-opacity duration-200"
            style={{backgroundColor: flashColor, opacity: 0.45}}
          />
        )}

        {/* ====== GAMEPLAY HUD OVERLAY ====== */}
        {gameState.status === 'PLAYING' && !isPausedOverlay && (
          <div className="absolute inset-0 pointer-events-none z-10 overflow-hidden">
            <div className="absolute top-2 left-2 flex flex-col gap-1 max-w-[152px] sm:max-w-[178px]">
              {showLeaderboard && hud.leaderboard.length > 0 && (
                <div className="rounded-xl bg-slate-950/60 backdrop-blur-sm border border-white/15 p-1.5 shadow">
                  <div className="flex items-center justify-between text-[10px] font-black text-amber-300 mb-0.5 px-1">
                    <span className="flex items-center gap-1"><Trophy size={11} /> {t.leaderboard}</span>
                    <span className={rankJustImproved ? 'text-emerald-300 scale-110 transition-transform' : ''}>#{hud.playerRank}/9</span>
                  </div>
                  <div className="flex flex-col gap-0.5">
                    {hud.leaderboard.map((row) => (
                      <div
                        key={row.id}
                        className={`flex items-center justify-between gap-1 px-1 py-0.5 rounded text-[10px] leading-tight ${row.isPlayer ? 'bg-amber-400/25 border border-amber-300/60 text-amber-100 font-black' : 'text-slate-100 font-semibold'}`}>
                        <span className="truncate">{row.rank}. {row.isPlayer ? t.you : row.name}</span>
                        <span className="shrink-0 text-[9px] text-amber-200">{numFmt.format(row.score)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {hud.comboCount >= 2 && (
                <div className="self-start flex items-center gap-1 px-2 py-0.5 rounded-full bg-gradient-to-r from-orange-500 to-rose-500 border border-yellow-200/80 shadow text-white text-xs font-black">
                  <Zap size={12} />
                  <span>Combo x{hud.comboCount}</span>
                </div>
              )}
            </div>

            {hud.killFeed.length > 0 && (
              <div className={`absolute top-2 ${wide ? 'right-[124px]' : 'right-2'} flex flex-col items-end gap-1 max-w-[168px] sm:max-w-[220px]`}>
                {hud.killFeed.slice(0, 3).map((item) => (
                  <div key={item.id} className="px-2 py-0.5 rounded-lg bg-slate-950/65 border border-white/15 text-[10px] font-bold text-white shadow leading-tight break-words text-right">
                    <span style={{color: item.killerColor}}>{item.killerName === 'Bạn' ? t.you : item.killerName}</span>
                    <span className="text-slate-300"> {item.isEvent ? '·' : t.ate} </span>
                    <span className="text-amber-200">{item.victimName === 'Bạn' ? t.you : item.victimName}</span>
                  </div>
                ))}
              </div>
            )}

            {hud.stormChaserArrow.visible && (
              <div
                className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center"
                style={{left: `${hud.stormChaserArrow.xPct}%`, top: `${hud.stormChaserArrow.yPct}%`}}>
                <div
                  className="w-8 h-8 rounded-full bg-amber-500/95 border-2 border-white shadow-lg flex items-center justify-center"
                  style={{transform: `rotate(${hud.stormChaserArrow.angleDeg}deg)`}}>
                  <span className="text-slate-950 font-black text-sm leading-none">&#9654;</span>
                </div>
                <span className="mt-0.5 px-1.5 py-0.5 rounded bg-slate-950/80 text-[9px] font-black text-amber-300 whitespace-nowrap">
                  {t.stormChaser} {hud.stormChaserArrow.distance}m
                </span>
              </div>
            )}

            {hud.stormBanner && (
              <div className="absolute top-16 left-1/2 -translate-x-1/2 px-4 py-1.5 rounded-2xl bg-amber-400 text-slate-950 font-black text-xs sm:text-base shadow-xl text-center max-w-[92vw] animate-pulse flex items-center gap-2">
                <img src={ASTRA_VEHICLE_URL} alt="" className="h-9 w-auto shrink-0" draggable={false} />
                <span>{t.stormAppeared}</span>
              </div>
            )}

            {hud.preyNear && !hud.minimap.chased && (
              <div className="absolute top-28 left-1/2 -translate-x-1/2 px-4 py-1.5 rounded-2xl bg-emerald-500 text-white font-black text-xs sm:text-base shadow-xl text-center max-w-[92vw] border-2 border-emerald-200">
                {t.preyBanner}
              </div>
            )}

            {hud.minimap.chased && (
              <div className="absolute top-28 left-1/2 -translate-x-1/2 px-4 py-1.5 rounded-2xl bg-rose-600 text-white font-black text-xs sm:text-base shadow-xl text-center max-w-[92vw] animate-pulse border-2 border-rose-200">
                {t.chasedBanner(hud.minimap.chaserName)}
              </div>
            )}

            {/* Radar at TOP (tap to expand full overview) */}
            <div className={`absolute ${wide ? 'top-2' : 'top-[118px]'} flex flex-col items-center gap-1 pointer-events-auto`} style={{right: rightPad ?? 8}}>
              <button
                type="button"
                aria-label={t.overviewAria}
                onClick={() => {
                  gameAudio.playCrispClick();
                  setOverviewOpen(true);
                }}
                className="rounded-full border-2 border-white/50 shadow-xl overflow-hidden bg-slate-950/70 active:scale-95 transition">
                <MinimapCanvas hud={hud} size={92} lang={lang} />
              </button>
              <span className="px-1.5 py-0.5 rounded bg-slate-950/75 text-[9px] font-black text-sky-200 whitespace-nowrap">
                {t.overview}
              </span>
            </div>

            {hud.stormMarkerHud.visible && (
              <div
                className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center pointer-events-none"
                style={{left: `${hud.stormMarkerHud.xPct}%`, top: `${hud.stormMarkerHud.yPct}%`}}>
                <div className="w-4 h-4 rotate-45 bg-amber-400 border-2 border-white shadow-lg animate-pulse" />
                <span className="mt-1 px-1.5 py-0.5 rounded bg-slate-950/80 text-[9px] font-black text-amber-300 whitespace-nowrap">
                  {t.stormChaser} {hud.stormMarkerHud.distance}m
                </span>
              </div>
            )}

            {levelBanner && (
              <div
                className="absolute top-14 left-1/2 -translate-x-1/2 px-4 py-1.5 rounded-full bg-slate-950/85 border-2 font-black text-base sm:text-lg shadow-xl animate-bounce whitespace-nowrap"
                style={{borderColor: levelBanner.color, color: levelBanner.color}}>
                {levelBanner.text}
              </div>
            )}

            {hud.respawning && (
              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 px-5 py-2.5 rounded-2xl bg-slate-950/85 border border-rose-400 text-center shadow-2xl">
                <div className="text-rose-400 font-black text-lg">{t.collapsed}</div>
                <div className="text-xs text-slate-200">{t.respawnNote}</div>
              </div>
            )}

            {showFinalCountdown && (
              <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 text-6xl sm:text-7xl font-black text-rose-400 drop-shadow-[0_6px_12px_rgba(0,0,0,0.85)] animate-pulse">
                {Math.ceil(hud.timeRemaining)}
              </div>
            )}

            {popups.map((p) => {
              const age = Math.min(1, (performance.now() - p.createdAt) / 1000);
              return (
                <div
                  key={p.id}
                  className="absolute -translate-x-1/2 -translate-y-1/2 font-black drop-shadow-[0_2px_4px_rgba(0,0,0,0.85)] whitespace-nowrap"
                  style={{
                    left: `${p.xPct}%`,
                    top: `${p.yPct - age * 8}%`,
                    color: p.color,
                    opacity: Math.max(0, 1 - age * 0.9),
                    fontSize: `${Math.round(14 * (p.scale ?? 1))}px`,
                  }}>
                  {p.text}
                </div>
              );
            })}
          </div>
        )}

        {/* ====== FULL OVERVIEW MAP (top-down, tap minimap to open) ====== */}
        {gameState.status === 'PLAYING' && overviewOpen && (
          <div className="absolute inset-0 z-30 bg-slate-950/85 backdrop-blur-sm flex flex-col items-center justify-center gap-2 p-3" style={{paddingBottom: bottomPad}}>
            <div className="text-white font-black text-lg drop-shadow">{t.overviewTitle(mapName(activeMap.id))}</div>
            <div className="rounded-full border-2 border-white/40 shadow-2xl overflow-hidden bg-slate-900">
              <MinimapCanvas hud={hud} size={Math.min(320, typeof window !== 'undefined' ? Math.floor(Math.min(window.innerWidth, window.innerHeight) * 0.78) : 300)} showNames lang={lang} />
            </div>
            <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] font-bold text-slate-100">
              <span><span className="inline-block w-2.5 h-2.5 rounded-full bg-yellow-400 border border-white align-middle mr-1" />{t.legendYou}</span>
              <span><span className="inline-block w-2.5 h-2.5 rounded-full bg-red-500 align-middle mr-1" />{t.legendBigger}</span>
              <span><span className="inline-block w-2.5 h-2.5 rounded-full bg-sky-400 align-middle mr-1" />{t.legendSmaller}</span>
              <span><span className="inline-block w-2.5 h-2.5 rotate-45 bg-orange-400 align-middle mr-1" />{t.stormChaser}</span>
            </div>
            <button
              type="button"
              onClick={() => {
                gameAudio.playCrispClick();
                setOverviewOpen(false);
              }}
              className="min-h-[48px] px-6 rounded-xl bg-amber-400 text-slate-950 font-black text-sm shadow-lg">
              {t.closeOverview}
            </button>
          </div>
        )}

        {/* ====== HOME SCREEN (Account Level, Streak, Today's Missions, Map & Skin controls) ====== */}
        {gameState.status === 'START' && !autoStartPending && !isShopOpen && !isMapSelectOpen && !isDailyOpen && !isHowToPlayOpen && (
          <div className="absolute inset-0 z-20 flex flex-col justify-between p-2.5 sm:p-4 [@media(max-height:450px)]:p-2 pointer-events-none overflow-hidden" style={{paddingBottom: bottomPad}}>
            {/* Top Bar: Player Account Level/Title + XP bar + Streak Flame / Daily Reward */}
            <div className="w-full max-w-2xl mx-auto flex flex-wrap items-start justify-between gap-2 pointer-events-auto">
              <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-2xl bg-slate-950/70 backdrop-blur-md border border-white/20 shadow-lg min-w-0 max-w-[230px]">
                <div className="w-9 h-9 rounded-full bg-gradient-to-br from-amber-400 to-orange-500 text-slate-950 font-black text-xs flex items-center justify-center shrink-0 border-2 border-yellow-100">
                  Lv.{accountInfo.level}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-[11px] font-black truncate" style={{color: accountInfo.titleColor}}>
                    {accountTitle(accountInfo)}
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden mt-0.5 border border-white/15">
                    <div
                      className="h-full bg-gradient-to-r from-sky-400 to-amber-300"
                      style={{width: `${Math.max(5, Math.round(accountInfo.progress * 100))}%`}}
                    />
                  </div>
                  <div className="text-[9px] text-slate-200 leading-tight mt-0.5">
                    {numFmt.format(accountInfo.xpInLevel)}/{numFmt.format(accountInfo.xpForNext)} XP
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  gameAudio.playCrispClick();
                  setIsDailyOpen(true);
                }}
                className={`relative min-h-[48px] px-3 rounded-2xl bg-slate-950/75 hover:bg-slate-900 backdrop-blur-md border-2 ${dailyClaimable ? 'border-amber-300' : 'border-white/20'} flex items-center gap-1.5 shadow-lg shrink-0`}>
                <Zap size={18} className={dailyClaimable ? 'text-amber-300 animate-pulse' : 'text-orange-400'} />
                <div className="text-left leading-tight">
                  <div className="text-[11px] font-black text-white">{t.streakDays(progression.streakCount)}</div>
                  <div className="text-[9px] text-amber-200 font-bold">
                    {dailyClaimable ? t.claimToday : t.rewards7}
                  </div>
                </div>
                {dailyClaimable && (
                  <span className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-rose-500 border border-white" />
                )}
              </button>

              <div className="flex items-center gap-1 px-1.5 py-1 rounded-2xl bg-slate-950/70 backdrop-blur-md border border-white/20 shadow-lg shrink-0" role="group" aria-label={t.language}>
                <Languages size={15} className="text-sky-300 shrink-0" />
                <button
                  type="button"
                  data-testid="lang-vi"
                  onClick={() => setLang('vi')}
                  className={`min-h-[40px] px-2.5 rounded-xl font-black text-[11px] ${lang === 'vi' ? 'bg-amber-400 text-slate-950' : 'bg-white/10 text-white'}`}>
                  {t.langVi}
                </button>
                <button
                  type="button"
                  data-testid="lang-en"
                  onClick={() => setLang('en')}
                  className={`min-h-[40px] px-2.5 rounded-xl font-black text-[11px] ${lang === 'en' ? 'bg-amber-400 text-slate-950' : 'bg-white/10 text-white'}`}>
                  {t.langEn}
                </button>
              </div>

              <button
                type="button"
                data-testid="landscape-toggle"
                aria-label={t.landscapeMode}
                aria-pressed={landscapePref}
                onClick={toggleLandscape}
                className={`min-h-[48px] px-3 rounded-2xl backdrop-blur-md border-2 flex items-center gap-1.5 shadow-lg shrink-0 font-black text-[11px] ${landscapePref ? 'bg-amber-400 text-slate-950 border-yellow-100' : 'bg-slate-950/75 text-white border-white/20'}`}>
                <RotateCw size={16} className="shrink-0" />
                <span>{t.landscapeMode}</span>
              </button>
            </div>

            {/* Center Title */}
            <div className={`flex flex-col items-center text-center pointer-events-none ${shortStage ? 'hidden' : ''}`}>
              <h1 className="text-3xl sm:text-4xl font-black text-white drop-shadow-[0_4px_12px_rgba(0,0,0,0.6)] leading-tight">
                {t.title}
              </h1>
              <div className="mt-1 px-2.5 py-0.5 rounded-full bg-slate-950/60 border border-white/25 text-[11px] font-bold text-amber-200">
                {t.mapAndSkin(mapName(activeMap.id), skinName(equippedSkin), equippedSkinLvlInfo.level)}
              </div>
            </div>

            {/* Bottom: missions, secondary actions, then the HUGE thumb-zone PLAY button */}
            <div className="w-full max-w-md mx-auto flex flex-col gap-1.5 pointer-events-auto">
              {/* Today's 3 Daily Missions summary card */}
              <div className={`rounded-xl bg-slate-950/70 backdrop-blur-md border border-white/20 p-2 shadow-lg ${shortStage ? 'hidden' : ''}`}>
                <div className="flex items-center justify-between text-[10px] font-black text-amber-300 mb-1">
                  <span className="flex items-center gap-1"><Activity size={12} /> {t.todayMissions}</span>
                  <span className="text-emerald-300">
                    {t.missionsDone(progression.missions.filter((m) => m.completed).length)}
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-1">
                  {progression.missions.map((m) => {
                    const pct = Math.min(100, Math.round((m.progress / m.target) * 100));
                    return (
                      <div key={m.id} className="flex items-center gap-2 text-[10px]">
                        <span className={`truncate flex-1 ${m.completed ? 'text-emerald-300 line-through font-bold' : 'text-slate-100 font-semibold'}`}>
                          {missionTitle(m)}
                        </span>
                        <div className="w-16 h-1.5 rounded-full bg-slate-800 overflow-hidden shrink-0">
                          <div className={`h-full ${m.completed ? 'bg-emerald-400' : 'bg-amber-400'}`} style={{width: `${pct}%`}} />
                        </div>
                        <span className="w-10 text-right shrink-0 font-bold text-amber-200">
                          {numFmt.format(m.progress)}/{numFmt.format(m.target)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-4 gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    gameAudio.playCrispClick();
                    setIsMapSelectOpen(true);
                  }}
                  className="min-h-[48px] px-2 rounded-xl bg-slate-900/85 hover:bg-slate-800 border border-white/25 text-white font-bold text-[11px] sm:text-xs flex items-center justify-center gap-1 shadow-lg leading-tight text-center">
                  <Trophy size={15} className="text-emerald-300 shrink-0" />
                  <span>{t.chooseMap}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    gameAudio.playCrispClick();
                    setPreviewSkin(equippedSkin);
                    setIsShopOpen(true);
                  }}
                  className="min-h-[48px] px-2 rounded-xl bg-slate-900/85 hover:bg-slate-800 border border-white/25 text-white font-bold text-[11px] sm:text-xs flex items-center justify-center gap-1 shadow-lg leading-tight text-center">
                  <Zap size={15} className="text-amber-300 shrink-0" />
                  <span>{t.skinShop}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    gameAudio.playCrispClick();
                    setHowToReturnTo('HOME');
                    setIsHowToPlayOpen(true);
                  }}
                  className="min-h-[48px] px-2 rounded-xl bg-slate-900/85 hover:bg-slate-800 border border-white/25 text-white font-bold text-[11px] sm:text-xs flex items-center justify-center gap-1 shadow-lg leading-tight text-center">
                  <Info size={15} className="text-sky-300 shrink-0" />
                  <span>{t.howTo}</span>
                </button>
                <button
                  type="button"
                  data-testid="voice-toggle"
                  aria-label={`${t.voiceGuide}: ${voiceMuted ? t.off : t.on}`}
                  onClick={toggleVoice}
                  className="min-h-[48px] px-1 rounded-xl bg-slate-900/85 hover:bg-slate-800 border border-white/25 text-white font-bold text-[11px] sm:text-xs flex items-center justify-center gap-1 shadow-lg leading-tight text-center">
                  {voiceMuted ? <VolumeX size={15} className="text-rose-400 shrink-0" /> : <Volume2 size={15} className="text-amber-300 shrink-0" />}
                  <span>{t.voiceGuide}</span>
                </button>
              </div>

              {/* HUGE PLAY button in the bottom thumb zone (competitor .io pattern) */}
              <button
                type="button"
                autoFocus
                data-testid="start-button"
                onClick={initGame}
                className="play-pulse w-full min-h-[76px] px-5 py-3 rounded-3xl bg-gradient-to-r from-amber-400 via-orange-400 to-amber-500 hover:brightness-110 active:scale-[0.98] text-slate-950 font-black text-2xl shadow-xl border-[3px] border-yellow-100 flex items-center justify-center gap-2.5 transition">
                <Play size={30} strokeWidth={2.6} />
                {t.playNow}
              </button>
            </div>
          </div>
        )}

        {/* ====== MAP SELECT SCREEN (generated artwork cards, all 5 maps FREE) ====== */}
        {gameState.status === 'START' && isMapSelectOpen && (
          <div
            className="absolute inset-0 z-20 flex flex-col p-2.5 sm:p-4 pointer-events-none"
            style={{paddingBottom: bottomPad}}>
            <div className="relative flex items-center justify-center pointer-events-auto shrink-0 min-h-[56px]">
              <button
                type="button"
                aria-label={t.back}
                onClick={() => {
                  gameAudio.playCrispClick();
                  setIsMapSelectOpen(false);
                }}
                className="absolute left-0 top-1/2 -translate-y-1/2 w-12 h-12 rounded-full bg-sky-500 hover:bg-sky-400 border-2 border-white/70 text-white flex items-center justify-center shadow-lg">
                <ChevronLeft size={26} />
              </button>
              <div className="flex flex-col items-center">
                <h2 className="px-5 py-1 rounded-full bg-blue-800/90 border-2 border-sky-300/70 text-xl sm:text-2xl font-black text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.7)] leading-tight">
                  {t.chooseMap}
                </h2>
                <span className="mt-1 px-3 py-0.5 rounded-full bg-amber-400 text-amber-950 text-[11px] font-black shadow">
                  {t.worlds5}
                </span>
              </div>
            </div>

            <div className="w-full max-w-3xl mx-auto mt-2 pointer-events-auto overflow-y-auto overflow-x-hidden touch-auto min-h-0 flex-1 pr-0.5">
              <div className={`grid ${wide ? 'grid-cols-5' : 'grid-cols-2'} gap-2.5 pb-1`}>
                {MAPS.map((map, idx) => {
                  const isSelected = selectedMap === map.id;
                  const best = progression.bestScores[map.id] ?? 0;
                  const ribbon = MAP_RIBBON[map.id];
                  const RibbonIcon = ribbon.Icon;
                  const spanLast =
                    idx === MAPS.length - 1
                      ? (wide ? 'col-span-1' : 'col-span-2')
                      : '';
                  return (
                    <div
                      key={map.id}
                      onClick={() => selectMap(map.id)}
                      className={`${spanLast} relative min-w-0 rounded-3xl p-1.5 flex flex-col bg-white/95 cursor-pointer transition shadow-xl ${
                        isSelected
                          ? 'border-4 border-yellow-300 shadow-[0_0_22px_rgba(253,224,71,0.85)]'
                          : 'border-4 border-white/80'
                      }`}>
                      {isSelected && (
                        <div className="absolute -top-2 -right-2 z-10 w-9 h-9 rounded-full bg-emerald-500 border-[3px] border-white shadow-lg flex items-center justify-center">
                          <Check size={20} className="text-white" strokeWidth={3.5} />
                        </div>
                      )}
                      <div className="relative overflow-hidden rounded-2xl">
                        <img
                          src={MAP_ART[map.id]}
                          alt={mapName(map.id)}
                          className="w-full aspect-[16/10] object-cover block"
                          draggable={false}
                        />
                        {best > 0 && (
                          <div className="absolute right-1.5 top-1.5 px-1.5 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[9px] font-black shadow whitespace-nowrap">
                            {t.bestScore(numFmt.format(best))}
                          </div>
                        )}
                      </div>
                      <div
                        className="mx-auto -mt-3.5 relative z-[1] px-3 py-1 rounded-full text-white font-black text-xs sm:text-sm flex items-center gap-1.5 shadow-md whitespace-nowrap"
                        style={{background: ribbon.bg}}>
                        <RibbonIcon size={15} className="shrink-0" />
                        {mapName(map.id)}
                      </div>
                      <div className="text-[10px] sm:text-[11px] text-slate-700 font-semibold leading-tight text-center px-1 pt-1.5 min-h-[26px]">
                        {MAP_TAGLINE[lang][map.id]}
                      </div>
                      <button
                        type="button"
                        data-testid={`map-choose-${map.id}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          selectMap(map.id);
                        }}
                        className={`w-full min-h-[48px] mt-1 px-2 rounded-2xl font-black text-sm transition flex items-center justify-center gap-1.5 ${
                          isSelected
                            ? 'bg-emerald-500 text-white border-2 border-emerald-300'
                            : 'bg-gradient-to-b from-amber-300 to-amber-500 text-amber-950 border-2 border-amber-200'
                        }`}>
                        {isSelected && <Check size={17} strokeWidth={3} />}
                        {isSelected ? t.selected : t.choose}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              data-testid="map-play-button"
              onClick={initGame}
              className="play-pulse w-full max-w-3xl mx-auto mt-2 shrink-0 min-h-[64px] rounded-3xl bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 font-black text-lg flex items-center justify-center gap-2 shadow-xl border-[3px] border-yellow-100 pointer-events-auto">
              <Play size={24} strokeWidth={2.6} />
              {t.playMap(mapName(activeMap.id))}
            </button>
          </div>
        )}

        {/* ====== SKIN SHOP (Lv1–Lv5 XP bars + cosmetic perk preview, ALL free, NO horizontal scroll!) ====== */}
        {gameState.status === 'START' && isShopOpen && (
          <div className="absolute inset-0 z-20 flex flex-col justify-between p-2.5 sm:p-4 pointer-events-none" style={{paddingBottom: bottomPad}}>
            <div className="flex items-center justify-between gap-2 pointer-events-auto shrink-0">
              <div className="min-w-0">
                <h2 className="text-xl sm:text-2xl font-black text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.7)] leading-tight">
                  {t.skinShop}
                </h2>
                <div className="text-[11px] font-bold text-amber-200 drop-shadow">
                  {t.viewing(skinName(previewSkin), previewSkinLvlInfo.level, perkLabel(previewSkinLvlInfo.level))}
                </div>
                <div className="text-[11px] font-black text-sky-200 drop-shadow" data-testid="player-level-now">
                  {t.playerLevelNow(accountInfo.level)}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  gameAudio.playCrispClick();
                  setIsShopOpen(false);
                }}
                className="min-h-[48px] px-4 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-white/25 text-white font-bold text-sm flex items-center gap-1.5 shadow-lg shrink-0">
                <Home size={16} />
                {t.back}
              </button>
            </div>

            <div className="w-full max-w-3xl mx-auto pointer-events-auto bg-slate-950/65 backdrop-blur-md border border-white/20 rounded-2xl p-2 sm:p-2.5 shadow-2xl max-h-[64dvh] overflow-y-auto overflow-x-hidden touch-auto">
              <div className={`grid ${wide ? 'grid-cols-3' : 'grid-cols-2'} md:grid-cols-5 gap-2`}>
                {SKINS.map((skin, idx) => {
                  const isEquipped = equippedSkin === skin.id;
                  const isPreviewed = previewSkin === skin.id;
                  const xp = progression.skinProgress[skin.id]?.xp ?? 0;
                  const info = getSkinLevelInfo(xp, accountInfo.level);
                  const spanLast =
                    idx === SKINS.length - 1
                      ? (wide ? 'col-span-1' : 'col-span-2')
                      : '';
                  return (
                    <div
                      key={skin.id}
                      data-testid={`skin-card-${skin.id}`}
                      onClick={() => {
                        setPreviewSkin(skin.id);
                        gameAudio.playCrispClick();
                      }}
                      className={`${spanLast} min-w-0 rounded-xl p-2 flex flex-col gap-1.5 border-2 transition cursor-pointer shadow-lg ${isPreviewed ? 'bg-slate-900/95 border-amber-300' : 'bg-slate-900/80 border-white/20'}`}>
                      <div className="flex items-center gap-2 w-full">
                        <div
                          className="w-9 h-9 shrink-0 rounded-full border-2 border-white/80 shadow-inner"
                          style={{background: skin.swatchGradient}}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-black text-white leading-tight break-words">{skinName(skin.id)}</div>
                          <div className="text-[10px] font-black text-amber-300">Lv.{info.level}/5</div>
                        </div>
                      </div>
                      {/* Tier pips Lv1–Lv5: unlocked / XP-ready but level-gated / locked */}
                      <div className="flex gap-1 w-full" role="list" aria-label={`${skinName(skin.id)} Lv.${info.level}/5`}>
                        {SKIN_LEVEL_TABLE.map((spec) => {
                          const unlocked = spec.level <= info.level;
                          const xpReady =
                            spec.level === info.level + 1 && info.gatedByPlayerLevel;
                          return (
                            <div
                              key={spec.level}
                              data-testid={`skin-tier-${skin.id}-${spec.level}`}
                              data-state={unlocked ? 'unlocked' : xpReady ? 'gated' : 'locked'}
                              title={unlocked ? t.tierUnlocked : t.needPlayerLevel(spec.playerLevelRequired)}
                              className={`flex-1 h-6 rounded-md flex items-center justify-center gap-0.5 text-[9px] font-black border ${
                                unlocked
                                  ? 'text-slate-950 border-white/60'
                                  : xpReady
                                    ? 'bg-amber-400/25 text-amber-300 border-amber-300/80 animate-pulse'
                                    : 'bg-slate-800/90 text-slate-500 border-white/10 opacity-70'
                              }`}
                              style={unlocked ? {backgroundColor: skin.popupColor} : undefined}>
                              {!unlocked && <Lock size={9} strokeWidth={3} />}
                              Lv{spec.level}
                            </div>
                          );
                        })}
                      </div>
                      {/* XP progress bar + next-tier requirement */}
                      <div className="w-full">
                        <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden border border-white/15">
                          <div
                            className="h-full transition-all duration-200"
                            style={{
                              width: `${Math.max(4, Math.round(info.progress * 100))}%`,
                              backgroundColor: info.gatedByPlayerLevel ? '#fbbf24' : skin.popupColor,
                            }}
                          />
                        </div>
                        {info.nextTier === null ? (
                          <div className="text-[9px] text-slate-200 mt-0.5 leading-tight truncate">{t.maxCrown}</div>
                        ) : info.gatedByPlayerLevel ? (
                          <div className="text-[9px] text-amber-300 font-black mt-0.5 leading-tight flex items-center gap-1">
                            <Lock size={9} strokeWidth={3} className="shrink-0" />
                            <span>{t.xpReadyNeedLevel(info.nextTier, info.nextTierPlayerLevel ?? 1)}</span>
                          </div>
                        ) : (
                          <div className="text-[9px] text-slate-200 mt-0.5 leading-tight">
                            {`${numFmt.format(xp)}/${numFmt.format(info.nextXp ?? 0)} XP · ${perkShort(info.nextTier)} · ${t.needPlayerLevel(info.nextTierPlayerLevel ?? 1)}`}
                          </div>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          equipSkin(skin.id);
                        }}
                        className={`w-full min-h-[48px] px-2 rounded-xl font-black text-xs transition leading-tight ${isEquipped ? 'bg-emerald-500 text-slate-950 border border-emerald-200' : 'bg-amber-400 hover:bg-amber-300 text-slate-950 border border-yellow-100'}`}>
                        {isEquipped ? t.equipped : t.equip}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* ====== END SCREEN (XP breakdown per skin, missions, Top-3 podium, Chơi lại / Đổi bản đồ) ====== */}
        {(gameState.status === 'VICTORY' || gameState.status === 'GAME_OVER') && endSummary && (
          <div className="absolute inset-0 z-30 flex flex-col justify-between p-2.5 sm:p-4 pointer-events-none" style={{paddingBottom: bottomPad}}>
            <div className="flex flex-col items-center text-center">
              <div className="px-4 py-1 rounded-full bg-amber-400 text-slate-950 font-black text-sm shadow-lg">
                {t.rankOf(endSummary.rank, endSummary.totalPlayers, mapName(endSummary.mapId))}
              </div>
              <h2 className="mt-1 text-2xl sm:text-3xl font-black text-white drop-shadow-[0_3px_10px_rgba(0,0,0,0.7)]">
                {t.matchEnd}
              </h2>
            </div>

            <div className="w-full max-w-md mx-auto bg-slate-950/88 backdrop-blur-md border border-white/20 rounded-2xl p-3 flex flex-col gap-2 shadow-2xl max-h-[68dvh] overflow-y-auto pointer-events-auto">
              {/* Stats Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 text-[11px]">
                <div className="rounded-lg bg-white/10 px-2 py-1 flex justify-between">
                  <span className="text-slate-300">{t.score}</span>
                  <span className="font-black text-amber-300">{numFmt.format(endSummary.score)}</span>
                </div>
                <div className="rounded-lg bg-white/10 px-2 py-1 flex justify-between">
                  <span className="text-slate-300">{t.swallowedCount}</span>
                  <span className="font-black text-sky-300">{numFmt.format(endSummary.objectsSwallowed)}</span>
                </div>
                <div className="rounded-lg bg-white/10 px-2 py-1 flex justify-between">
                  <span className="text-slate-300">{t.bots}</span>
                  <span className="font-black text-rose-300">{numFmt.format(endSummary.botsEaten)}</span>
                </div>
                <div className="rounded-lg bg-white/10 px-2 py-1 flex justify-between">
                  <span className="text-slate-300">{t.stormVehicles}</span>
                  <span className="font-black text-yellow-300">{numFmt.format(endSummary.vehiclesSwallowed)}</span>
                </div>
                <div className="rounded-lg bg-white/10 px-2 py-1 flex justify-between">
                  <span className="text-slate-300">{t.highestEf}</span>
                  <span className="font-black text-purple-300">EF{endSummary.highestEf}</span>
                </div>
                <div className="rounded-lg bg-white/10 px-2 py-1 flex justify-between">
                  <span className="text-slate-300">{t.combo}</span>
                  <span className="font-black text-orange-300">x{numFmt.format(endSummary.bestCombo)}</span>
                </div>
              </div>

              {/* XP Breakdown */}
              {endSummary.xpBreakdown && (
                <div className="rounded-xl bg-slate-900/90 border border-amber-400/35 p-2 text-[11px] flex flex-col gap-1">
                  <div className="flex items-center justify-between font-black text-amber-300">
                    <span>+{numFmt.format(endSummary.xpBreakdown.totalSkinXp)} XP {skinName(endSummary.skinId)}</span>
                    <span>+{numFmt.format(endSummary.xpBreakdown.totalAccountXp)} {t.accountXpShort}</span>
                  </div>
                  <div className="text-[10px] text-slate-200 flex flex-wrap gap-x-2 gap-y-0.5">
                    <span>{t.matchXp} +{endSummary.xpBreakdown.baseXp}</span>
                    <span>{t.rankXp} +{endSummary.xpBreakdown.winBonus}</span>
                    {endSummary.xpBreakdown.ef5Bonus > 0 && <span className="text-purple-300">EF +{endSummary.xpBreakdown.ef5Bonus}</span>}
                    {endSummary.xpBreakdown.vehicleBonus > 0 && <span className="text-yellow-300">{t.stormVehicles} +{endSummary.xpBreakdown.vehicleBonus}</span>}
                    {endSummary.xpBreakdown.missionBonus > 0 && <span className="text-emerald-300">{t.missionXp} +{endSummary.xpBreakdown.missionBonus}</span>}
                  </div>
                  {endSummary.xpBreakdown.newSkinLevel > endSummary.xpBreakdown.oldSkinLevel && (
                    <div className="text-[11px] font-black text-emerald-300">
                      {t.skinLevelUp(endSummary.xpBreakdown.newSkinLevel)}
                    </div>
                  )}
                  {endSummary.xpBreakdown.skinGatedTier && (
                    <div className="text-[11px] font-black text-amber-300 flex items-center gap-1">
                      <Lock size={12} strokeWidth={3} className="shrink-0" />
                      <span>
                        {t.xpReadyNeedLevel(
                          endSummary.xpBreakdown.skinGatedTier.tier,
                          endSummary.xpBreakdown.skinGatedTier.playerLevelRequired,
                        )}
                      </span>
                    </div>
                  )}
                  {endSummary.xpBreakdown.isNewBest && (
                    <div className="text-[11px] font-black text-amber-300">
                      {t.newRecord(mapName(endSummary.mapId))}
                    </div>
                  )}
                </div>
              )}

              {/* Daily Mission Progress */}
              <div className="rounded-xl bg-white/5 border border-white/10 p-2 flex flex-col gap-1">
                <div className="text-[10px] font-black text-sky-300">{t.missionProgress}</div>
                {progression.missions.map((m) => (
                  <div key={m.id} className="flex items-center justify-between text-[10px] gap-2">
                    <span className={m.completed ? 'text-emerald-300 font-bold' : 'text-slate-200'}>{missionTitle(m)}</span>
                    <span className="font-bold text-amber-200 shrink-0">{numFmt.format(m.progress)}/{numFmt.format(m.target)}</span>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  autoFocus
                  onClick={resetGame}
                  className="min-h-[48px] px-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs sm:text-sm flex items-center justify-center gap-1 shadow">
                  <RotateCw size={16} className="shrink-0" />
                  <span>{t.playAgain}</span>
                </button>
                <button
                  type="button"
                  onClick={openChangeMap}
                  className="min-h-[48px] px-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-black text-xs sm:text-sm flex items-center justify-center gap-1 shadow">
                  <Trophy size={16} className="shrink-0" />
                  <span>{t.changeMap}</span>
                </button>
                <button
                  type="button"
                  onClick={quitToHome}
                  className="min-h-[48px] px-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/25 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-1 shadow">
                  <Home size={16} className="shrink-0" />
                  <span>{t.home}</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ====== TOUCH CONTROLS: fixed round joystick (bottom-left) + BOOST (bottom-right) ====== */}
      {gameState.status === 'PLAYING' && !isPausedOverlay && (
        <div
          className="absolute inset-x-0 bottom-0 z-30 pointer-events-none flex items-end justify-between px-3"
          style={{paddingBottom: bottomPad, paddingRight: rightPad}}>
          <FixedJoystick
            touch={touchRef}
            label={t.joystickLabel}
            diameter={wide ? 104 : 120}
          />

          {showJoystickHint && (
            <div
              data-testid="joystick-hint"
              className="absolute left-1/2 -translate-x-1/2 bottom-full mb-3 px-4 py-2 rounded-full bg-slate-950/80 border border-sky-300/70 text-white text-sm font-black shadow-xl pointer-events-none whitespace-nowrap animate-pulse">
              {t.joystickHint}
            </div>
          )}

          <div className="flex flex-col items-center gap-1.5 pointer-events-auto">
            <div className="w-24 h-2.5 rounded-full bg-slate-950/60 border border-white/40 overflow-hidden" aria-hidden="true">
              <div
                className={`h-full transition-[width] duration-100 ${hud.boosting ? 'bg-orange-400' : 'bg-emerald-400'}`}
                style={{width: `${Math.round(hud.boostStamina * 100)}%`}}
              />
            </div>
            <button
              type="button"
              data-testid="boost-button"
              aria-label={t.boost}
              className={`${wide ? 'w-16 h-16' : 'w-[76px] h-[76px]'} rounded-full border-[3px] font-black text-[11px] flex flex-col items-center justify-center gap-0.5 shadow-xl touch-none select-none ${
                hud.boosting
                  ? 'bg-orange-500 border-yellow-200 text-white scale-105'
                  : 'bg-amber-400/90 border-white/70 text-amber-950 active:bg-orange-400'
              }`}
              onPointerDown={(e) => { e.preventDefault(); sharedInputRef.current.boost = true; }}
              onPointerUp={() => { sharedInputRef.current.boost = false; }}
              onPointerLeave={() => { sharedInputRef.current.boost = false; }}
              onPointerCancel={() => { sharedInputRef.current.boost = false; }}
              onContextMenu={(e) => e.preventDefault()}>
              <Zap size={24} strokeWidth={2.5} />
              {t.boost}
            </button>
          </div>
        </div>
      )}
      {showTouchControls && gameState.status === 'PLAYING' && !isPausedOverlay && (
        <div className="absolute inset-0 z-20 pointer-events-none">
          <FloatingStick
            touch={touchRef}
            radius={getConfig('stickRadiusPx')}
            axis="xy"
            className="left-[31%] w-[38%] max-w-[220px] h-[38%] max-h-[180px] min-h-[110px]"
            style={{bottom: rotated ? 'calc(116px + env(safe-area-inset-left, 0px))' : 'calc(104px + env(safe-area-inset-bottom, 0px))'}}
          />
        </div>
      )}

      {/* ====== DAILY 7-DAY LOGIN REWARD CALENDAR MODAL ====== */}
      {isDailyOpen && (
        <MenuOverlay tone="neutral" zIndex={85} backdropClassName="bg-slate-950/85 backdrop-blur-sm">
          <div className="w-full max-w-md max-h-[calc(var(--app-h,100dvh)-24px)] overflow-y-auto flex flex-col bg-slate-900 border-2 border-amber-400/70 rounded-2xl p-4 gap-3 shadow-2xl">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-xl font-black text-amber-300">{t.dailyTitle}</h2>
                <div className="text-xs text-slate-300">
                  {t.dailyStreak(progression.streakCount)} {t.dailyStreakNote}
                </div>
              </div>
              <Zap size={24} className="text-amber-300 shrink-0" />
            </div>

            {dailyNotice && (
              <div className="px-3 py-2 rounded-xl bg-emerald-500/20 border border-emerald-400 text-emerald-200 text-xs font-bold text-center">
                {dailyNotice}
              </div>
            )}

            <div className="grid grid-cols-4 gap-1.5">
              {DAILY_REWARDS.map((r) => {
                const isTodaySlot = r.day === nextDailyDay;
                const claimedAlready =
                  !dailyClaimable && r.day <= ((Math.max(1, progression.streakCount) - 1) % 7) + 1;
                return (
                  <div
                    key={r.day}
                    className={`rounded-xl p-2 flex flex-col items-center text-center border-2 ${r.isBig ? 'col-span-2 bg-gradient-to-br from-amber-500/35 to-orange-600/35' : 'bg-slate-800/90'} ${
                      isTodaySlot && dailyClaimable
                        ? 'border-amber-300'
                        : claimedAlready
                          ? 'border-emerald-400/70 opacity-75'
                          : 'border-white/15'
                    }`}>
                    <div className="text-[10px] font-black text-amber-200">{t.dayN(r.day)}</div>
                    <div className="text-xs font-black text-white mt-0.5 leading-tight">{r.isBig ? t.bigReward(r.skinXp) : t.skinXpLabel(r.skinXp)}</div>
                    <div className="text-[9px] text-sky-200 mt-0.5">+{r.accountXp} {t.accountXpShort}</div>
                    {claimedAlready && <div className="text-[9px] font-black text-emerald-300 mt-0.5">{t.claimed}</div>}
                  </div>
                );
              })}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={!dailyClaimable}
                onClick={handleClaimDaily}
                className={`min-h-[48px] rounded-xl font-black text-sm ${dailyClaimable ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 shadow' : 'bg-slate-700 text-slate-400 cursor-not-allowed'}`}>
                {dailyClaimable ? t.claimReward : t.claimedToday}
              </button>
              <button
                type="button"
                onClick={() => {
                  gameAudio.playCrispClick();
                  setIsDailyOpen(false);
                }}
                className="min-h-[48px] rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-white font-bold text-sm">
                {t.close}
              </button>
            </div>
          </div>
        </MenuOverlay>
      )}

      {/* ====== PAUSE MENU OVERLAY ====== */}
      {isGameMenuOpen && !isHowToPlayOpen && (
        <MenuOverlay tone="neutral" zIndex={80} backdropClassName="bg-slate-950/80 backdrop-blur-sm">
          <div className="w-full max-w-md max-h-[calc(var(--app-h,100dvh)-24px)] overflow-y-auto flex flex-col items-center bg-slate-900 border-2 border-slate-500 rounded-2xl p-4 sm:p-5 [@media(max-height:450px)]:p-3 gap-2.5 [@media(max-height:450px)]:gap-1.5 shadow-2xl">
            <h2 className="text-2xl sm:text-3xl [@media(max-height:450px)]:text-xl font-black text-amber-300 leading-tight">
              {t.pause}
            </h2>

            <button
              type="button"
              autoFocus
              onClick={() => {
                gameAudio.playCrispClick();
                setIsGameMenuOpen(false);
              }}
              className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-base flex items-center justify-center gap-2 shadow">
              <Play size={20} className="shrink-0" />
              <span>{t.resume}</span>
            </button>

            <button
              type="button"
              data-testid="exit-match"
              onClick={() => {
                gameAudio.playCrispClick();
                setExitConfirmOpen(true);
              }}
              className="w-full min-h-[52px] px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 active:bg-rose-700 border border-rose-200/60 text-white font-black text-base flex items-center justify-center gap-2 shadow">
              <span aria-hidden="true">✕</span>
              <span>{t.exitMatch}</span>
            </button>

            <div className="w-full grid grid-cols-2 gap-2 [@media(max-height:450px)]:gap-1.5">
              <button type="button" onClick={resetGame} className="min-h-[48px] px-2.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 text-center leading-tight">
                <RotateCw size={16} className="shrink-0" /><span>{t.playAgain}</span>
              </button>
              <button type="button" onClick={openChangeMap} className="min-h-[48px] px-2.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 text-center leading-tight">
                <Trophy size={16} className="shrink-0 text-emerald-300" /><span>{t.changeMap}</span>
              </button>
              <button type="button" onClick={toggleSfx} className="min-h-[48px] px-2.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 text-center leading-tight">
                {sfxMuted ? <VolumeX size={16} className="text-rose-400 shrink-0" /> : <Volume2 size={16} className="text-emerald-400 shrink-0" />}
                <span>{t.sfx}: {sfxMuted ? t.off : t.on}</span>
              </button>
              <button type="button" onClick={toggleMusic} className="min-h-[48px] px-2.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 text-center leading-tight">
                {musicMuted ? <VolumeX size={16} className="text-rose-400 shrink-0" /> : <Volume2 size={16} className="text-sky-400 shrink-0" />}
                <span>{t.music}: {musicMuted ? t.off : t.on}</span>
              </button>
              <button type="button" onClick={toggleVoice} className="min-h-[48px] px-2.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 text-center leading-tight">
                {voiceMuted ? <VolumeX size={16} className="text-rose-400 shrink-0" /> : <Volume2 size={16} className="text-amber-300 shrink-0" />}
                <span>{t.voiceGuide}: {voiceMuted ? t.off : t.on}</span>
              </button>
              <button type="button" data-testid="landscape-toggle" aria-pressed={landscapePref} onClick={toggleLandscape} className={`min-h-[48px] px-2.5 py-2 rounded-xl border font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 text-center leading-tight ${landscapePref ? 'bg-amber-400 text-slate-950 border-yellow-100' : 'bg-slate-800 hover:bg-slate-700 border-slate-600 text-white'}`}>
                <RotateCw size={16} className="shrink-0" />
                <span>{t.landscapeMode}: {landscapePref ? t.on : t.off}</span>
              </button>
              <button type="button" onClick={() => { gameAudio.playCrispClick(); setAssistOn((v) => !v); }} className="min-h-[48px] px-2.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 text-center leading-tight">
                <Settings size={16} className={`shrink-0 ${assistOn ? 'text-amber-300' : 'text-slate-400'}`} />
                <span>{t.assist}: {assistOn ? t.on : t.off}</span>
              </button>
              <button type="button" onClick={quitToHome} className="min-h-[48px] px-2.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 text-center leading-tight">
                <Home size={16} className="shrink-0" /><span>{t.home}</span>
              </button>
              <div className="min-h-[48px] px-2 py-1.5 rounded-xl bg-slate-800 border border-slate-600 flex items-center justify-center gap-1.5" role="group" aria-label={t.language}>
                <Languages size={16} className="text-sky-300 shrink-0" />
                <button type="button" data-testid="lang-vi" onClick={() => setLang('vi')} className={`min-h-[40px] px-2 rounded-lg font-black text-[11px] ${lang === 'vi' ? 'bg-amber-400 text-slate-950' : 'bg-white/10 text-white'}`}>{t.langVi}</button>
                <button type="button" data-testid="lang-en" onClick={() => setLang('en')} className={`min-h-[40px] px-2 rounded-lg font-black text-[11px] ${lang === 'en' ? 'bg-amber-400 text-slate-950' : 'bg-white/10 text-white'}`}>{t.langEn}</button>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                gameAudio.playCrispClick();
                setShowLeaderboard((v) => !v);
              }}
              className="w-full min-h-[48px] px-3 py-2 rounded-xl bg-slate-800/80 border border-slate-600 text-slate-100 font-semibold text-xs sm:text-sm">
              {t.leaderboardToggle}: {showLeaderboard ? t.show : t.hide}
            </button>
          </div>
        </MenuOverlay>
      )}

      {/* ====== EXIT MATCH CONFIRM ====== */}
      {exitConfirmOpen && (
        <MenuOverlay tone="neutral" zIndex={96} backdropClassName="bg-slate-950/85 backdrop-blur-sm">
          <div
            role="alertdialog"
            aria-label={t.exitMatchTitle}
            data-testid="exit-confirm"
            className="w-full max-w-sm flex flex-col items-center bg-slate-900 border-2 border-rose-400/70 rounded-2xl p-5 gap-3 shadow-2xl text-center">
            <h2 className="text-2xl font-black text-rose-300">{t.exitMatchTitle}</h2>
            <p className="text-sm text-slate-100 font-semibold">{t.exitMatchText}</p>
            <div className="w-full grid grid-cols-2 gap-2">
              <button
                type="button"
                data-testid="exit-confirm-yes"
                onClick={doExitMatch}
                className="min-h-[52px] px-3 rounded-xl bg-rose-600 hover:bg-rose-500 active:bg-rose-700 border border-rose-200/60 text-white font-black text-sm shadow">
                {t.exitMatchYes}
              </button>
              <button
                type="button"
                data-testid="exit-confirm-no"
                autoFocus
                onClick={() => {
                  gameAudio.playCrispClick();
                  setExitConfirmOpen(false);
                }}
                className="min-h-[52px] px-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-sm shadow">
                {t.exitMatchNo}
              </button>
            </div>
          </div>
        </MenuOverlay>
      )}

      {/* ====== HOW TO PLAY OVERLAY ====== */}
      {isHowToPlayOpen && (
        <MenuOverlay tone="neutral" zIndex={90} backdropClassName="bg-slate-950/90">
          <div className="w-full max-w-md max-h-[calc(var(--app-h,100dvh)-24px)] overflow-y-auto flex flex-col items-center bg-slate-900 border-2 border-sky-400/60 rounded-2xl p-5 [@media(max-height:450px)]:p-3 gap-3 shadow-2xl">
            <h2 className="text-2xl font-black text-sky-300">{t.howToTitle}</h2>
            <div className="w-full flex flex-col gap-2.5 text-sm text-slate-100">
              <div className="flex items-center gap-3 p-2.5 rounded-xl bg-slate-800/90 border border-white/10">
                <Gamepad size={22} className="text-amber-300 shrink-0" />
                <span>{t.howTo1}</span>
              </div>
              <div className="flex items-center gap-3 p-2.5 rounded-xl bg-slate-800/90 border border-white/10">
                <Zap size={22} className="text-emerald-300 shrink-0" />
                <span>{t.howTo2}</span>
              </div>
              <div className="flex items-center gap-3 p-2.5 rounded-xl bg-slate-800/90 border border-white/10">
                <Trophy size={22} className="text-orange-300 shrink-0" />
                <span>{t.howTo3}</span>
              </div>
              <div className="flex items-center gap-3 p-2.5 rounded-xl bg-slate-800/90 border border-white/10">
                <Info size={22} className="text-sky-300 shrink-0" />
                <span>{t.howTo4}</span>
              </div>
            </div>
            <button
              type="button"
              autoFocus
              onClick={() => {
                gameAudio.playCrispClick();
                setIsHowToPlayOpen(false);
                if (howToReturnTo === 'PAUSE') setIsGameMenuOpen(true);
              }}
              className="w-full min-h-[48px] rounded-xl bg-sky-400 hover:bg-sky-300 text-slate-950 font-black text-base shadow">
              {t.close}
            </button>
          </div>
        </MenuOverlay>
      )}

      {/* ====== SKIN TIER UNLOCK TOAST ====== */}
      {skinToast && !isShopOpen && (gameState.status === 'START' || gameState.status === 'VICTORY') && (
        <div
          data-testid="skin-toast"
          className="toast-in absolute left-1/2 z-[95] w-[calc(100%-24px)] max-w-md rounded-2xl bg-gradient-to-r from-amber-400 to-orange-500 border-2 border-yellow-100 shadow-2xl p-3 flex items-center gap-2.5"
          style={{bottom: `calc(${rotated ? 'env(safe-area-inset-right, 0px)' : 'env(safe-area-inset-bottom, 0px)'} + 118px)`}}>
          <div
            className="w-11 h-11 shrink-0 rounded-full border-2 border-white shadow"
            style={{background: SKIN_BY_ID[skinToast.skinId].swatchGradient}}
          />
          <div className="min-w-0 flex-1">
            <div className="text-slate-950 font-black text-sm leading-tight">
              {t.skinCanUpgrade(skinName(skinToast.skinId), skinToast.tier)}
            </div>
            <div className="text-amber-950/90 text-[11px] font-bold leading-tight">
              {perkLabel(skinToast.tier)}
            </div>
          </div>
          <button
            type="button"
            data-testid="skin-toast-view"
            onClick={() => {
              gameAudio.playCrispClick();
              setPreviewSkin(skinToast.skinId);
              setSkinToast(null);
              if (gameState.status === 'VICTORY') {
                setEndSummary(null);
                setGameState((prev) => ({...prev, status: 'START'}));
              }
              setIsShopOpen(true);
            }}
            className="shrink-0 min-h-[48px] px-3 rounded-xl bg-slate-950 text-amber-300 font-black text-xs shadow">
            {t.viewSkin}
          </button>
          <button
            type="button"
            aria-label={t.close}
            onClick={() => setSkinToast(null)}
            className="shrink-0 w-10 h-10 rounded-full bg-slate-950/15 text-slate-950 font-black text-sm">
            ✕
          </button>
        </div>
      )}
    </div>
    </div>
    </div>
  );
}
