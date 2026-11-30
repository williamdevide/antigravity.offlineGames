import type { Difficulty } from '../../types/game';
import { hashSeed, mulberry32, shuffleSeeded } from '../../utils/prng';

export type Suit = 'spades' | 'hearts' | 'clubs' | 'diamonds';

export interface SpiderCard {
  id: string;
  suit: Suit;
  rank: number; // 1 = Ás, 11 = J, 12 = Q, 13 = K
  faceUp: boolean;
}

export interface SpiderSnapshot {
  columns: SpiderCard[][];
  stock: SpiderCard[][];
  completedSuits: Suit[];
  score: number;
}

export interface SpiderState {
  columns: SpiderCard[][];
  stock: SpiderCard[][];
  completedSuits: Suit[];
  moves: number;
  score: number;
  targetMoves: number;
  difficulty: Difficulty;
  level: number;
  history: SpiderSnapshot[];
}

export const SUIT_SYMBOLS: Record<Suit, string> = {
  spades: '♠',
  hearts: '♥',
  clubs: '♣',
  diamonds: '♦',
};

export function isRedSuit(suit: Suit): boolean {
  return suit === 'hearts' || suit === 'diamonds';
}

export function formatRank(rank: number): string {
  if (rank === 1) return 'A';
  if (rank === 11) return 'J';
  if (rank === 12) return 'Q';
  if (rank === 13) return 'K';
  return String(rank);
}

export interface SpiderDifficultyConfig {
  columns: number;
  stockBatches: number;
  suits: Suit[];
  baseTargetMoves: number;
}

const SPIDER_CONFIG_BY_DIFFICULTY: Record<Difficulty, SpiderDifficultyConfig> = {
  easy: {
    columns: 8,
    stockBatches: 3, // 24 no monte + 28 na mesa = 52
    suits: ['spades', 'spades', 'spades', 'spades'],
    baseTargetMoves: 48,
  },
  normal: {
    columns: 7,
    stockBatches: 3, // 21 no monte + 31 na mesa = 52
    suits: ['spades', 'hearts', 'spades', 'hearts'],
    baseTargetMoves: 62,
  },
  hard: {
    columns: 6,
    stockBatches: 4, // 24 no monte + 28 na mesa = 52
    suits: ['spades', 'hearts', 'clubs', 'spades'],
    baseTargetMoves: 76,
  },
  extraHard: {
    columns: 5,
    stockBatches: 5, // 25 no monte + 27 na mesa = 52
    suits: ['spades', 'hearts', 'clubs', 'diamonds'],
    baseTargetMoves: 90,
  },
};

export function getSpiderConfig(difficulty: Difficulty): SpiderDifficultyConfig {
  return SPIDER_CONFIG_BY_DIFFICULTY[difficulty];
}

function cloneColumns(columns: readonly SpiderCard[][]): SpiderCard[][] {
  return columns.map((col) => col.map((c) => ({ ...c })));
}

function cloneStock(stock: readonly SpiderCard[][]): SpiderCard[][] {
  return stock.map((batch) => batch.map((c) => ({ ...c })));
}

/**
 * Cria uma partida do Paciência Spider Cassino (5 a 8 colunas conforme dificuldade, 52 cartas = 4 sequências K->A).
 */
export function createSpiderGame(difficulty: Difficulty, level: number): SpiderState {
  const rng = mulberry32(hashSeed(`spider:${difficulty}:${level}`));
  const cfg = getSpiderConfig(difficulty);

  const deck: SpiderCard[] = [];
  cfg.suits.forEach((suit, deckIdx) => {
    for (let rank = 1; rank <= 13; rank += 1) {
      deck.push({
        id: `${suit}-${rank}-${deckIdx}`,
        suit,
        rank,
        faceUp: false,
      });
    }
  });

  let shuffled = shuffleSeeded(deck, rng);
  if (level === 1 && difficulty === 'easy') {
    shuffled = shuffleSeeded(shuffled, rng);
  }

  const totalStockCards = cfg.columns * cfg.stockBatches;
  const totalTableauCards = deck.length - totalStockCards;
  const baseRows = Math.floor(totalTableauCards / cfg.columns);
  const extraCols = totalTableauCards % cfg.columns;

  const columns: SpiderCard[][] = Array.from({ length: cfg.columns }, () => []);
  let cursor = 0;
  for (let col = 0; col < cfg.columns; col += 1) {
    const count = baseRows + (col < extraCols ? 1 : 0);
    for (let row = 0; row < count; row += 1) {
      const card = { ...shuffled[cursor], faceUp: row === count - 1 };
      columns[col].push(card);
      cursor += 1;
    }
  }

  const stock: SpiderCard[][] = [];
  for (let batch = 0; batch < cfg.stockBatches; batch += 1) {
    const batchCards: SpiderCard[] = [];
    for (let i = 0; i < cfg.columns; i += 1) {
      batchCards.push({ ...shuffled[cursor], faceUp: false });
      cursor += 1;
    }
    stock.push(batchCards);
  }

  const targetMoves = Math.max(36, cfg.baseTargetMoves - Math.min(14, Math.floor((level - 1) * 1.5)));

  return {
    columns,
    stock,
    completedSuits: [],
    moves: 0,
    score: 500,
    targetMoves,
    difficulty,
    level,
    history: [],
  };
}

/**
 * Verifica se a subpilha a partir de `startIndex` forma uma sequência válida do mesmo naipe.
 */
export function isValidRun(column: readonly SpiderCard[], startIndex: number): boolean {
  if (startIndex < 0 || startIndex >= column.length) return false;
  const first = column[startIndex];
  if (!first.faceUp) return false;

  for (let i = startIndex; i < column.length - 1; i += 1) {
    const curr = column[i];
    const next = column[i + 1];
    if (!curr.faceUp || !next.faceUp) return false;
    if (curr.suit !== next.suit) return false;
    if (curr.rank !== next.rank + 1) return false;
  }
  return true;
}

export function canDropOnColumn(
  movingHead: SpiderCard,
  destColumn: readonly SpiderCard[],
): boolean {
  if (destColumn.length === 0) return true;
  const top = destColumn[destColumn.length - 1];
  return top.faceUp && top.rank === movingHead.rank + 1;
}

/**
 * Encontra o destino mais lógico para Tap-to-Move.
 */
export function findBestTapDestination(
  state: SpiderState,
  fromCol: number,
  startIndex: number,
): number | null {
  const sourceCol = state.columns[fromCol];
  if (!sourceCol || !isValidRun(sourceCol, startIndex)) return null;
  const movingHead = sourceCol[startIndex];

  // 1. Prioriza coluna não-vazia do MESMO naipe
  for (let col = 0; col < state.columns.length; col += 1) {
    if (col === fromCol) continue;
    const dest = state.columns[col];
    if (dest.length > 0 && canDropOnColumn(movingHead, dest)) {
      const top = dest[dest.length - 1];
      if (top.suit === movingHead.suit) return col;
    }
  }

  // 2. Coluna não-vazia de outro naipe (descendente de 1)
  for (let col = 0; col < state.columns.length; col += 1) {
    if (col === fromCol) continue;
    const dest = state.columns[col];
    if (dest.length > 0 && canDropOnColumn(movingHead, dest)) {
      return col;
    }
  }

  // 3. Coluna vazia (evita mover uma pilha que já está na base de uma coluna vazia para outra vazia)
  if (startIndex > 0) {
    for (let col = 0; col < state.columns.length; col += 1) {
      if (col === fromCol) continue;
      if (state.columns[col].length === 0) return col;
    }
  }

  return null;
}

function collectCompletedSequences(
  columns: SpiderCard[][],
  completedSuits: Suit[],
  score: number,
): { columns: SpiderCard[][]; completedSuits: Suit[]; score: number; collectedCount: number } {
  let collectedCount = 0;
  let nextScore = score;
  const nextCompleted = [...completedSuits];

  for (let colIdx = 0; colIdx < columns.length; colIdx += 1) {
    const col = columns[colIdx];
    if (col.length < 13) continue;
    const start = col.length - 13;
    const candidate = col.slice(start);
    const suit = candidate[0].suit;
    const isFullRun =
      candidate[0].rank === 13 &&
      candidate.every((c, idx) => c.faceUp && c.suit === suit && c.rank === 13 - idx);

    if (isFullRun) {
      columns[colIdx] = col.slice(0, start);
      if (columns[colIdx].length > 0) {
        columns[colIdx][columns[colIdx].length - 1].faceUp = true;
      }
      nextCompleted.push(suit);
      nextScore += 120;
      collectedCount += 1;
    }
  }

  return { columns, completedSuits: nextCompleted, score: nextScore, collectedCount };
}

export function moveCards(
  state: SpiderState,
  fromCol: number,
  startIndex: number,
  toCol: number,
): { state: SpiderState; moved: boolean; sequenceCompleted: boolean } {
  if (fromCol === toCol) return { state, moved: false, sequenceCompleted: false };
  const source = state.columns[fromCol];
  const dest = state.columns[toCol];
  if (!source || !dest || !isValidRun(source, startIndex)) {
    return { state, moved: false, sequenceCompleted: false };
  }
  if (!canDropOnColumn(source[startIndex], dest)) {
    return { state, moved: false, sequenceCompleted: false };
  }

  const snapshot: SpiderSnapshot = {
    columns: cloneColumns(state.columns),
    stock: cloneStock(state.stock),
    completedSuits: [...state.completedSuits],
    score: state.score,
  };

  const nextColumns = cloneColumns(state.columns);
  const movingCards = nextColumns[fromCol].splice(startIndex);
  nextColumns[toCol].push(...movingCards);

  if (nextColumns[fromCol].length > 0) {
    nextColumns[fromCol][nextColumns[fromCol].length - 1].faceUp = true;
  }

  const collected = collectCompletedSequences(
    nextColumns,
    state.completedSuits,
    Math.max(0, state.score - 2),
  );

  return {
    moved: true,
    sequenceCompleted: collected.collectedCount > 0,
    state: {
      ...state,
      columns: collected.columns,
      completedSuits: collected.completedSuits,
      moves: state.moves + 1,
      score: collected.score,
      history: [...state.history, snapshot],
    },
  };
}

export function dealFromStock(state: SpiderState): {
  state: SpiderState;
  ok: boolean;
  reason?: 'empty_stock' | 'empty_column';
  sequenceCompleted?: boolean;
} {
  if (state.stock.length === 0) {
    return { state, ok: false, reason: 'empty_stock' };
  }

  const colCount = state.columns.length;
  const totalTableauCards = state.columns.reduce((acc, col) => acc + col.length, 0);
  const hasEmptyColumn = state.columns.some((col) => col.length === 0);
  if (hasEmptyColumn && totalTableauCards >= colCount) {
    return { state, ok: false, reason: 'empty_column' };
  }

  const snapshot: SpiderSnapshot = {
    columns: cloneColumns(state.columns),
    stock: cloneStock(state.stock),
    completedSuits: [...state.completedSuits],
    score: state.score,
  };

  const nextStock = cloneStock(state.stock);
  const batch = nextStock.pop()!;
  const nextColumns = cloneColumns(state.columns);

  for (let col = 0; col < colCount; col += 1) {
    if (batch[col]) {
      nextColumns[col].push({ ...batch[col], faceUp: true });
    }
  }

  const collected = collectCompletedSequences(
    nextColumns,
    state.completedSuits,
    Math.max(0, state.score - 2),
  );

  return {
    ok: true,
    sequenceCompleted: collected.collectedCount > 0,
    state: {
      ...state,
      columns: collected.columns,
      stock: nextStock,
      completedSuits: collected.completedSuits,
      moves: state.moves + 1,
      score: collected.score,
      history: [...state.history, snapshot],
    },
  };
}

/**
 * Desfaz o último movimento (Undo ilimitado contabilizado nos movimentos).
 */
export function undoSpiderMove(state: SpiderState): { state: SpiderState; undone: boolean } {
  if (state.history.length === 0) {
    return { state, undone: false };
  }
  const nextHistory = [...state.history];
  const last = nextHistory.pop()!;
  return {
    undone: true,
    state: {
      ...state,
      columns: last.columns,
      stock: last.stock,
      completedSuits: last.completedSuits,
      score: last.score,
      moves: state.moves + 1,
      history: nextHistory,
    },
  };
}

export function isSpiderWon(state: SpiderState): boolean {
  return state.completedSuits.length === 4;
}

/**
 * Verifica se ainda existe ao menos um movimento válido ou distribuição possível do monte.
 */
export function hasAnySpiderMove(state: SpiderState): boolean {
  if (isSpiderWon(state)) return false;

  const colCount = state.columns.length;
  const totalTableauCards = state.columns.reduce((acc, col) => acc + col.length, 0);
  const hasEmptyColumn = state.columns.some((col) => col.length === 0);

  if (state.stock.length > 0 && (!hasEmptyColumn || totalTableauCards < colCount)) {
    return true;
  }

  for (let fromCol = 0; fromCol < colCount; fromCol += 1) {
    const col = state.columns[fromCol];
    for (let idx = 0; idx < col.length; idx += 1) {
      if (!isValidRun(col, idx)) continue;
      for (let toCol = 0; toCol < colCount; toCol += 1) {
        if (toCol === fromCol) continue;
        const dest = state.columns[toCol];
        if (dest.length === 0 && idx === 0) continue;
        if (canDropOnColumn(col[idx], dest)) return true;
      }
    }
  }

  return false;
}

export function getSpiderHint(
  state: SpiderState,
): { type: 'move'; fromCol: number; startIndex: number; toCol: number } | { type: 'deal' } | null {
  // Busca jogadas que unam mesmo naipe ou revelem cartas fechadas primeiro
  for (let fromCol = 0; fromCol < state.columns.length; fromCol += 1) {
    const col = state.columns[fromCol];
    for (let idx = 0; idx < col.length; idx += 1) {
      if (!isValidRun(col, idx)) continue;
      // Evita quebrar sequência do mesmo naipe à toa
      if (idx > 0 && col[idx - 1].faceUp && col[idx - 1].suit === col[idx].suit && col[idx - 1].rank === col[idx].rank + 1) {
        continue;
      }

      const bestDest = findBestTapDestination(state, fromCol, idx);
      if (bestDest !== null) {
        return { type: 'move', fromCol, startIndex: idx, toCol: bestDest };
      }
    }
  }

  if (state.stock.length > 0) {
    return { type: 'deal' };
  }
  return null;
}
