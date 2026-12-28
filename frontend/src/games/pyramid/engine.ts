import type { Difficulty } from '../../types/game';
import { hashSeed } from '../../utils/prng.ts';
import { createStandardDeck, type PlayingCardData } from '../shared/cardEngine.ts';

export type PyramidTarget =
  | { zone: 'pyramid'; row: number; col: number }
  | { zone: 'stock' }
  | { zone: 'waste' };

export interface PyramidDifficultyConfig {
  maxRecycles: number;
  targetMoves: number;
}

export interface PyramidSnapshot {
  pyramid: (PlayingCardData | null)[][];
  stock: PlayingCardData[];
  waste: PlayingCardData[];
  recyclesUsed: number;
  removedCount: number;
  score: number;
}

export interface PyramidState {
  pyramid: (PlayingCardData | null)[][];
  stock: PlayingCardData[];
  waste: PlayingCardData[];
  maxRecycles: number;
  recyclesUsed: number;
  removedCount: number;
  moves: number;
  score: number;
  targetMoves: number;
  difficulty: Difficulty;
  level: number;
  history: PyramidSnapshot[];
}

export type PyramidHint =
  | { type: 'king'; target: PyramidTarget }
  | { type: 'pair'; a: PyramidTarget; b: PyramidTarget }
  | { type: 'draw' }
  | { type: 'recycle' };

const PYRAMID_CONFIG: Record<Difficulty, PyramidDifficultyConfig> = {
  easy: { maxRecycles: 4, targetMoves: 48 },
  normal: { maxRecycles: 3, targetMoves: 42 },
  hard: { maxRecycles: 2, targetMoves: 38 },
  extraHard: { maxRecycles: 1, targetMoves: 34 },
};

export function getPyramidConfig(difficulty: Difficulty): PyramidDifficultyConfig {
  return PYRAMID_CONFIG[difficulty];
}

function clonePyramid(
  pyramid: readonly (readonly (PlayingCardData | null)[])[],
): (PlayingCardData | null)[][] {
  return pyramid.map((row) => row.map((c) => (c ? { ...c } : null)));
}

function cloneCards(cards: readonly PlayingCardData[]): PlayingCardData[] {
  return cards.map((c) => ({ ...c }));
}

function takeSnapshot(state: PyramidState): PyramidSnapshot {
  return {
    pyramid: clonePyramid(state.pyramid),
    stock: cloneCards(state.stock),
    waste: cloneCards(state.waste),
    recyclesUsed: state.recyclesUsed,
    removedCount: state.removedCount,
    score: state.score,
  };
}

function buildPyramidLayout(seed: number): {
  pyramid: (PlayingCardData | null)[][];
  stock: PlayingCardData[];
} {
  const deck = createStandardDeck(seed, true);
  const pyramid: (PlayingCardData | null)[][] = [];
  let cursor = 0;

  for (let row = 0; row < 7; row += 1) {
    const rowCards: (PlayingCardData | null)[] = [];
    for (let col = 0; col <= row; col += 1) {
      rowCards.push({ ...deck[cursor], faceUp: true });
      cursor += 1;
    }
    pyramid.push(rowCards);
  }

  const stock = deck.slice(cursor).map((c) => ({ ...c, faceUp: true }));
  return { pyramid, stock };
}

function hasImmediateBaseMove(pyramid: (PlayingCardData | null)[][]): boolean {
  const base = pyramid[6];
  for (let i = 0; i < base.length; i += 1) {
    const a = base[i];
    if (!a) continue;
    if (a.rank === 13) return true;
    for (let j = i + 1; j < base.length; j += 1) {
      const b = base[j];
      if (b && a.rank + b.rank === 13) return true;
    }
  }
  return false;
}

/**
 * Cria uma partida de Paciência Pirâmide: 7 linhas (28 cartas) + 24 no monte.
 */
export function createPyramidGame(difficulty: Difficulty, level: number): PyramidState {
  const cfg = getPyramidConfig(difficulty);
  let chosen = buildPyramidLayout(hashSeed(`pyramid:${difficulty}:${level}`));

  if (difficulty === 'easy') {
    for (let attempt = 0; attempt < 15 && !hasImmediateBaseMove(chosen.pyramid); attempt += 1) {
      chosen = buildPyramidLayout(hashSeed(`pyramid:${difficulty}:${level}:try${attempt + 1}`));
    }
  }

  return {
    pyramid: chosen.pyramid,
    stock: chosen.stock,
    waste: [],
    maxRecycles: cfg.maxRecycles,
    recyclesUsed: 0,
    removedCount: 0,
    moves: 0,
    score: 0,
    targetMoves: Math.max(24, cfg.targetMoves - Math.min(8, level - 1)),
    difficulty,
    level,
    history: [],
  };
}

export function isPyramidCardExposed(
  pyramid: readonly (readonly (PlayingCardData | null)[])[],
  row: number,
  col: number,
): boolean {
  if (row < 0 || row >= pyramid.length) return false;
  if (col < 0 || col >= pyramid[row].length) return false;
  if (pyramid[row][col] === null) return false;
  if (row === pyramid.length - 1) return true;
  return pyramid[row + 1][col] === null && pyramid[row + 1][col + 1] === null;
}

export function getPyramidCardAt(
  state: PyramidState,
  target: PyramidTarget,
): PlayingCardData | null {
  if (target.zone === 'stock') {
    return state.stock.length > 0 ? state.stock[state.stock.length - 1] : null;
  }
  if (target.zone === 'waste') {
    return state.waste.length > 0 ? state.waste[state.waste.length - 1] : null;
  }
  return state.pyramid[target.row]?.[target.col] ?? null;
}

export function isPyramidTargetPlayable(state: PyramidState, target: PyramidTarget): boolean {
  if (target.zone === 'stock') return state.stock.length > 0;
  if (target.zone === 'waste') return state.waste.length > 0;
  return isPyramidCardExposed(state.pyramid, target.row, target.col);
}

export function isSamePyramidTarget(a: PyramidTarget, b: PyramidTarget): boolean {
  if (a.zone !== b.zone) return false;
  if (a.zone === 'pyramid' && b.zone === 'pyramid') {
    return a.row === b.row && a.col === b.col;
  }
  return true;
}

export function canRemovePyramidKing(state: PyramidState, target: PyramidTarget): boolean {
  if (!isPyramidTargetPlayable(state, target)) return false;
  const card = getPyramidCardAt(state, target);
  return card !== null && card.rank === 13;
}

export function canPairPyramidTargets(
  state: PyramidState,
  a: PyramidTarget,
  b: PyramidTarget,
): boolean {
  if (isSamePyramidTarget(a, b)) return false;
  if (!isPyramidTargetPlayable(state, a) || !isPyramidTargetPlayable(state, b)) return false;
  const cardA = getPyramidCardAt(state, a);
  const cardB = getPyramidCardAt(state, b);
  if (!cardA || !cardB) return false;
  return cardA.rank + cardB.rank === 13;
}

function removeTargetFromMutable(
  pyramid: (PlayingCardData | null)[][],
  stock: PlayingCardData[],
  waste: PlayingCardData[],
  target: PyramidTarget,
): { rowClearedBonus: number; fromPyramid: boolean } {
  if (target.zone === 'stock') {
    stock.pop();
    return { rowClearedBonus: 0, fromPyramid: false };
  }
  if (target.zone === 'waste') {
    waste.pop();
    return { rowClearedBonus: 0, fromPyramid: false };
  }

  pyramid[target.row][target.col] = null;
  const rowCleared = pyramid[target.row].every((c) => c === null);
  return {
    rowClearedBonus: rowCleared ? (7 - target.row) * 50 : 0,
    fromPyramid: true,
  };
}

export function removePyramidKing(
  state: PyramidState,
  target: PyramidTarget,
): { state: PyramidState; removed: boolean; clearedRow: boolean } {
  if (!canRemovePyramidKing(state, target)) {
    return { state, removed: false, clearedRow: false };
  }

  const snapshot = takeSnapshot(state);
  const nextPyramid = clonePyramid(state.pyramid);
  const nextStock = cloneCards(state.stock);
  const nextWaste = cloneCards(state.waste);

  const info = removeTargetFromMutable(nextPyramid, nextStock, nextWaste, target);

  return {
    removed: true,
    clearedRow: info.rowClearedBonus > 0,
    state: {
      ...state,
      pyramid: nextPyramid,
      stock: nextStock,
      waste: nextWaste,
      removedCount: state.removedCount + (info.fromPyramid ? 1 : 0),
      moves: state.moves + 1,
      score: state.score + 25 + info.rowClearedBonus,
      history: [...state.history, snapshot],
    },
  };
}

export function removePyramidPair(
  state: PyramidState,
  a: PyramidTarget,
  b: PyramidTarget,
): { state: PyramidState; removed: boolean; clearedRow: boolean } {
  if (!canPairPyramidTargets(state, a, b)) {
    return { state, removed: false, clearedRow: false };
  }

  const snapshot = takeSnapshot(state);
  const nextPyramid = clonePyramid(state.pyramid);
  const nextStock = cloneCards(state.stock);
  const nextWaste = cloneCards(state.waste);

  const infoA = removeTargetFromMutable(nextPyramid, nextStock, nextWaste, a);
  const infoB = removeTargetFromMutable(nextPyramid, nextStock, nextWaste, b);
  const bonus = infoA.rowClearedBonus + infoB.rowClearedBonus;
  const pyramidRemoved = (infoA.fromPyramid ? 1 : 0) + (infoB.fromPyramid ? 1 : 0);

  return {
    removed: true,
    clearedRow: bonus > 0,
    state: {
      ...state,
      pyramid: nextPyramid,
      stock: nextStock,
      waste: nextWaste,
      removedCount: state.removedCount + pyramidRemoved,
      moves: state.moves + 1,
      score: state.score + 30 + bonus,
      history: [...state.history, snapshot],
    },
  };
}

export function drawPyramidStock(state: PyramidState): {
  state: PyramidState;
  ok: boolean;
  recycled: boolean;
  reason?: 'empty' | 'recycle_limit';
} {
  if (state.stock.length > 0) {
    const snapshot = takeSnapshot(state);
    const nextStock = cloneCards(state.stock);
    const nextWaste = cloneCards(state.waste);
    const drawn = nextStock.pop()!;
    nextWaste.push({ ...drawn, faceUp: true });

    return {
      ok: true,
      recycled: false,
      state: {
        ...state,
        stock: nextStock,
        waste: nextWaste,
        moves: state.moves + 1,
        history: [...state.history, snapshot],
      },
    };
  }

  if (state.waste.length === 0) {
    return { state, ok: false, recycled: false, reason: 'empty' };
  }

  if (state.recyclesUsed >= state.maxRecycles) {
    return { state, ok: false, recycled: false, reason: 'recycle_limit' };
  }

  const snapshot = takeSnapshot(state);
  const nextStock = cloneCards(state.waste).reverse();

  return {
    ok: true,
    recycled: true,
    state: {
      ...state,
      stock: nextStock,
      waste: [],
      recyclesUsed: state.recyclesUsed + 1,
      moves: state.moves + 1,
      history: [...state.history, snapshot],
    },
  };
}

export function undoPyramidMove(state: PyramidState): { state: PyramidState; undone: boolean } {
  if (state.history.length === 0) return { state, undone: false };
  const nextHistory = [...state.history];
  const last = nextHistory.pop()!;
  return {
    undone: true,
    state: {
      ...state,
      pyramid: last.pyramid,
      stock: last.stock,
      waste: last.waste,
      recyclesUsed: last.recyclesUsed,
      removedCount: last.removedCount,
      score: last.score,
      moves: state.moves + 1,
      history: nextHistory,
    },
  };
}

export function getRemainingPyramidCards(state: PyramidState): number {
  let count = 0;
  for (const row of state.pyramid) {
    for (const card of row) {
      if (card !== null) count += 1;
    }
  }
  return count;
}

export function isPyramidWon(state: PyramidState): boolean {
  return getRemainingPyramidCards(state) === 0;
}

function getAllPlayableTargets(state: PyramidState): PyramidTarget[] {
  const targets: PyramidTarget[] = [];
  for (let row = 6; row >= 0; row -= 1) {
    for (let col = 0; col <= row; col += 1) {
      if (isPyramidCardExposed(state.pyramid, row, col)) {
        targets.push({ zone: 'pyramid', row, col });
      }
    }
  }
  if (state.waste.length > 0) targets.push({ zone: 'waste' });
  if (state.stock.length > 0) targets.push({ zone: 'stock' });
  return targets;
}

export function getPyramidHint(state: PyramidState): PyramidHint | null {
  if (isPyramidWon(state)) return null;

  const playable = getAllPlayableTargets(state);

  // 1. Prioriza Reis na pirâmide (e depois descarte/compra)
  for (const target of playable) {
    if (canRemovePyramidKing(state, target)) {
      return { type: 'king', target };
    }
  }

  // 2. Prioriza pares envolvendo cartas da pirâmide
  for (let i = 0; i < playable.length; i += 1) {
    for (let j = i + 1; j < playable.length; j += 1) {
      if (canPairPyramidTargets(state, playable[i], playable[j])) {
        return { type: 'pair', a: playable[i], b: playable[j] };
      }
    }
  }

  // 3. Virar carta ou reciclar monte
  if (state.stock.length > 0) return { type: 'draw' };
  if (state.waste.length > 0 && state.recyclesUsed < state.maxRecycles) {
    return { type: 'recycle' };
  }

  return null;
}

export function hasAnyPyramidMove(state: PyramidState): boolean {
  return getPyramidHint(state) !== null;
}
