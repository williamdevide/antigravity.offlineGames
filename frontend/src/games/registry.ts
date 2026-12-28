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
  SoccerConfigPanel,
} from '../components/difficulty/GameConfigPanels';

export type GameEngineFamily = 'cards' | 'grid_puzzle' | 'board' | 'arcade_physics';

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
}

export interface GamePlugin {
  id: GameId;
  metadata: GameMetadata;
  engineFamily: GameEngineFamily;
  supportsDailyChallenge: boolean;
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
