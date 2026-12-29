import type { Difficulty } from '../../types/game';

export type WhackTargetKind = 'normal' | 'golden' | 'bomb';

export interface WhackSlot {
  id: number;
  kind: WhackTargetKind;
  remainingMs: number;
  durationMs: number;
}

export interface WhackConfig {
  cols: number;
  rows: number;
  holeCount: number;
  targetScore: number;
  maxActive: number;
  spawnIntervalMs: number;
  minSpawnIntervalMs: number;
  normalLifetimeMs: number;
  goldenLifetimeMs: number;
  bombLifetimeMs: number;
  goldenChance: number;
  bombChance: number;
}

export const WHACK_DURATION_MS = 60_000;

export const WHACK_BASE_POINTS: Record<WhackTargetKind, number> = {
  normal: 10,
  golden: 30,
  bomb: -15,
};

const WHACK_CONFIGS: Record<Difficulty, WhackConfig> = {
  easy: {
    cols: 3,
    rows: 3,
    holeCount: 9,
    targetScore: 180,
    maxActive: 2,
    spawnIntervalMs: 980,
    minSpawnIntervalMs: 680,
    normalLifetimeMs: 1850,
    goldenLifetimeMs: 1200,
    bombLifetimeMs: 1700,
    goldenChance: 0.16,
    bombChance: 0.16,
  },
  normal: {
    cols: 3,
    rows: 3,
    holeCount: 9,
    targetScore: 280,
    maxActive: 3,
    spawnIntervalMs: 820,
    minSpawnIntervalMs: 560,
    normalLifetimeMs: 1550,
    goldenLifetimeMs: 1050,
    bombLifetimeMs: 1550,
    goldenChance: 0.18,
    bombChance: 0.2,
  },
  hard: {
    cols: 3,
    rows: 4,
    holeCount: 12,
    targetScore: 380,
    maxActive: 3,
    spawnIntervalMs: 700,
    minSpawnIntervalMs: 470,
    normalLifetimeMs: 1320,
    goldenLifetimeMs: 920,
    bombLifetimeMs: 1400,
    goldenChance: 0.2,
    bombChance: 0.24,
  },
  extraHard: {
    cols: 3,
    rows: 4,
    holeCount: 12,
    targetScore: 500,
    maxActive: 4,
    spawnIntervalMs: 600,
    minSpawnIntervalMs: 390,
    normalLifetimeMs: 1120,
    goldenLifetimeMs: 800,
    bombLifetimeMs: 1280,
    goldenChance: 0.22,
    bombChance: 0.28,
  },
};

export interface WhackState {
  difficulty: Difficulty;
  level: number;
  cols: number;
  rows: number;
  holeCount: number;
  durationMs: number;
  elapsedMs: number;
  targetScore: number;
  score: number;
  combo: number;
  bestCombo: number;
  hits: number;
  goldenHits: number;
  bombsHit: number;
  missed: number;
  slots: (WhackSlot | null)[];
  phase: 'playing' | 'won' | 'lost';
  nextSpawnInMs: number;
  nextEntityId: number;
}

export function getWhackConfig(difficulty: Difficulty): WhackConfig {
  return WHACK_CONFIGS[difficulty];
}

export function getWhackComboMultiplier(combo: number): number {
  if (combo <= 0) return 1;
  return Math.min(4, 1 + Math.floor((combo - 1) / 3));
}

export function createWhackGame(difficulty: Difficulty, level: number): WhackState {
  const cfg = getWhackConfig(difficulty);
  return {
    difficulty,
    level,
    cols: cfg.cols,
    rows: cfg.rows,
    holeCount: cfg.holeCount,
    durationMs: WHACK_DURATION_MS,
    elapsedMs: 0,
    targetScore: cfg.targetScore,
    score: 0,
    combo: 0,
    bestCombo: 0,
    hits: 0,
    goldenHits: 0,
    bombsHit: 0,
    missed: 0,
    slots: Array.from({ length: cfg.holeCount }, () => null),
    phase: 'playing',
    nextSpawnInMs: 350,
    nextEntityId: 1,
  };
}

function pickTargetKind(cfg: WhackConfig, rng: () => number): WhackTargetKind {
  const roll = rng();
  if (roll < cfg.bombChance) return 'bomb';
  if (roll < cfg.bombChance + cfg.goldenChance) return 'golden';
  return 'normal';
}

export function spawnWhackTarget(
  state: WhackState,
  rng: () => number = Math.random,
  forcedKind?: WhackTargetKind,
  forcedSlotIndex?: number,
): WhackState {
  if (state.phase !== 'playing') return state;
  const cfg = getWhackConfig(state.difficulty);
  const activeCount = state.slots.filter((s) => s !== null).length;
  if (activeCount >= cfg.maxActive) return state;

  const emptyIndices: number[] = [];
  for (let i = 0; i < state.slots.length; i += 1) {
    if (state.slots[i] === null) emptyIndices.push(i);
  }
  if (emptyIndices.length === 0) return state;

  const chosenIndex =
    forcedSlotIndex !== undefined &&
    forcedSlotIndex >= 0 &&
    forcedSlotIndex < state.slots.length &&
    state.slots[forcedSlotIndex] === null
      ? forcedSlotIndex
      : emptyIndices[Math.min(emptyIndices.length - 1, Math.floor(rng() * emptyIndices.length))];

  const kind = forcedKind ?? pickTargetKind(cfg, rng);
  // Acelera levemente os alvos no terço final da partida
  const progress = Math.min(1, state.elapsedMs / state.durationMs);
  const speedScale = 1 - progress * 0.22;
  const rawLife =
    kind === 'golden'
      ? cfg.goldenLifetimeMs
      : kind === 'bomb'
        ? cfg.bombLifetimeMs
        : cfg.normalLifetimeMs;
  const lifetime = Math.max(480, Math.round(rawLife * speedScale));

  const nextSlots = [...state.slots];
  nextSlots[chosenIndex] = {
    id: state.nextEntityId,
    kind,
    remainingMs: lifetime,
    durationMs: lifetime,
  };

  return {
    ...state,
    slots: nextSlots,
    nextEntityId: state.nextEntityId + 1,
  };
}

export function tickWhackGame(
  state: WhackState,
  deltaMs: number,
  rng: () => number = Math.random,
): WhackState {
  if (state.phase !== 'playing') return state;
  const safeDt = Math.max(0, Math.min(deltaMs, 250));
  const nextElapsed = Math.min(state.durationMs, state.elapsedMs + safeDt);

  let missedDelta = 0;
  const nextSlots = state.slots.map((slot) => {
    if (!slot) return null;
    const rem = slot.remainingMs - safeDt;
    if (rem <= 0) {
      if (slot.kind !== 'bomb') missedDelta += 1;
      return null;
    }
    return { ...slot, remainingMs: rem };
  });

  if (nextElapsed >= state.durationMs) {
    return {
      ...state,
      elapsedMs: state.durationMs,
      missed: state.missed + missedDelta,
      slots: Array.from({ length: state.holeCount }, () => null),
      phase: state.score >= state.targetScore ? 'won' : 'lost',
    };
  }

  let nextState: WhackState = {
    ...state,
    elapsedMs: nextElapsed,
    missed: state.missed + missedDelta,
    slots: nextSlots,
    nextSpawnInMs: state.nextSpawnInMs - safeDt,
  };

  const cfg = getWhackConfig(state.difficulty);
  if (nextState.nextSpawnInMs <= 0) {
    nextState = spawnWhackTarget(nextState, rng);
    const progress = nextElapsed / state.durationMs;
    const baseInterval =
      cfg.spawnIntervalMs - (cfg.spawnIntervalMs - cfg.minSpawnIntervalMs) * progress;
    const jitter = 0.85 + rng() * 0.3;
    nextState = {
      ...nextState,
      nextSpawnInMs: Math.max(cfg.minSpawnIntervalMs, Math.round(baseInterval * jitter)),
    };
  }

  return nextState;
}

export function hitWhackSlot(
  state: WhackState,
  slotIndex: number,
): { state: WhackState; outcome: 'empty' | WhackTargetKind; deltaScore: number } {
  if (state.phase !== 'playing') {
    return { state, outcome: 'empty', deltaScore: 0 };
  }
  const slot = state.slots[slotIndex];
  if (!slot) {
    return { state, outcome: 'empty', deltaScore: 0 };
  }

  const nextSlots = [...state.slots];
  nextSlots[slotIndex] = null;

  if (slot.kind === 'bomb') {
    const penalty = WHACK_BASE_POINTS.bomb;
    const nextScore = Math.max(0, state.score + penalty);
    return {
      state: {
        ...state,
        slots: nextSlots,
        score: nextScore,
        combo: 0,
        bombsHit: state.bombsHit + 1,
      },
      outcome: 'bomb',
      deltaScore: nextScore - state.score,
    };
  }

  const nextCombo = state.combo + 1;
  const multiplier = getWhackComboMultiplier(nextCombo);
  const gained = WHACK_BASE_POINTS[slot.kind] * multiplier;

  return {
    state: {
      ...state,
      slots: nextSlots,
      score: state.score + gained,
      combo: nextCombo,
      bestCombo: Math.max(state.bestCombo, nextCombo),
      hits: state.hits + 1,
      goldenHits: state.goldenHits + (slot.kind === 'golden' ? 1 : 0),
    },
    outcome: slot.kind,
    deltaScore: gained,
  };
}

export function computeWhackStars(state: WhackState): number {
  if (state.score < state.targetScore) return 0;
  if (state.score >= Math.round(state.targetScore * 1.5)) return 3;
  if (state.score >= Math.round(state.targetScore * 1.2)) return 2;
  return 1;
}
