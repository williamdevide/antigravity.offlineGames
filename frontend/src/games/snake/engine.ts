import type { Difficulty } from '../../types/game';

export type SnakeArenaMode = 'classic' | 'portal' | 'turbo';
export type SnakeDirection = 'up' | 'down' | 'left' | 'right';
export type SnakeStatus = 'ready' | 'playing' | 'victory' | 'gameover';

export interface GridPoint {
  x: number;
  y: number;
}

export interface GoldenApple {
  pos: GridPoint;
  ttlSec: number;
  maxTtlSec: number;
}

export interface SnakeConfig {
  cols: number;
  rows: number;
  baseStepsPerSec: number;
  maxStepsPerSec: number;
  targetApples: number;
  applePoints: number;
  goldenPoints: number;
}

export interface SnakeState {
  difficulty: Difficulty;
  arenaMode: SnakeArenaMode;
  level: number;
  cols: number;
  rows: number;
  body: GridPoint[];
  prevBody: GridPoint[];
  direction: SnakeDirection;
  dirQueue: SnakeDirection[];
  food: GridPoint;
  goldenApple: GoldenApple | null;
  score: number;
  applesEaten: number;
  targetApples: number;
  goldenEaten: number;
  comboCount: number;
  comboTimerSec: number;
  stepsPerSec: number;
  stepAccumulator: number;
  status: SnakeStatus;
  endlessMode: boolean;
  victoryReached: boolean;
  hitReason: 'wall' | 'self' | null;
}

export interface SnakeTickResult {
  state: SnakeState;
  ateApple: boolean;
  ateGolden: boolean;
  hitWall: boolean;
  hitSelf: boolean;
  reachedVictory: boolean;
}

const SNAKE_CONFIGS: Record<Difficulty, SnakeConfig> = {
  easy: {
    cols: 14,
    rows: 16,
    baseStepsPerSec: 5.5,
    maxStepsPerSec: 8.5,
    targetApples: 12,
    applePoints: 10,
    goldenPoints: 30,
  },
  normal: {
    cols: 16,
    rows: 18,
    baseStepsPerSec: 7.0,
    maxStepsPerSec: 10.5,
    targetApples: 18,
    applePoints: 10,
    goldenPoints: 35,
  },
  hard: {
    cols: 18,
    rows: 20,
    baseStepsPerSec: 8.5,
    maxStepsPerSec: 12.5,
    targetApples: 24,
    applePoints: 15,
    goldenPoints: 45,
  },
  extraHard: {
    cols: 20,
    rows: 22,
    baseStepsPerSec: 10.0,
    maxStepsPerSec: 14.5,
    targetApples: 30,
    applePoints: 20,
    goldenPoints: 60,
  },
};

const DIR_DELTAS: Record<SnakeDirection, GridPoint> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

const MAX_DIR_QUEUE = 2;
const GOLDEN_TTL_SEC = 7.5;

export function getSnakeConfig(difficulty: Difficulty, level = 1): SnakeConfig {
  const base = SNAKE_CONFIGS[difficulty];
  const extraLevel = Math.max(0, Math.min(8, Math.floor(level) - 1));
  return {
    ...base,
    targetApples: base.targetApples + extraLevel * 2,
    baseStepsPerSec: Math.min(base.maxStepsPerSec, base.baseStepsPerSec + extraLevel * 0.2),
  };
}

export function isOppositeDirection(a: SnakeDirection, b: SnakeDirection): boolean {
  return (
    (a === 'up' && b === 'down') ||
    (a === 'down' && b === 'up') ||
    (a === 'left' && b === 'right') ||
    (a === 'right' && b === 'left')
  );
}

export function samePoint(a: GridPoint, b: GridPoint): boolean {
  return a.x === b.x && a.y === b.y;
}

function getEffectiveStepsPerSec(
  cfg: SnakeConfig,
  arenaMode: SnakeArenaMode,
  applesEaten: number,
): number {
  const modeMult = arenaMode === 'turbo' ? 1.32 : 1.0;
  const ramp = Math.min(cfg.maxStepsPerSec - cfg.baseStepsPerSec, applesEaten * 0.14);
  return Math.min(cfg.maxStepsPerSec * modeMult, (cfg.baseStepsPerSec + ramp) * modeMult);
}

export function spawnFreeCell(
  cols: number,
  rows: number,
  occupied: readonly GridPoint[],
  rng: () => number = Math.random,
): GridPoint {
  const total = cols * rows;
  if (occupied.length >= total) {
    return { x: 0, y: 0 };
  }
  const used = new Set(occupied.map((p) => p.y * cols + p.x));
  const free: GridPoint[] = [];
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      if (!used.has(y * cols + x)) {
        free.push({ x, y });
      }
    }
  }
  const idx = Math.floor(Math.max(0, Math.min(0.999999, rng())) * free.length);
  return free[idx];
}

export function createSnakeState(
  difficulty: Difficulty,
  arenaMode: SnakeArenaMode = 'classic',
  level = 1,
  rng: () => number = Math.random,
): SnakeState {
  const cfg = getSnakeConfig(difficulty, level);
  const startX = Math.floor(cfg.cols / 2);
  const startY = Math.floor(cfg.rows / 2);
  const body: GridPoint[] = [
    { x: startX, y: startY },
    { x: startX - 1, y: startY },
    { x: startX - 2, y: startY },
  ];

  return {
    difficulty,
    arenaMode,
    level,
    cols: cfg.cols,
    rows: cfg.rows,
    body,
    prevBody: body.map((p) => ({ ...p })),
    direction: 'right',
    dirQueue: [],
    food: spawnFreeCell(cfg.cols, cfg.rows, body, rng),
    goldenApple: null,
    score: 0,
    applesEaten: 0,
    targetApples: cfg.targetApples,
    goldenEaten: 0,
    comboCount: 0,
    comboTimerSec: 0,
    stepsPerSec: getEffectiveStepsPerSec(cfg, arenaMode, 0),
    stepAccumulator: 0,
    status: 'ready',
    endlessMode: false,
    victoryReached: false,
    hitReason: null,
  };
}

/** Enfileira até 2 direções impedindo inversão instantânea e suicídio em curva dupla. */
export function enqueueSnakeDirection(
  state: SnakeState,
  nextDir: SnakeDirection,
): SnakeState {
  if (state.status === 'gameover' || state.status === 'victory') return state;

  const refDir =
    state.dirQueue.length > 0
      ? state.dirQueue[state.dirQueue.length - 1]
      : state.direction;

  if (nextDir === refDir || isOppositeDirection(refDir, nextDir)) {
    return state;
  }

  const nextQueue =
    state.dirQueue.length < MAX_DIR_QUEUE
      ? [...state.dirQueue, nextDir]
      : [state.dirQueue[0], nextDir];

  return {
    ...state,
    status: state.status === 'ready' ? 'playing' : state.status,
    dirQueue: nextQueue,
  };
}

export function continueSnakeEndless(state: SnakeState): SnakeState {
  if (state.status !== 'victory') return state;
  return {
    ...state,
    status: 'playing',
    endlessMode: true,
    stepAccumulator: 0,
  };
}

/** Executa exatamente 1 passo lógico da cobrinha. */
export function stepSnakeTick(
  state: SnakeState,
  rng: () => number = Math.random,
): SnakeTickResult {
  if (state.status !== 'playing') {
    return {
      state,
      ateApple: false,
      ateGolden: false,
      hitWall: false,
      hitSelf: false,
      reachedVictory: false,
    };
  }

  const cfg = getSnakeConfig(state.difficulty, state.level);
  const nextDir = state.dirQueue.length > 0 ? state.dirQueue[0] : state.direction;
  const remainingQueue = state.dirQueue.slice(1);
  const delta = DIR_DELTAS[nextDir];
  const head = state.body[0];

  let nextX = head.x + delta.x;
  let nextY = head.y + delta.y;

  if (state.arenaMode === 'portal') {
    nextX = (nextX + state.cols) % state.cols;
    nextY = (nextY + state.rows) % state.rows;
  } else if (nextX < 0 || nextX >= state.cols || nextY < 0 || nextY >= state.rows) {
    return {
      state: {
        ...state,
        direction: nextDir,
        dirQueue: remainingQueue,
        status: 'gameover',
        hitReason: 'wall',
      },
      ateApple: false,
      ateGolden: false,
      hitWall: true,
      hitSelf: false,
      reachedVictory: false,
    };
  }

  const nextHead: GridPoint = { x: nextX, y: nextY };
  const ateApple = samePoint(nextHead, state.food);
  const ateGolden =
    state.goldenApple !== null && samePoint(nextHead, state.goldenApple.pos);
  const grows = ateApple || ateGolden;

  // Sem crescimento, a ponta da cauda libera a célula neste mesmo passo
  const checkBody = grows ? state.body : state.body.slice(0, -1);
  if (checkBody.some((seg) => samePoint(seg, nextHead))) {
    return {
      state: {
        ...state,
        direction: nextDir,
        dirQueue: remainingQueue,
        status: 'gameover',
        hitReason: 'self',
      },
      ateApple: false,
      ateGolden: false,
      hitWall: false,
      hitSelf: true,
      reachedVictory: false,
    };
  }

  const prevBody = state.body.map((p) => ({ ...p }));
  const nextBody = grows
    ? [nextHead, ...state.body]
    : [nextHead, ...state.body.slice(0, -1)];

  const modeBonus = state.arenaMode === 'turbo' ? 1.25 : 1;
  let nextScore = state.score;
  let nextApples = state.applesEaten;
  let nextGoldenEaten = state.goldenEaten;
  let nextCombo = state.comboCount;
  let nextComboTimer = state.comboTimerSec;
  let nextFood = state.food;
  let nextGolden = state.goldenApple;

  if (ateApple) {
    nextApples += 1;
    nextCombo = state.comboTimerSec > 0 ? Math.min(8, state.comboCount + 1) : 1;
    nextComboTimer = 4.2;
    const pts = Math.round(cfg.applePoints * modeBonus) + (nextCombo > 1 ? (nextCombo - 1) * 5 : 0);
    nextScore += pts;
    const occupied = nextGolden ? [...nextBody, nextGolden.pos] : nextBody;
    nextFood = spawnFreeCell(state.cols, state.rows, occupied, rng);

    if (!nextGolden && (nextApples % 5 === 0 || rng() < 0.18)) {
      const goldenPos = spawnFreeCell(
        state.cols,
        state.rows,
        [...nextBody, nextFood],
        rng,
      );
      if (!samePoint(goldenPos, nextFood) && !nextBody.some((p) => samePoint(p, goldenPos))) {
        nextGolden = {
          pos: goldenPos,
          ttlSec: GOLDEN_TTL_SEC,
          maxTtlSec: GOLDEN_TTL_SEC,
        };
      }
    }
  }

  if (ateGolden) {
    nextGoldenEaten += 1;
    nextApples += 1;
    nextCombo = state.comboTimerSec > 0 ? Math.min(8, state.comboCount + 1) : 1;
    nextComboTimer = 4.8;
    nextScore += Math.round(cfg.goldenPoints * modeBonus) + (nextCombo - 1) * 8;
    nextGolden = null;
  }

  const reachedVictory =
    !state.victoryReached &&
    !state.endlessMode &&
    nextApples >= state.targetApples;

  const nextState: SnakeState = {
    ...state,
    body: nextBody,
    prevBody,
    direction: nextDir,
    dirQueue: remainingQueue,
    food: nextFood,
    goldenApple: nextGolden,
    score: nextScore,
    applesEaten: nextApples,
    goldenEaten: nextGoldenEaten,
    comboCount: nextCombo,
    comboTimerSec: nextComboTimer,
    stepsPerSec: getEffectiveStepsPerSec(cfg, state.arenaMode, nextApples),
    status: reachedVictory ? 'victory' : state.status,
    victoryReached: state.victoryReached || reachedVictory,
    hitReason: null,
  };

  return {
    state: nextState,
    ateApple,
    ateGolden,
    hitWall: false,
    hitSelf: false,
    reachedVictory,
  };
}

export interface SnakeAdvanceResult {
  state: SnakeState;
  events: {
    ateApple: boolean;
    ateGolden: boolean;
    hitWall: boolean;
    hitSelf: boolean;
    reachedVictory: boolean;
  };
}

/** Avança o temporizador contínuo da arena e dispara passos discretos com interpolação. */
export function advanceSnakeTime(
  state: SnakeState,
  dtSec: number,
  rng: () => number = Math.random,
): SnakeAdvanceResult {
  const events = {
    ateApple: false,
    ateGolden: false,
    hitWall: false,
    hitSelf: false,
    reachedVictory: false,
  };

  if (state.status !== 'playing' || dtSec <= 0) {
    return { state, events };
  }

  let current: SnakeState = {
    ...state,
    comboTimerSec: Math.max(0, state.comboTimerSec - dtSec),
    comboCount: state.comboTimerSec - dtSec > 0 ? state.comboCount : 0,
    goldenApple: state.goldenApple
      ? state.goldenApple.ttlSec - dtSec > 0
        ? { ...state.goldenApple, ttlSec: state.goldenApple.ttlSec - dtSec }
        : null
      : null,
    stepAccumulator: state.stepAccumulator + dtSec,
  };

  let guard = 0;
  while (current.status === 'playing' && guard < 4) {
    const stepDuration = 1 / current.stepsPerSec;
    if (current.stepAccumulator < stepDuration) break;

    current = {
      ...current,
      stepAccumulator: current.stepAccumulator - stepDuration,
    };
    const tick = stepSnakeTick(current, rng);
    current = tick.state;
    events.ateApple = events.ateApple || tick.ateApple;
    events.ateGolden = events.ateGolden || tick.ateGolden;
    events.hitWall = events.hitWall || tick.hitWall;
    events.hitSelf = events.hitSelf || tick.hitSelf;
    events.reachedVictory = events.reachedVictory || tick.reachedVictory;
    guard += 1;
  }

  return { state: current, events };
}
