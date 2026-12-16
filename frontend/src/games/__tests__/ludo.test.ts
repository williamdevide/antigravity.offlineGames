import { describe, expect, it } from 'vitest';
import {
  createInitialLudoState,
  getMovableTokenIndices,
  moveLudoToken,
  rollLudoDiceState,
} from '../ludo/engine';
import { chooseLudoAiToken } from '../ludo/ai';

describe('Ludo — Regras Clássicas e Bots', () => {
  it('permite sair da base apenas com 6 e anula jogada ao tirar três 6 seguidos', () => {
    let state = createInitialLudoState('1p');
    state = rollLudoDiceState(state, 4);
    expect(state.phase).toBe('roll');
    expect(state.turnIdx).toBe(1); // passou para o próximo jogador

    state = createInitialLudoState('1p');
    state = rollLudoDiceState(state, 6);
    expect(state.phase).toBe('move');
    expect(getMovableTokenIndices(state, 'red', 6)).toEqual([0, 1, 2, 3]);

    const moved = moveLudoToken(state, 0);
    expect(moved.state.tokens.red[0]).toBe(0);
    expect(moved.state.turnIdx).toBe(0); // bônus por tirar 6

    // Segundo 6 e terceiro 6 seguidos -> anula e passa a vez
    const roll2 = rollLudoDiceState(moved.state, 6);
    const move2 = moveLudoToken(roll2, 0);
    const roll3 = rollLudoDiceState(move2.state, 6);
    expect(roll3.turnIdx).toBe(1);
    expect(roll3.consecutiveSixes).toBe(0);
  });

  it('captura peão adversário fora de casa segura e IA escolhe peão válido', () => {
    const state = createInitialLudoState('1p');
    state.tokens.red[0] = 2; // abs index 2
    state.tokens.green[0] = 43; // abs (13 + 43) % 52 = 4 -> red at steps 4 = abs 4
    state.dice = 2;
    state.phase = 'move';

    const res = moveLudoToken(state, 0);
    expect(res.captured).toBe(true);
    expect(res.state.tokens.green[0]).toBe(-1);

    // Testa escolha da IA
    state.turnIdx = 1;
    state.dice = 6;
    const aiToken = chooseLudoAiToken(state, 'hard');
    expect(aiToken).not.toBeNull();
  });
});
