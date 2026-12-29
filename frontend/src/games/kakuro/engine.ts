import type { Difficulty } from '../../types/game';

export type KakuroCellKind = 'solid' | 'clue' | 'white';

export interface KakuroRun {
  id: string;
  direction: 'across' | 'down';
  clueRow: number;
  clueCol: number;
  target: number;
  cells: Array<{ row: number; col: number }>;
}

export interface KakuroCell {
  row: number;
  col: number;
  kind: KakuroCellKind;
  across?: number;
  down?: number;
  acrossRunId?: string;
  downRunId?: string;
}

export interface KakuroPuzzle {
  id: string;
  difficulty: Difficulty;
  level: number;
  size: number;
  grid: KakuroCell[][];
  runs: KakuroRun[];
  /** Solved digit (1..9) for white cells, 0 otherwise. */
  solution: number[][];
  whiteCount: number;
}

export interface KakuroConflictResult {
  /** Keys `${row},${col}` that have duplicate digits in a run or belong to a wrong full run. */
  duplicateCells: Set<string>;
  /** Keys `${row},${col}` that belong to a completed run with wrong sum. */
  badSumCells: Set<string>;
  /** Run ids whose sum is complete and wrong. */
  badSumRuns: Set<string>;
  /** Run ids whose sum is complete and exact without duplicates. */
  completedRuns: Set<string>;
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

function shuffleWithRng<T>(items: T[], rng: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Verified Kakuro masks: `#` = solid/clue, `.` = white.
 * Row 0 and Col 0 are always `#`; every horizontal and vertical run has length 2..7.
 */
const KAKURO_MASKS: Record<Difficulty, string[][]> = {
  easy: [
    [
      '#####',
      '#....',
      '#....',
      '#....',
      '#....',
    ],
    [
      '#####',
      '#..##',
      '#...#',
      '##...',
      '###..',
    ],
    [
      '#####',
      '#...#',
      '#....',
      '#....',
      '##...',
    ],
  ],
  normal: [
    [
      '######',
      '#..#..',
      '#.....',
      '##...#',
      '#.....',
      '#..#..',
    ],
    [
      '######',
      '#...##',
      '#....#',
      '#.....',
      '##....',
      '###...',
    ],
  ],
  hard: [
    [
      '#######',
      '#...#..',
      '#......',
      '##...##',
      '#.....#',
      '#......',
      '#..#...',
    ],
    [
      '#######',
      '#..#..#',
      '#......',
      '#......',
      '##...##',
      '#......',
      '#..#...',
    ],
  ],
  extraHard: [
    [
      '########',
      '#..#...#',
      '#.......',
      '#....#..',
      '##.....#',
      '#..#....',
      '#.......',
      '##...#..',
    ],
    [
      '########',
      '#...##..',
      '#....#..',
      '#......#',
      '##......',
      '#.......',
      '#..#....',
      '#..#....',
    ],
  ],
};

function cellKey(r: number, c: number): string {
  return `${r},${c}`;
}

export function getKakuroSize(difficulty: Difficulty): number {
  switch (difficulty) {
    case 'easy':
      return 5;
    case 'normal':
      return 6;
    case 'hard':
      return 7;
    case 'extraHard':
      return 8;
  }
}

/** Applies a symmetry transformation to the playable interior (1..n-1). */
function transformMask(mask: string[], transformId: number): boolean[][] {
  const n = mask.length;
  const interiorSize = n - 1;
  const result: boolean[][] = Array.from({ length: n }, () => Array(n).fill(false));

  const src = (r: number, c: number): boolean => mask[r + 1][c + 1] === '.';

  for (let r = 0; r < interiorSize; r += 1) {
    for (let c = 0; c < interiorSize; c += 1) {
      let sr = r;
      let sc = c;
      switch (transformId % 8) {
        case 0:
          sr = r;
          sc = c;
          break;
        case 1:
          sr = r;
          sc = interiorSize - 1 - c;
          break;
        case 2:
          sr = interiorSize - 1 - r;
          sc = c;
          break;
        case 3:
          sr = interiorSize - 1 - r;
          sc = interiorSize - 1 - c;
          break;
        case 4:
          sr = c;
          sc = r;
          break;
        case 5:
          sr = c;
          sc = interiorSize - 1 - r;
          break;
        case 6:
          sr = interiorSize - 1 - c;
          sc = r;
          break;
        case 7:
          sr = interiorSize - 1 - c;
          sc = interiorSize - 1 - r;
          break;
      }
      result[r + 1][c + 1] = src(sr, sc);
    }
  }

  return result;
}

interface RunSlot {
  id: string;
  direction: 'across' | 'down';
  clueRow: number;
  clueCol: number;
  cells: Array<{ row: number; col: number }>;
}

function extractRunSlots(isWhite: boolean[][]): {
  slots: RunSlot[];
  acrossMap: (string | undefined)[][];
  downMap: (string | undefined)[][];
} {
  const n = isWhite.length;
  const slots: RunSlot[] = [];
  const acrossMap: (string | undefined)[][] = Array.from({ length: n }, () => Array(n).fill(undefined));
  const downMap: (string | undefined)[][] = Array.from({ length: n }, () => Array(n).fill(undefined));

  for (let r = 0; r < n; r += 1) {
    for (let c = 0; c < n; c += 1) {
      if (isWhite[r][c]) continue;

      if (c + 1 < n && isWhite[r][c + 1]) {
        const cells: Array<{ row: number; col: number }> = [];
        let cc = c + 1;
        while (cc < n && isWhite[r][cc]) {
          cells.push({ row: r, col: cc });
          cc += 1;
        }
        const id = `a-${r}-${c}`;
        slots.push({ id, direction: 'across', clueRow: r, clueCol: c, cells });
        for (const cell of cells) {
          acrossMap[cell.row][cell.col] = id;
        }
      }

      if (r + 1 < n && isWhite[r + 1][c]) {
        const cells: Array<{ row: number; col: number }> = [];
        let rr = r + 1;
        while (rr < n && isWhite[rr][c]) {
          cells.push({ row: rr, col: c });
          rr += 1;
        }
        const id = `d-${r}-${c}`;
        slots.push({ id, direction: 'down', clueRow: r, clueCol: c, cells });
        for (const cell of cells) {
          downMap[cell.row][cell.col] = id;
        }
      }
    }
  }

  return { slots, acrossMap, downMap };
}

function solveFillDigits(
  isWhite: boolean[][],
  slots: RunSlot[],
  acrossMap: (string | undefined)[][],
  downMap: (string | undefined)[][],
  rng: () => number,
): number[][] | null {
  const n = isWhite.length;
  const values: number[][] = Array.from({ length: n }, () => Array(n).fill(0));
  const whiteCells: Array<{ row: number; col: number }> = [];
  const usedBySlot = new Map<string, number>();

  for (const slot of slots) {
    usedBySlot.set(slot.id, 0);
  }

  for (let r = 0; r < n; r += 1) {
    for (let c = 0; c < n; c += 1) {
      if (isWhite[r][c]) whiteCells.push({ row: r, col: c });
    }
  }

  // Randomize base tie-breaking order across cells
  const cellOrder = shuffleWithRng(whiteCells, rng);
  let nodes = 0;
  const MAX_NODES = 12000;

  function pickCandidates(row: number, col: number): number[] {
    const aId = acrossMap[row][col];
    const dId = downMap[row][col];
    const used = (aId ? usedBySlot.get(aId) ?? 0 : 0) | (dId ? usedBySlot.get(dId) ?? 0 : 0);
    const out: number[] = [];
    for (let d = 1; d <= 9; d += 1) {
      if ((used & (1 << d)) === 0) out.push(d);
    }
    return out;
  }

  function dfs(filled: number): boolean {
    if (filled === cellOrder.length) return true;
    if (nodes++ > MAX_NODES) return false;

    // MRV: pick empty cell with fewest available digits
    let bestCell: { row: number; col: number } | null = null;
    let bestCands: number[] = [];
    for (const cell of cellOrder) {
      if (values[cell.row][cell.col] !== 0) continue;
      const cands = pickCandidates(cell.row, cell.col);
      if (cands.length === 0) return false;
      if (bestCell === null || cands.length < bestCands.length) {
        bestCell = cell;
        bestCands = cands;
        if (cands.length === 1) break;
      }
    }

    if (!bestCell) return true;
    const shuffled = shuffleWithRng(bestCands, rng);
    const aId = acrossMap[bestCell.row][bestCell.col];
    const dId = downMap[bestCell.row][bestCell.col];

    for (const d of shuffled) {
      const bit = 1 << d;
      values[bestCell.row][bestCell.col] = d;
      if (aId) usedBySlot.set(aId, (usedBySlot.get(aId) ?? 0) | bit);
      if (dId) usedBySlot.set(dId, (usedBySlot.get(dId) ?? 0) | bit);

      if (dfs(filled + 1)) return true;

      values[bestCell.row][bestCell.col] = 0;
      if (aId) usedBySlot.set(aId, (usedBySlot.get(aId) ?? 0) & ~bit);
      if (dId) usedBySlot.set(dId, (usedBySlot.get(dId) ?? 0) & ~bit);
    }

    return false;
  }

  return dfs(0) ? values : null;
}

function buildFallbackLatinSolution(isWhite: boolean[][]): number[][] {
  const n = isWhite.length;
  const values: number[][] = Array.from({ length: n }, () => Array(n).fill(0));
  for (let r = 0; r < n; r += 1) {
    for (let c = 0; c < n; c += 1) {
      if (isWhite[r][c]) {
        values[r][c] = ((r + c) % 9) + 1;
      }
    }
  }
  return values;
}

export function generateKakuroPuzzle(difficulty: Difficulty, level: number): KakuroPuzzle {
  const safeLevel = Math.max(1, Math.floor(level));
  const masks = KAKURO_MASKS[difficulty];
  const maskIdx = (safeLevel - 1) % masks.length;
  const transformId = (safeLevel - 1) + maskIdx * 3;
  const diffOffset =
    difficulty === 'easy' ? 101 : difficulty === 'normal' ? 202 : difficulty === 'hard' ? 303 : 404;
  const seed = diffOffset * 7919 + safeLevel * 104729;
  const rng = mulberry32(seed);

  const isWhite = transformMask(masks[maskIdx], transformId);
  const size = isWhite.length;
  const { slots, acrossMap, downMap } = extractRunSlots(isWhite);

  let solution = solveFillDigits(isWhite, slots, acrossMap, downMap, rng);
  if (!solution) {
    solution = buildFallbackLatinSolution(isWhite);
  }

  const runs: KakuroRun[] = slots.map((slot) => ({
    ...slot,
    target: slot.cells.reduce((acc, cell) => acc + solution![cell.row][cell.col], 0),
  }));

  const grid: KakuroCell[][] = Array.from({ length: size }, (_, r) =>
    Array.from({ length: size }, (_, c) => ({
      row: r,
      col: c,
      kind: isWhite[r][c] ? 'white' : 'solid',
      acrossRunId: acrossMap[r][c],
      downRunId: downMap[r][c],
    })),
  );

  for (const run of runs) {
    const clueCell = grid[run.clueRow][run.clueCol];
    clueCell.kind = 'clue';
    if (run.direction === 'across') {
      clueCell.across = run.target;
    } else {
      clueCell.down = run.target;
    }
  }

  let whiteCount = 0;
  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      if (isWhite[r][c]) whiteCount += 1;
    }
  }

  return {
    id: `kakuro-${difficulty}-${safeLevel}`,
    difficulty,
    level: safeLevel,
    size,
    grid,
    runs,
    solution,
    whiteCount,
  };
}

export function createEmptyKakuroBoard(size: number): number[][] {
  return Array.from({ length: size }, () => Array(size).fill(0));
}

export function getKakuroConflicts(board: number[][], puzzle: KakuroPuzzle): KakuroConflictResult {
  const duplicateCells = new Set<string>();
  const badSumCells = new Set<string>();
  const badSumRuns = new Set<string>();
  const completedRuns = new Set<string>();

  for (const run of puzzle.runs) {
    const byDigit = new Map<number, string[]>();
    let sum = 0;
    let allFilled = true;

    for (const cell of run.cells) {
      const val = board[cell.row]?.[cell.col] ?? 0;
      if (val < 1 || val > 9) {
        allFilled = false;
        continue;
      }
      sum += val;
      const key = cellKey(cell.row, cell.col);
      const list = byDigit.get(val);
      if (list) {
        list.push(key);
      } else {
        byDigit.set(val, [key]);
      }
    }

    let hasDup = false;
    for (const keys of byDigit.values()) {
      if (keys.length > 1) {
        hasDup = true;
        for (const k of keys) duplicateCells.add(k);
      }
    }

    if (allFilled) {
      if (sum !== run.target) {
        badSumRuns.add(run.id);
        for (const cell of run.cells) {
          badSumCells.add(cellKey(cell.row, cell.col));
        }
      } else if (!hasDup) {
        completedRuns.add(run.id);
      }
    }
  }

  return { duplicateCells, badSumCells, badSumRuns, completedRuns };
}

export function isKakuroSolved(board: number[][], puzzle: KakuroPuzzle): boolean {
  for (let r = 0; r < puzzle.size; r += 1) {
    for (let c = 0; c < puzzle.size; c += 1) {
      if (puzzle.grid[r][c].kind === 'white') {
        const val = board[r]?.[c] ?? 0;
        if (val < 1 || val > 9) return false;
      }
    }
  }
  const { duplicateCells, badSumRuns } = getKakuroConflicts(board, puzzle);
  return duplicateCells.size === 0 && badSumRuns.size === 0;
}

export function getKakuroHint(
  board: number[][],
  puzzle: KakuroPuzzle,
): { row: number; col: number; value: number } | null {
  for (let r = 0; r < puzzle.size; r += 1) {
    for (let c = 0; c < puzzle.size; c += 1) {
      if (puzzle.grid[r][c].kind !== 'white') continue;
      if (board[r][c] !== puzzle.solution[r][c]) {
        return { row: r, col: c, value: puzzle.solution[r][c] };
      }
    }
  }
  return null;
}

export function getKakuroCellKey(row: number, col: number): string {
  return cellKey(row, col);
}
