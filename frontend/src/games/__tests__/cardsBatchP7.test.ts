import { describe, expect, it } from 'vitest';
import type { CardRank, CardSuit, PlayingCardData } from '../shared/cardEngine';
import {
  addCardsToMeld,
  calculateBuracoScore,
  createBuracoDeck,
  createBuracoGame,
  discardCardFromHand,
  drawFromStock,
  evaluateBuracoMeld,
  getBuracoCardPoints,
  meldCardsFromHand,
  runBotTurn,
  takeDiscardPile,
  type BuracoMeld,
} from '../buraco/engine';
import {
  BLACKJACK_CONFIG,
  canDoubleDown,
  canSplitHand,
  createBlackjackGame,
  dealerShouldHit,
  doubleDownBlackjack,
  evaluateBlackjackHand,
  hitBlackjack,
  resolveBlackjackRound,
  splitBlackjackHand,
  standBlackjack,
  startBlackjackRound,
  type BlackjackState,
} from '../blackjack/engine';
import {
  applyHeartsPass,
  createHeartsGame,
  getHeartsCardPenalty,
  getLegalHeartsCards,
  getPassDirection,
  HEARTS_TARGET_SCORE,
  playHeartsCard,
  resolveHeartsMoonShot,
  type HeartsState,
} from '../hearts/engine';

function c(suit: CardSuit, rank: CardRank, id = `t-${suit}-${rank}`): PlayingCardData {
  return { id, suit, rank, faceUp: true };
}

describe('Buraco Aberto — Engine', () => {
  it('cria 2 baralhos com exatamente 104 cartas e IDs únicos d1-/d2-', () => {
    const deck = createBuracoDeck(42);
    expect(deck).toHaveLength(104);
    const ids = new Set(deck.map((card) => card.id));
    expect(ids.size).toBe(104);
    expect(deck.filter((card) => card.id.startsWith('d1-'))).toHaveLength(52);
    expect(deck.filter((card) => card.id.startsWith('d2-'))).toHaveLength(52);
  });

  it('distribui 11 cartas + 11 morto para cada lado, 1 no lixo e 59 no monte', () => {
    const state = createBuracoGame('normal', 1, 123);
    expect(state.playerHand).toHaveLength(11);
    expect(state.botHand).toHaveLength(11);
    expect(state.playerMorto).toHaveLength(11);
    expect(state.botMorto).toHaveLength(11);
    expect(state.discard).toHaveLength(1);
    expect(state.stock).toHaveLength(59);
  });

  it('valida sequências com Ás baixo, Ás alto, coringa 2 e rejeita inválidas', () => {
    // A-2-3 mesmo naipe -> válida e LIMPA
    const aceLow = evaluateBuracoMeld([c('hearts', 1), c('hearts', 2), c('hearts', 3)]);
    expect(aceLow.valid).toBe(true);
    expect(aceLow.hasWildcard).toBe(false);

    // Q-K-A mesmo naipe -> válida e LIMPA
    const aceHigh = evaluateBuracoMeld([c('spades', 12), c('spades', 13), c('spades', 1)]);
    expect(aceHigh.valid).toBe(true);
    expect(aceHigh.hasWildcard).toBe(false);
    expect(aceHigh.orderedCards.map((x) => x.rank)).toEqual([12, 13, 1]);

    // 5-6-2♦-8 de copas -> válida com coringa (SUJA)
    const withWild = evaluateBuracoMeld([
      c('hearts', 5),
      c('hearts', 6),
      c('diamonds', 2),
      c('hearts', 8),
    ]);
    expect(withWild.valid).toBe(true);
    expect(withWild.hasWildcard).toBe(true);
    expect(withWild.wildcardCardId).toBe('t-diamonds-2');

    // Dois 2 no mesmo jogo -> inválida
    const twoWilds = evaluateBuracoMeld([
      c('hearts', 5),
      c('diamonds', 2, 'w1'),
      c('clubs', 2, 'w2'),
      c('hearts', 8),
    ]);
    expect(twoWilds.valid).toBe(false);

    // Menos de 3 cartas -> inválida
    expect(evaluateBuracoMeld([c('clubs', 4), c('clubs', 5)]).valid).toBe(false);

    // Naipes misturados -> inválida
    expect(evaluateBuracoMeld([c('clubs', 4), c('spades', 5), c('clubs', 6)]).valid).toBe(false);

    // Lacuna dupla com apenas 1 coringa -> inválida
    expect(
      evaluateBuracoMeld([c('clubs', 3), c('diamonds', 2), c('clubs', 6)]).valid,
    ).toBe(false);
  });

  it('distingue canastra limpa (+200) e canastra suja (+100) e calcula pontuação', () => {
    const cleanCards = [1, 2, 3, 4, 5, 6, 7].map((r) => c('clubs', r as CardRank));
    const cleanEval = evaluateBuracoMeld(cleanCards);
    expect(cleanEval.valid).toBe(true);
    expect(cleanEval.isCanastra).toBe(true);
    expect(cleanEval.canastraType).toBe('clean');

    const dirtyCards = [
      c('clubs', 3),
      c('clubs', 4),
      c('diamonds', 2),
      c('clubs', 6),
      c('clubs', 7),
      c('clubs', 8),
      c('clubs', 9),
    ];
    const dirtyEval = evaluateBuracoMeld(dirtyCards);
    expect(dirtyEval.valid).toBe(true);
    expect(dirtyEval.isCanastra).toBe(true);
    expect(dirtyEval.canastraType).toBe('dirty');

    const melds: BuracoMeld[] = [
      {
        id: 'm1',
        owner: 'player',
        suit: 'clubs',
        cards: cleanEval.orderedCards,
        hasWildcard: false,
        wildcardCardId: null,
        isCanastra: true,
        canastraType: 'clean',
      },
      {
        id: 'm2',
        owner: 'player',
        suit: 'clubs',
        cards: dirtyEval.orderedCards,
        hasWildcard: true,
        wildcardCardId: dirtyEval.wildcardCardId,
        isCanastra: true,
        canastraType: 'dirty',
      },
    ];

    const leftover = [c('hearts', 1)]; // 15 pts
    const scoreWithBatida = calculateBuracoScore(melds, leftover, true, true);
    const expectedTable =
      cleanCards.reduce((s, x) => s + getBuracoCardPoints(x), 0) +
      dirtyCards.reduce((s, x) => s + getBuracoCardPoints(x), 0);

    expect(scoreWithBatida.cleanCanastras).toBe(1);
    expect(scoreWithBatida.dirtyCanastras).toBe(1);
    expect(scoreWithBatida.canastraPoints).toBe(300);
    expect(scoreWithBatida.batidaBonus).toBe(100);
    expect(scoreWithBatida.handPenalty).toBe(15);
    expect(scoreWithBatida.mortoPenalty).toBe(0);
    expect(scoreWithBatida.total).toBe(expectedTable + 300 + 100 - 15);

    const scoreNoMorto = calculateBuracoScore([], [], false, false);
    expect(scoreNoMorto.mortoPenalty).toBe(100);
    expect(scoreNoMorto.total).toBe(-100);
  });

  it('compra automaticamente o morto ao zerar a mão e bate com +100 quando já tem canastra', () => {
    const base = createBuracoGame('normal', 1, 99);
    const meld3 = [c('spades', 4, 'p4'), c('spades', 5, 'p5'), c('spades', 6, 'p6')];
    let state = {
      ...base,
      phase: 'play' as const,
      turn: 'player' as const,
      playerHand: meld3,
      playerTookMorto: false,
    };

    // Baixa tudo -> compra o morto automaticamente!
    const afterMorto = meldCardsFromHand(state, 'player', ['p4', 'p5', 'p6']);
    expect(afterMorto.ok).toBe(true);
    expect(afterMorto.state.playerTookMorto).toBe(true);
    expect(afterMorto.state.playerMorto).toHaveLength(0);
    expect(afterMorto.state.playerHand).toHaveLength(11);
    expect(afterMorto.state.phase).toBe('play');

    // Sem canastra após pegar o morto: não pode zerar a mão baixando jogo
    const noCanastraState = {
      ...afterMorto.state,
      playerHand: [c('hearts', 4, 'h4'), c('hearts', 5, 'h5'), c('hearts', 6, 'h6')],
      playerMelds: [],
    };
    const blocked = meldCardsFromHand(noCanastraState, 'player', ['h4', 'h5', 'h6']);
    expect(blocked.ok).toBe(false);

    // Com canastra pronta e já tendo pego o morto: ao zerar a mão, bate com +100!
    const canastraCards = [3, 4, 5, 6, 7, 8, 9].map((r) => c('diamonds', r as CardRank, `d${r}`));
    const readyToWin = {
      ...afterMorto.state,
      playerMelds: [
        {
          id: 'win-m',
          owner: 'player' as const,
          suit: 'diamonds' as const,
          cards: canastraCards,
          hasWildcard: false,
          wildcardCardId: null,
          isCanastra: true,
          canastraType: 'clean' as const,
        },
      ],
      playerHand: [c('diamonds', 10, 'd10')],
    };
    const batida = addCardsToMeld(readyToWin, 'player', 'win-m', ['d10']);
    expect(batida.ok).toBe(true);
    expect(batida.state.phase).toBe('game_over');
    expect(batida.state.batidaBy).toBe('player');
    expect(batida.state.playerScore.batidaBonus).toBe(100);
  });

  it('permite comprar do monte, pegar todo o lixo, descartar e executar turno do bot', () => {
    const start = createBuracoGame('hard', 1, 777);
    const drawn = drawFromStock(start, 'player');
    expect(drawn.ok).toBe(true);
    expect(drawn.state.playerHand).toHaveLength(12);

    const discardRes = discardCardFromHand(
      drawn.state,
      'player',
      drawn.state.playerHand[0].id,
    );
    expect(discardRes.ok).toBe(true);
    expect(discardRes.state.turn).toBe('bot');
    expect(discardRes.state.discard).toHaveLength(2);

    const afterBot = runBotTurn(discardRes.state);
    expect(afterBot.turn).toBe('player');

    const tookPile = takeDiscardPile(afterBot, 'player');
    expect(tookPile.ok).toBe(true);
    expect(tookPile.state.discard).toHaveLength(0);
  });
});

describe('Blackjack 21 — Engine & Play Store-Safe', () => {
  it('avalia mão suave, dura, estouro e Blackjack natural corretamente', () => {
    const soft17 = evaluateBlackjackHand([c('hearts', 1), c('spades', 6)]);
    expect(soft17).toEqual({
      value: 17,
      isSoft: true,
      isBlackjack: false,
      isBust: false,
      acesAsEleven: 1,
    });

    const hard17 = evaluateBlackjackHand([c('hearts', 1), c('spades', 6), c('clubs', 10)]);
    expect(hard17.value).toBe(17);
    expect(hard17.isSoft).toBe(false);

    const twoAces = evaluateBlackjackHand([c('hearts', 1), c('spades', 1)]);
    expect(twoAces.value).toBe(12);
    expect(twoAces.isSoft).toBe(true);

    const natural = evaluateBlackjackHand([c('hearts', 1), c('clubs', 13)]);
    expect(natural.isBlackjack).toBe(true);

    const split21 = evaluateBlackjackHand([c('hearts', 1), c('clubs', 13)], {
      fromSplit: true,
    });
    expect(split21.value).toBe(21);
    expect(split21.isBlackjack).toBe(false);

    const bust = evaluateBlackjackHand([c('hearts', 10), c('clubs', 9), c('spades', 5)]);
    expect(bust.isBust).toBe(true);
  });

  it('paga bônus de 1.5x no Blackjack natural', () => {
    const base = createBlackjackGame('easy', 1, 10);
    const forced: BlackjackState = {
      ...base,
      points: 80, // 20 já reservados
      phase: 'player_turn',
      playerHands: [
        {
          id: 'h1',
          cards: [c('spades', 1), c('hearts', 12)],
          risk: 20,
          fromSplit: false,
          doubled: false,
          standing: true,
          outcome: null,
          pointsReturned: 0,
          netDelta: 0,
        },
      ],
      dealerCards: [c('clubs', 10), c('diamonds', 8)],
      dealerRevealed: true,
    };

    const resolved = resolveBlackjackRound(forced);
    expect(resolved.playerHands[0].outcome).toBe('blackjack');
    expect(resolved.playerHands[0].netDelta).toBe(30); // 1.5 * 20
    expect(resolved.points).toBe(130); // 80 + 20 + 30
  });

  it('suporta Dobrar (Double) e Dividir (Split) corretamente', () => {
    const base = createBlackjackGame('normal', 1, 55);
    const pairState: BlackjackState = {
      ...base,
      points: 75, // 25 em risco
      phase: 'player_turn',
      playerHands: [
        {
          id: 'h0',
          cards: [c('hearts', 8), c('spades', 8)],
          risk: 25,
          fromSplit: false,
          doubled: false,
          standing: false,
          outcome: null,
          pointsReturned: 0,
          netDelta: 0,
        },
      ],
      dealerCards: [c('clubs', 6), c('diamonds', 10, 'd2')],
    };

    expect(canSplitHand(pairState)).toBe(true);
    expect(canDoubleDown(pairState)).toBe(true);

    const afterSplit = splitBlackjackHand(pairState);
    expect(afterSplit.playerHands).toHaveLength(2);
    expect(afterSplit.points).toBe(50);
    expect(afterSplit.playerHands[0].fromSplit).toBe(true);
    expect(afterSplit.playerHands[0].cards).toHaveLength(2);
    expect(afterSplit.playerHands[1].cards).toHaveLength(2);

    const afterDouble = doubleDownBlackjack(pairState);
    expect(afterDouble.playerHands[0].doubled).toBe(true);
    expect(afterDouble.playerHands[0].risk).toBe(50);
    expect(afterDouble.playerHands[0].cards).toHaveLength(3);
    expect(afterDouble.phase).toBe('round_over');
  });

  it('respeita regra do dealer (soft 17 em hard/extraHard vs stand em easy/normal)', () => {
    const soft17 = [c('spades', 1), c('diamonds', 6)];
    expect(dealerShouldHit(soft17, false)).toBe(false);
    expect(dealerShouldHit(soft17, true)).toBe(true);
    expect(dealerShouldHit([c('spades', 10), c('diamonds', 7)], true)).toBe(false);
    expect(dealerShouldHit([c('spades', 9), c('diamonds', 7)], false)).toBe(true);

    expect(BLACKJACK_CONFIG.easy.targetPoints).toBe(130);
    expect(BLACKJACK_CONFIG.normal.targetPoints).toBe(160);
    expect(BLACKJACK_CONFIG.hard.targetPoints).toBe(190);
    expect(BLACKJACK_CONFIG.extraHard.targetPoints).toBe(230);
    expect(BLACKJACK_CONFIG.hard.dealerHitsSoft17).toBe(true);
    expect(BLACKJACK_CONFIG.extraHard.dealerHitsSoft17).toBe(true);

    // Fluxo rápido start -> hit/stand
    const started = startBlackjackRound(createBlackjackGame('easy', 1, 999), 10);
    expect(started.phase === 'player_turn' || started.phase === 'round_over').toBe(true);
    if (started.phase === 'player_turn') {
      const stood = standBlackjack(started);
      expect(stood.phase).toBe('round_over');
    } else {
      const hitIgnored = hitBlackjack(started);
      expect(hitIgnored).toEqual(started);
    }
  });

  it('cumpre regra Play Store-Safe nas mensagens e rótulos do motor', () => {
    const initial = createBlackjackGame('normal', 1, 123);
    const started = startBlackjackRound(initial, 10);
    const messages = [initial.statusMessage, started.statusMessage].join(' ');
    const forbidden = [
      /\baposta[rs]?\b/i,
      /\bcassino\b/i,
      /\bcasino\b/i,
      /\bdinheiro\b/i,
      /\bR\$/,
      /\bd[oó]lar\b/i,
      /\bfichas pagas\b/i,
      /\bgamble\b/i,
      /\bbet(s|ting)?\b/i,
      /\bwager\b/i,
    ];
    for (const pattern of forbidden) {
      expect(messages).not.toMatch(pattern);
    }
    expect(initial.statusMessage).toContain('risco da rodada');
  });
});

describe('Copas (Hearts) — Engine', () => {
  it('distribui 52 cartas (13 por jogador) e alterna direção de passagem', () => {
    const state = createHeartsGame('normal', 1, 2025);
    expect(state.hands.map((h) => h.length)).toEqual([13, 13, 13, 13]);
    expect(getPassDirection(1)).toBe('left');
    expect(getPassDirection(2)).toBe('right');
    expect(getPassDirection(3)).toBe('across');
    expect(getPassDirection(4)).toBe('none');
    expect(HEARTS_TARGET_SCORE).toEqual({
      easy: 50,
      normal: 75,
      hard: 100,
      extraHard: 100,
    });

    const passIds = state.hands[0].slice(0, 3).map((x) => x.id);
    const passed = applyHeartsPass(state, passIds);
    expect(passed.ok).toBe(true);
    expect(passed.state.phase).toBe('playing');
    expect(passed.state.hands.map((h) => h.length)).toEqual([13, 13, 13, 13]);
    // Quem tem 2♣ abre a 1ª vaza obrigatoriamente
    const starterLegal = getLegalHeartsCards(passed.state, passed.state.turn);
    expect(starterLegal).toHaveLength(1);
    expect(starterLegal[0].suit).toBe('clubs');
    expect(starterLegal[0].rank).toBe(2);
  });

  it('impõe seguir naipe, quebra de Copas e proibição de pontos na 1ª vaza', () => {
    const base = createHeartsGame('hard', 1, 42);
    const state: HeartsState = {
      ...base,
      phase: 'playing',
      trickNumber: 2,
      turn: 0,
      heartsBroken: false,
      currentTrick: [],
      hands: [
        [c('hearts', 5), c('hearts', 9), c('spades', 4)],
        [c('clubs', 7)],
        [c('diamonds', 8)],
        [c('spades', 12)],
      ],
    };

    // Sem Copas quebradas, não pode abrir com ♥ se tiver outro naipe
    const leadLegal = getLegalHeartsCards(state, 0);
    expect(leadLegal.map((x) => x.suit)).toEqual(['spades']);

    // Só com ♥ na mão: pode abrir com ♥
    const onlyHearts: HeartsState = {
      ...state,
      hands: [[c('hearts', 5), c('hearts', 9)], [], [], []],
    };
    expect(getLegalHeartsCards(onlyHearts, 0)).toHaveLength(2);

    // Deve seguir o naipe puxado (paus)
    const followState: HeartsState = {
      ...state,
      currentTrick: [{ seat: 1, card: c('clubs', 7) }],
      hands: [[c('clubs', 10), c('hearts', 5), c('spades', 12)], [], [], []],
    };
    expect(getLegalHeartsCards(followState, 0).map((x) => x.suit)).toEqual(['clubs']);

    // 1ª vaza sem paus: não pode jogar ♥ nem Q♠ se tiver carta segura
    const trick1NoClubs: HeartsState = {
      ...state,
      trickNumber: 1,
      currentTrick: [{ seat: 1, card: c('clubs', 2) }],
      hands: [[c('hearts', 10), c('spades', 12), c('diamonds', 4)], [], [], []],
    };
    expect(getLegalHeartsCards(trick1NoClubs, 0).map((x) => x.suit)).toEqual(['diamonds']);
  });

  it('pontua ♥=+1, Q♠=+13 e aplica Atirar na Lua corretamente', () => {
    expect(getHeartsCardPenalty(c('hearts', 4))).toBe(1);
    expect(getHeartsCardPenalty(c('spades', 12))).toBe(13);
    expect(getHeartsCardPenalty(c('spades', 13))).toBe(0);
    expect(getHeartsCardPenalty(c('diamonds', 1))).toBe(0);

    const moon = resolveHeartsMoonShot([0, 26, 0, 0]);
    expect(moon.shotTheMoonBy).toBe(1);
    expect(moon.pointsAdded).toEqual([26, 0, 26, 26]);

    const normal = resolveHeartsMoonShot([5, 13, 4, 4]);
    expect(normal.shotTheMoonBy).toBeNull();
    expect(normal.pointsAdded).toEqual([5, 13, 4, 4]);
  });

  it('quebra Copas ao jogar ♥ e entrega penalidade da vaza ao vencedor correto', () => {
    const base = createHeartsGame('normal', 1, 7);
    let state: HeartsState = {
      ...base,
      phase: 'playing',
      trickNumber: 2,
      turn: 0,
      heartsBroken: false,
      currentTrick: [],
      hands: [
        [c('clubs', 5), c('diamonds', 3)],
        [c('clubs', 1), c('diamonds', 4)], // A♣ vence a vaza!
        [c('hearts', 9), c('diamonds', 5)], // quebra Copas (+1)
        [c('spades', 12), c('diamonds', 6)], // Q♠ (+13)
      ],
    };

    state = playHeartsCard(state, 0, 't-clubs-5').state;
    state = playHeartsCard(state, 1, 't-clubs-1').state;
    expect(state.heartsBroken).toBe(false);

    state = playHeartsCard(state, 2, 't-hearts-9').state;
    expect(state.heartsBroken).toBe(true);

    state = playHeartsCard(state, 3, 't-spades-12').state;
    expect(state.lastTrickWinner).toBe(1);
    expect(state.roundPoints).toEqual([0, 14, 0, 0]);
  });
});
