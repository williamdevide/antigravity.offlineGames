import type { Difficulty } from '../../types/game';

export type SlidingSize = 3 | 4 | 5;

export interface SlidingMoveTarget {
  gold: number;
  par: number;
}

export interface SlidingSlideResult {
  tiles: number[];
  movedCount: number;
  movedTiles: number[];
  solved: boolean;
}

export function getSlidingSize(difficulty: Difficulty): SlidingSize {
  switch (difficulty) {
    case 'easy':
      return 3;
    case 'normal':
    case 'hard':
      return 4;
    case 'extraHard':
      return 5;
  }
}

export function getSlidingMoveTarget(difficulty: Difficulty): SlidingMoveTarget {
  switch (difficulty) {
    case 'easy':
      return { gold: 24, par: 42 };
    case 'normal':
      return { gold: 65, par: 105 };
    case 'hard':
      return { gold: 48, par: 76 };
    case 'extraHard':
      return { gold: 145, par: 220 };
  }
}

export function createSolvedBoard(size: number): number[] {
  const total = size * size;
  const tiles = new Array<number>(total);
  for (let i = 0; i < total - 1; i += 1) {
    tiles[i] = i + 1;
  }
  tiles[total - 1] = 0;
  return tiles;
}

export function isSolvedBoard(tiles: readonly number[], size: number): boolean {
  const total = size * size;
  if (tiles.length !== total) return false;
  for (let i = 0; i < total - 1; i += 1) {
    if (tiles[i] !== i + 1) return false;
  }
  return tiles[total - 1] === 0;
}

export function countInversions(tiles: readonly number[]): number {
  let inv = 0;
  for (let i = 0; i < tiles.length; i += 1) {
    const a = tiles[i];
    if (a === 0) continue;
    for (let j = i + 1; j < tiles.length; j += 1) {
      const b = tiles[j];
      if (b !== 0 && a > b) inv += 1;
    }
  }
  return inv;
}

/**
 * Parity invariant for N×N sliding puzzles with the blank ending at bottom-right:
 * - Odd N (3×3, 5×5): solvable iff inversion count is even.
 * - Even N (4×4): solvable iff (inversions + blankRowFromBottom) is odd (1-indexed from bottom).
 */
export function isSolvableBoard(tiles: readonly number[], size: number): boolean {
  const total = size * size;
  if (size < 2 || tiles.length !== total) return false;

  const seen = new Uint8Array(total);
  let blankIndex = -1;
  for (let i = 0; i < total; i += 1) {
    const v = tiles[i];
    if (!Number.isInteger(v) || v < 0 || v >= total || seen[v] === 1) {
      return false;
    }
    seen[v] = 1;
    if (v === 0) blankIndex = i;
  }
  if (blankIndex < 0) return false;

  const inv = countInversions(tiles);
  if (size % 2 === 1) {
    return inv % 2 === 0;
  }
  const blankRow = Math.floor(blankIndex / size);
  const blankRowFromBottom = size - blankRow;
  return (inv + blankRowFromBottom) % 2 === 1;
}

export function getSlideIndices(
  tiles: readonly number[],
  size: number,
  clickedIndex: number,
): number[] | null {
  const total = size * size;
  if (clickedIndex < 0 || clickedIndex >= total || tiles.length !== total) return null;
  const blankIndex = tiles.indexOf(0);
  if (blankIndex < 0 || clickedIndex === blankIndex) return null;

  const bRow = Math.floor(blankIndex / size);
  const bCol = blankIndex % size;
  const cRow = Math.floor(clickedIndex / size);
  const cCol = clickedIndex % size;

  if (bRow !== cRow && bCol !== cCol) return null;

  const indices: number[] = [];
  if (bRow === cRow) {
    const step = cCol > bCol ? 1 : -1;
    for (let c = bCol + step; c !== cCol + step; c += step) {
      indices.push(bRow * size + c);
    }
  } else {
    const step = cRow > bRow ? 1 : -1;
    for (let r = bRow + step; r !== cRow + step; r += step) {
      indices.push(r * size + bCol);
    }
  }
  return indices;
}

/**
 * Slides an entire row/column segment toward the empty slot in a single move.
 */
export function slideTiles(
  tiles: readonly number[],
  size: number,
  clickedIndex: number,
): SlidingSlideResult | null {
  const indices = getSlideIndices(tiles, size, clickedIndex);
  if (!indices || indices.length === 0) return null;

  const next = tiles.slice();
  let emptyPos = next.indexOf(0);
  const movedTiles: number[] = [];

  for (const srcIdx of indices) {
    const tileVal = next[srcIdx];
    movedTiles.push(tileVal);
    next[emptyPos] = tileVal;
    emptyPos = srcIdx;
  }
  next[emptyPos] = 0;

  return {
    tiles: next,
    movedCount: indices.length,
    movedTiles,
    solved: isSolvedBoard(next, size),
  };
}

export function getAdjacentBlankMoves(blankIndex: number, size: number): number[] {
  const row = Math.floor(blankIndex / size);
  const col = blankIndex % size;
  const moves: number[] = [];
  if (row > 0) moves.push(blankIndex - size);
  if (row < size - 1) moves.push(blankIndex + size);
  if (col > 0) moves.push(blankIndex - 1);
  if (col < size - 1) moves.push(blankIndex + 1);
  return moves;
}

export function getManhattanDistance(tiles: readonly number[], size: number): number {
  let dist = 0;
  for (let i = 0; i < tiles.length; i += 1) {
    const v = tiles[i];
    if (v === 0) continue;
    const goalIdx = v - 1;
    const gr = Math.floor(goalIdx / size);
    const gc = goalIdx % size;
    const r = Math.floor(i / size);
    const c = i % size;
    dist += Math.abs(gr - r) + Math.abs(gc - c);
  }
  return dist;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function difficultySeedOffset(difficulty: Difficulty): number {
  switch (difficulty) {
    case 'easy':
      return 101;
    case 'normal':
      return 307;
    case 'hard':
      return 613;
    case 'extraHard':
      return 997;
  }
}

export function shuffleBoard(
  difficulty: Difficulty,
  level: number,
  salt = 0,
): number[] {
  const size = getSlidingSize(difficulty);
  const steps =
    difficulty === 'easy'
      ? 38 + Math.min(24, level * 2)
      : difficulty === 'normal'
        ? 110 + Math.min(50, level * 3)
        : difficulty === 'hard'
          ? 170 + Math.min(60, level * 4)
          : 260 + Math.min(90, level * 5);

  const minManhattan = size === 3 ? 8 : size === 4 ? 18 : 30;
  const rng = mulberry32(difficultySeedOffset(difficulty) * 7919 + level * 131 + salt * 4999 + 17);

  const tiles = createSolvedBoard(size);
  let blank = size * size - 1;
  let prevBlank = -1;

  for (let i = 0; i < steps; i += 1) {
    const candidates = getAdjacentBlankMoves(blank, size).filter((m) => m !== prevBlank);
    const pick = candidates[Math.floor(rng() * candidates.length)];
    tiles[blank] = tiles[pick];
    tiles[pick] = 0;
    prevBlank = blank;
    blank = pick;
  }

  // Ensure the puzzle is non-trivial and never already solved
  let extra = 0;
  while ((isSolvedBoard(tiles, size) || getManhattanDistance(tiles, size) < minManhattan) && extra < 120) {
    const candidates = getAdjacentBlankMoves(blank, size).filter((m) => m !== prevBlank);
    const pick = candidates[Math.floor(rng() * candidates.length)];
    tiles[blank] = tiles[pick];
    tiles[pick] = 0;
    prevBlank = blank;
    blank = pick;
    extra += 1;
  }

  return tiles;
}

/** Row index (0..size-1) for graduated color coding on tiles. */
export function getTileRowGroup(value: number, size: number): number {
  if (value <= 0) return -1;
  return Math.floor((value - 1) / size);
}

export function getSlidingStars(moves: number, difficulty: Difficulty): number {
  const target = getSlidingMoveTarget(difficulty);
  if (moves <= target.gold) return 3;
  if (moves <= target.par) return 2;
  return 1;
}
