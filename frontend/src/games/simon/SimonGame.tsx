import { useCallback, useEffect, useRef, useState } from 'react';
import { Ear, Hand, Play, RotateCcw, Sparkles } from 'lucide-react';
import { getDifficultyLabelForGame, type Difficulty, type GameId } from '../../types/game';
import { useGameStore } from '../../store/useGameStore';
import { GameBackdrop } from '../../components/GameBackdrop';
import { GameHud } from '../../components/GameHud';
import { GamePauseModal, type PauseOverlayMode } from '../../components/GamePauseModal';
import { GameResultModal } from '../../components/GameResultModal';
import { audioEngine } from '../../utils/audio';
import { playFeel } from '../shared/gameFeel';
import {
  SIMON_PADS,
  computeSimonStars,
  createSimonGame,
  finishSimonShowing,
  getSimonPlaybackTiming,
  pressSimonPad,
  startSimonShowing,
  type SimonPadId,
  type SimonState,
} from './engine';

interface SimonGameProps {
  difficulty: Difficulty;
  onBack: () => void;
}

function readSafeLevel(
  progress: ReturnType<typeof useGameStore.getState>['progress'],
  gameId: string,
  difficulty: Difficulty,
): number {
  const map = progress as unknown as Record<string, typeof progress.arrows | undefined>;
  return map[gameId]?.[difficulty]?.level ?? 1;
}

const PAD_CORNER_CLASSES: Record<SimonPadId, string> = {
  0: 'rounded-tl-[100%] rounded-tr-2xl rounded-bl-2xl rounded-br-3xl',
  1: 'rounded-tr-[100%] rounded-tl-2xl rounded-br-2xl rounded-bl-3xl',
  2: 'rounded-bl-[100%] rounded-tl-2xl rounded-br-2xl rounded-tr-3xl',
  3: 'rounded-br-[100%] rounded-tr-2xl rounded-bl-2xl rounded-tl-3xl',
};

export function SimonGame({ difficulty, onBack }: SimonGameProps) {
  const { progress, completeLevel, recordDefeat } = useGameStore();
  const initialLevel = readSafeLevel(progress, 'simon', difficulty);

  const [gameState, setGameState] = useState<SimonState>(() =>
    createSimonGame(difficulty, initialLevel),
  );
  const [activePad, setActivePad] = useState<SimonPadId | null>(null);
  const [pauseOverlay, setPauseOverlay] = useState<PauseOverlayMode>('none');
  const [result, setResult] = useState<{
    won: boolean;
    stars: number;
    title: string;
    subtitle: string;
  } | null>(null);

  const ctxRef = useRef<AudioContext | null>(null);
  const timersRef = useRef<number[]>([]);
  const mountedRef = useRef(true);

  const clearScheduledTimers = useCallback(() => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
  }, []);

  // Obrigatório: silenciar música de fundo durante toda a sessão do Genius Musical
  useEffect(() => {
    mountedRef.current = true;
    audioEngine.setPaused(true);
    return () => {
      mountedRef.current = false;
      clearScheduledTimers();
      audioEngine.setPaused(false);
      const ctx = ctxRef.current;
      ctxRef.current = null;
      if (ctx) {
        try {
          void ctx.close().catch(() => {});
        } catch {
          // Ignora falha ao fechar AudioContext em ambientes restritos
        }
      }
    };
  }, [clearScheduledTimers]);

  // Garante música pausada também em transições de pausa
  useEffect(() => {
    audioEngine.setPaused(true);
  }, [pauseOverlay]);

  const playMusicalTone = useCallback((freqHz: number, durationMs: number) => {
    const { soundEnabled, sfxVolume } = useGameStore.getState();
    if (!soundEnabled || sfxVolume <= 0.005 || typeof window === 'undefined') return;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      if (!ctxRef.current || ctxRef.current.state === 'closed') {
        ctxRef.current = new AudioCtx();
      }
      const ctx = ctxRef.current;
      if (ctx.state === 'suspended') {
        void ctx.resume().catch(() => {});
      }

      const now = ctx.currentTime;
      const durSec = Math.max(0.08, durationMs / 1000);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const peak = Math.max(0.002, 0.22 * sfxVolume);

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freqHz, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(peak, now + 0.018);
      gain.gain.setValueAtTime(peak * 0.85, Math.max(now + 0.02, now + durSec - 0.06));
      gain.gain.exponentialRampToValueAtTime(0.0001, now + durSec);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + durSec + 0.02);
    } catch {
      // Sem crash se Web Audio estiver indisponível
    }
  }, []);

  const schedulePlayback = useCallback(
    (sequence: readonly SimonPadId[], round: number) => {
      clearScheduledTimers();
      const { toneMs, gapMs } = getSimonPlaybackTiming(difficulty, round);
      let cursorMs = 260;

      sequence.forEach((padId) => {
        const pad = SIMON_PADS[padId];
        const tOn = window.setTimeout(() => {
          if (!mountedRef.current) return;
          setActivePad(padId);
          playMusicalTone(pad.freqHz, toneMs);
        }, cursorMs);

        const tOff = window.setTimeout(() => {
          if (!mountedRef.current) return;
          setActivePad((curr) => (curr === padId ? null : curr));
        }, cursorMs + toneMs);

        timersRef.current.push(tOn, tOff);
        cursorMs += toneMs + gapMs;
      });

      const tDone = window.setTimeout(() => {
        if (!mountedRef.current) return;
        setActivePad(null);
        setGameState((curr) => finishSimonShowing(curr));
      }, cursorMs + 40);
      timersRef.current.push(tDone);
    },
    [clearScheduledTimers, difficulty, playMusicalTone],
  );

  // Reproduz sequência automaticamente ao entrar em 'showing'
  useEffect(() => {
    if (gameState.phase !== 'showing' || pauseOverlay !== 'none' || result) return;
    schedulePlayback(gameState.sequence, gameState.round);
    return () => clearScheduledTimers();
  }, [clearScheduledTimers, gameState.phase, gameState.round, gameState.sequence, pauseOverlay, result, schedulePlayback]);

  // Avança para a próxima sequência após pequeno intervalo comemorativo
  useEffect(() => {
    if (gameState.phase !== 'round_clear' || pauseOverlay !== 'none' || result) return;
    const id = window.setTimeout(() => {
      if (!mountedRef.current) return;
      setGameState((curr) => startSimonShowing(curr));
    }, 680);
    timersRef.current.push(id);
    return () => window.clearTimeout(id);
  }, [gameState.phase, pauseOverlay, result]);

  const handleStart = useCallback(() => {
    if (result || pauseOverlay !== 'none') return;
    // Garante criação do AudioContext dentro do gesto inicial do usuário
    playMusicalTone(SIMON_PADS[0].freqHz, 80);
    setGameState((curr) => startSimonShowing(curr));
  }, [pauseOverlay, playMusicalTone, result]);

  const handlePadPress = useCallback(
    (padId: SimonPadId) => {
      if (result || pauseOverlay !== 'none' || gameState.phase !== 'input') return;

      const pad = SIMON_PADS[padId];
      setActivePad(padId);
      const tFlash = window.setTimeout(() => {
        setActivePad((curr) => (curr === padId ? null : curr));
      }, 220);
      timersRef.current.push(tFlash);

      const outcome = pressSimonPad(gameState, padId);
      if (outcome.outcome === 'ignored') return;

      setGameState(outcome.state);

      if (outcome.outcome === 'lost') {
        playFeel('error');
        playMusicalTone(138.59, 420);
        recordDefeat(1);
        const tEnd = window.setTimeout(() => {
          if (!mountedRef.current) return;
          setResult({
            won: false,
            stars: 0,
            title: 'Sequência Quebrada!',
            subtitle: `Você chegou à rodada ${outcome.state.round} de ${outcome.state.targetRounds}.`,
          });
        }, 420);
        timersRef.current.push(tEnd);
        return;
      }

      playMusicalTone(pad.freqHz, 260);

      if (outcome.outcome === 'won') {
        const stars = computeSimonStars(outcome.state);
        completeLevel('simon' as GameId, difficulty, stars, outcome.state.score);
        playFeel('victory');
        const tWin = window.setTimeout(() => {
          if (!mountedRef.current) return;
          setResult({
            won: true,
            stars,
            title: 'Ouvido Absoluto!',
            subtitle: `Você completou todas as ${outcome.state.targetRounds} rodadas!`,
          });
        }, 380);
        timersRef.current.push(tWin);
      } else if (outcome.outcome === 'round_clear') {
        playFeel('tap');
      }
    },
    [completeLevel, difficulty, gameState, pauseOverlay, playMusicalTone, recordDefeat, result],
  );

  const handleTogglePause = useCallback(() => {
    setPauseOverlay((curr) => {
      if (curr === 'paused') {
        // Se estava tocando sequência quando pausou, reinicia a apresentação ao voltar
        return 'none';
      }
      clearScheduledTimers();
      setActivePad(null);
      return 'paused';
    });
  }, [clearScheduledTimers]);

  const resetGame = useCallback(
    (nextLevel: number) => {
      clearScheduledTimers();
      setActivePad(null);
      setGameState(createSimonGame(difficulty, nextLevel));
      setPauseOverlay('none');
      setResult(null);
    },
    [clearScheduledTimers, difficulty],
  );

  const handleConfirmSurrender = useCallback(() => {
    clearScheduledTimers();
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

  const statusText =
    gameState.phase === 'idle'
      ? 'Toque em Iniciar'
      : gameState.phase === 'showing'
        ? 'Ouça...'
        : gameState.phase === 'input'
          ? 'Sua vez!'
          : gameState.phase === 'round_clear'
            ? 'Excelente!'
            : gameState.phase === 'won'
              ? 'Vitória!'
              : 'Ops!';

  const statusBadgeClass =
    gameState.phase === 'showing'
      ? 'bg-indigo-600 text-white'
      : gameState.phase === 'input'
        ? 'bg-emerald-600 text-white'
        : gameState.phase === 'round_clear' || gameState.phase === 'won'
          ? 'bg-amber-400 text-slate-950'
          : gameState.phase === 'lost'
            ? 'bg-rose-600 text-white'
            : 'milkfed-elevated milkfed-text-primary border';

  const progressPct = Math.min(
    100,
    Math.round(((gameState.phase === 'won' ? gameState.targetRounds : gameState.round - 1) / gameState.targetRounds) * 100),
  );

  return (
    <GameBackdrop
      backgroundUrl="/backgrounds/sudoku-bg.webp"
      overlayClassName="bg-slate-950/35 dark:bg-slate-950/65"
    >
      <GameHud
        title="Genius Musical"
        levelLabel={`Nível ${gameState.level} • Meta ${gameState.targetRounds} rodadas`}
        difficulty={difficulty}
        difficultyLabelOverride={getDifficultyLabelForGame('simon' as GameId, difficulty)}
        paused={pauseOverlay !== 'none'}
        onBack={onBack}
        onPause={!result ? handleTogglePause : undefined}
        onSurrender={!result ? () => setPauseOverlay('confirm_surrender') : undefined}
        onRestart={() => resetGame(gameState.level)}
      />

      {/* Indicadores de rodada, meta e status */}
      <section className="mx-auto w-full max-w-md shrink-0 overflow-x-hidden px-3 pt-3">
        <div className="milkfed-card rounded-2xl border p-3 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-3 text-xs font-extrabold sm:text-sm">
              <span className="milkfed-text-primary">
                Rodada <strong className="font-mono">{gameState.round}/{gameState.targetRounds}</strong>
              </span>
              <span className="milkfed-text-secondary">
                Pts: <strong className="milkfed-text-primary font-mono">{gameState.score}</strong>
              </span>
            </div>
            <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-xs font-black ${statusBadgeClass}`}>
              {gameState.phase === 'showing' && <Ear className="h-3.5 w-3.5" />}
              {gameState.phase === 'input' && <Hand className="h-3.5 w-3.5" />}
              {gameState.phase === 'round_clear' && <Sparkles className="h-3.5 w-3.5" />}
              <span>{statusText}</span>
            </span>
          </div>

          <div className="milkfed-muted mt-2.5 h-2.5 w-full overflow-hidden rounded-full border">
            <div
              style={{ width: `${progressPct}%` }}
              className="h-full rounded-full bg-gradient-to-r from-emerald-500 via-amber-400 to-sky-500 transition-all duration-300"
            />
          </div>
        </div>
      </section>

      {/* Disco clássico de 4 pads musicais */}
      <main className="mx-auto flex min-h-0 w-full max-w-md flex-1 items-center justify-center overflow-x-hidden px-4 py-4">
        <div className="relative aspect-square w-full max-w-[360px] rounded-full border-4 border-slate-800 bg-slate-950 p-3 shadow-[0_20px_50px_rgba(0,0,0,0.5)]">
          <div className="grid h-full w-full grid-cols-2 grid-rows-2 gap-3">
            {SIMON_PADS.map((pad) => {
              const isLit = activePad === pad.id;
              const isError = gameState.lastErrorPad === pad.id && gameState.phase === 'lost';
              const disabled = gameState.phase !== 'input' || pauseOverlay !== 'none' || Boolean(result);

              return (
                <button
                  key={pad.id}
                  type="button"
                  onClick={() => handlePadPress(pad.id)}
                  disabled={disabled}
                  aria-label={`Pad ${pad.label} nota ${pad.note}`}
                  style={
                    isLit
                      ? {
                          boxShadow: `0 0 32px ${pad.glowHex}, inset 0 0 24px rgba(255,255,255,0.65)`,
                        }
                      : undefined
                  }
                  className={`relative flex min-h-[110px] min-w-[110px] cursor-pointer items-center justify-center border-2 bg-gradient-to-br transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-white disabled:cursor-default ${
                    PAD_CORNER_CLASSES[pad.id]
                  } ${
                    isLit
                      ? `${pad.activeClass} scale-[1.03] border-white brightness-125`
                      : isError
                        ? 'from-rose-400 to-rose-600 border-white animate-pulse'
                        : `${pad.baseClass} border-white/25 brightness-90 hover:brightness-105`
                  }`}
                >
                  <span className="sr-only">{pad.label}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 font-mono text-[11px] font-black transition-opacity ${
                      isLit
                        ? 'bg-slate-950/75 text-white opacity-100'
                        : 'bg-black/30 text-white/85 opacity-80'
                    }`}
                  >
                    {pad.note}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Miolo central do Genius */}
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="pointer-events-auto flex h-24 w-24 flex-col items-center justify-center rounded-full border-4 border-slate-700 bg-slate-900 text-center shadow-2xl sm:h-28 sm:w-28">
              {gameState.phase === 'idle' ? (
                <button
                  type="button"
                  onClick={handleStart}
                  className="flex h-full w-full flex-col items-center justify-center gap-0.5 rounded-full bg-gradient-to-br from-amber-400 to-orange-500 text-slate-950 shadow-inner transition-transform active:scale-95"
                >
                  <Play className="h-6 w-6 fill-slate-950" />
                  <span className="text-[11px] font-black tracking-wide uppercase">Iniciar</span>
                </button>
              ) : (
                <>
                  <span className="font-mono text-2xl font-black text-white sm:text-3xl">
                    {gameState.phase === 'input'
                      ? `${gameState.inputIndex}/${gameState.sequence.length}`
                      : gameState.round}
                  </span>
                  <span className="text-[10px] font-bold tracking-wider text-slate-300 uppercase">
                    {gameState.phase === 'input' ? 'passos' : 'rodada'}
                  </span>
                </>
              )}
            </div>
          </div>
        </div>
      </main>

      {/* Rodapé */}
      <footer className="pb-safe mx-auto flex w-full max-w-md shrink-0 items-center gap-2 overflow-x-hidden px-3 pt-1">
        {gameState.phase === 'idle' ? (
          <button
            type="button"
            onClick={handleStart}
            className="arcade-btn-3d flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-2xl border-b-[#C2410C] bg-[#FF6B00] px-4 text-sm font-black text-white shadow-md"
          >
            <Play className="h-4 w-4 fill-white" />
            <span>Começar Sequência</span>
          </button>
        ) : (
          <div className="milkfed-card milkfed-text-secondary flex min-h-[44px] min-w-0 flex-1 items-center justify-center rounded-2xl border px-3 text-xs font-extrabold">
            <span className="truncate">
              {gameState.phase === 'showing'
                ? 'Memorize a ordem das cores e notas'
                : 'Repita a sequência tocando nos 4 pads'}
            </span>
          </div>
        )}

        <button
          type="button"
          onClick={() => resetGame(gameState.level)}
          className="milkfed-elevated milkfed-text-primary flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-2xl border border-b-2 px-4 text-xs font-black shadow-xs active:scale-95"
        >
          <RotateCcw className="h-4 w-4" />
          <span>Reiniciar</span>
        </button>
      </footer>

      <GamePauseModal
        mode={pauseOverlay}
        gameTitle="Genius Musical"
        onResume={handleTogglePause}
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
          { label: 'Rodadas', value: `${gameState.bestRound}/${gameState.targetRounds}` },
          { label: 'Pontuação', value: gameState.score },
        ]}
        onNextLevel={result?.won ? () => resetGame(gameState.level + 1) : undefined}
        onRetry={() => resetGame(gameState.level)}
        onBackToMenu={onBack}
      />
    </GameBackdrop>
  );
}
