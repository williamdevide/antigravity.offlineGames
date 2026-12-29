import type { Difficulty } from '../../types/game';
import { normalizePtBr } from '../shared/gridEngine';

export type CrosswordDirection = 'H' | 'V';

export interface CrosswordEntrySpec {
  direction: CrosswordDirection;
  row: number;
  col: number;
  displayAnswer: string;
  clue: string;
}

export interface CrosswordWord extends CrosswordEntrySpec {
  id: string;
  number: number;
  answer: string; // normalized A-Z
  cells: { row: number; col: number }[];
}

export interface CrosswordPuzzle {
  id: string;
  difficulty: Difficulty;
  title: string;
  theme: string;
  rows: number;
  cols: number;
  words: readonly CrosswordWord[];
  solution: (string | null)[][]; // null = block cell (#)
  displaySolution: (string | null)[][];
  cellNumbers: (number | null)[][];
}

export interface CrosswordState {
  puzzle: CrosswordPuzzle;
  level: number;
  grid: string[][]; // '' for empty playable cell
  revealedCells: string[]; // "r,c" keys revealed by hint
  selectedRow: number;
  selectedCol: number;
  direction: CrosswordDirection;
  showErrors: boolean;
  hintsLeft: number;
  mistakesChecked: number;
  status: 'playing' | 'won';
}

interface RawPuzzle {
  id: string;
  difficulty: Difficulty;
  title: string;
  theme: string;
  rows: number;
  cols: number;
  entries: readonly CrosswordEntrySpec[];
}

function buildPuzzle(raw: RawPuzzle): CrosswordPuzzle {
  const solution: (string | null)[][] = Array.from({ length: raw.rows }, () =>
    Array.from({ length: raw.cols }, () => null),
  );
  const displaySolution: (string | null)[][] = Array.from({ length: raw.rows }, () =>
    Array.from({ length: raw.cols }, () => null),
  );

  // Atribui numeração oficial em ordem de leitura (linha, coluna)
  const starts = new Set<string>();
  for (const e of raw.entries) {
    starts.add(`${e.row},${e.col}`);
  }
  const sortedStarts = Array.from(starts)
    .map((key) => {
      const [r, c] = key.split(',').map(Number);
      return { r, c };
    })
    .sort((a, b) => a.r - b.r || a.c - b.c);

  const numberMap = new Map<string, number>();
  const cellNumbers: (number | null)[][] = Array.from({ length: raw.rows }, () =>
    Array.from({ length: raw.cols }, () => null),
  );
  sortedStarts.forEach(({ r, c }, idx) => {
    const num = idx + 1;
    numberMap.set(`${r},${c}`, num);
    if (r >= 0 && r < raw.rows && c >= 0 && c < raw.cols) {
      cellNumbers[r][c] = num;
    }
  });

  const words: CrosswordWord[] = raw.entries.map((entry) => {
    const answer = normalizePtBr(entry.displayAnswer);
    const displayChars = Array.from(entry.displayAnswer.toUpperCase());
    const cells: { row: number; col: number }[] = [];

    for (let i = 0; i < answer.length; i += 1) {
      const r = entry.row + (entry.direction === 'V' ? i : 0);
      const c = entry.col + (entry.direction === 'H' ? i : 0);
      cells.push({ row: r, col: c });
      if (r >= 0 && r < raw.rows && c >= 0 && c < raw.cols) {
        solution[r][c] = answer[i];
        displaySolution[r][c] = displayChars[i] ?? answer[i];
      }
    }

    const number = numberMap.get(`${entry.row},${entry.col}`) ?? 1;
    return {
      ...entry,
      id: `${entry.direction}-${number}-${entry.row}-${entry.col}`,
      number,
      answer,
      cells,
    };
  });

  words.sort((a, b) =>
    a.direction !== b.direction ? (a.direction === 'H' ? -1 : 1) : a.number - b.number,
  );

  return {
    id: raw.id,
    difficulty: raw.difficulty,
    title: raw.title,
    theme: raw.theme,
    rows: raw.rows,
    cols: raw.cols,
    words,
    solution,
    displaySolution,
    cellNumbers,
  };
}

const RAW_PUZZLES: readonly RawPuzzle[] = [
  // ===================== FÁCIL (4 grades 5×5) =====================
  {
    id: 'easy-animais',
    difficulty: 'easy',
    title: 'Reino Animal',
    theme: 'Animais',
    rows: 5,
    cols: 5,
    entries: [
      { direction: 'H', row: 1, col: 0, displayAnswer: 'GATOS', clue: 'Felinos domésticos que adoram ronronar' },
      { direction: 'H', row: 3, col: 0, displayAnswer: 'SOPRA', clue: 'Ação do vento ao balançar as árvores' },
      { direction: 'V', row: 0, col: 1, displayAnswer: 'PATOS', clue: 'Aves aquáticas de bico achatado' },
      { direction: 'V', row: 0, col: 3, displayAnswer: 'COBRA', clue: 'Réptil sem patas que rasteja' },
    ],
  },
  {
    id: 'easy-comida',
    difficulty: 'easy',
    title: 'Mesa Farta',
    theme: 'Comidas',
    rows: 5,
    cols: 5,
    entries: [
      { direction: 'H', row: 1, col: 0, displayAnswer: 'SOPAS', clue: 'Refeições quentinhas servidas em tigela' },
      { direction: 'H', row: 3, col: 0, displayAnswer: 'POVOS', clue: 'Comunidades e nações do mundo' },
      { direction: 'V', row: 0, col: 1, displayAnswer: 'BOLOS', clue: 'Doces assados presentes em aniversários' },
      { direction: 'V', row: 0, col: 3, displayAnswer: 'PATOS', clue: 'Aves que nadam em lagos' },
    ],
  },
  {
    id: 'easy-natureza',
    difficulty: 'easy',
    title: 'Sol & Praia',
    theme: 'Natureza',
    rows: 5,
    cols: 5,
    entries: [
      { direction: 'H', row: 1, col: 0, displayAnswer: 'AREIA', clue: 'Grãos finos que cobrem a praia' },
      { direction: 'H', row: 3, col: 0, displayAnswer: 'MONTE', clue: 'Elevação natural de terra ou rocha' },
      { direction: 'V', row: 0, col: 1, displayAnswer: 'ARCOS', clue: 'Curvas arquitetônicas ou de flechas' },
      { direction: 'V', row: 0, col: 3, displayAnswer: 'PISTA', clue: 'Local preparado para corridas ou voos' },
    ],
  },
  {
    id: 'easy-escola',
    difficulty: 'easy',
    title: 'Sala de Aula',
    theme: 'Estudo',
    rows: 5,
    cols: 5,
    entries: [
      { direction: 'H', row: 1, col: 0, displayAnswer: 'LIVRO', clue: 'Conjunto de páginas para leitura' },
      { direction: 'H', row: 3, col: 0, displayAnswer: 'PAPEL', clue: 'Folha fina onde escrevemos ou desenhamos' },
      { direction: 'V', row: 0, col: 1, displayAnswer: 'VIDAS', clue: 'Histórias e existências humanas' },
      { direction: 'V', row: 0, col: 3, displayAnswer: 'ARTES', clue: 'Pintura, música, escultura e dança' },
    ],
  },

  // ===================== NORMAL (4 grades 6×6) =====================
  {
    id: 'normal-viagem',
    difficulty: 'normal',
    title: 'Rota do Dia',
    theme: 'Cotidiano',
    rows: 6,
    cols: 6,
    entries: [
      { direction: 'H', row: 1, col: 0, displayAnswer: 'VIAGEM', clue: 'Passeio para conhecer outro lugar' },
      { direction: 'H', row: 3, col: 0, displayAnswer: 'CORUJA', clue: 'Ave noturna símbolo de sabedoria' },
      { direction: 'V', row: 0, col: 1, displayAnswer: 'TIJOLO', clue: 'Bloco usado para erguer paredes' },
      { direction: 'V', row: 0, col: 4, displayAnswer: 'FEIJÃO', clue: 'Grão clássico que acompanha o arroz' },
    ],
  },
  {
    id: 'normal-lazer',
    difficulty: 'normal',
    title: 'Cinema & Sabor',
    theme: 'Lazer',
    rows: 6,
    cols: 6,
    entries: [
      { direction: 'H', row: 1, col: 0, displayAnswer: 'PIPOCA', clue: 'Milho estourado típico de filmes' },
      { direction: 'H', row: 4, col: 0, displayAnswer: 'FEIJÃO', clue: 'Base da feijoada brasileira' },
      { direction: 'V', row: 0, col: 1, displayAnswer: 'VIAGEM', clue: 'Deslocamento para férias ou trabalho' },
      { direction: 'V', row: 0, col: 3, displayAnswer: 'CORUJA', clue: 'Ave que enxerga bem à noite' },
      { direction: 'V', row: 0, col: 5, displayAnswer: 'CARRO', clue: 'Veículo de quatro rodas' },
    ],
  },
  {
    id: 'normal-natureza',
    difficulty: 'normal',
    title: 'Vento & Mar',
    theme: 'Natureza',
    rows: 6,
    cols: 6,
    entries: [
      { direction: 'H', row: 0, col: 0, displayAnswer: 'JANELA', clue: 'Abertura da casa que traz luz e ar' },
      { direction: 'H', row: 2, col: 0, displayAnswer: 'TUCANO', clue: 'Ave brasileira de bico colorido' },
      { direction: 'H', row: 4, col: 0, displayAnswer: 'COELHO', clue: 'Animal de orelhas compridas' },
      { direction: 'V', row: 0, col: 1, displayAnswer: 'ALUNO', clue: 'Pessoa que estuda em uma escola' },
      { direction: 'V', row: 0, col: 4, displayAnswer: 'LANCHA', clue: 'Barco rápido movido a motor' },
    ],
  },
  {
    id: 'normal-tempo',
    difficulty: 'normal',
    title: 'Jardim & Jogo',
    theme: 'Variedades',
    rows: 6,
    cols: 6,
    entries: [
      { direction: 'H', row: 1, col: 0, displayAnswer: 'PRAIA', clue: 'Faixa de areia junto ao oceano' },
      { direction: 'H', row: 3, col: 0, displayAnswer: 'FLORES', clue: 'Partes coloridas e perfumadas das plantas' },
      { direction: 'H', row: 5, col: 0, displayAnswer: 'XADREZ', clue: 'Jogo de estratégia em tabuleiro 8×8' },
      { direction: 'V', row: 0, col: 1, displayAnswer: 'ORELHA', clue: 'Parte externa usada para ouvir' },
      { direction: 'V', row: 0, col: 4, displayAnswer: 'TAPETE', clue: 'Peça de tecido que decora o chão' },
    ],
  },

  // ===================== DIFÍCIL (4 grades 7×7) =====================
  {
    id: 'hard-tech',
    difficulty: 'hard',
    title: 'Mundo Digital',
    theme: 'Tecnologia',
    rows: 7,
    cols: 7,
    entries: [
      { direction: 'H', row: 1, col: 0, displayAnswer: 'TECLADO', clue: 'Periférico cheio de teclas para digitar' },
      { direction: 'H', row: 3, col: 0, displayAnswer: 'MÉDICO', clue: 'Profissional que cuida da saúde' },
      { direction: 'H', row: 5, col: 1, displayAnswer: 'TEATRO', clue: 'Arte cênica apresentada em palco' },
      { direction: 'V', row: 0, col: 1, displayAnswer: 'DESERTO', clue: 'Região árida com pouquíssima chuva' },
      { direction: 'V', row: 0, col: 4, displayAnswer: 'CASCATA', clue: 'Queda d água natural em rochas' },
    ],
  },
  {
    id: 'hard-cosmos',
    difficulty: 'hard',
    title: 'Céu & Sabor',
    theme: 'Variedades',
    rows: 7,
    cols: 7,
    entries: [
      { direction: 'H', row: 1, col: 0, displayAnswer: 'SAPATO', clue: 'Calçado fechado usado nos pés' },
      { direction: 'H', row: 3, col: 0, displayAnswer: 'PALADAR', clue: 'Sentido que distingue os sabores' },
      { direction: 'H', row: 5, col: 0, displayAnswer: 'PIPOCA', clue: 'Lanche crocante feito com milho' },
      { direction: 'V', row: 0, col: 1, displayAnswer: 'GALÁXIA', clue: 'Sistema gigante formado por bilhões de estrelas' },
      { direction: 'V', row: 0, col: 3, displayAnswer: 'MACACO', clue: 'Primata ágil que vive em árvores' },
      { direction: 'V', row: 0, col: 5, displayAnswer: 'CORAÇÃO', clue: 'Órgão que bombeia sangue pelo corpo' },
    ],
  },
  {
    id: 'hard-musica',
    difficulty: 'hard',
    title: 'Palco & Som',
    theme: 'Música',
    rows: 7,
    cols: 7,
    entries: [
      { direction: 'H', row: 0, col: 0, displayAnswer: 'ACORDE', clue: 'Conjunto de notas tocadas juntas' },
      { direction: 'H', row: 2, col: 0, displayAnswer: 'ARTISTA', clue: 'Pessoa que cria obras de arte' },
      { direction: 'H', row: 5, col: 0, displayAnswer: 'MAESTRO', clue: 'Quem rege uma orquestra' },
      { direction: 'V', row: 0, col: 1, displayAnswer: 'CORAÇÃO', clue: 'Símbolo clássico de afeto e amor' },
      { direction: 'V', row: 0, col: 4, displayAnswer: 'DESERTO', clue: 'Ambiente seco cheio de dunas' },
    ],
  },
  {
    id: 'hard-familia',
    difficulty: 'hard',
    title: 'Vida ao Ar Livre',
    theme: 'Esporte & Lar',
    rows: 7,
    cols: 7,
    entries: [
      { direction: 'H', row: 1, col: 0, displayAnswer: 'NATAÇÃO', clue: 'Esporte praticado dentro da água' },
      { direction: 'H', row: 4, col: 0, displayAnswer: 'FAMÍLIA', clue: 'Grupo de pessoas unidas por laços afetivos' },
      { direction: 'H', row: 6, col: 0, displayAnswer: 'RAPOSA', clue: 'Animal silvestre conhecido pela esperteza' },
      { direction: 'V', row: 0, col: 1, displayAnswer: 'CASCATA', clue: 'Pequena cachoeira em rios' },
      { direction: 'V', row: 0, col: 3, displayAnswer: 'JANEIRO', clue: 'Primeiro mês do ano' },
      { direction: 'V', row: 0, col: 5, displayAnswer: 'CADEIRA', clue: 'Assento individual com encosto' },
    ],
  },

  // ===================== MUITO DIFÍCIL (4 grades 8×8 e 9×9) =====================
  {
    id: 'extra-festa',
    difficulty: 'extraHard',
    title: 'Festa & Espaço',
    theme: 'Cultura',
    rows: 8,
    cols: 8,
    entries: [
      { direction: 'H', row: 1, col: 0, displayAnswer: 'CARNAVAL', clue: 'Grande festa popular brasileira em fevereiro' },
      { direction: 'H', row: 3, col: 1, displayAnswer: 'METEORO', clue: 'Luz riscando o céu noturno' },
      { direction: 'H', row: 5, col: 0, displayAnswer: 'INVERNO', clue: 'Estação mais fria do ano' },
      { direction: 'V', row: 0, col: 1, displayAnswer: 'HARMONIA', clue: 'Equilíbrio agradável entre sons ou cores' },
      { direction: 'V', row: 0, col: 4, displayAnswer: 'PADEIRO', clue: 'Profissional que prepara pães frescos' },
      { direction: 'V', row: 0, col: 6, displayAnswer: 'BAIRRO', clue: 'Subdivisão residencial de uma cidade' },
    ],
  },
  {
    id: 'extra-historia',
    difficulty: 'extraHard',
    title: 'Grandes Mistérios',
    theme: 'Conhecimento',
    rows: 8,
    cols: 8,
    entries: [
      { direction: 'H', row: 1, col: 0, displayAnswer: 'GALÁXIA', clue: 'Conjunto colossal de estrelas e poeira cósmica' },
      { direction: 'H', row: 3, col: 1, displayAnswer: 'MAESTRO', clue: 'Regente que guia os músicos com a batuta' },
      { direction: 'H', row: 6, col: 0, displayAnswer: 'PIRÂMIDE', clue: 'Monumento antigo famoso no Egito' },
      { direction: 'V', row: 0, col: 1, displayAnswer: 'HARMONIA', clue: 'Combinação equilibrada de acordes' },
      { direction: 'V', row: 0, col: 3, displayAnswer: 'BATERIA', clue: 'Instrumento de percussão que dita o ritmo' },
      { direction: 'V', row: 0, col: 5, displayAnswer: 'HISTÓRIA', clue: 'Estudo dos acontecimentos do passado' },
    ],
  },
  {
    id: 'extra-escola',
    difficulty: 'extraHard',
    title: 'Horizonte Amplo',
    theme: 'Educação',
    rows: 9,
    cols: 9,
    entries: [
      { direction: 'V', row: 0, col: 2, displayAnswer: 'PROFESSOR', clue: 'Profissional dedicado a ensinar' },
      { direction: 'V', row: 0, col: 6, displayAnswer: 'ESPERANÇA', clue: 'Sentimento de confiança no futuro' },
      { direction: 'H', row: 1, col: 0, displayAnswer: 'GAROTAS', clue: 'Plural de menina ou jovem' },
      { direction: 'H', row: 4, col: 1, displayAnswer: 'METEORO', clue: 'Rocha espacial que brilha ao entrar na atmosfera' },
      { direction: 'H', row: 7, col: 1, displayAnswer: 'BORRACHA', clue: 'Material escolar usado para apagar lápis' },
    ],
  },
  {
    id: 'extra-jardim',
    difficulty: 'extraHard',
    title: 'Cores do Mundo',
    theme: 'Variedades',
    rows: 9,
    cols: 9,
    entries: [
      { direction: 'V', row: 0, col: 1, displayAnswer: 'BORBOLETA', clue: 'Inseto de asas coloridas que nasce lagarta' },
      { direction: 'V', row: 0, col: 5, displayAnswer: 'SIMPATIA', clue: 'Qualidade de quem é amável e cativante' },
      { direction: 'H', row: 1, col: 0, displayAnswer: 'BOMBEIRO', clue: 'Profissional que combate incêndios' },
      { direction: 'H', row: 4, col: 0, displayAnswer: 'CORAÇÃO', clue: 'Órgão vital ligado à circulação sanguínea' },
      { direction: 'H', row: 7, col: 1, displayAnswer: 'TECLADO', clue: 'Conjunto de teclas usado no computador' },
    ],
  },
];

export const CROSSWORD_PUZZLES: readonly CrosswordPuzzle[] = RAW_PUZZLES.map(buildPuzzle);

export function getCrosswordsByDifficulty(difficulty: Difficulty): CrosswordPuzzle[] {
  return CROSSWORD_PUZZLES.filter((p) => p.difficulty === difficulty);
}

export function createCrosswordGame(
  difficulty: Difficulty,
  level: number,
  puzzleIndex?: number,
): CrosswordState {
  const pool = getCrosswordsByDifficulty(difficulty);
  const idx =
    puzzleIndex !== undefined
      ? ((puzzleIndex % pool.length) + pool.length) % pool.length
      : (Math.max(1, level) - 1) % pool.length;
  const puzzle = pool[idx];

  const firstWord = puzzle.words[0];
  const grid = Array.from({ length: puzzle.rows }, () =>
    Array.from({ length: puzzle.cols }, () => ''),
  );
  const hintsLeft =
    difficulty === 'easy' ? 4 : difficulty === 'normal' ? 3 : difficulty === 'hard' ? 3 : 2;

  return {
    puzzle,
    level,
    grid,
    revealedCells: [],
    selectedRow: firstWord.row,
    selectedCol: firstWord.col,
    direction: firstWord.direction,
    showErrors: false,
    hintsLeft,
    mistakesChecked: 0,
    status: 'playing',
  };
}

export function getWordsAtCell(
  puzzle: CrosswordPuzzle,
  row: number,
  col: number,
): { H?: CrosswordWord; V?: CrosswordWord } {
  const res: { H?: CrosswordWord; V?: CrosswordWord } = {};
  for (const w of puzzle.words) {
    if (w.cells.some((c) => c.row === row && c.col === col)) {
      res[w.direction] = w;
    }
  }
  return res;
}

export function getActiveCrosswordWord(state: CrosswordState): CrosswordWord | null {
  const atCell = getWordsAtCell(state.puzzle, state.selectedRow, state.selectedCol);
  return atCell[state.direction] ?? atCell.H ?? atCell.V ?? state.puzzle.words[0] ?? null;
}

export function selectCrosswordCell(
  state: CrosswordState,
  row: number,
  col: number,
): CrosswordState {
  if (
    row < 0 ||
    col < 0 ||
    row >= state.puzzle.rows ||
    col >= state.puzzle.cols ||
    state.puzzle.solution[row][col] === null
  ) {
    return state;
  }

  const atCell = getWordsAtCell(state.puzzle, row, col);
  let nextDir = state.direction;

  if (row === state.selectedRow && col === state.selectedCol) {
    // Tocar na mesma casa alterna entre Horizontal e Vertical quando ambas existem
    if (atCell.H && atCell.V) {
      nextDir = state.direction === 'H' ? 'V' : 'H';
    }
  } else if (!atCell[nextDir]) {
    nextDir = atCell.H ? 'H' : 'V';
  }

  return {
    ...state,
    selectedRow: row,
    selectedCol: col,
    direction: nextDir,
  };
}

export function selectCrosswordWord(state: CrosswordState, wordId: string): CrosswordState {
  const word = state.puzzle.words.find((w) => w.id === wordId);
  if (!word) return state;
  // Seleciona a primeira célula ainda vazia da palavra, ou a primeira célula
  const firstEmpty = word.cells.find((c) => !state.grid[c.row][c.col]);
  const target = firstEmpty ?? word.cells[0];
  return {
    ...state,
    selectedRow: target.row,
    selectedCol: target.col,
    direction: word.direction,
  };
}

export function isCrosswordSolved(puzzle: CrosswordPuzzle, grid: string[][]): boolean {
  for (let r = 0; r < puzzle.rows; r += 1) {
    for (let c = 0; c < puzzle.cols; c += 1) {
      const target = puzzle.solution[r][c];
      if (target === null) continue;
      if (normalizePtBr(grid[r]?.[c] ?? '') !== target) {
        return false;
      }
    }
  }
  return true;
}

export function inputCrosswordLetter(state: CrosswordState, rawLetter: string): CrosswordState {
  if (state.status !== 'playing') return state;
  const letter = normalizePtBr(rawLetter).slice(0, 1);
  if (!/^[A-Z]$/.test(letter)) return state;
  const { selectedRow: r, selectedCol: c, puzzle } = state;
  if (puzzle.solution[r]?.[c] === null) return state;

  const key = `${r},${c}`;
  const isLocked = state.revealedCells.includes(key);
  const grid = state.grid.map((row) => [...row]);
  if (!isLocked) {
    grid[r][c] = letter;
  }

  const solved = isCrosswordSolved(puzzle, grid);
  let nextRow = r;
  let nextCol = c;

  if (!solved) {
    const active = getActiveCrosswordWord(state);
    if (active) {
      const curIdx = active.cells.findIndex((cell) => cell.row === r && cell.col === c);
      if (curIdx >= 0 && curIdx < active.cells.length - 1) {
        const nextCell = active.cells[curIdx + 1];
        nextRow = nextCell.row;
        nextCol = nextCell.col;
      }
    }
  }

  return {
    ...state,
    grid,
    selectedRow: nextRow,
    selectedCol: nextCol,
    status: solved ? 'won' : 'playing',
  };
}

export function eraseCrosswordCell(state: CrosswordState): CrosswordState {
  if (state.status !== 'playing') return state;
  const { selectedRow: r, selectedCol: c } = state;
  const key = `${r},${c}`;
  const grid = state.grid.map((row) => [...row]);

  if (grid[r][c] && !state.revealedCells.includes(key)) {
    grid[r][c] = '';
    return { ...state, grid };
  }

  // Se já está vazia, recua uma casa na palavra ativa
  const active = getActiveCrosswordWord(state);
  if (!active) return state;
  const idx = active.cells.findIndex((cell) => cell.row === r && cell.col === c);
  if (idx <= 0) return state;
  const prev = active.cells[idx - 1];
  const prevKey = `${prev.row},${prev.col}`;
  if (!state.revealedCells.includes(prevKey)) {
    grid[prev.row][prev.col] = '';
  }
  return {
    ...state,
    grid,
    selectedRow: prev.row,
    selectedCol: prev.col,
  };
}

export function moveCrosswordCursor(
  state: CrosswordState,
  dr: number,
  dc: number,
): CrosswordState {
  const { puzzle } = state;
  let r = state.selectedRow + dr;
  let c = state.selectedCol + dc;
  while (r >= 0 && c >= 0 && r < puzzle.rows && c < puzzle.cols) {
    if (puzzle.solution[r][c] !== null) {
      return selectCrosswordCell(state, r, c);
    }
    r += dr;
    c += dc;
  }
  return state;
}

export function useCrosswordHint(state: CrosswordState): {
  state: CrosswordState;
  revealed: { row: number; col: number; letter: string } | null;
} {
  if (state.status !== 'playing' || state.hintsLeft <= 0) {
    return { state, revealed: null };
  }

  const active = getActiveCrosswordWord(state);
  const candidateCells: { row: number; col: number }[] = [];

  if (active) {
    for (const cell of active.cells) {
      if (state.grid[cell.row][cell.col] !== state.puzzle.solution[cell.row][cell.col]) {
        candidateCells.push(cell);
      }
    }
  }

  if (candidateCells.length === 0) {
    for (let r = 0; r < state.puzzle.rows; r += 1) {
      for (let c = 0; c < state.puzzle.cols; c += 1) {
        const target = state.puzzle.solution[r][c];
        if (target !== null && state.grid[r][c] !== target) {
          candidateCells.push({ row: r, col: c });
        }
      }
    }
  }

  if (candidateCells.length === 0) return { state, revealed: null };
  const target = candidateCells[0];
  const letter = state.puzzle.solution[target.row][target.col]!;
  const grid = state.grid.map((row) => [...row]);
  grid[target.row][target.col] = letter;

  const key = `${target.row},${target.col}`;
  const revealedCells = state.revealedCells.includes(key)
    ? state.revealedCells
    : [...state.revealedCells, key];
  const solved = isCrosswordSolved(state.puzzle, grid);

  return {
    revealed: { row: target.row, col: target.col, letter },
    state: {
      ...state,
      grid,
      revealedCells,
      hintsLeft: state.hintsLeft - 1,
      selectedRow: target.row,
      selectedCol: target.col,
      status: solved ? 'won' : 'playing',
    },
  };
}

export function getCrosswordProgress(state: CrosswordState): {
  filled: number;
  correct: number;
  total: number;
  completedWordIds: string[];
} {
  let filled = 0;
  let correct = 0;
  let total = 0;
  for (let r = 0; r < state.puzzle.rows; r += 1) {
    for (let c = 0; c < state.puzzle.cols; c += 1) {
      const target = state.puzzle.solution[r][c];
      if (target === null) continue;
      total += 1;
      const val = state.grid[r][c];
      if (val) {
        filled += 1;
        if (normalizePtBr(val) === target) correct += 1;
      }
    }
  }
  const completedWordIds = state.puzzle.words
    .filter((w) =>
      w.cells.every(
        (cell) => normalizePtBr(state.grid[cell.row]?.[cell.col] ?? '') === state.puzzle.solution[cell.row][cell.col],
      ),
    )
    .map((w) => w.id);
  return { filled, correct, total, completedWordIds };
}

export function computeCrosswordStars(state: CrosswordState): number {
  if (state.status !== 'won') return 0;
  if (state.revealedCells.length === 0) return 3;
  if (state.revealedCells.length <= 2) return 2;
  return 1;
}
