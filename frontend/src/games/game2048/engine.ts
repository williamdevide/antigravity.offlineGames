import type { Difficulty } from '../../types/game';
import { createSeededRng, DIRS_4, hashStringToSeed, inBounds, type GridPos } from '../shared/gridEngine.ts';

export const GRID_SIZE_2048 = 4;

export type Direction2048 = 'up' | 'down' | 'left' | 'right';
export type Board2048 = number[][];

export interface Config2048 {
  target: number;
  fourChance: number;
  label: string;
}

export const CONFIG_2048: Record<Difficulty, Config2048> = {
  easy: { target: 512, fourChance: 0.1, label: 'Meta 512' },
  normal: { target: 2048, fourChance: 0.1, label: 'Meta 2048' },
  hard: { target: 2048, fourChance: 0.2, label: 'Meta 2048 (20% de 4)' },
  extraHard: { target: 4096, fourChance: 0.2, label: 'Meta 4096' },
};

export interface MoveResult2048 {
  board: Board2048;
  moved: boolean;
  scoreGained: number;
  mergedCoords: GridPos[];
  spawnedPos: GridPos | null;
  maxTile: number;
  won: boolean;
  gameOver: boolean;
}

export function get2048Config(difficulty: Difficulty): Config2048 {
  return CONFIG_2048[difficulty];
}

export function createEmptyBoard2048(): Board2048 {
  return Array.from({ length: GRID_SIZE_2048 }, () => Array<number>(GRID_SIZE_2048).fill(0));
}

export function cloneBoard2048(board: Board2048): Board2048 {
  return board.map((row) => [...row]);
}

export function getEmptyCells2048(board: Board2048): GridPos[] {
  const empty: GridPos[] = [];
  for (let row = 0; row < GRID_SIZE_2048; row += 1) {
    for (let col = 0; col < GRID_SIZE_2048; col += 1) {
      if (board[row][col] === 0) empty.push({ row, col });
    }
  }
  return empty;
}

export function spawnTile2048(
  board: Board2048,
  fourChance: number,
  rng: () => number = Math.random,
): { board: Board2048; pos: GridPos | null; value: number } {
  const empty = getEmptyCells2048(board);
  if (empty.length === 0) {
    return { board: cloneBoard2048(board), pos: null, value: 0 };
  }
  const next = cloneBoard2048(board);
  const picked = empty[Math.floor(rng() * empty.length) % empty.length];
  const value = rng() < fourChance ? 4 : 2;
  next[picked.row][picked.col] = value;
  return { board: next, pos: picked, value };
}

export function createInitialBoard2048(
  difficulty: Difficulty,
  level: number,
  seedSalt = 0,
): { board: Board2048; spawned: GridPos[] } {
  const seed = hashStringToSeed(`game2048:${difficulty}:${level}:${seedSalt}`);
  const rng = createSeededRng(seed);
  const { fourChance } = get2048Config(difficulty);
  let board = createEmptyBoard2048();
  const spawned: GridPos[] = [];

  for (let i = 0; i < 2; i += 1) {
    const res = spawnTile2048(board, fourChance, rng);
    board = res.board;
    if (res.pos) spawned.push(res.pos);
  }
  return { board, spawned };
}

export function getMaxTile2048(board: Board2048): number {
  let maxVal = 0;
  for (let row = 0; row < GRID_SIZE_2048; row += 1) {
    for (let col = 0; col < GRID_SIZE_2048; col += 1) {
      if (board[row][col] > maxVal) maxVal = board[row][col];
    }
  }
  return maxVal;
}

export function hasMoves2048(board: Board2048): boolean {
  for (let row = 0; row < GRID_SIZE_2048; row += 1) {
    for (let col = 0; col < GRID_SIZE_2048; col += 1) {
      const val = board[row][col];
      if (val === 0) return true;
      for (const dir of DIRS_4) {
        const nr = row + dir.row;
        const nc = col + dir.col;
        if (inBounds(nr, nc, GRID_SIZE_2048, GRID_SIZE_2048) && board[nr][nc] === val) {
          return true;
        }
      }
    }
  }
  return false;
}

function slideLineLeft(line: readonly number[]): {
  result: number[];
  score: number;
  mergedIndices: number[];
  changed: boolean;
} {
  const nonZero = line.filter((v) => v !== 0);
  const result: number[] = [];
  const mergedIndices: number[] = [];
  let score = 0;

  let i = 0;
  while (i < nonZero.length) {
    if (i + 1 < nonZero.length && nonZero[i] === nonZero[i + 1]) {
      const mergedVal = nonZero[i] * 2;
      mergedIndices.push(result.length);
      result.push(mergedVal);
      score += mergedVal;
      i += 2;
    } else {
      result.push(nonZero[i]);
      i += 1;
    }
  }

  while (result.length < GRID_SIZE_2048) {
    result.push(0);
  }

  let changed = false;
  for (let idx = 0; idx < GRID_SIZE_2048; idx += 1) {
    if (result[idx] !== line[idx]) {
      changed = true;
      break;
    }
  }

  return { result, score, mergedIndices, changed };
}

export function applyMove2048(
  board: Board2048,
  direction: Direction2048,
  difficulty: Difficulty,
  rng: () => number = Math.random,
): MoveResult2048 {
  const next = createEmptyBoard2048();
  const mergedCoords: GridPos[] = [];
  let moved = false;
  let scoreGained = 0;

  for (let i = 0; i < GRID_SIZE_2048; i += 1) {
    const line: number[] = [];
    for (let j = 0; j < GRID_SIZE_2048; j += 1) {
      if (direction === 'left') line.push(board[i][j]);
      else if (direction === 'right') line.push(board[i][GRID_SIZE_2048 - 1 - j]);
      else if (direction === 'up') line.push(board[j][i]);
      else line.push(board[GRID_SIZE_2048 - 1 - j][i]);
    }

    const slid = slideLineLeft(line);
    if (slid.changed) moved = true;
    scoreGained += slid.score;

    for (let j = 0; j < GRID_SIZE_2048; j += 1) {
      const val = slid.result[j];
      if (direction === 'left') next[i][j] = val;
      else if (direction === 'right') next[i][GRID_SIZE_2048 - 1 - j] = val;
      else if (direction === 'up') next[j][i] = val;
      else next[GRID_SIZE_2048 - 1 - j][i] = val;
    }

    for (const mIdx of slid.mergedIndices) {
      if (direction === 'left') mergedCoords.push({ row: i, col: mIdx });
      else if (direction === 'right') mergedCoords.push({ row: i, col: GRID_SIZE_2048 - 1 - mIdx });
      else if (direction === 'up') mergedCoords.push({ row: mIdx, col: i });
      else mergedCoords.push({ row: GRID_SIZE_2048 - 1 - mIdx, col: i });
    }
  }

  const { target, fourChance } = get2048Config(difficulty);
  let finalBoard = next;
  let spawnedPos: GridPos | null = null;

  if (moved) {
    const spawnRes = spawnTile2048(next, fourChance, rng);
    finalBoard = spawnRes.board;
    spawnedPos = spawnRes.pos;
  }

  const maxTile = getMaxTile2048(finalBoard);
  const won = maxTile >= target;
  const gameOver = !won && !hasMoves2048(finalBoard);

  return {
    board: finalBoard,
    moved,
    scoreGained,
    mergedCoords,
    spawnedPos,
    maxTile,
    won,
    gameOver,
  };
}
