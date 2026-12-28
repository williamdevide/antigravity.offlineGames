import type { Difficulty } from '../../types/game';
import {
  createTrucoDeck,
  getCardImageUrl,
  getRankLabel,
  getSuitSymbol,
  shuffleWithSeed,
  type CardRank,
  type CardSuit,
  type PlayingCardData,
} from '../shared/cardEngine.ts';

export type TrucoSide = 'player' | 'bot';
export type TrucoRoundWinner = TrucoSide | 'tie';
export type TrucoStake = 1 | 3 | 6 | 9 | 12;
export type TrucoSpecialHand =
  | 'normal'
  | 'mao_de_11_player'
  | 'mao_de_11_bot'
  | 'mao_de_ferro';
export type TrucoPhase =
  | 'mao_de_11_decision'
  | 'playing'
  | 'awaiting_bet_response'
  | 'hand_over'
  | 'match_over';

/**
 * Ordem oficial de força base no Truco Paulista (da mais fraca para a mais forte):
 * 4 < 5 < 6 < 7 < Q (12) < J (11) < K (13) < A (1) < 2 < 3
 */
export const TRUCO_BASE_ORDER: readonly CardRank[] = [4, 5, 6, 7, 12, 11, 13, 1, 2, 3] as const;

/**
 * Ordem oficial dos naipes para Manilhas no Truco Paulista (mais fraco → mais forte):
 * Ouros (♦) < Espadas (♠) < Copas (♥) < Paus (♣ — Zape)
 */
export const MANILHA_SUIT_ORDER: readonly CardSuit[] = [
  'diamonds',
  'spades',
  'hearts',
  'clubs',
] as const;

export const TRUCO_STAKES: readonly TrucoStake[] = [1, 3, 6, 9, 12] as const;
export const TRUCO_TARGET_SCORE = 12;

export interface TrucoTrick {
  round: 1 | 2 | 3;
  leader: TrucoSide;
  playerCard: PlayingCardData | null;
  botCard: PlayingCardData | null;
  winner: TrucoRoundWinner | null;
}

export interface TrucoPendingBet {
  by: TrucoSide;
  fromStake: TrucoStake;
  toStake: TrucoStake;
}

export interface TrucoState {
  difficulty: Difficulty;
  level: number;
  seed: number;
  handNumber: number;
  playerScore: number;
  botScore: number;
  handStarter: TrucoSide;
  turn: TrucoSide;
  phase: TrucoPhase;
  specialHand: TrucoSpecialHand;
  vira: PlayingCardData;
  manilhaRank: CardRank;
  playerHand: PlayingCardData[];
  botHand: PlayingCardData[];
  completedTricks: TrucoTrick[];
  currentTrick: TrucoTrick;
  roundWinners: TrucoRoundWinner[];
  stake: TrucoStake;
  lastRaiser: TrucoSide | null;
  pendingBet: TrucoPendingBet | null;
  lastHandWinner: TrucoRoundWinner | null;
  lastHandPoints: number;
  lastHandReason: string;
  bannerText: string | null;
  matchWinner: TrucoSide | null;
  handsWonByPlayer: number;
  trucosWon: number;
  botRaisedThisHand: boolean;
}

export { getCardImageUrl, getRankLabel, getSuitSymbol };

function seededFraction(seed: number, salt: number): number {
  let x = (seed ^ Math.imul(salt + 1, 0x9e3779b1)) >>> 0;
  x = Math.imul(x ^ (x >>> 15), 0x85ebca6b) >>> 0;
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35) >>> 0;
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

export function getOppositeSide(side: TrucoSide): TrucoSide {
  return side === 'player' ? 'bot' : 'player';
}

/**
 * Calcula o valor da Manilha a partir da carta Vira.
 * Ex.: Vira 3 → Manilha 4; Vira 7 → Manilha Q (12); Vira Q → Manilha J (11).
 */
export function getManilhaRank(viraRank: CardRank): CardRank {
  const idx = TRUCO_BASE_ORDER.indexOf(viraRank);
  if (idx === -1) {
    throw new Error(`Carta inválida como Vira no Truco Paulista: ${viraRank}`);
  }
  return TRUCO_BASE_ORDER[(idx + 1) % TRUCO_BASE_ORDER.length];
}

export function isManilha(card: Pick<PlayingCardData, 'rank'>, viraRank: CardRank): boolean {
  return card.rank === getManilhaRank(viraRank);
}

export function getManilhaSuitLabel(suit: CardSuit): string {
  switch (suit) {
    case 'clubs':
      return 'ZAPE ♣';
    case 'hearts':
      return 'COPAS ♥';
    case 'spades':
      return 'ESPADILHA ♠';
    case 'diamonds':
      return 'OUROS ♦';
  }
}

/**
 * Retorna a força numérica comparável de uma carta no Truco Paulista.
 * Cartas comuns: 0..9 (empatam quando têm o mesmo rank).
 * Manilhas: 100 (♦), 101 (♠), 102 (♥), 103 (♣ Zape) — nunca empatam.
 */
export function getTrucoCardStrength(
  card: Pick<PlayingCardData, 'rank' | 'suit'>,
  viraRank: CardRank,
): number {
  if (isManilha(card, viraRank)) {
    const suitIdx = MANILHA_SUIT_ORDER.indexOf(card.suit);
    return 100 + suitIdx;
  }
  const baseIdx = TRUCO_BASE_ORDER.indexOf(card.rank);
  if (baseIdx === -1) {
    throw new Error(`Carta fora do baralho limpo de Truco: ${card.rank}`);
  }
  return baseIdx;
}

export function compareTrucoCards(
  playerCard: Pick<PlayingCardData, 'rank' | 'suit'>,
  botCard: Pick<PlayingCardData, 'rank' | 'suit'>,
  viraRank: CardRank,
): TrucoRoundWinner {
  const pStr = getTrucoCardStrength(playerCard, viraRank);
  const bStr = getTrucoCardStrength(botCard, viraRank);
  if (pStr > bStr) return 'player';
  if (bStr > pStr) return 'bot';
  return 'tie';
}

/**
 * Regra oficial de melhor de 3 com empache (cangou):
 * - Empate na 1ª → quem vencer a 2ª leva; se 2ª empatar, quem vencer a 3ª leva.
 * - Empate na 2ª → quem venceu a 1ª leva imediatamente.
 * - Empate na 3ª → quem venceu a 1ª leva.
 * - Empate nas 3 rodadas → 'tie' (mão cancelada, ninguém pontua).
 */
export function evaluateHandWinner(
  rounds: readonly TrucoRoundWinner[],
): TrucoRoundWinner | null {
  if (rounds.length < 2) return null;

  const [r1, r2, r3] = rounds;

  if (rounds.length === 2) {
    if (r1 === 'tie' && r2 === 'tie') return null;
    if (r1 === 'tie') return r2;
    if (r2 === 'tie') return r1;
    if (r1 === r2) return r1;
    return null; // 1x1 → decide na 3ª rodada
  }

  // 3 rodadas disputadas
  if (r3 !== 'tie') return r3;
  if (r1 !== 'tie') return r1;
  return 'tie';
}

export function getNextStake(current: TrucoStake): TrucoStake | null {
  const idx = TRUCO_STAKES.indexOf(current);
  if (idx === -1 || idx >= TRUCO_STAKES.length - 1) return null;
  return TRUCO_STAKES[idx + 1];
}

export function getStakeCallLabel(stake: TrucoStake): string {
  switch (stake) {
    case 1:
      return '1 Ponto';
    case 3:
      return 'TRUCO!';
    case 6:
      return 'SEIS!';
    case 9:
      return 'NOVE!';
    case 12:
      return 'DOZE!';
  }
}

export function getSpecialHandType(playerScore: number, botScore: number): TrucoSpecialHand {
  if (playerScore === 11 && botScore === 11) return 'mao_de_ferro';
  if (playerScore === 11 && botScore < 11) return 'mao_de_11_player';
  if (botScore === 11 && playerScore < 11) return 'mao_de_11_bot';
  return 'normal';
}

export function canRaiseStake(state: TrucoState, side: TrucoSide): boolean {
  if (state.specialHand !== 'normal') return false;
  if (state.matchWinner) return false;

  if (state.phase === 'awaiting_bet_response' && state.pendingBet) {
    if (state.pendingBet.by === side) return false;
    return getNextStake(state.pendingBet.toStake) !== null;
  }

  if (state.phase !== 'playing') return false;
  if (state.turn !== side) return false;
  if (state.lastRaiser === side) return false;
  return getNextStake(state.stake) !== null;
}

function dealHandState(params: {
  difficulty: Difficulty;
  level: number;
  seed: number;
  handNumber: number;
  playerScore: number;
  botScore: number;
  handStarter: TrucoSide;
  handsWonByPlayer: number;
  trucosWon: number;
}): TrucoState {
  const {
    difficulty,
    level,
    seed,
    handNumber,
    playerScore,
    botScore,
    handStarter,
    handsWonByPlayer,
    trucosWon,
  } = params;

  const handSeed = (seed + Math.imul(handNumber, 2654435761)) >>> 0;
  const rawDeck = createTrucoDeck(handSeed);
  const deck = shuffleWithSeed(rawDeck, handSeed ^ 0x5bd1e995);

  const specialHand = getSpecialHandType(playerScore, botScore);
  const isBlind = specialHand === 'mao_de_ferro';

  const playerHand = deck.slice(0, 3).map((c) => ({ ...c, faceUp: !isBlind }));
  const botHand = deck.slice(3, 6).map((c) => ({ ...c, faceUp: false }));
  const vira: PlayingCardData = { ...deck[6], faceUp: true };
  const manilhaRank = getManilhaRank(vira.rank);

  const phase: TrucoPhase =
    specialHand === 'mao_de_11_player' || specialHand === 'mao_de_11_bot'
      ? 'mao_de_11_decision'
      : 'playing';

  let bannerText: string | null = null;
  if (specialHand === 'mao_de_ferro') {
    bannerText = 'MÃO DE FERRO! 11×11 ÀS CEGAS!';
  } else if (specialHand === 'mao_de_11_player') {
    bannerText = 'MÃO DE 11! JOGA VALENDO 3 OU CORRE?';
  } else if (specialHand === 'mao_de_11_bot') {
    bannerText = 'BOT NA MÃO DE 11!';
  }

  return {
    difficulty,
    level,
    seed,
    handNumber,
    playerScore,
    botScore,
    handStarter,
    turn: handStarter,
    phase,
    specialHand,
    vira,
    manilhaRank,
    playerHand,
    botHand,
    completedTricks: [],
    currentTrick: {
      round: 1,
      leader: handStarter,
      playerCard: null,
      botCard: null,
      winner: null,
    },
    roundWinners: [],
    stake: 1,
    lastRaiser: null,
    pendingBet: null,
    lastHandWinner: null,
    lastHandPoints: 0,
    lastHandReason: '',
    bannerText,
    matchWinner: null,
    handsWonByPlayer,
    trucosWon,
    botRaisedThisHand: false,
  };
}

export function createTrucoGame(
  difficulty: Difficulty,
  level = 1,
  customSeed?: number,
): TrucoState {
  const diffOffset: Record<Difficulty, number> = {
    easy: 101,
    normal: 202,
    hard: 303,
    extraHard: 404,
  };
  const seed =
    customSeed !== undefined
      ? customSeed >>> 0
      : (Math.imul(level, 7919) + diffOffset[difficulty] + 1337) >>> 0;

  return dealHandState({
    difficulty,
    level,
    seed,
    handNumber: 1,
    playerScore: 0,
    botScore: 0,
    handStarter: 'player',
    handsWonByPlayer: 0,
    trucosWon: 0,
  });
}

function finalizeHand(
  state: TrucoState,
  winner: TrucoRoundWinner,
  pointsAwarded: number,
  reason: string,
): TrucoState {
  const pts = winner === 'tie' ? 0 : pointsAwarded;
  const nextPlayerScore =
    winner === 'player' ? Math.min(TRUCO_TARGET_SCORE, state.playerScore + pts) : state.playerScore;
  const nextBotScore =
    winner === 'bot' ? Math.min(TRUCO_TARGET_SCORE, state.botScore + pts) : state.botScore;

  const matchWinner: TrucoSide | null =
    nextPlayerScore >= TRUCO_TARGET_SCORE
      ? 'player'
      : nextBotScore >= TRUCO_TARGET_SCORE
        ? 'bot'
        : null;

  const bannerText =
    matchWinner === 'player'
      ? 'VITÓRIA! 12 PONTOS!'
      : matchWinner === 'bot'
        ? 'BOT FECHOU EM 12!'
        : winner === 'player'
          ? `VOCÊ LEVOU +${pts} PT${pts > 1 ? 'S' : ''}!`
          : winner === 'bot'
            ? `BOT LEVOU +${pts} PT${pts > 1 ? 'S' : ''}!`
            : 'MÃO EMPATADA!';

  return {
    ...state,
    playerScore: nextPlayerScore,
    botScore: nextBotScore,
    phase: matchWinner ? 'match_over' : 'hand_over',
    pendingBet: null,
    lastHandWinner: winner,
    lastHandPoints: pts,
    lastHandReason: reason,
    bannerText,
    matchWinner,
    handsWonByPlayer: state.handsWonByPlayer + (winner === 'player' ? 1 : 0),
    trucosWon: state.trucosWon + (winner === 'player' && pts >= 3 ? 1 : 0),
  };
}

export function dealNextHand(state: TrucoState): TrucoState {
  if (state.matchWinner) return state;
  return dealHandState({
    difficulty: state.difficulty,
    level: state.level,
    seed: state.seed,
    handNumber: state.handNumber + 1,
    playerScore: state.playerScore,
    botScore: state.botScore,
    handStarter: getOppositeSide(state.handStarter),
    handsWonByPlayer: state.handsWonByPlayer,
    trucosWon: state.trucosWon,
  });
}

export function resolveMaoDe11(state: TrucoState, accept: boolean): TrucoState {
  if (state.phase !== 'mao_de_11_decision') return state;
  if (state.specialHand !== 'mao_de_11_player' && state.specialHand !== 'mao_de_11_bot') {
    return state;
  }

  const decidingSide: TrucoSide = state.specialHand === 'mao_de_11_player' ? 'player' : 'bot';

  if (accept) {
    return {
      ...state,
      stake: 3,
      phase: 'playing',
      bannerText:
        decidingSide === 'player'
          ? 'MÃO DE 11 ACEITA! VALENDO 3!'
          : 'BOT ACEITOU A MÃO DE 11! VALE 3!',
    };
  }

  const winner = getOppositeSide(decidingSide);
  const reason =
    decidingSide === 'player'
      ? 'Você correu na Mão de 11 (+1 pt para o Bot).'
      : 'O Bot correu na Mão de 11 (+1 pt para você)!';
  return finalizeHand(state, winner, 1, reason);
}

export function playTrucoCard(
  state: TrucoState,
  side: TrucoSide,
  cardId: string,
): TrucoState {
  if (state.phase !== 'playing' || state.turn !== side) return state;

  const sourceHand = side === 'player' ? state.playerHand : state.botHand;
  const cardIndex = sourceHand.findIndex((c) => c.id === cardId);
  if (cardIndex === -1) return state;

  const playedCard: PlayingCardData = { ...sourceHand[cardIndex], faceUp: true };
  const nextHand = [...sourceHand.slice(0, cardIndex), ...sourceHand.slice(cardIndex + 1)];

  const nextPlayerHand = side === 'player' ? nextHand : state.playerHand;
  const nextBotHand = side === 'bot' ? nextHand : state.botHand;

  const updatedTrick: TrucoTrick = {
    ...state.currentTrick,
    playerCard: side === 'player' ? playedCard : state.currentTrick.playerCard,
    botCard: side === 'bot' ? playedCard : state.currentTrick.botCard,
  };

  let bannerText: string | null = null;
  if (isManilha(playedCard, state.vira.rank)) {
    bannerText = `${getManilhaSuitLabel(playedCard.suit)}!`;
  }

  // Ainda falta o outro jogador responder nesta vaza
  if (!updatedTrick.playerCard || !updatedTrick.botCard) {
    return {
      ...state,
      playerHand: nextPlayerHand,
      botHand: nextBotHand,
      currentTrick: updatedTrick,
      turn: getOppositeSide(side),
      bannerText,
    };
  }

  // Ambos jogaram na vaza: resolve vencedor da rodada
  const trickWinner = compareTrucoCards(
    updatedTrick.playerCard,
    updatedTrick.botCard,
    state.vira.rank,
  );
  const finishedTrick: TrucoTrick = { ...updatedTrick, winner: trickWinner };
  const nextCompletedTricks = [...state.completedTricks, finishedTrick];
  const nextRoundWinners = [...state.roundWinners, trickWinner];

  const handWinner = evaluateHandWinner(nextRoundWinners);
  const baseUpdated: TrucoState = {
    ...state,
    playerHand: nextPlayerHand,
    botHand: nextBotHand,
    completedTricks: nextCompletedTricks,
    currentTrick: finishedTrick,
    roundWinners: nextRoundWinners,
    bannerText,
  };

  if (handWinner !== null) {
    const reason =
      handWinner === 'tie'
        ? 'Empache nas 3 rodadas — mão anulada.'
        : handWinner === 'player'
          ? 'Você venceu a melhor de 3!'
          : 'O Bot venceu a melhor de 3.';
    return finalizeHand(baseUpdated, handWinner, state.stake, reason);
  }

  const nextLeader: TrucoSide =
    trickWinner === 'tie' ? updatedTrick.leader : trickWinner;
  const nextRoundNumber = (updatedTrick.round + 1) as 1 | 2 | 3;

  return {
    ...baseUpdated,
    turn: nextLeader,
    currentTrick: {
      round: nextRoundNumber,
      leader: nextLeader,
      playerCard: null,
      botCard: null,
      winner: null,
    },
    bannerText:
      bannerText ??
      (trickWinner === 'tie'
        ? 'EMPACHADO!'
        : trickWinner === 'player'
          ? `Você fez a ${updatedTrick.round}ª!`
          : `Bot fez a ${updatedTrick.round}ª!`),
  };
}

export function requestTrucoRaise(state: TrucoState, side: TrucoSide): TrucoState {
  if (!canRaiseStake(state, side)) return state;

  if (state.phase === 'awaiting_bet_response' && state.pendingBet) {
    const nextStake = getNextStake(state.pendingBet.toStake);
    if (!nextStake) return state;
    return {
      ...state,
      stake: state.pendingBet.toStake,
      lastRaiser: side,
      pendingBet: {
        by: side,
        fromStake: state.pendingBet.toStake,
        toStake: nextStake,
      },
      bannerText: getStakeCallLabel(nextStake),
      botRaisedThisHand: state.botRaisedThisHand || side === 'bot',
    };
  }

  const nextStake = getNextStake(state.stake);
  if (!nextStake) return state;

  return {
    ...state,
    phase: 'awaiting_bet_response',
    lastRaiser: side,
    pendingBet: {
      by: side,
      fromStake: state.stake,
      toStake: nextStake,
    },
    bannerText: getStakeCallLabel(nextStake),
    botRaisedThisHand: state.botRaisedThisHand || side === 'bot',
  };
}

export function respondToTrucoBet(
  state: TrucoState,
  decision: 'accept' | 'fold' | 'raise',
): TrucoState {
  if (state.phase !== 'awaiting_bet_response' || !state.pendingBet) return state;

  const responder = getOppositeSide(state.pendingBet.by);

  if (decision === 'raise') {
    return requestTrucoRaise(state, responder);
  }

  if (decision === 'accept') {
    const acceptedStake = state.pendingBet.toStake;
    return {
      ...state,
      stake: acceptedStake,
      phase: 'playing',
      pendingBet: null,
      bannerText: `CAIU! VALENDO ${acceptedStake}!`,
    };
  }

  // Correu: quem pediu leva os pontos anteriores (fromStake)
  const winner = state.pendingBet.by;
  const pts = state.pendingBet.fromStake;
  const reason =
    responder === 'player'
      ? `Você correu do ${getStakeCallLabel(state.pendingBet.toStake)} (+${pts} para o Bot).`
      : `O Bot correu do ${getStakeCallLabel(state.pendingBet.toStake)} (+${pts} para você)!`;
  return finalizeHand(state, winner, pts, reason);
}

/**
 * Avalia força da mão (0..100) considerando Manilhas (Zape, Copas, Espadilha, Ouros),
 * 3, 2, Ás e cartas médias.
 */
export function evaluateHandStrength(
  hand: readonly PlayingCardData[],
  viraRank: CardRank,
): number {
  if (hand.length === 0) return 0;

  let total = 0;
  for (const card of hand) {
    const strength = getTrucoCardStrength(card, viraRank);
    if (strength === 103) total += 44; // Zape
    else if (strength === 102) total += 38; // Copas
    else if (strength === 101) total += 33; // Espadilha
    else if (strength === 100) total += 29; // Ouros
    else if (strength === 9) total += 24; // 3
    else if (strength === 8) total += 18; // 2
    else if (strength === 7) total += 13; // A
    else if (strength >= 5) total += 8; // K / J
    else total += 3; // 4..Q
  }

  // Normaliza para escala 0..100 independente de ter 1, 2 ou 3 cartas
  const scaled = (total / (hand.length * 34)) * 100;
  return Math.max(0, Math.min(100, Math.round(scaled)));
}

export function decideBotMaoDe11(state: TrucoState): boolean {
  const handScore = evaluateHandStrength(state.botHand, state.vira.rank);
  const thresholds: Record<Difficulty, number> = {
    easy: 42,
    normal: 50,
    hard: 54,
    extraHard: 56,
  };
  // Se o jogador estiver perto de 11 também, Bot arrisca um pouco mais
  const pressureAdjust = state.playerScore >= 9 ? -8 : state.playerScore <= 4 ? 6 : 0;
  return handScore >= thresholds[state.difficulty] + pressureAdjust;
}

export function chooseBotCard(state: TrucoState): PlayingCardData {
  const hand = state.botHand;
  if (hand.length === 0) {
    throw new Error('Bot não possui cartas para jogar.');
  }
  if (hand.length === 1) return hand[0];

  const sorted = [...hand].sort(
    (a, b) =>
      getTrucoCardStrength(a, state.vira.rank) - getTrucoCardStrength(b, state.vira.rank),
  );
  const weakest = sorted[0];
  const strongest = sorted[sorted.length - 1];
  const roll = seededFraction(
    state.seed,
    state.handNumber * 31 + state.currentTrick.round * 7 + hand.length,
  );

  // Caso 1: Bot está respondendo a uma carta já jogada pelo jogador
  if (state.currentTrick.playerCard) {
    const playerStrength = getTrucoCardStrength(state.currentTrick.playerCard, state.vira.rank);

    // No fácil, às vezes joga a carta errada
    if (state.difficulty === 'easy' && roll < 0.25) {
      return sorted[Math.floor(roll * 4 * sorted.length) % sorted.length];
    }

    const winningCards = sorted.filter(
      (c) => getTrucoCardStrength(c, state.vira.rank) > playerStrength,
    );
    const tyingCards = sorted.filter(
      (c) => getTrucoCardStrength(c, state.vira.rank) === playerStrength,
    );

    // Se empatar já garante vitória na mão (ex.: Bot ganhou a 1ª), use o empate barato!
    if (tyingCards.length > 0 && state.roundWinners[0] === 'bot') {
      return tyingCards[0];
    }

    // Se pode matar a carta do jogador, usa a menor carta suficiente ("matar por cima")
    if (winningCards.length > 0) {
      if (
        state.difficulty === 'easy' &&
        winningCards.length > 1 &&
        roll < 0.5
      ) {
        return winningCards[winningCards.length - 1];
      }
      return winningCards[0];
    }

    // Se empatar na 1ª e tiver carta muito forte sobrando, pode empatar
    if (
      tyingCards.length > 0 &&
      state.currentTrick.round === 1 &&
      getTrucoCardStrength(strongest, state.vira.rank) >= 8
    ) {
      return tyingCards[0];
    }

    // Não consegue vencer: descarta a mais fraca ("lixo")
    return weakest;
  }

  // Caso 2: Bot abre a vaza
  if (state.currentTrick.round === 1) {
    if (state.difficulty === 'easy') {
      return roll < 0.5 ? weakest : sorted[Math.min(1, sorted.length - 1)];
    }
    // Fazer a 1ª é decisivo no Truco Paulista: se tiver 2 cartas boas, abre com a 2ª melhor;
    // se tiver só 1 forte + 2 fracas, abre forte no hard/extraHard
    const secondBest = sorted[sorted.length - 2];
    if (getTrucoCardStrength(secondBest, state.vira.rank) >= 8) {
      return secondBest;
    }
    if (
      (state.difficulty === 'hard' || state.difficulty === 'extraHard') &&
      getTrucoCardStrength(strongest, state.vira.rank) >= 9
    ) {
      return strongest;
    }
    return secondBest;
  }

  // Rodada 2 abrindo: se ganhou a 1ª e tem manilha/3, pressiona ou guarda para 3ª
  if (state.roundWinners[0] === 'bot') {
    return getTrucoCardStrength(strongest, state.vira.rank) >= 100 ? strongest : weakest;
  }
  return strongest;
}

export function decideBotTurnAction(
  state: TrucoState,
): { type: 'raise' } | { type: 'play'; cardId: string } {
  if (canRaiseStake(state, 'bot') && !state.botRaisedThisHand) {
    const handStrength = evaluateHandStrength(state.botHand, state.vira.rank);
    const botWonFirst = state.roundWinners[0] === 'bot';
    const playerCard = state.currentTrick.playerCard;
    const canBeatOnTable =
      playerCard !== null &&
      state.botHand.some(
        (c) =>
          getTrucoCardStrength(c, state.vira.rank) >
          getTrucoCardStrength(playerCard, state.vira.rank),
      );

    const effectiveStrength =
      handStrength +
      (botWonFirst ? 22 : 0) +
      (canBeatOnTable && state.currentTrick.round >= 2 ? 25 : 0);

    const roll = seededFraction(
      state.seed,
      state.handNumber * 97 + state.currentTrick.round * 13 + state.stake,
    );

    const bluffChance: Record<Difficulty, number> = {
      easy: 0.05,
      normal: 0.14,
      hard: 0.22,
      extraHard: 0.28,
    };
    const valueThreshold: Record<Difficulty, number> = {
      easy: 76,
      normal: 68,
      hard: 62,
      extraHard: 58,
    };

    const wantsValueBet = effectiveStrength >= valueThreshold[state.difficulty] && roll < 0.72;
    const wantsBluff =
      state.currentTrick.round >= 2 &&
      state.botScore + state.stake < 12 &&
      roll < bluffChance[state.difficulty];

    if (wantsValueBet || wantsBluff) {
      return { type: 'raise' };
    }
  }

  const chosen = chooseBotCard(state);
  return { type: 'play', cardId: chosen.id };
}

export function decideBotBetResponse(state: TrucoState): 'accept' | 'fold' | 'raise' {
  if (!state.pendingBet) return 'accept';

  const handStrength = evaluateHandStrength(state.botHand, state.vira.rank);
  const botWonFirst = state.roundWinners[0] === 'bot';
  const playerWonFirst = state.roundWinners[0] === 'player';

  let tableBonus = 0;
  if (state.currentTrick.playerCard && !state.currentTrick.botCard) {
    const pStr = getTrucoCardStrength(state.currentTrick.playerCard, state.vira.rank);
    const canBeat = state.botHand.some(
      (c) => getTrucoCardStrength(c, state.vira.rank) > pStr,
    );
    tableBonus = canBeat ? 22 : -22;
  } else if (state.currentTrick.botCard && !state.currentTrick.playerCard) {
    const bStr = getTrucoCardStrength(state.currentTrick.botCard, state.vira.rank);
    tableBonus = bStr >= 100 ? 28 : bStr >= 9 ? 14 : -10;
  }

  const score = handStrength + (botWonFirst ? 20 : 0) - (playerWonFirst ? 14 : 0) + tableBonus;
  const stakePenalty = state.pendingBet.toStake >= 9 ? 16 : state.pendingBet.toStake >= 6 ? 8 : 0;
  const roll = seededFraction(
    state.seed,
    state.handNumber * 53 + state.pendingBet.toStake * 11,
  );

  const canCounterRaise = getNextStake(state.pendingBet.toStake) !== null;
  const raiseThreshold: Record<Difficulty, number> = {
    easy: 92,
    normal: 84,
    hard: 78,
    extraHard: 74,
  };
  const acceptThreshold: Record<Difficulty, number> = {
    easy: 34,
    normal: 44,
    hard: 48,
    extraHard: 50,
  };

  if (canCounterRaise && score >= raiseThreshold[state.difficulty] + stakePenalty && roll < 0.65) {
    return 'raise';
  }
  if (score >= acceptThreshold[state.difficulty] + stakePenalty) {
    return 'accept';
  }
  // Blefe / call heróico ocasional no hard/extraHard
  if (state.difficulty === 'extraHard' && score >= 40 && roll < 0.2) {
    return 'accept';
  }
  return 'fold';
}
