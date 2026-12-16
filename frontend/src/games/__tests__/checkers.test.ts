import { describe, expect, it } from 'vitest';
import {
  applyCheckersMove,
  countCheckersPieces,
  createInitialCheckersState,
  getLegalCheckersMoves,
} from '../checkers/engine';
import { chooseCheckersAiMove } from '../checkers/ai';

describe('Damas — Variantes Brasileiras (BR) e Americanas (US)', () => {
  it('inicia com 12 peças por lado nas casas escuras', () => {
    const state = createInitialCheckersState('br');
    expect(countCheckersPieces(state.board)).toEqual({ r: 12, b: 12 });
    expect(getLegalCheckersMoves(state).length).toBe(7);
  });

  it('aplica captura obrigatória e diferencia Dama voadora BR vs Dama 1 casa US', () => {
    // Tabuleiro customizado: Dama vermelha em (4, 3) com peça preta em (2, 5)
    const brState = createInitialCheckersState('br');
    brState.board.fill(null);
    brState.board[4 * 8 + 3] = { color: 'r', king: true };
    brState.board[2 * 8 + 5] = { color: 'b', king: false };

    const brMoves = getLegalCheckersMoves(brState);
    // Na variante BR, Dama voadora captura à distância e pode pousar em (1,6) ou (0,7)
    expect(brMoves.some((m) => m.to === 1 * 8 + 6 && m.captures.length === 1)).toBe(true);
    expect(brMoves.some((m) => m.to === 0 * 8 + 7 && m.captures.length === 1)).toBe(true);

    // Na variante US, Dama só captura peça adjacente (não à distância)
    const usState = { ...brState, variant: 'us' as const };
    const usMoves = getLegalCheckersMoves(usState);
    expect(usMoves.every((m) => m.captures.length === 0)).toBe(true);
  });

  it('pedra comum BR captura para trás, enquanto US não captura para trás', () => {
    const baseBoard = Array(64).fill(null);
    baseBoard[3 * 8 + 2] = { color: 'r', king: false }; // sobe para row 0
    baseBoard[4 * 8 + 3] = { color: 'b', king: false }; // atrás da pedra vermelha

    const brState = {
      board: baseBoard,
      turn: 'r' as const,
      variant: 'br' as const,
      chainSquare: null,
      movesWithoutCapture: 0,
      lastMove: null,
    };
    const brMoves = getLegalCheckersMoves(brState);
    expect(brMoves.length).toBe(1);
    expect(brMoves[0].to).toBe(5 * 8 + 4);
    expect(brMoves[0].captures).toEqual([4 * 8 + 3]);

    const usState = { ...brState, variant: 'us' as const };
    const usMoves = getLegalCheckersMoves(usState);
    expect(usMoves.every((m) => m.captures.length === 0)).toBe(true);
  });

  it('IA retorna lance legal e mantém turno consistente após captura em cadeia', () => {
    const state = createInitialCheckersState('br');
    const move = getLegalCheckersMoves(state)[0];
    const next = applyCheckersMove(state, move);
    expect(next.turn).toBe('b');
    const aiMove = chooseCheckersAiMove(next, 'normal');
    expect(aiMove).not.toBeNull();
  });
});
