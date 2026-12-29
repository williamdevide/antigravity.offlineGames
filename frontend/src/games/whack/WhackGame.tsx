import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RotateCcw, Timer, Zap } from 'lucide-react';
import { getDifficultyLabelForGame, type Difficulty, type GameId } from '../../types/game';
import { useGameStore } from '../../store/useGameStore';
import { GameBackdrop } from '../../components/GameBackdrop';
import { GameHud } from '../../components/GameHud';
import { GamePauseModal, type PauseOverlayMode } from '../../components/GamePauseModal';
import { GameResultModal } from '../../components/GameResultModal';
import { audioEngine } from '../../utils/audio';
import { playFeel } from '../shared/gameFeel';
import {
  computeWhackStars,
  createWhackGame,
  getWhackComboMultiplier,
  hitWhackSlot,
  tickWhackGame,
  type WhackState,
  type WhackTargetKind,
} from './engine';

interface WhackGameProps {
  difficulty: Difficulty;
  onBack: () => void;
}

interface FloatingFeedback {
  id: number;
  slotIndex: number;
  text: string;
  colorClass: string;
}

function readSafeLevel(
  progress: ReturnType<typeof useGameStore.getState>['progress'],
  gameId: string,
  difficulty: Difficulty,
): number {
  const map = progress as unknown as Record<string, typeof progress.arrows | undefined>;
  return map[gameId]?.[difficulty]?.level ?? 1;
}

function TargetSvg({ kind }: { kind: WhackTargetKind }) {
  if (kind === 'bomb') {
    return (
      <svg viewBox="0 0 80 80" className="h-[78%] w-[78%] drop-shadow-md" aria-hidden="true">
        {/* Pavio aceso */}
        <path d="M40 20 C42 10, 54 8, 58 14" fill="none" stroke="#D97706" strokeWidth="4" strokeLinecap="round" />
        <circle cx="59" cy="15" r="7" fill="#FACC15" />
        <circle cx="59" cy="15" r="3.5" fill="#EF4444" />
        {/* Corpo da bomba */}
        <rect x="33" y="18" width="14" height="8" rx="3" fill="#475569" />
        <circle cx="40" cy="48" r="24" fill="#1E293B" stroke="#EF4444" strokeWidth="3.5" />
        <ellipse cx="32" cy="39" rx="6" ry="4" transform="rotate(-25 32 39)" fill="#64748B" opacity="0.65" />
        {/* Símbolo de alerta */}
        <path d="M40 37 L50 56 L30 56 Z" fill="#EF4444" />
        <rect x="38.5" y="42.5" width="3" height="7" rx="1.5" fill="#FFFFFF" />
        <circle cx="40" cy="52.8" r="1.8" fill="#FFFFFF" />
      </svg>
    );
  }

  const isGolden = kind === 'golden';
  const bodyFill = isGolden ? '#F59E0B' : '#0EA5E9';
  const bodyStroke = isGolden ? '#FEF08A' : '#BAE6FD';
  const visorFill = isGolden ? '#451A03' : '#0F172A';
  const eyeFill = isGolden ? '#FEF08A' : '#38BDF8';
  const accentFill = isGolden ? '#FDE047' : '#22D3EE';

  return (
    <svg viewBox="0 0 80 80" className="h-[82%] w-[82%] drop-shadow-md" aria-hidden="true">
      {/* Antena */}
      <line x1="40" y1="10" x2="40" y2="21" stroke={bodyStroke} strokeWidth="4" strokeLinecap="round" />
      <circle cx="40" cy="9" r="5" fill={accentFill} />
      {/* Orelhas */}
      <rect x="9" y="34" width="8" height="16" rx="4" fill={accentFill} />
      <rect x="63" y="34" width="8" height="16" rx="4" fill={accentFill} />
      {/* Cabeça */}
      <rect x="16" y="21" width="48" height="42" rx="14" fill={bodyFill} stroke={bodyStroke} strokeWidth="3.5" />
      {/* Visor */}
      <rect x="23" y="31" width="34" height="17" rx="8" fill={visorFill} />
      {/* Olhos */}
      <circle cx="33" cy="39.5" r="4.5" fill={eyeFill} />
      <circle cx="47" cy="39.5" r="4.5" fill={eyeFill} />
      {/* Sorriso / detalhe */}
      <rect x="31" y="53" width="18" height="4" rx="2" fill={visorFill} />
      {isGolden && (
        <path d="M28 21 L33 13 L40 19 L47 13 L52 21 Z" fill="#FDE047" stroke="#92400E" strokeWidth="1.5" />
      )}
    </svg>
  );
}

export function WhackGame({ difficulty, onBack }: WhackGameProps) {
  const { progress, completeLevel, recordDefeat } = useGameStore();
  const initialLevel = readSafeLevel(progress, 'whack', difficulty);

  const [gameState, setGameState] = useState<WhackState>(() =>
    createWhackGame(difficulty, initialLevel),
  );
  const [pauseOverlay, setPauseOverlay] = useState<PauseOverlayMode>('none');
  const [feedbacks, setFeedbacks] = useState<FloatingFeedback[]>([]);
  const [errorFlash, setErrorFlash] = useState(false);
  const [result, setResult] = useState<{
    won: boolean;
    stars: number;
    title: string;
    subtitle: string;
  } | null>(null);

  const feedbackIdRef = useRef(1);
  const finishedRef = useRef(false);
  const timersRef = useRef<number[]>([]);

  const clearScheduledTimers = useCallback(() => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
  }, []);

  const scheduleTimer = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timersRef.current = timersRef.current.filter((item) => item !== id);
      fn();
    }, ms);
    timersRef.current.push(id);
    return id;
  }, []);

  useEffect(() => {
    return () => clearScheduledTimers();
  }, [clearScheduledTimers]);

  useEffect(() => {
    audioEngine.setPaused(pauseOverlay !== 'none');
    return () => audioEngine.setPaused(false);
  }, [pauseOverlay]);

  const concludeMatch = useCallback(
    (finalState: WhackState) => {
      if (finishedRef.current) return;
      finishedRef.current = true;

      if (finalState.phase === 'won') {
        const stars = computeWhackStars(finalState);
        completeLevel('whack' as GameId, difficulty, stars, finalState.score);
        playFeel('victory');
        setResult({
          won: true,
          stars,
          title: 'Reflexos de Raio!',
          subtitle: `Você superou a meta de ${finalState.targetScore} pontos!`,
        });
      } else {
        recordDefeat(1);
        audioEngine.playDefeat();
        setResult({
          won: false,
          stars: 0,
          title: 'Tempo Esgotado!',
          subtitle: `Faltaram ${Math.max(0, finalState.targetScore - finalState.score)} pontos para bater a meta.`,
        });
      }
    },
    [completeLevel, difficulty, recordDefeat],
  );

  // Conclui a partida fora do updater de estado para evitar side-effects no render cycle
  useEffect(() => {
    if (gameState.phase === 'playing' || result) return;
    concludeMatch(gameState);
  }, [concludeMatch, gameState, result]);

  // Loop rAF com dt limitado para spawn e contagem regressiva precisos
  useEffect(() => {
    if (pauseOverlay !== 'none' || result || gameState.phase !== 'playing') return;

    let rafId = 0;
    let lastTs = performance.now();

    const frame = (ts: number) => {
      const dt = Math.min(100, Math.max(0, ts - lastTs));
      lastTs = ts;

      setGameState((curr) => {
        if (curr.phase !== 'playing') return curr;
        return tickWhackGame(curr, dt);
      });

      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);
    return () => window.cancelAnimationFrame(rafId);
  }, [gameState.phase, pauseOverlay, result]);

  const pushFeedback = useCallback(
    (slotIndex: number, text: string, colorClass: string) => {
      const id = feedbackIdRef.current;
      feedbackIdRef.current += 1;
      setFeedbacks((prev) => [...prev.slice(-6), { id, slotIndex, text, colorClass }]);
      scheduleTimer(() => {
        setFeedbacks((prev) => prev.filter((item) => item.id !== id));
      }, 520);
    },
    [scheduleTimer],
  );

  const handleSlotTap = useCallback(
    (slotIndex: number) => {
      if (pauseOverlay !== 'none' || result || gameState.phase !== 'playing') return;
      const { state: next, outcome, deltaScore } = hitWhackSlot(gameState, slotIndex);
      if (outcome === 'empty') {
        audioEngine.playTap();
        return;
      }

      setGameState(next);

      if (outcome === 'bomb') {
        playFeel('error');
        setErrorFlash(true);
        scheduleTimer(() => setErrorFlash(false), 260);
        pushFeedback(slotIndex, deltaScore < 0 ? `${deltaScore}` : '-15', 'text-rose-400');
      } else if (outcome === 'golden') {
        playFeel('combo');
        pushFeedback(slotIndex, `+${deltaScore}`, 'text-amber-300');
      } else {
        playFeel('tap');
        pushFeedback(slotIndex, `+${deltaScore}`, 'text-emerald-300');
      }
    },
    [gameState, pauseOverlay, pushFeedback, result, scheduleTimer],
  );

  const resetGame = useCallback(
    (nextLevel: number) => {
      clearScheduledTimers();
      finishedRef.current = false;
      setGameState(createWhackGame(difficulty, nextLevel));
      setFeedbacks([]);
      setErrorFlash(false);
      setPauseOverlay('none');
      setResult(null);
    },
    [clearScheduledTimers, difficulty],
  );

  const handleConfirmSurrender = useCallback(() => {
    clearScheduledTimers();
    finishedRef.current = true;
    setPauseOverlay('none');
    recordDefeat(1);
    audioEngine.playDefeat();
    setResult({
      won: false,
      stars: 0,
      title: 'Partida Encerrada',
      subtitle: 'Você pode tentar novamente quando quiser!',
    });
  }, [clearScheduledTimers, recordDefeat]);

  const timeLeftSec = Math.max(0, Math.ceil((gameState.durationMs - gameState.elapsedMs) / 1000));
  const timePct = Math.max(
    0,
    Math.min(100, ((gameState.durationMs - gameState.elapsedMs) / gameState.durationMs) * 100),
  );
  const multiplier = useMemo(() => getWhackComboMultiplier(gameState.combo), [gameState.combo]);

  return (
    <GameBackdrop
      backgroundUrl="/backgrounds/battleship-bg.webp"
      overlayClassName="bg-slate-950/35 dark:bg-slate-950/60"
    >
      <GameHud
        title="Acerte o Alvo"
        levelLabel={`Nível ${gameState.level} • Meta ${gameState.targetScore} pts`}
        difficulty={difficulty}
        difficultyLabelOverride={getDifficultyLabelForGame('whack' as GameId, difficulty)}
        paused={pauseOverlay !== 'none'}
        onBack={onBack}
        onPause={!result ? () => setPauseOverlay((m) => (m === 'paused' ? 'none' : 'paused')) : undefined}
        onSurrender={!result ? () => setPauseOverlay('confirm_surrender') : undefined}
        onRestart={() => resetGame(gameState.level)}
      />

      {/* Painel de tempo, meta, placar e combo */}
      <section className="mx-auto w-full max-w-lg shrink-0 overflow-x-hidden px-3 pt-2.5">
        <div
          className={`milkfed-card rounded-2xl border p-3 transition-colors ${
            errorFlash ? 'border-rose-500 ring-2 ring-rose-500/70' : ''
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div
                className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1 font-mono text-sm font-black ${
                  timeLeftSec <= 10
                    ? 'bg-rose-600 text-white animate-pulse'
                    : 'bg-slate-900 text-white dark:bg-slate-800'
                }`}
              >
                <Timer className="h-4 w-4" />
                <span>{timeLeftSec}s</span>
              </div>
              {gameState.combo >= 2 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-400 px-2.5 py-1 font-mono text-sm font-black tabular-nums text-slate-950">
                  <Zap className="h-3.5 w-3.5" />
                  <span>×{multiplier}</span>
                </span>
              )}
            </div>

            <div className="text-right">
              <span className="milkfed-text-primary font-mono text-xl font-black tabular-nums">
                {gameState.score}
              </span>
              <span className="milkfed-text-secondary font-mono text-sm font-bold tabular-nums">
                {' '}
                / {gameState.targetScore} pts
              </span>
            </div>
          </div>

          <div className="milkfed-muted mt-2 h-2.5 w-full overflow-hidden rounded-full border">
            <div
              style={{ width: `${timePct}%` }}
              className={`h-full rounded-full transition-all duration-100 ${
                timeLeftSec <= 10
                  ? 'bg-rose-500'
                  : timeLeftSec <= 25
                    ? 'bg-amber-400'
                    : 'bg-emerald-500'
              }`}
            />
          </div>
        </div>
      </section>

      {/* Arena de buracos 3×3 ou 3×4 */}
      <main className="mx-auto flex min-h-0 w-full max-w-lg flex-1 items-center justify-center overflow-x-hidden px-3 py-3">
        <div
          style={{
            gridTemplateColumns: `repeat(${gameState.cols}, minmax(0, 1fr))`,
          }}
          className={`grid w-full gap-2.5 sm:gap-3.5 ${
            gameState.rows === 4 ? 'max-w-[390px]' : 'max-w-[420px]'
          }`}
        >
          {gameState.slots.map((slot, index) => {
            const fb = feedbacks.find((item) => item.slotIndex === index);
            return (
              <button
                key={index}
                type="button"
                onClick={() => handleSlotTap(index)}
                aria-label={
                  slot
                    ? slot.kind === 'bomb'
                      ? 'Bomba — evite'
                      : slot.kind === 'golden'
                        ? 'Robô dourado'
                        : 'Robô normal'
                    : `Buraco ${index + 1}`
                }
                className="relative flex aspect-square min-h-[82px] min-w-0 cursor-pointer items-end justify-center overflow-hidden rounded-2xl border-2 border-slate-700/80 bg-gradient-to-b from-slate-800 via-slate-900 to-slate-950 p-1.5 shadow-[inset_0_10px_22px_rgba(0,0,0,0.65)] transition-transform active:scale-95 sm:rounded-3xl"
              >
                {/* Boca do buraco */}
                <div className="pointer-events-none absolute inset-x-3 bottom-2 h-4 rounded-[100%] bg-black/75 ring-1 ring-slate-600/50" />

                {/* Alvo SVG emergindo */}
                <div
                  className={`relative z-10 flex h-full w-full items-center justify-center transition-all duration-150 ${
                    slot
                      ? 'translate-y-0 scale-100 opacity-100'
                      : 'translate-y-8 scale-75 opacity-0 pointer-events-none'
                  }`}
                >
                  {slot && <TargetSvg kind={slot.kind} />}
                </div>

                {/* Pontos flutuantes */}
                {fb && (
                  <span
                    className={`pointer-events-none absolute top-2 left-1/2 z-20 -translate-x-1/2 rounded-full bg-slate-950/90 px-2.5 py-0.5 font-mono text-sm font-black tabular-nums shadow-md ${fb.colorClass}`}
                  >
                    {fb.text}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </main>

      {/* Legenda rápida + botão reiniciar */}
      <footer className="pb-safe mx-auto flex w-full max-w-lg shrink-0 items-center justify-between gap-2 overflow-x-hidden px-3 pt-1">
        <div className="milkfed-card milkfed-text-primary flex min-h-[44px] min-w-0 flex-1 flex-wrap items-center justify-center gap-x-2.5 gap-y-0.5 rounded-2xl border px-2 py-1 text-[13px] font-extrabold sm:gap-x-3 sm:text-sm">
          <span className="whitespace-nowrap text-sky-600 dark:text-sky-300">Robô +10</span>
          <span className="whitespace-nowrap text-amber-600 dark:text-amber-300">Ouro +30</span>
          <span className="whitespace-nowrap text-rose-600 dark:text-rose-400">Bomba -15</span>
        </div>

        <button
          type="button"
          onClick={() => resetGame(gameState.level)}
          className="milkfed-elevated milkfed-text-primary flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-2xl border border-b-2 px-3.5 text-sm font-black shadow-xs active:scale-95"
        >
          <RotateCcw className="h-4 w-4" />
          <span>Reiniciar</span>
        </button>
      </footer>

      <GamePauseModal
        mode={pauseOverlay}
        gameTitle="Acerte o Alvo"
        onResume={() => setPauseOverlay('none')}
        onRestart={() => resetGame(gameState.level)}
        onRequestSurrender={() => setPauseOverlay('confirm_surrender')}
        onConfirmSurrender={handleConfirmSurrender}
      />

      <GameResultModal
        open={Boolean(result)}
        won={Boolean(result?.won)}
        title={result?.title ?? ''}
        subtitle={result?.subtitle ?? ''}
        stars={result?.stars ?? 0}
        stats={[
          { label: 'Acertos', value: `${gameState.hits} (${gameState.goldenHits} ouro)` },
          { label: 'Melhor Combo', value: `×${getWhackComboMultiplier(gameState.bestCombo)}` },
        ]}
        onNextLevel={result?.won ? () => resetGame(gameState.level + 1) : undefined}
        onRetry={() => resetGame(gameState.level)}
        onBackToMenu={onBack}
      />
    </GameBackdrop>
  );
}
