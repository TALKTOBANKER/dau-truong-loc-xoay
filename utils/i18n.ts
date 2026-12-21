/**
 * i18n — bilingual VN/EN strings for Đấu Trường Lốc Xoáy.
 * Chosen-language-only: every visible string comes from STRINGS[lang].
 */

import type {MapId, MissionId, SkinId} from '../constants';

export type Lang = 'vi' | 'en';
export const LANG_STORAGE_KEY = 'tornado_arena_lang';

export function getSavedLang(): Lang {
  try {
    return window.localStorage.getItem(LANG_STORAGE_KEY) === 'en' ? 'en' : 'vi';
  } catch {
    return 'vi';
  }
}

export function saveLang(lang: Lang): void {
  try {
    window.localStorage.setItem(LANG_STORAGE_KEY, lang);
  } catch {}
}

export const MAP_NAME: Record<Lang, Record<MapId, string>> = {
  vi: {city: 'Thành phố', farm: 'Nông trại', island: 'Đảo', desert: 'Sa mạc', snow: 'Băng tuyết'},
  en: {city: 'City', farm: 'Farm', island: 'Island', desert: 'Desert', snow: 'Snowfield'},
};

export const MAP_TAGLINE: Record<Lang, Record<MapId, string>> = {
  vi: {
    city: 'Phố lưới, công viên, cao ốc pastel',
    farm: 'Ruộng lúa, kho thóc, cối xay gió',
    island: 'Bãi cát, hàng dừa, hải đăng, núi lửa',
    desert: 'Đụn cát, xương rồng, ốc đảo, lạc đà',
    snow: 'Rừng thông, lều tuyết, hồ băng, người tuyết',
  },
  en: {
    city: 'Grid streets, parks, pastel towers',
    farm: 'Rice fields, barns, windmills',
    island: 'Sandy beach, palms, lighthouse, volcano',
    desert: 'Dunes, cacti, oasis, camels',
    snow: 'Pine forest, igloos, frozen lake, snowmen',
  },
};

export const SKIN_NAME: Record<Lang, Record<SkinId, string>> = {
  vi: {grey: 'Lốc Xám', fire: 'Lốc Lửa', water: 'Vòi Rồng Nước', rainbow: 'Lốc Cầu Vồng', night: 'Lốc Đêm'},
  en: {grey: 'Grey Tornado', fire: 'Fire Tornado', water: 'Water Spout', rainbow: 'Rainbow Tornado', night: 'Night Tornado'},
};

export const MISSION_TITLE: Record<Lang, Record<MissionId, string>> = {
  vi: {
    swallow_100: 'Hút 100 vật thể',
    reach_ef4: 'Đạt cấp EF4',
    swallow_vehicle: 'Hút 1 xe săn bão',
    finish_top3: 'Vào Top 3 trận đấu',
    play_3: 'Chơi 3 trận đấu',
  },
  en: {
    swallow_100: 'Swallow 100 objects',
    reach_ef4: 'Reach EF4',
    swallow_vehicle: 'Swallow 1 storm chaser',
    finish_top3: 'Finish in the Top 3',
    play_3: 'Play 3 matches',
  },
};

/** Account titles by minLevel threshold (matches ACCOUNT_TITLES order). */
export const ACCOUNT_TITLE_EN: Record<number, string> = {
  1: 'Rookie',
  4: 'Storm Hunter',
  8: 'Tornado Master',
  14: 'EF5 Legend',
};

export const SKIN_PERK: Record<Lang, Record<number, {label: string; short: string}>> = {
  vi: {
    1: {label: 'Dạng cơ bản', short: 'Cơ bản'},
    2: {label: 'Vệt nền rực màu', short: 'Vệt màu'},
    3: {label: 'Hạt năng lượng quay', short: 'Hạt quay'},
    4: {label: 'Vương miện + vòng hào quang', short: 'Vương miện'},
    5: {label: 'Hào quang cầu vồng + vệt hạt', short: 'Cầu vồng'},
  },
  en: {
    1: {label: 'Base form', short: 'Base'},
    2: {label: 'Vivid ground trail', short: 'Color trail'},
    3: {label: 'Orbiting energy particles', short: 'Particles'},
    4: {label: 'Crown + glowing aura ring', short: 'Crown'},
    5: {label: 'Rainbow aura + particle trail', short: 'Rainbow'},
  },
};

export const VEHICLE_NAME_EN: readonly string[] = [
  'Radar Dome Chaser',
  'Black Interceptor',
  'Stealth Chaser',
  'Grey Armor SUV',
  'Heavy Storm Ram',
];

export interface UiStrings {
  title: string;
  loading: string;
  playNow: string;
  voiceGuide: string;
  on: string;
  off: string;
  chooseMap: string;
  worlds5: string;
  skinShop: string;
  howTo: string;
  back: string;
  selected: string;
  choose: string;
  playMap: (map: string) => string;
  bestScore: (n: string) => string;
  viewing: (skin: string, lvl: number, perk: string) => string;
  equipped: string;
  equip: string;
  maxCrown: string;
  streakDays: (n: number) => string;
  claimToday: string;
  rewards7: string;
  todayMissions: string;
  missionsDone: (n: number) => string;
  mapAndSkin: (map: string, skin: string, lvl: number) => string;
  accountXp: string;
  pause: string;
  resume: string;
  playAgain: string;
  changeMap: string;
  home: string;
  sfx: string;
  music: string;
  assist: string;
  leaderboardToggle: string;
  show: string;
  hide: string;
  close: string;
  howToTitle: string;
  howTo1: string;
  howTo2: string;
  howTo3: string;
  howTo4: string;
  dailyTitle: string;
  dailyStreak: (n: number) => string;
  dailyStreakNote: string;
  dayN: (n: number) => string;
  accountXpShort: string;
  claimed: string;
  claimReward: string;
  claimedToday: string;
  bigReward: (xp: number) => string;
  skinXpLabel: (xp: number) => string;
  dailyClaimedNotice: (day: number, skinXp: number, skin: string, accountXp: number) => string;
  matchEnd: string;
  rankOf: (rank: number, total: number, map: string) => string;
  score: string;
  swallowedCount: string;
  bots: string;
  stormVehicles: string;
  highestEf: string;
  combo: string;
  matchXp: string;
  rankXp: string;
  missionXp: string;
  skinLevelUp: (lvl: number) => string;
  newRecord: (map: string) => string;
  missionProgress: string;
  leaderboard: string;
  you: string;
  ate: string;
  rainBonus: string;
  stormAppeared: string;
  stormChaser: string;
  chasedBanner: (name: string) => string;
  preyBanner: string;
  overview: string;
  overviewTitle: (map: string) => string;
  legendYou: string;
  legendBigger: string;
  legendSmaller: string;
  closeOverview: string;
  collapsed: string;
  respawnNote: string;
  openPause: string;
  menu: string;
  boost: string;
  steerLeft: string;
  steerRight: string;
  joystickHint: string;
  joystickLabel: string;
  language: string;
  langVi: string;
  langEn: string;
  landscapeMode: string;
  needPlayerLevel: (n: number) => string;
  xpReadyNeedLevel: (tier: number, n: number) => string;
  skinCanUpgrade: (name: string, tier: number) => string;
  viewSkin: string;
  playerLevelNow: (n: number) => string;
  tierUnlocked: string;
  exitMatch: string;
  exitMatchTitle: string;
  exitMatchText: string;
  exitMatchYes: string;
  exitMatchNo: string;
  // Game-world strings
  levelUpBanner: (ef: string) => string;
  levelUpPopup: (ef: string) => string;
  atePopup: (name: string) => string;
  stormBonusPopup: string;
  heavyRain: string;
  rainSuction: string;
  vehicleAppearedFeed: string;
  webglUnsupported: string;
  loadingAria: string;
  overviewAria: string;
}

export const STRINGS: Record<Lang, UiStrings> = {
  vi: {
    title: 'Đấu Trường Lốc Xoáy',
    loading: 'Đang tải...',
    playNow: 'Chơi ngay',
    voiceGuide: 'Giọng hướng dẫn',
    on: 'Bật',
    off: 'Tắt',
    chooseMap: 'Chọn bản đồ',
    worlds5: '5 thế giới',
    skinShop: 'Cửa hàng skin',
    howTo: 'Hướng dẫn',
    back: 'Quay lại',
    selected: 'Đang chọn',
    choose: 'Chọn',
    playMap: (map) => `Vào trận: ${map}`,
    bestScore: (n) => `🏆 ${n} đ`,
    viewing: (skin, lvl, perk) => `Đang xem: ${skin} · Lv.${lvl} (${perk})`,
    equipped: 'Đang dùng',
    equip: 'Trang bị',
    maxCrown: 'Tối đa: Cầu vồng',
    streakDays: (n) => `Chuỗi ${n} ngày`,
    claimToday: 'Nhận quà hôm nay!',
    rewards7: 'Quà 7 ngày',
    todayMissions: 'Nhiệm vụ hôm nay',
    missionsDone: (n) => `${n}/3 hoàn thành`,
    mapAndSkin: (map, skin, lvl) => `Bản đồ: ${map} · ${skin} (Lv.${lvl})`,
    accountXp: 'XP',
    pause: 'Tạm dừng',
    resume: 'Tiếp tục',
    playAgain: 'Chơi lại',
    changeMap: 'Đổi bản đồ',
    home: 'Trang chủ',
    sfx: 'SFX',
    music: 'Nhạc',
    assist: 'Assist',
    leaderboardToggle: 'BXH trên màn hình',
    show: 'Hiện',
    hide: 'Ẩn',
    close: 'Đóng',
    howToTitle: 'Hướng dẫn',
    howTo1: 'Kéo vòng tròn ở góc trái để lái lốc theo mọi hướng, giữ nút TĂNG TỐC để chạy nhanh, hoặc dùng WASD / mũi tên / kéo chuột.',
    howTo2: 'Chọn 1 trong 5 thế giới, hút vật thể từ EF0 đến EF4+ để lớn nhanh.',
    howTo3: 'Nuốt bot nhỏ hơn 15% & đón 5 mẫu xe săn bão để tăng +15% khối lượng!',
    howTo4: 'Mỗi trận nhận XP nâng cấp skin (Lv1–Lv5) — cấp skin cao cần cấp người chơi cao, nhiệm vụ ngày & quà 7 ngày!',
    dailyTitle: 'Quà đăng nhập 7 ngày',
    dailyStreak: (n) => `Chuỗi hiện tại: ${n} ngày`,
    dailyStreakNote: '(mất chuỗi nếu bỏ lỡ 1 ngày)',
    dayN: (n) => `Ngày ${n}`,
    accountXpShort: 'XP TK',
    claimed: 'Đã nhận',
    claimReward: 'Nhận thưởng',
    claimedToday: 'Đã nhận hôm nay',
    bigReward: (xp) => `Thưởng lớn +${xp} XP!`,
    skinXpLabel: (xp) => `+${xp} XP skin`,
    dailyClaimedNotice: (day, skinXp, skin, accountXp) =>
      `Ngày ${day}: +${skinXp} XP ${skin} & +${accountXp} XP tài khoản!`,
    matchEnd: 'Kết thúc trận đấu!',
    rankOf: (rank, total, map) => `Hạng ${rank}/${total} · ${map}`,
    score: 'Điểm',
    swallowedCount: 'Đã nuốt',
    bots: 'Bot',
    stormVehicles: 'Xe bão',
    highestEf: 'EF cao nhất',
    combo: 'Combo',
    matchXp: 'Trận',
    rankXp: 'Hạng',
    missionXp: 'NV',
    skinLevelUp: (lvl) => `Skin tăng lên Lv.${lvl}!`,
    newRecord: (map) => `Kỷ lục mới trên bản đồ ${map}!`,
    missionProgress: 'Tiến độ nhiệm vụ ngày',
    leaderboard: 'BXH',
    you: 'Bạn',
    ate: 'nuốt',
    rainBonus: 'Mưa +10% hút',
    stormAppeared: 'Xe săn bão xuất hiện! Nuốt xe để nhận +15% khối lượng',
    stormChaser: 'Xe săn bão',
    chasedBanner: (name) => `⚠️ Lốc lớn ${name} đang theo bạn, cẩn thận!`,
    preyBanner: 'Lốc cấp thấp gần đây — nuốt nó!',
    overview: 'Tổng quan',
    overviewTitle: (map) => `Bản đồ tổng quan — ${map}`,
    legendYou: 'Bạn',
    legendBigger: 'Lốc lớn hơn (nguy hiểm)',
    legendSmaller: 'Lốc nhỏ hơn',
    closeOverview: 'Đóng tổng quan',
    collapsed: 'Lốc sụp đổ!',
    respawnNote: 'Đang hồi sinh ở rìa đảo... (giữ 50% điểm)',
    openPause: 'Mở menu tạm dừng',
    menu: 'Menu',
    boost: 'TĂNG TỐC',
    steerLeft: 'Xoay trái',
    steerRight: 'Xoay phải',
    joystickHint: 'Kéo vòng tròn để lái',
    joystickLabel: 'Vòng tròn lái lốc xoáy',
    language: 'Ngôn ngữ',
    langVi: 'Tiếng Việt',
    langEn: 'English',
    landscapeMode: 'Chơi ngang',
    needPlayerLevel: (n) => `Cần cấp người chơi ${n}`,
    xpReadyNeedLevel: (tier, n) => `Đủ XP lên Lv.${tier} — đạt cấp người chơi ${n} để mở!`,
    skinCanUpgrade: (name, tier) => `Skin ${name} đã nâng lên Lv.${tier}!`,
    viewSkin: 'Xem skin',
    playerLevelNow: (n) => `Cấp người chơi: ${n}`,
    tierUnlocked: 'Đã mở',
    exitMatch: 'Thoát trận',
    exitMatchTitle: 'Thoát trận?',
    exitMatchText: 'Thoát trận này? Điểm trận này sẽ không được tính.',
    exitMatchYes: 'Thoát trận',
    exitMatchNo: 'Ở lại chơi',
    levelUpBanner: (ef) => `CẤP ${ef}!`,
    levelUpPopup: (ef) => `LÊN ${ef}!`,
    atePopup: (name) => `NUỐT ${name}!`,
    stormBonusPopup: 'Săn bão! +15%',
    heavyRain: 'Mưa lớn',
    rainSuction: '+10% lực hút!',
    vehicleAppearedFeed: 'Đã xuất hiện! +15% khối lượng',
    webglUnsupported: 'Thiết bị hoặc trình duyệt không hỗ trợ đồ họa 3D WebGL2.',
    loadingAria: 'Đang tải trò chơi',
    overviewAria: 'Bản đồ tổng quan',
  },
  en: {
    title: 'Tornado Arena',
    loading: 'Loading...',
    playNow: 'Play now',
    voiceGuide: 'Voice guide',
    on: 'On',
    off: 'Off',
    chooseMap: 'Choose a Map',
    worlds5: '5 Worlds',
    skinShop: 'Skin Shop',
    howTo: 'How to play',
    back: 'Back',
    selected: 'Selected',
    choose: 'Choose',
    playMap: (map) => `Play: ${map}`,
    bestScore: (n) => `🏆 ${n} pts`,
    viewing: (skin, lvl, perk) => `Preview: ${skin} · Lv.${lvl} (${perk})`,
    equipped: 'Equipped',
    equip: 'Equip',
    maxCrown: 'Max: Rainbow',
    streakDays: (n) => `${n}-day streak`,
    claimToday: 'Claim today’s reward!',
    rewards7: '7-day rewards',
    todayMissions: 'Today’s missions',
    missionsDone: (n) => `${n}/3 done`,
    mapAndSkin: (map, skin, lvl) => `Map: ${map} · ${skin} (Lv.${lvl})`,
    accountXp: 'XP',
    pause: 'Paused',
    resume: 'Resume',
    playAgain: 'Play again',
    changeMap: 'Change map',
    home: 'Home',
    sfx: 'SFX',
    music: 'Music',
    assist: 'Assist',
    leaderboardToggle: 'On-screen leaderboard',
    show: 'Show',
    hide: 'Hide',
    close: 'Close',
    howToTitle: 'How to play',
    howTo1: 'Drag the circle at the bottom-left to steer in any direction, hold BOOST to speed up, or use WASD / arrows / mouse drag.',
    howTo2: 'Pick 1 of 5 worlds and swallow objects to grow from EF0 to EF4+.',
    howTo3: 'Eat bots 15% smaller than you and catch the 5 storm chasers for +15% mass!',
    howTo4: 'Every match earns XP to level up skins (Lv1–Lv5) — higher skin tiers need a higher player level, plus daily missions & 7-day rewards!',
    dailyTitle: '7-day login rewards',
    dailyStreak: (n) => `Current streak: ${n} days`,
    dailyStreakNote: '(miss a day and the streak resets)',
    dayN: (n) => `Day ${n}`,
    accountXpShort: 'acct XP',
    claimed: 'Claimed',
    claimReward: 'Claim reward',
    claimedToday: 'Claimed today',
    bigReward: (xp) => `Big reward +${xp} XP!`,
    skinXpLabel: (xp) => `+${xp} skin XP`,
    dailyClaimedNotice: (day, skinXp, skin, accountXp) =>
      `Day ${day}: +${skinXp} ${skin} XP & +${accountXp} account XP!`,
    matchEnd: 'Match over!',
    rankOf: (rank, total, map) => `Rank ${rank}/${total} · ${map}`,
    score: 'Score',
    swallowedCount: 'Swallowed',
    bots: 'Bots',
    stormVehicles: 'Chasers',
    highestEf: 'Top EF',
    combo: 'Combo',
    matchXp: 'Match',
    rankXp: 'Rank',
    missionXp: 'Mission',
    skinLevelUp: (lvl) => `Skin reached Lv.${lvl}!`,
    newRecord: (map) => `New record on ${map}!`,
    missionProgress: 'Daily mission progress',
    leaderboard: 'Ranks',
    you: 'You',
    ate: 'ate',
    rainBonus: 'Rain +10% suction',
    stormAppeared: 'Storm chaser spotted! Eat it for +15% mass',
    stormChaser: 'Storm chaser',
    chasedBanner: (name) => `⚠️ Big tornado ${name} is chasing you — careful!`,
    preyBanner: 'Weak tornado nearby — eat it!',
    overview: 'Radar',
    overviewTitle: (map) => `Overview map — ${map}`,
    legendYou: 'You',
    legendBigger: 'Bigger tornado (danger)',
    legendSmaller: 'Smaller tornado',
    closeOverview: 'Close radar',
    collapsed: 'Tornado collapsed!',
    respawnNote: 'Respawning at the island edge... (keeps 50% score)',
    openPause: 'Open pause menu',
    menu: 'Menu',
    boost: 'BOOST',
    steerLeft: 'Rotate left',
    steerRight: 'Rotate right',
    joystickHint: 'Drag the circle to steer',
    joystickLabel: 'Tornado steering circle',
    language: 'Language',
    langVi: 'Tiếng Việt',
    langEn: 'English',
    landscapeMode: 'Landscape',
    needPlayerLevel: (n) => `Requires player level ${n}`,
    xpReadyNeedLevel: (tier, n) => `Enough XP for Lv.${tier} — reach player level ${n} to unlock!`,
    skinCanUpgrade: (name, tier) => `${name} upgraded to Lv.${tier}!`,
    viewSkin: 'View skin',
    playerLevelNow: (n) => `Player level: ${n}`,
    tierUnlocked: 'Unlocked',
    exitMatch: 'Exit match',
    exitMatchTitle: 'Exit this match?',
    exitMatchText: 'Leave this match? This match\'s score will not count.',
    exitMatchYes: 'Exit match',
    exitMatchNo: 'Keep playing',
    levelUpBanner: (ef) => `${ef}!`,
    levelUpPopup: (ef) => `${ef}!`,
    atePopup: (name) => `ATE ${name}!`,
    stormBonusPopup: 'Chaser! +15%',
    heavyRain: 'Heavy rain',
    rainSuction: '+10% suction!',
    vehicleAppearedFeed: 'appeared! +15% mass',
    webglUnsupported: 'This device or browser does not support WebGL2 3D graphics.',
    loadingAria: 'Loading game',
    overviewAria: 'Overview map',
  },
};
