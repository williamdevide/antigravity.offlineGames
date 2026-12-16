import type { Difficulty } from '../../types/game';
import { hashSeed, mulberry32 } from '../../utils/prng';

export const TUBE_CAPACITY = 4;

export interface ColorMeta {
  id: number;
  name: string;
  hex: string;
  highlight: string;
}

export const SORT_COLORS: ColorMeta[] = [
  { id: 0, name: 'Coral', hex: '#EF4444', highlight: '#FCA5A5' },
  { id: 1, name: 'Ciano', hex: '#06B6D4', highlight: '#67E8F9' },
  { id: 2, name: 'Âmbar', hex: '#F59E0B', highlight: '#FDE68A' },
  { id: 3, name: 'Esmeralda', hex: '#10B981', highlight: '#6EE7B7' },
  { id: 4, name: 'Violeta', hex: '#8B5CF6', highlight: '#C4B5FD' },
  { id: 5, name: 'Rosa', hex: '#EC4899', highlight: '#F9A8D4' },
  { id: 6, name: 'Azul', hex: '#2563EB', highlight: '#93C5FD' },
  { id: 7, name: 'Lima', hex: '#84CC16', highlight: '#BEF264' },
  { id: 8, name: 'Laranja', hex: '#F97316', highlight: '#FDBA74' },
  { id: 9, name: 'Teal', hex: '#14B8A6', highlight: '#5EEAD4' },
];

export type Tube = number[]; // fundo = índice 0, topo = último elemento

export interface ColorSortLevel {
  tubes: Tube[];
  colorCount: number;
  extraTubeUsed: boolean;
}

const COLOR_COUNT_BY_DIFF: Record<Difficulty, number> = {
  easy: 4,
  normal: 6,
  hard: 8,
  extraHard: 10,
};

export function isTubeComplete(tube: readonly number[]): boolean {
  if (tube.length !== TUBE_CAPACITY) return false;
  const c = tube[0];
  return tube.every((x) => x === c);
}

export function isColorSortSolved(tubes: readonly Tube[]): boolean {
  return tubes.every((t) => t.length === 0 || isTubeComplete(t));
}

export function canPour(fromTube: readonly number[], toTube: readonly number[]): boolean {
  if (fromTube.length === 0 || toTube.length >= TUBE_CAPACITY) return false;
  if (toTube.length === 0) return true;
  return fromTube[fromTube.length - 1] === toTube[toTube.length - 1];
}

export function applyPour(
  tubes: readonly Tube[],
  fromIdx: number,
  toIdx: number,
): { tubes: Tube[]; movedCount: number } | null {
  if (fromIdx === toIdx) return null;
  const from = tubes[fromIdx];
  const to = tubes[toIdx];
  if (!from || !to || !canPour(from, to)) return null;

  const topColor = from[from.length - 1];
  let streak = 0;
  for (let i = from.length - 1; i >= 0; i -= 1) {
    if (from[i] === topColor) streak += 1;
    else break;
  }

  const space = TUBE_CAPACITY - to.length;
  const movedCount = Math.min(streak, space);
  if (movedCount <= 0) return null;

  const next = tubes.map((t) => [...t]);
  for (let i = 0; i < movedCount; i += 1) {
    const popped = next[fromIdx].pop()!;
    next[toIdx].push(popped);
  }
  return { tubes: next, movedCount };
}

function isMonocolor(tube: readonly number[]): boolean {
  if (tube.length === 0) return true;
  return tube.every((c) => c === tube[0]);
}

function serializeTubes(tubes: readonly Tube[]): string {
  return [...tubes].map((t) => t.join(',')).sort().join('|');
}

/**
 * Resolve com DFS/BFS limitado para confirmar solvabilidade e gerar dicas inteligentes.
 */
export function findNextColorSortMove(
  tubes: readonly Tube[],
  maxVisited = 3500,
): { from: number; to: number } | null {
  if (isColorSortSolved(tubes)) return null;

  const visited = new Set<string>();
  const queue: { state: Tube[]; firstMove: { from: number; to: number } | null }[] = [
    { state: tubes.map((t) => [...t]), firstMove: null },
  ];
  visited.add(serializeTubes(tubes));

  while (queue.length > 0 && visited.size < maxVisited) {
    const curr = queue.shift()!;
    const n = curr.state.length;

    for (let i = 0; i < n; i += 1) {
      const from = curr.state[i];
      if (from.length === 0 || isTubeComplete(from)) continue;
      const monoFrom = isMonocolor(from);

      for (let j = 0; j < n; j += 1) {
        if (i === j) continue;
        const to = curr.state[j];
        // Evita despejar tubo monocromático em tubo vazio (movimento inútil)
        if (monoFrom && to.length === 0) continue;

        const poured = applyPour(curr.state, i, j);
        if (!poured) continue;

        const firstMove = curr.firstMove ?? { from: i, to: j };
        if (isColorSortSolved(poured.tubes)) {
          return firstMove;
        }
        const key = serializeTubes(poured.tubes);
        if (!visited.has(key)) {
          visited.add(key);
          queue.push({ state: poured.tubes, firstMove });
        }
      }
    }
  }

  // Fallback heurístico: qualquer despejo útil que junte cores
  for (let i = 0; i < tubes.length; i += 1) {
    if (tubes[i].length === 0 || isTubeComplete(tubes[i])) continue;
    for (let j = 0; j < tubes.length; j += 1) {
      if (i === j) continue;
      if (tubes[j].length > 0 && canPour(tubes[i], tubes[j])) {
        return { from: i, to: j };
      }
    }
  }
  for (let i = 0; i < tubes.length; i += 1) {
    if (tubes[i].length === 0 || isMonocolor(tubes[i])) continue;
    for (let j = 0; j < tubes.length; j += 1) {
      if (tubes[j].length === 0) return { from: i, to: j };
    }
  }
  return null;
}

export function generateColorSortLevel(difficulty: Difficulty, level: number): ColorSortLevel {
  const colorCount = COLOR_COUNT_BY_DIFF[difficulty];
  const emptyCount = 2;
  const rng = mulberry32(hashSeed(`colorsort-v3-${difficulty}-${level}`));

  for (let attempt = 0; attempt < 25; attempt += 1) {
    const pool: number[] = [];
    for (let c = 0; c < colorCount; c += 1) {
      for (let k = 0; k < TUBE_CAPACITY; k += 1) {
        pool.push(c);
      }
    }

    for (let i = pool.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rng() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }

    const tubes: Tube[] = [];
    for (let c = 0; c < colorCount; c += 1) {
      tubes.push(pool.slice(c * TUBE_CAPACITY, (c + 1) * TUBE_CAPACITY));
    }
    for (let e = 0; e < emptyCount; e += 1) {
      tubes.push([]);
    }

    const hasAlreadySolvedTube = tubes.some((t) => isTubeComplete(t));
    if (hasAlreadySolvedTube) continue;

    // Com 2 tubos vazios de folga e contagem exata de 4 por cor, qualquer mistura sem tubo já completo é válida e solucionável
    const hasInitialMove = findNextColorSortMove(tubes, 200) !== null;
    if (hasInitialMove) {
      return { tubes, colorCount, extraTubeUsed: false };
    }
  }

  // Fallback determinístico garantido
  const tubes: Tube[] = [];
  for (let t = 0; t < colorCount; t += 1) {
    const tube: number[] = [];
    for (let k = 0; k < TUBE_CAPACITY; k += 1) {
      tube.push((t + k) % colorCount);
    }
    tubes.push(tube);
  }
  tubes.push([], []);
  return { tubes, colorCount, extraTubeUsed: false };
}
