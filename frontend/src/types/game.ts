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
  | 'flow';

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
    subtitle: 'Cartas Cassino',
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
    isNew: true,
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
    isNew: true,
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
    isNew: true,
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
    isNew: true,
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
    isNew: true,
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
    isNew: true,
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
    isNew: true,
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
    isNew: true,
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
    isNew: true,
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
    isNew: true,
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
    isNew: true,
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
    isNew: true,
    rulesBullets: [
      'Arraste de um ponto colorido até o seu par da mesma cor para criar um tubo.',
      'Tubos não podem se cruzar; cruzar um caminho existente o interrompe.',
      'Conecte todos os pares e preencha cada casa do tabuleiro para vencer.',
    ],
  },
];
