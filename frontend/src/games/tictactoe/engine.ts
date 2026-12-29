import type { Difficulty } from '../../types/game';

export type TicTacToeVariant = 'classic3' | 'infinite3' | 'grid4' | 'grid5';
export type TicTacToeMark = 'X' | 'O';
export type TicTacToeCell = TicTacToeMark | null;

export interface TicTacToeVariantConfig {
  id: TicTacToeVariant;
  label: string;
  shortLabel: string;
  size: 3 | 4 | 5;
  winLength: 3 | 4;
  maxPiecesPerPlayer: number | null;
  description: string;
}

export const TICTACTOE_VARIANTS: readonly TicTacToeVariantConfig[] = [
  {
    id: 'classic3',
    label: 'Clássico 3×3',
    shortLabel: '3×3',
    size: 3,
    winLength: 3,
    maxPiecesPerPlayer: null,
    description: '3 em linha tradicional com IA Minimax perfeita.',
  },
  {
    id: 'infinite3',
    label: 'Infinito 3×3',
    shortLabel: 'Infinito',
    size: 3,
    winLength: 3,
    maxPiecesPerPlayer: 3,
    description: 'Máx. 3 peças por jogador: a mais antiga some ao jogar a 4ª.',
  },
  {
    id: 'grid4',
    label: 'Tático 4×4',
    shortLabel: '4×4',
    size: 4,
    winLength: 4,
    maxPiecesPerPlayer: null,
    description: 'Grade maior exigindo 4 peças seguidas para vencer.',
  },
  {
    id: 'grid5',
    label: 'Mestre 5×5',
    shortLabel: '5×5',
    size: 5,
    winLength: 4,
    maxPiecesPerPlayer: null,
    description: 'Arena 5×5: vença conectando 4 em linha.',
  },
] as const;

export function getVariantConfig(variant: TicTacToeVariant): TicTacToeVariantConfig {
  return TICTACTOE_VARIANTS.find((v) => v.id === variant) ?? TICTACTOE_VARIANTS[0];
}

export interface TicTacToeState {
  variant: TicTacToeVariant;
  size: 3 | 4 | 5;
  winLength: 3 | 4;
  board: TicTacToeCell[];
  turn: TicTacToeMark;
  queues: {
    X: number[];
    O: number[];
  };
  winner: TicTacToeMark | null;
  winningLine: number[];
  isDraw: boolean;
  lastMove: number | null;
  removedIndex: number | null;
  movesCount: number;
}

const LINE_CACHE = new Map<string, number[][]>();

/** Gera todas as linhas vencedoras possíveis para uma grade (size, winLength). */
export function getWinningLines(size: number, winLength: number): number[][] {
  const key = `${size}x${winLength}`;
  const cached = LINE_CACHE.get(key);
  if (cached) return cached;

  const lines: number[][] = [];
  const directions: readonly [number, number][] = [
    [0, 1],
    [1, 0],
    [1, 1],
    [1, -1],
  ];

  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      for (const [dr, dc] of directions) {
        const endR = r + (winLength - 1) * dr;
        const endC = c + (winLength - 1) * dc;
        if (endR < 0 || endR >= size || endC < 0 || endC >= size) continue;
        const line: number[] = [];
        for (let k = 0; k < winLength; k += 1) {
          line.push((r + k * dr) * size + (c + k * dc));
        }
        lines.push(line);
      }
    }
  }

  LINE_CACHE.set(key, lines);
  return lines;
}

export function createInitialTicTacToeState(
  variant: TicTacToeVariant = 'classic3',
  startingPlayer: TicTacToeMark = 'X',
): TicTacToeState {
  const cfg = getVariantConfig(variant);
  return {
    variant: cfg.id,
    size: cfg.size,
    winLength: cfg.winLength,
    board: Array<TicTacToeCell>(cfg.size * cfg.size).fill(null),
    turn: startingPlayer,
    queues: { X: [], O: [] },
    winner: null,
    winningLine: [],
    isDraw: false,
    lastMove: null,
    removedIndex: null,
    movesCount: 0,
  };
}

export function isTicTacToeStateValid(value: unknown): value is TicTacToeState {
  if (!value || typeof value !== 'object') return false;
  const s = value as Partial<TicTacToeState>;
  if (
    s.variant !== 'classic3' &&
    s.variant !== 'infinite3' &&
    s.variant !== 'grid4' &&
    s.variant !== 'grid5'
  ) {
    return false;
  }
  const cfg = getVariantConfig(s.variant);
  return (
    s.size === cfg.size &&
    Array.isArray(s.board) &&
    s.board.length === cfg.size * cfg.size &&
    (s.turn === 'X' || s.turn === 'O') &&
    Boolean(s.queues) &&
    Array.isArray(s.queues?.X) &&
    Array.isArray(s.queues?.O) &&
    !s.winner &&
    !s.isDraw
  );
}

export function getExpiringIndex(state: TicTacToeState): number | null {
  const cfg = getVariantConfig(state.variant);
  if (cfg.maxPiecesPerPlayer === null || state.winner || state.isDraw) return null;
  const queue = state.queues[state.turn];
  return queue.length >= cfg.maxPiecesPerPlayer ? queue[0] : null;
}

export function getLegalTicTacToeMoves(state: TicTacToeState): number[] {
  if (state.winner || state.isDraw) return [];
  const moves: number[] = [];
  for (let i = 0; i < state.board.length; i += 1) {
    if (state.board[i] === null) moves.push(i);
  }
  return moves;
}

export function findWinningLine(
  board: readonly TicTacToeCell[],
  size: number,
  winLength: number,
): { winner: TicTacToeMark; line: number[] } | null {
  const lines = getWinningLines(size, winLength);
  for (const line of lines) {
    const first = board[line[0]];
    if (!first) continue;
    let won = true;
    for (let i = 1; i < line.length; i += 1) {
      if (board[line[i]] !== first) {
        won = false;
        break;
      }
    }
    if (won) {
      return { winner: first, line: [...line] };
    }
  }
  return null;
}

export function opponentOf(mark: TicTacToeMark): TicTacToeMark {
  return mark === 'X' ? 'O' : 'X';
}

/** Aplica uma jogada imutável (incluindo remoção FIFO no modo infinito). */
export function applyTicTacToeMove(
  state: TicTacToeState,
  index: number,
): TicTacToeState | null {
  if (state.winner || state.isDraw) return null;
  if (!Number.isInteger(index) || index < 0 || index >= state.board.length) return null;
  if (state.board[index] !== null) return null;

  const cfg = getVariantConfig(state.variant);
  const player = state.turn;
  const board = [...state.board];
  const queueX = [...state.queues.X];
  const queueO = [...state.queues.O];
  const playerQueue = player === 'X' ? queueX : queueO;

  let removedIndex: number | null = null;
  // Remove a peça mais antiga antes de checar vitória para impedir 4 peças simultâneas
  if (cfg.maxPiecesPerPlayer !== null && playerQueue.length >= cfg.maxPiecesPerPlayer) {
    const oldest = playerQueue.shift();
    if (oldest !== undefined) {
      board[oldest] = null;
      removedIndex = oldest;
    }
  }

  board[index] = player;
  playerQueue.push(index);

  const winInfo = findWinningLine(board, state.size, state.winLength);
  const hasEmpty = board.some((cell) => cell === null);
  const isDraw = !winInfo && !hasEmpty && cfg.maxPiecesPerPlayer === null;

  return {
    ...state,
    board,
    turn: winInfo || isDraw ? player : opponentOf(player),
    queues: { X: queueX, O: queueO },
    winner: winInfo ? winInfo.winner : null,
    winningLine: winInfo ? winInfo.line : [],
    isDraw,
    lastMove: index,
    removedIndex,
    movesCount: state.movesCount + 1,
  };
}

function getCenterBonus(index: number, size: number): number {
  const r = Math.floor(index / size);
  const c = index % size;
  const mid = (size - 1) / 2;
  const dist = Math.abs(r - mid) + Math.abs(c - mid);
  return Math.max(0, size - dist);
}

function evaluateBoardHeuristic(
  state: TicTacToeState,
  perspective: TicTacToeMark,
): number {
  const opp = opponentOf(perspective);
  const lines = getWinningLines(state.size, state.winLength);
  let score = 0;

  for (const line of lines) {
    let myCount = 0;
    let oppCount = 0;
    for (const idx of line) {
      const cell = state.board[idx];
      if (cell === perspective) myCount += 1;
      else if (cell === opp) oppCount += 1;
    }
    if (myCount > 0 && oppCount > 0) continue;
    if (myCount > 0) {
      if (myCount === state.winLength) return 10000;
      score += 10 ** myCount;
    } else if (oppCount > 0) {
      if (oppCount === state.winLength) return -10000;
      score -= 10 ** oppCount * 1.15;
    }
  }

  for (let i = 0; i < state.board.length; i += 1) {
    const cell = state.board[i];
    if (cell === perspective) score += getCenterBonus(i, state.size) * 2;
    else if (cell === opp) score -= getCenterBonus(i, state.size) * 2;
  }

  return score;
}

function orderCandidateMoves(state: TicTacToeState): number[] {
  const legal = getLegalTicTacToeMoves(state);
  if (state.size === 5 && state.movesCount >= 2) {
    const near = new Set<number>();
    for (let i = 0; i < state.board.length; i += 1) {
      if (state.board[i] === null) continue;
      const r = Math.floor(i / 5);
      const c = i % 5;
      for (let dr = -2; dr <= 2; dr += 1) {
        for (let dc = -2; dc <= 2; dc += 1) {
          const nr = r + dr;
          const nc = c + dc;
          if (nr < 0 || nr >= 5 || nc < 0 || nc >= 5) continue;
          const idx = nr * 5 + nc;
          if (state.board[idx] === null) near.add(idx);
        }
      }
    }
    if (near.size > 0) {
      return Array.from(near).sort(
        (a, b) => getCenterBonus(b, state.size) - getCenterBonus(a, state.size),
      );
    }
  }

  return legal.sort((a, b) => {
    const cornerBonusA =
      state.size === 3 && (a === 0 || a === 2 || a === 6 || a === 8) ? 1.5 : 0;
    const cornerBonusB =
      state.size === 3 && (b === 0 || b === 2 || b === 6 || b === 8) ? 1.5 : 0;
    return (
      getCenterBonus(b, state.size) +
      cornerBonusB -
      (getCenterBonus(a, state.size) + cornerBonusA)
    );
  });
}

function minimaxSearch(
  state: TicTacToeState,
  depth: number,
  maxDepth: number,
  alpha: number,
  beta: number,
  maximizingFor: TicTacToeMark,
): number {
  if (state.winner === maximizingFor) return 10000 - depth * 12;
  if (state.winner && state.winner !== maximizingFor) return -10000 + depth * 12;
  if (state.isDraw) return 0;
  if (depth >= maxDepth) {
    return evaluateBoardHeuristic(state, maximizingFor);
  }

  const isMaximizing = state.turn === maximizingFor;
  const moves = orderCandidateMoves(state);
  if (moves.length === 0) return 0;

  if (isMaximizing) {
    let best = -Infinity;
    for (const move of moves) {
      const next = applyTicTacToeMove(state, move);
      if (!next) continue;
      const val = minimaxSearch(next, depth + 1, maxDepth, alpha, beta, maximizingFor);
      if (val > best) best = val;
      if (val > alpha) alpha = val;
      if (beta <= alpha) break;
    }
    return best;
  }

  let best = Infinity;
  for (const move of moves) {
    const next = applyTicTacToeMove(state, move);
    if (!next) continue;
    const val = minimaxSearch(next, depth + 1, maxDepth, alpha, beta, maximizingFor);
    if (val < best) best = val;
    if (val < beta) beta = val;
    if (beta <= alpha) break;
  }
  return best;
}

function findImmediateWin(state: TicTacToeState, mark: TicTacToeMark): number | null {
  const probe: TicTacToeState =
    state.turn === mark ? state : { ...state, turn: mark };
  const moves = getLegalTicTacToeMoves(probe);
  for (const move of moves) {
    const next = applyTicTacToeMove(probe, move);
    if (next?.winner === mark) return move;
  }
  return null;
}

/** Escolhe a melhor jogada para a IA escalada por variante e dificuldade. */
export function chooseTicTacToeAiMove(
  state: TicTacToeState,
  difficulty: Difficulty,
  rng: () => number = Math.random,
): number | null {
  const legal = getLegalTicTacToeMoves(state);
  if (legal.length === 0) return null;
  if (legal.length === 1) return legal[0];

  const botMark = state.turn;
  const oppMark = opponentOf(botMark);

  // Fácil comete erros propositais mas aproveita vitórias óbvias às vezes
  if (difficulty === 'easy') {
    const winMove = findImmediateWin(state, botMark);
    if (winMove !== null && rng() < 0.55) return winMove;
    if (rng() < 0.65) {
      return legal[Math.floor(rng() * legal.length)];
    }
  }

  // Normal sempre fecha vitória imediata e bloqueia ameaças na maioria das vezes
  const immediateWin = findImmediateWin(state, botMark);
  if (immediateWin !== null) return immediateWin;

  const immediateBlock = findImmediateWin(state, oppMark);
  if (immediateBlock !== null && (difficulty !== 'easy' || rng() < 0.35)) {
    if (difficulty !== 'normal' || rng() < 0.85) {
      return immediateBlock;
    }
  }

  if (difficulty === 'normal' && state.variant === 'classic3' && rng() < 0.28) {
    return legal[Math.floor(rng() * legal.length)];
  }

  // Abertura rápida no classic3 mantém o Bot instantâneo e invencível
  if (state.variant === 'classic3' && state.movesCount === 0) {
    return 4;
  }
  if (state.variant === 'grid5' && state.movesCount === 0) {
    return 12;
  }

  let maxDepth = 9;
  if (state.variant === 'classic3') {
    maxDepth = difficulty === 'easy' ? 2 : 9;
  } else if (state.variant === 'infinite3') {
    maxDepth =
      difficulty === 'easy' ? 2 : difficulty === 'normal' ? 4 : difficulty === 'hard' ? 5 : 6;
  } else if (state.variant === 'grid4') {
    maxDepth =
      difficulty === 'easy' ? 1 : difficulty === 'normal' ? 2 : difficulty === 'hard' ? 3 : 4;
  } else {
    maxDepth =
      difficulty === 'easy' ? 1 : difficulty === 'normal' ? 2 : difficulty === 'hard' ? 3 : 3;
  }

  const ordered = orderCandidateMoves(state);
  let bestScore = -Infinity;
  const scored: { move: number; score: number }[] = [];

  for (const move of ordered) {
    const next = applyTicTacToeMove(state, move);
    if (!next) continue;
    const score = minimaxSearch(next, 1, maxDepth, -Infinity, Infinity, botMark);
    scored.push({ move, score });
    if (score > bestScore) bestScore = score;
  }

  if (scored.length === 0) return legal[0];
  const topMoves = scored.filter((item) => item.score === bestScore);
  return topMoves[Math.floor(rng() * topMoves.length)].move;
}
