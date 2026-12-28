export type GameId =
  | 'arrows'
  | 'battleship'
  | 'spider'
  | 'soccer'
  | 'chess'
  | 'checkers'
  | 'sudoku'
  | 'colorsort'
  | 'ludo'
  | 'backgammon';

export const ALL_GAME_IDS: readonly GameId[] = [
  'arrows',
  'battleship',
  'spider',
  'soccer',
  'chess',
  'checkers',
  'sudoku',
  'colorsort',
  'ludo',
  'backgammon',
] as const;

export type Difficulty = 'easy' | 'normal' | 'hard' | 'extraHard';
export type ThemeMode = 'bege' | 'light' | 'dark' | 'graphite';

export interface ThemeOption {
  id: ThemeMode;
  label: string;
  description: string;
  isDark: boolean;
  themeColor: string;
  preview: {
    bg: string;
    card: string;
    accent: string;
    text: string;
  };
}

export const THEME_OPTIONS: readonly ThemeOption[] = [
  {
    id: 'bege',
    label: 'Bege Conforto',
    description: 'Papel quente e suave para longas partidas',
    isDark: false,
    themeColor: '#F5EFEB',
    preview: {
      bg: '#F5EFEB',
      card: '#FAF6F1',
      accent: '#FF6B00',
      text: '#2C2420',
    },
  },
  {
    id: 'light',
    label: 'Claro Puro',
    description: 'Superfície limpa com contraste máximo',
    isDark: false,
    themeColor: '#F4F6F9',
    preview: {
      bg: '#F4F6F9',
      card: '#FFFFFF',
      accent: '#1D4ED8',
      text: '#111827',
    },
  },
  {
    id: 'dark',
    label: 'Dark Milkfed',
    description: 'Noturno profundo com acento laranja',
    isDark: true,
    themeColor: '#0F1117',
    preview: {
      bg: '#0F1117',
      card: '#161922',
      accent: '#FF6B00',
      text: '#F0F4F8',
    },
  },
  {
    id: 'graphite',
    label: 'Grafite Titânio',
    description: 'Cinza titânio equilibrado com amarelo',
    isDark: true,
    themeColor: '#1E232B',
    preview: {
      bg: '#1E232B',
      card: '#262C36',
      accent: '#FFE600',
      text: '#F0F4F8',
    },
  },
] as const;

export function isDarkTheme(theme: ThemeMode): boolean {
  return theme === 'dark' || theme === 'graphite';
}

export function getThemeColor(theme: ThemeMode): string {
  return THEME_OPTIONS.find((opt) => opt.id === theme)?.themeColor ?? '#F5EFEB';
}

export type GameCategoryFilter =
  | 'all'
  | 'favorites'
  | 'multiplayer'
  | 'board'
  | 'puzzle'
  | 'action_cards';
export type CheckersVariant = 'br' | 'us';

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
  filterGroup: 'board' | 'puzzle' | 'action_cards';
  coverUrl: string;
  accentGradient: string;
  badgeColor: string;
  description: string;
  availableDifficulties: Difficulty[];
  supportsLocal2P?: boolean;
  supportsMultiLocal?: boolean;
  isNew?: boolean;
  isPopular?: boolean;
  rulesBullets: string[];
}

export const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  easy: 'Fácil',
  normal: 'Normal',
  hard: 'Difícil',
  extraHard: 'Extra-Difícil',
};

export function getDifficultyLabelForGame(gameId: GameId, difficulty: Difficulty): string {
  if (gameId !== 'soccer' && difficulty === 'normal') {
    return 'Médio';
  }
  return DIFFICULTY_LABELS[difficulty];
}

export function sortGamesWithFavorites(
  games: readonly GameMetadata[],
  favoriteGames: readonly GameId[],
): GameMetadata[] {
  if (favoriteGames.length === 0) return [...games];
  const favSet = new Set<GameId>(favoriteGames);
  const favorites = games
    .filter((g) => favSet.has(g.id))
    .sort((a, b) => a.title.localeCompare(b.title, 'pt-BR', { sensitivity: 'base' }));
  const others = games.filter((g) => !favSet.has(g.id));
  return [...favorites, ...others];
}

export const GAMES_CATALOG: GameMetadata[] = [
  {
    id: 'arrows',
    title: 'Setas',
    subtitle: 'Puzzle Lógico',
    category: 'Lógica Espacial',
    filterGroup: 'puzzle',
    coverUrl: '/covers/arrows.webp',
    accentGradient: 'from-indigo-500 to-violet-600',
    badgeColor: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/70 dark:text-indigo-200',
    description: 'Desbloqueie todas as setas da grade sem colidir no caminho.',
    availableDifficulties: ['easy', 'normal', 'hard', 'extraHard'],
    isPopular: true,
    rulesBullets: [
      'Toque em uma seta para fazê-la sair na direção apontada.',
      'Ela só escapa se o caminho até a borda estiver livre.',
      'Você tem 3 vidas e pode usar Dica, Guias e Grade (#) de 5s.',
    ],
  },
  {
    id: 'soccer',
    title: 'Futebol de Botão',
    subtitle: 'Seleções & Física',
    category: 'Mesa & Estilingue',
    filterGroup: 'action_cards',
    coverUrl: '/covers/soccer.webp',
    accentGradient: 'from-emerald-500 to-teal-600',
    badgeColor: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-200',
    description: 'Escolha sua seleção, vença o campeonato e marque gols com efeito.',
    availableDifficulties: ['easy', 'normal', 'hard', 'extraHard'],
    supportsLocal2P: true,
    isPopular: true,
    rulesBullets: [
      'Arraste um botão para trás e solte para chutar em direção à bola.',
      'Ative ou desative Bola Curva e Setas de mira direto na partida.',
      'No Campeonato, vença as 9 outras seleções para ganhar bônus de estrelas.',
    ],
  },
  {
    id: 'battleship',
    title: 'Batalha Naval',
    subtitle: 'Estratégia & Dedução',
    category: 'Tática Naval',
    filterGroup: 'board',
    coverUrl: '/covers/battleship.webp',
    accentGradient: 'from-sky-500 to-blue-600',
    badgeColor: 'bg-sky-100 text-sky-800 dark:bg-sky-950/70 dark:text-sky-200',
    description: 'Posicione sua frota e afunde os navios da IA adaptativa.',
    availableDifficulties: ['easy', 'normal', 'hard', 'extraHard'],
    rulesBullets: [
      'Posicione todos os navios na grade (ou toque em Aleatório).',
      'Acerte tiros na frota inimiga para ganhar jogada extra.',
      'Afunde toda a esquadra adversária antes que ela destrua a sua.',
    ],
  },
  {
    id: 'spider',
    title: 'Paciência Spider',
    subtitle: 'Cartas Cassino',
    category: 'Baralho Rápido',
    filterGroup: 'action_cards',
    coverUrl: '/covers/spider.webp',
    accentGradient: 'from-amber-500 to-orange-600',
    badgeColor: 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-200',
    description: 'Monte 4 sequências de Rei ao Ás com cartas de luxo em 5 a 8 montes.',
    availableDifficulties: ['easy', 'normal', 'hard', 'extraHard'],
    rulesBullets: [
      'Empilhe cartas em ordem decrescente (Rei até Ás).',
      'Apenas sequências do mesmo naipe podem ser movidas em bloco.',
      'Complete 4 sequências K→Ás para limpar todas as cartas da mesa.',
    ],
  },
  {
    id: 'chess',
    title: 'Xadrez',
    subtitle: 'Regras FIDE & IA',
    category: 'Tabuleiro Clássico',
    filterGroup: 'board',
    coverUrl: '/covers/chess.webp',
    accentGradient: 'from-slate-700 to-amber-600',
    badgeColor: 'bg-amber-100 text-amber-900 dark:bg-amber-950/70 dark:text-amber-200',
    description: 'Estratégia real completa com roque, en passant, promoção e IA tática.',
    availableDifficulties: ['easy', 'normal', 'hard', 'extraHard'],
    supportsLocal2P: true,
    isNew: true,
    rulesBullets: [
      'Toque em uma peça para ver todas as casas legais e capturas.',
      'Inclui roque, captura en passant e promoção de peão.',
      'Dê xeque-mate no Rei adversário ou enfrente um amigo no modo 2P.',
    ],
  },
  {
    id: 'checkers',
    title: 'Damas',
    subtitle: 'BR 🇧🇷 ou US 🇺🇸',
    category: 'Tabuleiro Clássico',
    filterGroup: 'board',
    coverUrl: '/covers/checkers.webp',
    accentGradient: 'from-rose-600 to-orange-600',
    badgeColor: 'bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-200',
    description: 'Escolha Damas Brasileiras (Dama voadora) ou Americanas, vs IA ou 2P.',
    availableDifficulties: ['easy', 'normal', 'hard', 'extraHard'],
    supportsLocal2P: true,
    isNew: true,
    rulesBullets: [
      'Captura é obrigatória quando disponível, inclusive em cadeia.',
      'Damas Brasileiras: captura também para trás e a Dama voa pela diagonal.',
      'Damas Americanas: pedra captura só para frente e Dama anda 1 casa.',
    ],
  },
  {
    id: 'sudoku',
    title: 'Sudoku',
    subtitle: 'Lógica 9×9 Única',
    category: 'Puzzle Numérico',
    filterGroup: 'puzzle',
    coverUrl: '/covers/sudoku.webp',
    accentGradient: 'from-cyan-500 to-blue-600',
    badgeColor: 'bg-cyan-100 text-cyan-900 dark:bg-cyan-950/70 dark:text-cyan-200',
    description: 'Grade 9×9 de solução única garantida, modo lápis e destaque inteligente.',
    availableDifficulties: ['easy', 'normal', 'hard', 'extraHard'],
    isNew: true,
    rulesBullets: [
      'Preencha todas as casas de 1 a 9 sem repetir na linha, coluna ou bloco 3×3.',
      'Use o modo Lápis para anotar candidatos antes de confirmar.',
      'Cuidado: você tem no máximo 3 erros permitidos por partida.',
    ],
  },
  {
    id: 'colorsort',
    title: 'Ordene as Cores',
    subtitle: 'Tubos de Ensaio',
    category: 'Puzzle Líquido',
    filterGroup: 'puzzle',
    coverUrl: '/covers/colorsort.webp',
    accentGradient: 'from-fuchsia-500 to-violet-600',
    badgeColor: 'bg-fuchsia-100 text-fuchsia-900 dark:bg-fuchsia-950/70 dark:text-fuchsia-200',
    description: 'Organize líquidos coloridos nos vidrinhos até separar cada cor.',
    availableDifficulties: ['easy', 'normal', 'hard', 'extraHard'],
    isNew: true,
    rulesBullets: [
      'Toque em um tubo para pegar o líquido do topo e em outro para despejar.',
      'Só é possível despejar sobre a mesma cor ou em um tubo vazio com espaço.',
      'Use Desfazer, Dica ou +1 Tubo Extra se precisar abrir caminho.',
    ],
  },
  {
    id: 'ludo',
    title: 'Ludo',
    subtitle: '1P+Bots ou 2–4P',
    category: 'Tabuleiro & Dado',
    filterGroup: 'board',
    coverUrl: '/covers/ludo.webp',
    accentGradient: 'from-yellow-500 to-rose-500',
    badgeColor: 'bg-yellow-100 text-yellow-900 dark:bg-yellow-950/70 dark:text-yellow-200',
    description: 'Role o dado, proteja seus peões nas estrelas e chegue ao centro!',
    availableDifficulties: ['easy', 'normal', 'hard', 'extraHard'],
    supportsLocal2P: true,
    supportsMultiLocal: true,
    isNew: true,
    rulesBullets: [
      'Tire 1 ou 6 no dado para sair do castelo (somente o 6 dá jogada extra).',
      'Casas com estrela (⭐) e duplas de 2 peças iguais (🛡️) protegem contra captura.',
      'No fim da trilha, se passar do centro, a peça bate e volta a diferença de casas.',
    ],
  },
  {
    id: 'backgammon',
    title: 'Gamão',
    subtitle: 'Dados & Estratégia',
    category: 'Tabuleiro Clássico',
    filterGroup: 'board',
    coverUrl: '/covers/backgammon.webp',
    accentGradient: 'from-amber-600 to-stone-700',
    badgeColor: 'bg-orange-100 text-orange-900 dark:bg-orange-950/70 dark:text-orange-200',
    description: 'Mova suas 15 pedras pelos triângulos, capture isoladas e faça o bear-off.',
    availableDifficulties: ['easy', 'normal', 'hard', 'extraHard'],
    supportsLocal2P: true,
    isNew: true,
    rulesBullets: [
      'Role os 2 dados (duplas valem 4 movimentos) e avance todas as 15 pedras.',
      'Pedra sozinha pode ser capturada e vai para a barra central.',
      'Com todas as pedras no quadrante final, retire-as do tabuleiro para vencer.',
    ],
  },
];
