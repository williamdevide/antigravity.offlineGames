export type LudoColor = 'red' | 'green' | 'yellow' | 'blue';
export type LudoPieceStyle = 'human' | 'car' | 'plane' | 'bike';

export const LUDO_COLORS: LudoColor[] = ['red', 'green', 'yellow', 'blue'];

// 52 casas principais no sentido horário em grade 15x15 (col, row)
// Rotacionado para Vermelho (Você) ficar SEMPRE no canto inferior esquerdo!
export const MAIN_TRACK_COORDS: [number, number][] = [
  // Saída Vermelho (inferior esquerdo -> sobe col 6, dobra à esquerda na row 8)
  [6, 13], [6, 12], [6, 11], [6, 10], [6, 9],
  [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8],
  [0, 7], [0, 6],
  // Zona Verde (superior esquerdo -> direita row 6, sobe col 6)
  [1, 6], [2, 6], [3, 6], [4, 6], [5, 6],
  [6, 5], [6, 4], [6, 3], [6, 2], [6, 1], [6, 0],
  [7, 0], [8, 0],
  // Zona Amarela (superior direito -> desce col 8, direita row 6)
  [8, 1], [8, 2], [8, 3], [8, 4], [8, 5],
  [9, 6], [10, 6], [11, 6], [12, 6], [13, 6], [14, 6],
  [14, 7], [14, 8],
  // Zona Azul (inferior direito -> esquerda row 8, desce col 8 até row 14)
  [13, 8], [12, 8], [11, 8], [10, 8], [9, 8],
  [8, 9], [8, 10], [8, 11], [8, 12], [8, 13], [8, 14],
  [7, 14], [6, 14],
];

export const START_TRACK_INDEX: Record<LudoColor, number> = {
  red: 0,
  green: 13,
  yellow: 26,
  blue: 39,
};

// Casas seguras (4 saídas + 4 estrelas clássicas)
export const SAFE_TRACK_INDICES = new Set<number>([0, 8, 13, 21, 26, 34, 39, 47]);

export const HOME_STRETCH_COORDS: Record<LudoColor, [number, number][]> = {
  red: [[7, 13], [7, 12], [7, 11], [7, 10], [7, 9], [7, 8]],
  green: [[1, 7], [2, 7], [3, 7], [4, 7], [5, 7], [6, 7]],
  yellow: [[7, 1], [7, 2], [7, 3], [7, 4], [7, 5], [7, 6]],
  blue: [[13, 7], [12, 7], [11, 7], [10, 7], [9, 7], [8, 7]],
};

// Posições simétricas dos 4 círculos dentro de cada caixa branca 4.6x4.6
// (renderizado somando +0.5 para o centro do SVG => centros 1.85/4.15 e 10.85/13.15)
export const BASE_YARD_COORDS: Record<LudoColor, [number, number][]> = {
  red: [[1.35, 10.35], [3.65, 10.35], [1.35, 12.65], [3.65, 12.65]],
  green: [[1.35, 1.35], [3.65, 1.35], [1.35, 3.65], [3.65, 3.65]],
  yellow: [[10.35, 1.35], [12.65, 1.35], [10.35, 3.65], [12.65, 3.65]],
  blue: [[10.35, 10.35], [12.65, 10.35], [10.35, 12.65], [12.65, 12.65]],
};

export interface LudoState {
  activePlayers: LudoColor[];
  bots: Record<LudoColor, boolean>;
  tokens: Record<LudoColor, number[]>; // -1 = castelo, 0..50 = pista, 51..55 = reta final, 56 = centro final
  turnIdx: number;
  dice: number | null;
  consecutiveSixes: number;
  phase: 'roll' | 'move' | 'finished';
  winner: LudoColor | null;
  statusText: string;
  quickMode?: boolean;
}

export interface LudoMoveResult {
  state: LudoState;
  captured: boolean;
  finishedHome: boolean;
  bounced: boolean;
  blockedByShield: boolean;
  pathSteps: number[];
}

export function createCustomLudoState(
  humans: number = 1,
  bots: number = 3,
  quickMode: boolean = false,
): LudoState {
  const h = Math.max(1, Math.min(4, Math.round(humans)));
  const maxB = Math.min(3, 4 - h);
  const minB = h === 1 ? 1 : 0;
  const b = Math.max(minB, Math.min(maxB, Math.round(bots)));
  const total = h + b;

  const activePlayers: LudoColor[] =
    total === 2
      ? ['red', 'yellow']
      : total === 3
        ? ['red', 'green', 'yellow']
        : ['red', 'green', 'yellow', 'blue'];

  const botsMap: Record<LudoColor, boolean> = {
    red: false,
    green: false,
    yellow: false,
    blue: false,
  };

  activePlayers.forEach((color, idx) => {
    botsMap[color] = idx >= h;
  });

  const makeInitialTokens = (color: LudoColor) =>
    quickMode && activePlayers.includes(color) ? [0, -1, -1, -1] : [-1, -1, -1, -1];

  return {
    activePlayers,
    bots: botsMap,
    tokens: {
      red: makeInitialTokens('red'),
      green: makeInitialTokens('green'),
      yellow: makeInitialTokens('yellow'),
      blue: makeInitialTokens('blue'),
    },
    turnIdx: 0,
    dice: null,
    consecutiveSixes: 0,
    phase: 'roll',
    winner: null,
    statusText: 'Role o dado!',
    quickMode,
  };
}

export function createInitialLudoState(
  mode: '1p' | '2p',
  playerCount: 2 | 3 | 4 = 4,
  quickMode: boolean = false,
): LudoState {
  if (mode === '1p') {
    return createCustomLudoState(1, 3, quickMode);
  }
  return createCustomLudoState(playerCount, 0, quickMode);
}

export function getAbsoluteTrackIndex(color: LudoColor, steps: number): number | null {
  if (steps < 0 || steps > 50) return null;
  return (START_TRACK_INDEX[color] + steps) % 52;
}

export function getTokenBoardCoord(
  color: LudoColor,
  tokenIdx: number,
  steps: number,
): [number, number] {
  if (steps < 0) return BASE_YARD_COORDS[color][tokenIdx];
  if (steps <= 50) {
    const abs = getAbsoluteTrackIndex(color, steps)!;
    return MAIN_TRACK_COORDS[abs];
  }
  const stretchIdx = Math.min(5, steps - 51);
  return HOME_STRETCH_COORDS[color][stretchIdx];
}

/**
 * Calcula destino exato e trilha passo a passo, aplicando bate-e-volta
 * quando o valor do dado ultrapassa o centro final (step 56).
 */
export function computeLudoDestination(
  currSteps: number,
  dice: number,
): { nextSteps: number; bounced: boolean; pathSteps: number[] } {
  if (currSteps === -1) {
    return { nextSteps: 0, bounced: false, pathSteps: [0] };
  }
  const raw = currSteps + dice;
  if (raw <= 56) {
    const pathSteps: number[] = [];
    for (let s = currSteps + 1; s <= raw; s += 1) {
      pathSteps.push(s);
    }
    return { nextSteps: raw, bounced: false, pathSteps };
  }

  // Bate no centro (56) e volta o excedente dentro da reta final (51..55)
  const excess = raw - 56;
  const nextSteps = 56 - excess;
  const pathSteps: number[] = [];
  for (let s = currSteps + 1; s <= 56; s += 1) {
    pathSteps.push(s);
  }
  for (let s = 55; s >= nextSteps; s -= 1) {
    pathSteps.push(s);
  }
  return { nextSteps, bounced: true, pathSteps };
}

/**
 * Conta os índices das peças de cada cor ativa presentes em uma casa absoluta da pista principal.
 */
export function getTrackOccupantsByColor(
  tokens: Record<LudoColor, number[]>,
  activePlayers: LudoColor[],
  absIndex: number,
): Partial<Record<LudoColor, number[]>> {
  const result: Partial<Record<LudoColor, number[]>> = {};
  for (const color of activePlayers) {
    const indices: number[] = [];
    for (let i = 0; i < 4; i += 1) {
      if (getAbsoluteTrackIndex(color, tokens[color][i]) === absIndex) {
        indices.push(i);
      }
    }
    if (indices.length > 0) {
      result[color] = indices;
    }
  }
  return result;
}

export function getMovableTokenIndices(
  state: LudoState,
  color: LudoColor,
  dice: number,
): number[] {
  const list = state.tokens[color];
  const valid: number[] = [];
  for (let i = 0; i < 4; i += 1) {
    const s = list[i];
    if (s === 56) continue;
    if (s === -1) {
      // 1 e 6 retiram uma peça do castelo
      if (dice === 1 || dice === 6) valid.push(i);
    } else {
      // Peça na pista ou na reta final pode sempre mover (bate-e-volta no final)
      valid.push(i);
    }
  }
  return valid;
}

export function rollLudoDiceState(state: LudoState, rolledValue: number): LudoState {
  if (state.phase !== 'roll') return state;
  const color = state.activePlayers[state.turnIdx];
  const nextSixes = rolledValue === 6 ? state.consecutiveSixes + 1 : 0;

  if (nextSixes >= 3) {
    const nextTurn = (state.turnIdx + 1) % state.activePlayers.length;
    return {
      ...state,
      dice: rolledValue,
      consecutiveSixes: 0,
      turnIdx: nextTurn,
      phase: 'roll',
      statusText: 'Três 6 seguidos! Perdeu a vez.',
    };
  }

  const movable = getMovableTokenIndices(state, color, rolledValue);
  if (movable.length === 0) {
    const nextTurn =
      rolledValue === 6 ? state.turnIdx : (state.turnIdx + 1) % state.activePlayers.length;
    return {
      ...state,
      dice: rolledValue,
      consecutiveSixes: rolledValue === 6 ? nextSixes : 0,
      turnIdx: nextTurn,
      phase: 'roll',
      statusText: `Tirou ${rolledValue}, sem jogadas válidas.`,
    };
  }

  return {
    ...state,
    dice: rolledValue,
    consecutiveSixes: nextSixes,
    phase: 'move',
    statusText: `Tirou ${rolledValue}! Escolha um peão.`,
  };
}

export function moveLudoToken(
  state: LudoState,
  tokenIdx: number,
): LudoMoveResult {
  if (state.phase !== 'move' || state.dice === null) {
    return {
      state,
      captured: false,
      finishedHome: false,
      bounced: false,
      blockedByShield: false,
      pathSteps: [],
    };
  }
  const color = state.activePlayers[state.turnIdx];
  const movable = getMovableTokenIndices(state, color, state.dice);
  if (!movable.includes(tokenIdx)) {
    return {
      state,
      captured: false,
      finishedHome: false,
      bounced: false,
      blockedByShield: false,
      pathSteps: [],
    };
  }

  const nextTokens: Record<LudoColor, number[]> = {
    red: [...state.tokens.red],
    green: [...state.tokens.green],
    yellow: [...state.tokens.yellow],
    blue: [...state.tokens.blue],
  };

  const currSteps = nextTokens[color][tokenIdx];
  const { nextSteps, bounced, pathSteps } = computeLudoDestination(currSteps, state.dice);
  nextTokens[color][tokenIdx] = nextSteps;

  let captured = false;
  let blockedByShield = false;
  const landedAbs = getAbsoluteTrackIndex(color, nextSteps);
  if (landedAbs !== null && !SAFE_TRACK_INDICES.has(landedAbs)) {
    for (const oppColor of state.activePlayers) {
      if (oppColor === color) continue;
      const oppIndices: number[] = [];
      for (let j = 0; j < 4; j += 1) {
        const oppAbs = getAbsoluteTrackIndex(oppColor, nextTokens[oppColor][j]);
        if (oppAbs === landedAbs) {
          oppIndices.push(j);
        }
      }
      // Dois ou mais adversários iguais na mesma casa se protegem!
      if (oppIndices.length === 1) {
        nextTokens[oppColor][oppIndices[0]] = -1;
        captured = true;
      } else if (oppIndices.length >= 2) {
        blockedByShield = true;
      }
    }
  }

  const finishedHome = nextSteps === 56;
  const allHome = nextTokens[color].every((s) => s === 56);
  if (allHome) {
    return {
      state: {
        ...state,
        tokens: nextTokens,
        phase: 'finished',
        winner: color,
        statusText: 'Vitória no Ludo!',
      },
      captured,
      finishedHome,
      bounced,
      blockedByShield,
      pathSteps,
    };
  }

  // Jogada extra apenas ao tirar 6, capturar adversário ou chegar exatamente ao centro
  const bonusTurn = state.dice === 6 || captured || finishedHome;
  const nextTurn = bonusTurn ? state.turnIdx : (state.turnIdx + 1) % state.activePlayers.length;

  let statusText = 'Vez do próximo jogador.';
  if (captured) {
    statusText = 'Capturou! Jogue novamente!';
  } else if (finishedHome) {
    statusText = 'Chegou ao centro! Jogue novamente!';
  } else if (bounced) {
    statusText =
      state.dice === 6
        ? 'Bateu e voltou na reta final! Tirou 6, jogue de novo!'
        : 'Passou do centro! Bateu e voltou.';
  } else if (blockedByShield) {
    statusText =
      state.dice === 6
        ? 'Dupla adversária protegida! Tirou 6, jogue de novo!'
        : 'Dupla adversária protegida — ninguém voltou!';
  } else if (currSteps === -1 && state.dice === 1) {
    statusText = 'Saiu do castelo com 1!';
  } else if (state.dice === 6) {
    statusText = 'Tirou 6! Jogue novamente!';
  }

  return {
    state: {
      ...state,
      tokens: nextTokens,
      turnIdx: nextTurn,
      dice: null,
      consecutiveSixes: bonusTurn ? state.consecutiveSixes : 0,
      phase: 'roll',
      statusText,
    },
    captured,
    finishedHome,
    bounced,
    blockedByShield,
    pathSteps,
  };
}
