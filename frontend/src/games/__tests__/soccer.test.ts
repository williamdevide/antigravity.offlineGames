import { describe, expect, it } from 'vitest';
import {
  applyButtonShot,
  createInitialSoccerWorld,
  FIELD_TOP,
  FIXED_DT,
  MAX_SHOT_SPEED,
  stepSoccerPhysics,
  WORLD_W,
} from '../soccer/physics';
import { computeAiShot } from '../soccer/ai';

describe('Futebol de Botão 3x3 — Física 2D & IA', () => {
  it('simula colisão elástica botão-bola e detecta gol ao cruzar linha superior', () => {
    const world = createInitialSoccerWorld('classic', 'bottom');
    // Move o goleiro adversário para fora da linha de chute para testar gol limpo
    const topGk = world.buttons.find((b) => b.id === 't-gk')!;
    topGk.x = 60;

    // Posiciona botão logo abaixo da bola mirando diretamente para o gol superior
    const striker = world.buttons.find((b) => b.id === 'b-1')!;
    world.ball.x = WORLD_W / 2;
    world.ball.y = FIELD_TOP + 60;
    striker.x = WORLD_W / 2;
    striker.y = FIELD_TOP + 100;

    applyButtonShot(world, striker.id, 0, -MAX_SHOT_SPEED);

    let scored: string | null = null;
    for (let step = 0; step < 360; step += 1) {
      const ev = stepSoccerPhysics(world, FIXED_DT);
      if (ev.scoredBy) {
        scored = ev.scoredBy;
        break;
      }
    }

    expect(scored).toBe('bottom');
  });

  it('IA calcula vetor finito dentro do limite de força em todas as dificuldades', () => {
    const world = createInitialSoccerWorld('diamond', 'top');
    for (const diff of ['easy', 'normal', 'hard'] as const) {
      const shot = computeAiShot(world, diff, 12);
      expect(shot.buttonId.startsWith('t-')).toBe(true);
      expect(Number.isFinite(shot.vx)).toBe(true);
      expect(Number.isFinite(shot.vy)).toBe(true);
      expect(Math.hypot(shot.vx, shot.vy)).toBeLessThanOrEqual(MAX_SHOT_SPEED + 1e-6);
    }
  });
});
