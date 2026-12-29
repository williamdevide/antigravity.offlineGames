import type { Difficulty } from '../../types/game';

export const BRICK_WORLD_W = 360;
export const BRICK_WORLD_H = 520;
export const PADDLE_Y = 478;
export const PADDLE_H = 14;
export const BALL_RADIUS = 7;
export const POWERUP_RADIUS = 11;
export const POWERUP_FALL_SPEED = 118;
export const LASER_SPEED = 460;
export const LASER_COOLDOWN_SEC = 0.38;

export type PowerUpType = 'multiball' | 'wide' | 'laser';
export type BrickKind = 'normal' | 'strong' | 'bonus';
export type BrickGameStatus = 'ready' | 'playing' | 'victory' | 'gameover';

export interface Brick {
  id: number;
  x: number;
  y: number;
  w: number;
  h: number;
  hp: number;
  maxHp: number;
  kind: BrickKind;
  colorIndex: number;
}

export interface Ball {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  docked: boolean;
}

export interface PowerUpDrop {
  id: number;
  x: number;
  y: number;
  vy: number;
  type: PowerUpType;
}

export interface LaserBolt {
  id: number;
  x: number;
  y: number;
  vy: number;
}

export interface BrickParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

export interface BrickBreakerConfig {
  basePaddleWidth: number;
  ballSpeed: number;
  rows: number;
  cols: number;
  powerUpChance: number;
}

export interface BrickBreakerState {
  difficulty: Difficulty;
  level: number;
  status: BrickGameStatus;
  score: number;
  lives: number;
  combo: number;
  paddleX: number;
  paddleWidth: number;
  basePaddleWidth: number;
  ballSpeed: number;
  bricks: Brick[];
  balls: Ball[];
  powerUps: PowerUpDrop[];
  lasers: LaserBolt[];
  particles: BrickParticle[];
  wideTimerSec: number;
  laserTimerSec: number;
  laserCooldownSec: number;
  nextEntityId: number;
  shakeTrauma: number;
}

export interface BrickStepEvents {
  paddleHit: boolean;
  wallHit: boolean;
  brickHit: boolean;
  brickBroken: boolean;
  powerUpCollected: PowerUpType | null;
  laserFired: boolean;
  lifeLost: boolean;
  won: boolean;
  gameOver: boolean;
}

const BRICK_CONFIGS: Record<Difficulty, BrickBreakerConfig> = {
  easy: {
    basePaddleWidth: 96,
    ballSpeed: 295,
    rows: 4,
    cols: 6,
    powerUpChance: 0.28,
  },
  normal: {
    basePaddleWidth: 84,
    ballSpeed: 335,
    rows: 5,
    cols: 7,
    powerUpChance: 0.22,
  },
  hard: {
    basePaddleWidth: 74,
    ballSpeed: 375,
    rows: 6,
    cols: 7,
    powerUpChance: 0.19,
  },
  extraHard: {
    basePaddleWidth: 66,
    ballSpeed: 415,
    rows: 6,
    cols: 8,
    powerUpChance: 0.16,
  },
};

export const BRICK_PALETTE = [
  '#F97316',
  '#EF4444',
  '#3B82F6',
  '#10B981',
  '#A855F7',
  '#06B6D4',
] as const;

export function getBrickBreakerConfig(difficulty: Difficulty, level = 1): BrickBreakerConfig {
  const base = BRICK_CONFIGS[difficulty];
  const boost = Math.min(8, Math.max(0, Math.floor(level) - 1));
  return {
    ...base,
    ballSpeed: base.ballSpeed + boost * 10,
    rows: Math.min(7, base.rows + (boost >= 3 ? 1 : 0)),
  };
}

function hashSeed(a: number, b: number, c: number): number {
  let n = (a * 73856093) ^ (b * 19349663) ^ (c * 83492791);
  n = Math.imul(n ^ (n >>> 15), 2246822507);
  n = Math.imul(n ^ (n >>> 13), 3266489909);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

export function generateBricks(difficulty: Difficulty, level: number): Brick[] {
  const cfg = getBrickBreakerConfig(difficulty, level);
  const diffNum =
    difficulty === 'easy' ? 1 : difficulty === 'normal' ? 2 : difficulty === 'hard' ? 3 : 4;
  const sidePad = 16;
  const gap = 5;
  const topOffset = 68;
  const brickH = 20;
  const totalW = BRICK_WORLD_W - sidePad * 2;
  const brickW = (totalW - gap * (cfg.cols - 1)) / cfg.cols;

  const bricks: Brick[] = [];
  let id = 1;
  const pattern = (level + diffNum) % 4;

  for (let r = 0; r < cfg.rows; r += 1) {
    for (let c = 0; c < cfg.cols; c += 1) {
      // Padrões determinísticos de abertura para dar identidade a cada fase
      const distCenter = Math.abs(c - (cfg.cols - 1) / 2);
      if (pattern === 1 && r === cfg.rows - 1 && distCenter < 0.9) continue;
      if (pattern === 2 && (r + c) % 7 === 0 && r > 0) continue;
      if (pattern === 3 && r === 0 && (c === 0 || c === cfg.cols - 1)) continue;

      const roll = hashSeed(diffNum, level, r * 31 + c);
      let kind: BrickKind = 'normal';
      let hp = 1;

      if (roll > 0.88) {
        kind = 'bonus';
        hp = 1;
      } else if (
        r === 0 ||
        (diffNum >= 2 && r === 1 && c % 2 === 0) ||
        (diffNum >= 3 && roll < 0.28)
      ) {
        kind = 'strong';
        hp = diffNum >= 4 && r === 0 ? 3 : 2;
      }

      bricks.push({
        id: id++,
        x: sidePad + c * (brickW + gap),
        y: topOffset + r * (brickH + gap),
        w: brickW,
        h: brickH,
        hp,
        maxHp: hp,
        kind,
        colorIndex: r % BRICK_PALETTE.length,
      });
    }
  }

  return bricks;
}

function createDockedBall(id: number, paddleX: number): Ball {
  return {
    id,
    x: paddleX,
    y: PADDLE_Y - PADDLE_H / 2 - BALL_RADIUS - 1,
    vx: 0,
    vy: 0,
    radius: BALL_RADIUS,
    docked: true,
  };
}

export function createBrickBreakerState(
  difficulty: Difficulty,
  level = 1,
): BrickBreakerState {
  const cfg = getBrickBreakerConfig(difficulty, level);
  const paddleX = BRICK_WORLD_W / 2;
  const bricks = generateBricks(difficulty, level);

  return {
    difficulty,
    level,
    status: 'ready',
    score: 0,
    lives: 3,
    combo: 0,
    paddleX,
    paddleWidth: cfg.basePaddleWidth,
    basePaddleWidth: cfg.basePaddleWidth,
    ballSpeed: cfg.ballSpeed,
    bricks,
    balls: [createDockedBall(1, paddleX)],
    powerUps: [],
    lasers: [],
    particles: [],
    wideTimerSec: 0,
    laserTimerSec: 0,
    laserCooldownSec: 0,
    nextEntityId: 100,
    shakeTrauma: 0,
  };
}

export function clampPaddleX(x: number, paddleWidth: number): number {
  const half = paddleWidth / 2;
  return Math.max(half + 4, Math.min(BRICK_WORLD_W - half - 4, x));
}

export function moveBrickPaddle(state: BrickBreakerState, targetX: number): BrickBreakerState {
  const nextX = clampPaddleX(targetX, state.paddleWidth);
  const balls = state.balls.map((b) =>
    b.docked
      ? { ...b, x: nextX, y: PADDLE_Y - PADDLE_H / 2 - b.radius - 1 }
      : b,
  );
  return { ...state, paddleX: nextX, balls };
}

export function launchBrickBall(
  state: BrickBreakerState,
  rng: () => number = Math.random,
): BrickBreakerState {
  if (state.status === 'victory' || state.status === 'gameover') return state;
  const hasDocked = state.balls.some((b) => b.docked);
  if (!hasDocked) return state;

  const balls = state.balls.map((b) => {
    if (!b.docked) return b;
    // Ângulo inicial sutilmente variado, sempre subindo com boa inclinação
    const angle = (rng() * 0.6 - 0.3) * 1.1;
    return {
      ...b,
      docked: false,
      vx: Math.sin(angle) * state.ballSpeed,
      vy: -Math.cos(angle) * state.ballSpeed,
    };
  });

  return {
    ...state,
    status: 'playing',
    balls,
  };
}

/** Calcula velocidade de rebote na raquete com ângulo mínimo vertical (sem loop horizontal). */
export function computePaddleBounce(
  ballX: number,
  paddleX: number,
  paddleWidth: number,
  speed: number,
): { vx: number; vy: number } {
  const normalized = Math.max(
    -1,
    Math.min(1, (ballX - paddleX) / Math.max(1, paddleWidth / 2)),
  );
  const maxAngle = (64 * Math.PI) / 180;
  const angle = normalized * maxAngle;
  let vx = Math.sin(angle) * speed;
  let vy = -Math.cos(angle) * speed;

  // Garante componente vertical mínima para evitar loops horizontais infinitos
  const minVy = speed * 0.34;
  if (Math.abs(vy) < minVy) {
    vy = -minVy;
    const rem = Math.sqrt(Math.max(0, speed * speed - vy * vy));
    vx = vx >= 0 ? rem : -rem;
  }

  return { vx, vy };
}

/** Aplica efeito imediato de um power-up coletado. */
export function applyBrickPowerUp(
  state: BrickBreakerState,
  type: PowerUpType,
  rng: () => number = Math.random,
): BrickBreakerState {
  let nextId = state.nextEntityId;
  if (type === 'wide') {
    const newWidth = Math.min(148, Math.round(state.basePaddleWidth * 1.45));
    return {
      ...state,
      paddleWidth: newWidth,
      paddleX: clampPaddleX(state.paddleX, newWidth),
      wideTimerSec: 10.0,
    };
  }

  if (type === 'laser') {
    return {
      ...state,
      laserTimerSec: 9.0,
      laserCooldownSec: Math.min(state.laserCooldownSec, 0.12),
    };
  }

  // multiball: duplica até no máximo 6 bolas ativas
  const spawned: Ball[] = [];
  const active = state.balls.filter((b) => !b.docked);
  const source = active.length > 0 ? active : state.balls;
  const maxNew = Math.max(0, 6 - state.balls.length);

  for (const base of source) {
    if (spawned.length >= maxNew) break;
    const speed = Math.hypot(base.vx, base.vy) || state.ballSpeed;
    const baseAngle = Math.atan2(base.vy || -speed, base.vx || 0);
    for (const offset of [-0.36, 0.36]) {
      if (spawned.length >= maxNew) break;
      const a = baseAngle + offset + (rng() - 0.5) * 0.08;
      let vx = Math.cos(a) * speed;
      let vy = Math.sin(a) * speed;
      if (Math.abs(vy) < speed * 0.3) {
        vy = -speed * 0.45;
        vx = (vx >= 0 ? 1 : -1) * Math.sqrt(Math.max(0, speed * speed - vy * vy));
      }
      spawned.push({
        id: nextId++,
        x: base.x,
        y: base.y,
        vx,
        vy,
        radius: BALL_RADIUS,
        docked: false,
      });
    }
  }

  return {
    ...state,
    balls: [...state.balls, ...spawned],
    nextEntityId: nextId,
  };
}

function choosePowerUp(rng: () => number): PowerUpType {
  const r = rng();
  if (r < 0.38) return 'multiball';
  if (r < 0.72) return 'wide';
  return 'laser';
}

function makeBrickBurst(brick: Brick, rng: () => number): BrickParticle[] {
  const color = brick.kind === 'bonus' ? '#FACC15' : BRICK_PALETTE[brick.colorIndex];
  const out: BrickParticle[] = [];
  for (let i = 0; i < 6; i += 1) {
    const angle = (Math.PI * 2 * i) / 6 + rng() * 0.6;
    const spd = 60 + rng() * 90;
    out.push({
      x: brick.x + brick.w / 2,
      y: brick.y + brick.h / 2,
      vx: Math.cos(angle) * spd,
      vy: Math.sin(angle) * spd,
      life: 0.38 + rng() * 0.16,
      maxLife: 0.52,
      color,
      size: 3 + rng() * 2.5,
    });
  }
  return out;
}

export function stepBrickBreaker(
  state: BrickBreakerState,
  dtSec: number,
  inputDir: number = 0,
  rng: () => number = Math.random,
): { state: BrickBreakerState; events: BrickStepEvents } {
  const events: BrickStepEvents = {
    paddleHit: false,
    wallHit: false,
    brickHit: false,
    brickBroken: false,
    powerUpCollected: null,
    laserFired: false,
    lifeLost: false,
    won: false,
    gameOver: false,
  };

  if (dtSec <= 0 || state.status === 'victory' || state.status === 'gameover') {
    return { state, events };
  }

  let current = state;
  if (inputDir !== 0) {
    current = moveBrickPaddle(current, current.paddleX + inputDir * 360 * dtSec);
  }

  // Atualiza partículas e decaimento de tremor
  const particles = current.particles
    .map((p) => ({
      ...p,
      x: p.x + p.vx * dtSec,
      y: p.y + p.vy * dtSec,
      vy: p.vy + 220 * dtSec,
      life: p.life - dtSec,
    }))
    .filter((p) => p.life > 0);

  let wideTimer = Math.max(0, current.wideTimerSec - dtSec);
  let paddleWidth = wideTimer > 0 ? current.paddleWidth : current.basePaddleWidth;
  let paddleX = clampPaddleX(current.paddleX, paddleWidth);
  let laserTimer = Math.max(0, current.laserTimerSec - dtSec);
  let laserCooldown = Math.max(0, current.laserCooldownSec - dtSec);
  let shakeTrauma = Math.max(0, current.shakeTrauma - dtSec * 2.5);
  let nextId = current.nextEntityId;

  const cfg = getBrickBreakerConfig(current.difficulty, current.level);
  const bricks = current.bricks.map((b) => ({ ...b }));
  const powerUps = current.powerUps.map((p) => ({ ...p }));
  let lasers = current.lasers.map((l) => ({ ...l }));
  let score = current.score;
  let combo = current.combo;
  let lives = current.lives;

  const damageBrickAt = (idx: number): void => {
    const brick = bricks[idx];
    brick.hp -= 1;
    events.brickHit = true;
    shakeTrauma = Math.min(1, shakeTrauma + 0.14);

    if (brick.hp <= 0) {
      events.brickBroken = true;
      combo += 1;
      const basePts = brick.kind === 'bonus' ? 50 : brick.kind === 'strong' ? 25 : 15;
      score += basePts + Math.min(5, combo - 1) * 5;
      particles.push(...makeBrickBurst(brick, rng));

      const shouldDrop =
        brick.kind === 'bonus' || rng() < cfg.powerUpChance;
      if (shouldDrop) {
        powerUps.push({
          id: nextId++,
          x: brick.x + brick.w / 2,
          y: brick.y + brick.h / 2,
          vy: POWERUP_FALL_SPEED,
          type: choosePowerUp(rng),
        });
      }
      bricks.splice(idx, 1);
    } else {
      score += 5;
    }
  };

  // Disparo automático de laser durante power-up
  if (current.status === 'playing' && laserTimer > 0 && laserCooldown <= 0) {
    const offset = paddleWidth * 0.36;
    lasers.push(
      { id: nextId++, x: paddleX - offset, y: PADDLE_Y - PADDLE_H / 2 - 4, vy: -LASER_SPEED },
      { id: nextId++, x: paddleX + offset, y: PADDLE_Y - PADDLE_H / 2 - 4, vy: -LASER_SPEED },
    );
    laserCooldown = LASER_COOLDOWN_SEC;
    events.laserFired = true;
  }

  // Move lasers e checa impacto com tijolos
  const survivingLasers: LaserBolt[] = [];
  for (const bolt of lasers) {
    const ny = bolt.y + bolt.vy * dtSec;
    if (ny < 0) continue;
    let hit = false;
    for (let i = 0; i < bricks.length; i += 1) {
      const b = bricks[i];
      if (bolt.x >= b.x && bolt.x <= b.x + b.w && ny >= b.y && ny <= b.y + b.h) {
        damageBrickAt(i);
        hit = true;
        break;
      }
    }
    if (!hit) survivingLasers.push({ ...bolt, y: ny });
  }
  lasers = survivingLasers;

  // Move bolas com sub-steps para evitar tunnelling
  const nextBalls: Ball[] = [];
  const paddleTop = PADDLE_Y - PADDLE_H / 2;
  const paddleBottom = PADDLE_Y + PADDLE_H / 2;
  const paddleLeft = paddleX - paddleWidth / 2;
  const paddleRight = paddleX + paddleWidth / 2;

  for (const rawBall of current.balls) {
    if (rawBall.docked) {
      nextBalls.push({
        ...rawBall,
        x: paddleX,
        y: paddleTop - rawBall.radius - 1,
      });
      continue;
    }

    const ball = { ...rawBall };
    const dist = Math.hypot(ball.vx * dtSec, ball.vy * dtSec);
    const subSteps = Math.max(1, Math.min(6, Math.ceil(dist / (ball.radius * 0.65))));
    const subDt = dtSec / subSteps;
    let lost = false;

    for (let s = 0; s < subSteps; s += 1) {
      ball.x += ball.vx * subDt;
      ball.y += ball.vy * subDt;

      // Paredes laterais e topo
      if (ball.x - ball.radius < 0) {
        ball.x = ball.radius;
        ball.vx = Math.abs(ball.vx);
        events.wallHit = true;
      } else if (ball.x + ball.radius > BRICK_WORLD_W) {
        ball.x = BRICK_WORLD_W - ball.radius;
        ball.vx = -Math.abs(ball.vx);
        events.wallHit = true;
      }
      if (ball.y - ball.radius < 0) {
        ball.y = ball.radius;
        ball.vy = Math.abs(ball.vy);
        events.wallHit = true;
      }

      // Raquete
      if (
        ball.vy > 0 &&
        ball.y + ball.radius >= paddleTop &&
        ball.y - ball.radius <= paddleBottom &&
        ball.x + ball.radius >= paddleLeft &&
        ball.x - ball.radius <= paddleRight
      ) {
        const speed = Math.max(current.ballSpeed, Math.hypot(ball.vx, ball.vy));
        const bounced = computePaddleBounce(ball.x, paddleX, paddleWidth, speed);
        ball.y = paddleTop - ball.radius - 0.5;
        ball.vx = bounced.vx;
        ball.vy = bounced.vy;
        combo = 0;
        events.paddleHit = true;
      }

      // Tijolos
      for (let i = 0; i < bricks.length; i += 1) {
        const b = bricks[i];
        const closestX = Math.max(b.x, Math.min(ball.x, b.x + b.w));
        const closestY = Math.max(b.y, Math.min(ball.y, b.y + b.h));
        const dx = ball.x - closestX;
        const dy = ball.y - closestY;
        if (dx * dx + dy * dy <= ball.radius * ball.radius) {
          // Resolve eixo de menor penetração
          const overlapLeft = ball.x + ball.radius - b.x;
          const overlapRight = b.x + b.w - (ball.x - ball.radius);
          const overlapTop = ball.y + ball.radius - b.y;
          const overlapBottom = b.y + b.h - (ball.y - ball.radius);
          const minOverlapX = Math.min(overlapLeft, overlapRight);
          const minOverlapY = Math.min(overlapTop, overlapBottom);

          if (minOverlapX < minOverlapY) {
            ball.vx = -ball.vx;
            ball.x += overlapLeft < overlapRight ? -minOverlapX : minOverlapX;
          } else {
            ball.vy = -ball.vy;
            ball.y += overlapTop < overlapBottom ? -minOverlapY : minOverlapY;
          }

          // Garante inclinação mínima vertical mesmo após vários rebotes em tijolos
          const spd = Math.hypot(ball.vx, ball.vy) || current.ballSpeed;
          if (Math.abs(ball.vy) < spd * 0.22) {
            ball.vy = (ball.vy >= 0 ? 1 : -1) * spd * 0.28;
            ball.vx = (ball.vx >= 0 ? 1 : -1) * Math.sqrt(Math.max(0, spd * spd - ball.vy * ball.vy));
          }

          damageBrickAt(i);
          break;
        }
      }

      if (ball.y - ball.radius > BRICK_WORLD_H + 14) {
        lost = true;
        break;
      }
    }

    if (!lost) {
      nextBalls.push(ball);
    }
  }

  // Atualiza power-ups em queda
  let nextState: BrickBreakerState = {
    ...current,
    score,
    lives,
    combo,
    paddleX,
    paddleWidth,
    bricks,
    balls: nextBalls,
    powerUps: [],
    lasers,
    particles,
    wideTimerSec: wideTimer,
    laserTimerSec: laserTimer,
    laserCooldownSec: laserCooldown,
    nextEntityId: nextId,
    shakeTrauma,
  };

  const survivingDrops: PowerUpDrop[] = [];
  for (const drop of powerUps) {
    const ny = drop.y + drop.vy * dtSec;
    const hitPaddle =
      ny + POWERUP_RADIUS >= paddleTop &&
      ny - POWERUP_RADIUS <= paddleBottom + 4 &&
      drop.x + POWERUP_RADIUS >= paddleX - nextState.paddleWidth / 2 &&
      drop.x - POWERUP_RADIUS <= paddleX + nextState.paddleWidth / 2;

    if (hitPaddle) {
      nextState = applyBrickPowerUp(nextState, drop.type, rng);
      nextState.score += 30;
      events.powerUpCollected = drop.type;
    } else if (ny < BRICK_WORLD_H + 24) {
      survivingDrops.push({ ...drop, y: ny });
    }
  }
  nextState.powerUps = survivingDrops;

  // Vitória quando todos os tijolos forem destruídos
  if (nextState.bricks.length === 0) {
    nextState.status = 'victory';
    nextState.score += nextState.lives * 100;
    events.won = true;
    return { state: nextState, events };
  }

  // Perda de bola / vida
  if (nextState.status === 'playing' && nextState.balls.length === 0) {
    lives -= 1;
    events.lifeLost = true;
    nextState.lives = Math.max(0, lives);
    nextState.combo = 0;
    nextState.wideTimerSec = 0;
    nextState.laserTimerSec = 0;
    nextState.paddleWidth = nextState.basePaddleWidth;
    nextState.paddleX = clampPaddleX(nextState.paddleX, nextState.basePaddleWidth);

    if (lives <= 0) {
      nextState.status = 'gameover';
      events.gameOver = true;
    } else {
      nextState.status = 'ready';
      nextState.balls = [createDockedBall(nextState.nextEntityId++, nextState.paddleX)];
      nextState.powerUps = [];
      nextState.lasers = [];
    }
  }

  return { state: nextState, events };
}
