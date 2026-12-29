import {
  createElement,
  lazy,
  type ComponentType,
  type LazyExoticComponent,
} from 'react';
import {
  ALL_GAME_IDS,
  GAMES_CATALOG,
  type Difficulty,
  type GameId,
  type GameMetadata,
} from '../types/game';
import type { GridFormatMode } from '../store/useGameStore';
import { getGridDimensionsForDifficulty } from './arrows/engine';
import { getBattleshipGridDimensions } from './battleship/engine';
import {
  CheckersConfigPanel,
  GridFormatConfigPanel,
  LudoConfigPanel,
  SnakeConfigPanel,
  SoccerConfigPanel,
  TicTacToeConfigPanel,
} from '../components/difficulty/GameConfigPanels';

export type GameEngineFamily =
  | 'cards'
  | 'grid_puzzle'
  | 'board'
  | 'arcade_physics'
  | 'words';

export interface GameLaunchProps {
  difficulty: Difficulty;
  mode: '1p' | '2p';
  ludoHumans: 1 | 2 | 3 | 4;
  ludoBots: 0 | 1 | 2 | 3;
  ludoQuickMode: boolean;
  onBack: () => void;
}

export interface DifficultyModalContext {
  gridFormatMode: GridFormatMode;
  ludoHumans: 1 | 2 | 3 | 4;
  ludoBots: 0 | 1 | 2 | 3;
  ludoQuickMode: boolean;
  gamePrefs?: Record<string, Record<string, unknown>>;
}

export interface CoachTip {
  headline: string;
  steps: readonly string[];
  gestureHint: string;
}

export interface GamePlugin {
  id: GameId;
  metadata: GameMetadata;
  engineFamily: GameEngineFamily;
  supportsDailyChallenge: boolean;
  coachTip: CoachTip;
  supportsGridFormat?: boolean;
  Component: LazyExoticComponent<ComponentType<GameLaunchProps>>;
  getDifficultySubtitle: (
    difficulty: Difficulty,
    ctx: { gridFormatMode: GridFormatMode },
  ) => string;
  getSessionVariant: (
    difficulty: Difficulty,
    ctx: DifficultyModalContext,
  ) => string;
  ConfigPanel?: ComponentType;
  hideDifficultyCard?: (ctx: DifficultyModalContext) => boolean;
  getPrimaryActionLabel?: (
    ctx: DifficultyModalContext & { inProgress1P: boolean },
  ) => string;
}

type LazyGameModule = { default: ComponentType<GameLaunchProps> };
type LazyGameLoader = () => Promise<LazyGameModule>;

const CATALOG_BY_ID = new Map<GameId, GameMetadata>(
  GAMES_CATALOG.map((game) => [game.id, game]),
);

function getRequiredMetadata(gameId: GameId): GameMetadata {
  const meta = CATALOG_BY_ID.get(gameId);
  if (!meta) {
    throw new Error(`Metadados ausentes em GAMES_CATALOG para o jogo "${gameId}"`);
  }
  return meta;
}

const GAME_LOADERS: Record<GameId, LazyGameLoader> = {
  arrows: () =>
    import('./arrows/ArrowsGame').then(({ ArrowsGame }) => ({
      default: function ArrowsPluginView(props: GameLaunchProps) {
        return createElement(ArrowsGame, {
          difficulty: props.difficulty,
          onBack: props.onBack,
        });
      },
    })),
  battleship: () =>
    import('./battleship/BattleshipGame').then(({ BattleshipGame }) => ({
      default: function BattleshipPluginView(props: GameLaunchProps) {
        return createElement(BattleshipGame, {
          difficulty: props.difficulty,
          onBack: props.onBack,
        });
      },
    })),
  spider: () =>
    import('./spider/SpiderGame').then(({ SpiderGame }) => ({
      default: function SpiderPluginView(props: GameLaunchProps) {
        return createElement(SpiderGame, {
          difficulty: props.difficulty,
          onBack: props.onBack,
        });
      },
    })),
  soccer: () =>
    import('./soccer/SoccerGame').then(({ SoccerGame }) => ({
      default: function SoccerPluginView(props: GameLaunchProps) {
        return createElement(SoccerGame, {
          difficulty: props.difficulty,
          mode: props.mode,
          onBack: props.onBack,
        });
      },
    })),
  chess: () =>
    import('./chess/ChessGame').then(({ ChessGame }) => ({
      default: function ChessPluginView(props: GameLaunchProps) {
        return createElement(ChessGame, {
          difficulty: props.difficulty,
          mode: props.mode,
          onBack: props.onBack,
        });
      },
    })),
  checkers: () =>
    import('./checkers/CheckersGame').then(({ CheckersGame }) => ({
      default: function CheckersPluginView(props: GameLaunchProps) {
        return createElement(CheckersGame, {
          difficulty: props.difficulty,
          mode: props.mode,
          onBack: props.onBack,
        });
      },
    })),
  sudoku: () =>
    import('./sudoku/SudokuGame').then(({ SudokuGame }) => ({
      default: function SudokuPluginView(props: GameLaunchProps) {
        return createElement(SudokuGame, {
          difficulty: props.difficulty,
          onBack: props.onBack,
        });
      },
    })),
  colorsort: () =>
    import('./colorsort/ColorSortGame').then(({ ColorSortGame }) => ({
      default: function ColorSortPluginView(props: GameLaunchProps) {
        return createElement(ColorSortGame, {
          difficulty: props.difficulty,
          onBack: props.onBack,
        });
      },
    })),
  ludo: () =>
    import('./ludo/LudoGame').then(({ LudoGame }) => ({
      default: function LudoPluginView(props: GameLaunchProps) {
        return createElement(LudoGame, {
          difficulty: props.difficulty,
          humans: props.ludoHumans,
          bots: props.ludoBots,
          quickMode: props.ludoQuickMode,
          onBack: props.onBack,
        });
      },
    })),
  backgammon: () =>
    import('./backgammon/BackgammonGame').then(({ BackgammonGame }) => ({
      default: function BackgammonPluginView(props: GameLaunchProps) {
        return createElement(BackgammonGame, {
          difficulty: props.difficulty,
          mode: props.mode,
          onBack: props.onBack,
        });
      },
    })),
  klondike: () =>
    import('./klondike/KlondikeGame').then(({ KlondikeGame }) => ({
      default: function KlondikePluginView(props: GameLaunchProps) {
        return createElement(KlondikeGame, {
          difficulty: props.difficulty,
          onBack: props.onBack,
        });
      },
    })),
  freecell: () =>
    import('./freecell/FreeCellGame').then(({ FreeCellGame }) => ({
      default: function FreeCellPluginView(props: GameLaunchProps) {
        return createElement(FreeCellGame, {
          difficulty: props.difficulty,
          onBack: props.onBack,
        });
      },
    })),
  pyramid: () =>
    import('./pyramid/PyramidGame').then(({ PyramidGame }) => ({
      default: function PyramidPluginView(props: GameLaunchProps) {
        return createElement(PyramidGame, {
          difficulty: props.difficulty,
          onBack: props.onBack,
        });
      },
    })),
  truco: () =>
    import('./truco/TrucoGame').then(({ TrucoGame }) => ({
      default: function TrucoPluginView(props: GameLaunchProps) {
        return createElement(TrucoGame, {
          difficulty: props.difficulty,
          onBack: props.onBack,
        });
      },
    })),
  colorcards: () =>
    import('./colorcards/ColorCardsGame').then(({ ColorCardsGame }) => ({
      default: function ColorCardsPluginView(props: GameLaunchProps) {
        return createElement(ColorCardsGame, {
          difficulty: props.difficulty,
          onBack: props.onBack,
        });
      },
    })),
  game2048: () =>
    import('./game2048/Game2048').then(({ Game2048 }) => ({
      default: function Game2048PluginView(props: GameLaunchProps) {
        return createElement(Game2048, {
          difficulty: props.difficulty,
          onBack: props.onBack,
        });
      },
    })),
  minesweeper: () =>
    import('./minesweeper/MinesweeperGame').then(({ MinesweeperGame }) => ({
      default: function MinesweeperPluginView(props: GameLaunchProps) {
        return createElement(MinesweeperGame, {
          difficulty: props.difficulty,
          onBack: props.onBack,
        });
      },
    })),
  blockblast: () =>
    import('./blockblast/BlockBlastGame').then(({ BlockBlastGame }) => ({
      default: function BlockBlastPluginView(props: GameLaunchProps) {
        return createElement(BlockBlastGame, {
          difficulty: props.difficulty,
          onBack: props.onBack,
        });
      },
    })),
  termo: () =>
    import('./termo/TermoGame').then(({ TermoGame }) => ({
      default: function TermoPluginView(props: GameLaunchProps) {
        return createElement(TermoGame, {
          difficulty: props.difficulty,
          onBack: props.onBack,
        });
      },
    })),
  wordsearch: () =>
    import('./wordsearch/WordSearchGame').then(({ WordSearchGame }) => ({
      default: function WordSearchPluginView(props: GameLaunchProps) {
        return createElement(WordSearchGame, {
          difficulty: props.difficulty,
          onBack: props.onBack,
        });
      },
    })),
  nonogram: () =>
    import('./nonogram/NonogramGame').then(({ NonogramGame }) => ({
      default: function NonogramPluginView(props: GameLaunchProps) {
        return createElement(NonogramGame, {
          difficulty: props.difficulty,
          onBack: props.onBack,
        });
      },
    })),
  flow: () =>
    import('./flow/FlowGame').then(({ FlowGame }) => ({
      default: function FlowPluginView(props: GameLaunchProps) {
        return createElement(FlowGame, {
          difficulty: props.difficulty,
          onBack: props.onBack,
        });
      },
    })),
  domino: () =>
    import('./domino/DominoGame').then(({ DominoGame }) => ({
      default: function DominoPluginView(props: GameLaunchProps) {
        return createElement(DominoGame, {
          difficulty: props.difficulty,
          mode: props.mode,
          onBack: props.onBack,
        });
      },
    })),
  connect4: () =>
    import('./connect4/Connect4Game').then(({ Connect4Game }) => ({
      default: function Connect4PluginView(props: GameLaunchProps) {
        return createElement(Connect4Game, {
          difficulty: props.difficulty,
          mode: props.mode,
          onBack: props.onBack,
        });
      },
    })),
  reversi: () =>
    import('./reversi/ReversiGame').then(({ ReversiGame }) => ({
      default: function ReversiPluginView(props: GameLaunchProps) {
        return createElement(ReversiGame, {
          difficulty: props.difficulty,
          mode: props.mode,
          onBack: props.onBack,
        });
      },
    })),
  gomoku: () =>
    import('./gomoku/GomokuGame').then(({ GomokuGame }) => ({
      default: function GomokuPluginView(props: GameLaunchProps) {
        return createElement(GomokuGame, {
          difficulty: props.difficulty,
          mode: props.mode,
          onBack: props.onBack,
        });
      },
    })),
  tictactoe: () =>
    import('./tictactoe/TicTacToeGame').then(({ TicTacToeGame }) => ({
      default: function TicTacToePluginView(props: GameLaunchProps) {
        return createElement(TicTacToeGame, {
          difficulty: props.difficulty,
          mode: props.mode,
          onBack: props.onBack,
        });
      },
    })),
  mancala: () =>
    import('./mancala/MancalaGame').then(({ MancalaGame }) => ({
      default: function MancalaPluginView(props: GameLaunchProps) {
        return createElement(MancalaGame, {
          difficulty: props.difficulty,
          mode: props.mode,
          onBack: props.onBack,
        });
      },
    })),
  dotsandboxes: () =>
    import('./dotsandboxes/DotsAndBoxesGame').then(({ DotsAndBoxesGame }) => ({
      default: function DotsAndBoxesPluginView(props: GameLaunchProps) {
        return createElement(DotsAndBoxesGame, {
          difficulty: props.difficulty,
          mode: props.mode,
          onBack: props.onBack,
        });
      },
    })),
  snake: () =>
    import('./snake/SnakeGame').then(({ SnakeGame }) => ({
      default: function SnakePluginView(props: GameLaunchProps) {
        return createElement(SnakeGame, {
          difficulty: props.difficulty,
          onBack: props.onBack,
        });
      },
    })),
  brickbreaker: () =>
    import('./brickbreaker/BrickBreakerGame').then(({ BrickBreakerGame }) => ({
      default: function BrickBreakerPluginView(props: GameLaunchProps) {
        return createElement(BrickBreakerGame, {
          difficulty: props.difficulty,
          onBack: props.onBack,
        });
      },
    })),
  flappy: () =>
    import('./flappy/FlappyGame').then(({ FlappyGame }) => ({
      default: function FlappyPluginView(props: GameLaunchProps) {
        return createElement(FlappyGame, {
          difficulty: props.difficulty,
          onBack: props.onBack,
        });
      },
    })),
  airhockey: () =>
    import('./airhockey/AirHockeyGame').then(({ AirHockeyGame }) => ({
      default: function AirHockeyPluginView(props: GameLaunchProps) {
        return createElement(AirHockeyGame, {
          difficulty: props.difficulty,
          mode: props.mode,
          onBack: props.onBack,
        });
      },
    })),
  memory: () =>
    import('./memory/MemoryGame').then(({ MemoryGame }) => ({
      default: function MemoryPluginView(props: GameLaunchProps) {
        return createElement(MemoryGame, {
          difficulty: props.difficulty,
          mode: props.mode,
          onBack: props.onBack,
        });
      },
    })),
  simon: () =>
    import('./simon/SimonGame').then(({ SimonGame }) => ({
      default: function SimonPluginView(props: GameLaunchProps) {
        return createElement(SimonGame, {
          difficulty: props.difficulty,
          onBack: props.onBack,
        });
      },
    })),
  whack: () =>
    import('./whack/WhackGame').then(({ WhackGame }) => ({
      default: function WhackPluginView(props: GameLaunchProps) {
        return createElement(WhackGame, {
          difficulty: props.difficulty,
          onBack: props.onBack,
        });
      },
    })),
};

const defaultSessionVariant = (difficulty: Difficulty): string => difficulty;

const gridSessionVariant = (
  difficulty: Difficulty,
  ctx: DifficultyModalContext,
): string => `${difficulty}-${ctx.gridFormatMode}`;

export const GAME_REGISTRY: Record<GameId, GamePlugin> = {
  arrows: {
    id: 'arrows',
    metadata: getRequiredMetadata('arrows'),
    engineFamily: 'grid_puzzle',
    supportsDailyChallenge: true,
    supportsGridFormat: true,
    coachTip: {
      headline: 'Libere todas as setas',
      steps: [
        'Toque numa seta para ela deslizar na direção em que aponta.',
        'Ela só sai se o caminho estiver livre, sem outras setas na frente.',
        'Esvazie o tabuleiro inteiro antes de acabarem as vidas.',
      ],
      gestureHint: 'Toque na seta com caminho livre',
    },
    Component: lazy(GAME_LOADERS.arrows),
    ConfigPanel: GridFormatConfigPanel,
    getSessionVariant: gridSessionVariant,
    getDifficultySubtitle: (difficulty, { gridFormatMode }) => {
      const dims = getGridDimensionsForDifficulty(difficulty, gridFormatMode);
      const desc: Record<Difficulty, string> = {
        easy: 'Mais caminhos livres',
        normal: 'Bloqueios intermediários',
        hard: 'Poucas saídas livres',
        extraHard: 'Funil extremo',
      };
      return `Grade ${dims.cols}×${dims.rows} • ${desc[difficulty]}`;
    },
  },
  battleship: {
    id: 'battleship',
    metadata: getRequiredMetadata('battleship'),
    engineFamily: 'board',
    supportsDailyChallenge: false,
    supportsGridFormat: true,
    coachTip: {
      headline: 'Afunde a frota inimiga',
      steps: [
        'Toque numa casa do mar inimigo para disparar.',
        'Acertou? Continue por perto até afundar o navio inteiro.',
        'Vence quem afundar todos os navios do adversário primeiro.',
      ],
      gestureHint: 'Toque numa casa do radar para atirar',
    },
    Component: lazy(GAME_LOADERS.battleship),
    ConfigPanel: GridFormatConfigPanel,
    getSessionVariant: gridSessionVariant,
    getDifficultySubtitle: (difficulty, { gridFormatMode }) => {
      const dims = getBattleshipGridDimensions(difficulty, gridFormatMode);
      const desc: Record<Difficulty, string> = {
        easy: '7 navios • IA Recruta',
        normal: '10 navios • IA Caçadora',
        hard: '13 navios • IA Mapa de Calor',
        extraHard: '16 navios • IA Almirante',
      };
      return `Grade ${dims.cols}×${dims.rows} • ${desc[difficulty]}`;
    },
  },
  spider: {
    id: 'spider',
    metadata: getRequiredMetadata('spider'),
    engineFamily: 'cards',
    supportsDailyChallenge: true,
    coachTip: {
      headline: 'Monte sequências de K até A',
      steps: [
        'Mova cartas em ordem decrescente para outra coluna (ex.: 7 sobre 8).',
        'Complete uma sequência de K até A do mesmo naipe para removê-la.',
        'Sem jogadas? Toque no monte para distribuir novas cartas.',
      ],
      gestureHint: 'Toque numa carta e depois na coluna de destino',
    },
    Component: lazy(GAME_LOADERS.spider),
    getSessionVariant: defaultSessionVariant,
    getDifficultySubtitle: (difficulty) =>
      ({
        easy: '8 montes na mesa • 1 naipe (♠)',
        normal: '7 montes na mesa • 2 naipes (♠ ♥)',
        hard: '6 montes na mesa • 3 naipes (♠ ♥ ♣)',
        extraHard: '5 montes na mesa • 4 naipes (♠ ♥ ♣ ♦)',
      })[difficulty],
  },
  soccer: {
    id: 'soccer',
    metadata: getRequiredMetadata('soccer'),
    engineFamily: 'arcade_physics',
    supportsDailyChallenge: false,
    coachTip: {
      headline: 'Chute e marque gols',
      steps: [
        'Arraste para trás a partir do seu jogador para mirar e dar força.',
        'Solte para chutar a bola; os turnos se alternam com o adversário.',
        'Faça mais gols do que o rival para vencer a partida.',
      ],
      gestureHint: 'Arraste e solte para chutar',
    },
    Component: lazy(GAME_LOADERS.soccer),
    ConfigPanel: SoccerConfigPanel,
    getSessionVariant: defaultSessionVariant,
    getDifficultySubtitle: (difficulty) =>
      ({
        easy: '3×3 em campo • IA Recruta',
        normal: '3×3 em campo • IA Tática',
        hard: '4×4 em campo • IA Avançada',
        extraHard: '5×5 em campo • IA Campeã Mundial',
      })[difficulty],
  },
  chess: {
    id: 'chess',
    metadata: getRequiredMetadata('chess'),
    engineFamily: 'board',
    supportsDailyChallenge: false,
    coachTip: {
      headline: 'Dê xeque-mate no rei rival',
      steps: [
        'Toque numa peça sua para ver as casas permitidas.',
        'Toque numa casa destacada para mover ou capturar.',
        'Encurrale o rei adversário sem saída para vencer.',
      ],
      gestureHint: 'Toque na peça e depois na casa destacada',
    },
    Component: lazy(GAME_LOADERS.chess),
    getSessionVariant: defaultSessionVariant,
    getDifficultySubtitle: (difficulty) =>
      ({
        easy: 'IA Iniciante • ideal para treinar',
        normal: 'IA Tática • calcula respostas',
        hard: 'IA Mestre • busca profunda Alpha-Beta',
        extraHard: 'IA Grande Mestre • desafio máximo',
      })[difficulty],
  },
  checkers: {
    id: 'checkers',
    metadata: getRequiredMetadata('checkers'),
    engineFamily: 'board',
    supportsDailyChallenge: false,
    coachTip: {
      headline: 'Capture todas as peças rivais',
      steps: [
        'Mova suas peças em diagonal, uma casa por vez.',
        'Pule sobre uma peça rival para capturá-la; a captura é obrigatória.',
        'Chegue ao outro lado do tabuleiro para virar dama.',
      ],
      gestureHint: 'Toque na peça e depois na casa de destino',
    },
    Component: lazy(GAME_LOADERS.checkers),
    ConfigPanel: CheckersConfigPanel,
    getSessionVariant: defaultSessionVariant,
    getDifficultySubtitle: (difficulty) =>
      ({
        easy: 'IA Recruta • ritmo tranquilo',
        normal: 'IA Estratégica • protege damas',
        hard: 'IA Competitiva • calcula cadeias',
        extraHard: 'IA Campeã • leitura profunda',
      })[difficulty],
  },
  sudoku: {
    id: 'sudoku',
    metadata: getRequiredMetadata('sudoku'),
    engineFamily: 'grid_puzzle',
    supportsDailyChallenge: true,
    coachTip: {
      headline: 'Preencha de 1 a 9',
      steps: [
        'Toque numa casa vazia e escolha um número no teclado.',
        'Não repita número na mesma linha, coluna ou quadrado 3×3.',
        'Travou? Use a dica para revelar uma casa.',
      ],
      gestureHint: 'Toque na casa e depois no número',
    },
    Component: lazy(GAME_LOADERS.sudoku),
    getSessionVariant: defaultSessionVariant,
    getDifficultySubtitle: (difficulty) =>
      ({
        easy: '~42 pistas • solução única',
        normal: '~34 pistas • dedução moderada',
        hard: '~28 pistas • alta dedução',
        extraHard: '~23 pistas • nível mestre',
      })[difficulty],
  },
  colorsort: {
    id: 'colorsort',
    metadata: getRequiredMetadata('colorsort'),
    engineFamily: 'grid_puzzle',
    supportsDailyChallenge: true,
    coachTip: {
      headline: 'Separe as cores por tubo',
      steps: [
        'Toque num tubo para pegar a cor do topo.',
        'Toque noutro tubo com a mesma cor (ou vazio) para despejar.',
        'Termine quando cada tubo tiver uma única cor.',
      ],
      gestureHint: 'Toque no tubo de origem e depois no de destino',
    },
    Component: lazy(GAME_LOADERS.colorsort),
    getSessionVariant: defaultSessionVariant,
    getDifficultySubtitle: (difficulty) =>
      ({
        easy: '4 cores + 2 tubos vazios',
        normal: '6 cores + 2 tubos vazios',
        hard: '8 cores + 2 tubos vazios',
        extraHard: '10 cores + 2 tubos vazios',
      })[difficulty],
  },
  ludo: {
    id: 'ludo',
    metadata: getRequiredMetadata('ludo'),
    engineFamily: 'board',
    supportsDailyChallenge: false,
    coachTip: {
      headline: 'Leve seus 4 peões para casa',
      steps: [
        'Toque no dado para rolar; um 6 tira um peão da base.',
        'Toque num peão destacado para andar o valor do dado.',
        'Caia sobre um peão rival para mandá-lo de volta à base.',
      ],
      gestureHint: 'Toque no dado e depois no peão brilhante',
    },
    Component: lazy(GAME_LOADERS.ludo),
    ConfigPanel: LudoConfigPanel,
    hideDifficultyCard: (ctx) => ctx.ludoBots === 0,
    getSessionVariant: (difficulty, ctx) =>
      `h${ctx.ludoHumans}-b${ctx.ludoBots}-${ctx.ludoBots > 0 ? difficulty : 'local'}-${ctx.ludoQuickMode ? 'quick' : 'classic'}`,
    getPrimaryActionLabel: ({ ludoHumans, ludoBots, inProgress1P }) => {
      if (inProgress1P) {
        return `Continuar (${ludoHumans}H + ${ludoBots}B)`;
      }
      if (ludoBots === 0) {
        return `Jogar com ${ludoHumans} Amigos`;
      }
      if (ludoHumans === 1) {
        return `Jogar vs. ${ludoBots} ${ludoBots === 1 ? 'Robô' : 'Robôs'}`;
      }
      return `Jogar (${ludoHumans} Amigos + ${ludoBots} ${ludoBots === 1 ? 'Robô' : 'Robôs'})`;
    },
    getDifficultySubtitle: (difficulty) =>
      ({
        easy: 'Bots casuais na pista',
        normal: 'Bots equilibrados • capturam alvos',
        hard: 'Bots agressivos • protegem estrelas',
        extraHard: 'Bots mestres • tática implacável',
      })[difficulty],
  },
  backgammon: {
    id: 'backgammon',
    metadata: getRequiredMetadata('backgammon'),
    engineFamily: 'board',
    supportsDailyChallenge: false,
    coachTip: {
      headline: 'Corra para a casa e tire todas as pedras',
      steps: [
        'Role os dados e toque numa pedra sua para ver os destinos.',
        'Toque numa casa destacada para mover; evite deixar pedras sozinhas.',
        'Leve todas as pedras para casa e retire-as antes do rival.',
      ],
      gestureHint: 'Toque na pedra e depois na casa destacada',
    },
    Component: lazy(GAME_LOADERS.backgammon),
    getSessionVariant: defaultSessionVariant,
    getDifficultySubtitle: (difficulty) =>
      ({
        easy: 'IA calma • foco em avançar',
        normal: 'IA equilibrada • fecha pontos',
        hard: 'IA tática • caça pedras isoladas',
        extraHard: 'IA especialista • leitura de pip-count',
      })[difficulty],
  },
  klondike: {
    id: 'klondike',
    metadata: getRequiredMetadata('klondike'),
    engineFamily: 'cards',
    supportsDailyChallenge: true,
    coachTip: {
      headline: 'Suba todas as cartas às fundações',
      steps: [
        'Empilhe cartas em ordem decrescente alternando vermelho e preto.',
        'Envie Ás até Rei de cada naipe para as 4 fundações no topo.',
        'Toque no monte de compra sempre que precisar de novas opções.',
      ],
      gestureHint: 'Toque numa carta para selecionar e na coluna de destino',
    },
    Component: lazy(GAME_LOADERS.klondike),
    getSessionVariant: defaultSessionVariant,
    getDifficultySubtitle: (difficulty) =>
      ({
        easy: 'Compra 1 carta • reciclagens ilimitadas',
        normal: 'Compra 1 carta • desafio clássico',
        hard: 'Compra 3 cartas • estratégia apurada',
        extraHard: 'Compra 3 cartas • limite de reciclagens',
      })[difficulty],
  },
  freecell: {
    id: 'freecell',
    metadata: getRequiredMetadata('freecell'),
    engineFamily: 'cards',
    supportsDailyChallenge: true,
    coachTip: {
      headline: 'Manobre usando as células livres',
      steps: [
        'Use as 4 células livres no topo para guardar cartas temporariamente.',
        'Organize sequências decrescentes alternando cores nas 8 colunas.',
        'Suba todas as 52 cartas às fundações por naipe para vencer.',
      ],
      gestureHint: 'Toque numa carta e depois na coluna ou célula livre',
    },
    Component: lazy(GAME_LOADERS.freecell),
    getSessionVariant: defaultSessionVariant,
    getDifficultySubtitle: (difficulty) =>
      ({
        easy: '4 células livres • distribuição amigável',
        normal: '4 células livres • baralho clássico',
        hard: '4 células livres • colunas embaralhadas',
        extraHard: '4 células livres • desafio mestre',
      })[difficulty],
  },
  pyramid: {
    id: 'pyramid',
    metadata: getRequiredMetadata('pyramid'),
    engineFamily: 'cards',
    supportsDailyChallenge: true,
    coachTip: {
      headline: 'Remova pares que somam 13',
      steps: [
        'Toque em duas cartas livres cuja soma seja 13 (ex.: 9+4, Q+A).',
        'O Rei (K) já vale 13 e sai sozinho com apenas um toque.',
        'Combine com o descarte do monte para derrubar toda a pirâmide.',
      ],
      gestureHint: 'Toque em duas cartas desbloqueadas que somem 13',
    },
    Component: lazy(GAME_LOADERS.pyramid),
    getSessionVariant: defaultSessionVariant,
    getDifficultySubtitle: (difficulty) =>
      ({
        easy: 'Pirâmide 7 linhas • reciclagens extras no monte',
        normal: 'Pirâmide 7 linhas • 3 passes no monte',
        hard: 'Pirâmide 7 linhas • 2 passes no monte',
        extraHard: 'Pirâmide 7 linhas • passe único',
      })[difficulty],
  },
  truco: {
    id: 'truco',
    metadata: getRequiredMetadata('truco'),
    engineFamily: 'cards',
    supportsDailyChallenge: false,
    coachTip: {
      headline: 'Vença vazas e blefe na hora certa',
      steps: [
        'Confira o Vira: a carta seguinte define as 4 Manilhas mais fortes.',
        'Toque numa carta da sua mão para jogar na mesa (melhor de 3 vazas).',
        'Peça Truco, Seis, Nove ou Doze para pressionar a IA até 12 tentos.',
      ],
      gestureHint: 'Toque numa carta da mão para jogar na vaza',
    },
    Component: lazy(GAME_LOADERS.truco),
    getSessionVariant: defaultSessionVariant,
    getDifficultySubtitle: (difficulty) =>
      ({
        easy: 'IA Recruta • quase não blefa',
        normal: 'IA Malandra • lê manilhas e blefa',
        hard: 'IA Veterana • pressão em Truco e Seis',
        extraHard: 'IA Lenda Paulista • leitura implacável',
      })[difficulty],
  },
  colorcards: {
    id: 'colorcards',
    metadata: getRequiredMetadata('colorcards'),
    engineFamily: 'cards',
    supportsDailyChallenge: false,
    coachTip: {
      headline: 'Zere sua mão antes dos rivais',
      steps: [
        'Jogue uma carta da mesma cor, mesmo número ou um Curinga.',
        'Use +2, Bloquear, Inverter e +4 para travar os adversários.',
        'Lembre-se de acionar ÚLTIMA CARTA quando restar apenas uma!',
      ],
      gestureHint: 'Toque numa carta destacada para descartar',
    },
    Component: lazy(GAME_LOADERS.colorcards),
    getSessionVariant: defaultSessionVariant,
    getDifficultySubtitle: (difficulty) =>
      ({
        easy: '1 oponente • IA tranquila',
        normal: '2 oponentes • ritmo de mesa',
        hard: '3 oponentes • IA estratégica',
        extraHard: '3 oponentes • empilhamento agressivo',
      })[difficulty],
  },
  game2048: {
    id: 'game2048',
    metadata: getRequiredMetadata('game2048'),
    engineFamily: 'grid_puzzle',
    supportsDailyChallenge: true,
    coachTip: {
      headline: 'Funda peças até chegar ao alvo',
      steps: [
        'Deslize para cima, baixo, esquerda ou direita para mover todas as peças.',
        'Peças iguais se fundem somando seus valores (2+2=4, 4+4=8...).',
        'Mantenha o maior bloco em um canto para evitar travar a grade.',
      ],
      gestureHint: 'Deslize o dedo ou use as setas do teclado',
    },
    Component: lazy(GAME_LOADERS.game2048),
    getSessionVariant: defaultSessionVariant,
    getDifficultySubtitle: (difficulty) =>
      ({
        easy: 'Grade 4×4 • meta 512',
        normal: 'Grade 4×4 • meta clássica 2048',
        hard: 'Grade 4×4 • meta 2048 com blocos 4 extras',
        extraHard: 'Grade 4×4 • meta 4096 sem margem para erro',
      })[difficulty],
  },
  minesweeper: {
    id: 'minesweeper',
    metadata: getRequiredMetadata('minesweeper'),
    engineFamily: 'grid_puzzle',
    supportsDailyChallenge: true,
    coachTip: {
      headline: 'Abra o campo sem detonar minas',
      steps: [
        'Toque numa casa para revelar; o primeiro clique é sempre seguro.',
        'Os números mostram quantas minas existem nas 8 casas vizinhas.',
        'Use o modo Bandeira (🚩) para sinalizar onde estão as minas.',
      ],
      gestureHint: 'Toque para abrir ou alterne para Bandeira (🚩)',
    },
    Component: lazy(GAME_LOADERS.minesweeper),
    getSessionVariant: defaultSessionVariant,
    getDifficultySubtitle: (difficulty) =>
      ({
        easy: 'Grade 8×8 • 9 minas',
        normal: 'Grade 9×11 • 16 minas',
        hard: 'Grade 10×13 • 26 minas',
        extraHard: 'Grade 11×15 • 38 minas',
      })[difficulty],
  },
  blockblast: {
    id: 'blockblast',
    metadata: getRequiredMetadata('blockblast'),
    engineFamily: 'grid_puzzle',
    supportsDailyChallenge: true,
    coachTip: {
      headline: 'Limpe linhas e colunas em combo',
      steps: [
        'Selecione uma das 3 peças da bandeja e toque na grade 10×10 para encaixar.',
        'Linhas ou colunas completas explodem e liberam espaço com bônus.',
        'Atinja a meta de pontos antes que nenhuma peça caiba no tabuleiro.',
      ],
      gestureHint: 'Toque na peça da bandeja e depois no espaço da grade',
    },
    Component: lazy(GAME_LOADERS.blockblast),
    getSessionVariant: defaultSessionVariant,
    getDifficultySubtitle: (difficulty) =>
      ({
        easy: 'Grade 10×10 • meta 600 pontos',
        normal: 'Grade 10×10 • meta 1.000 pontos',
        hard: 'Grade 10×10 • meta 1.500 pontos',
        extraHard: 'Grade 10×10 • meta 2.200 pontos',
      })[difficulty],
  },
  termo: {
    id: 'termo',
    metadata: getRequiredMetadata('termo'),
    engineFamily: 'words',
    supportsDailyChallenge: true,
    coachTip: {
      headline: 'Descubra a palavra de 5 letras',
      steps: [
        'Digite uma palavra em português de 5 letras e confirme com Enter.',
        'Verde: letra certa na posição certa. Amarelo: letra existe em outra posição.',
        'Use as pistas das cores para acertar antes do fim das tentativas.',
      ],
      gestureHint: 'Digite no teclado na tela e toque em Enter',
    },
    Component: lazy(GAME_LOADERS.termo),
    getSessionVariant: defaultSessionVariant,
    getDifficultySubtitle: (difficulty) =>
      ({
        easy: '7 tentativas • palavras cotidianas',
        normal: '6 tentativas • vocabulário variado',
        hard: '6 tentativas • palavras desafiadoras',
        extraHard: '5 tentativas • desafio mestre',
      })[difficulty],
  },
  wordsearch: {
    id: 'wordsearch',
    metadata: getRequiredMetadata('wordsearch'),
    engineFamily: 'words',
    supportsDailyChallenge: true,
    coachTip: {
      headline: 'Encontre todas as palavras ocultas',
      steps: [
        'Toque e arraste da primeira até a última letra para marcar uma palavra.',
        'Confira a lista de palavras temáticas abaixo da grade.',
        'Precisando de ajuda? Use a Dica para destacar a primeira letra.',
      ],
      gestureHint: 'Arraste sobre as letras em linha reta',
    },
    Component: lazy(GAME_LOADERS.wordsearch),
    getSessionVariant: defaultSessionVariant,
    getDifficultySubtitle: (difficulty) =>
      ({
        easy: 'Grade 8×8 • 6 palavras (horizontal/vertical)',
        normal: 'Grade 10×10 • 8 palavras (+ diagonais)',
        hard: 'Grade 11×11 • 10 palavras (+ invertidas)',
        extraHard: 'Grade 12×12 • 12 palavras (todas direções)',
      })[difficulty],
  },
  nonogram: {
    id: 'nonogram',
    metadata: getRequiredMetadata('nonogram'),
    engineFamily: 'grid_puzzle',
    supportsDailyChallenge: true,
    coachTip: {
      headline: 'Revele a pixel art pelas pistas',
      steps: [
        'Os números nas bordas indicam grupos seguidos de quadrados pintados.',
        'Alterne entre Pintar (■) e Marcar vazio (×) para deduzir com segurança.',
        'Complete o desenho inteiro antes de esgotar suas 3 vidas.',
      ],
      gestureHint: 'Toque nas casas para pintar (■) ou marcar vazio (×)',
    },
    Component: lazy(GAME_LOADERS.nonogram),
    getSessionVariant: defaultSessionVariant,
    getDifficultySubtitle: (difficulty) =>
      ({
        easy: 'Grade 5×5 • desenhos rápidos',
        normal: 'Grade 7×7 • dedução intermediária',
        hard: 'Grade 8×8 • figuras detalhadas',
        extraHard: 'Grade 10×10 • pixel art mestre',
      })[difficulty],
  },
  flow: {
    id: 'flow',
    metadata: getRequiredMetadata('flow'),
    engineFamily: 'grid_puzzle',
    supportsDailyChallenge: true,
    coachTip: {
      headline: 'Conecte os pares sem cruzar tubos',
      steps: [
        'Arraste de um ponto colorido até o outro ponto da mesma cor.',
        'Os caminhos não podem se cruzar e cada casa vazia deve ser ocupada.',
        'Ligue 100% dos pares preenchendo toda a grade para vencer.',
      ],
      gestureHint: 'Arraste de um ponto até o par da mesma cor',
    },
    Component: lazy(GAME_LOADERS.flow),
    getSessionVariant: defaultSessionVariant,
    getDifficultySubtitle: (difficulty) =>
      ({
        easy: 'Grade 5×5 • 5 pares de cores',
        normal: 'Grade 6×6 • 6 pares de cores',
        hard: 'Grade 7×7 • 7 pares de cores',
        extraHard: 'Grade 8×8 • 8 pares de cores',
      })[difficulty],
  },
  domino: {
    id: 'domino',
    metadata: getRequiredMetadata('domino'),
    engineFamily: 'board',
    supportsDailyChallenge: false,
    coachTip: {
      headline: 'Esvazie sua mão antes do rival',
      steps: [
        'Toque em uma peça compatível com a ponta esquerda ou direita da corrente.',
        'Se encaixar nos dois lados, escolha em qual extremidade deseja jogar.',
        'Sem jogada válida, compre do monte ou passe a vez automaticamente.',
      ],
      gestureHint: 'Toque na pedra destacada para baixar na mesa',
    },
    Component: lazy(GAME_LOADERS.domino),
    getSessionVariant: defaultSessionVariant,
    getDifficultySubtitle: (difficulty) =>
      ({
        easy: '28 peças • IA Casual',
        normal: '28 peças • IA Equilibrada',
        hard: '28 peças • IA Estratégica',
        extraHard: '28 peças • IA Mestre do Travamento',
      })[difficulty],
  },
  connect4: {
    id: 'connect4',
    metadata: getRequiredMetadata('connect4'),
    engineFamily: 'board',
    supportsDailyChallenge: false,
    coachTip: {
      headline: 'Alinhe quatro fichas seguidas',
      steps: [
        'Toque numa coluna para soltar sua ficha até a base livre.',
        'Busque alinhamentos horizontais, verticais e diagonais de 4 fichas.',
        'Controle o centro e bloqueie ameaças duplas do oponente.',
      ],
      gestureHint: 'Toque na coluna para soltar sua ficha',
    },
    Component: lazy(GAME_LOADERS.connect4),
    getSessionVariant: defaultSessionVariant,
    getDifficultySubtitle: (difficulty) =>
      ({
        easy: 'Grade 7×6 • IA profundidade 1',
        normal: 'Grade 7×6 • IA profundidade 3',
        hard: 'Grade 7×6 • IA profundidade 4',
        extraHard: 'Grade 7×6 • IA profundidade 5',
      })[difficulty],
  },
  reversi: {
    id: 'reversi',
    metadata: getRequiredMetadata('reversi'),
    engineFamily: 'board',
    supportsDailyChallenge: false,
    coachTip: {
      headline: 'Vire os discos do adversário',
      steps: [
        'Escolha uma casa destacada que prenda discos rivais entre duas peças suas.',
        'Os cantos são valiosos e nunca podem ser reconquistados.',
        'Se não houver jogadas legais, a vez passa automaticamente.',
      ],
      gestureHint: 'Toque em uma casa destacada para virar os discos',
    },
    Component: lazy(GAME_LOADERS.reversi),
    getSessionVariant: defaultSessionVariant,
    getDifficultySubtitle: (difficulty) =>
      ({
        easy: 'Tabuleiro 8×8 • IA Iniciante',
        normal: 'Tabuleiro 8×8 • IA Posicional',
        hard: 'Tabuleiro 8×8 • IA Mobilidade & Cantos',
        extraHard: 'Tabuleiro 8×8 • IA Minimax Profunda',
      })[difficulty],
  },
  gomoku: {
    id: 'gomoku',
    metadata: getRequiredMetadata('gomoku'),
    engineFamily: 'board',
    supportsDailyChallenge: false,
    coachTip: {
      headline: 'Conecte cinco pedras em linha',
      steps: [
        'Toque em uma interseção livre da grade 15×15 para colocar sua pedra.',
        'Ative o zoom quando quiser mais precisão ao jogar no celular.',
        'Crie sequências abertas de 3 ou 4 para forçar a vitória.',
      ],
      gestureHint: 'Toque na interseção desejada (use zoom se preciso)',
    },
    Component: lazy(GAME_LOADERS.gomoku),
    getSessionVariant: defaultSessionVariant,
    getDifficultySubtitle: (difficulty) =>
      ({
        easy: 'Grade 15×15 • IA Recruta',
        normal: 'Grade 15×15 • IA Tática',
        hard: 'Grade 15×15 • IA Ofensiva',
        extraHard: 'Grade 15×15 • IA Mestre 5 em Linha',
      })[difficulty],
  },
  tictactoe: {
    id: 'tictactoe',
    metadata: getRequiredMetadata('tictactoe'),
    engineFamily: 'board',
    supportsDailyChallenge: true,
    coachTip: {
      headline: 'Feche uma linha antes do rival',
      steps: [
        'Toque em uma casa vazia para posicionar sua marca (X ou O).',
        'No modo Infinito, fique atento à peça marcada com SAI: ela será removida na próxima jogada.',
        'Nas grades 4×4 e 5×5, alinhe 4 marcas consecutivas para vencer.',
      ],
      gestureHint: 'Toque na casa vazia para marcar',
    },
    Component: lazy(GAME_LOADERS.tictactoe),
    ConfigPanel: TicTacToeConfigPanel,
    getSessionVariant: (difficulty, ctx) => {
      const variant =
        typeof ctx.gamePrefs?.tictactoe?.variant === 'string'
          ? ctx.gamePrefs.tictactoe.variant
          : 'classic3';
      return `${difficulty}-${variant}`;
    },
    getDifficultySubtitle: (difficulty) =>
      ({
        easy: 'IA Casual • ideal para aquecer',
        normal: 'IA Equilibrada • bloqueia ameaças',
        hard: 'IA Minimax • leitura forte',
        extraHard: 'IA Perfeita • invencível no 3×3',
      })[difficulty],
  },
  mancala: {
    id: 'mancala',
    metadata: getRequiredMetadata('mancala'),
    engineFamily: 'board',
    supportsDailyChallenge: false,
    coachTip: {
      headline: 'Encha seu Kalah de sementes',
      steps: [
        'Toque numa cova do seu lado para semear em sentido anti-horário.',
        'Termine no seu depósito para jogar de novo na sequência.',
        'Termine em uma cova vazia do seu lado para capturar as sementes opostas.',
      ],
      gestureHint: 'Toque em uma cova do seu lado para distribuir',
    },
    Component: lazy(GAME_LOADERS.mancala),
    getSessionVariant: defaultSessionVariant,
    getDifficultySubtitle: (difficulty) =>
      ({
        easy: '6 covas • 48 sementes • IA Casual',
        normal: '6 covas • 48 sementes • IA Tática',
        hard: '6 covas • 48 sementes • IA Minimax',
        extraHard: '6 covas • 48 sementes • IA Grão-Mestre',
      })[difficulty],
  },
  dotsandboxes: {
    id: 'dotsandboxes',
    metadata: getRequiredMetadata('dotsandboxes'),
    engineFamily: 'board',
    supportsDailyChallenge: false,
    coachTip: {
      headline: 'Feche mais caixas que o rival',
      steps: [
        'Toque no espaço entre dois pontos para traçar uma aresta.',
        'Fechar o último lado de uma caixa garante ponto e turno extra.',
        'Em partidas avançadas, ceda a menor cadeia ao adversário.',
      ],
      gestureHint: 'Toque entre dois pontos vizinhos para ligar',
    },
    Component: lazy(GAME_LOADERS.dotsandboxes),
    getSessionVariant: defaultSessionVariant,
    getDifficultySubtitle: (difficulty) =>
      ({
        easy: 'Grade 3×3 caixas • IA Casual',
        normal: 'Grade 4×4 caixas • IA Tática',
        hard: 'Grade 5×5 caixas • IA de Cadeias',
        extraHard: 'Grade 6×6 caixas • IA Estrategista',
      })[difficulty],
  },
  snake: {
    id: 'snake',
    metadata: getRequiredMetadata('snake'),
    engineFamily: 'arcade_physics',
    supportsDailyChallenge: true,
    coachTip: {
      headline: 'Cresça com segurança e combo',
      steps: [
        'Deslize na arena, use o D-pad tátil ou as teclas de seta/WASD.',
        'Busque as maçãs douradas antes que sumam para bônus extra.',
        'Atingiu a meta? Escolha continuar no modo infinito ou avançar de nível.',
      ],
      gestureHint: 'Deslize na arena ou toque no D-pad',
    },
    Component: lazy(GAME_LOADERS.snake),
    ConfigPanel: SnakeConfigPanel,
    getSessionVariant: (difficulty, ctx) => {
      const arena =
        typeof ctx.gamePrefs?.snake?.arena === 'string'
          ? ctx.gamePrefs.snake.arena
          : 'classic';
      return `${difficulty}-${arena}`;
    },
    getDifficultySubtitle: (difficulty) =>
      ({
        easy: 'Grade 14×16 • meta 12 maçãs',
        normal: 'Grade 16×18 • meta 18 maçãs',
        hard: 'Grade 18×20 • meta 24 maçãs',
        extraHard: 'Grade 20×22 • meta 30 maçãs',
      })[difficulty],
  },
  brickbreaker: {
    id: 'brickbreaker',
    metadata: getRequiredMetadata('brickbreaker'),
    engineFamily: 'arcade_physics',
    supportsDailyChallenge: true,
    coachTip: {
      headline: 'Destrua todos os blocos da fase',
      steps: [
        'Toque ou pressione Espaço para lançar a bola e deslize para mover a raquete.',
        'Colete cápsulas de Multibola, Raquete Larga e Laser quando caírem.',
        'Use os cantos da raquete para mirar o ângulo do rebote.',
      ],
      gestureHint: 'Arraste a raquete horizontalmente para rebater',
    },
    Component: lazy(GAME_LOADERS.brickbreaker),
    getSessionVariant: defaultSessionVariant,
    getDifficultySubtitle: (difficulty) =>
      ({
        easy: '4×6 blocos • raquete larga • 3 vidas',
        normal: '5×7 blocos • ritmo clássico • 3 vidas',
        hard: '6×7 blocos • bola rápida • 3 vidas',
        extraHard: '6×8 blocos • velocidade extrema • 3 vidas',
      })[difficulty],
  },
  flappy: {
    id: 'flappy',
    metadata: getRequiredMetadata('flappy'),
    engineFamily: 'arcade_physics',
    supportsDailyChallenge: true,
    coachTip: {
      headline: 'Atravesse os canos no ritmo certo',
      steps: [
        'Dê toques curtos para manter o pássaro alinhado com a abertura.',
        'Evite tocar no chão ou nos canos enquanto a velocidade acelera.',
        'Superou a meta? Continue voando para tentar a medalha de Platina.',
      ],
      gestureHint: 'Toque na tela ou pressione Espaço para voar',
    },
    Component: lazy(GAME_LOADERS.flappy),
    getSessionVariant: defaultSessionVariant,
    getDifficultySubtitle: (difficulty) =>
      ({
        easy: 'Abertura ampla • meta 10 canos',
        normal: 'Ritmo clássico • meta 16 canos',
        hard: 'Abertura estreita • meta 22 canos',
        extraHard: 'Reflexo máximo • meta 30 canos',
      })[difficulty],
  },
  airhockey: {
    id: 'airhockey',
    metadata: getRequiredMetadata('airhockey'),
    engineFamily: 'arcade_physics',
    supportsDailyChallenge: false,
    coachTip: {
      headline: 'Rebata rápido e marque gols',
      steps: [
        'Mova seu taco apenas na sua metade para defender e golpear com velocidade.',
        'Use tabelas laterais para surpreender o adversário.',
        'No 2P local, ambos os jogadores jogam simultaneamente com multi-touch.',
      ],
      gestureHint: 'Arraste seu taco dentro da sua metade da mesa',
    },
    Component: lazy(GAME_LOADERS.airhockey),
    getSessionVariant: defaultSessionVariant,
    getDifficultySubtitle: (difficulty) =>
      ({
        easy: 'Primeiro a 5 gols • Bot Recruta',
        normal: 'Primeiro a 7 gols • Bot Equilibrado',
        hard: 'Primeiro a 7 gols • Bot Agressivo',
        extraHard: 'Primeiro a 7 gols • Bot Campeão',
      })[difficulty],
  },
  memory: {
    id: 'memory',
    metadata: getRequiredMetadata('memory'),
    engineFamily: 'arcade_physics',
    supportsDailyChallenge: true,
    coachTip: {
      headline: 'Encontre todos os pares em combo',
      steps: [
        'Toque em duas cartas para virar e memorizar a posição de cada ícone.',
        'No 1P, acertos consecutivos multiplicam sua pontuação até 5×.',
        'No modo 2P, cada par encontrado garante uma nova jogada.',
      ],
      gestureHint: 'Toque em duas cartas para formar um par',
    },
    Component: lazy(GAME_LOADERS.memory),
    getSessionVariant: defaultSessionVariant,
    getDifficultySubtitle: (difficulty) =>
      ({
        easy: 'Grade 4×3 • 6 pares',
        normal: 'Grade 4×4 • 8 pares',
        hard: 'Grade 5×4 • 10 pares',
        extraHard: 'Grade 6×6 • 18 pares',
      })[difficulty],
  },
  simon: {
    id: 'simon',
    metadata: getRequiredMetadata('simon'),
    engineFamily: 'arcade_physics',
    supportsDailyChallenge: true,
    coachTip: {
      headline: 'Memorize a sequência de luz e som',
      steps: [
        'Durante Ouça..., preste atenção às cores e notas tocadas pelo Genius.',
        'Quando liberar Sua vez!, toque nos pads na mesma ordem.',
        'O tempo entre notas fica mais curto a cada rodada vencida.',
      ],
      gestureHint: 'Toque nos 4 pads luminosos na ordem correta',
    },
    Component: lazy(GAME_LOADERS.simon),
    getSessionVariant: defaultSessionVariant,
    getDifficultySubtitle: (difficulty) =>
      ({
        easy: 'Meta 6 rodadas • ritmo tranquilo',
        normal: 'Meta 9 rodadas • velocidade média',
        hard: 'Meta 12 rodadas • sequência rápida',
        extraHard: 'Meta 15 rodadas • memória extrema',
      })[difficulty],
  },
  whack: {
    id: 'whack',
    metadata: getRequiredMetadata('whack'),
    engineFamily: 'arcade_physics',
    supportsDailyChallenge: true,
    coachTip: {
      headline: 'Acerte os robôs e evite bombas',
      steps: [
        'Toque rápido nos robôs comuns (+10) e priorize os dourados (+30).',
        'Não acerte bombas (-15), pois elas também zeram seu combo.',
        'Alcance a meta antes que os 60 segundos terminem.',
      ],
      gestureHint: 'Toque nos robôs assim que aparecerem',
    },
    Component: lazy(GAME_LOADERS.whack),
    getSessionVariant: defaultSessionVariant,
    getDifficultySubtitle: (difficulty) =>
      ({
        easy: 'Grade 3×3 • 60s • meta 180 pts',
        normal: 'Grade 3×3 • 60s • meta 280 pts',
        hard: 'Grade 3×4 • 60s • meta 380 pts',
        extraHard: 'Grade 3×4 • 60s • meta 500 pts',
      })[difficulty],
  },
};

export const GAME_PLUGINS: readonly GamePlugin[] = ALL_GAME_IDS.map(
  (id) => GAME_REGISTRY[id],
);

export function getGamePlugin(gameId: GameId): GamePlugin {
  return GAME_REGISTRY[gameId];
}

const preloadedGames = new Set<GameId>();

/**
 * Dispara o import dinâmico do bundle do jogo com antecedência (ex.: ao abrir o DifficultyModal)
 * para tornar a transição até a partida praticamente instantânea.
 */
export function preloadGame(gameId: GameId): void {
  if (preloadedGames.has(gameId)) return;
  preloadedGames.add(gameId);
  void GAME_LOADERS[gameId]().catch(() => {
    preloadedGames.delete(gameId);
  });
}
