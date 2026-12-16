import { describe, expect, it } from 'vitest';
import {
  applyChessMove,
  createInitialChessState,
  getChessStatus,
  getLegalChessMoves,
  getLegalMovesForSquare,
  sqOf,
} from '../chess/engine';
import { chooseChessAiMove } from '../chess/ai';

describe('Xadrez — Motor FIDE e IA Alpha-Beta', () => {
  it('inicia com 20 lances legais para as brancas', () => {
    const state = createInitialChessState();
    const moves = getLegalChessMoves(state);
    expect(moves.length).toBe(20);
    expect(getChessStatus(state)).toEqual({ state: 'playing', inCheck: false });
  });

  it('detecta Xeque-Mate do Pastor (Fools Mate) em 4 lances', () => {
    let state = createInitialChessState();
    // 1. f3 e5 2. g4 Qh4#
    state = applyChessMove(state, { from: sqOf(6, 5), to: sqOf(5, 5) });
    state = applyChessMove(state, { from: sqOf(1, 4), to: sqOf(3, 4) });
    state = applyChessMove(state, { from: sqOf(6, 6), to: sqOf(4, 6) });
    state = applyChessMove(state, { from: sqOf(0, 3), to: sqOf(4, 7) });

    const status = getChessStatus(state);
    expect(status).toEqual({ state: 'checkmate', winner: 'b' });
  });

  it('permite roque curto quando caminho livre e sem ataque, e captura en passant', () => {
    let state = createInitialChessState();
    // Libera f1 e g1 para roque branco
    state.board[sqOf(7, 5)] = null;
    state.board[sqOf(7, 6)] = null;
    const kingMoves = getLegalMovesForSquare(state, sqOf(7, 4));
    const castleMove = kingMoves.find((m) => m.isCastle === 'K');
    expect(castleMove).toBeDefined();
    state = applyChessMove(state, castleMove!);
    expect(state.board[sqOf(7, 6)]?.type).toBe('k');
    expect(state.board[sqOf(7, 5)]?.type).toBe('r');

    // Testa en passant
    let epState = createInitialChessState();
    epState = applyChessMove(epState, { from: sqOf(6, 4), to: sqOf(4, 4) }); // e4
    epState = applyChessMove(epState, { from: sqOf(1, 0), to: sqOf(2, 0) }); // a6
    epState = applyChessMove(epState, { from: sqOf(4, 4), to: sqOf(3, 4) }); // e5
    epState = applyChessMove(epState, { from: sqOf(1, 3), to: sqOf(3, 3) }); // d5
    const epMoves = getLegalMovesForSquare(epState, sqOf(3, 4));
    const epCap = epMoves.find((m) => m.isEnPassant);
    expect(epCap).toBeDefined();
    const afterEp = applyChessMove(epState, epCap!);
    expect(afterEp.board[sqOf(3, 3)]).toBeNull();
    expect(afterEp.board[sqOf(2, 3)]?.type).toBe('p');
  });

  it('IA escolhe lance legal válido', () => {
    let state = createInitialChessState();
    state = applyChessMove(state, { from: sqOf(6, 4), to: sqOf(4, 4) });
    const aiMove = chooseChessAiMove(state, 'normal');
    expect(aiMove).not.toBeNull();
    const legal = getLegalChessMoves(state);
    expect(legal.some((m) => m.from === aiMove!.from && m.to === aiMove!.to)).toBe(true);
  });
});
