import type { Difficulty } from '../../types/game';
import { createSeededRng, hashStringToSeed, inBounds, type GridPos } from '../shared/gridEngine.ts';

export const BLOCKBLAST_SIZE = 10;

export type BlockColorId = 'cyan' | 'rose' | 'amber' | 'emerald' | 'violet' | 'sky' | 'orange';

export type BlockBoard = (BlockColorId | null)[][];

export interface BlockPiece {
  id: string;
  shapeId: string;
  cells: readonly GridPos[];
  width: number;
  height: number;
  color: BlockColorId;
}

export interface PlaceBlockResult {
  board: BlockBoard;
  clearedRows: number[];
  clearedCols: number[];
  linesCleared: number;
  scoreGained: number;
  comboStreak: number;
  multiplier: number;
  allClear: boolean;
}

interface ShapeTemplate {
  id: string;
  cells: readonly [number, number][];
  weight: number;
  hardOnly?: boolean;
}

const SHAPE_TEMPLATES: readonly ShapeTemplate[] = [
  { id: 'dot', cells: [[0, 0]], weight: 4 },
  { id: 'h2', cells: [[0, 0], [0, 1]], weight: 6 },
  { id: 'v2', cells: [[0, 0], [1, 0]], weight: 6 },
  { id: 'h3', cells: [[0, 0], [0, 1], [0, 2]], weight: 7 },
  { id: 'v3', cells: [[0, 0], [1, 0], [2, 0]], weight: 7 },
  { id: 'h4', cells: [[0, 0], [0, 1], [0, 2], [0, 3]], weight: 5 },
  { id: 'v4', cells: [[0, 0], [1, 0], [2, 0], [3, 0]], weight: 5 },
  { id: 'h5', cells: [[0, 0], [0, 1], [0, 2], [0, 3], [0, 4]], weight: 3 },
  { id: 'v5', cells: [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0]], weight: 3 },
  { id: 'sq2', cells: [[0, 0], [0, 1], [1, 0], [1, 1]], weight: 8 },
  { id: 'sq3', cells: [[0, 0], [0, 1], [0, 2], [1, 0], [1, 1], [1, 2], [2, 0], [2, 1], [2, 2]], weight: 3 },
  { id: 'r23', cells: [[0, 0], [0, 1], [0, 2], [1, 0], [1, 1], [1, 2]], weight: 4 },
  { id: 'r32', cells: [[0, 0], [0, 1], [1, 0], [1, 1], [2, 0], [2, 1]], weight: 4 },
  { id: 'l3a', cells: [[0, 0], [1, 0], [1, 1]], weight: 6 },
  { id: 'l3b', cells: [[0, 0], [0, 1], [1, 0]], weight: 6 },
  { id: 'l3c', cells: [[0, 0], [0, 1], [1, 1]], weight: 6 },
  { id: 'l3d', cells: [[0, 1], [1, 0], [1, 1]], weight: 6 },
  { id: 'l4a', cells: [[0, 0], [1, 0], [2, 0], [2, 1]], weight: 4 },
  { id: 'l4b', cells: [[0, 1], [1, 1], [2, 0], [2, 1]], weight: 4 },
  { id: 'l4c', cells: [[0, 0], [0, 1], [0, 2], [1, 0]], weight: 4 },
  { id: 'l4d', cells: [[0, 0], [0, 1], [0, 2], [1, 2]], weight: 4 },
  { id: 't4a', cells: [[0, 0], [0, 1], [0, 2], [1, 1]], weight: 4 },
  { id: 't4b', cells: [[0, 1], [1, 0], [1, 1], [1, 2]], weight: 4 },
  { id: 's4a', cells: [[0, 1], [0, 2], [1, 0], [1, 1]], weight: 3, hardOnly: true },
  { id: 'z4a', cells: [[0, 0], [0, 1], [1, 1], [1, 2]], weight: 3, hardOnly: true },
  { id: 'l5a', cells: [[0, 0], [1, 0], [2, 0], [2, 1], [2, 2]], weight: 2, hardOnly: true },
];

const BLOCK_COLORS: readonly BlockColorId[] = [
  'cyan',
  'rose',
  'amber',
  'emerald',
  'violet',
  'sky',
  'orange',
];

const TARGET_BASE: Record<Difficulty, { base: number; step: number }> = {
  easy: { base: 600, step: 120 },
  normal: { base: 1000, step: 180 },
  hard: { base: 1500, step: 250 },
  extraHard: { base: 2200, step: 350 },
};

export function getBlockBlastTarget(difficulty: Difficulty, level: number): number {
  const cfg = TARGET_BASE[difficulty];
  return cfg.base + Math.max(0, level - 1) * cfg.step;
}

export function createEmptyBlockBoard(): BlockBoard {
  return Array.from({ length: BLOCKBLAST_SIZE }, () =>
    Array<BlockColorId | null>(BLOCKBLAST_SIZE).fill(null),
  );
}

export function cloneBlockBoard(board: BlockBoard): BlockBoard {
  return board.map((row) => [...row]);
}

function buildPieceFromTemplate(
  tpl: ShapeTemplate,
  color: BlockColorId,
  uid: string,
): BlockPiece {
  let maxR = 0;
  let maxC = 0;
  const cells: GridPos[] = tpl.cells.map(([row, col]) => {
    if (row > maxR) maxR = row;
    if (col > maxC) maxC = col;
    return { row, col };
  });
  return {
    id: uid,
    shapeId: tpl.id,
    cells,
    height: maxR + 1,
    width: maxC + 1,
    color,
  };
}

export function canPlacePiece(
  board: BlockBoard,
  piece: BlockPiece,
  anchorRow: number,
  anchorCol: number,
): boolean {
  for (const offset of piece.cells) {
    const r = anchorRow + offset.row;
    const c = anchorCol + offset.col;
    if (!inBounds(r, c, BLOCKBLAST_SIZE, BLOCKBLAST_SIZE)) return false;
    if (board[r][c] !== null) return false;
  }
  return true;
}

export function canPieceFitAnywhere(board: BlockBoard, piece: BlockPiece): boolean {
  for (let r = 0; r <= BLOCKBLAST_SIZE - piece.height; r += 1) {
    for (let c = 0; c <= BLOCKBLAST_SIZE - piece.width; c += 1) {
      if (canPlacePiece(board, piece, r, c)) return true;
    }
  }
  return false;
}

export function canAnyTrayPieceFit(
  board: BlockBoard,
  tray: readonly (BlockPiece | null)[],
): boolean {
  for (const piece of tray) {
    if (piece && canPieceFitAnywhere(board, piece)) return true;
  }
  return false;
}

export function placeBlockPiece(
  board: BlockBoard,
  piece: BlockPiece,
  anchorRow: number,
  anchorCol: number,
  comboStreak = 0,
): PlaceBlockResult | null {
  if (!canPlacePiece(board, piece, anchorRow, anchorCol)) return null;

  const next = cloneBlockBoard(board);
  for (const offset of piece.cells) {
    next[anchorRow + offset.row][anchorCol + offset.col] = piece.color;
  }

  const clearedRows: number[] = [];
  const clearedCols: number[] = [];

  for (let r = 0; r < BLOCKBLAST_SIZE; r += 1) {
    let full = true;
    for (let c = 0; c < BLOCKBLAST_SIZE; c += 1) {
      if (next[r][c] === null) {
        full = false;
        break;
      }
    }
    if (full) clearedRows.push(r);
  }

  for (let c = 0; c < BLOCKBLAST_SIZE; c += 1) {
    let full = true;
    for (let r = 0; r < BLOCKBLAST_SIZE; r += 1) {
      if (next[r][c] === null) {
        full = false;
        break;
      }
    }
    if (full) clearedCols.push(c);
  }

  for (const r of clearedRows) {
    for (let c = 0; c < BLOCKBLAST_SIZE; c += 1) {
      next[r][c] = null;
    }
  }
  for (const c of clearedCols) {
    for (let r = 0; r < BLOCKBLAST_SIZE; r += 1) {
      next[r][c] = null;
    }
  }

  const linesCleared = clearedRows.length + clearedCols.length;
  const nextStreak = linesCleared > 0 ? comboStreak + 1 : 0;

  let allClear = false;
  if (linesCleared > 0) {
    allClear = true;
    for (let r = 0; r < BLOCKBLAST_SIZE && allClear; r += 1) {
      for (let c = 0; c < BLOCKBLAST_SIZE; c += 1) {
        if (next[r][c] !== null) {
          allClear = false;
          break;
        }
      }
    }
  }

  const placeScore = piece.cells.length * 10;
  const clearScore =
    linesCleared > 0
      ? linesCleared * 100 * linesCleared * Math.min(3, nextStreak) + (allClear ? 300 : 0)
      : 0;

  return {
    board: next,
    clearedRows,
    clearedCols,
    linesCleared,
    scoreGained: placeScore + clearScore,
    comboStreak: nextStreak,
    multiplier: linesCleared > 0 ? Math.max(linesCleared, nextStreak) : 1,
    allClear,
  };
}

function pickWeightedTemplate(
  pool: readonly ShapeTemplate[],
  rng: () => number,
): ShapeTemplate {
  let total = 0;
  for (const tpl of pool) total += tpl.weight;
  let roll = rng() * total;
  for (const tpl of pool) {
    roll -= tpl.weight;
    if (roll <= 0) return tpl;
  }
  return pool[pool.length - 1];
}

export function generateBlockTray(
  board: BlockBoard,
  difficulty: Difficulty,
  roundIndex: number,
  level: number,
  seedSalt = 0,
): BlockPiece[] {
  const seed = hashStringToSeed(`blockblast:${difficulty}:${level}:${roundIndex}:${seedSalt}`);
  const rng = createSeededRng(seed);
  const allowHard = difficulty === 'hard' || difficulty === 'extraHard';
  const pool = SHAPE_TEMPLATES.filter((t) => allowHard || !t.hardOnly);

  const tray: BlockPiece[] = [];
  for (let i = 0; i < 3; i += 1) {
    const tpl = pickWeightedTemplate(pool, rng);
    const color = BLOCK_COLORS[Math.floor(rng() * BLOCK_COLORS.length) % BLOCK_COLORS.length];
    tray.push(buildPieceFromTemplate(tpl, color, `r${roundIndex}-p${i}-${tpl.id}`));
  }

  // Garante que ao menos 1 peça da bandeja caiba na grade sempre que houver encaixe possível
  if (!canAnyTrayPieceFit(board, tray)) {
    const fittingTemplates = pool.filter((tpl) =>
      canPieceFitAnywhere(board, buildPieceFromTemplate(tpl, 'cyan', 'probe')),
    );
    if (fittingTemplates.length > 0) {
      const picked =
        fittingTemplates[Math.floor(rng() * fittingTemplates.length) % fittingTemplates.length];
      const color = BLOCK_COLORS[Math.floor(rng() * BLOCK_COLORS.length) % BLOCK_COLORS.length];
      tray[0] = buildPieceFromTemplate(picked, color, `r${roundIndex}-p0-${picked.id}`);
    }
  }

  return tray;
}

export function createTestPiece(
  shapeId: string,
  color: BlockColorId = 'cyan',
): BlockPiece {
  const tpl = SHAPE_TEMPLATES.find((t) => t.id === shapeId) ?? SHAPE_TEMPLATES[0];
  return buildPieceFromTemplate(tpl, color, `test-${tpl.id}`);
}
