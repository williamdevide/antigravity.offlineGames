import { describe, expect, it } from 'vitest';
import {
  applyMove2048,
  createInitialBoard2048,
  get2048Config,
  hasMoves2048,
  type Board2048,
} from '../game2048/engine';
import {
  chordCell,
  createMinesweeperBoard,
  revealCell,
  toggleFlag,
  type MinesweeperState,
} from '../minesweeper/engine';
import {
  BLOCKBLAST_SIZE,
  canAnyTrayPieceFit,
  canPlacePiece,
  createEmptyBlockBoard,
  createTestPiece,
  generateBlockTray,
  getBlockBlastTarget,
  placeBlockPiece,
} from '../blockblast/engine';
import {
  applyFlowHint,
  createEmptyFlowPaths,
  generateFlowPuzzle,
  getFlowCoverage,
  isColorConnected,
  isFlowSolved,
  startFlowDrag,
  stepFlowDrag,
} from '../flow/engine';

describe('2048 — Motor Puro', () => {
  it('inicia com exatamente 2 peças e respeita metas por dificuldade', () => {
    const { board } = createInitialBoard2048('normal', 1);
    const nonZero = board.flat().filter((v) => v > 0);
    expect(nonZero.length).toBe(2);
    expect(get2048Config('easy').target).toBe(512);
    expect(get2048Config('normal').target).toBe(2048);
    expect(get2048Config('hard').fourChance).toBe(0.2);
    expect(get2048Config('extraHard').target).toBe(4096);
  });

  it('funde pares apenas uma vez por jogada e calcula pontuação exata', () => {
    const board: Board2048 = [
      [2, 2, 2, 2],
      [4, 2, 2, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ];
    const res = applyMove2048(board, 'left', 'normal', () => 0.1);
    expect(res.moved).toBe(true);
    expect(res.board[0][0]).toBe(4);
    expect(res.board[0][1]).toBe(4);
    expect(res.board[1][0]).toBe(4);
    expect(res.board[1][1]).toBe(4);
    expect(res.scoreGained).toBe(12);
    expect(res.mergedCoords.length).toBe(3);
  });

  it('detecta vitória ao atingir meta e game-over quando sem jogadas válidas', () => {
    const winBoard: Board2048 = [
      [256, 256, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ];
    const winRes = applyMove2048(winBoard, 'left', 'easy', () => 0.1);
    expect(winRes.won).toBe(true);
    expect(winRes.maxTile).toBe(512);

    const deadBoard: Board2048 = [
      [2, 4, 8, 16],
      [32, 64, 128, 256],
      [2, 4, 8, 16],
      [32, 64, 128, 256],
    ];
    expect(hasMoves2048(deadBoard)).toBe(false);
    const deadRes = applyMove2048(deadBoard, 'up', 'normal', () => 0.1);
    expect(deadRes.moved).toBe(false);
    expect(deadRes.gameOver).toBe(true);
  });
});

describe('Campo Minado — Motor Puro', () => {
  it('garante 1º toque 100% seguro com zona 3×3 livre e dispara flood-fill', () => {
    for (const diff of ['easy', 'normal', 'hard', 'extraHard'] as const) {
      const initial = createMinesweeperBoard(diff, 1);
      const clickRow = Math.floor(initial.rows / 2);
      const clickCol = Math.floor(initial.cols / 2);
      const res = revealCell(initial, clickRow, clickCol);

      expect(res.hitMine).toBe(false);
      expect(res.state.minesPlaced).toBe(true);
      expect(res.state.status).not.toBe('lost');
      // 3x3 em volta do primeiro clique não pode ter nenhuma mina
      for (let dr = -1; dr <= 1; dr += 1) {
        for (let dc = -1; dc <= 1; dc += 1) {
          expect(res.state.cells[clickRow + dr][clickCol + dc].isMine).toBe(false);
        }
      }
      // Como o 3x3 inteiro está livre, o centro tem 0 minas adjacentes e faz flood-fill >= 9 casas
      expect(res.revealedCount).toBeGreaterThanOrEqual(9);
    }
  });

  it('suporta bandeiras, chording e detecta vitória ao revelar todas as células seguras', () => {
    let state: MinesweeperState = createMinesweeperBoard('easy', 2);
    state = revealCell(state, 0, 0).state;

    // Marca todas as minas reais com bandeira e verifica chording + vitória
    for (let r = 0; r < state.rows; r += 1) {
      for (let c = 0; c < state.cols; c += 1) {
        if (state.cells[r][c].isMine && !state.cells[r][c].isFlagged) {
          state = toggleFlag(state, r, c);
        }
      }
    }
    expect(state.flagCount).toBe(state.mines);

    // Tenta chord em alguma célula numérica revelada
    for (let r = 0; r < state.rows; r += 1) {
      for (let c = 0; c < state.cols; c += 1) {
        if (state.cells[r][c].isRevealed && state.cells[r][c].adjacentMines > 0) {
          state = chordCell(state, r, c).state;
        }
      }
    }

    // Revela quaisquer células seguras restantes
    for (let r = 0; r < state.rows; r += 1) {
      for (let c = 0; c < state.cols; c += 1) {
        if (!state.cells[r][c].isMine && !state.cells[r][c].isRevealed) {
          state = revealCell(state, r, c).state;
        }
      }
    }

    expect(state.status).toBe('won');
  });
});

describe('Block Blast 10×10 — Motor Puro', () => {
  it('encaixa peças, limpa linha e coluna simultaneamente com combo multiplicador', () => {
    const board = createEmptyBlockBoard();
    // Preenche linha 0 (exceto col 0) e coluna 0 (exceto linha 0)
    for (let i = 1; i < BLOCKBLAST_SIZE; i += 1) {
      board[0][i] = 'cyan';
      board[i][0] = 'rose';
    }
    const dot = createTestPiece('dot', 'amber');
    expect(canPlacePiece(board, dot, 0, 0)).toBe(true);

    const placed = placeBlockPiece(board, dot, 0, 0, 1);
    expect(placed).not.toBeNull();
    expect(placed!.clearedRows).toEqual([0]);
    expect(placed!.clearedCols).toEqual([0]);
    expect(placed!.linesCleared).toBe(2);
    expect(placed!.comboStreak).toBe(2);
    expect(placed!.allClear).toBe(true);
    // 10 (peça) + 2*100*2*2 (combo 2 linhas + streak 2) + 300 (allClear) = 1110
    expect(placed!.scoreGained).toBe(1110);
    expect(placed!.board[0][0]).toBeNull();
    expect(placed!.board[0][5]).toBeNull();
    expect(placed!.board[5][0]).toBeNull();
  });

  it('gera bandeja garantindo pelo menos 1 peça que cabe e escala metas', () => {
    const board = createEmptyBlockBoard();
    // Preenche quase tudo deixando apenas 1 célula livre (9,9)
    for (let r = 0; r < BLOCKBLAST_SIZE; r += 1) {
      for (let c = 0; c < BLOCKBLAST_SIZE; c += 1) {
        if (!(r === 9 && c === 9)) board[r][c] = 'sky';
      }
    }
    const tray = generateBlockTray(board, 'normal', 3, 1);
    expect(tray.length).toBe(3);
    expect(canAnyTrayPieceFit(board, tray)).toBe(true);
    expect(getBlockBlastTarget('easy', 1)).toBe(600);
    expect(getBlockBlastTarget('extraHard', 2)).toBeGreaterThan(getBlockBlastTarget('extraHard', 1));
  });
});

describe('Flow — Gerador 100% Solucionável e Validação', () => {
  it('gera puzzles 100% solucionáveis com cobertura total em todas as dificuldades', () => {
    for (const diff of ['easy', 'normal', 'hard', 'extraHard'] as const) {
      for (let lvl = 1; lvl <= 4; lvl += 1) {
        const puzzle = generateFlowPuzzle(diff, lvl);
        expect(isFlowSolved(puzzle, puzzle.solution)).toBe(true);
        const cov = getFlowCoverage(puzzle, puzzle.solution);
        expect(cov.connectedColors).toBe(puzzle.colorCount);
        expect(cov.filledCells).toBe(puzzle.size * puzzle.size);
      }
    }
  });

  it('suporta arrasto contínuo, encurtamento, corte de outro tubo e botão Dica', () => {
    const puzzle = generateFlowPuzzle('easy', 1);
    let paths = createEmptyFlowPaths(puzzle.colorCount);

    // Arrasta a cor 0 seguindo a solução garantida
    const sol0 = puzzle.solution[0];
    const start = startFlowDrag(puzzle, paths, sol0[0]);
    expect(start.activeColor).toBe(0);
    paths = start.paths;

    for (let i = 1; i < sol0.length; i += 1) {
      const step = stepFlowDrag(puzzle, paths, 0, sol0[i]);
      expect(step.changed).toBe(true);
      paths = step.paths;
    }
    expect(isColorConnected(puzzle, paths, 0)).toBe(true);

    // Retrocede 1 passo sobre o próprio tubo para encurtar
    const back = stepFlowDrag(puzzle, paths, 0, sol0[sol0.length - 2]);
    expect(back.changed).toBe(true);
    expect(back.paths[0].length).toBe(sol0.length - 1);

    // Aplica Dica repetidamente até completar 100% do tabuleiro
    paths = back.paths;
    for (let i = 0; i < puzzle.colorCount; i += 1) {
      const hint = applyFlowHint(puzzle, paths);
      paths = hint.paths;
    }
    expect(isFlowSolved(puzzle, paths)).toBe(true);
  });
});
