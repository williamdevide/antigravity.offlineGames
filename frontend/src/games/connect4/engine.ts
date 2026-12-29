export const CONNECT4_COLS = 7;
export const CONNECT4_ROWS = 6;

export type Connect4Player = 1 | 2;
export type Connect4Cell = 0 | Connect4Player;
export type Connect4Difficulty = 'easy' | 'normal' | 'hard' | 'extraHard';

export interface Connect4State {
  board: Connect4Cell[];
  turn: Connect4Player;
  status: 'playing' | 'won' | 'draw';
  winner: Connect4Player | null;
  winningCells: number[];
  lastMove: { col: number; row: number; index: number; player: Connect4Player } | null;
  moveCount: number;
}

const CENTER_ORDER = [3, 2, 4, 1, 5, 0, 6] as const;
const DIRECTIONS = [
  [0, 1],
  [1, 0],
  [1, 1],
  [1, -1],
] as const;

export function createInitialConnect4State(): Connect4State {
  return {
    board: new Array<Connect4Cell>(CONNECT4_COLS * CONNECT4_ROWS).fill(0),
    turn: 1,
    status: 'playing',
    winner: null,
    winningCells: [],
    lastMove: null,
    moveCount: 0,
  };
}

export function getCellIndex(row: number, col: number): number {
  return row * CONNECT4_COLS + col;
}

export function getDropRow(board: readonly Connect4Cell[], col: number): number {
  if (col < 0 || col >= CONNECT4_COLS) return -1;
  for (let row = CONNECT4_ROWS - 1; row >= 0; row -= 1) {
    if (board[getCellIndex(row, col)] === 0) return row;
  }
  return -1;
}

export function getValidColumns(state: Connect4State): number[] {
  if (state.status !== 'playing') return [];
  const cols: number[] = [];
  for (let col = 0; col < CONNECT4_COLS; col += 1) {
    if (state.board[col] === 0) cols.push(col);
  }
  return cols;
}

export function findWinningLine(
  board: readonly Connect4Cell[],
): { winner: Connect4Player; cells: number[] } | null {
  for (let row = 0; row < CONNECT4_ROWS; row += 1) {
    for (let col = 0; col < CONNECT4_COLS; col += 1) {
      const player = board[getCellIndex(row, col)];
      if (player === 0) continue;

      for (let d = 0; d < DIRECTIONS.length; d += 1) {
        const [dr, dc] = DIRECTIONS[d];
        const endRow = row + dr * 3;
        const endCol = col + dc * 3;
        if (endRow < 0 || endRow >= CONNECT4_ROWS || endCol < 0 || endCol >= CONNECT4_COLS) {
          continue;
        }
        const i1 = getCellIndex(row + dr, col + dc);
        const i2 = getCellIndex(row + dr * 2, col + dc * 2);
        const i3 = getCellIndex(endRow, endCol);
        if (board[i1] === player && board[i2] === player && board[i3] === player) {
          return {
            winner: player,
            cells: [getCellIndex(row, col), i1, i2, i3],
          };
        }
      }
    }
  }
  return null;
}

export function dropConnect4Piece(state: Connect4State, col: number): Connect4State {
  if (state.status !== 'playing') return state;
  const row = getDropRow(state.board, col);
  if (row === -1) return state;

  const index = getCellIndex(row, col);
  const nextBoard = [...state.board];
  nextBoard[index] = state.turn;
  const nextMoveCount = state.moveCount + 1;
  const win = findWinningLine(nextBoard);

  if (win) {
    return {
      board: nextBoard,
      turn: state.turn,
      status: 'won',
      winner: win.winner,
      winningCells: win.cells,
      lastMove: { col, row, index, player: state.turn },
      moveCount: nextMoveCount,
    };
  }

  if (nextMoveCount >= CONNECT4_COLS * CONNECT4_ROWS) {
    return {
      board: nextBoard,
      turn: state.turn,
      status: 'draw',
      winner: null,
      winningCells: [],
      lastMove: { col, row, index, player: state.turn },
      moveCount: nextMoveCount,
    };
  }

  return {
    board: nextBoard,
    turn: state.turn === 1 ? 2 : 1,
    status: 'playing',
    winner: null,
    winningCells: [],
    lastMove: { col, row, index, player: state.turn },
    moveCount: nextMoveCount,
  };
}

function scoreWindow(
  c0: Connect4Cell,
  c1: Connect4Cell,
  c2: Connect4Cell,
  c3: Connect4Cell,
  player: Connect4Player,
): number {
  const opp: Connect4Player = player === 1 ? 2 : 1;
  let own = 0;
  let other = 0;
  let empty = 0;

  const cells = [c0, c1, c2, c3];
  for (let i = 0; i < 4; i += 1) {
    if (cells[i] === player) own += 1;
    else if (cells[i] === opp) other += 1;
    else empty += 1;
  }

  if (own === 4) return 10000;
  if (own === 3 && empty === 1) return 60;
  if (own === 2 && empty === 2) return 12;
  if (other === 3 && empty === 1) return -80;
  if (other === 2 && empty === 2) return -10;
  return 0;
}

function evaluateBoard(board: readonly Connect4Cell[], player: Connect4Player): number {
  let score = 0;
  const opp: Connect4Player = player === 1 ? 2 : 1;

  // Controle da coluna central abre o maior número de combinações diagonais/horizontais.
  for (let row = 0; row < CONNECT4_ROWS; row += 1) {
    const c = board[getCellIndex(row, 3)];
    if (c === player) score += 8;
    else if (c === opp) score -= 8;
  }

  for (let row = 0; row < CONNECT4_ROWS; row += 1) {
    for (let col = 0; col <= CONNECT4_COLS - 4; col += 1) {
      score += scoreWindow(
        board[getCellIndex(row, col)],
        board[getCellIndex(row, col + 1)],
        board[getCellIndex(row, col + 2)],
        board[getCellIndex(row, col + 3)],
        player,
      );
    }
  }

  for (let col = 0; col < CONNECT4_COLS; col += 1) {
    for (let row = 0; row <= CONNECT4_ROWS - 4; row += 1) {
      score += scoreWindow(
        board[getCellIndex(row, col)],
        board[getCellIndex(row + 1, col)],
        board[getCellIndex(row + 2, col)],
        board[getCellIndex(row + 3, col)],
        player,
      );
    }
  }

  for (let row = 0; row <= CONNECT4_ROWS - 4; row += 1) {
    for (let col = 0; col <= CONNECT4_COLS - 4; col += 1) {
      score += scoreWindow(
        board[getCellIndex(row, col)],
        board[getCellIndex(row + 1, col + 1)],
        board[getCellIndex(row + 2, col + 2)],
        board[getCellIndex(row + 3, col + 3)],
        player,
      );
    }
  }

  for (let row = 3; row < CONNECT4_ROWS; row += 1) {
    for (let col = 0; col <= CONNECT4_COLS - 4; col += 1) {
      score += scoreWindow(
        board[getCellIndex(row, col)],
        board[getCellIndex(row - 1, col + 1)],
        board[getCellIndex(row - 2, col + 2)],
        board[getCellIndex(row - 3, col + 3)],
        player,
      );
    }
  }

  return score;
}

function getOrderedValidCols(board: readonly Connect4Cell[]): number[] {
  const cols: number[] = [];
  for (let i = 0; i < CENTER_ORDER.length; i += 1) {
    const col = CENTER_ORDER[i];
    if (board[col] === 0) cols.push(col);
  }
  return cols;
}

function hasFourAt(
  board: readonly Connect4Cell[],
  row: number,
  col: number,
  player: Connect4Player,
): boolean {
  for (let d = 0; d < DIRECTIONS.length; d += 1) {
    const [dr, dc] = DIRECTIONS[d];
    let count = 1;
    for (let s = 1; s <= 3; s += 1) {
      const r = row + dr * s;
      const c = col + dc * s;
      if (r < 0 || r >= CONNECT4_ROWS || c < 0 || c >= CONNECT4_COLS) break;
      if (board[getCellIndex(r, c)] === player) count += 1;
      else break;
    }
    for (let s = 1; s <= 3; s += 1) {
      const r = row - dr * s;
      const c = col - dc * s;
      if (r < 0 || r >= CONNECT4_ROWS || c < 0 || c >= CONNECT4_COLS) break;
      if (board[getCellIndex(r, c)] === player) count += 1;
      else break;
    }
    if (count >= 4) return true;
  }
  return false;
}

function minimax(
  board: Connect4Cell[],
  depth: number,
  alpha: number,
  beta: number,
  maximizing: boolean,
  aiPlayer: Connect4Player,
): number {
  const validCols = getOrderedValidCols(board);
  if (depth === 0 || validCols.length === 0) {
    return evaluateBoard(board, aiPlayer);
  }

  const current: Connect4Player = maximizing ? aiPlayer : aiPlayer === 1 ? 2 : 1;

  if (maximizing) {
    let value = -Infinity;
    for (let i = 0; i < validCols.length; i += 1) {
      const col = validCols[i];
      const row = getDropRow(board, col);
      const idx = getCellIndex(row, col);
      board[idx] = current;
      const score = hasFourAt(board, row, col, current)
        ? 100000 + depth * 100
        : minimax(board, depth - 1, alpha, beta, false, aiPlayer);
      board[idx] = 0;
      if (score > value) value = score;
      if (value > alpha) alpha = value;
      if (alpha >= beta) break;
    }
    return value;
  }

  let value = Infinity;
  for (let i = 0; i < validCols.length; i += 1) {
    const col = validCols[i];
    const row = getDropRow(board, col);
    const idx = getCellIndex(row, col);
    board[idx] = current;
    const score = hasFourAt(board, row, col, current)
      ? -100000 - depth * 100
      : minimax(board, depth - 1, alpha, beta, true, aiPlayer);
    board[idx] = 0;
    if (score < value) value = score;
    if (value < beta) beta = value;
    if (alpha >= beta) break;
  }
  return value;
}

const DEPTH_BY_DIFFICULTY: Record<Connect4Difficulty, number> = {
  easy: 1,
  normal: 3,
  hard: 4,
  extraHard: 5,
};

/** Escolhe a melhor coluna via Minimax com poda Alpha-Beta. */
export function chooseConnect4AiMove(
  state: Connect4State,
  difficulty: Connect4Difficulty,
  rng: () => number = Math.random,
): number {
  const validCols = getOrderedValidCols(state.board);
  if (validCols.length === 0) return -1;

  const aiPlayer = state.turn;
  const opp: Connect4Player = aiPlayer === 1 ? 2 : 1;
  const board = [...state.board];

  // Vitória imediata sempre prioritária.
  for (let i = 0; i < validCols.length; i += 1) {
    const col = validCols[i];
    const row = getDropRow(board, col);
    const idx = getCellIndex(row, col);
    board[idx] = aiPlayer;
    const wins = hasFourAt(board, row, col, aiPlayer);
    board[idx] = 0;
    if (wins) return col;
  }

  // No fácil, às vezes deixa passar bloqueios para manter curva acessível.
  const shouldCheckBlock = difficulty !== 'easy' || rng() < 0.6;
  if (shouldCheckBlock) {
    for (let i = 0; i < validCols.length; i += 1) {
      const col = validCols[i];
      const row = getDropRow(board, col);
      const idx = getCellIndex(row, col);
      board[idx] = opp;
      const oppWins = hasFourAt(board, row, col, opp);
      board[idx] = 0;
      if (oppWins) return col;
    }
  }

  const depth = DEPTH_BY_DIFFICULTY[difficulty];
  let bestCol = validCols[0];
  let bestScore = -Infinity;

  for (let i = 0; i < validCols.length; i += 1) {
    const col = validCols[i];
    const row = getDropRow(board, col);
    const idx = getCellIndex(row, col);
    board[idx] = aiPlayer;
    let score = minimax(board, depth - 1, -Infinity, Infinity, false, aiPlayer);
    board[idx] = 0;
    if (difficulty === 'easy') {
      score += (rng() - 0.5) * 40;
    }
    if (score > bestScore) {
      bestScore = score;
      bestCol = col;
    }
  }

  return bestCol;
}
