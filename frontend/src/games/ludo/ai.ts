import type { Difficulty } from '../../types/game';
import {
  computeLudoDestination,
  getAbsoluteTrackIndex,
  getMovableTokenIndices,
  getTrackOccupantsByColor,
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
    const { nextSteps: next, bounced } = computeLudoDestination(curr, state.dice);
    let score = next;

    // Prioriza sair do castelo (com 1 ou 6)
    if (curr === -1) score += 48;

    // Prioriza chegar exatamente ao centro
    if (next === 56) score += 130;
    else if (bounced) score -= 24;
    else if (next > 50) score += 55;

    // Verifica captura ou formação de dupla protegida
    const nextAbs = getAbsoluteTrackIndex(color, next);
    if (nextAbs !== null) {
      const occupants = getTrackOccupantsByColor(state.tokens, state.activePlayers, nextAbs);
      const ownCount = occupants[color]?.length ?? 0;

      if (SAFE_TRACK_INDICES.has(nextAbs)) {
        score += 32;
      } else {
        for (const opp of state.activePlayers) {
          if (opp === color) continue;
          const oppCount = occupants[opp]?.length ?? 0;
          // Só captura se houver exatamente 1 adversário na casa (2+ são protegidos)
          if (oppCount === 1) {
            score += difficulty === 'hard' || difficulty === 'extraHard' ? 145 : 100;
          }
        }
        // Em dificuldades altas, valoriza formar dupla protegida com peça aliada
        if ((difficulty === 'hard' || difficulty === 'extraHard') && ownCount >= 1) {
          score += 42;
        }
      }
    }

    // Evita desmanchar casa segura ou dupla protegida sem ganho maior
    const currAbs = getAbsoluteTrackIndex(color, curr);
    if ((difficulty === 'hard' || difficulty === 'extraHard') && currAbs !== null) {
      if (SAFE_TRACK_INDICES.has(currAbs)) score -= 18;
      const currOccupants = getTrackOccupantsByColor(state.tokens, state.activePlayers, currAbs);
      if ((currOccupants[color]?.length ?? 0) >= 2) {
        score -= 14;
      }
    }

    const noise = difficulty === 'normal' ? (Math.random() - 0.5) * 18 : 0;
    if (score + noise > bestScore) {
      bestScore = score + noise;
      bestToken = idx;
    }
  }

  return bestToken;
}
