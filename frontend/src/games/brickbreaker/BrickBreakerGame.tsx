import { useCallback, useEffect, useRef, useState } from 'react';
import { Heart, Maximize2, Play, Sparkles, Zap } from 'lucide-react';
import { getDifficultyLabelForGame, type Difficulty, type DifficultyProgress } from '../../types/game';
import { useGameStore } from '../../store/useGameStore';
import { GameBackdrop } from '../../components/GameBackdrop';
import { GameHud } from '../../components/GameHud';
import { GamePauseModal, type PauseOverlayMode } from '../../components/GamePauseModal';
import { GameResultModal } from '../../components/GameResultModal';
import { playFeel } from '../shared/gameFeel';
import { createCanvasLoop, syncCanvasDpr } from '../shared/canvasLoop';
import {
  BRICK_PALETTE,
  BRICK_WORLD_H,
  BRICK_WORLD_W,
  createBrickBreakerState,
  launchBrickBall,
  moveBrickPaddle,
  PADDLE_H,
  PADDLE_Y,
  POWERUP_RADIUS,
  stepBrickBreaker,
  type BrickBreakerState,
  type PowerUpType,
} from './engine';

interface BrickBreakerGameProps {
  difficulty: Difficulty;
  onBack: () => void;
}

const FALLBACK_PROGRESS: DifficultyProgress = {
  level: 1,
  wins: 0,
  stars: 0,
  bestScore: 0,
};

const POWERUP_COLORS: Record<PowerUpType, { fill: string; label: string }> = {
  multiball: { fill: '#38BDF8', label: 'x3' },
  wide: { fill: '#34D399', label: '<>' },
  laser: { fill: '#F43F5E', label: 'LZ' },
};

function readBrickProgress(difficulty: Difficulty): DifficultyProgress {
  const map = useGameStore.getState().progress as unknown as Record<
    string,
    Partial<Record<Difficulty, DifficultyProgress>> | undefined
  >;
  return map.brickbreaker?.[difficulty] ?? FALLBACK_PROGRESS;
}

function getStarsForBrick(difficulty: Difficulty, lives: number): number {
  const base =
    difficulty === 'extraHard' ? 4 : difficulty === 'hard' ? 3 : difficulty === 'normal' ? 2 : 1;
  return base + (lives >= 3 ? 1 : 0);
}

export function BrickBreakerGame({ difficulty, onBack }: BrickBreakerGameProps) {
  const progressMap = useGameStore((s) => s.progress) as unknown as Record<
    string,
    Partial<Record<Difficulty, DifficultyProgress>> | undefined
  >;
  const completeLevel = useGameStore((s) => s.completeLevel);
  const recordDefeat = useGameStore((s) => s.recordDefeat);

  const diffProgress = progressMap.brickbreaker?.[difficulty] ?? FALLBACK_PROGRESS;
  const [level, setLevel] = useState(diffProgress.level);
  const [pauseOverlay, setPauseOverlay] = useState<PauseOverlayMode>('none');
  const [hud, setHud] = useState(() => {
    const init = createBrickBreakerState(difficulty, diffProgress.level);
    return {
      score: 0,
      lives: init.lives,
      bricksLeft: init.bricks.length,
      wideSec: 0,
      laserSec: 0,
      status: init.status,
      earnedStars: 0,
      docked: true,
    };
  });

  const stateRef = useRef<BrickBreakerState>(
    createBrickBreakerState(difficulty, diffProgress.level),
  );
  const keysRef = useRef<{ left: boolean; right: boolean }>({ left: false, right: false });
  const awardedRef = useRef(false);
  const pauseRef = useRef<PauseOverlayMode>('none');
  const hudTimersRef = useRef({ wideSec: 0, laserSec: 0 });
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const scaleRef = useRef({ scale: 1, width: BRICK_WORLD_W, height: BRICK_WORLD_H });
  const loopRef = useRef<ReturnType<typeof createCanvasLoop> | null>(null);

  const syncHud = useCallback((st: BrickBreakerState, earnedStars = 0) => {
    const nextWide = Math.ceil(st.wideTimerSec);
    const nextLaser = Math.ceil(st.laserTimerSec);
    hudTimersRef.current = { wideSec: nextWide, laserSec: nextLaser };
    setHud((prev) => ({
      score: st.score,
      lives: st.lives,
      bricksLeft: st.bricks.length,
      wideSec: nextWide,
      laserSec: nextLaser,
      status: st.status,
      earnedStars: earnedStars > 0 ? earnedStars : prev.earnedStars,
      docked: st.balls.some((b) => b.docked),
    }));
  }, []);

  const resetGame = useCallback(
    (nextLevel: number) => {
      const fresh = createBrickBreakerState(difficulty, nextLevel);
      stateRef.current = fresh;
      awardedRef.current = false;
      setLevel(nextLevel);
      pauseRef.current = 'none';
      hudTimersRef.current = { wideSec: 0, laserSec: 0 };
      setPauseOverlay('none');
      loopRef.current?.setPaused(false);
      setHud({
        score: 0,
        lives: fresh.lives,
        bricksLeft: fresh.bricks.length,
        wideSec: 0,
        laserSec: 0,
        status: fresh.status,
        earnedStars: 0,
        docked: true,
      });
    },
    [difficulty],
  );

  const handlePauseChange = useCallback((next: PauseOverlayMode) => {
    pauseRef.current = next;
    setPauseOverlay(next);
    loopRef.current?.setPaused(next !== 'none');
  }, []);

  const handleLaunch = useCallback(() => {
    if (pauseRef.current !== 'none') return;
    const before = stateRef.current;
    if (!before.balls.some((b) => b.docked)) return;
    const after = launchBrickBall(before);
    stateRef.current = after;
    playFeel('tap');
    syncHud(after);
  }, [syncHud]);

  const handleNextLevel = useCallback(() => {
    const nextLevel = Math.max(level + 1, readBrickProgress(difficulty).level);
    resetGame(nextLevel);
  }, [difficulty, level, resetGame]);

  const renderCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const st = stateRef.current;
    const { scale } = scaleRef.current;

    ctx.save();
    ctx.scale(scale, scale);

    // Fundo arcade profundo
    const bg = ctx.createLinearGradient(0, 0, 0, BRICK_WORLD_H);
    bg.addColorStop(0, '#0B1222');
    bg.addColorStop(1, '#111C35');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, BRICK_WORLD_W, BRICK_WORLD_H);

    // Leve tremor em impactos fortes
    if (st.shakeTrauma > 0.02) {
      const mag = st.shakeTrauma * 3.5;
      ctx.translate(
        Math.sin(performance.now() * 0.09) * mag,
        Math.cos(performance.now() * 0.11) * mag,
      );
    }

    // Estrelas decorativas sutis
    ctx.fillStyle = 'rgba(226, 232, 240, 0.16)';
    for (let i = 0; i < 20; i += 1) {
      const sx = (i * 97 + 19) % BRICK_WORLD_W;
      const sy = (i * 131 + 29) % (BRICK_WORLD_H - 90);
      ctx.fillRect(sx, sy, 2, 2);
    }

    // Tijolos
    for (const b of st.bricks) {
      const baseColor =
        b.kind === 'bonus'
          ? '#FACC15'
          : b.kind === 'strong'
            ? '#94A3B8'
            : BRICK_PALETTE[b.colorIndex];

      ctx.save();
      ctx.fillStyle = baseColor;
      ctx.beginPath();
      ctx.roundRect(b.x, b.y, b.w, b.h, 5);
      ctx.fill();

      // Brilho superior
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.beginPath();
      ctx.roundRect(b.x + 2, b.y + 2, b.w - 4, b.h * 0.36, 3);
      ctx.fill();

      if (b.kind === 'strong') {
        ctx.strokeStyle = b.hp >= 3 ? '#F8FAFC' : b.hp === 2 ? '#CBD5E1' : '#475569';
        ctx.lineWidth = 1.6;
        ctx.strokeRect(b.x + 1, b.y + 1, b.w - 2, b.h - 2);
        // Trincas visuais quando já atingido
        if (b.hp < b.maxHp) {
          ctx.strokeStyle = 'rgba(15, 23, 42, 0.8)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(b.x + b.w * 0.3, b.y + 3);
          ctx.lineTo(b.x + b.w * 0.5, b.y + b.h * 0.55);
          ctx.lineTo(b.x + b.w * 0.72, b.y + b.h - 3);
          ctx.stroke();
        }
      } else if (b.kind === 'bonus') {
        ctx.fillStyle = '#713F12';
        ctx.font = '900 14px "Plus Jakarta Sans", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('+', b.x + b.w / 2, b.y + b.h / 2 + 0.5);
      }
      ctx.restore();
    }

    // Power-ups caindo
    for (const p of st.powerUps) {
      const style = POWERUP_COLORS[p.type];
      ctx.save();
      ctx.shadowColor = style.fill;
      ctx.shadowBlur = 10;
      ctx.fillStyle = style.fill;
      ctx.beginPath();
      ctx.arc(p.x, p.y, POWERUP_RADIUS + 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#0F172A';
      ctx.font = '900 13px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(style.label, p.x, p.y + 0.5);
      ctx.restore();
    }

    // Lasers
    ctx.fillStyle = '#FB7185';
    for (const l of st.lasers) {
      ctx.save();
      ctx.shadowColor = '#F43F5E';
      ctx.shadowBlur = 8;
      ctx.fillRect(l.x - 2, l.y - 9, 4, 14);
      ctx.restore();
    }

    // Raquete
    const px = st.paddleX - st.paddleWidth / 2;
    const py = PADDLE_Y - PADDLE_H / 2;
    ctx.save();
    ctx.shadowColor = st.laserTimerSec > 0 ? '#F43F5E' : st.wideTimerSec > 0 ? '#34D399' : '#38BDF8';
    ctx.shadowBlur = 12;
    const padGrad = ctx.createLinearGradient(px, py, px, py + PADDLE_H);
    padGrad.addColorStop(0, st.wideTimerSec > 0 ? '#6EE7B7' : '#7DD3FC');
    padGrad.addColorStop(1, st.wideTimerSec > 0 ? '#059669' : '#0284C7');
    ctx.fillStyle = padGrad;
    ctx.beginPath();
    ctx.roundRect(px, py, st.paddleWidth, PADDLE_H, 7);
    ctx.fill();
    ctx.shadowBlur = 0;

    // Canhões laser laterais quando ativo
    if (st.laserTimerSec > 0) {
      const off = st.paddleWidth * 0.36;
      ctx.fillStyle = '#FB7185';
      ctx.fillRect(st.paddleX - off - 3, py - 6, 6, 8);
      ctx.fillRect(st.paddleX + off - 3, py - 6, 6, 8);
    }
    ctx.restore();

    // Bolas
    for (const ball of st.balls) {
      ctx.save();
      ctx.shadowColor = '#F8FAFC';
      ctx.shadowBlur = 10;
      ctx.fillStyle = '#F8FAFC';
      ctx.beginPath();
      ctx.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#BAE6FD';
      ctx.beginPath();
      ctx.arc(ball.x - 2, ball.y - 2, ball.radius * 0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Partículas
    for (const pt of st.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
      ctx.restore();
    }

    // Banner de lançamento inicial
    if (st.status === 'ready') {
      ctx.save();
      ctx.fillStyle = 'rgba(2, 6, 23, 0.56)';
      ctx.beginPath();
      ctx.roundRect(62, BRICK_WORLD_H * 0.68, BRICK_WORLD_W - 124, 42, 14);
      ctx.fill();
      ctx.fillStyle = '#F8FAFC';
      ctx.font = '800 13px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('Toque ou Espaço para lançar', BRICK_WORLD_W / 2, BRICK_WORLD_H * 0.68 + 21);
      ctx.restore();
    }

    ctx.restore();
  }, []);

  // Redimensionamento nítido DPR <= 2
  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const updateSize = () => {
      const rect = container.getBoundingClientRect();
      if (rect.width < 10 || rect.height < 10) return;
      const aspect = BRICK_WORLD_W / BRICK_WORLD_H;
      let w = rect.width;
      let h = w / aspect;
      if (h > rect.height) {
        h = rect.height;
        w = h * aspect;
      }
      const synced = syncCanvasDpr(canvas, Math.floor(w), Math.floor(h), 2);
      scaleRef.current = {
        scale: synced.width / BRICK_WORLD_W,
        width: synced.width,
        height: synced.height,
      };
      renderCanvas();
    };

    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(container);
    return () => ro.disconnect();
  }, [renderCanvas]);

  // Loop 60fps
  useEffect(() => {
    const loop = createCanvasLoop({
      maxDtSec: 0.05,
      onUpdate: (dt) => {
        const inputDir = (keysRef.current.right ? 1 : 0) - (keysRef.current.left ? 1 : 0);
        const { state: next, events } = stepBrickBreaker(stateRef.current, dt, inputDir);
        stateRef.current = next;

        if (events.powerUpCollected) playFeel('combo');
        else if (events.brickBroken) playFeel('drop');
        else if (events.paddleHit || events.brickHit) playFeel('tap');

        if (events.lifeLost && !events.gameOver) {
          playFeel('error');
        }

        if (events.won && !awardedRef.current) {
          awardedRef.current = true;
          const stars = getStarsForBrick(difficulty, next.lives);
          playFeel('victory');
          if ((useGameStore.getState().progress as unknown as Record<string, unknown>).brickbreaker) {
            completeLevel('brickbreaker' as never, difficulty, stars, next.score);
          }
          syncHud(next, stars);
          return;
        }

        if (events.gameOver) {
          playFeel('error');
          recordDefeat();
          syncHud(next);
          return;
        }

        if (
          events.brickBroken ||
          events.brickHit ||
          events.powerUpCollected ||
          events.lifeLost ||
          Math.ceil(next.wideTimerSec) !== hudTimersRef.current.wideSec ||
          Math.ceil(next.laserTimerSec) !== hudTimersRef.current.laserSec
        ) {
          syncHud(next);
        }
      },
      onRender: renderCanvas,
    });

    loopRef.current = loop;
    loop.setPaused(pauseRef.current !== 'none');
    loop.start();
    return () => {
      loop.stop();
      loopRef.current = null;
    };
  }, [completeLevel, difficulty, recordDefeat, renderCanvas, syncHud]);

  // Pausa automática ao ocultar aba
  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden && stateRef.current.status === 'playing' && pauseRef.current === 'none') {
        handlePauseChange('paused');
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [handlePauseChange]);

  // Teclado
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'arrowleft' || k === 'a') keysRef.current.left = true;
      else if (k === 'arrowright' || k === 'd') keysRef.current.right = true;
      else if (k === ' ' || k === 'arrowup' || k === 'w') {
        e.preventDefault();
        handleLaunch();
      } else if (k === 'p' || k === 'escape') {
        if (stateRef.current.status === 'playing') {
          handlePauseChange(pauseRef.current === 'paused' ? 'none' : 'paused');
        }
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'arrowleft' || k === 'a') keysRef.current.left = false;
      else if (k === 'arrowright' || k === 'd') keysRef.current.right = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [handleLaunch, handlePauseChange]);

  const movePaddleToClientX = (clientX: number) => {
    if (pauseRef.current !== 'none') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0) return;
    const worldX = ((clientX - rect.left) / rect.width) * BRICK_WORLD_W;
    stateRef.current = moveBrickPaddle(stateRef.current, worldX);
  };

  const bestScore = Math.max(diffProgress.bestScore, hud.score);

  return (
    <GameBackdrop backgroundUrl="/backgrounds/arrows-bg.webp">
      <div className="flex h-full w-full flex-col overflow-x-hidden">
        <GameHud
          title="Quebra-Blocos"
          levelLabel={`Fase ${level} • ${hud.bricksLeft} blocos`}
          difficulty={difficulty}
          difficultyLabelOverride={getDifficultyLabelForGame('brickbreaker' as never, difficulty)}
          paused={pauseOverlay === 'paused'}
          onBack={onBack}
          onPause={() => handlePauseChange(pauseOverlay === 'paused' ? 'none' : 'paused')}
          onSurrender={() => handlePauseChange('confirm_surrender')}
          onRestart={() => resetGame(level)}
        />

        {/* Barra de status e power-ups ativos */}
        <div className="mx-auto flex w-full max-w-md shrink-0 items-center justify-between gap-2 px-3 pt-2">
          <div className="milkfed-card flex min-w-0 flex-1 items-center justify-between gap-2 rounded-2xl border px-3 py-1.5 shadow-xs">
            <div className="min-w-0">
              <div className="milkfed-text-secondary text-[13px] font-bold uppercase leading-tight">Pontos</div>
              <div className="milkfed-text-primary font-mono text-base font-black tabular-nums leading-tight sm:text-lg">
                {hud.score}
              </div>
            </div>

            <div className="flex items-center gap-1" aria-label={`${hud.lives} vidas restantes`}>
              {[0, 1, 2].map((i) => (
                <Heart
                  key={i}
                  className={`h-5 w-5 ${
                    i < hud.lives
                      ? 'fill-rose-500 text-rose-500'
                      : 'text-[var(--border-subtle)]'
                  }`}
                />
              ))}
            </div>

            <div className="min-w-0 text-right">
              <div className="milkfed-text-secondary text-[13px] font-bold uppercase leading-tight">Recorde</div>
              <div className="milkfed-text-primary font-mono text-base font-black tabular-nums leading-tight sm:text-lg">
                {bestScore}
              </div>
            </div>
          </div>

          {(hud.wideSec > 0 || hud.laserSec > 0) && (
            <div className="flex shrink-0 items-center gap-1">
              {hud.wideSec > 0 && (
                <span className="inline-flex items-center gap-1 rounded-xl bg-emerald-500 px-2.5 py-1.5 font-mono text-sm font-black tabular-nums text-white">
                  <Maximize2 className="h-3.5 w-3.5" />
                  {hud.wideSec}s
                </span>
              )}
              {hud.laserSec > 0 && (
                <span className="inline-flex items-center gap-1 rounded-xl bg-rose-500 px-2.5 py-1.5 font-mono text-sm font-black tabular-nums text-white">
                  <Zap className="h-3.5 w-3.5" />
                  {hud.laserSec}s
                </span>
              )}
            </div>
          )}
        </div>

        {/* Arena principal */}
        <main
          ref={containerRef}
          className="flex min-h-0 flex-1 items-center justify-center px-3 py-2"
        >
          <canvas
            ref={canvasRef}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              movePaddleToClientX(e.clientX);
              if (stateRef.current.balls.some((b) => b.docked)) {
                handleLaunch();
              }
            }}
            onPointerMove={(e) => {
              if (e.buttons > 0 || e.pointerType === 'mouse') {
                movePaddleToClientX(e.clientX);
              }
            }}
            aria-label="Arena do Quebra-Blocos"
            className="touch-none rounded-3xl border-2 border-white/20 shadow-2xl select-none"
          />
        </main>

        {/* Botão de lançamento rápido em dispositivos touch */}
        <div className="pb-safe flex min-h-12 shrink-0 items-center justify-center px-3 pb-2">
          {hud.docked && hud.status === 'ready' ? (
            <button
              type="button"
              onClick={handleLaunch}
              className="arcade-btn-3d flex min-h-[44px] items-center gap-2 rounded-2xl border-b-sky-800 bg-sky-500 px-6 py-2 text-sm font-black text-white shadow-md"
            >
              <Play className="h-4 w-4 fill-white" />
              <span>Lançar Bola</span>
            </button>
          ) : (
            <div className="milkfed-card milkfed-text-secondary inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-[13px] font-extrabold sm:text-sm">
              <Sparkles className="h-4 w-4 shrink-0 text-amber-400" />
              <span>Arraste a raquete e colete bônus</span>
            </div>
          )}
        </div>
      </div>

      <GameResultModal
        open={hud.status === 'victory'}
        won
        title="Fase Limpa!"
        subtitle={`Todos os blocos da Fase ${level} foram destruídos.`}
        stars={hud.earnedStars}
        stats={[
          { label: 'Pontos', value: hud.score },
          { label: 'Vidas', value: hud.lives },
          { label: 'Fase', value: level },
          { label: 'Recorde', value: bestScore },
        ]}
        onNextLevel={handleNextLevel}
        onRetry={() => resetGame(level)}
        onBackToMenu={onBack}
      />

      <GameResultModal
        open={hud.status === 'gameover'}
        won={false}
        title="Sem Vidas"
        subtitle={`Faltaram ${hud.bricksLeft} blocos para concluir a fase.`}
        stats={[
          { label: 'Pontos', value: hud.score },
          { label: 'Restantes', value: hud.bricksLeft },
          { label: 'Fase', value: level },
          { label: 'Recorde', value: bestScore },
        ]}
        onRetry={() => resetGame(level)}
        onBackToMenu={onBack}
      />

      <GamePauseModal
        mode={pauseOverlay}
        gameTitle="Quebra-Blocos"
        onResume={() => handlePauseChange('none')}
        onRestart={() => resetGame(level)}
        onRequestSurrender={() => handlePauseChange('confirm_surrender')}
        onConfirmSurrender={() => {
          recordDefeat();
          onBack();
        }}
      />
    </GameBackdrop>
  );
}
