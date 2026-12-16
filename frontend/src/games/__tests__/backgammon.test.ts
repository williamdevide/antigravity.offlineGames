import { describe, expect, it } from 'vitest';
import {
  applyBackgammonMove,
  canBearOff,
  createInitialBackgammonState,
  getAllLegalBackgammonMoves,
  rollBackgammonDice,
} from '../backgammon/engine';
import { chooseBackgammonAiMove } from '../backgammon/ai';
import { audioEngine } from '../../utils/audio';

describe('Gamão — Regras Oficiais, Barra, Duplas e Bear-Off', () => {
  it('inicia com 15 pedras de cada cor e duplas liberam 4 lances', () => {
    const state = createInitialBackgammonState();
    const wTotal = state.points.reduce((a, v) => (v > 0 ? a + v : a), 0);
    const bTotal = state.points.reduce((a, v) => (v < 0 ? a + Math.abs(v) : a), 0);
    expect(wTotal).toBe(15);
    expect(bTotal).toBe(15);

    const rolled = rollBackgammonDice(state, 4, 4);
    expect(rolled.dice).toEqual([4, 4, 4, 4]);
    expect(getAllLegalBackgammonMoves(rolled).length).toBeGreaterThan(0);
  });

  it('exige reentrada da barra antes de mover outras pedras e captura blot isolado', () => {
    const state = createInitialBackgammonState();
    state.bar.w = 1;
    state.points[23] = 1;
    state.points[21] = -1; // blot preto na ponta 21 (24 - 3 = 21)
    const rolled = rollBackgammonDice(state, 3, 2);
    const moves = getAllLegalBackgammonMoves(rolled);
    expect(moves.every((m) => m.from === 'bar')).toBe(true);

    const capMove = moves.find((m) => m.to === 21)!;
    const res = applyBackgammonMove(rolled, capMove);
    expect(res.hitOpponent).toBe(true);
    expect(res.state.bar.b).toBe(1);
    expect(res.state.bar.w).toBe(0);
  });

  it('permite bear-off quando todas as pedras estão no quadrante final e IA joga válido', () => {
    const state = createInitialBackgammonState();
    state.points.fill(0);
    state.points[2] = 10;
    state.points[0] = 5;
    state.points[20] = -15;
    expect(canBearOff(state, 'w')).toBe(true);

    const rolled = rollBackgammonDice(state, 3, 6);
    const moves = getAllLegalBackgammonMoves(rolled);
    expect(moves.some((m) => m.to === 'off')).toBe(true);

    const aiState = rollBackgammonDice({ ...createInitialBackgammonState(), turn: 'b' }, 5, 2);
    const aiMove = chooseBackgammonAiMove(aiState, 'hard');
    expect(aiMove).not.toBeNull();
  });

  it('executa efeitos sonoros de rolar dados e mover/capturar peça com segurança em ambiente headless', () => {
    expect(() => {
      audioEngine.playDice();
      audioEngine.playPieceMove(false);
      audioEngine.playPieceMove(true);
    }).not.toThrow();
  });
});
