export const GOMOKU_SIZE = 15;
const CELL_COUNT = GOMOKU_SIZE * GOMOKU_SIZE;

export type GomokuPlayer = 1 | 2; // 1 = Preto, 2 = Branco
export type GomokuCell = 0 | GomokuPlayer;
export type GomokuDifficulty = 'easy' | 'normal' | 'hard' | 'extraHard';

export interface GomokuState {
  board: GomokuCell[];
  turn: GomokuPlayer;
  status: 'playing' | 'won' | 'draw';
  winner: GomokuPlayer | null;
  winningCells: number[];
  lastMove: { row: number; col: number; index: number; player: GomokuPlayer } | null;
  moveCount: number;
}

const AXES = [
  [0, 1],
  [1, 0],
  [1, 1],
  [1, -1],
] as const;

export function gomokuIndex(row: number, col: number): number {
  return row * GOMOKU_SIZE + col;
}

export function createInitialGomokuState(): GomokuState {
  return {
    board: new Array<GomokuCell>(CELL_COUNT).fill(0),
    turn: 1,
    status: 'playing',
    winner: null,
    winningCells: [],
    lastMove: null,
    moveCount: 0,
  };
}

function inBounds(row: number, col: number): boolean {
  return row >= 0 && row < GOMOKU_SIZE && col >= 0 && col < GOMOKU_SIZE;
}

export function findGomokuWinFromIndex(board: readonly GomokuCell[], index: number): number[] {
  const player = board[index];
  if (player === 0) return [];
  const row = Math.floor(index / GOMOKU_SIZE);
  const col = index % GOMOKU_SIZE;

  for (let a = 0; a < AXES.length; a += 1) {
    const [dr, dc] = AXES[a];
    const line: number[] = [index];

    for (let step = 1; step < 5; step += 1) {
      const r = row + dr * step;
      const c = col + dc * step;
      if (!inBounds(r, c)) break;
      const idx = gomokuIndex(r, c);
      if (board[idx] === player) line.push(idx);
      else break;
    }

    for (let step = 1; step < 5; step += 1) {
      const r = row - dr * step;
      const c = col - dc * step;
      if (!inBounds(r, c)) break;
      const idx = gomokuIndex(r, c);
      if (board[idx] === player) line.unshift(idx);
      else break;
    }

    if (line.length >= 5) return line;
  }

  return [];
}

export function placeGomokuStone(state: GomokuState, index: number): GomokuState {
  if (state.status !== 'playing') return state;
  if (index < 0 || index >= CELL_COUNT) return state;
  if (state.board[index] !== 0) return state;

  const nextBoard = [...state.board];
  nextBoard[index] = state.turn;
  const row = Math.floor(index / GOMOKU_SIZE);
  const col = index % GOMOKU_SIZE;
  const nextMoveCount = state.moveCount + 1;
  const winLine = findGomokuWinFromIndex(nextBoard, index);

  if (winLine.length >= 5) {
    return {
      board: nextBoard,
      turn: state.turn,
      status: 'won',
      winner: state.turn,
      winningCells: winLine,
      lastMove: { row, col, index, player: state.turn },
      moveCount: nextMoveCount,
    };
  }

  if (nextMoveCount >= CELL_COUNT) {
    return {
      board: nextBoard,
      turn: state.turn,
      status: 'draw',
      winner: null,
      winningCells: [],
      lastMove: { row, col, index, player: state.turn },
      moveCount: nextMoveCount,
    };
  }

  return {
    board: nextBoard,
    turn: state.turn === 1 ? 2 : 1,
    status: 'playing',
    winner: null,
    winningCells: [],
    lastMove: { row, col, index, player: state.turn },
    moveCount: nextMoveCount,
  };
}

/** Limita a busca às casas próximas das pedras existentes para manter resposta < 80ms. */
export function getGomokuCandidateMoves(board: readonly GomokuCell[], radius = 2): number[] {
  const seen = new Uint8Array(CELL_COUNT);
  let hasStone = false;

  for (let row = 0; row < GOMOKU_SIZE; row += 1) {
    for (let col = 0; col < GOMOKU_SIZE; col += 1) {
      if (board[gomokuIndex(row, col)] === 0) continue;
      hasStone = true;
      const rMin = Math.max(0, row - radius);
      const rMax = Math.min(GOMOKU_SIZE - 1, row + radius);
      const cMin = Math.max(0, col - radius);
      const cMax = Math.min(GOMOKU_SIZE - 1, col + radius);
      for (let r = rMin; r <= rMax; r += 1) {
        for (let c = cMin; c <= cMax; c += 1) {
          const idx = gomokuIndex(r, c);
          if (board[idx] === 0) seen[idx] = 1;
        }
      }
    }
  }

  if (!hasStone) {
    return [gomokuIndex(Math.floor(GOMOKU_SIZE / 2), Math.floor(GOMOKU_SIZE / 2))];
  }

  const moves: number[] = [];
  for (let i = 0; i < CELL_COUNT; i += 1) {
    if (seen[i] === 1) moves.push(i);
  }
  return moves;
}

function scorePattern(count: number, openEnds: number): number {
  if (count >= 5) return 1_000_000;
  if (count === 4) {
    if (openEnds === 2) return 120_000;
    if (openEnds === 1) return 15_000;
    return 0;
  }
  if (count === 3) {
    if (openEnds === 2) return 9_500;
    if (openEnds === 1) return 900;
    return 0;
  }
  if (count === 2) {
    if (openEnds === 2) return 260;
    if (openEnds === 1) return 45;
    return 0;
  }
  if (count === 1 && openEnds === 2) return 12;
  return 0;
}

function evaluatePointForPlayer(
  board: readonly GomokuCell[],
  row: number,
  col: number,
  player: GomokuPlayer,
): { total: number; openFours: number; closedFours: number; openThrees: number } {
  let total = 0;
  let openFours = 0;
  let closedFours = 0;
  let openThrees = 0;

  for (let a = 0; a < AXES.length; a += 1) {
    const [dr, dc] = AXES[a];
    let count = 1;
    let openEnds = 0;

    let r = row + dr;
    let c = col + dc;
    while (inBounds(r, c) && board[gomokuIndex(r, c)] === player) {
      count += 1;
      r += dr;
      c += dc;
    }
    if (inBounds(r, c) && board[gomokuIndex(r, c)] === 0) {
      openEnds += 1;
    }

    r = row - dr;
    c = col - dc;
    while (inBounds(r, c) && board[gomokuIndex(r, c)] === player) {
      count += 1;
      r -= dr;
      c -= dc;
    }
    if (inBounds(r, c) && board[gomokuIndex(r, c)] === 0) {
      openEnds += 1;
    }

    total += scorePattern(count, openEnds);
    if (count === 4 && openEnds === 2) openFours += 1;
    if (count === 4 && openEnds === 1) closedFours += 1;
    if (count === 3 && openEnds === 2) openThrees += 1;
  }

  // Detecta bifurcações perigosas (ex.: dois três abertos ou quatro fechado + três aberto).
  if (openFours >= 1 || closedFours >= 2 || (closedFours >= 1 && openThrees >= 1)) {
    total += 80_000;
  } else if (openThrees >= 2) {
    total += 35_000;
  }

  return { total, openFours, closedFours, openThrees };
}

function centerBonus(row: number, col: number): number {
  const center = Math.floor(GOMOKU_SIZE / 2);
  const dist = Math.abs(row - center) + Math.abs(col - center);
  return Math.max(0, 14 - dist);
}

/** IA heurística veloz (< 80ms) focada em ameaças abertas/fechadas e bloqueios imediatos. */
export function chooseGomokuAiMove(
  state: GomokuState,
  difficulty: GomokuDifficulty,
  rng: () => number = Math.random,
): number {
  if (state.status !== 'playing') return -1;
  const candidates = getGomokuCandidateMoves(state.board, 2);
  if (candidates.length === 0) return -1;
  if (candidates.length === 1) return candidates[0];

  const aiPlayer = state.turn;
  const opp: GomokuPlayer = aiPlayer === 1 ? 2 : 1;
  const board = [...state.board];

  // 1) Vitória imediata.
  for (let i = 0; i < candidates.length; i += 1) {
    const idx = candidates[i];
    board[idx] = aiPlayer;
    const wins = findGomokuWinFromIndex(board, idx).length >= 5;
    board[idx] = 0;
    if (wins) return idx;
  }

  // 2) Bloqueio imediato de 5 do adversário (no fácil pode errar raramente).
  if (difficulty !== 'easy' || rng() < 0.72) {
    for (let i = 0; i < candidates.length; i += 1) {
      const idx = candidates[i];
      board[idx] = opp;
      const oppWins = findGomokuWinFromIndex(board, idx).length >= 5;
      board[idx] = 0;
      if (oppWins) return idx;
    }
  }

  const defWeight =
    difficulty === 'easy' ? 0.65 : difficulty === 'normal' ? 0.95 : difficulty === 'hard' ? 1.12 : 1.18;

  const scored: { index: number; score: number }[] = [];
  for (let i = 0; i < candidates.length; i += 1) {
    const idx = candidates[i];
    const row = Math.floor(idx / GOMOKU_SIZE);
    const col = idx % GOMOKU_SIZE;

    board[idx] = aiPlayer;
    const atk = evaluatePointForPlayer(board, row, col, aiPlayer);
    board[idx] = opp;
    const def = evaluatePointForPlayer(board, row, col, opp);
    board[idx] = 0;

    let score = atk.total + def.total * defWeight + centerBonus(row, col);
    if (difficulty === 'easy') {
      score += (rng() - 0.5) * 900;
    } else if (difficulty === 'normal') {
      score += (rng() - 0.5) * 80;
    }
    scored.push({ index: idx, score });
  }

  scored.sort((a, b) => b.score - a.score);

  if (difficulty !== 'extraHard' || scored[0].score >= 80_000) {
    return scored[0].index;
  }

  // Um passo extra de contra-ataque nos melhores candidatos para evitar cair em garfos.
  const topK = scored.slice(0, Math.min(6, scored.length));
  let bestIdx = topK[0].index;
  let bestFinal = -Infinity;

  for (let i = 0; i < topK.length; i += 1) {
    const { index, score } = topK[i];
    board[index] = aiPlayer;
    const replies = getGomokuCandidateMoves(board, 1);
    let maxReply = 0;
    for (let r = 0; r < replies.length; r += 1) {
      const rIdx = replies[r];
      const rr = Math.floor(rIdx / GOMOKU_SIZE);
      const rc = rIdx % GOMOKU_SIZE;
      board[rIdx] = opp;
      const oppThreat = evaluatePointForPlayer(board, rr, rc, opp).total;
      board[rIdx] = 0;
      if (oppThreat > maxReply) maxReply = oppThreat;
    }
    board[index] = 0;
    const adjusted = score - maxReply * 0.45;
    if (adjusted > bestFinal) {
      bestFinal = adjusted;
      bestIdx = index;
    }
  }

  return bestIdx;
}
