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
  type CosmeticCategory,
  type HouseRoomThemeId,
} from '../data/cosmetics';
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

export const DEFAULT_AVATAR_POS: RoomPlacement = { x: 36, y: 82, flipX: false };
export const DEFAULT_PET_POS: RoomPlacement = { x: 63, y: 85, flipX: false };

export function clampRoomPos(
  pos: Partial<RoomPlacement> | undefined,
  fallback: RoomPlacement,
): RoomPlacement {
  const rx = typeof pos?.x === 'number' && Number.isFinite(pos.x) ? pos.x : fallback.x;
  const ry = typeof pos?.y === 'number' && Number.isFinite(pos.y) ? pos.y : fallback.y;
  return {
    x: Math.max(12, Math.min(88, Math.round(rx * 10) / 10)),
    y: Math.max(54, Math.min(92, Math.round(ry * 10) / 10)),
    flipX: typeof pos?.flipX === 'boolean' ? pos.flipX : fallback.flipX,
  };
}

export interface BuyCosmeticResult {
  ok: boolean;
  reason?: 'not_found' | 'already_owned' | 'insufficient_stars';
}

interface GameStoreState {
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
  resetProgress: () => void;
}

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
        const current = get().progress[gameId][difficulty];
        const nextLevel = current.level + 1;
        set((state) => ({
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
        }));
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

      recordDefeat: (penalty = 1) => {
        const state = get();
        const available = getAvailableStars(
          state.progress,
          state.spentStars,
          state.lostStars,
          state.bonusStars,
        );
        const desired = Math.max(0, Math.round(penalty));
        const actualLoss = Math.min(available, desired);
        if (actualLoss > 0) {
          set((prev) => ({
            lostStars: prev.lostStars + actualLoss,
          }));
        }
        return actualLoss;
      },

      buyCosmetic: (itemId) => {
        const item = getCosmeticById(itemId);
        if (!item) return { ok: false, reason: 'not_found' };

        const state = get();
        if (state.unlockedItems.includes(item.id)) {
          return { ok: false, reason: 'already_owned' };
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

      resetProgress: () =>
        set({
          progress: createInitialProgressMap(),
          soccerChampionship: {},
          bonusStars: 0,
          spentStars: 0,
          lostStars: 0,
          unlockedItems: [...DEFAULT_UNLOCKED_IDS],
          equippedAvatarId: 'av-astro',
          equippedOutfitId: 'out-casual',
          equippedPetId: null,
          houseAvatarPos: DEFAULT_AVATAR_POS,
          housePetPos: DEFAULT_PET_POS,
        }),
    }),
    {
      name: 'offline-arcade-storage-v1',
      merge: (persistedState, currentState) => {
        const typed = persistedState as Partial<GameStoreState> | undefined;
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
          unlockedItems,
          equippedAvatarId,
          equippedOutfitId,
          equippedPetId,
          houseAvatarPos: clampRoomPos(typed?.houseAvatarPos, DEFAULT_AVATAR_POS),
          housePetPos: clampRoomPos(typed?.housePetPos, DEFAULT_PET_POS),
          houseRoomTheme: HOUSE_ROOM_THEMES.some((t) => t.id === typed?.houseRoomTheme)
            ? (typed!.houseRoomTheme as HouseRoomThemeId)
            : 'day',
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
