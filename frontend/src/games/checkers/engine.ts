import type { CheckersVariant } from '../../types/game';

export type CheckersColor = 'r' | 'b'; // 'r' = jogador inferior (sobe row 7->0), 'b' = topo (desce row 0->7)

export interface CheckersPiece {
  color: CheckersColor;
  king: boolean;
}

export interface CheckersMove {
  from: number;
  to: number;
  captures: number[]; // casas das peças capturadas neste salto (ou sequência)
}

export interface CheckersState {
  board: (CheckersPiece | null)[];
  turn: CheckersColor;
  variant: CheckersVariant;
  chainSquare: number | null; // casa em captura múltipla contínua
  movesWithoutCapture: number;
  lastMove: { from: number; to: number } | null;
}

export function isPlayableDarkSquare(row: number, col: number): boolean {
  return (row + col) % 2 === 1;
}

export function createInitialCheckersState(variant: CheckersVariant = 'br'): CheckersState {
  const board: (CheckersPiece | null)[] = Array(64).fill(null);
  for (let row = 0; row < 8; row += 1) {
    for (let col = 0; col < 8; col += 1) {
      if (!isPlayableDarkSquare(row, col)) continue;
      if (row <= 2) {
        board[row * 8 + col] = { color: 'b', king: false };
      } else if (row >= 5) {
        board[row * 8 + col] = { color: 'r', king: false };
      }
    }
  }
  return {
    board,
    turn: 'r',
    variant,
    chainSquare: null,
    movesWithoutCapture: 0,
    lastMove: null,
  };
}

function getCapturesFromSquare(
  board: readonly (CheckersPiece | null)[],
  sq: number,
  piece: CheckersPiece,
  variant: CheckersVariant,
): CheckersMove[] {
  const row = Math.floor(sq / 8);
  const col = sq % 8;
  const enemy: CheckersColor = piece.color === 'r' ? 'b' : 'r';
  const moves: CheckersMove[] = [];

  const dirs: [number, number][] = [];
  if (piece.king || variant === 'br') {
    dirs.push([-1, -1], [-1, 1], [1, -1], [1, 1]);
  } else {
    // Damas Americanas: pedra comum captura apenas para frente
    const fwd = piece.color === 'r' ? -1 : 1;
    dirs.push([fwd, -1], [fwd, 1]);
  }

  if (piece.king && variant === 'br') {
    // Dama voadora brasileira: captura à distância na diagonal e pousa em qualquer casa livre atrás
    for (const [dr, dc] of dirs) {
      let nr = row + dr;
      let nc = col + dc;
      let enemySq: number | null = null;
      while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
        const idx = nr * 8 + nc;
        const cell = board[idx];
        if (!cell) {
          if (enemySq !== null) {
            moves.push({ from: sq, to: idx, captures: [enemySq] });
          }
        } else {
          if (cell.color === piece.color) break;
          if (enemySq !== null) break; // duas peças seguidas bloqueiam
          enemySq = idx;
        }
        nr += dr;
        nc += dc;
      }
    }
    return moves;
  }

  // Captura adjacente padrão (pedra BR, pedra US e dama US)
  for (const [dr, dc] of dirs) {
    const midR = row + dr;
    const midC = col + dc;
    const landR = row + dr * 2;
    const landC = col + dc * 2;
    if (landR < 0 || landR >= 8 || landC < 0 || landC >= 8) continue;
    const midSq = midR * 8 + midC;
    const landSq = landR * 8 + landC;
    const midPiece = board[midSq];
    if (midPiece && midPiece.color === enemy && !board[landSq]) {
      moves.push({ from: sq, to: landSq, captures: [midSq] });
    }
  }

  return moves;
}

function getQuietMovesFromSquare(
  board: readonly (CheckersPiece | null)[],
  sq: number,
  piece: CheckersPiece,
  variant: CheckersVariant,
): CheckersMove[] {
  const row = Math.floor(sq / 8);
  const col = sq % 8;
  const moves: CheckersMove[] = [];

  if (piece.king && variant === 'br') {
    // Dama voadora anda quantas casas livres quiser na diagonal
    for (const [dr, dc] of [[-1, -1], [-1, 1], [1, -1], [1, 1]] as const) {
      let nr = row + dr;
      let nc = col + dc;
      while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
        const idx = nr * 8 + nc;
        if (board[idx]) break;
        moves.push({ from: sq, to: idx, captures: [] });
        nr += dr;
        nc += dc;
      }
    }
    return moves;
  }

  const dirs: [number, number][] = piece.king
    ? [[-1, -1], [-1, 1], [1, -1], [1, 1]]
    : piece.color === 'r'
      ? [[-1, -1], [-1, 1]]
      : [[1, -1], [1, 1]];

  for (const [dr, dc] of dirs) {
    const nr = row + dr;
    const nc = col + dc;
    if (nr < 0 || nr >= 8 || nc < 0 || nc >= 8) continue;
    const idx = nr * 8 + nc;
    if (!board[idx]) {
      moves.push({ from: sq, to: idx, captures: [] });
    }
  }
  return moves;
}

export function getLegalCheckersMoves(state: CheckersState): CheckersMove[] {
  const { board, turn, variant, chainSquare } = state;

  if (chainSquare !== null) {
    const piece = board[chainSquare];
    if (!piece || piece.color !== turn) return [];
    return getCapturesFromSquare(board, chainSquare, piece, variant);
  }

  const captures: CheckersMove[] = [];
  const quiet: CheckersMove[] = [];

  for (let sq = 0; sq < 64; sq += 1) {
    const piece = board[sq];
    if (!piece || piece.color !== turn) continue;
    captures.push(...getCapturesFromSquare(board, sq, piece, variant));
    quiet.push(...getQuietMovesFromSquare(board, sq, piece, variant));
  }

  // Captura obrigatória em ambas variantes (BR e US)
  return captures.length > 0 ? captures : quiet;
}

export function applyCheckersMove(state: CheckersState, move: CheckersMove): CheckersState {
  const nextBoard = [...state.board];
  const moving = nextBoard[move.from];
  if (!moving) return state;

  nextBoard[move.from] = null;
  for (const capSq of move.captures) {
    nextBoard[capSq] = null;
  }

  const destRow = Math.floor(move.to / 8);
  const reachedEnd =
    (moving.color === 'r' && destRow === 0) || (moving.color === 'b' && destRow === 7);

  const promotedNow = !moving.king && reachedEnd;
  const placedPiece: CheckersPiece = {
    color: moving.color,
    king: moving.king || reachedEnd,
  };
  nextBoard[move.to] = placedPiece;

  // Verifica se há nova captura em cadeia a partir do destino
  let nextChain: number | null = null;
  if (move.captures.length > 0) {
    // Nas Damas Americanas, promover encerra o turno imediatamente; nas Brasileiras, se virou dama ao parar na última casa também encerra
    if (!promotedNow) {
      const followUps = getCapturesFromSquare(nextBoard, move.to, placedPiece, state.variant);
      if (followUps.length > 0) {
        nextChain = move.to;
      }
    }
  }

  const nextTurn: CheckersColor =
    nextChain !== null ? state.turn : state.turn === 'r' ? 'b' : 'r';

  return {
    board: nextBoard,
    turn: nextTurn,
    variant: state.variant,
    chainSquare: nextChain,
    movesWithoutCapture: move.captures.length > 0 ? 0 : state.movesWithoutCapture + 1,
    lastMove: { from: move.from, to: move.to },
  };
}

export function countCheckersPieces(board: readonly (CheckersPiece | null)[]): { r: number; b: number } {
  let r = 0;
  let b = 0;
  for (const p of board) {
    if (!p) continue;
    if (p.color === 'r') r += 1;
    else b += 1;
  }
  return { r, b };
}

export type CheckersStatus =
  | { state: 'playing' }
  | { state: 'won'; winner: CheckersColor }
  | { state: 'draw' };

export function getCheckersStatus(state: CheckersState): CheckersStatus {
  const counts = countCheckersPieces(state.board);
  if (counts.r === 0) return { state: 'won', winner: 'b' };
  if (counts.b === 0) return { state: 'won', winner: 'r' };

  const legal = getLegalCheckersMoves(state);
  if (legal.length === 0) {
    return { state: 'won', winner: state.turn === 'r' ? 'b' : 'r' };
  }

  if (state.movesWithoutCapture >= 60) {
    return { state: 'draw' };
  }
  return { state: 'playing' };
}
