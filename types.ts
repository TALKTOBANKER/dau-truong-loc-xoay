// tslint:disable
/* eslint-disable */
import type {MapId, MissionId, SkinId} from './constants';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export type Position3D = [number, number, number];

export interface Entity3D {
  id: string | number;
  type?: string;
  position: Vec3 | Position3D;
  rotation?: Vec3 | Position3D;
  scale?: Vec3 | Position3D;
  velocity?: Vec3;
  active?: boolean;
  [key: string]: any;
}

export interface Particle {
  id: string | number;
  position: Vec3 | Position3D;
  velocity?: Vec3 | Position3D;
  life: number;
  maxLife: number;
  color?: string;
  size?: number;
  [key: string]: any;
}

export type PropKind =
  // City
  | 'cone'
  | 'bin'
  | 'bench'
  | 'lamp'
  | 'fountain'
  | 'tree'
  | 'car'
  | 'truck'
  | 'house'
  | 'midBuilding'
  | 'skyscraper'
  // Farm
  | 'crop'
  | 'hayBale'
  | 'fence'
  | 'tractor'
  | 'farmhouse'
  | 'windmill'
  | 'barn'
  | 'silo'
  // Island
  | 'umbrella'
  | 'coral'
  | 'palm'
  | 'boat'
  | 'hut'
  | 'lighthouse'
  | 'volcano'
  // Desert
  | 'bone'
  | 'shrub'
  | 'cactus'
  | 'rock'
  | 'tent'
  | 'camel'
  | 'mesa'
  | 'canyon'
  // Snow
  | 'snowman'
  | 'snowMound'
  | 'pine'
  | 'igloo'
  | 'cabin'
  | 'iceSpire'
  | 'iceberg';

export interface LeaderboardEntry {
  id: string;
  name: string;
  mass: number;
  score: number;
  ef: number;
  skinId: SkinId;
  isPlayer: boolean;
  rank: number;
}

export interface KillFeedItem {
  id: number;
  killerName: string;
  victimName: string;
  killerColor: string;
  createdAt: number;
  isEvent?: boolean;
}

export interface FloatingPopup {
  id: number;
  text: string;
  xPct: number;
  yPct: number;
  color: string;
  scale?: number;
  createdAt: number;
}

export interface StormChaserArrow {
  visible: boolean;
  xPct: number;
  yPct: number;
  angleDeg: number;
  distance: number;
}

export interface MinimapDot {
  x: number;
  z: number;
  /** bot mass / player mass (1 = same size); player dot uses 1 */
  massRatio: number;
  alive: boolean;
  isPlayer: boolean;
  name: string;
}

export interface MinimapSnapshot {
  arenaRadius: number;
  dots: MinimapDot[];
  vehicle: {active: boolean; x: number; z: number};
  /** a bigger tornado is close and closing in on the player */
  chased: boolean;
  chaserName: string;
}

export interface HudSnapshot {
  timeRemaining: number;
  playerMass: number;
  playerScore: number;
  playerEf: number;
  playerEfColor: string;
  nextEfMass: number | null;
  efProgress: number;
  playerRank: number;
  prevRank: number;
  rankChangedAt: number;
  leaderboard: LeaderboardEntry[];
  killFeed: KillFeedItem[];
  comboCount: number;
  comboTimeLeft: number;
  isRaining: boolean;
  rainCountdown: number;
  stormChaserActive: boolean;
  stormChaserName: string;
  stormChaserArrow: StormChaserArrow;
  stormBanner: boolean;
  stormMarkerHud: {visible: boolean; xPct: number; yPct: number; distance: number};
  respawning: boolean;
  invulnRemaining: number;
  highSpeedNorm: number;
  /** Boost stamina 0..1 (drains while boosting, refills otherwise). */
  boostStamina: number;
  boosting: boolean;
  /** A weaker tornado is nearby and edible (prey hint). */
  preyNear: boolean;
  preyName: string;
  minimap: MinimapSnapshot;
}

export interface SkinProgressEntry {
  xp: number;
  level: number;
}

export interface DailyMissionProgress {
  id: MissionId;
  title: string;
  target: number;
  progress: number;
  completed: boolean;
  rewardSkinXp: number;
  rewardAccountXp: number;
}

export interface ProgressionData {
  skinProgress: Record<SkinId, SkinProgressEntry>;
  accountXp: number;
  streakCount: number;
  lastActiveDate: string;
  lastClaimDate: string;
  missionDate: string;
  missions: DailyMissionProgress[];
  allMissionsBonusClaimed: boolean;
  bestScores: Record<MapId, number>;
}

export interface MatchXpBreakdown {
  baseXp: number;
  winBonus: number;
  ef5Bonus: number;
  vehicleBonus: number;
  missionBonus: number;
  totalSkinXp: number;
  totalAccountXp: number;
  oldSkinLevel: number;
  newSkinLevel: number;
  skinTierUnlocked: number | null;
  skinGatedTier: {tier: number; playerLevelRequired: number} | null;
  oldAccountLevel: number;
  newAccountLevel: number;
  newlyCompletedMissions: string[];
  allMissionsCompletedBonus: boolean;
  isNewBest: boolean;
  bestScoreOnMap: number;
}

export interface EndMatchSummary {
  mapId: MapId;
  skinId: SkinId;
  rank: number;
  totalPlayers: number;
  mass: number;
  score: number;
  objectsSwallowed: number;
  botsEaten: number;
  vehiclesSwallowed: number;
  highestEf: number;
  bestCombo: number;
  top3: LeaderboardEntry[];
  xpBreakdown?: MatchXpBreakdown;
}
