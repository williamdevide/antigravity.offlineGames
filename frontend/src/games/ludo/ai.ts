import type { Difficulty } from '../../types/game';
import {
  getAbsoluteTrackIndex,
  getMovableTokenIndices,
  SAFE_TRACK_INDICES,
  type LudoState,
} from './engine';

export function chooseLudoAiToken(state: LudoState, difficulty: Difficulty): number | null {
  if (state.phase !== 'move' || state.dice === null) return null;
  const color = state.activePlayers[state.turnIdx];
  const movable = getMovableTokenIndices(state, color, state.dice);
  if (movable.length === 0) return null;
  if (movable.length === 1) return movable[0];

  if (difficulty === 'easy') {
    return movable[Math.floor(Math.random() * movable.length)];
  }

  let bestToken = movable[0];
  let bestScore = -Infinity;

  for (const idx of movable) {
    const curr = state.tokens[color][idx];
    const next = curr === -1 ? 0 : curr + state.dice;
    let score = next;

    // Prioriza sair da base no 6
    if (curr === -1) score += 45;

    // Prioriza chegar ao centro
    if (next === 56) score += 120;
    else if (next > 50) score += 55;

    // Verifica captura
    const nextAbs = getAbsoluteTrackIndex(color, next);
    if (nextAbs !== null) {
      if (SAFE_TRACK_INDICES.has(nextAbs)) {
        score += 32;
      } else {
        for (const opp of state.activePlayers) {
          if (opp === color) continue;
          for (let j = 0; j < 4; j += 1) {
            if (getAbsoluteTrackIndex(opp, state.tokens[opp][j]) === nextAbs) {
              score += difficulty === 'hard' || difficulty === 'extraHard' ? 140 : 95;
            }
          }
        }
      }
    }

    // Penaliza sair de casa segura quando em dificuldade alta
    const currAbs = getAbsoluteTrackIndex(color, curr);
    if ((difficulty === 'hard' || difficulty === 'extraHard') && currAbs !== null && SAFE_TRACK_INDICES.has(currAbs)) {
      score -= 18;
    }

    const noise = difficulty === 'normal' ? (Math.random() - 0.5) * 20 : 0;
    if (score + noise > bestScore) {
      bestScore = score + noise;
      bestToken = idx;
    }
  }

  return bestToken;
}
