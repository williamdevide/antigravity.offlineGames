import { describe, expect, it } from 'vitest';
import {
  applyTangramHint,
  createInitialTangramPieces,
  doesPieceMatchSlot,
  findSnapMatch,
  flipTangramPiece,
  getWorldPolygon,
  isOrientationEquivalent,
  isTangramSolved,
  polygonArea,
  polygonOverlapArea,
  rotateTangramPiece,
  TANGRAM_PIECE_IDS,
  TANGRAM_SILHOUETTES,
} from '../tangram/engine';
import {
  applySokobanMove,
  getSokobanLevelsForDifficulty,
  isCornerDeadlock,
  parseSokobanLevel,
  replaySokobanSolution,
  SOKOBAN_LEVELS,
} from '../sokoban/engine';
import {
  axialToPixel,
  canAnyHexPieceFit,
  canPlaceHexPiece,
  createEmptyHexBoard,
  createHexCells,
  createTestHexPiece,
  generateHexTray,
  getHexRadius,
  hexKey,
  pixelToAxial,
  placeHexPiece,
} from '../hexapuzzle/engine';
import {
  createSolvedBoard,
  getSlidingMoveTarget,
  getSlidingSize,
  isSolvableBoard,
  isSolvedBoard,
  shuffleBoard,
  slideTiles,
} from '../sliding15/engine';

describe('Tangram — Geometria, 16 Silhuetas, Simetria e Encaixe', () => {
  it('possui 16 silhuetas (4 por dificuldade) com todas as 7 peças, área exata 8 e zero sobreposição', () => {
    expect(TANGRAM_SILHOUETTES.length).toBe(16);
    for (const diff of ['easy', 'normal', 'hard', 'extraHard'] as const) {
      expect(TANGRAM_SILHOUETTES.filter((s) => s.difficulty === diff).length).toBe(4);
    }

    for (const sil of TANGRAM_SILHOUETTES) {
      expect(sil.pieces.length).toBe(7);
      const ids = new Set(sil.pieces.map((p) => p.id));
      for (const expectedId of TANGRAM_PIECE_IDS) {
        expect(ids.has(expectedId)).toBe(true);
      }

      const polys = sil.pieces.map((p) => getWorldPolygon(p));
      const totalArea = polys.reduce((acc, poly) => acc + polygonArea(poly), 0);
      expect(totalArea).toBeCloseTo(8, 3);

      for (let i = 0; i < polys.length; i += 1) {
        for (let j = i + 1; j < polys.length; j += 1) {
          const overlap = polygonOverlapArea(polys[i], polys[j]);
          expect(overlap, `${sil.id}: ${sil.pieces[i].id} x ${sil.pieces[j].id}`).toBeLessThan(1e-3);
        }
      }
    }
  });

  it('reconhece simetrias de quadrado, paralelogramo quiral e troca entre triângulos equivalentes', () => {
    // Square is invariant under 90° (2 steps of 45°) and flip
    expect(isOrientationEquivalent('sq', 1, false, 3, false)).toBe(true);
    expect(isOrientationEquivalent('sq', 1, false, 5, true)).toBe(true);
    expect(isOrientationEquivalent('sq', 0, false, 1, false)).toBe(false);

    // Parallelogram is 180°-symmetric (4 steps of 45°) but chiral (flip matters!)
    expect(isOrientationEquivalent('pl', 0, false, 4, false)).toBe(true);
    expect(isOrientationEquivalent('pl', 0, false, 0, true)).toBe(false);
    expect(isOrientationEquivalent('pl', 2, false, 6, false)).toBe(true);

    // Interchangeable large triangles (lg1 can occupy lg2 slot)
    const sil = TANGRAM_SILHOUETTES[0];
    const lg2Slot = sil.pieces.find((p) => p.id === 'lg2')!;
    const lg1Piece = {
      id: 'lg1' as const,
      x: lg2Slot.x + 0.1,
      y: lg2Slot.y - 0.1,
      rot: lg2Slot.rot,
      flipped: false,
      locked: false,
      matchedSlotId: null,
    };
    expect(doesPieceMatchSlot(lg1Piece, lg2Slot)).toBe(true);
    expect(findSnapMatch(lg1Piece, [lg1Piece], sil, 0.5)?.id).toBe('lg2');
  });

  it('suporta rotação 45°, espelhamento do paralelogramo e completa a silhueta via dicas', () => {
    const sil = TANGRAM_SILHOUETTES.find((s) => s.id === 'house')!;
    let pieces = createInitialTangramPieces(sil);
    expect(isTangramSolved(pieces)).toBe(false);

    const rot = rotateTangramPiece(pieces[0], 1);
    expect(rot.rot).toBe((pieces[0].rot + 1) % 8);

    const pl = pieces.find((p) => p.id === 'pl')!;
    expect(flipTangramPiece(pl).flipped).toBe(!pl.flipped);

    for (let i = 0; i < 7; i += 1) {
      const hintRes = applyTangramHint(pieces, sil);
      expect(hintRes.hintedId).not.toBeNull();
      pieces = hintRes.pieces;
    }
    expect(isTangramSolved(pieces)).toBe(true);
  });
});

describe('Sokoban — 20 Fases Curadas e Replay Completo de Soluções', () => {
  it('possui 20 fases (5 por dificuldade) e todas são 100% solucionáveis por replay exato', () => {
    expect(SOKOBAN_LEVELS.length).toBe(20);
    for (const diff of ['easy', 'normal', 'hard', 'extraHard'] as const) {
      expect(getSokobanLevelsForDifficulty(diff).length).toBe(5);
    }

    for (const lvl of SOKOBAN_LEVELS) {
      const replay = replaySokobanSolution(lvl);
      expect(replay.valid, `${lvl.id} (${lvl.name}) has invalid move in solution`).toBe(true);
      expect(replay.won, `${lvl.id} (${lvl.name}) did not finish won`).toBe(true);
      expect(replay.moves).toBe(lvl.solutionMoves.length);
      expect(replay.pushes).toBeGreaterThan(0);
    }
  });

  it('bloqueia empurrão em parede/caixa dupla e detecta deadlock de canto', () => {
    const cornerDef = {
      id: 'test-deadlock',
      difficulty: 'easy' as const,
      name: 'Teste',
      grid: [
        '#####',
        '# $.#',
        '#@$ #',
        '#   #',
        '#####',
      ],
      solutionMoves: 'R',
    };
    const state = parseSokobanLevel(cornerDef);
    // Walk left into wall: blocked
    const blocked = applySokobanMove(state, 'L');
    expect(blocked.moved).toBe(false);

    // Corner at (1,1) is non-goal wall corner -> deadlock
    expect(isCornerDeadlock(state, 1, 1)).toBe(true);
    // Goal cell (1,3) is NEVER a deadlock even if against walls
    expect(isCornerDeadlock(state, 1, 3)).toBe(false);
  });
});

describe('Hexa Puzzle — Grade Axial, 3 Eixos e Combos', () => {
  it('cria grades com 19, 37, 37 e 61 hexágonos conforme a dificuldade e faz roundtrip axial↔pixel', () => {
    expect(createHexCells(getHexRadius('easy')).length).toBe(19);
    expect(createHexCells(getHexRadius('normal')).length).toBe(37);
    expect(createHexCells(getHexRadius('hard')).length).toBe(37);
    expect(createHexCells(getHexRadius('extraHard')).length).toBe(61);

    for (const c of createHexCells(3)) {
      const px = axialToPixel(c.q, c.r, 28);
      const back = pixelToAxial(px.x, px.y, 28);
      expect(back).toEqual(c);
    }
  });

  it('limpa linhas completas nos 3 eixos (q, r, s) com multiplicador de combo', () => {
    const radius = 2;
    const dot = createTestHexPiece('dot', 'amber');

    // Fill constant-q line (q = 0) except (0, 0)
    const boardQ = createEmptyHexBoard(radius);
    for (let r = -2; r <= 2; r += 1) {
      if (r !== 0) boardQ[hexKey(0, r)] = 'cyan';
    }
    const resQ = placeHexPiece(boardQ, radius, dot, { q: 0, r: 0 }, 0);
    expect(resQ).not.toBeNull();
    expect(resQ!.clearedAxes).toContain('q');
    expect(resQ!.clearedLinesCount).toBe(1);
    expect(resQ!.allClear).toBe(true);

    // Fill constant-r line (r = 0) AND constant-s line (s = 0 -> q + r = 0) except (0, 0)
    const boardRS = createEmptyHexBoard(radius);
    for (let q = -2; q <= 2; q += 1) {
      if (q !== 0) {
        boardRS[hexKey(q, 0)] = 'rose'; // r = 0
        boardRS[hexKey(q, -q)] = 'emerald'; // s = 0
      }
    }
    const resRS = placeHexPiece(boardRS, radius, dot, { q: 0, r: 0 }, 1);
    expect(resRS).not.toBeNull();
    expect(resRS!.clearedAxes).toContain('r');
    expect(resRS!.clearedAxes).toContain('s');
    expect(resRS!.clearedLinesCount).toBe(2);
    expect(resRS!.comboStreak).toBe(2);
    expect(resRS!.multiplier).toBe(4);
    expect(resRS!.allClear).toBe(true);
  });

  it('garante que ao menos 1 peça da bandeja caiba quando ainda existe célula vazia', () => {
    const radius = 2;
    const board = createEmptyHexBoard(radius);
    for (const c of createHexCells(radius)) {
      if (!(c.q === 0 && c.r === 0)) board[hexKey(c.q, c.r)] = 'sky';
    }
    expect(canPlaceHexPiece(board, radius, createTestHexPiece('dom-q'), { q: 0, r: 0 })).toBe(false);
    const tray = generateHexTray(board, radius, 'hard', 2, 1, 0);
    expect(canAnyHexPieceFit(board, radius, tray)).toBe(true);
  });
});

describe('Sliding 15 — Solvabilidade, Deslizamento em Bloco e Metas', () => {
  it('define tamanhos corretos e metas mais apertadas no hard do que no normal', () => {
    expect(getSlidingSize('easy')).toBe(3);
    expect(getSlidingSize('normal')).toBe(4);
    expect(getSlidingSize('hard')).toBe(4);
    expect(getSlidingSize('extraHard')).toBe(5);
    expect(getSlidingMoveTarget('hard').par).toBeLessThan(getSlidingMoveTarget('normal').par);
    expect(getSlidingMoveTarget('hard').gold).toBeLessThan(getSlidingMoveTarget('normal').gold);
  });

  it('valida paridade de solvabilidade em 3×3, 4×4 e 5×5 corretamente', () => {
    for (const size of [3, 4, 5] as const) {
      const solved = createSolvedBoard(size);
      expect(isSolvableBoard(solved, size)).toBe(true);
      expect(isSolvedBoard(solved, size)).toBe(true);

      // Swap first two numbered tiles -> strictly flips parity -> ALWAYS unsolvable!
      const impossible = solved.slice();
      [impossible[0], impossible[1]] = [impossible[1], impossible[0]];
      expect(isSolvableBoard(impossible, size)).toBe(false);

      // Duplicate entry -> invalid
      const dup = solved.slice();
      dup[0] = dup[1];
      expect(isSolvableBoard(dup, size)).toBe(false);
    }

    for (const diff of ['easy', 'normal', 'hard', 'extraHard'] as const) {
      const size = getSlidingSize(diff);
      for (let lvl = 1; lvl <= 4; lvl += 1) {
        const board = shuffleBoard(diff, lvl, lvl);
        expect(isSolvableBoard(board, size)).toBe(true);
        expect(isSolvedBoard(board, size)).toBe(false);
      }
    }
  });

  it('desliza blocos inteiros na linha/coluna do espaço vazio e detecta vitória', () => {
    const solved = createSolvedBoard(4);
    // Blank at index 15 (row 3, col 3). Click index 12 (row 3, col 0) -> slides 3 tiles right in 1 move!
    const multi = slideTiles(solved, 4, 12);
    expect(multi).not.toBeNull();
    expect(multi!.movedCount).toBe(3);
    expect(multi!.tiles.slice(12)).toEqual([0, 13, 14, 15]);
    expect(multi!.solved).toBe(false);

    // Non-aligned tile returns null
    expect(slideTiles(solved, 4, 0)).toBeNull();

    // Slide back by clicking index 15 (row 3, col 3) -> wins!
    const back = slideTiles(multi!.tiles, 4, 15);
    expect(back).not.toBeNull();
    expect(back!.movedCount).toBe(3);
    expect(back!.solved).toBe(true);
  });
});
