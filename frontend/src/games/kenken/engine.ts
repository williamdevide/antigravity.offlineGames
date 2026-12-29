import type { Difficulty } from '../../types/game';

export type KenKenOp = '' | '+' | '−' | '×' | '÷';

export interface KenKenCellCoord {
  row: number;
  col: number;
}

export interface KenKenCage {
  id: number;
  op: KenKenOp;
  target: number;
  cells: KenKenCellCoord[];
  /** Top-leftmost cell where the cage label is drawn. */
  anchor: KenKenCellCoord;
}

export interface KenKenPuzzle {
  id: string;
  difficulty: Difficulty;
  level: number;
  size: number;
  cages: KenKenCage[];
  /** Map from `${row},${col}` to cage id for fast lookup. */
  cageByCell: number[][];
  solution: number[][];
}

export interface KenKenConflicts {
  duplicateCells: Set<string>;
  badCageCells: Set<string>;
  badCageIds: Set<number>;
  solvedCageIds: Set<number>;
}

interface KenKenConfig {
  size: number;
  minCageSize: number;
  maxCageSize: number;
  allowSingle: boolean;
  allowedOps: Exclude<KenKenOp, ''>[];
}

export function getKenKenConfig(difficulty: Difficulty): KenKenConfig {
  switch (difficulty) {
    case 'easy':
      return { size: 4, minCageSize: 1, maxCageSize: 2, allowSingle: true, allowedOps: ['+', '−'] };
    case 'normal':
      return { size: 5, minCageSize: 1, maxCageSize: 3, allowSingle: true, allowedOps: ['+', '−', '×', '÷'] };
    case 'hard':
      return { size: 6, minCageSize: 2, maxCageSize: 3, allowSingle: false, allowedOps: ['+', '−', '×', '÷'] };
    case 'extraHard':
      return { size: 6, minCageSize: 2, maxCageSize: 4, allowSingle: false, allowedOps: ['+', '−', '×', '÷'] };
  }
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

function cellKey(r: number, c: number): string {
  return `${r},${c}`;
}

export function getKenKenCellKey(r: number, c: number): string {
  return cellKey(r, c);
}

function generateLatinSquare(size: number, rng: () => number): number[][] {
  const symbols = shuffleWithRng(
    Array.from({ length: size }, (_, i) => i + 1),
    rng,
  );
  const rowOrder = shuffleWithRng(
    Array.from({ length: size }, (_, i) => i),
    rng,
  );
  const colOrder = shuffleWithRng(
    Array.from({ length: size }, (_, i) => i),
    rng,
  );

  return rowOrder.map((r) => colOrder.map((c) => symbols[(r + c) % size]));
}

function chooseAnchor(cells: KenKenCellCoord[]): KenKenCellCoord {
  let best = cells[0];
  for (let i = 1; i < cells.length; i += 1) {
    const curr = cells[i];
    if (curr.row < best.row || (curr.row === best.row && curr.col < best.col)) {
      best = curr;
    }
  }
  return best;
}

function pickOpAndTarget(
  vals: number[],
  cfg: KenKenConfig,
  rng: () => number,
): { op: KenKenOp; target: number } {
  if (vals.length === 1) {
    return { op: '', target: vals[0] };
  }

  if (vals.length === 2) {
    const [a, b] = vals;
    const hi = Math.max(a, b);
    const lo = Math.min(a, b);
    const candidates: Array<{ op: KenKenOp; target: number }> = [];

    if (cfg.allowedOps.includes('+')) candidates.push({ op: '+', target: a + b });
    if (cfg.allowedOps.includes('−')) candidates.push({ op: '−', target: hi - lo });
    if (cfg.allowedOps.includes('×')) candidates.push({ op: '×', target: a * b });
    if (cfg.allowedOps.includes('÷') && lo > 0 && hi % lo === 0) {
      candidates.push({ op: '÷', target: hi / lo });
    }

    // Prefer subtraction/division slightly when available for richer puzzles
    const preferred = candidates.filter((c) => c.op === '÷' || c.op === '−');
    if (preferred.length > 0 && rng() < 0.65) {
      return preferred[Math.floor(rng() * preferred.length)];
    }
    return candidates[Math.floor(rng() * candidates.length)] ?? { op: '+', target: a + b };
  }

  const sum = vals.reduce((acc, v) => acc + v, 0);
  const prod = vals.reduce((acc, v) => acc * v, 1);
  if (cfg.allowedOps.includes('×') && prod <= 240 && rng() < 0.5) {
    return { op: '×', target: prod };
  }
  return { op: '+', target: sum };
}

export function generateKenKenPuzzle(difficulty: Difficulty, level: number): KenKenPuzzle {
  const safeLevel = Math.max(1, Math.floor(level));
  const cfg = getKenKenConfig(difficulty);
  const diffOffset =
    difficulty === 'easy' ? 11 : difficulty === 'normal' ? 23 : difficulty === 'hard' ? 37 : 53;
  const seed = diffOffset * 10007 + safeLevel * 65537;
  const rng = mulberry32(seed);

  const size = cfg.size;
  const solution = generateLatinSquare(size, rng);
  const cageByCell: number[][] = Array.from({ length: size }, () => Array(size).fill(-1));
  const cages: KenKenCage[] = [];

  const allCoords: KenKenCellCoord[] = [];
  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      allCoords.push({ row: r, col: c });
    }
  }
  const order = shuffleWithRng(allCoords, rng);
  const dirs = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ];

  for (const start of order) {
    if (cageByCell[start.row][start.col] !== -1) continue;

    const cageId = cages.length;
    const desiredSize =
      cfg.minCageSize + Math.floor(rng() * (cfg.maxCageSize - cfg.minCageSize + 1));
    const cells: KenKenCellCoord[] = [start];
    cageByCell[start.row][start.col] = cageId;

    while (cells.length < desiredSize) {
      const frontier: KenKenCellCoord[] = [];
      for (const cell of cells) {
        for (const [dr, dc] of dirs) {
          const nr = cell.row + dr;
          const nc = cell.col + dc;
          if (nr < 0 || nr >= size || nc < 0 || nc >= size) continue;
          if (cageByCell[nr][nc] !== -1) continue;
          if (!frontier.some((f) => f.row === nr && f.col === nc)) {
            frontier.push({ row: nr, col: nc });
          }
        }
      }
      if (frontier.length === 0) break;
      const pick = frontier[Math.floor(rng() * frontier.length)];
      cageByCell[pick.row][pick.col] = cageId;
      cells.push(pick);
    }

    // Avoid isolated 1-cell cages when disallowed by merging into an adjacent cage
    if (cells.length === 1 && !cfg.allowSingle) {
      const adjCageIds: number[] = [];
      for (const [dr, dc] of dirs) {
        const nr = start.row + dr;
        const nc = start.col + dc;
        if (nr < 0 || nr >= size || nc < 0 || nc >= size) continue;
        const cid = cageByCell[nr][nc];
        if (cid >= 0 && cid !== cageId && cages[cid] && cages[cid].cells.length < cfg.maxCageSize + 1) {
          adjCageIds.push(cid);
        }
      }
      if (adjCageIds.length > 0) {
        const targetId = adjCageIds[Math.floor(rng() * adjCageIds.length)];
        cageByCell[start.row][start.col] = targetId;
        cages[targetId].cells.push(start);
        cages[targetId].anchor = chooseAnchor(cages[targetId].cells);
        const mergedVals = cages[targetId].cells.map((c) => solution[c.row][c.col]);
        const updated = pickOpAndTarget(mergedVals, cfg, rng);
        cages[targetId].op = updated.op;
        cages[targetId].target = updated.target;
        continue;
      }
    }

    const vals = cells.map((c) => solution[c.row][c.col]);
    const { op, target } = pickOpAndTarget(vals, cfg, rng);
    cages.push({
      id: cageId,
      op,
      target,
      cells,
      anchor: chooseAnchor(cells),
    });
  }

  return {
    id: `kenken-${difficulty}-${safeLevel}`,
    difficulty,
    level: safeLevel,
    size,
    cages,
    cageByCell,
    solution,
  };
}

export function createEmptyKenKenBoard(size: number): number[][] {
  return Array.from({ length: size }, () => Array(size).fill(0));
}

export function isCageSatisfied(cage: KenKenCage, values: number[]): boolean {
  if (values.length !== cage.cells.length) return false;
  if (values.some((v) => v <= 0)) return false;

  switch (cage.op) {
    case '':
      return values.length === 1 && values[0] === cage.target;
    case '+':
      return values.reduce((a, b) => a + b, 0) === cage.target;
    case '×':
      return values.reduce((a, b) => a * b, 1) === cage.target;
    case '−':
      return values.length === 2 && Math.abs(values[0] - values[1]) === cage.target;
    case '÷': {
      if (values.length !== 2) return false;
      const hi = Math.max(values[0], values[1]);
      const lo = Math.min(values[0], values[1]);
      return lo > 0 && hi % lo === 0 && hi / lo === cage.target;
    }
  }
}

export function getKenKenConflicts(board: number[][], puzzle: KenKenPuzzle): KenKenConflicts {
  const n = puzzle.size;
  const duplicateCells = new Set<string>();
  const badCageCells = new Set<string>();
  const badCageIds = new Set<number>();
  const solvedCageIds = new Set<number>();

  // Row duplicates
  for (let r = 0; r < n; r += 1) {
    const map = new Map<number, string[]>();
    for (let c = 0; c < n; c += 1) {
      const val = board[r][c];
      if (val < 1 || val > n) continue;
      const list = map.get(val) ?? [];
      list.push(cellKey(r, c));
      map.set(val, list);
    }
    for (const keys of map.values()) {
      if (keys.length > 1) keys.forEach((k) => duplicateCells.add(k));
    }
  }

  // Column duplicates
  for (let c = 0; c < n; c += 1) {
    const map = new Map<number, string[]>();
    for (let r = 0; r < n; r += 1) {
      const val = board[r][c];
      if (val < 1 || val > n) continue;
      const list = map.get(val) ?? [];
      list.push(cellKey(r, c));
      map.set(val, list);
    }
    for (const keys of map.values()) {
      if (keys.length > 1) keys.forEach((k) => duplicateCells.add(k));
    }
  }

  // Cage checks
  for (const cage of puzzle.cages) {
    const vals = cage.cells.map((cell) => board[cell.row][cell.col]);
    if (vals.some((v) => v < 1 || v > n)) continue;
    if (isCageSatisfied(cage, vals)) {
      solvedCageIds.add(cage.id);
    } else {
      badCageIds.add(cage.id);
      for (const cell of cage.cells) {
        badCageCells.add(cellKey(cell.row, cell.col));
      }
    }
  }

  return { duplicateCells, badCageCells, badCageIds, solvedCageIds };
}

export function isKenKenSolved(board: number[][], puzzle: KenKenPuzzle): boolean {
  const n = puzzle.size;
  for (let r = 0; r < n; r += 1) {
    for (let c = 0; c < n; c += 1) {
      if (board[r][c] < 1 || board[r][c] > n) return false;
    }
  }
  const { duplicateCells, badCageIds } = getKenKenConflicts(board, puzzle);
  return duplicateCells.size === 0 && badCageIds.size === 0;
}

export function getKenKenHint(
  board: number[][],
  puzzle: KenKenPuzzle,
): { row: number; col: number; value: number } | null {
  for (let r = 0; r < puzzle.size; r += 1) {
    for (let c = 0; c < puzzle.size; c += 1) {
      if (board[r][c] !== puzzle.solution[r][c]) {
        return { row: r, col: c, value: puzzle.solution[r][c] };
      }
    }
  }
  return null;
}

export function formatCageClue(cage: KenKenCage): string {
  return `${cage.target}${cage.op}`;
}
