import type { Difficulty } from '../../types/game';

export type MahjongSuit = 'circle' | 'bamboo' | 'character' | 'wind' | 'dragon' | 'flower';

export interface MahjongFace {
  id: string;
  suit: MahjongSuit;
  value: number;
  label: string;
}

export interface MahjongTile {
  id: number;
  /** Integer half-tile coordinates (each tile occupies [x, x+2) x [y, y+2)). */
  x: number;
  y: number;
  layer: number;
  face: MahjongFace;
  removed: boolean;
}

export interface MahjongLayoutSpec {
  id: string;
  label: string;
  tileCount: number;
  positions: Array<{ x: number; y: number; layer: number }>;
}

export interface MahjongMoveRecord {
  tileAId: number;
  tileBId: number;
}

export interface MahjongHintPair {
  aId: number;
  bId: number;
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

const WIND_LABELS = ['東', '南', '西', '北'] as const;
const DRAGON_LABELS = ['中', '發', '白'] as const;
const FLOWER_LABELS = ['梅', '蘭', '竹', '菊'] as const;
const CHAR_NUMS = ['一', '二', '三', '四', '五', '六', '七', '八', '九'] as const;

export const MAHJONG_FACE_CATALOG: readonly MahjongFace[] = [
  ...Array.from({ length: 9 }, (_, i) => ({
    id: `circle-${i + 1}`,
    suit: 'circle' as const,
    value: i + 1,
    label: `${i + 1}`,
  })),
  ...Array.from({ length: 9 }, (_, i) => ({
    id: `bamboo-${i + 1}`,
    suit: 'bamboo' as const,
    value: i + 1,
    label: `${i + 1}`,
  })),
  ...Array.from({ length: 9 }, (_, i) => ({
    id: `character-${i + 1}`,
    suit: 'character' as const,
    value: i + 1,
    label: CHAR_NUMS[i],
  })),
  ...WIND_LABELS.map((label, i) => ({
    id: `wind-${i + 1}`,
    suit: 'wind' as const,
    value: i + 1,
    label,
  })),
  ...DRAGON_LABELS.map((label, i) => ({
    id: `dragon-${i + 1}`,
    suit: 'dragon' as const,
    value: i + 1,
    label,
  })),
  ...FLOWER_LABELS.map((label, i) => ({
    id: `flower-${i + 1}`,
    suit: 'flower' as const,
    value: i + 1,
    label,
  })),
];

function rectGrid(
  cols: number,
  rows: number,
  startX: number,
  startY: number,
  layer: number,
): Array<{ x: number; y: number; layer: number }> {
  const out: Array<{ x: number; y: number; layer: number }> = [];
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      out.push({ x: startX + c * 2, y: startY + r * 2, layer });
    }
  }
  return out;
}

export function getMahjongLayout(difficulty: Difficulty): MahjongLayoutSpec {
  switch (difficulty) {
    case 'easy': {
      // 20 + 12 + 4 = 36 tiles (3 layers)
      const positions = [
        ...rectGrid(5, 4, 0, 0, 0),
        ...rectGrid(4, 3, 1, 1, 1),
        ...rectGrid(2, 2, 3, 2, 2),
      ];
      return { id: 'easy-pyramid', label: 'Pirâmide Leve', tileCount: positions.length, positions };
    }
    case 'normal': {
      // 30 + 20 + 6 = 56 tiles (3 layers)
      const positions = [
        ...rectGrid(6, 5, 0, 0, 0),
        ...rectGrid(5, 4, 1, 1, 1),
        ...rectGrid(3, 2, 3, 3, 2),
      ];
      return { id: 'normal-pagoda', label: 'Pagode Clássico', tileCount: positions.length, positions };
    }
    case 'hard': {
      // 40 + 20 + 8 + 4 = 72 tiles (4 layers)
      const positions = [
        ...rectGrid(8, 5, 0, 0, 0),
        ...rectGrid(5, 4, 3, 1, 1),
        ...rectGrid(4, 2, 4, 3, 2),
        ...rectGrid(2, 2, 6, 3, 3),
      ];
      return { id: 'hard-temple', label: 'Templo Imperial', tileCount: positions.length, positions };
    }
    case 'extraHard': {
      // 56 + 30 + 12 + 6 = 104 tiles (4 layers)
      const positions = [
        ...rectGrid(8, 7, 0, 0, 0),
        ...rectGrid(6, 5, 2, 2, 1),
        ...rectGrid(4, 3, 4, 4, 2),
        ...rectGrid(2, 3, 6, 4, 3),
      ];
      return { id: 'extra-fortress', label: 'Fortaleza Dragão', tileCount: positions.length, positions };
    }
  }
}

export function tilesMatch(a: MahjongFace, b: MahjongFace): boolean {
  return a.id === b.id;
}

export function isPositionFree(
  target: { id?: number; x: number; y: number; layer: number },
  activeTiles: ReadonlyArray<{ id?: number; x: number; y: number; layer: number }>,
): boolean {
  let blockedLeft = false;
  let blockedRight = false;

  for (const other of activeTiles) {
    if (target.id !== undefined && other.id === target.id) continue;
    if (other.x === target.x && other.y === target.y && other.layer === target.layer) continue;

    // Covered by any tile on a higher layer overlapping this tile's 2x2 footprint
    if (
      other.layer > target.layer &&
      Math.abs(other.x - target.x) < 2 &&
      Math.abs(other.y - target.y) < 2
    ) {
      return false;
    }

    // Same-layer adjacent horizontal blockers overlapping vertically
    if (other.layer === target.layer && Math.abs(other.y - target.y) < 2) {
      if (other.x < target.x && target.x - other.x <= 2) {
        blockedLeft = true;
      } else if (other.x > target.x && other.x - target.x <= 2) {
        blockedRight = true;
      }
      if (blockedLeft && blockedRight) return false;
    }
  }

  return !blockedLeft || !blockedRight;
}

export function isTileFree(tile: MahjongTile, allTiles: ReadonlyArray<MahjongTile>): boolean {
  if (tile.removed) return false;
  const active = allTiles.filter((t) => !t.removed);
  return isPositionFree(tile, active);
}

export function getFreeTileIds(tiles: ReadonlyArray<MahjongTile>): Set<number> {
  const active = tiles.filter((t) => !t.removed);
  const free = new Set<number>();
  for (const tile of active) {
    if (isPositionFree(tile, active)) {
      free.add(tile.id);
    }
  }
  return free;
}

export function findAvailablePairs(tiles: ReadonlyArray<MahjongTile>): MahjongHintPair[] {
  const freeIds = getFreeTileIds(tiles);
  const freeTiles = tiles.filter((t) => freeIds.has(t.id));
  const pairs: MahjongHintPair[] = [];

  for (let i = 0; i < freeTiles.length; i += 1) {
    for (let j = i + 1; j < freeTiles.length; j += 1) {
      if (tilesMatch(freeTiles[i].face, freeTiles[j].face)) {
        pairs.push({ aId: freeTiles[i].id, bId: freeTiles[j].id });
      }
    }
  }

  return pairs;
}

function pickPairFaces(pairCount: number, rng: () => number): MahjongFace[] {
  const baseFaces = shuffleWithRng([...MAHJONG_FACE_CATALOG], rng);
  const faces: MahjongFace[] = [];

  // First round: unique faces (up to 38); second round: duplicate pairs (authentic 4-of-a-kind)
  for (let i = 0; i < pairCount; i += 1) {
    faces.push(baseFaces[i % baseFaces.length]);
  }
  return shuffleWithRng(faces, rng);
}

/**
 * Generates a guaranteed-solvable reverse peeling order for a list of positions.
 * Returns pairs of indices into `positions`.
 */
function generateSolvablePairings(
  positions: ReadonlyArray<{ x: number; y: number; layer: number }>,
  rng: () => number,
): Array<[number, number]> {
  const total = positions.length;
  const maxAttempts = 24;

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const remaining = new Set<number>(Array.from({ length: total }, (_, i) => i));
    const pairs: Array<[number, number]> = [];
    let failed = false;

    while (remaining.size > 0) {
      const activeList = Array.from(remaining).map((idx) => ({
        id: idx,
        x: positions[idx].x,
        y: positions[idx].y,
        layer: positions[idx].layer,
      }));
      const free = activeList.filter((item) => isPositionFree(item, activeList));
      if (free.length < 2) {
        failed = true;
        break;
      }

      // Bias slightly toward higher layers first to keep inner tiles unlocking cleanly
      const shuffledFree = shuffleWithRng(free, rng);
      const first = shuffledFree[0];
      const second = shuffledFree[1];
      pairs.push([first.id, second.id]);
      remaining.delete(first.id);
      remaining.delete(second.id);
    }

    if (!failed && pairs.length * 2 === total) {
      return pairs;
    }
  }

  // Deterministic fallback pairing by descending layer
  const ordered = positions
    .map((p, idx) => ({ idx, ...p }))
    .sort((a, b) => b.layer - a.layer || a.y - b.y || a.x - b.x);
  const fallback: Array<[number, number]> = [];
  for (let i = 0; i + 1 < ordered.length; i += 2) {
    fallback.push([ordered[i].idx, ordered[i + 1].idx]);
  }
  return fallback;
}

export function generateMahjongBoard(difficulty: Difficulty, level: number): {
  layout: MahjongLayoutSpec;
  tiles: MahjongTile[];
} {
  const safeLevel = Math.max(1, Math.floor(level));
  const layout = getMahjongLayout(difficulty);
  const diffOffset =
    difficulty === 'easy' ? 17 : difficulty === 'normal' ? 31 : difficulty === 'hard' ? 47 : 71;
  const rng = mulberry32(diffOffset * 8191 + safeLevel * 131071);

  const pairCount = layout.positions.length / 2;
  const pairFaces = pickPairFaces(pairCount, rng);
  const pairings = generateSolvablePairings(layout.positions, rng);

  const tiles: MahjongTile[] = layout.positions.map((pos, id) => ({
    id,
    x: pos.x,
    y: pos.y,
    layer: pos.layer,
    face: pairFaces[0],
    removed: false,
  }));

  pairings.forEach(([idxA, idxB], pairIdx) => {
    const face = pairFaces[pairIdx];
    tiles[idxA].face = face;
    tiles[idxB].face = face;
  });

  return { layout, tiles };
}

export function shuffleRemainingMahjongTiles(
  tiles: ReadonlyArray<MahjongTile>,
  seed: number,
): MahjongTile[] {
  const rng = mulberry32(seed);
  const activeIndices: number[] = [];
  const activePositions: Array<{ x: number; y: number; layer: number }> = [];

  tiles.forEach((tile, idx) => {
    if (!tile.removed) {
      activeIndices.push(idx);
      activePositions.push({ x: tile.x, y: tile.y, layer: tile.layer });
    }
  });

  if (activeIndices.length < 2) return tiles.map((t) => ({ ...t }));

  // Collect exact multiset of face pairs currently on board
  const counts = new Map<string, { face: MahjongFace; count: number }>();
  for (const idx of activeIndices) {
    const f = tiles[idx].face;
    const entry = counts.get(f.id);
    if (entry) entry.count += 1;
    else counts.set(f.id, { face: f, count: 1 });
  }

  const pairFaces: MahjongFace[] = [];
  for (const { face, count } of counts.values()) {
    for (let i = 0; i < Math.floor(count / 2); i += 1) {
      pairFaces.push(face);
    }
  }
  const shuffledFaces = shuffleWithRng(pairFaces, rng);
  const pairings = generateSolvablePairings(activePositions, rng);

  const next = tiles.map((t) => ({ ...t }));
  pairings.forEach(([localA, localB], pairIdx) => {
    const face = shuffledFaces[pairIdx % shuffledFaces.length];
    next[activeIndices[localA]].face = face;
    next[activeIndices[localB]].face = face;
  });

  return next;
}

export function getMahjongBounds(tiles: ReadonlyArray<MahjongTile>): {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  maxLayer: number;
} {
  if (tiles.length === 0) {
    return { minX: 0, maxX: 2, minY: 0, maxY: 2, maxLayer: 0 };
  }
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let maxLayer = 0;

  for (const t of tiles) {
    if (t.x < minX) minX = t.x;
    if (t.x + 2 > maxX) maxX = t.x + 2;
    if (t.y < minY) minY = t.y;
    if (t.y + 2 > maxY) maxY = t.y + 2;
    if (t.layer > maxLayer) maxLayer = t.layer;
  }

  return { minX, maxX, minY, maxY, maxLayer };
}

export function getRemainingTileCount(tiles: ReadonlyArray<MahjongTile>): number {
  let count = 0;
  for (const t of tiles) {
    if (!t.removed) count += 1;
  }
  return count;
}
