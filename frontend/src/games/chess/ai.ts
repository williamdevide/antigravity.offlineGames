import type { Difficulty } from '../../types/game';
import {
  applyChessMove,
  getLegalChessMoves,
  isKingInCheck,
  type ChessColor,
  type ChessMove,
  type ChessPieceType,
  type ChessState,
} from './engine';

const PIECE_VALUE: Record<ChessPieceType, number> = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 20000,
};

const PAWN_PST = [
  0,  0,  0,  0,  0,  0,  0,  0,
  50, 50, 50, 50, 50, 50, 50, 50,
  10, 10, 20, 30, 30, 20, 10, 10,
  5,  5, 10, 25, 25, 10,  5,  5,
  0,  0,  0, 20, 20,  0,  0,  0,
  5, -5,-10,  0,  0,-10, -5,  5,
  5, 10, 10,-20,-20, 10, 10,  5,
  0,  0,  0,  0,  0,  0,  0,  0,
];

const KNIGHT_PST = [
  -50,-40,-30,-30,-30,-30,-40,-50,
  -40,-20,  0,  0,  0,  0,-20,-40,
  -30,  0, 10, 15, 15, 10,  0,-30,
  -30,  5, 15, 20, 20, 15,  5,-30,
  -30,  0, 15, 20, 20, 15,  0,-30,
  -30,  5, 10, 15, 15, 10,  5,-30,
  -40,-20,  0,  5,  5,  0,-20,-40,
  -50,-40,-30,-30,-30,-30,-40,-50,
];

const BISHOP_PST = [
  -20,-10,-10,-10,-10,-10,-10,-20,
  -10,  0,  0,  0,  0,  0,  0,-10,
  -10,  0,  5, 10, 10,  5,  0,-10,
  -10,  5,  5, 10, 10,  5,  5,-10,
  -10,  0, 10, 10, 10, 10,  0,-10,
  -10, 10, 10, 10, 10, 10, 10,-10,
  -10,  5,  0,  0,  0,  0,  5,-10,
  -20,-10,-10,-10,-10,-10,-10,-20,
];

const CENTER_PST = [
  0, 0, 5, 5, 5, 5, 0, 0,
  0, 5, 8, 10, 10, 8, 5, 0,
  0, 5, 10, 14, 14, 10, 5, 0,
  0, 5, 10, 16, 16, 10, 5, 0,
  0, 5, 10, 16, 16, 10, 5, 0,
  0, 5, 10, 14, 14, 10, 5, 0,
  0, 5, 8, 10, 10, 8, 5, 0,
  0, 0, 5, 5, 5, 5, 0, 0,
];

function evaluateChessBoard(state: ChessState, perspective: ChessColor): number {
  let score = 0;
  for (let sq = 0; sq < 64; sq += 1) {
    const p = state.board[sq];
    if (!p) continue;
    const pstSq = p.color === 'w' ? sq : (7 - Math.floor(sq / 8)) * 8 + (sq % 8);
    let positional = 0;
    if (p.type === 'p') positional = PAWN_PST[pstSq];
    else if (p.type === 'n') positional = KNIGHT_PST[pstSq];
    else if (p.type === 'b') positional = BISHOP_PST[pstSq];
    else if (p.type === 'q' || p.type === 'r') positional = CENTER_PST[pstSq];

    const total = PIECE_VALUE[p.type] + positional;
    score += p.color === perspective ? total : -total;
  }
  return score;
}

function orderMoves(moves: ChessMove[]): ChessMove[] {
  return [...moves].sort((a, b) => {
    const sa = (a.captured ? PIECE_VALUE[a.captured.type] * 10 : 0) + (a.promotion ? 800 : 0);
    const sb = (b.captured ? PIECE_VALUE[b.captured.type] * 10 : 0) + (b.promotion ? 800 : 0);
    return sb - sa;
  });
}

function alphabeta(
  state: ChessState,
  depth: number,
  alpha: number,
  beta: number,
  maximizing: boolean,
  aiColor: ChessColor,
): number {
  const legal = getLegalChessMoves(state);
  if (legal.length === 0) {
    if (isKingInCheck(state.board, state.turn)) {
      return state.turn === aiColor ? -50000 - depth * 10 : 50000 + depth * 10;
    }
    return 0; // Afogamento
  }

  if (depth === 0) {
    return evaluateChessBoard(state, aiColor);
  }

  const ordered = orderMoves(legal);
  if (maximizing) {
    let best = -Infinity;
    for (const move of ordered) {
      const next = applyChessMove(state, move, false);
      const val = alphabeta(next, depth - 1, alpha, beta, false, aiColor);
      if (val > best) best = val;
      if (val > alpha) alpha = val;
      if (beta <= alpha) break;
    }
    return best;
  } else {
    let best = Infinity;
    for (const move of ordered) {
      const next = applyChessMove(state, move, false);
      const val = alphabeta(next, depth - 1, alpha, beta, true, aiColor);
      if (val < best) best = val;
      if (val < beta) beta = val;
      if (beta <= alpha) break;
    }
    return best;
  }
}

export function chooseChessAiMove(state: ChessState, difficulty: Difficulty): ChessMove | null {
  const legal = orderMoves(getLegalChessMoves(state));
  if (legal.length === 0) return null;

  if (difficulty === 'easy') {
    const scored = legal.map((m) => {
      const next = applyChessMove(state, m, false);
      return { move: m, score: evaluateChessBoard(next, state.turn) + (Math.random() - 0.5) * 90 };
    });
    scored.sort((a, b) => b.score - a.score);
    const pool = scored.slice(0, Math.min(3, scored.length));
    return pool[Math.floor(Math.random() * pool.length)].move;
  }

  const depth = difficulty === 'normal' ? 2 : 3;
  const aiColor = state.turn;
  let bestMove = legal[0];
  let bestScore = -Infinity;

  for (const move of legal) {
    const next = applyChessMove(state, move, false);
    const val = alphabeta(next, depth - 1, -Infinity, Infinity, false, aiColor);
    const jitter = difficulty === 'normal' ? (Math.random() - 0.5) * 14 : 0;
    if (val + jitter > bestScore) {
      bestScore = val + jitter;
      bestMove = move;
    }
  }

  return bestMove;
}
