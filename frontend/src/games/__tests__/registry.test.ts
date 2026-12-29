import { describe, expect, it } from 'vitest';
import { ALL_GAME_IDS, GAMES_CATALOG, type Difficulty } from '../../types/game';
import {
  GAME_PLUGINS,
  GAME_REGISTRY,
  getGamePlugin,
  type DifficultyModalContext,
  type GameEngineFamily,
} from '../registry';

const ALL_DIFFICULTIES: readonly Difficulty[] = ['easy', 'normal', 'hard', 'extraHard'];
const VALID_FAMILIES: readonly GameEngineFamily[] = [
  'cards',
  'grid_puzzle',
  'board',
  'arcade_physics',
  'words',
];

const DEFAULT_CTX: DifficultyModalContext = {
  gridFormatMode: 'portrait',
  ludoHumans: 1,
  ludoBots: 3,
  ludoQuickMode: false,
};

describe('Game Plugin Registry', () => {
  it('mapeia 100% de ALL_GAME_IDS em GAME_REGISTRY e GAME_PLUGINS', () => {
    expect(ALL_GAME_IDS).toHaveLength(50);
    expect(GAMES_CATALOG).toHaveLength(50);
    expect(Object.keys(GAME_REGISTRY).sort()).toEqual([...ALL_GAME_IDS].sort());
    expect(GAME_PLUGINS).toHaveLength(ALL_GAME_IDS.length);
    expect(GAME_PLUGINS.map((plugin) => plugin.id)).toEqual([...ALL_GAME_IDS]);

    const catalogById = new Map(GAMES_CATALOG.map((meta) => [meta.id, meta]));

    for (const id of ALL_GAME_IDS) {
      const plugin = getGamePlugin(id);
      expect(plugin).toBe(GAME_REGISTRY[id]);
      expect(plugin.id).toBe(id);
      expect(plugin.metadata).toEqual(catalogById.get(id));
      expect(VALID_FAMILIES).toContain(plugin.engineFamily);
      expect(typeof plugin.supportsDailyChallenge).toBe('boolean');
      expect(plugin.coachTip.headline.trim().length).toBeGreaterThan(0);
      expect(plugin.coachTip.steps.length).toBeGreaterThanOrEqual(3);
      expect(plugin.coachTip.gestureHint.trim().length).toBeGreaterThan(0);
      expect(plugin.Component).toBeDefined();
    }
  });

  it('retorna subtítulo de dificuldade não-vazio para todas as 4 dificuldades em todos os jogos', () => {
    for (const id of ALL_GAME_IDS) {
      const plugin = getGamePlugin(id);
      for (const diff of ALL_DIFFICULTIES) {
        const portraitSubtitle = plugin.getDifficultySubtitle(diff, { gridFormatMode: 'portrait' });
        const squareSubtitle = plugin.getDifficultySubtitle(diff, { gridFormatMode: 'square' });

        expect(portraitSubtitle.trim().length).toBeGreaterThan(0);
        expect(squareSubtitle.trim().length).toBeGreaterThan(0);

        if (plugin.supportsGridFormat) {
          expect(portraitSubtitle).toContain('Grade');
          expect(squareSubtitle).toContain('Grade');
        }
      }
    }
  });

  it('gera chaves de variante de sessão coerentes por tipo de jogo', () => {
    expect(getGamePlugin('arrows').getSessionVariant('hard', DEFAULT_CTX)).toBe('hard-portrait');
    expect(
      getGamePlugin('arrows').getSessionVariant('hard', {
        ...DEFAULT_CTX,
        gridFormatMode: 'square',
      }),
    ).toBe('hard-square');

    expect(
      getGamePlugin('battleship').getSessionVariant('easy', {
        ...DEFAULT_CTX,
        gridFormatMode: 'square',
      }),
    ).toBe('easy-square');

    expect(
      getGamePlugin('ludo').getSessionVariant('normal', {
        gridFormatMode: 'portrait',
        ludoHumans: 1,
        ludoBots: 3,
        ludoQuickMode: false,
      }),
    ).toBe('h1-b3-normal-classic');

    expect(
      getGamePlugin('ludo').getSessionVariant('hard', {
        gridFormatMode: 'portrait',
        ludoHumans: 3,
        ludoBots: 0,
        ludoQuickMode: true,
      }),
    ).toBe('h3-b0-local-quick');

    expect(
      getGamePlugin('tictactoe').getSessionVariant('hard', DEFAULT_CTX),
    ).toBe('hard-classic3');

    expect(
      getGamePlugin('tictactoe').getSessionVariant('hard', {
        ...DEFAULT_CTX,
        gamePrefs: { tictactoe: { variant: 'infinite3' } },
      }),
    ).toBe('hard-infinite3');

    expect(
      getGamePlugin('snake').getSessionVariant('normal', DEFAULT_CTX),
    ).toBe('normal-classic');

    expect(
      getGamePlugin('snake').getSessionVariant('normal', {
        ...DEFAULT_CTX,
        gamePrefs: { snake: { arena: 'portal' } },
      }),
    ).toBe('normal-portal');

    for (const id of [
      'spider',
      'soccer',
      'chess',
      'checkers',
      'sudoku',
      'colorsort',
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
      'mancala',
      'dotsandboxes',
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
    ] as const) {
      expect(getGamePlugin(id).getSessionVariant('extraHard', DEFAULT_CTX)).toBe('extraHard');
    }
  });

  it('marca exatamente os 14 jogos da Fase 7 com isNew: true', () => {
    const phase7Ids = [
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
    ];
    const newGames = GAMES_CATALOG.filter((game) => game.isNew);
    expect(newGames).toHaveLength(14);
    expect(newGames.map((game) => game.id).sort()).toEqual([...phase7Ids].sort());
  });

  it('expõe painéis e regras específicas apenas nos plugins aplicáveis', () => {
    expect(getGamePlugin('arrows').ConfigPanel).toBeDefined();
    expect(getGamePlugin('battleship').ConfigPanel).toBeDefined();
    expect(getGamePlugin('checkers').ConfigPanel).toBeDefined();
    expect(getGamePlugin('ludo').ConfigPanel).toBeDefined();
    expect(getGamePlugin('soccer').ConfigPanel).toBeDefined();
    expect(getGamePlugin('tictactoe').ConfigPanel).toBeDefined();
    expect(getGamePlugin('snake').ConfigPanel).toBeDefined();

    expect(getGamePlugin('chess').ConfigPanel).toBeUndefined();
    expect(getGamePlugin('sudoku').ConfigPanel).toBeUndefined();
    expect(getGamePlugin('connect4').ConfigPanel).toBeUndefined();
    expect(getGamePlugin('flappy').ConfigPanel).toBeUndefined();

    const ludo = getGamePlugin('ludo');
    expect(ludo.hideDifficultyCard?.({ ...DEFAULT_CTX, ludoHumans: 2, ludoBots: 0 })).toBe(true);
    expect(ludo.hideDifficultyCard?.({ ...DEFAULT_CTX, ludoHumans: 1, ludoBots: 2 })).toBe(false);
    expect(
      ludo.getPrimaryActionLabel?.({
        ...DEFAULT_CTX,
        ludoHumans: 2,
        ludoBots: 0,
        inProgress1P: false,
      }),
    ).toBe('Jogar com 2 Amigos');
    expect(
      ludo.getPrimaryActionLabel?.({
        ...DEFAULT_CTX,
        ludoHumans: 1,
        ludoBots: 3,
        inProgress1P: true,
      }),
    ).toBe('Continuar (1H + 3B)');
  });
});
