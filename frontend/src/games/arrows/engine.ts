import type { Difficulty } from '../../types/game';
import type { GridFormatMode } from '../../store/useGameStore';
import { hashSeed, mulberry32, randomInt, shuffleSeeded } from '../../utils/prng';

export type Direction = 'up' | 'down' | 'left' | 'right';

export interface Point {
  x: number;
  y: number;
}

export interface ArrowEntity {
  id: string;
  cells: Point[]; // Índice 0 = cauda, último índice = ponta (head)
  dir: Direction;
  color: string;
}

export interface ArrowsLevel {
  cols: number;
  rows: number;
  arrows: ArrowEntity[];
  difficulty: Difficulty;
  level: number;
  initialFreeCount: number;
  totalCells: number;
}

export const ARROW_INK_COLOR = '#111827';

const DIR_VECTORS: Record<Direction, Point> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

const ALL_DIRS: Direction[] = ['up', 'down', 'left', 'right'];

export function pointKey(p: Point): string {
  return `${p.x},${p.y}`;
}

export function getDirectionVector(dir: Direction): Point {
  return DIR_VECTORS[dir];
}

export function getGridDimensionsForDifficulty(
  difficulty: Difficulty,
  format: GridFormatMode = 'square',
): { cols: number; rows: number } {
  if (format === 'portrait') {
    if (difficulty === 'easy') return { cols: 10, rows: 15 };
    if (difficulty === 'normal') return { cols: 12, rows: 18 };
    if (difficulty === 'hard') return { cols: 15, rows: 22 };
    return { cols: 18, rows: 26 };
  }
  const side =
    difficulty === 'easy' ? 10 : difficulty === 'normal' ? 15 : difficulty === 'hard' ? 20 : 25;
  return { cols: side, rows: side };
}

export function getGridSizeForDifficulty(difficulty: Difficulty): number {
  return getGridDimensionsForDifficulty(difficulty, 'square').cols;
}

/**
 * Verifica se a seta pode escapar até a borda sem colidir com outras setas ou consigo mesma.
 */
export function canArrowEscape(
  arrow: ArrowEntity,
  allArrows: readonly ArrowEntity[],
  cols: number,
  rows: number,
): { canEscape: boolean; blockedAt?: Point; blockingArrowId?: string } {
  const occupied = new Map<string, string>();
  for (const other of allArrows) {
    for (const c of other.cells) {
      occupied.set(pointKey(c), other.id);
    }
  }
  for (const c of arrow.cells) {
    occupied.set(pointKey(c), arrow.id);
  }

  const head = arrow.cells[arrow.cells.length - 1];
  const vec = DIR_VECTORS[arrow.dir];
  let cx = head.x + vec.x;
  let cy = head.y + vec.y;

  while (cx >= 0 && cx < cols && cy >= 0 && cy < rows) {
    const key = `${cx},${cy}`;
    const blockerId = occupied.get(key);
    if (blockerId !== undefined) {
      return {
        canEscape: false,
        blockedAt: { x: cx, y: cy },
        blockingArrowId: blockerId,
      };
    }
    cx += vec.x;
    cy += vec.y;
  }

  return { canEscape: true };
}

/**
 * Resolve o tabuleiro iterativamente removendo setas cujo caminho esteja livre.
 */
export function solveArrows(
  arrows: readonly ArrowEntity[],
  cols: number,
  rows: number,
): { solvable: boolean; order: string[] } {
  // Usa matriz plana para performance O(N * A) rápida mesmo em 25x25
  const owner = new Int32Array(cols * rows).fill(-1);
  arrows.forEach((arrow, idx) => {
    for (const c of arrow.cells) {
      owner[c.y * cols + c.x] = idx;
    }
  });

  const active = new Uint8Array(arrows.length).fill(1);
  const order: string[] = [];

  while (order.length < arrows.length) {
    let removedOne = false;
    for (let i = 0; i < arrows.length; i += 1) {
      if (!active[i]) continue;
      const arrow = arrows[i];
      const head = arrow.cells[arrow.cells.length - 1];
      const vec = DIR_VECTORS[arrow.dir];
      let cx = head.x + vec.x;
      let cy = head.y + vec.y;
      let blocked = false;

      while (cx >= 0 && cx < cols && cy >= 0 && cy < rows) {
        const occ = owner[cy * cols + cx];
        if (occ !== -1) {
          blocked = true;
          break;
        }
        cx += vec.x;
        cy += vec.y;
      }

      if (!blocked) {
        active[i] = 0;
        for (const c of arrow.cells) {
          owner[c.y * cols + c.x] = -1;
        }
        order.push(arrow.id);
        removedOne = true;
      }
    }
    if (!removedOne) {
      return { solvable: false, order };
    }
  }

  return { solvable: true, order };
}

/**
 * Conta quantas setas estão livres neste exato momento.
 */
export function countFreeArrows(
  arrows: readonly ArrowEntity[],
  cols: number,
  rows: number,
): number {
  let count = 0;
  for (const a of arrows) {
    if (canArrowEscape(a, arrows, cols, rows).canEscape) {
      count += 1;
    }
  }
  return count;
}

/**
 * Retorna o ID de uma seta livre para o sistema de dicas.
 */
export function getHintArrow(
  arrows: readonly ArrowEntity[],
  cols: number,
  rows: number,
): string | null {
  const owner = new Int32Array(cols * rows).fill(-1);
  arrows.forEach((a, idx) => {
    for (const c of a.cells) owner[c.y * cols + c.x] = idx;
  });

  const isFree = (idx: number, removedIdx = -1): boolean => {
    const a = arrows[idx];
    const head = a.cells[a.cells.length - 1];
    const vec = DIR_VECTORS[a.dir];
    let cx = head.x + vec.x;
    let cy = head.y + vec.y;
    while (cx >= 0 && cx < cols && cy >= 0 && cy < rows) {
      const occ = owner[cy * cols + cx];
      if (occ !== -1 && occ !== removedIdx) return false;
      cx += vec.x;
      cy += vec.y;
    }
    return true;
  };

  const freeIndices: number[] = [];
  for (let i = 0; i < arrows.length; i += 1) {
    if (isFree(i)) freeIndices.push(i);
  }
  if (freeIndices.length === 0) return null;

  let bestId = arrows[freeIndices[0]].id;
  let bestScore = -1;

  for (const candIdx of freeIndices) {
    let newlyFree = 0;
    for (let j = 0; j < arrows.length; j += 1) {
      if (j === candIdx) continue;
      if (isFree(j, candIdx)) newlyFree += 1;
    }
    if (newlyFree > bestScore) {
      bestScore = newlyFree;
      bestId = arrows[candIdx].id;
    }
  }

  return bestId;
}

interface LevelGenConfig {
  cols: number;
  rows: number;
  minLen: number;
  maxLen: number;
  turnBias: number;
  targetInitialFreeMin: number;
  targetInitialFreeMax: number;
}

function getLevelConfig(
  difficulty: Difficulty,
  level: number,
  format: GridFormatMode = 'square',
): LevelGenConfig {
  const { cols, rows } = getGridDimensionsForDifficulty(difficulty, format);
  if (difficulty === 'easy') {
    const maxFree = Math.max(7, 13 - Math.floor((level - 1) * 0.25));
    return {
      cols,
      rows,
      minLen: 3,
      maxLen: 6,
      turnBias: 0.48,
      targetInitialFreeMin: Math.max(5, maxFree - 4),
      targetInitialFreeMax: maxFree,
    };
  }
  if (difficulty === 'normal') {
    const maxFree = Math.max(4, 7 - Math.floor((level - 1) * 0.15));
    return {
      cols,
      rows,
      minLen: 4,
      maxLen: 8,
      turnBias: 0.64,
      targetInitialFreeMin: Math.max(3, maxFree - 2),
      targetInitialFreeMax: maxFree,
    };
  }
  if (difficulty === 'hard') {
    return {
      cols,
      rows,
      minLen: 5,
      maxLen: 11,
      turnBias: 0.78,
      targetInitialFreeMin: 2,
      targetInitialFreeMax: Math.max(2, 4 - Math.floor((level - 1) * 0.1)),
    };
  }
  // extraHard: grade máxima com funil extremo (1 a 2 saídas iniciais livres)
  return {
    cols,
    rows,
    minLen: 6,
    maxLen: 14,
    turnBias: 0.86,
    targetInitialFreeMin: 1,
    targetInitialFreeMax: 2,
  };
}

/**
 * Gera um nível 100% preenchido (todos os cols*rows pontos ocupados) e 100% solúvel
 * usando Forward-Peeling com heurística de Warnsdorff e controle do funil de saídas livres.
 */
export function generateArrowsLevel(
  difficulty: Difficulty,
  level: number,
  format: GridFormatMode = 'square',
): ArrowsLevel {
  const config = getLevelConfig(difficulty, level, format);
  const cols = config.cols;
  const rows = config.rows;
  const totalCells = cols * rows;

  const freeNeighborCount = (owner: Int32Array, x: number, y: number): number => {
    let deg = 0;
    if (x > 0 && owner[y * cols + (x - 1)] === -1) deg += 1;
    if (x + 1 < cols && owner[y * cols + (x + 1)] === -1) deg += 1;
    if (y > 0 && owner[(y - 1) * cols + x] === -1) deg += 1;
    if (y + 1 < rows && owner[(y + 1) * cols + x] === -1) deg += 1;
    return deg;
  };

  for (let attempt = 0; attempt < 40; attempt += 1) {
    const seedStr =
      format === 'square'
        ? `arrows-v2:${difficulty}:${level}:${attempt}`
        : `arrows-v2:${format}:${difficulty}:${level}:${attempt}`;
    const rng = mulberry32(hashSeed(seedStr));
    // owner[idx] = -1 significa célula ainda não atribuída; >= 0 significa índice da seta dona
    const owner = new Int32Array(totalCells).fill(-1);
    const arrows: ArrowEntity[] = [];
    let remainingCount = totalCells;
    let initialFreeCount = 0;

    while (remainingCount > 0) {
      const candidates: {
        headIdx: number;
        neckIdx: number;
        dir: Direction;
        blockedByEarlier: boolean;
        maxBlockerStep: number;
        score: number;
      }[] = [];

      for (let y = 0; y < rows; y += 1) {
        for (let x = 0; x < cols; x += 1) {
          const headIdx = y * cols + x;
          if (owner[headIdx] !== -1) continue;

          for (const dir of ALL_DIRS) {
            const vec = DIR_VECTORS[dir];
            const nx = x - vec.x;
            const ny = y - vec.y;
            if (nx < 0 || nx >= cols || ny < 0 || ny >= rows) continue;
            const neckIdx = ny * cols + nx;
            if (owner[neckIdx] !== -1) continue;

            // Verifica se o raio de saída até a borda passa SOMENTE por células já removidas (owner >= 0)
            let rx = x + vec.x;
            let ry = y + vec.y;
            let valid = true;
            let maxBlockerStep = -1;

            while (rx >= 0 && rx < cols && ry >= 0 && ry < rows) {
              const occ = owner[ry * cols + rx];
              if (occ === -1) {
                valid = false;
                break;
              }
              if (occ > maxBlockerStep) {
                maxBlockerStep = occ;
              }
              rx += vec.x;
              ry += vec.y;
            }

            if (!valid) continue;

            const blockedByEarlier = maxBlockerStep >= 0;
            let score = rng() * 3;

            if (!blockedByEarlier) {
              // Seta aponta direto para fora sem depender de nenhuma seta anterior
              if (initialFreeCount < config.targetInitialFreeMin) {
                score += 65;
              } else if (initialFreeCount < config.targetInitialFreeMax) {
                score += difficulty === 'easy' ? 28 : 4;
              } else {
                // Acima do teto: penaliza fortemente para forçar cadeias dependentes
                score -= difficulty === 'easy' ? 15 : 140;
              }
            } else {
              // Depende de setas já removidas: quanto mais recente a dependência, mais profundo o funil
              const recencyBonus = arrows.length > 0 ? (maxBlockerStep / arrows.length) * 35 : 0;
              score += (difficulty === 'easy' ? 12 : 48) + recencyBonus;
            }

            // Bônus se a ponta ou pescoço estiverem em canto/folha para fechar bem a grade
            const neckDeg = freeNeighborCount(owner, nx, ny);
            if (neckDeg <= 2) score += 8;

            candidates.push({
              headIdx,
              neckIdx,
              dir,
              blockedByEarlier,
              maxBlockerStep,
              score,
            });
          }
        }
      }

      if (candidates.length === 0) break;

      candidates.sort((a, b) => b.score - a.score);
      const topPoolSize = Math.min(6, candidates.length);
      const chosenHead = candidates[Math.floor(rng() * topPoolSize)];

      const headPt: Point = {
        x: chosenHead.headIdx % cols,
        y: Math.floor(chosenHead.headIdx / cols),
      };
      const neckPt: Point = {
        x: chosenHead.neckIdx % cols,
        y: Math.floor(chosenHead.neckIdx / cols),
      };

      const stepId = arrows.length;
      owner[chosenHead.headIdx] = stepId;
      owner[chosenHead.neckIdx] = stepId;
      remainingCount -= 2;

      const bodyFromHead: Point[] = [headPt, neckPt];
      const desiredLen = randomInt(rng, config.minLen, config.maxLen);
      let prevDx = neckPt.x - headPt.x;
      let prevDy = neckPt.y - headPt.y;

      while (bodyFromHead.length < desiredLen) {
        const curr = bodyFromHead[bodyFromHead.length - 1];
        const neighbors: {
          pt: Point;
          dx: number;
          dy: number;
          isTurn: boolean;
          deg: number;
          createsDeadEnd: boolean;
        }[] = [];

        for (const d of ALL_DIRS) {
          const dv = DIR_VECTORS[d];
          const nx = curr.x + dv.x;
          const ny = curr.y + dv.y;
          if (nx < 0 || nx >= cols || ny < 0 || ny >= rows) continue;
          const nIdx = ny * cols + nx;
          if (owner[nIdx] !== -1) continue;

          // Calcula grau de Warnsdorff e se criaria célula isolada ao lado
          const deg = freeNeighborCount(owner, nx, ny);
          let createsDeadEnd = false;
          for (const od of ALL_DIRS) {
            const odv = DIR_VECTORS[od];
            const ox = curr.x + odv.x;
            const oy = curr.y + odv.y;
            if (ox === nx && oy === ny) continue;
            if (ox < 0 || ox >= cols || oy < 0 || oy >= rows) continue;
            if (owner[oy * cols + ox] === -1 && freeNeighborCount(owner, ox, oy) === 0) {
              createsDeadEnd = true;
            }
          }

          neighbors.push({
            pt: { x: nx, y: ny },
            dx: dv.x,
            dy: dv.y,
            isTurn: dv.x !== prevDx || dv.y !== prevDy,
            deg,
            createsDeadEnd,
          });
        }

        if (neighbors.length === 0) break;

        // Prioriza vizinhos de menor grau (folhas = 0 ou 1) para não deixar buracos 1x1 na grade
        neighbors.sort((a, b) => {
          if (a.createsDeadEnd !== b.createsDeadEnd) return a.createsDeadEnd ? 1 : -1;
          if (a.deg === 0 && b.deg !== 0) return -1;
          if (b.deg === 0 && a.deg !== 0) return 1;
          if (a.deg !== b.deg) return a.deg - b.deg;
          const wantTurn = rng() < config.turnBias;
          if (a.isTurn !== b.isTurn) return (a.isTurn === wantTurn ? -1 : 1);
          return 0;
        });

        // Pequena variação quando há empate no menor grau
        const bestDeg = neighbors[0].deg;
        const tied = neighbors.filter((n) => n.deg === bestDeg && !n.createsDeadEnd);
        const pickPool = tied.length > 0 ? tied : [neighbors[0]];
        const wantTurn = rng() < config.turnBias;
        const turnFiltered = pickPool.filter((n) => n.isTurn === wantTurn);
        const finalPool = turnFiltered.length > 0 ? turnFiltered : pickPool;
        const picked = finalPool[Math.floor(rng() * finalPool.length)];

        owner[picked.pt.y * cols + picked.pt.x] = stepId;
        remainingCount -= 1;
        bodyFromHead.push(picked.pt);
        prevDx = picked.dx;
        prevDy = picked.dy;
      }

      if (!chosenHead.blockedByEarlier) {
        initialFreeCount += 1;
      }

      arrows.push({
        id: `arrow-${stepId + 1}`,
        cells: [...bodyFromHead].reverse(),
        dir: chosenHead.dir,
        color: ARROW_INK_COLOR,
      });
    }

    // Absorção garantida de eventuais células residuais conectadas a caudas existentes
    // Pela prova de Forward-Peeling, nenhuma seta (anterior ou posterior) teve seu raio passando
    // por células que permaneceram com owner === -1, preservando 100% da solvabilidade!
    if (remainingCount > 0) {
      let absorbedAny = true;
      while (remainingCount > 0 && absorbedAny) {
        absorbedAny = false;
        for (let idx = 0; idx < arrows.length && remainingCount > 0; idx += 1) {
          const arrow = arrows[idx];
          const tail = arrow.cells[0];
          const adjOptions: Point[] = [];
          for (const d of ALL_DIRS) {
            const dv = DIR_VECTORS[d];
            const ax = tail.x + dv.x;
            const ay = tail.y + dv.y;
            if (ax < 0 || ax >= cols || ay < 0 || ay >= rows) continue;
            if (owner[ay * cols + ax] === -1) {
              adjOptions.push({ x: ax, y: ay });
            }
          }
          if (adjOptions.length > 0) {
            adjOptions.sort(
              (a, b) => freeNeighborCount(owner, a.x, a.y) - freeNeighborCount(owner, b.x, b.y),
            );
            const chosen = adjOptions[0];
            owner[chosen.y * cols + chosen.x] = idx;
            arrow.cells.unshift(chosen);
            remainingCount -= 1;
            absorbedAny = true;
          }
        }
      }
    }

    if (remainingCount === 0) {
      const actualFree = countFreeArrows(arrows, cols, rows);
      // Em Difícil/Extra-Difícil, evita gerações acidentalmente fáceis demais quando houver tentativas disponíveis
      const freeTooHigh =
        attempt < 24 &&
        ((difficulty === 'extraHard' && actualFree > 4) ||
          (difficulty === 'hard' && actualFree > 7));
      if (freeTooHigh) continue;

      const check = solveArrows(arrows, cols, rows);
      if (check.solvable) {
        // Embaralha apenas a ordem do array para não revelar a ordem de solução no DOM
        const shuffledArrows = shuffleSeeded(arrows, rng);
        return {
          cols,
          rows,
          arrows: shuffledArrows,
          difficulty,
          level,
          initialFreeCount: actualFree,
          totalCells,
        };
      }
    }
  }

  // Fallback construtivo garantido (grade 100% preenchida por tiras retas paralelas sempre solúveis)
  const fallback: ArrowEntity[] = [];
  let idxCounter = 0;
  for (let y = 0; y < rows; y += 1) {
    const half = Math.floor(cols / 2);
    const leftCells: Point[] = [];
    for (let x = half - 1; x >= 0; x -= 1) leftCells.push({ x, y });
    fallback.push({
      id: `arrow-${++idxCounter}`,
      cells: leftCells,
      dir: 'left',
      color: ARROW_INK_COLOR,
    });
    const rightCells: Point[] = [];
    for (let x = half; x < cols; x += 1) rightCells.push({ x, y });
    fallback.push({
      id: `arrow-${++idxCounter}`,
      cells: rightCells,
      dir: 'right',
      color: ARROW_INK_COLOR,
    });
  }

  return {
    cols,
    rows,
    arrows: fallback,
    difficulty,
    level,
    initialFreeCount: countFreeArrows(fallback, cols, rows),
    totalCells,
  };
}
