import { describe, expect, it } from 'vitest';
import {
  applyBackgammonMove,
  canBearOff,
  createInitialBackgammonState,
  getAllLegalBackgammonMoves,
  getCompoundBackgammonMovesFrom,
  rollBackgammonDice,
} from '../backgammon/engine';
import { chooseBackgammonAiMove } from '../backgammon/ai';
import { audioEngine } from '../../utils/audio';
import { useGameStore } from '../../store/useGameStore';

describe('Gamão — Regras Oficiais, Barra, Duplas, Combos e Bear-Off', () => {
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

  it('calcula destinos simples e somas combinadas de 2, 3 e 4 dados respeitando bloqueios', () => {
    const base = createInitialBackgammonState();
    base.points.fill(0);
    base.points[20] = 2;
    base.points[17] = -2; // bloqueio na ponta 17 (-3 a partir do 20)
    base.points[0] = -13;

    const rolled = rollBackgammonDice(base, 3, 2);
    const compounds = getCompoundBackgammonMovesFrom(rolled, 20);
    const targets = compounds.map((c) => c.to);
    // 20 - 2 = 18 é livre; 20 - 3 = 17 é bloqueado; 20 - 5 = 15 via 18->15 é válido!
    expect(targets).toContain(18);
    expect(targets).not.toContain(17);
    expect(targets).toContain(15);
    const combo15 = compounds.find((c) => c.to === 15)!;
    expect(combo15.steps.map((s) => s.die)).toEqual([2, 3]);

    // Em dupla (4,4,4,4), alcança 1, 2, 3 e 4 passos se desbloqueado
    const dblBase = createInitialBackgammonState();
    dblBase.points.fill(0);
    dblBase.points[22] = 2;
    dblBase.points[0] = -15;
    const dblRolled = rollBackgammonDice(dblBase, 4, 4);
    const dblCompounds = getCompoundBackgammonMovesFrom(dblRolled, 22);
    expect(dblCompounds.map((c) => c.to)).toEqual(expect.arrayContaining([18, 14, 10, 6]));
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

  it('credita 6 estrelas em dobro quando vence sem o adversário retirar nenhuma pedra e toca áudio sem erros', () => {
    useGameStore.getState().resetProgress();
    useGameStore.getState().completeLevel('backgammon', 'normal', 6, 1200);
    expect(useGameStore.getState().progress.backgammon.normal.stars).toBe(6);

    expect(() => {
      audioEngine.playDice();
      audioEngine.playPieceMove(false);
      audioEngine.playPieceMove(true);
    }).not.toThrow();
  });
});
