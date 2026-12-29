import type { Difficulty } from '../../types/game';

export const FLAPPY_WORLD_W = 360;
export const FLAPPY_WORLD_H = 540;
export const FLAPPY_GROUND_Y = 486;
export const BIRD_X = 96;
export const BIRD_RADIUS = 14;
export const PIPE_WIDTH = 56;

export type FlappyStatus = 'ready' | 'playing' | 'victory' | 'gameover';
export type FlappyMedal = 'none' | 'bronze' | 'silver' | 'gold' | 'platinum';

export interface FlappyConfig {
  gravity: number;
  flapVelocity: number;
  pipeGap: number;
  pipeSpeed: number;
  pipeSpacing: number;
  targetScore: number;
}

export interface FlappyPipe {
  id: number;
  x: number;
  gapY: number;
  gapHeight: number;
  passed: boolean;
}

export interface FlappyState {
  difficulty: Difficulty;
  level: number;
  status: FlappyStatus;
  birdY: number;
  birdVy: number;
  birdAngle: number;
  wingPhase: number;
  pipes: FlappyPipe[];
  score: number;
  targetScore: number;
  groundOffset: number;
  speedMultiplier: number;
  nextPipeId: number;
  endlessMode: boolean;
  victoryReached: boolean;
  crashReason: 'pipe' | 'ground' | null;
}

export interface FlappyStepEvents {
  scored: boolean;
  crashed: boolean;
  reachedVictory: boolean;
}

const FLAPPY_CONFIGS: Record<Difficulty, FlappyConfig> = {
  easy: {
    gravity: 980,
    flapVelocity: -335,
    pipeGap: 152,
    pipeSpeed: 126,
    pipeSpacing: 215,
    targetScore: 10,
  },
  normal: {
    gravity: 1060,
    flapVelocity: -350,
    pipeGap: 134,
    pipeSpeed: 146,
    pipeSpacing: 202,
    targetScore: 16,
  },
  hard: {
    gravity: 1150,
    flapVelocity: -366,
    pipeGap: 118,
    pipeSpeed: 168,
    pipeSpacing: 190,
    targetScore: 22,
  },
  extraHard: {
    gravity: 1220,
    flapVelocity: -378,
    pipeGap: 105,
    pipeSpeed: 188,
    pipeSpacing: 178,
    targetScore: 30,
  },
};

export function getFlappyConfig(difficulty: Difficulty, level = 1): FlappyConfig {
  const base = FLAPPY_CONFIGS[difficulty];
  const boost = Math.min(8, Math.max(0, Math.floor(level) - 1));
  return {
    ...base,
    targetScore: base.targetScore + boost * 2,
    pipeGap: Math.max(96, base.pipeGap - boost * 1.5),
    pipeSpeed: base.pipeSpeed + boost * 4,
  };
}

export function getFlappyMedal(score: number, targetScore: number): FlappyMedal {
  const safeTarget = Math.max(1, targetScore);
  const ratio = score / safeTarget;
  if (ratio >= 1.5) return 'platinum';
  if (ratio >= 1.0) return 'gold';
  if (ratio >= 0.7) return 'silver';
  if (ratio >= 0.4) return 'bronze';
  return 'none';
}

export function getFlappyMedalLabel(medal: FlappyMedal): string {
  switch (medal) {
    case 'platinum':
      return 'Platina';
    case 'gold':
      return 'Ouro';
    case 'silver':
      return 'Prata';
    case 'bronze':
      return 'Bronze';
    default:
      return 'Sem medalha';
  }
}

function randomGapCenter(gapHeight: number, rng: () => number): number {
  const margin = 52;
  const minCenter = margin + gapHeight / 2;
  const maxCenter = FLAPPY_GROUND_Y - margin - gapHeight / 2;
  const t = Math.max(0, Math.min(1, rng()));
  return minCenter + t * Math.max(0, maxCenter - minCenter);
}

export function createFlappyState(
  difficulty: Difficulty,
  level = 1,
): FlappyState {
  const cfg = getFlappyConfig(difficulty, level);
  return {
    difficulty,
    level,
    status: 'ready',
    birdY: FLAPPY_GROUND_Y * 0.45,
    birdVy: 0,
    birdAngle: 0,
    wingPhase: 0,
    pipes: [],
    score: 0,
    targetScore: cfg.targetScore,
    groundOffset: 0,
    speedMultiplier: 1,
    nextPipeId: 1,
    endlessMode: false,
    victoryReached: false,
    crashReason: null,
  };
}

export function flapBird(state: FlappyState): FlappyState {
  if (state.status === 'gameover' || state.status === 'victory') return state;
  const cfg = getFlappyConfig(state.difficulty, state.level);
  return {
    ...state,
    status: 'playing',
    birdVy: cfg.flapVelocity,
    birdAngle: -0.45,
  };
}

export function continueFlappyEndless(state: FlappyState): FlappyState {
  if (state.status !== 'victory') return state;
  const cfg = getFlappyConfig(state.difficulty, state.level);
  return {
    ...state,
    status: 'playing',
    endlessMode: true,
    birdVy: Math.min(state.birdVy, cfg.flapVelocity * 0.72),
  };
}

function circleIntersectsRect(
  cx: number,
  cy: number,
  r: number,
  rx: number,
  ry: number,
  rw: number,
  rh: number,
): boolean {
  const closestX = Math.max(rx, Math.min(cx, rx + rw));
  const closestY = Math.max(ry, Math.min(cy, ry + rh));
  const dx = cx - closestX;
  const dy = cy - closestY;
  return dx * dx + dy * dy <= r * r;
}

export function stepFlappy(
  state: FlappyState,
  dtSec: number,
  rng: () => number = Math.random,
): { state: FlappyState; events: FlappyStepEvents } {
  const events: FlappyStepEvents = {
    scored: false,
    crashed: false,
    reachedVictory: false,
  };

  if (dtSec <= 0 || state.status === 'gameover' || state.status === 'victory') {
    return { state, events };
  }

  const cfg = getFlappyConfig(state.difficulty, state.level);

  if (state.status === 'ready') {
    const nextPhase = state.wingPhase + dtSec * 5.2;
    return {
      state: {
        ...state,
        wingPhase: nextPhase,
        birdY: FLAPPY_GROUND_Y * 0.45 + Math.sin(nextPhase) * 8,
        groundOffset: (state.groundOffset + cfg.pipeSpeed * 0.45 * dtSec) % 32,
      },
      events,
    };
  }

  const nextVy = Math.min(620, state.birdVy + cfg.gravity * dtSec);
  const nextBirdY = state.birdY + nextVy * dtSec;
  const clampedBirdY = Math.max(BIRD_RADIUS + 4, nextBirdY);
  const targetAngle = Math.max(-0.52, Math.min(1.15, nextVy / 430));
  const nextAngle = state.birdAngle + (targetAngle - state.birdAngle) * Math.min(1, dtSec * 12);

  const effectiveSpeed = cfg.pipeSpeed * state.speedMultiplier;
  const nextGroundOffset = (state.groundOffset + effectiveSpeed * dtSec) % 32;

  let nextScore = state.score;
  let nextPipeId = state.nextPipeId;
  let nextPipes = state.pipes
    .map((p) => ({ ...p, x: p.x - effectiveSpeed * dtSec }))
    .filter((p) => p.x + PIPE_WIDTH > -20);

  const rightmostX = nextPipes.reduce((max, p) => Math.max(max, p.x), -Infinity);
  if (nextPipes.length === 0 || FLAPPY_WORLD_W + 40 - rightmostX >= cfg.pipeSpacing) {
    nextPipes.push({
      id: nextPipeId++,
      x: Math.max(FLAPPY_WORLD_W + 24, rightmostX + cfg.pipeSpacing),
      gapY: randomGapCenter(cfg.pipeGap, rng),
      gapHeight: cfg.pipeGap,
      passed: false,
    });
  }

  // Checa pontuação ao ultrapassar o centro do cano
  for (const pipe of nextPipes) {
    if (!pipe.passed && pipe.x + PIPE_WIDTH < BIRD_X) {
      pipe.passed = true;
      nextScore += 1;
      events.scored = true;
    }
  }

  const hitR = BIRD_RADIUS * 0.82;
  if (clampedBirdY + hitR >= FLAPPY_GROUND_Y) {
    events.crashed = true;
    return {
      state: {
        ...state,
        birdY: FLAPPY_GROUND_Y - hitR,
        birdVy: nextVy,
        birdAngle: 1.15,
        pipes: nextPipes,
        score: nextScore,
        groundOffset: nextGroundOffset,
        nextPipeId,
        status: 'gameover',
        crashReason: 'ground',
      },
      events,
    };
  }

  for (const pipe of nextPipes) {
    const topH = Math.max(0, pipe.gapY - pipe.gapHeight / 2);
    const botY = pipe.gapY + pipe.gapHeight / 2;
    const hitTop = circleIntersectsRect(BIRD_X, clampedBirdY, hitR, pipe.x, 0, PIPE_WIDTH, topH);
    const hitBottom = circleIntersectsRect(
      BIRD_X,
      clampedBirdY,
      hitR,
      pipe.x,
      botY,
      PIPE_WIDTH,
      FLAPPY_GROUND_Y - botY,
    );
    if (hitTop || hitBottom) {
      events.crashed = true;
      return {
        state: {
          ...state,
          birdY: clampedBirdY,
          birdVy: nextVy,
          birdAngle: nextAngle,
          pipes: nextPipes,
          score: nextScore,
          groundOffset: nextGroundOffset,
          nextPipeId,
          status: 'gameover',
          crashReason: 'pipe',
        },
        events,
      };
    }
  }

  const nextSpeedMult = Math.min(1.45, 1 + nextScore * 0.018);
  const reachedVictory =
    !state.victoryReached &&
    !state.endlessMode &&
    nextScore >= state.targetScore;
  if (reachedVictory) {
    events.reachedVictory = true;
  }

  return {
    state: {
      ...state,
      birdY: clampedBirdY,
      birdVy: nextVy,
      birdAngle: nextAngle,
      wingPhase: state.wingPhase + dtSec * 12,
      pipes: nextPipes,
      score: nextScore,
      groundOffset: nextGroundOffset,
      speedMultiplier: nextSpeedMult,
      nextPipeId,
      status: reachedVictory ? 'victory' : 'playing',
      victoryReached: state.victoryReached || reachedVictory,
      crashReason: null,
    },
    events,
  };
}
