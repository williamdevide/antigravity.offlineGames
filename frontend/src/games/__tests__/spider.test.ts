import { describe, expect, it } from 'vitest';
import {
  createSpiderGame,
  dealFromStock,
  isValidRun,
  moveCards,
  undoSpiderMove,
  type SpiderCard,
} from '../spider/engine';

describe('Paciência Spider — Engine Cassino (4 Níveis e 5–8 Montes)', () => {
  it('distribui exatamente 52 cartas com montes decrescentes (8 → 7 → 6 → 5) por dificuldade', () => {
    const expected = {
      easy: { cols: 8, batches: 3, tableau: 28, stock: 24, uniqueSuits: 1 },
      normal: { cols: 7, batches: 3, tableau: 31, stock: 21, uniqueSuits: 2 },
      hard: { cols: 6, batches: 4, tableau: 28, stock: 24, uniqueSuits: 3 },
      extraHard: { cols: 5, batches: 5, tableau: 27, stock: 25, uniqueSuits: 4 },
    } as const;

    for (const diff of ['easy', 'normal', 'hard', 'extraHard'] as const) {
      const state = createSpiderGame(diff, 1);
      expect(state.columns.length).toBe(expected[diff].cols);
      expect(state.stock.length).toBe(expected[diff].batches);

      const tableauCards = state.columns.flat();
      const stockCards = state.stock.flat();
      expect(tableauCards.length).toBe(expected[diff].tableau);
      expect(stockCards.length).toBe(expected[diff].stock);
      expect(tableauCards.length + stockCards.length).toBe(52);

      const suitsPresent = new Set([...tableauCards, ...stockCards].map((c) => c.suit));
      expect(suitsPresent.size).toBe(expected[diff].uniqueSuits);
    }
  });

  it('valida sequências do mesmo naipe e recolhe K→A completo', () => {
    const state = createSpiderGame('easy', 1);
    const fullRun: SpiderCard[] = Array.from({ length: 12 }, (_, idx) => ({
      id: `test-${13 - idx}`,
      suit: 'spades',
      rank: 13 - idx, // K até 2
      faceUp: true,
    }));
    const aceCard: SpiderCard = {
      id: 'test-1',
      suit: 'spades',
      rank: 1,
      faceUp: true,
    };

    state.columns[0] = fullRun;
    state.columns[1] = [aceCard];

    expect(isValidRun(state.columns[0], 0)).toBe(true);
    const res = moveCards(state, 1, 0, 0);
    expect(res.moved).toBe(true);
    expect(res.sequenceCompleted).toBe(true);
    expect(res.state.completedSuits).toEqual(['spades']);
    expect(res.state.columns[0].length).toBe(0);
  });

  it('distribui 1 carta por coluna do monte e suporta Desfazer contabilizando movimento', () => {
    const state = createSpiderGame('easy', 2);
    const dealt = dealFromStock(state);
    expect(dealt.ok).toBe(true);
    expect(dealt.state.stock.length).toBe(2);
    expect(dealt.state.moves).toBe(1);

    const undone = undoSpiderMove(dealt.state);
    expect(undone.undone).toBe(true);
    expect(undone.state.stock.length).toBe(3);
    expect(undone.state.moves).toBe(2);

    const extra = createSpiderGame('extraHard', 1);
    const extraDealt = dealFromStock(extra);
    expect(extraDealt.ok).toBe(true);
    expect(extraDealt.state.stock.length).toBe(4);
    expect(extraDealt.state.columns.flat().length).toBe(32);
  });
});
