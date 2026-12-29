import type { Difficulty } from '../../types/game';

export interface AxialCoord {
  q: number;
  r: number;
}

export type HexColorId =
  | 'cyan'
  | 'rose'
  | 'amber'
  | 'emerald'
  | 'violet'
  | 'sky'
  | 'orange';

export type HexBoard = Record<string, HexColorId | null>;

export interface HexPiece {
  id: string;
  shapeId: string;
  color: HexColorId;
  cells: AxialCoord[];
}

export interface HexPlaceResult {
  board: HexBoard;
  placedCoords: AxialCoord[];
  clearedCoords: AxialCoord[];
  clearedLinesCount: number;
  clearedAxes: ('q' | 'r' | 's')[];
  scoreGained: number;
  comboStreak: number;
  multiplier: number;
  allClear: boolean;
}

export function hexKey(q: number, r: number): string {
  return `${q},${r}`;
}

export function parseHexKey(key: string): AxialCoord {
  const [q, r] = key.split(',').map(Number);
  return { q: q === 0 ? 0 : q, r: r === 0 ? 0 : r };
}

export function getCubeS(q: number, r: number): number {
  return -q - r;
}

export function isValidHexCell(q: number, r: number, radius: number): boolean {
  const s = -q - r;
  return Math.max(Math.abs(q), Math.abs(r), Math.abs(s)) <= radius;
}

export function getHexRadius(difficulty: Difficulty): number {
  switch (difficulty) {
    case 'easy':
      return 2; // 19 hexes
    case 'normal':
    case 'hard':
      return 3; // 37 hexes
    case 'extraHard':
      return 4; // 61 hexes
  }
}

export function getHexTargetScore(difficulty: Difficulty, level: number): number {
  const lvl = Math.max(1, level);
  switch (difficulty) {
    case 'easy':
      return 180 + (lvl - 1) * 45;
    case 'normal':
      return 480 + (lvl - 1) * 90;
    case 'hard':
      return 860 + (lvl - 1) * 140;
    case 'extraHard':
      return 1320 + (lvl - 1) * 190;
  }
}

export function createHexCells(radius: number): AxialCoord[] {
  const cells: AxialCoord[] = [];
  for (let r = -radius; r <= radius; r += 1) {
    const qMin = Math.max(-radius, -r - radius);
    const qMax = Math.min(radius, -r + radius);
    for (let q = qMin; q <= qMax; q += 1) {
      cells.push({ q, r });
    }
  }
  return cells;
}

export function createEmptyHexBoard(radius: number): HexBoard {
  const board: HexBoard = {};
  for (const { q, r } of createHexCells(radius)) {
    board[hexKey(q, r)] = null;
  }
  return board;
}

export interface HexLineDef {
  axis: 'q' | 'r' | 's';
  value: number;
  cells: AxialCoord[];
}

export function getAllHexLines(radius: number): HexLineDef[] {
  const cells = createHexCells(radius);
  const qMap = new Map<number, AxialCoord[]>();
  const rMap = new Map<number, AxialCoord[]>();
  const sMap = new Map<number, AxialCoord[]>();

  for (const c of cells) {
    const s = -c.q - c.r;
    if (!qMap.has(c.q)) qMap.set(c.q, []);
    qMap.get(c.q)!.push(c);
    if (!rMap.has(c.r)) rMap.set(c.r, []);
    rMap.get(c.r)!.push(c);
    if (!sMap.has(s)) sMap.set(s, []);
    sMap.get(s)!.push(c);
  }

  const lines: HexLineDef[] = [];
  for (const [val, list] of qMap.entries()) lines.push({ axis: 'q', value: val, cells: list });
  for (const [val, list] of rMap.entries()) lines.push({ axis: 'r', value: val, cells: list });
  for (const [val, list] of sMap.entries()) lines.push({ axis: 's', value: val, cells: list });
  return lines;
}

interface HexShapeDef {
  id: string;
  weight: number;
  minDiffRank: number;
  color: HexColorId;
  cells: AxialCoord[];
}

const HEX_SHAPES: readonly HexShapeDef[] = [
  // Single (1)
  { id: 'dot', weight: 10, minDiffRank: 0, color: 'amber', cells: [{ q: 0, r: 0 }] },

  // Dominoes (2) on all 3 axes
  { id: 'dom-q', weight: 9, minDiffRank: 0, color: 'cyan', cells: [{ q: 0, r: 0 }, { q: 1, r: 0 }] },
  { id: 'dom-r', weight: 9, minDiffRank: 0, color: 'sky', cells: [{ q: 0, r: 0 }, { q: 0, r: 1 }] },
  { id: 'dom-s', weight: 9, minDiffRank: 0, color: 'emerald', cells: [{ q: 0, r: 0 }, { q: 1, r: -1 }] },

  // Tri-lines (3) on all 3 axes
  { id: 'line3-q', weight: 8, minDiffRank: 0, color: 'rose', cells: [{ q: -1, r: 0 }, { q: 0, r: 0 }, { q: 1, r: 0 }] },
  { id: 'line3-r', weight: 8, minDiffRank: 0, color: 'violet', cells: [{ q: 0, r: -1 }, { q: 0, r: 0 }, { q: 0, r: 1 }] },
  { id: 'line3-s', weight: 8, minDiffRank: 0, color: 'orange', cells: [{ q: -1, r: 1 }, { q: 0, r: 0 }, { q: 1, r: -1 }] },

  // Triangles (3)
  { id: 'tri-up', weight: 7, minDiffRank: 0, color: 'emerald', cells: [{ q: 0, r: 0 }, { q: 1, r: 0 }, { q: 0, r: 1 }] },
  { id: 'tri-dn', weight: 7, minDiffRank: 0, color: 'cyan', cells: [{ q: 0, r: 0 }, { q: 1, r: -1 }, { q: 1, r: 0 }] },

  // Bent-3 (3)
  { id: 'bend-a', weight: 6, minDiffRank: 0, color: 'amber', cells: [{ q: -1, r: 0 }, { q: 0, r: 0 }, { q: 0, r: 1 }] },
  { id: 'bend-b', weight: 6, minDiffRank: 0, color: 'rose', cells: [{ q: 1, r: 0 }, { q: 0, r: 0 }, { q: 0, r: -1 }] },

  // Quads (4)
  { id: 'line4-q', weight: 5, minDiffRank: 1, color: 'orange', cells: [{ q: -1, r: 0 }, { q: 0, r: 0 }, { q: 1, r: 0 }, { q: 2, r: 0 }] },
  { id: 'line4-r', weight: 5, minDiffRank: 1, color: 'sky', cells: [{ q: 0, r: -1 }, { q: 0, r: 0 }, { q: 0, r: 1 }, { q: 0, r: 2 }] },
  { id: 'line4-s', weight: 5, minDiffRank: 1, color: 'violet', cells: [{ q: -1, r: 1 }, { q: 0, r: 0 }, { q: 1, r: -1 }, { q: 2, r: -2 }] },
  { id: 'rhomb-a', weight: 6, minDiffRank: 1, color: 'emerald', cells: [{ q: 0, r: 0 }, { q: 1, r: 0 }, { q: 0, r: 1 }, { q: 1, r: 1 }] },
  { id: 'rhomb-b', weight: 6, minDiffRank: 1, color: 'cyan', cells: [{ q: 0, r: 0 }, { q: 1, r: 0 }, { q: 1, r: -1 }, { q: 2, r: -1 }] },
  { id: 'y-shape', weight: 5, minDiffRank: 1, color: 'rose', cells: [{ q: 0, r: 0 }, { q: 1, r: 0 }, { q: -1, r: 1 }, { q: 0, r: -1 }] },
  { id: 'c-arc-a', weight: 5, minDiffRank: 1, color: 'amber', cells: [{ q: 0, r: -1 }, { q: 1, r: -1 }, { q: -1, r: 0 }, { q: -1, r: 1 }] },
  { id: 'c-arc-b', weight: 5, minDiffRank: 1, color: 'violet', cells: [{ q: -1, r: 0 }, { q: 0, r: -1 }, { q: 1, r: -1 }, { q: 1, r: 0 }] },

  // Big shapes for hard / extraHard (4-5)
  { id: 'hook-5', weight: 4, minDiffRank: 2, color: 'orange', cells: [{ q: -1, r: 0 }, { q: 0, r: 0 }, { q: 1, r: 0 }, { q: 1, r: -1 }, { q: 0, r: 1 }] },
  { id: 'fan-4', weight: 5, minDiffRank: 2, color: 'sky', cells: [{ q: 0, r: 0 }, { q: 1, r: 0 }, { q: 0, r: 1 }, { q: -1, r: 0 }] },
  { id: 'bar5-q', weight: 3, minDiffRank: 3, color: 'rose', cells: [{ q: -2, r: 0 }, { q: -1, r: 0 }, { q: 0, r: 0 }, { q: 1, r: 0 }, { q: 2, r: 0 }] },
  { id: 'flower-5', weight: 3, minDiffRank: 3, color: 'emerald', cells: [{ q: 0, r: 0 }, { q: 1, r: 0 }, { q: -1, r: 0 }, { q: 0, r: 1 }, { q: 0, r: -1 }] },
];

export function createTestHexPiece(shapeId: string, color?: HexColorId): HexPiece {
  const def = HEX_SHAPES.find((s) => s.id === shapeId);
  if (!def) throw new Error(`Unknown hex shape: ${shapeId}`);
  return {
    id: `test-${shapeId}`,
    shapeId: def.id,
    color: color ?? def.color,
    cells: def.cells.map((c) => ({ ...c })),
  };
}

export function canPlaceHexPiece(
  board: HexBoard,
  radius: number,
  piece: HexPiece,
  anchor: AxialCoord,
): boolean {
  for (const offset of piece.cells) {
    const q = anchor.q + offset.q;
    const r = anchor.r + offset.r;
    if (!isValidHexCell(q, r, radius)) return false;
    if (board[hexKey(q, r)] !== null) return false;
  }
  return true;
}

export function canHexPieceFitAnywhere(
  board: HexBoard,
  radius: number,
  piece: HexPiece,
): boolean {
  const all = createHexCells(radius);
  for (const cell of all) {
    if (canPlaceHexPiece(board, radius, piece, cell)) return true;
  }
  return false;
}

export function canAnyHexPieceFit(
  board: HexBoard,
  radius: number,
  tray: readonly (HexPiece | null)[],
): boolean {
  for (const piece of tray) {
    if (piece && canHexPieceFitAnywhere(board, radius, piece)) return true;
  }
  return false;
}

export function placeHexPiece(
  board: HexBoard,
  radius: number,
  piece: HexPiece,
  anchor: AxialCoord,
  prevComboStreak: number,
): HexPlaceResult | null {
  if (!canPlaceHexPiece(board, radius, piece, anchor)) return null;

  const nextBoard: HexBoard = { ...board };
  const placedCoords: AxialCoord[] = [];
  for (const offset of piece.cells) {
    const q = anchor.q + offset.q;
    const r = anchor.r + offset.r;
    nextBoard[hexKey(q, r)] = piece.color;
    placedCoords.push({ q, r });
  }

  const lines = getAllHexLines(radius);
  const fullLines: HexLineDef[] = [];
  const axesSet = new Set<'q' | 'r' | 's'>();
  const clearSet = new Set<string>();

  for (const line of lines) {
    let full = true;
    for (const c of line.cells) {
      if (nextBoard[hexKey(c.q, c.r)] === null) {
        full = false;
        break;
      }
    }
    if (full) {
      fullLines.push(line);
      axesSet.add(line.axis);
      for (const c of line.cells) {
        clearSet.add(hexKey(c.q, c.r));
      }
    }
  }

  const clearedCoords: AxialCoord[] = [];
  for (const key of clearSet) {
    nextBoard[key] = null;
    clearedCoords.push(parseHexKey(key));
  }

  const clearedLinesCount = fullLines.length;
  const comboStreak = clearedLinesCount > 0 ? prevComboStreak + 1 : 0;
  const multiplier = clearedLinesCount > 0 ? Math.max(1, clearedLinesCount * comboStreak) : 1;

  let allClear = false;
  if (clearedLinesCount > 0) {
    allClear = Object.values(nextBoard).every((v) => v === null);
  }

  const placePoints = piece.cells.length * 10;
  const linePoints = clearedLinesCount > 0 ? clearedCoords.length * 18 * multiplier : 0;
  const allClearBonus = allClear ? 250 : 0;
  const scoreGained = placePoints + linePoints + allClearBonus;

  return {
    board: nextBoard,
    placedCoords,
    clearedCoords,
    clearedLinesCount,
    clearedAxes: Array.from(axesSet),
    scoreGained,
    comboStreak,
    multiplier,
    allClear,
  };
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

function diffRank(difficulty: Difficulty): number {
  switch (difficulty) {
    case 'easy':
      return 0;
    case 'normal':
      return 1;
    case 'hard':
      return 2;
    case 'extraHard':
      return 3;
  }
}

export function generateHexTray(
  board: HexBoard,
  radius: number,
  difficulty: Difficulty,
  roundIndex: number,
  level: number,
  salt = 0,
): (HexPiece | null)[] {
  const rank = diffRank(difficulty);
  const pool = HEX_SHAPES.filter((s) => s.minDiffRank <= rank);
  const totalWeight = pool.reduce((sum, s) => sum + s.weight, 0);
  const rng = mulberry32(rank * 9973 + level * 313 + roundIndex * 97 + salt * 4999 + 41);

  const pickShape = (): HexShapeDef => {
    let r = rng() * totalWeight;
    for (const def of pool) {
      r -= def.weight;
      if (r <= 0) return def;
    }
    return pool[pool.length - 1];
  };

  const tray: HexPiece[] = [];
  for (let i = 0; i < 3; i += 1) {
    const def = pickShape();
    tray.push({
      id: `hex-${roundIndex}-${level}-${salt}-${i}-${def.id}`,
      shapeId: def.id,
      color: def.color,
      cells: def.cells.map((c) => ({ ...c })),
    });
  }

  // Guarantee at least 1 piece fits whenever there is empty space
  const hasEmpty = Object.values(board).some((v) => v === null);
  if (hasEmpty && !canAnyHexPieceFit(board, radius, tray)) {
    const fallbackCandidates = pool.filter((s) => s.cells.length <= 2);
    let fitted: HexShapeDef | null = null;
    for (const def of fallbackCandidates) {
      const testPiece: HexPiece = {
        id: `fallback-${def.id}`,
        shapeId: def.id,
        color: def.color,
        cells: def.cells.map((c) => ({ ...c })),
      };
      if (canHexPieceFitAnywhere(board, radius, testPiece)) {
        fitted = def;
        break;
      }
    }
    if (!fitted) {
      fitted = HEX_SHAPES[0]; // dot always fits if any empty cell exists
    }
    tray[0] = {
      id: `hex-${roundIndex}-${level}-${salt}-0-fit-${fitted.id}`,
      shapeId: fitted.id,
      color: fitted.color,
      cells: fitted.cells.map((c) => ({ ...c })),
    };
  }

  return tray;
}

// Pointy-top axial <-> pixel geometry helpers for SVG rendering
const SQRT3 = Math.sqrt(3);

export function axialToPixel(q: number, r: number, size: number): { x: number; y: number } {
  return {
    x: size * (SQRT3 * q + (SQRT3 / 2) * r),
    y: size * (1.5 * r),
  };
}

export function pixelToAxial(x: number, y: number, size: number): AxialCoord {
  const qf = ((SQRT3 / 3) * x - (1 / 3) * y) / size;
  const rf = ((2 / 3) * y) / size;
  const sf = -qf - rf;

  let q = Math.round(qf);
  let r = Math.round(rf);
  const s = Math.round(sf);

  const qDiff = Math.abs(q - qf);
  const rDiff = Math.abs(r - rf);
  const sDiff = Math.abs(s - sf);

  if (qDiff > rDiff && qDiff > sDiff) {
    q = -r - s;
  } else if (rDiff > sDiff) {
    r = -q - s;
  }
  return { q: q === 0 ? 0 : q, r: r === 0 ? 0 : r };
}

export function hexPolygonPoints(cx: number, cy: number, size: number): string {
  const pts: string[] = [];
  for (let i = 0; i < 6; i += 1) {
    const angle = (Math.PI / 180) * (60 * i - 30);
    pts.push(`${(cx + size * Math.cos(angle)).toFixed(2)},${(cy + size * Math.sin(angle)).toFixed(2)}`);
  }
  return pts.join(' ');
}

export function getHexGridPixelBounds(radius: number, size: number): {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  width: number;
  height: number;
} {
  const maxX = size * SQRT3 * (radius + 0.65);
  const maxY = size * (1.5 * radius + 1.25);
  return {
    minX: -maxX,
    maxX,
    minY: -maxY,
    maxY,
    width: maxX * 2,
    height: maxY * 2,
  };
}
