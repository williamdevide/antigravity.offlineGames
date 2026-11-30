import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Difficulty, DifficultyProgress, GameId, ThemeMode } from '../types/game';
import { audioEngine } from '../utils/audio';
import { setHapticsEnabled } from '../utils/haptics';
import {
  DEFAULT_UNLOCKED_IDS,
  getCosmeticById,
  type CosmeticCategory,
} from '../data/cosmetics';

export type ProgressMap = Record<GameId, Record<Difficulty, DifficultyProgress>>;

export type SoccerMatchFormat = '3goals' | '5goals' | '3min';
export type GridFormatMode = 'portrait' | 'square';

export interface RoomPlacement {
  x: number;
  y: number;
  flipX: boolean;
}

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
  soccerPlayerTeamId: string;
  battleshipAiTurnSeconds: number;
  gridFormatMode: GridFormatMode;
  progress: ProgressMap;
  spentStars: number;
  lostStars: number;
  soccerCurveEnabled: boolean;
  unlockedItems: string[];
  equippedAvatarId: string;
  equippedOutfitId: string;
  equippedPetId: string | null;
  houseAvatarPos: RoomPlacement;
  housePetPos: RoomPlacement;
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
  setBattleshipAiTurnSeconds: (seconds: number) => void;
  setGridFormatMode: (mode: GridFormatMode) => void;
  completeLevel: (gameId: GameId, difficulty: Difficulty, earnedStars: number, score?: number) => number;
  recordDefeat: (penalty?: number) => number;
  buyCosmetic: (itemId: string) => BuyCosmeticResult;
  equipCosmetic: (category: CosmeticCategory, itemId: string | null) => void;
  setHouseAvatarPos: (pos: Partial<RoomPlacement>) => void;
  setHousePetPos: (pos: Partial<RoomPlacement>) => void;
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

const createInitialProgressMap = (): ProgressMap => ({
  arrows: createGameProgressRecord(),
  battleship: createGameProgressRecord(),
  spider: createGameProgressRecord(),
  soccer: createGameProgressRecord(),
});

export function getTotalEarnedStars(progress: ProgressMap): number {
  return Object.values(progress).reduce(
    (sum, gameDiffs) =>
      sum +
      gameDiffs.easy.stars +
      gameDiffs.normal.stars +
      gameDiffs.hard.stars +
      (gameDiffs.extraHard?.stars ?? 0),
    0,
  );
}

export function getAvailableStars(
  progress: ProgressMap,
  spentStars: number,
  lostStars = 0,
): number {
  return Math.max(
    0,
    getTotalEarnedStars(progress) - Math.max(0, spentStars) - Math.max(0, lostStars),
  );
}

function mergeProgress(persisted?: Partial<ProgressMap>): ProgressMap {
  const base = createInitialProgressMap();
  if (!persisted) return base;

  const games: GameId[] = ['arrows', 'battleship', 'spider', 'soccer'];
  const diffs: Difficulty[] = ['easy', 'normal', 'hard', 'extraHard'];

  for (const g of games) {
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

export const useGameStore = create<GameStoreState>()(
  persist(
    (set, get) => ({
      theme: 'light',
      soundEnabled: true,
      sfxVolume: 0.8,
      musicVolume: 0.35,
      hapticsEnabled: true,
      soccerExtraTurnOnHit: false,
      soccerMatchFormat: '3goals',
      soccerAssistantMode: true,
      soccerCurveEnabled: true,
      soccerPlayerTeamId: 'bra',
      battleshipAiTurnSeconds: 3,
      gridFormatMode: 'portrait',
      progress: createInitialProgressMap(),
      spentStars: 0,
      lostStars: 0,
      unlockedItems: [...DEFAULT_UNLOCKED_IDS],
      equippedAvatarId: 'av-astro',
      equippedOutfitId: 'out-casual',
      equippedPetId: null,
      houseAvatarPos: DEFAULT_AVATAR_POS,
      housePetPos: DEFAULT_PET_POS,

      setTheme: (theme) => set({ theme }),
      toggleTheme: () => set((state) => ({ theme: state.theme === 'light' ? 'dark' : 'light' })),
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
        set((state) => ({ soccerExtraTurnOnHit: !state.soccerExtraTurnOnHit })),
      setSoccerMatchFormat: (format) => set({ soccerMatchFormat: format }),
      setSoccerAssistantMode: (enabled) => set({ soccerAssistantMode: enabled }),
      setSoccerCurveEnabled: (enabled) => set({ soccerCurveEnabled: enabled }),
      setSoccerPlayerTeamId: (teamId) => set({ soccerPlayerTeamId: teamId }),
      setBattleshipAiTurnSeconds: (seconds) =>
        set({
          battleshipAiTurnSeconds: Math.max(1, Math.min(5, Math.round(seconds))),
        }),
      setGridFormatMode: (mode) => set({ gridFormatMode: mode }),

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
                stars: current.stars + Math.max(1, Math.min(3, earnedStars)),
                bestScore: Math.max(current.bestScore, score),
              },
            },
          },
        }));
        return nextLevel;
      },

      recordDefeat: (penalty = 1) => {
        const state = get();
        const available = getAvailableStars(state.progress, state.spentStars, state.lostStars);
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

        const available = getAvailableStars(state.progress, state.spentStars, state.lostStars);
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

      resetHousePositions: () =>
        set({
          houseAvatarPos: DEFAULT_AVATAR_POS,
          housePetPos: DEFAULT_PET_POS,
        }),

      resetProgress: () =>
        set({
          progress: createInitialProgressMap(),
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
        const mergedProgress = mergeProgress(typed?.progress);
        const unlockedItems = mergeUnlockedItems(typed?.unlockedItems);
        const totalEarned = getTotalEarnedStars(mergedProgress);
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
          sfxVolume: validSfx,
          musicVolume: validMusic,
          soccerMatchFormat: validFormat,
          soccerAssistantMode: typed?.soccerAssistantMode ?? true,
          soccerCurveEnabled: typed?.soccerCurveEnabled ?? true,
          soccerPlayerTeamId: typed?.soccerPlayerTeamId || 'bra',
          battleshipAiTurnSeconds: validAiSeconds,
          gridFormatMode: validGridFormat,
          progress: mergedProgress,
          spentStars: validSpentStars,
          lostStars: validLostStars,
          unlockedItems,
          equippedAvatarId,
          equippedOutfitId,
          equippedPetId,
          houseAvatarPos: clampRoomPos(typed?.houseAvatarPos, DEFAULT_AVATAR_POS),
          housePetPos: clampRoomPos(typed?.housePetPos, DEFAULT_PET_POS),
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
