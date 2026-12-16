import { describe, expect, it } from 'vitest';
import {
  applyPour,
  findNextColorSortMove,
  generateColorSortLevel,
  isColorSortSolved,
  TUBE_CAPACITY,
} from '../colorsort/engine';

describe('Ordene as Cores — Geração, Despejo e Solver', () => {
  it('gera níveis válidos com contagem exata de cores e tubos vazios nas 4 dificuldades', () => {
    const expectedColors = { easy: 4, normal: 6, hard: 8, extraHard: 10 } as const;
    for (const diff of ['easy', 'normal', 'hard', 'extraHard'] as const) {
      const lvl = generateColorSortLevel(diff, 1);
      expect(lvl.colorCount).toBe(expectedColors[diff]);
      expect(lvl.tubes.length).toBe(expectedColors[diff] + 2);
      expect(isColorSortSolved(lvl.tubes)).toBe(false);
      expect(findNextColorSortMove(lvl.tubes)).not.toBeNull();

      const freq = new Map<number, number>();
      for (const tube of lvl.tubes) {
        for (const c of tube) {
          freq.set(c, (freq.get(c) ?? 0) + 1);
        }
      }
      for (let c = 0; c < lvl.colorCount; c += 1) {
        expect(freq.get(c)).toBe(TUBE_CAPACITY);
      }
    }
  });

  it('despeja bloco contínuo de mesma cor e detecta vitória', () => {
    const tubes = [
      [0, 1, 1],
      [1, 1],
      [],
    ];
    // Despeja os dois 1s do tubo 0 para o tubo 1
    const res = applyPour(tubes, 0, 1);
    expect(res).not.toBeNull();
    expect(res!.movedCount).toBe(2);
    expect(res!.tubes[0]).toEqual([0]);
    expect(res!.tubes[1]).toEqual([1, 1, 1, 1]);
    expect(isColorSortSolved([[0, 0, 0, 0], [1, 1, 1, 1], []])).toBe(true);
  });
});
