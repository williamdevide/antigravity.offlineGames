import type { Difficulty } from '../../types/game';
import {
  applyCheckersMove,
  getCheckersStatus,
  getLegalCheckersMoves,
  type CheckersColor,
  type CheckersMove,
  type CheckersState,
} from './engine';

function evaluateCheckers(state: CheckersState, aiColor: CheckersColor): number {
  const status = getCheckersStatus(state);
  if (status.state === 'won') {
    return status.winner === aiColor ? 10000 : -10000;
  }
  if (status.state === 'draw') return 0;

  let score = 0;
  for (let sq = 0; sq < 64; sq += 1) {
    const p = state.board[sq];
    if (!p) continue;
    const row = Math.floor(sq / 8);
    const col = sq % 8;
    const centerBonus = col >= 2 && col <= 5 ? 8 : 0;
    const advanceBonus = p.king ? 0 : p.color === 'b' ? row * 4 : (7 - row) * 4;
    const base = p.king ? 260 : 100;
    const val = base + centerBonus + advanceBonus;
    score += p.color === aiColor ? val : -val;
  }
  return score;
}

function minimax(
  state: CheckersState,
  depth: number,
  alpha: number,
  beta: number,
  aiColor: CheckersColor,
): number {
  const status = getCheckersStatus(state);
  if (status.state !== 'playing' || depth === 0) {
    return evaluateCheckers(state, aiColor);
  }

  const moves = getLegalCheckersMoves(state);
  const maximizing = state.turn === aiColor;

  if (maximizing) {
    let best = -Infinity;
    for (const m of moves) {
      const next = applyCheckersMove(state, m);
      const nextDepth = next.turn === state.turn ? depth : depth - 1;
      const val = minimax(next, nextDepth, alpha, beta, aiColor);
      if (val > best) best = val;
      if (val > alpha) alpha = val;
      if (beta <= alpha) break;
    }
    return best;
  }

  let best = Infinity;
  for (const m of moves) {
    const next = applyCheckersMove(state, m);
    const nextDepth = next.turn === state.turn ? depth : depth - 1;
    const val = minimax(next, nextDepth, alpha, beta, aiColor);
    if (val < best) best = val;
    if (val < beta) beta = val;
    if (beta <= alpha) break;
  }
  return best;
}

export function chooseCheckersAiMove(
  state: CheckersState,
  difficulty: Difficulty,
): CheckersMove | null {
  const legal = getLegalCheckersMoves(state);
  if (legal.length === 0) return null;
  if (legal.length === 1) return legal[0];

  if (difficulty === 'easy') {
    const capMoves = legal.filter((m) => m.captures.length > 0);
    const pool = capMoves.length > 0 ? capMoves : legal;
    return pool[Math.floor(Math.random() * pool.length)];
  }

  const depth = difficulty === 'normal' ? 2 : difficulty === 'hard' ? 4 : 5;
  const aiColor = state.turn;
  let bestMove = legal[0];
  let bestScore = -Infinity;

  for (const m of legal) {
    const next = applyCheckersMove(state, m);
    const nextDepth = next.turn === aiColor ? depth : depth - 1;
    const val = minimax(next, nextDepth, -Infinity, Infinity, aiColor);
    const noise = difficulty === 'normal' ? (Math.random() - 0.5) * 18 : 0;
    if (val + noise > bestScore) {
      bestScore = val + noise;
      bestMove = m;
    }
  }
  return bestMove;
}
