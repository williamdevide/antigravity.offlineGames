import { describe, expect, it } from 'vitest';
import {
  chooseDominoAiMove,
  createDominoSet,
  createInitialDominoState,
  drawDominoTile,
  getHandPipSum,
  getPlayableSides,
  passDominoTurn,
  playDominoMove,
  type DominoState,
} from '../domino/engine';
import {
  chooseConnect4AiMove,
  CONNECT4_COLS,
  CONNECT4_ROWS,
  createInitialConnect4State,
  dropConnect4Piece,
  getCellIndex,
  type Connect4Cell,
} from '../connect4/engine';
import {
  applyReversiMove,
  chooseReversiAiMove,
  countReversiDiscs,
  createInitialReversiState,
  getValidReversiMoves,
  REVERSI_SIZE,
  reversiIndex,
  type ReversiCell,
} from '../reversi/engine';
import {
  chooseGomokuAiMove,
  createInitialGomokuState,
  GOMOKU_SIZE,
  gomokuIndex,
  placeGomokuStone,
  type GomokuCell,
} from '../gomoku/engine';

describe('Dominó Clássico', () => {
  it('cria conjunto único de 28 peças e distribui 7 para cada jogador + 14 no monte', () => {
    const deck = createDominoSet();
    expect(deck.length).toBe(28);
    expect(new Set(deck.map((t) => t.id)).size).toBe(28);

    const state = createInitialDominoState(42);
    expect(state.hands[0].length).toBe(7);
    expect(state.hands[1].length).toBe(7);
    expect(state.boneyard.length).toBe(14);
    expect(state.status).toBe('playing');
  });

  it('permite escolher ponta esquerda ou direita quando peça encaixa nas duas pontas', () => {
    const state: DominoState = {
      hands: [
        [{ id: '2-5', a: 2, b: 5 }],
        [{ id: '0-0', a: 0, b: 0 }],
      ],
      boneyard: [],
      chain: [{ tile: { id: '2-5', a: 2, b: 5 }, left: 2, right: 5, isDouble: false }],
      leftEnd: 2,
      rightEnd: 5,
      turn: 0,
      consecutivePasses: 0,
      status: 'playing',
      winner: null,
      winReason: null,
      lastMove: null,
      lastPassPlayer: null,
      moveCount: 1,
    };

    expect(getPlayableSides(state, { id: '2-5', a: 2, b: 5 })).toEqual(['left', 'right']);
    const afterLeft = playDominoMove(state, '2-5', 'left');
    expect(afterLeft.leftEnd).toBe(5);
    expect(afterLeft.rightEnd).toBe(5);
    expect(afterLeft.status).toBe('won');
    expect(afterLeft.winner).toBe(0);
    expect(afterLeft.winReason).toBe('emptied');
  });

  it('compra do monte quando sem jogada e ignora compra se houver jogada válida', () => {
    const stuckState: DominoState = {
      hands: [
        [{ id: '0-1', a: 0, b: 1 }],
        [{ id: '6-6', a: 6, b: 6 }],
      ],
      boneyard: [{ id: '4-5', a: 4, b: 5 }],
      chain: [{ tile: { id: '3-3', a: 3, b: 3 }, left: 3, right: 3, isDouble: true }],
      leftEnd: 3,
      rightEnd: 3,
      turn: 0,
      consecutivePasses: 0,
      status: 'playing',
      winner: null,
      winReason: null,
      lastMove: null,
      lastPassPlayer: null,
      moveCount: 1,
    };

    const afterDraw = drawDominoTile(stuckState);
    expect(afterDraw.hands[0].length).toBe(2);
    expect(afterDraw.boneyard.length).toBe(0);

    const playableState = createInitialDominoState(7);
    const ignored = drawDominoTile(playableState);
    expect(ignored).toBe(playableState);
  });

  it('detecta jogo travado e decide por menor soma de pontos ou empate', () => {
    const blockedWin: DominoState = {
      hands: [
        [{ id: '0-1', a: 0, b: 1 }],
        [{ id: '5-6', a: 5, b: 6 }],
      ],
      boneyard: [],
      chain: [{ tile: { id: '3-4', a: 3, b: 4 }, left: 3, right: 4, isDouble: false }],
      leftEnd: 3,
      rightEnd: 4,
      turn: 0,
      consecutivePasses: 0,
      status: 'playing',
      winner: null,
      winReason: null,
      lastMove: null,
      lastPassPlayer: null,
      moveCount: 2,
    };

    const p1 = passDominoTurn(blockedWin);
    expect(p1.status).toBe('playing');
    expect(p1.turn).toBe(1);
    const endWin = passDominoTurn(p1);
    expect(endWin.status).toBe('won');
    expect(endWin.winner).toBe(0);
    expect(endWin.winReason).toBe('blocked');
    expect(getHandPipSum(endWin.hands[0])).toBe(1);
    expect(getHandPipSum(endWin.hands[1])).toBe(11);

    const blockedDraw: DominoState = {
      ...blockedWin,
      hands: [
        [{ id: '1-6', a: 1, b: 6 }],
        [{ id: '2-5', a: 2, b: 5 }],
      ],
      consecutivePasses: 1,
      turn: 1,
    };
    const endDraw = passDominoTurn(blockedDraw);
    expect(endDraw.status).toBe('draw');
    expect(endDraw.winner).toBeNull();
  });

  it('IA retorna decisão válida nas 4 dificuldades', () => {
    const state = createInitialDominoState(99);
    for (const diff of ['easy', 'normal', 'hard', 'extraHard'] as const) {
      const decision = chooseDominoAiMove(state, diff, () => 0.3);
      expect(['play', 'draw', 'pass']).toContain(decision.type);
      if (decision.type === 'play') {
        const next = playDominoMove(state, decision.tileId, decision.side);
        expect(next.moveCount).toBe(1);
      }
    }
  });
});

describe('Ligue 4', () => {
  it('detecta vitória horizontal e ignora coluna inválida ou cheia', () => {
    let state = createInitialConnect4State();
    // J1: 0, 1, 2, 3 | J2: 0, 1, 2
    state = dropConnect4Piece(state, 0);
    state = dropConnect4Piece(state, 0);
    state = dropConnect4Piece(state, 1);
    state = dropConnect4Piece(state, 1);
    state = dropConnect4Piece(state, 2);
    state = dropConnect4Piece(state, 2);
    state = dropConnect4Piece(state, 3);

    expect(state.status).toBe('won');
    expect(state.winner).toBe(1);
    expect(state.winningCells.length).toBe(4);

    // Após vitória, novas jogadas são ignoradas
    const afterEnd = dropConnect4Piece(state, 4);
    expect(afterEnd).toBe(state);
    expect(dropConnect4Piece(createInitialConnect4State(), -1).moveCount).toBe(0);
    expect(dropConnect4Piece(createInitialConnect4State(), CONNECT4_COLS).moveCount).toBe(0);
  });

  it('detecta vitória diagonal e empate em grade cheia', () => {
    let state = createInitialConnect4State();
    // Monta diagonal crescente para J1: (5,0), (4,1), (3,2), (2,3)
    const seq = [0, 1, 1, 2, 2, 3, 2, 3, 3, 6, 3];
    for (const col of seq) {
      state = dropConnect4Piece(state, col);
    }
    expect(state.status).toBe('won');
    expect(state.winner).toBe(1);

    // Constrói grade quase cheia sem linha de 4 para testar empate
    const drawBoard = new Array<Connect4Cell>(CONNECT4_COLS * CONNECT4_ROWS).fill(0);
    const pattern: Connect4Cell[][] = [
      [1, 1, 2, 2, 1, 1, 2],
      [2, 2, 1, 1, 2, 2, 1],
      [1, 1, 2, 2, 1, 1, 2],
      [2, 2, 1, 1, 2, 2, 1],
      [1, 1, 2, 2, 1, 1, 2],
      [2, 2, 1, 1, 2, 2, 1],
    ];
    for (let r = 0; r < CONNECT4_ROWS; r += 1) {
      for (let c = 0; c < CONNECT4_COLS; c += 1) {
        drawBoard[getCellIndex(r, c)] = pattern[r][c];
      }
    }
    drawBoard[getCellIndex(0, 6)] = 0;
    const almostFull = {
      board: drawBoard,
      turn: 2 as const,
      status: 'playing' as const,
      winner: null,
      winningCells: [],
      lastMove: null,
      moveCount: 41,
    };
    const drawn = dropConnect4Piece(almostFull, 6);
    expect(drawn.status).toBe('draw');
    expect(drawn.winner).toBeNull();
  });

  it('IA bloqueia vitória imediata do oponente e joga em coluna válida', () => {
    let state = createInitialConnect4State();
    state = dropConnect4Piece(state, 0); // J1
    state = dropConnect4Piece(state, 6); // J2
    state = dropConnect4Piece(state, 1); // J1
    state = dropConnect4Piece(state, 6); // J2
    state = dropConnect4Piece(state, 2); // J1
    const aiCol = chooseConnect4AiMove(state, 'hard', () => 0.1);
    expect(aiCol).toBe(3);
    expect(aiCol).toBeGreaterThanOrEqual(0);
    expect(aiCol).toBeLessThan(CONNECT4_COLS);
  });
});

describe('Reversi / Othello', () => {
  it('inicia com 4 discos centrais e 4 jogadas válidas para as Pretas', () => {
    const state = createInitialReversiState();
    const counts = countReversiDiscs(state.board);
    expect(counts.black).toBe(2);
    expect(counts.white).toBe(2);
    expect(getValidReversiMoves(state.board, 1).length).toBe(4);
  });

  it('vira discos corretamente e ignora jogadas inválidas', () => {
    const state = createInitialReversiState();
    const invalid = applyReversiMove(state, reversiIndex(0, 0));
    expect(invalid).toBe(state);

    const next = applyReversiMove(state, reversiIndex(2, 3));
    expect(next.turn).toBe(2);
    expect(next.board[reversiIndex(2, 3)]).toBe(1);
    expect(next.board[reversiIndex(3, 3)]).toBe(1);
    expect(countReversiDiscs(next.board).black).toBe(4);
    expect(countReversiDiscs(next.board).white).toBe(1);
  });

  it('executa passe automático quando o adversário não tem jogadas e encerra quando ambos travam', () => {
    const board = new Array<ReversiCell>(REVERSI_SIZE * REVERSI_SIZE).fill(1);
    board[reversiIndex(0, 0)] = 0;
    board[reversiIndex(0, 1)] = 2;
    board[reversiIndex(0, 2)] = 1;
    // Após J1 jogar em (0,0), tabuleiro fica todo 1 e jogo encerra com vitória de Pretas
    const state = {
      board,
      turn: 1 as const,
      status: 'playing' as const,
      winner: null,
      lastMove: null,
      lastPassPlayer: null,
      moveCount: 63,
    };
    const ended = applyReversiMove(state, reversiIndex(0, 0));
    expect(ended.status).toBe('won');
    expect(ended.winner).toBe(1);

    // Cenário com passe automático (Brancas ficam sem jogada, Pretas ainda têm)
    const passBoard = new Array<ReversiCell>(REVERSI_SIZE * REVERSI_SIZE).fill(0);
    passBoard[reversiIndex(0, 0)] = 2;
    passBoard[reversiIndex(0, 1)] = 1;
    passBoard[reversiIndex(0, 3)] = 1;
    passBoard[reversiIndex(0, 2)] = 2;
    // J1 joga (0, 2)? Já está 2; vamos colocar 0 em (0,2) para J1 jogar em (0,2) e deixar só 1 disco branco isolado se necessário
    passBoard[reversiIndex(0, 2)] = 0;
    passBoard[reversiIndex(0, 1)] = 2;
    passBoard[reversiIndex(0, 0)] = 1;
    passBoard[reversiIndex(1, 0)] = 2;
    passBoard[reversiIndex(2, 0)] = 0;
    passBoard[reversiIndex(3, 0)] = 1;
    // Após J1 em (0,2), vira (0,1). Sobra branco em (1,0), que pode ou não jogar.
    const passCheck = applyReversiMove(
      {
        board: passBoard,
        turn: 1,
        status: 'playing',
        winner: null,
        lastMove: null,
        lastPassPlayer: null,
        moveCount: 4,
      },
      reversiIndex(0, 2),
    );
    expect(passCheck.status).toBe('playing');
    expect(passCheck.turn).toBe(1);
    expect(passCheck.lastPassPlayer).toBe(2);
  });

  it('IA escolhe jogada válida e prioriza canto quando disponível', () => {
    const board = new Array<ReversiCell>(REVERSI_SIZE * REVERSI_SIZE).fill(0);
    board[reversiIndex(0, 1)] = 1;
    board[reversiIndex(0, 2)] = 2;
    board[reversiIndex(3, 3)] = 2;
    board[reversiIndex(3, 4)] = 1;
    board[reversiIndex(4, 3)] = 1;
    board[reversiIndex(4, 4)] = 2;

    const state = {
      board,
      turn: 2 as const,
      status: 'playing' as const,
      winner: null,
      lastMove: null,
      lastPassPlayer: null,
      moveCount: 6,
    };
    const aiMove = chooseReversiAiMove(state, 'hard', () => 0.1);
    expect(aiMove).toBe(reversiIndex(0, 0));
  });
});

describe('Gomoku (5 em Linha)', () => {
  it('detecta vitória com 5 pedras seguidas e rejeita casa ocupada', () => {
    let state = createInitialGomokuState();
    for (let c = 0; c < 4; c += 1) {
      state = placeGomokuStone(state, gomokuIndex(7, c)); // Preto
      state = placeGomokuStone(state, gomokuIndex(8, c)); // Branco
    }
    const occupied = placeGomokuStone(state, gomokuIndex(7, 0));
    expect(occupied).toBe(state);

    const won = placeGomokuStone(state, gomokuIndex(7, 4));
    expect(won.status).toBe('won');
    expect(won.winner).toBe(1);
    expect(won.winningCells.length).toBeGreaterThanOrEqual(5);
  });

  it('detecta empate quando o tabuleiro 15x15 enche sem vencedor', () => {
    const board = new Array<GomokuCell>(GOMOKU_SIZE * GOMOKU_SIZE).fill(1);
    // Alterna pares por linha/coluna garantindo ausência de 5 em qualquer direção
    for (let r = 0; r < GOMOKU_SIZE; r += 1) {
      for (let c = 0; c < GOMOKU_SIZE; c += 1) {
        const pair = Math.floor(c / 2) % 2;
        const flip = r % 2;
        board[gomokuIndex(r, c)] = (pair ^ flip) === 0 ? 1 : 2;
      }
    }
    const lastIdx = gomokuIndex(GOMOKU_SIZE - 1, GOMOKU_SIZE - 1);
    board[lastIdx] = 0;
    const state = {
      board,
      turn: 1 as const,
      status: 'playing' as const,
      winner: null,
      winningCells: [],
      lastMove: null,
      moveCount: GOMOKU_SIZE * GOMOKU_SIZE - 1,
    };
    const drawn = placeGomokuStone(state, lastIdx);
    expect(drawn.status).toBe('draw');
    expect(drawn.winner).toBeNull();
  });

  it('IA bloqueia ameaça imediata de 4 em linha em menos de 80ms', () => {
    let state = createInitialGomokuState();
    state = placeGomokuStone(state, gomokuIndex(7, 4));
    state = placeGomokuStone(state, gomokuIndex(8, 4));
    state = placeGomokuStone(state, gomokuIndex(7, 5));
    state = placeGomokuStone(state, gomokuIndex(8, 5));
    state = placeGomokuStone(state, gomokuIndex(7, 6));
    state = placeGomokuStone(state, gomokuIndex(9, 6));
    state = placeGomokuStone(state, gomokuIndex(7, 7));

    const start = performance.now();
    const move = chooseGomokuAiMove(state, 'extraHard', () => 0.1);
    const elapsed = performance.now() - start;

    expect([gomokuIndex(7, 3), gomokuIndex(7, 8)]).toContain(move);
    expect(elapsed).toBeLessThan(80);
  });
});
