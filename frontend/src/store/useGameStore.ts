import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Difficulty, DifficultyProgress, GameId, ThemeMode } from '../types/game';
import { audioEngine } from '../utils/audio';
import { setHapticsEnabled } from '../utils/haptics';

type ProgressMap = Record<GameId, Record<Difficulty, DifficultyProgress>>;

interface GameStoreState {
  theme: ThemeMode;
  soundEnabled: boolean;
  hapticsEnabled: boolean;
  soccerExtraTurnOnHit: boolean;
  battleshipAiTurnSeconds: number;
  progress: ProgressMap;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  toggleSound: () => void;
  toggleHaptics: () => void;
  toggleSoccerExtraTurn: () => void;
  setBattleshipAiTurnSeconds: (seconds: number) => void;
  completeLevel: (gameId: GameId, difficulty: Difficulty, earnedStars: number, score?: number) => number;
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

export const useGameStore = create<GameStoreState>()(
  persist(
    (set, get) => ({
      theme: 'light',
      soundEnabled: true,
      hapticsEnabled: true,
      soccerExtraTurnOnHit: false,
      battleshipAiTurnSeconds: 3,
      progress: createInitialProgressMap(),

      setTheme: (theme) => set({ theme }),
      toggleTheme: () => set((state) => ({ theme: state.theme === 'light' ? 'dark' : 'light' })),
      toggleSound: () =>
        set((state) => {
          const next = !state.soundEnabled;
          audioEngine.setEnabled(next);
          return { soundEnabled: next };
        }),
      toggleHaptics: () =>
        set((state) => {
          const next = !state.hapticsEnabled;
          setHapticsEnabled(next);
          return { hapticsEnabled: next };
        }),
      toggleSoccerExtraTurn: () =>
        set((state) => ({ soccerExtraTurnOnHit: !state.soccerExtraTurnOnHit })),
      setBattleshipAiTurnSeconds: (seconds) =>
        set({
          battleshipAiTurnSeconds: Math.max(1, Math.min(5, Math.round(seconds))),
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
                stars: current.stars + Math.max(1, Math.min(3, earnedStars)),
                bestScore: Math.max(current.bestScore, score),
              },
            },
          },
        }));
        return nextLevel;
      },

      resetProgress: () => set({ progress: createInitialProgressMap() }),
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
        return {
          ...currentState,
          ...(typed ?? {}),
          battleshipAiTurnSeconds: validAiSeconds,
          progress: mergeProgress(typed?.progress),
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
