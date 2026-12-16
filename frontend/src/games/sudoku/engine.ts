import type { Difficulty } from '../../types/game';
import { hashSeed, mulberry32 } from '../../utils/prng';

export interface SudokuPuzzle {
  puzzle: number[]; // 81 posições, 0 = vazio
  solution: number[]; // 81 posições preenchidas 1..9
  givens: boolean[]; // 81 flags
}

const DIFF_GIVENS: Record<Difficulty, number> = {
  easy: 42,
  normal: 34,
  hard: 28,
  extraHard: 23,
};

function isSafe(grid: readonly number[], idx: number, val: number): boolean {
  const row = Math.floor(idx / 9);
  const col = idx % 9;
  for (let i = 0; i < 9; i += 1) {
    if (grid[row * 9 + i] === val) return false;
    if (grid[i * 9 + col] === val) return false;
  }
  const br = Math.floor(row / 3) * 3;
  const bc = Math.floor(col / 3) * 3;
  for (let r = br; r < br + 3; r += 1) {
    for (let c = bc; c < bc + 3; c += 1) {
      if (grid[r * 9 + c] === val) return false;
    }
  }
  return true;
}

function shuffleWithRng<T>(arr: T[], rng: () => number): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function fillBoard(grid: number[], rng: () => number): boolean {
  let emptyIdx = -1;
  for (let i = 0; i < 81; i += 1) {
    if (grid[i] === 0) {
      emptyIdx = i;
      break;
    }
  }
  if (emptyIdx === -1) return true;

  const digits = shuffleWithRng([1, 2, 3, 4, 5, 6, 7, 8, 9], rng);
  for (const d of digits) {
    if (isSafe(grid, emptyIdx, d)) {
      grid[emptyIdx] = d;
      if (fillBoard(grid, rng)) return true;
      grid[emptyIdx] = 0;
    }
  }
  return false;
}

export function countSudokuSolutions(grid: number[], limit = 2): number {
  let bestIdx = -1;
  let bestCandidates: number[] | null = null;

  for (let i = 0; i < 81; i += 1) {
    if (grid[i] !== 0) continue;
    const cands: number[] = [];
    for (let d = 1; d <= 9; d += 1) {
      if (isSafe(grid, i, d)) cands.push(d);
    }
    if (cands.length === 0) return 0;
    if (bestCandidates === null || cands.length < bestCandidates.length) {
      bestCandidates = cands;
      bestIdx = i;
      if (cands.length === 1) break;
    }
  }

  if (bestIdx === -1 || !bestCandidates) return 1;

  let count = 0;
  for (const d of bestCandidates) {
    grid[bestIdx] = d;
    count += countSudokuSolutions(grid, limit - count);
    grid[bestIdx] = 0;
    if (count >= limit) return count;
  }
  return count;
}

export function generateSudokuPuzzle(difficulty: Difficulty, level: number): SudokuPuzzle {
  const seed = hashSeed(`sudoku-v3-${difficulty}-${level}`);
  const rng = mulberry32(seed);

  const solution = Array(81).fill(0);
  fillBoard(solution, rng);

  const puzzle = [...solution];
  const targetGivens = DIFF_GIVENS[difficulty];
  const indices = shuffleWithRng(
    Array.from({ length: 81 }, (_, i) => i),
    rng,
  );

  let remainingGivens = 81;
  for (const idx of indices) {
    if (remainingGivens <= targetGivens) break;
    const backup = puzzle[idx];
    puzzle[idx] = 0;
    if (countSudokuSolutions([...puzzle], 2) !== 1) {
      puzzle[idx] = backup;
    } else {
      remainingGivens -= 1;
    }
  }

  return {
    puzzle,
    solution,
    givens: puzzle.map((v) => v !== 0),
  };
}

export function isSudokuSolved(board: readonly number[], solution: readonly number[]): boolean {
  for (let i = 0; i < 81; i += 1) {
    if (board[i] !== solution[i]) return false;
  }
  return true;
}

export function getSudokuConflicts(board: readonly number[]): Set<number> {
  const conflicts = new Set<number>();
  for (let i = 0; i < 81; i += 1) {
    const val = board[i];
    if (val === 0) continue;
    const row = Math.floor(i / 9);
    const col = i % 9;
    for (let k = 0; k < 9; k += 1) {
      const rIdx = row * 9 + k;
      if (rIdx !== i && board[rIdx] === val) conflicts.add(i);
      const cIdx = k * 9 + col;
      if (cIdx !== i && board[cIdx] === val) conflicts.add(i);
    }
    const br = Math.floor(row / 3) * 3;
    const bc = Math.floor(col / 3) * 3;
    for (let r = br; r < br + 3; r += 1) {
      for (let c = bc; c < bc + 3; c += 1) {
        const bIdx = r * 9 + c;
        if (bIdx !== i && board[bIdx] === val) conflicts.add(i);
      }
    }
  }
  return conflicts;
}
