import type { Difficulty } from '../../types/game';
import { createSeededRng, DIRS_8, hashStringToSeed, inBounds, type GridPos } from '../shared/gridEngine.ts';

export interface MinesweeperConfig {
  rows: number;
  cols: number;
  mines: number;
}

export const MINESWEEPER_CONFIGS: Record<Difficulty, MinesweeperConfig> = {
  easy: { rows: 8, cols: 8, mines: 9 },
  normal: { rows: 11, cols: 9, mines: 16 },
  hard: { rows: 13, cols: 10, mines: 26 },
  extraHard: { rows: 15, cols: 11, mines: 38 },
};

export interface MineCell {
  row: number;
  col: number;
  isMine: boolean;
  isRevealed: boolean;
  isFlagged: boolean;
  adjacentMines: number;
  exploded?: boolean;
}

export type MinesweeperStatus = 'playing' | 'won' | 'lost';

export interface MinesweeperState {
  rows: number;
  cols: number;
  mines: number;
  minesPlaced: boolean;
  status: MinesweeperStatus;
  cells: MineCell[][];
  revealedSafeCount: number;
  flagCount: number;
  seed: number;
}

export function getMinesweeperConfig(difficulty: Difficulty): MinesweeperConfig {
  return MINESWEEPER_CONFIGS[difficulty];
}

export function createMinesweeperBoard(
  difficulty: Difficulty,
  level: number,
  seedSalt = 0,
): MinesweeperState {
  const { rows, cols, mines } = getMinesweeperConfig(difficulty);
  const seed = hashStringToSeed(`minesweeper:${difficulty}:${level}:${seedSalt}`);
  const cells: MineCell[][] = Array.from({ length: rows }, (_, row) =>
    Array.from({ length: cols }, (_, col) => ({
      row,
      col,
      isMine: false,
      isRevealed: false,
      isFlagged: false,
      adjacentMines: 0,
    })),
  );

  return {
    rows,
    cols,
    mines,
    minesPlaced: false,
    status: 'playing',
    cells,
    revealedSafeCount: 0,
    flagCount: 0,
    seed,
  };
}

function cloneCells(cells: MineCell[][]): MineCell[][] {
  return cells.map((row) => row.map((cell) => ({ ...cell })));
}

function isInsideSafeZone(r: number, c: number, safeRow: number, safeCol: number): boolean {
  return Math.abs(r - safeRow) <= 1 && Math.abs(c - safeCol) <= 1;
}

export function placeMinesSafe(
  state: MinesweeperState,
  safeRow: number,
  safeCol: number,
): MinesweeperState {
  if (state.minesPlaced) return state;

  const cells = cloneCells(state.cells);
  const candidates: GridPos[] = [];
  const fallbackCandidates: GridPos[] = [];

  for (let r = 0; r < state.rows; r += 1) {
    for (let c = 0; c < state.cols; c += 1) {
      if (r === safeRow && c === safeCol) continue;
      if (isInsideSafeZone(r, c, safeRow, safeCol)) {
        fallbackCandidates.push({ row: r, col: c });
      } else {
        candidates.push({ row: r, col: c });
      }
    }
  }

  const rng = createSeededRng(state.seed ^ ((safeRow + 1) * 73856093) ^ ((safeCol + 1) * 19349663));
  const pool = candidates.length >= state.mines ? candidates : [...candidates, ...fallbackCandidates];

  // Fisher-Yates parcial determinístico
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = pool[i];
    pool[i] = pool[j];
    pool[j] = tmp;
  }

  const mineCount = Math.min(state.mines, pool.length);
  for (let i = 0; i < mineCount; i += 1) {
    const pos = pool[i];
    cells[pos.row][pos.col].isMine = true;
  }

  for (let r = 0; r < state.rows; r += 1) {
    for (let c = 0; c < state.cols; c += 1) {
      if (cells[r][c].isMine) {
        cells[r][c].adjacentMines = -1;
        continue;
      }
      let count = 0;
      for (const dir of DIRS_8) {
        const nr = r + dir.row;
        const nc = c + dir.col;
        if (inBounds(nr, nc, state.rows, state.cols) && cells[nr][nc].isMine) {
          count += 1;
        }
      }
      cells[r][c].adjacentMines = count;
    }
  }

  return {
    ...state,
    mines: mineCount,
    minesPlaced: true,
    cells,
  };
}

function finalizeWinIfComplete(state: MinesweeperState): MinesweeperState {
  const totalSafe = state.rows * state.cols - state.mines;
  if (state.status !== 'playing' || state.revealedSafeCount < totalSafe) {
    return state;
  }

  const cells = cloneCells(state.cells);
  let flagCount = 0;
  for (let r = 0; r < state.rows; r += 1) {
    for (let c = 0; c < state.cols; c += 1) {
      if (cells[r][c].isMine) {
        cells[r][c].isFlagged = true;
      }
      if (cells[r][c].isFlagged) flagCount += 1;
    }
  }
  return {
    ...state,
    cells,
    flagCount,
    status: 'won',
  };
}

function revealFromQueue(
  baseState: MinesweeperState,
  initialTargets: GridPos[],
): { state: MinesweeperState; revealedCount: number; hitMine: boolean } {
  const cells = cloneCells(baseState.cells);
  let revealedSafeCount = baseState.revealedSafeCount;
  let revealedCount = 0;
  let hitMine = false;

  const queue: GridPos[] = [];
  for (const t of initialTargets) {
    if (!inBounds(t.row, t.col, baseState.rows, baseState.cols)) continue;
    const cell = cells[t.row][t.col];
    if (cell.isRevealed || cell.isFlagged) continue;

    if (cell.isMine) {
      cell.isRevealed = true;
      cell.exploded = true;
      hitMine = true;
      continue;
    }

    cell.isRevealed = true;
    revealedSafeCount += 1;
    revealedCount += 1;
    if (cell.adjacentMines === 0) {
      queue.push({ row: t.row, col: t.col });
    }
  }

  if (hitMine) {
    for (let r = 0; r < baseState.rows; r += 1) {
      for (let c = 0; c < baseState.cols; c += 1) {
        if (cells[r][c].isMine) {
          cells[r][c].isRevealed = true;
        }
      }
    }
    return {
      state: {
        ...baseState,
        cells,
        revealedSafeCount,
        status: 'lost',
      },
      revealedCount,
      hitMine: true,
    };
  }

  let head = 0;
  while (head < queue.length) {
    const curr = queue[head];
    head += 1;
    for (const dir of DIRS_8) {
      const nr = curr.row + dir.row;
      const nc = curr.col + dir.col;
      if (!inBounds(nr, nc, baseState.rows, baseState.cols)) continue;
      const neighbor = cells[nr][nc];
      if (neighbor.isRevealed || neighbor.isFlagged || neighbor.isMine) continue;
      neighbor.isRevealed = true;
      revealedSafeCount += 1;
      revealedCount += 1;
      if (neighbor.adjacentMines === 0) {
        queue.push({ row: nr, col: nc });
      }
    }
  }

  const updated = finalizeWinIfComplete({
    ...baseState,
    cells,
    revealedSafeCount,
  });

  return { state: updated, revealedCount, hitMine: false };
}

export function revealCell(
  state: MinesweeperState,
  row: number,
  col: number,
): { state: MinesweeperState; revealedCount: number; hitMine: boolean } {
  if (state.status !== 'playing' || !inBounds(row, col, state.rows, state.cols)) {
    return { state, revealedCount: 0, hitMine: false };
  }

  const target = state.cells[row][col];
  if (target.isFlagged) {
    return { state, revealedCount: 0, hitMine: false };
  }
  if (target.isRevealed) {
    return chordCell(state, row, col);
  }

  const readyState = state.minesPlaced ? state : placeMinesSafe(state, row, col);
  return revealFromQueue(readyState, [{ row, col }]);
}

export function chordCell(
  state: MinesweeperState,
  row: number,
  col: number,
): { state: MinesweeperState; revealedCount: number; hitMine: boolean } {
  if (state.status !== 'playing' || !inBounds(row, col, state.rows, state.cols)) {
    return { state, revealedCount: 0, hitMine: false };
  }
  const cell = state.cells[row][col];
  if (!cell.isRevealed || cell.adjacentMines <= 0) {
    return { state, revealedCount: 0, hitMine: false };
  }

  let adjacentFlags = 0;
  const hiddenNeighbors: GridPos[] = [];
  for (const dir of DIRS_8) {
    const nr = row + dir.row;
    const nc = col + dir.col;
    if (!inBounds(nr, nc, state.rows, state.cols)) continue;
    const neighbor = state.cells[nr][nc];
    if (neighbor.isFlagged) adjacentFlags += 1;
    else if (!neighbor.isRevealed) hiddenNeighbors.push({ row: nr, col: nc });
  }

  if (adjacentFlags !== cell.adjacentMines || hiddenNeighbors.length === 0) {
    return { state, revealedCount: 0, hitMine: false };
  }

  return revealFromQueue(state, hiddenNeighbors);
}

export function toggleFlag(state: MinesweeperState, row: number, col: number): MinesweeperState {
  if (state.status !== 'playing' || !inBounds(row, col, state.rows, state.cols)) {
    return state;
  }
  const cell = state.cells[row][col];
  if (cell.isRevealed) return state;

  const cells = cloneCells(state.cells);
  const nextFlagged = !cells[row][col].isFlagged;
  cells[row][col].isFlagged = nextFlagged;
  return {
    ...state,
    cells,
    flagCount: state.flagCount + (nextFlagged ? 1 : -1),
  };
}
