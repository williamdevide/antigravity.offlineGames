export type ChessColor = 'w' | 'b';
export type ChessPieceType = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';
export type ChessPromotionType = 'q' | 'r' | 'b' | 'n';

export interface ChessPiece {
  color: ChessColor;
  type: ChessPieceType;
}

export interface CastlingRights {
  wK: boolean;
  wQ: boolean;
  bK: boolean;
  bQ: boolean;
}

export interface ChessMove {
  from: number; // 0..63 (row*8 + col, row 0 = rank 8 black side, row 7 = rank 1 white side)
  to: number;
  promotion?: ChessPromotionType;
  isEnPassant?: boolean;
  isCastle?: 'K' | 'Q';
  captured?: ChessPiece | null;
}

export interface ChessState {
  board: (ChessPiece | null)[];
  turn: ChessColor;
  castling: CastlingRights;
  enPassantTarget: number | null;
  halfMoveClock: number;
  fullMoveNumber: number;
  positionCounts: Record<string, number>;
  capturedByWhite: ChessPiece[];
  capturedByBlack: ChessPiece[];
  lastMove: { from: number; to: number } | null;
}

export type ChessGameStatus =
  | { state: 'playing'; inCheck: boolean }
  | { state: 'checkmate'; winner: ChessColor }
  | { state: 'stalemate' }
  | { state: 'draw'; reason: 'insufficient' | 'fifty' | 'repetition' };

const BACK_RANK: ChessPieceType[] = ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r'];

export function rowColOf(sq: number): { row: number; col: number } {
  return { row: Math.floor(sq / 8), col: sq % 8 };
}

export function sqOf(row: number, col: number): number {
  return row * 8 + col;
}

export function oppositeColor(color: ChessColor): ChessColor {
  return color === 'w' ? 'b' : 'w';
}

export function positionSignature(state: Pick<ChessState, 'board' | 'turn' | 'castling' | 'enPassantTarget'>): string {
  const b = state.board
    .map((p) => (p ? (p.color === 'w' ? p.type.toUpperCase() : p.type) : '.'))
    .join('');
  const c =
    (state.castling.wK ? 'K' : '') +
    (state.castling.wQ ? 'Q' : '') +
    (state.castling.bK ? 'k' : '') +
    (state.castling.bQ ? 'q' : '');
  return `${b}_${state.turn}_${c || '-'}_${state.enPassantTarget ?? '-'}`;
}

export function createInitialChessState(): ChessState {
  const board: (ChessPiece | null)[] = Array(64).fill(null);
  for (let col = 0; col < 8; col += 1) {
    board[sqOf(0, col)] = { color: 'b', type: BACK_RANK[col] };
    board[sqOf(1, col)] = { color: 'b', type: 'p' };
    board[sqOf(6, col)] = { color: 'w', type: 'p' };
    board[sqOf(7, col)] = { color: 'w', type: BACK_RANK[col] };
  }

  const base: ChessState = {
    board,
    turn: 'w',
    castling: { wK: true, wQ: true, bK: true, bQ: true },
    enPassantTarget: null,
    halfMoveClock: 0,
    fullMoveNumber: 1,
    positionCounts: {},
    capturedByWhite: [],
    capturedByBlack: [],
    lastMove: null,
  };
  const sig = positionSignature(base);
  base.positionCounts[sig] = 1;
  return base;
}

export function findKingSquare(board: readonly (ChessPiece | null)[], color: ChessColor): number {
  for (let i = 0; i < 64; i += 1) {
    const p = board[i];
    if (p && p.color === color && p.type === 'k') return i;
  }
  return -1;
}

export function isSquareAttacked(
  board: readonly (ChessPiece | null)[],
  sq: number,
  byColor: ChessColor,
): boolean {
  const { row, col } = rowColOf(sq);

  // Peões atacando `sq`
  const pawnFromRow = byColor === 'w' ? row + 1 : row - 1;
  if (pawnFromRow >= 0 && pawnFromRow < 8) {
    for (const dc of [-1, 1]) {
      const nc = col + dc;
      if (nc >= 0 && nc < 8) {
        const p = board[sqOf(pawnFromRow, nc)];
        if (p && p.color === byColor && p.type === 'p') return true;
      }
    }
  }

  // Cavalos
  const knightOffsets = [
    [-2, -1], [-2, 1], [-1, -2], [-1, 2],
    [1, -2], [1, 2], [2, -1], [2, 1],
  ];
  for (const [dr, dc] of knightOffsets) {
    const nr = row + dr;
    const nc = col + dc;
    if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
      const p = board[sqOf(nr, nc)];
      if (p && p.color === byColor && p.type === 'n') return true;
    }
  }

  // Rei adjacente
  for (let dr = -1; dr <= 1; dr += 1) {
    for (let dc = -1; dc <= 1; dc += 1) {
      if (dr === 0 && dc === 0) continue;
      const nr = row + dr;
      const nc = col + dc;
      if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
        const p = board[sqOf(nr, nc)];
        if (p && p.color === byColor && p.type === 'k') return true;
      }
    }
  }

  // Torres / Damas (ortogonal)
  const orthoDirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
  for (const [dr, dc] of orthoDirs) {
    let nr = row + dr;
    let nc = col + dc;
    while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
      const p = board[sqOf(nr, nc)];
      if (p) {
        if (p.color === byColor && (p.type === 'r' || p.type === 'q')) return true;
        break;
      }
      nr += dr;
      nc += dc;
    }
  }

  // Bispos / Damas (diagonal)
  const diagDirs = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
  for (const [dr, dc] of diagDirs) {
    let nr = row + dr;
    let nc = col + dc;
    while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
      const p = board[sqOf(nr, nc)];
      if (p) {
        if (p.color === byColor && (p.type === 'b' || p.type === 'q')) return true;
        break;
      }
      nr += dr;
      nc += dc;
    }
  }

  return false;
}

export function isKingInCheck(board: readonly (ChessPiece | null)[], color: ChessColor): boolean {
  const kingSq = findKingSquare(board, color);
  if (kingSq === -1) return false;
  return isSquareAttacked(board, kingSq, oppositeColor(color));
}

function generatePseudoMoves(state: ChessState): ChessMove[] {
  const moves: ChessMove[] = [];
  const { board, turn, castling, enPassantTarget } = state;
  const enemy = oppositeColor(turn);

  for (let sq = 0; sq < 64; sq += 1) {
    const piece = board[sq];
    if (!piece || piece.color !== turn) continue;
    const { row, col } = rowColOf(sq);

    if (piece.type === 'p') {
      const dir = turn === 'w' ? -1 : 1;
      const startRow = turn === 'w' ? 6 : 1;
      const promoRow = turn === 'w' ? 0 : 7;

      const oneStepRow = row + dir;
      if (oneStepRow >= 0 && oneStepRow < 8) {
        const oneSq = sqOf(oneStepRow, col);
        if (!board[oneSq]) {
          if (oneStepRow === promoRow) {
            for (const promo of ['q', 'r', 'b', 'n'] as const) {
              moves.push({ from: sq, to: oneSq, promotion: promo });
            }
          } else {
            moves.push({ from: sq, to: oneSq });
            if (row === startRow) {
              const twoSq = sqOf(row + dir * 2, col);
              if (!board[twoSq]) {
                moves.push({ from: sq, to: twoSq });
              }
            }
          }
        }

        for (const dc of [-1, 1]) {
          const nc = col + dc;
          if (nc < 0 || nc >= 8) continue;
          const capSq = sqOf(oneStepRow, nc);
          const target = board[capSq];
          if (target && target.color === enemy) {
            if (oneStepRow === promoRow) {
              for (const promo of ['q', 'r', 'b', 'n'] as const) {
                moves.push({ from: sq, to: capSq, promotion: promo, captured: target });
              }
            } else {
              moves.push({ from: sq, to: capSq, captured: target });
            }
          } else if (enPassantTarget === capSq) {
            const epPawn = board[sqOf(row, nc)];
            if (epPawn && epPawn.color === enemy && epPawn.type === 'p') {
              moves.push({ from: sq, to: capSq, isEnPassant: true, captured: epPawn });
            }
          }
        }
      }
      continue;
    }

    if (piece.type === 'n') {
      const jumps = [
        [-2, -1], [-2, 1], [-1, -2], [-1, 2],
        [1, -2], [1, 2], [2, -1], [2, 1],
      ];
      for (const [dr, dc] of jumps) {
        const nr = row + dr;
        const nc = col + dc;
        if (nr < 0 || nr >= 8 || nc < 0 || nc >= 8) continue;
        const to = sqOf(nr, nc);
        const target = board[to];
        if (!target || target.color === enemy) {
          moves.push({ from: sq, to, captured: target });
        }
      }
      continue;
    }

    if (piece.type === 'b' || piece.type === 'r' || piece.type === 'q') {
      const dirs: [number, number][] = [];
      if (piece.type === 'b' || piece.type === 'q') {
        dirs.push([-1, -1], [-1, 1], [1, -1], [1, 1]);
      }
      if (piece.type === 'r' || piece.type === 'q') {
        dirs.push([-1, 0], [1, 0], [0, -1], [0, 1]);
      }
      for (const [dr, dc] of dirs) {
        let nr = row + dr;
        let nc = col + dc;
        while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
          const to = sqOf(nr, nc);
          const target = board[to];
          if (!target) {
            moves.push({ from: sq, to });
          } else {
            if (target.color === enemy) {
              moves.push({ from: sq, to, captured: target });
            }
            break;
          }
          nr += dr;
          nc += dc;
        }
      }
      continue;
    }

    if (piece.type === 'k') {
      for (let dr = -1; dr <= 1; dr += 1) {
        for (let dc = -1; dc <= 1; dc += 1) {
          if (dr === 0 && dc === 0) continue;
          const nr = row + dr;
          const nc = col + dc;
          if (nr < 0 || nr >= 8 || nc < 0 || nc >= 8) continue;
          const to = sqOf(nr, nc);
          const target = board[to];
          if (!target || target.color === enemy) {
            moves.push({ from: sq, to, captured: target });
          }
        }
      }

      // Roque
      if (turn === 'w' && sq === 60) {
        if (
          castling.wK &&
          !board[61] &&
          !board[62] &&
          board[63]?.color === 'w' &&
          board[63]?.type === 'r' &&
          !isSquareAttacked(board, 60, 'b') &&
          !isSquareAttacked(board, 61, 'b') &&
          !isSquareAttacked(board, 62, 'b')
        ) {
          moves.push({ from: 60, to: 62, isCastle: 'K' });
        }
        if (
          castling.wQ &&
          !board[59] &&
          !board[58] &&
          !board[57] &&
          board[56]?.color === 'w' &&
          board[56]?.type === 'r' &&
          !isSquareAttacked(board, 60, 'b') &&
          !isSquareAttacked(board, 59, 'b') &&
          !isSquareAttacked(board, 58, 'b')
        ) {
          moves.push({ from: 60, to: 58, isCastle: 'Q' });
        }
      } else if (turn === 'b' && sq === 4) {
        if (
          castling.bK &&
          !board[5] &&
          !board[6] &&
          board[7]?.color === 'b' &&
          board[7]?.type === 'r' &&
          !isSquareAttacked(board, 4, 'w') &&
          !isSquareAttacked(board, 5, 'w') &&
          !isSquareAttacked(board, 6, 'w')
        ) {
          moves.push({ from: 4, to: 6, isCastle: 'K' });
        }
        if (
          castling.bQ &&
          !board[3] &&
          !board[2] &&
          !board[1] &&
          board[0]?.color === 'b' &&
          board[0]?.type === 'r' &&
          !isSquareAttacked(board, 4, 'w') &&
          !isSquareAttacked(board, 3, 'w') &&
          !isSquareAttacked(board, 2, 'w')
        ) {
          moves.push({ from: 4, to: 2, isCastle: 'Q' });
        }
      }
    }
  }

  return moves;
}

export function applyChessMove(state: ChessState, move: ChessMove, trackHistory = true): ChessState {
  const nextBoard = [...state.board];
  const moving = nextBoard[move.from];
  if (!moving) return state;

  let captured: ChessPiece | null = nextBoard[move.to];
  nextBoard[move.from] = null;

  if (move.isEnPassant) {
    const { row } = rowColOf(move.from);
    const { col } = rowColOf(move.to);
    const epSq = sqOf(row, col);
    captured = nextBoard[epSq];
    nextBoard[epSq] = null;
  }

  if (move.isCastle) {
    if (move.to === 62) {
      nextBoard[61] = nextBoard[63];
      nextBoard[63] = null;
    } else if (move.to === 58) {
      nextBoard[59] = nextBoard[56];
      nextBoard[56] = null;
    } else if (move.to === 6) {
      nextBoard[5] = nextBoard[7];
      nextBoard[7] = null;
    } else if (move.to === 2) {
      nextBoard[3] = nextBoard[0];
      nextBoard[0] = null;
    }
  }

  nextBoard[move.to] = move.promotion
    ? { color: moving.color, type: move.promotion }
    : moving;

  const nextCastling = { ...state.castling };
  if (moving.type === 'k') {
    if (moving.color === 'w') {
      nextCastling.wK = false;
      nextCastling.wQ = false;
    } else {
      nextCastling.bK = false;
      nextCastling.bQ = false;
    }
  }
  if (move.from === 63 || move.to === 63) nextCastling.wK = false;
  if (move.from === 56 || move.to === 56) nextCastling.wQ = false;
  if (move.from === 7 || move.to === 7) nextCastling.bK = false;
  if (move.from === 0 || move.to === 0) nextCastling.bQ = false;

  let nextEp: number | null = null;
  if (moving.type === 'p' && Math.abs(Math.floor(move.to / 8) - Math.floor(move.from / 8)) === 2) {
    nextEp = (move.from + move.to) / 2;
  }

  const nextTurn = oppositeColor(state.turn);
  const nextHalfMove = moving.type === 'p' || captured ? 0 : state.halfMoveClock + 1;
  const nextFullMove = state.turn === 'b' ? state.fullMoveNumber + 1 : state.fullMoveNumber;

  const capturedByWhite =
    captured && state.turn === 'w' ? [...state.capturedByWhite, captured] : state.capturedByWhite;
  const capturedByBlack =
    captured && state.turn === 'b' ? [...state.capturedByBlack, captured] : state.capturedByBlack;

  const nextState: ChessState = {
    board: nextBoard,
    turn: nextTurn,
    castling: nextCastling,
    enPassantTarget: nextEp,
    halfMoveClock: nextHalfMove,
    fullMoveNumber: nextFullMove,
    positionCounts: trackHistory ? { ...state.positionCounts } : state.positionCounts,
    capturedByWhite,
    capturedByBlack,
    lastMove: { from: move.from, to: move.to },
  };

  if (trackHistory) {
    const sig = positionSignature(nextState);
    nextState.positionCounts[sig] = (nextState.positionCounts[sig] ?? 0) + 1;
  }

  return nextState;
}

export function getLegalChessMoves(state: ChessState): ChessMove[] {
  const pseudo = generatePseudoMoves(state);
  return pseudo.filter((move) => {
    const after = applyChessMove(state, move, false);
    return !isKingInCheck(after.board, state.turn);
  });
}

export function getLegalMovesForSquare(state: ChessState, sq: number): ChessMove[] {
  return getLegalChessMoves(state).filter((m) => m.from === sq);
}

function hasInsufficientMaterial(board: readonly (ChessPiece | null)[]): boolean {
  const pieces: { color: ChessColor; type: ChessPieceType; sq: number }[] = [];
  for (let i = 0; i < 64; i += 1) {
    const p = board[i];
    if (p && p.type !== 'k') {
      pieces.push({ ...p, sq: i });
    }
  }
  if (pieces.length === 0) return true;
  if (pieces.length === 1) {
    return pieces[0].type === 'n' || pieces[0].type === 'b';
  }
  if (pieces.length === 2 && pieces[0].type === 'b' && pieces[1].type === 'b') {
    const c1 = (Math.floor(pieces[0].sq / 8) + (pieces[0].sq % 8)) % 2;
    const c2 = (Math.floor(pieces[1].sq / 8) + (pieces[1].sq % 8)) % 2;
    return c1 === c2;
  }
  return false;
}

export function getChessStatus(state: ChessState): ChessGameStatus {
  const legal = getLegalChessMoves(state);
  const inCheck = isKingInCheck(state.board, state.turn);

  if (legal.length === 0) {
    if (inCheck) {
      return { state: 'checkmate', winner: oppositeColor(state.turn) };
    }
    return { state: 'stalemate' };
  }

  if (state.halfMoveClock >= 100) {
    return { state: 'draw', reason: 'fifty' };
  }

  const sig = positionSignature(state);
  if ((state.positionCounts[sig] ?? 0) >= 3) {
    return { state: 'draw', reason: 'repetition' };
  }

  if (hasInsufficientMaterial(state.board)) {
    return { state: 'draw', reason: 'insufficient' };
  }

  return { state: 'playing', inCheck };
}

export function getMaterialScore(captured: readonly ChessPiece[]): number {
  const val: Record<ChessPieceType, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
  return captured.reduce((acc, p) => acc + val[p.type], 0);
}
