import type { Difficulty } from '../../types/game';
import {
  BALL_RADIUS,
  BUTTON_RADIUS,
  FIELD_BOTTOM,
  FIELD_LEFT,
  FIELD_RIGHT,
  FIELD_TOP,
  MAX_SHOT_SPEED,
  WORLD_W,
  type DiscEntity,
  type SoccerWorldState,
} from './physics';

export interface AiSoccerShot {
  buttonId: string;
  vx: number;
  vy: number;
}

function pointToSegmentDist(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
): number {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - ax, py - ay);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

function isPathBlocked(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  obstacles: readonly DiscEntity[],
  ignoreIds: Set<string>,
): boolean {
  const clearance = BUTTON_RADIUS + BALL_RADIUS + 4;
  for (const obs of obstacles) {
    if (ignoreIds.has(obs.id)) continue;
    if (pointToSegmentDist(obs.x, obs.y, ax, ay, bx, by) < clearance) {
      return true;
    }
  }
  return false;
}

/**
 * Calcula a tacada da IA adversária (time superior atacando o gol inferior).
 */
export function computeAiShot(
  state: SoccerWorldState,
  difficulty: Difficulty,
  level: number,
  rng: () => number = Math.random,
): AiSoccerShot {
  const aiButtons = state.buttons.filter((b) => b.side === 'top');
  const ball = state.ball;
  const targetGoalX = WORLD_W / 2;
  const targetGoalY = FIELD_BOTTOM + 6;

  // Fator de nível melhora precisão sutilmente ao subir de fase
  const levelPrecisionBonus = Math.min(0.45, (level - 1) * 0.03);

  // Fácil: mira direta na bola com ruído angular controlado
  if (difficulty === 'easy') {
    const sorted = [...aiButtons].sort(
      (a, b) => Math.hypot(a.x - ball.x, a.y - ball.y) - Math.hypot(b.x - ball.x, b.y - ball.y),
    );
    const chosen = sorted[0];
    const baseAngle = Math.atan2(ball.y - chosen.y, ball.x - chosen.x);
    const jitter = (rng() - 0.5) * (0.48 - levelPrecisionBonus * 0.4);
    const angle = baseAngle + jitter;
    const speed = MAX_SHOT_SPEED * (0.58 + rng() * 0.22);
    return {
      buttonId: chosen.id,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
    };
  }

  // Normal e Difícil: calcula ponto fantasma (ghost ball) para empurrar a bola ao gol inferior
  const candidates: { buttonId: string; vx: number; vy: number; score: number }[] = [];

  const goalTargets =
    difficulty === 'hard'
      ? [
          { x: targetGoalX, y: targetGoalY },
          { x: targetGoalX - 32, y: targetGoalY },
          { x: targetGoalX + 32, y: targetGoalY },
        ]
      : [{ x: targetGoalX, y: targetGoalY }];

  for (const btn of aiButtons) {
    for (const goalPt of goalTargets) {
      const gx = goalPt.x - ball.x;
      const gy = goalPt.y - ball.y;
      const gDist = Math.hypot(gx, gy) || 1;
      const dirX = gx / gDist;
      const dirY = gy / gDist;

      // Ponto fantasma atrás da bola alinhado ao gol
      const ghostX = ball.x - dirX * (BUTTON_RADIUS + BALL_RADIUS - 1);
      const ghostY = ball.y - dirY * (BUTTON_RADIUS + BALL_RADIUS - 1);

      const sx = ghostX - btn.x;
      const sy = ghostY - btn.y;
      const sDist = Math.hypot(sx, sy) || 1;
      const shotDirX = sx / sDist;
      const shotDirY = sy / sDist;

      const alignment = shotDirX * dirX + shotDirY * dirY; // 1.0 = alinhamento perfeito
      const ignore = new Set([btn.id, ball.id]);
      const blocked = isPathBlocked(btn.x, btn.y, ghostX, ghostY, state.buttons, ignore);

      // Se a bola está atrás do botão (perto do gol da IA), prioriza recuar/defender
      const defendBonus = ball.y < FIELD_TOP + 120 && btn.y < ball.y ? 25 : 0;
      const score = alignment * 100 - sDist * 0.14 - (blocked ? 90 : 0) + defendBonus;

      const power = difficulty === 'hard' ? 0.94 : 0.84;
      candidates.push({
        buttonId: btn.id,
        vx: shotDirX * MAX_SHOT_SPEED * power,
        vy: shotDirY * MAX_SHOT_SPEED * power,
        score,
      });
    }

    // No modo Difícil, também avalia tabelas nas paredes laterais esquerda/direita
    if (difficulty === 'hard') {
      const wallBounds = [FIELD_LEFT + BUTTON_RADIUS, FIELD_RIGHT - BUTTON_RADIUS];
      for (const wallX of wallBounds) {
        const mirroredBallX = 2 * wallX - ball.x;
        const wx = mirroredBallX - btn.x;
        const wy = ball.y - btn.y;
        const wDist = Math.hypot(wx, wy) || 1;
        const shotDirX = wx / wDist;
        const shotDirY = wy / wDist;
        const bounceScore = 42 - wDist * 0.08 + (ball.y > btn.y ? 22 : -15);
        candidates.push({
          buttonId: btn.id,
          vx: shotDirX * MAX_SHOT_SPEED * 0.92,
          vy: shotDirY * MAX_SHOT_SPEED * 0.92,
          score: bounceScore,
        });
      }
    }
  }

  candidates.sort((a, b) => b.score - a.score);
  const best = candidates[0];
  const jitter = difficulty === 'hard' ? (rng() - 0.5) * 0.04 : (rng() - 0.5) * (0.14 - levelPrecisionBonus * 0.12);
  const baseAngle = Math.atan2(best.vy, best.vx) + jitter;
  const mag = Math.min(MAX_SHOT_SPEED, Math.hypot(best.vx, best.vy));

  return {
    buttonId: best.buttonId,
    vx: Math.cos(baseAngle) * mag,
    vy: Math.sin(baseAngle) * mag,
  };
}
