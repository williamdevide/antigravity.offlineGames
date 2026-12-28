import type { Difficulty } from '../../types/game';
import { createSeededRng, DIRS_4, hashStringToSeed, inBounds, type GridPos } from '../shared/gridEngine.ts';

export interface FlowConfig {
  size: number;
  colors: number;
}

export const FLOW_CONFIGS: Record<Difficulty, FlowConfig> = {
  easy: { size: 5, colors: 5 },
  normal: { size: 6, colors: 6 },
  hard: { size: 7, colors: 7 },
  extraHard: { size: 8, colors: 8 },
};

export interface FlowPair {
  colorId: number;
  start: GridPos;
  end: GridPos;
}

export interface FlowPuzzle {
  size: number;
  colorCount: number;
  pairs: FlowPair[];
  /** Solução 100% válida cobrindo todos os size*size quadrados sem cruzamento. */
  solution: Record<number, GridPos[]>;
}

export type FlowPathsMap = Record<number, GridPos[]>;

export function getFlowConfig(difficulty: Difficulty): FlowConfig {
  return FLOW_CONFIGS[difficulty];
}

export function posKey(pos: GridPos): string {
  return `${pos.row},${pos.col}`;
}

export function samePos(a: GridPos, b: GridPos): boolean {
  return a.row === b.row && a.col === b.col;
}

export function manhattan(a: GridPos, b: GridPos): number {
  return Math.abs(a.row - b.row) + Math.abs(a.col - b.col);
}

/**
 * Gera um caminho Hamiltoniano aleatório cobrindo 100% da grade size×size
 * usando passos de Backbite MCMC sobre uma serpente inicial.
 * Invariante: cada passo preserva um caminho simples ortogonal de comprimento size*size.
 */
function generateHamiltonianPath(size: number, rng: () => number): GridPos[] {
  const path: GridPos[] = [];
  for (let r = 0; r < size; r += 1) {
    if (r % 2 === 0) {
      for (let c = 0; c < size; c += 1) path.push({ row: r, col: c });
    } else {
      for (let c = size - 1; c >= 0; c -= 1) path.push({ row: r, col: c });
    }
  }

  const total = size * size;
  const indexOf = new Int32Array(total);
  const syncIndex = () => {
    for (let i = 0; i < total; i += 1) {
      indexOf[path[i].row * size + path[i].col] = i;
    }
  };
  syncIndex();

  const steps = total * 16;
  const neighbors: number[] = [];

  for (let s = 0; s < steps; s += 1) {
    const useTail = rng() < 0.5;
    const endPos = useTail ? path[total - 1] : path[0];
    neighbors.length = 0;

    for (const dir of DIRS_4) {
      const nr = endPos.row + dir.row;
      const nc = endPos.col + dir.col;
      if (!inBounds(nr, nc, size, size)) continue;
      const idx = indexOf[nr * size + nc];
      if (useTail && idx <= total - 3) neighbors.push(idx);
      else if (!useTail && idx >= 2) neighbors.push(idx);
    }

    if (neighbors.length === 0) continue;
    const k = neighbors[Math.floor(rng() * neighbors.length) % neighbors.length];

    // Reverte o subtrecho em-lugar preservando conectividade ortogonal
    let lo = useTail ? k + 1 : 0;
    let hi = useTail ? total - 1 : k - 1;
    while (lo < hi) {
      const tmp = path[lo];
      path[lo] = path[hi];
      path[hi] = tmp;
      indexOf[path[lo].row * size + path[lo].col] = lo;
      indexOf[path[hi].row * size + path[hi].col] = hi;
      lo += 1;
      hi -= 1;
    }
  }

  return path;
}

function partitionPathIntoColors(
  path: readonly GridPos[],
  colorCount: number,
  rng: () => number,
): GridPos[][] {
  const total = path.length;
  const minLen = 3;
  const lengths = Array<number>(colorCount).fill(minLen);
  let remaining = total - colorCount * minLen;

  const maxLen = Math.max(minLen + 2, Math.ceil((total / colorCount) * 1.8));
  while (remaining > 0) {
    const idx = Math.floor(rng() * colorCount) % colorCount;
    if (lengths[idx] < maxLen) {
      lengths[idx] += 1;
      remaining -= 1;
    }
  }

  const slices: GridPos[][] = [];
  let cursor = 0;
  for (let i = 0; i < colorCount; i += 1) {
    slices.push(path.slice(cursor, cursor + lengths[i]));
    cursor += lengths[i];
  }
  return slices;
}

function countBends(segment: readonly GridPos[]): number {
  let bends = 0;
  for (let i = 1; i < segment.length - 1; i += 1) {
    const dr1 = segment[i].row - segment[i - 1].row;
    const dc1 = segment[i].col - segment[i - 1].col;
    const dr2 = segment[i + 1].row - segment[i].row;
    const dc2 = segment[i + 1].col - segment[i].col;
    if (dr1 !== dr2 || dc1 !== dc2) bends += 1;
  }
  return bends;
}

function scorePartition(slices: readonly GridPos[][]): { adjacentPairs: number; bentCount: number } {
  let adjacentPairs = 0;
  let bentCount = 0;
  for (const seg of slices) {
    if (manhattan(seg[0], seg[seg.length - 1]) <= 1) adjacentPairs += 1;
    if (countBends(seg) > 0) bentCount += 1;
  }
  return { adjacentPairs, bentCount };
}

export function generateFlowPuzzle(
  difficulty: Difficulty,
  level: number,
  seedSalt = 0,
): FlowPuzzle {
  const { size, colors } = getFlowConfig(difficulty);
  const seed = hashStringToSeed(`flow:${difficulty}:${level}:${seedSalt}`);
  const rng = createSeededRng(seed);

  let bestSlices: GridPos[][] | null = null;
  let bestAdj = Number.POSITIVE_INFINITY;
  let bestBent = -1;

  for (let attempt = 0; attempt < 36; attempt += 1) {
    const ham = generateHamiltonianPath(size, rng);
    for (let splitTry = 0; splitTry < 4; splitTry += 1) {
      const slices = partitionPathIntoColors(ham, colors, rng);
      const { adjacentPairs, bentCount } = scorePartition(slices);
      if (adjacentPairs < bestAdj || (adjacentPairs === bestAdj && bentCount > bestBent)) {
        bestAdj = adjacentPairs;
        bestBent = bentCount;
        bestSlices = slices;
      }
      if (adjacentPairs === 0 && bentCount >= Math.ceil(colors * 0.65)) {
        break;
      }
    }
    if (bestAdj === 0 && bestBent >= Math.ceil(colors * 0.65)) break;
  }

  const chosen = bestSlices ?? partitionPathIntoColors(generateHamiltonianPath(size, rng), colors, rng);
  const pairs: FlowPair[] = [];
  const solution: Record<number, GridPos[]> = {};

  chosen.forEach((seg, colorId) => {
    solution[colorId] = seg.map((p) => ({ row: p.row, col: p.col }));
    pairs.push({
      colorId,
      start: { ...seg[0] },
      end: { ...seg[seg.length - 1] },
    });
  });

  return { size, colorCount: colors, pairs, solution };
}

export function createEmptyFlowPaths(colorCount: number): FlowPathsMap {
  const map: FlowPathsMap = {};
  for (let i = 0; i < colorCount; i += 1) {
    map[i] = [];
  }
  return map;
}

export function cloneFlowPaths(paths: FlowPathsMap): FlowPathsMap {
  const copy: FlowPathsMap = {};
  for (const [k, arr] of Object.entries(paths)) {
    copy[Number(k)] = arr.map((p) => ({ row: p.row, col: p.col }));
  }
  return copy;
}

export function getEndpointColorAt(puzzle: FlowPuzzle, pos: GridPos): number | null {
  for (const pair of puzzle.pairs) {
    if (samePos(pair.start, pos) || samePos(pair.end, pos)) return pair.colorId;
  }
  return null;
}

export function isColorConnected(puzzle: FlowPuzzle, paths: FlowPathsMap, colorId: number): boolean {
  const pair = puzzle.pairs[colorId];
  const path = paths[colorId];
  if (!pair || !path || path.length < 2) return false;
  const first = path[0];
  const last = path[path.length - 1];
  const connectsEnds =
    (samePos(first, pair.start) && samePos(last, pair.end)) ||
    (samePos(first, pair.end) && samePos(last, pair.start));
  if (!connectsEnds) return false;

  for (let i = 1; i < path.length; i += 1) {
    if (manhattan(path[i - 1], path[i]) !== 1) return false;
  }
  return true;
}

export function getFlowCoverage(puzzle: FlowPuzzle, paths: FlowPathsMap): {
  filledCells: number;
  totalCells: number;
  connectedColors: number;
} {
  const seen = new Set<string>();
  for (const pair of puzzle.pairs) {
    seen.add(posKey(pair.start));
    seen.add(posKey(pair.end));
  }
  let connectedColors = 0;
  for (let c = 0; c < puzzle.colorCount; c += 1) {
    const path = paths[c] ?? [];
    for (const p of path) {
      seen.add(posKey(p));
    }
    if (isColorConnected(puzzle, paths, c)) connectedColors += 1;
  }
  return {
    filledCells: seen.size,
    totalCells: puzzle.size * puzzle.size,
    connectedColors,
  };
}

export function isFlowSolved(puzzle: FlowPuzzle, paths: FlowPathsMap): boolean {
  const occupied = new Set<string>();
  for (let c = 0; c < puzzle.colorCount; c += 1) {
    if (!isColorConnected(puzzle, paths, c)) return false;
    const path = paths[c];
    for (const p of path) {
      if (!inBounds(p.row, p.col, puzzle.size, puzzle.size)) return false;
      const key = posKey(p);
      if (occupied.has(key)) return false;
      occupied.add(key);
    }
  }
  return occupied.size === puzzle.size * puzzle.size;
}

export function startFlowDrag(
  puzzle: FlowPuzzle,
  paths: FlowPathsMap,
  pos: GridPos,
): { activeColor: number | null; paths: FlowPathsMap } {
  const next = cloneFlowPaths(paths);
  const dotColor = getEndpointColorAt(puzzle, pos);
  if (dotColor !== null) {
    next[dotColor] = [{ ...pos }];
    return { activeColor: dotColor, paths: next };
  }

  for (let c = 0; c < puzzle.colorCount; c += 1) {
    const path = next[c] ?? [];
    const idx = path.findIndex((p) => samePos(p, pos));
    if (idx !== -1) {
      next[c] = path.slice(0, idx + 1);
      return { activeColor: c, paths: next };
    }
  }

  return { activeColor: null, paths: next };
}

function stepSingleCell(
  puzzle: FlowPuzzle,
  paths: FlowPathsMap,
  activeColor: number,
  target: GridPos,
): { paths: FlowPathsMap; changed: boolean; cutOther: boolean } {
  if (!inBounds(target.row, target.col, puzzle.size, puzzle.size)) {
    return { paths, changed: false, cutOther: false };
  }
  const curr = paths[activeColor] ?? [];
  if (curr.length === 0) return { paths, changed: false, cutOther: false };
  const head = curr[curr.length - 1];
  if (samePos(head, target)) return { paths, changed: false, cutOther: false };
  if (manhattan(head, target) !== 1) return { paths, changed: false, cutOther: false };

  const next = cloneFlowPaths(paths);
  const myPath = next[activeColor];

  // Retroceder sobre o próprio tubo encurta o caminho até o ponto tocado
  const selfIdx = myPath.findIndex((p) => samePos(p, target));
  if (selfIdx !== -1) {
    next[activeColor] = myPath.slice(0, selfIdx + 1);
    return { paths: next, changed: true, cutOther: false };
  }

  // Não estender além do ponto final já conectado da própria cor
  if (isColorConnected(puzzle, next, activeColor)) {
    return { paths, changed: false, cutOther: false };
  }

  // Bloqueado por ponto inicial/final de outra cor
  const dotColor = getEndpointColorAt(puzzle, target);
  if (dotColor !== null && dotColor !== activeColor) {
    return { paths, changed: false, cutOther: false };
  }

  // Se passar por cima do tubo de outra cor, corta o outro tubo naquela célula
  let cutOther = false;
  for (let c = 0; c < puzzle.colorCount; c += 1) {
    if (c === activeColor) continue;
    const other = next[c] ?? [];
    const hitIdx = other.findIndex((p) => samePos(p, target));
    if (hitIdx !== -1) {
      next[c] = hitIdx <= 1 ? [] : other.slice(0, hitIdx);
      cutOther = true;
    }
  }

  myPath.push({ row: target.row, col: target.col });
  return { paths: next, changed: true, cutOther };
}

export function stepFlowDrag(
  puzzle: FlowPuzzle,
  paths: FlowPathsMap,
  activeColor: number,
  target: GridPos,
): { paths: FlowPathsMap; changed: boolean; cutOther: boolean } {
  const curr = paths[activeColor] ?? [];
  if (curr.length === 0) return { paths, changed: false, cutOther: false };
  const head = curr[curr.length - 1];
  const dist = manhattan(head, target);

  if (dist === 0) return { paths, changed: false, cutOther: false };
  if (dist === 1) return stepSingleCell(puzzle, paths, activeColor, target);

  // Ponte rápida de 2 células (ex.: arrasto diagonal rápido no celular)
  if (dist === 2) {
    const candidates: GridPos[] = [];
    if (head.row !== target.row && head.col !== target.col) {
      candidates.push({ row: head.row, col: target.col }, { row: target.row, col: head.col });
    } else {
      candidates.push({
        row: (head.row + target.row) / 2,
        col: (head.col + target.col) / 2,
      });
    }
    for (const mid of candidates) {
      const s1 = stepSingleCell(puzzle, paths, activeColor, mid);
      if (!s1.changed) continue;
      const s2 = stepSingleCell(puzzle, s1.paths, activeColor, target);
      if (s2.changed) {
        return { paths: s2.paths, changed: true, cutOther: s1.cutOther || s2.cutOther };
      }
    }
  }

  return { paths, changed: false, cutOther: false };
}

export function applyFlowHint(
  puzzle: FlowPuzzle,
  paths: FlowPathsMap,
): { paths: FlowPathsMap; hintedColor: number | null } {
  let targetColor: number | null = null;
  for (let c = 0; c < puzzle.colorCount; c += 1) {
    if (!isColorConnected(puzzle, paths, c)) {
      targetColor = c;
      break;
    }
  }
  if (targetColor === null) {
    for (let c = 0; c < puzzle.colorCount; c += 1) {
      const sol = puzzle.solution[c];
      const cur = paths[c] ?? [];
      if (
        cur.length !== sol.length ||
        cur.some((p, i) => !samePos(p, sol[i]) && !samePos(p, sol[sol.length - 1 - i]))
      ) {
        targetColor = c;
        break;
      }
    }
  }

  if (targetColor === null) return { paths, hintedColor: null };

  const next = cloneFlowPaths(paths);
  const sol = puzzle.solution[targetColor].map((p) => ({ row: p.row, col: p.col }));
  const solKeys = new Set(sol.map(posKey));

  // Remove conflitos em outros tubos
  for (let c = 0; c < puzzle.colorCount; c += 1) {
    if (c === targetColor) continue;
    const other = next[c] ?? [];
    const hitIdx = other.findIndex((p) => solKeys.has(posKey(p)));
    if (hitIdx !== -1) {
      next[c] = hitIdx <= 1 ? [] : other.slice(0, hitIdx);
    }
  }

  next[targetColor] = sol;
  return { paths: next, hintedColor: targetColor };
}
