import type { Difficulty } from '../../types/game';
import { hashSeed } from '../../utils/prng.ts';
import {
  createStandardDeck,
  isRedSuit,
  type PlayingCardData,
} from '../shared/cardEngine.ts';

export type FreeCellSource =
  | { zone: 'freecell'; index: number }
  | { zone: 'tableau'; col: number; cardIndex: number };

export type FreeCellDestination =
  | { zone: 'freecell'; index: number }
  | { zone: 'tableau'; col: number }
  | { zone: 'foundation'; index: number };

export interface FreeCellDifficultyConfig {
  targetMoves: number;
  lowCardBias: 'shallow' | 'none' | 'deep';
}

export interface FreeCellSnapshot {
  columns: PlayingCardData[][];
  freeCells: (PlayingCardData | null)[];
  foundations: PlayingCardData[][];
  score: number;
}

export interface FreeCellState {
  columns: PlayingCardData[][];
  freeCells: (PlayingCardData | null)[];
  foundations: PlayingCardData[][];
  moves: number;
  score: number;
  targetMoves: number;
  difficulty: Difficulty;
  level: number;
  history: FreeCellSnapshot[];
}

export type FreeCellHint = {
  from: FreeCellSource;
  to: FreeCellDestination;
};

const FREECELL_CONFIG: Record<Difficulty, FreeCellDifficultyConfig> = {
  easy: { targetMoves: 108, lowCardBias: 'shallow' },
  normal: { targetMoves: 92, lowCardBias: 'none' },
  hard: { targetMoves: 80, lowCardBias: 'none' },
  extraHard: { targetMoves: 70, lowCardBias: 'deep' },
};

export function getFreeCellConfig(difficulty: Difficulty): FreeCellDifficultyConfig {
  return FREECELL_CONFIG[difficulty];
}

function cloneCards(cards: readonly PlayingCardData[]): PlayingCardData[] {
  return cards.map((c) => ({ ...c }));
}

function clonePiles(piles: readonly PlayingCardData[][]): PlayingCardData[][] {
  return piles.map(cloneCards);
}

function cloneFreeCells(cells: readonly (PlayingCardData | null)[]): (PlayingCardData | null)[] {
  return cells.map((c) => (c ? { ...c } : null));
}

function takeSnapshot(state: FreeCellState): FreeCellSnapshot {
  return {
    columns: clonePiles(state.columns),
    freeCells: cloneFreeCells(state.freeCells),
    foundations: clonePiles(state.foundations),
    score: state.score,
  };
}

/**
 * Cria uma partida de FreeCell: todas as 52 cartas abertas em 8 colunas (4 de 7 + 4 de 6),
 * 4 células livres e 4 fundações.
 */
export function createFreeCellGame(difficulty: Difficulty, level: number): FreeCellState {
  const cfg = getFreeCellConfig(difficulty);
  const seed = hashSeed(`freecell:${difficulty}:${level}`);
  const deck = createStandardDeck(seed, true);

  const columns: PlayingCardData[][] = Array.from({ length: 8 }, () => []);
  let cursor = 0;

  for (let col = 0; col < 8; col += 1) {
    const count = col < 4 ? 7 : 6;
    for (let row = 0; row < count; row += 1) {
      columns[col].push({ ...deck[cursor], faceUp: true });
      cursor += 1;
    }
  }

  // Ajuste determinístico sutil para diferenciar a abertura entre Fácil e Extra-Difícil
  if (cfg.lowCardBias === 'shallow') {
    for (let col = 0; col < 8; col += 1) {
      const pile = columns[col];
      for (let row = 0; row < 2; row += 1) {
        if (pile[row].rank <= 2) {
          const swapRow = pile.length - 1 - row;
          if (pile[swapRow].rank > 3) {
            const tmp = pile[row];
            pile[row] = pile[swapRow];
            pile[swapRow] = tmp;
          }
        }
      }
    }
  } else if (cfg.lowCardBias === 'deep') {
    for (let col = 0; col < 8; col += 1) {
      const pile = columns[col];
      const last = pile.length - 1;
      if (pile[last].rank <= 2 && pile[0].rank > 4) {
        const tmp = pile[last];
        pile[last] = pile[0];
        pile[0] = tmp;
      }
    }
  }

  return {
    columns,
    freeCells: [null, null, null, null],
    foundations: [[], [], [], []],
    moves: 0,
    score: 0,
    targetMoves: Math.max(58, cfg.targetMoves - Math.min(14, (level - 1) * 2)),
    difficulty,
    level,
    history: [],
  };
}

/**
 * Fórmula oficial do Supermove no FreeCell:
 * (1 + célulasLivres) * 2^(colunasVaziasAuxiliares)
 */
export function getMaxSupermoveCount(
  state: FreeCellState,
  destinationIsEmptyColumn: boolean,
): number {
  const emptyFreeCells = state.freeCells.filter((c) => c === null).length;
  const emptyCols = state.columns.filter((col) => col.length === 0).length;
  const auxiliaryEmptyCols = destinationIsEmptyColumn ? Math.max(0, emptyCols - 1) : emptyCols;
  return (1 + emptyFreeCells) * 2 ** auxiliaryEmptyCols;
}

export function isValidFreeCellRun(
  column: readonly PlayingCardData[],
  startIndex: number,
): boolean {
  if (startIndex < 0 || startIndex >= column.length) return false;
  for (let i = startIndex; i < column.length - 1; i += 1) {
    const curr = column[i];
    const next = column[i + 1];
    if (isRedSuit(curr.suit) === isRedSuit(next.suit)) return false;
    if (curr.rank !== next.rank + 1) return false;
  }
  return true;
}

export function canDropOnFreeCellFoundation(
  card: PlayingCardData,
  foundation: readonly PlayingCardData[],
): boolean {
  if (foundation.length === 0) return card.rank === 1;
  const top = foundation[foundation.length - 1];
  return top.suit === card.suit && card.rank === top.rank + 1;
}

export function findFreeCellFoundationIndex(
  state: FreeCellState,
  card: PlayingCardData,
): number | null {
  for (let i = 0; i < state.foundations.length; i += 1) {
    if (canDropOnFreeCellFoundation(card, state.foundations[i])) {
      return i;
    }
  }
  return null;
}

export function canDropOnFreeCellTableau(
  movingCards: readonly PlayingCardData[],
  destColumn: readonly PlayingCardData[],
  state: FreeCellState,
): boolean {
  if (movingCards.length === 0) return false;
  const destIsEmpty = destColumn.length === 0;
  const maxAllowed = getMaxSupermoveCount(state, destIsEmpty);
  if (movingCards.length > maxAllowed) return false;

  if (destIsEmpty) return true;

  const top = destColumn[destColumn.length - 1];
  const head = movingCards[0];
  return isRedSuit(top.suit) !== isRedSuit(head.suit) && top.rank === head.rank + 1;
}

function getSourceCards(state: FreeCellState, from: FreeCellSource): PlayingCardData[] | null {
  if (from.zone === 'freecell') {
    const card = state.freeCells[from.index];
    return card ? [card] : null;
  }
  const col = state.columns[from.col];
  if (!col || !isValidFreeCellRun(col, from.cardIndex)) return null;
  return col.slice(from.cardIndex);
}

export function moveFreeCellCards(
  state: FreeCellState,
  from: FreeCellSource,
  to: FreeCellDestination,
): { state: FreeCellState; moved: boolean; toFoundation: boolean } {
  const moving = getSourceCards(state, from);
  if (!moving || moving.length === 0) {
    return { state, moved: false, toFoundation: false };
  }

  if (to.zone === 'freecell') {
    if (moving.length !== 1) return { state, moved: false, toFoundation: false };
    if (from.zone === 'freecell' && from.index === to.index) {
      return { state, moved: false, toFoundation: false };
    }
    if (state.freeCells[to.index] !== null) {
      return { state, moved: false, toFoundation: false };
    }
  } else if (to.zone === 'foundation') {
    if (moving.length !== 1) return { state, moved: false, toFoundation: false };
    const pile = state.foundations[to.index];
    if (!pile || !canDropOnFreeCellFoundation(moving[0], pile)) {
      return { state, moved: false, toFoundation: false };
    }
  } else {
    if (from.zone === 'tableau' && from.col === to.col) {
      return { state, moved: false, toFoundation: false };
    }
    const destCol = state.columns[to.col];
    if (!destCol || !canDropOnFreeCellTableau(moving, destCol, state)) {
      return { state, moved: false, toFoundation: false };
    }
  }

  const snapshot = takeSnapshot(state);
  const nextColumns = clonePiles(state.columns);
  const nextFreeCells = cloneFreeCells(state.freeCells);
  const nextFoundations = clonePiles(state.foundations);

  let removed: PlayingCardData[];
  if (from.zone === 'freecell') {
    removed = [nextFreeCells[from.index]!];
    nextFreeCells[from.index] = null;
  } else {
    removed = nextColumns[from.col].splice(from.cardIndex);
  }

  let scoreDelta = 0;
  const toFoundation = to.zone === 'foundation';

  if (to.zone === 'freecell') {
    nextFreeCells[to.index] = removed[0];
  } else if (to.zone === 'foundation') {
    nextFoundations[to.index].push(removed[0]);
    scoreDelta += 15;
  } else {
    nextColumns[to.col].push(...removed);
    if (from.zone === 'freecell') scoreDelta += 5;
  }

  return {
    moved: true,
    toFoundation,
    state: {
      ...state,
      columns: nextColumns,
      freeCells: nextFreeCells,
      foundations: nextFoundations,
      moves: state.moves + 1,
      score: state.score + scoreDelta,
      history: [...state.history, snapshot],
    },
  };
}

export function findBestFreeCellQuickMove(
  state: FreeCellState,
  from: FreeCellSource,
): FreeCellDestination | null {
  const moving = getSourceCards(state, from);
  if (!moving || moving.length === 0) return null;

  if (moving.length === 1) {
    const fIdx = findFreeCellFoundationIndex(state, moving[0]);
    if (fIdx !== null) return { zone: 'foundation', index: fIdx };
  }

  // Prioriza empilhar sobre carta compatível na mesa
  for (let col = 0; col < state.columns.length; col += 1) {
    if (from.zone === 'tableau' && from.col === col) continue;
    const dest = state.columns[col];
    if (dest.length > 0 && canDropOnFreeCellTableau(moving, dest, state)) {
      return { zone: 'tableau', col };
    }
  }

  // Se estiver na mesa (e não na base de coluna vazia), tenta coluna vazia
  if (from.zone === 'freecell' || from.cardIndex > 0) {
    for (let col = 0; col < state.columns.length; col += 1) {
      if (from.zone === 'tableau' && from.col === col) continue;
      const dest = state.columns[col];
      if (dest.length === 0 && canDropOnFreeCellTableau(moving, dest, state)) {
        return { zone: 'tableau', col };
      }
    }
  }

  // Por fim, envia carta única para uma célula livre
  if (moving.length === 1 && from.zone === 'tableau') {
    const emptyCell = state.freeCells.findIndex((c) => c === null);
    if (emptyCell >= 0) return { zone: 'freecell', index: emptyCell };
  }

  return null;
}

export function isSafeForFoundation(state: FreeCellState, card: PlayingCardData): boolean {
  if (card.rank <= 2) return true;
  const cardIsRed = isRedSuit(card.suit);
  let oppositeMinRank = 13;
  let oppositeCount = 0;

  for (const pile of state.foundations) {
    if (pile.length === 0) continue;
    const top = pile[pile.length - 1];
    if (isRedSuit(top.suit) !== cardIsRed) {
      oppositeCount += 1;
      if (top.rank < oppositeMinRank) oppositeMinRank = top.rank;
    }
  }

  if (oppositeCount < 2) oppositeMinRank = 0;
  return oppositeMinRank >= card.rank - 1;
}

export function autoSendSafeFreeCellStep(state: FreeCellState): {
  state: FreeCellState;
  moved: boolean;
} {
  for (let i = 0; i < state.freeCells.length; i += 1) {
    const card = state.freeCells[i];
    if (!card || !isSafeForFoundation(state, card)) continue;
    const fIdx = findFreeCellFoundationIndex(state, card);
    if (fIdx !== null) {
      const res = moveFreeCellCards(
        state,
        { zone: 'freecell', index: i },
        { zone: 'foundation', index: fIdx },
      );
      if (res.moved) return { state: res.state, moved: true };
    }
  }

  for (let col = 0; col < state.columns.length; col += 1) {
    const pile = state.columns[col];
    if (pile.length === 0) continue;
    const top = pile[pile.length - 1];
    if (!isSafeForFoundation(state, top)) continue;
    const fIdx = findFreeCellFoundationIndex(state, top);
    if (fIdx !== null) {
      const res = moveFreeCellCards(
        state,
        { zone: 'tableau', col, cardIndex: pile.length - 1 },
        { zone: 'foundation', index: fIdx },
      );
      if (res.moved) return { state: res.state, moved: true };
    }
  }

  return { state, moved: false };
}

export function isFreeCellWon(state: FreeCellState): boolean {
  return state.foundations.every((pile) => pile.length === 13);
}

/**
 * Auto-Completar disponível quando todas as colunas já estão em ordem estritamente decrescente
 * (nenhuma carta menor presa acima de uma carta maior).
 */
export function canAutoCompleteFreeCell(state: FreeCellState): boolean {
  if (isFreeCellWon(state)) return false;
  return state.columns.every((col) => {
    for (let i = 0; i < col.length - 1; i += 1) {
      if (col[i].rank < col[i + 1].rank) return false;
    }
    return true;
  });
}

export function stepAutoCompleteFreeCell(state: FreeCellState): {
  state: FreeCellState;
  moved: boolean;
} {
  if (isFreeCellWon(state)) return { state, moved: false };

  let bestFrom: FreeCellSource | null = null;
  let bestFIdx = -1;
  let bestRank = 99;

  for (let i = 0; i < state.freeCells.length; i += 1) {
    const card = state.freeCells[i];
    if (!card) continue;
    const fIdx = findFreeCellFoundationIndex(state, card);
    if (fIdx !== null && card.rank < bestRank) {
      bestRank = card.rank;
      bestFrom = { zone: 'freecell', index: i };
      bestFIdx = fIdx;
    }
  }

  for (let col = 0; col < state.columns.length; col += 1) {
    const pile = state.columns[col];
    if (pile.length === 0) continue;
    const top = pile[pile.length - 1];
    const fIdx = findFreeCellFoundationIndex(state, top);
    if (fIdx !== null && top.rank < bestRank) {
      bestRank = top.rank;
      bestFrom = { zone: 'tableau', col, cardIndex: pile.length - 1 };
      bestFIdx = fIdx;
    }
  }

  if (!bestFrom || bestFIdx < 0) return { state, moved: false };
  const res = moveFreeCellCards(state, bestFrom, { zone: 'foundation', index: bestFIdx });
  return { state: res.state, moved: res.moved };
}

export function undoFreeCellMove(state: FreeCellState): { state: FreeCellState; undone: boolean } {
  if (state.history.length === 0) return { state, undone: false };
  const nextHistory = [...state.history];
  const last = nextHistory.pop()!;
  return {
    undone: true,
    state: {
      ...state,
      columns: last.columns,
      freeCells: last.freeCells,
      foundations: last.foundations,
      score: last.score,
      moves: state.moves + 1,
      history: nextHistory,
    },
  };
}

export function getFreeCellHint(state: FreeCellState): FreeCellHint | null {
  if (isFreeCellWon(state)) return null;

  // 1. Célula livre → Fundação
  for (let i = 0; i < state.freeCells.length; i += 1) {
    const card = state.freeCells[i];
    if (!card) continue;
    const fIdx = findFreeCellFoundationIndex(state, card);
    if (fIdx !== null) {
      return {
        from: { zone: 'freecell', index: i },
        to: { zone: 'foundation', index: fIdx },
      };
    }
  }

  // 2. Mesa → Fundação
  for (let col = 0; col < state.columns.length; col += 1) {
    const pile = state.columns[col];
    if (pile.length === 0) continue;
    const top = pile[pile.length - 1];
    const fIdx = findFreeCellFoundationIndex(state, top);
    if (fIdx !== null) {
      return {
        from: { zone: 'tableau', col, cardIndex: pile.length - 1 },
        to: { zone: 'foundation', index: fIdx },
      };
    }
  }

  // 3. Célula livre → Mesa (empilhando sobre sequência)
  for (let i = 0; i < state.freeCells.length; i += 1) {
    const card = state.freeCells[i];
    if (!card) continue;
    for (let col = 0; col < state.columns.length; col += 1) {
      const dest = state.columns[col];
      if (dest.length > 0 && canDropOnFreeCellTableau([card], dest, state)) {
        return {
          from: { zone: 'freecell', index: i },
          to: { zone: 'tableau', col },
        };
      }
    }
  }

  // 4. Mesa → Mesa (evitando quebrar sequência já montada)
  for (let fromCol = 0; fromCol < state.columns.length; fromCol += 1) {
    const pile = state.columns[fromCol];
    if (pile.length === 0) continue;

    // Encontra o início da maior sequência válida no final da coluna
    let runStart = pile.length - 1;
    while (runStart > 0 && isValidFreeCellRun(pile, runStart - 1)) {
      runStart -= 1;
    }

    const moving = pile.slice(runStart);
    for (let toCol = 0; toCol < state.columns.length; toCol += 1) {
      if (toCol === fromCol) continue;
      const dest = state.columns[toCol];
      if (dest.length === 0 && runStart === 0) continue;
      if (dest.length > 0 && canDropOnFreeCellTableau(moving, dest, state)) {
        return {
          from: { zone: 'tableau', col: fromCol, cardIndex: runStart },
          to: { zone: 'tableau', col: toCol },
        };
      }
    }
  }

  // 5. Liberar carta para coluna vazia ou célula livre
  const emptyCol = state.columns.findIndex((c) => c.length === 0);
  if (emptyCol >= 0) {
    for (let fromCol = 0; fromCol < state.columns.length; fromCol += 1) {
      const pile = state.columns[fromCol];
      if (pile.length > 1) {
        return {
          from: { zone: 'tableau', col: fromCol, cardIndex: pile.length - 1 },
          to: { zone: 'tableau', col: emptyCol },
        };
      }
    }
  }

  const emptyCell = state.freeCells.findIndex((c) => c === null);
  if (emptyCell >= 0) {
    for (let fromCol = 0; fromCol < state.columns.length; fromCol += 1) {
      const pile = state.columns[fromCol];
      if (pile.length > 0) {
        return {
          from: { zone: 'tableau', col: fromCol, cardIndex: pile.length - 1 },
          to: { zone: 'freecell', index: emptyCell },
        };
      }
    }
  }

  return null;
}

export function hasAnyFreeCellMove(state: FreeCellState): boolean {
  return getFreeCellHint(state) !== null;
}
