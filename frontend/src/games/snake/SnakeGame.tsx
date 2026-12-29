import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Home,
  Play,
  RotateCcw,
  Sparkles,
  Trophy,
  Zap,
} from 'lucide-react';
import { getDifficultyLabelForGame, type Difficulty, type DifficultyProgress } from '../../types/game';
import { useGameStore } from '../../store/useGameStore';
import { GameBackdrop } from '../../components/GameBackdrop';
import { GameHud } from '../../components/GameHud';
import { GamePauseModal, type PauseOverlayMode } from '../../components/GamePauseModal';
import { GameResultModal } from '../../components/GameResultModal';
import { audioEngine } from '../../utils/audio';
import { playFeel } from '../shared/gameFeel';
import { createCanvasLoop, syncCanvasDpr } from '../shared/canvasLoop';
import {
  advanceSnakeTime,
  continueSnakeEndless,
  createSnakeState,
  enqueueSnakeDirection,
  type SnakeArenaMode,
  type SnakeDirection,
  type SnakeState,
} from './engine';

interface SnakeGameProps {
  difficulty: Difficulty;
  onBack: () => void;
}

const ARENA_LABELS: Record<SnakeArenaMode, string> = {
  classic: 'Clássica',
  portal: 'Portal',
  turbo: 'Turbo',
};

const FALLBACK_PROGRESS: DifficultyProgress = {
  level: 1,
  wins: 0,
  stars: 0,
  bestScore: 0,
};

function readSnakeProgress(difficulty: Difficulty): DifficultyProgress {
  const map = useGameStore.getState().progress as unknown as Record<
    string,
    Partial<Record<Difficulty, DifficultyProgress>> | undefined
  >;
  return map.snake?.[difficulty] ?? FALLBACK_PROGRESS;
}

function getStarsForSnake(difficulty: Difficulty, goldenEaten: number): number {
  const base =
    difficulty === 'extraHard' ? 4 : difficulty === 'hard' ? 3 : difficulty === 'normal' ? 2 : 1;
  return base + (goldenEaten > 0 ? 1 : 0);
}

export function SnakeGame({ difficulty, onBack }: SnakeGameProps) {
  const arenaPref = useGameStore((s) =>
    s.getGamePref<SnakeArenaMode>('snake' as never, 'arena', 'classic'),
  );
  const arenaMode: SnakeArenaMode =
    arenaPref === 'portal' || arenaPref === 'turbo' ? arenaPref : 'classic';

  const progressMap = useGameStore((s) => s.progress) as unknown as Record<
    string,
    Partial<Record<Difficulty, DifficultyProgress>> | undefined
  >;
  const completeLevel = useGameStore((s) => s.completeLevel);
  const recordDefeat = useGameStore((s) => s.recordDefeat);

  const diffProgress = progressMap.snake?.[difficulty] ?? FALLBACK_PROGRESS;
  const [level, setLevel] = useState(diffProgress.level);
  const [pauseOverlay, setPauseOverlay] = useState<PauseOverlayMode>('none');
  const [hud, setHud] = useState(() => {
    const init = createSnakeState(difficulty, arenaMode, diffProgress.level);
    return {
      score: 0,
      apples: 0,
      targetApples: init.targetApples,
      combo: 0,
      goldenEaten: 0,
      status: init.status,
      endless: false,
      hitReason: init.hitReason,
      earnedStars: 0,
    };
  });

  const stateRef = useRef<SnakeState>(
    createSnakeState(difficulty, arenaMode, diffProgress.level),
  );
  const awardedRef = useRef(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasSizeRef = useRef({ width: 336, height: 384 });
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);
  const pauseRef = useRef<PauseOverlayMode>('none');
  const pulseRef = useRef(0);
  const loopRef = useRef<ReturnType<typeof createCanvasLoop> | null>(null);

  const syncHud = useCallback((st: SnakeState, earnedStars = 0) => {
    setHud((prev) => ({
      score: st.score,
      apples: st.applesEaten,
      targetApples: st.targetApples,
      combo: st.comboCount,
      goldenEaten: st.goldenEaten,
      status: st.status,
      endless: st.endlessMode,
      hitReason: st.hitReason,
      earnedStars: earnedStars > 0 ? earnedStars : prev.earnedStars,
    }));
  }, []);

  const resetGame = useCallback(
    (nextLevel: number) => {
      const fresh = createSnakeState(difficulty, arenaMode, nextLevel);
      stateRef.current = fresh;
      awardedRef.current = false;
      setLevel(nextLevel);
      setPauseOverlay('none');
      pauseRef.current = 'none';
      loopRef.current?.setPaused(false);
      setHud({
        score: 0,
        apples: 0,
        targetApples: fresh.targetApples,
        combo: 0,
        goldenEaten: 0,
        status: fresh.status,
        endless: false,
        hitReason: null,
        earnedStars: 0,
      });
    },
    [arenaMode, difficulty],
  );

  // Recria se o usuário trocar o modo de arena no painel
  const prevArenaRef = useRef(arenaMode);
  useEffect(() => {
    if (prevArenaRef.current !== arenaMode) {
      prevArenaRef.current = arenaMode;
      resetGame(level);
    }
  }, [arenaMode, level, resetGame]);

  const queueDirection = useCallback(
    (dir: SnakeDirection) => {
      if (pauseRef.current !== 'none') return;
      const before = stateRef.current;
      if (before.status === 'gameover' || before.status === 'victory') return;
      const after = enqueueSnakeDirection(before, dir);
      if (after !== before) {
        stateRef.current = after;
        playFeel('tap');
        if (before.status === 'ready' && after.status === 'playing') {
          syncHud(after);
        }
      }
    },
    [syncHud],
  );

  const handleContinueEndless = useCallback(() => {
    const next = continueSnakeEndless(stateRef.current);
    stateRef.current = next;
    playFeel('select');
    syncHud(next);
  }, [syncHud]);

  const handleNextLevel = useCallback(() => {
    const nextLevel = Math.max(level + 1, readSnakeProgress(difficulty).level);
    resetGame(nextLevel);
  }, [difficulty, level, resetGame]);

  const handlePauseChange = useCallback((next: PauseOverlayMode) => {
    pauseRef.current = next;
    setPauseOverlay(next);
    loopRef.current?.setPaused(next !== 'none');
  }, []);

  const renderCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const st = stateRef.current;
    const { width, height } = canvasSizeRef.current;
    const cellW = width / st.cols;
    const cellH = height / st.rows;
    const cell = Math.min(cellW, cellH);

    // Fundo neon escuro de alto contraste
    const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
    bgGrad.addColorStop(0, '#07111F');
    bgGrad.addColorStop(1, '#0B1A2E');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    // Grade sutil estilo tabuleiro xadrez
    for (let y = 0; y < st.rows; y += 1) {
      for (let x = 0; x < st.cols; x += 1) {
        if ((x + y) % 2 === 0) {
          ctx.fillStyle = 'rgba(148, 163, 184, 0.055)';
          ctx.fillRect(x * cellW, y * cellH, cellW, cellH);
        }
      }
    }

    // Moldura luminosa diferenciada no modo Portal
    if (st.arenaMode === 'portal') {
      ctx.save();
      ctx.strokeStyle = 'rgba(34, 211, 238, 0.72)';
      ctx.lineWidth = 4;
      ctx.setLineDash([10, 8]);
      ctx.lineDashOffset = -pulseRef.current * 18;
      ctx.strokeRect(2, 2, width - 4, height - 4);
      ctx.restore();
    } else if (st.arenaMode === 'turbo') {
      ctx.save();
      ctx.strokeStyle = 'rgba(249, 115, 22, 0.75)';
      ctx.lineWidth = 3;
      ctx.strokeRect(1.5, 1.5, width - 3, height - 3);
      ctx.restore();
    }

    // Maçã normal
    const pulse = 1 + Math.sin(pulseRef.current * 6) * 0.08;
    const fx = (st.food.x + 0.5) * cellW;
    const fy = (st.food.y + 0.5) * cellH;
    const fr = cell * 0.36 * pulse;
    ctx.save();
    ctx.shadowColor = '#FB7185';
    ctx.shadowBlur = 12;
    ctx.fillStyle = '#F43F5E';
    ctx.beginPath();
    ctx.arc(fx, fy, fr, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.beginPath();
    ctx.arc(fx - fr * 0.32, fy - fr * 0.32, fr * 0.25, 0, Math.PI * 2);
    ctx.fill();
    // Folha verde
    ctx.fillStyle = '#4ADE80';
    ctx.beginPath();
    ctx.ellipse(fx + fr * 0.22, fy - fr * 0.85, fr * 0.32, fr * 0.16, -0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Maçã dourada bônus
    if (st.goldenApple) {
      const gx = (st.goldenApple.pos.x + 0.5) * cellW;
      const gy = (st.goldenApple.pos.y + 0.5) * cellH;
      const ttlRatio = Math.max(0, st.goldenApple.ttlSec / st.goldenApple.maxTtlSec);
      const blink = st.goldenApple.ttlSec < 2 && Math.floor(pulseRef.current * 10) % 2 === 0;
      if (!blink) {
        const gr = cell * 0.4 * (1 + Math.sin(pulseRef.current * 9) * 0.1);
        ctx.save();
        ctx.shadowColor = '#FACC15';
        ctx.shadowBlur = 16;
        ctx.fillStyle = '#FACC15';
        ctx.beginPath();
        ctx.arc(gx, gy, gr, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = 'rgba(254, 240, 138, 0.9)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(gx, gy, gr + 3.5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ttlRatio);
        ctx.stroke();
        ctx.restore();
      }
    }

    // Interpolação suave dos segmentos da cobrinha
    const stepDuration = 1 / Math.max(1, st.stepsPerSec);
    const alpha =
      st.status === 'playing'
        ? Math.max(0, Math.min(1, st.stepAccumulator / stepDuration))
        : 1;

    const getInterpPoint = (idx: number): { x: number; y: number } => {
      const curr = st.body[idx];
      const prev = st.prevBody[Math.min(idx, st.prevBody.length - 1)] ?? curr;
      const dx = curr.x - prev.x;
      const dy = curr.y - prev.y;
      // Evita deslizar pela arena inteira ao atravessar um portal
      if (Math.abs(dx) > 1.5 || Math.abs(dy) > 1.5) {
        return { x: (curr.x + 0.5) * cellW, y: (curr.y + 0.5) * cellH };
      }
      return {
        x: (prev.x + dx * alpha + 0.5) * cellW,
        y: (prev.y + dy * alpha + 0.5) * cellH,
      };
    };

    // Desenha corpo do rabo para a cabeça
    const headColor = st.arenaMode === 'turbo' ? '#FB923C' : st.arenaMode === 'portal' ? '#22D3EE' : '#34D399';
    const tailColor = st.arenaMode === 'turbo' ? '#EA580C' : st.arenaMode === 'portal' ? '#0284C7' : '#059669';

    for (let i = st.body.length - 1; i >= 0; i -= 1) {
      const pt = getInterpPoint(i);
      const isHead = i === 0;
      const t = i / Math.max(1, st.body.length - 1);
      const r = cell * (isHead ? 0.45 : Math.max(0.28, 0.42 - t * 0.12));

      ctx.save();
      if (isHead) {
        ctx.shadowColor = headColor;
        ctx.shadowBlur = 12;
      }
      ctx.fillStyle = isHead ? headColor : i % 2 === 0 ? headColor : tailColor;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      if (isHead) {
        // Olhos orientados pela direção atual
        const dirVec =
          st.direction === 'up'
            ? { x: 0, y: -1 }
            : st.direction === 'down'
              ? { x: 0, y: 1 }
              : st.direction === 'left'
                ? { x: -1, y: 0 }
                : { x: 1, y: 0 };
        const perp = { x: -dirVec.y, y: dirVec.x };
        const eyeDist = r * 0.42;
        const eyeForward = r * 0.28;
        for (const side of [-1, 1]) {
          const ex = pt.x + dirVec.x * eyeForward + perp.x * eyeDist * side;
          const ey = pt.y + dirVec.y * eyeForward + perp.y * eyeDist * side;
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.arc(ex, ey, Math.max(2, r * 0.24), 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#0F172A';
          ctx.beginPath();
          ctx.arc(ex + dirVec.x * 1.1, ey + dirVec.y * 1.1, Math.max(1.1, r * 0.12), 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Dica inicial limpa sobre a arena
    if (st.status === 'ready') {
      ctx.save();
      ctx.fillStyle = 'rgba(2, 6, 23, 0.48)';
      const boxW = Math.min(228, width - 36);
      const boxH = 44;
      const bx = (width - boxW) / 2;
      const by = height * 0.72;
      ctx.beginPath();
      ctx.roundRect(bx, by, boxW, boxH, 14);
      ctx.fill();
      ctx.fillStyle = '#F8FAFC';
      ctx.font = '800 13px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('Deslize ou toque em uma direção', width / 2, by + boxH / 2);
      ctx.restore();
    }
  }, []);

  // Sincronização responsiva do canvas com DPR <= 2
  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const updateSize = () => {
      const rect = container.getBoundingClientRect();
      const viewportW = typeof window !== 'undefined' ? window.innerWidth : rect.width;
      const style = typeof window !== 'undefined' ? window.getComputedStyle(container) : null;
      const padX = style ? parseFloat(style.paddingLeft) + parseFloat(style.paddingRight) : 24;
      const padY = style ? parseFloat(style.paddingTop) + parseFloat(style.paddingBottom) : 16;

      // Garante que o canvas encolha ao redimensionar 1280→390 sem estourar o viewport
      const availW = Math.min(Math.max(0, container.clientWidth - padX), Math.max(0, viewportW - 24));
      const availH = Math.max(0, rect.height - padY);
      if (availW < 10 || availH < 10) return;

      const st = stateRef.current;
      const aspect = st.cols / st.rows;
      let w = availW;
      let h = w / aspect;
      if (h > availH) {
        h = availH;
        w = h * aspect;
      }
      w = Math.min(w, availW);
      const synced = syncCanvasDpr(canvas, Math.floor(w), Math.floor(h), 2);
      canvasSizeRef.current = { width: synced.width, height: synced.height };
      renderCanvas();
    };

    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(container);
    window.addEventListener('resize', updateSize);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', updateSize);
    };
  }, [renderCanvas, difficulty]);

  // Loop 60fps
  useEffect(() => {
    const loop = createCanvasLoop({
      maxDtSec: 0.05,
      onUpdate: (dt) => {
        pulseRef.current += dt;
        const prev = stateRef.current;
        if (prev.status !== 'playing') return;

        const { state: next, events } = advanceSnakeTime(prev, dt);
        stateRef.current = next;

        if (events.ateGolden) {
          playFeel('combo');
        } else if (events.ateApple) {
          playFeel('tap');
        }

        if (events.reachedVictory && !awardedRef.current) {
          awardedRef.current = true;
          const stars = getStarsForSnake(difficulty, next.goldenEaten);
          playFeel('victory');
          if ((useGameStore.getState().progress as unknown as Record<string, unknown>).snake) {
            completeLevel('snake' as never, difficulty, stars, next.score);
          }
          syncHud(next, stars);
          return;
        }

        if (events.hitWall || events.hitSelf) {
          playFeel('error');
          if (!next.victoryReached) {
            recordDefeat();
          }
          syncHud(next);
          return;
        }

        if (
          events.ateApple ||
          events.ateGolden ||
          prev.comboCount !== next.comboCount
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

  // Pausa automática quando aba perde foco
  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden && stateRef.current.status === 'playing' && pauseRef.current === 'none') {
        handlePauseChange('paused');
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [handlePauseChange]);

  // Controles de teclado
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'arrowup' || k === 'w') {
        e.preventDefault();
        queueDirection('up');
      } else if (k === 'arrowdown' || k === 's') {
        e.preventDefault();
        queueDirection('down');
      } else if (k === 'arrowleft' || k === 'a') {
        e.preventDefault();
        queueDirection('left');
      } else if (k === 'arrowright' || k === 'd') {
        e.preventDefault();
        queueDirection('right');
      } else if (k === 'p' || k === 'escape') {
        if (stateRef.current.status === 'playing') {
          handlePauseChange(pauseRef.current === 'paused' ? 'none' : 'paused');
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handlePauseChange, queueDirection]);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    swipeStartRef.current = { x: e.clientX, y: e.clientY };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const start = swipeStartRef.current;
    if (!start) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    if (Math.hypot(dx, dy) < 20) return;

    if (Math.abs(dx) > Math.abs(dy)) {
      queueDirection(dx > 0 ? 'right' : 'left');
    } else {
      queueDirection(dy > 0 ? 'down' : 'up');
    }
    swipeStartRef.current = { x: e.clientX, y: e.clientY };
  };

  const handlePointerUp = () => {
    swipeStartRef.current = null;
  };

  const bestScore = Math.max(diffProgress.bestScore, hud.score);
  const goalProgressPct = Math.min(100, Math.round((hud.apples / Math.max(1, hud.targetApples)) * 100));

  return (
    <GameBackdrop backgroundUrl="/backgrounds/colorsort-bg.webp">
      <div className="flex h-full w-full flex-col overflow-x-hidden">
        <GameHud
          title="Cobrinha Neon"
          levelLabel={`Nível ${level} • Arena ${ARENA_LABELS[arenaMode]}`}
          difficulty={difficulty}
          difficultyLabelOverride={getDifficultyLabelForGame('snake' as never, difficulty)}
          paused={pauseOverlay === 'paused'}
          onBack={onBack}
          onPause={() => handlePauseChange(pauseOverlay === 'paused' ? 'none' : 'paused')}
          onSurrender={() => handlePauseChange('confirm_surrender')}
          onRestart={() => resetGame(level)}
        />

        {/* Faixa de placar compacta */}
        <div className="mx-auto flex w-full max-w-md shrink-0 items-center justify-between gap-2 px-3 pt-2">
          <div className="milkfed-card flex min-w-0 flex-1 items-center justify-between gap-2 rounded-2xl border px-3 py-1.5 shadow-xs">
            <div className="min-w-0">
              <div className="milkfed-text-secondary text-[13px] font-bold uppercase tracking-wide leading-tight">
                Pontos
              </div>
              <div className="milkfed-text-primary font-mono text-base font-black tabular-nums leading-tight sm:text-lg">
                {hud.score}
              </div>
            </div>

            <div className="h-8 w-px bg-[var(--border-subtle)]" />

            <div className="min-w-0 text-center">
              <div className="milkfed-text-secondary text-[13px] font-bold uppercase tracking-wide leading-tight">
                {hud.endless ? 'Maçãs' : 'Meta'}
              </div>
              <div className="milkfed-text-primary font-mono text-base font-black tabular-nums leading-tight sm:text-lg">
                {hud.endless ? hud.apples : `${Math.min(hud.apples, hud.targetApples)}/${hud.targetApples}`}
              </div>
            </div>

            <div className="h-8 w-px bg-[var(--border-subtle)]" />

            <div className="min-w-0 text-right">
              <div className="milkfed-text-secondary text-[13px] font-bold uppercase tracking-wide leading-tight">
                Recorde
              </div>
              <div className="milkfed-text-primary font-mono text-base font-black tabular-nums leading-tight sm:text-lg">
                {bestScore}
              </div>
            </div>
          </div>

          {hud.combo > 1 && (
            <div className="flex shrink-0 items-center gap-1 rounded-2xl bg-amber-400 px-2.5 py-2 font-mono text-sm font-black tabular-nums text-amber-950 shadow-sm">
              <Zap className="h-4 w-4" />
              <span>{hud.combo}x</span>
            </div>
          )}
        </div>

        {/* Barra de progresso da meta */}
        {!hud.endless && (
          <div className="mx-auto mt-1.5 w-full max-w-md shrink-0 px-3">
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-900/35">
              <div
                className="h-full rounded-full bg-emerald-400 transition-all duration-200"
                style={{ width: `${goalProgressPct}%` }}
              />
            </div>
          </div>
        )}

        {/* Área principal do Canvas */}
        <main
          ref={containerRef}
          className="flex min-h-0 min-w-0 max-w-full flex-1 items-center justify-center overflow-hidden px-3 py-2"
        >
          <canvas
            ref={canvasRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            aria-label="Arena da Cobrinha Neon"
            className="max-w-full max-h-full touch-none rounded-3xl border-2 border-white/20 shadow-2xl select-none"
          />
        </main>

        {/* D-Pad tátil compacto (alvos >= 48px) */}
        <div className="pb-safe flex shrink-0 justify-center px-3 pb-2.5">
          <div className="grid grid-cols-3 gap-1.5">
            <div />
            <button
              type="button"
              aria-label="Mover para cima"
              onPointerDown={(e) => {
                e.preventDefault();
                queueDirection('up');
              }}
              className="milkfed-card milkfed-text-primary flex h-12 w-14 items-center justify-center rounded-2xl border border-b-2 shadow-sm active:translate-y-0.5 active:scale-95"
            >
              <ArrowUp className="h-5 w-5" />
            </button>
            <div />
            <button
              type="button"
              aria-label="Mover para esquerda"
              onPointerDown={(e) => {
                e.preventDefault();
                queueDirection('left');
              }}
              className="milkfed-card milkfed-text-primary flex h-12 w-14 items-center justify-center rounded-2xl border border-b-2 shadow-sm active:translate-y-0.5 active:scale-95"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              aria-label="Mover para baixo"
              onPointerDown={(e) => {
                e.preventDefault();
                queueDirection('down');
              }}
              className="milkfed-card milkfed-text-primary flex h-12 w-14 items-center justify-center rounded-2xl border border-b-2 shadow-sm active:translate-y-0.5 active:scale-95"
            >
              <ArrowDown className="h-5 w-5" />
            </button>
            <button
              type="button"
              aria-label="Mover para direita"
              onPointerDown={(e) => {
                e.preventDefault();
                queueDirection('right');
              }}
              className="milkfed-card milkfed-text-primary flex h-12 w-14 items-center justify-center rounded-2xl border border-b-2 shadow-sm active:translate-y-0.5 active:scale-95"
            >
              <ArrowRight className="h-5 w-5" />
            </button>
          </div>
        </div>
      </div>

      {/* Overlay de Vitória com opção de Continuar Jogando ou Avançar Nível */}
      {hud.status === 'victory' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs">
          <div className="milkfed-card arcade-card-shadow w-full max-w-sm rounded-3xl border p-5 text-center ring-1 ring-amber-400/60">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-500 text-white shadow-md">
              <Trophy className="h-7 w-7" />
            </div>
            <h2 className="milkfed-text-primary mt-3 text-2xl font-black">Meta Atingida!</h2>
            <p className="milkfed-text-secondary mt-1 text-sm font-semibold">
              Você coletou {hud.apples} maçãs na Arena {ARENA_LABELS[arenaMode]}.
            </p>
            <div className="mt-2.5 inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3.5 py-1 text-sm font-black text-amber-900 dark:bg-amber-950/70 dark:text-amber-300">
              <Sparkles className="h-4 w-4" />
              <span>+{hud.earnedStars} Estrelas conquistadas</span>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2">
              <div className="milkfed-muted rounded-2xl border p-2.5">
                <div className="milkfed-text-secondary text-sm font-bold">Pontos</div>
                <div className="milkfed-text-primary font-mono text-base font-black tabular-nums">{hud.score}</div>
              </div>
              <div className="milkfed-muted rounded-2xl border p-2.5">
                <div className="milkfed-text-secondary text-sm font-bold">Douradas</div>
                <div className="milkfed-text-primary font-mono text-base font-black tabular-nums">{hud.goldenEaten}</div>
              </div>
            </div>

            <div className="mt-4 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => {
                  audioEngine.playTap();
                  handleNextLevel();
                }}
                className="arcade-btn-3d flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl border-b-[#C2410C] bg-[#FF6B00] px-4 py-3 text-base font-black text-white shadow-md"
              >
                <Trophy className="h-4.5 w-4.5" />
                <span>Próximo Nível</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  audioEngine.playTap();
                  handleContinueEndless();
                }}
                className="arcade-btn-3d flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border-b-emerald-800 bg-emerald-600 px-4 py-2.5 text-sm font-black text-white shadow-sm"
              >
                <Play className="h-4 w-4 fill-white" />
                <span>Continuar Jogando</span>
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    audioEngine.playTap();
                    resetGame(level);
                  }}
                  className="milkfed-elevated milkfed-text-primary flex min-h-[46px] items-center justify-center gap-1.5 rounded-2xl border border-b-2 px-3 py-2 text-sm font-black"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>Rejogar</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    audioEngine.playTap();
                    onBack();
                  }}
                  className="milkfed-elevated milkfed-text-primary flex min-h-[46px] items-center justify-center gap-1.5 rounded-2xl border border-b-2 px-3 py-2 text-sm font-black"
                >
                  <Home className="h-4 w-4" />
                  <span>Menu</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <GameResultModal
        open={hud.status === 'gameover'}
        won={false}
        title="Fim de Jogo"
        subtitle={
          hud.hitReason === 'wall'
            ? 'Você encostou na borda da arena.'
            : 'Você encostou no próprio corpo.'
        }
        stats={[
          { label: 'Pontos', value: hud.score },
          { label: 'Maçãs', value: hud.apples },
          { label: 'Douradas', value: hud.goldenEaten },
          { label: 'Recorde', value: bestScore },
        ]}
        onRetry={() => resetGame(level)}
        onBackToMenu={onBack}
      />

      <GamePauseModal
        mode={pauseOverlay}
        gameTitle="Cobrinha Neon"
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
