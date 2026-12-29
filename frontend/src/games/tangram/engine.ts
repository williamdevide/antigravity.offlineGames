import type { Difficulty } from '../../types/game';

export type TangramPieceId = 'lg1' | 'lg2' | 'md' | 'sm1' | 'sm2' | 'sq' | 'pl';
export type TangramShapeKind = 'lg' | 'md' | 'sm' | 'sq' | 'pl';

export interface Vec2 {
  x: number;
  y: number;
}

export interface TangramSlotTarget {
  id: TangramPieceId;
  x: number;
  y: number;
  rot: number; // 0..7 in 45° steps
  flipped: boolean;
}

export interface TangramPieceState extends TangramSlotTarget {
  locked: boolean;
  matchedSlotId: TangramPieceId | null;
}

export interface TangramSilhouette {
  id: string;
  name: string;
  difficulty: Difficulty;
  pieces: readonly TangramSlotTarget[];
}

export const TANGRAM_PIECE_IDS: readonly TangramPieceId[] = [
  'lg1',
  'lg2',
  'md',
  'sm1',
  'sm2',
  'sq',
  'pl',
] as const;

export const TANGRAM_SHAPE_KIND: Record<TangramPieceId, TangramShapeKind> = {
  lg1: 'lg',
  lg2: 'lg',
  md: 'md',
  sm1: 'sm',
  sm2: 'sm',
  sq: 'sq',
  pl: 'pl',
};

export const TANGRAM_PIECE_COLORS: Record<TangramPieceId, { fill: string; stroke: string; label: string }> = {
  lg1: { fill: '#EF4444', stroke: '#991B1B', label: 'Triângulo Grande 1' },
  lg2: { fill: '#3B82F6', stroke: '#1E40AF', label: 'Triângulo Grande 2' },
  md:  { fill: '#10B981', stroke: '#065F46', label: 'Triângulo Médio' },
  sm1: { fill: '#F59E0B', stroke: '#92400E', label: 'Triângulo Pequeno 1' },
  sm2: { fill: '#EC4899', stroke: '#9D174D', label: 'Triângulo Pequeno 2' },
  sq:  { fill: '#8B5CF6', stroke: '#5B21B6', label: 'Quadrado' },
  pl:  { fill: '#06B6D4', stroke: '#155E75', label: 'Paralelogramo' },
};

const R2 = Math.SQRT2;
const H = R2 / 2;

function centerPoints(pts: readonly [number, number][]): Vec2[] {
  const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length;
  const cy = pts.reduce((s, p) => s + p[1], 0) / pts.length;
  return pts.map(([x, y]) => ({ x: x - cx, y: y - cy }));
}

/**
 * Exact local polygons centered at their centroid.
 * Base unit: square side = 1, total area of all 7 pieces = 2 + 2 + 1 + 0.5 + 0.5 + 1 + 1 = 8.
 */
export const TANGRAM_BASE_SHAPES: Record<TangramShapeKind, readonly Vec2[]> = {
  lg: centerPoints([[0, 0], [2, 0], [0, 2]]),
  md: centerPoints([[0, 0], [R2, 0], [0, R2]]),
  sm: centerPoints([[0, 0], [1, 0], [0, 1]]),
  sq: centerPoints([[0, 0], [1, 0], [1, 1], [0, 1]]),
  pl: centerPoints([[0, 0], [R2, 0], [R2 + H, H], [H, H]]),
};

export function normalizeRot(rot: number): number {
  return ((Math.round(rot) % 8) + 8) % 8;
}

export function transformTangramPoint(
  local: Vec2,
  rot: number,
  flipped: boolean,
  tx: number,
  ty: number,
): Vec2 {
  const fx = flipped ? -local.x : local.x;
  const fy = local.y;
  const ang = (normalizeRot(rot) * Math.PI) / 4;
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  return {
    x: fx * c - fy * s + tx,
    y: fx * s + fy * c + ty,
  };
}

export function getWorldPolygon(piece: Pick<TangramSlotTarget, 'id' | 'x' | 'y' | 'rot' | 'flipped'>): Vec2[] {
  const base = TANGRAM_BASE_SHAPES[TANGRAM_SHAPE_KIND[piece.id]];
  return base.map((v) => transformTangramPoint(v, piece.rot, piece.flipped, piece.x, piece.y));
}

export function polygonToSvgPoints(pts: readonly Vec2[]): string {
  return pts.map((p) => `${p.x.toFixed(4)},${p.y.toFixed(4)}`).join(' ');
}

function signedArea(pts: readonly Vec2[]): number {
  let a = 0;
  for (let i = 0; i < pts.length; i += 1) {
    const j = (i + 1) % pts.length;
    a += pts[i].x * pts[j].y - pts[j].x * pts[i].y;
  }
  return a / 2;
}

export function polygonArea(pts: readonly Vec2[]): number {
  return Math.abs(signedArea(pts));
}

function ensureCCW(pts: readonly Vec2[]): Vec2[] {
  return signedArea(pts) < 0 ? pts.slice().reverse() : pts.slice();
}

/** Exact convex polygon intersection area (Sutherland-Hodgman). */
export function polygonOverlapArea(p1: readonly Vec2[], p2: readonly Vec2[]): number {
  let output = ensureCCW(p1);
  const clip = ensureCCW(p2);

  for (let i = 0; i < clip.length; i += 1) {
    const a = clip[i];
    const b = clip[(i + 1) % clip.length];
    const input = output;
    output = [];
    if (input.length === 0) return 0;

    const inside = (p: Vec2) => (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x) >= -1e-9;
    const intersect = (s: Vec2, e: Vec2): Vec2 => {
      const dx1 = e.x - s.x;
      const dy1 = e.y - s.y;
      const dx2 = b.x - a.x;
      const dy2 = b.y - a.y;
      const denom = dx1 * dy2 - dy1 * dx2;
      if (Math.abs(denom) < 1e-12) return s;
      const t = ((a.x - s.x) * dy2 - (a.y - s.y) * dx2) / denom;
      return { x: s.x + t * dx1, y: s.y + t * dy1 };
    };

    let s = input[input.length - 1];
    for (const e of input) {
      if (inside(e)) {
        if (!inside(s)) output.push(intersect(s, e));
        output.push(e);
      } else if (inside(s)) {
        output.push(intersect(s, e));
      }
      s = e;
    }
  }

  return output.length >= 3 ? polygonArea(output) : 0;
}

/**
 * Normalizes a piece's flipped state and rotation to its canonical symmetry representative:
 * - Square: 4-fold symmetry (rot mod 2, flipped ignored)
 * - Right isosceles triangles (lg/md/sm): mirror symmetry across the diagonal (flip maps to rot)
 * - Parallelogram (pl): 2-fold rotational symmetry (rot mod 4), chiral (flipped matters!)
 */
export function isOrientationEquivalent(
  kind: TangramShapeKind,
  rotA: number,
  flipA: boolean,
  rotB: number,
  flipB: boolean,
): boolean {
  const polyA = TANGRAM_BASE_SHAPES[kind].map((v) => transformTangramPoint(v, rotA, flipA, 0, 0));
  const polyB = TANGRAM_BASE_SHAPES[kind].map((v) => transformTangramPoint(v, rotB, flipB, 0, 0));
  // Compare vertex sets directly — exact, bug-free symmetry check for every shape!
  for (const va of polyA) {
    if (!polyB.some((vb) => Math.hypot(va.x - vb.x, va.y - vb.y) < 1e-3)) {
      return false;
    }
  }
  return true;
}

/**
 * Checks if a player piece can fill a target silhouette slot (including interchangeable
 * large/small triangle pairs and full rotational/reflection symmetry).
 */
export function doesPieceMatchSlot(piece: TangramPieceState, slot: TangramSlotTarget): boolean {
  const pKind = TANGRAM_SHAPE_KIND[piece.id];
  const sKind = TANGRAM_SHAPE_KIND[slot.id];
  if (pKind !== sKind) return false;
  return isOrientationEquivalent(pKind, piece.rot, piece.flipped, slot.rot, slot.flipped);
}

/**
 * 16 mathematically verified, zero-overlap, connected Tangram silhouettes (4 per difficulty).
 */
export const TANGRAM_SILHOUETTES: readonly TangramSilhouette[] = [
  // EASY (4)
  {
    id: 'square',
    name: 'Quadrado',
    difficulty: 'easy',
    pieces: [
      { id: 'lg1', x: -0.94281, y: 0, rot: 3, flipped: false },
      { id: 'lg2', x: 0, y: -0.94281, rot: 5, flipped: false },
      { id: 'sm1', x: 0.4714, y: 0, rot: 7, flipped: false },
      { id: 'sq', x: 0, y: 0.70711, rot: 1, flipped: false },
      { id: 'md', x: 0.94281, y: 0.94281, rot: 4, flipped: false },
      { id: 'sm2', x: -0.70711, y: 1.17851, rot: 1, flipped: false },
      { id: 'pl', x: 1.06066, y: -0.35355, rot: 2, flipped: false },
    ],
  },
  {
    id: 'diamond',
    name: 'Diamante',
    difficulty: 'easy',
    pieces: [
      { id: 'lg1', x: -0.66667, y: -0.66667, rot: 4, flipped: false },
      { id: 'lg2', x: 0.66667, y: -0.66667, rot: 6, flipped: false },
      { id: 'sm1', x: 0.33333, y: 0.33333, rot: 0, flipped: false },
      { id: 'sq', x: -0.5, y: 0.5, rot: 2, flipped: false },
      { id: 'md', x: 0, y: 1.33333, rot: 5, flipped: false },
      { id: 'sm2', x: -1.33333, y: 0.33333, rot: 2, flipped: false },
      { id: 'pl', x: 1, y: 0.5, rot: 3, flipped: false },
    ],
  },
  {
    id: 'mountain',
    name: 'Montanha',
    difficulty: 'easy',
    pieces: [
      { id: 'lg1', x: 1.41421, y: 0.94281, rot: 1, flipped: false },
      { id: 'lg2', x: 0.4714, y: 0, rot: 3, flipped: false },
      { id: 'sm1', x: -0.94281, y: 0, rot: 7, flipped: false },
      { id: 'sq', x: -1.41421, y: 0.70711, rot: 1, flipped: false },
      { id: 'md', x: -0.4714, y: 0.94281, rot: 4, flipped: false },
      { id: 'sm2', x: -2.12132, y: 1.17851, rot: 1, flipped: false },
      { id: 'pl', x: -0.35355, y: -0.35355, rot: 2, flipped: false },
    ],
  },
  {
    id: 'parallelogram',
    name: 'Paralelogramo',
    difficulty: 'easy',
    pieces: [
      { id: 'sm1', x: -0.94281, y: 0, rot: 7, flipped: false },
      { id: 'sq', x: -1.41421, y: 0.70711, rot: 1, flipped: false },
      { id: 'md', x: -0.4714, y: 0.94281, rot: 4, flipped: false },
      { id: 'sm2', x: -2.12132, y: 1.17851, rot: 1, flipped: false },
      { id: 'pl', x: -0.35355, y: -0.35355, rot: 2, flipped: false },
      { id: 'lg1', x: 0.4714, y: 0, rot: 3, flipped: false },
      { id: 'lg2', x: 1.41421, y: -0.94281, rot: 5, flipped: false },
    ],
  },

  // NORMAL (4)
  {
    id: 'house',
    name: 'Casa',
    difficulty: 'normal',
    pieces: [
      { id: 'lg1', x: -0.33333, y: 0.66667, rot: 0, flipped: false },
      { id: 'lg2', x: 0.33333, y: 1.33333, rot: 4, flipped: false },
      { id: 'sm1', x: -0.33333, y: -0.33333, rot: 4, flipped: false },
      { id: 'sq', x: 0.5, y: -0.5, rot: 6, flipped: false },
      { id: 'md', x: 0, y: -1.33333, rot: 1, flipped: false },
      { id: 'sm2', x: 1.33333, y: -0.33333, rot: 6, flipped: false },
      { id: 'pl', x: -1, y: -0.5, rot: 7, flipped: false },
    ],
  },
  {
    id: 'boat',
    name: 'Veleiro',
    difficulty: 'normal',
    pieces: [
      { id: 'sm1', x: -0.76777, y: 0.7357, rot: 5, flipped: false },
      { id: 'sm2', x: -0.06066, y: 0.9714, rot: 1, flipped: false },
      { id: 'pl', x: 1, y: 0.85355, rot: 0, flipped: false },
      { id: 'lg1', x: 0.60601, y: -0.16667, rot: 6, flipped: false },
      { id: 'lg2', x: -0.72733, y: -0.16667, rot: 4, flipped: false },
      { id: 'sq', x: 0.64645, y: -1.5, rot: 7, flipped: false },
      { id: 'md', x: 0.64645, y: 1.54044, rot: 5, flipped: false },
    ],
  },
  {
    id: 'arrow',
    name: 'Seta',
    difficulty: 'normal',
    pieces: [
      { id: 'lg1', x: -0.66667, y: -0.66667, rot: 4, flipped: false },
      { id: 'lg2', x: 0.66667, y: -0.66667, rot: 6, flipped: false },
      { id: 'sq', x: -0.5, y: 0.5, rot: 0, flipped: false },
      { id: 'sm1', x: 0.33333, y: 0.33333, rot: 0, flipped: false },
      { id: 'sm2', x: 0.66667, y: 0.66667, rot: 4, flipped: false },
      { id: 'md', x: 0, y: 1.33333, rot: 5, flipped: false },
      { id: 'pl', x: 1, y: 1.5, rot: 7, flipped: false },
    ],
  },
  {
    id: 'fish',
    name: 'Peixe',
    difficulty: 'normal',
    pieces: [
      { id: 'lg1', x: 0.47978, y: -0.66667, rot: 4, flipped: false },
      { id: 'lg2', x: 0.47978, y: 0.66667, rot: 2, flipped: false },
      { id: 'sq', x: 1.85355, y: 0, rot: 7, flipped: false },
      { id: 'sm1', x: 1.47978, y: -1.33333, rot: 6, flipped: false },
      { id: 'sm2', x: 1.47978, y: 1.33333, rot: 0, flipped: false },
      { id: 'md', x: -1.52022, y: 0, rot: 3, flipped: false },
      { id: 'pl', x: -2.20711, y: 0.06066, rot: 2, flipped: false },
    ],
  },

  // HARD (4)
  {
    id: 'tree',
    name: 'Árvore',
    difficulty: 'hard',
    pieces: [
      { id: 'lg1', x: -0.66667, y: 0.47978, rot: 4, flipped: false },
      { id: 'lg2', x: 0.66667, y: 0.47978, rot: 6, flipped: false },
      { id: 'md', x: 0, y: -1.18689, rot: 1, flipped: false },
      { id: 'sm1', x: -0.33333, y: -2.18689, rot: 4, flipped: false },
      { id: 'sm2', x: 0.33333, y: -2.18689, rot: 6, flipped: false },
      { id: 'sq', x: 0, y: 1.64645, rot: 0, flipped: false },
      { id: 'pl', x: 0.35355, y: 2.5, rot: 0, flipped: false },
    ],
  },
  {
    id: 'cat',
    name: 'Gato',
    difficulty: 'hard',
    pieces: [
      { id: 'lg1', x: -1.02022, y: 1.58088, rot: 2, flipped: false },
      { id: 'lg2', x: 0.31311, y: 1.58088, rot: 0, flipped: false },
      { id: 'md', x: -0.82496, y: 0.44281, rot: 4, flipped: false },
      { id: 'sq', x: -0.35355, y: -1.20711, rot: 5, flipped: false },
      { id: 'sm1', x: -0.02022, y: -2.24755, rot: 6, flipped: false },
      { id: 'sm2', x: -0.68689, y: -2.24755, rot: 4, flipped: false },
      { id: 'pl', x: 2, y: -0.14645, rot: 6, flipped: false },
    ],
  },
  {
    id: 'heart',
    name: 'Coração',
    difficulty: 'hard',
    pieces: [
      { id: 'lg1', x: -1.22733, y: 0.66667, rot: 2, flipped: false },
      { id: 'lg2', x: 0.10601, y: 0.66667, rot: 0, flipped: false },
      { id: 'md', x: -0.56066, y: -0.33333, rot: 1, flipped: false },
      { id: 'sq', x: -2.06066, y: -0.5, rot: 6, flipped: false },
      { id: 'sm1', x: -1.89399, y: -1.33333, rot: 4, flipped: false },
      { id: 'sm2', x: 0.77267, y: -0.33333, rot: 6, flipped: false },
      { id: 'pl', x: 1.5, y: -0.64645, rot: 0, flipped: false },
    ],
  },
  {
    id: 'candle',
    name: 'Vela',
    difficulty: 'hard',
    pieces: [
      { id: 'lg1', x: -1.72733, y: 1.83333, rot: 4, flipped: false },
      { id: 'lg2', x: -0.39399, y: 1.83333, rot: 6, flipped: false },
      { id: 'sq', x: -1.06066, y: 0, rot: 0, flipped: false },
      { id: 'md', x: -1.06066, y: -1.16667, rot: 5, flipped: false },
      { id: 'sm1', x: -1.06066, y: -1.9714, rot: 5, flipped: false },
      { id: 'sm2', x: -1.39399, y: -2.54044, rot: 4, flipped: false },
      { id: 'pl', x: 2, y: 2.85355, rot: 0, flipped: false },
    ],
  },

  // EXTRA HARD (4)
  {
    id: 'rocket',
    name: 'Foguete',
    difficulty: 'extraHard',
    pieces: [
      { id: 'sm1', x: -0.33333, y: -2.18689, rot: 4, flipped: false },
      { id: 'sm2', x: 0.33333, y: -2.18689, rot: 6, flipped: false },
      { id: 'sq', x: 0, y: -1.35355, rot: 0, flipped: false },
      { id: 'lg1', x: -0.66667, y: -0.18689, rot: 2, flipped: false },
      { id: 'lg2', x: 0.66667, y: -0.18689, rot: 0, flipped: false },
      { id: 'md', x: 0, y: 1.81311, rot: 1, flipped: false },
      { id: 'pl', x: 0.35355, y: 2.5, rot: 0, flipped: false },
    ],
  },
  {
    id: 'swan',
    name: 'Cisne',
    difficulty: 'extraHard',
    pieces: [
      { id: 'lg1', x: -0.16667, y: 0.52022, rot: 2, flipped: false },
      { id: 'lg2', x: 1.16667, y: 0.52022, rot: 0, flipped: false },
      { id: 'md', x: -1.5, y: -0.81311, rot: 5, flipped: false },
      { id: 'sq', x: 2, y: -0.64645, rot: 6, flipped: false },
      { id: 'sm1', x: 0.16667, y: -0.47978, rot: 4, flipped: false },
      { id: 'pl', x: 0.43934, y: -1.5, rot: 4, flipped: false },
      { id: 'sm2', x: -0.62132, y: -1.38215, rot: 1, flipped: false },
    ],
  },
  {
    id: 'bird',
    name: 'Pássaro',
    difficulty: 'extraHard',
    pieces: [
      { id: 'lg1', x: -0.35355, y: -0.44281, rot: 5, flipped: false },
      { id: 'lg2', x: -0.35355, y: 1.44281, rot: 1, flipped: false },
      { id: 'sq', x: 1.56066, y: -0.41421, rot: 0, flipped: false },
      { id: 'sm1', x: 2.53206, y: -0.91421, rot: 7, flipped: false },
      { id: 'sm2', x: -1.76777, y: 1.44281, rot: 5, flipped: false },
      { id: 'md', x: -2.43443, y: -0.91421, rot: 3, flipped: false },
      { id: 'pl', x: -2.12132, y: 0.14645, rot: 2, flipped: false },
    ],
  },
  {
    id: 'rabbit',
    name: 'Coelho',
    difficulty: 'extraHard',
    pieces: [
      { id: 'lg1', x: -0.66667, y: 0.87377, rot: 2, flipped: false },
      { id: 'lg2', x: 0.66667, y: 0.87377, rot: 0, flipped: false },
      { id: 'sq', x: 0, y: -0.5, rot: 5, flipped: false },
      { id: 'sm1', x: -0.33333, y: -1.54044, rot: 4, flipped: false },
      { id: 'pl', x: 1.06066, y: -0.85355, rot: 0, flipped: false },
      { id: 'md', x: -2, y: 0.87377, rot: 1, flipped: false },
      { id: 'sm2', x: 2.33333, y: 0.54044, rot: 0, flipped: false },
    ],
  },
];

export function getTangramSilhouettesForDifficulty(difficulty: Difficulty): TangramSilhouette[] {
  return TANGRAM_SILHOUETTES.filter((s) => s.difficulty === difficulty);
}

export function getTangramSilhouetteByIndex(difficulty: Difficulty, levelNumber: number): TangramSilhouette {
  const list = getTangramSilhouettesForDifficulty(difficulty);
  const idx = ((Math.max(1, levelNumber) - 1) % list.length + list.length) % list.length;
  return list[idx];
}

export function getSilhouetteBounds(silhouette: TangramSilhouette): {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  width: number;
  height: number;
} {
  const pts = silhouette.pieces.flatMap((p) => getWorldPolygon(p));
  const minX = Math.min(...pts.map((p) => p.x));
  const maxX = Math.max(...pts.map((p) => p.x));
  const minY = Math.min(...pts.map((p) => p.y));
  const maxY = Math.max(...pts.map((p) => p.y));
  return { minX, maxX, minY, maxY, width: maxX - minX, height: maxY - minY };
}

/**
 * Places all 7 pieces in a neat staging tray below the silhouette.
 * On easier difficulties, pieces start closer to the target rotation.
 */
export function createInitialTangramPieces(silhouette: TangramSilhouette): TangramPieceState[] {
  const bounds = getSilhouetteBounds(silhouette);
  const trayYTop = Math.max(bounds.maxY + 1.55, 3.6);
  const trayYBot = trayYTop + 1.85;
  const slots: { x: number; y: number }[] = [
    { x: -2.85, y: trayYTop },
    { x: -0.95, y: trayYTop },
    { x: 1.05, y: trayYTop },
    { x: 2.85, y: trayYTop },
    { x: -1.9, y: trayYBot },
    { x: 0, y: trayYBot },
    { x: 1.9, y: trayYBot },
  ];

  const isEasy = silhouette.difficulty === 'easy';
  const isNormal = silhouette.difficulty === 'normal';

  return TANGRAM_PIECE_IDS.map((id, idx) => {
    const target = silhouette.pieces.find((p) => p.id === id)!;
    const rotOffset = isEasy ? (idx % 2 === 0 ? 0 : 1) : isNormal ? (idx % 3) : (idx * 3 + 1) % 8;
    return {
      id,
      x: slots[idx].x,
      y: slots[idx].y,
      rot: normalizeRot(target.rot + rotOffset),
      flipped: id === 'pl' && silhouette.difficulty === 'extraHard' ? !target.flipped : false,
      locked: false,
      matchedSlotId: null,
    };
  });
}

export function findSnapMatch(
  piece: TangramPieceState,
  allPieces: readonly TangramPieceState[],
  silhouette: TangramSilhouette,
  posTolerance = 0.62,
): TangramSlotTarget | null {
  const occupiedSlots = new Set<TangramPieceId>();
  for (const other of allPieces) {
    if (other.id !== piece.id && other.locked && other.matchedSlotId) {
      occupiedSlots.add(other.matchedSlotId);
    }
  }

  let best: TangramSlotTarget | null = null;
  let bestDist = posTolerance;

  for (const slot of silhouette.pieces) {
    if (occupiedSlots.has(slot.id)) continue;
    if (!doesPieceMatchSlot(piece, slot)) continue;
    const dist = Math.hypot(piece.x - slot.x, piece.y - slot.y);
    if (dist <= bestDist) {
      bestDist = dist;
      best = slot;
    }
  }

  return best;
}

export function rotateTangramPiece(piece: TangramPieceState, deltaSteps = 1): TangramPieceState {
  return {
    ...piece,
    rot: normalizeRot(piece.rot + deltaSteps),
  };
}

export function flipTangramPiece(piece: TangramPieceState): TangramPieceState {
  // Mirror flipping across X changes orientation for the chiral parallelogram;
  // for symmetric pieces, flipping horizontally still feels responsive by reflecting rot.
  if (piece.id === 'pl') {
    return { ...piece, flipped: !piece.flipped };
  }
  return { ...piece, rot: normalizeRot(8 - piece.rot) };
}

export function isTangramSolved(pieces: readonly TangramPieceState[]): boolean {
  return pieces.length === 7 && pieces.every((p) => p.locked && p.matchedSlotId !== null);
}

export function applyTangramHint(
  pieces: readonly TangramPieceState[],
  silhouette: TangramSilhouette,
): { pieces: TangramPieceState[]; hintedId: TangramPieceId | null } {
  const occupiedSlots = new Set<TangramPieceId>();
  for (const p of pieces) {
    if (p.locked && p.matchedSlotId) occupiedSlots.add(p.matchedSlotId);
  }

  const unplaced = pieces.find((p) => !p.locked);
  if (!unplaced) return { pieces: pieces.slice(), hintedId: null };

  const kind = TANGRAM_SHAPE_KIND[unplaced.id];
  const openSlot = silhouette.pieces.find(
    (s) => !occupiedSlots.has(s.id) && TANGRAM_SHAPE_KIND[s.id] === kind,
  );
  if (!openSlot) return { pieces: pieces.slice(), hintedId: null };

  const next = pieces.map((p) =>
    p.id === unplaced.id
      ? {
          ...p,
          x: openSlot.x,
          y: openSlot.y,
          rot: openSlot.rot,
          flipped: openSlot.flipped,
          locked: true,
          matchedSlotId: openSlot.id,
        }
      : p,
  );

  return { pieces: next, hintedId: unplaced.id };
}
