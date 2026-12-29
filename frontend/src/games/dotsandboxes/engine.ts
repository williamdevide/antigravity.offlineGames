import type { Difficulty } from '../../types/game';

export type DotsPlayer = 1 | 2;
export type DotsEdgeKind = 'h' | 'v';

export interface DotsEdge {
  kind: DotsEdgeKind;
  row: number;
  col: number;
}

export interface DotsAndBoxesState {
  rows: number;
  cols: number;
  /** 0 = aberta, 1 = J1, 2 = J2/Bot */
  hEdges: number[];
  /** 0 = aberta, 1 = J1, 2 = J2/Bot */
  vEdges: number[];
  /** 0 = aberta, 1 = J1, 2 = J2/Bot */
  boxes: number[];
  turn: DotsPlayer;
  scores: { p1: number; p2: number };
  lastEdge: DotsEdge | null;
  lastCompletedBoxes: number[];
  finished: boolean;
  winner: DotsPlayer | 'draw' | null;
  movesCount: number;
}

export interface DotsMoveOutcome {
  state: DotsAndBoxesState;
  edge: DotsEdge;
  completedBoxes: number[];
  extraTurn: boolean;
}

export function getDotsGridSizeForDifficulty(difficulty: Difficulty): {
  rows: number;
  cols: number;
} {
  switch (difficulty) {
    case 'easy':
      return { rows: 3, cols: 3 };
    case 'normal':
      return { rows: 4, cols: 4 };
    case 'hard':
      return { rows: 5, cols: 5 };
    case 'extraHard':
      return { rows: 6, cols: 6 };
  }
}

export function createInitialDotsState(
  rows = 4,
  cols = 4,
  startingPlayer: DotsPlayer = 1,
): DotsAndBoxesState {
  return {
    rows,
    cols,
    hEdges: Array<number>((rows + 1) * cols).fill(0),
    vEdges: Array<number>(rows * (cols + 1)).fill(0),
    boxes: Array<number>(rows * cols).fill(0),
    turn: startingPlayer,
    scores: { p1: 0, p2: 0 },
    lastEdge: null,
    lastCompletedBoxes: [],
    finished: false,
    winner: null,
    movesCount: 0,
  };
}

export function isDotsStateValid(value: unknown): value is DotsAndBoxesState {
  if (!value || typeof value !== 'object') return false;
  const s = value as Partial<DotsAndBoxesState>;
  if (typeof s.rows !== 'number' || typeof s.cols !== 'number') return false;
  if (s.rows < 2 || s.cols < 2 || s.rows > 8 || s.cols > 8) return false;
  return (
    Array.isArray(s.hEdges) &&
    s.hEdges.length === (s.rows + 1) * s.cols &&
    Array.isArray(s.vEdges) &&
    s.vEdges.length === s.rows * (s.cols + 1) &&
    Array.isArray(s.boxes) &&
    s.boxes.length === s.rows * s.cols &&
    (s.turn === 1 || s.turn === 2) &&
    !s.finished
  );
}

export function hEdgeIndex(row: number, col: number, cols: number): number {
  return row * cols + col;
}

export function vEdgeIndex(row: number, col: number, cols: number): number {
  return row * (cols + 1) + col;
}

export function edgeKey(edge: DotsEdge): string {
  return `${edge.kind}:${edge.row}:${edge.col}`;
}

export function isEdgeAvailable(state: DotsAndBoxesState, edge: DotsEdge): boolean {
  if (edge.kind === 'h') {
    if (edge.row < 0 || edge.row > state.rows || edge.col < 0 || edge.col >= state.cols) {
      return false;
    }
    return state.hEdges[hEdgeIndex(edge.row, edge.col, state.cols)] === 0;
  }
  if (edge.row < 0 || edge.row >= state.rows || edge.col < 0 || edge.col > state.cols) {
    return false;
  }
  return state.vEdges[vEdgeIndex(edge.row, edge.col, state.cols)] === 0;
}

export function getAvailableEdges(state: DotsAndBoxesState): DotsEdge[] {
  if (state.finished) return [];
  const edges: DotsEdge[] = [];
  for (let r = 0; r <= state.rows; r += 1) {
    for (let c = 0; c < state.cols; c += 1) {
      if (state.hEdges[hEdgeIndex(r, c, state.cols)] === 0) {
        edges.push({ kind: 'h', row: r, col: c });
      }
    }
  }
  for (let r = 0; r < state.rows; r += 1) {
    for (let c = 0; c <= state.cols; c += 1) {
      if (state.vEdges[vEdgeIndex(r, c, state.cols)] === 0) {
        edges.push({ kind: 'v', row: r, col: c });
      }
    }
  }
  return edges;
}

export function countBoxEdges(
  state: DotsAndBoxesState,
  boxRow: number,
  boxCol: number,
): number {
  const { cols, hEdges, vEdges } = state;
  let count = 0;
  if (hEdges[hEdgeIndex(boxRow, boxCol, cols)] !== 0) count += 1;
  if (hEdges[hEdgeIndex(boxRow + 1, boxCol, cols)] !== 0) count += 1;
  if (vEdges[vEdgeIndex(boxRow, boxCol, cols)] !== 0) count += 1;
  if (vEdges[vEdgeIndex(boxRow, boxCol + 1, cols)] !== 0) count += 1;
  return count;
}

export function getAdjacentBoxes(
  rows: number,
  cols: number,
  edge: DotsEdge,
): { row: number; col: number }[] {
  const list: { row: number; col: number }[] = [];
  if (edge.kind === 'h') {
    if (edge.row > 0) list.push({ row: edge.row - 1, col: edge.col });
    if (edge.row < rows) list.push({ row: edge.row, col: edge.col });
  } else {
    if (edge.col > 0) list.push({ row: edge.row, col: edge.col - 1 });
    if (edge.col < cols) list.push({ row: edge.row, col: edge.col });
  }
  return list;
}

export function getOpenEdgesOfBox(
  state: DotsAndBoxesState,
  boxRow: number,
  boxCol: number,
): DotsEdge[] {
  const out: DotsEdge[] = [];
  const { cols, hEdges, vEdges } = state;
  if (hEdges[hEdgeIndex(boxRow, boxCol, cols)] === 0) {
    out.push({ kind: 'h', row: boxRow, col: boxCol });
  }
  if (hEdges[hEdgeIndex(boxRow + 1, boxCol, cols)] === 0) {
    out.push({ kind: 'h', row: boxRow + 1, col: boxCol });
  }
  if (vEdges[vEdgeIndex(boxRow, boxCol, cols)] === 0) {
    out.push({ kind: 'v', row: boxRow, col: boxCol });
  }
  if (vEdges[vEdgeIndex(boxRow, boxCol + 1, cols)] === 0) {
    out.push({ kind: 'v', row: boxRow, col: boxCol + 1 });
  }
  return out;
}

/** Aplica uma aresta e detecta fechamento de 1 ou 2 caixas com turno extra. */
export function applyDotsEdge(
  state: DotsAndBoxesState,
  edge: DotsEdge,
): DotsMoveOutcome | null {
  if (state.finished || !isEdgeAvailable(state, edge)) return null;

  const hEdges = [...state.hEdges];
  const vEdges = [...state.vEdges];
  const boxes = [...state.boxes];
  const player = state.turn;

  if (edge.kind === 'h') {
    hEdges[hEdgeIndex(edge.row, edge.col, state.cols)] = player;
  } else {
    vEdges[vEdgeIndex(edge.row, edge.col, state.cols)] = player;
  }

  const probe: DotsAndBoxesState = {
    ...state,
    hEdges,
    vEdges,
    boxes,
  };

  const completedBoxes: number[] = [];
  for (const adj of getAdjacentBoxes(state.rows, state.cols, edge)) {
    const idx = adj.row * state.cols + adj.col;
    if (boxes[idx] === 0 && countBoxEdges(probe, adj.row, adj.col) === 4) {
      boxes[idx] = player;
      completedBoxes.push(idx);
    }
  }

  const p1 = state.scores.p1 + (player === 1 ? completedBoxes.length : 0);
  const p2 = state.scores.p2 + (player === 2 ? completedBoxes.length : 0);
  const totalBoxes = state.rows * state.cols;
  const finished = p1 + p2 >= totalBoxes;

  let winner: DotsPlayer | 'draw' | null = null;
  if (finished) {
    if (p1 > p2) winner = 1;
    else if (p2 > p1) winner = 2;
    else winner = 'draw';
  }

  const extraTurn = !finished && completedBoxes.length > 0;
  const nextTurn: DotsPlayer = finished ? player : extraTurn ? player : player === 1 ? 2 : 1;

  return {
    state: {
      ...state,
      hEdges,
      vEdges,
      boxes,
      turn: nextTurn,
      scores: { p1, p2 },
      lastEdge: edge,
      lastCompletedBoxes: completedBoxes,
      finished,
      winner,
      movesCount: state.movesCount + 1,
    },
    edge,
    completedBoxes,
    extraTurn,
  };
}

function findImmediateClosingEdges(state: DotsAndBoxesState): DotsEdge[] {
  const closing: DotsEdge[] = [];
  const seen = new Set<string>();
  for (let r = 0; r < state.rows; r += 1) {
    for (let c = 0; c < state.cols; c += 1) {
      if (state.boxes[r * state.cols + c] !== 0) continue;
      if (countBoxEdges(state, r, c) === 3) {
        for (const e of getOpenEdgesOfBox(state, r, c)) {
          const k = edgeKey(e);
          if (!seen.has(k)) {
            seen.add(k);
            closing.push(e);
          }
        }
      }
    }
  }
  return closing;
}

function doesEdgeGiveBox(state: DotsAndBoxesState, edge: DotsEdge): boolean {
  for (const adj of getAdjacentBoxes(state.rows, state.cols, edge)) {
    if (countBoxEdges(state, adj.row, adj.col) === 2) return true;
  }
  return false;
}

/** Mede quantas caixas em cadeia o oponente poderá fechar após ceder esta aresta. */
export function measureChainGift(state: DotsAndBoxesState, edge: DotsEdge): number {
  const after = applyDotsEdge(state, edge);
  if (!after) return 0;

  let sim = after.state;
  let captured = 0;
  while (!sim.finished) {
    const closing = findImmediateClosingEdges(sim);
    if (closing.length === 0) break;
    const step = applyDotsEdge(sim, closing[0]);
    if (!step) break;
    captured += step.completedBoxes.length;
    sim = step.state;
  }
  return captured;
}

/** IA tática: fecha caixas, evita entregar a 3ª aresta e cede a menor cadeia em hard/extraHard. */
export function chooseDotsAiMove(
  state: DotsAndBoxesState,
  difficulty: Difficulty,
  rng: () => number = Math.random,
): DotsEdge | null {
  const available = getAvailableEdges(state);
  if (available.length === 0) return null;
  if (available.length === 1) return available[0];

  const closing = findImmediateClosingEdges(state);
  const safeEdges = available.filter((e) => !doesEdgeGiveBox(state, e));

  if (difficulty === 'easy') {
    if (closing.length > 0 && rng() < 0.6) {
      return closing[Math.floor(rng() * closing.length)];
    }
    if (safeEdges.length > 0 && rng() < 0.5) {
      return safeEdges[Math.floor(rng() * safeEdges.length)];
    }
    return available[Math.floor(rng() * available.length)];
  }

  // Fecha sempre caixas disponíveis, priorizando jogadas duplas (2 caixas de uma vez)
  if (closing.length > 0) {
    if (difficulty === 'extraHard' && safeEdges.length === 0) {
      // Verifica se há jogada de sacrifício duplo (double-cross) em cadeia terminal
      let bestDoubleClose: DotsEdge | null = null;
      let bestCount = -1;
      for (const e of closing) {
        const res = applyDotsEdge(state, e);
        if (res && res.completedBoxes.length > bestCount) {
          bestCount = res.completedBoxes.length;
          bestDoubleClose = e;
        }
      }
      if (bestDoubleClose && bestCount >= 2) return bestDoubleClose;
    }

    let bestClose = closing[0];
    let bestCompleted = -1;
    for (const e of closing) {
      const res = applyDotsEdge(state, e);
      if (res && res.completedBoxes.length > bestCompleted) {
        bestCompleted = res.completedBoxes.length;
        bestClose = e;
      }
    }
    return bestClose;
  }

  // Prefere arestas seguras que não deixam caixa com 3 lados
  if (safeEdges.length > 0) {
    if (difficulty === 'normal') {
      return safeEdges[Math.floor(rng() * safeEdges.length)];
    }
    // Em hard/extraHard, prefere arestas que mantêm o menor risco em caixas vizinhas
    const scored = safeEdges.map((edge) => {
      const adj = getAdjacentBoxes(state.rows, state.cols, edge);
      const maxAdjCount = adj.reduce(
        (m, b) => Math.max(m, countBoxEdges(state, b.row, b.col)),
        0,
      );
      return { edge, risk: maxAdjCount };
    });
    const minRisk = Math.min(...scored.map((s) => s.risk));
    const best = scored.filter((s) => s.risk === minRisk);
    return best[Math.floor(rng() * best.length)].edge;
  }

  // Sem arestas seguras: cede a menor cadeia possível (hard / extraHard)
  if (difficulty === 'normal') {
    return available[Math.floor(rng() * available.length)];
  }

  let minGift = Infinity;
  let bestGiveaways: DotsEdge[] = [];
  for (const edge of available) {
    const gift = measureChainGift(state, edge);
    if (gift < minGift) {
      minGift = gift;
      bestGiveaways = [edge];
    } else if (gift === minGift) {
      bestGiveaways.push(edge);
    }
  }
  return bestGiveaways[Math.floor(rng() * bestGiveaways.length)] ?? available[0];
}
