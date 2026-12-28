import type { Difficulty } from '../../types/game';
import { hashSeed } from '../../utils/prng.ts';
import {
  createStandardDeck,
  isRedSuit,
  type PlayingCardData,
} from '../shared/cardEngine.ts';

export type KlondikeLocation =
  | { zone: 'waste' }
  | { zone: 'tableau'; col: number; cardIndex: number }
  | { zone: 'foundation'; index: number };

export type KlondikeDestination =
  | { zone: 'tableau'; col: number }
  | { zone: 'foundation'; index: number };

export interface KlondikeDifficultyConfig {
  drawCount: 1 | 3;
  maxRecycles: number | null;
  targetMoves: number;
}

export interface KlondikeSnapshot {
  columns: PlayingCardData[][];
  stock: PlayingCardData[];
  waste: PlayingCardData[];
  foundations: PlayingCardData[][];
  recyclesUsed: number;
  score: number;
}

export interface KlondikeState {
  columns: PlayingCardData[][];
  stock: PlayingCardData[];
  waste: PlayingCardData[];
  foundations: PlayingCardData[][];
  drawCount: 1 | 3;
  maxRecycles: number | null;
  recyclesUsed: number;
  moves: number;
  score: number;
  targetMoves: number;
  difficulty: Difficulty;
  level: number;
  history: KlondikeSnapshot[];
}

export type KlondikeHint =
  | { type: 'move'; from: KlondikeLocation; to: KlondikeDestination }
  | { type: 'draw' }
  | { type: 'recycle' };

const KLONDIKE_CONFIG: Record<Difficulty, KlondikeDifficultyConfig> = {
  easy: { drawCount: 1, maxRecycles: null, targetMoves: 115 },
  normal: { drawCount: 1, maxRecycles: null, targetMoves: 90 },
  hard: { drawCount: 3, maxRecycles: null, targetMoves: 120 },
  extraHard: { drawCount: 3, maxRecycles: 4, targetMoves: 105 },
};

export function getKlondikeConfig(difficulty: Difficulty): KlondikeDifficultyConfig {
  return KLONDIKE_CONFIG[difficulty];
}

function cloneCards(cards: readonly PlayingCardData[]): PlayingCardData[] {
  return cards.map((c) => ({ ...c }));
}

function clonePiles(piles: readonly PlayingCardData[][]): PlayingCardData[][] {
  return piles.map(cloneCards);
}

function takeSnapshot(state: KlondikeState): KlondikeSnapshot {
  return {
    columns: clonePiles(state.columns),
    stock: cloneCards(state.stock),
    waste: cloneCards(state.waste),
    foundations: clonePiles(state.foundations),
    recyclesUsed: state.recyclesUsed,
    score: state.score,
  };
}

/**
 * Cria uma partida de Paciência Klondike (7 colunas 1..7, monte 24 cartas, 4 fundações).
 */
export function createKlondikeGame(difficulty: Difficulty, level: number): KlondikeState {
  const cfg = getKlondikeConfig(difficulty);
  const seed = hashSeed(`klondike:${difficulty}:${level}`);
  const deck = createStandardDeck(seed, false);

  const columns: PlayingCardData[][] = Array.from({ length: 7 }, () => []);
  let cursor = 0;

  for (let col = 0; col < 7; col += 1) {
    for (let row = 0; row <= col; row += 1) {
      columns[col].push({
        ...deck[cursor],
        faceUp: row === col,
      });
      cursor += 1;
    }
  }

  const stock = deck.slice(cursor).map((c) => ({ ...c, faceUp: false }));

  return {
    columns,
    stock,
    waste: [],
    foundations: [[], [], [], []],
    drawCount: cfg.drawCount,
    maxRecycles: cfg.maxRecycles,
    recyclesUsed: 0,
    moves: 0,
    score: 0,
    targetMoves: Math.max(60, cfg.targetMoves - Math.min(18, (level - 1) * 2)),
    difficulty,
    level,
    history: [],
  };
}

export function isValidKlondikeRun(
  column: readonly PlayingCardData[],
  startIndex: number,
): boolean {
  if (startIndex < 0 || startIndex >= column.length) return false;
  if (!column[startIndex].faceUp) return false;

  for (let i = startIndex; i < column.length - 1; i += 1) {
    const curr = column[i];
    const next = column[i + 1];
    if (!curr.faceUp || !next.faceUp) return false;
    if (isRedSuit(curr.suit) === isRedSuit(next.suit)) return false;
    if (curr.rank !== next.rank + 1) return false;
  }
  return true;
}

export function canDropOnKlondikeTableau(
  movingHead: PlayingCardData,
  destColumn: readonly PlayingCardData[],
): boolean {
  if (destColumn.length === 0) {
    return movingHead.rank === 13;
  }
  const top = destColumn[destColumn.length - 1];
  if (!top.faceUp) return false;
  return isRedSuit(top.suit) !== isRedSuit(movingHead.suit) && top.rank === movingHead.rank + 1;
}

export function canDropOnKlondikeFoundation(
  card: PlayingCardData,
  foundation: readonly PlayingCardData[],
): boolean {
  if (foundation.length === 0) {
    return card.rank === 1;
  }
  const top = foundation[foundation.length - 1];
  return top.suit === card.suit && card.rank === top.rank + 1;
}

export function findFoundationIndexForCard(
  state: KlondikeState,
  card: PlayingCardData,
): number | null {
  for (let i = 0; i < state.foundations.length; i += 1) {
    if (canDropOnKlondikeFoundation(card, state.foundations[i])) {
      return i;
    }
  }
  return null;
}

function extractMovingCards(
  state: KlondikeState,
  from: KlondikeLocation,
): PlayingCardData[] | null {
  if (from.zone === 'waste') {
    if (state.waste.length === 0) return null;
    return [state.waste[state.waste.length - 1]];
  }
  if (from.zone === 'foundation') {
    const pile = state.foundations[from.index];
    if (!pile || pile.length === 0) return null;
    return [pile[pile.length - 1]];
  }
  const col = state.columns[from.col];
  if (!col || !isValidKlondikeRun(col, from.cardIndex)) return null;
  return col.slice(from.cardIndex);
}

export function drawKlondikeStock(state: KlondikeState): {
  state: KlondikeState;
  ok: boolean;
  recycled: boolean;
  reason?: 'empty' | 'recycle_limit';
} {
  if (state.stock.length > 0) {
    const snapshot = takeSnapshot(state);
    const nextStock = cloneCards(state.stock);
    const nextWaste = cloneCards(state.waste);
    const count = Math.min(state.drawCount, nextStock.length);

    for (let i = 0; i < count; i += 1) {
      const card = nextStock.pop()!;
      nextWaste.push({ ...card, faceUp: true });
    }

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

  if (state.maxRecycles !== null && state.recyclesUsed >= state.maxRecycles) {
    return { state, ok: false, recycled: false, reason: 'recycle_limit' };
  }

  const snapshot = takeSnapshot(state);
  const nextStock = cloneCards(state.waste)
    .reverse()
    .map((c) => ({ ...c, faceUp: false }));

  return {
    ok: true,
    recycled: true,
    state: {
      ...state,
      stock: nextStock,
      waste: [],
      recyclesUsed: state.recyclesUsed + 1,
      moves: state.moves + 1,
      score: Math.max(0, state.score - 10),
      history: [...state.history, snapshot],
    },
  };
}

export function moveKlondikeCards(
  state: KlondikeState,
  from: KlondikeLocation,
  to: KlondikeDestination,
): {
  state: KlondikeState;
  moved: boolean;
  toFoundation: boolean;
  flippedCard: boolean;
} {
  const moving = extractMovingCards(state, from);
  if (!moving || moving.length === 0) {
    return { state, moved: false, toFoundation: false, flippedCard: false };
  }

  if (to.zone === 'foundation') {
    if (moving.length !== 1) {
      return { state, moved: false, toFoundation: false, flippedCard: false };
    }
    if (from.zone === 'foundation' && from.index === to.index) {
      return { state, moved: false, toFoundation: false, flippedCard: false };
    }
    const destFoundation = state.foundations[to.index];
    if (!destFoundation || !canDropOnKlondikeFoundation(moving[0], destFoundation)) {
      return { state, moved: false, toFoundation: false, flippedCard: false };
    }
  } else {
    if (from.zone === 'tableau' && from.col === to.col) {
      return { state, moved: false, toFoundation: false, flippedCard: false };
    }
    const destCol = state.columns[to.col];
    if (!destCol || !canDropOnKlondikeTableau(moving[0], destCol)) {
      return { state, moved: false, toFoundation: false, flippedCard: false };
    }
  }

  const snapshot = takeSnapshot(state);
  const nextColumns = clonePiles(state.columns);
  const nextWaste = cloneCards(state.waste);
  const nextFoundations = clonePiles(state.foundations);

  let removed: PlayingCardData[];
  let flippedCard = false;

  if (from.zone === 'waste') {
    removed = [nextWaste.pop()!];
  } else if (from.zone === 'foundation') {
    removed = [nextFoundations[from.index].pop()!];
  } else {
    removed = nextColumns[from.col].splice(from.cardIndex);
    const remaining = nextColumns[from.col];
    if (remaining.length > 0 && !remaining[remaining.length - 1].faceUp) {
      remaining[remaining.length - 1].faceUp = true;
      flippedCard = true;
    }
  }

  let scoreDelta = 0;
  const toFoundation = to.zone === 'foundation';

  if (to.zone === 'foundation') {
    nextFoundations[to.index].push({ ...removed[0], faceUp: true });
    scoreDelta += 10;
  } else {
    nextColumns[to.col].push(...removed.map((c) => ({ ...c, faceUp: true })));
    if (from.zone === 'waste') scoreDelta += 5;
    if (from.zone === 'foundation') scoreDelta -= 15;
  }

  if (flippedCard) {
    scoreDelta += 5;
  }

  return {
    moved: true,
    toFoundation,
    flippedCard,
    state: {
      ...state,
      columns: nextColumns,
      waste: nextWaste,
      foundations: nextFoundations,
      moves: state.moves + 1,
      score: Math.max(0, state.score + scoreDelta),
      history: [...state.history, snapshot],
    },
  };
}

export function autoSendToKlondikeFoundation(
  state: KlondikeState,
  from: KlondikeLocation,
): { state: KlondikeState; moved: boolean; foundationIndex: number | null } {
  const moving = extractMovingCards(state, from);
  if (!moving || moving.length !== 1 || from.zone === 'foundation') {
    return { state, moved: false, foundationIndex: null };
  }
  const fIdx = findFoundationIndexForCard(state, moving[0]);
  if (fIdx === null) {
    return { state, moved: false, foundationIndex: null };
  }
  const res = moveKlondikeCards(state, from, { zone: 'foundation', index: fIdx });
  return { state: res.state, moved: res.moved, foundationIndex: res.moved ? fIdx : null };
}

export function findBestKlondikeDestination(
  state: KlondikeState,
  from: KlondikeLocation,
): KlondikeDestination | null {
  const moving = extractMovingCards(state, from);
  if (!moving || moving.length === 0) return null;

  if (moving.length === 1 && from.zone !== 'foundation') {
    const fIdx = findFoundationIndexForCard(state, moving[0]);
    if (fIdx !== null) return { zone: 'foundation', index: fIdx };
  }

  for (let col = 0; col < state.columns.length; col += 1) {
    if (from.zone === 'tableau' && from.col === col) continue;
    const dest = state.columns[col];
    if (dest.length > 0 && canDropOnKlondikeTableau(moving[0], dest)) {
      return { zone: 'tableau', col };
    }
  }

  for (let col = 0; col < state.columns.length; col += 1) {
    if (from.zone === 'tableau' && from.col === col) continue;
    if (from.zone === 'tableau' && from.cardIndex === 0) continue;
    const dest = state.columns[col];
    if (dest.length === 0 && canDropOnKlondikeTableau(moving[0], dest)) {
      return { zone: 'tableau', col };
    }
  }

  return null;
}

export function isKlondikeWon(state: KlondikeState): boolean {
  return state.foundations.every((pile) => pile.length === 13);
}

/**
 * Auto-Completar fica disponível quando não há cartas ocultas na mesa
 * e o monte está vazio (com no máximo 1 carta no descarte).
 */
export function canAutoCompleteKlondike(state: KlondikeState): boolean {
  if (isKlondikeWon(state)) return false;
  if (state.stock.length > 0 || state.waste.length > 1) return false;
  return state.columns.every((col) => col.every((c) => c.faceUp));
}

export function stepAutoCompleteKlondike(state: KlondikeState): {
  state: KlondikeState;
  moved: boolean;
} {
  if (isKlondikeWon(state)) return { state, moved: false };

  let bestFrom: KlondikeLocation | null = null;
  let bestFIdx = -1;
  let bestRank = 99;

  if (state.waste.length > 0) {
    const top = state.waste[state.waste.length - 1];
    const fIdx = findFoundationIndexForCard(state, top);
    if (fIdx !== null && top.rank < bestRank) {
      bestRank = top.rank;
      bestFrom = { zone: 'waste' };
      bestFIdx = fIdx;
    }
  }

  for (let col = 0; col < state.columns.length; col += 1) {
    const pile = state.columns[col];
    if (pile.length === 0) continue;
    const top = pile[pile.length - 1];
    if (!top.faceUp) continue;
    const fIdx = findFoundationIndexForCard(state, top);
    if (fIdx !== null && top.rank < bestRank) {
      bestRank = top.rank;
      bestFrom = { zone: 'tableau', col, cardIndex: pile.length - 1 };
      bestFIdx = fIdx;
    }
  }

  if (!bestFrom || bestFIdx < 0) return { state, moved: false };
  const outcome = moveKlondikeCards(state, bestFrom, { zone: 'foundation', index: bestFIdx });
  return { state: outcome.state, moved: outcome.moved };
}

export function undoKlondikeMove(state: KlondikeState): { state: KlondikeState; undone: boolean } {
  if (state.history.length === 0) return { state, undone: false };
  const nextHistory = [...state.history];
  const last = nextHistory.pop()!;
  return {
    undone: true,
    state: {
      ...state,
      columns: last.columns,
      stock: last.stock,
      waste: last.waste,
      foundations: last.foundations,
      recyclesUsed: last.recyclesUsed,
      score: last.score,
      moves: state.moves + 1,
      history: nextHistory,
    },
  };
}

export function getKlondikeHint(state: KlondikeState): KlondikeHint | null {
  if (isKlondikeWon(state)) return null;

  // 1. Enviar carta da mesa para fundação
  for (let col = 0; col < state.columns.length; col += 1) {
    const pile = state.columns[col];
    if (pile.length === 0) continue;
    const top = pile[pile.length - 1];
    const fIdx = findFoundationIndexForCard(state, top);
    if (fIdx !== null) {
      return {
        type: 'move',
        from: { zone: 'tableau', col, cardIndex: pile.length - 1 },
        to: { zone: 'foundation', index: fIdx },
      };
    }
  }

  // 2. Enviar topo do descarte para fundação
  if (state.waste.length > 0) {
    const top = state.waste[state.waste.length - 1];
    const fIdx = findFoundationIndexForCard(state, top);
    if (fIdx !== null) {
      return {
        type: 'move',
        from: { zone: 'waste' },
        to: { zone: 'foundation', index: fIdx },
      };
    }
  }

  // 3. Mover subpilha que revela carta virada para baixo (ou libera coluna para Rei)
  for (let fromCol = 0; fromCol < state.columns.length; fromCol += 1) {
    const pile = state.columns[fromCol];
    const firstFaceUp = pile.findIndex((c) => c.faceUp);
    if (firstFaceUp < 0) continue;

    for (let toCol = 0; toCol < state.columns.length; toCol += 1) {
      if (toCol === fromCol) continue;
      const dest = state.columns[toCol];
      if (dest.length === 0 && firstFaceUp === 0) continue;
      if (canDropOnKlondikeTableau(pile[firstFaceUp], dest)) {
        return {
          type: 'move',
          from: { zone: 'tableau', col: fromCol, cardIndex: firstFaceUp },
          to: { zone: 'tableau', col: toCol },
        };
      }
    }
  }

  // 4. Descarte para mesa
  if (state.waste.length > 0) {
    const top = state.waste[state.waste.length - 1];
    for (let toCol = 0; toCol < state.columns.length; toCol += 1) {
      if (canDropOnKlondikeTableau(top, state.columns[toCol])) {
        return {
          type: 'move',
          from: { zone: 'waste' },
          to: { zone: 'tableau', col: toCol },
        };
      }
    }
  }

  // 5. Comprar ou reciclar monte
  if (state.stock.length > 0) return { type: 'draw' };
  if (
    state.waste.length > 0 &&
    (state.maxRecycles === null || state.recyclesUsed < state.maxRecycles)
  ) {
    return { type: 'recycle' };
  }

  return null;
}

export function hasAnyKlondikeMove(state: KlondikeState): boolean {
  return getKlondikeHint(state) !== null;
}
