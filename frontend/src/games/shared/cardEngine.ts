import { createSeededRng } from './gridEngine.ts';

export type CardSuit = 'spades' | 'hearts' | 'diamonds' | 'clubs';
export type CardRank = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13;

export interface PlayingCardData {
  id: string;
  suit: CardSuit;
  rank: CardRank;
  faceUp: boolean;
}

export const ALL_SUITS: readonly CardSuit[] = [
  'spades',
  'hearts',
  'diamonds',
  'clubs',
] as const;

const ALL_RANKS: readonly CardRank[] = [
  1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13,
] as const;

const TRUCO_RANKS: readonly CardRank[] = [
  1, 2, 3, 4, 5, 6, 7, 11, 12, 13,
] as const;

export function isRedSuit(suit: CardSuit): boolean {
  return suit === 'hearts' || suit === 'diamonds';
}

export function getRankLabel(rank: CardRank): string {
  switch (rank) {
    case 1:
      return 'A';
    case 11:
      return 'J';
    case 12:
      return 'Q';
    case 13:
      return 'K';
    default:
      return String(rank);
  }
}

export function getSuitSymbol(suit: CardSuit): string {
  switch (suit) {
    case 'spades':
      return '♠';
    case 'hearts':
      return '♥';
    case 'diamonds':
      return '♦';
    case 'clubs':
      return '♣';
  }
}

export function getCardImageUrl(suit: CardSuit, rank: CardRank): string {
  return `/cards/${suit}-${rank}.webp`;
}

/**
 * Embaralha uma coleção sem mutar o array original usando Fisher-Yates determinístico.
 */
export function shuffleWithSeed<T>(items: readonly T[], seed: number): T[] {
  const result = [...items];
  const rng = createSeededRng(seed);
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = result[i];
    result[i] = result[j];
    result[j] = tmp;
  }
  return result;
}

function resolveSeed(seed?: number): number {
  if (typeof seed === 'number' && Number.isFinite(seed)) {
    return seed >>> 0;
  }
  return Math.floor(Math.random() * 0xffffffff) >>> 0;
}

/**
 * Cria um baralho padrão de 52 cartas embaralhadas.
 */
export function createStandardDeck(
  seed?: number,
  faceUp = false,
): PlayingCardData[] {
  const deck: PlayingCardData[] = [];
  for (const suit of ALL_SUITS) {
    for (const rank of ALL_RANKS) {
      deck.push({
        id: `${suit}-${rank}`,
        suit,
        rank,
        faceUp,
      });
    }
  }
  return shuffleWithSeed(deck, resolveSeed(seed));
}

/**
 * Cria um baralho limpo de Truco Paulista com 40 cartas (sem 8, 9 e 10).
 */
export function createTrucoDeck(seed?: number): PlayingCardData[] {
  const deck: PlayingCardData[] = [];
  for (const suit of ALL_SUITS) {
    for (const rank of TRUCO_RANKS) {
      deck.push({
        id: `${suit}-${rank}`,
        suit,
        rank,
        faceUp: false,
      });
    }
  }
  return shuffleWithSeed(deck, resolveSeed(seed));
}
