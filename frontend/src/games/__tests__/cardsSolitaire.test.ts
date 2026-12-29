import { describe, expect, it } from 'vitest';
import type { CardRank, CardSuit, PlayingCardData } from '../shared/cardEngine';
import {
  autoSendToKlondikeFoundation,
  canAutoCompleteKlondike,
  createKlondikeGame,
  drawKlondikeStock,
  getKlondikeHint,
  isKlondikeWon,
  moveKlondikeCards,
  stepAutoCompleteKlondike,
  undoKlondikeMove,
} from '../klondike/engine';
import {
  autoSendSafeFreeCellStep,
  canAutoCompleteFreeCell,
  createFreeCellGame,
  getFreeCellHint,
  getMaxSupermoveCount,
  isFreeCellWon,
  moveFreeCellCards,
  stepAutoCompleteFreeCell,
  undoFreeCellMove,
} from '../freecell/engine';
import {
  canPairPyramidTargets,
  canRemovePyramidKing,
  createPyramidGame,
  drawPyramidStock,
  getPyramidHint,
  getRemainingPyramidCards,
  isPyramidCardExposed,
  isPyramidWon,
  removePyramidKing,
  removePyramidPair,
  undoPyramidMove,
} from '../pyramid/engine';

function makeCard(suit: CardSuit, rank: CardRank, faceUp = true): PlayingCardData {
  return { id: `${suit}-${rank}`, suit, rank, faceUp };
}

describe('Paciência Klondike — Engine', () => {
  it('distribui 52 cartas únicas (7 colunas 1..7 + 24 no monte) e aplica compra 1/3 por dificuldade', () => {
    const easy = createKlondikeGame('easy', 1);
    const normal = createKlondikeGame('normal', 1);
    const hard = createKlondikeGame('hard', 1);
    const extraHard = createKlondikeGame('extraHard', 1);

    expect(easy.drawCount).toBe(1);
    expect(normal.drawCount).toBe(1);
    expect(hard.drawCount).toBe(3);
    expect(extraHard.drawCount).toBe(3);

    expect(easy.columns.map((c) => c.length)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(easy.stock.length).toBe(24);
    expect(easy.waste.length).toBe(0);

    // Apenas a carta do topo de cada coluna começa virada para cima
    for (let col = 0; col < 7; col += 1) {
      easy.columns[col].forEach((card, idx) => {
        expect(card.faceUp).toBe(idx === col);
      });
    }

    const allIds = new Set([...easy.columns.flat(), ...easy.stock].map((c) => c.id));
    expect(allIds.size).toBe(52);
  });

  it('compra 1 ou 3 cartas do monte, recicla o descarte e respeita Undo', () => {
    const easy = createKlondikeGame('easy', 2);
    const d1 = drawKlondikeStock(easy);
    expect(d1.ok).toBe(true);
    expect(d1.state.stock.length).toBe(23);
    expect(d1.state.waste.length).toBe(1);
    expect(d1.state.waste[0].faceUp).toBe(true);

    const undone = undoKlondikeMove(d1.state);
    expect(undone.undone).toBe(true);
    expect(undone.state.stock.length).toBe(24);
    expect(undone.state.waste.length).toBe(0);

    let hard = createKlondikeGame('hard', 2);
    const h1 = drawKlondikeStock(hard);
    expect(h1.ok).toBe(true);
    expect(h1.state.waste.length).toBe(3);
    expect(h1.state.stock.length).toBe(21);

    // Esvazia o monte e recicla
    hard = h1.state;
    while (hard.stock.length > 0) {
      hard = drawKlondikeStock(hard).state;
    }
    expect(hard.waste.length).toBe(24);
    const recycled = drawKlondikeStock(hard);
    expect(recycled.ok).toBe(true);
    expect(recycled.recycled).toBe(true);
    expect(recycled.state.stock.length).toBe(24);
    expect(recycled.state.waste.length).toBe(0);
  });

  it('valida regras de cores alternadas, Rei em coluna vazia, virada automática e fundação', () => {
    const state = createKlondikeGame('easy', 1);
    state.columns = [
      [makeCard('clubs', 5, false), makeCard('hearts', 8, true)],
      [makeCard('spades', 9, true)],
      [],
      [makeCard('diamonds', 13, true)],
      [makeCard('spades', 1, true)],
      [],
      [],
    ];
    state.stock = [];
    state.waste = [];
    state.foundations = [[], [], [], []];

    // 8♥ sobre 9♠ é válido e vira a carta oculta 5♣
    const move1 = moveKlondikeCards(
      state,
      { zone: 'tableau', col: 0, cardIndex: 1 },
      { zone: 'tableau', col: 1 },
    );
    expect(move1.moved).toBe(true);
    expect(move1.flippedCard).toBe(true);
    expect(move1.state.columns[0][0].faceUp).toBe(true);

    // Carta não-Rei não entra em coluna vazia
    const invalidEmpty = moveKlondikeCards(
      move1.state,
      { zone: 'tableau', col: 0, cardIndex: 0 },
      { zone: 'tableau', col: 2 },
    );
    expect(invalidEmpty.moved).toBe(false);

    // Rei entra em coluna vazia
    const validKing = moveKlondikeCards(
      move1.state,
      { zone: 'tableau', col: 3, cardIndex: 0 },
      { zone: 'tableau', col: 2 },
    );
    expect(validKing.moved).toBe(true);

    // Antes de subir o Ás, há dica real para enviá-lo à fundação
    expect(getKlondikeHint(validKing.state)).not.toBeNull();

    // Ás sobe automaticamente para fundação
    const autoAce = autoSendToKlondikeFoundation(validKing.state, {
      zone: 'tableau',
      col: 4,
      cardIndex: 0,
    });
    expect(autoAce.moved).toBe(true);
    expect(autoAce.state.foundations[0].length).toBe(1);
  });

  it('auto-completa toda a partida quando todas as cartas estão abertas', () => {
    const state = createKlondikeGame('easy', 1);
    const suits: CardSuit[] = ['spades', 'hearts', 'diamonds', 'clubs'];
    state.stock = [];
    state.waste = [];
    state.foundations = [[], [], [], []];
    state.columns = [[], [], [], [], [], [], []];

    suits.forEach((suit, sIdx) => {
      for (let r = 13; r >= 1; r -= 1) {
        state.columns[sIdx].push(makeCard(suit, r as CardRank, true));
      }
    });

    expect(canAutoCompleteKlondike(state)).toBe(true);
    let curr = state;
    for (let i = 0; i < 60 && !isKlondikeWon(curr); i += 1) {
      const step = stepAutoCompleteKlondike(curr);
      if (!step.moved) break;
      curr = step.state;
    }
    expect(isKlondikeWon(curr)).toBe(true);
  });
});

describe('FreeCell — Engine', () => {
  it('distribui todas as 52 cartas abertas em 8 colunas (4×7 + 4×6) com 4 células livres', () => {
    for (const diff of ['easy', 'normal', 'hard', 'extraHard'] as const) {
      const state = createFreeCellGame(diff, 1);
      expect(state.columns.map((c) => c.length)).toEqual([7, 7, 7, 7, 6, 6, 6, 6]);
      expect(state.freeCells).toEqual([null, null, null, null]);
      expect(state.foundations).toEqual([[], [], [], []]);
      const all = state.columns.flat();
      expect(all.length).toBe(52);
      expect(all.every((c) => c.faceUp)).toBe(true);
      expect(new Set(all.map((c) => c.id)).size).toBe(52);
    }
  });

  it('calcula exatamente a fórmula oficial de Supermove (1 + célulasLivres) * 2^(colunasVazias)', () => {
    const state = createFreeCellGame('normal', 1);
    // 4 células livres, 0 colunas vazias → (1 + 4) * 2^0 = 5
    expect(getMaxSupermoveCount(state, false)).toBe(5);

    // 4 células livres, 1 coluna vazia → 10 para coluna ocupada, 5 para a própria coluna vazia
    state.columns[7] = [];
    expect(getMaxSupermoveCount(state, false)).toBe(10);
    expect(getMaxSupermoveCount(state, true)).toBe(5);

    // 2 células livres, 2 colunas vazias → (1 + 2) * 2^2 = 12 (ocupada) / 6 (vazia)
    state.freeCells[0] = makeCard('spades', 10);
    state.freeCells[1] = makeCard('hearts', 10);
    state.columns[6] = [];
    expect(getMaxSupermoveCount(state, false)).toBe(12);
    expect(getMaxSupermoveCount(state, true)).toBe(6);

    // 0 células livres, 0 colunas vazias → 1
    const tight = createFreeCellGame('normal', 2);
    tight.freeCells = [
      makeCard('spades', 2),
      makeCard('hearts', 2),
      makeCard('clubs', 2),
      makeCard('diamonds', 2),
    ];
    expect(getMaxSupermoveCount(tight, false)).toBe(1);
  });

  it('executa supermove válido, bloqueia acima do limite, suporta Auto-Subir, Auto-Completar e Undo', () => {
    const state = createFreeCellGame('normal', 1);
    state.freeCells = [makeCard('clubs', 12), makeCard('diamonds', 12), makeCard('spades', 12), null]; // 1 livre -> max 2
    state.foundations = [[], [], [], []];
    state.columns = [
      [makeCard('spades', 6), makeCard('hearts', 5), makeCard('clubs', 4)], // run de 3
      [makeCard('diamonds', 7)],
      [makeCard('spades', 1)],
      [makeCard('hearts', 10)],
      [makeCard('clubs', 10)],
      [makeCard('diamonds', 10)],
      [makeCard('spades', 10)],
      [makeCard('hearts', 9)],
    ];

    // Mover 3 cartas com limite 2 deve falhar
    const tooBig = moveFreeCellCards(
      state,
      { zone: 'tableau', col: 0, cardIndex: 0 },
      { zone: 'tableau', col: 1 },
    );
    expect(tooBig.moved).toBe(false);

    // Liberar mais uma célula livre → limite sobe para 3 → agora deve permitir!
    state.freeCells[2] = null;
    const validSuper = moveFreeCellCards(
      state,
      { zone: 'tableau', col: 0, cardIndex: 0 },
      { zone: 'tableau', col: 1 },
    );
    expect(validSuper.moved).toBe(true);
    expect(validSuper.state.columns[1].length).toBe(4);
    expect(validSuper.state.columns[0].length).toBe(0);

    // Undo restaura tudo
    const undone = undoFreeCellMove(validSuper.state);
    expect(undone.undone).toBe(true);
    expect(undone.state.columns[0].length).toBe(3);

    // Auto-subir seguro envia o Ás de espadas para fundação
    const safe = autoSendSafeFreeCellStep(undone.state);
    expect(safe.moved).toBe(true);
    expect(safe.state.foundations[0][0].rank).toBe(1);
    expect(getFreeCellHint(safe.state)).not.toBeNull();

    // Auto-completar com todas as 4 pilhas ordenadas K→A
    const endState = createFreeCellGame('easy', 1);
    const suits: CardSuit[] = ['spades', 'hearts', 'diamonds', 'clubs'];
    endState.freeCells = [null, null, null, null];
    endState.foundations = [[], [], [], []];
    endState.columns = [[], [], [], [], [], [], [], []];
    suits.forEach((suit, idx) => {
      for (let r = 13; r >= 1; r -= 1) {
        endState.columns[idx].push(makeCard(suit, r as CardRank));
      }
    });
    expect(canAutoCompleteFreeCell(endState)).toBe(true);
    let curr = endState;
    for (let i = 0; i < 60 && !isFreeCellWon(curr); i += 1) {
      const step = stepAutoCompleteFreeCell(curr);
      if (!step.moved) break;
      curr = step.state;
    }
    expect(isFreeCellWon(curr)).toBe(true);
  });
});

describe('Paciência Pirâmide — Engine', () => {
  it('distribui 28 cartas na pirâmide (7 linhas) + 24 no monte e aplica reciclagens por dificuldade', () => {
    const easy = createPyramidGame('easy', 1);
    const normal = createPyramidGame('normal', 1);
    const hard = createPyramidGame('hard', 1);
    const extraHard = createPyramidGame('extraHard', 1);

    expect(easy.maxRecycles).toBe(4);
    expect(normal.maxRecycles).toBe(3);
    expect(hard.maxRecycles).toBe(2);
    expect(extraHard.maxRecycles).toBe(1);

    expect(easy.pyramid.map((r) => r.length)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(getRemainingPyramidCards(easy)).toBe(28);
    expect(easy.stock.length).toBe(24);
    expect(easy.waste.length).toBe(0);

    const allIds = new Set([...easy.pyramid.flat().filter(Boolean).map((c) => c!.id), ...easy.stock.map((c) => c.id)]);
    expect(allIds.size).toBe(52);
  });

  it('remove Rei com 1 toque, remove pares que somam 13, respeita cobertura e detecta vitória', () => {
    const state = createPyramidGame('hard', 1);
    // Monta cenário controlado com 3 cartas finais na pirâmide (linhas 0 e 1)
    state.pyramid = Array.from({ length: 7 }, (_, r) => Array(r + 1).fill(null));
    state.pyramid[0][0] = makeCard('spades', 13); // Rei coberto pelas duas de baixo
    state.pyramid[1][0] = makeCard('hearts', 6);
    state.pyramid[1][1] = makeCard('clubs', 7);
    state.stock = [makeCard('diamonds', 10)];
    state.waste = [makeCard('spades', 3)];

    // Linha 0 está coberta por (1,0) e (1,1)
    expect(isPyramidCardExposed(state.pyramid, 0, 0)).toBe(false);
    expect(canRemovePyramidKing(state, { zone: 'pyramid', row: 0, col: 0 })).toBe(false);

    // (1,0) [6] + (1,1) [7] = 13 → par válido!
    expect(
      canPairPyramidTargets(
        state,
        { zone: 'pyramid', row: 1, col: 0 },
        { zone: 'pyramid', row: 1, col: 1 },
      ),
    ).toBe(true);

    // Compra [10] + Descarte [3] = 13 também é par válido!
    expect(canPairPyramidTargets(state, { zone: 'stock' }, { zone: 'waste' })).toBe(true);

    const pairRes = removePyramidPair(
      state,
      { zone: 'pyramid', row: 1, col: 0 },
      { zone: 'pyramid', row: 1, col: 1 },
    );
    expect(pairRes.removed).toBe(true);
    expect(pairRes.clearedRow).toBe(true);
    expect(isPyramidCardExposed(pairRes.state.pyramid, 0, 0)).toBe(true);
    expect(getPyramidHint(pairRes.state)).toEqual({
      type: 'king',
      target: { zone: 'pyramid', row: 0, col: 0 },
    });

    // Agora o Rei (0,0) está exposto e sai com 1 toque, vencendo a partida!
    const kingRes = removePyramidKing(pairRes.state, { zone: 'pyramid', row: 0, col: 0 });
    expect(kingRes.removed).toBe(true);
    expect(isPyramidWon(kingRes.state)).toBe(true);

    // Undo reverte a remoção do Rei
    const undone = undoPyramidMove(kingRes.state);
    expect(undone.undone).toBe(true);
    expect(isPyramidWon(undone.state)).toBe(false);
    expect(getRemainingPyramidCards(undone.state)).toBe(1);
  });

  it('limita a reciclagem do monte no modo extraHard (1×)', () => {
    let state = createPyramidGame('extraHard', 3);
    // Compra todas as 24 cartas
    for (let i = 0; i < 24; i += 1) {
      const d = drawPyramidStock(state);
      expect(d.ok).toBe(true);
      state = d.state;
    }
    expect(state.stock.length).toBe(0);
    expect(state.waste.length).toBe(24);

    // 1ª reciclagem permitida
    const r1 = drawPyramidStock(state);
    expect(r1.ok).toBe(true);
    expect(r1.recycled).toBe(true);
    state = r1.state;

    // Esvazia novamente
    for (let i = 0; i < 24; i += 1) {
      state = drawPyramidStock(state).state;
    }

    // 2ª reciclagem deve ser bloqueada no extraHard
    const r2 = drawPyramidStock(state);
    expect(r2.ok).toBe(false);
    expect(r2.reason).toBe('recycle_limit');
  });
});
