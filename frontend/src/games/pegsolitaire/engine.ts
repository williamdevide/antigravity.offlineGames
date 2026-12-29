import type { Difficulty } from '../../types/game';

/** Cell values: -1 = out of board, 0 = empty hole, 1 = peg. */
export type PegCell = -1 | 0 | 1;

export interface PegCoord {
  row: number;
  col: number;
}

export interface PegMove {
  from: PegCoord;
  over: PegCoord;
  to: PegCoord;
}

export interface PegBoardVariant {
  id: Difficulty;
  name: string;
  subtitle: string;
  rows: number;
  cols: number;
  initialGrid: PegCell[][];
  startEmpty: PegCoord;
  bonusGoal: PegCoord;
  totalHoles: number;
}

export interface PegGameStatus {
  pegsLeft: number;
  validMovesCount: number;
  won: boolean;
  wonInCenter: boolean;
  lost: boolean;
}

function buildGrid(
  rows: number,
  cols: number,
  isValid: (r: number, c: number) => boolean,
  startEmpty: PegCoord,
): { grid: PegCell[][]; totalHoles: number } {
  let totalHoles = 0;
  const grid: PegCell[][] = Array.from({ length: rows }, (_, r) =>
    Array.from({ length: cols }, (_, c) => {
      if (!isValid(r, c)) return -1;
      totalHoles += 1;
      return r === startEmpty.row && c === startEmpty.col ? 0 : 1;
    }),
  );
  return { grid, totalHoles };
}

export function getPegVariant(difficulty: Difficulty): PegBoardVariant {
  switch (difficulty) {
    case 'easy': {
      // Cruz Compacta (17 holes, mathematically verified solvable from (1,2) in 15 moves)
      const mask = [
        [0, 1, 1, 1, 0],
        [0, 1, 1, 1, 0],
        [1, 1, 1, 1, 1],
        [0, 1, 1, 1, 0],
        [0, 1, 1, 1, 0],
      ];
      const startEmpty = { row: 1, col: 2 };
      const { grid, totalHoles } = buildGrid(5, 5, (r, c) => mask[r][c] === 1, startEmpty);
      return {
        id: 'easy',
        name: 'Cruz Compacta',
        subtitle: '17 casas • Ideal para dominar os saltos',
        rows: 5,
        cols: 5,
        initialGrid: grid,
        startEmpty,
        bonusGoal: { row: 3, col: 2 },
        totalHoles,
      };
    }
    case 'normal': {
      // Classic English Cross (33 holes, solvable to center (3,3))
      const startEmpty = { row: 3, col: 3 };
      const { grid, totalHoles } = buildGrid(
        7,
        7,
        (r, c) => !((r < 2 || r > 4) && (c < 2 || c > 4)),
        startEmpty,
      );
      return {
        id: 'normal',
        name: 'Cruz Inglesa',
        subtitle: '33 casas • Tabuleiro clássico tradicional',
        rows: 7,
        cols: 7,
        initialGrid: grid,
        startEmpty,
        bonusGoal: { row: 3, col: 3 },
        totalHoles,
      };
    }
    case 'hard': {
      // Diamond 41 holes (9x9 |r-4|+|c-4|<=4).
      // Center-empty is mathematically unsolvable with orthogonal jumps; (2,4) is Klein-valid & classic!
      const startEmpty = { row: 2, col: 4 };
      const { grid, totalHoles } = buildGrid(
        9,
        9,
        (r, c) => Math.abs(r - 4) + Math.abs(c - 4) <= 4,
        startEmpty,
      );
      return {
        id: 'hard',
        name: 'Diamante',
        subtitle: '41 casas • Desafio em losango',
        rows: 9,
        cols: 9,
        initialGrid: grid,
        startEmpty,
        bonusGoal: { row: 3, col: 4 },
        totalHoles,
      };
    }
    case 'extraHard': {
      // European 37 holes (7x7 |r-3|+|c-3|<=4).
      // Center-empty is famously unsolvable by Klein invariant; (2,3) is classically solvable!
      const startEmpty = { row: 2, col: 3 };
      const { grid, totalHoles } = buildGrid(
        7,
        7,
        (r, c) => Math.abs(r - 3) + Math.abs(c - 3) <= 4,
        startEmpty,
      );
      return {
        id: 'extraHard',
        name: 'Europeu',
        subtitle: '37 casas • Clássico francês avançado',
        rows: 7,
        cols: 7,
        initialGrid: grid,
        startEmpty,
        bonusGoal: { row: 4, col: 3 },
        totalHoles,
      };
    }
  }
}

export function clonePegGrid(grid: ReadonlyArray<ReadonlyArray<PegCell>>): PegCell[][] {
  return grid.map((row) => [...row]);
}

export function createInitialPegGrid(difficulty: Difficulty): PegCell[][] {
  return clonePegGrid(getPegVariant(difficulty).initialGrid);
}

const ORTHO_DIRS: ReadonlyArray<[number, number]> = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
];

export function getValidPegMovesFrom(
  grid: ReadonlyArray<ReadonlyArray<PegCell>>,
  row: number,
  col: number,
): PegMove[] {
  const rows = grid.length;
  const cols = grid[0]?.length ?? 0;
  if (row < 0 || row >= rows || col < 0 || col >= cols) return [];
  if (grid[row][col] !== 1) return [];

  const moves: PegMove[] = [];
  for (const [dr, dc] of ORTHO_DIRS) {
    const overRow = row + dr;
    const overCol = col + dc;
    const toRow = row + dr * 2;
    const toCol = col + dc * 2;
    if (toRow < 0 || toRow >= rows || toCol < 0 || toCol >= cols) continue;
    if (grid[overRow][overCol] === 1 && grid[toRow][toCol] === 0) {
      moves.push({
        from: { row, col },
        over: { row: overRow, col: overCol },
        to: { row: toRow, col: toCol },
      });
    }
  }
  return moves;
}

export function getAllValidPegMoves(grid: ReadonlyArray<ReadonlyArray<PegCell>>): PegMove[] {
  const moves: PegMove[] = [];
  for (let r = 0; r < grid.length; r += 1) {
    for (let c = 0; c < grid[r].length; c += 1) {
      if (grid[r][c] === 1) {
        moves.push(...getValidPegMovesFrom(grid, r, c));
      }
    }
  }
  return moves;
}

export function applyPegMove(
  grid: ReadonlyArray<ReadonlyArray<PegCell>>,
  move: PegMove,
): PegCell[][] | null {
  const rows = grid.length;
  const cols = grid[0]?.length ?? 0;
  const inBounds = (p: PegCoord) => p.row >= 0 && p.row < rows && p.col >= 0 && p.col < cols;
  if (!inBounds(move.from) || !inBounds(move.over) || !inBounds(move.to)) return null;

  const dr = move.to.row - move.from.row;
  const dc = move.to.col - move.from.col;
  const isOrthoJump =
    (Math.abs(dr) === 2 && dc === 0) || (Math.abs(dc) === 2 && dr === 0);
  if (!isOrthoJump) return null;
  if (
    move.over.row !== move.from.row + dr / 2 ||
    move.over.col !== move.from.col + dc / 2
  ) {
    return null;
  }

  if (
    grid[move.from.row][move.from.col] !== 1 ||
    grid[move.over.row][move.over.col] !== 1 ||
    grid[move.to.row][move.to.col] !== 0
  ) {
    return null;
  }

  const next = clonePegGrid(grid);
  next[move.from.row][move.from.col] = 0;
  next[move.over.row][move.over.col] = 0;
  next[move.to.row][move.to.col] = 1;
  return next;
}

export function countPegs(grid: ReadonlyArray<ReadonlyArray<PegCell>>): number {
  let count = 0;
  for (const row of grid) {
    for (const cell of row) {
      if (cell === 1) count += 1;
    }
  }
  return count;
}

export function evaluatePegStatus(
  grid: ReadonlyArray<ReadonlyArray<PegCell>>,
  variant: PegBoardVariant,
): PegGameStatus {
  const pegsLeft = countPegs(grid);
  const validMovesCount = getAllValidPegMoves(grid).length;
  const won = pegsLeft === 1;
  const centerRow = Math.floor(variant.rows / 2);
  const centerCol = Math.floor(variant.cols / 2);
  const wonInCenter = won && (grid[centerRow]?.[centerCol] === 1 || grid[variant.bonusGoal.row]?.[variant.bonusGoal.col] === 1);
  const lost = !won && validMovesCount === 0;
  return { pegsLeft, validMovesCount, won, wonInCenter, lost };
}
