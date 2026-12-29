import { useCallback, useEffect, useRef, useState } from 'react';
import { getDifficultyLabelForGame, type Difficulty, type DifficultyProgress } from '../../types/game';
import { useGameStore } from '../../store/useGameStore';
import { GameBackdrop } from '../../components/GameBackdrop';
import { GameHud } from '../../components/GameHud';
import { GamePauseModal, type PauseOverlayMode } from '../../components/GamePauseModal';
import { GameResultModal } from '../../components/GameResultModal';
import { playFeel } from '../shared/gameFeel';
import { createCanvasLoop, syncCanvasDpr } from '../shared/canvasLoop';
import {
  createHockeyState,
  GOAL_LEFT,
  GOAL_RIGHT,
  RINK_CENTER_X,
  RINK_CENTER_Y,
  RINK_CORNER_RADIUS,
  RINK_H,
  RINK_W,
  setMalletTarget,
  stepAirHockey,
  type HockeySide,
  type HockeyState,
} from './engine';

interface AirHockeyGameProps {
  difficulty: Difficulty;
  mode: '1p' | '2p';
  onBack: () => void;
}

const FALLBACK_PROGRESS: DifficultyProgress = {
  level: 1,
  wins: 0,
  stars: 0,
  bestScore: 0,
};

function readHockeyProgress(difficulty: Difficulty): DifficultyProgress {
  const map = useGameStore.getState().progress as unknown as Record<
    string,
    Partial<Record<Difficulty, DifficultyProgress>> | undefined
  >;
  return map.airhockey?.[difficulty] ?? FALLBACK_PROGRESS;
}

function getStarsForHockey(difficulty: Difficulty, margin: number): number {
  const base =
    difficulty === 'extraHard' ? 4 : difficulty === 'hard' ? 3 : difficulty === 'normal' ? 2 : 1;
  return base + (margin >= 3 ? 1 : 0);
}

export function AirHockeyGame({ difficulty, mode, onBack }: AirHockeyGameProps) {
  const progressMap = useGameStore((s) => s.progress) as unknown as Record<
    string,
    Partial<Record<Difficulty, DifficultyProgress>> | undefined
  >;
  const completeLevel = useGameStore((s) => s.completeLevel);
  const recordDefeat = useGameStore((s) => s.recordDefeat);

  const diffProgress = progressMap.airhockey?.[difficulty] ?? FALLBACK_PROGRESS;
  const [level, setLevel] = useState(diffProgress.level);
  const [pauseOverlay, setPauseOverlay] = useState<PauseOverlayMode>('none');
  const [hud, setHud] = useState(() => {
    const init = createHockeyState(difficulty, mode);
    return {
      p1: 0,
      p2: 0,
      targetGoals: init.targetGoals,
      status: init.status,
      winner: init.winner,
      lastScorer: init.lastScorer,
      earnedStars: 0,
    };
  });

  const stateRef = useRef<HockeyState>(createHockeyState(difficulty, mode));
  // Rastreamento multi-touch real: pointerId -> lado ('p1' inferior | 'p2' superior)
  const activePointersRef = useRef<Map<number, HockeySide>>(new Map());
  const keysRef = useRef({ left: false, right: false, up: false, down: false });
  const awardedRef = useRef(false);
  const pauseRef = useRef<PauseOverlayMode>('none');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const scaleRef = useRef(1);
  const loopRef = useRef<ReturnType<typeof createCanvasLoop> | null>(null);

  const syncHud = useCallback((st: HockeyState, earnedStars = 0) => {
    setHud((prev) => ({
      p1: st.score.p1,
      p2: st.score.p2,
      targetGoals: st.targetGoals,
      status: st.status,
      winner: st.winner,
      lastScorer: st.lastScorer,
      earnedStars: earnedStars > 0 ? earnedStars : prev.earnedStars,
    }));
  }, []);

  const resetGame = useCallback(
    (nextLevel: number) => {
      const fresh = createHockeyState(difficulty, mode);
      stateRef.current = fresh;
      activePointersRef.current.clear();
      awardedRef.current = false;
      setLevel(nextLevel);
      pauseRef.current = 'none';
      setPauseOverlay('none');
      loopRef.current?.setPaused(false);
      setHud({
        p1: 0,
        p2: 0,
        targetGoals: fresh.targetGoals,
        status: fresh.status,
        winner: null,
        lastScorer: null,
        earnedStars: 0,
      });
    },
    [difficulty, mode],
  );

  const handlePauseChange = useCallback((next: PauseOverlayMode) => {
    pauseRef.current = next;
    setPauseOverlay(next);
    loopRef.current?.setPaused(next !== 'none');
    if (next !== 'none') {
      activePointersRef.current.clear();
    }
  }, []);

  const handleNextLevel = useCallback(() => {
    const nextLevel = Math.max(level + 1, readHockeyProgress(difficulty).level);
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

    // Superfície gelada da mesa com cantos arredondados
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(0, 0, RINK_W, RINK_H);

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(2, 2, RINK_W - 4, RINK_H - 4, RINK_CORNER_RADIUS);
    ctx.clip();

    const iceGrad = ctx.createLinearGradient(0, 0, 0, RINK_H);
    iceGrad.addColorStop(0, '#E0F2FE');
    iceGrad.addColorStop(0.5, '#F8FAFC');
    iceGrad.addColorStop(1, '#E0F2FE');
    ctx.fillStyle = iceGrad;
    ctx.fillRect(0, 0, RINK_W, RINK_H);

    // Faixa sutil de brilho no impacto
    if (st.hitFlash > 0.05) {
      ctx.fillStyle = `rgba(56, 189, 248, ${st.hitFlash * 0.14})`;
      ctx.fillRect(0, 0, RINK_W, RINK_H);
    }

    // Linhas do rink
    ctx.strokeStyle = 'rgba(239, 68, 68, 0.55)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, RINK_CENTER_Y);
    ctx.lineTo(RINK_W, RINK_CENTER_Y);
    ctx.stroke();

    // Círculo central
    ctx.strokeStyle = 'rgba(14, 165, 233, 0.65)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(RINK_CENTER_X, RINK_CENTER_Y, 50, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = 'rgba(14, 165, 233, 0.35)';
    ctx.beginPath();
    ctx.arc(RINK_CENTER_X, RINK_CENTER_Y, 6, 0, Math.PI * 2);
    ctx.fill();

    // Áreas de gol (semicírculos)
    ctx.strokeStyle = 'rgba(244, 63, 94, 0.6)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(RINK_CENTER_X, 0, 68, 0, Math.PI);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(14, 165, 233, 0.65)';
    ctx.beginPath();
    ctx.arc(RINK_CENTER_X, RINK_H, 68, Math.PI, Math.PI * 2);
    ctx.stroke();

    // Placar rotacionado 180° para o lado superior (excelente para 2P frente a frente)
    ctx.save();
    ctx.globalAlpha = 0.28;
    ctx.fillStyle = '#0F172A';
    ctx.font = '900 32px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    // P1 (legível da base)
    ctx.fillText(`${st.score.p1}`, RINK_CENTER_X + 76, RINK_CENTER_Y + 34);
    ctx.fillText(`${st.score.p2}`, RINK_CENTER_X - 76, RINK_CENTER_Y + 34);
    // Espelhado 180° (legível do topo no 2P)
    ctx.translate(RINK_CENTER_X, RINK_CENTER_Y);
    ctx.rotate(Math.PI);
    ctx.fillText(`${st.score.p2}`, 76, 34);
    ctx.fillText(`${st.score.p1}`, -76, 34);
    ctx.restore();

    ctx.restore();

    // Borda externa da mesa com aberturas de gol destacadas
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.roundRect(3, 3, RINK_W - 6, RINK_H - 6, RINK_CORNER_RADIUS);
    ctx.stroke();

    // Fenda do gol superior (P2 / Bot — vermelho)
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(GOAL_LEFT, 0, GOAL_RIGHT - GOAL_LEFT, 10);
    ctx.fillStyle = '#F43F5E';
    ctx.fillRect(GOAL_LEFT, 0, GOAL_RIGHT - GOAL_LEFT, 4);

    // Fenda do gol inferior (P1 — azul)
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(GOAL_LEFT, RINK_H - 10, GOAL_RIGHT - GOAL_LEFT, 10);
    ctx.fillStyle = '#0284C7';
    ctx.fillRect(GOAL_LEFT, RINK_H - 4, GOAL_RIGHT - GOAL_LEFT, 4);

    // Desenha taco helper
    const drawMallet = (x: number, y: number, r: number, primary: string, rim: string) => {
      ctx.save();
      ctx.shadowColor = 'rgba(15, 23, 42, 0.35)';
      ctx.shadowBlur = 8;
      ctx.shadowOffsetY = 3;
      ctx.fillStyle = rim;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
      ctx.fillStyle = primary;
      ctx.beginPath();
      ctx.arc(x, y, r * 0.78, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = rim;
      ctx.beginPath();
      ctx.arc(x, y, r * 0.36, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.4)';
      ctx.beginPath();
      ctx.arc(x - r * 0.14, y - r * 0.14, r * 0.14, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    drawMallet(st.p2.x, st.p2.y, st.p2.radius, '#EF4444', '#991B1B');
    drawMallet(st.p1.x, st.p1.y, st.p1.radius, '#0284C7', '#075985');

    // Disco (puck)
    ctx.save();
    ctx.shadowColor = 'rgba(15, 23, 42, 0.45)';
    ctx.shadowBlur = 7;
    ctx.shadowOffsetY = 2;
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.arc(st.puck.x, st.puck.y, st.puck.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(st.puck.x, st.puck.y, st.puck.radius * 0.62, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Banner de GOL!
    if (st.status === 'goal') {
      ctx.save();
      ctx.translate(RINK_CENTER_X, RINK_CENTER_Y);
      if (mode === '2p' && st.lastScorer === 'p2') {
        ctx.rotate(Math.PI);
      }
      ctx.fillStyle = st.lastScorer === 'p1' ? 'rgba(2, 132, 199, 0.92)' : 'rgba(225, 29, 72, 0.92)';
      ctx.beginPath();
      ctx.roundRect(-84, -26, 168, 52, 16);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '900 24px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('GOL!', 0, 1);
      ctx.restore();
    }

    ctx.restore();
  }, [mode]);

  // Redimensionamento nítido DPR <= 2
  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const updateSize = () => {
      const rect = container.getBoundingClientRect();
      if (rect.width < 10 || rect.height < 10) return;
      const aspect = RINK_W / RINK_H;
      let w = rect.width;
      let h = w / aspect;
      if (h > rect.height) {
        h = rect.height;
        w = h * aspect;
      }
      const synced = syncCanvasDpr(canvas, Math.floor(w), Math.floor(h), 2);
      scaleRef.current = synced.width / RINK_W;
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
        // Fallback teclado para 1P
        if (mode === '1p' && stateRef.current.status === 'playing') {
          const kx = (keysRef.current.right ? 1 : 0) - (keysRef.current.left ? 1 : 0);
          const ky = (keysRef.current.down ? 1 : 0) - (keysRef.current.up ? 1 : 0);
          if (kx !== 0 || ky !== 0) {
            const p1 = stateRef.current.p1;
            stateRef.current = setMalletTarget(
              stateRef.current,
              'p1',
              p1.x + kx * 420 * dt,
              p1.y + ky * 420 * dt,
            );
          }
        }

        const { state: next, events } = stepAirHockey(stateRef.current, dt);
        stateRef.current = next;

        if (events.malletHit) {
          playFeel(events.hitStrength > 0.6 ? 'drop' : 'tap');
        }

        if (events.goalBy) {
          playFeel(events.goalBy === 'p1' ? 'combo' : 'error');
          syncHud(next);
        }

        if (events.matchEnded && !awardedRef.current) {
          awardedRef.current = true;
          if (mode === '1p') {
            if (events.matchEnded === 'p1') {
              const margin = next.score.p1 - next.score.p2;
              const stars = getStarsForHockey(difficulty, margin);
              playFeel('victory');
              if ((useGameStore.getState().progress as unknown as Record<string, unknown>).airhockey) {
                completeLevel('airhockey' as never, difficulty, stars, next.score.p1 * 100);
              }
              syncHud(next, stars);
            } else {
              playFeel('error');
              recordDefeat();
              syncHud(next);
            }
          } else {
            playFeel('victory');
            syncHud(next);
          }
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
  }, [completeLevel, difficulty, mode, recordDefeat, renderCanvas, syncHud]);

  // Pausa automática ao trocar aba
  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden && stateRef.current.status === 'playing' && pauseRef.current === 'none') {
        handlePauseChange('paused');
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [handlePauseChange]);

  // Teclado no modo 1P
  useEffect(() => {
    if (mode !== '1p') return;
    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'arrowleft' || k === 'a') keysRef.current.left = true;
      else if (k === 'arrowright' || k === 'd') keysRef.current.right = true;
      else if (k === 'arrowup' || k === 'w') keysRef.current.up = true;
      else if (k === 'arrowdown' || k === 's') keysRef.current.down = true;
      else if (k === 'p' || k === 'escape') {
        if (stateRef.current.status === 'playing') {
          handlePauseChange(pauseRef.current === 'paused' ? 'none' : 'paused');
        }
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'arrowleft' || k === 'a') keysRef.current.left = false;
      else if (k === 'arrowright' || k === 'd') keysRef.current.right = false;
      else if (k === 'arrowup' || k === 'w') keysRef.current.up = false;
      else if (k === 'arrowdown' || k === 's') keysRef.current.down = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [handlePauseChange, mode]);

  const toWorldPoint = (canvas: HTMLCanvasElement, clientX: number, clientY: number) => {
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    return {
      x: ((clientX - rect.left) / rect.width) * RINK_W,
      y: ((clientY - rect.top) / rect.height) * RINK_H,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (pauseRef.current !== 'none') return;
    const pt = toWorldPoint(e.currentTarget, e.clientX, e.clientY);
    if (!pt) return;

    const side: HockeySide = mode === '1p' ? 'p1' : pt.y >= RINK_CENTER_Y ? 'p1' : 'p2';
    // Em 2P permite um dedo dedicado por jogador sem interferência
    const sideAlreadyHeld = Array.from(activePointersRef.current.values()).includes(side);
    if (mode === '2p' && sideAlreadyHeld) return;

    activePointersRef.current.set(e.pointerId, side);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // pointer capture opcional em ambientes sintéticos
    }
    stateRef.current = setMalletTarget(stateRef.current, side, pt.x, pt.y);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (pauseRef.current !== 'none') return;
    const side = activePointersRef.current.get(e.pointerId);
    if (!side) return;
    const pt = toWorldPoint(e.currentTarget, e.clientX, e.clientY);
    if (!pt) return;
    stateRef.current = setMalletTarget(stateRef.current, side, pt.x, pt.y);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    activePointersRef.current.delete(e.pointerId);
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignora
    }
  };

  const p1Won = hud.winner === 'p1';
  const resultTitle =
    mode === '2p'
      ? p1Won
        ? 'Azul Venceu!'
        : 'Vermelho Venceu!'
      : p1Won
        ? 'Vitória na Mesa!'
        : 'Fim de Partida';

  return (
    <GameBackdrop backgroundUrl="/backgrounds/soccer-bg.webp">
      <div className="flex h-full w-full flex-col overflow-x-hidden">
        <GameHud
          title="Air Hockey 2D"
          levelLabel={
            mode === '2p'
              ? `2P Local • Primeiro a ${hud.targetGoals}`
              : `Nível ${level} • Primeiro a ${hud.targetGoals}`
          }
          difficulty={difficulty}
          difficultyLabelOverride={getDifficultyLabelForGame('airhockey' as never, difficulty)}
          paused={pauseOverlay === 'paused'}
          onBack={onBack}
          onPause={() => handlePauseChange(pauseOverlay === 'paused' ? 'none' : 'paused')}
          onSurrender={() => handlePauseChange('confirm_surrender')}
          onRestart={() => resetGame(level)}
        />

        {/* Placar de mesa */}
        <div className="mx-auto flex w-full max-w-md shrink-0 items-center justify-center px-3 pt-2">
          <div className="milkfed-card flex w-full items-center justify-between rounded-2xl border px-4 py-1.5 shadow-xs">
            <div className="flex items-center gap-2">
              <span className="h-3.5 w-3.5 rounded-full bg-rose-500 shadow-xs" />
              <span className="milkfed-text-secondary text-sm font-black uppercase">
                {mode === '2p' ? 'Vermelho' : 'Bot'}
              </span>
            </div>

            <div className="flex items-center gap-2 font-mono text-2xl font-black tabular-nums">
              <span className="text-rose-500">{hud.p2}</span>
              <span className="milkfed-text-secondary text-base">×</span>
              <span className="text-sky-500">{hud.p1}</span>
            </div>

            <div className="flex items-center gap-2">
              <span className="milkfed-text-secondary text-sm font-black uppercase">
                {mode === '2p' ? 'Azul' : 'Você'}
              </span>
              <span className="h-3.5 w-3.5 rounded-full bg-sky-500 shadow-xs" />
            </div>
          </div>
        </div>

        {/* Rink Canvas (multi-touch real em 2P) */}
        <main
          ref={containerRef}
          className="flex min-h-0 flex-1 touch-none items-center justify-center px-3 py-2"
        >
          <canvas
            ref={canvasRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            aria-label="Mesa de Air Hockey 2D"
            className="touch-none rounded-[28px] border-2 border-slate-700 shadow-2xl select-none"
          />
        </main>
      </div>

      <GameResultModal
        open={hud.status === 'ended'}
        won={mode === '2p' ? true : p1Won}
        title={resultTitle}
        subtitle={
          mode === '2p'
            ? `Placar final: Azul ${hud.p1} × ${hud.p2} Vermelho`
            : p1Won
              ? `Você derrotou o Bot por ${hud.p1} × ${hud.p2}!`
              : `O Bot venceu por ${hud.p2} × ${hud.p1}. Tente novamente!`
        }
        stars={mode === '1p' && p1Won ? hud.earnedStars : 0}
        stats={[
          { label: mode === '2p' ? 'Azul' : 'Você', value: hud.p1 },
          { label: mode === '2p' ? 'Vermelho' : 'Bot', value: hud.p2 },
          { label: 'Meta', value: `${hud.targetGoals} gols` },
          { label: 'Modo', value: mode === '2p' ? '2P Local' : `Nível ${level}` },
        ]}
        onNextLevel={mode === '1p' && p1Won ? handleNextLevel : undefined}
        onRetry={() => resetGame(level)}
        onBackToMenu={onBack}
      />

      <GamePauseModal
        mode={pauseOverlay}
        gameTitle="Air Hockey 2D"
        onResume={() => handlePauseChange('none')}
        onRestart={() => resetGame(level)}
        onRequestSurrender={() => handlePauseChange('confirm_surrender')}
        onConfirmSurrender={() => {
          if (mode === '1p') recordDefeat();
          onBack();
        }}
      />
    </GameBackdrop>
  );
}
