import type { Difficulty } from '../../types/game';
import {
  getMaxStaminaCharges,
  NATIONAL_TEAMS,
  type SoccerAttributes,
  type SoccerPlayerSpec,
  type SoccerTeam,
  type TeamId,
} from './teams';

export const WORLD_W = 360;
export const WORLD_H = 560;
export const FIELD_LEFT = 22;
export const FIELD_RIGHT = 338;
// Gol fundo o suficiente (38px) para a bola (diâmetro 22px) ultrapassar 100% da linha e caber lá dentro
export const FIELD_TOP = 54;
export const FIELD_BOTTOM = 506;
export const GOAL_W = 116;
export const GOAL_LEFT = (WORLD_W - GOAL_W) / 2; // 122
export const GOAL_RIGHT = GOAL_LEFT + GOAL_W; // 238
export const GOAL_DEPTH = 38;
export const POST_RADIUS = 5;

export const BUTTON_RADIUS = 19;
export const BUTTON_MASS = 2.8;
export const BALL_RADIUS = 11;
export const BALL_MASS = 1.0;

export const MAX_SHOT_SPEED = 760;
export const FIXED_DT = 1 / 120;
export const STOP_SPEED = 5.5;
export const RESTITUTION = 0.86;

export type TeamSide = 'bottom' | 'top';

export interface DiscEntity {
  id: string;
  kind: 'button' | 'ball';
  side?: TeamSide;
  role?: 'gk' | 'def' | 'mid' | 'atk';
  teamId?: TeamId;
  playerName?: string;
  playerNumber?: number;
  stats?: SoccerAttributes;
  stamina?: number;
  maxStamina?: number;
  spin?: number;
  rollAngle?: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  mass: number;
}

export interface PhysicsEvents {
  ballHitIntensity: number;
  wallBounceIntensity: number;
  touchedBallCleanly: boolean;
  fouledOpponentFirst: boolean;
  scoredBy: TeamSide | null; // 'bottom' = time da base marcou no gol superior; 'top' = time superior marcou no gol inferior
}

export interface SoccerWorldState {
  buttons: DiscEntity[];
  ball: DiscEntity;
  activeTurn: TeamSide;
  firstContact: 'none' | 'ball' | 'opponent';
}

export interface AimPreviewResult {
  buttonPath: { x: number; y: number }[];
  ballPath: { x: number; y: number }[];
  hitBallPoint: { x: number; y: number } | null;
}

/**
 * Fácil e Normal jogam com 3 jogadores; Difícil com 4; Extra-Difícil com 5.
 */
export function getPlayersPerTeam(difficulty: Difficulty): number {
  if (difficulty === 'hard') return 4;
  if (difficulty === 'extraHard') return 5;
  return 3;
}

export function getButtonRadiusForCount(playersPerTeam: number): number {
  if (playersPerTeam >= 5) return 16;
  if (playersPerTeam === 4) return 17.5;
  return 19;
}

export function selectRosterForCount(team: SoccerTeam, count: number): SoccerPlayerSpec[] {
  if (count <= 3) {
    return [team.players[0], team.players[2], team.players[4]];
  }
  if (count === 4) {
    return [team.players[0], team.players[1], team.players[2], team.players[4]];
  }
  return team.players.slice(0, 5);
}

/**
 * Aplica debuff de -25% nos atributos quando a energia do jogador chega a zero.
 */
export function getEffectiveStats(disc: DiscEntity): SoccerAttributes {
  const base = disc.stats ?? { speed: 80, power: 80, dexterity: 80, stamina: 80 };
  const tired = typeof disc.stamina === 'number' && disc.stamina <= 0;
  if (!tired) return base;
  return {
    speed: Math.round(base.speed * 0.75),
    power: Math.round(base.power * 0.75),
    dexterity: Math.round(base.dexterity * 0.75),
    stamina: base.stamina,
  };
}

export interface SoccerFormationOption {
  id: string;
  name: string;
  code: string;
  coords: { x: number; y: number }[];
}

const FORMATIONS_BY_COUNT: Record<number, SoccerFormationOption[]> = {
  3: [
    {
      id: 'classic',
      name: 'Clássica',
      code: '1-2',
      coords: [
        { x: 180, y: 480 },
        { x: 110, y: 374 },
        { x: 250, y: 374 },
      ],
    },
    {
      id: 'attack',
      name: 'Ataque',
      code: '1-0-2',
      coords: [
        { x: 180, y: 478 },
        { x: 102, y: 334 },
        { x: 258, y: 334 },
      ],
    },
    {
      id: 'wall',
      name: 'Muralha',
      code: '1-2R',
      coords: [
        { x: 180, y: 482 },
        { x: 118, y: 422 },
        { x: 242, y: 422 },
      ],
    },
    {
      id: 'diamond',
      name: 'Losango',
      code: '1-1-1',
      coords: [
        { x: 180, y: 480 },
        { x: 118, y: 398 },
        { x: 242, y: 344 },
      ],
    },
  ],
  4: [
    {
      id: 'f4-pyramid',
      name: 'Pirâmide',
      code: '1-1-2',
      coords: [
        { x: 180, y: 480 },
        { x: 180, y: 414 },
        { x: 108, y: 346 },
        { x: 252, y: 346 },
      ],
    },
    {
      id: 'f4-wall',
      name: 'Defesa',
      code: '1-2-1',
      coords: [
        { x: 180, y: 482 },
        { x: 114, y: 420 },
        { x: 246, y: 420 },
        { x: 180, y: 338 },
      ],
    },
    {
      id: 'f4-blitz',
      name: 'Pressão',
      code: '1-0-3',
      coords: [
        { x: 180, y: 478 },
        { x: 92, y: 342 },
        { x: 180, y: 330 },
        { x: 268, y: 342 },
      ],
    },
    {
      id: 'f4-diamond',
      name: 'Losango',
      code: '1-1-1-1',
      coords: [
        { x: 180, y: 480 },
        { x: 112, y: 406 },
        { x: 248, y: 378 },
        { x: 170, y: 326 },
      ],
    },
  ],
  5: [
    {
      id: 'f5-square',
      name: 'Quadrado',
      code: '1-2-2',
      coords: [
        { x: 180, y: 482 },
        { x: 108, y: 424 },
        { x: 252, y: 424 },
        { x: 112, y: 344 },
        { x: 248, y: 344 },
      ],
    },
    {
      id: 'f5-diamond',
      name: 'Losango',
      code: '1-1-2-1',
      coords: [
        { x: 180, y: 482 },
        { x: 180, y: 430 },
        { x: 98, y: 378 },
        { x: 262, y: 378 },
        { x: 180, y: 324 },
      ],
    },
    {
      id: 'f5-wall',
      name: 'Muralha',
      code: '1-3-1',
      coords: [
        { x: 180, y: 482 },
        { x: 92, y: 424 },
        { x: 180, y: 416 },
        { x: 268, y: 424 },
        { x: 180, y: 338 },
      ],
    },
    {
      id: 'f5-attack',
      name: 'Ofensiva',
      code: '1-1-3',
      coords: [
        { x: 180, y: 480 },
        { x: 180, y: 418 },
        { x: 90, y: 338 },
        { x: 180, y: 330 },
        { x: 270, y: 338 },
      ],
    },
  ],
};

export function getFormationsForPlayerCount(count: number): SoccerFormationOption[] {
  if (count >= 5) return FORMATIONS_BY_COUNT[5];
  if (count === 4) return FORMATIONS_BY_COUNT[4];
  return FORMATIONS_BY_COUNT[3];
}

function resolveFormationCoords(
  count: number,
  preferredId: string | undefined,
  teamStyle: SoccerTeam['formation'],
): { x: number; y: number }[] {
  const list = getFormationsForPlayerCount(count);
  if (preferredId) {
    const exact = list.find((f) => f.id === preferredId);
    if (exact) return exact.coords;
  }
  const byStyle = list.find((f) => f.id === teamStyle);
  return (byStyle ?? list[0]).coords;
}

export function createInitialSoccerWorld(
  bottomTeam: SoccerTeam = NATIONAL_TEAMS[0],
  topTeam: SoccerTeam = NATIONAL_TEAMS[1],
  difficulty: Difficulty = 'normal',
  firstTurn: TeamSide = 'bottom',
  bottomFormationId?: string,
  topFormationId?: string,
): SoccerWorldState {
  const count = getPlayersPerTeam(difficulty);
  const radius = getButtonRadiusForCount(count);

  const bottomCoords = resolveFormationCoords(count, bottomFormationId, bottomTeam.formation);
  const topCoords = resolveFormationCoords(count, topFormationId, topTeam.formation);
  const bottomRoster = selectRosterForCount(bottomTeam, count);
  const topRoster = selectRosterForCount(topTeam, count);
  const mirrorY = (y: number) => WORLD_H - y;

  const buttons: DiscEntity[] = [];

  bottomRoster.forEach((p, idx) => {
    const pos = bottomCoords[idx];
    const maxStamina = getMaxStaminaCharges(p.stats.stamina);
    buttons.push({
      id: idx === 0 ? 'b-gk' : `b-${idx}`,
      kind: 'button',
      side: 'bottom',
      role: p.role,
      teamId: bottomTeam.id,
      playerName: p.name,
      playerNumber: p.number,
      stats: p.stats,
      stamina: maxStamina,
      maxStamina,
      x: pos.x,
      y: pos.y,
      vx: 0,
      vy: 0,
      radius,
      mass: BUTTON_MASS,
    });
  });

  topRoster.forEach((p, idx) => {
    const pos = topCoords[idx];
    const maxStamina = getMaxStaminaCharges(p.stats.stamina);
    buttons.push({
      id: idx === 0 ? 't-gk' : `t-${idx}`,
      kind: 'button',
      side: 'top',
      role: p.role,
      teamId: topTeam.id,
      playerName: p.name,
      playerNumber: p.number,
      stats: p.stats,
      stamina: maxStamina,
      maxStamina,
      x: pos.x,
      y: mirrorY(pos.y),
      vx: 0,
      vy: 0,
      radius,
      mass: BUTTON_MASS,
    });
  });

  const ball: DiscEntity = {
    id: 'ball',
    kind: 'ball',
    spin: 0,
    rollAngle: 0,
    x: WORLD_W / 2,
    y: WORLD_H / 2,
    vx: 0,
    vy: 0,
    radius: BALL_RADIUS,
    mass: BALL_MASS,
  };

  return {
    buttons,
    ball,
    activeTurn: firstTurn,
    firstContact: 'none',
  };
}

export function isWorldAtRest(state: SoccerWorldState): boolean {
  if (Math.hypot(state.ball.vx, state.ball.vy) > STOP_SPEED) return false;
  return state.buttons.every((b) => Math.hypot(b.vx, b.vy) <= STOP_SPEED);
}

export function restoreFullTeamStamina(state: SoccerWorldState): void {
  for (const b of state.buttons) {
    if (typeof b.maxStamina === 'number') {
      b.stamina = b.maxStamina;
    }
  }
}

function effectiveMass(disc: DiscEntity): number {
  if (disc.kind === 'ball') return disc.mass;
  const eff = getEffectiveStats(disc);
  return disc.mass * (0.82 + (eff.power / 100) * 0.42);
}

function resolveDiscCollision(
  a: DiscEntity,
  b: DiscEntity,
  state: SoccerWorldState,
  events: PhysicsEvents,
  curveEnabled = true,
): void {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const minDist = a.radius + b.radius;
  const distSq = dx * dx + dy * dy;

  if (distSq >= minDist * minDist || distSq === 0) return;

  const dist = Math.sqrt(distSq);
  const nx = dx / dist;
  const ny = dy / dist;
  const overlap = minDist - dist;

  const massA = effectiveMass(a);
  const massB = effectiveMass(b);
  const invMassA = 1 / massA;
  const invMassB = 1 / massB;
  const totalInvMass = invMassA + invMassB;

  a.x -= nx * overlap * (invMassA / totalInvMass);
  a.y -= ny * overlap * (invMassA / totalInvMass);
  b.x += nx * overlap * (invMassB / totalInvMass);
  b.y += ny * overlap * (invMassB / totalInvMass);

  const rvx = b.vx - a.vx;
  const rvy = b.vy - a.vy;
  const velAlongNormal = rvx * nx + rvy * ny;
  if (velAlongNormal > 0) return;

  // Força do botão aumenta o impulso ao acertar a bola
  let powerBoost = 1;
  if (a.kind === 'ball' || b.kind === 'ball') {
    const kicker = a.kind === 'button' ? a : b;
    const eff = getEffectiveStats(kicker);
    powerBoost = 0.9 + (eff.power / 100) * 0.28;
  }

  const impulse = (-(1 + RESTITUTION) * velAlongNormal * powerBoost) / totalInvMass;
  a.vx -= impulse * invMassA * nx;
  a.vy -= impulse * invMassA * ny;
  b.vx += impulse * invMassB * nx;
  b.vy += impulse * invMassB * ny;

  const impactSpeed = Math.abs(velAlongNormal);
  if (a.kind === 'ball' || b.kind === 'ball') {
    const ball = a.kind === 'ball' ? a : b;
    const kicker = a.kind === 'button' ? a : b;
    const eff = getEffectiveStats(kicker);

    // Efeito automático (spin) proporcional à Destreza quando Bola Curva está ativada
    if (curveEnabled) {
      const tx = -ny;
      const ty = nx;
      const relTan = (kicker.vx - ball.vx) * tx + (kicker.vy - ball.vy) * ty;
      const addedSpin = (eff.dexterity / 100) * relTan * 0.014;
      ball.spin = Math.max(-6, Math.min(6, (ball.spin ?? 0) + addedSpin));
    } else {
      ball.spin = 0;
    }

    events.ballHitIntensity = Math.max(events.ballHitIntensity, Math.min(1, impactSpeed / 450));
    if (state.firstContact === 'none') {
      state.firstContact = 'ball';
      events.touchedBallCleanly = true;
    }
  } else if (a.side !== b.side && state.firstContact === 'none') {
    state.firstContact = 'opponent';
    events.fouledOpponentFirst = true;
  }
}

function collideWithPost(disc: DiscEntity, px: number, py: number, events: PhysicsEvents): void {
  const dx = disc.x - px;
  const dy = disc.y - py;
  const minDist = disc.radius + POST_RADIUS;
  const distSq = dx * dx + dy * dy;
  if (distSq >= minDist * minDist || distSq === 0) return;

  const dist = Math.sqrt(distSq);
  const nx = dx / dist;
  const ny = dy / dist;
  const overlap = minDist - dist;

  disc.x += nx * overlap;
  disc.y += ny * overlap;

  const vn = disc.vx * nx + disc.vy * ny;
  if (vn < 0) {
    disc.vx -= (1 + RESTITUTION) * vn * nx;
    disc.vy -= (1 + RESTITUTION) * vn * ny;
    events.wallBounceIntensity = Math.max(
      events.wallBounceIntensity,
      Math.min(1, Math.abs(vn) / 400),
    );
  }
}

function constrainDiscToField(disc: DiscEntity, events: PhysicsEvents): void {
  const r = disc.radius;
  const inGoalX = disc.x > GOAL_LEFT + POST_RADIUS * 0.6 && disc.x < GOAL_RIGHT - POST_RADIUS * 0.6;

  // Paredes laterais do campo
  if (disc.x - r < FIELD_LEFT) {
    disc.x = FIELD_LEFT + r;
    if (disc.vx < 0) {
      events.wallBounceIntensity = Math.max(
        events.wallBounceIntensity,
        Math.min(1, Math.abs(disc.vx) / 400),
      );
      disc.vx = -disc.vx * RESTITUTION;
    }
  } else if (disc.x + r > FIELD_RIGHT) {
    disc.x = FIELD_RIGHT - r;
    if (disc.vx > 0) {
      events.wallBounceIntensity = Math.max(
        events.wallBounceIntensity,
        Math.min(1, Math.abs(disc.vx) / 400),
      );
      disc.vx = -disc.vx * RESTITUTION;
    }
  }

  // Apenas a bola pode entrar na área da rede do gol
  const canEnterGoal = disc.kind === 'ball' && inGoalX;

  if (!canEnterGoal) {
    if (disc.y - r < FIELD_TOP) {
      disc.y = FIELD_TOP + r;
      if (disc.vy < 0) {
        events.wallBounceIntensity = Math.max(
          events.wallBounceIntensity,
          Math.min(1, Math.abs(disc.vy) / 400),
        );
        disc.vy = -disc.vy * RESTITUTION;
      }
    } else if (disc.y + r > FIELD_BOTTOM) {
      disc.y = FIELD_BOTTOM - r;
      if (disc.vy > 0) {
        events.wallBounceIntensity = Math.max(
          events.wallBounceIntensity,
          Math.min(1, Math.abs(disc.vy) / 400),
        );
        disc.vy = -disc.vy * RESTITUTION;
      }
    }
  } else {
    // Limites internos das redes: comportam a bola inteira além da linha do gol
    const topNetBack = FIELD_TOP - GOAL_DEPTH;
    const bottomNetBack = FIELD_BOTTOM + GOAL_DEPTH;

    if (disc.y - r < topNetBack) {
      disc.y = topNetBack + r;
      disc.vy = -disc.vy * 0.3;
      disc.vx *= 0.55;
    } else if (disc.y + r > bottomNetBack) {
      disc.y = bottomNetBack - r;
      disc.vy = -disc.vy * 0.3;
      disc.vx *= 0.55;
    }

    if (disc.y < FIELD_TOP || disc.y > FIELD_BOTTOM) {
      if (disc.x - r < GOAL_LEFT) {
        disc.x = GOAL_LEFT + r;
        disc.vx = Math.abs(disc.vx) * 0.45;
      } else if (disc.x + r > GOAL_RIGHT) {
        disc.x = GOAL_RIGHT - r;
        disc.vx = -Math.abs(disc.vx) * 0.45;
      }
    }
  }

  collideWithPost(disc, GOAL_LEFT, FIELD_TOP, events);
  collideWithPost(disc, GOAL_RIGHT, FIELD_TOP, events);
  collideWithPost(disc, GOAL_LEFT, FIELD_BOTTOM, events);
  collideWithPost(disc, GOAL_RIGHT, FIELD_BOTTOM, events);
}

/**
 * Avança um passo fixo determinístico na simulação 2D considerando atributos e efeito Magnus.
 */
export function stepSoccerPhysics(
  state: SoccerWorldState,
  dt: number = FIXED_DT,
  curveEnabled = true,
): PhysicsEvents {
  const events: PhysicsEvents = {
    ballHitIntensity: 0,
    wallBounceIntensity: 0,
    touchedBallCleanly: false,
    fouledOpponentFirst: false,
    scoredBy: null,
  };

  const ballDamping = Math.pow(0.36, dt);

  // Efeito lateral (Magnus) na bola quando Bola Curva está ativada
  const ball = state.ball;
  const ballSpeed = Math.hypot(ball.vx, ball.vy);
  const spin = curveEnabled ? (ball.spin ?? 0) : 0;
  if (curveEnabled && Math.abs(spin) > 0.05 && ballSpeed > 25) {
    const ux = ball.vx / ballSpeed;
    const uy = ball.vy / ballSpeed;
    const perpX = -uy;
    const perpY = ux;
    const magnusAccel = spin * ballSpeed * 0.42;
    ball.vx += perpX * magnusAccel * dt;
    ball.vy += perpY * magnusAccel * dt;
  }
  ball.spin = curveEnabled ? spin * Math.pow(0.28, dt) : 0;
  if (ballSpeed > STOP_SPEED) {
    ball.rollAngle = (ball.rollAngle ?? 0) + (ballSpeed * dt) / ball.radius;
  }

  const allDiscs: DiscEntity[] = [...state.buttons, state.ball];

  for (const d of allDiscs) {
    d.x += d.vx * dt;
    d.y += d.vy * dt;
    if (d.kind === 'ball') {
      d.vx *= ballDamping;
      d.vy *= ballDamping;
    } else {
      const eff = getEffectiveStats(d);
      const retentionBase = Math.max(0.15, Math.min(0.26, 0.17 + ((eff.speed - 70) / 100) * 0.07));
      const buttonDamping = Math.pow(retentionBase, dt);
      d.vx *= buttonDamping;
      d.vy *= buttonDamping;
    }
    if (Math.hypot(d.vx, d.vy) < STOP_SPEED) {
      d.vx = 0;
      d.vy = 0;
    }
  }

  for (let i = 0; i < allDiscs.length; i += 1) {
    for (let j = i + 1; j < allDiscs.length; j += 1) {
      resolveDiscCollision(allDiscs[i], allDiscs[j], state, events, curveEnabled);
    }
  }

  for (const d of allDiscs) {
    constrainDiscToField(d, events);
  }

  // Regra estrita: a bola inteira precisa cruzar a linha do gol e caber lá dentro
  if (state.ball.x > GOAL_LEFT && state.ball.x < GOAL_RIGHT) {
    if (state.ball.y + state.ball.radius <= FIELD_TOP) {
      events.scoredBy = 'bottom';
    } else if (state.ball.y - state.ball.radius >= FIELD_BOTTOM) {
      events.scoredBy = 'top';
    }
  }

  return events;
}

export function applyButtonShot(
  state: SoccerWorldState,
  buttonId: string,
  vx: number,
  vy: number,
  spendStamina = true,
): boolean {
  const btn = state.buttons.find((b) => b.id === buttonId);
  if (!btn) return false;
  const speed = Math.hypot(vx, vy);
  if (speed <= 0) return false;

  const eff = getEffectiveStats(btn);
  const speedMultiplier = 0.86 + (eff.speed / 100) * 0.28;
  const maxForPlayer = MAX_SHOT_SPEED * speedMultiplier;
  const desiredSpeed = Math.min(maxForPlayer, speed * speedMultiplier);
  const nx = vx / speed;
  const ny = vy / speed;

  btn.vx = nx * desiredSpeed;
  btn.vy = ny * desiredSpeed;
  state.firstContact = 'none';

  if (spendStamina) {
    if (typeof btn.stamina === 'number') {
      btn.stamina = Math.max(0, btn.stamina - 1);
    }
    // Descanso ativo: colegas do mesmo time recuperam +1 energia
    for (const mate of state.buttons) {
      if (mate.id !== btn.id && mate.side === btn.side && typeof mate.stamina === 'number') {
        const cap = mate.maxStamina ?? 4;
        mate.stamina = Math.min(cap, mate.stamina + 1);
      }
    }
  }

  return true;
}

/**
 * Simula a trajetória prevista no Modo Assistente (incluindo ricochete em paredes e rumo da bola).
 */
export function simulateAimPreview(
  state: SoccerWorldState,
  buttonId: string,
  vx: number,
  vy: number,
  curveEnabled = true,
): AimPreviewResult {
  const cloned: SoccerWorldState = {
    activeTurn: state.activeTurn,
    firstContact: 'none',
    buttons: state.buttons.map((b) => ({ ...b })),
    ball: { ...state.ball },
  };

  if (!applyButtonShot(cloned, buttonId, vx, vy, false)) {
    return { buttonPath: [], ballPath: [], hitBallPoint: null };
  }

  const trackedBtn = cloned.buttons.find((b) => b.id === buttonId)!;
  const startBallX = cloned.ball.x;
  const startBallY = cloned.ball.y;

  const buttonPath: { x: number; y: number }[] = [{ x: trackedBtn.x, y: trackedBtn.y }];
  const ballPath: { x: number; y: number }[] = [];
  let hitBallPoint: { x: number; y: number } | null = null;
  let stepsAfterHit = 0;

  for (let step = 1; step <= 135; step += 1) {
    stepSoccerPhysics(cloned, FIXED_DT, curveEnabled);

    if (!hitBallPoint) {
      const ballMoved =
        Math.hypot(cloned.ball.x - startBallX, cloned.ball.y - startBallY) > 0.6 ||
        Math.hypot(cloned.ball.vx, cloned.ball.vy) > 10;
      if (ballMoved) {
        hitBallPoint = { x: cloned.ball.x, y: cloned.ball.y };
        buttonPath.push({ x: trackedBtn.x, y: trackedBtn.y });
        ballPath.push({ x: startBallX, y: startBallY });
      } else if (step % 3 === 0) {
        buttonPath.push({ x: trackedBtn.x, y: trackedBtn.y });
      }
    } else {
      stepsAfterHit += 1;
      if (stepsAfterHit % 3 === 0) {
        ballPath.push({ x: cloned.ball.x, y: cloned.ball.y });
      }
      if (stepsAfterHit >= 68) break;
    }

    if (isWorldAtRest(cloned)) break;
  }

  if (hitBallPoint && ballPath.length > 0) {
    ballPath.push({ x: cloned.ball.x, y: cloned.ball.y });
  } else {
    buttonPath.push({ x: trackedBtn.x, y: trackedBtn.y });
  }

  return { buttonPath, ballPath, hitBallPoint };
}
