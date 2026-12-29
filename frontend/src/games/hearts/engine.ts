import {
  createStandardDeck,
  type CardRank,
  type CardSuit,
  type PlayingCardData,
} from '../shared/cardEngine.ts';
import type { Difficulty } from '../../types/game';

export type SeatIndex = 0 | 1 | 2 | 3; // 0=Você, 1=Oeste, 2=Norte, 3=Leste
export type PassDirection = 'left' | 'right' | 'across' | 'none';
export type HeartsPhase = 'passing' | 'playing' | 'round_over' | 'match_over';

export const HEARTS_SEAT_NAMES: Record<SeatIndex, string> = {
  0: 'Você',
  1: 'Oeste',
  2: 'Norte',
  3: 'Leste',
};

export const HEARTS_TARGET_SCORE: Record<Difficulty, number> = {
  easy: 50,
  normal: 75,
  hard: 100,
  extraHard: 100,
};

export interface HeartsTrickPlay {
  seat: SeatIndex;
  card: PlayingCardData;
}

export interface HeartsRoundSummary {
  roundNumber: number;
  pointsAdded: [number, number, number, number];
  shotTheMoonBy: SeatIndex | null;
}

export interface HeartsState {
  difficulty: Difficulty;
  level: number;
  seed: number;
  targetScore: number;
  roundNumber: number;
  phase: HeartsPhase;
  passDirection: PassDirection;
  hands: [PlayingCardData[], PlayingCardData[], PlayingCardData[], PlayingCardData[]];
  currentTrick: HeartsTrickPlay[];
  trickNumber: number;
  turn: SeatIndex;
  heartsBroken: boolean;
  roundPoints: [number, number, number, number];
  totalScores: [number, number, number, number];
  lastTrickWinner: SeatIndex | null;
  lastTrick: HeartsTrickPlay[];
  lastRoundSummary: HeartsRoundSummary | null;
  receivedCardsIds: string[];
  winnerSeat: SeatIndex | null;
  statusMessage: string;
}

const SUIT_SORT_ORDER: Record<CardSuit, number> = {
  clubs: 0,
  diamonds: 1,
  spades: 2,
  hearts: 3,
};

function resolveSeed(seed?: number): number {
  if (typeof seed === 'number' && Number.isFinite(seed)) {
    return seed >>> 0;
  }
  return Math.floor(Math.random() * 0xffffffff) >>> 0;
}

/** No Copas, Ás é a carta mais alta (2 < 3 < ... < K < A). */
export function getHeartsRankStrength(rank: CardRank): number {
  return rank === 1 ? 14 : rank;
}

export function isQueenOfSpades(card: Pick<PlayingCardData, 'suit' | 'rank'>): boolean {
  return card.suit === 'spades' && card.rank === 12;
}

export function isTwoOfClubs(card: Pick<PlayingCardData, 'suit' | 'rank'>): boolean {
  return card.suit === 'clubs' && card.rank === 2;
}

export function getHeartsCardPenalty(card: Pick<PlayingCardData, 'suit' | 'rank'>): number {
  if (card.suit === 'hearts') return 1;
  if (isQueenOfSpades(card)) return 13;
  return 0;
}

export function getPassDirection(roundNumber: number): PassDirection {
  const mod = ((roundNumber - 1) % 4 + 4) % 4;
  if (mod === 0) return 'left';
  if (mod === 1) return 'right';
  if (mod === 2) return 'across';
  return 'none';
}

export function getPassDirectionLabel(dir: PassDirection): string {
  switch (dir) {
    case 'left':
      return 'Esquerda (Oeste)';
    case 'right':
      return 'Direita (Leste)';
    case 'across':
      return 'Frente (Norte)';
    case 'none':
      return 'Sem passagem';
  }
}

export function getPassTargetSeat(seat: SeatIndex, dir: PassDirection): SeatIndex {
  if (dir === 'left') return ((seat + 1) % 4) as SeatIndex;
  if (dir === 'right') return ((seat + 3) % 4) as SeatIndex;
  if (dir === 'across') return ((seat + 2) % 4) as SeatIndex;
  return seat;
}

export function sortHeartsHand(hand: readonly PlayingCardData[]): PlayingCardData[] {
  return [...hand].sort((a, b) => {
    if (SUIT_SORT_ORDER[a.suit] !== SUIT_SORT_ORDER[b.suit]) {
      return SUIT_SORT_ORDER[a.suit] - SUIT_SORT_ORDER[b.suit];
    }
    return getHeartsRankStrength(a.rank) - getHeartsRankStrength(b.rank);
  });
}

function findSeatWithTwoOfClubs(
  hands: readonly [PlayingCardData[], PlayingCardData[], PlayingCardData[], PlayingCardData[]],
): SeatIndex {
  for (let seat = 0; seat < 4; seat += 1) {
    if (hands[seat].some(isTwoOfClubs)) return seat as SeatIndex;
  }
  return 0;
}

function dealRoundHands(
  seed: number,
  roundNumber: number,
): [PlayingCardData[], PlayingCardData[], PlayingCardData[], PlayingCardData[]] {
  const deck = createStandardDeck((seed + roundNumber * 7919) >>> 0, false);
  const hands: [PlayingCardData[], PlayingCardData[], PlayingCardData[], PlayingCardData[]] = [
    [],
    [],
    [],
    [],
  ];
  for (let i = 0; i < 52; i += 1) {
    const seat = (i % 4) as SeatIndex;
    hands[seat].push({ ...deck[i], faceUp: seat === 0 });
  }
  return [
    sortHeartsHand(hands[0]),
    sortHeartsHand(hands[1]),
    sortHeartsHand(hands[2]),
    sortHeartsHand(hands[3]),
  ];
}

export function createHeartsGame(
  difficulty: Difficulty,
  level = 1,
  seed?: number,
): HeartsState {
  const resolvedSeed = resolveSeed(seed);
  const hands = dealRoundHands(resolvedSeed, 1);
  const passDirection = getPassDirection(1);
  const starter = findSeatWithTwoOfClubs(hands);

  return {
    difficulty,
    level,
    seed: resolvedSeed,
    targetScore: HEARTS_TARGET_SCORE[difficulty],
    roundNumber: 1,
    phase: passDirection === 'none' ? 'playing' : 'passing',
    passDirection,
    hands,
    currentTrick: [],
    trickNumber: 1,
    turn: starter,
    heartsBroken: false,
    roundPoints: [0, 0, 0, 0],
    totalScores: [0, 0, 0, 0],
    lastTrickWinner: null,
    lastTrick: [],
    lastRoundSummary: null,
    receivedCardsIds: [],
    winnerSeat: null,
    statusMessage:
      passDirection === 'none'
        ? `Rodada 1: ${HEARTS_SEAT_NAMES[starter]} começa com 2♣.`
        : `Selecione 3 cartas para passar para ${getPassDirectionLabel(passDirection)}.`,
  };
}

export function getLegalHeartsCards(state: HeartsState, seat: SeatIndex): PlayingCardData[] {
  const hand = state.hands[seat];
  if (hand.length === 0) return [];

  // 1ª vaza, 1ª carta: obrigatório 2♣
  if (state.trickNumber === 1 && state.currentTrick.length === 0) {
    const twoClubs = hand.find(isTwoOfClubs);
    if (twoClubs) return [twoClubs];
  }

  // Abrindo vaza
  if (state.currentTrick.length === 0) {
    if (state.heartsBroken) return hand;
    const nonHearts = hand.filter((c) => c.suit !== 'hearts');
    return nonHearts.length > 0 ? nonHearts : hand;
  }

  // Seguindo vaza: obrigatório seguir o naipe puxado se tiver
  const leadSuit = state.currentTrick[0].card.suit;
  const sameSuit = hand.filter((c) => c.suit === leadSuit);
  if (sameSuit.length > 0) return sameSuit;

  // Na 1ª vaza, se não tiver paus, não pode jogar pontos (♥ ou Q♠) se tiver outra carta
  if (state.trickNumber === 1) {
    const safeCards = hand.filter((c) => getHeartsCardPenalty(c) === 0);
    if (safeCards.length > 0) return safeCards;
  }

  return hand;
}

export function isLegalHeartsCard(
  state: HeartsState,
  seat: SeatIndex,
  cardId: string,
): boolean {
  return getLegalHeartsCards(state, seat).some((c) => c.id === cardId);
}

export function getTrickWinner(trick: readonly HeartsTrickPlay[]): SeatIndex {
  const leadSuit = trick[0].card.suit;
  let best = trick[0];
  for (let i = 1; i < trick.length; i += 1) {
    const play = trick[i];
    if (
      play.card.suit === leadSuit &&
      getHeartsRankStrength(play.card.rank) > getHeartsRankStrength(best.card.rank)
    ) {
      best = play;
    }
  }
  return best.seat;
}

export function resolveHeartsMoonShot(
  rawPoints: readonly [number, number, number, number],
): { pointsAdded: [number, number, number, number]; shotTheMoonBy: SeatIndex | null } {
  const moonIdx = rawPoints.findIndex((pts) => pts === 26);
  if (moonIdx === -1) {
    return {
      pointsAdded: [rawPoints[0], rawPoints[1], rawPoints[2], rawPoints[3]],
      shotTheMoonBy: null,
    };
  }
  const adjusted: [number, number, number, number] = [26, 26, 26, 26];
  adjusted[moonIdx] = 0;
  return {
    pointsAdded: adjusted,
    shotTheMoonBy: moonIdx as SeatIndex,
  };
}

function chooseBotPassCards(hand: readonly PlayingCardData[], difficulty: Difficulty): string[] {
  const ranked = [...hand].sort((a, b) => {
    const score = (c: PlayingCardData): number => {
      if (isQueenOfSpades(c)) return 1000;
      if (c.suit === 'spades' && c.rank >= 13) return 850 + c.rank; // K♠, A♠
      if (c.suit === 'hearts') return 500 + getHeartsRankStrength(c.rank) * 5;
      if (difficulty === 'easy') return getHeartsRankStrength(c.rank);
      return getHeartsRankStrength(c.rank) * 10;
    };
    return score(b) - score(a);
  });
  return ranked.slice(0, 3).map((c) => c.id);
}

export function applyHeartsPass(
  state: HeartsState,
  playerSelectedIds: readonly string[],
): { state: HeartsState; ok: boolean; message?: string } {
  if (state.phase !== 'passing') {
    return { state, ok: false, message: 'Não está na fase de passagem.' };
  }
  const uniqueIds = Array.from(new Set(playerSelectedIds));
  if (uniqueIds.length !== 3) {
    return { state, ok: false, message: 'Selecione exatamente 3 cartas.' };
  }

  const playerHand = state.hands[0];
  if (!uniqueIds.every((id) => playerHand.some((c) => c.id === id))) {
    return { state, ok: false, message: 'Seleção inválida.' };
  }

  const outgoing: [PlayingCardData[], PlayingCardData[], PlayingCardData[], PlayingCardData[]] = [
    [],
    [],
    [],
    [],
  ];
  const remaining: [PlayingCardData[], PlayingCardData[], PlayingCardData[], PlayingCardData[]] = [
    [],
    [],
    [],
    [],
  ];

  for (let seat = 0; seat < 4; seat += 1) {
    const chosenIds =
      seat === 0
        ? uniqueIds
        : chooseBotPassCards(state.hands[seat], state.difficulty);
    const chosenSet = new Set(chosenIds);
    for (const card of state.hands[seat]) {
      if (chosenSet.has(card.id)) outgoing[seat].push(card);
      else remaining[seat].push(card);
    }
  }

  const receivedForPlayer: string[] = [];
  for (let seat = 0; seat < 4; seat += 1) {
    const target = getPassTargetSeat(seat as SeatIndex, state.passDirection);
    const moved = outgoing[seat].map((c) => ({ ...c, faceUp: target === 0 }));
    if (target === 0) {
      receivedForPlayer.push(...moved.map((c) => c.id));
    }
    remaining[target].push(...moved);
  }

  const nextHands: [PlayingCardData[], PlayingCardData[], PlayingCardData[], PlayingCardData[]] = [
    sortHeartsHand(remaining[0]),
    sortHeartsHand(remaining[1]),
    sortHeartsHand(remaining[2]),
    sortHeartsHand(remaining[3]),
  ];

  const starter = findSeatWithTwoOfClubs(nextHands);

  return {
    ok: true,
    state: {
      ...state,
      hands: nextHands,
      phase: 'playing',
      turn: starter,
      receivedCardsIds: receivedForPlayer,
      statusMessage: `${HEARTS_SEAT_NAMES[starter]} começa a 1ª vaza com 2♣.`,
    },
  };
}

export function playHeartsCard(
  state: HeartsState,
  seat: SeatIndex,
  cardId: string,
): { state: HeartsState; ok: boolean; message?: string } {
  if (state.phase !== 'playing' || state.turn !== seat) {
    return { state, ok: false, message: 'Não é a sua vez.' };
  }

  const legal = getLegalHeartsCards(state, seat);
  const chosen = legal.find((c) => c.id === cardId);
  if (!chosen) {
    return { state, ok: false, message: 'Jogada inválida: siga o naipe ou respeite Copas quebradas.' };
  }

  const nextHands: [PlayingCardData[], PlayingCardData[], PlayingCardData[], PlayingCardData[]] = [
    [...state.hands[0]],
    [...state.hands[1]],
    [...state.hands[2]],
    [...state.hands[3]],
  ];
  nextHands[seat] = nextHands[seat].filter((c) => c.id !== cardId);

  const nextTrick: HeartsTrickPlay[] = [
    ...state.currentTrick,
    { seat, card: { ...chosen, faceUp: true } },
  ];
  const heartsBroken = state.heartsBroken || chosen.suit === 'hearts';

  // Ainda faltam cartas nesta vaza
  if (nextTrick.length < 4) {
    const nextTurn = ((seat + 1) % 4) as SeatIndex;
    return {
      ok: true,
      state: {
        ...state,
        hands: nextHands,
        currentTrick: nextTrick,
        heartsBroken,
        turn: nextTurn,
        statusMessage:
          nextTurn === 0
            ? 'Sua vez!'
            : `Vez de ${HEARTS_SEAT_NAMES[nextTurn]}.`,
      },
    };
  }

  // Fecha a vaza de 4 cartas
  const trickWinner = getTrickWinner(nextTrick);
  const trickPenalty = nextTrick.reduce((sum, p) => sum + getHeartsCardPenalty(p.card), 0);
  const nextRoundPoints: [number, number, number, number] = [...state.roundPoints] as [
    number,
    number,
    number,
    number,
  ];
  nextRoundPoints[trickWinner] += trickPenalty;

  const isRoundDone = nextHands.every((h) => h.length === 0);
  if (!isRoundDone) {
    return {
      ok: true,
      state: {
        ...state,
        hands: nextHands,
        currentTrick: [],
        lastTrick: nextTrick,
        lastTrickWinner: trickWinner,
        trickNumber: state.trickNumber + 1,
        turn: trickWinner,
        heartsBroken,
        roundPoints: nextRoundPoints,
        statusMessage:
          trickPenalty > 0
            ? `${HEARTS_SEAT_NAMES[trickWinner]} levou a vaza (+${trickPenalty} pt${trickPenalty > 1 ? 's' : ''}).`
            : `${HEARTS_SEAT_NAMES[trickWinner]} levou a vaza.`,
      },
    };
  }

  // Fim da rodada: aplica Atirar na Lua!
  const { pointsAdded, shotTheMoonBy } = resolveHeartsMoonShot(nextRoundPoints);
  const nextTotals: [number, number, number, number] = [
    state.totalScores[0] + pointsAdded[0],
    state.totalScores[1] + pointsAdded[1],
    state.totalScores[2] + pointsAdded[2],
    state.totalScores[3] + pointsAdded[3],
  ];

  const summary: HeartsRoundSummary = {
    roundNumber: state.roundNumber,
    pointsAdded,
    shotTheMoonBy,
  };

  const matchEnded = nextTotals.some((score) => score >= state.targetScore);
  if (matchEnded) {
    const minScore = Math.min(...nextTotals);
    // Empate no 1º lugar favorece o jogador se ele estiver empatado
    const winnerSeat: SeatIndex =
      nextTotals[0] === minScore
        ? 0
        : (nextTotals.indexOf(minScore) as SeatIndex);

    return {
      ok: true,
      state: {
        ...state,
        hands: nextHands,
        currentTrick: [],
        lastTrick: nextTrick,
        lastTrickWinner: trickWinner,
        heartsBroken,
        roundPoints: nextRoundPoints,
        totalScores: nextTotals,
        lastRoundSummary: summary,
        phase: 'match_over',
        winnerSeat,
        statusMessage:
          shotTheMoonBy !== null
            ? `${HEARTS_SEAT_NAMES[shotTheMoonBy]} atirou na Lua! Fim de jogo.`
            : winnerSeat === 0
              ? 'Você venceu com a menor pontuação!'
              : `${HEARTS_SEAT_NAMES[winnerSeat]} venceu com ${minScore} pts.`,
      },
    };
  }

  return {
    ok: true,
    state: {
      ...state,
      hands: nextHands,
      currentTrick: [],
      lastTrick: nextTrick,
      lastTrickWinner: trickWinner,
      heartsBroken,
      roundPoints: nextRoundPoints,
      totalScores: nextTotals,
      lastRoundSummary: summary,
      phase: 'round_over',
      statusMessage:
        shotTheMoonBy !== null
          ? `${HEARTS_SEAT_NAMES[shotTheMoonBy]} atirou na Lua! +26 para os outros!`
          : `Rodada ${state.roundNumber} concluída!`,
    },
  };
}

export function startNextHeartsRound(state: HeartsState): HeartsState {
  if (state.phase !== 'round_over') return state;
  const nextRound = state.roundNumber + 1;
  const hands = dealRoundHands(state.seed, nextRound);
  const passDirection = getPassDirection(nextRound);
  const starter = findSeatWithTwoOfClubs(hands);

  return {
    ...state,
    roundNumber: nextRound,
    phase: passDirection === 'none' ? 'playing' : 'passing',
    passDirection,
    hands,
    currentTrick: [],
    lastTrick: [],
    lastTrickWinner: null,
    trickNumber: 1,
    turn: starter,
    heartsBroken: false,
    roundPoints: [0, 0, 0, 0],
    receivedCardsIds: [],
    statusMessage:
      passDirection === 'none'
        ? `Rodada ${nextRound} (sem passagem): ${HEARTS_SEAT_NAMES[starter]} começa com 2♣.`
        : `Rodada ${nextRound}: passe 3 cartas para ${getPassDirectionLabel(passDirection)}.`,
  };
}

export function chooseBotHeartsCard(state: HeartsState, seat: SeatIndex): PlayingCardData {
  const legal = getLegalHeartsCards(state, seat);
  if (legal.length === 1) return legal[0];

  const isLeading = state.currentTrick.length === 0;
  const leadSuit = isLeading ? null : state.currentTrick[0].card.suit;
  const currentPenaltyOnTable = state.currentTrick.reduce(
    (sum, p) => sum + getHeartsCardPenalty(p.card),
    0,
  );
  const highestLeadStrength = isLeading
    ? 0
    : Math.max(
        ...state.currentTrick
          .filter((p) => p.card.suit === leadSuit)
          .map((p) => getHeartsRankStrength(p.card.rank)),
      );

  // Fácil: evita pontos quando óbvio, joga a menor legal
  if (state.difficulty === 'easy') {
    const sorted = [...legal].sort(
      (a, b) => getHeartsRankStrength(a.rank) - getHeartsRankStrength(b.rank),
    );
    return sorted[0];
  }

  // Sem seguir o naipe (descartando): despeja Q♠, depois maior ♥, depois maior carta alta
  if (!isLeading && leadSuit && legal[0].suit !== leadSuit) {
    const qSpades = legal.find(isQueenOfSpades);
    if (qSpades) return qSpades;
    const highHeart = legal
      .filter((c) => c.suit === 'hearts')
      .sort((a, b) => getHeartsRankStrength(b.rank) - getHeartsRankStrength(a.rank))[0];
    if (highHeart) return highHeart;
    const highSpade = legal
      .filter((c) => c.suit === 'spades' && c.rank >= 13)
      .sort((a, b) => getHeartsRankStrength(b.rank) - getHeartsRankStrength(a.rank))[0];
    if (highSpade) return highSpade;
    return [...legal].sort(
      (a, b) => getHeartsRankStrength(b.rank) - getHeartsRankStrength(a.rank),
    )[0];
  }

  // Seguindo o naipe: tenta ficar abaixo da maior carta da mesa
  if (!isLeading && leadSuit) {
    const under = legal
      .filter((c) => getHeartsRankStrength(c.rank) < highestLeadStrength)
      .sort((a, b) => getHeartsRankStrength(b.rank) - getHeartsRankStrength(a.rank));
    if (under.length > 0) return under[0];

    // Vai ganhar a vaza: se último a jogar e sem pontos, pode descartar carta alta segura
    const isLast = state.currentTrick.length === 3;
    if (isLast && currentPenaltyOnTable === 0) {
      const safe = legal.filter((c) => !isQueenOfSpades(c));
      if (safe.length > 0) {
        return [...safe].sort(
          (a, b) => getHeartsRankStrength(b.rank) - getHeartsRankStrength(a.rank),
        )[0];
      }
    }

    // Evita jogar Q♠ para si mesmo
    const withoutQ = legal.filter((c) => !isQueenOfSpades(c));
    const pool = withoutQ.length > 0 ? withoutQ : legal;
    return [...pool].sort(
      (a, b) => getHeartsRankStrength(a.rank) - getHeartsRankStrength(b.rank),
    )[0];
  }

  // Abrindo vaza: prefere cartas baixas não-Copas (em hard/extraHard evita liderar A♠/K♠)
  const nonPoints = legal.filter((c) => getHeartsCardPenalty(c) === 0);
  const safePool =
    nonPoints.length > 0
      ? nonPoints.filter((c) =>
          state.difficulty === 'hard' || state.difficulty === 'extraHard'
            ? !(c.suit === 'spades' && c.rank >= 12)
            : true,
        )
      : legal;
  const pool = safePool.length > 0 ? safePool : nonPoints.length > 0 ? nonPoints : legal;
  return [...pool].sort(
    (a, b) => getHeartsRankStrength(a.rank) - getHeartsRankStrength(b.rank),
  )[0];
}
