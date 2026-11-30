import type { SoccerTeam } from './teams';

export const WORLD_W = 360;
export const WORLD_H = 560;
export const FIELD_LEFT = 22;
export const FIELD_RIGHT = 338;
export const FIELD_TOP = 46;
export const FIELD_BOTTOM = 514;
export const GOAL_W = 112;
export const GOAL_LEFT = (WORLD_W - GOAL_W) / 2; // 124
export const GOAL_RIGHT = GOAL_LEFT + GOAL_W; // 236
export const GOAL_DEPTH = 30;
export const POST_RADIUS = 5;

export const BUTTON_RADIUS = 20;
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
  role?: 'gk' | 'atk';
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
  scoredBy: TeamSide | null; // 'bottom' = jogador 1 marcou no gol superior; 'top' = adversário marcou no gol inferior
}

export interface SoccerWorldState {
  buttons: DiscEntity[];
  ball: DiscEntity;
  activeTurn: TeamSide;
  firstContact: 'none' | 'ball' | 'opponent';
}

function getFormationOffsets(
  formation: SoccerTeam['formation'],
): { gk: { x: number; y: number }; a1: { x: number; y: number }; a2: { x: number; y: number } } {
  if (formation === 'wall') {
    return {
      gk: { x: 180, y: 486 },
      a1: { x: 118, y: 424 },
      a2: { x: 242, y: 424 },
    };
  }
  if (formation === 'diamond') {
    return {
      gk: { x: 180, y: 486 },
      a1: { x: 120, y: 388 },
      a2: { x: 240, y: 356 },
    };
  }
  if (formation === 'attack') {
    return {
      gk: { x: 180, y: 482 },
      a1: { x: 105, y: 344 },
      a2: { x: 255, y: 344 },
    };
  }
  return {
    gk: { x: 180, y: 486 },
    a1: { x: 110, y: 374 },
    a2: { x: 250, y: 374 },
  };
}

export function createInitialSoccerWorld(
  topFormation: SoccerTeam['formation'] = 'classic',
  firstTurn: TeamSide = 'bottom',
): SoccerWorldState {
  const bottomPos = getFormationOffsets('classic');
  const topRaw = getFormationOffsets(topFormation);

  const mirrorY = (y: number) => WORLD_H - y;

  const buttons: DiscEntity[] = [
    { id: 'b-gk', kind: 'button', side: 'bottom', role: 'gk', x: bottomPos.gk.x, y: bottomPos.gk.y, vx: 0, vy: 0, radius: BUTTON_RADIUS, mass: BUTTON_MASS },
    { id: 'b-1', kind: 'button', side: 'bottom', role: 'atk', x: bottomPos.a1.x, y: bottomPos.a1.y, vx: 0, vy: 0, radius: BUTTON_RADIUS, mass: BUTTON_MASS },
    { id: 'b-2', kind: 'button', side: 'bottom', role: 'atk', x: bottomPos.a2.x, y: bottomPos.a2.y, vx: 0, vy: 0, radius: BUTTON_RADIUS, mass: BUTTON_MASS },
    { id: 't-gk', kind: 'button', side: 'top', role: 'gk', x: topRaw.gk.x, y: mirrorY(topRaw.gk.y), vx: 0, vy: 0, radius: BUTTON_RADIUS, mass: BUTTON_MASS },
    { id: 't-1', kind: 'button', side: 'top', role: 'atk', x: topRaw.a1.x, y: mirrorY(topRaw.a1.y), vx: 0, vy: 0, radius: BUTTON_RADIUS, mass: BUTTON_MASS },
    { id: 't-2', kind: 'button', side: 'top', role: 'atk', x: topRaw.a2.x, y: mirrorY(topRaw.a2.y), vx: 0, vy: 0, radius: BUTTON_RADIUS, mass: BUTTON_MASS },
  ];

  const ball: DiscEntity = {
    id: 'ball',
    kind: 'ball',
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

function resolveDiscCollision(
  a: DiscEntity,
  b: DiscEntity,
  state: SoccerWorldState,
  events: PhysicsEvents,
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

  const invMassA = 1 / a.mass;
  const invMassB = 1 / b.mass;
  const totalInvMass = invMassA + invMassB;

  a.x -= nx * overlap * (invMassA / totalInvMass);
  a.y -= ny * overlap * (invMassA / totalInvMass);
  b.x += nx * overlap * (invMassB / totalInvMass);
  b.y += ny * overlap * (invMassB / totalInvMass);

  const rvx = b.vx - a.vx;
  const rvy = b.vy - a.vy;
  const velAlongNormal = rvx * nx + rvy * ny;
  if (velAlongNormal > 0) return;

  const impulse = (-(1 + RESTITUTION) * velAlongNormal) / totalInvMass;
  a.vx -= impulse * invMassA * nx;
  a.vy -= impulse * invMassA * ny;
  b.vx += impulse * invMassB * nx;
  b.vy += impulse * invMassB * ny;

  const impactSpeed = Math.abs(velAlongNormal);
  if (a.kind === 'ball' || b.kind === 'ball') {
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
    events.wallBounceIntensity = Math.max(events.wallBounceIntensity, Math.min(1, Math.abs(vn) / 400));
  }
}

function constrainDiscToField(disc: DiscEntity, events: PhysicsEvents): void {
  const r = disc.radius;
  const inGoalX = disc.x > GOAL_LEFT + r * 0.3 && disc.x < GOAL_RIGHT - r * 0.3;

  // Paredes laterais do campo
  if (disc.x - r < FIELD_LEFT) {
    disc.x = FIELD_LEFT + r;
    if (disc.vx < 0) {
      events.wallBounceIntensity = Math.max(events.wallBounceIntensity, Math.min(1, Math.abs(disc.vx) / 400));
      disc.vx = -disc.vx * RESTITUTION;
    }
  } else if (disc.x + r > FIELD_RIGHT) {
    disc.x = FIELD_RIGHT - r;
    if (disc.vx > 0) {
      events.wallBounceIntensity = Math.max(events.wallBounceIntensity, Math.min(1, Math.abs(disc.vx) / 400));
      disc.vx = -disc.vx * RESTITUTION;
    }
  }

  // Botões não entram dentro das redes; apenas a bola entra no gol
  const canEnterGoal = disc.kind === 'ball' && inGoalX;

  if (!canEnterGoal) {
    if (disc.y - r < FIELD_TOP) {
      disc.y = FIELD_TOP + r;
      if (disc.vy < 0) {
        events.wallBounceIntensity = Math.max(events.wallBounceIntensity, Math.min(1, Math.abs(disc.vy) / 400));
        disc.vy = -disc.vy * RESTITUTION;
      }
    } else if (disc.y + r > FIELD_BOTTOM) {
      disc.y = FIELD_BOTTOM - r;
      if (disc.vy > 0) {
        events.wallBounceIntensity = Math.max(events.wallBounceIntensity, Math.min(1, Math.abs(disc.vy) / 400));
        disc.vy = -disc.vy * RESTITUTION;
      }
    }
  } else {
    // Limites internos das redes para a bola não escapar pelo fundo
    const topNetBack = FIELD_TOP - GOAL_DEPTH;
    const bottomNetBack = FIELD_BOTTOM + GOAL_DEPTH;

    if (disc.y - r < topNetBack) {
      disc.y = topNetBack + r;
      disc.vy = -disc.vy * 0.35;
      disc.vx *= 0.6;
    } else if (disc.y + r > bottomNetBack) {
      disc.y = bottomNetBack - r;
      disc.vy = -disc.vy * 0.35;
      disc.vx *= 0.6;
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

  // Colisão com os 4 postes das traves
  collideWithPost(disc, GOAL_LEFT, FIELD_TOP, events);
  collideWithPost(disc, GOAL_RIGHT, FIELD_TOP, events);
  collideWithPost(disc, GOAL_LEFT, FIELD_BOTTOM, events);
  collideWithPost(disc, GOAL_RIGHT, FIELD_BOTTOM, events);
}

/**
 * Avança um passo fixo determinístico na simulação 2D.
 */
export function stepSoccerPhysics(
  state: SoccerWorldState,
  dt: number = FIXED_DT,
): PhysicsEvents {
  const events: PhysicsEvents = {
    ballHitIntensity: 0,
    wallBounceIntensity: 0,
    touchedBallCleanly: false,
    fouledOpponentFirst: false,
    scoredBy: null,
  };

  const buttonDamping = Math.pow(0.18, dt);
  const ballDamping = Math.pow(0.36, dt);

  const allDiscs: DiscEntity[] = [...state.buttons, state.ball];

  for (const d of allDiscs) {
    d.x += d.vx * dt;
    d.y += d.vy * dt;
    const damp = d.kind === 'ball' ? ballDamping : buttonDamping;
    d.vx *= damp;
    d.vy *= damp;
    if (Math.hypot(d.vx, d.vy) < STOP_SPEED) {
      d.vx = 0;
      d.vy = 0;
    }
  }

  // Resolve todas as colisões entre pares de discos
  for (let i = 0; i < allDiscs.length; i += 1) {
    for (let j = i + 1; j < allDiscs.length; j += 1) {
      resolveDiscCollision(allDiscs[i], allDiscs[j], state, events);
    }
  }

  // Limites do campo e traves
  for (const d of allDiscs) {
    constrainDiscToField(d, events);
  }

  // Detecção de gol quando o centro da bola cruza totalmente a linha do gol
  if (state.ball.x > GOAL_LEFT && state.ball.x < GOAL_RIGHT) {
    if (state.ball.y < FIELD_TOP - 2) {
      events.scoredBy = 'bottom';
    } else if (state.ball.y > FIELD_BOTTOM + 2) {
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
): boolean {
  const btn = state.buttons.find((b) => b.id === buttonId);
  if (!btn) return false;
  const speed = Math.hypot(vx, vy);
  if (speed <= 0) return false;
  const scale = speed > MAX_SHOT_SPEED ? MAX_SHOT_SPEED / speed : 1;
  btn.vx = vx * scale;
  btn.vy = vy * scale;
  state.firstContact = 'none';
  return true;
}
