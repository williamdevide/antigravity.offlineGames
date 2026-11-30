export type GameId = 'arrows' | 'battleship' | 'spider' | 'soccer';
export type Difficulty = 'easy' | 'normal' | 'hard' | 'extraHard';
export type ThemeMode = 'light' | 'dark';

export interface DifficultyProgress {
  level: number;
  wins: number;
  stars: number;
  bestScore: number;
}

export interface GameMetadata {
  id: GameId;
  title: string;
  subtitle: string;
  category: string;
  coverUrl: string;
  accentGradient: string;
  badgeColor: string;
  description: string;
  availableDifficulties: Difficulty[];
}

export const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  easy: 'Fácil',
  normal: 'Normal',
  hard: 'Difícil',
  extraHard: 'Extra-Difícil',
};

export function getDifficultyLabelForGame(gameId: GameId, difficulty: Difficulty): string {
  if ((gameId === 'arrows' || gameId === 'battleship' || gameId === 'spider') && difficulty === 'normal') {
    return 'Médio';
  }
  return DIFFICULTY_LABELS[difficulty];
}

export const GAMES_CATALOG: GameMetadata[] = [
  {
    id: 'arrows',
    title: 'Remova as Setas',
    subtitle: 'Puzzle Lógico',
    category: 'Lógica Espacial',
    coverUrl: '/covers/arrows.webp',
    accentGradient: 'from-indigo-500 to-violet-600',
    badgeColor: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300',
    description: 'Desbloqueie todas as setas da grade sem colidir no caminho.',
    availableDifficulties: ['easy', 'normal', 'hard', 'extraHard'],
  },
  {
    id: 'battleship',
    title: 'Batalha Naval',
    subtitle: 'Estratégia & Dedução',
    category: 'Tática Naval',
    coverUrl: '/covers/battleship.webp',
    accentGradient: 'from-sky-500 to-blue-600',
    badgeColor: 'bg-sky-100 text-sky-700 dark:bg-sky-950/70 dark:text-sky-300',
    description: 'Posicione sua frota e afunde os navios da IA adaptativa.',
    availableDifficulties: ['easy', 'normal', 'hard', 'extraHard'],
  },
  {
    id: 'spider',
    title: 'Paciência Spider',
    subtitle: 'Cartas Cassino',
    category: 'Baralho Rápido',
    coverUrl: '/covers/spider.webp',
    accentGradient: 'from-amber-500 to-orange-600',
    badgeColor: 'bg-amber-100 text-amber-700 dark:bg-amber-950/70 dark:text-amber-300',
    description: 'Monte 4 sequências de Rei ao Ás com cartas de luxo em 5 a 8 montes.',
    availableDifficulties: ['easy', 'normal', 'hard', 'extraHard'],
  },
  {
    id: 'soccer',
    title: 'Futebol de Botão',
    subtitle: 'Seleções & Física',
    category: 'Mesa & Estilingue',
    coverUrl: '/covers/soccer.webp',
    accentGradient: 'from-emerald-500 to-teal-600',
    badgeColor: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300',
    description: 'Escolha sua seleção, use lendas históricas, aplique efeito e marque gols.',
    availableDifficulties: ['easy', 'normal', 'hard', 'extraHard'],
  },
];
