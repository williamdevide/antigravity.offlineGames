import type { Difficulty } from '../../types/game';
import {
  applyBackgammonMove,
  getAllLegalBackgammonMoves,
  getPipCount,
  type BackgammonMove,
  type BackgammonPlayer,
  type BackgammonState,
} from './engine';

function scoreStateForAi(state: BackgammonState, aiPlayer: BackgammonPlayer): number {
  if (state.phase === 'finished') {
    return state.winner === aiPlayer ? 100000 : -100000;
  }

  const human: BackgammonPlayer = aiPlayer === 'w' ? 'b' : 'w';
  const pipDiff = getPipCount(state, human) - getPipCount(state, aiPlayer);
  let score = pipDiff * 1.6 + state.off[aiPlayer] * 45 + state.bar[human] * 55 - state.bar[aiPlayer] * 70;

  for (let i = 0; i < 24; i += 1) {
    const val = state.points[i];
    const aiCount = aiPlayer === 'w' ? (val > 0 ? val : 0) : val < 0 ? -val : 0;
    if (aiCount >= 2) {
      // Ponto fechado protege e bloqueia
      score += 18 + (aiCount === 2 ? 4 : 0);
    } else if (aiCount === 1) {
      // Blot exposto é vulnerável
      score -= 14;
    }
  }
  return score;
}

export function chooseBackgammonAiMove(
  state: BackgammonState,
  difficulty: Difficulty,
): BackgammonMove | null {
  const legal = getAllLegalBackgammonMoves(state);
  if (legal.length === 0) return null;
  if (legal.length === 1) return legal[0];

  if (difficulty === 'easy') {
    return legal[Math.floor(Math.random() * legal.length)];
  }

  const aiPlayer = state.turn;
  let bestMove = legal[0];
  let bestScore = -Infinity;

  for (const move of legal) {
    const { state: after, hitOpponent } = applyBackgammonMove(state, move);
    let evalScore = scoreStateForAi(after, aiPlayer);
    if (hitOpponent) evalScore += 28;
    if (move.to === 'off') evalScore += 35;

    // Em níveis mais difíceis, simula segundo lance se ainda houver dados no turno
    if ((difficulty === 'hard' || difficulty === 'extraHard') && after.turn === aiPlayer && after.dice.length > 0) {
      const followUps = getAllLegalBackgammonMoves(after);
      let bestFollow = -Infinity;
      for (const f of followUps.slice(0, 12)) {
        const { state: after2 } = applyBackgammonMove(after, f);
        const s2 = scoreStateForAi(after2, aiPlayer);
        if (s2 > bestFollow) bestFollow = s2;
      }
      if (bestFollow > -Infinity) evalScore = bestFollow;
    }

    const noise = difficulty === 'normal' ? (Math.random() - 0.5) * 18 : 0;
    if (evalScore + noise > bestScore) {
      bestScore = evalScore + noise;
      bestMove = move;
    }
  }

  return bestMove;
}
