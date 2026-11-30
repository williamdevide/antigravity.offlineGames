import { describe, expect, it } from 'vitest';
import {
  cellKey,
  centerToShipOrigin,
  clampShipOrigin,
  createEmptyBoard,
  findBestPreviewOrigin,
  fireShot,
  generateRandomFleet,
  getBattleshipConfig,
  isFleetSunk,
  placeShipOnBoard,
  rotateOriginAroundCenter,
} from '../battleship/engine';
import { chooseAiShot } from '../battleship/ai';
import { hashSeed, mulberry32 } from '../../utils/prng';

describe('Batalha Naval — Engine v2 (10x10 a 25x25) & Frota Escalonada', () => {
  it('gera frota escalonada (7, 10, 13, 16 navios) em 10x10, 15x15, 20x20 e 25x25 sem sobreposição', () => {
    const expected = {
      easy: { size: 10, ships: 7, cells: 22, lengths: [5, 4, 3, 3, 3, 2, 2] },
      normal: { size: 15, ships: 10, cells: 31, lengths: [5, 4, 4, 3, 3, 3, 3, 2, 2, 2] },
      hard: { size: 20, ships: 13, cells: 42, lengths: [5, 5, 4, 4, 3, 3, 3, 3, 3, 3, 2, 2, 2] },
      extraHard: {
        size: 25,
        ships: 16,
        cells: 51,
        lengths: [5, 5, 4, 4, 4, 3, 3, 3, 3, 3, 3, 3, 2, 2, 2, 2],
      },
    } as const;

    for (const diff of ['easy', 'normal', 'hard', 'extraHard'] as const) {
      const cfg = getBattleshipConfig(diff);
      expect(cfg.size).toBe(expected[diff].size);
      expect(cfg.fleet.length).toBe(expected[diff].ships);
      expect(cfg.fleet.map((f) => f.length)).toEqual([...expected[diff].lengths]);

      const board = generateRandomFleet(cfg.size, cfg.fleet, `test:${diff}`);
      expect(board.ships.length).toBe(expected[diff].ships);

      const used = new Set<string>();
      for (const ship of board.ships) {
        expect(ship.cells.length).toBe(ship.length);
        for (const c of ship.cells) {
          expect(c.x).toBeGreaterThanOrEqual(0);
          expect(c.x).toBeLessThan(cfg.size);
          expect(c.y).toBeGreaterThanOrEqual(0);
          expect(c.y).toBeLessThan(cfg.size);
          const k = cellKey(c.x, c.y);
          expect(used.has(k)).toBe(false);
          used.add(k);
        }
      }
      expect(used.size).toBe(expected[diff].cells);
    }
  });

  it('registra água, acerto e afundamento corretamente', () => {
    let board = createEmptyBoard(10);
    board = placeShipOnBoard(
      board,
      { id: 'destroyer-1', shipClass: 'destroyer', name: 'Destróier 1', length: 2 },
      1,
      1,
      'H',
    )!;
    expect(board).not.toBeNull();

    const miss = fireShot(board, 0, 0);
    expect(miss.outcome).toBe('water');

    const hit1 = fireShot(miss.board, 1, 1);
    expect(hit1.outcome).toBe('hit');
    expect(isFleetSunk(hit1.board)).toBe(false);

    const hit2 = fireShot(hit1.board, 2, 1);
    expect(hit2.outcome).toBe('sunk');
    expect(hit2.sunkShip?.id).toBe('destroyer-1');
    expect(isFleetSunk(hit2.board)).toBe(true);
  });

  it('IA em todos os 4 modos nunca repete célula e afunda toda a frota', () => {
    for (const diff of ['easy', 'normal', 'hard', 'extraHard'] as const) {
      const cfg = getBattleshipConfig(diff);
      let board = generateRandomFleet(cfg.size, cfg.fleet, `ai-sim:${diff}`);
      const rng = mulberry32(hashSeed(`rng:${diff}`));
      let shots = 0;

      while (!isFleetSunk(board) && shots < cfg.size * cfg.size) {
        const pt = chooseAiShot(board, diff, 3, rng);
        const k = cellKey(pt.x, pt.y);
        expect(board.shots[k]).toBeUndefined();
        const res = fireShot(board, pt.x, pt.y);
        expect(res.outcome).not.toBe('invalid');
        board = res.board;
        shots += 1;
      }

      expect(isFleetSunk(board)).toBe(true);
    }
  });

  it('IA Almirante (extraHard) e Mapa de Calor (hard) são mais eficientes que IA Recruta (easy)', () => {
    const runMatch = (diff: 'easy' | 'hard' | 'extraHard', matchIdx: number) => {
      const cfg = getBattleshipConfig('normal'); // Testa todas no mesmo tamanho 15x15 para comparar inteligência pura
      let board = generateRandomFleet(cfg.size, cfg.fleet, `bench:${matchIdx}`);
      const rng = mulberry32(hashSeed(`bench-rng:${diff}:${matchIdx}`));
      let shots = 0;
      while (!isFleetSunk(board)) {
        const pt = chooseAiShot(board, diff, 1, rng);
        board = fireShot(board, pt.x, pt.y).board;
        shots += 1;
      }
      return shots;
    };

    const trials = 4;
    let easyTotal = 0;
    let hardTotal = 0;
    let extraTotal = 0;
    for (let i = 0; i < trials; i += 1) {
      easyTotal += runMatch('easy', i);
      hardTotal += runMatch('hard', i);
      extraTotal += runMatch('extraHard', i);
    }

    expect(hardTotal / trials).toBeLessThan(easyTotal / trials);
    expect(extraTotal / trials).toBeLessThan(easyTotal / trials);
  });

  it('clampShipOrigin e findBestPreviewOrigin ajustam bordas e sugerem origem válida', () => {
    expect(clampShipOrigin(8, 9, 5, 'H', 10)).toEqual({ x: 5, y: 9 });
    expect(clampShipOrigin(9, 8, 5, 'V', 10)).toEqual({ x: 9, y: 5 });
    expect(clampShipOrigin(-2, -1, 4, 'H', 10)).toEqual({ x: 0, y: 0 });

    let board = createEmptyBoard(10);
    board = placeShipOnBoard(
      board,
      { id: 'carrier-1', shipClass: 'carrier', name: 'Porta-Aviões', length: 5 },
      3,
      5,
      'H',
    )!;
    const preview = findBestPreviewOrigin(board, 4, 'V', 'battleship-1');
    expect(preview.x).toBeGreaterThanOrEqual(0);
    expect(preview.y).toBeGreaterThanOrEqual(0);
    expect(preview.y).toBeLessThanOrEqual(6);
  });

  it('centerToShipOrigin e rotateOriginAroundCenter posicionam e giram pelo centro do navio', () => {
    // Porta-aviões (5u): metade = 2 -> cursor em (5,4) gera origem (3,4) em H e (5,2) em V
    expect(centerToShipOrigin(5, 4, 5, 'H', 10)).toEqual({ x: 3, y: 4 });
    expect(centerToShipOrigin(5, 4, 5, 'V', 10)).toEqual({ x: 5, y: 2 });
    // Clamp automático próximo à borda
    expect(centerToShipOrigin(0, 0, 4, 'H', 10)).toEqual({ x: 0, y: 0 });
    expect(centerToShipOrigin(9, 9, 4, 'V', 10)).toEqual({ x: 9, y: 6 });

    // Girar (3,4) H -> V preserva centro (5,4) => nova origem (5,2)
    expect(rotateOriginAroundCenter(3, 4, 5, 'H', 'V', 10)).toEqual({ x: 5, y: 2 });
    // Girar (5,2) V -> H preserva centro (5,4) => retorna para (3,4)
    expect(rotateOriginAroundCenter(5, 2, 5, 'V', 'H', 10)).toEqual({ x: 3, y: 4 });
    // Encouraçado (4u): metade = 2 -> origem (4,5) H tem centro (6,5) => em V fica (6,3)
    expect(rotateOriginAroundCenter(4, 5, 4, 'H', 'V', 10)).toEqual({ x: 6, y: 3 });
  });

  it('suporta grades Retrato Mobile (10x15 a 18x26) com clamp retangular e IA sem repetir células', () => {
    const dimsByDiff = {
      easy: { cols: 10, rows: 15 },
      normal: { cols: 12, rows: 18 },
      hard: { cols: 15, rows: 22 },
      extraHard: { cols: 18, rows: 26 },
    } as const;

    for (const diff of ['easy', 'normal', 'hard', 'extraHard'] as const) {
      const cfg = getBattleshipConfig(diff, 'portrait');
      expect(cfg.cols).toBe(dimsByDiff[diff].cols);
      expect(cfg.rows).toBe(dimsByDiff[diff].rows);
      const board = generateRandomFleet(cfg.cols, cfg.fleet, `portrait:${diff}`, cfg.rows);
      expect(board.ships.length).toBe(cfg.fleet.length);
      for (const s of board.ships) {
        for (const c of s.cells) {
          expect(c.x).toBeGreaterThanOrEqual(0);
          expect(c.x).toBeLessThan(cfg.cols);
          expect(c.y).toBeGreaterThanOrEqual(0);
          expect(c.y).toBeLessThan(cfg.rows);
        }
      }
    }

    // Clamp e rotação respeitam altura maior (rows=15) na borda inferior
    expect(clampShipOrigin(9, 14, 5, 'V', 10, 15)).toEqual({ x: 9, y: 10 });
    expect(centerToShipOrigin(5, 13, 5, 'V', 10, 15)).toEqual({ x: 5, y: 10 });

    // IA vence uma partida 10x15 completa sem repetir disparos
    const easyCfg = getBattleshipConfig('easy', 'portrait');
    let match = generateRandomFleet(easyCfg.cols, easyCfg.fleet, 'portrait-ai', easyCfg.rows);
    const rng = mulberry32(hashSeed('portrait-rng'));
    let shots = 0;
    while (!isFleetSunk(match) && shots < easyCfg.cols * easyCfg.rows) {
      const pt = chooseAiShot(match, 'easy', 3, rng);
      const res = fireShot(match, pt.x, pt.y);
      expect(res.outcome).not.toBe('invalid');
      match = res.board;
      shots += 1;
    }
    expect(isFleetSunk(match)).toBe(true);
  });
});
