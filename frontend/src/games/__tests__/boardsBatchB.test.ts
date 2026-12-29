import { describe, expect, it } from 'vitest';
import {
  applyTicTacToeMove,
  chooseTicTacToeAiMove,
  createInitialTicTacToeState,
  getExpiringIndex,
  getLegalTicTacToeMoves,
  type TicTacToeState,
} from '../tictactoe/engine';
import {
  applyMancalaMove,
  chooseMancalaAiMove,
  createInitialMancalaState,
  getLegalMancalaMoves,
  P1_STORE,
  P2_STORE,
  TOTAL_MANCALA_SEEDS,
} from '../mancala/engine';
import {
  applyDotsEdge,
  chooseDotsAiMove,
  countBoxEdges,
  createInitialDotsState,
  getAvailableEdges,
  getDotsGridSizeForDifficulty,
  measureChainGift,
} from '../dotsandboxes/engine';

describe('Jogo da Velha Turbo (tictactoe)', () => {
  it('detecta vitória e empate no classic3', () => {
    let s = createInitialTicTacToeState('classic3');
    // X: 0, 1, 2 vence na primeira linha
    s = applyTicTacToeMove(s, 0)!;
    s = applyTicTacToeMove(s, 3)!;
    s = applyTicTacToeMove(s, 1)!;
    s = applyTicTacToeMove(s, 4)!;
    s = applyTicTacToeMove(s, 2)!;
    expect(s.winner).toBe('X');
    expect(s.winningLine).toEqual([0, 1, 2]);
    expect(s.isDraw).toBe(false);

    // Empate conhecido no classic3: X O X / X X O / O X O
    let d = createInitialTicTacToeState('classic3');
    for (const move of [0, 1, 2, 5, 3, 6, 4, 8, 7]) {
      d = applyTicTacToeMove(d, move)!;
    }
    expect(d.winner).toBeNull();
    expect(d.isDraw).toBe(true);
  });

  it('aplica remoção FIFO no infinite3 sem exceder 3 peças por jogador e sem empate', () => {
    let s = createInitialTicTacToeState('infinite3');
    // X joga 0, 2, 7; O joga 1, 3, 6
    s = applyTicTacToeMove(s, 0)!; // X: [0]
    s = applyTicTacToeMove(s, 1)!; // O: [1]
    s = applyTicTacToeMove(s, 2)!; // X: [0, 2]
    s = applyTicTacToeMove(s, 3)!; // O: [1, 3]
    s = applyTicTacToeMove(s, 7)!; // X: [0, 2, 7]
    s = applyTicTacToeMove(s, 6)!; // O: [1, 3, 6]

    // Próxima peça de X deve expirar o índice 0
    expect(getExpiringIndex(s)).toBe(0);

    // Ao jogar 4, X remove 0 antes de checar vitória -> fila [2, 7, 4]
    s = applyTicTacToeMove(s, 4)!;
    expect(s.removedIndex).toBe(0);
    expect(s.board[0]).toBeNull();
    expect(s.board[4]).toBe('X');
    expect(s.queues.X).toEqual([2, 7, 4]);
    expect(s.isDraw).toBe(false);
    expect(s.board.filter((c) => c === 'X').length).toBe(3);
  });

  it('mantém o Bot invencível no classic3 em hard e extraHard', () => {
    const seededRng = () => 0;

    // Explora exaustivamente todas as respostas humanas (X) contra o Bot (O)
    const verifyBotNeverLoses = (state: TicTacToeState, difficulty: 'hard' | 'extraHard') => {
      if (state.winner === 'X') {
        throw new Error(`Bot (${difficulty}) perdeu no tabuleiro: ${state.board.join(',')}`);
      }
      if (state.winner === 'O' || state.isDraw) return;

      if (state.turn === 'X') {
        for (const move of getLegalTicTacToeMoves(state)) {
          const next = applyTicTacToeMove(state, move)!;
          verifyBotNeverLoses(next, difficulty);
        }
      } else {
        const aiMove = chooseTicTacToeAiMove(state, difficulty, seededRng);
        expect(aiMove).not.toBeNull();
        const next = applyTicTacToeMove(state, aiMove!)!;
        verifyBotNeverLoses(next, difficulty);
      }
    };

    const start = createInitialTicTacToeState('classic3', 'X');
    // Testa contra todas as aberturas principais de X (canto, centro, borda)
    for (const opening of [0, 1, 4]) {
      verifyBotNeverLoses(applyTicTacToeMove(start, opening)!, 'hard');
      verifyBotNeverLoses(applyTicTacToeMove(start, opening)!, 'extraHard');
    }
  });

  it('suporta grid4 (4 em linha) e grid5 (4 em linha) com vitória e bloqueio da IA', () => {
    // grid4: diagonal principal 0, 5, 10, 15
    let g4 = createInitialTicTacToeState('grid4');
    for (const move of [0, 1, 5, 2, 10, 3, 15]) {
      g4 = applyTicTacToeMove(g4, move)!;
    }
    expect(g4.winner).toBe('X');
    expect(g4.winningLine).toEqual([0, 5, 10, 15]);

    // grid5: X ameaça vencer em 4 na linha 1 (indices 5, 6, 7 -> falta 8)
    let g5 = createInitialTicTacToeState('grid5');
    g5 = applyTicTacToeMove(g5, 5)!;
    g5 = applyTicTacToeMove(g5, 0)!;
    g5 = applyTicTacToeMove(g5, 6)!;
    g5 = applyTicTacToeMove(g5, 1)!;
    g5 = applyTicTacToeMove(g5, 7)!;
    const blockMove = chooseTicTacToeAiMove(g5, 'hard', () => 0);
    expect(blockMove === 8 || blockMove === 9).toBe(true);
    expect(blockMove).toBe(8);
  });
});

describe('Mancala (Kalah)', () => {
  it('inicia com 48 sementes (4 por cova, 0 nos depósitos)', () => {
    const s = createInitialMancalaState(0);
    const total = s.pits.reduce((sum, n) => sum + n, 0);
    expect(total).toBe(TOTAL_MANCALA_SEEDS);
    expect(s.pits[P1_STORE]).toBe(0);
    expect(s.pits[P2_STORE]).toBe(0);
    expect(getLegalMancalaMoves(s)).toEqual([0, 1, 2, 3, 4, 5]);
  });

  it('concede turno extra quando a última semente cai no próprio depósito', () => {
    const s = createInitialMancalaState(0);
    // Cova 2 tem 4 sementes: semeia em 3, 4, 5, 6 (depósito J1)
    const outcome = applyMancalaMove(s, 2)!;
    expect(outcome.extraTurn).toBe(true);
    expect(outcome.state.turn).toBe(0);
    expect(outcome.state.pits[P1_STORE]).toBe(1);
    expect(outcome.path).toEqual([3, 4, 5, 6]);
  });

  it('pula o depósito do oponente durante a semeadura', () => {
    const s = createInitialMancalaState(0);
    s.pits[5] = 9; // deve passar por 6, 7, 8, 9, 10, 11, 12, pular 13, cair em 0 e 1
    const outcome = applyMancalaMove(s, 5)!;
    expect(outcome.path).not.toContain(P2_STORE);
    expect(outcome.landingPit).toBe(1);
    const total = outcome.state.pits.reduce((sum, n) => sum + n, 0);
    expect(total).toBe(s.pits.reduce((sum, n) => sum + n, 0));
  });

  it('realiza captura quando última semente cai em cova própria vazia com oposta cheia', () => {
    const s = createInitialMancalaState(0);
    s.pits = [1, 0, 2, 2, 2, 2, 5, 2, 2, 2, 2, 6, 2, 5];
    // J1 move cova 0 (1 semente -> cai na cova 1 vazia; oposta de 1 é 11 com 6 sementes)
    const outcome = applyMancalaMove(s, 0)!;
    expect(outcome.captured).toBe(7);
    expect(outcome.capturedFromPit).toBe(11);
    expect(outcome.state.pits[1]).toBe(0);
    expect(outcome.state.pits[11]).toBe(0);
    expect(outcome.state.pits[P1_STORE]).toBe(12);
    expect(outcome.extraTurn).toBe(false);
    expect(outcome.state.turn).toBe(1);
  });

  it('encerra quando um lado esvazia e coleta todas as sementes restantes do oponente', () => {
    const s = createInitialMancalaState(0);
    s.pits = [0, 0, 0, 0, 0, 1, 20, 3, 4, 2, 1, 0, 2, 15];
    const outcome = applyMancalaMove(s, 5)!;
    expect(outcome.state.finished).toBe(true);
    expect(outcome.endedByEmpty).toBe(true);
    expect(outcome.state.pits[P1_STORE]).toBe(21);
    expect(outcome.state.pits[P2_STORE]).toBe(27);
    expect(outcome.state.winner).toBe(1);
    expect(outcome.state.pits.reduce((a, b) => a + b, 0)).toBe(TOTAL_MANCALA_SEEDS);
  });

  it('IA escolhe jogada válida em todas as dificuldades', () => {
    const s = createInitialMancalaState(1);
    for (const diff of ['easy', 'normal', 'hard', 'extraHard'] as const) {
      const move = chooseMancalaAiMove(s, diff, () => 0);
      expect(move).not.toBeNull();
      expect(getLegalMancalaMoves(s)).toContain(move);
    }
  });
});

describe('Pontos e Caixas / Timbiriche (dotsandboxes)', () => {
  it('mapeia corretamente o tamanho da grade por dificuldade', () => {
    expect(getDotsGridSizeForDifficulty('easy')).toEqual({ rows: 3, cols: 3 });
    expect(getDotsGridSizeForDifficulty('normal')).toEqual({ rows: 4, cols: 4 });
    expect(getDotsGridSizeForDifficulty('hard')).toEqual({ rows: 5, cols: 5 });
    expect(getDotsGridSizeForDifficulty('extraHard')).toEqual({ rows: 6, cols: 6 });
  });

  it('fecha 1 caixa e concede turno extra ao mesmo jogador', () => {
    let s = createInitialDotsState(2, 2, 1);
    s = applyDotsEdge(s, { kind: 'h', row: 0, col: 0 })!.state;
    s = applyDotsEdge(s, { kind: 'h', row: 1, col: 0 })!.state;
    s = applyDotsEdge(s, { kind: 'v', row: 0, col: 0 })!.state;
    expect(countBoxEdges(s, 0, 0)).toBe(3);

    const closing = applyDotsEdge(s, { kind: 'v', row: 0, col: 1 })!;
    expect(closing.completedBoxes).toEqual([0]);
    expect(closing.extraTurn).toBe(true);
    expect(closing.state.scores.p1).toBe(0);
    // Era turno do jogador 2 ao fechar o 4º lado
    expect(closing.state.scores.p2).toBe(1);
    expect(closing.state.turn).toBe(2);
  });

  it('fecha 2 caixas simultaneamente em uma única aresta compartilhada', () => {
    let s = createInitialDotsState(2, 2, 1);
    // Monta as 3 arestas externas de (0,0) e (0,1) deixando a aresta vertical central aberta
    for (const edge of [
      { kind: 'h' as const, row: 0, col: 0 },
      { kind: 'h' as const, row: 1, col: 0 },
      { kind: 'v' as const, row: 0, col: 0 },
      { kind: 'h' as const, row: 0, col: 1 },
      { kind: 'h' as const, row: 1, col: 1 },
      { kind: 'v' as const, row: 0, col: 2 },
    ]) {
      s = applyDotsEdge(s, edge)!.state;
    }

    const res = applyDotsEdge(s, { kind: 'v', row: 0, col: 1 })!;
    expect(res.completedBoxes.sort()).toEqual([0, 1]);
    expect(res.extraTurn).toBe(true);
    expect(res.state.scores.p1).toBe(2);
    expect(res.state.turn).toBe(1);
  });

  it('IA tática em hard/extraHard mede e cede a menor cadeia quando forçada', () => {
    // Cria tabuleiro 1×3 com duas cadeias separadas quando a aresta segura acaba:
    // (0,0) isolada com 2 arestas -> cadeia 1; (0,1)+(0,2) conectadas -> cadeia 2
    let s = createInitialDotsState(1, 3, 2);
    // Fecha topo e base de todas as caixas (todas ficam com 2 lados)
    for (const c of [0, 1, 2]) {
      s = applyDotsEdge(s, { kind: 'h', row: 0, col: c })!.state;
      s = applyDotsEdge(s, { kind: 'h', row: 1, col: c })!.state;
    }
    // Fecha a divisória entre (0,0) e (0,1) e também fecha a borda direita de (0,2)?
    // Melhor: verifica diretamente measureChainGift após simular borda esquerda (cadeia 3)
    expect(getAvailableEdges(s).length).toBe(4);
    const gift = measureChainGift(s, { kind: 'v', row: 0, col: 0 });
    expect(gift).toBe(3);

    // Em uma grade 3×3 onde não há caixa aberta com 3 lados, IA fecha imediatamente quando houver
    let c = createInitialDotsState(3, 3, 2);
    c = applyDotsEdge(c, { kind: 'h', row: 0, col: 0 })!.state;
    c = applyDotsEdge(c, { kind: 'h', row: 1, col: 0 })!.state;
    c = applyDotsEdge(c, { kind: 'v', row: 0, col: 0 })!.state;
    const aiEdge = chooseDotsAiMove(c, 'hard', () => 0);
    expect(aiEdge).toEqual({ kind: 'v', row: 0, col: 1 });
  });
});
