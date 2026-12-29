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
  | 'backgammon'
  | 'klondike'
  | 'freecell'
  | 'pyramid'
  | 'truco'
  | 'colorcards'
  | 'game2048'
  | 'minesweeper'
  | 'blockblast'
  | 'termo'
  | 'wordsearch'
  | 'nonogram'
  | 'flow'
  | 'domino'
  | 'connect4'
  | 'reversi'
  | 'gomoku'
  | 'tictactoe'
  | 'mancala'
  | 'dotsandboxes'
  | 'snake'
  | 'brickbreaker'
  | 'flappy'
  | 'airhockey'
  | 'memory'
  | 'simon'
  | 'whack'
  | 'kakuro'
  | 'kenken'
  | 'mahjong'
  | 'pegsolitaire'
  | 'tangram'
  | 'sokoban'
  | 'hexapuzzle'
  | 'sliding15'
  | 'buraco'
  | 'blackjack'
  | 'hearts'
  | 'hangman'
  | 'anagram'
  | 'crossword';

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
  'klondike',
  'freecell',
  'pyramid',
  'truco',
  'colorcards',
  'game2048',
  'minesweeper',
  'blockblast',
  'termo',
  'wordsearch',
  'nonogram',
  'flow',
  'domino',
  'connect4',
  'reversi',
  'gomoku',
  'tictactoe',
  'mancala',
  'dotsandboxes',
  'snake',
  'brickbreaker',
  'flappy',
  'airhockey',
  'memory',
  'simon',
  'whack',
  'kakuro',
  'kenken',
  'mahjong',
  'pegsolitaire',
  'tangram',
  'sokoban',
  'hexapuzzle',
  'sliding15',
  'buraco',
  'blackjack',
  'hearts',
  'hangman',
  'anagram',
  'crossword',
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
  | 'cards'
  | 'puzzle'
  | 'words'
  | 'board'
  | 'action';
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
  filterGroup: 'board' | 'puzzle' | 'cards' | 'words' | 'action';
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
    filterGroup: 'action',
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
    subtitle: 'Paciência Clássica',
    category: 'Baralho Rápido',
    filterGroup: 'cards',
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
    rulesBullets: [
      'Role os 2 dados (duplas valem 4 movimentos) e avance todas as 15 pedras.',
      'Pedra sozinha pode ser capturada e vai para a barra central.',
      'Com todas as pedras no quadrante final, retire-as do tabuleiro para vencer.',
    ],
  },
  {
    id: 'klondike',
    title: 'Paciência Klondike',
    subtitle: 'Clássico 7 Pilhas',
    category: 'Baralho Clássico',
    filterGroup: 'cards',
    coverUrl: '/covers/klondike.webp',
    accentGradient: 'from-emerald-600 to-green-800',
    badgeColor: 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950/70 dark:text-emerald-200',
    description: 'O clássico jogo de Paciência com compras de 1 ou 3 cartas e fundações A→K.',
    availableDifficulties: ['easy', 'normal', 'hard', 'extraHard'],
    rulesBullets: [
      'Empilhe cartas em ordem decrescente alternando cores (vermelho e preto).',
      'Suba todas as cartas às 4 fundações por naipe, do Ás até o Rei.',
      'Use o monte de compra, Desfazer e Autocompletar quando revelar toda a mesa.',
    ],
  },
  {
    id: 'freecell',
    title: 'FreeCell',
    subtitle: '100% Estratégia',
    category: 'Baralho Tático',
    filterGroup: 'cards',
    coverUrl: '/covers/freecell.webp',
    accentGradient: 'from-teal-600 to-cyan-800',
    badgeColor: 'bg-teal-100 text-teal-900 dark:bg-teal-950/70 dark:text-teal-200',
    description: 'Todas as 52 cartas visíveis desde o início com 4 células livres estratégicas.',
    availableDifficulties: ['easy', 'normal', 'hard', 'extraHard'],
    rulesBullets: [
      'Use as células livres no topo como apoio temporário para manobrar cartas.',
      'Monte sequências decrescentes alternando cores nas 8 colunas da mesa.',
      'Envie todas as 52 cartas às fundações de Ás a Rei por naipe para vencer.',
    ],
  },
  {
    id: 'pyramid',
    title: 'Pirâmide',
    subtitle: 'Pares que Somam 13',
    category: 'Baralho Puzzle',
    filterGroup: 'cards',
    coverUrl: '/covers/pyramid.webp',
    accentGradient: 'from-amber-500 to-yellow-700',
    badgeColor: 'bg-amber-100 text-amber-900 dark:bg-amber-950/70 dark:text-amber-200',
    description: 'Combine pares de cartas livres cuja soma seja 13 até desmontar a pirâmide.',
    availableDifficulties: ['easy', 'normal', 'hard', 'extraHard'],
    rulesBullets: [
      'Toque em duas cartas desbloqueadas que somem 13 (ex.: 10+3, Q+A, J+2).',
      'O Rei (K) vale 13 e é removido com um único toque.',
      'Use o baralho de reserva para formar combinações e limpar toda a pirâmide.',
    ],
  },
  {
    id: 'truco',
    title: 'Truco Paulista',
    subtitle: 'Manilhas & Blefe',
    category: 'Baralho Brasileiro',
    filterGroup: 'cards',
    coverUrl: '/covers/truco.webp',
    accentGradient: 'from-green-600 to-lime-700',
    badgeColor: 'bg-lime-100 text-lime-900 dark:bg-lime-950/70 dark:text-lime-200',
    description: 'Truco Paulista raiz com vira, manilhas (Zap, Copas, Espadilha, Pica-fumo) e IA blefadora.',
    availableDifficulties: ['easy', 'normal', 'hard', 'extraHard'],
    rulesBullets: [
      'A carta seguinte ao Vira define as 4 Manilhas mais fortes da rodada.',
      'Vença melhor de 3 vazas e peça Truco, Seis, Nove ou Doze para pressionar a IA.',
      'Chegue a 12 tentos primeiro (atenção à Mão de Onze e Mão de Ferro!).',
    ],
  },
  {
    id: 'colorcards',
    title: 'Cores & Números',
    subtitle: 'Cartas Especiais',
    category: 'Baralho Festa',
    filterGroup: 'cards',
    coverUrl: '/covers/colorcards.webp',
    accentGradient: 'from-rose-500 to-amber-500',
    badgeColor: 'bg-rose-100 text-rose-900 dark:bg-rose-950/70 dark:text-rose-200',
    description: 'Descarte por cor ou número, dispare +2, +4, Inverter e grite ÚLTIMA CARTA!',
    availableDifficulties: ['easy', 'normal', 'hard', 'extraHard'],
    rulesBullets: [
      'Jogue uma carta da mesma cor, mesmo número ou um Curinga sobre o descarte.',
      'Use cartas de ação (+2, Bloquear, Inverter e +4) para virar a partida.',
      'Esvazie sua mão antes dos adversários e não esqueça de avisar na última carta.',
    ],
  },
  {
    id: 'game2048',
    title: '2048',
    subtitle: 'Fusão Numérica',
    category: 'Puzzle Numérico',
    filterGroup: 'puzzle',
    coverUrl: '/covers/game2048.webp',
    accentGradient: 'from-orange-500 to-amber-600',
    badgeColor: 'bg-orange-100 text-orange-900 dark:bg-orange-950/70 dark:text-orange-200',
    description: 'Deslize o tabuleiro para fundir peças iguais até alcançar o bloco lendário 2048.',
    availableDifficulties: ['easy', 'normal', 'hard', 'extraHard'],
    rulesBullets: [
      'Deslize (ou use as setas) para mover todas as peças em uma direção.',
      'Peças com o mesmo número colidem e se somam em uma peça de valor dobrado.',
      'Alcance o bloco alvo da dificuldade sem deixar a grade travar.',
    ],
  },
  {
    id: 'minesweeper',
    title: 'Campo Minado',
    subtitle: 'Dedução Clássica',
    category: 'Puzzle Lógico',
    filterGroup: 'puzzle',
    coverUrl: '/covers/minesweeper.webp',
    accentGradient: 'from-slate-600 to-rose-700',
    badgeColor: 'bg-slate-200 text-slate-900 dark:bg-slate-800 dark:text-slate-100',
    description: 'Primeiro clique sempre seguro, bandeiras rápidas e lógica pura contra minas.',
    availableDifficulties: ['easy', 'normal', 'hard', 'extraHard'],
    rulesBullets: [
      'Toque numa casa para abrir; o primeiro clique nunca acerta uma mina.',
      'Os números indicam quantas minas estão escondidas nas 8 casas vizinhas.',
      'Alterne para Bandeira (🚩) para marcar minas e abra todas as casas seguras.',
    ],
  },
  {
    id: 'blockblast',
    title: 'Block Blast',
    subtitle: 'Combos 10×10',
    category: 'Puzzle Espacial',
    filterGroup: 'puzzle',
    coverUrl: '/covers/blockblast.webp',
    accentGradient: 'from-violet-600 to-fuchsia-600',
    badgeColor: 'bg-violet-100 text-violet-900 dark:bg-violet-950/70 dark:text-violet-200',
    description: 'Encaixe peças na grade 10×10 para limpar linhas, colunas e ativar combos explosivos.',
    availableDifficulties: ['easy', 'normal', 'hard', 'extraHard'],
    rulesBullets: [
      'Escolha uma das 3 peças da bandeja e posicione-a em espaços livres da grade 10×10.',
      'Complete linhas ou colunas inteiras para explodi-las e multiplicar pontos.',
      'Alcance a meta de pontuação antes de ficar sem espaço para as peças.',
    ],
  },
  {
    id: 'termo',
    title: 'Termo PT-BR',
    subtitle: 'Palavras de 5 Letras',
    category: 'Jogo de Palavras',
    filterGroup: 'words',
    coverUrl: '/covers/termo.webp',
    accentGradient: 'from-emerald-500 to-cyan-600',
    badgeColor: 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950/70 dark:text-emerald-200',
    description: 'Descubra a palavra secreta em português em até 6 tentativas com teclado inteligente.',
    availableDifficulties: ['easy', 'normal', 'hard', 'extraHard'],
    rulesBullets: [
      'Digite uma palavra válida de 5 letras em português e pressione Enter.',
      'Verde indica letra certa no lugar certo; amarelo indica letra na palavra em outro lugar.',
      'Acerte a palavra secreta antes de esgotar suas tentativas.',
    ],
  },
  {
    id: 'wordsearch',
    title: 'Caça-Palavras',
    subtitle: 'Temas em PT-BR',
    category: 'Jogo de Palavras',
    filterGroup: 'words',
    coverUrl: '/covers/wordsearch.webp',
    accentGradient: 'from-sky-500 to-indigo-600',
    badgeColor: 'bg-sky-100 text-sky-900 dark:bg-sky-950/70 dark:text-sky-200',
    description: 'Encontre palavras escondidas na horizontal, vertical e diagonal em temas divertidos.',
    availableDifficulties: ['easy', 'normal', 'hard', 'extraHard'],
    rulesBullets: [
      'Arraste o dedo da primeira até a última letra para riscar uma palavra.',
      'Palavras podem aparecer na horizontal, vertical, diagonal e até invertidas.',
      'Encontre todas as palavras da lista para concluir o desafio.',
    ],
  },
  {
    id: 'nonogram',
    title: 'Nonogram',
    subtitle: 'Arte em Pixels',
    category: 'Puzzle Lógico',
    filterGroup: 'puzzle',
    coverUrl: '/covers/nonogram.webp',
    accentGradient: 'from-indigo-600 to-purple-700',
    badgeColor: 'bg-indigo-100 text-indigo-900 dark:bg-indigo-950/70 dark:text-indigo-200',
    description: 'Use as pistas numéricas das linhas e colunas para revelar desenhos em pixel art.',
    availableDifficulties: ['easy', 'normal', 'hard', 'extraHard'],
    rulesBullets: [
      'Os números nas bordas mostram o tamanho dos blocos pintados em cada linha e coluna.',
      'Use o modo Pintar (■) para preencher e o modo Marcar (×) para casas vazias.',
      'Revele toda a ilustração escondida sem estourar o limite de erros.',
    ],
  },
  {
    id: 'flow',
    title: 'Flow',
    subtitle: 'Conecte os Pares',
    category: 'Puzzle de Conexão',
    filterGroup: 'puzzle',
    coverUrl: '/covers/flow.webp',
    accentGradient: 'from-cyan-500 to-blue-700',
    badgeColor: 'bg-cyan-100 text-cyan-900 dark:bg-cyan-950/70 dark:text-cyan-200',
    description: 'Ligue todos os pontos da mesma cor sem cruzar caminhos e preencha 100% da grade.',
    availableDifficulties: ['easy', 'normal', 'hard', 'extraHard'],
    rulesBullets: [
      'Arraste de um ponto colorido até o seu par da mesma cor para criar um tubo.',
      'Tubos não podem se cruzar; cruzar um caminho existente o interrompe.',
      'Conecte todos os pares e preencha cada casa do tabuleiro para vencer.',
    ],
  },
  {
    id: 'domino',
    title: 'Dominó',
    subtitle: 'Clássico Duplo-Seis',
    category: 'Tabuleiro Clássico',
    filterGroup: 'board',
    coverUrl: '/covers/domino.webp',
    accentGradient: 'from-amber-700 to-stone-800',
    badgeColor: 'bg-amber-100 text-amber-900 dark:bg-amber-950/70 dark:text-amber-200',
    description: 'Combine as pontas das 28 pedras duplo-seis, compre do monte e esvazie sua mão antes do rival.',
    availableDifficulties: ['easy', 'normal', 'hard', 'extraHard'],
    supportsLocal2P: true,
    rulesBullets: [
      'Encaixe uma peça cujo número coincida com a ponta esquerda ou direita da mesa.',
      'Sem jogada disponível? Compre do monte até encontrar uma peça válida ou passe a vez.',
      'Vence quem baixar todas as pedras primeiro ou tiver a menor soma em caso de jogo travado.',
    ],
  },
  {
    id: 'connect4',
    title: 'Ligue 4',
    subtitle: 'Quatro em Linha',
    category: 'Tabuleiro Tático',
    filterGroup: 'board',
    coverUrl: '/covers/connect4.webp',
    accentGradient: 'from-blue-600 to-rose-600',
    badgeColor: 'bg-blue-100 text-blue-900 dark:bg-blue-950/70 dark:text-blue-200',
    description: 'Solte fichas na grade 7×6 e forme 4 em linha na horizontal, vertical ou diagonal.',
    availableDifficulties: ['easy', 'normal', 'hard', 'extraHard'],
    supportsLocal2P: true,
    rulesBullets: [
      'Toque em uma das 7 colunas para deixar sua ficha cair na posição livre mais baixa.',
      'Conecte 4 fichas da sua cor em linha horizontal, vertical ou diagonal para vencer.',
      'Fique atento para bloquear as ameaças duplas do adversário no centro do tabuleiro.',
    ],
  },
  {
    id: 'reversi',
    title: 'Reversi',
    subtitle: 'Othello 8×8',
    category: 'Tabuleiro Clássico',
    filterGroup: 'board',
    coverUrl: '/covers/reversi.webp',
    accentGradient: 'from-emerald-700 to-slate-900',
    badgeColor: 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950/70 dark:text-emerald-200',
    description: 'Cerque os discos do oponente nas 8 direções, vire o tabuleiro e domine os cantos.',
    availableDifficulties: ['easy', 'normal', 'hard', 'extraHard'],
    supportsLocal2P: true,
    rulesBullets: [
      'Posicione um disco para prender discos rivais entre a nova peça e outra da sua cor.',
      'Todos os discos presos em linha horizontal, vertical ou diagonal viram para a sua cor.',
      'Os cantos nunca podem ser virados; vence quem terminar com mais discos no tabuleiro.',
    ],
  },
  {
    id: 'gomoku',
    title: 'Gomoku',
    subtitle: 'Cinco em Linha 15×15',
    category: 'Tabuleiro Estratégico',
    filterGroup: 'board',
    coverUrl: '/covers/gomoku.webp',
    accentGradient: 'from-amber-600 to-zinc-800',
    badgeColor: 'bg-amber-100 text-amber-900 dark:bg-amber-950/70 dark:text-amber-200',
    description: 'Posicione pedras pretas e brancas na grade 15×15 e alinhe exatamente cinco seguidas.',
    availableDifficulties: ['easy', 'normal', 'hard', 'extraHard'],
    supportsLocal2P: true,
    rulesBullets: [
      'Alterne turnos colocando uma pedra em qualquer interseção livre da grade 15×15.',
      'Use o botão de zoom para enxergar melhor e posicionar com precisão no celular.',
      'Forme uma sequência contínua de 5 pedras na horizontal, vertical ou diagonal para vencer.',
    ],
  },
  {
    id: 'tictactoe',
    title: 'Jogo da Velha',
    subtitle: '3×3, Infinito, 4×4 e 5×5',
    category: 'Tabuleiro Clássico',
    filterGroup: 'board',
    coverUrl: '/covers/tictactoe.webp',
    accentGradient: 'from-sky-500 to-orange-500',
    badgeColor: 'bg-sky-100 text-sky-900 dark:bg-sky-950/70 dark:text-sky-200',
    description: 'O clássico reinventado com 4 variantes: 3×3 Clássico, 3×3 Infinito, 4×4 e 5×5.',
    availableDifficulties: ['easy', 'normal', 'hard', 'extraHard'],
    supportsLocal2P: true,
    rulesBullets: [
      'Escolha a variante antes de começar: 3×3 Clássico, Infinito, Tático 4×4 ou Mestre 5×5.',
      'No modo Infinito, cada jogador mantém no máximo 3 marcas; a mais antiga sai na 4ª jogada.',
      'Alinhe 3 marcas (nas grades 3×3) ou 4 marcas (nas grades 4×4 e 5×5) para vencer.',
    ],
  },
  {
    id: 'mancala',
    title: 'Mancala',
    subtitle: 'Kalah das Sementes',
    category: 'Tabuleiro Clássico',
    filterGroup: 'board',
    coverUrl: '/covers/mancala.webp',
    accentGradient: 'from-amber-700 to-teal-700',
    badgeColor: 'bg-amber-100 text-amber-900 dark:bg-amber-950/70 dark:text-amber-200',
    description: 'Semeie 48 pedras coloridas em sentido anti-horário, faça capturas opostas e lote seu Kalah.',
    availableDifficulties: ['easy', 'normal', 'hard', 'extraHard'],
    supportsLocal2P: true,
    rulesBullets: [
      'Escolha uma cova do seu lado para distribuir suas sementes uma a uma no sentido anti-horário.',
      'Se a última semente cair no seu depósito, você ganha turno extra imediatamente.',
      'Cair em cova vazia do seu lado captura as sementes da cova oposta do adversário.',
    ],
  },
  {
    id: 'dotsandboxes',
    title: 'Pontos e Caixas',
    subtitle: 'Feche o Quadrado',
    category: 'Tabuleiro Tático',
    filterGroup: 'board',
    coverUrl: '/covers/dotsandboxes.webp',
    accentGradient: 'from-sky-600 to-orange-600',
    badgeColor: 'bg-sky-100 text-sky-900 dark:bg-sky-950/70 dark:text-sky-200',
    description: 'Ligue os pontos, feche quadrados para ganhar turno extra e domine cadeias de caixas.',
    availableDifficulties: ['easy', 'normal', 'hard', 'extraHard'],
    supportsLocal2P: true,
    rulesBullets: [
      'Toque em uma aresta aberta entre dois pontos para traçar sua linha.',
      'Ao fechar o quarto lado de uma caixa, você marca o ponto e joga novamente.',
      'Evite entregar a terceira aresta sem necessidade; vence quem conquistar mais caixas.',
    ],
  },
  {
    id: 'snake',
    title: 'Cobrinha',
    subtitle: 'Clássico, Portal & Turbo',
    category: 'Arcade Retrô',
    filterGroup: 'action',
    coverUrl: '/covers/snake.webp',
    accentGradient: 'from-emerald-500 to-lime-600',
    badgeColor: 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950/70 dark:text-emerald-200',
    description: 'Controle a cobrinha fluida a 60fps, devore maçãs douradas e supere a meta em 3 arenas.',
    availableDifficulties: ['easy', 'normal', 'hard', 'extraHard'],
    rulesBullets: [
      'Deslize na tela, use o D-pad tátil ou as setas/WASD para mudar de direção.',
      'Coma maçãs vermelhas e maçãs douradas temporárias para crescer e somar combos.',
      'Na arena Sem Paredes, atravesse as bordas; no Turbo, o ritmo acelera ainda mais.',
    ],
  },
  {
    id: 'brickbreaker',
    title: 'Quebra-Blocos',
    subtitle: 'Arkanoid & Power-Ups',
    category: 'Arcade Retrô',
    filterGroup: 'action',
    coverUrl: '/covers/brickbreaker.webp',
    accentGradient: 'from-orange-500 to-rose-600',
    badgeColor: 'bg-orange-100 text-orange-900 dark:bg-orange-950/70 dark:text-orange-200',
    description: 'Rebata a esfera, quebre tijolos reforçados e colete multibola, raquete larga e laser.',
    availableDifficulties: ['easy', 'normal', 'hard', 'extraHard'],
    rulesBullets: [
      'Arraste a raquete ou use as setas/A-D; toque ou pressione Espaço para lançar a bola.',
      'Blocos reforçados exigem múltiplos acertos e podem derrubar power-ups valiosos.',
      'Destrua todos os blocos da fase usando suas 3 vidas para avançar de nível.',
    ],
  },
  {
    id: 'flappy',
    title: 'Flappy Pássaro',
    subtitle: 'Precisão & Medalhas',
    category: 'Arcade Reflexo',
    filterGroup: 'action',
    coverUrl: '/covers/flappy.webp',
    accentGradient: 'from-sky-400 to-amber-500',
    badgeColor: 'bg-sky-100 text-sky-900 dark:bg-sky-950/70 dark:text-sky-200',
    description: 'Mantenha o ritmo com um único toque, atravesse os canos e conquiste a medalha de Platina.',
    availableDifficulties: ['easy', 'normal', 'hard', 'extraHard'],
    rulesBullets: [
      'Toque na tela ou pressione Espaço para dar impulso e vencer a gravidade.',
      'Passe pelas aberturas dos canos para pontuar; a velocidade aumenta gradualmente.',
      'Atinja a meta para vencer a fase e siga jogando se quiser bater seu recorde.',
    ],
  },
  {
    id: 'airhockey',
    title: 'Air Hockey',
    subtitle: 'Rink & Multi-Touch 2P',
    category: 'Arcade Esportivo',
    filterGroup: 'action',
    coverUrl: '/covers/airhockey.webp',
    accentGradient: 'from-cyan-500 to-rose-500',
    badgeColor: 'bg-cyan-100 text-cyan-900 dark:bg-cyan-950/70 dark:text-cyan-200',
    description: 'Defenda sua meta, acelere o disco em 60fps e enfrente a IA ou um amigo em tela dividida.',
    availableDifficulties: ['easy', 'normal', 'hard', 'extraHard'],
    supportsLocal2P: true,
    rulesBullets: [
      'Arraste seu taco dentro da sua metade da mesa para rebater e angular o disco.',
      'No modo 2P, cada jogador usa um dedo ao mesmo tempo graças ao suporte multi-touch.',
      'Vence quem marcar primeiro 5 gols no Fácil ou 7 gols nas demais dificuldades.',
    ],
  },
  {
    id: 'memory',
    title: 'Jogo da Memória',
    subtitle: 'Pares & Combo',
    category: 'Reflexo & Foco',
    filterGroup: 'action',
    coverUrl: '/covers/memory.webp',
    accentGradient: 'from-fuchsia-500 to-indigo-600',
    badgeColor: 'bg-fuchsia-100 text-fuchsia-900 dark:bg-fuchsia-950/70 dark:text-fuchsia-200',
    description: 'Vire cartas 3D com ícones de alto contraste, encadeie combos e desafie amigos no 2P.',
    availableDifficulties: ['easy', 'normal', 'hard', 'extraHard'],
    supportsLocal2P: true,
    rulesBullets: [
      'Toque em duas cartas por vez para revelar os símbolos e encontrar pares iguais.',
      'No 1P, acertos seguidos ativam combo multiplicador de até 5× para maior pontuação.',
      'No modo 2P, quem acertar um par mantém a vez e ganha turno extra.',
    ],
  },
  {
    id: 'simon',
    title: 'Genius',
    subtitle: 'Luz & Som Musical',
    category: 'Reflexo & Foco',
    filterGroup: 'action',
    coverUrl: '/covers/simon.webp',
    accentGradient: 'from-emerald-500 to-blue-600',
    badgeColor: 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950/70 dark:text-emerald-200',
    description: 'Ouça as notas musicais, observe os quatro pads luminosos e repita a sequência crescente.',
    availableDifficulties: ['easy', 'normal', 'hard', 'extraHard'],
    rulesBullets: [
      'Observe e escute atentamente a sequência de cores e notas tocada pelo Genius.',
      'Quando aparecer Sua vez, repita todos os pads exatamente na mesma ordem.',
      'A cada rodada um novo tom entra e o ritmo acelera até a meta da dificuldade.',
    ],
  },
  {
    id: 'whack',
    title: 'Bate-Robô',
    subtitle: '60s de Reflexo',
    category: 'Arcade Reflexo',
    filterGroup: 'action',
    coverUrl: '/covers/whack.webp',
    accentGradient: 'from-amber-500 to-red-600',
    badgeColor: 'bg-amber-100 text-amber-900 dark:bg-amber-950/70 dark:text-amber-200',
    description: 'Acerte robôs comuns e dourados em 60 segundos, mantenha o combo e desvie das bombas.',
    availableDifficulties: ['easy', 'normal', 'hard', 'extraHard'],
    rulesBullets: [
      'Toque nos robôs assim que surgirem: comum vale +10 e o robô dourado rápido vale +30.',
      'Evite tocar nas bombas: elas descontam 15 pontos e zeram seu combo multiplicador.',
      'Alcance a meta de pontos antes que o cronômetro de 60 segundos chegue a zero.',
    ],
  },
  {
    id: 'kakuro',
    title: 'Kakuro',
    subtitle: 'Palavras Cruzadas Numéricas',
    category: 'Puzzle Numérico',
    filterGroup: 'puzzle',
    coverUrl: '/covers/kakuro.webp',
    accentGradient: 'from-teal-600 to-cyan-700',
    badgeColor: 'bg-teal-100 text-teal-900 dark:bg-teal-950/70 dark:text-teal-200',
    description: 'Preencha cada faixa com dígitos de 1 a 9 sem repetir para bater as somas das pistas.',
    availableDifficulties: ['easy', 'normal', 'hard', 'extraHard'],
    isNew: true,
    rulesBullets: [
      'Cada pista diagonal indica a soma das casas à direita ou logo abaixo dela.',
      'Use dígitos de 1 a 9 sem repetir nenhum número dentro da mesma faixa de soma.',
      'Ative o modo Lápis para anotar possibilidades e use Dica ou Desfazer quando precisar.',
    ],
  },
  {
    id: 'kenken',
    title: 'KenKen',
    subtitle: 'Gaiolas de Cálculo',
    category: 'Puzzle Numérico',
    filterGroup: 'puzzle',
    coverUrl: '/covers/kenken.webp',
    accentGradient: 'from-indigo-500 to-sky-600',
    badgeColor: 'bg-indigo-100 text-indigo-900 dark:bg-indigo-950/70 dark:text-indigo-200',
    description: 'Combine lógica de Quadrado Latino com gaiolas aritméticas de soma, subtração, produto e divisão.',
    availableDifficulties: ['easy', 'normal', 'hard', 'extraHard'],
    isNew: true,
    rulesBullets: [
      'Não repita números em nenhuma linha ou coluna da grade (de 1 até o tamanho do tabuleiro).',
      'As casas dentro de cada gaiola destacada devem resultar no alvo usando a operação indicada.',
      'Alterne o modo Lápis para rascunhar candidatos e validar cada bloco com precisão.',
    ],
  },
  {
    id: 'mahjong',
    title: 'Mahjong Solitaire',
    subtitle: 'Pares em Camadas 3D',
    category: 'Puzzle Zen',
    filterGroup: 'puzzle',
    coverUrl: '/covers/mahjong.webp',
    accentGradient: 'from-emerald-600 to-amber-600',
    badgeColor: 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950/70 dark:text-emerald-200',
    description: 'Encontre pares de peças livres em tabuleiros empilhados de até 4 camadas e limpe a mesa.',
    availableDifficulties: ['easy', 'normal', 'hard', 'extraHard'],
    isNew: true,
    rulesBullets: [
      'Toque em duas peças idênticas que estejam livres no topo e com pelo menos uma lateral aberta.',
      'Remova pares estrategicamente para destravar as camadas inferiores do empilhamento.',
      'Use Dica, Desfazer ou Embaralhar se ficar sem combinações disponíveis.',
    ],
  },
  {
    id: 'pegsolitaire',
    title: 'Resta Um',
    subtitle: '4 Tabuleiros Clássicos',
    category: 'Puzzle Clássico',
    filterGroup: 'puzzle',
    coverUrl: '/covers/pegsolitaire.webp',
    accentGradient: 'from-amber-600 to-orange-700',
    badgeColor: 'bg-amber-100 text-amber-900 dark:bg-amber-950/70 dark:text-amber-200',
    description: 'Salte pinos na horizontal ou vertical até deixar apenas uma peça no tabuleiro.',
    availableDifficulties: ['easy', 'normal', 'hard', 'extraHard'],
    isNew: true,
    rulesBullets: [
      'Selecione um pino e salte sobre um pino vizinho para uma casa vazia logo depois dele.',
      'O pino saltado é removido imediatamente; use Desfazer se quiser testar outra rota.',
      'Vença ao restar apenas 1 pino, com bônus extra ao terminar na casa alvo.',
    ],
  },
  {
    id: 'tangram',
    title: 'Tangram',
    subtitle: '16 Silhuetas Geométricas',
    category: 'Puzzle Espacial',
    filterGroup: 'puzzle',
    coverUrl: '/covers/tangram.webp',
    accentGradient: 'from-rose-500 to-amber-500',
    badgeColor: 'bg-rose-100 text-rose-900 dark:bg-rose-950/70 dark:text-rose-200',
    description: 'Arraste, gire e espelhe as 7 peças clássicas para preencher cada silhueta com perfeição.',
    availableDifficulties: ['easy', 'normal', 'hard', 'extraHard'],
    isNew: true,
    rulesBullets: [
      'Arraste cada uma das 7 peças coloridas para dentro do contorno da figura.',
      'Use os botões de rotação em 45° e Espelhar para orientar corretamente o paralelogramo.',
      'As peças se encaixam magneticamente ao se aproximarem da posição correta; use Dica se precisar.',
    ],
  },
  {
    id: 'sokoban',
    title: 'Sokoban',
    subtitle: '20 Fases de Empurrar',
    category: 'Puzzle Lógico',
    filterGroup: 'puzzle',
    coverUrl: '/covers/sokoban.webp',
    accentGradient: 'from-amber-700 to-slate-800',
    badgeColor: 'bg-amber-100 text-amber-900 dark:bg-amber-950/70 dark:text-amber-200',
    description: 'Empurre todas as caixas até os alvos sem travá-las nos cantos em 20 fases curadas.',
    availableDifficulties: ['easy', 'normal', 'hard', 'extraHard'],
    isNew: true,
    rulesBullets: [
      'Mova o personagem deslizando, usando o D-pad ou as setas/WASD para empurrar uma caixa por vez.',
      'Não é possível puxar caixas nem empurrar duas juntas; atenção aos cantos sem saída.',
      'Coloque todas as caixas sobre os marcadores alvo para concluir a fase.',
    ],
  },
  {
    id: 'hexapuzzle',
    title: 'Hexa Puzzle',
    subtitle: 'Combos em 3 Eixos',
    category: 'Puzzle Espacial',
    filterGroup: 'puzzle',
    coverUrl: '/covers/hexapuzzle.webp',
    accentGradient: 'from-violet-600 to-cyan-600',
    badgeColor: 'bg-violet-100 text-violet-900 dark:bg-violet-950/70 dark:text-violet-200',
    description: 'Encaixe peças hexagonais e limpe linhas completas nos três eixos para multiplicar pontos.',
    availableDifficulties: ['easy', 'normal', 'hard', 'extraHard'],
    isNew: true,
    rulesBullets: [
      'Escolha uma das 3 peças da bandeja e encaixe nos espaços livres do tabuleiro hexagonal.',
      'Complete faixas inteiras em qualquer um dos 3 eixos para limpá-las e ativar combos.',
      'Atinja a meta de pontos antes de ficar sem espaço para as peças disponíveis.',
    ],
  },
  {
    id: 'sliding15',
    title: 'Quebra-Cabeça 15',
    subtitle: 'Bloco Deslizante',
    category: 'Puzzle Clássico',
    filterGroup: 'puzzle',
    coverUrl: '/covers/sliding15.webp',
    accentGradient: 'from-sky-600 to-indigo-700',
    badgeColor: 'bg-sky-100 text-sky-900 dark:bg-sky-950/70 dark:text-sky-200',
    description: 'Ordene os números deslizando peças ou linhas inteiras em grades 3×3, 4×4 e 5×5.',
    availableDifficulties: ['easy', 'normal', 'hard', 'extraHard'],
    isNew: true,
    rulesBullets: [
      'Toque em uma peça na mesma linha ou coluna do espaço vazio para deslizá-la em bloco.',
      'As cores ajudam a identificar cada linha e todo tabuleiro gerado tem solução garantida.',
      'Organize os números em ordem crescente com o menor número de movimentos possível.',
    ],
  },
  {
    id: 'buraco',
    title: 'Buraco Aberto',
    subtitle: 'Canastras & Morto',
    category: 'Baralho Brasileiro',
    filterGroup: 'cards',
    coverUrl: '/covers/buraco.webp',
    accentGradient: 'from-emerald-700 to-teal-900',
    badgeColor: 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950/70 dark:text-emerald-200',
    description: 'Duelo 1v1 com 2 baralhos, sequências do mesmo naipe, canastra limpa, suja e morto.',
    availableDifficulties: ['easy', 'normal', 'hard', 'extraHard'],
    isNew: true,
    rulesBullets: [
      'Compre uma carta do monte ou recolha o lixo inteiro, baixe jogos de 3+ cartas e descarte uma.',
      'O 2 funciona como coringa (máximo 1 por jogo); canastras de 7+ cartas rendem +100 ou +200 pontos.',
      'Pegue o morto ao esvaziar a mão e bata após fechar ao menos uma canastra para encerrar a rodada.',
    ],
  },
  {
    id: 'blackjack',
    title: 'Blackjack 21',
    subtitle: 'Pontos de Mesa',
    category: 'Baralho Tático',
    filterGroup: 'cards',
    coverUrl: '/covers/blackjack.webp',
    accentGradient: 'from-slate-800 to-emerald-700',
    badgeColor: 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950/70 dark:text-emerald-200',
    description: 'Alcance a Meta de Pontos gerenciando seu Risco da Rodada sem ultrapassar 21.',
    availableDifficulties: ['easy', 'normal', 'hard', 'extraHard'],
    isNew: true,
    rulesBullets: [
      'Defina o Risco da Rodada usando apenas Pontos de Mesa virtuais (10, 25 ou 50 pontos).',
      'Escolha Pedir, Parar, Dobrar ou Dividir para somar mais perto de 21 do que o Dealer sem estourar.',
      'Alcance a Meta de Pontos antes do fim das rodadas para vencer a partida.',
    ],
  },
  {
    id: 'hearts',
    title: 'Copas',
    subtitle: 'Você vs. 3 Bots',
    category: 'Baralho Clássico',
    filterGroup: 'cards',
    coverUrl: '/covers/hearts.webp',
    accentGradient: 'from-rose-600 to-slate-900',
    badgeColor: 'bg-rose-100 text-rose-900 dark:bg-rose-950/70 dark:text-rose-200',
    description: 'Evite levar cartas de Copas e a Dama de Espadas, ou tente Atirar na Lua contra 3 bots.',
    availableDifficulties: ['easy', 'normal', 'hard', 'extraHard'],
    isNew: true,
    rulesBullets: [
      'Passe 3 cartas na rotação da rodada e siga o naipe puxado (a primeira vaza começa com 2 de Paus).',
      'Cada carta de Copas soma +1 ponto de penalidade e a Dama de Espadas soma +13 pontos.',
      'Quem capturar todas as 26 penalidades Atira na Lua (0 pontos e +26 aos rivais); vence a menor soma.',
    ],
  },
  {
    id: 'hangman',
    title: 'Forca PT-BR',
    subtitle: 'Séries Temáticas',
    category: 'Jogo de Palavras',
    filterGroup: 'words',
    coverUrl: '/covers/hangman.webp',
    accentGradient: 'from-sky-600 to-violet-600',
    badgeColor: 'bg-sky-100 text-sky-900 dark:bg-sky-950/70 dark:text-sky-200',
    description: 'Descubra palavras em português com dicas curtas e acentuação automática em séries rápidas.',
    availableDifficulties: ['easy', 'normal', 'hard', 'extraHard'],
    isNew: true,
    rulesBullets: [
      'Toque nas letras do teclado na tela ou digite no teclado físico para revelar a palavra oculta.',
      'Acentos e cedilha são preenchidos automaticamente conforme você acerta cada letra base.',
      'Você pode cometer até 6 erros por palavra; use Dica quando precisar e complete a série.',
    ],
  },
  {
    id: 'anagram',
    title: 'Anagrama',
    subtitle: 'Combine as Letras',
    category: 'Jogo de Palavras',
    filterGroup: 'words',
    coverUrl: '/covers/anagram.webp',
    accentGradient: 'from-orange-500 to-fuchsia-600',
    badgeColor: 'bg-orange-100 text-orange-900 dark:bg-orange-950/70 dark:text-orange-200',
    description: 'Forme palavras válidas com as peças disponíveis, encontre a palavra-chave e some extras.',
    availableDifficulties: ['easy', 'normal', 'hard', 'extraHard'],
    isNew: true,
    rulesBullets: [
      'Toque nas letras embaralhadas (ou digite no teclado) para montar palavras em português.',
      'Encontre a quantidade meta de palavras do desafio e ganhe bônus ao descobrir a palavra-chave.',
      'Palavras extras válidas de 5 letras também rendem pontos; use Embaralhar e Dica livremente.',
    ],
  },
  {
    id: 'crossword',
    title: 'Palavras Cruzadas',
    subtitle: 'Grades Temáticas PT-BR',
    category: 'Jogo de Palavras',
    filterGroup: 'words',
    coverUrl: '/covers/crossword.webp',
    accentGradient: 'from-cyan-600 to-indigo-700',
    badgeColor: 'bg-cyan-100 text-cyan-900 dark:bg-cyan-950/70 dark:text-cyan-200',
    description: 'Resolva 16 grades temáticas em português de 5×5 a 9×9 com pistas diretas e interseções.',
    availableDifficulties: ['easy', 'normal', 'hard', 'extraHard'],
    isNew: true,
    rulesBullets: [
      'Toque em uma casa para selecionar a pista; toque novamente na mesma casa para alternar entre horizontal e vertical.',
      'Use o teclado compacto na tela ou o teclado físico (setas e Tab ajudam a navegar pelas pistas).',
      'Confira as interseções entre as palavras e use Dica para revelar e travar uma letra correta.',
    ],
  },
];
