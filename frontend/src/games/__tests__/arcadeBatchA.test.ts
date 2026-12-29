import { describe, expect, it } from 'vitest';
import { clampDt } from '../shared/canvasLoop';
import {
  advanceSnakeTime,
  continueSnakeEndless,
  createSnakeState,
  enqueueSnakeDirection,
  stepSnakeTick,
} from '../snake/engine';
import {
  applyBrickPowerUp,
  BRICK_WORLD_W,
  computePaddleBounce,
  createBrickBreakerState,
  launchBrickBall,
  PADDLE_H,
  PADDLE_Y,
  stepBrickBreaker,
} from '../brickbreaker/engine';
import {
  BIRD_RADIUS,
  BIRD_X,
  continueFlappyEndless,
  createFlappyState,
  flapBird,
  FLAPPY_GROUND_Y,
  getFlappyMedal,
  PIPE_WIDTH,
  stepFlappy,
} from '../flappy/engine';
import {
  clampMalletPosition,
  createHockeyState,
  getHockeyTargetGoals,
  MAX_PUCK_SPEED,
  resolveMalletPuckCollision,
  RINK_CENTER_X,
  RINK_CENTER_Y,
  RINK_H,
  stepAirHockey,
} from '../airhockey/engine';

describe('canvasLoop — clampDt', () => {
  it('limita delta time com segurança contra NaN, negativos e picos', () => {
    expect(clampDt(0.016)).toBeCloseTo(0.016, 5);
    expect(clampDt(0.25, 0.05)).toBe(0.05);
    expect(clampDt(-1, 0.05)).toBe(0);
    expect(clampDt(Number.NaN, 0.05)).toBe(0);
    expect(clampDt(Number.POSITIVE_INFINITY, 0.05)).toBe(0);
    expect(clampDt(0.1, 0.03)).toBe(0.03);
  });
});

describe('Cobrinha Neon — Motor Puro', () => {
  it('mantém fila de até 2 direções e impede inversão instantânea', () => {
    let st = createSnakeState('easy', 'classic', 1, () => 0.2);
    // Indo para direita: esquerda imediata deve ser ignorada
    st = enqueueSnakeDirection(st, 'left');
    expect(st.dirQueue).toEqual([]);

    // Curva dupla rápida: cima -> esquerda (válida, sem suicídio!)
    st = enqueueSnakeDirection(st, 'up');
    st = enqueueSnakeDirection(st, 'left');
    expect(st.dirQueue).toEqual(['up', 'left']);

    // Não permite voltar para direita em relação ao último item da fila ('left')
    const rejected = enqueueSnakeDirection(st, 'right');
    expect(rejected.dirQueue).toEqual(['up', 'left']);
  });

  it('atravessa borda no modo portal e colide na parede no modo clássico', () => {
    let classic = createSnakeState('easy', 'classic', 1, () => 0.1);
    classic = {
      ...classic,
      status: 'playing',
      body: [{ x: classic.cols - 1, y: 3 }, { x: classic.cols - 2, y: 3 }],
      prevBody: [{ x: classic.cols - 1, y: 3 }, { x: classic.cols - 2, y: 3 }],
      direction: 'right',
    };
    const classicRes = stepSnakeTick(classic, () => 0.1);
    expect(classicRes.hitWall).toBe(true);
    expect(classicRes.state.status).toBe('gameover');

    let portal = createSnakeState('easy', 'portal', 1, () => 0.1);
    portal = {
      ...portal,
      status: 'playing',
      body: [{ x: portal.cols - 1, y: 3 }, { x: portal.cols - 2, y: 3 }],
      prevBody: [{ x: portal.cols - 1, y: 3 }, { x: portal.cols - 2, y: 3 }],
      direction: 'right',
    };
    const portalRes = stepSnakeTick(portal, () => 0.1);
    expect(portalRes.hitWall).toBe(false);
    expect(portalRes.state.body[0].x).toBe(0);
    expect(portalRes.state.body[0].y).toBe(3);
  });

  it('detecta colisão com o próprio corpo, vitória na meta e continuação infinita', () => {
    let selfHit = createSnakeState('easy', 'classic', 1, () => 0.1);
    selfHit = {
      ...selfHit,
      status: 'playing',
      direction: 'left',
      body: [
        { x: 5, y: 5 },
        { x: 5, y: 4 },
        { x: 4, y: 4 },
        { x: 4, y: 5 },
        { x: 4, y: 6 },
      ],
      prevBody: [
        { x: 5, y: 5 },
        { x: 5, y: 4 },
        { x: 4, y: 4 },
        { x: 4, y: 5 },
        { x: 4, y: 6 },
      ],
      food: { x: 0, y: 0 },
    };
    const resSelf = stepSnakeTick(selfHit);
    expect(resSelf.hitSelf).toBe(true);
    expect(resSelf.state.status).toBe('gameover');

    let win = createSnakeState('easy', 'turbo', 1, () => 0.1);
    win = {
      ...win,
      status: 'playing',
      applesEaten: win.targetApples - 1,
      food: { x: win.body[0].x + 1, y: win.body[0].y },
    };
    const winRes = stepSnakeTick(win, () => 0.1);
    expect(winRes.ateApple).toBe(true);
    expect(winRes.reachedVictory).toBe(true);
    expect(winRes.state.status).toBe('victory');

    const endless = continueSnakeEndless(winRes.state);
    expect(endless.status).toBe('playing');
    expect(endless.endlessMode).toBe(true);

    const stepped = advanceSnakeTime(endless, 0.2, () => 0.2);
    expect(stepped.state.score).toBeGreaterThanOrEqual(endless.score);
  });
});

describe('Quebra-Blocos — Motor Puro', () => {
  it('gera fases determinísticas e impede loops horizontais no rebote da raquete', () => {
    const a = createBrickBreakerState('normal', 2);
    const b = createBrickBreakerState('normal', 2);
    expect(a.bricks).toEqual(b.bricks);
    expect(a.bricks.length).toBeGreaterThan(10);

    const farRight = computePaddleBounce(a.paddleX + a.paddleWidth, a.paddleX, a.paddleWidth, 350);
    expect(farRight.vy).toBeLessThan(0);
    expect(Math.abs(farRight.vy)).toBeGreaterThanOrEqual(350 * 0.32);
    expect(farRight.vx).toBeGreaterThan(0);

    const farLeft = computePaddleBounce(a.paddleX - a.paddleWidth, a.paddleX, a.paddleWidth, 350);
    expect(farLeft.vy).toBeLessThan(0);
    expect(farLeft.vx).toBeLessThan(0);
  });

  it('aplica power-ups wide, laser e multiball corretamente', () => {
    let st = launchBrickBall(createBrickBreakerState('easy', 1), () => 0.5);
    const baseW = st.basePaddleWidth;

    st = applyBrickPowerUp(st, 'wide');
    expect(st.paddleWidth).toBeGreaterThan(baseW);
    expect(st.wideTimerSec).toBeGreaterThan(0);

    st = applyBrickPowerUp(st, 'laser');
    expect(st.laserTimerSec).toBeGreaterThan(0);
    const fired = stepBrickBreaker(st, 0.2);
    expect(fired.events.laserFired).toBe(true);
    expect(fired.state.lasers.length).toBe(2);

    const multi = applyBrickPowerUp(st, 'multiball', () => 0.5);
    expect(multi.balls.length).toBeGreaterThan(1);
    expect(multi.balls.length).toBeLessThanOrEqual(6);
  });

  it('detecta vitória ao limpar último tijolo e perda de vida ao cair', () => {
    let almostWon = launchBrickBall(createBrickBreakerState('easy', 1), () => 0.5);
    almostWon = {
      ...almostWon,
      bricks: [
        {
          id: 999,
          x: BRICK_WORLD_W / 2 - 20,
          y: 200,
          w: 40,
          h: 20,
          hp: 1,
          maxHp: 1,
          kind: 'normal',
          colorIndex: 0,
        },
      ],
      balls: [
        {
          id: 1,
          x: BRICK_WORLD_W / 2,
          y: 222,
          vx: 0,
          vy: -300,
          radius: 7,
          docked: false,
        },
      ],
    };
    const winStep = stepBrickBreaker(almostWon, 0.05);
    expect(winStep.events.brickBroken).toBe(true);
    expect(winStep.events.won).toBe(true);
    expect(winStep.state.status).toBe('victory');

    let losing = launchBrickBall(createBrickBreakerState('easy', 1), () => 0.5);
    losing = {
      ...losing,
      balls: [
        {
          id: 1,
          x: BRICK_WORLD_W / 2,
          y: PADDLE_Y + PADDLE_H + 60,
          vx: 0,
          vy: 300,
          radius: 7,
          docked: false,
        },
      ],
    };
    const loseStep = stepBrickBreaker(losing, 0.05);
    expect(loseStep.events.lifeLost).toBe(true);
    expect(loseStep.state.lives).toBe(2);
    expect(loseStep.state.balls[0].docked).toBe(true);
  });
});

describe('Voo Arcade — Motor Puro', () => {
  it('aplica impulso de voo e gravidade com pontuação e vitória na meta', () => {
    let st = createFlappyState('easy', 1);
    st = flapBird(st);
    expect(st.status).toBe('playing');
    expect(st.birdVy).toBeLessThan(0);

    const afterGravity = stepFlappy(st, 0.2, () => 0.5);
    expect(afterGravity.state.birdVy).toBeGreaterThan(st.birdVy);

    // Pontuação ao cruzar o cano + vitória
    const scoring = {
      ...st,
      score: st.targetScore - 1,
      birdY: 220,
      birdVy: 0,
      pipes: [
        {
          id: 7,
          x: BIRD_X - PIPE_WIDTH + 2,
          gapY: 220,
          gapHeight: 160,
          passed: false,
        },
      ],
    };
    const scoreRes = stepFlappy(scoring, 0.05, () => 0.5);
    expect(scoreRes.events.scored).toBe(true);
    expect(scoreRes.events.reachedVictory).toBe(true);
    expect(scoreRes.state.status).toBe('victory');

    const cont = continueFlappyEndless(scoreRes.state);
    expect(cont.endlessMode).toBe(true);
    expect(cont.status).toBe('playing');
  });

  it('detecta colisão no solo, no cano e classifica medalhas corretamente', () => {
    const ground = {
      ...flapBird(createFlappyState('normal', 1)),
      birdY: FLAPPY_GROUND_Y - BIRD_RADIUS,
      birdVy: 400,
    };
    const gRes = stepFlappy(ground, 0.05);
    expect(gRes.events.crashed).toBe(true);
    expect(gRes.state.crashReason).toBe('ground');

    const pipeHit = {
      ...flapBird(createFlappyState('normal', 1)),
      birdY: 80,
      birdVy: 0,
      pipes: [
        {
          id: 2,
          x: BIRD_X - 10,
          gapY: 320,
          gapHeight: 120,
          passed: false,
        },
      ],
    };
    const pRes = stepFlappy(pipeHit, 0.016);
    expect(pRes.events.crashed).toBe(true);
    expect(pRes.state.crashReason).toBe('pipe');

    expect(getFlappyMedal(2, 10)).toBe('none');
    expect(getFlappyMedal(4, 10)).toBe('bronze');
    expect(getFlappyMedal(7, 10)).toBe('silver');
    expect(getFlappyMedal(10, 10)).toBe('gold');
    expect(getFlappyMedal(15, 10)).toBe('platinum');
  });
});

describe('Air Hockey 2D — Motor Puro', () => {
  it('restringe tacos estritamente às respectivas metades e usa metas corretas', () => {
    expect(getHockeyTargetGoals('easy')).toBe(5);
    expect(getHockeyTargetGoals('normal')).toBe(7);
    expect(getHockeyTargetGoals('hard')).toBe(7);
    expect(getHockeyTargetGoals('extraHard')).toBe(7);

    const p1TryTop = clampMalletPosition('p1', RINK_CENTER_X, 50);
    expect(p1TryTop.y).toBeGreaterThan(RINK_CENTER_Y);

    const p2TryBottom = clampMalletPosition('p2', RINK_CENTER_X, RINK_H - 40);
    expect(p2TryBottom.y).toBeLessThan(RINK_CENTER_Y);
  });

  it('resolve colisão taco↔disco com transferência de velocidade e clamp máximo', () => {
    const st = createHockeyState('normal', '1p');
    const mallet = { ...st.p1, x: RINK_CENTER_X, y: RINK_CENTER_Y + 80, vx: 0, vy: -900 };
    const puck = { ...st.puck, x: RINK_CENTER_X, y: RINK_CENTER_Y + 55, vx: 0, vy: 200 };
    const res = resolveMalletPuckCollision(mallet, puck);
    expect(res.hit).toBe(true);
    expect(puck.vy).toBeLessThan(0);
    expect(Math.hypot(puck.vx, puck.vy)).toBeLessThanOrEqual(MAX_PUCK_SPEED + 0.01);
  });

  it('registra gol, encerra partida na meta e mantém bot na metade superior', () => {
    let st = createHockeyState('easy', '1p');
    st = {
      ...st,
      score: { p1: 4, p2: 0 },
      puck: { x: RINK_CENTER_X, y: 12, vx: 0, vy: -520, radius: 15, stuckTimerSec: 0 },
    };
    const goalStep = stepAirHockey(st, 0.05);
    expect(goalStep.events.goalBy).toBe('p1');
    expect(goalStep.events.matchEnded).toBe('p1');
    expect(goalStep.state.status).toBe('ended');
    expect(goalStep.state.score.p1).toBe(5);
    expect(goalStep.state.p2.y).toBeLessThan(RINK_CENTER_Y);
  });
});
