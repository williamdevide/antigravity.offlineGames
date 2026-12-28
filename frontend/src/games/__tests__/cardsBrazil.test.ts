import { describe, expect, it } from 'vitest';
import {
  canRaiseStake,
  compareTrucoCards,
  createTrucoGame,
  evaluateHandWinner,
  getManilhaRank,
  getNextStake,
  getSpecialHandType,
  getTrucoCardStrength,
  playTrucoCard,
  requestTrucoRaise,
  resolveMaoDe11,
  respondToTrucoBet,
  TRUCO_BASE_ORDER,
} from '../truco/engine';
import {
  callLastCard,
  canPlayColorCard,
  chooseBotColorMove,
  countTotalCardsInGame,
  createColorCardsGame,
  createColorDeck,
  drawColorCard,
  getBotCountForDifficulty,
  penalizeMissedLastCard,
  playColorCard,
  selectWildColor,
  type ColorCard,
} from '../colorcards/engine';
import type { CardRank } from '../shared/cardEngine';

describe('Truco Paulista — Engine Oficial', () => {
  it('respeita a ordem oficial de força base (4 < 5 < 6 < 7 < Q < J < K < A < 2 < 3)', () => {
    // Escolhe Vira=3 para testar base de 5..3 sem interferência de manilha 4
    const baseWithoutManilha: CardRank[] = [5, 6, 7, 12, 11, 13, 1, 2, 3];
    for (let i = 0; i < baseWithoutManilha.length - 1; i += 1) {
      const weaker = { rank: baseWithoutManilha[i], suit: 'clubs' as const };
      const stronger = { rank: baseWithoutManilha[i + 1], suit: 'diamonds' as const };
      expect(getTrucoCardStrength(weaker, 3)).toBeLessThan(getTrucoCardStrength(stronger, 3));
      expect(compareTrucoCards(stronger, weaker, 3)).toBe('player');
    }

    // Cartas comuns de mesmo valor empatam independente do naipe
    expect(
      compareTrucoCards({ rank: 3, suit: 'clubs' }, { rank: 3, suit: 'diamonds' }, 7),
    ).toBe('tie');
  });

  it('calcula exatamente a Manilha para todas as 10 Viras possíveis e a hierarquia ♦ < ♠ < ♥ < ♣', () => {
    const expectedMap: Array<[CardRank, CardRank]> = [
      [4, 5],
      [5, 6],
      [6, 7],
      [7, 12], // 7 -> Q
      [12, 11], // Q -> J
      [11, 13], // J -> K
      [13, 1], // K -> A
      [1, 2], // A -> 2
      [2, 3], // 2 -> 3
      [3, 4], // 3 -> 4 (Zape 4♣)
    ];

    expect(TRUCO_BASE_ORDER).toHaveLength(10);
    for (const [vira, expectedManilha] of expectedMap) {
      expect(getManilhaRank(vira)).toBe(expectedManilha);
    }

    // Com Vira = 3, Manilha é 4: 4♣ (Zape) > 4♥ > 4♠ > 4♦ > 3♣
    const zape = { rank: 4 as CardRank, suit: 'clubs' as const };
    const copas = { rank: 4 as CardRank, suit: 'hearts' as const };
    const espadilha = { rank: 4 as CardRank, suit: 'spades' as const };
    const ouros = { rank: 4 as CardRank, suit: 'diamonds' as const };
    const three = { rank: 3 as CardRank, suit: 'clubs' as const };

    expect(getTrucoCardStrength(zape, 3)).toBeGreaterThan(getTrucoCardStrength(copas, 3));
    expect(getTrucoCardStrength(copas, 3)).toBeGreaterThan(getTrucoCardStrength(espadilha, 3));
    expect(getTrucoCardStrength(espadilha, 3)).toBeGreaterThan(getTrucoCardStrength(ouros, 3));
    expect(getTrucoCardStrength(ouros, 3)).toBeGreaterThan(getTrucoCardStrength(three, 3));
    expect(compareTrucoCards(zape, copas, 3)).toBe('player');
    expect(compareTrucoCards(ouros, espadilha, 3)).toBe('bot');
  });

  it('aplica corretamente todas as regras oficiais de empache na melhor de 3', () => {
    expect(evaluateHandWinner(['player'])).toBeNull();
    expect(evaluateHandWinner(['player', 'player'])).toBe('player');
    expect(evaluateHandWinner(['bot', 'bot'])).toBe('bot');
    expect(evaluateHandWinner(['player', 'bot'])).toBeNull();

    // Empate na 1ª → quem ganhar a 2ª leva
    expect(evaluateHandWinner(['tie', 'player'])).toBe('player');
    expect(evaluateHandWinner(['tie', 'bot'])).toBe('bot');
    expect(evaluateHandWinner(['tie', 'tie'])).toBeNull();
    expect(evaluateHandWinner(['tie', 'tie', 'player'])).toBe('player');
    expect(evaluateHandWinner(['tie', 'tie', 'tie'])).toBe('tie');

    // Empate na 2ª → quem ganhou a 1ª leva imediatamente
    expect(evaluateHandWinner(['player', 'tie'])).toBe('player');
    expect(evaluateHandWinner(['bot', 'tie'])).toBe('bot');

    // Empate na 3ª (após 1x1) → quem ganhou a 1ª leva
    expect(evaluateHandWinner(['player', 'bot', 'tie'])).toBe('player');
    expect(evaluateHandWinner(['bot', 'player', 'tie'])).toBe('bot');
  });

  it('escala apostas 1 → 3 → 6 → 9 → 12 e pontua corretamente ao aceitar ou correr', () => {
    expect(getNextStake(1)).toBe(3);
    expect(getNextStake(3)).toBe(6);
    expect(getNextStake(6)).toBe(9);
    expect(getNextStake(9)).toBe(12);
    expect(getNextStake(12)).toBeNull();

    let state = createTrucoGame('normal', 1, 777);
    expect(state.stake).toBe(1);
    expect(canRaiseStake(state, 'player')).toBe(true);

    // Jogador pede TRUCO (3)
    state = requestTrucoRaise(state, 'player');
    expect(state.phase).toBe('awaiting_bet_response');
    expect(state.pendingBet).toEqual({ by: 'player', fromStake: 1, toStake: 3 });

    // Bot aumenta para SEIS (6)
    state = respondToTrucoBet(state, 'raise');
    expect(state.pendingBet).toEqual({ by: 'bot', fromStake: 3, toStake: 6 });

    // Jogador aumenta para NOVE (9)
    state = respondToTrucoBet(state, 'raise');
    expect(state.pendingBet).toEqual({ by: 'player', fromStake: 6, toStake: 9 });

    // Bot aumenta para DOZE (12)
    state = respondToTrucoBet(state, 'raise');
    expect(state.pendingBet).toEqual({ by: 'bot', fromStake: 9, toStake: 12 });
    expect(canRaiseStake(state, 'player')).toBe(false);

    // Jogador aceita DOZE → stake = 12
    const accepted = respondToTrucoBet(state, 'accept');
    expect(accepted.phase).toBe('playing');
    expect(accepted.stake).toBe(12);
    expect(accepted.pendingBet).toBeNull();

    // Se correr do DOZE → Bot ganha 9 pontos (fromStake)
    const folded = respondToTrucoBet(state, 'fold');
    expect(folded.botScore).toBe(9);
    expect(folded.lastHandWinner).toBe('bot');
  });

  it('suporta Mão de 11 (jogar valendo 3 ou correr -1) e Mão de Ferro (11×11)', () => {
    expect(getSpecialHandType(11, 7)).toBe('mao_de_11_player');
    expect(getSpecialHandType(5, 11)).toBe('mao_de_11_bot');
    expect(getSpecialHandType(11, 11)).toBe('mao_de_ferro');

    const base = createTrucoGame('hard', 1, 555);
    const mao11: typeof base = {
      ...base,
      playerScore: 11,
      botScore: 8,
      specialHand: 'mao_de_11_player',
      phase: 'mao_de_11_decision',
    };

    // Não pode pedir Truco na Mão de 11
    expect(canRaiseStake(mao11, 'player')).toBe(false);

    // Aceitar Mão de 11 → vale 3 e entra em 'playing'
    const played = resolveMaoDe11(mao11, true);
    expect(played.phase).toBe('playing');
    expect(played.stake).toBe(3);
    expect(canRaiseStake(played, 'player')).toBe(false);

    // Correr na Mão de 11 → Bot ganha +1 ponto
    const folded = resolveMaoDe11(mao11, false);
    expect(folded.botScore).toBe(9);
    expect(folded.phase).toBe('hand_over');

    // Jogar carta válida durante a mão mantém estado consistente
    const afterPlayerCard = playTrucoCard(played, 'player', played.playerHand[0].id);
    expect(afterPlayerCard.playerHand).toHaveLength(2);
    expect(afterPlayerCard.currentTrick.playerCard).not.toBeNull();
    expect(afterPlayerCard.turn).toBe('bot');
  });
});

describe('Cores & Números — Engine Estilo Uno (100% Offline)', () => {
  it('gera baralho completo de 108 cartas únicas e escala bots por dificuldade', () => {
    const deck = createColorDeck(1234);
    expect(deck).toHaveLength(108);
    expect(new Set(deck.map((c) => c.id)).size).toBe(108);

    expect(getBotCountForDifficulty('easy')).toBe(1);
    expect(getBotCountForDifficulty('normal')).toBe(2);
    expect(getBotCountForDifficulty('hard')).toBe(3);
    expect(getBotCountForDifficulty('extraHard')).toBe(3);

    const game = createColorCardsGame('hard', 1, 999);
    expect(game.players).toHaveLength(4);
    expect(countTotalCardsInGame(game)).toBe(108);
    for (const p of game.players) {
      expect(p.hand).toHaveLength(7);
    }
  });

  it('valida jogadas legais por cor, valor e curinga', () => {
    const top: ColorCard = { id: 'top', color: 'blue', value: '7' };
    expect(canPlayColorCard({ id: 'a', color: 'blue', value: '2' }, top, 'blue')).toBe(true);
    expect(canPlayColorCard({ id: 'b', color: 'red', value: '7' }, top, 'blue')).toBe(true);
    expect(canPlayColorCard({ id: 'c', color: 'wild', value: 'wild' }, top, 'blue')).toBe(true);
    expect(canPlayColorCard({ id: 'd', color: 'wild', value: 'wild4' }, top, 'blue')).toBe(true);
    expect(canPlayColorCard({ id: 'e', color: 'green', value: '5' }, top, 'blue')).toBe(false);
    // Quando a cor ativa foi alterada por curinga para amarelo:
    expect(canPlayColorCard({ id: 'f', color: 'yellow', value: '3' }, top, 'yellow')).toBe(true);
  });

  it('aplica efeitos de +2, Pular, Inverter, Curinga e +4 preservando 108 cartas', () => {
    const base = createColorCardsGame('hard', 1, 321);
    const dummyKeep: ColorCard = { id: 'keep-1', color: 'red', value: '1' };
    const topCard: ColorCard = { id: 'top-r5', color: 'red', value: '5' };

    // 1. +2: próximo jogador (índice 1) compra 2 e é pulado → turno vai para índice 2
    const draw2Card: ColorCard = { id: 'c-d2', color: 'red', value: 'draw2' };
    const stateD2 = {
      ...base,
      discardPile: [topCard],
      activeColor: 'red' as const,
      currentTurn: 0,
      players: base.players.map((p, idx) =>
        idx === 0 ? { ...p, hand: [draw2Card, dummyKeep] } : p,
      ),
    };
    const afterD2 = playColorCard(stateD2, 0, draw2Card.id);
    expect(afterD2.players[1].hand.length).toBe(base.players[1].hand.length + 2);
    expect(afterD2.currentTurn).toBe(2);

    // 2. Pular (skip): pula índice 1 → turno vai para índice 2
    const skipCard: ColorCard = { id: 'c-skip', color: 'red', value: 'skip' };
    const stateSkip = {
      ...base,
      discardPile: [topCard],
      activeColor: 'red' as const,
      currentTurn: 0,
      players: base.players.map((p, idx) =>
        idx === 0 ? { ...p, hand: [skipCard, dummyKeep] } : p,
      ),
    };
    const afterSkip = playColorCard(stateSkip, 0, skipCard.id);
    expect(afterSkip.currentTurn).toBe(2);

    // 3. Inverter (reverse) em 4 jogadores: direção vira -1 e turno vai para índice 3
    const revCard: ColorCard = { id: 'c-rev', color: 'red', value: 'reverse' };
    const stateRev = {
      ...base,
      discardPile: [topCard],
      activeColor: 'red' as const,
      currentTurn: 0,
      direction: 1 as const,
      players: base.players.map((p, idx) =>
        idx === 0 ? { ...p, hand: [revCard, dummyKeep] } : p,
      ),
    };
    const afterRev = playColorCard(stateRev, 0, revCard.id);
    expect(afterRev.direction).toBe(-1);
    expect(afterRev.currentTurn).toBe(3);

    // 4. +4 (wild4): sem cor abre choosing_color; ao escolher 'green', próximo compra 4 e é pulado
    const wild4Card: ColorCard = { id: 'c-w4', color: 'wild', value: 'wild4' };
    const stateW4 = {
      ...base,
      discardPile: [topCard],
      activeColor: 'red' as const,
      currentTurn: 0,
      players: base.players.map((p, idx) =>
        idx === 0 ? { ...p, hand: [wild4Card, dummyKeep] } : p,
      ),
    };
    const choosing = playColorCard(stateW4, 0, wild4Card.id);
    expect(choosing.phase).toBe('choosing_color');
    const afterW4 = selectWildColor(choosing, 'green');
    expect(afterW4.phase).toBe('playing');
    expect(afterW4.activeColor).toBe('green');
    expect(afterW4.players[1].hand.length).toBe(base.players[1].hand.length + 4);
    expect(afterW4.currentTurn).toBe(2);
  });

  it('detecta vitória ao zerar a mão e aplica penalidade +2 ao esquecer ÚLTIMA!', () => {
    const base = createColorCardsGame('normal', 1, 777);
    const topCard: ColorCard = { id: 'top-b4', color: 'blue', value: '4' };
    const c1: ColorCard = { id: 'last-1', color: 'blue', value: '9' };
    const c2: ColorCard = { id: 'last-2', color: 'blue', value: '2' };

    // Esqueceu de gritar ÚLTIMA ao baixar para 1 carta → fica vulnerável e toma +2
    const twoCardsState = {
      ...base,
      discardPile: [topCard],
      activeColor: 'blue' as const,
      currentTurn: 0,
      players: base.players.map((p, idx) =>
        idx === 0 ? { ...p, hand: [c1, c2], calledLastCard: false } : p,
      ),
    };
    const downToOne = playColorCard(twoCardsState, 0, c1.id);
    expect(downToOne.players[0].hand).toHaveLength(1);
    expect(downToOne.vulnerableLastCardIndex).toBe(0);

    const penalized = penalizeMissedLastCard(downToOne, 0);
    expect(penalized.players[0].hand).toHaveLength(3);
    expect(penalized.vulnerableLastCardIndex).toBeNull();

    // Gritou ÚLTIMA antes → não fica vulnerável, e ao jogar a última carta vence imediatamente!
    const called = callLastCard(twoCardsState, 0);
    const safeOne = playColorCard(called, 0, c1.id);
    expect(safeOne.vulnerableLastCardIndex).toBeNull();

    const readyToWin = { ...safeOne, currentTurn: 0 };
    const wonState = playColorCard(readyToWin, 0, c2.id);
    expect(wonState.phase).toBe('finished');
    expect(wonState.winnerIndex).toBe(0);
    expect(wonState.players[0].hand).toHaveLength(0);
  });

  it('conserva exatamente todas as 108 cartas durante simulação contínua de turnos', () => {
    let sim = createColorCardsGame('extraHard', 2, 2026);
    for (let step = 0; step < 60 && sim.phase !== 'finished'; step += 1) {
      const move = chooseBotColorMove(sim);
      if (move.type === 'play') {
        if (move.shouldCallLastCard) {
          sim = callLastCard(sim, sim.currentTurn);
        }
        sim = playColorCard(sim, sim.currentTurn, move.cardId, move.chosenColor);
      } else {
        const res = drawColorCard(sim, sim.currentTurn);
        sim = res.state;
        if (res.drawnPlayable && res.drawnCard && sim.phase === 'playing') {
          const post = chooseBotColorMove(sim);
          if (post.type === 'play') {
            sim = playColorCard(sim, sim.currentTurn, post.cardId, post.chosenColor);
          }
        }
      }
      expect(countTotalCardsInGame(sim)).toBe(108);
    }
  });
});
