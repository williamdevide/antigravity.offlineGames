import type { Difficulty } from '../../types/game';

export type SimonPadId = 0 | 1 | 2 | 3;

export interface SimonPadMeta {
  id: SimonPadId;
  label: string;
  note: string;
  freqHz: number;
  baseClass: string;
  activeClass: string;
  ringColor: string;
  hex: string;
  glowHex: string;
}

export const SIMON_PADS: readonly SimonPadMeta[] = [
  {
    id: 0,
    label: 'Verde',
    note: 'E4',
    freqHz: 329.63,
    baseClass: 'from-emerald-600 to-emerald-700',
    activeClass: 'from-emerald-300 to-emerald-400',
    ringColor: '#34D399',
    hex: '#059669',
    glowHex: '#34D399',
  },
  {
    id: 1,
    label: 'Vermelho',
    note: 'C#4',
    freqHz: 277.18,
    baseClass: 'from-rose-600 to-rose-700',
    activeClass: 'from-rose-300 to-rose-400',
    ringColor: '#FB7185',
    hex: '#E11D48',
    glowHex: '#FB7185',
  },
  {
    id: 2,
    label: 'Amarelo',
    note: 'A4',
    freqHz: 440.0,
    baseClass: 'from-amber-400 to-amber-500',
    activeClass: 'from-yellow-200 to-amber-200',
    ringColor: '#FDE047',
    hex: '#F59E0B',
    glowHex: '#FEF08A',
  },
  {
    id: 3,
    label: 'Azul',
    note: 'E5',
    freqHz: 659.25,
    baseClass: 'from-sky-600 to-blue-700',
    activeClass: 'from-sky-300 to-cyan-300',
    ringColor: '#38BDF8',
    hex: '#2563EB',
    glowHex: '#7DD3FC',
  },
] as const;

export interface SimonConfig {
  targetRounds: number;
  baseToneMs: number;
  baseGapMs: number;
  minToneMs: number;
  minGapMs: number;
  speedStepMs: number;
}

const SIMON_CONFIGS: Record<Difficulty, SimonConfig> = {
  easy: { targetRounds: 6, baseToneMs: 560, baseGapMs: 220, minToneMs: 360, minGapMs: 140, speedStepMs: 28 },
  normal: { targetRounds: 9, baseToneMs: 490, baseGapMs: 190, minToneMs: 300, minGapMs: 120, speedStepMs: 26 },
  hard: { targetRounds: 12, baseToneMs: 430, baseGapMs: 165, minToneMs: 250, minGapMs: 105, speedStepMs: 22 },
  extraHard: { targetRounds: 15, baseToneMs: 380, baseGapMs: 145, minToneMs: 210, minGapMs: 90, speedStepMs: 18 },
};

export type SimonPhase = 'idle' | 'showing' | 'input' | 'round_clear' | 'won' | 'lost';

export interface SimonState {
  difficulty: Difficulty;
  level: number;
  targetRounds: number;
  sequence: SimonPadId[];
  inputIndex: number;
  round: number;
  bestRound: number;
  score: number;
  phase: SimonPhase;
  lastErrorPad: SimonPadId | null;
}

export type SimonPressOutcome = 'ignored' | 'step_ok' | 'round_clear' | 'won' | 'lost';

export function getSimonConfig(difficulty: Difficulty): SimonConfig {
  return SIMON_CONFIGS[difficulty];
}

export function getSimonPlaybackTiming(
  difficulty: Difficulty,
  round: number,
): { toneMs: number; gapMs: number } {
  const cfg = getSimonConfig(difficulty);
  const step = Math.max(0, round - 1);
  return {
    toneMs: Math.max(cfg.minToneMs, cfg.baseToneMs - step * cfg.speedStepMs),
    gapMs: Math.max(cfg.minGapMs, cfg.baseGapMs - Math.floor(step * (cfg.speedStepMs * 0.45))),
  };
}

function randomPad(rng: () => number): SimonPadId {
  return Math.min(3, Math.max(0, Math.floor(rng() * 4))) as SimonPadId;
}

export function createSimonGame(
  difficulty: Difficulty,
  level: number,
  rng: () => number = Math.random,
): SimonState {
  const cfg = getSimonConfig(difficulty);
  return {
    difficulty,
    level,
    targetRounds: cfg.targetRounds,
    sequence: [randomPad(rng)],
    inputIndex: 0,
    round: 1,
    bestRound: 0,
    score: 0,
    phase: 'idle',
    lastErrorPad: null,
  };
}

export function startSimonShowing(state: SimonState): SimonState {
  if (state.phase === 'won' || state.phase === 'lost') return state;
  return {
    ...state,
    phase: 'showing',
    inputIndex: 0,
    lastErrorPad: null,
  };
}

export function finishSimonShowing(state: SimonState): SimonState {
  if (state.phase !== 'showing') return state;
  return {
    ...state,
    phase: 'input',
    inputIndex: 0,
  };
}

export function pressSimonPad(
  state: SimonState,
  padId: SimonPadId,
  rng: () => number = Math.random,
): { state: SimonState; outcome: SimonPressOutcome } {
  if (state.phase !== 'input') {
    return { state, outcome: 'ignored' };
  }

  const expected = state.sequence[state.inputIndex];
  if (padId !== expected) {
    return {
      state: {
        ...state,
        phase: 'lost',
        lastErrorPad: padId,
      },
      outcome: 'lost',
    };
  }

  const nextIndex = state.inputIndex + 1;
  const stepPoints = 15 + state.round * 5;

  if (nextIndex < state.sequence.length) {
    return {
      state: {
        ...state,
        inputIndex: nextIndex,
        score: state.score + stepPoints,
      },
      outcome: 'step_ok',
    };
  }

  const clearedRound = state.round;
  const nextBestRound = Math.max(state.bestRound, clearedRound);
  const roundBonus = clearedRound * 50;

  if (clearedRound >= state.targetRounds) {
    return {
      state: {
        ...state,
        inputIndex: nextIndex,
        bestRound: nextBestRound,
        score: state.score + stepPoints + roundBonus,
        phase: 'won',
      },
      outcome: 'won',
    };
  }

  return {
    state: {
      ...state,
      sequence: [...state.sequence, randomPad(rng)],
      inputIndex: 0,
      round: clearedRound + 1,
      bestRound: nextBestRound,
      score: state.score + stepPoints + roundBonus,
      phase: 'round_clear',
    },
    outcome: 'round_clear',
  };
}

export function computeSimonStars(state: SimonState): number {
  if (state.phase !== 'won') return 0;
  if (state.difficulty === 'extraHard' || state.difficulty === 'hard') return 3;
  return state.targetRounds >= 9 ? 3 : 2;
}
