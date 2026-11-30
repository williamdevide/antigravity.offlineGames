import type { Difficulty } from '../../types/game';
import {
  BALL_RADIUS,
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
  clearance: number,
): boolean {
  for (const obs of obstacles) {
    if (ignoreIds.has(obs.id)) continue;
    if (pointToSegmentDist(obs.x, obs.y, ax, ay, bx, by) < clearance) {
      return true;
    }
  }
  return false;
}

/**
 * Calcula a tacada da IA adversária (time superior atacando o gol inferior),
 * compatível com 3, 4 ou 5 jogadores e consciente da fadiga de Energia.
 */
export function computeAiShot(
  state: SoccerWorldState,
  difficulty: Difficulty,
  level: number,
  rng: () => number = Math.random,
): AiSoccerShot {
  const aiButtons = state.buttons.filter((b) => b.side === 'top');
  const ball = state.ball;
  const btnRadius = aiButtons[0]?.radius ?? 19;
  const clearance = btnRadius + BALL_RADIUS + 4;
  const targetGoalX = WORLD_W / 2;
  const targetGoalY = FIELD_BOTTOM + 14;
  const levelPrecisionBonus = Math.min(0.45, (level - 1) * 0.03);

  // Fácil: mira direta na bola com ruído angular controlado e preferência por jogador descansado
  if (difficulty === 'easy') {
    const sorted = [...aiButtons].sort((a, b) => {
      const aTiredPenalty = (a.stamina ?? 1) <= 0 ? 55 : 0;
      const bTiredPenalty = (b.stamina ?? 1) <= 0 ? 55 : 0;
      return (
        Math.hypot(a.x - ball.x, a.y - ball.y) +
        aTiredPenalty -
        (Math.hypot(b.x - ball.x, b.y - ball.y) + bTiredPenalty)
      );
    });
    const chosen = sorted[0];
    const baseAngle = Math.atan2(ball.y - chosen.y, ball.x - chosen.x);
    const jitter = (rng() - 0.5) * (0.46 - levelPrecisionBonus * 0.35);
    const angle = baseAngle + jitter;
    const speed = MAX_SHOT_SPEED * (0.62 + rng() * 0.22);
    return {
      buttonId: chosen.id,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
    };
  }

  const candidates: { buttonId: string; vx: number; vy: number; score: number }[] = [];
  const isAdvanced = difficulty === 'hard' || difficulty === 'extraHard';

  const goalTargets =
    difficulty === 'extraHard'
      ? [
          { x: targetGoalX, y: targetGoalY },
          { x: targetGoalX - 24, y: targetGoalY },
          { x: targetGoalX + 24, y: targetGoalY },
          { x: targetGoalX - 42, y: targetGoalY },
          { x: targetGoalX + 42, y: targetGoalY },
        ]
      : difficulty === 'hard'
        ? [
            { x: targetGoalX, y: targetGoalY },
            { x: targetGoalX - 32, y: targetGoalY },
            { x: targetGoalX + 32, y: targetGoalY },
          ]
        : [{ x: targetGoalX, y: targetGoalY }];

  for (const btn of aiButtons) {
    const fatiguePenalty = (btn.stamina ?? 1) <= 0 ? 22 : 0;

    for (const goalPt of goalTargets) {
      const gx = goalPt.x - ball.x;
      const gy = goalPt.y - ball.y;
      const gDist = Math.hypot(gx, gy) || 1;
      const dirX = gx / gDist;
      const dirY = gy / gDist;

      const ghostX = ball.x - dirX * (btnRadius + BALL_RADIUS - 1);
      const ghostY = ball.y - dirY * (btnRadius + BALL_RADIUS - 1);

      const sx = ghostX - btn.x;
      const sy = ghostY - btn.y;
      const sDist = Math.hypot(sx, sy) || 1;
      const shotDirX = sx / sDist;
      const shotDirY = sy / sDist;

      const alignment = shotDirX * dirX + shotDirY * dirY;
      const ignore = new Set([btn.id, ball.id]);
      const blocked = isPathBlocked(btn.x, btn.y, ghostX, ghostY, state.buttons, ignore, clearance);

      const defendBonus = ball.y < FIELD_TOP + 120 && btn.y < ball.y ? 25 : 0;
      const score = alignment * 100 - sDist * 0.14 - (blocked ? 90 : 0) + defendBonus - fatiguePenalty;

      const power = difficulty === 'extraHard' ? 0.98 : difficulty === 'hard' ? 0.94 : 0.85;
      candidates.push({
        buttonId: btn.id,
        vx: shotDirX * MAX_SHOT_SPEED * power,
        vy: shotDirY * MAX_SHOT_SPEED * power,
        score,
      });
    }

    // Tabelas nas paredes em Difícil e Extra-Difícil
    if (isAdvanced) {
      const wallBounds = [FIELD_LEFT + btnRadius, FIELD_RIGHT - btnRadius];
      for (const wallX of wallBounds) {
        const mirroredBallX = 2 * wallX - ball.x;
        const wx = mirroredBallX - btn.x;
        const wy = ball.y - btn.y;
        const wDist = Math.hypot(wx, wy) || 1;
        const shotDirX = wx / wDist;
        const shotDirY = wy / wDist;
        const bounceScore = 44 - wDist * 0.08 + (ball.y > btn.y ? 22 : -15) - fatiguePenalty;
        candidates.push({
          buttonId: btn.id,
          vx: shotDirX * MAX_SHOT_SPEED * 0.93,
          vy: shotDirY * MAX_SHOT_SPEED * 0.93,
          score: bounceScore,
        });
      }
    }
  }

  candidates.sort((a, b) => b.score - a.score);
  const best = candidates[0];
  const jitter =
    difficulty === 'extraHard'
      ? (rng() - 0.5) * 0.018
      : difficulty === 'hard'
        ? (rng() - 0.5) * 0.04
        : (rng() - 0.5) * (0.14 - levelPrecisionBonus * 0.12);

  const baseAngle = Math.atan2(best.vy, best.vx) + jitter;
  const speed = Math.hypot(best.vx, best.vy);

  return {
    buttonId: best.buttonId,
    vx: Math.cos(baseAngle) * speed,
    vy: Math.sin(baseAngle) * speed,
  };
}
