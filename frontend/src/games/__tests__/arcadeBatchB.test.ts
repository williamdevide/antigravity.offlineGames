import { describe, expect, it } from 'vitest';
import {
  computeMemoryStars,
  createMemoryGame,
  flipMemoryCard,
  getMemoryComboMultiplier,
  getMemoryGridConfig,
  getMemoryWinner,
  resolveMemoryMismatch,
  TOTAL_MEMORY_ICONS,
} from '../memory/engine';
import {
  SIMON_PADS,
  computeSimonStars,
  createSimonGame,
  finishSimonShowing,
  getSimonConfig,
  getSimonPlaybackTiming,
  pressSimonPad,
  startSimonShowing,
} from '../simon/engine';
import {
  WHACK_DURATION_MS,
  computeWhackStars,
  createWhackGame,
  getWhackComboMultiplier,
  getWhackConfig,
  hitWhackSlot,
  spawnWhackTarget,
  tickWhackGame,
} from '../whack/engine';

function makeSeededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

describe('Jogo da Memória (memory/engine)', () => {
  it('gera as 4 grades exatas com pares válidos e até 18 ícones únicos', () => {
    const cases = [
      { diff: 'easy' as const, cols: 4, rows: 3, pairs: 6 },
      { diff: 'normal' as const, cols: 4, rows: 4, pairs: 8 },
      { diff: 'hard' as const, cols: 5, rows: 4, pairs: 10 },
      { diff: 'extraHard' as const, cols: 6, rows: 6, pairs: 18 },
    ];

    for (const c of cases) {
      const cfg = getMemoryGridConfig(c.diff);
      expect(cfg.cols).toBe(c.cols);
      expect(cfg.rows).toBe(c.rows);
      expect(cfg.pairs).toBe(c.pairs);

      const game = createMemoryGame(c.diff, '1p', 1, makeSeededRng(42));
      expect(game.cards).toHaveLength(c.cols * c.rows);

      const counts = new Map<number, number>();
      const icons = new Set<number>();
      for (const card of game.cards) {
        counts.set(card.pairId, (counts.get(card.pairId) ?? 0) + 1);
        expect(card.iconId).toBeGreaterThanOrEqual(0);
        expect(card.iconId).toBeLessThan(TOTAL_MEMORY_ICONS);
        icons.add(card.iconId);
      }
      expect(counts.size).toBe(c.pairs);
      expect(icons.size).toBe(c.pairs);
      for (const n of counts.values()) expect(n).toBe(2);
    }
  });

  it('aplica combo multiplicador no 1P, zera no erro e conclui com vitória', () => {
    let state = createMemoryGame('easy', '1p', 1, makeSeededRng(7));
    const pairPositions = new Map<number, number[]>();
    state.cards.forEach((c, idx) => {
      pairPositions.set(c.pairId, [...(pairPositions.get(c.pairId) ?? []), idx]);
    });
    const pairs = Array.from(pairPositions.values());

    // 1º acerto (combo 1 → +100)
    let r = flipMemoryCard(state, pairs[0][0]);
    expect(r.result).toBe('flipped');
    r = flipMemoryCard(r.state, pairs[0][1]);
    expect(r.result).toBe('match');
    expect(r.state.combo).toBe(1);
    expect(r.state.score).toBe(100);

    // 2º acerto consecutivo (combo 2 → +200)
    r = flipMemoryCard(r.state, pairs[1][0]);
    r = flipMemoryCard(r.state, pairs[1][1]);
    expect(r.result).toBe('match');
    expect(r.state.combo).toBe(2);
    expect(r.state.score).toBe(300);
    expect(getMemoryComboMultiplier(9)).toBe(5);

    // Erro zera combo e trava até resolveMemoryMismatch
    r = flipMemoryCard(r.state, pairs[2][0]);
    r = flipMemoryCard(r.state, pairs[3][0]);
    expect(r.result).toBe('mismatch');
    expect(r.state.combo).toBe(0);
    expect(r.state.phase).toBe('mismatch');
    state = resolveMemoryMismatch(r.state);
    expect(state.phase).toBe('playing');

    // Finaliza todos os pares restantes
    for (let i = 2; i < pairs.length; i += 1) {
      r = flipMemoryCard(state, pairs[i][0]);
      r = flipMemoryCard(r.state, pairs[i][1]);
      state = r.state;
    }
    expect(state.phase).toBe('won');
    expect(computeMemoryStars(state)).toBeGreaterThanOrEqual(2);
  });

  it('mantém turno extra ao acertar e troca jogador ao errar no modo 2P', () => {
    let state = createMemoryGame('easy', '2p', 1, makeSeededRng(13));
    const pairPositions = new Map<number, number[]>();
    state.cards.forEach((c, idx) => {
      pairPositions.set(c.pairId, [...(pairPositions.get(c.pairId) ?? []), idx]);
    });
    const pairs = Array.from(pairPositions.values());

    // J1 acerta: mantém turno e soma 1 ponto
    let r = flipMemoryCard(state, pairs[0][0]);
    r = flipMemoryCard(r.state, pairs[0][1]);
    expect(r.state.currentPlayer).toBe(1);
    expect(r.state.scores2p).toEqual([1, 0]);

    // J1 erra: ao resolver mismatch, passa para J2
    r = flipMemoryCard(r.state, pairs[1][0]);
    r = flipMemoryCard(r.state, pairs[2][0]);
    expect(r.result).toBe('mismatch');
    state = resolveMemoryMismatch(r.state);
    expect(state.currentPlayer).toBe(2);
    expect(getMemoryWinner({ ...state, scores2p: [4, 2] })).toBe(1);
    expect(getMemoryWinner({ ...state, scores2p: [3, 3] })).toBe('draw');
  });
});

describe('Genius Musical (simon/engine)', () => {
  it('usa frequências reais exatas e metas 6/9/12/15', () => {
    expect(SIMON_PADS.map((p) => p.freqHz)).toEqual([329.63, 277.18, 440.0, 659.25]);
    expect(getSimonConfig('easy').targetRounds).toBe(6);
    expect(getSimonConfig('normal').targetRounds).toBe(9);
    expect(getSimonConfig('hard').targetRounds).toBe(12);
    expect(getSimonConfig('extraHard').targetRounds).toBe(15);

    const early = getSimonPlaybackTiming('hard', 1);
    const late = getSimonPlaybackTiming('hard', 10);
    expect(late.toneMs).toBeLessThan(early.toneMs);
    expect(late.gapMs).toBeLessThanOrEqual(early.gapMs);
  });

  it('valida sequência, avança até a vitória e detecta derrota no erro', () => {
    const rng = makeSeededRng(99);
    let state = createSimonGame('easy', 1, rng);
    expect(state.phase).toBe('idle');

    // Joga todas as 6 rodadas corretas
    for (let round = 1; round <= 6; round += 1) {
      state = finishSimonShowing(startSimonShowing(state));
      expect(state.phase).toBe('input');
      for (const pad of state.sequence) {
        const res = pressSimonPad(state, pad, rng);
        state = res.state;
        if (round === 6 && res.outcome === 'won') {
          expect(state.phase).toBe('won');
        }
      }
    }
    expect(state.phase).toBe('won');
    expect(computeSimonStars(state)).toBeGreaterThanOrEqual(2);

    // Derrota ao errar o pad
    let lossState = finishSimonShowing(startSimonShowing(createSimonGame('normal', 1, rng)));
    const wrongPad = ((lossState.sequence[0] + 1) % 4) as 0 | 1 | 2 | 3;
    const lostRes = pressSimonPad(lossState, wrongPad, rng);
    expect(lostRes.outcome).toBe('lost');
    expect(lostRes.state.phase).toBe('lost');
    expect(lostRes.state.lastErrorPad).toBe(wrongPad);
  });
});

describe('Acerte o Alvo (whack/engine)', () => {
  it('configura grades 3x3 e 3x4 com duração de 60s', () => {
    expect(WHACK_DURATION_MS).toBe(60_000);
    expect(getWhackConfig('easy').holeCount).toBe(9);
    expect(getWhackConfig('normal').holeCount).toBe(9);
    expect(getWhackConfig('hard').holeCount).toBe(12);
    expect(getWhackConfig('extraHard').holeCount).toBe(12);
  });

  it('pontua robô normal (+10), dourado (+30), combo e bomba (-15 zerando combo)', () => {
    let state = createWhackGame('easy', 1);
    state = spawnWhackTarget(state, () => 0.5, 'normal', 0);
    state = spawnWhackTarget(state, () => 0.5, 'golden', 1);

    // Robô normal +10
    let hit = hitWhackSlot(state, 0);
    expect(hit.outcome).toBe('normal');
    expect(hit.deltaScore).toBe(10);
    state = hit.state;

    // Robô dourado +30
    hit = hitWhackSlot(state, 1);
    expect(hit.outcome).toBe('golden');
    expect(hit.deltaScore).toBe(30);
    state = hit.state;
    expect(state.score).toBe(40);
    expect(state.combo).toBe(2);

    // Combo 4+ aplica multiplicador x2
    state = spawnWhackTarget(state, () => 0.5, 'normal', 2);
    state = hitWhackSlot(state, 2).state;
    state = spawnWhackTarget(state, () => 0.5, 'normal', 3);
    const comboHit = hitWhackSlot(state, 3);
    expect(getWhackComboMultiplier(4)).toBe(2);
    expect(comboHit.deltaScore).toBe(20);
    state = comboHit.state;

    // Bomba subtrai 15 e zera combo
    state = spawnWhackTarget(state, () => 0.5, 'bomb', 4);
    const bombHit = hitWhackSlot(state, 4);
    expect(bombHit.outcome).toBe('bomb');
    expect(bombHit.deltaScore).toBe(-15);
    expect(bombHit.state.combo).toBe(0);
    expect(bombHit.state.score).toBe(state.score - 15);
  });

  it('encerra por tempo como vitória se atingir a meta e derrota caso contrário', () => {
    let loseState = createWhackGame('easy', 1);
    const rng = makeSeededRng(12);
    for (let i = 0; i < 300; i += 1) {
      loseState = tickWhackGame(loseState, 200, rng);
    }
    expect(loseState.elapsedMs).toBe(WHACK_DURATION_MS);
    expect(loseState.phase).toBe('lost');
    expect(computeWhackStars(loseState)).toBe(0);

    let winState = createWhackGame('easy', 1);
    winState = { ...winState, score: winState.targetScore + 100, elapsedMs: WHACK_DURATION_MS - 100 };
    winState = tickWhackGame(winState, 150, rng);
    expect(winState.phase).toBe('won');
    expect(computeWhackStars(winState)).toBe(3);
  });
});
