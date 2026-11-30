import { describe, expect, it } from 'vitest';
import {
  ARROW_INK_COLOR,
  canArrowEscape,
  countFreeArrows,
  generateArrowsLevel,
  getGridDimensionsForDifficulty,
  getGridSizeForDifficulty,
  getHintArrow,
  pointKey,
  solveArrows,
  type ArrowEntity,
} from '../arrows/engine';
import { getArrowRaySegment, getArrowTrack, sampleTrackSlice } from '../arrows/pathAnimation';

describe('Remova as Setas — Engine v2 (10x10 a 25x25, 100% preenchido, linhas pretas)', () => {
  it('gera grades exatas 10x10, 15x15, 20x20 e 25x25 com 100% de ocupação e solvabilidade', () => {
    const expectedSizes = {
      easy: 10,
      normal: 15,
      hard: 20,
      extraHard: 25,
    } as const;

    const avgFreeByDiff: Record<string, number> = {};

    for (const diff of ['easy', 'normal', 'hard', 'extraHard'] as const) {
      const expected = expectedSizes[diff];
      expect(getGridSizeForDifficulty(diff)).toBe(expected);

      let freeSum = 0;
      const sampleLevels = 4;

      for (let level = 1; level <= sampleLevels; level += 1) {
        const data = generateArrowsLevel(diff, level);
        expect(data.cols).toBe(expected);
        expect(data.rows).toBe(expected);
        expect(data.totalCells).toBe(expected * expected);

        const seen = new Set<string>();
        for (const arrow of data.arrows) {
          expect(arrow.color).toBe(ARROW_INK_COLOR);
          expect(arrow.cells.length).toBeGreaterThanOrEqual(2);
          for (const cell of arrow.cells) {
            expect(cell.x).toBeGreaterThanOrEqual(0);
            expect(cell.x).toBeLessThan(expected);
            expect(cell.y).toBeGreaterThanOrEqual(0);
            expect(cell.y).toBeLessThan(expected);
            const k = pointKey(cell);
            expect(seen.has(k)).toBe(false);
            seen.add(k);
          }
        }

        // 100% de todos os pontos originais da grade devem estar ocupados
        expect(seen.size).toBe(expected * expected);

        const solved = solveArrows(data.arrows, data.cols, data.rows);
        expect(solved.solvable).toBe(true);
        expect(solved.order.length).toBe(data.arrows.length);

        freeSum += countFreeArrows(data.arrows, data.cols, data.rows);
      }

      avgFreeByDiff[diff] = freeSum / sampleLevels;
    }

    // Possibilidades livres devem ser mais restritas conforme sobe a dificuldade
    expect(avgFreeByDiff.easy).toBeGreaterThan(avgFreeByDiff.normal);
    expect(avgFreeByDiff.normal).toBeGreaterThanOrEqual(avgFreeByDiff.hard);
    expect(avgFreeByDiff.hard).toBeGreaterThanOrEqual(avgFreeByDiff.extraHard);
  });

  it('detecta bloqueio por outra seta e auto-bloqueio em formato U', () => {
    const arrows: ArrowEntity[] = [
      {
        id: 'a1',
        cells: [{ x: 0, y: 1 }, { x: 1, y: 1 }],
        dir: 'right',
        color: ARROW_INK_COLOR,
      },
      {
        id: 'a2',
        cells: [{ x: 3, y: 2 }, { x: 3, y: 1 }],
        dir: 'up',
        color: ARROW_INK_COLOR,
      },
    ];

    expect(canArrowEscape(arrows[0], arrows, 10, 10).canEscape).toBe(false);
    expect(canArrowEscape(arrows[1], arrows, 10, 10).canEscape).toBe(true);

    const selfBlocked: ArrowEntity = {
      id: 'self',
      cells: [
        { x: 1, y: 1 },
        { x: 2, y: 1 },
        { x: 2, y: 2 },
        { x: 1, y: 2 },
      ],
      dir: 'up',
      color: ARROW_INK_COLOR,
    };
    expect(canArrowEscape(selfBlocked, [selfBlocked], 10, 10).canEscape).toBe(false);
  });

  it('retorna dica válida e anima a seta seguindo o trilho de pontos originais', () => {
    const data = generateArrowsLevel('normal', 2);
    const hintId = getHintArrow(data.arrows, data.cols, data.rows);
    expect(hintId).not.toBeNull();
    const arrow = data.arrows.find((a) => a.id === hintId)!;
    expect(canArrowEscape(arrow, data.arrows, data.cols, data.rows).canEscape).toBe(true);

    // Testa animação em trilho para uma seta em L: (1,3) -> (1,2) -> (2,2) saindo para direita
    const lCells = [
      { x: 1, y: 3 },
      { x: 1, y: 2 },
      { x: 2, y: 2 },
    ];
    const track = getArrowTrack(lCells, 'right', 10, 10);
    // Comprimento da seta = 2 unidades; após andar 1.0 unidade, a cauda está na dobra (1.5, 2.5) e a ponta em (3.5, 2.5)
    const mid = sampleTrackSlice(track, 1.0, 2.0);
    expect(mid.points[0].x).toBeCloseTo(1.5, 5);
    expect(mid.points[0].y).toBeCloseTo(2.5, 5);
    expect(mid.head.x).toBeCloseTo(3.5, 5);
    expect(mid.head.y).toBeCloseTo(2.5, 5);
    expect(mid.headDir.x).toBeCloseTo(1, 5);
    expect(mid.headDir.y).toBeCloseTo(0, 5);
  });

  it('calcula segmento de raio até a borda para as 4 direções do botão Grade (#)', () => {
    const rightRay = getArrowRaySegment({ cells: [{ x: 2, y: 3 }], dir: 'right' }, 10, 10);
    expect(rightRay).toEqual({ x1: 2.5, y1: 3.5, x2: 10, y2: 3.5 });

    const leftRay = getArrowRaySegment({ cells: [{ x: 4, y: 1 }], dir: 'left' }, 10, 10);
    expect(leftRay).toEqual({ x1: 4.5, y1: 1.5, x2: 0, y2: 1.5 });

    const upRay = getArrowRaySegment({ cells: [{ x: 5, y: 7 }], dir: 'up' }, 15, 15);
    expect(upRay).toEqual({ x1: 5.5, y1: 7.5, x2: 5.5, y2: 0 });

    const downRay = getArrowRaySegment({ cells: [{ x: 8, y: 2 }], dir: 'down' }, 20, 20);
    expect(downRay).toEqual({ x1: 8.5, y1: 2.5, x2: 8.5, y2: 20 });
  });

  it('gera grades Retrato Mobile (10x15, 12x18, 15x22, 18x26) com 100% de ocupação e solvabilidade', () => {
    const portraitDims = {
      easy: { cols: 10, rows: 15 },
      normal: { cols: 12, rows: 18 },
      hard: { cols: 15, rows: 22 },
      extraHard: { cols: 18, rows: 26 },
    } as const;

    for (const diff of ['easy', 'normal', 'hard', 'extraHard'] as const) {
      const dims = getGridDimensionsForDifficulty(diff, 'portrait');
      expect(dims).toEqual(portraitDims[diff]);

      const data = generateArrowsLevel(diff, 1, 'portrait');
      expect(data.cols).toBe(dims.cols);
      expect(data.rows).toBe(dims.rows);
      expect(data.totalCells).toBe(dims.cols * dims.rows);

      const seen = new Set<string>();
      for (const arrow of data.arrows) {
        for (const c of arrow.cells) {
          expect(c.x).toBeGreaterThanOrEqual(0);
          expect(c.x).toBeLessThan(dims.cols);
          expect(c.y).toBeGreaterThanOrEqual(0);
          expect(c.y).toBeLessThan(dims.rows);
          seen.add(pointKey(c));
        }
      }
      expect(seen.size).toBe(dims.cols * dims.rows);
      expect(solveArrows(data.arrows, data.cols, data.rows).solvable).toBe(true);
    }
  });
});
