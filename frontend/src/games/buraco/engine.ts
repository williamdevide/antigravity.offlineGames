import {
  ALL_SUITS,
  shuffleWithSeed,
  type CardRank,
  type CardSuit,
  type PlayingCardData,
} from '../shared/cardEngine.ts';
import type { Difficulty } from '../../types/game';

export type BuracoSide = 'player' | 'bot';
export type BuracoPhase = 'draw' | 'play' | 'game_over';

export interface BuracoMeld {
  id: string;
  owner: BuracoSide;
  suit: CardSuit;
  cards: PlayingCardData[];
  hasWildcard: boolean;
  wildcardCardId: string | null;
  isCanastra: boolean;
  canastraType: 'none' | 'clean' | 'dirty';
}

export interface BuracoScoreBreakdown {
  cardsOnTable: number;
  cleanCanastras: number;
  dirtyCanastras: number;
  canastraPoints: number;
  batidaBonus: number;
  handPenalty: number;
  mortoPenalty: number;
  total: number;
}

export interface BuracoState {
  difficulty: Difficulty;
  level: number;
  seed: number;
  phase: BuracoPhase;
  turn: BuracoSide;
  turnNumber: number;
  stock: PlayingCardData[];
  discard: PlayingCardData[];
  playerHand: PlayingCardData[];
  botHand: PlayingCardData[];
  playerMorto: PlayingCardData[];
  botMorto: PlayingCardData[];
  playerTookMorto: boolean;
  botTookMorto: boolean;
  playerMelds: BuracoMeld[];
  botMelds: BuracoMeld[];
  nextMeldSeq: number;
  batidaBy: BuracoSide | null;
  endedByEmptyStock: boolean;
  winner: BuracoSide | 'draw' | null;
  lastAction: string;
  playerScore: BuracoScoreBreakdown;
  botScore: BuracoScoreBreakdown;
  sortMode: 'suit' | 'rank';
}

export interface MeldEvaluation {
  valid: boolean;
  suit: CardSuit | null;
  orderedCards: PlayingCardData[];
  hasWildcard: boolean;
  wildcardCardId: string | null;
  isCanastra: boolean;
  canastraType: 'none' | 'clean' | 'dirty';
  reason?: string;
}

export interface ActionResult {
  state: BuracoState;
  ok: boolean;
  message?: string;
}

export const BURACO_CARD_POINTS = {
  ace: 15,
  high: 10, // 2, 8, 9, 10, J, Q, K
  low: 5, // 3, 4, 5, 6, 7
} as const;

export const BURACO_BONUS = {
  cleanCanastra: 200,
  dirtyCanastra: 100,
  batida: 100,
  unclaimedMorto: 100,
} as const;

const SUIT_ORDER: Record<CardSuit, number> = {
  spades: 0,
  hearts: 1,
  clubs: 2,
  diamonds: 3,
};

function resolveSeed(seed?: number): number {
  if (typeof seed === 'number' && Number.isFinite(seed)) {
    return seed >>> 0;
  }
  return Math.floor(Math.random() * 0xffffffff) >>> 0;
}

export function getBuracoCardPoints(card: Pick<PlayingCardData, 'rank'>): number {
  if (card.rank === 1) return BURACO_CARD_POINTS.ace;
  if (card.rank === 2 || card.rank >= 8) return BURACO_CARD_POINTS.high;
  return BURACO_CARD_POINTS.low;
}

/**
 * Cria 2 baralhos completos (104 cartas) com IDs únicos d1-* / d2-*.
 */
export function createBuracoDeck(seed?: number): PlayingCardData[] {
  const cards: PlayingCardData[] = [];
  for (const deckNum of [1, 2] as const) {
    for (const suit of ALL_SUITS) {
      for (let rank = 1; rank <= 13; rank += 1) {
        cards.push({
          id: `d${deckNum}-${suit}-${rank}`,
          suit,
          rank: rank as CardRank,
          faceUp: false,
        });
      }
    }
  }
  return shuffleWithSeed(cards, resolveSeed(seed));
}

export function sortBuracoHand(
  hand: readonly PlayingCardData[],
  mode: 'suit' | 'rank' = 'suit',
): PlayingCardData[] {
  return [...hand].sort((a, b) => {
    if (mode === 'rank') {
      if (a.rank !== b.rank) return a.rank - b.rank;
      return SUIT_ORDER[a.suit] - SUIT_ORDER[b.suit];
    }
    if (SUIT_ORDER[a.suit] !== SUIT_ORDER[b.suit]) {
      return SUIT_ORDER[a.suit] - SUIT_ORDER[b.suit];
    }
    if (a.rank !== b.rank) return a.rank - b.rank;
    return a.id.localeCompare(b.id);
  });
}

function tryArrangeSequence(
  naturals: PlayingCardData[],
  wild: PlayingCardData | null,
  aceHigh: boolean,
): { ordered: PlayingCardData[]; hasWildcard: boolean } | null {
  const mapped = naturals.map((card) => ({
    card,
    pos: card.rank === 1 && aceHigh ? 14 : card.rank,
  }));
  mapped.sort((a, b) => a.pos - b.pos);

  // Não permite ranks duplicados na mesma sequência
  for (let i = 1; i < mapped.length; i += 1) {
    if (mapped[i].pos === mapped[i - 1].pos) return null;
  }

  let gapIndex: number | null = null;
  let totalMissing = 0;

  for (let i = 1; i < mapped.length; i += 1) {
    const diff = mapped[i].pos - mapped[i - 1].pos;
    if (diff > 1) {
      totalMissing += diff - 1;
      gapIndex = i;
    }
  }

  if (!wild) {
    if (totalMissing > 0) return null;
    return {
      ordered: mapped.map((m) => m.card),
      hasWildcard: false,
    };
  }

  // Com 1 coringa: precisa preencher exatamente 1 buraco interno OU entrar numa ponta válida
  if (totalMissing > 1) return null;

  if (totalMissing === 1 && gapIndex !== null) {
    const ordered: PlayingCardData[] = [];
    for (let i = 0; i < mapped.length; i += 1) {
      if (i === gapIndex) ordered.push(wild);
      ordered.push(mapped[i].card);
    }
    return { ordered, hasWildcard: true };
  }

  // Sem buracos internos: verifica se o 2 cabe naturalmente (mesmo naipe, pos 2)
  const minPos = mapped[0].pos;
  const maxPos = mapped[mapped.length - 1].pos;
  const suit = mapped[0].card.suit;
  const sameSuitTwo = wild.suit === suit;

  if (sameSuitTwo && minPos === 3) {
    return { ordered: [wild, ...mapped.map((m) => m.card)], hasWildcard: false };
  }
  if (sameSuitTwo && minPos === 1 && maxPos >= 3 && mapped[1]?.pos === 3) {
    // Nunca acontece aqui pois totalMissing === 0, mas mantido por clareza
    return {
      ordered: [mapped[0].card, wild, ...mapped.slice(1).map((m) => m.card)],
      hasWildcard: false,
    };
  }

  // Caso contrário, entra como coringa numa ponta válida (preferencialmente na ponta mais alta <= 14)
  if (maxPos < 14 && !(aceHigh && maxPos === 14)) {
    return { ordered: [...mapped.map((m) => m.card), wild], hasWildcard: true };
  }
  if (minPos > 1) {
    return { ordered: [wild, ...mapped.map((m) => m.card)], hasWildcard: true };
  }

  return null;
}

/**
 * Avalia se um conjunto de cartas forma uma sequência válida de Buraco Aberto.
 * Regras:
 * - Mínimo 3 cartas
 * - Mesmo naipe (carta 2 atua como coringa, no máximo 1 carta 2 por jogo)
 * - Ás pode ser baixo (A-2-3) ou alto (Q-K-A)
 * - 2 do mesmo naipe em sua posição natural conta como limpa (sem coringa)
 * - 7+ cartas formam canastra (limpa = +200, suja = +100)
 */
export function evaluateBuracoMeld(cards: readonly PlayingCardData[]): MeldEvaluation {
  if (cards.length < 3) {
    return {
      valid: false,
      suit: null,
      orderedCards: [],
      hasWildcard: false,
      wildcardCardId: null,
      isCanastra: false,
      canastraType: 'none',
      reason: 'Selecione pelo menos 3 cartas.',
    };
  }

  const twos = cards.filter((c) => c.rank === 2);
  if (twos.length > 1) {
    return {
      valid: false,
      suit: null,
      orderedCards: [],
      hasWildcard: false,
      wildcardCardId: null,
      isCanastra: false,
      canastraType: 'none',
      reason: 'No máximo 1 carta 2 (coringa) por jogo.',
    };
  }

  const nonTwos = cards.filter((c) => c.rank !== 2);
  if (nonTwos.length < 2) {
    return {
      valid: false,
      suit: null,
      orderedCards: [],
      hasWildcard: false,
      wildcardCardId: null,
      isCanastra: false,
      canastraType: 'none',
      reason: 'Precisa de pelo menos 2 cartas naturais do mesmo naipe.',
    };
  }

  const suit = nonTwos[0].suit;
  if (nonTwos.some((c) => c.suit !== suit)) {
    return {
      valid: false,
      suit: null,
      orderedCards: [],
      hasWildcard: false,
      wildcardCardId: null,
      isCanastra: false,
      canastraType: 'none',
      reason: 'As cartas naturais precisam ser do mesmo naipe.',
    };
  }

  const two = twos[0] ?? null;
  const hasNaturalAce = nonTwos.some((c) => c.rank === 1);
  const hasHighCards = nonTwos.some((c) => c.rank >= 10);
  const hasLowCards = nonTwos.some((c) => c.rank >= 3 && c.rank <= 6);

  // Tenta primeiro como jogo LIMPO (2 do mesmo naipe como carta natural em A-2-3 / 2-3-4)
  if (two && two.suit === suit) {
    const asClean = tryArrangeSequence([...nonTwos, two], null, false);
    if (asClean) {
      const isCanastra = asClean.ordered.length >= 7;
      return {
        valid: true,
        suit,
        orderedCards: asClean.ordered,
        hasWildcard: false,
        wildcardCardId: null,
        isCanastra,
        canastraType: isCanastra ? 'clean' : 'none',
      };
    }
  }

  // Decide ordem de teste Ás alto vs baixo (evita que A fique como baixo por engano em Q-K-A)
  const modes: boolean[] =
    hasNaturalAce && hasHighCards && !hasLowCards ? [true, false] : [false, true];

  for (const aceHigh of modes) {
    const result = tryArrangeSequence(nonTwos, two, aceHigh);
    if (result) {
      const isCanastra = result.ordered.length >= 7;
      return {
        valid: true,
        suit,
        orderedCards: result.ordered,
        hasWildcard: result.hasWildcard,
        wildcardCardId: result.hasWildcard && two ? two.id : null,
        isCanastra,
        canastraType: isCanastra ? (result.hasWildcard ? 'dirty' : 'clean') : 'none',
      };
    }
  }

  return {
    valid: false,
    suit: null,
    orderedCards: [],
    hasWildcard: false,
    wildcardCardId: null,
    isCanastra: false,
    canastraType: 'none',
    reason: 'As cartas não formam uma sequência válida.',
  };
}

export function calculateBuracoScore(
  melds: readonly BuracoMeld[],
  hand: readonly PlayingCardData[],
  tookMorto: boolean,
  gotBatida: boolean,
): BuracoScoreBreakdown {
  let cardsOnTable = 0;
  let cleanCanastras = 0;
  let dirtyCanastras = 0;

  for (const meld of melds) {
    for (const card of meld.cards) {
      cardsOnTable += getBuracoCardPoints(card);
    }
    if (meld.canastraType === 'clean') cleanCanastras += 1;
    if (meld.canastraType === 'dirty') dirtyCanastras += 1;
  }

  let handPenalty = 0;
  for (const card of hand) {
    handPenalty += getBuracoCardPoints(card);
  }

  const canastraPoints =
    cleanCanastras * BURACO_BONUS.cleanCanastra +
    dirtyCanastras * BURACO_BONUS.dirtyCanastra;
  const batidaBonus = gotBatida ? BURACO_BONUS.batida : 0;
  const mortoPenalty = tookMorto ? 0 : BURACO_BONUS.unclaimedMorto;
  const total = cardsOnTable + canastraPoints + batidaBonus - handPenalty - mortoPenalty;

  return {
    cardsOnTable,
    cleanCanastras,
    dirtyCanastras,
    canastraPoints,
    batidaBonus,
    handPenalty,
    mortoPenalty,
    total,
  };
}

function withScores(state: BuracoState): BuracoState {
  return {
    ...state,
    playerScore: calculateBuracoScore(
      state.playerMelds,
      state.playerHand,
      state.playerTookMorto,
      state.batidaBy === 'player',
    ),
    botScore: calculateBuracoScore(
      state.botMelds,
      state.botHand,
      state.botTookMorto,
      state.batidaBy === 'bot',
    ),
  };
}

function finishMatch(
  state: BuracoState,
  batidaBy: BuracoSide | null,
  endedByEmptyStock: boolean,
  lastAction: string,
): BuracoState {
  const scored = withScores({
    ...state,
    phase: 'game_over',
    batidaBy,
    endedByEmptyStock,
    lastAction,
  });

  let winner: BuracoSide | 'draw' = 'draw';
  if (scored.playerScore.total > scored.botScore.total) winner = 'player';
  else if (scored.botScore.total > scored.playerScore.total) winner = 'bot';

  return {
    ...scored,
    winner,
  };
}

export function createBuracoGame(
  difficulty: Difficulty,
  level = 1,
  seed?: number,
): BuracoState {
  const resolvedSeed = resolveSeed(seed);
  const deck = createBuracoDeck(resolvedSeed);
  let cursor = 0;

  const deal = (count: number, faceUp: boolean): PlayingCardData[] => {
    const slice = deck.slice(cursor, cursor + count).map((c) => ({ ...c, faceUp }));
    cursor += count;
    return slice;
  };

  const playerHand = sortBuracoHand(deal(11, true), 'suit');
  const botHand = sortBuracoHand(deal(11, false), 'suit');
  const playerMorto = deal(11, false);
  const botMorto = deal(11, false);
  const discard = deal(1, true);
  const stock = deck.slice(cursor).map((c) => ({ ...c, faceUp: false }));

  const initial: BuracoState = {
    difficulty,
    level,
    seed: resolvedSeed,
    phase: 'draw',
    turn: 'player',
    turnNumber: 1,
    stock,
    discard,
    playerHand,
    botHand,
    playerMorto,
    botMorto,
    playerTookMorto: false,
    botTookMorto: false,
    playerMelds: [],
    botMelds: [],
    nextMeldSeq: 1,
    batidaBy: null,
    endedByEmptyStock: false,
    winner: null,
    lastAction: 'Sua vez: compre 1 carta do monte ou pegue todo o lixo.',
    playerScore: {
      cardsOnTable: 0,
      cleanCanastras: 0,
      dirtyCanastras: 0,
      canastraPoints: 0,
      batidaBonus: 0,
      handPenalty: 0,
      mortoPenalty: 100,
      total: 0,
    },
    botScore: {
      cardsOnTable: 0,
      cleanCanastras: 0,
      dirtyCanastras: 0,
      canastraPoints: 0,
      batidaBonus: 0,
      handPenalty: 0,
      mortoPenalty: 100,
      total: 0,
    },
    sortMode: 'suit',
  };

  return withScores(initial);
}

function getHand(state: BuracoState, side: BuracoSide): PlayingCardData[] {
  return side === 'player' ? state.playerHand : state.botHand;
}

function setHand(state: BuracoState, side: BuracoSide, hand: PlayingCardData[]): BuracoState {
  const sorted = side === 'player' ? sortBuracoHand(hand, state.sortMode) : hand;
  return side === 'player' ? { ...state, playerHand: sorted } : { ...state, botHand: sorted };
}

function getMelds(state: BuracoState, side: BuracoSide): BuracoMeld[] {
  return side === 'player' ? state.playerMelds : state.botMelds;
}

function setMelds(state: BuracoState, side: BuracoSide, melds: BuracoMeld[]): BuracoState {
  return side === 'player' ? { ...state, playerMelds: melds } : { ...state, botMelds: melds };
}

export function hasCanastra(state: BuracoState, side: BuracoSide): boolean {
  return getMelds(state, side).some((m) => m.isCanastra);
}

function checkMortoOrBatida(state: BuracoState, side: BuracoSide, fromDiscard: boolean): BuracoState {
  const hand = getHand(state, side);
  if (hand.length > 0) return state;

  const tookMorto = side === 'player' ? state.playerTookMorto : state.botTookMorto;
  const morto = side === 'player' ? state.playerMorto : state.botMorto;
  const label = side === 'player' ? 'Você' : 'Bot';

  if (!tookMorto && morto.length > 0) {
    const faceUpMorto = morto.map((c) => ({ ...c, faceUp: side === 'player' }));
    const updated: BuracoState =
      side === 'player'
        ? {
            ...state,
            playerHand: sortBuracoHand(faceUpMorto, state.sortMode),
            playerMorto: [],
            playerTookMorto: true,
            lastAction: `${label} pegou o morto (11 cartas)!`,
          }
        : {
            ...state,
            botHand: faceUpMorto,
            botMorto: [],
            botTookMorto: true,
            lastAction: `${label} pegou o morto!`,
          };
    return withScores(updated);
  }

  // Já pegou o morto: se tem canastra, bate com +100!
  if (hasCanastra(state, side)) {
    return finishMatch(state, side, false, `${label} bateu com canastra (+100 pts)!`);
  }

  // Sem canastra após descartar última carta → encerra sem bônus para evitar soft-lock
  if (fromDiscard) {
    return finishMatch(state, null, false, `${label} zerou a mão sem canastra.`);
  }

  return state;
}

export function drawFromStock(state: BuracoState, side: BuracoSide = state.turn): ActionResult {
  if (state.phase !== 'draw' || state.turn !== side) {
    return { state, ok: false, message: 'Não é o momento de comprar.' };
  }
  if (state.stock.length === 0) {
    return {
      state: finishMatch(state, null, true, 'O monte acabou! Fim da partida.'),
      ok: true,
    };
  }

  const nextStock = [...state.stock];
  const drawn = nextStock.pop()!;
  const revealed = { ...drawn, faceUp: side === 'player' };
  const nextHand = [...getHand(state, side), revealed];
  const nextState = setHand(
    {
      ...state,
      stock: nextStock,
      phase: 'play',
      lastAction:
        side === 'player'
          ? 'Você comprou 1 carta do monte.'
          : 'Bot comprou 1 carta do monte.',
    },
    side,
    nextHand,
  );

  return { state: withScores(nextState), ok: true };
}

export function takeDiscardPile(state: BuracoState, side: BuracoSide = state.turn): ActionResult {
  if (state.phase !== 'draw' || state.turn !== side) {
    return { state, ok: false, message: 'Não é o momento de pegar o lixo.' };
  }
  if (state.discard.length === 0) {
    return { state, ok: false, message: 'O lixo está vazio.' };
  }

  const takenCount = state.discard.length;
  const taken = state.discard.map((c) => ({ ...c, faceUp: side === 'player' }));
  const nextHand = [...getHand(state, side), ...taken];
  const nextState = setHand(
    {
      ...state,
      discard: [],
      phase: 'play',
      lastAction:
        side === 'player'
          ? `Você pegou todo o lixo (${takenCount} carta${takenCount > 1 ? 's' : ''}).`
          : `Bot pegou todo o lixo (${takenCount} carta${takenCount > 1 ? 's' : ''}).`,
    },
    side,
    nextHand,
  );

  return { state: withScores(nextState), ok: true };
}

export function meldCardsFromHand(
  state: BuracoState,
  side: BuracoSide,
  cardIds: readonly string[],
): ActionResult {
  if (state.phase !== 'play' || state.turn !== side) {
    return { state, ok: false, message: 'Compre uma carta antes de baixar jogos.' };
  }

  const uniqueIds = Array.from(new Set(cardIds));
  const hand = getHand(state, side);
  const selected = hand.filter((c) => uniqueIds.includes(c.id));
  if (selected.length !== uniqueIds.length) {
    return { state, ok: false, message: 'Cartas inválidas na seleção.' };
  }

  const evalResult = evaluateBuracoMeld(selected);
  if (!evalResult.valid || !evalResult.suit) {
    return { state, ok: false, message: evalResult.reason ?? 'Sequência inválida.' };
  }

  const remainingHand = hand.filter((c) => !uniqueIds.includes(c.id));
  const tookMorto = side === 'player' ? state.playerTookMorto : state.botTookMorto;
  const willHaveCanastra = evalResult.isCanastra || hasCanastra(state, side);

  // Não deixa zerar a mão ao baixar se já pegou o morto e não tem canastra
  if (remainingHand.length === 0 && tookMorto && !willHaveCanastra) {
    return {
      state,
      ok: false,
      message: 'Você precisa de ao menos 1 canastra para bater.',
    };
  }

  const newMeld: BuracoMeld = {
    id: `${side}-m${state.nextMeldSeq}`,
    owner: side,
    suit: evalResult.suit,
    cards: evalResult.orderedCards.map((c) => ({ ...c, faceUp: true })),
    hasWildcard: evalResult.hasWildcard,
    wildcardCardId: evalResult.wildcardCardId,
    isCanastra: evalResult.isCanastra,
    canastraType: evalResult.canastraType,
  };

  const nextMelds = [...getMelds(state, side), newMeld];
  const label = side === 'player' ? 'Você' : 'Bot';
  const canastraNote =
    newMeld.canastraType === 'clean'
      ? ' Canastra Limpa (+200)!'
      : newMeld.canastraType === 'dirty'
        ? ' Canastra Suja (+100)!'
        : '';

  let nextState = setMelds(
    setHand(
      {
        ...state,
        nextMeldSeq: state.nextMeldSeq + 1,
        lastAction: `${label} baixou jogo de ${newMeld.cards.length} cartas.${canastraNote}`,
      },
      side,
      remainingHand,
    ),
    side,
    nextMelds,
  );

  nextState = withScores(nextState);
  nextState = checkMortoOrBatida(nextState, side, false);
  return { state: nextState, ok: true };
}

export function addCardsToMeld(
  state: BuracoState,
  side: BuracoSide,
  meldId: string,
  cardIds: readonly string[],
): ActionResult {
  if (state.phase !== 'play' || state.turn !== side) {
    return { state, ok: false, message: 'Compre uma carta antes de encaixar.' };
  }

  const melds = getMelds(state, side);
  const targetIdx = melds.findIndex((m) => m.id === meldId);
  if (targetIdx === -1) {
    return { state, ok: false, message: 'Jogo não encontrado.' };
  }

  const uniqueIds = Array.from(new Set(cardIds));
  if (uniqueIds.length === 0) {
    return { state, ok: false, message: 'Selecione ao menos 1 carta para encaixar.' };
  }

  const hand = getHand(state, side);
  const selected = hand.filter((c) => uniqueIds.includes(c.id));
  if (selected.length !== uniqueIds.length) {
    return { state, ok: false, message: 'Cartas inválidas na seleção.' };
  }

  const target = melds[targetIdx];
  const combined = [...target.cards, ...selected];
  const evalResult = evaluateBuracoMeld(combined);
  if (!evalResult.valid || !evalResult.suit) {
    return { state, ok: false, message: evalResult.reason ?? 'Não encaixa nesse jogo.' };
  }

  const remainingHand = hand.filter((c) => !uniqueIds.includes(c.id));
  const tookMorto = side === 'player' ? state.playerTookMorto : state.botTookMorto;
  const otherHasCanastra = melds.some((m, i) => i !== targetIdx && m.isCanastra);
  if (remainingHand.length === 0 && tookMorto && !evalResult.isCanastra && !otherHasCanastra) {
    return {
      state,
      ok: false,
      message: 'Você precisa de ao menos 1 canastra para bater.',
    };
  }

  const updatedMeld: BuracoMeld = {
    ...target,
    suit: evalResult.suit,
    cards: evalResult.orderedCards.map((c) => ({ ...c, faceUp: true })),
    hasWildcard: evalResult.hasWildcard,
    wildcardCardId: evalResult.wildcardCardId,
    isCanastra: evalResult.isCanastra,
    canastraType: evalResult.canastraType,
  };

  const nextMelds = melds.map((m, idx) => (idx === targetIdx ? updatedMeld : m));
  const closedCanastra = !target.isCanastra && updatedMeld.isCanastra;
  const label = side === 'player' ? 'Você' : 'Bot';
  const note = closedCanastra
    ? updatedMeld.canastraType === 'clean'
      ? ' Canastra Limpa (+200)!'
      : ' Canastra Suja (+100)!'
    : '';

  let nextState = setMelds(
    setHand(
      {
        ...state,
        lastAction: `${label} encaixou ${selected.length} carta${selected.length > 1 ? 's' : ''}.${note}`,
      },
      side,
      remainingHand,
    ),
    side,
    nextMelds,
  );

  nextState = withScores(nextState);
  nextState = checkMortoOrBatida(nextState, side, false);
  return { state: nextState, ok: true };
}

export function discardCardFromHand(
  state: BuracoState,
  side: BuracoSide,
  cardId: string,
): ActionResult {
  if (state.phase !== 'play' || state.turn !== side) {
    return { state, ok: false, message: 'Compre uma carta antes de descartar.' };
  }

  const hand = getHand(state, side);
  const idx = hand.findIndex((c) => c.id === cardId);
  if (idx === -1) {
    return { state, ok: false, message: 'Carta não encontrada na mão.' };
  }

  const card = { ...hand[idx], faceUp: true };
  const remainingHand = hand.filter((c) => c.id !== cardId);
  const nextDiscard = [...state.discard, card];
  const nextSide: BuracoSide = side === 'player' ? 'bot' : 'player';

  let nextState = setHand(
    {
      ...state,
      discard: nextDiscard,
      turn: nextSide,
      turnNumber: state.turnNumber + (side === 'bot' ? 1 : 0),
      phase: 'draw',
      lastAction:
        side === 'player'
          ? 'Você descartou. Vez do Bot.'
          : 'Bot descartou. Sua vez!',
    },
    side,
    remainingHand,
  );

  nextState = withScores(nextState);
  nextState = checkMortoOrBatida(nextState, side, true);

  if (nextState.phase !== 'game_over' && nextState.stock.length === 0) {
    nextState = finishMatch(nextState, null, true, 'O monte acabou! Fim da partida.');
  }

  return { state: nextState, ok: true };
}

export function toggleBuracoSortMode(state: BuracoState): BuracoState {
  const nextMode = state.sortMode === 'suit' ? 'rank' : 'suit';
  return {
    ...state,
    sortMode: nextMode,
    playerHand: sortBuracoHand(state.playerHand, nextMode),
  };
}

// ---------- IA do Bot ----------

function findBestNewMeld(
  hand: readonly PlayingCardData[],
  allowWildcard: boolean,
): string[] | null {
  const bySuit = new Map<CardSuit, PlayingCardData[]>();
  for (const suit of ALL_SUITS) {
    bySuit.set(suit, []);
  }
  const wildcards: PlayingCardData[] = [];
  for (const card of hand) {
    if (card.rank === 2) {
      wildcards.push(card);
    } else {
      bySuit.get(card.suit)!.push(card);
    }
  }

  let best: string[] | null = null;

  for (const suit of ALL_SUITS) {
    const suited = [...bySuit.get(suit)!].sort((a, b) => a.rank - b.rank);
    // Remove ranks duplicados para análise de sequência
    const uniqueByRank: PlayingCardData[] = [];
    for (const c of suited) {
      if (!uniqueByRank.some((u) => u.rank === c.rank)) {
        uniqueByRank.push(c);
      }
    }

    // Sequência natural pura (3+ seguidas)
    for (let i = 0; i < uniqueByRank.length; i += 1) {
      const run: PlayingCardData[] = [uniqueByRank[i]];
      for (let j = i + 1; j < uniqueByRank.length; j += 1) {
        if (uniqueByRank[j].rank === run[run.length - 1].rank + 1) {
          run.push(uniqueByRank[j]);
        } else {
          break;
        }
      }
      if (run.length >= 3 && (!best || run.length > best.length)) {
        best = run.map((c) => c.id);
      }
    }

    // Testa Q-K-A
    const q = uniqueByRank.find((c) => c.rank === 12);
    const k = uniqueByRank.find((c) => c.rank === 13);
    const a = uniqueByRank.find((c) => c.rank === 1);
    if (q && k && a) {
      const highRun = [q, k, a];
      const j = uniqueByRank.find((c) => c.rank === 11);
      if (j) highRun.unshift(j);
      if (!best || highRun.length > best.length) {
        best = highRun.map((c) => c.id);
      }
    }

    // Testa com 2 (natural do mesmo naipe ou coringa se permitido)
    const naturalTwo = wildcards.find((w) => w.suit === suit);
    const usableWild = naturalTwo ?? (allowWildcard ? wildcards[0] : undefined);
    if (usableWild && uniqueByRank.length >= 2) {
      for (let i = 0; i < uniqueByRank.length - 1; i += 1) {
        const c1 = uniqueByRank[i];
        const c2 = uniqueByRank[i + 1];
        const candidate = [c1, c2, usableWild];
        const ev = evaluateBuracoMeld(candidate);
        if (ev.valid) {
          // Prefere não gastar coringa sujo se já achou sequência limpa de mesmo tamanho
          if (!best || (!ev.hasWildcard && best.length <= 3)) {
            best = candidate.map((c) => c.id);
          }
        }
      }
    }
  }

  return best;
}

function findSingleCardExtension(
  hand: readonly PlayingCardData[],
  melds: readonly BuracoMeld[],
  allowWildcard: boolean,
): { meldId: string; cardId: string } | null {
  // Prioriza jogos mais próximos de fechar canastra (5-6 cartas)
  const prioritized = [...melds].sort((a, b) => {
    const aDist = a.isCanastra ? 99 : Math.max(0, 7 - a.cards.length);
    const bDist = b.isCanastra ? 99 : Math.max(0, 7 - b.cards.length);
    return aDist - bDist;
  });

  for (const meld of prioritized) {
    for (const card of hand) {
      if (card.rank === 2 && !allowWildcard && card.suit !== meld.suit) continue;
      if (card.rank === 2 && meld.hasWildcard) continue;
      const ev = evaluateBuracoMeld([...meld.cards, card]);
      if (ev.valid) {
        if (card.rank === 2 && ev.hasWildcard && meld.cards.length < 5) {
          continue; // guarda coringa para fechar canastra ou formar jogo maior
        }
        return { meldId: meld.id, cardId: card.id };
      }
    }
  }

  return null;
}

function shouldBotTakeDiscard(state: BuracoState): boolean {
  if (state.discard.length === 0) return false;
  if (state.difficulty === 'easy') return false;

  const top = state.discard[state.discard.length - 1];
  const pileSize = state.discard.length;

  // Avalia se a carta do topo encaixa direto em jogo existente
  const fitsMeld = findSingleCardExtension([top], state.botMelds, state.difficulty !== 'normal');
  if (fitsMeld) {
    return pileSize <= (state.difficulty === 'normal' ? 6 : 12);
  }

  // Avalia se ajuda a formar novo jogo com a mão
  const simulatedHand = [...state.botHand, ...state.discard];
  const newMeldWithDiscard = findBestNewMeld(simulatedHand, state.difficulty === 'extraHard');
  if (newMeldWithDiscard && state.discard.some((c) => newMeldWithDiscard.includes(c.id))) {
    return pileSize <= (state.difficulty === 'normal' ? 5 : 10);
  }

  // Em hard/extraHard pega lixo pequeno se tiver Ás ou coringa 2
  if (
    (state.difficulty === 'hard' || state.difficulty === 'extraHard') &&
    pileSize <= 3 &&
    state.discard.some((c) => c.rank === 2 || c.rank === 1)
  ) {
    return true;
  }

  return false;
}

function chooseBotDiscard(state: BuracoState): PlayingCardData {
  const hand = state.botHand;
  const ranked = hand.map((card) => {
    let score = 0;

    // Nunca descarta coringa 2 facilmente
    if (card.rank === 2) score += 100;
    if (card.rank === 1) score += 20;

    // Cartas com vizinhas do mesmo naipe são mais valiosas
    for (const other of hand) {
      if (other.id === card.id || other.suit !== card.suit) continue;
      const dist = Math.abs(other.rank - card.rank);
      if (dist === 1) score += 18;
      else if (dist === 2) score += 10;
    }

    // Penaliza descartar cartas que encaixam nos jogos do jogador em dificuldades altas
    if (state.difficulty === 'hard' || state.difficulty === 'extraHard') {
      const helpsPlayer = state.playerMelds.some(
        (m) => evaluateBuracoMeld([...m.cards, card]).valid,
      );
      if (helpsPlayer) score += 28;
    }

    // Em easy descarta com menos cuidado (prefere cartas altas para não ficar com pena)
    if (state.difficulty === 'easy') {
      score -= getBuracoCardPoints(card) * 0.5;
    }

    return { card, score };
  });

  ranked.sort((a, b) => a.score - b.score);
  return ranked[0].card;
}

export function runBotTurn(state: BuracoState): BuracoState {
  if (state.phase === 'game_over' || state.turn !== 'bot') return state;

  let next = state;

  // 1. Fase de compra
  if (next.phase === 'draw') {
    const drawRes = shouldBotTakeDiscard(next)
      ? takeDiscardPile(next, 'bot')
      : drawFromStock(next, 'bot');
    next = drawRes.state;
  }
  if (next.phase !== 'play' || next.turn !== 'bot') return next;

  const allowWild = next.difficulty === 'hard' || next.difficulty === 'extraHard';
  const maxActions = 12;

  // 2. Baixa jogos e encaixa cartas em sequência
  for (let step = 0; step < maxActions; step += 1) {
    if (next.phase !== 'play' || next.turn !== 'bot') return next;

    // Primeiro tenta encaixar cartas em jogos existentes (fecha canastra!)
    const ext = findSingleCardExtension(next.botHand, next.botMelds, allowWild);
    if (ext) {
      const res = addCardsToMeld(next, 'bot', ext.meldId, [ext.cardId]);
      if (res.ok) {
        next = res.state;
        continue;
      }
    }

    // Depois tenta baixar novo jogo da mão
    const newMeldIds = findBestNewMeld(next.botHand, allowWild && step > 0);
    if (newMeldIds) {
      const res = meldCardsFromHand(next, 'bot', newMeldIds);
      if (res.ok) {
        next = res.state;
        continue;
      }
    }

    break;
  }

  // 3. Descarta 1 carta
  if (next.phase === 'play' && next.turn === 'bot' && next.botHand.length > 0) {
    const toDiscard = chooseBotDiscard(next);
    next = discardCardFromHand(next, 'bot', toDiscard.id).state;
  }

  return next;
}
