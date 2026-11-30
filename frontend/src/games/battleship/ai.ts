import type { Difficulty } from '../../types/game';
import { cellKey, getBoardDims, type BattleshipBoard } from './engine';

export interface AiPoint {
  x: number;
  y: number;
}

const CARDINAL_DELTAS: AiPoint[] = [
  { x: 1, y: 0 },
  { x: -1, y: 0 },
  { x: 0, y: 1 },
  { x: 0, y: -1 },
];

function getActiveHitCells(board: BattleshipBoard): AiPoint[] {
  const sunkSet = new Set<string>();
  for (const ship of board.ships) {
    if (ship.sunk) {
      for (const c of ship.cells) {
        sunkSet.add(cellKey(c.x, c.y));
      }
    }
  }

  const hits: AiPoint[] = [];
  for (const [key, state] of Object.entries(board.shots)) {
    if (state === 'hit' && !sunkSet.has(key)) {
      const [xs, ys] = key.split(',');
      hits.push({ x: Number(xs), y: Number(ys) });
    }
  }
  return hits;
}

function getUnfiredCells(board: BattleshipBoard): AiPoint[] {
  const { cols, rows } = getBoardDims(board);
  const list: AiPoint[] = [];
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      if (!board.shots[cellKey(x, y)]) {
        list.push({ x, y });
      }
    }
  }
  return list;
}

function chooseAdjacentHuntShot(
  board: BattleshipBoard,
  activeHits: AiPoint[],
  rng: () => number,
): AiPoint | null {
  if (activeHits.length === 0) return null;
  const { cols, rows } = getBoardDims(board);

  if (activeHits.length >= 2) {
    const prioritized: AiPoint[] = [];
    for (const h of activeHits) {
      const hasHorizontalNeighbor = activeHits.some((o) => o.y === h.y && Math.abs(o.x - h.x) === 1);
      const hasVerticalNeighbor = activeHits.some((o) => o.x === h.x && Math.abs(o.y - h.y) === 1);

      if (hasHorizontalNeighbor) {
        for (const dx of [-1, 1]) {
          const nx = h.x + dx;
          if (nx >= 0 && nx < cols && !board.shots[cellKey(nx, h.y)]) {
            prioritized.push({ x: nx, y: h.y });
          }
        }
      }
      if (hasVerticalNeighbor) {
        for (const dy of [-1, 1]) {
          const ny = h.y + dy;
          if (ny >= 0 && ny < rows && !board.shots[cellKey(h.x, ny)]) {
            prioritized.push({ x: h.x, y: ny });
          }
        }
      }
    }
    if (prioritized.length > 0) {
      return prioritized[Math.floor(rng() * prioritized.length)];
    }
  }

  const candidates: AiPoint[] = [];
  for (const h of activeHits) {
    for (const d of CARDINAL_DELTAS) {
      const nx = h.x + d.x;
      const ny = h.y + d.y;
      if (nx >= 0 && nx < cols && ny >= 0 && ny < rows && !board.shots[cellKey(nx, ny)]) {
        candidates.push({ x: nx, y: ny });
      }
    }
  }

  if (candidates.length === 0) return null;
  return candidates[Math.floor(rng() * candidates.length)];
}

/**
 * Mapa de calor probabilístico rápido (array plano) para grades quadradas ou retangulares até 18x26 / 25x25.
 */
function chooseHeatmapShot(
  board: BattleshipBoard,
  activeHits: AiPoint[],
  rng: () => number,
  admiralMode: boolean,
): AiPoint {
  const { cols, rows } = getBoardDims(board);
  const total = cols * rows;
  const scores = new Float64Array(total);
  const blocked = new Uint8Array(total);
  const fired = new Uint8Array(total);
  const isActiveHit = new Uint8Array(total);

  for (const [k, v] of Object.entries(board.shots)) {
    const [xs, ys] = k.split(',');
    const idx = Number(ys) * cols + Number(xs);
    fired[idx] = 1;
    if (v === 'miss') blocked[idx] = 1;
  }
  for (const ship of board.ships) {
    if (ship.sunk) {
      for (const c of ship.cells) {
        blocked[c.y * cols + c.x] = 1;
      }
    }
  }
  for (const h of activeHits) {
    isActiveHit[h.y * cols + h.x] = 1;
  }

  const remainingLengths = board.ships.filter((s) => !s.sunk).map((s) => s.length);
  const lengthCounts = new Map<number, number>();
  for (const len of remainingLengths) {
    lengthCounts.set(len, (lengthCounts.get(len) ?? 0) + 1);
  }
  const hasActiveHits = activeHits.length > 0;

  // Agrupa por comprimento distinto para escalar frotas grandes (até 16 navios) sem perda de velocidade
  for (const [len, count] of lengthCounts.entries()) {
    // Horizontal
    for (let y = 0; y < rows; y += 1) {
      for (let x = 0; x <= cols - len; x += 1) {
        let valid = true;
        let matchedHits = 0;
        for (let i = 0; i < len; i += 1) {
          const idx = y * cols + (x + i);
          if (blocked[idx]) {
            valid = false;
            break;
          }
          if (isActiveHit[idx]) matchedHits += 1;
        }
        if (!valid) continue;
        if (hasActiveHits && matchedHits === 0) continue;

        const baseWeight = hasActiveHits
          ? admiralMode
            ? 40 * matchedHits * matchedHits * matchedHits
            : 16 * matchedHits * matchedHits
          : 1;
        const weight = baseWeight * count;

        for (let i = 0; i < len; i += 1) {
          const idx = y * cols + (x + i);
          if (!fired[idx]) scores[idx] += weight;
        }
      }
    }

    // Vertical
    for (let y = 0; y <= rows - len; y += 1) {
      for (let x = 0; x < cols; x += 1) {
        let valid = true;
        let matchedHits = 0;
        for (let i = 0; i < len; i += 1) {
          const idx = (y + i) * cols + x;
          if (blocked[idx]) {
            valid = false;
            break;
          }
          if (isActiveHit[idx]) matchedHits += 1;
        }
        if (!valid) continue;
        if (hasActiveHits && matchedHits === 0) continue;

        const baseWeight = hasActiveHits
          ? admiralMode
            ? 40 * matchedHits * matchedHits * matchedHits
            : 16 * matchedHits * matchedHits
          : 1;
        const weight = baseWeight * count;

        for (let i = 0; i < len; i += 1) {
          const idx = (y + i) * cols + x;
          if (!fired[idx]) scores[idx] += weight;
        }
      }
    }
  }

  const minShipLen = remainingLengths.length > 0 ? Math.min(...remainingLengths) : 2;
  const maxShipLen = remainingLengths.length > 0 ? Math.max(...remainingLengths) : 2;
  // No modo Almirante (Extra-Difícil), durante a busca sem acertos usa passo diagonal espaçado inteligente
  const searchStride = admiralMode && maxShipLen >= 4 ? 3 : minShipLen;

  let bestScore = -1;
  let bestCells: AiPoint[] = [];

  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      const idx = y * cols + x;
      if (fired[idx]) continue;

      let cellScore = scores[idx];
      if (admiralMode && !hasActiveHits) {
        // Reforça contraste probabilístico no mapa de calor e paridade diagonal
        cellScore = cellScore * cellScore;
        if ((x + y) % searchStride === 0) {
          cellScore *= 1.65;
        }
      } else if (!hasActiveHits && (x + y) % minShipLen === 0) {
        cellScore *= 1.35;
      }

      if (admiralMode && hasActiveHits) {
        // Bônus extra se estiver alinhado a 2+ acertos consecutivos
        for (const d of CARDINAL_DELTAS) {
          const nx = x + d.x;
          const ny = y + d.y;
          const nx2 = x + d.x * 2;
          const ny2 = y + d.y * 2;
          if (
            nx >= 0 &&
            nx < cols &&
            ny >= 0 &&
            ny < rows &&
            isActiveHit[ny * cols + nx] &&
            nx2 >= 0 &&
            nx2 < cols &&
            ny2 >= 0 &&
            ny2 < rows &&
            isActiveHit[ny2 * cols + nx2]
          ) {
            cellScore *= 2.8;
            break;
          }
        }
      }

      if (cellScore > bestScore + 1e-6) {
        bestScore = cellScore;
        bestCells = [{ x, y }];
      } else if (Math.abs(cellScore - bestScore) <= 1e-6) {
        bestCells.push({ x, y });
      }
    }
  }

  if (bestCells.length > 0) {
    return bestCells[Math.floor(rng() * bestCells.length)];
  }
  const fallback = getUnfiredCells(board);
  return fallback[Math.floor(rng() * fallback.length)];
}

/**
 * Escolhe o próximo disparo da IA conforme dificuldade (Fácil, Médio, Difícil, Extra-Difícil) e nível.
 */
export function chooseAiShot(
  playerBoard: BattleshipBoard,
  difficulty: Difficulty,
  level: number,
  rng: () => number = Math.random,
): AiPoint {
  const unfired = getUnfiredCells(playerBoard);
  if (unfired.length === 0) return { x: 0, y: 0 };

  const activeHits = getActiveHitCells(playerBoard);

  if (difficulty === 'easy') {
    const huntChance = Math.min(0.45, (level - 1) * 0.06);
    if (activeHits.length > 0 && rng() < huntChance) {
      const target = chooseAdjacentHuntShot(playerBoard, activeHits, rng);
      if (target) return target;
    }
    return unfired[Math.floor(rng() * unfired.length)];
  }

  if (difficulty === 'normal') {
    const huntTarget = chooseAdjacentHuntShot(playerBoard, activeHits, rng);
    if (huntTarget) return huntTarget;

    const parityChance = Math.min(0.8, 0.35 + (level - 1) * 0.06);
    if (rng() < parityChance) {
      const parityCells = unfired.filter((c) => (c.x + c.y) % 2 === 0);
      if (parityCells.length > 0) {
        return parityCells[Math.floor(rng() * parityCells.length)];
      }
    }
    return unfired[Math.floor(rng() * unfired.length)];
  }

  if (difficulty === 'hard') {
    return chooseHeatmapShot(playerBoard, activeHits, rng, false);
  }

  // Extra-Difícil: IA Almirante
  return chooseHeatmapShot(playerBoard, activeHits, rng, true);
}
