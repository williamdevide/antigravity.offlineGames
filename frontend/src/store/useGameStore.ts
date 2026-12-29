import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import {
  ALL_GAME_IDS,
  isDarkTheme,
  type CheckersVariant,
  type Difficulty,
  type DifficultyProgress,
  type GameId,
  type ThemeMode,
} from '../types/game';
import { audioEngine } from '../utils/audio';
import { setHapticsEnabled } from '../utils/haptics';
import {
  DEFAULT_UNLOCKED_IDS,
  getCosmeticById,
  HOUSE_ROOM_THEMES,
  VIP_ANNUAL_EXCLUSIVE_COSMETICS,
  VIP_LIFETIME_EXCLUSIVE_COSMETICS,
  type CosmeticCategory,
  type HouseRoomThemeId,
} from '../data/cosmetics';
import {
  DEFAULT_EQUIPPED_FURNITURE,
  DEFAULT_UNLOCKED_FURNITURE_IDS,
  FURNITURE_SLOTS,
  getFurnitureById,
  VIP_ANNUAL_EXCLUSIVE_FURNITURE,
  VIP_LIFETIME_EXCLUSIVE_FURNITURE,
  type FurnitureSlot,
} from '../data/furniture';
import {
  ACHIEVEMENTS_CATALOG,
  buildAchievementContext,
  computeRegeneratedEnergy,
  createEmptyDailyProgress,
  DAILY_CHEST_REWARD,
  ENERGY_COST_NEW_MATCH,
  ENERGY_FREE_REFILL_AMOUNT,
  ENERGY_STAR_EXCHANGE_AMOUNT,
  ENERGY_STAR_EXCHANGE_COST,
  getDailyChallengeForDate,
  getDailyMissionsForDate,
  getIsoWeekKey,
  getLocalDateKey,
  getPreviousDateKey,
  MAX_ENERGY,
  type DailyProgressState,
} from '../data/retention';
import {
  DEFAULT_ENTITLEMENTS,
  DEFAULT_REWARDED_AD_LOG,
  DEFAULT_WEEKLY_SHIELDS,
  REWARDED_ENERGY_BONUS,
  REWARDED_HINTS_BONUS,
  VIP_ANNUAL_STARS_BONUS,
  VIP_ANNUAL_WEEKLY_SHIELDS,
  getProductById,
  getVipDailyHintsBonus,
  getWeeklyShieldAllowance,
  rewardProvider,
  type Entitlements,
  type PrivacyConsentChoice,
  type ProductId,
  type RewardedAdLog,
  type RewardedAdPlacement,
  type VipPlanId,
} from '../services/rewardProvider';
import type {
  PortableBackupProgressRecord,
  PortableBackupSnapshot,
} from '../services/backupService';
import { APP_VERSION } from '../version';
import { NATIONAL_TEAMS } from '../games/soccer/teams';

import type { LudoPieceStyle } from '../games/ludo/engine';

export type ProgressMap = Record<GameId, Record<Difficulty, DifficultyProgress>>;

export type SoccerMatchFormat = '3goals' | '5goals' | '3min';
export type GridFormatMode = 'portrait' | 'square';

export interface RoomPlacement {
  x: number;
  y: number;
  flipX: boolean;
}

export interface SoccerChampionshipEntry {
  season: number;
  defeatedTeamIds: string[];
  titlesWon: number;
}

export interface ChampionshipWinResult {
  completedSeason: boolean;
  bonusStars: number;
  newSeason: number;
  defeatedCount: number;
  titlesWon: number;
}

export const SOCCER_CHAMPIONSHIP_BONUS: Record<Difficulty, number> = {
  easy: 6,
  normal: 8,
  hard: 10,
  extraHard: 15,
};

/** Limites do piso real da Minha Casa (os pés nunca sobem na parede). */
export const FLOOR_MIN_Y = 71;
export const FLOOR_MAX_Y = 95;

export const DEFAULT_AVATAR_POS: RoomPlacement = { x: 38, y: 84, flipX: false };
export const DEFAULT_PET_POS: RoomPlacement = { x: 64, y: 88, flipX: false };

export function clampRoomPos(
  pos: Partial<RoomPlacement> | undefined,
  fallback: RoomPlacement,
): RoomPlacement {
  const rx = typeof pos?.x === 'number' && Number.isFinite(pos.x) ? pos.x : fallback.x;
  const ry = typeof pos?.y === 'number' && Number.isFinite(pos.y) ? pos.y : fallback.y;
  return {
    x: Math.max(10, Math.min(90, Math.round(rx * 10) / 10)),
    y: Math.max(FLOOR_MIN_Y, Math.min(FLOOR_MAX_Y, Math.round(ry * 10) / 10)),
    flipX: typeof pos?.flipX === 'boolean' ? pos.flipX : fallback.flipX,
  };
}

export interface BuyCosmeticResult {
  ok: boolean;
  reason?: 'not_found' | 'already_owned' | 'insufficient_stars' | 'exclusive_required';
}

export interface ImportBackupResult {
  ok: true;
  restoredCosmetics: number;
  restoredFurniture: number;
  restoredProducts: number;
}

export interface GameStoreState {
  theme: ThemeMode;
  soundEnabled: boolean;
  sfxVolume: number;
  musicVolume: number;
  hapticsEnabled: boolean;
  soccerExtraTurnOnHit: boolean;
  soccerMatchFormat: SoccerMatchFormat;
  soccerAssistantMode: boolean;
  soccerCurveEnabled: boolean;
  soccerPlayerTeamId: string;
  soccerChampionship: Record<string, SoccerChampionshipEntry>;
  checkersVariant: CheckersVariant;
  battleshipAiTurnSeconds: number;
  gridFormatMode: GridFormatMode;
  ludoPieceStyle: LudoPieceStyle;
  ludoHumans: 1 | 2 | 3 | 4;
  ludoBots: 0 | 1 | 2 | 3;
  ludoQuickMode: boolean;
  ludoFastMode: boolean;
  gamePrefs: Record<string, Record<string, unknown>>;
  favoriteGames: GameId[];
  progress: ProgressMap;
  bonusStars: number;
  spentStars: number;
  lostStars: number;
  unlockedItems: string[];
  equippedAvatarId: string;
  equippedOutfitId: string;
  equippedPetId: string | null;
  houseAvatarPos: RoomPlacement;
  housePetPos: RoomPlacement;
  houseRoomTheme: HouseRoomThemeId;

  // Fase 3: Energia, Retenção, Ofensiva, Conquistas & Minha Casa 2.0
  energy: number;
  energyUpdatedAt: number;
  entitlements: Entitlements;
  hintTokens: number;
  lastFreeRefillDate: string | null;
  currentWinStreak: number;
  bestWinStreak: number;
  totalDefeats: number;
  dailyStreak: number;
  bestDailyStreak: number;
  lastActiveDate: string | null;
  streakHistoryDates: string[];
  weeklyShieldWeekKey: string | null;
  streakShields: number;
  dailyChallengesCompletedTotal: number;
  dailyProgress: DailyProgressState;
  claimedAchievementIds: string[];
  unlockedFurniture: string[];
  equippedFurniture: Record<FurnitureSlot, string | null>;

  // Fase 8: Monetização Ética, Privacidade LGPD e Anúncios Premiados
  privacyConsent: {
    choice: PrivacyConsentChoice;
    updatedAt: string | null;
  };
  vipPlanId: VipPlanId | null;
  ownedProductIds: ProductId[];
  rewardedAdsLog: RewardedAdLog;
  lastVipDailyHintsDate: string | null;
  lastAnnualVipStarsYear: number | null;
  cloudVaultCode: string | null;
  lastCloudBackupAt: string | null;

  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  toggleSound: () => void;
  setSfxVolume: (volume: number) => void;
  setMusicVolume: (volume: number) => void;
  toggleHaptics: () => void;
  setHapticsEnabledPref: (enabled: boolean) => void;
  toggleSoccerExtraTurn: () => void;
  setSoccerMatchFormat: (format: SoccerMatchFormat) => void;
  setSoccerAssistantMode: (enabled: boolean) => void;
  setSoccerCurveEnabled: (enabled: boolean) => void;
  setSoccerPlayerTeamId: (teamId: string) => void;
  setCheckersVariant: (variant: CheckersVariant) => void;
  setBattleshipAiTurnSeconds: (seconds: number) => void;
  setGridFormatMode: (mode: GridFormatMode) => void;
  setLudoPieceStyle: (style: LudoPieceStyle) => void;
  setLudoMatchCounts: (humans: number, bots: number) => void;
  setLudoQuickMode: (enabled: boolean) => void;
  setLudoFastMode: (enabled: boolean) => void;
  getGamePref: <T>(gameId: GameId, key: string, fallback: T) => T;
  setGamePref: <T>(gameId: GameId, key: string, value: T) => void;
  patchGamePrefs: (gameId: GameId, patch: Record<string, unknown>) => void;
  toggleFavoriteGame: (gameId: GameId) => void;
  completeLevel: (gameId: GameId, difficulty: Difficulty, earnedStars: number, score?: number) => number;
  awardBonusStars: (amount: number) => number;
  recordSoccerChampionshipWin: (
    teamId: string,
    difficulty: Difficulty,
    opponentTeamId: string,
  ) => ChampionshipWinResult;
  recordDefeat: (penalty?: number) => number;
  buyCosmetic: (itemId: string) => BuyCosmeticResult;
  equipCosmetic: (category: CosmeticCategory, itemId: string | null) => void;
  setHouseAvatarPos: (pos: Partial<RoomPlacement>) => void;
  setHousePetPos: (pos: Partial<RoomPlacement>) => void;
  setHouseRoomTheme: (themeId: HouseRoomThemeId) => void;
  resetHousePositions: () => void;

  // Actions da Fase 3
  syncEnergy: (nowMs?: number) => number;
  consumeEnergyForNewMatch: (cost?: number, nowMs?: number) => { ok: boolean; remaining: number };
  addEnergy: (amount: number) => number;
  exchangeStarsForEnergy: () => { ok: boolean; reason?: 'insufficient_stars' | 'already_full' };
  claimDailyFreeRefill: () => { ok: boolean; reason?: 'already_claimed_today' };
  useHintToken: () => boolean;
  addHintTokens: (amount: number) => void;
  ensureDailyProgressFresh: (now?: Date) => void;
  refreshRetention: (now?: Date) => void;
  claimDailyMission: (missionId: string) => { ok: boolean; stars: number; energy: number };
  claimDailyChest: () => { ok: boolean; stars: number; energy: number; hints: number };
  claimAchievement: (achievementId: string) => { ok: boolean; stars: number; energy: number };
  buyFurniture: (itemId: string) => BuyCosmeticResult;
  equipFurniture: (slot: FurnitureSlot, itemId: string | null) => void;

  // Actions da Fase 8
  setPrivacyConsent: (choice: Exclude<PrivacyConsentChoice, 'unset'>) => void;
  applyPurchasedProduct: (productId: ProductId) => { ok: boolean; alreadyOwned?: boolean };
  applyRestoredPurchases: (productIds: ProductId[]) => ProductId[];
  claimRewardedAdBonus: (
    placement: RewardedAdPlacement,
    amount?: number,
  ) => { added: number; updatedLog: RewardedAdLog };
  claimVipDailyHints: () => number;

  // Actions de Backup & Cofre (v5.1.0)
  exportBackupSnapshot: () => PortableBackupSnapshot;
  importBackupSnapshot: (
    snapshot: PortableBackupSnapshot,
    mode?: 'merge' | 'replace',
  ) => ImportBackupResult;
  setCloudVaultMeta: (code: string | null, lastBackupAt?: string | null) => void;

  resetProgress: () => void;
}

const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const createEmptyProgress = (): DifficultyProgress => ({
  level: 1,
  wins: 0,
  stars: 0,
  bestScore: 0,
});

const createGameProgressRecord = (): Record<Difficulty, DifficultyProgress> => ({
  easy: createEmptyProgress(),
  normal: createEmptyProgress(),
  hard: createEmptyProgress(),
  extraHard: createEmptyProgress(),
});

const createInitialProgressMap = (): ProgressMap => {
  const map = {} as ProgressMap;
  for (const id of ALL_GAME_IDS) {
    map[id] = createGameProgressRecord();
  }
  return map;
};

export function getSoccerChampionshipKey(teamId: string, difficulty: Difficulty): string {
  return `${teamId}:${difficulty}`;
}

export function getTotalEarnedStars(progress: ProgressMap, bonusStars = 0): number {
  const gameStars = Object.values(progress).reduce(
    (sum, gameDiffs) =>
      sum +
      gameDiffs.easy.stars +
      gameDiffs.normal.stars +
      gameDiffs.hard.stars +
      (gameDiffs.extraHard?.stars ?? 0),
    0,
  );
  return gameStars + Math.max(0, bonusStars);
}

export function getAvailableStars(
  progress: ProgressMap,
  spentStars: number,
  lostStars = 0,
  bonusStars = 0,
): number {
  return Math.max(
    0,
    getTotalEarnedStars(progress, bonusStars) - Math.max(0, spentStars) - Math.max(0, lostStars),
  );
}

export function getUnclaimedDailyAndAchievementCount(state: GameStoreState): number {
  const today = getLocalDateKey();
  const daily =
    state.dailyProgress.dateKey === today
      ? state.dailyProgress
      : createEmptyDailyProgress(today);
  const missions = getDailyMissionsForDate(today);

  let readyMissions = 0;
  let allMissionsDone = true;
  for (const mission of missions) {
    const done = mission.getProgress(daily) >= mission.target;
    if (!done) allMissionsDone = false;
    if (done && !daily.claimedMissionIds.includes(mission.id)) {
      readyMissions += 1;
    }
  }

  const chestReady = allMissionsDone && !daily.chestClaimed ? 1 : 0;

  const ctx = buildAchievementContext(state);
  let readyAchievements = 0;
  for (const achievement of ACHIEVEMENTS_CATALOG) {
    if (
      !state.claimedAchievementIds.includes(achievement.id) &&
      achievement.getProgress(ctx) >= achievement.target
    ) {
      readyAchievements += 1;
    }
  }

  return readyMissions + chestReady + readyAchievements;
}

function mergeProgress(persisted?: Partial<ProgressMap>): ProgressMap {
  const base = createInitialProgressMap();
  if (!persisted) return base;

  const diffs: Difficulty[] = ['easy', 'normal', 'hard', 'extraHard'];

  for (const g of ALL_GAME_IDS) {
    const savedGame = persisted[g];
    if (!savedGame) continue;
    for (const d of diffs) {
      if (savedGame[d]) {
        base[g][d] = { ...base[g][d], ...savedGame[d] };
      }
    }
  }
  return base;
}

function mergeUnlockedItems(saved?: string[]): string[] {
  const merged = new Set<string>(DEFAULT_UNLOCKED_IDS);
  if (Array.isArray(saved)) {
    for (const id of saved) {
      if (typeof id === 'string' && getCosmeticById(id)) {
        merged.add(id);
      }
    }
  }
  return Array.from(merged);
}

function mergeUnlockedFurniture(saved?: string[]): string[] {
  const merged = new Set<string>(DEFAULT_UNLOCKED_FURNITURE_IDS);
  if (Array.isArray(saved)) {
    for (const id of saved) {
      if (typeof id === 'string' && getFurnitureById(id)) {
        merged.add(id);
      }
    }
  }
  return Array.from(merged);
}

function mergeEquippedFurniture(
  saved: Partial<Record<FurnitureSlot, string | null>> | undefined,
  unlockedFurniture: readonly string[],
): Record<FurnitureSlot, string | null> {
  const result: Record<FurnitureSlot, string | null> = { ...DEFAULT_EQUIPPED_FURNITURE };
  if (!saved || typeof saved !== 'object') return result;

  for (const { id: slot } of FURNITURE_SLOTS) {
    if (!Object.prototype.hasOwnProperty.call(saved, slot)) continue;
    const candidate = saved[slot];
    if (candidate === null) {
      result[slot] = null;
      continue;
    }
    if (
      typeof candidate === 'string' &&
      unlockedFurniture.includes(candidate) &&
      getFurnitureById(candidate)?.slot === slot
    ) {
      result[slot] = candidate;
    }
  }
  return result;
}

function sanitizeDailyProgress(saved: unknown, today: string): DailyProgressState {
  if (!saved || typeof saved !== 'object') {
    return createEmptyDailyProgress(today);
  }
  const raw = saved as Partial<DailyProgressState>;
  if (typeof raw.dateKey !== 'string' || raw.dateKey !== today) {
    return createEmptyDailyProgress(today);
  }
  const validGameIds = new Set<GameId>(ALL_GAME_IDS);
  const gamesPlayedToday = Array.isArray(raw.gamesPlayedToday)
    ? Array.from(new Set(raw.gamesPlayedToday.filter((id): id is GameId => validGameIds.has(id))))
    : [];
  const claimedMissionIds = Array.isArray(raw.claimedMissionIds)
    ? Array.from(new Set(raw.claimedMissionIds.filter((id): id is string => typeof id === 'string')))
    : [];

  return {
    dateKey: today,
    winsToday:
      typeof raw.winsToday === 'number' && Number.isFinite(raw.winsToday)
        ? Math.max(0, Math.floor(raw.winsToday))
        : 0,
    hardWinsToday:
      typeof raw.hardWinsToday === 'number' && Number.isFinite(raw.hardWinsToday)
        ? Math.max(0, Math.floor(raw.hardWinsToday))
        : 0,
    gamesPlayedToday,
    dailyChallengeCompleted: Boolean(raw.dailyChallengeCompleted),
    claimedMissionIds,
    chestClaimed: Boolean(raw.chestClaimed),
  };
}

const VIP_PLAN_RANK: Record<VipPlanId, number> = {
  vip_monthly: 1,
  vip_annual: 2,
  vip_lifetime: 3,
};

function isVipPlanId(value: unknown): value is VipPlanId {
  return value === 'vip_monthly' || value === 'vip_annual' || value === 'vip_lifetime';
}

function pickHigherVipPlan(a: VipPlanId | null, b: VipPlanId | null): VipPlanId | null {
  if (!a) return b;
  if (!b) return a;
  return VIP_PLAN_RANK[b] > VIP_PLAN_RANK[a] ? b : a;
}

function hasProductOrPlan(
  ownedProductIds: readonly ProductId[],
  vipPlanId: VipPlanId | null,
  entitlements: Pick<Entitlements, 'activePlanId'>,
  target: VipPlanId,
): boolean {
  return (
    ownedProductIds.includes(target) ||
    vipPlanId === target ||
    entitlements.activePlanId === target
  );
}

function getEffectiveHintsPlanId(
  ownedProductIds: readonly ProductId[],
  vipPlanId: VipPlanId | null,
  entitlements: Pick<Entitlements, 'tier' | 'activePlanId'>,
): VipPlanId | null {
  if (entitlements.tier !== 'vip' && !vipPlanId) return null;
  if (hasProductOrPlan(ownedProductIds, vipPlanId, entitlements, 'vip_annual')) {
    return 'vip_annual';
  }
  if (isVipPlanId(vipPlanId)) return vipPlanId;
  if (isVipPlanId(entitlements.activePlanId)) return entitlements.activePlanId;
  return null;
}

function getEffectiveShieldPlanId(
  ownedProductIds: readonly ProductId[],
  vipPlanId: VipPlanId | null,
  entitlements: Pick<Entitlements, 'activePlanId'>,
): VipPlanId | null {
  if (hasProductOrPlan(ownedProductIds, vipPlanId, entitlements, 'vip_annual')) {
    return 'vip_annual';
  }
  if (isVipPlanId(vipPlanId)) return vipPlanId;
  if (isVipPlanId(entitlements.activePlanId)) return entitlements.activePlanId;
  return null;
}

function getUnlockedExclusiveCosmetics(
  ownedProductIds: readonly ProductId[],
  vipPlanId: VipPlanId | null,
  entitlements: Pick<Entitlements, 'activePlanId'>,
): string[] {
  const extras = new Set<string>();
  if (hasProductOrPlan(ownedProductIds, vipPlanId, entitlements, 'vip_annual')) {
    for (const id of VIP_ANNUAL_EXCLUSIVE_COSMETICS) extras.add(id);
  }
  if (hasProductOrPlan(ownedProductIds, vipPlanId, entitlements, 'vip_lifetime')) {
    for (const id of VIP_LIFETIME_EXCLUSIVE_COSMETICS) extras.add(id);
  }
  return Array.from(extras);
}

function getUnlockedExclusiveFurniture(
  ownedProductIds: readonly ProductId[],
  vipPlanId: VipPlanId | null,
  entitlements: Pick<Entitlements, 'activePlanId'>,
): string[] {
  const extras = new Set<string>();
  if (hasProductOrPlan(ownedProductIds, vipPlanId, entitlements, 'vip_annual')) {
    for (const id of VIP_ANNUAL_EXCLUSIVE_FURNITURE) extras.add(id);
  }
  if (hasProductOrPlan(ownedProductIds, vipPlanId, entitlements, 'vip_lifetime')) {
    for (const id of VIP_LIFETIME_EXCLUSIVE_FURNITURE) extras.add(id);
  }
  return Array.from(extras);
}

function appendUnique(list: readonly string[], additions: readonly string[]): string[] {
  if (additions.length === 0) return [...list];
  const merged = new Set<string>(list);
  for (const id of additions) merged.add(id);
  return Array.from(merged);
}

function sanitizeNonNegInt(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.max(0, Math.floor(value))
    : fallback;
}

function sanitizeAnnualYear(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  const year = Math.floor(value);
  return year >= 2000 && year <= 2100 ? year : null;
}

function sanitizeOptionalString(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function sanitizeEntitlements(saved: unknown): Entitlements {
  if (!saved || typeof saved !== 'object') return { ...DEFAULT_ENTITLEMENTS };
  const raw = saved as Partial<Entitlements>;
  const tier = raw.tier === 'vip' ? 'vip' : 'free';
  const result: Entitlements = {
    tier,
    unlimitedEnergy: Boolean(raw.unlimitedEnergy),
    adFree: Boolean(raw.adFree),
  };
  if (isVipPlanId(raw.activePlanId)) {
    result.activePlanId = raw.activePlanId;
  }
  if (raw.founderKitOwned === true) {
    result.founderKitOwned = true;
  }
  return result;
}

function sanitizePrivacyConsent(saved: unknown): {
  choice: PrivacyConsentChoice;
  updatedAt: string | null;
} {
  if (!saved || typeof saved !== 'object') {
    return { choice: 'unset', updatedAt: null };
  }
  const raw = saved as { choice?: unknown; updatedAt?: unknown };
  const choice: PrivacyConsentChoice =
    raw.choice === 'non_personalized' || raw.choice === 'personalized'
      ? raw.choice
      : 'unset';
  const updatedAt =
    typeof raw.updatedAt === 'string' && raw.updatedAt.trim().length > 0
      ? raw.updatedAt
      : null;
  return { choice, updatedAt };
}

function sanitizeOwnedProductIds(saved: unknown): ProductId[] {
  if (!Array.isArray(saved)) return [];
  const unique = new Set<ProductId>();
  for (const item of saved) {
    if (typeof item !== 'string') continue;
    const def = getProductById(item);
    if (def && !def.consumable) {
      unique.add(def.id);
    }
  }
  return Array.from(unique);
}

function sanitizeRewardedAdLog(saved: unknown): RewardedAdLog {
  if (!saved || typeof saved !== 'object') {
    return { ...DEFAULT_REWARDED_AD_LOG };
  }
  const raw = saved as Partial<RewardedAdLog>;
  return {
    date: typeof raw.date === 'string' && DATE_KEY_PATTERN.test(raw.date) ? raw.date : '',
    energyCount:
      typeof raw.energyCount === 'number' && Number.isFinite(raw.energyCount)
        ? Math.max(0, Math.floor(raw.energyCount))
        : 0,
    hintsCount:
      typeof raw.hintsCount === 'number' && Number.isFinite(raw.hintsCount)
        ? Math.max(0, Math.floor(raw.hintsCount))
        : 0,
    lastAdAt:
      typeof raw.lastAdAt === 'number' && Number.isFinite(raw.lastAdAt)
        ? Math.max(0, raw.lastAdAt)
        : 0,
  };
}

function sanitizeStreakHistory(saved: unknown): string[] {
  if (!Array.isArray(saved)) return [];
  const unique = Array.from(
    new Set(saved.filter((d): d is string => typeof d === 'string' && DATE_KEY_PATTERN.test(d))),
  ).sort();
  return unique.slice(-60);
}

function sanitizeClaimedAchievements(saved: unknown): string[] {
  if (!Array.isArray(saved)) return [];
  const validIds = new Set(ACHIEVEMENTS_CATALOG.map((a) => a.id));
  return Array.from(
    new Set(saved.filter((id): id is string => typeof id === 'string' && validIds.has(id))),
  );
}

function mergeChampionshipMap(
  saved?: Record<string, SoccerChampionshipEntry>,
): Record<string, SoccerChampionshipEntry> {
  if (!saved || typeof saved !== 'object') return {};
  const validIds = new Set<string>(NATIONAL_TEAMS.map((t) => t.id));
  const out: Record<string, SoccerChampionshipEntry> = {};
  for (const [key, entry] of Object.entries(saved)) {
    if (!entry || typeof entry !== 'object') continue;
    const season =
      typeof entry.season === 'number' && Number.isFinite(entry.season) && entry.season >= 1
        ? Math.floor(entry.season)
        : 1;
    const titlesWon =
      typeof entry.titlesWon === 'number' && Number.isFinite(entry.titlesWon) && entry.titlesWon >= 0
        ? Math.floor(entry.titlesWon)
        : 0;
    const defeatedTeamIds = Array.isArray(entry.defeatedTeamIds)
      ? Array.from(new Set(entry.defeatedTeamIds.filter((id) => typeof id === 'string' && validIds.has(id))))
      : [];
    out[key] = { season, defeatedTeamIds, titlesWon };
  }
  return out;
}

const UNSAFE_PREF_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function sanitizeGamePrefsMap(saved?: unknown): Record<string, Record<string, unknown>> {
  if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return {};
  const out: Record<string, Record<string, unknown>> = {};
  for (const [gameKey, rawBucket] of Object.entries(saved as Record<string, unknown>)) {
    if (!gameKey || UNSAFE_PREF_KEYS.has(gameKey)) continue;
    if (!rawBucket || typeof rawBucket !== 'object' || Array.isArray(rawBucket)) continue;
    const cleanBucket: Record<string, unknown> = {};
    for (const [prefKey, prefVal] of Object.entries(rawBucket as Record<string, unknown>)) {
      if (!prefKey || UNSAFE_PREF_KEYS.has(prefKey) || prefVal === undefined) continue;
      cleanBucket[prefKey] = prefVal;
    }
    out[gameKey] = cleanBucket;
  }
  return out;
}

function mirrorGamePrefs(
  current: Record<string, Record<string, unknown>>,
  gameId: GameId,
  patch: Record<string, unknown>,
): Record<string, Record<string, unknown>> {
  return {
    ...current,
    [gameId]: {
      ...(current[gameId] ?? {}),
      ...patch,
    },
  };
}

function computeNextDailyStreak(
  state: Pick<
    GameStoreState,
    | 'dailyStreak'
    | 'bestDailyStreak'
    | 'lastActiveDate'
    | 'streakHistoryDates'
    | 'weeklyShieldWeekKey'
    | 'streakShields'
    | 'ownedProductIds'
    | 'vipPlanId'
    | 'entitlements'
  >,
  today: string,
): {
  dailyStreak: number;
  bestDailyStreak: number;
  lastActiveDate: string;
  streakHistoryDates: string[];
  weeklyShieldWeekKey: string | null;
  streakShields: number;
} {
  const nextHistory = state.streakHistoryDates.includes(today)
    ? state.streakHistoryDates
    : [...state.streakHistoryDates, today].sort().slice(-60);

  if (state.lastActiveDate === today) {
    const keptStreak = Math.max(1, state.dailyStreak);
    return {
      dailyStreak: keptStreak,
      bestDailyStreak: Math.max(state.bestDailyStreak, keptStreak),
      lastActiveDate: today,
      streakHistoryDates: nextHistory,
      weeklyShieldWeekKey: state.weeklyShieldWeekKey,
      streakShields: state.streakShields,
    };
  }

  const yesterday = getPreviousDateKey(today, 1);
  const twoDaysAgo = getPreviousDateKey(today, 2);
  let nextStreak = 1;
  let nextShieldWeekKey = state.weeklyShieldWeekKey;
  let nextStreakShields = state.streakShields;

  if (state.lastActiveDate === yesterday) {
    nextStreak = Math.max(1, state.dailyStreak + 1);
  } else if (state.lastActiveDate === twoDaysAgo && state.dailyStreak > 0) {
    const currentWeekKey = getIsoWeekKey(today);
    const effectiveShieldPlanId = getEffectiveShieldPlanId(
      state.ownedProductIds,
      state.vipPlanId,
      state.entitlements,
    );
    const allowance = getWeeklyShieldAllowance(effectiveShieldPlanId);
    const availableShields =
      state.weeklyShieldWeekKey !== currentWeekKey
        ? Math.max(state.streakShields, allowance)
        : state.streakShields;

    if (availableShields > 0) {
      // Escudo Semanal protege automaticamente dias pulados conforme a cota do plano
      nextStreak = state.dailyStreak + 1;
      nextShieldWeekKey = currentWeekKey;
      nextStreakShields = availableShields - 1;
    } else {
      nextStreak = 1;
    }
  }

  return {
    dailyStreak: nextStreak,
    bestDailyStreak: Math.max(state.bestDailyStreak, nextStreak),
    lastActiveDate: today,
    streakHistoryDates: nextHistory,
    weeklyShieldWeekKey: nextShieldWeekKey,
    streakShields: nextStreakShields,
  };
}

export const useGameStore = create<GameStoreState>()(
  persist(
    (set, get) => ({
      theme: 'bege',
      soundEnabled: true,
      sfxVolume: 0.8,
      musicVolume: 0.35,
      hapticsEnabled: true,
      soccerExtraTurnOnHit: false,
      soccerMatchFormat: '3goals',
      soccerAssistantMode: true,
      soccerCurveEnabled: true,
      soccerPlayerTeamId: 'bra',
      soccerChampionship: {},
      checkersVariant: 'br',
      battleshipAiTurnSeconds: 3,
      gridFormatMode: 'portrait',
      ludoPieceStyle: 'human',
      ludoHumans: 1,
      ludoBots: 3,
      ludoQuickMode: false,
      ludoFastMode: false,
      gamePrefs: {},
      favoriteGames: [],
      progress: createInitialProgressMap(),
      bonusStars: 0,
      spentStars: 0,
      lostStars: 0,
      unlockedItems: [...DEFAULT_UNLOCKED_IDS],
      equippedAvatarId: 'av-astro',
      equippedOutfitId: 'out-casual',
      equippedPetId: null,
      houseAvatarPos: DEFAULT_AVATAR_POS,
      housePetPos: DEFAULT_PET_POS,
      houseRoomTheme: 'day',

      // Fase 3 defaults
      energy: MAX_ENERGY,
      energyUpdatedAt: Date.now(),
      entitlements: { ...DEFAULT_ENTITLEMENTS },
      hintTokens: 3,
      lastFreeRefillDate: null,
      currentWinStreak: 0,
      bestWinStreak: 0,
      totalDefeats: 0,
      dailyStreak: 0,
      bestDailyStreak: 0,
      lastActiveDate: null,
      streakHistoryDates: [],
      weeklyShieldWeekKey: null,
      streakShields: DEFAULT_WEEKLY_SHIELDS,
      dailyChallengesCompletedTotal: 0,
      dailyProgress: createEmptyDailyProgress(getLocalDateKey()),
      claimedAchievementIds: [],
      unlockedFurniture: [...DEFAULT_UNLOCKED_FURNITURE_IDS],
      equippedFurniture: { ...DEFAULT_EQUIPPED_FURNITURE },

      // Fase 8 defaults
      privacyConsent: { choice: 'unset', updatedAt: null },
      vipPlanId: null,
      ownedProductIds: [],
      rewardedAdsLog: { ...DEFAULT_REWARDED_AD_LOG },
      lastVipDailyHintsDate: null,
      lastAnnualVipStarsYear: null,
      cloudVaultCode: null,
      lastCloudBackupAt: null,

      setTheme: (theme) => set({ theme }),
      toggleTheme: () =>
        set((state) => ({ theme: isDarkTheme(state.theme) ? 'bege' : 'dark' })),
      toggleSound: () =>
        set((state) => {
          const next = !state.soundEnabled;
          audioEngine.syncSettings(next, state.sfxVolume, state.musicVolume);
          return { soundEnabled: next };
        }),
      setSfxVolume: (volume) =>
        set((state) => {
          const clamped = Math.max(0, Math.min(1, volume));
          audioEngine.syncSettings(state.soundEnabled, clamped, state.musicVolume);
          return { sfxVolume: clamped };
        }),
      setMusicVolume: (volume) =>
        set((state) => {
          const clamped = Math.max(0, Math.min(1, volume));
          audioEngine.syncSettings(state.soundEnabled, state.sfxVolume, clamped);
          return { musicVolume: clamped };
        }),
      toggleHaptics: () =>
        set((state) => {
          const next = !state.hapticsEnabled;
          setHapticsEnabled(next);
          return { hapticsEnabled: next };
        }),
      setHapticsEnabledPref: (enabled) => {
        setHapticsEnabled(enabled);
        set({ hapticsEnabled: enabled });
      },
      toggleSoccerExtraTurn: () =>
        set((state) => {
          const next = !state.soccerExtraTurnOnHit;
          return {
            soccerExtraTurnOnHit: next,
            gamePrefs: mirrorGamePrefs(state.gamePrefs, 'soccer', { extraTurnOnHit: next }),
          };
        }),
      setSoccerMatchFormat: (format) =>
        set((state) => ({
          soccerMatchFormat: format,
          gamePrefs: mirrorGamePrefs(state.gamePrefs, 'soccer', { matchFormat: format }),
        })),
      setSoccerAssistantMode: (enabled) =>
        set((state) => ({
          soccerAssistantMode: enabled,
          gamePrefs: mirrorGamePrefs(state.gamePrefs, 'soccer', { assistantMode: enabled }),
        })),
      setSoccerCurveEnabled: (enabled) =>
        set((state) => ({
          soccerCurveEnabled: enabled,
          gamePrefs: mirrorGamePrefs(state.gamePrefs, 'soccer', { curveEnabled: enabled }),
        })),
      setSoccerPlayerTeamId: (teamId) =>
        set((state) => ({
          soccerPlayerTeamId: teamId,
          gamePrefs: mirrorGamePrefs(state.gamePrefs, 'soccer', { playerTeamId: teamId }),
        })),
      setCheckersVariant: (variant) =>
        set((state) => ({
          checkersVariant: variant,
          gamePrefs: mirrorGamePrefs(state.gamePrefs, 'checkers', { variant }),
        })),
      setBattleshipAiTurnSeconds: (seconds) =>
        set((state) => {
          const clamped = Math.max(1, Math.min(5, Math.round(seconds)));
          return {
            battleshipAiTurnSeconds: clamped,
            gamePrefs: mirrorGamePrefs(state.gamePrefs, 'battleship', { aiTurnSeconds: clamped }),
          };
        }),
      setGridFormatMode: (mode) =>
        set((state) => ({
          gridFormatMode: mode,
          gamePrefs: mirrorGamePrefs(
            mirrorGamePrefs(state.gamePrefs, 'arrows', { gridFormatMode: mode }),
            'battleship',
            { gridFormatMode: mode },
          ),
        })),
      setLudoPieceStyle: (style) =>
        set((state) => ({
          ludoPieceStyle: style,
          gamePrefs: mirrorGamePrefs(state.gamePrefs, 'ludo', { pieceStyle: style }),
        })),
      setLudoMatchCounts: (humans, bots) => {
        const h = Math.max(1, Math.min(4, Math.round(humans)));
        const maxBots = Math.min(3, 4 - h);
        const minBots = h === 1 ? 1 : 0;
        const b = Math.max(minBots, Math.min(maxBots, Math.round(bots)));
        set((state) => ({
          ludoHumans: h as 1 | 2 | 3 | 4,
          ludoBots: b as 0 | 1 | 2 | 3,
          gamePrefs: mirrorGamePrefs(state.gamePrefs, 'ludo', { humans: h, bots: b }),
        }));
      },
      setLudoQuickMode: (enabled) =>
        set((state) => ({
          ludoQuickMode: enabled,
          gamePrefs: mirrorGamePrefs(state.gamePrefs, 'ludo', { quickMode: enabled }),
        })),
      setLudoFastMode: (enabled) =>
        set((state) => ({
          ludoFastMode: enabled,
          gamePrefs: mirrorGamePrefs(state.gamePrefs, 'ludo', { fastMode: enabled }),
        })),
      getGamePref: <T,>(gameId: GameId, key: string, fallback: T): T => {
        const bucket = get().gamePrefs[gameId];
        if (!bucket || !Object.prototype.hasOwnProperty.call(bucket, key)) {
          return fallback;
        }
        const value = bucket[key];
        return value === undefined ? fallback : (value as T);
      },
      setGamePref: <T,>(gameId: GameId, key: string, value: T) => {
        if (!key || UNSAFE_PREF_KEYS.has(key)) return;
        set((state) => ({
          gamePrefs: {
            ...state.gamePrefs,
            [gameId]: {
              ...(state.gamePrefs[gameId] ?? {}),
              [key]: value,
            },
          },
        }));
      },
      patchGamePrefs: (gameId, patch) => {
        if (!patch || typeof patch !== 'object' || Array.isArray(patch)) return;
        const safeEntries: Record<string, unknown> = {};
        let hasEntries = false;
        for (const [key, value] of Object.entries(patch)) {
          if (!key || UNSAFE_PREF_KEYS.has(key) || value === undefined) continue;
          safeEntries[key] = value;
          hasEntries = true;
        }
        if (!hasEntries) return;
        set((state) => ({
          gamePrefs: {
            ...state.gamePrefs,
            [gameId]: {
              ...(state.gamePrefs[gameId] ?? {}),
              ...safeEntries,
            },
          },
        }));
      },
      toggleFavoriteGame: (gameId) =>
        set((state) => {
          const exists = state.favoriteGames.includes(gameId);
          return {
            favoriteGames: exists
              ? state.favoriteGames.filter((id) => id !== gameId)
              : [...state.favoriteGames, gameId],
          };
        }),

      completeLevel: (gameId, difficulty, earnedStars, score = 0) => {
        const nowMs = Date.now();
        const today = getLocalDateKey(new Date(nowMs));
        const current = get().progress[gameId][difficulty];
        const nextLevel = current.level + 1;

        set((state) => {
          const nextWinStreak = state.currentWinStreak + 1;
          const nextBestWinStreak = Math.max(state.bestWinStreak, nextWinStreak);

          const baseDaily =
            state.dailyProgress.dateKey === today
              ? state.dailyProgress
              : createEmptyDailyProgress(today);
          const isHard = difficulty === 'hard' || difficulty === 'extraHard';
          const gamesPlayedToday = baseDaily.gamesPlayedToday.includes(gameId)
            ? baseDaily.gamesPlayedToday
            : [...baseDaily.gamesPlayedToday, gameId];

          const dailyChallenge = getDailyChallengeForDate(today);
          const completedDailyChallengeNow =
            dailyChallenge.gameId === gameId && !baseDaily.dailyChallengeCompleted;

          const nextDailyProgress: DailyProgressState = {
            ...baseDaily,
            winsToday: baseDaily.winsToday + 1,
            hardWinsToday: baseDaily.hardWinsToday + (isHard ? 1 : 0),
            gamesPlayedToday,
            dailyChallengeCompleted:
              baseDaily.dailyChallengeCompleted || completedDailyChallengeNow,
          };

          const streakUpdate = computeNextDailyStreak(state, today);

          let nextBonusStars = state.bonusStars;
          let nextEnergy = state.energy;
          let nextEnergyUpdatedAt = state.energyUpdatedAt;
          let nextHintTokens = state.hintTokens;
          let nextDailyChallengesTotal = state.dailyChallengesCompletedTotal;

          if (completedDailyChallengeNow) {
            const synced = computeRegeneratedEnergy(state.energy, state.energyUpdatedAt, nowMs);
            nextBonusStars += dailyChallenge.rewardStars;
            nextEnergy = synced.energy + dailyChallenge.rewardEnergy;
            nextEnergyUpdatedAt = nextEnergy >= MAX_ENERGY ? nowMs : synced.updatedAt;
            nextHintTokens += dailyChallenge.rewardHints;
            nextDailyChallengesTotal += 1;
          }

          return {
            progress: {
              ...state.progress,
              [gameId]: {
                ...state.progress[gameId],
                [difficulty]: {
                  level: nextLevel,
                  wins: current.wins + 1,
                  stars: current.stars + Math.max(1, Math.min(6, earnedStars)),
                  bestScore: Math.max(current.bestScore, score),
                },
              },
            },
            bonusStars: nextBonusStars,
            energy: nextEnergy,
            energyUpdatedAt: nextEnergyUpdatedAt,
            hintTokens: nextHintTokens,
            currentWinStreak: nextWinStreak,
            bestWinStreak: nextBestWinStreak,
            dailyProgress: nextDailyProgress,
            dailyChallengesCompletedTotal: nextDailyChallengesTotal,
            ...streakUpdate,
          };
        });
        return nextLevel;
      },

      awardBonusStars: (amount) => {
        const valid = Math.max(0, Math.round(amount));
        if (valid <= 0) return get().bonusStars;
        let nextTotal = 0;
        set((state) => {
          nextTotal = state.bonusStars + valid;
          return { bonusStars: nextTotal };
        });
        return nextTotal;
      },

      recordSoccerChampionshipWin: (teamId, difficulty, opponentTeamId) => {
        const key = getSoccerChampionshipKey(teamId, difficulty);
        const totalOpponents = NATIONAL_TEAMS.filter((t) => t.id !== teamId).length;
        const current = get().soccerChampionship[key] ?? {
          season: 1,
          defeatedTeamIds: [],
          titlesWon: 0,
        };
        const updatedDefeated =
          opponentTeamId !== teamId && !current.defeatedTeamIds.includes(opponentTeamId)
            ? [...current.defeatedTeamIds, opponentTeamId]
            : [...current.defeatedTeamIds];

        if (updatedDefeated.length >= totalOpponents) {
          const bonus = SOCCER_CHAMPIONSHIP_BONUS[difficulty] ?? 8;
          const nextSeason = current.season + 1;
          const nextTitles = current.titlesWon + 1;
          set((state) => ({
            bonusStars: state.bonusStars + bonus,
            soccerChampionship: {
              ...state.soccerChampionship,
              [key]: {
                season: nextSeason,
                defeatedTeamIds: [],
                titlesWon: nextTitles,
              },
            },
          }));
          return {
            completedSeason: true,
            bonusStars: bonus,
            newSeason: nextSeason,
            defeatedCount: totalOpponents,
            titlesWon: nextTitles,
          };
        }

        set((state) => ({
          soccerChampionship: {
            ...state.soccerChampionship,
            [key]: {
              ...current,
              defeatedTeamIds: updatedDefeated,
            },
          },
        }));
        return {
          completedSeason: false,
          bonusStars: 0,
          newSeason: current.season,
          defeatedCount: updatedDefeated.length,
          titlesWon: current.titlesWon,
        };
      },

      // Política livre de punição: derrotas NUNCA subtraem estrelas
      recordDefeat: (_penalty = 0) => {
        set((prev) => ({
          totalDefeats: prev.totalDefeats + 1,
          currentWinStreak: 0,
        }));
        return 0;
      },

      buyCosmetic: (itemId) => {
        const item = getCosmeticById(itemId);
        if (!item) return { ok: false, reason: 'not_found' };

        const state = get();
        if (state.unlockedItems.includes(item.id)) {
          return { ok: false, reason: 'already_owned' };
        }
        if (item.exclusiveTo) {
          return { ok: false, reason: 'exclusive_required' };
        }

        const available = getAvailableStars(
          state.progress,
          state.spentStars,
          state.lostStars,
          state.bonusStars,
        );
        if (available < item.cost) {
          return { ok: false, reason: 'insufficient_stars' };
        }

        set((prev) => ({
          spentStars: prev.spentStars + item.cost,
          unlockedItems: [...prev.unlockedItems, item.id],
          equippedAvatarId: item.category === 'avatar' ? item.id : prev.equippedAvatarId,
          equippedOutfitId: item.category === 'outfit' ? item.id : prev.equippedOutfitId,
          equippedPetId: item.category === 'pet' ? item.id : prev.equippedPetId,
        }));
        return { ok: true };
      },

      equipCosmetic: (category, itemId) => {
        if (category === 'pet' && itemId === null) {
          set({ equippedPetId: null });
          return;
        }
        if (!itemId) return;
        const item = getCosmeticById(itemId);
        if (!item || item.category !== category) return;
        if (!get().unlockedItems.includes(itemId)) return;

        if (category === 'avatar') set({ equippedAvatarId: itemId });
        else if (category === 'outfit') set({ equippedOutfitId: itemId });
        else set({ equippedPetId: itemId });
      },

      setHouseAvatarPos: (pos) =>
        set((state) => ({
          houseAvatarPos: clampRoomPos({ ...state.houseAvatarPos, ...pos }, state.houseAvatarPos),
        })),

      setHousePetPos: (pos) =>
        set((state) => ({
          housePetPos: clampRoomPos({ ...state.housePetPos, ...pos }, state.housePetPos),
        })),

      setHouseRoomTheme: (themeId) => set({ houseRoomTheme: themeId }),

      resetHousePositions: () =>
        set({
          houseAvatarPos: DEFAULT_AVATAR_POS,
          housePetPos: DEFAULT_PET_POS,
        }),

      // ── Actions da Fase 3 ─────────────────────────────────────────────────

      syncEnergy: (nowMs = Date.now()) => {
        const state = get();
        if (state.entitlements.unlimitedEnergy) {
          return MAX_ENERGY;
        }
        const synced = computeRegeneratedEnergy(state.energy, state.energyUpdatedAt, nowMs);
        if (synced.energy !== state.energy || synced.updatedAt !== state.energyUpdatedAt) {
          set({ energy: synced.energy, energyUpdatedAt: synced.updatedAt });
        }
        return synced.energy;
      },

      consumeEnergyForNewMatch: (cost = ENERGY_COST_NEW_MATCH, nowMs = Date.now()) => {
        const state = get();
        if (state.entitlements.unlimitedEnergy) {
          return { ok: true, remaining: MAX_ENERGY };
        }
        const synced = computeRegeneratedEnergy(state.energy, state.energyUpdatedAt, nowMs);
        const safeCost = Math.max(0, Math.round(cost));

        if (synced.energy < safeCost) {
          if (synced.energy !== state.energy || synced.updatedAt !== state.energyUpdatedAt) {
            set({ energy: synced.energy, energyUpdatedAt: synced.updatedAt });
          }
          return { ok: false, remaining: synced.energy };
        }

        const remaining = synced.energy - safeCost;
        const nextUpdatedAt =
          synced.energy >= MAX_ENERGY && remaining < MAX_ENERGY ? nowMs : synced.updatedAt;
        set({ energy: remaining, energyUpdatedAt: nextUpdatedAt });
        return { ok: true, remaining };
      },

      addEnergy: (amount) => {
        const valid = Math.max(0, Math.round(amount));
        const nowMs = Date.now();
        const state = get();
        const synced = computeRegeneratedEnergy(state.energy, state.energyUpdatedAt, nowMs);
        if (valid <= 0) {
          if (synced.energy !== state.energy || synced.updatedAt !== state.energyUpdatedAt) {
            set({ energy: synced.energy, energyUpdatedAt: synced.updatedAt });
          }
          return synced.energy;
        }
        const nextEnergy = synced.energy + valid;
        const nextUpdatedAt = nextEnergy >= MAX_ENERGY ? nowMs : synced.updatedAt;
        set({ energy: nextEnergy, energyUpdatedAt: nextUpdatedAt });
        return nextEnergy;
      },

      exchangeStarsForEnergy: () => {
        const nowMs = Date.now();
        const state = get();
        const synced = computeRegeneratedEnergy(state.energy, state.energyUpdatedAt, nowMs);

        if (state.entitlements.unlimitedEnergy || synced.energy >= MAX_ENERGY) {
          if (synced.energy !== state.energy || synced.updatedAt !== state.energyUpdatedAt) {
            set({ energy: synced.energy, energyUpdatedAt: synced.updatedAt });
          }
          return { ok: false, reason: 'already_full' };
        }

        const available = getAvailableStars(
          state.progress,
          state.spentStars,
          state.lostStars,
          state.bonusStars,
        );
        if (available < ENERGY_STAR_EXCHANGE_COST) {
          return { ok: false, reason: 'insufficient_stars' };
        }

        const nextEnergy = synced.energy + ENERGY_STAR_EXCHANGE_AMOUNT;
        const nextUpdatedAt = nextEnergy >= MAX_ENERGY ? nowMs : synced.updatedAt;
        set((prev) => ({
          spentStars: prev.spentStars + ENERGY_STAR_EXCHANGE_COST,
          energy: nextEnergy,
          energyUpdatedAt: nextUpdatedAt,
        }));
        return { ok: true };
      },

      claimDailyFreeRefill: () => {
        const nowMs = Date.now();
        const today = getLocalDateKey(new Date(nowMs));
        const state = get();
        if (!rewardProvider.canOfferFreeDailyRefill(state.lastFreeRefillDate, today)) {
          return { ok: false, reason: 'already_claimed_today' };
        }
        const synced = computeRegeneratedEnergy(state.energy, state.energyUpdatedAt, nowMs);
        const nextEnergy = synced.energy + ENERGY_FREE_REFILL_AMOUNT;
        const nextUpdatedAt = nextEnergy >= MAX_ENERGY ? nowMs : synced.updatedAt;
        set({
          energy: nextEnergy,
          energyUpdatedAt: nextUpdatedAt,
          lastFreeRefillDate: today,
        });
        return { ok: true };
      },

      useHintToken: () => {
        const state = get();
        if (state.hintTokens <= 0) return false;
        set({ hintTokens: state.hintTokens - 1 });
        return true;
      },

      addHintTokens: (amount) => {
        const valid = Math.max(0, Math.round(amount));
        if (valid <= 0) return;
        set((prev) => ({ hintTokens: prev.hintTokens + valid }));
      },

      ensureDailyProgressFresh: (now = new Date()) => {
        const today = getLocalDateKey(now);
        const state = get();
        const updates: Partial<GameStoreState> = {};

        if (state.dailyProgress.dateKey !== today) {
          updates.dailyProgress = createEmptyDailyProgress(today);
        }

        if (state.dailyStreak > 0 && state.lastActiveDate && state.lastActiveDate !== today) {
          const yesterday = getPreviousDateKey(today, 1);
          const twoDaysAgo = getPreviousDateKey(today, 2);
          const currentWeekKey = getIsoWeekKey(today);
          const effectiveShieldPlanId = getEffectiveShieldPlanId(
            state.ownedProductIds,
            state.vipPlanId,
            state.entitlements,
          );
          const allowance = getWeeklyShieldAllowance(effectiveShieldPlanId);
          const availableShields =
            state.weeklyShieldWeekKey !== currentWeekKey
              ? Math.max(state.streakShields, allowance)
              : state.streakShields;
          const canUseWeeklyShield = state.lastActiveDate === twoDaysAgo && availableShields > 0;
          if (state.lastActiveDate !== yesterday && !canUseWeeklyShield) {
            updates.dailyStreak = 0;
          }
        }

        if (Object.keys(updates).length > 0) {
          set(updates);
        }
      },

      refreshRetention: (now = new Date()) => {
        const today = getLocalDateKey(now);
        const currentWeekKey = getIsoWeekKey(today);
        const state = get();
        const updates: Partial<GameStoreState> = {};

        if (state.dailyProgress.dateKey !== today) {
          updates.dailyProgress = createEmptyDailyProgress(today);
        }

        const effectiveShieldPlanId = getEffectiveShieldPlanId(
          state.ownedProductIds,
          state.vipPlanId,
          state.entitlements,
        );
        const weeklyAllowance = getWeeklyShieldAllowance(effectiveShieldPlanId);

        let availableShields = state.streakShields;
        if (state.weeklyShieldWeekKey !== currentWeekKey) {
          availableShields = Math.max(state.streakShields, weeklyAllowance);
          updates.weeklyShieldWeekKey = currentWeekKey;
          updates.streakShields = availableShields;
        }

        if (state.dailyStreak > 0 && state.lastActiveDate && state.lastActiveDate !== today) {
          const yesterday = getPreviousDateKey(today, 1);
          const twoDaysAgo = getPreviousDateKey(today, 2);
          const canUseWeeklyShield = state.lastActiveDate === twoDaysAgo && availableShields > 0;
          if (state.lastActiveDate !== yesterday && !canUseWeeklyShield) {
            updates.dailyStreak = 0;
          }
        }

        if (Object.keys(updates).length > 0) {
          set(updates);
        }
      },

      claimDailyMission: (missionId) => {
        const nowMs = Date.now();
        const today = getLocalDateKey(new Date(nowMs));
        const state = get();
        const daily =
          state.dailyProgress.dateKey === today
            ? state.dailyProgress
            : createEmptyDailyProgress(today);

        const mission = getDailyMissionsForDate(today).find((m) => m.id === missionId);
        if (!mission) return { ok: false, stars: 0, energy: 0 };
        if (daily.claimedMissionIds.includes(mission.id)) {
          return { ok: false, stars: 0, energy: 0 };
        }
        if (mission.getProgress(daily) < mission.target) {
          return { ok: false, stars: 0, energy: 0 };
        }

        const synced = computeRegeneratedEnergy(state.energy, state.energyUpdatedAt, nowMs);
        const nextEnergy = synced.energy + mission.rewardEnergy;
        const nextUpdatedAt = nextEnergy >= MAX_ENERGY ? nowMs : synced.updatedAt;

        set((prev) => ({
          bonusStars: prev.bonusStars + mission.rewardStars,
          energy: nextEnergy,
          energyUpdatedAt: nextUpdatedAt,
          dailyProgress: {
            ...daily,
            claimedMissionIds: [...daily.claimedMissionIds, mission.id],
          },
        }));

        return { ok: true, stars: mission.rewardStars, energy: mission.rewardEnergy };
      },

      claimDailyChest: () => {
        const nowMs = Date.now();
        const today = getLocalDateKey(new Date(nowMs));
        const state = get();
        const daily =
          state.dailyProgress.dateKey === today
            ? state.dailyProgress
            : createEmptyDailyProgress(today);

        if (daily.chestClaimed) {
          return { ok: false, stars: 0, energy: 0, hints: 0 };
        }

        const missions = getDailyMissionsForDate(today);
        const allCompleted = missions.every((m) => m.getProgress(daily) >= m.target);
        if (!allCompleted) {
          return { ok: false, stars: 0, energy: 0, hints: 0 };
        }

        const synced = computeRegeneratedEnergy(state.energy, state.energyUpdatedAt, nowMs);
        const nextEnergy = synced.energy + DAILY_CHEST_REWARD.energy;
        const nextUpdatedAt = nextEnergy >= MAX_ENERGY ? nowMs : synced.updatedAt;

        set((prev) => ({
          bonusStars: prev.bonusStars + DAILY_CHEST_REWARD.stars,
          energy: nextEnergy,
          energyUpdatedAt: nextUpdatedAt,
          hintTokens: prev.hintTokens + DAILY_CHEST_REWARD.hints,
          dailyProgress: {
            ...daily,
            chestClaimed: true,
          },
        }));

        return {
          ok: true,
          stars: DAILY_CHEST_REWARD.stars,
          energy: DAILY_CHEST_REWARD.energy,
          hints: DAILY_CHEST_REWARD.hints,
        };
      },

      claimAchievement: (achievementId) => {
        const state = get();
        const spec = ACHIEVEMENTS_CATALOG.find((a) => a.id === achievementId);
        if (!spec) return { ok: false, stars: 0, energy: 0 };
        if (state.claimedAchievementIds.includes(spec.id)) {
          return { ok: false, stars: 0, energy: 0 };
        }
        const ctx = buildAchievementContext(state);
        if (spec.getProgress(ctx) < spec.target) {
          return { ok: false, stars: 0, energy: 0 };
        }

        const rewardEnergy = spec.rewardEnergy ?? 0;
        const nowMs = Date.now();
        const synced = computeRegeneratedEnergy(state.energy, state.energyUpdatedAt, nowMs);
        const nextEnergy = synced.energy + rewardEnergy;
        const nextUpdatedAt = nextEnergy >= MAX_ENERGY ? nowMs : synced.updatedAt;

        set((prev) => ({
          bonusStars: prev.bonusStars + spec.rewardStars,
          energy: nextEnergy,
          energyUpdatedAt: nextUpdatedAt,
          claimedAchievementIds: [...prev.claimedAchievementIds, spec.id],
        }));

        return { ok: true, stars: spec.rewardStars, energy: rewardEnergy };
      },

      buyFurniture: (itemId) => {
        const item = getFurnitureById(itemId);
        if (!item) return { ok: false, reason: 'not_found' };

        const state = get();
        if (state.unlockedFurniture.includes(item.id)) {
          return { ok: false, reason: 'already_owned' };
        }
        if (item.exclusiveTo) {
          return { ok: false, reason: 'exclusive_required' };
        }

        const available = getAvailableStars(
          state.progress,
          state.spentStars,
          state.lostStars,
          state.bonusStars,
        );
        if (available < item.cost) {
          return { ok: false, reason: 'insufficient_stars' };
        }

        set((prev) => ({
          spentStars: prev.spentStars + item.cost,
          unlockedFurniture: [...prev.unlockedFurniture, item.id],
          equippedFurniture: {
            ...prev.equippedFurniture,
            [item.slot]: item.id,
          },
        }));
        return { ok: true };
      },

      equipFurniture: (slot, itemId) => {
        if (itemId === null) {
          set((prev) => ({
            equippedFurniture: {
              ...prev.equippedFurniture,
              [slot]: null,
            },
          }));
          return;
        }
        const item = getFurnitureById(itemId);
        if (!item || item.slot !== slot) return;
        if (!get().unlockedFurniture.includes(item.id)) return;

        set((prev) => ({
          equippedFurniture: {
            ...prev.equippedFurniture,
            [slot]: item.id,
          },
        }));
      },

      // ── Actions da Fase 8 ─────────────────────────────────────────────────

      setPrivacyConsent: (choice) => {
        set({
          privacyConsent: {
            choice,
            updatedAt: new Date().toISOString(),
          },
        });
        try {
          void rewardProvider.initializeAds({ consent: choice });
        } catch {
          // Ignore initialization errors when offline or in restricted WebViews
        }
      },

      applyPurchasedProduct: (productId) => {
        const product = getProductById(productId);
        if (!product) return { ok: false };

        const nowMs = Date.now();
        const state = get();
        const alreadyInOwned = state.ownedProductIds.includes(product.id);

        if (product.grantsFounderKit) {
          if (alreadyInOwned || state.entitlements.founderKitOwned) {
            return { ok: true, alreadyOwned: true };
          }
          set((prev) => ({
            ownedProductIds: prev.ownedProductIds.includes(product.id)
              ? prev.ownedProductIds
              : [...prev.ownedProductIds, product.id],
            entitlements: {
              ...prev.entitlements,
              founderKitOwned: true,
            },
            bonusStars: prev.bonusStars + product.starsBonus,
            hintTokens: prev.hintTokens + product.hintsBonus,
          }));
          return { ok: true };
        }

        if (product.grantsVip && isVipPlanId(product.id)) {
          const currentYear = new Date(nowMs).getFullYear();
          const currentPlan =
            state.vipPlanId ??
            (isVipPlanId(state.entitlements.activePlanId)
              ? state.entitlements.activePlanId
              : null);
          const isNewAnnualYear =
            product.id === 'vip_annual' && state.lastAnnualVipStarsYear !== currentYear;
          if (
            alreadyInOwned &&
            currentPlan !== null &&
            VIP_PLAN_RANK[currentPlan] >= VIP_PLAN_RANK[product.id] &&
            !isNewAnnualYear
          ) {
            return { ok: true, alreadyOwned: true };
          }
          const nextPlanId = pickHigherVipPlan(currentPlan, product.id) ?? product.id;
          set((prev) => {
            const nextOwned = prev.ownedProductIds.includes(product.id)
              ? prev.ownedProductIds
              : [...prev.ownedProductIds, product.id];
            const nextEntitlements: Entitlements = {
              ...prev.entitlements,
              tier: 'vip',
              adFree: true,
              unlimitedEnergy: true,
              activePlanId: nextPlanId,
            };
            const nextUnlockedItems = appendUnique(
              prev.unlockedItems,
              getUnlockedExclusiveCosmetics(nextOwned, nextPlanId, nextEntitlements),
            );
            const nextUnlockedFurniture = appendUnique(
              prev.unlockedFurniture,
              getUnlockedExclusiveFurniture(nextOwned, nextPlanId, nextEntitlements),
            );
            const grantAnnualBonus =
              product.id === 'vip_annual' && prev.lastAnnualVipStarsYear !== currentYear;

            return {
              ownedProductIds: nextOwned,
              vipPlanId: nextPlanId,
              entitlements: nextEntitlements,
              unlockedItems: nextUnlockedItems,
              unlockedFurniture: nextUnlockedFurniture,
              bonusStars: grantAnnualBonus
                ? prev.bonusStars + VIP_ANNUAL_STARS_BONUS
                : prev.bonusStars,
              lastAnnualVipStarsYear: grantAnnualBonus
                ? currentYear
                : prev.lastAnnualVipStarsYear,
              streakShields:
                product.id === 'vip_annual'
                  ? Math.max(prev.streakShields, VIP_ANNUAL_WEEKLY_SHIELDS)
                  : prev.streakShields,
              energy: Math.max(prev.energy, MAX_ENERGY),
              energyUpdatedAt: nowMs,
            };
          });
          get().claimVipDailyHints();
          return { ok: true };
        }

        // Consumíveis (pacotes de estrelas)
        set((prev) => ({
          bonusStars: prev.bonusStars + product.starsBonus,
          hintTokens: prev.hintTokens + product.hintsBonus,
        }));
        return { ok: true };
      },

      applyRestoredPurchases: (productIds) => {
        const nowMs = Date.now();
        const validRestorable: ProductId[] = [];
        let highestVip: VipPlanId | null = null;
        let hasFounderKit = false;

        for (const id of productIds) {
          const def = getProductById(id);
          if (!def || def.consumable) continue;
          if (!validRestorable.includes(def.id)) {
            validRestorable.push(def.id);
          }
          if (def.grantsVip && isVipPlanId(def.id)) {
            highestVip = pickHigherVipPlan(highestVip, def.id);
          }
          if (def.grantsFounderKit) {
            hasFounderKit = true;
          }
        }

        if (validRestorable.length === 0) return [];
        const currentYear = new Date(nowMs).getFullYear();

        set((prev) => {
          const mergedOwned = Array.from(new Set([...prev.ownedProductIds, ...validRestorable]));
          const existingVip =
            prev.vipPlanId ??
            (isVipPlanId(prev.entitlements.activePlanId)
              ? prev.entitlements.activePlanId
              : null);
          const nextVip = pickHigherVipPlan(existingVip, highestVip);
          const nextEntitlements: Entitlements = {
            ...prev.entitlements,
          };
          if (prev.entitlements.founderKitOwned || hasFounderKit) {
            nextEntitlements.founderKitOwned = true;
          }
          if (nextVip) {
            nextEntitlements.tier = 'vip';
            nextEntitlements.adFree = true;
            nextEntitlements.unlimitedEnergy = true;
            nextEntitlements.activePlanId = nextVip;
          }

          const hasAnnual = hasProductOrPlan(mergedOwned, nextVip, nextEntitlements, 'vip_annual');
          const grantAnnualBonus = hasAnnual && prev.lastAnnualVipStarsYear !== currentYear;

          return {
            ownedProductIds: mergedOwned,
            vipPlanId: nextVip,
            entitlements: nextEntitlements,
            unlockedItems: appendUnique(
              prev.unlockedItems,
              getUnlockedExclusiveCosmetics(mergedOwned, nextVip, nextEntitlements),
            ),
            unlockedFurniture: appendUnique(
              prev.unlockedFurniture,
              getUnlockedExclusiveFurniture(mergedOwned, nextVip, nextEntitlements),
            ),
            bonusStars: grantAnnualBonus
              ? prev.bonusStars + VIP_ANNUAL_STARS_BONUS
              : prev.bonusStars,
            lastAnnualVipStarsYear: grantAnnualBonus
              ? currentYear
              : prev.lastAnnualVipStarsYear,
            streakShields: hasAnnual
              ? Math.max(prev.streakShields, VIP_ANNUAL_WEEKLY_SHIELDS)
              : prev.streakShields,
            energy: nextVip ? Math.max(prev.energy, MAX_ENERGY) : prev.energy,
            energyUpdatedAt: nextVip ? nowMs : prev.energyUpdatedAt,
          };
        });

        if (highestVip) {
          get().claimVipDailyHints();
        }
        return validRestorable;
      },

      claimRewardedAdBonus: (placement, amount) => {
        const nowMs = Date.now();
        const today = getLocalDateKey(new Date(nowMs));
        const state = get();
        const baseLog =
          state.rewardedAdsLog.date === today
            ? state.rewardedAdsLog
            : { date: today, energyCount: 0, hintsCount: 0, lastAdAt: state.rewardedAdsLog.lastAdAt };

        const updatedLog: RewardedAdLog = {
          date: today,
          energyCount: placement === 'energy' ? baseLog.energyCount + 1 : baseLog.energyCount,
          hintsCount: placement === 'hints' ? baseLog.hintsCount + 1 : baseLog.hintsCount,
          lastAdAt: nowMs,
        };

        if (placement === 'energy') {
          const bonus =
            typeof amount === 'number' && Number.isFinite(amount) && amount > 0
              ? Math.round(amount)
              : REWARDED_ENERGY_BONUS;
          const synced = computeRegeneratedEnergy(state.energy, state.energyUpdatedAt, nowMs);
          const cap = Math.max(synced.energy, MAX_ENERGY + REWARDED_ENERGY_BONUS);
          const nextEnergy = Math.min(cap, synced.energy + bonus);
          const added = Math.max(0, nextEnergy - synced.energy);
          set({
            energy: nextEnergy,
            energyUpdatedAt: nextEnergy >= MAX_ENERGY ? nowMs : synced.updatedAt,
            rewardedAdsLog: updatedLog,
          });
          return { added, updatedLog };
        }

        if (placement === 'hints') {
          const bonus =
            typeof amount === 'number' && Number.isFinite(amount) && amount > 0
              ? Math.round(amount)
              : REWARDED_HINTS_BONUS;
          set((prev) => ({
            hintTokens: prev.hintTokens + bonus,
            rewardedAdsLog: updatedLog,
          }));
          return { added: bonus, updatedLog };
        }

        const starsBonus =
          typeof amount === 'number' && Number.isFinite(amount) && amount > 0
            ? Math.round(amount)
            : 0;
        set((prev) => ({
          bonusStars: prev.bonusStars + starsBonus,
          rewardedAdsLog: updatedLog,
        }));
        return { added: starsBonus, updatedLog };
      },

      claimVipDailyHints: () => {
        const state = get();
        const effectivePlanId = getEffectiveHintsPlanId(
          state.ownedProductIds,
          state.vipPlanId,
          state.entitlements,
        );
        const bonus = getVipDailyHintsBonus(effectivePlanId);
        if (bonus <= 0) return 0;
        const today = getLocalDateKey();
        if (state.lastVipDailyHintsDate === today) return 0;
        set((prev) => ({
          hintTokens: prev.hintTokens + bonus,
          lastVipDailyHintsDate: today,
        }));
        return bonus;
      },

      // ── Actions de Backup & Cofre (v5.1.0) ───────────────────────────────

      exportBackupSnapshot: () => {
        const state = get();
        const progressCopy: Record<string, Record<string, PortableBackupProgressRecord>> = {};
        for (const [gameId, diffs] of Object.entries(state.progress)) {
          progressCopy[gameId] = {
            easy: { ...diffs.easy },
            normal: { ...diffs.normal },
            hard: { ...diffs.hard },
            extraHard: { ...diffs.extraHard },
          };
        }
        const gamePrefsCopy: Record<string, Record<string, unknown>> = {};
        for (const [gameKey, bucket] of Object.entries(state.gamePrefs)) {
          gamePrefsCopy[gameKey] = { ...bucket };
        }
        return {
          schemaVersion: 2,
          exportedAt: new Date().toISOString(),
          appVersion: APP_VERSION,
          progress: progressCopy,
          bonusStars: state.bonusStars,
          spentStars: state.spentStars,
          hintTokens: state.hintTokens,
          unlockedItems: [...state.unlockedItems],
          unlockedFurniture: [...state.unlockedFurniture],
          equippedAvatarId: state.equippedAvatarId,
          equippedOutfitId: state.equippedOutfitId,
          equippedPetId: state.equippedPetId,
          equippedFurniture: { ...state.equippedFurniture },
          houseRoomTheme: state.houseRoomTheme,
          dailyStreak: state.dailyStreak,
          bestDailyStreak: state.bestDailyStreak,
          streakShields: state.streakShields,
          claimedAchievementIds: [...state.claimedAchievementIds],
          ownedProductIds: [...state.ownedProductIds],
          vipPlanId: state.vipPlanId,
          entitlements: { ...state.entitlements },
          favoriteGames: [...state.favoriteGames],
          gamePrefs: gamePrefsCopy,
          lastAnnualVipStarsYear: state.lastAnnualVipStarsYear,
        };
      },

      importBackupSnapshot: (snapshot, mode = 'merge') => {
        let result: ImportBackupResult = {
          ok: true,
          restoredCosmetics: 0,
          restoredFurniture: 0,
          restoredProducts: 0,
        };
        const diffs: Difficulty[] = ['easy', 'normal', 'hard', 'extraHard'];
        const validGameIds = new Set<GameId>(ALL_GAME_IDS);

        set((prev) => {
          const incomingOwned = sanitizeOwnedProductIds(snapshot.ownedProductIds);
          const incomingEntitlements = sanitizeEntitlements(snapshot.entitlements);
          const incomingVipPlan = isVipPlanId(snapshot.vipPlanId)
            ? snapshot.vipPlanId
            : (incomingEntitlements.activePlanId ?? null);
          const incomingAnnualYear = sanitizeAnnualYear(snapshot.lastAnnualVipStarsYear);
          const incomingClaimedAch = sanitizeClaimedAchievements(snapshot.claimedAchievementIds);
          const incomingFavorites = Array.isArray(snapshot.favoriteGames)
            ? Array.from(
                new Set(
                  snapshot.favoriteGames.filter((id): id is GameId =>
                    validGameIds.has(id as GameId),
                  ),
                ),
              )
            : [];
          const incomingPrefs = sanitizeGamePrefsMap(snapshot.gamePrefs);
          const incomingTheme = HOUSE_ROOM_THEMES.some((t) => t.id === snapshot.houseRoomTheme)
            ? (snapshot.houseRoomTheme as HouseRoomThemeId)
            : null;

          if (mode === 'replace') {
            const nextProgress = mergeProgress(snapshot.progress as Partial<ProgressMap>);
            const nextOwned = incomingOwned;
            const nextVipPlan = incomingVipPlan;
            const nextEntitlements: Entitlements = {
              ...incomingEntitlements,
            };
            if (nextVipPlan) {
              nextEntitlements.tier = 'vip';
              nextEntitlements.adFree = true;
              nextEntitlements.unlimitedEnergy = true;
              nextEntitlements.activePlanId = nextVipPlan;
            }
            const nextUnlockedItems = appendUnique(
              mergeUnlockedItems(snapshot.unlockedItems),
              getUnlockedExclusiveCosmetics(nextOwned, nextVipPlan, nextEntitlements),
            );
            const nextUnlockedFurniture = appendUnique(
              mergeUnlockedFurniture(snapshot.unlockedFurniture),
              getUnlockedExclusiveFurniture(nextOwned, nextVipPlan, nextEntitlements),
            );
            const nextBonusStars = sanitizeNonNegInt(snapshot.bonusStars);
            const totalEarned = getTotalEarnedStars(nextProgress, nextBonusStars);
            const nextSpentStars = Math.min(totalEarned, sanitizeNonNegInt(snapshot.spentStars));
            const nextDailyStreak = sanitizeNonNegInt(snapshot.dailyStreak);
            const nextBestDailyStreak = Math.max(
              nextDailyStreak,
              sanitizeNonNegInt(snapshot.bestDailyStreak),
            );

            result = {
              ok: true,
              restoredCosmetics: nextUnlockedItems.length,
              restoredFurniture: nextUnlockedFurniture.length,
              restoredProducts: nextOwned.length,
            };

            return {
              progress: nextProgress,
              bonusStars: nextBonusStars,
              spentStars: nextSpentStars,
              lostStars: 0,
              hintTokens: sanitizeNonNegInt(snapshot.hintTokens),
              unlockedItems: nextUnlockedItems,
              unlockedFurniture: nextUnlockedFurniture,
              equippedAvatarId: nextUnlockedItems.includes(snapshot.equippedAvatarId)
                ? snapshot.equippedAvatarId
                : 'av-astro',
              equippedOutfitId: nextUnlockedItems.includes(snapshot.equippedOutfitId)
                ? snapshot.equippedOutfitId
                : 'out-casual',
              equippedPetId:
                snapshot.equippedPetId && nextUnlockedItems.includes(snapshot.equippedPetId)
                  ? snapshot.equippedPetId
                  : null,
              equippedFurniture: mergeEquippedFurniture(
                snapshot.equippedFurniture as Partial<Record<FurnitureSlot, string | null>>,
                nextUnlockedFurniture,
              ),
              houseRoomTheme: incomingTheme ?? 'day',
              dailyStreak: nextDailyStreak,
              bestDailyStreak: nextBestDailyStreak,
              streakShields: sanitizeNonNegInt(snapshot.streakShields, DEFAULT_WEEKLY_SHIELDS),
              claimedAchievementIds: incomingClaimedAch,
              ownedProductIds: nextOwned,
              vipPlanId: nextVipPlan,
              entitlements: nextEntitlements,
              favoriteGames: incomingFavorites,
              gamePrefs: incomingPrefs,
              lastAnnualVipStarsYear: incomingAnnualYear,
              privacyConsent: prev.privacyConsent,
            };
          }

          // Modo 'merge' (padrão)
          const mergedProgress = mergeProgress(prev.progress);
          const incomingProgress = snapshot.progress ?? {};
          for (const g of ALL_GAME_IDS) {
            const incomingGame = incomingProgress[g];
            if (!incomingGame || typeof incomingGame !== 'object') continue;
            for (const d of diffs) {
              const rec = incomingGame[d];
              if (!rec || typeof rec !== 'object') continue;
              const cur = mergedProgress[g][d];
              mergedProgress[g][d] = {
                level: Math.max(cur.level, sanitizeNonNegInt(rec.level, 1)),
                wins: Math.max(cur.wins, sanitizeNonNegInt(rec.wins)),
                stars: Math.max(cur.stars, sanitizeNonNegInt(rec.stars)),
                bestScore: Math.max(cur.bestScore, sanitizeNonNegInt(rec.bestScore)),
              };
            }
          }

          const prevOwnedSet = new Set(prev.ownedProductIds);
          const nextOwned = Array.from(new Set([...prev.ownedProductIds, ...incomingOwned]));
          const nextVipPlan = pickHigherVipPlan(prev.vipPlanId, incomingVipPlan);
          const nextEntitlements: Entitlements = {
            tier:
              prev.entitlements.tier === 'vip' ||
              incomingEntitlements.tier === 'vip' ||
              nextVipPlan !== null
                ? 'vip'
                : 'free',
            unlimitedEnergy:
              prev.entitlements.unlimitedEnergy ||
              incomingEntitlements.unlimitedEnergy ||
              nextVipPlan !== null,
            adFree:
              prev.entitlements.adFree || incomingEntitlements.adFree || nextVipPlan !== null,
          };
          if (nextVipPlan) {
            nextEntitlements.activePlanId = nextVipPlan;
          }
          if (prev.entitlements.founderKitOwned || incomingEntitlements.founderKitOwned) {
            nextEntitlements.founderKitOwned = true;
          }

          const prevUnlockedItemsSet = new Set(prev.unlockedItems);
          const nextUnlockedItems = appendUnique(
            [...prev.unlockedItems, ...mergeUnlockedItems(snapshot.unlockedItems)],
            getUnlockedExclusiveCosmetics(nextOwned, nextVipPlan, nextEntitlements),
          );
          const prevUnlockedFurnitureSet = new Set(prev.unlockedFurniture);
          const nextUnlockedFurniture = appendUnique(
            [...prev.unlockedFurniture, ...mergeUnlockedFurniture(snapshot.unlockedFurniture)],
            getUnlockedExclusiveFurniture(nextOwned, nextVipPlan, nextEntitlements),
          );

          const nextBonusStars = Math.max(
            prev.bonusStars,
            sanitizeNonNegInt(snapshot.bonusStars),
          );
          const totalEarned = getTotalEarnedStars(mergedProgress, nextBonusStars);
          const nextSpentStars = Math.min(
            totalEarned,
            Math.max(prev.spentStars, sanitizeNonNegInt(snapshot.spentStars)),
          );
          const nextDailyStreak = Math.max(
            prev.dailyStreak,
            sanitizeNonNegInt(snapshot.dailyStreak),
          );
          const nextBestDailyStreak = Math.max(
            prev.bestDailyStreak,
            nextDailyStreak,
            sanitizeNonNegInt(snapshot.bestDailyStreak),
          );
          const nextStreakShields = Math.max(
            prev.streakShields,
            sanitizeNonNegInt(snapshot.streakShields),
          );
          const nextLastAnnualYear =
            prev.lastAnnualVipStarsYear !== null && incomingAnnualYear !== null
              ? Math.max(prev.lastAnnualVipStarsYear, incomingAnnualYear)
              : (prev.lastAnnualVipStarsYear ?? incomingAnnualYear);

          const mergedGamePrefs: Record<string, Record<string, unknown>> = { ...prev.gamePrefs };
          for (const [gameKey, bucket] of Object.entries(incomingPrefs)) {
            mergedGamePrefs[gameKey] = {
              ...(mergedGamePrefs[gameKey] ?? {}),
              ...bucket,
            };
          }

          const mergedFurnitureCandidate: Partial<Record<FurnitureSlot, string | null>> = {
            ...prev.equippedFurniture,
          };
          for (const { id: slot } of FURNITURE_SLOTS) {
            const incomingItem = snapshot.equippedFurniture?.[slot];
            if (typeof incomingItem === 'string' && nextUnlockedFurniture.includes(incomingItem)) {
              mergedFurnitureCandidate[slot] = incomingItem;
            }
          }

          result = {
            ok: true,
            restoredCosmetics: nextUnlockedItems.filter((id) => !prevUnlockedItemsSet.has(id))
              .length,
            restoredFurniture: nextUnlockedFurniture.filter(
              (id) => !prevUnlockedFurnitureSet.has(id),
            ).length,
            restoredProducts: nextOwned.filter((id) => !prevOwnedSet.has(id)).length,
          };

          return {
            progress: mergedProgress,
            bonusStars: nextBonusStars,
            spentStars: nextSpentStars,
            hintTokens: Math.max(prev.hintTokens, sanitizeNonNegInt(snapshot.hintTokens)),
            unlockedItems: nextUnlockedItems,
            unlockedFurniture: nextUnlockedFurniture,
            equippedAvatarId: nextUnlockedItems.includes(snapshot.equippedAvatarId)
              ? snapshot.equippedAvatarId
              : prev.equippedAvatarId,
            equippedOutfitId: nextUnlockedItems.includes(snapshot.equippedOutfitId)
              ? snapshot.equippedOutfitId
              : prev.equippedOutfitId,
            equippedPetId:
              snapshot.equippedPetId && nextUnlockedItems.includes(snapshot.equippedPetId)
                ? snapshot.equippedPetId
                : prev.equippedPetId,
            equippedFurniture: mergeEquippedFurniture(
              mergedFurnitureCandidate,
              nextUnlockedFurniture,
            ),
            houseRoomTheme: incomingTheme ?? prev.houseRoomTheme,
            dailyStreak: nextDailyStreak,
            bestDailyStreak: nextBestDailyStreak,
            streakShields: nextStreakShields,
            claimedAchievementIds: Array.from(
              new Set([...prev.claimedAchievementIds, ...incomingClaimedAch]),
            ),
            ownedProductIds: nextOwned,
            vipPlanId: nextVipPlan,
            entitlements: nextEntitlements,
            favoriteGames: Array.from(new Set([...prev.favoriteGames, ...incomingFavorites])),
            gamePrefs: mergedGamePrefs,
            lastAnnualVipStarsYear: nextLastAnnualYear,
            privacyConsent: prev.privacyConsent,
          };
        });

        return result;
      },

      setCloudVaultMeta: (code, lastBackupAt) =>
        set((prev) => ({
          cloudVaultCode: sanitizeOptionalString(code),
          lastCloudBackupAt:
            lastBackupAt === undefined
              ? prev.lastCloudBackupAt
              : sanitizeOptionalString(lastBackupAt),
        })),

      // Compras, VIP, exclusivos, cofre e consentimento LGPD são preservados ao zerar o progresso
      resetProgress: () =>
        set((prev) => {
          const preservedItems = appendUnique(
            DEFAULT_UNLOCKED_IDS,
            getUnlockedExclusiveCosmetics(prev.ownedProductIds, prev.vipPlanId, prev.entitlements),
          );
          const preservedFurniture = appendUnique(
            DEFAULT_UNLOCKED_FURNITURE_IDS,
            getUnlockedExclusiveFurniture(prev.ownedProductIds, prev.vipPlanId, prev.entitlements),
          );
          const effectiveShieldPlanId = getEffectiveShieldPlanId(
            prev.ownedProductIds,
            prev.vipPlanId,
            prev.entitlements,
          );
          return {
            progress: createInitialProgressMap(),
            soccerChampionship: {},
            bonusStars: 0,
            spentStars: 0,
            lostStars: 0,
            unlockedItems: preservedItems,
            equippedAvatarId: 'av-astro',
            equippedOutfitId: 'out-casual',
            equippedPetId: null,
            houseAvatarPos: DEFAULT_AVATAR_POS,
            housePetPos: DEFAULT_PET_POS,
            energy: MAX_ENERGY,
            energyUpdatedAt: Date.now(),
            hintTokens: 3,
            lastFreeRefillDate: null,
            currentWinStreak: 0,
            bestWinStreak: 0,
            totalDefeats: 0,
            dailyStreak: 0,
            bestDailyStreak: 0,
            lastActiveDate: null,
            streakHistoryDates: [],
            weeklyShieldWeekKey: null,
            streakShields: getWeeklyShieldAllowance(effectiveShieldPlanId),
            dailyChallengesCompletedTotal: 0,
            dailyProgress: createEmptyDailyProgress(getLocalDateKey()),
            claimedAchievementIds: [],
            unlockedFurniture: preservedFurniture,
            equippedFurniture: { ...DEFAULT_EQUIPPED_FURNITURE },
            rewardedAdsLog: { ...DEFAULT_REWARDED_AD_LOG },
          };
        }),
    }),
    {
      name: 'offline-arcade-storage-v1',
      merge: (persistedState, currentState) => {
        const typed = persistedState as Partial<GameStoreState> | undefined;
        const nowMs = Date.now();
        const today = getLocalDateKey(new Date(nowMs));

        const validTheme: ThemeMode =
          typed?.theme === 'bege' ||
          typed?.theme === 'light' ||
          typed?.theme === 'dark' ||
          typed?.theme === 'graphite'
            ? typed.theme
            : 'bege';
        const savedSeconds = typed?.battleshipAiTurnSeconds;
        const validAiSeconds =
          typeof savedSeconds === 'number' && Number.isFinite(savedSeconds)
            ? Math.max(1, Math.min(5, Math.round(savedSeconds)))
            : 3;
        const validSfx =
          typeof typed?.sfxVolume === 'number' && Number.isFinite(typed.sfxVolume)
            ? Math.max(0, Math.min(1, typed.sfxVolume))
            : 0.8;
        const validMusic =
          typeof typed?.musicVolume === 'number' && Number.isFinite(typed.musicVolume)
            ? Math.max(0, Math.min(1, typed.musicVolume))
            : 0.35;
        const validFormat: SoccerMatchFormat =
          typed?.soccerMatchFormat === '5goals' || typed?.soccerMatchFormat === '3min'
            ? typed.soccerMatchFormat
            : '3goals';
        const validGridFormat: GridFormatMode =
          typed?.gridFormatMode === 'square' ? 'square' : 'portrait';
        const validCheckersVariant: CheckersVariant =
          typed?.checkersVariant === 'us' ? 'us' : 'br';
        const validGameIds = new Set<GameId>(ALL_GAME_IDS);
        const validFavorites = Array.isArray(typed?.favoriteGames)
          ? Array.from(
              new Set(typed.favoriteGames.filter((id): id is GameId => validGameIds.has(id))),
            )
          : [];
        const mergedProgress = mergeProgress(typed?.progress);
        const validBonusStars =
          typeof typed?.bonusStars === 'number' && Number.isFinite(typed.bonusStars)
            ? Math.max(0, Math.round(typed.bonusStars))
            : 0;
        const unlockedItems = mergeUnlockedItems(typed?.unlockedItems);
        const totalEarned = getTotalEarnedStars(mergedProgress, validBonusStars);
        const validSpentStars =
          typeof typed?.spentStars === 'number' && Number.isFinite(typed.spentStars)
            ? Math.max(0, Math.min(totalEarned, Math.round(typed.spentStars)))
            : 0;
        const maxLostAllowed = Math.max(0, totalEarned - validSpentStars);
        const validLostStars =
          typeof typed?.lostStars === 'number' && Number.isFinite(typed.lostStars)
            ? Math.max(0, Math.min(maxLostAllowed, Math.round(typed.lostStars)))
            : 0;

        const equippedAvatarId =
          typed?.equippedAvatarId && unlockedItems.includes(typed.equippedAvatarId)
            ? typed.equippedAvatarId
            : 'av-astro';
        const equippedOutfitId =
          typed?.equippedOutfitId && unlockedItems.includes(typed.equippedOutfitId)
            ? typed.equippedOutfitId
            : 'out-casual';
        const equippedPetId =
          typed?.equippedPetId && unlockedItems.includes(typed.equippedPetId)
            ? typed.equippedPetId
            : null;

        // Fase 3 sanitization (compatível com saves v4.0.0)
        const rawEnergy =
          typeof typed?.energy === 'number' && Number.isFinite(typed.energy)
            ? Math.max(0, Math.floor(typed.energy))
            : MAX_ENERGY;
        const rawEnergyUpdatedAt =
          typeof typed?.energyUpdatedAt === 'number' &&
          Number.isFinite(typed.energyUpdatedAt) &&
          typed.energyUpdatedAt > 0
            ? typed.energyUpdatedAt
            : nowMs;
        const syncedEnergy = computeRegeneratedEnergy(rawEnergy, rawEnergyUpdatedAt, nowMs);

        const validHintTokens =
          typeof typed?.hintTokens === 'number' && Number.isFinite(typed.hintTokens)
            ? Math.max(0, Math.floor(typed.hintTokens))
            : 3;
        const validLastFreeRefillDate =
          typeof typed?.lastFreeRefillDate === 'string' &&
          DATE_KEY_PATTERN.test(typed.lastFreeRefillDate)
            ? typed.lastFreeRefillDate
            : null;

        const validCurrentWinStreak =
          typeof typed?.currentWinStreak === 'number' && Number.isFinite(typed.currentWinStreak)
            ? Math.max(0, Math.floor(typed.currentWinStreak))
            : 0;
        const validBestWinStreak =
          typeof typed?.bestWinStreak === 'number' && Number.isFinite(typed.bestWinStreak)
            ? Math.max(validCurrentWinStreak, Math.floor(typed.bestWinStreak))
            : validCurrentWinStreak;
        const validTotalDefeats =
          typeof typed?.totalDefeats === 'number' && Number.isFinite(typed.totalDefeats)
            ? Math.max(0, Math.floor(typed.totalDefeats))
            : 0;

        const validDailyStreak =
          typeof typed?.dailyStreak === 'number' && Number.isFinite(typed.dailyStreak)
            ? Math.max(0, Math.floor(typed.dailyStreak))
            : 0;
        const validBestDailyStreak =
          typeof typed?.bestDailyStreak === 'number' && Number.isFinite(typed.bestDailyStreak)
            ? Math.max(validDailyStreak, Math.floor(typed.bestDailyStreak))
            : validDailyStreak;
        const validLastActiveDate =
          typeof typed?.lastActiveDate === 'string' && DATE_KEY_PATTERN.test(typed.lastActiveDate)
            ? typed.lastActiveDate
            : null;
        const validWeeklyShieldWeekKey =
          typeof typed?.weeklyShieldWeekKey === 'string' &&
          /^\d{4}-W\d{2}$/.test(typed.weeklyShieldWeekKey)
            ? typed.weeklyShieldWeekKey
            : null;
        const validDailyChallengesCompletedTotal =
          typeof typed?.dailyChallengesCompletedTotal === 'number' &&
          Number.isFinite(typed.dailyChallengesCompletedTotal)
            ? Math.max(0, Math.floor(typed.dailyChallengesCompletedTotal))
            : 0;

        const validEntitlements = sanitizeEntitlements(typed?.entitlements);
        const validVipPlanId = isVipPlanId(typed?.vipPlanId)
          ? typed.vipPlanId
          : (validEntitlements.activePlanId ?? null);
        const validOwnedProducts = sanitizeOwnedProductIds(typed?.ownedProductIds);
        const validLastVipDailyHintsDate =
          typeof typed?.lastVipDailyHintsDate === 'string' &&
          DATE_KEY_PATTERN.test(typed.lastVipDailyHintsDate)
            ? typed.lastVipDailyHintsDate
            : null;
        const validLastAnnualVipStarsYear = sanitizeAnnualYear(typed?.lastAnnualVipStarsYear);
        const validCloudVaultCode = sanitizeOptionalString(typed?.cloudVaultCode);
        const validLastCloudBackupAt = sanitizeOptionalString(typed?.lastCloudBackupAt);
        const validStreakShields = sanitizeNonNegInt(
          typed?.streakShields,
          getWeeklyShieldAllowance(
            getEffectiveShieldPlanId(validOwnedProducts, validVipPlanId, validEntitlements),
          ),
        );

        const unlockedItemsWithExclusives = appendUnique(
          unlockedItems,
          getUnlockedExclusiveCosmetics(validOwnedProducts, validVipPlanId, validEntitlements),
        );
        const unlockedFurnitureWithExclusives = appendUnique(
          mergeUnlockedFurniture(typed?.unlockedFurniture),
          getUnlockedExclusiveFurniture(validOwnedProducts, validVipPlanId, validEntitlements),
        );
        const equippedFurniture = mergeEquippedFurniture(
          typed?.equippedFurniture,
          unlockedFurnitureWithExclusives,
        );
        const finalEquippedAvatarId = unlockedItemsWithExclusives.includes(equippedAvatarId)
          ? equippedAvatarId
          : 'av-astro';
        const finalEquippedOutfitId = unlockedItemsWithExclusives.includes(equippedOutfitId)
          ? equippedOutfitId
          : 'out-casual';
        const finalEquippedPetId =
          equippedPetId && unlockedItemsWithExclusives.includes(equippedPetId)
            ? equippedPetId
            : null;

        return {
          ...currentState,
          ...(typed ?? {}),
          theme: validTheme,
          sfxVolume: validSfx,
          musicVolume: validMusic,
          soccerMatchFormat: validFormat,
          soccerAssistantMode: typed?.soccerAssistantMode ?? true,
          soccerCurveEnabled: typed?.soccerCurveEnabled ?? true,
          soccerPlayerTeamId: typed?.soccerPlayerTeamId || 'bra',
          soccerChampionship: mergeChampionshipMap(typed?.soccerChampionship),
          checkersVariant: validCheckersVariant,
          battleshipAiTurnSeconds: validAiSeconds,
          gridFormatMode: validGridFormat,
          ludoPieceStyle:
            typed?.ludoPieceStyle === 'car' ||
            typed?.ludoPieceStyle === 'plane' ||
            typed?.ludoPieceStyle === 'bike'
              ? typed.ludoPieceStyle
              : 'human',
          ludoHumans:
            typeof typed?.ludoHumans === 'number' && typed.ludoHumans >= 1 && typed.ludoHumans <= 4
              ? (Math.round(typed.ludoHumans) as 1 | 2 | 3 | 4)
              : 1,
          ludoBots:
            typeof typed?.ludoBots === 'number' &&
            typed.ludoBots >= 0 &&
            typed.ludoBots <= 3
              ? (Math.round(typed.ludoBots) as 0 | 1 | 2 | 3)
              : 3,
          ludoQuickMode: Boolean(typed?.ludoQuickMode),
          ludoFastMode: Boolean(typed?.ludoFastMode),
          gamePrefs: sanitizeGamePrefsMap(typed?.gamePrefs),
          favoriteGames: validFavorites,
          progress: mergedProgress,
          bonusStars: validBonusStars,
          spentStars: validSpentStars,
          lostStars: validLostStars,
          unlockedItems: unlockedItemsWithExclusives,
          equippedAvatarId: finalEquippedAvatarId,
          equippedOutfitId: finalEquippedOutfitId,
          equippedPetId: finalEquippedPetId,
          houseAvatarPos: clampRoomPos(typed?.houseAvatarPos, DEFAULT_AVATAR_POS),
          housePetPos: clampRoomPos(typed?.housePetPos, DEFAULT_PET_POS),
          houseRoomTheme: HOUSE_ROOM_THEMES.some((t) => t.id === typed?.houseRoomTheme)
            ? (typed!.houseRoomTheme as HouseRoomThemeId)
            : 'day',
          energy: syncedEnergy.energy,
          energyUpdatedAt: syncedEnergy.updatedAt,
          entitlements: validEntitlements,
          hintTokens: validHintTokens,
          lastFreeRefillDate: validLastFreeRefillDate,
          currentWinStreak: validCurrentWinStreak,
          bestWinStreak: validBestWinStreak,
          totalDefeats: validTotalDefeats,
          dailyStreak: validDailyStreak,
          bestDailyStreak: validBestDailyStreak,
          lastActiveDate: validLastActiveDate,
          streakHistoryDates: sanitizeStreakHistory(typed?.streakHistoryDates),
          weeklyShieldWeekKey: validWeeklyShieldWeekKey,
          streakShields: validStreakShields,
          dailyChallengesCompletedTotal: validDailyChallengesCompletedTotal,
          dailyProgress: sanitizeDailyProgress(typed?.dailyProgress, today),
          claimedAchievementIds: sanitizeClaimedAchievements(typed?.claimedAchievementIds),
          unlockedFurniture: unlockedFurnitureWithExclusives,
          equippedFurniture,
          privacyConsent: sanitizePrivacyConsent(typed?.privacyConsent),
          vipPlanId: validVipPlanId,
          ownedProductIds: validOwnedProducts,
          rewardedAdsLog: sanitizeRewardedAdLog(typed?.rewardedAdsLog),
          lastVipDailyHintsDate: validLastVipDailyHintsDate,
          lastAnnualVipStarsYear: validLastAnnualVipStarsYear,
          cloudVaultCode: validCloudVaultCode,
          lastCloudBackupAt: validLastCloudBackupAt,
        };
      },
      onRehydrateStorage: () => (state) => {
        if (state) {
          audioEngine.setEnabled(state.soundEnabled);
          setHapticsEnabled(state.hapticsEnabled);
        }
      },
    },
  ),
);
