import type { Difficulty } from '../../types/game';

/**
 * Layout anti-horário clássico de 14 covas (Kalah):
 * - Jogador 0 (Sul / Humano): covas 0..5, depósito (Kalah) em 6.
 * - Jogador 1 (Norte / Bot ou J2): covas 7..12, depósito (Kalah) em 13.
 */
export type MancalaPlayer = 0 | 1;

export const P1_PITS = [0, 1, 2, 3, 4, 5] as const;
export const P2_PITS = [7, 8, 9, 10, 11, 12] as const;
export const P1_STORE = 6;
export const P2_STORE = 13;
export const TOTAL_MANCALA_SEEDS = 48;

export interface MancalaState {
  pits: number[];
  turn: MancalaPlayer;
  finished: boolean;
  winner: MancalaPlayer | 'draw' | null;
  lastPit: number | null;
  lastExtraTurn: boolean;
  lastCaptured: number;
  movesCount: number;
}

export interface MancalaMoveOutcome {
  state: MancalaState;
  fromPit: number;
  landingPit: number;
  path: number[];
  extraTurn: boolean;
  captured: number;
  capturedFromPit: number | null;
  endedByEmpty: boolean;
}

export function getStoreIndex(player: MancalaPlayer): number {
  return player === 0 ? P1_STORE : P2_STORE;
}

export function getPlayerPits(player: MancalaPlayer): readonly number[] {
  return player === 0 ? P1_PITS : P2_PITS;
}

export function getOppositePit(pitIndex: number): number {
  return 12 - pitIndex;
}

export function isOwnPit(player: MancalaPlayer, pitIndex: number): boolean {
  if (player === 0) return pitIndex >= 0 && pitIndex <= 5;
  return pitIndex >= 7 && pitIndex <= 12;
}

export function opponentMancala(player: MancalaPlayer): MancalaPlayer {
  return player === 0 ? 1 : 0;
}

export function createInitialMancalaState(
  startingPlayer: MancalaPlayer = 0,
): MancalaState {
  return {
    pits: [4, 4, 4, 4, 4, 4, 0, 4, 4, 4, 4, 4, 4, 0],
    turn: startingPlayer,
    finished: false,
    winner: null,
    lastPit: null,
    lastExtraTurn: false,
    lastCaptured: 0,
    movesCount: 0,
  };
}

export function isMancalaStateValid(value: unknown): value is MancalaState {
  if (!value || typeof value !== 'object') return false;
  const s = value as Partial<MancalaState>;
  if (!Array.isArray(s.pits) || s.pits.length !== 14) return false;
  if (s.turn !== 0 && s.turn !== 1) return false;
  if (s.finished) return false;
  const sum = s.pits.reduce((acc, n) => acc + (typeof n === 'number' ? n : 0), 0);
  return sum === TOTAL_MANCALA_SEEDS;
}

export function getLegalMancalaMoves(state: MancalaState): number[] {
  if (state.finished) return [];
  const pits = getPlayerPits(state.turn);
  return pits.filter((idx) => state.pits[idx] > 0);
}

export function getSideSum(pits: readonly number[], player: MancalaPlayer): number {
  return getPlayerPits(player).reduce((sum, idx) => sum + pits[idx], 0);
}

/** Aplica a semeadura anti-horária, captura, turno extra e coleta de fim de jogo. */
export function applyMancalaMove(
  state: MancalaState,
  pitIndex: number,
): MancalaMoveOutcome | null {
  if (state.finished) return null;
  const player = state.turn;
  if (!isOwnPit(player, pitIndex)) return null;

  let seeds = state.pits[pitIndex];
  if (seeds <= 0) return null;

  const pits = [...state.pits];
  pits[pitIndex] = 0;

  const ownStore = getStoreIndex(player);
  const oppStore = getStoreIndex(opponentMancala(player));

  const path: number[] = [];
  let cursor = pitIndex;

  while (seeds > 0) {
    cursor = (cursor + 1) % 14;
    if (cursor === oppStore) continue;
    pits[cursor] += 1;
    path.push(cursor);
    seeds -= 1;
  }

  const landingPit = cursor;
  let captured = 0;
  let capturedFromPit: number | null = null;

  // Regra clássica de captura: última semente cai em cova própria vazia com sementes à frente
  if (isOwnPit(player, landingPit) && pits[landingPit] === 1) {
    const oppPit = getOppositePit(landingPit);
    if (pits[oppPit] > 0) {
      captured = pits[oppPit] + pits[landingPit];
      capturedFromPit = oppPit;
      pits[ownStore] += captured;
      pits[oppPit] = 0;
      pits[landingPit] = 0;
    }
  }

  const p1Side = getSideSum(pits, 0);
  const p2Side = getSideSum(pits, 1);
  let finished = false;
  let endedByEmpty = false;
  let winner: MancalaPlayer | 'draw' | null = null;

  if (p1Side === 0 || p2Side === 0) {
    finished = true;
    endedByEmpty = true;
    if (p1Side > 0) {
      pits[P1_STORE] += p1Side;
      for (const idx of P1_PITS) pits[idx] = 0;
    }
    if (p2Side > 0) {
      pits[P2_STORE] += p2Side;
      for (const idx of P2_PITS) pits[idx] = 0;
    }
    if (pits[P1_STORE] > pits[P2_STORE]) winner = 0;
    else if (pits[P2_STORE] > pits[P1_STORE]) winner = 1;
    else winner = 'draw';
  }

  const extraTurn = !finished && landingPit === ownStore;
  const nextTurn = finished ? player : extraTurn ? player : opponentMancala(player);

  return {
    state: {
      pits,
      turn: nextTurn,
      finished,
      winner,
      lastPit: pitIndex,
      lastExtraTurn: extraTurn,
      lastCaptured: captured,
      movesCount: state.movesCount + 1,
    },
    fromPit: pitIndex,
    landingPit,
    path,
    extraTurn,
    captured,
    capturedFromPit,
    endedByEmpty,
  };
}

function evaluateMancala(state: MancalaState, bot: MancalaPlayer): number {
  const opp = opponentMancala(bot);
  const botStore = state.pits[getStoreIndex(bot)];
  const oppStore = state.pits[getStoreIndex(opp)];

  if (state.finished) {
    if (botStore > oppStore) return 10000 + (botStore - oppStore);
    if (oppStore > botStore) return -10000 + (botStore - oppStore);
    return 0;
  }

  const botSide = getSideSum(state.pits, bot);
  const oppSide = getSideSum(state.pits, opp);

  // Valoriza fortemente sementes seguras no depósito e potencial de turno extra/captura
  let bonus = 0;
  const botOwnStore = getStoreIndex(bot);
  for (const idx of getPlayerPits(bot)) {
    const distToStore = botOwnStore - idx;
    if (state.pits[idx] === distToStore) bonus += 2.2;
    else if (state.pits[idx] === 0 && state.pits[getOppositePit(idx)] >= 3) bonus += 0.8;
  }

  return (botStore - oppStore) * 10 + (botSide - oppSide) * 1.4 + bonus;
}

function minimaxMancala(
  state: MancalaState,
  depth: number,
  alpha: number,
  beta: number,
  bot: MancalaPlayer,
): number {
  if (state.finished || depth === 0) {
    return evaluateMancala(state, bot);
  }

  const moves = getLegalMancalaMoves(state);
  if (moves.length === 0) return evaluateMancala(state, bot);

  const isMax = state.turn === bot;
  // Prioriza covas próximas ao depósito (favorece turnos extras e poda alpha-beta)
  const ordered = [...moves].sort((a, b) => b - a);

  if (isMax) {
    let best = -Infinity;
    for (const move of ordered) {
      const outcome = applyMancalaMove(state, move);
      if (!outcome) continue;
      // Mantém profundidade extra leve quando há turno repetido
      const nextDepth = outcome.extraTurn ? Math.max(0, depth - 1) : depth - 1;
      const val = minimaxMancala(outcome.state, nextDepth, alpha, beta, bot);
      if (val > best) best = val;
      if (val > alpha) alpha = val;
      if (beta <= alpha) break;
    }
    return best;
  }

  let best = Infinity;
  for (const move of ordered) {
    const outcome = applyMancalaMove(state, move);
    if (!outcome) continue;
    const nextDepth = outcome.extraTurn ? Math.max(0, depth - 1) : depth - 1;
    const val = minimaxMancala(outcome.state, nextDepth, alpha, beta, bot);
    if (val < best) best = val;
    if (val < beta) beta = val;
    if (beta <= alpha) break;
  }
  return best;
}

/** Escolhe a melhor cova para o Bot via Minimax Alpha-Beta escalado pela dificuldade. */
export function chooseMancalaAiMove(
  state: MancalaState,
  difficulty: Difficulty,
  rng: () => number = Math.random,
): number | null {
  const moves = getLegalMancalaMoves(state);
  if (moves.length === 0) return null;
  if (moves.length === 1) return moves[0];

  if (difficulty === 'easy' && rng() < 0.4) {
    return moves[Math.floor(rng() * moves.length)];
  }

  const bot = state.turn;
  const depth =
    difficulty === 'easy' ? 1 : difficulty === 'normal' ? 3 : difficulty === 'hard' ? 5 : 7;

  let bestScore = -Infinity;
  const scored: { move: number; score: number }[] = [];

  for (const move of [...moves].sort((a, b) => b - a)) {
    const outcome = applyMancalaMove(state, move);
    if (!outcome) continue;
    const nextDepth = outcome.extraTurn ? depth : Math.max(0, depth - 1);
    const val = minimaxMancala(outcome.state, nextDepth, -Infinity, Infinity, bot);
    scored.push({ move, score: val });
    if (val > bestScore) bestScore = val;
  }

  if (scored.length === 0) return moves[0];
  const top = scored.filter((item) => item.score >= bestScore - 0.01);
  return top[Math.floor(rng() * top.length)].move;
}
