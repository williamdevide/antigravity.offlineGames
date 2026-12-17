import { describe, expect, it } from 'vitest';
import {
  BASE_YARD_COORDS,
  computeLudoDestination,
  createCustomLudoState,
  createInitialLudoState,
  getMovableTokenIndices,
  HOME_STRETCH_COORDS,
  LUDO_COLORS,
  MAIN_TRACK_COORDS,
  moveLudoToken,
  rollLudoDiceState,
} from '../ludo/engine';
import { chooseLudoAiToken } from '../ludo/ai';

describe('Ludo — Regras Aprimoradas, Duplas Protegidas, 1/6 e Bate-e-Volta', () => {
  it('posiciona Vermelho no inferior esquerdo e centraliza simetricamente os círculos dos 4 castelos', () => {
    for (const [x, y] of BASE_YARD_COORDS.red) {
      expect(x).toBeLessThan(6);
      expect(y).toBeGreaterThan(9);
    }
    for (const color of LUDO_COLORS) {
      const coords = BASE_YARD_COORDS[color];
      expect(coords).toHaveLength(4);
      // Simetria perfeita 2x2: dois valores X iguais e dois valores Y iguais
      expect(coords[0][0]).toBe(coords[2][0]);
      expect(coords[1][0]).toBe(coords[3][0]);
      expect(coords[0][1]).toBe(coords[1][1]);
      expect(coords[2][1]).toBe(coords[3][1]);
    }
    expect(MAIN_TRACK_COORDS[0]).toEqual([6, 13]);
    expect(HOME_STRETCH_COORDS.red[0]).toEqual([7, 13]);
    expect(HOME_STRETCH_COORDS.red[5]).toEqual([7, 8]);
  });

  it('configura combinação de Amigos + Robôs e suporta Modo Rápido (1 peça já fora)', () => {
    const duoBots = createCustomLudoState(2, 2);
    expect(duoBots.activePlayers).toEqual(['red', 'green', 'yellow', 'blue']);
    expect(duoBots.bots).toEqual({ red: false, green: false, yellow: true, blue: true });
    expect(duoBots.tokens.red).toEqual([-1, -1, -1, -1]);

    const quick = createCustomLudoState(1, 2, true);
    expect(quick.quickMode).toBe(true);
    expect(quick.tokens.red).toEqual([0, -1, -1, -1]);
    expect(quick.tokens.green).toEqual([0, -1, -1, -1]);
    expect(quick.tokens.yellow).toEqual([0, -1, -1, -1]);
    expect(quick.tokens.blue).toEqual([-1, -1, -1, -1]);
  });

  it('permite sair do castelo com 1 ou 6 (jogada extra apenas no 6) e anula três 6 seguidos', () => {
    let state = createInitialLudoState('1p');
    state = rollLudoDiceState(state, 4);
    expect(state.phase).toBe('roll');
    expect(state.turnIdx).toBe(1);

    // Sai com 1, sem jogada extra (passa para turnIdx 1)
    state = createInitialLudoState('1p');
    state = rollLudoDiceState(state, 1);
    expect(state.phase).toBe('move');
    expect(getMovableTokenIndices(state, 'red', 1)).toEqual([0, 1, 2, 3]);
    const movedOne = moveLudoToken(state, 0);
    expect(movedOne.state.tokens.red[0]).toBe(0);
    expect(movedOne.state.turnIdx).toBe(1);

    // Sai com 6, mantém a vez; três 6 seguidos perdem a vez
    state = createInitialLudoState('1p');
    state = rollLudoDiceState(state, 6);
    const movedSix = moveLudoToken(state, 0);
    expect(movedSix.state.tokens.red[0]).toBe(0);
    expect(movedSix.state.turnIdx).toBe(0);

    const roll2 = rollLudoDiceState(movedSix.state, 6);
    const move2 = moveLudoToken(roll2, 0);
    const roll3 = rollLudoDiceState(move2.state, 6);
    expect(roll3.turnIdx).toBe(1);
    expect(roll3.consecutiveSixes).toBe(0);
  });

  it('captura peça isolada, mas 2 adversários iguais se protegem sem voltar ao castelo', () => {
    // Caso 1: apenas 1 adversário na casa -> captura normalmente
    const s1 = createInitialLudoState('1p');
    s1.tokens.red[0] = 2; // abs 2
    s1.tokens.green[0] = 43; // abs (13 + 43) % 52 = 4 -> red at 4 = abs 4
    s1.dice = 2;
    s1.phase = 'move';

    const res1 = moveLudoToken(s1, 0);
    expect(res1.captured).toBe(true);
    expect(res1.blockedByShield).toBe(false);
    expect(res1.state.tokens.green[0]).toBe(-1);

    // Caso 2: 2 adversários verdes iguais na casa -> protegem-se!
    const s2 = createInitialLudoState('1p');
    s2.tokens.red[0] = 2; // abs 2
    s2.tokens.green[0] = 43; // abs 4
    s2.tokens.green[1] = 43; // abs 4 (dupla!)
    s2.dice = 2;
    s2.phase = 'move';

    const res2 = moveLudoToken(s2, 0);
    expect(res2.captured).toBe(false);
    expect(res2.blockedByShield).toBe(true);
    expect(res2.state.tokens.red[0]).toBe(4);
    expect(res2.state.tokens.green[0]).toBe(43);
    expect(res2.state.tokens.green[1]).toBe(43);
  });

  it('bate no centro e volta a diferença de casas no final da trilha e vence na chegada exata', () => {
    expect(computeLudoDestination(54, 5)).toEqual({
      nextSteps: 53,
      bounced: true,
      pathSteps: [55, 56, 55, 54, 53],
    });
    expect(computeLudoDestination(55, 6)).toEqual({
      nextSteps: 51,
      bounced: true,
      pathSteps: [56, 55, 54, 53, 52, 51],
    });

    const state = createInitialLudoState('1p');
    state.tokens.red[0] = 54;
    state.dice = 5;
    state.phase = 'move';
    const bouncedMove = moveLudoToken(state, 0);
    expect(bouncedMove.bounced).toBe(true);
    expect(bouncedMove.finishedHome).toBe(false);
    expect(bouncedMove.state.tokens.red[0]).toBe(53);

    // Chegada exata
    const exactState = createInitialLudoState('1p');
    exactState.tokens.red[0] = 54;
    exactState.dice = 2;
    exactState.phase = 'move';
    const exactMove = moveLudoToken(exactState, 0);
    expect(exactMove.bounced).toBe(false);
    expect(exactMove.finishedHome).toBe(true);
    expect(exactMove.state.tokens.red[0]).toBe(56);
  });

  it('IA evita atacar dupla protegida e prefere capturar peça isolada', () => {
    const state = createInitialLudoState('1p');
    state.turnIdx = 1; // green
    state.tokens.green[0] = 2; // abs 15 -> +3 = 18
    state.tokens.green[1] = 10; // abs 23 -> +3 = 26 (estrela)
    // red dupla em abs 18 (steps 18 para red)
    state.tokens.red[0] = 18;
    state.tokens.red[1] = 18;
    // yellow isolado em abs 26? Vamos pôr em casa não estrela: green[1]=12 (abs 25 -> +3 = 28)
    state.tokens.green[1] = 12; // +3 -> steps 15 (abs 28)
    state.tokens.yellow[0] = 2; // abs 26+2=28 (isolado fora de estrela)
    state.dice = 3;
    state.phase = 'move';

    const choice = chooseLudoAiToken(state, 'hard');
    expect(choice).toBe(1);
  });
});
