import type { Difficulty } from '../../types/game';
import {
  createSeededRng,
  DIRS_8,
  hashStringToSeed,
  inBounds,
  type GridPos,
} from '../shared/gridEngine';
import {
  getNormalizedThemeWords,
  WORDSEARCH_THEMES,
  type WordSearchTheme,
} from './themesPtBr';

export interface PlacedWord {
  id: string;
  display: string;
  normalized: string;
  start: GridPos;
  end: GridPos;
  dir: GridPos;
  cells: GridPos[];
  colorIndex: number;
}

export interface WordSearchPuzzle {
  rows: number;
  cols: number;
  grid: string[][];
  words: PlacedWord[];
  themeId: string;
  themeName: string;
  themeEmoji: string;
}

export interface WordSearchConfig {
  size: number;
  wordCount: number;
  directions: readonly GridPos[];
  hints: number;
}

const DIRS_EASY: readonly GridPos[] = [
  { row: 0, col: 1 }, // Direita
  { row: 1, col: 0 }, // Baixo
];

const DIRS_NORMAL: readonly GridPos[] = [
  { row: 0, col: 1 }, // Direita
  { row: 1, col: 0 }, // Baixo
  { row: 1, col: 1 }, // Diagonal ↘
  { row: -1, col: 1 }, // Diagonal ↗
];

// Letras ponderadas pela frequência do Português Brasileiro para preenchimento realista
const PT_BR_WEIGHTED_LETTERS =
  'AAAAAAAAAAAAAEEEEEEEEEEEEOOOOOOOOOSSSSSSSRRRRRRIIIIIIINNNNNDDDDDMMMMUUUUTTTTCCCCLLLPPVVGGHHQBBFZZJX';

export function getWordSearchConfig(difficulty: Difficulty): WordSearchConfig {
  switch (difficulty) {
    case 'easy':
      return { size: 8, wordCount: 6, directions: DIRS_EASY, hints: 3 };
    case 'normal':
      return { size: 10, wordCount: 8, directions: DIRS_NORMAL, hints: 3 };
    case 'hard':
      return { size: 11, wordCount: 10, directions: DIRS_8, hints: 2 };
    case 'extraHard':
      return { size: 12, wordCount: 12, directions: DIRS_8, hints: 2 };
  }
}

export function pickThemeForLevel(level: number, themeIndexOverride?: number): WordSearchTheme {
  if (typeof themeIndexOverride === 'number' && Number.isFinite(themeIndexOverride)) {
    const idx = ((Math.floor(themeIndexOverride) % WORDSEARCH_THEMES.length) + WORDSEARCH_THEMES.length) % WORDSEARCH_THEMES.length;
    return WORDSEARCH_THEMES[idx];
  }
  const safeLevel = Math.max(1, Math.floor(level));
  return WORDSEARCH_THEMES[(safeLevel - 1) % WORDSEARCH_THEMES.length];
}

function shuffleArray<T>(items: readonly T[], rng: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

function tryBuildBoard(
  size: number,
  candidates: { display: string; normalized: string }[],
  targetCount: number,
  directions: readonly GridPos[],
  rng: () => number,
): { grid: string[][]; placed: PlacedWord[] } | null {
  const grid: string[][] = Array.from({ length: size }, () => Array(size).fill(''));
  const placed: PlacedWord[] = [];

  // Ordena palavras selecionadas da maior para a menor para encaixe limpo
  const ordered = [...candidates].sort((a, b) => b.normalized.length - a.normalized.length);

  for (const entry of ordered) {
    if (placed.length >= targetCount) break;
    const word = entry.normalized;
    const len = word.length;
    if (len > size) continue;

    // Coleta todas as posições válidas, dando leve preferência a cruzamentos válidos
    const validPlacements: {
      start: GridPos;
      dir: GridPos;
      intersections: number;
    }[] = [];

    for (const dir of directions) {
      for (let r = 0; r < size; r += 1) {
        const endR = r + dir.row * (len - 1);
        if (endR < 0 || endR >= size) continue;
        for (let c = 0; c < size; c += 1) {
          const endC = c + dir.col * (len - 1);
          if (endC < 0 || endC >= size) continue;

          let fits = true;
          let intersections = 0;
          for (let k = 0; k < len; k += 1) {
            const rr = r + dir.row * k;
            const cc = c + dir.col * k;
            const existing = grid[rr][cc];
            if (existing !== '' && existing !== word[k]) {
              fits = false;
              break;
            }
            if (existing === word[k]) {
              intersections += 1;
            }
          }

          if (fits) {
            validPlacements.push({
              start: { row: r, col: c },
              dir,
              intersections,
            });
          }
        }
      }
    }

    if (validPlacements.length === 0) continue;

    // Prefere cruzamentos em ~55% das vezes para grade coesa e divertida
    const crossing = validPlacements.filter((p) => p.intersections > 0);
    const pool = crossing.length > 0 && rng() < 0.55 ? crossing : validPlacements;
    const chosen = pool[Math.floor(rng() * pool.length)];

    const cells: GridPos[] = [];
    for (let k = 0; k < len; k += 1) {
      const rr = chosen.start.row + chosen.dir.row * k;
      const cc = chosen.start.col + chosen.dir.col * k;
      grid[rr][cc] = word[k];
      cells.push({ row: rr, col: cc });
    }

    placed.push({
      id: `${entry.normalized}-${placed.length}`,
      display: entry.display,
      normalized: entry.normalized,
      start: cells[0],
      end: cells[cells.length - 1],
      dir: chosen.dir,
      cells,
      colorIndex: placed.length,
    });
  }

  if (placed.length < targetCount) {
    return null;
  }

  // Preenche espaços vazios com letras ponderadas do português
  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      if (grid[r][c] === '') {
        const idx = Math.floor(rng() * PT_BR_WEIGHTED_LETTERS.length);
        grid[r][c] = PT_BR_WEIGHTED_LETTERS[idx];
      }
    }
  }

  return { grid, placed };
}

export function generateWordSearch(
  difficulty: Difficulty,
  level: number,
  themeIndexOverride?: number,
): WordSearchPuzzle {
  const config = getWordSearchConfig(difficulty);
  const theme = pickThemeForLevel(level, themeIndexOverride);
  const allThemeWords = getNormalizedThemeWords(theme).filter(
    (w) => w.normalized.length <= config.size,
  );

  for (let attempt = 0; attempt < 25; attempt += 1) {
    const seed = hashStringToSeed(
      `wordsearch-${difficulty}-${level}-${theme.id}-try-${attempt}`,
    );
    const rng = createSeededRng(seed);
    const shuffled = shuffleArray(allThemeWords, rng);
    const selected = shuffled.slice(0, Math.min(config.wordCount + 3, shuffled.length));
    const built = tryBuildBoard(
      config.size,
      selected,
      Math.min(config.wordCount, allThemeWords.length),
      config.directions,
      rng,
    );
    if (built) {
      return {
        rows: config.size,
        cols: config.size,
        grid: built.grid,
        words: built.placed,
        themeId: theme.id,
        themeName: theme.name,
        themeEmoji: theme.emoji,
      };
    }
  }

  // Fallback determinístico garantido (usa todas as 8 direções se necessário)
  const fallbackRng = createSeededRng(hashStringToSeed(`ws-fb-${difficulty}-${level}`));
  const built = tryBuildBoard(
    config.size,
    shuffleArray(allThemeWords, fallbackRng),
    Math.min(config.wordCount, allThemeWords.length),
    DIRS_8,
    fallbackRng,
  );
  if (!built) {
    throw new Error(`Falha ao gerar Caça-Palavras (${difficulty}, nível ${level}).`);
  }
  return {
    rows: config.size,
    cols: config.size,
    grid: built.grid,
    words: built.placed,
    themeId: theme.id,
    themeName: theme.name,
    themeEmoji: theme.emoji,
  };
}

/**
 * Retorna a lista de células em linha reta (H, V ou diagonal 45°) entre start e end.
 * Retorna null se não formar uma das 8 direções válidas.
 */
export function getLineCells(start: GridPos, end: GridPos): GridPos[] | null {
  const dr = end.row - start.row;
  const dc = end.col - start.col;
  if (dr === 0 && dc === 0) return [start];

  const absR = Math.abs(dr);
  const absC = Math.abs(dc);
  if (dr !== 0 && dc !== 0 && absR !== absC) {
    return null;
  }

  const steps = Math.max(absR, absC);
  const stepR = Math.sign(dr);
  const stepC = Math.sign(dc);
  const cells: GridPos[] = [];
  for (let i = 0; i <= steps; i += 1) {
    cells.push({ row: start.row + stepR * i, col: start.col + stepC * i });
  }
  return cells;
}

/**
 * Encaixa suavemente a posição atual do ponteiro na direção mais próxima entre as 8 linhas válidas
 * para deixar o arrasto no celular super ergonômico mesmo com leve tremor do dedo.
 */
export function snapEndToValidLine(
  start: GridPos,
  target: GridPos,
  rows: number,
  cols: number,
): GridPos {
  const dr = target.row - start.row;
  const dc = target.col - start.col;
  if (dr === 0 && dc === 0) return start;

  const angle = Math.atan2(dr, dc);
  const sector = Math.round(angle / (Math.PI / 4));
  const stepR = Math.round(Math.sin((sector * Math.PI) / 4));
  const stepC = Math.round(Math.cos((sector * Math.PI) / 4));

  const dist =
    stepR !== 0 && stepC !== 0
      ? Math.round((Math.abs(dr) + Math.abs(dc)) / 2)
      : Math.max(Math.abs(dr), Math.abs(dc));

  let best = start;
  for (let k = 1; k <= dist; k += 1) {
    const rr = start.row + stepR * k;
    const cc = start.col + stepC * k;
    if (!inBounds(rr, cc, rows, cols)) break;
    best = { row: rr, col: cc };
  }
  return best;
}

/**
 * Verifica se a seleção [start -> end] corresponde a alguma palavra ainda não encontrada
 * (aceitando arrasto tanto do início ao fim quanto do fim ao início).
 */
export function matchWordSelection(
  puzzle: WordSearchPuzzle,
  start: GridPos,
  end: GridPos,
  foundWordIds: readonly string[],
): PlacedWord | null {
  const cells = getLineCells(start, end);
  if (!cells || cells.length < 2) return null;

  const foundSet = new Set(foundWordIds);
  const forwardStr = cells.map((p) => puzzle.grid[p.row]?.[p.col] ?? '').join('');
  const reverseStr = forwardStr.split('').reverse().join('');

  for (const word of puzzle.words) {
    if (foundSet.has(word.id)) continue;
    const sameEndpoints =
      (word.start.row === start.row &&
        word.start.col === start.col &&
        word.end.row === end.row &&
        word.end.col === end.col) ||
      (word.start.row === end.row &&
        word.start.col === end.col &&
        word.end.row === start.row &&
        word.end.col === start.col);

    if (sameEndpoints) {
      return word;
    }

    // Também aceita caso outra ocorrência idêntica exista na grade com exatamente o texto da palavra
    if (
      cells.length === word.normalized.length &&
      (forwardStr === word.normalized || reverseStr === word.normalized)
    ) {
      return {
        ...word,
        start: cells[0],
        end: cells[cells.length - 1],
        cells,
      };
    }
  }

  return null;
}

/** Valida que todas as palavras registradas existem exatamente nas células indicadas da grade. */
export function verifyWordSearchIntegrity(puzzle: WordSearchPuzzle): boolean {
  for (const word of puzzle.words) {
    if (word.cells.length !== word.normalized.length) return false;
    for (let i = 0; i < word.cells.length; i += 1) {
      const { row, col } = word.cells[i];
      if (!inBounds(row, col, puzzle.rows, puzzle.cols)) return false;
      if (puzzle.grid[row][col] !== word.normalized[i]) return false;
    }
  }
  return true;
}
