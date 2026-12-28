import type { Difficulty } from '../../types/game';
import { createSeededRng, hashStringToSeed, type GridPos } from '../shared/gridEngine';

export type NonogramCellMark = 'empty' | 'filled' | 'cross';

export interface NonogramPatternSpec {
  id: string;
  title: string;
  emoji: string;
  rows: readonly string[];
}

export interface NonogramPuzzle {
  id: string;
  title: string;
  emoji: string;
  size: number;
  solution: boolean[][];
  rowHints: number[][];
  colHints: number[][];
  totalFilled: number;
}

export interface NonogramConfig {
  size: number;
  maxLives: number;
  hints: number;
}

export function getNonogramConfig(difficulty: Difficulty): NonogramConfig {
  switch (difficulty) {
    case 'easy':
      return { size: 5, maxLives: 3, hints: 3 };
    case 'normal':
      return { size: 7, maxLives: 3, hints: 3 };
    case 'hard':
      return { size: 8, maxLives: 3, hints: 2 };
    case 'extraHard':
      return { size: 10, maxLives: 3, hints: 2 };
  }
}

export const NONOGRAM_GALLERY: Record<Difficulty, readonly NonogramPatternSpec[]> = {
  easy: [
    {
      id: 'coracao-5',
      title: 'Coração',
      emoji: '❤️',
      rows: ['.X.X.', 'XXXXX', 'XXXXX', '.XXX.', '..X..'],
    },
    {
      id: 'casa-5',
      title: 'Casa',
      emoji: '🏠',
      rows: ['..X..', '.XXX.', 'XXXXX', 'X...X', 'X.X.X'],
    },
    {
      id: 'sorriso-5',
      title: 'Sorriso',
      emoji: '😊',
      rows: ['.X.X.', '.X.X.', '..X..', 'X...X', '.XXX.'],
    },
    {
      id: 'pinheiro-5',
      title: 'Pinheiro',
      emoji: '🌲',
      rows: ['..X..', '.XXX.', 'XXXXX', '.XXX.', '..X..'],
    },
    {
      id: 'coroa-5',
      title: 'Coroa',
      emoji: '👑',
      rows: ['X.X.X', 'X.X.X', 'XXXXX', 'XXXXX', '.XXX.'],
    },
    {
      id: 'nota-5',
      title: 'Nota Musical',
      emoji: '🎵',
      rows: ['..XXX', '..X..', '..X..', 'XXX..', 'XXX..'],
    },
    {
      id: 'seta-5',
      title: 'Seta',
      emoji: '⬆️',
      rows: ['..X..', '.XXX.', 'XXXXX', '..X..', '..X..'],
    },
    {
      id: 'xicara-5',
      title: 'Xícara',
      emoji: '☕',
      rows: ['XXXX.', 'X..XX', 'X..XX', 'XXXX.', '.XX..'],
    },
  ],
  normal: [
    {
      id: 'gatinho-7',
      title: 'Gatinho',
      emoji: '🐱',
      rows: [
        'X.....X',
        'XX...XX',
        'XXXXXXX',
        'X.XXX.X',
        'XXXXXXX',
        '.XX.XX.',
        '..XXX..',
      ],
    },
    {
      id: 'foguete-7',
      title: 'Foguete',
      emoji: '🚀',
      rows: [
        '...X...',
        '..XXX..',
        '.XX.XX.',
        '.XXXXX.',
        '.XXXXX.',
        'XX.X.XX',
        'X..X..X',
      ],
    },
    {
      id: 'ancora-7',
      title: 'Âncora',
      emoji: '⚓',
      rows: [
        '...X...',
        '..X.X..',
        '...X...',
        '.XXXXX.',
        '...X...',
        'X..X..X',
        '.XXXXX.',
      ],
    },
    {
      id: 'estrela-7',
      title: 'Estrela',
      emoji: '⭐',
      rows: [
        '...X...',
        '..XXX..',
        'XXXXXXX',
        '.XXXXX.',
        '..XXX..',
        '.XX.XX.',
        'X.....X',
      ],
    },
    {
      id: 'arvore-7',
      title: 'Árvore',
      emoji: '🌳',
      rows: [
        '..XXX..',
        '.XXXXX.',
        'XXXXXXX',
        'XXXXXXX',
        '.XXXXX.',
        '...X...',
        '..XXX..',
      ],
    },
    {
      id: 'borboleta-7',
      title: 'Borboleta',
      emoji: '🦋',
      rows: [
        'XX...XX',
        'XXX.XXX',
        'XXXXXXX',
        '.XXXXX.',
        'XXXXXXX',
        'XXX.XXX',
        'XX...XX',
      ],
    },
  ],
  hard: [
    {
      id: 'coroa-8',
      title: 'Coroa Real',
      emoji: '👑',
      rows: [
        'X..XX..X',
        'X..XX..X',
        'XX.XX.XX',
        'XXXXXXXX',
        'XXXXXXXX',
        'XXXXXXXX',
        '.XXXXXX.',
        '.XXXXXX.',
      ],
    },
    {
      id: 'robo-8',
      title: 'Robô',
      emoji: '🤖',
      rows: [
        '...XX...',
        '.XXXXXX.',
        'XX.XX.XX',
        'XXXXXXXX',
        '.XX..XX.',
        '.XXXXXX.',
        '..XXXX..',
        '.XX..XX.',
      ],
    },
    {
      id: 'peixe-8',
      title: 'Peixe',
      emoji: '🐟',
      rows: [
        '...XXX..',
        '..XXXXX.',
        'X.XXXX.X',
        'XXXXXXXX',
        'XXXXXXXX',
        'X.XXXXXX',
        '..XXXXX.',
        '...XXX..',
      ],
    },
    {
      id: 'guardachuva-8',
      title: 'Guarda-Chuva',
      emoji: '☂️',
      rows: [
        '...XX...',
        '.XXXXXX.',
        'XXXXXXXX',
        'X..XX..X',
        '...XX...',
        '...XX...',
        '.X.XX...',
        '..XX....',
      ],
    },
    {
      id: 'castelo-8',
      title: 'Castelo',
      emoji: '🏰',
      rows: [
        'X.X..X.X',
        'XXX..XXX',
        'XXXXXXXX',
        'X.XXXX.X',
        'XXXXXXXX',
        'XXX..XXX',
        'XXX..XXX',
        'XXXXXXXX',
      ],
    },
  ],
  extraHard: [
    {
      id: 'nota-10',
      title: 'Melodia',
      emoji: '🎶',
      rows: [
        '...XXXXXXX',
        '...XXXXXXX',
        '...XX...XX',
        '...XX...XX',
        '...XX...XX',
        '.XXXX..XXX',
        'XXXXX.XXXX',
        'XXXXX.XXXX',
        '.XXX...XXX',
        '..X.....X.',
      ],
    },
    {
      id: 'coruja-10',
      title: 'Coruja',
      emoji: '🦉',
      rows: [
        '.XX....XX.',
        'XXXX..XXXX',
        'XXXXXXXXXX',
        'XX.XXXX.XX',
        'XXXXXXXXXX',
        '.XXX..XXX.',
        '.XXXXXXXX.',
        '..XXXXXX..',
        '..XX..XX..',
        '.XXX..XXX.',
      ],
    },
    {
      id: 'diamante-10',
      title: 'Diamante',
      emoji: '💎',
      rows: [
        '..XXXXXX..',
        '.XXXXXXXX.',
        'XX.XXXX.XX',
        'XXXXXXXXXX',
        'XXXXXXXXXX',
        '.XXXXXXXX.',
        '..XXXXXX..',
        '...XXXX...',
        '....XX....',
        '....XX....',
      ],
    },
    {
      id: 'barco-10',
      title: 'Veleiro',
      emoji: '⛵',
      rows: [
        '....XX....',
        '....XXX...',
        '...XXXX...',
        '..XXXXX...',
        '.XXXXXX.X.',
        'XXXXXXX.XX',
        '....XX....',
        'XXXXXXXXXX',
        '.XXXXXXXX.',
        '..XXXXXX..',
      ],
    },
  ],
};

/**
 * Calcula as pistas numéricas exatas de uma linha ou coluna booleana.
 * Ex.: [true, true, false, true] -> [2, 1]. Linha toda falsa -> [0].
 */
export function computeLineHints(line: readonly boolean[]): number[] {
  const runs: number[] = [];
  let count = 0;
  for (let i = 0; i < line.length; i += 1) {
    if (line[i]) {
      count += 1;
    } else if (count > 0) {
      runs.push(count);
      count = 0;
    }
  }
  if (count > 0) runs.push(count);
  return runs.length > 0 ? runs : [0];
}

export function hintsEqual(a: readonly number[], b: readonly number[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

export function buildPuzzleFromSolution(
  id: string,
  title: string,
  emoji: string,
  solution: boolean[][],
): NonogramPuzzle {
  const size = solution.length;
  const rowHints = solution.map((row) => computeLineHints(row));
  const colHints: number[][] = [];
  let totalFilled = 0;

  for (let c = 0; c < size; c += 1) {
    const col: boolean[] = [];
    for (let r = 0; r < size; r += 1) {
      const val = Boolean(solution[r][c]);
      col.push(val);
      if (val) totalFilled += 1;
    }
    colHints.push(computeLineHints(col));
  }

  return {
    id,
    title,
    emoji,
    size,
    solution,
    rowHints,
    colHints,
    totalFilled,
  };
}

function parsePatternSpec(spec: NonogramPatternSpec): NonogramPuzzle {
  const solution = spec.rows.map((rowStr) =>
    Array.from(rowStr).map((ch) => ch === 'X' || ch === '#'),
  );
  return buildPuzzleFromSolution(spec.id, spec.title, spec.emoji, solution);
}

function generateProceduralSolution(size: number, seed: number): boolean[][] {
  const rng = createSeededRng(seed);
  const symmetric = rng() < 0.5;
  const targetDensity = size <= 5 ? 0.58 : size <= 8 ? 0.55 : 0.52;

  const grid: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));

  for (let r = 0; r < size; r += 1) {
    const limitCol = symmetric ? Math.ceil(size / 2) : size;
    for (let c = 0; c < limitCol; c += 1) {
      // Leve coesão com vizinho esquerdo/superior para formar blocos legíveis de pixel art
      const leftFilled = c > 0 && grid[r][c - 1];
      const topFilled = r > 0 && grid[r - 1][c];
      const bonus = (leftFilled ? 0.12 : 0) + (topFilled ? 0.1 : 0);
      const val = rng() < Math.min(0.84, targetDensity - 0.08 + bonus);
      grid[r][c] = val;
      if (symmetric) {
        grid[r][size - 1 - c] = val;
      }
    }
  }

  // Garante que nenhuma linha nem coluna fique totalmente vazia ou 100% trivial
  for (let r = 0; r < size; r += 1) {
    const filled = grid[r].filter(Boolean).length;
    if (filled === 0) {
      const c = Math.floor(rng() * size);
      grid[r][c] = true;
    } else if (filled === size) {
      const c = Math.floor(rng() * size);
      grid[r][c] = false;
    }
  }
  for (let c = 0; c < size; c += 1) {
    let filled = 0;
    for (let r = 0; r < size; r += 1) if (grid[r][c]) filled += 1;
    if (filled === 0) {
      const r = Math.floor(rng() * size);
      grid[r][c] = true;
    }
  }

  return grid;
}

export function generateNonogramPuzzle(difficulty: Difficulty, level: number): NonogramPuzzle {
  const safeLevel = Math.max(1, Math.floor(level));
  const gallery = NONOGRAM_GALLERY[difficulty];

  if (safeLevel <= gallery.length) {
    return parsePatternSpec(gallery[safeLevel - 1]);
  }

  const { size } = getNonogramConfig(difficulty);
  const seed = hashStringToSeed(`nonogram-${difficulty}-level-${safeLevel}`);
  const solution = generateProceduralSolution(size, seed);
  return buildPuzzleFromSolution(
    `proc-${difficulty}-${safeLevel}`,
    `Mosaico #${safeLevel}`,
    '🎨',
    solution,
  );
}

export function createEmptyNonogramBoard(size: number): NonogramCellMark[][] {
  return Array.from({ length: size }, () => Array<NonogramCellMark>(size).fill('empty'));
}

export function isRowSatisfied(
  board: readonly (readonly NonogramCellMark[])[],
  rowHints: readonly (readonly number[])[],
  row: number,
): boolean {
  const playerBools = board[row].map((cell) => cell === 'filled');
  return hintsEqual(computeLineHints(playerBools), rowHints[row]);
}

export function isColSatisfied(
  board: readonly (readonly NonogramCellMark[])[],
  colHints: readonly (readonly number[])[],
  col: number,
): boolean {
  const playerBools = board.map((row) => row[col] === 'filled');
  return hintsEqual(computeLineHints(playerBools), colHints[col]);
}

export function isNonogramSolved(
  board: readonly (readonly NonogramCellMark[])[],
  puzzle: NonogramPuzzle,
): boolean {
  for (let r = 0; r < puzzle.size; r += 1) {
    if (!isRowSatisfied(board, puzzle.rowHints, r)) return false;
  }
  for (let c = 0; c < puzzle.size; c += 1) {
    if (!isColSatisfied(board, puzzle.colHints, c)) return false;
  }
  return true;
}

/**
 * Marca automaticamente com 'cross' (×) as células ainda vazias de qualquer linha ou coluna
 * cujas células preenchidas já correspondem 100% à solução dessa linha/coluna.
 */
export function autoMarkCompletedLines(
  board: readonly (readonly NonogramCellMark[])[],
  puzzle: NonogramPuzzle,
): NonogramCellMark[][] {
  const next = board.map((row) => [...row]);
  const { size, solution } = puzzle;

  for (let r = 0; r < size; r += 1) {
    let rowAllTargetsFilled = true;
    for (let c = 0; c < size; c += 1) {
      if (solution[r][c] && next[r][c] !== 'filled') {
        rowAllTargetsFilled = false;
        break;
      }
    }
    if (rowAllTargetsFilled) {
      for (let c = 0; c < size; c += 1) {
        if (next[r][c] === 'empty') next[r][c] = 'cross';
      }
    }
  }

  for (let c = 0; c < size; c += 1) {
    let colAllTargetsFilled = true;
    for (let r = 0; r < size; r += 1) {
      if (solution[r][c] && next[r][c] !== 'filled') {
        colAllTargetsFilled = false;
        break;
      }
    }
    if (colAllTargetsFilled) {
      for (let r = 0; r < size; r += 1) {
        if (next[r][c] === 'empty') next[r][c] = 'cross';
      }
    }
  }

  return next;
}

export function getNonogramHint(
  board: readonly (readonly NonogramCellMark[])[],
  puzzle: NonogramPuzzle,
): GridPos | null {
  for (let r = 0; r < puzzle.size; r += 1) {
    for (let c = 0; c < puzzle.size; c += 1) {
      if (puzzle.solution[r][c] && board[r][c] !== 'filled') {
        return { row: r, col: c };
      }
    }
  }
  return null;
}
