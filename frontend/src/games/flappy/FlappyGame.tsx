import { useCallback, useEffect, useRef, useState } from 'react';
import { Award, Home, Play, RotateCcw, Sparkles, Trophy } from 'lucide-react';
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
  BIRD_RADIUS,
  BIRD_X,
  continueFlappyEndless,
  createFlappyState,
  flapBird,
  FLAPPY_GROUND_Y,
  FLAPPY_WORLD_H,
  FLAPPY_WORLD_W,
  getFlappyMedal,
  getFlappyMedalLabel,
  PIPE_WIDTH,
  stepFlappy,
  type FlappyState,
} from './engine';

interface FlappyGameProps {
  difficulty: Difficulty;
  onBack: () => void;
}

const FALLBACK_PROGRESS: DifficultyProgress = {
  level: 1,
  wins: 0,
  stars: 0,
  bestScore: 0,
};

function readFlappyProgress(difficulty: Difficulty): DifficultyProgress {
  const map = useGameStore.getState().progress as unknown as Record<
    string,
    Partial<Record<Difficulty, DifficultyProgress>> | undefined
  >;
  return map.flappy?.[difficulty] ?? FALLBACK_PROGRESS;
}

function getStarsForFlappy(difficulty: Difficulty): number {
  return difficulty === 'extraHard' ? 4 : difficulty === 'hard' ? 3 : difficulty === 'normal' ? 2 : 1;
}

export function FlappyGame({ difficulty, onBack }: FlappyGameProps) {
  const progressMap = useGameStore((s) => s.progress) as unknown as Record<
    string,
    Partial<Record<Difficulty, DifficultyProgress>> | undefined
  >;
  const completeLevel = useGameStore((s) => s.completeLevel);
  const recordDefeat = useGameStore((s) => s.recordDefeat);

  const diffProgress = progressMap.flappy?.[difficulty] ?? FALLBACK_PROGRESS;
  const [level, setLevel] = useState(diffProgress.level);
  const [pauseOverlay, setPauseOverlay] = useState<PauseOverlayMode>('none');
  const [hud, setHud] = useState(() => {
    const init = createFlappyState(difficulty, diffProgress.level);
    return {
      score: 0,
      targetScore: init.targetScore,
      status: init.status,
      endless: false,
      earnedStars: 0,
      crashReason: init.crashReason,
    };
  });

  const stateRef = useRef<FlappyState>(createFlappyState(difficulty, diffProgress.level));
  const awardedRef = useRef(false);
  const pauseRef = useRef<PauseOverlayMode>('none');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const scaleRef = useRef(1);
  const loopRef = useRef<ReturnType<typeof createCanvasLoop> | null>(null);

  const syncHud = useCallback((st: FlappyState, earnedStars = 0) => {
    setHud((prev) => ({
      score: st.score,
      targetScore: st.targetScore,
      status: st.status,
      endless: st.endlessMode,
      earnedStars: earnedStars > 0 ? earnedStars : prev.earnedStars,
      crashReason: st.crashReason,
    }));
  }, []);

  const resetGame = useCallback(
    (nextLevel: number) => {
      const fresh = createFlappyState(difficulty, nextLevel);
      stateRef.current = fresh;
      awardedRef.current = false;
      setLevel(nextLevel);
      pauseRef.current = 'none';
      setPauseOverlay('none');
      loopRef.current?.setPaused(false);
      setHud({
        score: 0,
        targetScore: fresh.targetScore,
        status: fresh.status,
        endless: false,
        earnedStars: 0,
        crashReason: null,
      });
    },
    [difficulty],
  );

  const handlePauseChange = useCallback((next: PauseOverlayMode) => {
    pauseRef.current = next;
    setPauseOverlay(next);
    loopRef.current?.setPaused(next !== 'none');
  }, []);

  const handleFlap = useCallback(() => {
    if (pauseRef.current !== 'none') return;
    const before = stateRef.current;
    if (before.status === 'gameover' || before.status === 'victory') return;
    const after = flapBird(before);
    stateRef.current = after;
    playFeel('tap');
    if (before.status !== after.status) {
      syncHud(after);
    }
  }, [syncHud]);

  const handleContinueEndless = useCallback(() => {
    const next = continueFlappyEndless(stateRef.current);
    stateRef.current = next;
    playFeel('select');
    syncHud(next);
  }, [syncHud]);

  const handleNextLevel = useCallback(() => {
    const nextLevel = Math.max(level + 1, readFlappyProgress(difficulty).level);
    resetGame(nextLevel);
  }, [difficulty, level, resetGame]);

  const renderCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const st = stateRef.current;
    const scale = scaleRef.current;

    ctx.save();
    ctx.scale(scale, scale);

    // Céu vibrante ao entardecer
    const sky = ctx.createLinearGradient(0, 0, 0, FLAPPY_GROUND_Y);
    sky.addColorStop(0, '#0284C7');
    sky.addColorStop(0.6, '#38BDF8');
    sky.addColorStop(1, '#BAE6FD');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, FLAPPY_WORLD_W, FLAPPY_GROUND_Y);

    // Nuvens estilizadas com paralaxe suave
    const cloudOffset = (st.groundOffset * 1.4) % FLAPPY_WORLD_W;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    const drawCloud = (x: number, y: number, r: number) => {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.arc(x + r * 0.9, y - r * 0.2, r * 0.85, 0, Math.PI * 2);
      ctx.arc(x + r * 1.7, y + r * 0.05, r * 0.7, 0, Math.PI * 2);
      ctx.fill();
    };
    for (let i = 0; i < 3; i += 1) {
      const cx = ((i * 155 - cloudOffset) % (FLAPPY_WORLD_W + 90) + FLAPPY_WORLD_W + 90) % (FLAPPY_WORLD_W + 90) - 45;
      drawCloud(cx, 88 + (i % 2) * 56, 18 + (i % 2) * 5);
    }

    // Canos com borda brilhante e tampa 3D
    for (const pipe of st.pipes) {
      const topH = Math.max(0, pipe.gapY - pipe.gapHeight / 2);
      const botY = pipe.gapY + pipe.gapHeight / 2;
      const botH = FLAPPY_GROUND_Y - botY;

      const drawPipeRect = (y: number, h: number, isTop: boolean) => {
        const grad = ctx.createLinearGradient(pipe.x, 0, pipe.x + PIPE_WIDTH, 0);
        grad.addColorStop(0, '#16A34A');
        grad.addColorStop(0.28, '#4ADE80');
        grad.addColorStop(0.75, '#15803D');
        grad.addColorStop(1, '#14532D');
        ctx.fillStyle = grad;
        ctx.fillRect(pipe.x, y, PIPE_WIDTH, h);

        ctx.strokeStyle = '#052E16';
        ctx.lineWidth = 2;
        ctx.strokeRect(pipe.x, y, PIPE_WIDTH, h);

        const capH = 22;
        const capY = isTop ? h - capH : y;
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.roundRect(pipe.x - 4, capY, PIPE_WIDTH + 8, capH, 5);
        ctx.fill();
        ctx.strokeStyle = '#052E16';
        ctx.stroke();
      };

      if (topH > 0) drawPipeRect(0, topH, true);
      if (botH > 0) drawPipeRect(botY, botH, false);
    }

    // Solo rolante
    ctx.fillStyle = '#65A30D';
    ctx.fillRect(0, FLAPPY_GROUND_Y, FLAPPY_WORLD_W, 12);
    ctx.fillStyle = '#D97706';
    ctx.fillRect(0, FLAPPY_GROUND_Y + 12, FLAPPY_WORLD_W, FLAPPY_WORLD_H - FLAPPY_GROUND_Y - 12);
    ctx.fillStyle = '#84CC16';
    for (let gx = -32; gx < FLAPPY_WORLD_W + 32; gx += 32) {
      ctx.fillRect(gx - st.groundOffset, FLAPPY_GROUND_Y, 16, 12);
    }
    ctx.strokeStyle = '#365314';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, FLAPPY_GROUND_Y);
    ctx.lineTo(FLAPPY_WORLD_W, FLAPPY_GROUND_Y);
    ctx.stroke();

    // Pássaro arcade
    ctx.save();
    ctx.translate(BIRD_X, st.birdY);
    ctx.rotate(st.birdAngle);

    // Corpo
    ctx.fillStyle = '#FACC15';
    ctx.strokeStyle = '#713F12';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 0, BIRD_RADIUS + 2, BIRD_RADIUS - 1, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Barriga clara
    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.ellipse(2, 4, BIRD_RADIUS * 0.65, BIRD_RADIUS * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();

    // Asa animada
    const wingY = Math.sin(st.wingPhase) * 5;
    ctx.fillStyle = '#F59E0B';
    ctx.beginPath();
    ctx.ellipse(-4, wingY, 8.5, 5.5, -0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Olho
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(6.5, -4, 4.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.arc(8, -4, 2.2, 0, Math.PI * 2);
    ctx.fill();

    // Bico
    ctx.fillStyle = '#F97316';
    ctx.beginPath();
    ctx.moveTo(BIRD_RADIUS - 1, -2);
    ctx.lineTo(BIRD_RADIUS + 9, 2);
    ctx.lineTo(BIRD_RADIUS - 1, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Placar gigante nítido no topo do céu
    ctx.save();
    ctx.font = '900 40px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 6;
    ctx.strokeText(String(st.score), FLAPPY_WORLD_W / 2, 24);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(String(st.score), FLAPPY_WORLD_W / 2, 24);
    ctx.restore();

    if (st.status === 'ready') {
      ctx.save();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.62)';
      ctx.beginPath();
      ctx.roundRect(62, FLAPPY_WORLD_H * 0.64, FLAPPY_WORLD_W - 124, 44, 14);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '800 13px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('Toque ou Espaço para voar', FLAPPY_WORLD_W / 2, FLAPPY_WORLD_H * 0.64 + 22);
      ctx.restore();
    }

    ctx.restore();
  }, []);

  // Resize responsivo DPR <= 2
  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const updateSize = () => {
      const rect = container.getBoundingClientRect();
      if (rect.width < 10 || rect.height < 10) return;
      const aspect = FLAPPY_WORLD_W / FLAPPY_WORLD_H;
      let w = rect.width;
      let h = w / aspect;
      if (h > rect.height) {
        h = rect.height;
        w = h * aspect;
      }
      const synced = syncCanvasDpr(canvas, Math.floor(w), Math.floor(h), 2);
      scaleRef.current = synced.width / FLAPPY_WORLD_W;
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
        const { state: next, events } = stepFlappy(stateRef.current, dt);
        stateRef.current = next;

        if (events.scored) {
          playFeel('drop');
          syncHud(next);
        }

        if (events.reachedVictory && !awardedRef.current) {
          awardedRef.current = true;
          const stars = getStarsForFlappy(difficulty);
          playFeel('victory');
          if ((useGameStore.getState().progress as unknown as Record<string, unknown>).flappy) {
            completeLevel('flappy' as never, difficulty, stars, next.score);
          }
          syncHud(next, stars);
          return;
        }

        if (events.crashed) {
          playFeel('error');
          if (!next.victoryReached) {
            recordDefeat();
          }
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

  // Pausa automática ao perder foco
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
      if (e.key === ' ' || e.key === 'ArrowUp' || e.key.toLowerCase() === 'w') {
        e.preventDefault();
        handleFlap();
      } else if (e.key.toLowerCase() === 'p' || e.key === 'escape') {
        if (stateRef.current.status === 'playing') {
          handlePauseChange(pauseRef.current === 'paused' ? 'none' : 'paused');
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleFlap, handlePauseChange]);

  const bestScore = Math.max(diffProgress.bestScore, hud.score);
  const medal = getFlappyMedal(hud.score, hud.targetScore);
  const medalLabel = getFlappyMedalLabel(medal);

  return (
    <GameBackdrop backgroundUrl="/backgrounds/soccer-bg.webp">
      <div className="flex h-full w-full flex-col overflow-x-hidden">
        <GameHud
          title="Voo Arcade"
          levelLabel={`Nível ${level} • Meta ${hud.targetScore} portais`}
          difficulty={difficulty}
          difficultyLabelOverride={getDifficultyLabelForGame('flappy' as never, difficulty)}
          paused={pauseOverlay === 'paused'}
          onBack={onBack}
          onPause={() => handlePauseChange(pauseOverlay === 'paused' ? 'none' : 'paused')}
          onSurrender={() => handlePauseChange('confirm_surrender')}
          onRestart={() => resetGame(level)}
        />

        {/* Barra de placar compacta */}
        <div className="mx-auto flex w-full max-w-md shrink-0 items-center justify-between gap-2 px-3 pt-2">
          <div className="milkfed-card flex min-w-0 flex-1 items-center justify-between gap-2 rounded-2xl border px-3 py-1.5 shadow-xs">
            <div className="min-w-0">
              <div className="milkfed-text-secondary text-[13px] font-bold uppercase leading-tight">
                {hud.endless ? 'Portais' : 'Meta'}
              </div>
              <div className="milkfed-text-primary font-mono text-base font-black tabular-nums leading-tight sm:text-lg">
                {hud.endless ? hud.score : `${Math.min(hud.score, hud.targetScore)}/${hud.targetScore}`}
              </div>
            </div>

            <div className="flex items-center gap-1.5 rounded-xl bg-amber-100 px-2.5 py-1 text-sm font-black text-amber-900 dark:bg-amber-950/60 dark:text-amber-300">
              <Award className="h-4 w-4 shrink-0" />
              <span>{medalLabel}</span>
            </div>

            <div className="min-w-0 text-right">
              <div className="milkfed-text-secondary text-[13px] font-bold uppercase leading-tight">Recorde</div>
              <div className="milkfed-text-primary font-mono text-base font-black tabular-nums leading-tight sm:text-lg">
                {bestScore}
              </div>
            </div>
          </div>
        </div>

        {/* Canvas de voo */}
        <main
          ref={containerRef}
          className="flex min-h-0 flex-1 items-center justify-center px-3 py-2"
        >
          <canvas
            ref={canvasRef}
            onPointerDown={(e) => {
              e.preventDefault();
              handleFlap();
            }}
            aria-label="Arena de Voo Arcade"
            className="touch-none cursor-pointer rounded-3xl border-2 border-white/25 shadow-2xl select-none"
          />
        </main>

        {/* Área inferior confortável para toque */}
        <div className="pb-safe flex shrink-0 justify-center px-3 pb-2.5">
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              handleFlap();
            }}
            className="arcade-btn-3d flex min-h-[48px] w-full max-w-xs items-center justify-center gap-2 rounded-2xl border-b-amber-700 bg-amber-400 px-5 py-2.5 text-base font-black text-amber-950 shadow-md active:translate-y-0.5"
          >
            <Play className="h-4.5 w-4.5 fill-amber-950" />
            <span>Impulso</span>
          </button>
        </div>
      </div>

      {/* Modal de Vitória com Continuar Jogando / Próximo Nível */}
      {hud.status === 'victory' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs">
          <div className="milkfed-card arcade-card-shadow w-full max-w-sm rounded-3xl border p-5 text-center ring-1 ring-amber-400/60">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-500 text-white shadow-md">
              <Trophy className="h-7 w-7" />
            </div>
            <h2 className="milkfed-text-primary mt-3 text-2xl font-black">Voo Concluído!</h2>
            <p className="milkfed-text-secondary mt-1 text-sm font-semibold">
              Meta alcançada! Continue para buscar a medalha de Platina.
            </p>
            <div className="mt-2.5 inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3.5 py-1 text-sm font-black text-amber-900 dark:bg-amber-950/70 dark:text-amber-300">
              <Sparkles className="h-4 w-4" />
              <span>+{hud.earnedStars} Estrelas conquistadas</span>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2">
              <div className="milkfed-muted rounded-2xl border p-2.5">
                <div className="milkfed-text-secondary text-sm font-bold">Portais</div>
                <div className="milkfed-text-primary font-mono text-base font-black tabular-nums">{hud.score}</div>
              </div>
              <div className="milkfed-muted rounded-2xl border p-2.5">
                <div className="milkfed-text-secondary text-sm font-bold">Medalha</div>
                <div className="milkfed-text-primary text-base font-black">{medalLabel}</div>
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
        title="Fim de Voo"
        subtitle={
          hud.crashReason === 'ground'
            ? 'O pássaro atingiu o solo.'
            : 'O pássaro colidiu com o obstáculo.'
        }
        stats={[
          { label: 'Portais', value: hud.score },
          { label: 'Medalha', value: medalLabel },
          { label: 'Meta', value: hud.targetScore },
          { label: 'Recorde', value: bestScore },
        ]}
        onRetry={() => resetGame(level)}
        onBackToMenu={onBack}
      />

      <GamePauseModal
        mode={pauseOverlay}
        gameTitle="Voo Arcade"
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
