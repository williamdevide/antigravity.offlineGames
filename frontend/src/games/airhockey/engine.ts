import type { Difficulty } from '../../types/game';

export const RINK_W = 360;
export const RINK_H = 600;
export const RINK_CENTER_X = RINK_W / 2;
export const RINK_CENTER_Y = RINK_H / 2;
export const GOAL_WIDTH = 132;
export const GOAL_LEFT = (RINK_W - GOAL_WIDTH) / 2;
export const GOAL_RIGHT = GOAL_LEFT + GOAL_WIDTH;
export const PUCK_RADIUS = 15;
export const MALLET_RADIUS = 26;
export const MAX_PUCK_SPEED = 780;
export const WALL_RESTITUTION = 0.92;
export const PUCK_FRICTION_60FPS = 0.992;
export const RINK_CORNER_RADIUS = 28;

export type HockeySide = 'p1' | 'p2';
export type HockeyMode = '1p' | '2p';
export type HockeyStatus = 'playing' | 'goal' | 'ended';

export interface Mallet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  targetX: number;
  targetY: number;
}

export interface Puck {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  stuckTimerSec: number;
}

export interface HockeyState {
  difficulty: Difficulty;
  mode: HockeyMode;
  targetGoals: number;
  score: { p1: number; p2: number };
  p1: Mallet;
  p2: Mallet;
  puck: Puck;
  status: HockeyStatus;
  goalTimerSec: number;
  lastScorer: HockeySide | null;
  winner: HockeySide | null;
  hitFlash: number;
}

export interface HockeyStepEvents {
  wallHit: boolean;
  malletHit: boolean;
  hitStrength: number;
  goalBy: HockeySide | null;
  matchEnded: HockeySide | null;
}

interface BotProfile {
  maxSpeed: number;
  reactionMargin: number;
  attackBias: number;
  predictionSec: number;
}

const BOT_PROFILES: Record<Difficulty, BotProfile> = {
  easy: {
    maxSpeed: 215,
    reactionMargin: 28,
    attackBias: 0.45,
    predictionSec: 0.06,
  },
  normal: {
    maxSpeed: 295,
    reactionMargin: 16,
    attackBias: 0.65,
    predictionSec: 0.14,
  },
  hard: {
    maxSpeed: 375,
    reactionMargin: 8,
    attackBias: 0.82,
    predictionSec: 0.22,
  },
  extraHard: {
    maxSpeed: 455,
    reactionMargin: 2,
    attackBias: 0.94,
    predictionSec: 0.28,
  },
};

export function getHockeyTargetGoals(difficulty: Difficulty): number {
  return difficulty === 'easy' ? 5 : 7;
}

/** Garante que cada taco permaneça estritamente na sua metade da mesa. */
export function clampMalletPosition(
  side: HockeySide,
  x: number,
  y: number,
  radius = MALLET_RADIUS,
): { x: number; y: number } {
  const minX = radius + 6;
  const maxX = RINK_W - radius - 6;
  const cx = Math.max(minX, Math.min(maxX, x));

  if (side === 'p1') {
    const minY = RINK_CENTER_Y + radius + 2;
    const maxY = RINK_H - radius - 8;
    return { x: cx, y: Math.max(minY, Math.min(maxY, y)) };
  }

  const minY = radius + 8;
  const maxY = RINK_CENTER_Y - radius - 2;
  return { x: cx, y: Math.max(minY, Math.min(maxY, y)) };
}

function createInitialPuck(serveTo: HockeySide | null = null): Puck {
  const y =
    serveTo === 'p1'
      ? RINK_CENTER_Y + 62
      : serveTo === 'p2'
        ? RINK_CENTER_Y - 62
        : RINK_CENTER_Y;
  return {
    x: RINK_CENTER_X,
    y,
    vx: 0,
    vy: 0,
    radius: PUCK_RADIUS,
    stuckTimerSec: 0,
  };
}

export function createHockeyState(
  difficulty: Difficulty,
  mode: HockeyMode,
): HockeyState {
  return {
    difficulty,
    mode,
    targetGoals: getHockeyTargetGoals(difficulty),
    score: { p1: 0, p2: 0 },
    p1: {
      x: RINK_CENTER_X,
      y: RINK_H - 96,
      vx: 0,
      vy: 0,
      radius: MALLET_RADIUS,
      targetX: RINK_CENTER_X,
      targetY: RINK_H - 96,
    },
    p2: {
      x: RINK_CENTER_X,
      y: 96,
      vx: 0,
      vy: 0,
      radius: MALLET_RADIUS,
      targetX: RINK_CENTER_X,
      targetY: 96,
    },
    puck: createInitialPuck(null),
    status: 'playing',
    goalTimerSec: 0,
    lastScorer: null,
    winner: null,
    hitFlash: 0,
  };
}

export function setMalletTarget(
  state: HockeyState,
  side: HockeySide,
  x: number,
  y: number,
): HockeyState {
  const clamped = clampMalletPosition(side, x, y, MALLET_RADIUS);
  if (side === 'p1') {
    return {
      ...state,
      p1: { ...state.p1, targetX: clamped.x, targetY: clamped.y },
    };
  }
  return {
    ...state,
    p2: { ...state.p2, targetX: clamped.x, targetY: clamped.y },
  };
}

function clampPuckSpeed(puck: Puck): void {
  const spd = Math.hypot(puck.vx, puck.vy);
  if (spd > MAX_PUCK_SPEED) {
    const scale = MAX_PUCK_SPEED / spd;
    puck.vx *= scale;
    puck.vy *= scale;
  }
}

/** Resolve colisão elástica taco ↔ disco com transferência de velocidade do taco. */
export function resolveMalletPuckCollision(
  mallet: Mallet,
  puck: Puck,
): { hit: boolean; strength: number } {
  const dx = puck.x - mallet.x;
  const dy = puck.y - mallet.y;
  const distSq = dx * dx + dy * dy;
  const minDist = mallet.radius + puck.radius;

  if (distSq >= minDist * minDist || distSq === 0) {
    return { hit: false, strength: 0 };
  }

  const dist = Math.sqrt(distSq);
  const nx = dx / dist;
  const ny = dy / dist;

  // Separa corpos sobrepostos para impedir grude ou tunnelling
  const overlap = minDist - dist;
  puck.x += nx * (overlap + 0.6);
  puck.y += ny * (overlap + 0.6);

  // Velocidade relativa ao longo da normal
  const rvx = puck.vx - mallet.vx;
  const rvy = puck.vy - mallet.vy;
  const relNormal = rvx * nx + rvy * ny;

  if (relNormal < 0) {
    const restitution = 0.88;
    const impulse = -(1 + restitution) * relNormal;
    puck.vx += impulse * nx + mallet.vx * 0.35;
    puck.vy += impulse * ny + mallet.vy * 0.35;
  } else {
    // Mesmo empurrando com velocidade próxima, transfere impulso mínimo
    const malletSpeed = Math.hypot(mallet.vx, mallet.vy);
    const push = Math.max(95, malletSpeed * 0.9);
    puck.vx += nx * push;
    puck.vy += ny * push;
  }

  clampPuckSpeed(puck);
  const strength = Math.min(1, Math.hypot(puck.vx, puck.vy) / MAX_PUCK_SPEED);
  return { hit: true, strength };
}

function updateBotTarget(state: HockeyState): { x: number; y: number } {
  const profile = BOT_PROFILES[state.difficulty];
  const { puck, p2 } = state;
  const predX = puck.x + puck.vx * profile.predictionSec;
  const predY = puck.y + puck.vy * profile.predictionSec;
  const clampedPredX = Math.max(
    MALLET_RADIUS + 8,
    Math.min(RINK_W - MALLET_RADIUS - 8, predX),
  );

  // Posição defensiva padrão protegendo o gol superior
  let targetX = RINK_CENTER_X + (clampedPredX - RINK_CENTER_X) * 0.65;
  let targetY = 72;

  const puckInTopHalf = puck.y < RINK_CENTER_Y - 6;
  const puckSlowOrHeadingUp = puck.vy < 45;

  if (puckInTopHalf && puckSlowOrHeadingUp) {
    // Evita gol contra: se o disco estiver atrás do taco, contorna pela lateral
    if (puck.y < p2.y - 8) {
      const sideSign = puck.x < RINK_CENTER_X ? 1 : -1;
      targetX = puck.x + sideSign * (MALLET_RADIUS + PUCK_RADIUS + 14);
      targetY = Math.max(MALLET_RADIUS + 10, puck.y - 26);
    } else {
      targetX = clampedPredX + (puck.x > RINK_CENTER_X ? -4 : 4);
      targetY = Math.min(
        RINK_CENTER_Y - MALLET_RADIUS - 6,
        Math.max(44, predY - (profile.attackBias > 0.7 ? 2 : 12)),
      );
    }
  } else if (puck.vy < -120) {
    targetX = Math.max(GOAL_LEFT - 14, Math.min(GOAL_RIGHT + 14, clampedPredX));
    targetY = 66 + (1 - profile.attackBias) * 16;
  }

  // Margem de imprecisão sutil nas dificuldades menores
  if (profile.reactionMargin > 0) {
    targetX += Math.sin(puck.y * 0.04) * (profile.reactionMargin * 0.45);
  }

  return clampMalletPosition('p2', targetX, targetY, MALLET_RADIUS);
}

function moveMalletToward(
  mallet: Mallet,
  side: HockeySide,
  maxSpeed: number,
  dtSec: number,
): void {
  const prevX = mallet.x;
  const prevY = mallet.y;
  const dx = mallet.targetX - mallet.x;
  const dy = mallet.targetY - mallet.y;
  const dist = Math.hypot(dx, dy);
  const maxStep = maxSpeed * dtSec;

  let nextX = mallet.targetX;
  let nextY = mallet.targetY;
  if (dist > maxStep && dist > 0) {
    nextX = mallet.x + (dx / dist) * maxStep;
    nextY = mallet.y + (dy / dist) * maxStep;
  }

  const clamped = clampMalletPosition(side, nextX, nextY, mallet.radius);
  mallet.x = clamped.x;
  mallet.y = clamped.y;
  mallet.vx = Math.max(-720, Math.min(720, (mallet.x - prevX) / Math.max(0.001, dtSec)));
  mallet.vy = Math.max(-720, Math.min(720, (mallet.y - prevY) / Math.max(0.001, dtSec)));
}

function bounceRinkCorners(puck: Puck): boolean {
  const corners = [
    { cx: RINK_CORNER_RADIUS, cy: RINK_CORNER_RADIUS },
    { cx: RINK_W - RINK_CORNER_RADIUS, cy: RINK_CORNER_RADIUS },
    { cx: RINK_CORNER_RADIUS, cy: RINK_H - RINK_CORNER_RADIUS },
    { cx: RINK_W - RINK_CORNER_RADIUS, cy: RINK_H - RINK_CORNER_RADIUS },
  ];
  const innerLimit = RINK_CORNER_RADIUS - puck.radius;

  for (const c of corners) {
    const inCornerZone =
      ((c.cx < RINK_CENTER_X && puck.x < c.cx) ||
        (c.cx > RINK_CENTER_X && puck.x > c.cx)) &&
      ((c.cy < RINK_CENTER_Y && puck.y < c.cy) ||
        (c.cy > RINK_CENTER_Y && puck.y > c.cy));
    if (!inCornerZone) continue;

    const dx = puck.x - c.cx;
    const dy = puck.y - c.cy;
    const dist = Math.hypot(dx, dy);
    if (dist > innerLimit && dist > 0) {
      const nx = dx / dist;
      const ny = dy / dist;
      puck.x = c.cx + nx * innerLimit;
      puck.y = c.cy + ny * innerLimit;
      const dot = puck.vx * nx + puck.vy * ny;
      if (dot > 0) {
        puck.vx -= (1 + WALL_RESTITUTION) * dot * nx;
        puck.vy -= (1 + WALL_RESTITUTION) * dot * ny;
        return true;
      }
    }
  }
  return false;
}

export function stepAirHockey(
  state: HockeyState,
  dtSec: number,
): { state: HockeyState; events: HockeyStepEvents } {
  const events: HockeyStepEvents = {
    wallHit: false,
    malletHit: false,
    hitStrength: 0,
    goalBy: null,
    matchEnded: null,
  };

  if (dtSec <= 0 || state.status === 'ended') {
    return { state, events };
  }

  const next: HockeyState = {
    ...state,
    score: { ...state.score },
    p1: { ...state.p1 },
    p2: { ...state.p2 },
    puck: { ...state.puck },
    hitFlash: Math.max(0, state.hitFlash - dtSec * 3.5),
  };

  if (next.status === 'goal') {
    next.goalTimerSec -= dtSec;
    if (next.goalTimerSec <= 0) {
      const serveTo: HockeySide = next.lastScorer === 'p1' ? 'p2' : 'p1';
      next.puck = createInitialPuck(serveTo);
      next.p1 = { ...next.p1, x: RINK_CENTER_X, y: RINK_H - 96, vx: 0, vy: 0, targetX: RINK_CENTER_X, targetY: RINK_H - 96 };
      next.p2 = { ...next.p2, x: RINK_CENTER_X, y: 96, vx: 0, vy: 0, targetX: RINK_CENTER_X, targetY: 96 };
      next.status = 'playing';
      next.goalTimerSec = 0;
    }
    return { state: next, events };
  }

  // Bot no modo 1P
  if (next.mode === '1p') {
    const botTarget = updateBotTarget(next);
    next.p2.targetX = botTarget.x;
    next.p2.targetY = botTarget.y;
  }

  const p1MaxSpeed = 1200;
  const p2MaxSpeed =
    next.mode === '1p' ? BOT_PROFILES[next.difficulty].maxSpeed : 1200;

  moveMalletToward(next.p1, 'p1', p1MaxSpeed, dtSec);
  moveMalletToward(next.p2, 'p2', p2MaxSpeed, dtSec);

  // Sub-steps para impedir tunnelling do disco em alta velocidade
  const speedNow = Math.hypot(next.puck.vx, next.puck.vy);
  const subSteps = Math.max(
    1,
    Math.min(8, Math.ceil((speedNow * dtSec) / (PUCK_RADIUS * 0.45))),
  );
  const subDt = dtSec / subSteps;

  for (let s = 0; s < subSteps; s += 1) {
    next.puck.x += next.puck.vx * subDt;
    next.puck.y += next.puck.vy * subDt;

    // Paredes laterais
    if (next.puck.x - next.puck.radius < 0) {
      next.puck.x = next.puck.radius;
      next.puck.vx = Math.abs(next.puck.vx) * WALL_RESTITUTION;
      events.wallHit = true;
    } else if (next.puck.x + next.puck.radius > RINK_W) {
      next.puck.x = RINK_W - next.puck.radius;
      next.puck.vx = -Math.abs(next.puck.vx) * WALL_RESTITUTION;
      events.wallHit = true;
    }

    // Cantos arredondados
    if (bounceRinkCorners(next.puck)) {
      events.wallHit = true;
    }

    // Topo e gol do P2 (ponto para P1)
    const inGoalX =
      next.puck.x > GOAL_LEFT + 6 && next.puck.x < GOAL_RIGHT - 6;

    if (next.puck.y - next.puck.radius < 0) {
      if (inGoalX) {
        if (next.puck.y + next.puck.radius * 0.35 < 0) {
          next.score.p1 += 1;
          next.lastScorer = 'p1';
          events.goalBy = 'p1';
          if (next.score.p1 >= next.targetGoals) {
            next.status = 'ended';
            next.winner = 'p1';
            events.matchEnded = 'p1';
          } else {
            next.status = 'goal';
            next.goalTimerSec = 0.9;
          }
          return { state: next, events };
        }
      } else {
        next.puck.y = next.puck.radius;
        next.puck.vy = Math.abs(next.puck.vy) * WALL_RESTITUTION;
        events.wallHit = true;
      }
    }

    // Base e gol do P1 (ponto para P2)
    if (next.puck.y + next.puck.radius > RINK_H) {
      if (inGoalX) {
        if (next.puck.y - next.puck.radius * 0.35 > RINK_H) {
          next.score.p2 += 1;
          next.lastScorer = 'p2';
          events.goalBy = 'p2';
          if (next.score.p2 >= next.targetGoals) {
            next.status = 'ended';
            next.winner = 'p2';
            events.matchEnded = 'p2';
          } else {
            next.status = 'goal';
            next.goalTimerSec = 0.9;
          }
          return { state: next, events };
        }
      } else {
        next.puck.y = RINK_H - next.puck.radius;
        next.puck.vy = -Math.abs(next.puck.vy) * WALL_RESTITUTION;
        events.wallHit = true;
      }
    }

    // Colisão com tacos
    const c1 = resolveMalletPuckCollision(next.p1, next.puck);
    if (c1.hit) {
      events.malletHit = true;
      events.hitStrength = Math.max(events.hitStrength, c1.strength);
      next.hitFlash = Math.min(1, next.hitFlash + c1.strength * 0.8);
    }
    const c2 = resolveMalletPuckCollision(next.p2, next.puck);
    if (c2.hit) {
      events.malletHit = true;
      events.hitStrength = Math.max(events.hitStrength, c2.strength);
      next.hitFlash = Math.min(1, next.hitFlash + c2.strength * 0.8);
    }
  }

  // Atrito suave independente de framerate
  const friction = Math.pow(PUCK_FRICTION_60FPS, dtSec * 60);
  next.puck.vx *= friction;
  next.puck.vy *= friction;
  clampPuckSpeed(next.puck);

  // Evita que o disco trave parado nos cantos
  const nearCorner =
    (next.puck.x < 48 || next.puck.x > RINK_W - 48) &&
    (next.puck.y < 52 || next.puck.y > RINK_H - 52);
  if (nearCorner && Math.hypot(next.puck.vx, next.puck.vy) < 42) {
    next.puck.stuckTimerSec += dtSec;
    if (next.puck.stuckTimerSec > 0.55) {
      const toCenterX = RINK_CENTER_X - next.puck.x;
      const toCenterY = RINK_CENTER_Y - next.puck.y;
      const len = Math.hypot(toCenterX, toCenterY) || 1;
      next.puck.vx += (toCenterX / len) * 140;
      next.puck.vy += (toCenterY / len) * 140;
      next.puck.stuckTimerSec = 0;
    }
  } else {
    next.puck.stuckTimerSec = 0;
  }

  return { state: next, events };
}
