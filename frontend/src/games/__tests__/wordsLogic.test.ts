import { describe, expect, it } from 'vitest';
import { normalizePtBr } from '../shared/gridEngine';
import {
  TERMO_COMMON_POOL,
  TERMO_WORDS,
} from '../termo/wordsPtBr';
import {
  computeKeyboardStates,
  evaluateGuess,
  getTermoConfig,
  getTermoHint,
  isTermoWon,
  pickTermoWord,
  validateTermoGuess,
} from '../termo/engine';
import {
  getNormalizedThemeWords,
  WORDSEARCH_THEMES,
} from '../wordsearch/themesPtBr';
import {
  generateWordSearch,
  getLineCells,
  matchWordSelection,
  verifyWordSearchIntegrity,
} from '../wordsearch/engine';
import {
  autoMarkCompletedLines,
  computeLineHints,
  createEmptyNonogramBoard,
  generateNonogramPuzzle,
  getNonogramHint,
  isColSatisfied,
  isNonogramSolved,
  isRowSatisfied,
} from '../nonogram/engine';

describe('Termo PT-BR — Dicionário e Algoritmo Oficial', () => {
  it('possui >= 260 palavras únicas PT-BR com exatamente 5 letras após normalização', () => {
    expect(TERMO_WORDS.length).toBeGreaterThanOrEqual(260);
    expect(TERMO_COMMON_POOL.length).toBeGreaterThanOrEqual(150);

    const seen = new Set<string>();
    for (const word of TERMO_WORDS) {
      const norm = normalizePtBr(word);
      expect(norm.length, `Palavra fora de 5 letras: "${word}" -> "${norm}"`).toBe(5);
      expect(/^[A-Z]{5}$/.test(norm), `Caracteres inválidos em "${word}"`).toBe(true);
      expect(seen.has(norm), `Duplicata normalizada: "${word}"`).toBe(false);
      seen.add(norm);
    }
  });

  it('trata letras repetidas exatamente na 1ª e 2ª passagem (Wordle/Termo oficial)', () => {
    // Alvo ARARA (A:3, R:2), tentativa AARAA -> A=correct, A=present, R=present, A=absent, A=correct
    expect(evaluateGuess('AARAA', 'ARARA')).toEqual([
      'correct',
      'present',
      'present',
      'absent',
      'correct',
    ]);

    // Alvo TERMO (T:1, E:1, R:1, M:1, O:1), tentativa TORTO -> 2º O e 2º T são absent!
    expect(evaluateGuess('TORTO', 'TERMO')).toEqual([
      'correct',
      'absent',
      'correct',
      'absent',
      'correct',
    ]);

    // Acentos ignorados na comparação (AGUIA === ÁGUIA)
    expect(evaluateGuess('AGUIA', 'ÁGUIA')).toEqual([
      'correct',
      'correct',
      'correct',
      'correct',
      'correct',
    ]);

    // Letra repetida no chute, mas única no alvo (BALAO vs BALÃO, tentativa BBBBB -> só 1ª B verde, resto absent)
    expect(evaluateGuess('BBBBB', 'BALÃO')).toEqual([
      'correct',
      'absent',
      'absent',
      'absent',
      'absent',
    ]);

    // 2 ocorrências no chute sem acerto exato, apenas 1 no alvo -> apenas 1ª é present, 2ª é absent
    expect(evaluateGuess('OOTTT', 'PLANO')).toEqual([
      'present',
      'absent',
      'absent',
      'absent',
      'absent',
    ]);
  });

  it('configura tentativas por dificuldade, Palavra do Dia determinística e dica', () => {
    expect(getTermoConfig('easy').maxAttempts).toBe(7);
    expect(getTermoConfig('normal').maxAttempts).toBe(6);
    expect(getTermoConfig('hard').maxAttempts).toBe(6);
    expect(getTermoConfig('extraHard').maxAttempts).toBe(5);

    const dailyA = pickTermoWord('normal', 1, true, '2026-12-28');
    const dailyB = pickTermoWord('hard', 9, true, '2026-12-28');
    expect(dailyA).toBe(dailyB);
    expect(normalizePtBr(dailyA).length).toBe(5);

    const kb = computeKeyboardStates([
      { guess: 'TORTO', display: 'TORTO', states: evaluateGuess('TORTO', 'TERMO') },
    ]);
    expect(kb.T).toBe('correct');
    expect(kb.R).toBe('correct');
    expect(kb.O).toBe('correct');

    const hint = getTermoHint('TERMO', [
      { guess: 'TORTO', display: 'TORTO', states: evaluateGuess('TORTO', 'TERMO') },
    ], []);
    expect(hint).not.toBeNull();
    expect(hint?.index).toBe(1);
    expect(hint?.normalizedLetter).toBe('E');

    expect(validateTermoGuess('ÁGUIA').ok).toBe(true);
    expect(validateTermoGuess('ABC').ok).toBe(false);
    expect(isTermoWon([{ guess: 'TERMO', display: 'TERMO', states: evaluateGuess('TERMO', 'TERMO') }])).toBe(true);
  });
});

describe('Caça-Palavras PT-BR — Temas e Integridade da Grade', () => {
  it('possui >= 12 temas PT-BR com 12 a 16 palavras válidas (3 a 9 letras) em cada tema', () => {
    expect(WORDSEARCH_THEMES.length).toBeGreaterThanOrEqual(12);
    for (const theme of WORDSEARCH_THEMES) {
      const words = getNormalizedThemeWords(theme);
      expect(words.length, `Tema ${theme.name}`).toBeGreaterThanOrEqual(12);
      expect(words.length, `Tema ${theme.name}`).toBeLessThanOrEqual(16);
      for (const w of words) {
        expect(w.normalized.length).toBeGreaterThanOrEqual(3);
        expect(w.normalized.length).toBeLessThanOrEqual(9);
      }
    }
  });

  it('gera grades válidas nas 4 dificuldades com todas as palavras exatamente nas posições gravadas', () => {
    const expected = {
      easy: { size: 8, count: 6 },
      normal: { size: 10, count: 8 },
      hard: { size: 11, count: 10 },
      extraHard: { size: 12, count: 12 },
    } as const;

    for (const diff of ['easy', 'normal', 'hard', 'extraHard'] as const) {
      const puzzle = generateWordSearch(diff, 1);
      expect(puzzle.rows).toBe(expected[diff].size);
      expect(puzzle.cols).toBe(expected[diff].size);
      expect(puzzle.words.length).toBe(expected[diff].count);
      expect(verifyWordSearchIntegrity(puzzle)).toBe(true);

      // Todas as células preenchidas com A-Z
      for (const row of puzzle.grid) {
        for (const ch of row) {
          expect(/^[A-Z]$/.test(ch)).toBe(true);
        }
      }

      // Match funciona tanto direto quanto invertido
      const first = puzzle.words[0];
      expect(getLineCells(first.start, first.end)?.length).toBe(first.normalized.length);
      expect(matchWordSelection(puzzle, first.start, first.end, [])?.id).toBe(first.id);
      expect(matchWordSelection(puzzle, first.end, first.start, [])?.id).toBe(first.id);
    }
  });
});

describe('Nonogram / Picross — Pistas, Auto-X e Vitória', () => {
  it('calcula pistas numéricas exatas de linhas e colunas', () => {
    expect(computeLineHints([false, false, false, false, false])).toEqual([0]);
    expect(computeLineHints([true, true, false, true, true, true])).toEqual([2, 3]);
    expect(computeLineHints([true, false, true, false, true])).toEqual([1, 1, 1]);
    expect(computeLineHints([true, true, true, true, true])).toEqual([5]);
  });

  it('gera níveis da galeria e procedurais válidos nas 4 dificuldades e valida vitória + auto-X', () => {
    const sizes = { easy: 5, normal: 7, hard: 8, extraHard: 10 } as const;

    for (const diff of ['easy', 'normal', 'hard', 'extraHard'] as const) {
      // Nível 1 (galeria) e nível 15 (procedural)
      for (const lvl of [1, 15]) {
        const puzzle = generateNonogramPuzzle(diff, lvl);
        expect(puzzle.size).toBe(sizes[diff]);
        expect(puzzle.rowHints.length).toBe(sizes[diff]);
        expect(puzzle.colHints.length).toBe(sizes[diff]);
        expect(puzzle.totalFilled).toBeGreaterThan(0);

        const board = createEmptyNonogramBoard(puzzle.size);
        expect(isNonogramSolved(board, puzzle)).toBe(false);

        const hint = getNonogramHint(board, puzzle);
        expect(hint).not.toBeNull();

        // Preenche solução inteira
        const solvedBoard = puzzle.solution.map((row) =>
          row.map((val) => (val ? 'filled' : 'empty') as 'filled' | 'empty'),
        );
        expect(isNonogramSolved(solvedBoard, puzzle)).toBe(true);
        expect(isRowSatisfied(solvedBoard, puzzle.rowHints, 0)).toBe(true);
        expect(isColSatisfied(solvedBoard, puzzle.colHints, 0)).toBe(true);

        const autoMarked = autoMarkCompletedLines(solvedBoard, puzzle);
        for (let r = 0; r < puzzle.size; r += 1) {
          for (let c = 0; c < puzzle.size; c += 1) {
            if (!puzzle.solution[r][c]) {
              expect(autoMarked[r][c]).toBe('cross');
            }
          }
        }
      }
    }
  });
});
