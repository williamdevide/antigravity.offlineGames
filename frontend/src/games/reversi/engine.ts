export const REVERSI_SIZE = 8;

export type ReversiPlayer = 1 | 2; // 1 = Preto (inicia), 2 = Branco
export type ReversiCell = 0 | ReversiPlayer;
export type ReversiDifficulty = 'easy' | 'normal' | 'hard' | 'extraHard';

export interface ReversiMove {
  row: number;
  col: number;
  index: number;
  flips: number[];
}

export interface ReversiState {
  board: ReversiCell[];
  turn: ReversiPlayer;
  status: 'playing' | 'won' | 'draw';
  winner: ReversiPlayer | null;
  lastMove: { row: number; col: number; index: number; player: ReversiPlayer; flipped: number[] } | null;
  lastPassPlayer: ReversiPlayer | null;
  moveCount: number;
}

const DIRS = [
  [-1, -1],
  [-1, 0],
  [-1, 1],
  [0, -1],
  [0, 1],
  [1, -1],
  [1, 0],
  [1, 1],
] as const;

// Pesos clássicos de Othello: cantos valem muito, casas X e C são arriscadas.
const POS_WEIGHTS: readonly number[] = [
  100, -25, 10, 5, 5, 10, -25, 100,
  -25, -40, -2, -2, -2, -2, -40, -25,
  10, -2, 5, 1, 1, 5, -2, 10,
  5, -2, 1, 0, 0, 1, -2, 5,
  5, -2, 1, 0, 0, 1, -2, 5,
  10, -2, 5, 1, 1, 5, -2, 10,
  -25, -40, -2, -2, -2, -2, -40, -25,
  100, -25, 10, 5, 5, 10, -25, 100,
];

export function reversiIndex(row: number, col: number): number {
  return row * REVERSI_SIZE + col;
}

export function createInitialReversiState(): ReversiState {
  const board = new Array<ReversiCell>(REVERSI_SIZE * REVERSI_SIZE).fill(0);
  board[reversiIndex(3, 3)] = 2;
  board[reversiIndex(3, 4)] = 1;
  board[reversiIndex(4, 3)] = 1;
  board[reversiIndex(4, 4)] = 2;

  return {
    board,
    turn: 1,
    status: 'playing',
    winner: null,
    lastMove: null,
    lastPassPlayer: null,
    moveCount: 0,
  };
}

export function countReversiDiscs(board: readonly ReversiCell[]): {
  black: number;
  white: number;
  empty: number;
} {
  let black = 0;
  let white = 0;
  let empty = 0;
  for (let i = 0; i < board.length; i += 1) {
    if (board[i] === 1) black += 1;
    else if (board[i] === 2) white += 1;
    else empty += 1;
  }
  return { black, white, empty };
}

export function getFlipsForMove(
  board: readonly ReversiCell[],
  row: number,
  col: number,
  player: ReversiPlayer,
): number[] {
  if (row < 0 || row >= REVERSI_SIZE || col < 0 || col >= REVERSI_SIZE) return [];
  if (board[reversiIndex(row, col)] !== 0) return [];

  const opp: ReversiPlayer = player === 1 ? 2 : 1;
  const flips: number[] = [];

  for (let d = 0; d < DIRS.length; d += 1) {
    const [dr, dc] = DIRS[d];
    let r = row + dr;
    let c = col + dc;
    const line: number[] = [];

    while (r >= 0 && r < REVERSI_SIZE && c >= 0 && c < REVERSI_SIZE) {
      const cell = board[reversiIndex(r, c)];
      if (cell === opp) {
        line.push(reversiIndex(r, c));
        r += dr;
        c += dc;
      } else if (cell === player && line.length > 0) {
        for (let k = 0; k < line.length; k += 1) {
          flips.push(line[k]);
        }
        break;
      } else {
        break;
      }
    }
  }

  return flips;
}

export function getValidReversiMoves(
  board: readonly ReversiCell[],
  player: ReversiPlayer,
): ReversiMove[] {
  const moves: ReversiMove[] = [];
  for (let row = 0; row < REVERSI_SIZE; row += 1) {
    for (let col = 0; col < REVERSI_SIZE; col += 1) {
      const index = reversiIndex(row, col);
      if (board[index] !== 0) continue;
      const flips = getFlipsForMove(board, row, col, player);
      if (flips.length > 0) {
        moves.push({ row, col, index, flips });
      }
    }
  }
  return moves;
}

function applyFlipsInPlace(
  board: ReversiCell[],
  index: number,
  flips: readonly number[],
  player: ReversiPlayer,
): void {
  board[index] = player;
  for (let i = 0; i < flips.length; i += 1) {
    board[flips[i]] = player;
  }
}

export function applyReversiMove(state: ReversiState, index: number): ReversiState {
  if (state.status !== 'playing') return state;
  if (index < 0 || index >= REVERSI_SIZE * REVERSI_SIZE) return state;

  const row = Math.floor(index / REVERSI_SIZE);
  const col = index % REVERSI_SIZE;
  const flips = getFlipsForMove(state.board, row, col, state.turn);
  if (flips.length === 0) return state;

  const nextBoard = [...state.board];
  applyFlipsInPlace(nextBoard, index, flips, state.turn);

  const opp: ReversiPlayer = state.turn === 1 ? 2 : 1;
  const oppMoves = getValidReversiMoves(nextBoard, opp);
  const ownMoves = oppMoves.length === 0 ? getValidReversiMoves(nextBoard, state.turn) : [];

  const lastMove = { row, col, index, player: state.turn, flipped: flips };

  if (oppMoves.length > 0) {
    return {
      board: nextBoard,
      turn: opp,
      status: 'playing',
      winner: null,
      lastMove,
      lastPassPlayer: null,
      moveCount: state.moveCount + 1,
    };
  }

  if (ownMoves.length > 0) {
    return {
      board: nextBoard,
      turn: state.turn,
      status: 'playing',
      winner: null,
      lastMove,
      lastPassPlayer: opp,
      moveCount: state.moveCount + 1,
    };
  }

  const { black, white } = countReversiDiscs(nextBoard);
  return {
    board: nextBoard,
    turn: state.turn,
    status: black === white ? 'draw' : 'won',
    winner: black === white ? null : black > white ? 1 : 2,
    lastMove,
    lastPassPlayer: null,
    moveCount: state.moveCount + 1,
  };
}

function evaluateReversi(board: readonly ReversiCell[], aiPlayer: ReversiPlayer): number {
  const opp: ReversiPlayer = aiPlayer === 1 ? 2 : 1;
  let posScore = 0;
  let empty = 0;
  let ownDiscs = 0;
  let oppDiscs = 0;

  for (let i = 0; i < board.length; i += 1) {
    const cell = board[i];
    if (cell === aiPlayer) {
      ownDiscs += 1;
      posScore += POS_WEIGHTS[i];
    } else if (cell === opp) {
      oppDiscs += 1;
      posScore -= POS_WEIGHTS[i];
    } else {
      empty += 1;
    }
  }

  // Quando o canto é dominado, anula a penalidade das casas adjacentes daquele canto.
  const cornerGroups: readonly [number, readonly number[]][] = [
    [0, [1, 8, 9]],
    [7, [6, 14, 15]],
    [56, [48, 49, 57]],
    [63, [54, 55, 62]],
  ];
  for (let g = 0; g < cornerGroups.length; g += 1) {
    const [corner, adj] = cornerGroups[g];
    if (board[corner] === 0) continue;
    for (let k = 0; k < adj.length; k += 1) {
      const idx = adj[k];
      if (board[idx] === aiPlayer) posScore -= POS_WEIGHTS[idx];
      else if (board[idx] === opp) posScore += POS_WEIGHTS[idx];
    }
  }

  const ownMobility = getValidReversiMoves(board, aiPlayer).length;
  const oppMobility = getValidReversiMoves(board, opp).length;
  const mobilityScore = (ownMobility - oppMobility) * 8;

  const discWeight = empty <= 12 ? 6 : 0.8;
  return posScore + mobilityScore + (ownDiscs - oppDiscs) * discWeight;
}

function minimaxReversi(
  board: ReversiCell[],
  depth: number,
  alpha: number,
  beta: number,
  currentPlayer: ReversiPlayer,
  aiPlayer: ReversiPlayer,
  passedOnce: boolean,
): number {
  const moves = getValidReversiMoves(board, currentPlayer);
  const opp: ReversiPlayer = currentPlayer === 1 ? 2 : 1;

  if (depth === 0) {
    return evaluateReversi(board, aiPlayer);
  }

  if (moves.length === 0) {
    if (passedOnce) {
      const { black, white } = countReversiDiscs(board);
      const diff = aiPlayer === 1 ? black - white : white - black;
      if (diff > 0) return 10000 + diff * 10;
      if (diff < 0) return -10000 + diff * 10;
      return 0;
    }
    return minimaxReversi(board, depth - 1, alpha, beta, opp, aiPlayer, true);
  }

  const maximizing = currentPlayer === aiPlayer;
  if (maximizing) {
    let best = -Infinity;
    for (let i = 0; i < moves.length; i += 1) {
      const move = moves[i];
      const nextBoard = [...board];
      applyFlipsInPlace(nextBoard, move.index, move.flips, currentPlayer);
      const score = minimaxReversi(nextBoard, depth - 1, alpha, beta, opp, aiPlayer, false);
      if (score > best) best = score;
      if (best > alpha) alpha = best;
      if (alpha >= beta) break;
    }
    return best;
  }

  let best = Infinity;
  for (let i = 0; i < moves.length; i += 1) {
    const move = moves[i];
    const nextBoard = [...board];
    applyFlipsInPlace(nextBoard, move.index, move.flips, currentPlayer);
    const score = minimaxReversi(nextBoard, depth - 1, alpha, beta, opp, aiPlayer, false);
    if (score < best) best = score;
    if (best < beta) beta = best;
    if (alpha >= beta) break;
  }
  return best;
}

const DEPTH_BY_DIFFICULTY: Record<ReversiDifficulty, number> = {
  easy: 1,
  normal: 2,
  hard: 3,
  extraHard: 4,
};

export function chooseReversiAiMove(
  state: ReversiState,
  difficulty: ReversiDifficulty,
  rng: () => number = Math.random,
): number {
  const moves = getValidReversiMoves(state.board, state.turn);
  if (moves.length === 0) return -1;

  if (difficulty === 'easy') {
    const weighted = [...moves].sort((a, b) => POS_WEIGHTS[b.index] - POS_WEIGHTS[a.index]);
    const pool = weighted.slice(0, Math.min(4, weighted.length));
    return pool[Math.floor(rng() * pool.length)].index;
  }

  const aiPlayer = state.turn;
  const opp: ReversiPlayer = aiPlayer === 1 ? 2 : 1;
  const depth = DEPTH_BY_DIFFICULTY[difficulty];

  let bestMove = moves[0].index;
  let bestScore = -Infinity;

  for (let i = 0; i < moves.length; i += 1) {
    const move = moves[i];
    const nextBoard = [...state.board];
    applyFlipsInPlace(nextBoard, move.index, move.flips, aiPlayer);
    let score = minimaxReversi(nextBoard, depth - 1, -Infinity, Infinity, opp, aiPlayer, false);
    if (difficulty === 'normal') {
      score += (rng() - 0.5) * 6;
    }
    if (score > bestScore) {
      bestScore = score;
      bestMove = move.index;
    }
  }

  return bestMove;
}
