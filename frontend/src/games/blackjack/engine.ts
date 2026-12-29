import {
  createStandardDeck,
  shuffleWithSeed,
  type PlayingCardData,
} from '../shared/cardEngine.ts';
import type { Difficulty } from '../../types/game';

export type BlackjackPhase =
  | 'choose_risk'
  | 'player_turn'
  | 'dealer_turn'
  | 'round_over'
  | 'match_over';

export type BlackjackRoundOutcome =
  | 'blackjack'
  | 'win'
  | 'push'
  | 'lose'
  | 'bust';

export interface BlackjackHandEval {
  value: number;
  isSoft: boolean;
  isBlackjack: boolean;
  isBust: boolean;
  acesAsEleven: number;
}

export interface BlackjackPlayerHand {
  id: string;
  cards: PlayingCardData[];
  risk: number;
  fromSplit: boolean;
  doubled: boolean;
  standing: boolean;
  outcome: BlackjackRoundOutcome | null;
  pointsReturned: number;
  netDelta: number;
}

export interface BlackjackDifficultyConfig {
  startingPoints: number;
  targetPoints: number;
  maxRounds: number;
  dealerHitsSoft17: boolean;
}

export const BLACKJACK_RISK_OPTIONS = [10, 25, 50] as const;
export type BlackjackRiskOption = (typeof BLACKJACK_RISK_OPTIONS)[number];

export const BLACKJACK_CONFIG: Record<Difficulty, BlackjackDifficultyConfig> = {
  easy: {
    startingPoints: 100,
    targetPoints: 130,
    maxRounds: 5,
    dealerHitsSoft17: false,
  },
  normal: {
    startingPoints: 100,
    targetPoints: 160,
    maxRounds: 6,
    dealerHitsSoft17: false,
  },
  hard: {
    startingPoints: 100,
    targetPoints: 190,
    maxRounds: 7,
    dealerHitsSoft17: true,
  },
  extraHard: {
    startingPoints: 100,
    targetPoints: 230,
    maxRounds: 8,
    dealerHitsSoft17: true,
  },
};

export interface BlackjackRoundHistory {
  round: number;
  dealerValue: number;
  netDelta: number;
  summary: string;
}

export interface BlackjackState {
  difficulty: Difficulty;
  level: number;
  seed: number;
  shoe: PlayingCardData[];
  points: number;
  startingPoints: number;
  targetPoints: number;
  maxRounds: number;
  roundsPlayed: number;
  selectedRisk: number;
  phase: BlackjackPhase;
  playerHands: BlackjackPlayerHand[];
  activeHandIndex: number;
  dealerCards: PlayingCardData[];
  dealerRevealed: boolean;
  dealerHitsSoft17: boolean;
  wins: number;
  blackjacks: number;
  pushes: number;
  losses: number;
  bestPoints: number;
  statusMessage: string;
  history: BlackjackRoundHistory[];
  matchWon: boolean | null;
}

function resolveSeed(seed?: number): number {
  if (typeof seed === 'number' && Number.isFinite(seed)) {
    return seed >>> 0;
  }
  return Math.floor(Math.random() * 0xffffffff) >>> 0;
}

export function getCardBlackjackValue(card: Pick<PlayingCardData, 'rank'>): number {
  if (card.rank === 1) return 11;
  if (card.rank >= 10) return 10;
  return card.rank;
}

export function evaluateBlackjackHand(
  cards: readonly PlayingCardData[],
  options?: { fromSplit?: boolean },
): BlackjackHandEval {
  let total = 0;
  let acesAsEleven = 0;

  for (const card of cards) {
    if (card.rank === 1) {
      total += 11;
      acesAsEleven += 1;
    } else if (card.rank >= 10) {
      total += 10;
    } else {
      total += card.rank;
    }
  }

  while (total > 21 && acesAsEleven > 0) {
    total -= 10;
    acesAsEleven -= 1;
  }

  const isBlackjack =
    !options?.fromSplit && cards.length === 2 && total === 21;

  return {
    value: total,
    isSoft: acesAsEleven > 0,
    isBlackjack,
    isBust: total > 21,
    acesAsEleven,
  };
}

function createShoe(seed: number): PlayingCardData[] {
  const deckA = createStandardDeck(seed, false).map((c) => ({
    ...c,
    id: `bj1-${c.suit}-${c.rank}`,
  }));
  const deckB = createStandardDeck((seed ^ 0x9e3779b9) >>> 0, false).map((c) => ({
    ...c,
    id: `bj2-${c.suit}-${c.rank}`,
  }));
  return shuffleWithSeed([...deckA, ...deckB], (seed + 1013904223) >>> 0);
}

function ensureShoe(state: BlackjackState): { shoe: PlayingCardData[]; seed: number } {
  if (state.shoe.length >= 16) {
    return { shoe: [...state.shoe], seed: state.seed };
  }
  const nextSeed = (state.seed + 7919 + state.roundsPlayed * 31) >>> 0;
  return { shoe: createShoe(nextSeed), seed: nextSeed };
}

function drawCard(shoe: PlayingCardData[], faceUp: boolean): PlayingCardData {
  const card = shoe.pop()!;
  return { ...card, faceUp };
}

export function createBlackjackGame(
  difficulty: Difficulty,
  level = 1,
  seed?: number,
): BlackjackState {
  const cfg = BLACKJACK_CONFIG[difficulty];
  const resolvedSeed = resolveSeed(seed);
  return {
    difficulty,
    level,
    seed: resolvedSeed,
    shoe: createShoe(resolvedSeed),
    points: cfg.startingPoints,
    startingPoints: cfg.startingPoints,
    targetPoints: cfg.targetPoints,
    maxRounds: cfg.maxRounds,
    roundsPlayed: 0,
    selectedRisk: BLACKJACK_RISK_OPTIONS[0],
    phase: 'choose_risk',
    playerHands: [],
    activeHandIndex: 0,
    dealerCards: [],
    dealerRevealed: false,
    dealerHitsSoft17: cfg.dealerHitsSoft17,
    wins: 0,
    blackjacks: 0,
    pushes: 0,
    losses: 0,
    bestPoints: cfg.startingPoints,
    statusMessage: `Escolha o risco da rodada (10, 25 ou 50 pts) para iniciar.`,
    history: [],
    matchWon: null,
  };
}

export function selectRoundRisk(state: BlackjackState, risk: number): BlackjackState {
  if (state.phase !== 'choose_risk') return state;
  const clamped = Math.min(risk, state.points);
  if (!BLACKJACK_RISK_OPTIONS.includes(risk as BlackjackRiskOption)) return state;
  if (risk > state.points) return state;
  return {
    ...state,
    selectedRisk: clamped,
  };
}

export function canDoubleDown(state: BlackjackState): boolean {
  if (state.phase !== 'player_turn') return false;
  const hand = state.playerHands[state.activeHandIndex];
  if (!hand || hand.standing || hand.cards.length !== 2) return false;
  return state.points >= hand.risk;
}

export function canSplitHand(state: BlackjackState): boolean {
  if (state.phase !== 'player_turn') return false;
  if (state.playerHands.length >= 2) return false;
  const hand = state.playerHands[state.activeHandIndex];
  if (!hand || hand.cards.length !== 2) return false;
  if (state.points < hand.risk) return false;
  return (
    getCardBlackjackValue(hand.cards[0]) ===
    getCardBlackjackValue(hand.cards[1])
  );
}

export function startBlackjackRound(
  state: BlackjackState,
  riskOverride?: number,
): BlackjackState {
  if (state.phase !== 'choose_risk') return state;

  const risk = riskOverride ?? state.selectedRisk;
  if (risk <= 0 || risk > state.points) return state;

  const { shoe, seed } = ensureShoe(state);
  const p1 = drawCard(shoe, true);
  const d1 = drawCard(shoe, true);
  const p2 = drawCard(shoe, true);
  const d2 = drawCard(shoe, false);

  const playerHand: BlackjackPlayerHand = {
    id: `h-${state.roundsPlayed + 1}-0`,
    cards: [p1, p2],
    risk,
    fromSplit: false,
    doubled: false,
    standing: false,
    outcome: null,
    pointsReturned: 0,
    netDelta: 0,
  };

  const nextState: BlackjackState = {
    ...state,
    seed,
    shoe,
    selectedRisk: risk,
    points: state.points - risk,
    phase: 'player_turn',
    playerHands: [playerHand],
    activeHandIndex: 0,
    dealerCards: [d1, d2],
    dealerRevealed: false,
    statusMessage: 'Sua vez: Pedir, Parar, Dobrar ou Dividir.',
  };

  const playerEval = evaluateBlackjackHand(playerHand.cards, { fromSplit: false });
  const dealerEval = evaluateBlackjackHand([d1, d2]);

  if (playerEval.isBlackjack || dealerEval.isBlackjack) {
    return resolveBlackjackRound({
      ...nextState,
      dealerRevealed: true,
      dealerCards: [d1, { ...d2, faceUp: true }],
    });
  }

  return nextState;
}

function advanceOrResolve(state: BlackjackState): BlackjackState {
  const nextIndex = state.playerHands.findIndex(
    (h, idx) => idx > state.activeHandIndex && !h.standing,
  );
  if (nextIndex !== -1) {
    return {
      ...state,
      activeHandIndex: nextIndex,
      statusMessage: `Jogando Mão ${nextIndex + 1}.`,
    };
  }

  // Se todas as mãos estouraram, pula a compra do dealer
  const anyAlive = state.playerHands.some(
    (h) => !evaluateBlackjackHand(h.cards, { fromSplit: h.fromSplit }).isBust,
  );
  const revealedDealer = state.dealerCards.map((c) => ({ ...c, faceUp: true }));

  if (!anyAlive) {
    return resolveBlackjackRound({
      ...state,
      dealerCards: revealedDealer,
      dealerRevealed: true,
    });
  }

  return runDealerTurn({
    ...state,
    phase: 'dealer_turn',
    dealerCards: revealedDealer,
    dealerRevealed: true,
  });
}

export function hitBlackjack(state: BlackjackState): BlackjackState {
  if (state.phase !== 'player_turn') return state;
  const hand = state.playerHands[state.activeHandIndex];
  if (!hand || hand.standing) return state;

  const { shoe, seed } = ensureShoe(state);
  const card = drawCard(shoe, true);
  const nextCards = [...hand.cards, card];
  const ev = evaluateBlackjackHand(nextCards, { fromSplit: hand.fromSplit });

  const updatedHand: BlackjackPlayerHand = {
    ...hand,
    cards: nextCards,
    standing: ev.isBust || ev.value === 21,
  };

  const nextHands = state.playerHands.map((h, i) =>
    i === state.activeHandIndex ? updatedHand : h,
  );

  const updatedState: BlackjackState = {
    ...state,
    seed,
    shoe,
    playerHands: nextHands,
    statusMessage: ev.isBust
      ? `Estourou com ${ev.value}!`
      : ev.value === 21
        ? '21 pontos!'
        : `Você tem ${ev.value}${ev.isSoft ? ' (suave)' : ''}.`,
  };

  if (updatedHand.standing) {
    return advanceOrResolve(updatedState);
  }
  return updatedState;
}

export function standBlackjack(state: BlackjackState): BlackjackState {
  if (state.phase !== 'player_turn') return state;
  const hand = state.playerHands[state.activeHandIndex];
  if (!hand) return state;

  const nextHands = state.playerHands.map((h, i) =>
    i === state.activeHandIndex ? { ...h, standing: true } : h,
  );
  return advanceOrResolve({
    ...state,
    playerHands: nextHands,
    statusMessage: 'Você parou. Vez do dealer.',
  });
}

export function doubleDownBlackjack(state: BlackjackState): BlackjackState {
  if (!canDoubleDown(state)) return state;
  const hand = state.playerHands[state.activeHandIndex];
  const { shoe, seed } = ensureShoe(state);
  const card = drawCard(shoe, true);

  const updatedHand: BlackjackPlayerHand = {
    ...hand,
    cards: [...hand.cards, card],
    risk: hand.risk * 2,
    doubled: true,
    standing: true,
  };

  const nextHands = state.playerHands.map((h, i) =>
    i === state.activeHandIndex ? updatedHand : h,
  );

  return advanceOrResolve({
    ...state,
    seed,
    shoe,
    points: state.points - hand.risk,
    playerHands: nextHands,
    statusMessage: 'Risco dobrado! Uma carta comprada.',
  });
}

export function splitBlackjackHand(state: BlackjackState): BlackjackState {
  if (!canSplitHand(state)) return state;
  const hand = state.playerHands[state.activeHandIndex];
  const { shoe, seed } = ensureShoe(state);

  const extraCard1 = drawCard(shoe, true);
  const extraCard2 = drawCard(shoe, true);

  const handA: BlackjackPlayerHand = {
    id: `${hand.id}-a`,
    cards: [hand.cards[0], extraCard1],
    risk: hand.risk,
    fromSplit: true,
    doubled: false,
    standing: false,
    outcome: null,
    pointsReturned: 0,
    netDelta: 0,
  };

  const handB: BlackjackPlayerHand = {
    id: `${hand.id}-b`,
    cards: [hand.cards[1], extraCard2],
    risk: hand.risk,
    fromSplit: true,
    doubled: false,
    standing: false,
    outcome: null,
    pointsReturned: 0,
    netDelta: 0,
  };

  return {
    ...state,
    seed,
    shoe,
    points: state.points - hand.risk,
    playerHands: [handA, handB],
    activeHandIndex: 0,
    statusMessage: 'Mão dividida! Jogue a Mão 1 primeiro.',
  };
}

export function dealerShouldHit(
  dealerCards: readonly PlayingCardData[],
  dealerHitsSoft17: boolean,
): boolean {
  const ev = evaluateBlackjackHand(dealerCards);
  if (ev.value < 17) return true;
  if (dealerHitsSoft17 && ev.value === 17 && ev.isSoft) return true;
  return false;
}

export function runDealerTurn(state: BlackjackState): BlackjackState {
  const { shoe, seed } = ensureShoe(state);
  const dealerCards = state.dealerCards.map((c) => ({ ...c, faceUp: true }));

  while (dealerShouldHit(dealerCards, state.dealerHitsSoft17)) {
    dealerCards.push(drawCard(shoe, true));
  }

  return resolveBlackjackRound({
    ...state,
    seed,
    shoe,
    dealerCards,
    dealerRevealed: true,
  });
}

export function resolveBlackjackRound(state: BlackjackState): BlackjackState {
  const dealerCards = state.dealerCards.map((c) => ({ ...c, faceUp: true }));
  const dealerEval = evaluateBlackjackHand(dealerCards);

  let returnedTotal = 0;
  let totalNet = 0;
  let wins = state.wins;
  let blackjacks = state.blackjacks;
  let pushes = state.pushes;
  let losses = state.losses;

  const summaryParts: string[] = [];

  const resolvedHands = state.playerHands.map((hand) => {
    const pEval = evaluateBlackjackHand(hand.cards, { fromSplit: hand.fromSplit });
    let outcome: BlackjackRoundOutcome;
    let returned = 0;

    if (pEval.isBust) {
      outcome = 'bust';
      returned = 0;
      losses += 1;
      summaryParts.push(`Estourou (-${hand.risk})`);
    } else if (pEval.isBlackjack && !dealerEval.isBlackjack) {
      outcome = 'blackjack';
      returned = hand.risk + Math.round(hand.risk * 1.5);
      wins += 1;
      blackjacks += 1;
      summaryParts.push(`Blackjack (+${Math.round(hand.risk * 1.5)})`);
    } else if (dealerEval.isBlackjack && !pEval.isBlackjack) {
      outcome = 'lose';
      returned = 0;
      losses += 1;
      summaryParts.push(`Dealer 21 (-${hand.risk})`);
    } else if (dealerEval.isBust || pEval.value > dealerEval.value) {
      outcome = 'win';
      returned = hand.risk * 2;
      wins += 1;
      summaryParts.push(`Vitória (+${hand.risk})`);
    } else if (pEval.value === dealerEval.value) {
      outcome = 'push';
      returned = hand.risk;
      pushes += 1;
      summaryParts.push('Empate (0)');
    } else {
      outcome = 'lose';
      returned = 0;
      losses += 1;
      summaryParts.push(`Derrota (-${hand.risk})`);
    }

    const netDelta = returned - hand.risk;
    returnedTotal += returned;
    totalNet += netDelta;

    return {
      ...hand,
      standing: true,
      outcome,
      pointsReturned: returned,
      netDelta,
    };
  });

  const nextPoints = state.points + returnedTotal;
  const nextRounds = state.roundsPlayed + 1;
  const bestPoints = Math.max(state.bestPoints, nextPoints);
  const summary = summaryParts.join(' • ');

  const minRisk = BLACKJACK_RISK_OPTIONS[0];
  const outOfPoints = nextPoints < minRisk;
  const outOfRounds = nextRounds >= state.maxRounds;
  const matchOver = outOfPoints || outOfRounds;
  const matchWon = matchOver ? nextPoints >= state.targetPoints : null;

  const adjustedRisk =
    nextPoints >= state.selectedRisk
      ? state.selectedRisk
      : BLACKJACK_RISK_OPTIONS.filter((r) => r <= nextPoints).pop() ?? minRisk;

  return {
    ...state,
    dealerCards,
    dealerRevealed: true,
    playerHands: resolvedHands,
    points: nextPoints,
    bestPoints,
    selectedRisk: adjustedRisk,
    roundsPlayed: nextRounds,
    wins,
    blackjacks,
    pushes,
    losses,
    phase: matchOver ? 'match_over' : 'round_over',
    matchWon,
    statusMessage: matchOver
      ? matchWon
        ? `Meta atingida com ${nextPoints} pts!`
        : `Fim de partida com ${nextPoints} pts (meta: ${state.targetPoints}).`
      : summary,
    history: [
      {
        round: nextRounds,
        dealerValue: dealerEval.value,
        netDelta: totalNet,
        summary,
      },
      ...state.history,
    ].slice(0, 8),
  };
}

export function prepareNextBlackjackRound(state: BlackjackState): BlackjackState {
  if (state.phase !== 'round_over') return state;
  return {
    ...state,
    phase: 'choose_risk',
    playerHands: [],
    activeHandIndex: 0,
    dealerCards: [],
    dealerRevealed: false,
    statusMessage: `Rodada ${state.roundsPlayed + 1}/${state.maxRounds}: escolha o risco da rodada.`,
  };
}

export function finishBlackjackEarlyWithTarget(state: BlackjackState): BlackjackState {
  if (state.phase !== 'round_over' && state.phase !== 'choose_risk') return state;
  if (state.points < state.targetPoints) return state;
  return {
    ...state,
    phase: 'match_over',
    matchWon: true,
    statusMessage: `Meta atingida com ${state.points} pts!`,
  };
}
