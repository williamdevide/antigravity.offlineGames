import type { Difficulty } from '../../types/game';

export type MemoryMode = '1p' | '2p';

export interface MemoryGridConfig {
  cols: number;
  rows: number;
  pairs: number;
  targetMoves3Stars: number;
  targetMoves2Stars: number;
}

export interface MemoryCard {
  id: string;
  pairId: number;
  iconId: number;
  matched: boolean;
}

export interface MemoryState {
  difficulty: Difficulty;
  mode: MemoryMode;
  level: number;
  cols: number;
  rows: number;
  totalPairs: number;
  cards: MemoryCard[];
  flippedIndices: number[];
  moves: number;
  matches: number;
  score: number;
  combo: number;
  bestCombo: number;
  currentPlayer: 1 | 2;
  scores2p: [number, number];
  phase: 'playing' | 'mismatch' | 'won';
  lastMatchIndices: number[];
  elapsedSec: number;
}

export type MemoryFlipResult = 'ignored' | 'flipped' | 'match' | 'mismatch' | 'won';

export const TOTAL_MEMORY_ICONS = 18;

const GRID_CONFIG: Record<Difficulty, MemoryGridConfig> = {
  easy: { cols: 4, rows: 3, pairs: 6, targetMoves3Stars: 10, targetMoves2Stars: 14 },
  normal: { cols: 4, rows: 4, pairs: 8, targetMoves3Stars: 14, targetMoves2Stars: 20 },
  hard: { cols: 5, rows: 4, pairs: 10, targetMoves3Stars: 18, targetMoves2Stars: 26 },
  extraHard: { cols: 6, rows: 6, pairs: 18, targetMoves3Stars: 32, targetMoves2Stars: 46 },
};

export function getMemoryGridConfig(difficulty: Difficulty): MemoryGridConfig {
  return GRID_CONFIG[difficulty];
}

function shuffleInPlace<T>(items: T[], rng: () => number): T[] {
  for (let i = items.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = items[i];
    items[i] = items[j];
    items[j] = tmp;
  }
  return items;
}

export function createMemoryGame(
  difficulty: Difficulty,
  mode: MemoryMode,
  level: number,
  rng: () => number = Math.random,
): MemoryState {
  const cfg = getMemoryGridConfig(difficulty);
  const iconPool = Array.from({ length: TOTAL_MEMORY_ICONS }, (_, idx) => idx);
  shuffleInPlace(iconPool, rng);

  const selectedIcons = iconPool.slice(0, cfg.pairs);
  const deck: MemoryCard[] = [];

  for (let pairId = 0; pairId < selectedIcons.length; pairId += 1) {
    const iconId = selectedIcons[pairId];
    deck.push(
      { id: `p${pairId}-a`, pairId, iconId, matched: false },
      { id: `p${pairId}-b`, pairId, iconId, matched: false },
    );
  }

  shuffleInPlace(deck, rng);

  return {
    difficulty,
    mode,
    level,
    cols: cfg.cols,
    rows: cfg.rows,
    totalPairs: cfg.pairs,
    cards: deck,
    flippedIndices: [],
    moves: 0,
    matches: 0,
    score: 0,
    combo: 0,
    bestCombo: 0,
    currentPlayer: 1,
    scores2p: [0, 0],
    phase: 'playing',
    lastMatchIndices: [],
    elapsedSec: 0,
  };
}

export function isMemoryWon(state: MemoryState): boolean {
  return state.phase === 'won' || state.matches >= state.totalPairs;
}

export function getMemoryComboMultiplier(combo: number): number {
  return Math.max(1, Math.min(5, combo));
}

export function flipMemoryCard(
  state: MemoryState,
  index: number,
): { state: MemoryState; result: MemoryFlipResult } {
  if (state.phase !== 'playing') {
    return { state, result: 'ignored' };
  }
  if (index < 0 || index >= state.cards.length) {
    return { state, result: 'ignored' };
  }
  const target = state.cards[index];
  if (target.matched || state.flippedIndices.includes(index) || state.flippedIndices.length >= 2) {
    return { state, result: 'ignored' };
  }

  if (state.flippedIndices.length === 0) {
    return {
      state: {
        ...state,
        flippedIndices: [index],
        lastMatchIndices: [],
      },
      result: 'flipped',
    };
  }

  const firstIdx = state.flippedIndices[0];
  const firstCard = state.cards[firstIdx];
  const nextMoves = state.moves + 1;

  if (firstCard.pairId === target.pairId) {
    const nextCards = state.cards.map((card, idx) =>
      idx === firstIdx || idx === index ? { ...card, matched: true } : card,
    );
    const nextMatches = state.matches + 1;
    const nextCombo = state.combo + 1;
    const nextBestCombo = Math.max(state.bestCombo, nextCombo);
    const gainedScore = 100 * getMemoryComboMultiplier(nextCombo);
    const nextScores2p: [number, number] = [...state.scores2p] as [number, number];
    if (state.mode === '2p') {
      nextScores2p[state.currentPlayer - 1] += 1;
    }

    const won = nextMatches >= state.totalPairs;
    return {
      state: {
        ...state,
        cards: nextCards,
        flippedIndices: [],
        moves: nextMoves,
        matches: nextMatches,
        score: state.score + gainedScore,
        combo: nextCombo,
        bestCombo: nextBestCombo,
        scores2p: nextScores2p,
        phase: won ? 'won' : 'playing',
        lastMatchIndices: [firstIdx, index],
      },
      result: won ? 'won' : 'match',
    };
  }

  // Erro: mantém as duas viradas temporariamente até a UI chamar resolveMemoryMismatch
  return {
    state: {
      ...state,
      flippedIndices: [firstIdx, index],
      moves: nextMoves,
      combo: 0,
      phase: 'mismatch',
      lastMatchIndices: [],
    },
    result: 'mismatch',
  };
}

export function resolveMemoryMismatch(state: MemoryState): MemoryState {
  if (state.phase !== 'mismatch') return state;
  return {
    ...state,
    flippedIndices: [],
    phase: 'playing',
    // No modo 2P, errou o par passa a vez ao outro jogador
    currentPlayer: state.mode === '2p' ? (state.currentPlayer === 1 ? 2 : 1) : state.currentPlayer,
  };
}

export function getMemoryWinner(state: MemoryState): 1 | 2 | 'draw' {
  if (state.scores2p[0] > state.scores2p[1]) return 1;
  if (state.scores2p[1] > state.scores2p[0]) return 2;
  return 'draw';
}

export function computeMemoryStars(state: MemoryState): number {
  const cfg = getMemoryGridConfig(state.difficulty);
  if (state.moves <= cfg.targetMoves3Stars) return 3;
  if (state.moves <= cfg.targetMoves2Stars) return 2;
  return 1;
}
