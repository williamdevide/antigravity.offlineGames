import { describe, expect, it } from 'vitest';
import {
  applyPour,
  applyPourState,
  canPourInState,
  findNextColorSortMove,
  findNextColorSortMoveState,
  generateColorSortLevel,
  getTubeRowsForLayout,
  isColorSortSolved,
  isColorSortStateSolved,
  isLayerHidden,
  TUBE_CAPACITY,
  type ColorSortState,
} from '../colorsort/engine';
import { audioEngine } from '../../utils/audio';

describe('Ordene as Cores — Geração, Especiais, Solver e Áudio Líquido', () => {
  it('gera níveis válidos com contagem exata de cores e tubos vazios nas 4 dificuldades', () => {
    const expectedColors = { easy: 4, normal: 6, hard: 8, extraHard: 10 } as const;
    for (const diff of ['easy', 'normal', 'hard', 'extraHard'] as const) {
      const lvl = generateColorSortLevel(diff, 1);
      expect(lvl.colorCount).toBe(expectedColors[diff]);
      expect(lvl.tubes.length).toBe(expectedColors[diff] + 2);
      expect(lvl.specials).toHaveLength(lvl.tubes.length);
      expect(isColorSortSolved(lvl.tubes)).toBe(false);
      expect(findNextColorSortMoveState(lvl)).not.toBeNull();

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

  it('varia layouts, quantidades de tubos e introduz mecânicas especiais progressivas', () => {
    const easyL1 = generateColorSortLevel('easy', 1);
    const easyL3 = generateColorSortLevel('easy', 3);
    const hardL1 = generateColorSortLevel('hard', 1);
    const extraL1 = generateColorSortLevel('extraHard', 1);

    expect(easyL1.activeMechanics).toHaveLength(0);
    expect(easyL3.activeMechanics.length).toBeGreaterThan(0);
    expect(hardL1.activeMechanics.length).toBeGreaterThan(0);
    expect(extraL1.activeMechanics.length).toBeGreaterThan(0);

    const rowsPyramid = getTubeRowsForLayout(8, 'pyramid');
    expect(rowsPyramid.rowIndices).toHaveLength(2);
    const rowsTriple = getTubeRowsForLayout(12, 'lab-triple');
    expect(rowsTriple.rowIndices).toHaveLength(3);
  });

  it('executa todas as 5 mecânicas especiais: oculto (?), pano, gelo, cor exclusiva e cadeado', () => {
    const customState: ColorSortState = {
      colorCount: 3,
      layout: 'single-shelf',
      activeMechanics: ['Blocos Ocultos (?)', 'Pano Protetor', 'Tubo Congelado', 'Cor Exclusiva', 'Cadeado de Cor'],
      extraTubeUsed: false,
      totalPours: 0,
      tubes: [
        [0, 0, 0],        // 0: 3 cor 0 (despejar o 4º completa a cor 0!)
        [1, 0],           // 1: camada 0 oculta ('?'), camada 1 = cor 0 visível
        [2, 2, 2, 2],     // 2: pano aguardando 1 tubo completo
        [1, 1, 1],        // 3: congelado por 1 despejo
        [2, 2, 2, 2],     // 4: trancado com cadeado chave cor 0
        [],               // 5: restrito à cor 1
      ],
      specials: [
        {},
        { hiddenBelow: 1 },
        { clothUnlockAt: 1 },
        { frozenMovesLeft: 1 },
        { lockedKeyColor: 0 },
        { restrictedColor: 1 },
      ],
    };

    // Tubo 5 restrito à cor 1 não aceita cor 0 do tubo 0
    expect(canPourInState(customState, 0, 5)).toBe(false);
    // Tubos bloqueados (2=pano, 3=gelo, 4=cadeado) não podem despejar ainda
    expect(canPourInState(customState, 2, 5)).toBe(false);
    expect(canPourInState(customState, 3, 5)).toBe(false);
    expect(canPourInState(customState, 4, 5)).toBe(false);

    // Tubo 1 tem camada inferior oculta (?) mas topo visível = cor 0
    expect(isLayerHidden(customState, 1, 0)).toBe(true);
    expect(isLayerHidden(customState, 1, 1)).toBe(false);

    // Despeja cor 0 do tubo 1 para o tubo 0 -> completa cor 0!
    // Resultado esperado: revela (?) no tubo 1, derrete gelo no tubo 3, remove pano no tubo 2 e abre cadeado no tubo 4!
    const outcome = applyPourState(customState, 1, 0)!;
    expect(outcome).not.toBeNull();
    expect(outcome.movedCount).toBe(1);
    expect(outcome.completedTube).toBe(true);
    expect(outcome.revealedMystery).toContain(1);
    expect(outcome.meltedIce).toContain(3);
    expect(outcome.unlockedCloth).toContain(2);
    expect(outcome.unlockedLock).toContain(4);
    expect(isColorSortStateSolved(outcome.state)).toBe(false);
    expect(canPourInState(outcome.state, 1, 5)).toBe(true);
  });

  it('despeja bloco contínuo de mesma cor, detecta vitória e toca áudio líquido sem erro headless', () => {
    const tubes = [
      [0, 1, 1],
      [1, 1],
      [],
    ];
    const res = applyPour(tubes, 0, 1);
    expect(res).not.toBeNull();
    expect(res!.movedCount).toBe(2);
    expect(res!.tubes[0]).toEqual([0]);
    expect(res!.tubes[1]).toEqual([1, 1, 1, 1]);
    expect(findNextColorSortMove([[0, 1, 1, 1], [1], [0, 0, 0]])).not.toBeNull();
    expect(isColorSortSolved([[0, 0, 0, 0], [1, 1, 1, 1], []])).toBe(true);

    expect(() => {
      audioEngine.playPour(2);
      audioEngine.playUnlockSpecial();
    }).not.toThrow();
  });
});
