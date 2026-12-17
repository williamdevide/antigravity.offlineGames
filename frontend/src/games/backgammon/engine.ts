export type BackgammonPlayer = 'w' | 'b'; // 'w' = Jogador (move 23 -> 0), 'b' = Oponente/IA (move 0 -> 23)

export interface BackgammonMove {
  from: number | 'bar'; // 0..23 ou 'bar'
  to: number | 'off'; // 0..23 ou 'off'
  die: number;
}

export interface BackgammonState {
  // points[i] > 0 => pedras de 'w'; points[i] < 0 => pedras de 'b'
  points: number[];
  bar: { w: number; b: number };
  off: { w: number; b: number };
  turn: BackgammonPlayer;
  dice: number[]; // dados restantes no turno atual (ex: [3,5] ou [4,4,4,4])
  rolledDice: [number, number] | null;
  phase: 'roll' | 'move' | 'finished';
  winner: BackgammonPlayer | null;
  statusText: string;
}

export function createInitialBackgammonState(): BackgammonState {
  const points = Array(24).fill(0);
  // Setup oficial (w = positivo, avança de 23 para 0; b = negativo, avança de 0 para 23)
  points[23] = 2;
  points[12] = 5;
  points[7] = 3;
  points[5] = 5;

  points[0] = -2;
  points[11] = -5;
  points[16] = -3;
  points[18] = -5;

  return {
    points,
    bar: { w: 0, b: 0 },
    off: { w: 0, b: 0 },
    turn: 'w',
    dice: [],
    rolledDice: null,
    phase: 'roll',
    winner: null,
    statusText: 'Role os dados para começar!',
  };
}

export function isPointOpenFor(
  points: readonly number[],
  idx: number,
  player: BackgammonPlayer,
): boolean {
  const val = points[idx];
  if (player === 'w') return val >= -1;
  return val <= 1;
}

export function canBearOff(state: BackgammonState, player: BackgammonPlayer): boolean {
  if (state.bar[player] > 0) return false;
  if (player === 'w') {
    for (let i = 6; i < 24; i += 1) {
      if (state.points[i] > 0) return false;
    }
    return true;
  }
  for (let i = 0; i < 18; i += 1) {
    if (state.points[i] < 0) return false;
  }
  return true;
}

function getHighestHomePoint(state: BackgammonState, player: BackgammonPlayer): number {
  if (player === 'w') {
    for (let i = 5; i >= 0; i -= 1) {
      if (state.points[i] > 0) return i;
    }
    return -1;
  }
  for (let i = 18; i <= 23; i += 1) {
    if (state.points[i] < 0) return i;
  }
  return -1;
}

export function getLegalMovesForSingleDie(
  state: BackgammonState,
  die: number,
): BackgammonMove[] {
  const player = state.turn;
  const moves: BackgammonMove[] = [];

  // Reentrada obrigatória da barra
  if (state.bar[player] > 0) {
    const entryIdx = player === 'w' ? 24 - die : die - 1;
    if (isPointOpenFor(state.points, entryIdx, player)) {
      moves.push({ from: 'bar', to: entryIdx, die });
    }
    return moves;
  }

  const bearOffAllowed = canBearOff(state, player);
  const highestPoint = bearOffAllowed ? getHighestHomePoint(state, player) : -1;

  for (let i = 0; i < 24; i += 1) {
    const count = state.points[i];
    const owns = player === 'w' ? count > 0 : count < 0;
    if (!owns) continue;

    const target = player === 'w' ? i - die : i + die;
    if (target >= 0 && target <= 23) {
      if (isPointOpenFor(state.points, target, player)) {
        moves.push({ from: i, to: target, die });
      }
    } else if (bearOffAllowed) {
      const exactDist = player === 'w' ? i + 1 : 24 - i;
      if (die === exactDist) {
        moves.push({ from: i, to: 'off', die });
      } else if (die > exactDist && i === highestPoint) {
        moves.push({ from: i, to: 'off', die });
      }
    }
  }

  return moves;
}

export function getAllLegalBackgammonMoves(state: BackgammonState): BackgammonMove[] {
  if (state.phase !== 'move' || state.dice.length === 0) return [];
  const seen = new Set<string>();
  const all: BackgammonMove[] = [];
  for (const die of state.dice) {
    for (const m of getLegalMovesForSingleDie(state, die)) {
      const k = `${m.from}->${m.to}:${m.die}`;
      if (!seen.has(k)) {
        seen.add(k);
        all.push(m);
      }
    }
  }
  return all;
}

export function rollBackgammonDice(
  state: BackgammonState,
  d1: number,
  d2: number,
): BackgammonState {
  if (state.phase !== 'roll') return state;
  const dice = d1 === d2 ? [d1, d1, d1, d1] : [d1, d2];
  const next: BackgammonState = {
    ...state,
    dice,
    rolledDice: [d1, d2],
    phase: 'move',
    statusText: d1 === d2 ? `Dupla de ${d1}! (4 lances)` : `Dados: ${d1} e ${d2}`,
  };

  if (getAllLegalBackgammonMoves(next).length === 0) {
    const nextTurn: BackgammonPlayer = state.turn === 'w' ? 'b' : 'w';
    return {
      ...next,
      turn: nextTurn,
      dice: [],
      phase: 'roll',
      statusText: `Sem jogadas possíveis (${d1}, ${d2}). Passou a vez.`,
    };
  }

  return next;
}

export function applyBackgammonMove(
  state: BackgammonState,
  move: BackgammonMove,
): { state: BackgammonState; hitOpponent: boolean } {
  const player = state.turn;
  const enemy: BackgammonPlayer = player === 'w' ? 'b' : 'w';
  const sign = player === 'w' ? 1 : -1;

  const nextPoints = [...state.points];
  const nextBar = { ...state.bar };
  const nextOff = { ...state.off };

  if (move.from === 'bar') {
    nextBar[player] -= 1;
  } else {
    nextPoints[move.from] -= sign;
  }

  let hitOpponent = false;
  if (move.to === 'off') {
    nextOff[player] += 1;
  } else {
    const destVal = nextPoints[move.to];
    if ((player === 'w' && destVal === -1) || (player === 'b' && destVal === 1)) {
      // Captura blot adversário
      nextPoints[move.to] = sign;
      nextBar[enemy] += 1;
      hitOpponent = true;
    } else {
      nextPoints[move.to] += sign;
    }
  }

  const nextDice = [...state.dice];
  const dieIdx = nextDice.indexOf(move.die);
  if (dieIdx !== -1) nextDice.splice(dieIdx, 1);

  if (nextOff[player] >= 15) {
    return {
      state: {
        ...state,
        points: nextPoints,
        bar: nextBar,
        off: nextOff,
        dice: [],
        phase: 'finished',
        winner: player,
        statusText: 'Fim do Gamão!',
      },
      hitOpponent,
    };
  }

  const draft: BackgammonState = {
    ...state,
    points: nextPoints,
    bar: nextBar,
    off: nextOff,
    dice: nextDice,
    phase: 'move',
    statusText: hitOpponent ? 'Pedra adversária capturada!' : state.statusText,
  };

  if (nextDice.length === 0 || getAllLegalBackgammonMoves(draft).length === 0) {
    return {
      state: {
        ...draft,
        turn: enemy,
        dice: [],
        phase: 'roll',
        statusText:
          nextDice.length > 0
            ? 'Sem mais jogadas possíveis. Passou a vez.'
            : `Vez de ${enemy === 'w' ? 'Brancas' : 'Pretas'}.`,
      },
      hitOpponent,
    };
  }

  return { state: draft, hitOpponent };
}

export interface BackgammonCompoundMove {
  from: number | 'bar';
  to: number | 'off';
  steps: BackgammonMove[];
  totalPips: number;
  hitsCount: number;
}

/**
 * Calcula todos os destinos alcançáveis pela MESMA peça a partir de `source`:
 * lance único (1 dado), soma de 2 dados (qualquer ordem válida no tabuleiro)
 * e cadeias de 2, 3 ou 4 dados iguais nas duplas, sempre validando casas bloqueadas.
 */
export function getCompoundBackgammonMovesFrom(
  state: BackgammonState,
  source: number | 'bar',
): BackgammonCompoundMove[] {
  if (state.phase !== 'move' || state.dice.length === 0) return [];
  const player = state.turn;
  const bestByDest = new Map<string, BackgammonCompoundMove>();

  const recordCandidate = (
    dest: number | 'off',
    steps: BackgammonMove[],
    hitsCount: number,
  ) => {
    const key = String(dest);
    const totalPips = steps.reduce((acc, s) => acc + s.die, 0);
    const cand: BackgammonCompoundMove = {
      from: source,
      to: dest,
      steps,
      totalPips,
      hitsCount,
    };

    const existing = bestByDest.get(key);
    if (!existing) {
      bestByDest.set(key, cand);
      return;
    }

    // Para Bear-Off, prioriza a sequência que consome menos dados (mais econômica)
    if (dest === 'off') {
      if (
        cand.steps.length < existing.steps.length ||
        (cand.steps.length === existing.steps.length && cand.hitsCount > existing.hitsCount)
      ) {
        bestByDest.set(key, cand);
      }
      return;
    }

    // No tabuleiro, prefere o menor número de passos ou rota que capture mais blots intermediários
    if (
      cand.steps.length < existing.steps.length ||
      (cand.steps.length === existing.steps.length && cand.hitsCount > existing.hitsCount)
    ) {
      bestByDest.set(key, cand);
    }
  };

  const dfs = (
    curState: BackgammonState,
    curLoc: number | 'bar',
    steps: BackgammonMove[],
    hitsCount: number,
  ) => {
    const seenDice = new Set<number>();
    for (const die of curState.dice) {
      if (seenDice.has(die)) continue;
      seenDice.add(die);

      const move: BackgammonMove = {
        from: curLoc,
        to:
          curLoc === 'bar'
            ? player === 'w'
              ? 24 - die
              : die - 1
            : (() => {
                const target = player === 'w' ? curLoc - die : curLoc + die;
                return target >= 0 && target <= 23 ? target : 'off';
              })(),
        die,
      };

      // Valida se este passo específico é legal no estado atual
      const legalForDie = getLegalMovesForSingleDie(curState, die);
      const isLegal = legalForDie.some((m) => m.from === move.from && m.to === move.to);
      if (!isLegal) continue;

      const { state: nextState, hitOpponent } = applyBackgammonMove(curState, move);
      const nextSteps = [...steps, move];
      const nextHits = hitsCount + (hitOpponent ? 1 : 0);

      recordCandidate(move.to, nextSteps, nextHits);

      // Só continua empurrando a mesma pedra se ela ainda está no tabuleiro e se o estado não passou a vez / terminou
      if (
        move.to !== 'off' &&
        nextState.phase === 'move' &&
        nextState.turn === player &&
        nextState.bar[player] === 0 &&
        nextState.dice.length > 0
      ) {
        dfs(nextState, move.to, nextSteps, nextHits);
      }
    }
  };

  dfs(state, source, [], 0);
  return Array.from(bestByDest.values());
}

export function getPipCount(state: BackgammonState, player: BackgammonPlayer): number {
  let pips = state.bar[player] * 25;
  for (let i = 0; i < 24; i += 1) {
    const val = state.points[i];
    if (player === 'w' && val > 0) pips += val * (i + 1);
    if (player === 'b' && val < 0) pips += Math.abs(val) * (24 - i);
  }
  return pips;
}
