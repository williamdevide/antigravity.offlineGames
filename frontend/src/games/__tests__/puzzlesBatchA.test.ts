import { describe, expect, it } from 'vitest';
import type { Difficulty } from '../../types/game';
import {
  createEmptyKakuroBoard,
  generateKakuroPuzzle,
  getKakuroConflicts,
  getKakuroHint,
  getKakuroSize,
  isKakuroSolved,
} from '../kakuro/engine';
import {
  createEmptyKenKenBoard,
  generateKenKenPuzzle,
  getKenKenConflicts,
  getKenKenHint,
  isCageSatisfied,
  isKenKenSolved,
} from '../kenken/engine';
import {
  findAvailablePairs,
  generateMahjongBoard,
  getFreeTileIds,
  getMahjongLayout,
  isTileFree,
  shuffleRemainingMahjongTiles,
  type MahjongTile,
} from '../mahjong/engine';
import {
  applyPegMove,
  countPegs,
  createInitialPegGrid,
  evaluatePegStatus,
  getAllValidPegMoves,
  getPegVariant,
  type PegCell,
} from '../pegsolitaire/engine';

const DIFFICULTIES: readonly Difficulty[] = ['easy', 'normal', 'hard', 'extraHard'];

describe('Kakuro — Motor Puro', () => {
  it('gera grades determinísticas e 100% solucionáveis em todas as dificuldades', () => {
    const expectedSizes: Record<Difficulty, number> = {
      easy: 5,
      normal: 6,
      hard: 7,
      extraHard: 8,
    };

    for (const diff of DIFFICULTIES) {
      expect(getKakuroSize(diff)).toBe(expectedSizes[diff]);
      const signatures = new Set<string>();

      for (let level = 1; level <= 6; level += 1) {
        const puzzle = generateKakuroPuzzle(diff, level);
        const replay = generateKakuroPuzzle(diff, level);

        expect(puzzle.size).toBe(expectedSizes[diff]);
        expect(puzzle.solution).toEqual(replay.solution);
        expect(isKakuroSolved(puzzle.solution, puzzle)).toBe(true);
        expect(puzzle.whiteCount).toBeGreaterThan(0);

        // Every run has length >= 2 and matches solution sums with unique digits
        for (const run of puzzle.runs) {
          expect(run.cells.length).toBeGreaterThanOrEqual(2);
          const digits = run.cells.map((c) => puzzle.solution[c.row][c.col]);
          expect(new Set(digits).size).toBe(digits.length);
          expect(digits.reduce((a, b) => a + b, 0)).toBe(run.target);
        }

        // Every white cell belongs to both across and down runs
        for (let r = 0; r < puzzle.size; r += 1) {
          for (let c = 0; c < puzzle.size; c += 1) {
            if (puzzle.grid[r][c].kind === 'white') {
              expect(puzzle.grid[r][c].acrossRunId).toBeTruthy();
              expect(puzzle.grid[r][c].downRunId).toBeTruthy();
            }
          }
        }

        signatures.add(JSON.stringify(puzzle.runs.map((r) => `${r.direction}:${r.clueRow},${r.clueCol}:${r.target}`)));
      }

      // At least 4 distinct variations per difficulty
      expect(signatures.size).toBeGreaterThanOrEqual(4);
    }
  });

  it('detecta duplicatas e soma incorreta em blocos completos e fornece dica válida', () => {
    const puzzle = generateKakuroPuzzle('easy', 1);
    const board = createEmptyKakuroBoard(puzzle.size);
    const run = puzzle.runs[0];
    expect(run.cells.length).toBeGreaterThanOrEqual(2);

    // Duplicate digits in the same run
    board[run.cells[0].row][run.cells[0].col] = 3;
    board[run.cells[1].row][run.cells[1].col] = 3;
    const dupRes = getKakuroConflicts(board, puzzle);
    expect(dupRes.duplicateCells.size).toBeGreaterThanOrEqual(2);
    expect(isKakuroSolved(board, puzzle)).toBe(false);

    // Fill run with distinct digits that give wrong sum
    const badBoard = createEmptyKakuroBoard(puzzle.size);
    let sum = 0;
    run.cells.forEach((cell, idx) => {
      const val = idx + 1;
      badBoard[cell.row][cell.col] = val;
      sum += val;
    });
    if (sum === run.target) {
      badBoard[run.cells[run.cells.length - 1].row][run.cells[run.cells.length - 1].col] = 9;
    }
    const sumRes = getKakuroConflicts(badBoard, puzzle);
    expect(sumRes.badSumRuns.has(run.id)).toBe(true);

    const hint = getKakuroHint(badBoard, puzzle);
    expect(hint).not.toBeNull();
    expect(puzzle.solution[hint!.row][hint!.col]).toBe(hint!.value);
  });
});

describe('KenKen — Motor Puro', () => {
  it('gera Quadrado Latino válido e gaiolas 100% satisfeitas pela solução', () => {
    const expectedSizes: Record<Difficulty, number> = {
      easy: 4,
      normal: 5,
      hard: 6,
      extraHard: 6,
    };

    for (const diff of DIFFICULTIES) {
      for (let level = 1; level <= 5; level += 1) {
        const puzzle = generateKenKenPuzzle(diff, level);
        expect(puzzle.size).toBe(expectedSizes[diff]);
        expect(isKenKenSolved(puzzle.solution, puzzle)).toBe(true);

        // Latin square check
        for (let i = 0; i < puzzle.size; i += 1) {
          const rowSet = new Set(puzzle.solution[i]);
          const colSet = new Set(puzzle.solution.map((r) => r[i]));
          expect(rowSet.size).toBe(puzzle.size);
          expect(colSet.size).toBe(puzzle.size);
        }

        // Partition completeness: every cell belongs to exactly one cage
        const covered = new Set<string>();
        for (const cage of puzzle.cages) {
          const vals = cage.cells.map((c) => puzzle.solution[c.row][c.col]);
          expect(isCageSatisfied(cage, vals)).toBe(true);
          for (const cell of cage.cells) {
            const key = `${cell.row},${cell.col}`;
            expect(covered.has(key)).toBe(false);
            covered.add(key);
          }
        }
        expect(covered.size).toBe(puzzle.size * puzzle.size);
      }
    }
  });

  it('detecta conflitos de linha/coluna e gaiola incorreta', () => {
    const puzzle = generateKenKenPuzzle('normal', 2);
    const board = createEmptyKenKenBoard(puzzle.size);
    board[0][0] = 2;
    board[0][1] = 2;
    const c1 = getKenKenConflicts(board, puzzle);
    expect(c1.duplicateCells.has('0,0')).toBe(true);
    expect(c1.duplicateCells.has('0,1')).toBe(true);

    // Put a wrong value in a 2-cell or any cage
    const wrongBoard = puzzle.solution.map((r) => [...r]);
    const targetCage = puzzle.cages.find((c) => c.cells.length >= 2) ?? puzzle.cages[0];
    const firstCell = targetCage.cells[0];
    wrongBoard[firstCell.row][firstCell.col] =
      (wrongBoard[firstCell.row][firstCell.col] % puzzle.size) + 1;
    expect(isKenKenSolved(wrongBoard, puzzle)).toBe(false);
    expect(getKenKenConflicts(wrongBoard, puzzle).badCageIds.has(targetCage.id)).toBe(true);

    const hint = getKenKenHint(wrongBoard, puzzle);
    expect(hint).not.toBeNull();
  });
});

describe('Mahjong — Motor Puro', () => {
  it('respeita contagem par exata por dificuldade sem sobreposição na mesma camada', () => {
    const expectedCounts: Record<Difficulty, number> = {
      easy: 36,
      normal: 56,
      hard: 72,
      extraHard: 104,
    };

    for (const diff of DIFFICULTIES) {
      const layout = getMahjongLayout(diff);
      expect(layout.tileCount).toBe(expectedCounts[diff]);
      expect(layout.tileCount % 2).toBe(0);

      // No two tiles on the same layer may overlap
      for (let i = 0; i < layout.positions.length; i += 1) {
        for (let j = i + 1; j < layout.positions.length; j += 1) {
          const a = layout.positions[i];
          const b = layout.positions[j];
          if (a.layer !== b.layer) continue;
          const overlaps = Math.abs(a.x - b.x) < 2 && Math.abs(a.y - b.y) < 2;
          expect(overlaps).toBe(false);
        }
      }

      const { tiles } = generateMahjongBoard(diff, 1);
      expect(tiles.length).toBe(expectedCounts[diff]);
      const pairs = findAvailablePairs(tiles);
      expect(pairs.length).toBeGreaterThanOrEqual(1);

      // Every face appears an even number of times
      const faceCounts = new Map<string, number>();
      for (const t of tiles) {
        faceCounts.set(t.face.id, (faceCounts.get(t.face.id) ?? 0) + 1);
      }
      for (const count of faceCounts.values()) {
        expect(count % 2).toBe(0);
      }
    }
  });

  it('aplica corretamente a regra de peça livre (topo e lados esquerdo/direito)', () => {
    const mk = (id: number, x: number, y: number, layer: number): MahjongTile => ({
      id,
      x,
      y,
      layer,
      face: { id: 'circle-1', suit: 'circle', value: 1, label: '1' },
      removed: false,
    });

    const left = mk(1, 0, 0, 0);
    const middle = mk(2, 2, 0, 0);
    const right = mk(3, 4, 0, 0);
    const topOverMiddle = mk(4, 2, 0, 1);

    const stack = [left, middle, right, topOverMiddle];
    expect(isTileFree(left, stack)).toBe(true); // open left
    expect(isTileFree(right, stack)).toBe(true); // open right
    expect(isTileFree(middle, stack)).toBe(false); // blocked left, right, and top
    expect(isTileFree(topOverMiddle, stack)).toBe(true); // top layer, open sides

    // Even after removing left, middle stays blocked by topOverMiddle
    const withoutLeft = [middle, right, topOverMiddle];
    expect(isTileFree(middle, withoutLeft)).toBe(false);

    // Removing topOverMiddle frees middle because left is open
    const freed = [middle, right];
    expect(isTileFree(middle, freed)).toBe(true);

    const freeIds = getFreeTileIds(stack);
    expect(freeIds.has(1)).toBe(true);
    expect(freeIds.has(3)).toBe(true);
    expect(freeIds.has(4)).toBe(true);
    expect(freeIds.has(2)).toBe(false);
  });

  it('embaralhar preserva o conjunto de faces e mantém pares livres', () => {
    const { tiles } = generateMahjongBoard('easy', 3);
    const before = tiles.map((t) => t.face.id).sort();
    const shuffled = shuffleRemainingMahjongTiles(tiles, 12345);
    const after = shuffled.map((t) => t.face.id).sort();
    expect(after).toEqual(before);
    expect(findAvailablePairs(shuffled).length).toBeGreaterThanOrEqual(1);
  });
});

describe('Resta Um (Peg Solitaire) — Motor Puro', () => {
  it('configura as 4 variantes corretamente com contagem exata de casas', () => {
    const expected: Record<Difficulty, number> = {
      easy: 17,
      normal: 33,
      hard: 41,
      extraHard: 37,
    };

    for (const diff of DIFFICULTIES) {
      const variant = getPegVariant(diff);
      expect(variant.totalHoles).toBe(expected[diff]);
      const grid = createInitialPegGrid(diff);
      expect(countPegs(grid)).toBe(expected[diff] - 1);
      expect(grid[variant.startEmpty.row][variant.startEmpty.col]).toBe(0);
      expect(getAllValidPegMoves(grid).length).toBeGreaterThan(0);
    }
  });

  it('executa saltos ortogonais válidos, rejeita inválidos e detecta vitória/derrota', () => {
    const variant = getPegVariant('normal');
    const grid = createInitialPegGrid('normal');
    const moves = getAllValidPegMoves(grid);
    expect(moves.length).toBe(4);

    const after = applyPegMove(grid, moves[0]);
    expect(after).not.toBeNull();
    expect(countPegs(after!)).toBe(31);
    expect(after![moves[0].from.row][moves[0].from.col]).toBe(0);
    expect(after![moves[0].over.row][moves[0].over.col]).toBe(0);
    expect(after![moves[0].to.row][moves[0].to.col]).toBe(1);

    // Reject diagonal jump
    expect(
      applyPegMove(grid, {
        from: { row: 1, col: 1 },
        over: { row: 2, col: 2 },
        to: { row: 3, col: 3 },
      }),
    ).toBeNull();

    // Victory at center
    const winGrid: PegCell[][] = Array.from({ length: 7 }, (_, r) =>
      Array.from({ length: 7 }, (_, c) =>
        (r < 2 || r > 4) && (c < 2 || c > 4) ? -1 : r === 3 && c === 3 ? 1 : 0,
      ),
    );
    const winStatus = evaluatePegStatus(winGrid, variant);
    expect(winStatus.won).toBe(true);
    expect(winStatus.wonInCenter).toBe(true);
    expect(winStatus.lost).toBe(false);

    // Deadlock loss (2 isolated pegs)
    const loseGrid: PegCell[][] = Array.from({ length: 7 }, (_, r) =>
      Array.from({ length: 7 }, (_, c) =>
        (r < 2 || r > 4) && (c < 2 || c > 4)
          ? -1
          : (r === 0 && c === 2) || (r === 6 && c === 4)
            ? 1
            : 0,
      ),
    );
    const loseStatus = evaluatePegStatus(loseGrid, variant);
    expect(loseStatus.won).toBe(false);
    expect(loseStatus.lost).toBe(true);
  });

  it('comprova que a Cruz Compacta (easy) é solucionável até 1 pino', () => {
    const start = createInitialPegGrid('easy');
    const seen = new Set<string>();
    let nodes = 0;

    function solve(grid: PegCell[][], pegs: number): boolean {
      if (pegs === 1) return true;
      if (nodes++ > 150000) return false;
      const key = grid.map((r) => r.join(',')).join('|');
      if (seen.has(key)) return false;
      seen.add(key);

      for (const move of getAllValidPegMoves(grid)) {
        const next = applyPegMove(grid, move);
        if (next && solve(next, pegs - 1)) return true;
      }
      return false;
    }

    expect(solve(start, countPegs(start))).toBe(true);
  });
});
