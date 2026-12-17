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

export const BASE_YARD_COORDS: Record<LudoColor, [number, number][]> = {
  red: [[1.8, 10.8], [3.5, 10.8], [1.8, 12.5], [3.5, 12.5]],
  green: [[1.8, 1.8], [3.5, 1.8], [1.8, 3.5], [3.5, 3.5]],
  yellow: [[10.8, 1.8], [12.5, 1.8], [10.8, 3.5], [12.5, 3.5]],
  blue: [[10.8, 10.8], [12.5, 10.8], [10.8, 12.5], [12.5, 12.5]],
};

export interface LudoState {
  activePlayers: LudoColor[];
  bots: Record<LudoColor, boolean>;
  tokens: Record<LudoColor, number[]>; // -1 = base, 0..50 = pista (steps), 51..55 = reta final, 56 = centro final!
  turnIdx: number;
  dice: number | null;
  consecutiveSixes: number;
  phase: 'roll' | 'move' | 'finished';
  winner: LudoColor | null;
  statusText: string;
}

export function createCustomLudoState(
  humans: number = 1,
  bots: number = 3,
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

  return {
    activePlayers,
    bots: botsMap,
    tokens: {
      red: [-1, -1, -1, -1],
      green: [-1, -1, -1, -1],
      yellow: [-1, -1, -1, -1],
      blue: [-1, -1, -1, -1],
    },
    turnIdx: 0,
    dice: null,
    consecutiveSixes: 0,
    phase: 'roll',
    winner: null,
    statusText: 'Role o dado!',
  };
}

export function createInitialLudoState(
  mode: '1p' | '2p',
  playerCount: 2 | 3 | 4 = 4,
): LudoState {
  if (mode === '1p') {
    return createCustomLudoState(1, 3);
  }
  return createCustomLudoState(playerCount, 0);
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
      if (dice === 6) valid.push(i);
    } else if (s + dice <= 56) {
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
): { state: LudoState; captured: boolean; finishedHome: boolean } {
  if (state.phase !== 'move' || state.dice === null) {
    return { state, captured: false, finishedHome: false };
  }
  const color = state.activePlayers[state.turnIdx];
  const movable = getMovableTokenIndices(state, color, state.dice);
  if (!movable.includes(tokenIdx)) {
    return { state, captured: false, finishedHome: false };
  }

  const nextTokens: Record<LudoColor, number[]> = {
    red: [...state.tokens.red],
    green: [...state.tokens.green],
    yellow: [...state.tokens.yellow],
    blue: [...state.tokens.blue],
  };

  const currSteps = nextTokens[color][tokenIdx];
  const nextSteps = currSteps === -1 ? 0 : currSteps + state.dice;
  nextTokens[color][tokenIdx] = nextSteps;

  let captured = false;
  const landedAbs = getAbsoluteTrackIndex(color, nextSteps);
  if (landedAbs !== null && !SAFE_TRACK_INDICES.has(landedAbs)) {
    for (const oppColor of state.activePlayers) {
      if (oppColor === color) continue;
      for (let j = 0; j < 4; j += 1) {
        const oppAbs = getAbsoluteTrackIndex(oppColor, nextTokens[oppColor][j]);
        if (oppAbs === landedAbs) {
          nextTokens[oppColor][j] = -1;
          captured = true;
        }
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
    };
  }

  // Jogada extra ao tirar 6, capturar ou chegar ao centro
  const bonusTurn = state.dice === 6 || captured || finishedHome;
  const nextTurn = bonusTurn ? state.turnIdx : (state.turnIdx + 1) % state.activePlayers.length;

  return {
    state: {
      ...state,
      tokens: nextTokens,
      turnIdx: nextTurn,
      dice: null,
      consecutiveSixes: bonusTurn ? state.consecutiveSixes : 0,
      phase: 'roll',
      statusText: captured
        ? 'Capturou! Jogue novamente!'
        : finishedHome
          ? 'Chegou ao centro! Jogue novamente!'
          : state.dice === 6
            ? 'Tirou 6! Jogue novamente!'
            : 'Vez do próximo jogador.',
    },
    captured,
    finishedHome,
  };
}
