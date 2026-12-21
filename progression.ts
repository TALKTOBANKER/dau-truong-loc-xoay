// tslint:disable
/* eslint-disable */
import {
  ACCOUNT_TITLES,
  ALL_MISSIONS_BONUS_ACCOUNT_XP,
  ALL_MISSIONS_BONUS_SKIN_XP,
  DAILY_REWARDS,
  MISSION_POOL,
  PROGRESSION_STORAGE_KEY,
  SKIN_LEVEL_TABLE,
  SKINS,
  type MapId,
  type SkinId,
} from './constants';
import type {
  DailyMissionProgress,
  EndMatchSummary,
  MatchXpBreakdown,
  ProgressionData,
} from './types';

// ============================================================================
// PROGRESSION, RETENTION & LOCALSTORAGE PERSISTENCE
// Lưu trữ: skin levels/XP, player level, streak 7 ngày, nhiệm vụ ngày, điểm cao theo map
// ============================================================================

export function getLocalDateKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function daysBetweenKeys(a: string, b: string): number {
  if (!a || !b) return 999;
  const pa = a.split('-').map(Number);
  const pb = b.split('-').map(Number);
  if (pa.length !== 3 || pb.length !== 3) return 999;
  const da = Date.UTC(pa[0], pa[1] - 1, pa[2]);
  const db = Date.UTC(pb[0], pb[1] - 1, pb[2]);
  return Math.round((db - da) / (24 * 60 * 60 * 1000));
}

export function getSkinLevelFromXp(xp: number): number {
  let lvl = 1;
  for (let i = SKIN_LEVEL_TABLE.length - 1; i >= 0; i--) {
    if (xp >= SKIN_LEVEL_TABLE[i].xpRequired) {
      lvl = SKIN_LEVEL_TABLE[i].level;
      break;
    }
  }
  return lvl;
}

/** Player level required to unlock a skin tier (1 when the tier is open to all). */
export function getSkinTierPlayerLevel(tier: number): number {
  const spec = SKIN_LEVEL_TABLE[Math.max(1, Math.min(SKIN_LEVEL_TABLE.length, tier)) - 1];
  return spec?.playerLevelRequired ?? 1;
}

/**
 * Effective (usable) skin tier: the XP tier capped by the player-level gate.
 * XP keeps accumulating past the gate, so reaching the player level unlocks
 * the tier immediately.
 */
export function getEffectiveSkinLevel(xp: number, accountLevel: number): number {
  const xpLevel = getSkinLevelFromXp(xp);
  let lvl = 1;
  for (const spec of SKIN_LEVEL_TABLE) {
    if (spec.level <= xpLevel && accountLevel >= spec.playerLevelRequired) {
      lvl = spec.level;
    }
  }
  return lvl;
}

export function getSkinLevelInfo(
  xp: number,
  accountLevel = 99,
): {
  level: number; // effective tier (XP + player-level gate applied)
  xpLevel: number; // tier earned by XP alone
  currentMinXp: number;
  nextXp: number | null;
  progress: number;
  currentPerk: string;
  nextPerk: string | null;
  nextTier: number | null;
  nextTierPlayerLevel: number | null; // player level needed for nextTier
  gatedByPlayerLevel: boolean; // XP already covers nextTier but player level does not
} {
  const xpLevel = getSkinLevelFromXp(xp);
  const level = getEffectiveSkinLevel(xp, accountLevel);
  const spec = SKIN_LEVEL_TABLE[level - 1];
  const nextSpec = level < SKIN_LEVEL_TABLE.length ? SKIN_LEVEL_TABLE[level] : null;
  const progress = nextSpec
    ? Math.max(0, Math.min(1, (xp - spec.xpRequired) / (nextSpec.xpRequired - spec.xpRequired)))
    : 1;
  return {
    level,
    xpLevel,
    currentMinXp: spec.xpRequired,
    nextXp: nextSpec ? nextSpec.xpRequired : null,
    progress,
    currentPerk: spec.perkShort,
    nextPerk: nextSpec ? `Lv${nextSpec.level}: ${nextSpec.perkShort}` : null,
    nextTier: nextSpec ? nextSpec.level : null,
    nextTierPlayerLevel: nextSpec ? nextSpec.playerLevelRequired : null,
    gatedByPlayerLevel: Boolean(nextSpec && xpLevel >= nextSpec.level),
  };
}

export function getAccountLevelInfo(accountXp: number): {
  level: number;
  title: string;
  titleColor: string;
  xpInLevel: number;
  xpForNext: number;
  progress: number;
} {
  // Smooth curve: 120 + (level-1)*45 XP per level
  let level = 1;
  let remaining = Math.max(0, Math.floor(accountXp));
  while (level < 99) {
    const need = 120 + (level - 1) * 45;
    if (remaining < need) {
      const titleEntry =
        [...ACCOUNT_TITLES].reverse().find((t) => level >= t.minLevel) ?? ACCOUNT_TITLES[0];
      return {
        level,
        title: titleEntry.title,
        titleColor: titleEntry.color,
        xpInLevel: remaining,
        xpForNext: need,
        progress: Math.max(0, Math.min(1, remaining / need)),
      };
    }
    remaining -= need;
    level += 1;
  }
  const topTitle = ACCOUNT_TITLES[ACCOUNT_TITLES.length - 1];
  return {
    level: 99,
    title: topTitle.title,
    titleColor: topTitle.color,
    xpInLevel: 1,
    xpForNext: 1,
    progress: 1,
  };
}

function generateDailyMissions(dateKey: string): DailyMissionProgress[] {
  // Deterministic daily rotation picking 3 distinct missions out of the 5-mission pool
  let hash = 0;
  for (let i = 0; i < dateKey.length; i++) {
    hash = (hash * 31 + dateKey.charCodeAt(i)) >>> 0;
  }
  const indices: number[] = [];
  let cursor = hash % MISSION_POOL.length;
  while (indices.length < 3) {
    if (!indices.includes(cursor)) {
      indices.push(cursor);
    }
    cursor = (cursor + 2 + (hash % 2)) % MISSION_POOL.length;
    if (indices.length < 3 && indices.includes(cursor)) {
      cursor = (cursor + 1) % MISSION_POOL.length;
    }
  }
  return indices.map((idx) => {
    const tpl = MISSION_POOL[idx];
    return {
      id: tpl.id,
      title: tpl.title,
      target: tpl.target,
      progress: 0,
      completed: false,
      rewardSkinXp: tpl.rewardSkinXp,
      rewardAccountXp: tpl.rewardAccountXp,
    };
  });
}

function createEmptyProgression(today = getLocalDateKey()): ProgressionData {
  const skinProgress = {} as ProgressionData['skinProgress'];
  SKINS.forEach((s) => {
    skinProgress[s.id] = {xp: 0, level: 1};
  });
  return {
    skinProgress,
    accountXp: 0,
    streakCount: 0,
    lastActiveDate: '',
    lastClaimDate: '',
    missionDate: today,
    missions: generateDailyMissions(today),
    allMissionsBonusClaimed: false,
    bestScores: {
      city: 0,
      farm: 0,
      island: 0,
      desert: 0,
      snow: 0,
    },
  };
}

/** Loads progression safely and rotates missions / resets missed daily streak. */
export function loadProgression(): ProgressionData {
  const today = getLocalDateKey();
  let data = createEmptyProgression(today);
  try {
    const raw = window.localStorage.getItem(PROGRESSION_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<ProgressionData>;
      data.accountXp = Math.max(0, Number(parsed.accountXp) || 0);
      if (parsed.skinProgress) {
        const acctLvl = getAccountLevelInfo(data.accountXp).level;
        SKINS.forEach((s) => {
          const entry = parsed.skinProgress?.[s.id];
          const xp = Math.max(0, Number(entry?.xp) || 0);
          data.skinProgress[s.id] = {xp, level: getEffectiveSkinLevel(xp, acctLvl)};
        });
      }
      data.streakCount = Math.max(0, Number(parsed.streakCount) || 0);
      data.lastActiveDate = typeof parsed.lastActiveDate === 'string' ? parsed.lastActiveDate : '';
      data.lastClaimDate = typeof parsed.lastClaimDate === 'string' ? parsed.lastClaimDate : '';
      data.missionDate = typeof parsed.missionDate === 'string' ? parsed.missionDate : '';
      data.allMissionsBonusClaimed = Boolean(parsed.allMissionsBonusClaimed);
      if (Array.isArray(parsed.missions) && parsed.missions.length === 3) {
        data.missions = parsed.missions;
      }
      if (parsed.bestScores) {
        (['city', 'farm', 'island', 'desert', 'snow'] as MapId[]).forEach((mId) => {
          data.bestScores[mId] = Math.max(0, Number(parsed.bestScores?.[mId]) || 0);
        });
      }
    }
  } catch {}

  // Check missed day streak reset (only if last claim was more than 1 day ago)
  if (data.lastClaimDate) {
    const gap = daysBetweenKeys(data.lastClaimDate, today);
    if (gap > 1) {
      data.streakCount = 0;
    }
  }

  // Rotate daily missions on a new date
  if (data.missionDate !== today) {
    data.missionDate = today;
    data.missions = generateDailyMissions(today);
    data.allMissionsBonusClaimed = false;
  }

  data.lastActiveDate = today;
  saveProgression(data);
  return data;
}

export function saveProgression(data: ProgressionData): void {
  try {
    window.localStorage.setItem(PROGRESSION_STORAGE_KEY, JSON.stringify(data));
  } catch {}
}

export function canClaimDailyReward(data: ProgressionData): boolean {
  return data.lastClaimDate !== getLocalDateKey();
}

export function getNextDailyRewardDay(data: ProgressionData): number {
  const today = getLocalDateKey();
  if (data.lastClaimDate === today) {
    return ((Math.max(1, data.streakCount) - 1) % 7) + 1;
  }
  const gap = data.lastClaimDate ? daysBetweenKeys(data.lastClaimDate, today) : 999;
  const nextStreak = gap === 1 ? data.streakCount + 1 : 1;
  return ((nextStreak - 1) % 7) + 1;
}

export function claimDailyReward(
  data: ProgressionData,
  equippedSkin: SkinId,
): {
  updated: ProgressionData;
  rewardDay: number;
  skinXp: number;
  accountXp: number;
  unlockedTier: number | null;
} | null {
  const today = getLocalDateKey();
  if (data.lastClaimDate === today) return null;

  const gap = data.lastClaimDate ? daysBetweenKeys(data.lastClaimDate, today) : 999;
  const newStreak = gap === 1 ? data.streakCount + 1 : 1;
  const rewardDay = ((newStreak - 1) % 7) + 1;
  const spec = DAILY_REWARDS[rewardDay - 1];

  const skinEntry = data.skinProgress[equippedSkin] ?? {xp: 0, level: 1};
  const oldEffective = getEffectiveSkinLevel(
    skinEntry.xp,
    getAccountLevelInfo(data.accountXp).level,
  );
  const newSkinXp = skinEntry.xp + spec.skinXp;
  const newAccountXp = data.accountXp + spec.accountXp;
  const newEffective = getEffectiveSkinLevel(
    newSkinXp,
    getAccountLevelInfo(newAccountXp).level,
  );
  const updated: ProgressionData = {
    ...data,
    streakCount: newStreak,
    lastActiveDate: today,
    lastClaimDate: today,
    accountXp: newAccountXp,
    skinProgress: {
      ...data.skinProgress,
      [equippedSkin]: {
        xp: newSkinXp,
        level: newEffective,
      },
    },
  };
  saveProgression(updated);
  return {
    updated,
    rewardDay,
    skinXp: spec.skinXp,
    accountXp: spec.accountXp,
    unlockedTier: newEffective > oldEffective ? newEffective : null,
  };
}

/** Updates best scores, missions, account XP, and skin XP after a match ends. */
export function applyMatchProgress(
  data: ProgressionData,
  summary: EndMatchSummary,
): {updated: ProgressionData; breakdown: MatchXpBreakdown} {
  const skinId = summary.skinId;
  const oldSkinEntry = data.skinProgress[skinId] ?? {xp: 0, level: 1};
  const oldAccountLevel = getAccountLevelInfo(data.accountXp).level;

  // Calculate match XP breakdown
  const baseXp = 45 + Math.min(40, Math.round(summary.objectsSwallowed * 0.5));
  const winBonus = summary.rank === 1 ? 65 : summary.rank <= 3 ? 35 : 15;
  const ef5Bonus = summary.highestEf >= 5 ? 50 : summary.highestEf >= 4 ? 22 : 0;
  const vehicleBonus = summary.vehiclesSwallowed * 30;

  let missionSkinXp = 0;
  let missionAccountXp = 0;
  const newlyCompletedMissions: string[] = [];

  const updatedMissions = data.missions.map((m) => {
    let inc = 0;
    if (m.id === 'swallow_100') inc = summary.objectsSwallowed;
    else if (m.id === 'reach_ef4') inc = summary.highestEf >= 4 ? 1 : 0;
    else if (m.id === 'swallow_vehicle') inc = summary.vehiclesSwallowed;
    else if (m.id === 'finish_top3') inc = summary.rank <= 3 ? 1 : 0;
    else if (m.id === 'play_3') inc = 1;

    const nextProgress = Math.min(m.target, m.progress + inc);
    const nowDone = nextProgress >= m.target;
    if (nowDone && !m.completed) {
      missionSkinXp += m.rewardSkinXp;
      missionAccountXp += m.rewardAccountXp;
      newlyCompletedMissions.push(m.title);
    }
    return {
      ...m,
      progress: nextProgress,
      completed: nowDone,
    };
  });

  const allDone = updatedMissions.every((m) => m.completed);
  let allMissionsCompletedBonus = false;
  let bonusClaimed = data.allMissionsBonusClaimed;
  if (allDone && !bonusClaimed) {
    missionSkinXp += ALL_MISSIONS_BONUS_SKIN_XP;
    missionAccountXp += ALL_MISSIONS_BONUS_ACCOUNT_XP;
    allMissionsCompletedBonus = true;
    bonusClaimed = true;
  }

  const totalSkinXp = baseXp + winBonus + ef5Bonus + vehicleBonus + missionSkinXp;
  const totalAccountXp =
    Math.round((baseXp + winBonus + ef5Bonus + vehicleBonus) * 0.85) + missionAccountXp;

  const newSkinXp = oldSkinEntry.xp + totalSkinXp;
  const newAccountXp = data.accountXp + totalAccountXp;
  const newAccountLevel = getAccountLevelInfo(newAccountXp).level;
  // Effective tiers respect the player-level gate; XP keeps banking past it.
  const oldEffectiveLevel = getEffectiveSkinLevel(oldSkinEntry.xp, oldAccountLevel);
  const newSkinLevel = getEffectiveSkinLevel(newSkinXp, newAccountLevel);
  const skinTierUnlocked = newSkinLevel > oldEffectiveLevel ? newSkinLevel : null;
  const gateInfo = getSkinLevelInfo(newSkinXp, newAccountLevel);
  const skinGatedTier =
    gateInfo.gatedByPlayerLevel && gateInfo.nextTier !== null
      ? {tier: gateInfo.nextTier, playerLevelRequired: gateInfo.nextTierPlayerLevel ?? 1}
      : null;

  const prevBest = data.bestScores[summary.mapId] ?? 0;
  const isNewBest = summary.score > prevBest;
  const bestScoreOnMap = Math.max(prevBest, summary.score);

  const updated: ProgressionData = {
    ...data,
    accountXp: newAccountXp,
    missions: updatedMissions,
    allMissionsBonusClaimed: bonusClaimed,
    skinProgress: {
      ...data.skinProgress,
      [skinId]: {
        xp: newSkinXp,
        level: newSkinLevel,
      },
    },
    bestScores: {
      ...data.bestScores,
      [summary.mapId]: bestScoreOnMap,
    },
  };
  saveProgression(updated);

  return {
    updated,
    breakdown: {
      baseXp,
      winBonus,
      ef5Bonus,
      vehicleBonus,
      missionBonus: missionSkinXp,
      totalSkinXp,
      totalAccountXp,
      oldSkinLevel: oldEffectiveLevel,
      newSkinLevel,
      skinTierUnlocked,
      skinGatedTier,
      oldAccountLevel,
      newAccountLevel,
      newlyCompletedMissions,
      allMissionsCompletedBonus,
      isNewBest,
      bestScoreOnMap,
    },
  };
}
