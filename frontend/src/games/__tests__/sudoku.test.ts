import { describe, expect, it } from 'vitest';
import {
  countSudokuSolutions,
  generateSudokuPuzzle,
  getSudokuConflicts,
  isSudokuSolved,
} from '../sudoku/engine';

describe('Sudoku — Solução Única e Validação', () => {
  it('gera grades 9x9 com solução única nas 4 dificuldades', () => {
    for (const diff of ['easy', 'normal', 'hard', 'extraHard'] as const) {
      const data = generateSudokuPuzzle(diff, 1);
      expect(data.puzzle.length).toBe(81);
      expect(data.solution.length).toBe(81);
      expect(countSudokuSolutions([...data.puzzle], 2)).toBe(1);
      expect(getSudokuConflicts(data.solution).size).toBe(0);
      expect(isSudokuSolved(data.solution, data.solution)).toBe(true);
    }
  });
});
