import {MusicTrack} from './utils/helper';

// ============================================================================
// CONFIG — Toàn bộ thông số cân chỉnh game Đấu Trường Lốc Xoáy
// ============================================================================

export const THEME = {
  fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
  accentPrimary: '#f59e0b',
  accentCyan: '#38bdf8',
  accentEmerald: '#10b981',
  accentDanger: '#f43f5e',
  surfaceDark: 'rgba(15, 23, 42, 0.88)',
  surfaceLight: 'rgba(255, 255, 255, 0.12)',
  borderRadius: '18px',
};

export const CONFIG = {
  // --- Game ---
  title: {
    value: 'Đấu Trường Lốc Xoáy',
    type: 'string',
    label: 'Game Title',
    group: 'Game',
  },
  baseCanvasWidth: {
    value: 1280,
    type: 'number',
    label: 'Base Canvas Width',
    group: 'Game',
  },
  baseCanvasHeight: {
    value: 720,
    type: 'number',
    label: 'Base Canvas Height',
    group: 'Game',
  },

  // --- Camera ---
  fov: {
    value: 56,
    type: 'number',
    label: 'Field of View',
    group: 'Camera',
    min: 35,
    max: 90,
    step: 1,
  },
  cameraX: {value: 0, type: 'number', label: 'Camera X', group: 'Camera'},
  cameraY: {value: 18, type: 'number', label: 'Camera Y', group: 'Camera'},
  cameraZ: {value: 26, type: 'number', label: 'Camera Z', group: 'Camera'},

  // --- Visuals ---
  backgroundColor: {
    value: '#87cefa',
    type: 'color',
    label: 'Background Color',
    group: 'Visuals',
  },
  primaryColor: {
    value: '#f59e0b',
    type: 'color',
    label: 'Primary Color',
    group: 'Visuals',
  },
  fontFamily: {
    value: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    type: 'string',
    label: 'Font Family',
    group: 'Visuals',
  },
  ambientColor: {
    value: '#dbeafe',
    type: 'color',
    label: 'Ambient Light Color',
    group: 'Visuals',
  },
  ambientIntensity: {
    value: 1.5,
    type: 'number',
    label: 'Ambient Intensity',
    group: 'Visuals',
    min: 0.5,
    max: 4,
    step: 0.1,
  },
  sunColor: {
    value: '#fff3d6',
    type: 'color',
    label: 'Sun Color',
    group: 'Visuals',
  },
  sunIntensity: {
    value: 3.4,
    type: 'number',
    label: 'Sun Intensity',
    group: 'Visuals',
    min: 1,
    max: 8,
    step: 0.1,
  },
  hemiSkyColor: {
    value: '#93c5fd',
    type: 'color',
    label: 'Hemisphere Sky Color',
    group: 'Visuals',
  },
  hemiGroundColor: {
    value: '#a89f8d',
    type: 'color',
    label: 'Hemisphere Ground Color',
    group: 'Visuals',
  },
  hemiIntensity: {
    value: 1.4,
    type: 'number',
    label: 'Hemisphere Intensity',
    group: 'Visuals',
    min: 0.4,
    max: 3,
    step: 0.1,
  },
  rainFogColor: {
    value: '#5b6c82',
    type: 'color',
    label: 'Rain Fog Color',
    group: 'Visuals',
  },
  fogNear: {value: 135, type: 'number', label: 'Fog Near', group: 'Visuals'},
  fogFar: {value: 430, type: 'number', label: 'Fog Far', group: 'Visuals'},

  // --- Physics ---
  gravity: {
    value: -9.81,
    type: 'number',
    label: 'Gravity',
    group: 'Physics',
    min: -30,
    max: 0,
    step: 0.5,
  },

  // --- Rules & Arena Tuning ---
  matchDurationSec: {
    value: 180,
    type: 'number',
    label: 'Thời lượng trận (giây)',
    group: 'Rules',
    min: 60,
    max: 300,
    step: 30,
  },
  arenaSize: {value: 400, type: 'number', label: 'Kích thước đảo', group: 'Rules'},
  arenaRadius: {value: 192, type: 'number', label: 'Bán kính vòng biên', group: 'Rules'},
  playerBaseSpeed: {
    value: 28,
    type: 'number',
    label: 'Tốc độ di chuyển cơ bản',
    group: 'Rules',
    min: 18,
    max: 42,
    step: 2,
  },
  accelerationRate: {value: 14.5, type: 'number', label: 'Gia tốc lốc', group: 'Rules'},
  decelerationRate: {value: 9.5, type: 'number', label: 'Giảm tốc lốc', group: 'Rules'},
  keyboardTapBoost: {value: 0.48, type: 'number', label: 'Độ nhạy nhấp phím WASD', group: 'CONTROLS'},
  suctionRadiusBase: {
    value: 7.0,
    type: 'number',
    label: 'Bán kính hút cơ bản',
    group: 'Rules',
    min: 4,
    max: 12,
    step: 0.5,
  },
  botCount: {value: 8, type: 'number', label: 'Số lượng Bot', group: 'Rules'},
  tornadoEatRatio: {value: 1.15, type: 'number', label: 'Tỉ lệ nuốt lốc', group: 'Rules'},
  respawnInvulnSec: {value: 3.0, type: 'number', label: 'Giây bất tử hồi sinh', group: 'Rules'},
  respawnKeepScoreRatio: {value: 0.5, type: 'number', label: 'Tỉ lệ giữ điểm khi chết', group: 'Rules'},
  comboTarget: {value: 5, type: 'number', label: 'Số vật thể đạt Combo', group: 'Rules'},
  comboWindowSec: {value: 3.0, type: 'number', label: 'Cửa sổ thời gian Combo', group: 'Rules'},
  comboBonusMass: {value: 14, type: 'number', label: 'Khối lượng thưởng Combo', group: 'Rules'},
  slowMoDurationSec: {value: 0.5, type: 'number', label: 'Thời gian Slow-Mo', group: 'Rules'},
  stormChaserIntervalSec: {
    value: 34,
    type: 'number',
    label: 'Chu kỳ xe săn bão (giây)',
    group: 'Events',
    min: 15,
    max: 45,
    step: 5,
  },
  stormChaserSpeed: {value: 24, type: 'number', label: 'Tốc độ xe săn bão', group: 'Events'},
  stormChaserMassBonusPct: {value: 0.15, type: 'number', label: 'Thưởng % khối lượng xe bão', group: 'Events'},
  rainIntervalSec: {
    value: 45,
    type: 'number',
    label: 'Chu kỳ mưa lớn (giây)',
    group: 'Events',
    min: 25,
    max: 90,
    step: 5,
  },
  rainDurationSec: {
    value: 10,
    type: 'number',
    label: 'Thời lượng mưa (giây)',
    group: 'Events',
    min: 5,
    max: 20,
    step: 1,
  },
  rainSuctionBonusPct: {value: 0.1, type: 'number', label: 'Tăng % lực hút khi mưa', group: 'Events'},

  // --- Controls ---
  touchDeadZone: {value: 0.14, type: 'number', label: 'Vùng chết cần điều khiển', group: 'CONTROLS'},
  touchSteerExpo: {value: 1.5, type: 'number', label: 'Độ nhạy cong cần điều khiển', group: 'CONTROLS'},
  steerRate: {value: 12, type: 'number', label: 'Tốc độ phản hồi hướng', group: 'CONTROLS'},
  steerReturnRate: {value: 16, type: 'number', label: 'Tốc độ trả hướng về 0', group: 'CONTROLS'},
  stickRadiusPx: {value: 56, type: 'number', label: 'Bán kính cần nổi', group: 'CONTROLS'},

  // --- System ---
  targetFPS: {value: 60, type: 'number', label: 'Target FPS', group: 'System'},
  stepMs: {value: 1000 / 60, type: 'number', label: 'Step MS', group: 'System'},
  maxSubSteps: {value: 5, type: 'number', label: 'Max Sub Steps', group: 'System'},

  // --- Audio ---
  defaultMusicVolume: {
    value: 0.18,
    type: 'number',
    label: 'Âm lượng nhạc nền',
    group: 'AUDIO',
    min: 0,
    max: 1,
    step: 0.05,
  },
  defaultSfxVolume: {
    value: 0.65,
    type: 'number',
    label: 'Âm lượng hiệu ứng',
    group: 'AUDIO',
    min: 0,
    max: 1,
    step: 0.05,
  },
  backgroundMusicUrl: {
    value: 'https://storage.googleapis.com/assets-gen-playground/musiclibrary/stadium_rush.mp3',
    type: 'string',
    label: 'Background Music URL',
    group: 'Audio',
  },
};

const {playgroundConfig} = globalThis as {
  playgroundConfig?: Record<string, unknown>;
};
if (playgroundConfig) {
  for (const [key, value] of Object.entries(playgroundConfig)) {
    if (key in CONFIG) {
      Object.assign(CONFIG[key as keyof typeof CONFIG], {value});
    }
  }
}

export type ConfigKey = keyof typeof CONFIG;

export function getConfig<K extends ConfigKey>(
  key: K,
): (typeof CONFIG)[K]['value'] {
  return CONFIG[key].value;
}

export const PRESETS = {};

// ============================================================================
// MAPS — 5 bản đồ miễn phí, chọn tự do, không khóa, không giá
// Cấu trúc dữ liệu sạch để dễ mở rộng sau này
// ============================================================================

export type MapId = 'city' | 'farm' | 'island' | 'desert' | 'snow';

export interface MapConfig {
  id: MapId;
  name: string;
  tagline: string;
  skyTop: string;
  skyBottom: string;
  fogColor: string;
  rainFogColor: string;
  waterColor: string;
  groundBase: string;
  ambientColor: string;
  ambientIntensity: number;
  sunColor: string;
  sunIntensity: number;
  hemiSkyColor: string;
  hemiGroundColor: string;
  hemiIntensity: number;
  boundaryColor: string;
  ambience: 'none' | 'dust' | 'snow';
  previewBg: string;
  accentColor: string;
  stormRoutePts: [number, number][];
}

export const MAPS: readonly MapConfig[] = [
  {
    id: 'city',
    name: 'Thành phố',
    tagline: 'Phố lưới, công viên, cao ốc pastel',
    skyTop: '#2563eb',
    skyBottom: '#bae6fd',
    fogColor: '#87cefa',
    rainFogColor: '#5b6c82',
    waterColor: '#0ea5e9',
    groundBase: '#6cc067',
    ambientColor: '#dbeafe',
    ambientIntensity: 1.5,
    sunColor: '#fff3d6',
    sunIntensity: 3.65,
    hemiSkyColor: '#93c5fd',
    hemiGroundColor: '#a89f8d',
    hemiIntensity: 1.6,
    boundaryColor: '#38bdf8',
    ambience: 'none',
    previewBg: 'linear-gradient(160deg, #38bdf8 0%, #6cc067 60%, #334155 100%)',
    accentColor: '#38bdf8',
    stormRoutePts: [
      [-133, -133],
      [133, -133],
      [133, 133],
      [-133, 133],
    ],
  },
  {
    id: 'farm',
    name: 'Nông trại',
    tagline: 'Ruộng lúa, kho thóc, cối xay gió',
    skyTop: '#3b82f6',
    skyBottom: '#fef08a',
    fogColor: '#bae6fd',
    rainFogColor: '#64748b',
    waterColor: '#0284c7',
    groundBase: '#84cc16',
    ambientColor: '#fef9c3',
    ambientIntensity: 1.55,
    sunColor: '#ffe8a3',
    sunIntensity: 3.75,
    hemiSkyColor: '#93c5fd',
    hemiGroundColor: '#b49450',
    hemiIntensity: 1.65,
    boundaryColor: '#facc15',
    ambience: 'none',
    previewBg: 'linear-gradient(160deg, #60a5fa 0%, #84cc16 55%, #ca8a04 100%)',
    accentColor: '#facc15',
    stormRoutePts: [
      [-125, -125],
      [125, -125],
      [125, 125],
      [-125, 125],
    ],
  },
  {
    id: 'island',
    name: 'Đảo',
    tagline: 'Bãi cát, hàng dừa, hải đăng, núi lửa',
    skyTop: '#0284c7',
    skyBottom: '#a5f3fc',
    fogColor: '#7dd3fc',
    rainFogColor: '#475569',
    waterColor: '#06b6d4',
    groundBase: '#fde68a',
    ambientColor: '#e0f2fe',
    ambientIntensity: 1.55,
    sunColor: '#fff5d6',
    sunIntensity: 3.85,
    hemiSkyColor: '#67e8f9',
    hemiGroundColor: '#d9b571',
    hemiIntensity: 1.7,
    boundaryColor: '#22d3ee',
    ambience: 'none',
    previewBg: 'linear-gradient(160deg, #06b6d4 0%, #fde68a 58%, #f97316 100%)',
    accentColor: '#22d3ee',
    stormRoutePts: [
      [-118, -70],
      [0, -135],
      [118, -70],
      [118, 70],
      [0, 135],
      [-118, 70],
    ],
  },
  {
    id: 'desert',
    name: 'Sa mạc',
    tagline: 'Đụn cát, xương rồng, ốc đảo, lạc đà',
    skyTop: '#0ea5e9',
    skyBottom: '#fed7aa',
    fogColor: '#fdba74',
    rainFogColor: '#78716c',
    waterColor: '#0d9488',
    groundBase: '#f59e0b',
    ambientColor: '#ffedd5',
    ambientIntensity: 1.6,
    sunColor: '#ffdfb0',
    sunIntensity: 3.95,
    hemiSkyColor: '#fdba74',
    hemiGroundColor: '#c28342',
    hemiIntensity: 1.7,
    boundaryColor: '#fb923c',
    ambience: 'dust',
    previewBg: 'linear-gradient(160deg, #fdba74 0%, #f59e0b 55%, #b45309 100%)',
    accentColor: '#fb923c',
    stormRoutePts: [
      [-130, -110],
      [130, -110],
      [130, 110],
      [-130, 110],
    ],
  },
  {
    id: 'snow',
    name: 'Băng tuyết',
    tagline: 'Rừng thông, lều tuyết, hồ băng, người tuyết',
    skyTop: '#1d4ed8',
    skyBottom: '#e0f2fe',
    fogColor: '#cbd5e1',
    rainFogColor: '#475569',
    waterColor: '#0369a1',
    groundBase: '#f1f5f9',
    ambientColor: '#e0f2fe',
    ambientIntensity: 1.65,
    sunColor: '#f8fafc',
    sunIntensity: 3.55,
    hemiSkyColor: '#bae6fd',
    hemiGroundColor: '#94a3b8',
    hemiIntensity: 1.75,
    boundaryColor: '#a5f3fc',
    ambience: 'snow',
    previewBg: 'linear-gradient(160deg, #38bdf8 0%, #e0f2fe 55%, #94a3b8 100%)',
    accentColor: '#a5f3fc',
    stormRoutePts: [
      [-128, -128],
      [128, -128],
      [128, 128],
      [-128, 128],
    ],
  },
];

export const MAP_BY_ID: Record<MapId, MapConfig> = MAPS.reduce(
  (acc, m) => {
    acc[m.id] = m;
    return acc;
  },
  {} as Record<MapId, MapConfig>,
);

// ============================================================================
// SKINS — Tất cả 5 skin miễn phí, mở sẵn, kèm dữ liệu nâng cấp Lv1 -> Lv5
// Nâng cấp CHỈ thay đổi ngoại hình (không tăng sức mạnh gameplay)
// ============================================================================

export type SkinId = 'grey' | 'fire' | 'water' | 'rainbow' | 'night';

export interface SkinLevelSpec {
  level: number;
  xpRequired: number; // total XP needed to reach this level
  playerLevelRequired: number; // account (player) level needed to unlock this tier
  perkLabel: string;
  perkShort: string;
}

// Skin tiers are PROGRESSION-gated: enough skin XP AND the required player level.
// Tier 4 adds crown + aura ring; tier 5 adds rainbow aura + dense trail particles.
export const SKIN_LEVEL_TABLE: readonly SkinLevelSpec[] = [
  {level: 1, xpRequired: 0, playerLevelRequired: 1, perkLabel: 'Dạng cơ bản', perkShort: 'Cơ bản'},
  {level: 2, xpRequired: 100, playerLevelRequired: 3, perkLabel: 'Vệt nền rực màu', perkShort: 'Vệt màu'},
  {level: 3, xpRequired: 260, playerLevelRequired: 6, perkLabel: 'Hạt năng lượng quay', perkShort: 'Hạt quay'},
  {level: 4, xpRequired: 480, playerLevelRequired: 10, perkLabel: 'Vương miện + vòng hào quang', perkShort: 'Vương miện'},
  {level: 5, xpRequired: 780, playerLevelRequired: 15, perkLabel: 'Hào quang cầu vồng + vệt hạt', perkShort: 'Cầu vồng'},
];

export interface SkinConfig {
  id: SkinId;
  name: string;
  outerColor: string;
  midColor: string;
  innerColor: string;
  emissiveColor: string;
  emissiveIntensity: number;
  dustColor: string;
  trailColor: string;
  trailLv2Color: string;
  decalColor: string;
  particleColor: string;
  particleSecondary: string;
  auraColor: string;
  crownColor: string;
  popupColor: string;
  badgeBg: string;
  swatchGradient: string;
  hasPointLight: boolean;
  pointLightColor?: string;
  isRainbow?: boolean;
  hasLightning?: boolean;
  hasMistRing?: boolean;
  hasFlameFlicker?: boolean;
  levels: readonly SkinLevelSpec[];
}

export const SKINS: readonly SkinConfig[] = [
  {
    id: 'grey',
    name: 'Lốc Xám',
    outerColor: '#cbd5e1',
    midColor: '#94a3b8',
    innerColor: '#f8fafc',
    emissiveColor: '#64748b',
    emissiveIntensity: 0.12,
    dustColor: '#b08968',
    trailColor: '#9c7f63',
    trailLv2Color: '#e2e8f0',
    decalColor: '#cbd5e1',
    particleColor: '#a47e5c',
    particleSecondary: '#e2e8f0',
    auraColor: '#f1f5f9',
    crownColor: '#fde047',
    popupColor: '#f1f5f9',
    badgeBg: 'rgba(100, 116, 139, 0.9)',
    swatchGradient: 'linear-gradient(135deg, #f8fafc 0%, #94a3b8 55%, #7c5f46 100%)',
    hasPointLight: false,
    levels: SKIN_LEVEL_TABLE,
  },
  {
    id: 'fire',
    name: 'Lốc Lửa',
    outerColor: '#ea580c',
    midColor: '#f97316',
    innerColor: '#fde047',
    emissiveColor: '#f97316',
    emissiveIntensity: 0.72,
    dustColor: '#7c2d12',
    trailColor: '#451a03',
    trailLv2Color: '#f97316',
    decalColor: '#fb923c',
    particleColor: '#facc15',
    particleSecondary: '#ef4444',
    auraColor: '#fb923c',
    crownColor: '#fef08a',
    popupColor: '#fb923c',
    badgeBg: 'rgba(234, 88, 12, 0.92)',
    swatchGradient: 'linear-gradient(135deg, #fef08a 0%, #f97316 50%, #dc2626 100%)',
    hasPointLight: true,
    pointLightColor: '#ff7b29',
    hasFlameFlicker: true,
    levels: SKIN_LEVEL_TABLE,
  },
  {
    id: 'water',
    name: 'Vòi Rồng Nước',
    outerColor: '#0ea5e9',
    midColor: '#38bdf8',
    innerColor: '#e0f2fe',
    emissiveColor: '#0284c7',
    emissiveIntensity: 0.42,
    dustColor: '#bae6fd',
    trailColor: '#0369a1',
    trailLv2Color: '#38bdf8',
    decalColor: '#38bdf8',
    particleColor: '#e0f2fe',
    particleSecondary: '#0284c7',
    auraColor: '#7dd3fc',
    crownColor: '#e0f2fe',
    popupColor: '#38bdf8',
    badgeBg: 'rgba(14, 165, 233, 0.92)',
    swatchGradient: 'linear-gradient(135deg, #e0f2fe 0%, #38bdf8 50%, #0369a1 100%)',
    hasPointLight: false,
    hasMistRing: true,
    levels: SKIN_LEVEL_TABLE,
  },
  {
    id: 'rainbow',
    name: 'Lốc Cầu Vồng',
    outerColor: '#ec4899',
    midColor: '#22d3ee',
    innerColor: '#fef08a',
    emissiveColor: '#a855f7',
    emissiveIntensity: 0.55,
    dustColor: '#f472b6',
    trailColor: '#c084fc',
    trailLv2Color: '#ec4899',
    decalColor: '#f472b6',
    particleColor: '#fde047',
    particleSecondary: '#22d3ee',
    auraColor: '#f472b6',
    crownColor: '#fde047',
    popupColor: '#f472b6',
    badgeBg: 'rgba(192, 38, 211, 0.92)',
    swatchGradient: 'linear-gradient(135deg, #ef4444 0%, #facc15 28%, #22c55e 52%, #38bdf8 76%, #a855f7 100%)',
    hasPointLight: true,
    pointLightColor: '#f472b6',
    isRainbow: true,
    levels: SKIN_LEVEL_TABLE,
  },
  {
    id: 'night',
    name: 'Lốc Đêm',
    outerColor: '#2e1065',
    midColor: '#4c1d95',
    innerColor: '#c084fc',
    emissiveColor: '#7c3aed',
    emissiveIntensity: 0.75,
    dustColor: '#1e1b4b',
    trailColor: '#0f0a1f',
    trailLv2Color: '#9333ea',
    decalColor: '#a855f7',
    particleColor: '#c084fc',
    particleSecondary: '#312e81',
    auraColor: '#c084fc',
    crownColor: '#e9d5ff',
    popupColor: '#c084fc',
    badgeBg: 'rgba(88, 28, 135, 0.94)',
    swatchGradient: 'linear-gradient(135deg, #e9d5ff 0%, #7c3aed 45%, #0f0720 100%)',
    hasPointLight: true,
    pointLightColor: '#a855f7',
    hasLightning: true,
    levels: SKIN_LEVEL_TABLE,
  },
];

export const SKIN_BY_ID: Record<SkinId, SkinConfig> = SKINS.reduce(
  (acc, s) => {
    acc[s.id] = s;
    return acc;
  },
  {} as Record<SkinId, SkinConfig>,
);

// ============================================================================
// CẤP ĐỘ TÀI KHOẢN, CHUỖI ĐĂNG NHẬP & NHIỆM VỤ HẰNG NGÀY
// ============================================================================

export const ACCOUNT_TITLES: readonly {minLevel: number; title: string; color: string}[] = [
  {minLevel: 1, title: 'Tân binh', color: '#cbd5e1'},
  {minLevel: 4, title: 'Thợ săn bão', color: '#38bdf8'},
  {minLevel: 8, title: 'Bậc thầy lốc xoáy', color: '#f59e0b'},
  {minLevel: 14, title: 'Huyền thoại EF5', color: '#c084fc'},
];

export const DAILY_REWARDS: readonly {day: number; skinXp: number; accountXp: number; label: string; isBig?: boolean}[] = [
  {day: 1, skinXp: 40, accountXp: 30, label: '+40 XP skin'},
  {day: 2, skinXp: 55, accountXp: 40, label: '+55 XP skin'},
  {day: 3, skinXp: 70, accountXp: 50, label: '+70 XP skin'},
  {day: 4, skinXp: 85, accountXp: 65, label: '+85 XP skin'},
  {day: 5, skinXp: 100, accountXp: 80, label: '+100 XP skin'},
  {day: 6, skinXp: 120, accountXp: 95, label: '+120 XP skin'},
  {day: 7, skinXp: 250, accountXp: 180, label: 'Thưởng lớn +250 XP!', isBig: true},
];

export type MissionId =
  | 'swallow_100'
  | 'reach_ef4'
  | 'swallow_vehicle'
  | 'finish_top3'
  | 'play_3';

export interface MissionTemplate {
  id: MissionId;
  title: string;
  target: number;
  rewardSkinXp: number;
  rewardAccountXp: number;
}

export const MISSION_POOL: readonly MissionTemplate[] = [
  {id: 'swallow_100', title: 'Hút 100 vật thể', target: 100, rewardSkinXp: 65, rewardAccountXp: 50},
  {id: 'reach_ef4', title: 'Đạt cấp EF4', target: 1, rewardSkinXp: 75, rewardAccountXp: 60},
  {id: 'swallow_vehicle', title: 'Hút 1 xe săn bão', target: 1, rewardSkinXp: 70, rewardAccountXp: 55},
  {id: 'finish_top3', title: 'Vào Top 3 trận đấu', target: 1, rewardSkinXp: 65, rewardAccountXp: 50},
  {id: 'play_3', title: 'Chơi 3 trận đấu', target: 3, rewardSkinXp: 80, rewardAccountXp: 70},
];

export const ALL_MISSIONS_BONUS_SKIN_XP = 140;
export const ALL_MISSIONS_BONUS_ACCOUNT_XP = 110;

// ============================================================================
// STORAGE KEYS
// ============================================================================

export const SKIN_STORAGE_KEY = 'tornado_arena_equipped_skin';
export const MAP_STORAGE_KEY = 'tornado_arena_selected_map';
export const SFX_MUTE_STORAGE_KEY = 'tornado_arena_sfx_muted';
export const MUSIC_MUTE_STORAGE_KEY = 'tornado_arena_music_muted';
export const PROGRESSION_STORAGE_KEY = 'tornado_arena_progression_v1';
export const LANDSCAPE_STORAGE_KEY = 'tornado_arena_landscape_mode';

export function getSavedSkinId(): SkinId {
  try {
    const raw = window.localStorage.getItem(SKIN_STORAGE_KEY);
    if (raw && raw in SKIN_BY_ID) return raw as SkinId;
  } catch {}
  return 'grey';
}

export function saveSkinId(id: SkinId): void {
  try {
    window.localStorage.setItem(SKIN_STORAGE_KEY, id);
  } catch {}
}

export function getSavedMapId(): MapId {
  try {
    const raw = window.localStorage.getItem(MAP_STORAGE_KEY);
    if (raw && raw in MAP_BY_ID) return raw as MapId;
  } catch {}
  return 'city';
}

export function saveMapId(id: MapId): void {
  try {
    window.localStorage.setItem(MAP_STORAGE_KEY, id);
  } catch {}
}

export function getSavedMuted(key: string): boolean {
  try {
    return window.localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}

export function saveMuted(key: string, muted: boolean): void {
  try {
    window.localStorage.setItem(key, muted ? '1' : '0');
  } catch {}
}

// ============================================================================
// CẤP ĐỘ EF (EF0 -> EF5)
// ============================================================================

export interface EfLevelSpec {
  level: number;
  label: string;
  minMass: number;
  height: number;
  radius: number;
  speedMult: number;
  color: string;
  camDist: number;
  camHeight: number;
}

export const EF_LEVELS: readonly EfLevelSpec[] = [
  {level: 0, label: 'EF0', minMass: 0, height: 6.5, radius: 2.8, speedMult: 1.0, color: '#94a3b8', camDist: 20, camHeight: 15},
  {level: 1, label: 'EF1', minMass: 32, height: 11.0, radius: 4.5, speedMult: 0.96, color: '#22c55e', camDist: 28, camHeight: 20},
  {level: 2, label: 'EF2', minMass: 105, height: 17.5, radius: 6.6, speedMult: 0.91, color: '#eab308', camDist: 38, camHeight: 27},
  {level: 3, label: 'EF3', minMass: 260, height: 24.5, radius: 9.0, speedMult: 0.87, color: '#f97316', camDist: 50, camHeight: 35},
  {level: 4, label: 'EF4', minMass: 540, height: 32.0, radius: 11.5, speedMult: 0.83, color: '#ef4444', camDist: 64, camHeight: 44},
  {level: 5, label: 'EF5', minMass: 980, height: 40.0, radius: 14.2, speedMult: 0.79, color: '#a855f7', camDist: 78, camHeight: 54},
];

export function getEfInfo(mass: number): {
  spec: EfLevelSpec;
  nextSpec: EfLevelSpec | null;
  progress: number;
  interpolatedHeight: number;
  interpolatedRadius: number;
  interpolatedCamDist: number;
  interpolatedCamHeight: number;
} {
  let idx = 0;
  for (let i = EF_LEVELS.length - 1; i >= 0; i--) {
    if (mass >= EF_LEVELS[i].minMass) {
      idx = i;
      break;
    }
  }
  const spec = EF_LEVELS[idx];
  const nextSpec = idx < EF_LEVELS.length - 1 ? EF_LEVELS[idx + 1] : null;
  const progress = nextSpec
    ? Math.min(1, Math.max(0, (mass - spec.minMass) / (nextSpec.minMass - spec.minMass)))
    : Math.min(1, 0.25 + (mass - spec.minMass) / 600);
  const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
  const next = nextSpec ?? spec;
  const t = nextSpec ? progress : Math.min(0.35, (mass - spec.minMass) / 1600);
  return {
    spec,
    nextSpec,
    progress: nextSpec ? progress : 1,
    interpolatedHeight: nextSpec ? lerp(spec.height, next.height, t) : spec.height + t * 8,
    interpolatedRadius: nextSpec ? lerp(spec.radius, next.radius, t) : spec.radius + t * 2.5,
    interpolatedCamDist: nextSpec ? lerp(spec.camDist, next.camDist, t) : spec.camDist + t * 10,
    interpolatedCamHeight: nextSpec ? lerp(spec.camHeight, next.camHeight, t) : spec.camHeight + t * 8,
  };
}

export const BOT_NAMES: readonly string[] = [
  'Lốc Xanh',
  'Vòi Rồng',
  'Bão Tố',
  'Cuồng Phong',
  'Lốc Đỏ',
  'Mắt Bão',
  'Gió Xoáy',
  'Sấm Sét',
];

export const STORM_VEHICLE_NAMES: readonly string[] = [
  'Xe Bão Vòm Radar',
  'Xe Chặn Bão Đen',
  'Xe Tàng Hình',
  'Xe Giáp Xám',
  'Xe Cày Bão Hạng Nặng',
];

/** Nhạc nền sẵn có cho BackgroundMusic. */
export const AVAILABLE_MUSIC_TRACKS: readonly MusicTrack[] = [
  {
    name: 'stadium_rush',
    url: 'https://storage.googleapis.com/assets-gen-playground/musiclibrary/stadium_rush.mp3',
    description: 'High-energy stadium anthem for competitive arena matches.',
  },
  {
    name: 'candy_pop',
    url: 'https://storage.googleapis.com/assets-gen-playground/musiclibrary/candy_pop.mp3',
    description: 'Bright upbeat arcade music.',
  },
];
