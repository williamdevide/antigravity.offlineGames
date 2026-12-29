import {
  ALL_GAME_IDS,
  GAMES_CATALOG,
  getDifficultyLabelForGame,
} from '../types/game.ts';
import type { Difficulty, DifficultyProgress, GameId } from '../types/game.ts';

// ── Energia ──────────────────────────────────────────────────────────────────

export const MAX_ENERGY = 50;
export const ENERGY_COST_NEW_MATCH = 5;
export const ENERGY_REGEN_INTERVAL_MS = 180_000; // +1 energia a cada 3 min (+5 a cada 15 min)
export const ENERGY_STAR_EXCHANGE_COST = 5;
export const ENERGY_STAR_EXCHANGE_AMOUNT = 15;
export const ENERGY_FREE_REFILL_AMOUNT = 15;

export function computeRegeneratedEnergy(
  energy: number,
  lastUpdatedAt: number,
  nowMs = Date.now(),
): { energy: number; updatedAt: number } {
  const safeEnergy = Number.isFinite(energy) ? Math.max(0, Math.floor(energy)) : MAX_ENERGY;
  const safeUpdatedAt = Number.isFinite(lastUpdatedAt) ? lastUpdatedAt : nowMs;

  // Preserva overflow (> MAX_ENERGY) vindo de bônus/baús e mantém updatedAt estável (evita writes/renders desnecessários)
  if (safeEnergy >= MAX_ENERGY) {
    return { energy: safeEnergy, updatedAt: safeUpdatedAt };
  }

  if (nowMs <= safeUpdatedAt) {
    return { energy: safeEnergy, updatedAt: safeUpdatedAt };
  }

  const elapsed = nowMs - safeUpdatedAt;
  const gained = Math.floor(elapsed / ENERGY_REGEN_INTERVAL_MS);
  if (gained <= 0) {
    return { energy: safeEnergy, updatedAt: safeUpdatedAt };
  }

  const nextEnergy = Math.min(MAX_ENERGY, safeEnergy + gained);
  const nextUpdatedAt =
    nextEnergy >= MAX_ENERGY ? nowMs : safeUpdatedAt + gained * ENERGY_REGEN_INTERVAL_MS;

  return { energy: nextEnergy, updatedAt: nextUpdatedAt };
}

export function getMsUntilNextEnergy(
  energy: number,
  lastUpdatedAt: number,
  nowMs = Date.now(),
): number {
  const synced = computeRegeneratedEnergy(energy, lastUpdatedAt, nowMs);
  if (synced.energy >= MAX_ENERGY) return 0;

  const elapsed = Math.max(0, nowMs - synced.updatedAt);
  const remainder = elapsed % ENERGY_REGEN_INTERVAL_MS;
  const remaining = ENERGY_REGEN_INTERVAL_MS - remainder;
  return Math.max(0, Math.min(ENERGY_REGEN_INTERVAL_MS, remaining));
}

export function formatEnergyCountdown(ms: number): string {
  const clamped = Number.isFinite(ms) ? Math.max(0, ms) : 0;
  const totalSeconds = Math.ceil(clamped / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

// ── Data & Loop Diário (100% Offline) ────────────────────────────────────────

function parseDateKeyParts(dateKey: string): { year: number; month: number; day: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return { year, month, day };
}

export function getLocalDateKey(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getPreviousDateKey(dateKey: string, daysAgo = 1): string {
  const parts = parseDateKeyParts(dateKey);
  const base = parts
    ? new Date(parts.year, parts.month - 1, parts.day)
    : new Date();
  base.setDate(base.getDate() - Math.trunc(daysAgo));
  return getLocalDateKey(base);
}

export function getIsoWeekKey(dateKey: string): string {
  const parts = parseDateKeyParts(dateKey);
  const utcDate = parts
    ? new Date(Date.UTC(parts.year, parts.month - 1, parts.day))
    : new Date();

  const dayNum = utcDate.getUTCDay() || 7;
  utcDate.setUTCDate(utcDate.getUTCDate() + 4 - dayNum);
  const isoYear = utcDate.getUTCFullYear();
  const yearStart = new Date(Date.UTC(isoYear, 0, 1));
  const weekNo = Math.ceil(((utcDate.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7);
  return `${isoYear}-W${String(weekNo).padStart(2, '0')}`;
}

function hashStringDeterministic(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function getDateSeedNumber(dateKey: string): number {
  const parts = parseDateKeyParts(dateKey);
  if (parts) {
    return Math.floor(Date.UTC(parts.year, parts.month - 1, parts.day) / 86_400_000);
  }
  return hashStringDeterministic(dateKey);
}

export interface DailyChallengeSpec {
  dateKey: string;
  gameId: GameId;
  difficulty: Difficulty;
  title: string;
  rewardStars: number;
  rewardEnergy: number;
  rewardHints: number;
}

export function getDailyChallengeForDate(dateKey: string): DailyChallengeSpec {
  const daySeed = getDateSeedNumber(dateKey);
  const gameCount = ALL_GAME_IDS.length;
  // Passo coprimo (7 é coprimo de 36 e 50) garante rotação completa sem repetir o mesmo jogo em dias seguidos
  const gameIdx = (((daySeed * 7 + 1) % gameCount) + gameCount) % gameCount;
  const gameId = ALL_GAME_IDS[gameIdx];

  const diffHash = hashStringDeterministic(`${dateKey}:diff`);
  const difficulty: Difficulty = diffHash % 2 === 0 ? 'normal' : 'hard';

  const meta = GAMES_CATALOG.find((g) => g.id === gameId);
  const gameTitle = meta?.title ?? gameId;
  const diffLabel = getDifficultyLabelForGame(gameId, difficulty);

  return {
    dateKey,
    gameId,
    difficulty,
    title: `Desafio de ${gameTitle} (${diffLabel})`,
    rewardStars: 5,
    rewardEnergy: 10,
    rewardHints: 1,
  };
}

export interface DailyProgressState {
  dateKey: string;
  winsToday: number;
  hardWinsToday: number;
  gamesPlayedToday: GameId[];
  dailyChallengeCompleted: boolean;
  claimedMissionIds: string[];
  chestClaimed: boolean;
}

export interface DailyMissionSpec {
  id: string;
  title: string;
  description: string;
  target: number;
  rewardStars: number;
  rewardEnergy: number;
  getProgress: (daily: DailyProgressState) => number;
}

export const DAILY_CHEST_REWARD = {
  stars: 8,
  energy: 15,
  hints: 1,
} as const;

export function createEmptyDailyProgress(dateKey: string): DailyProgressState {
  return {
    dateKey,
    winsToday: 0,
    hardWinsToday: 0,
    gamesPlayedToday: [],
    dailyChallengeCompleted: false,
    claimedMissionIds: [],
    chestClaimed: false,
  };
}

export function getDailyMissionsForDate(dateKey: string): DailyMissionSpec[] {
  const seed = hashStringDeterministic(`${dateKey}:missions`);
  const useHardMission = seed % 2 === 1;

  const thirdMission: DailyMissionSpec = useHardMission
    ? {
        id: 'm-hard-1',
        title: 'Desafio de Mestre',
        description: 'Vença 1 partida no Difícil ou Extra-Difícil hoje.',
        target: 1,
        rewardStars: 5,
        rewardEnergy: 10,
        getProgress: (daily) => daily.hardWinsToday,
      }
    : {
        id: 'm-win-3',
        title: 'Sequência do Dia',
        description: 'Vença 3 partidas hoje em qualquer jogo.',
        target: 3,
        rewardStars: 5,
        rewardEnergy: 10,
        getProgress: (daily) => daily.winsToday,
      };

  return [
    {
      id: 'm-win-1',
      title: 'Primeira Vitória',
      description: 'Vença 1 partida hoje em qualquer jogo.',
      target: 1,
      rewardStars: 3,
      rewardEnergy: 5,
      getProgress: (daily) => daily.winsToday,
    },
    {
      id: 'm-variety-2',
      title: 'Variedade em Jogo',
      description: 'Vença em 2 jogos diferentes hoje.',
      target: 2,
      rewardStars: 4,
      rewardEnergy: 5,
      getProgress: (daily) => daily.gamesPlayedToday.length,
    },
    thirdMission,
  ];
}

// ── 30 Conquistas / Medalhas ─────────────────────────────────────────────────

export type AchievementCategory =
  | 'wins'
  | 'streak'
  | 'variety'
  | 'mastery'
  | 'collection'
  | 'daily';

export type ProgressMapLike = Record<GameId, Record<Difficulty, DifficultyProgress>>;

export interface AchievementContext {
  progress: ProgressMapLike;
  totalWins: number;
  totalStarsEarned: number;
  bestWinStreak: number;
  bestDailyStreak: number;
  uniqueGamesWon: number;
  hardOrAboveWins: number;
  extraHardWins: number;
  unlockedCosmeticsCount: number;
  unlockedFurnitureCount: number;
  equippedFurnitureCount: number;
  dailyChallengesTotal: number;
  favoritesCount: number;
}

export interface AchievementSpec {
  id: string;
  title: string;
  description: string;
  category: AchievementCategory;
  target: number;
  rewardStars: number;
  rewardEnergy?: number;
  getProgress: (ctx: AchievementContext) => number;
}

export interface AchievementContextInput {
  progress: ProgressMapLike;
  bonusStars?: number;
  bestWinStreak?: number;
  bestDailyStreak?: number;
  unlockedItems?: readonly string[];
  unlockedFurniture?: readonly string[];
  equippedFurniture?: Record<string, string | null | undefined>;
  dailyChallengesCompletedTotal?: number;
  favoriteGames?: readonly GameId[];
}

export function buildAchievementContext(state: AchievementContextInput): AchievementContext {
  let totalWins = 0;
  let gameStars = 0;
  let uniqueGamesWon = 0;
  let hardOrAboveWins = 0;
  let extraHardWins = 0;

  for (const gameId of ALL_GAME_IDS) {
    const entry = state.progress[gameId];
    if (!entry) continue;
    const easyWins = entry.easy?.wins ?? 0;
    const normalWins = entry.normal?.wins ?? 0;
    const hardWins = entry.hard?.wins ?? 0;
    const extraWins = entry.extraHard?.wins ?? 0;
    const gameTotalWins = easyWins + normalWins + hardWins + extraWins;

    totalWins += gameTotalWins;
    if (gameTotalWins > 0) uniqueGamesWon += 1;
    hardOrAboveWins += hardWins + extraWins;
    extraHardWins += extraWins;

    gameStars +=
      (entry.easy?.stars ?? 0) +
      (entry.normal?.stars ?? 0) +
      (entry.hard?.stars ?? 0) +
      (entry.extraHard?.stars ?? 0);
  }

  const equippedFurnitureCount = state.equippedFurniture
    ? Object.values(state.equippedFurniture).filter((id) => typeof id === 'string' && id.length > 0)
        .length
    : 0;

  return {
    progress: state.progress,
    totalWins,
    totalStarsEarned: gameStars + Math.max(0, state.bonusStars ?? 0),
    bestWinStreak: Math.max(0, state.bestWinStreak ?? 0),
    bestDailyStreak: Math.max(0, state.bestDailyStreak ?? 0),
    uniqueGamesWon,
    hardOrAboveWins,
    extraHardWins,
    unlockedCosmeticsCount: state.unlockedItems?.length ?? 0,
    unlockedFurnitureCount: state.unlockedFurniture?.length ?? 0,
    equippedFurnitureCount,
    dailyChallengesTotal: Math.max(0, state.dailyChallengesCompletedTotal ?? 0),
    favoritesCount: state.favoriteGames?.length ?? 0,
  };
}

export const ACHIEVEMENTS_CATALOG: readonly AchievementSpec[] = [
  // Vitórias (5)
  {
    id: 'ach-wins-1',
    title: 'Primeira Vitória',
    description: 'Vença sua primeira partida em qualquer jogo.',
    category: 'wins',
    target: 1,
    rewardStars: 2,
    rewardEnergy: 5,
    getProgress: (ctx) => ctx.totalWins,
  },
  {
    id: 'ach-wins-5',
    title: 'Aquecendo os Motores',
    description: 'Alcance 5 vitórias no total.',
    category: 'wins',
    target: 5,
    rewardStars: 3,
    rewardEnergy: 5,
    getProgress: (ctx) => ctx.totalWins,
  },
  {
    id: 'ach-wins-15',
    title: 'Jogador Assíduo',
    description: 'Alcance 15 vitórias no total.',
    category: 'wins',
    target: 15,
    rewardStars: 5,
    rewardEnergy: 10,
    getProgress: (ctx) => ctx.totalWins,
  },
  {
    id: 'ach-wins-40',
    title: 'Veterano Offline',
    description: 'Alcance 40 vitórias no total.',
    category: 'wins',
    target: 40,
    rewardStars: 8,
    rewardEnergy: 10,
    getProgress: (ctx) => ctx.totalWins,
  },
  {
    id: 'ach-wins-100',
    title: 'Lenda da Plataforma',
    description: 'Alcance 100 vitórias acumuladas.',
    category: 'wins',
    target: 100,
    rewardStars: 15,
    rewardEnergy: 20,
    getProgress: (ctx) => ctx.totalWins,
  },

  // Ofensiva & Sequências (5)
  {
    id: 'ach-winstreak-3',
    title: 'Trinca Quente',
    description: 'Vença 3 partidas seguidas sem perder.',
    category: 'streak',
    target: 3,
    rewardStars: 3,
    rewardEnergy: 5,
    getProgress: (ctx) => ctx.bestWinStreak,
  },
  {
    id: 'ach-winstreak-5',
    title: 'Imparável',
    description: 'Vença 5 partidas seguidas sem perder.',
    category: 'streak',
    target: 5,
    rewardStars: 5,
    rewardEnergy: 10,
    getProgress: (ctx) => ctx.bestWinStreak,
  },
  {
    id: 'ach-winstreak-10',
    title: 'Invencível',
    description: 'Vença 10 partidas seguidas sem perder.',
    category: 'streak',
    target: 10,
    rewardStars: 10,
    rewardEnergy: 15,
    getProgress: (ctx) => ctx.bestWinStreak,
  },
  {
    id: 'ach-dailystreak-3',
    title: 'Ritmo Constante',
    description: 'Mantenha uma ofensiva de 3 dias jogando.',
    category: 'streak',
    target: 3,
    rewardStars: 4,
    rewardEnergy: 10,
    getProgress: (ctx) => ctx.bestDailyStreak,
  },
  {
    id: 'ach-dailystreak-7',
    title: 'Semana Perfeita',
    description: 'Alcance 7 dias de ofensiva.',
    category: 'streak',
    target: 7,
    rewardStars: 10,
    rewardEnergy: 15,
    getProgress: (ctx) => ctx.bestDailyStreak,
  },

  // Variedade (5)
  {
    id: 'ach-variety-2',
    title: 'Curioso do Catálogo',
    description: 'Vença em 2 jogos diferentes.',
    category: 'variety',
    target: 2,
    rewardStars: 2,
    rewardEnergy: 5,
    getProgress: (ctx) => ctx.uniqueGamesWon,
  },
  {
    id: 'ach-variety-4',
    title: 'Multitarefa',
    description: 'Vença em 4 jogos diferentes.',
    category: 'variety',
    target: 4,
    rewardStars: 4,
    rewardEnergy: 5,
    getProgress: (ctx) => ctx.uniqueGamesWon,
  },
  {
    id: 'ach-variety-6',
    title: 'Polivalente',
    description: 'Vença em 6 jogos diferentes.',
    category: 'variety',
    target: 6,
    rewardStars: 6,
    rewardEnergy: 10,
    getProgress: (ctx) => ctx.uniqueGamesWon,
  },
  {
    id: 'ach-variety-8',
    title: 'Explorador Total',
    description: 'Vença em 8 jogos diferentes.',
    category: 'variety',
    target: 8,
    rewardStars: 9,
    rewardEnergy: 15,
    getProgress: (ctx) => ctx.uniqueGamesWon,
  },
  {
    id: 'ach-variety-10',
    title: 'Mestre dos 10 Jogos',
    description: 'Vença pelo menos 1 vez em todos os 10 jogos.',
    category: 'variety',
    target: 10,
    rewardStars: 15,
    rewardEnergy: 20,
    getProgress: (ctx) => ctx.uniqueGamesWon,
  },

  // Maestria (5)
  {
    id: 'ach-hard-1',
    title: 'Sem Medo',
    description: 'Vença 1 partida no Difícil ou Extra-Difícil.',
    category: 'mastery',
    target: 1,
    rewardStars: 3,
    rewardEnergy: 5,
    getProgress: (ctx) => ctx.hardOrAboveWins,
  },
  {
    id: 'ach-hard-5',
    title: 'Estrategista',
    description: 'Vença 5 partidas no Difícil ou Extra-Difícil.',
    category: 'mastery',
    target: 5,
    rewardStars: 6,
    rewardEnergy: 10,
    getProgress: (ctx) => ctx.hardOrAboveWins,
  },
  {
    id: 'ach-hard-15',
    title: 'Tático de Elite',
    description: 'Vença 15 partidas no Difícil ou Extra-Difícil.',
    category: 'mastery',
    target: 15,
    rewardStars: 10,
    rewardEnergy: 15,
    getProgress: (ctx) => ctx.hardOrAboveWins,
  },
  {
    id: 'ach-extrahard-1',
    title: 'Desafio Extremo',
    description: 'Conquiste 1 vitória na dificuldade Extra-Difícil.',
    category: 'mastery',
    target: 1,
    rewardStars: 5,
    rewardEnergy: 10,
    getProgress: (ctx) => ctx.extraHardWins,
  },
  {
    id: 'ach-extrahard-5',
    title: 'Grão-Mestre',
    description: 'Conquiste 5 vitórias na dificuldade Extra-Difícil.',
    category: 'mastery',
    target: 5,
    rewardStars: 12,
    rewardEnergy: 15,
    getProgress: (ctx) => ctx.extraHardWins,
  },

  // Coleção & Minha Casa (5)
  {
    id: 'ach-cosmetics-4',
    title: 'Primeiro Estilo',
    description: 'Desbloqueie 4 itens de avatar, roupa ou pet.',
    category: 'collection',
    target: 4,
    rewardStars: 3,
    rewardEnergy: 5,
    getProgress: (ctx) => ctx.unlockedCosmeticsCount,
  },
  {
    id: 'ach-cosmetics-10',
    title: 'Guarda-Roupa Cheio',
    description: 'Desbloqueie 10 cosméticos na Loja.',
    category: 'collection',
    target: 10,
    rewardStars: 7,
    rewardEnergy: 10,
    getProgress: (ctx) => ctx.unlockedCosmeticsCount,
  },
  {
    id: 'ach-furniture-4',
    title: 'Mãos à Obra',
    description: 'Tenha 4 móveis desbloqueados para a Minha Casa.',
    category: 'collection',
    target: 4,
    rewardStars: 4,
    rewardEnergy: 5,
    getProgress: (ctx) => ctx.unlockedFurnitureCount,
  },
  {
    id: 'ach-furniture-10',
    title: 'Designer de Interiores',
    description: 'Desbloqueie 10 móveis na Loja da Minha Casa.',
    category: 'collection',
    target: 10,
    rewardStars: 10,
    rewardEnergy: 15,
    getProgress: (ctx) => ctx.unlockedFurnitureCount,
  },
  {
    id: 'ach-decor-5',
    title: 'Casa Completa',
    description: 'Equipe móveis em todos os 5 slots da Minha Casa.',
    category: 'collection',
    target: 5,
    rewardStars: 8,
    rewardEnergy: 10,
    getProgress: (ctx) => ctx.equippedFurnitureCount,
  },

  // Diário & Economia (5)
  {
    id: 'ach-daily-1',
    title: 'Desafio Aceito',
    description: 'Complete 1 Desafio Diário.',
    category: 'daily',
    target: 1,
    rewardStars: 3,
    rewardEnergy: 5,
    getProgress: (ctx) => ctx.dailyChallengesTotal,
  },
  {
    id: 'ach-daily-5',
    title: 'Rotina Campeã',
    description: 'Complete 5 Desafios Diários.',
    category: 'daily',
    target: 5,
    rewardStars: 6,
    rewardEnergy: 10,
    getProgress: (ctx) => ctx.dailyChallengesTotal,
  },
  {
    id: 'ach-daily-15',
    title: 'Guardião Diário',
    description: 'Complete 15 Desafios Diários.',
    category: 'daily',
    target: 15,
    rewardStars: 12,
    rewardEnergy: 15,
    getProgress: (ctx) => ctx.dailyChallengesTotal,
  },
  {
    id: 'ach-stars-50',
    title: 'Colecionador de Estrelas',
    description: 'Acumule 50 estrelas ganhas ao longo da jornada.',
    category: 'daily',
    target: 50,
    rewardStars: 5,
    rewardEnergy: 10,
    getProgress: (ctx) => ctx.totalStarsEarned,
  },
  {
    id: 'ach-favorites-3',
    title: 'Curador Pessoal',
    description: 'Adicione 3 jogos aos seus favoritos.',
    category: 'daily',
    target: 3,
    rewardStars: 2,
    rewardEnergy: 5,
    getProgress: (ctx) => ctx.favoritesCount,
  },
] as const;
