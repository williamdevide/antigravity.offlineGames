import type { Difficulty } from '../../types/game';

export type SokobanDir = 'U' | 'D' | 'L' | 'R';

export interface SokobanPos {
  row: number;
  col: number;
}

export interface SokobanLevelDef {
  id: string;
  difficulty: Difficulty;
  name: string;
  grid: readonly string[];
  solutionMoves: string;
}

export interface SokobanState {
  rows: number;
  cols: number;
  walls: boolean[][];
  goals: boolean[][];
  boxes: SokobanPos[];
  player: SokobanPos;
  moves: number;
  pushes: number;
  facing: SokobanDir;
}

export interface SokobanMoveResult {
  state: SokobanState;
  moved: boolean;
  pushed: boolean;
  won: boolean;
}

const DIR_DELTAS: Record<SokobanDir, { dr: number; dc: number }> = {
  U: { dr: -1, dc: 0 },
  D: { dr: 1, dc: 0 },
  L: { dr: 0, dc: -1 },
  R: { dr: 0, dc: 1 },
};

/**
 * 20 curated, BFS-verified solvable Sokoban levels (5 per difficulty).
 */
export const SOKOBAN_LEVELS: readonly SokobanLevelDef[] = [
  // EASY (5)
  {
    id: 'easy-1',
    difficulty: 'easy',
    name: 'Primeiro Passo',
    grid: [
      '######',
      '#    #',
      '# @$ #',
      '#  . #',
      '######',
    ],
    solutionMoves: 'URD',
  },
  {
    id: 'easy-2',
    difficulty: 'easy',
    name: 'Esquina',
    grid: [
      '######',
      '#  . #',
      '# $@ #',
      '#  $ #',
      '#  . #',
      '######',
    ],
    solutionMoves: 'DLULUR',
  },
  {
    id: 'easy-3',
    difficulty: 'easy',
    name: 'Dupla Linha',
    grid: [
      '#######',
      '# . . #',
      '# $ $ #',
      '#  @  #',
      '#######',
    ],
    solutionMoves: 'LUDRRU',
  },
  {
    id: 'easy-4',
    difficulty: 'easy',
    name: 'Sala Central',
    grid: [
      '#######',
      '#  .  #',
      '#  $  #',
      '#.$@$.#',
      '#  $  #',
      '#  .  #',
      '#######',
    ],
    solutionMoves: 'UDDULRR',
  },
  {
    id: 'easy-5',
    difficulty: 'easy',
    name: 'Arco',
    grid: [
      '#######',
      '# .   #',
      '# #$# #',
      '#  @  #',
      '#  $  #',
      '#  .  #',
      '#######',
    ],
    solutionMoves: 'UDDURRUULL',
  },

  // NORMAL (5)
  {
    id: 'normal-1',
    difficulty: 'normal',
    name: 'Corredor',
    grid: [
      '#######',
      '# .   #',
      '# # # #',
      '# @$  #',
      '# $ . #',
      '#######',
    ],
    solutionMoves: 'LDRRUUDRRUULL',
  },
  {
    id: 'normal-2',
    difficulty: 'normal',
    name: 'Três Alvos',
    grid: [
      '###### ',
      '#   .# ',
      '# #$ # ',
      '# @$.# ',
      '#  $.# ',
      '#    # ',
      '###### ',
    ],
    solutionMoves: 'DRLURUDLLUURR',
  },
  {
    id: 'normal-3',
    difficulty: 'normal',
    name: 'Cofre',
    grid: [
      '###### ',
      '# .  ##',
      '# #$  #',
      '# .@$ #',
      '# $#. #',
      '#     #',
      '#######',
    ],
    solutionMoves: 'URULDRDLLLDDRU',
  },
  {
    id: 'normal-4',
    difficulty: 'normal',
    name: 'Pilar',
    grid: [
      '#######',
      '#  .  #',
      '# #$# #',
      '# $@. #',
      '# #$# #',
      '#  .  #',
      '#######',
    ],
    solutionMoves: 'UDRRDDLLLLUURRD',
  },
  {
    id: 'normal-5',
    difficulty: 'normal',
    name: 'Balança',
    grid: [
      ' ######',
      ' #    #',
      '##$#. #',
      '#  @  #',
      '# .#$##',
      '#    # ',
      '###### ',
    ],
    solutionMoves: 'LDDRRUURUULLLDD',
  },

  // HARD (5)
  {
    id: 'hard-1',
    difficulty: 'hard',
    name: 'Galpão',
    grid: [
      '#######',
      '#   . #',
      '# $#$ #',
      '# .@. #',
      '# $#  #',
      '#     #',
      '#######',
    ],
    solutionMoves: 'RUDDDLLULURRLLUURD',
  },
  {
    id: 'hard-2',
    difficulty: 'hard',
    name: 'Cruzamento',
    grid: [
      ' ###### ',
      ' #    # ',
      '## ## ##',
      '#  $.  #',
      '# $@.$ #',
      '#  .#  #',
      '##    ##',
      ' ###### ',
    ],
    solutionMoves: 'DLLURURDLDDRRRURUL',
  },
  {
    id: 'hard-3',
    difficulty: 'hard',
    name: 'Fortaleza',
    grid: [
      '  #####',
      '###   #',
      '#  $  #',
      '# #.# #',
      '# *$* #',
      '#  @  #',
      '#  .  #',
      '#######',
    ],
    solutionMoves: 'LLUUURRDDDRRUUULULD',
  },
  {
    id: 'hard-4',
    difficulty: 'hard',
    name: 'Cúpula',
    grid: [
      ' ####  ',
      '##  ## ',
      '#  $ # ',
      '# #* ##',
      '# .@  #',
      '#  $  #',
      '# .#  #',
      '#######',
    ],
    solutionMoves: 'RDLULDURRUULDRDLDLLUUURURD',
  },
  {
    id: 'hard-5',
    difficulty: 'hard',
    name: 'Virada',
    grid: [
      '####  ',
      '# .#  ',
      '#  ###',
      '#*@  #',
      '#  $ #',
      '#  ###',
      '####  ',
    ],
    solutionMoves: 'DLURRRDLULLDDRULURUULDRDDRRULDLUU',
  },

  // EXTRA HARD (5)
  {
    id: 'extra-1',
    difficulty: 'extraHard',
    name: 'Desvio',
    grid: [
      ' ####  ',
      '##  ###',
      '#   $ #',
      '# #.# #',
      '# $@. #',
      '#  $. #',
      '##   ##',
      ' ##### ',
    ],
    solutionMoves: 'RRUULLDDRDDLLURLLURRLLUURURD',
  },
  {
    id: 'extra-2',
    difficulty: 'extraHard',
    name: 'Oficina',
    grid: [
      '  ####  ',
      '###  ###',
      '#   $  #',
      '# #$ # #',
      '# .@ . #',
      '# # $# #',
      '#  .   #',
      '########',
    ],
    solutionMoves: 'LLUURRDRDDULUUURDDDRRDDLLULUR',
  },
  {
    id: 'extra-3',
    difficulty: 'extraHard',
    name: 'Depósito',
    grid: [
      '###### ',
      '#    # ',
      '# ## ##',
      '#  $  #',
      '# .#. #',
      '#  *$ #',
      '#  @  #',
      '#######',
    ],
    solutionMoves: 'RULRRUULDRDLDLLULUURRLLUURRRDD',
  },
  {
    id: 'extra-4',
    difficulty: 'extraHard',
    name: 'Labirinto',
    grid: [
      '  #####',
      '###   #',
      '#.@$  #',
      '### $.#',
      '#.##$ #',
      '# # . ##',
      '#$ *$$.#',
      '#   .  #',
      '########',
    ],
    solutionMoves: 'RURRDDDDLDRUUUULLLRDRDRDDLLDLLUUDR',
  },
  {
    id: 'extra-5',
    difficulty: 'extraHard',
    name: 'Garagem',
    grid: [
      '#######',
      '# .  .#',
      '# #$# #',
      '#  $  #',
      '# #$# #',
      '# .@  #',
      '#######',
    ],
    solutionMoves: 'LLUURRUDLLDDRRRRUUUULLDDDUUURRDDDDLLUURLDDRRUUU',
  },
];

export function getSokobanLevelsForDifficulty(difficulty: Difficulty): SokobanLevelDef[] {
  return SOKOBAN_LEVELS.filter((lvl) => lvl.difficulty === difficulty);
}

export function getSokobanLevelByIndex(difficulty: Difficulty, levelNumber: number): SokobanLevelDef {
  const list = getSokobanLevelsForDifficulty(difficulty);
  const idx = ((Math.max(1, levelNumber) - 1) % list.length + list.length) % list.length;
  return list[idx];
}

export function parseSokobanLevel(def: SokobanLevelDef): SokobanState {
  const rows = def.grid.length;
  const cols = Math.max(...def.grid.map((line) => line.length));
  const walls: boolean[][] = Array.from({ length: rows }, () => Array<boolean>(cols).fill(false));
  const goals: boolean[][] = Array.from({ length: rows }, () => Array<boolean>(cols).fill(false));
  const boxes: SokobanPos[] = [];
  let player: SokobanPos = { row: 0, col: 0 };

  for (let r = 0; r < rows; r += 1) {
    const line = def.grid[r];
    for (let c = 0; c < cols; c += 1) {
      const ch = line[c] ?? ' ';
      if (ch === '#') walls[r][c] = true;
      else if (ch === '.') goals[r][c] = true;
      else if (ch === '$') boxes.push({ row: r, col: c });
      else if (ch === '*') {
        goals[r][c] = true;
        boxes.push({ row: r, col: c });
      } else if (ch === '@') {
        player = { row: r, col: c };
      } else if (ch === '+') {
        goals[r][c] = true;
        player = { row: r, col: c };
      }
    }
  }

  return {
    rows,
    cols,
    walls,
    goals,
    boxes,
    player,
    moves: 0,
    pushes: 0,
    facing: 'D',
  };
}

export function isBoxAt(state: SokobanState, row: number, col: number): boolean {
  return state.boxes.some((b) => b.row === row && b.col === col);
}

export function isSokobanWon(state: SokobanState): boolean {
  if (state.boxes.length === 0) return false;
  return state.boxes.every((b) => Boolean(state.goals[b.row]?.[b.col]));
}

export function countBoxesOnGoals(state: SokobanState): number {
  return state.boxes.reduce((acc, b) => acc + (state.goals[b.row]?.[b.col] ? 1 : 0), 0);
}

export function isCornerDeadlock(state: SokobanState, row: number, col: number): boolean {
  if (state.goals[row]?.[col]) return false;
  const wallUp = row === 0 || state.walls[row - 1][col];
  const wallDown = row === state.rows - 1 || state.walls[row + 1][col];
  const wallLeft = col === 0 || state.walls[row][col - 1];
  const wallRight = col === state.cols - 1 || state.walls[row][col + 1];
  return (wallUp || wallDown) && (wallLeft || wallRight);
}

export function hasAnyDeadlockedBox(state: SokobanState): boolean {
  return state.boxes.some((b) => isCornerDeadlock(state, b.row, b.col));
}

export function applySokobanMove(state: SokobanState, dir: SokobanDir): SokobanMoveResult {
  const { dr, dc } = DIR_DELTAS[dir];
  const nr = state.player.row + dr;
  const nc = state.player.col + dc;

  if (nr < 0 || nr >= state.rows || nc < 0 || nc >= state.cols || state.walls[nr][nc]) {
    return { state, moved: false, pushed: false, won: isSokobanWon(state) };
  }

  const boxIdx = state.boxes.findIndex((b) => b.row === nr && b.col === nc);
  let nextBoxes = state.boxes;
  let pushed = false;

  if (boxIdx !== -1) {
    const br = nr + dr;
    const bc = nc + dc;
    if (
      br < 0 ||
      br >= state.rows ||
      bc < 0 ||
      bc >= state.cols ||
      state.walls[br][bc] ||
      isBoxAt(state, br, bc)
    ) {
      return { state, moved: false, pushed: false, won: isSokobanWon(state) };
    }
    nextBoxes = state.boxes.map((b, i) => (i === boxIdx ? { row: br, col: bc } : b));
    pushed = true;
  }

  const nextState: SokobanState = {
    ...state,
    player: { row: nr, col: nc },
    boxes: nextBoxes,
    moves: state.moves + 1,
    pushes: state.pushes + (pushed ? 1 : 0),
    facing: dir,
  };

  return {
    state: nextState,
    moved: true,
    pushed,
    won: isSokobanWon(nextState),
  };
}

export function replaySokobanSolution(def: SokobanLevelDef): {
  valid: boolean;
  won: boolean;
  moves: number;
  pushes: number;
  finalState: SokobanState;
} {
  let state = parseSokobanLevel(def);
  for (const ch of def.solutionMoves) {
    if (ch !== 'U' && ch !== 'D' && ch !== 'L' && ch !== 'R') {
      return { valid: false, won: false, moves: state.moves, pushes: state.pushes, finalState: state };
    }
    const res = applySokobanMove(state, ch);
    if (!res.moved) {
      return { valid: false, won: false, moves: state.moves, pushes: state.pushes, finalState: state };
    }
    state = res.state;
  }
  return {
    valid: true,
    won: isSokobanWon(state),
    moves: state.moves,
    pushes: state.pushes,
    finalState: state,
  };
}

export function getSokobanStars(moves: number, def: SokobanLevelDef): number {
  const optimal = Math.max(1, def.solutionMoves.length);
  if (moves <= Math.ceil(optimal * 1.25)) return 3;
  if (moves <= Math.ceil(optimal * 1.85)) return 2;
  return 1;
}
