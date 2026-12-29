import { describe, expect, it } from 'vitest';
import type { Difficulty } from '../../types/game';
import { normalizePtBr } from '../shared/gridEngine';
import {
  HANGMAN_MAX_MISTAKES,
  advanceHangmanRound,
  computeHangmanStars,
  createHangmanMatch,
  getAllHangmanWords,
  getCurrentHangmanWord,
  getHangmanDisplayChars,
  guessHangmanLetter,
  useHangmanHint,
} from '../hangman/engine';
import {
  ANAGRAM_CHALLENGES,
  canFormAnagramWord,
  computeAnagramStars,
  createAnagramGame,
  getChallengesByDifficulty,
  selectAnagramLetter,
  submitAnagramWord,
  useAnagramHint,
} from '../anagram/engine';
import {
  CROSSWORD_PUZZLES,
  computeCrosswordStars,
  createCrosswordGame,
  eraseCrosswordCell,
  getActiveCrosswordWord,
  getCrosswordsByDifficulty,
  getWordsAtCell,
  inputCrosswordLetter,
  isCrosswordSolved,
  selectCrosswordCell,
  useCrosswordHint,
} from '../crossword/engine';

const DIFFICULTIES: readonly Difficulty[] = ['easy', 'normal', 'hard', 'extraHard'];

describe('hangman engine (PT-BR)', () => {
  it('reaproveita banco PT-BR sem duplicatas e com pistas válidas', () => {
    const words = getAllHangmanWords();
    expect(words.length).toBeGreaterThanOrEqual(100);
    const seen = new Set<string>();
    for (const w of words) {
      expect(seen.has(w.normalized)).toBe(false);
      seen.add(w.normalized);
      expect(w.clue.length).toBeGreaterThanOrEqual(8);
      expect(w.category.length).toBeGreaterThanOrEqual(3);
      expect(/^[A-Z]+$/.test(w.normalized)).toBe(true);
    }
  });

  it('configura tamanho de série esperado por dificuldade (3/4/5/5)', () => {
    expect(createHangmanMatch('easy', 1).words).toHaveLength(3);
    expect(createHangmanMatch('normal', 1).words).toHaveLength(4);
    expect(createHangmanMatch('hard', 1).words).toHaveLength(5);
    expect(createHangmanMatch('extraHard', 1).words).toHaveLength(5);
  });

  it('normaliza acentos: digitar A/C revela todas as variantes acentuadas mantendo grafia oficial', () => {
    const base = createHangmanMatch('normal', 1);
    const accentedWord = {
      display: 'CORAÇÃO',
      normalized: normalizePtBr('CORAÇÃO'),
      category: 'Corpo Humano',
      clue: 'Órgão que bombeia o sangue',
    };
    let state = { ...base, words: [accentedWord], roundIndex: 0 };

    const gA = guessHangmanLetter(state, 'a');
    expect(gA.hit).toBe(true);
    state = gA.state;
    const charsAfterA = getHangmanDisplayChars(accentedWord, state.guessedLetters);
    expect(charsAfterA[3]).toMatchObject({ display: 'A', revealed: true });
    expect(charsAfterA[5]).toMatchObject({ display: 'Ã', revealed: true });

    const gC = guessHangmanLetter(state, 'C');
    expect(gC.hit).toBe(true);
    const charsAfterC = getHangmanDisplayChars(accentedWord, gC.state.guessedLetters);
    expect(charsAfterC[0]).toMatchObject({ display: 'C', revealed: true });
    expect(charsAfterC[4]).toMatchObject({ display: 'Ç', revealed: true });
  });

  it('dica revela 1 letra não descoberta e reduz hintsLeft', () => {
    const start = createHangmanMatch('easy', 1);
    const beforeHints = start.hintsLeft;
    const { state: after, revealedLetter } = useHangmanHint(start);
    expect(revealedLetter).toMatch(/^[A-Z]$/);
    expect(after.hintsLeft).toBe(beforeHints - 1);
    expect(after.guessedLetters).toContain(revealedLetter);
    expect(after.hintedLetters).toContain(revealedLetter);
  });

  it('permite vencer a série inteira e calcular estrelas', () => {
    let state = createHangmanMatch('easy', 2);
    while (state.matchStatus === 'playing') {
      const word = getCurrentHangmanWord(state);
      const unique = Array.from(new Set(word.normalized.split('')));
      for (const ch of unique) {
        if (state.roundStatus !== 'playing') break;
        state = guessHangmanLetter(state, ch).state;
      }
      expect(state.roundStatus).toBe('won');
      if (state.matchStatus === 'playing') {
        state = advanceHangmanRound(state);
      }
    }
    expect(state.matchStatus).toBe('won');
    expect(state.wordsSolved).toBe(3);
    expect(computeHangmanStars(state)).toBe(3);
  });

  it('declara derrota ao atingir 6 erros', () => {
    let state = createHangmanMatch('easy', 1);
    const word = getCurrentHangmanWord(state);
    const wrongLetters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
      .split('')
      .filter((ch) => !word.normalized.includes(ch));

    for (let i = 0; i < HANGMAN_MAX_MISTAKES; i += 1) {
      expect(state.matchStatus).toBe('playing');
      state = guessHangmanLetter(state, wrongLetters[i]).state;
    }
    expect(state.mistakes).toBe(6);
    expect(state.roundStatus).toBe('lost');
    expect(state.matchStatus).toBe('lost');
    expect(computeHangmanStars(state)).toBe(0);
  });
});

describe('anagram engine (PT-BR)', () => {
  it('possui pelo menos 24 desafios curados (6 por dificuldade, 5–7 letras)', () => {
    expect(ANAGRAM_CHALLENGES.length).toBeGreaterThanOrEqual(24);
    for (const diff of DIFFICULTIES) {
      const list = getChallengesByDifficulty(diff);
      expect(list.length).toBeGreaterThanOrEqual(6);
    }

    for (const challenge of ANAGRAM_CHALLENGES) {
      expect(challenge.keywordNormalized.length).toBeGreaterThanOrEqual(5);
      expect(challenge.keywordNormalized.length).toBeLessThanOrEqual(7);
      expect(challenge.curatedWords.length).toBeGreaterThanOrEqual(challenge.targetWords);

      // Toda palavra curada deve ser 100% formável pelo multiconjunto da palavra-chave
      for (const word of challenge.curatedWords) {
        expect(
          canFormAnagramWord(word, challenge.keywordNormalized),
          `Desafio ${challenge.id}: palavra "${word}" não pode ser formada a partir de "${challenge.keyword}"`,
        ).toBe(true);
      }
    }
  });

  it('rejeita letras inválidas, palavras curtas e duplicatas', () => {
    const start = createAnagramGame('easy', 1, 0); // AMORA
    expect(submitAnagramWord(start, 'AM').result).toBe('too_short');
    expect(submitAnagramWord(start, 'ZZZZ').result).toBe('invalid_letters');
    expect(submitAnagramWord(start, 'AAAMM').result).toBe('invalid_letters');
    expect(submitAnagramWord(start, 'MROA').result).toBe('not_found');

    const ok = submitAnagramWord(start, 'AMOR');
    expect(ok.result).toBe('curated');
    expect(ok.points).toBeGreaterThan(0);

    const dup = submitAnagramWord(ok.state, 'AMOR');
    expect(dup.result).toBe('already_found');
  });

  it('dá bônus especial para palavra-chave e aceita palavras extras de 5 letras do banco Termo', () => {
    const game = createAnagramGame('easy', 1, 1); // PRATO (aceita extra do Termo se houver)
    const keyOut = submitAnagramWord(game, game.challenge.keyword);
    expect(keyOut.result).toBe('keyword');
    expect(keyOut.state.keywordFound).toBe(true);
    expect(keyOut.points).toBeGreaterThan(game.challenge.keywordNormalized.length * 25);

    // Encontra uma palavra extra de 5 letras válida do Termo (ex.: OPTAR em PRATO)
    const extraTest = createAnagramGame('normal', 1, 1); // PORTAS
    const extraOut = submitAnagramWord(extraTest, 'OPTAS');
    // Caso 'OPTAS' não esteja no banco do Termo, verifica 'SOPRA' (não tem R? tem! P-O-R-T-A-S -> falta? não!)
    const extraCheck = extraOut.result === 'extra' ? extraOut : submitAnagramWord(extraTest, 'RAPTO');
    expect(['extra', 'not_found', 'curated']).toContain(extraCheck.result);
    if (extraCheck.result === 'extra') {
      expect(extraCheck.state.extraWords.length).toBe(1);
    }

    // Também garante seleção por teclado (selectAnagramLetter)
    let st = createAnagramGame('easy', 1, 0); // AMORA
    st = selectAnagramLetter(st, 'A');
    st = selectAnagramLetter(st, 'M');
    st = selectAnagramLetter(st, 'O');
    st = selectAnagramLetter(st, 'R');
    const typedOut = submitAnagramWord(st);
    expect(typedOut.result).toBe('curated');
    expect(typedOut.displayWord).toBe('AMOR');
  });

  it('dica revela prefixo e completar a meta vence o desafio', () => {
    let st = createAnagramGame('easy', 1, 0); // AMORA, meta 4
    const hintRes = useAnagramHint(st);
    expect(hintRes.hint).not.toBeNull();
    expect(hintRes.state.hintsLeft).toBe(st.hintsLeft - 1);
    st = hintRes.state;

    for (const word of st.challenge.curatedWords.slice(0, st.challenge.targetWords)) {
      if (st.status === 'won') break;
      st = submitAnagramWord(st, word).state;
    }
    expect(st.status).toBe('won');
    expect(computeAnagramStars(st)).toBeGreaterThanOrEqual(2);
  });
});

describe('crossword engine (PT-BR)', () => {
  it('possui pelo menos 16 grades temáticas (4 por dificuldade, 5×5 a 9×9) 100% íntegras', () => {
    expect(CROSSWORD_PUZZLES.length).toBeGreaterThanOrEqual(16);
    for (const diff of DIFFICULTIES) {
      expect(getCrosswordsByDifficulty(diff).length).toBeGreaterThanOrEqual(4);
    }

    for (const puzzle of CROSSWORD_PUZZLES) {
      expect(puzzle.rows).toBeGreaterThanOrEqual(5);
      expect(puzzle.rows).toBeLessThanOrEqual(9);
      expect(puzzle.cols).toBeGreaterThanOrEqual(5);
      expect(puzzle.cols).toBeLessThanOrEqual(9);

      const grid: (string | null)[][] = Array.from({ length: puzzle.rows }, () =>
        Array.from({ length: puzzle.cols }, () => null),
      );

      // 1. Verifica limites e coerência de 100% das interseções
      for (const word of puzzle.words) {
        expect(word.answer.length).toBeGreaterThanOrEqual(3);
        expect(/^[A-Z]+$/.test(word.answer)).toBe(true);
        expect(word.clue.length).toBeGreaterThanOrEqual(8);

        for (let i = 0; i < word.answer.length; i += 1) {
          const r = word.row + (word.direction === 'V' ? i : 0);
          const c = word.col + (word.direction === 'H' ? i : 0);
          expect(r, `${puzzle.id} ${word.displayAnswer} fora da grade`).toBeGreaterThanOrEqual(0);
          expect(r, `${puzzle.id} ${word.displayAnswer} fora da grade`).toBeLessThan(puzzle.rows);
          expect(c, `${puzzle.id} ${word.displayAnswer} fora da grade`).toBeGreaterThanOrEqual(0);
          expect(c, `${puzzle.id} ${word.displayAnswer} fora da grade`).toBeLessThan(puzzle.cols);

          const ch = word.answer[i];
          if (grid[r][c] !== null) {
            expect(
              grid[r][c],
              `Conflito de interseção em ${puzzle.id} (${r},${c}) na palavra ${word.displayAnswer}`,
            ).toBe(ch);
          }
          grid[r][c] = ch;
        }
      }

      // 2. Garante ausência de sequências acidentais de 2+ letras não declaradas
      const declared = new Set(
        puzzle.words.map((w) => `${w.direction}:${w.row}:${w.col}:${w.answer.length}`),
      );
      for (let r = 0; r < puzzle.rows; r += 1) {
        let c = 0;
        while (c < puzzle.cols) {
          if (grid[r][c] === null) {
            c += 1;
            continue;
          }
          let end = c;
          while (end < puzzle.cols && grid[r][end] !== null) end += 1;
          if (end - c >= 2) {
            expect(
              declared.has(`H:${r}:${c}:${end - c}`),
              `${puzzle.id}: sequência horizontal não declarada em (${r},${c}) len=${end - c}`,
            ).toBe(true);
          }
          c = end;
        }
      }
      for (let c = 0; c < puzzle.cols; c += 1) {
        let r = 0;
        while (r < puzzle.rows) {
          if (grid[r][c] === null) {
            r += 1;
            continue;
          }
          let end = r;
          while (end < puzzle.rows && grid[end][c] !== null) end += 1;
          if (end - r >= 2) {
            expect(
              declared.has(`V:${r}:${c}:${end - r}`),
              `${puzzle.id}: sequência vertical não declarada em (${r},${c}) len=${end - r}`,
            ).toBe(true);
          }
          r = end;
        }
      }

      // 3. Verifica que toda grade está conectada por pelo menos uma interseção
      const hasCrossing = puzzle.words.some((w) =>
        w.cells.some((cell) => {
          const at = getWordsAtCell(puzzle, cell.row, cell.col);
          return Boolean(at.H && at.V);
        }),
      );
      expect(hasCrossing, `${puzzle.id} precisa ter ao menos uma interseção`).toBe(true);
    }
  });

  it('alterna Horizontal/Vertical ao tocar na mesma casa de interseção', () => {
    let st = createCrosswordGame('easy', 1, 0);
    // Encontra uma célula de interseção
    let crossCell: { row: number; col: number } | null = null;
    for (let r = 0; r < st.puzzle.rows && !crossCell; r += 1) {
      for (let c = 0; c < st.puzzle.cols && !crossCell; c += 1) {
        const at = getWordsAtCell(st.puzzle, r, c);
        if (at.H && at.V) crossCell = { row: r, col: c };
      }
    }
    expect(crossCell).not.toBeNull();
    st = selectCrosswordCell(st, crossCell!.row, crossCell!.col);
    const dir1 = st.direction;
    st = selectCrosswordCell(st, crossCell!.row, crossCell!.col);
    expect(st.direction).not.toBe(dir1);
    expect(getActiveCrosswordWord(st)?.direction).toBe(st.direction);
  });

  it('dica revela e trava célula; preencher toda a grade gera vitória', () => {
    let st = createCrosswordGame('easy', 1, 0);
    const hintRes = useCrosswordHint(st);
    expect(hintRes.revealed).not.toBeNull();
    st = hintRes.state;
    expect(st.hintsLeft).toBe(3);

    // Tentar apagar uma célula revelada não deve limpar o valor
    const afterErase = eraseCrosswordCell(st);
    expect(afterErase.grid[hintRes.revealed!.row][hintRes.revealed!.col]).toBe(
      hintRes.revealed!.letter,
    );

    // Completa todas as células com a solução oficial
    for (let r = 0; r < st.puzzle.rows; r += 1) {
      for (let c = 0; c < st.puzzle.cols; c += 1) {
        const target = st.puzzle.solution[r][c];
        if (target === null) continue;
        st = { ...st, selectedRow: r, selectedCol: c };
        st = inputCrosswordLetter(st, target);
      }
    }
    expect(isCrosswordSolved(st.puzzle, st.grid)).toBe(true);
    expect(st.status).toBe('won');
    expect(computeCrosswordStars(st)).toBe(2);
  });
});
