import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Box,
  Footprints,
  RotateCcw,
  Target,
  Undo2,
} from 'lucide-react';
import { DIFFICULTY_LABELS, type Difficulty, type DifficultyProgress } from '../../types/game';
import { useGameStore } from '../../store/useGameStore';
import { GameBackdrop } from '../../components/GameBackdrop';
import { GameHud } from '../../components/GameHud';
import { GamePauseModal, type PauseOverlayMode } from '../../components/GamePauseModal';
import { GameResultModal } from '../../components/GameResultModal';
import { audioEngine } from '../../utils/audio';
import {
  buildSessionKey,
  clearGameSession,
  loadGameSession,
  saveGameSession,
} from '../../utils/sessionStorage';
import { playFeel } from '../shared/gameFeel';
import {
  applySokobanMove,
  countBoxesOnGoals,
  getSokobanLevelByIndex,
  getSokobanLevelsForDifficulty,
  getSokobanStars,
  hasAnyDeadlockedBox,
  isCornerDeadlock,
  isSokobanWon,
  parseSokobanLevel,
  type SokobanDir,
  type SokobanState,
} from './engine';

interface SokobanGameProps {
  difficulty: Difficulty;
  onBack: () => void;
}

interface SavedSokobanSession {
  level: number;
  state: SokobanState;
  history: SokobanState[];
}

export function SokobanGame({ difficulty, onBack }: SokobanGameProps) {
  const { progress, completeLevel, recordDefeat } = useGameStore();
  const gameProgressMap = (
    progress as unknown as Record<string, Record<Difficulty, DifficultyProgress> | undefined>
  ).sokoban;
  const diffProgress = gameProgressMap?.[difficulty];
  const initialLevel = diffProgress?.level ?? 1;
  const totalInDiff = getSokobanLevelsForDifficulty(difficulty).length;
  const sessionKey = buildSessionKey('sokoban' as never, difficulty);

  const [initialBoot] = useState<SavedSokobanSession>(() => {
    const saved = loadGameSession<SavedSokobanSession>(sessionKey);
    if (
      saved &&
      saved.state &&
      Array.isArray(saved.state.walls) &&
      Array.isArray(saved.state.boxes) &&
      !isSokobanWon(saved.state)
    ) {
      return saved;
    }
    const def = getSokobanLevelByIndex(difficulty, initialLevel);
    return {
      level: initialLevel,
      state: parseSokobanLevel(def),
      history: [],
    };
  });

  const [level, setLevel] = useState(initialBoot.level);
  const [state, setState] = useState<SokobanState>(initialBoot.state);
  const [history, setHistory] = useState<SokobanState[]>(initialBoot.history);
  const [pauseOverlay, setPauseOverlay] = useState<PauseOverlayMode>('none');
  const [result, setResult] = useState<{ won: boolean; stars: number; subtitle: string } | null>(null);

  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);
  const levelDef = useMemo(() => getSokobanLevelByIndex(difficulty, level), [difficulty, level]);

  useEffect(() => {
    if (result || isSokobanWon(state)) {
      clearGameSession(sessionKey);
    } else {
      saveGameSession<SavedSokobanSession>(sessionKey, {
        level,
        state,
        history: history.slice(-120),
      });
    }
  }, [history, level, result, sessionKey, state]);

  const startLevel = useCallback(
    (nextLevel: number) => {
      clearGameSession(sessionKey);
      const def = getSokobanLevelByIndex(difficulty, nextLevel);
      setLevel(nextLevel);
      setState(parseSokobanLevel(def));
      setHistory([]);
      setPauseOverlay('none');
      setResult(null);
    },
    [difficulty, sessionKey],
  );

  const handleMove = useCallback(
    (dir: SokobanDir) => {
      if (result || pauseOverlay !== 'none') return;
      const outcome = applySokobanMove(state, dir);
      if (!outcome.moved) {
        playFeel('error');
        return;
      }

      setHistory((prev) => [...prev, state]);
      setState(outcome.state);

      if (outcome.won) {
        const stars = getSokobanStars(outcome.state.moves, levelDef);
        const optimal = levelDef.solutionMoves.length;
        const score = Math.max(200, 1000 - Math.max(0, outcome.state.moves - optimal) * 18);
        completeLevel('sokoban' as never, difficulty, stars, score);
        playFeel('victory');
        setResult({
          won: true,
          stars,
          subtitle: `Fase "${levelDef.name}" concluída em ${outcome.state.moves} passos e ${outcome.state.pushes} empurrões!`,
        });
      } else if (outcome.pushed) {
        try {
          audioEngine.playPieceMove(false);
        } catch {
          // Audio unavailable
        }
        playFeel('drop');
      } else {
        playFeel('tap');
      }
    },
    [completeLevel, difficulty, levelDef, pauseOverlay, result, state],
  );

  const handleUndo = useCallback(() => {
    if (result || pauseOverlay !== 'none' || history.length === 0) return;
    const prev = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    setState(prev);
    playFeel('tap');
  }, [history, pauseOverlay, result]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (result || pauseOverlay !== 'none') return;
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        e.preventDefault();
        handleMove('U');
      } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        e.preventDefault();
        handleMove('D');
      } else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        handleMove('L');
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        handleMove('R');
      } else if (e.key === 'z' || e.key === 'Z' || e.key === 'Backspace') {
        e.preventDefault();
        handleUndo();
      } else if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        startLevel(level);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleMove, handleUndo, level, pauseOverlay, result, startLevel]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    swipeStartRef.current = { x: e.clientX, y: e.clientY };
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const start = swipeStartRef.current;
    swipeStartRef.current = null;
    if (!start) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    const threshold = 24;
    if (Math.hypot(dx, dy) < threshold) return;
    if (Math.abs(dx) > Math.abs(dy)) {
      handleMove(dx > 0 ? 'R' : 'L');
    } else {
      handleMove(dy > 0 ? 'D' : 'U');
    }
  };

  const handleSurrender = () => {
    setPauseOverlay('none');
    clearGameSession(sessionKey);
    recordDefeat(0);
    onBack();
  };

  const onGoals = countBoxesOnGoals(state);
  const deadlocked = hasAnyDeadlockedBox(state);
  const boxMap = useMemo(() => {
    const set = new Set<string>();
    for (const b of state.boxes) set.add(`${b.row},${b.col}`);
    return set;
  }, [state.boxes]);

  const dpadBtnClass =
    'milkfed-elevated milkfed-text-primary flex h-12 w-12 min-h-[48px] min-w-[48px] items-center justify-center rounded-2xl border-2 border-b-4 shadow-sm transition-transform active:translate-y-0.5 active:scale-95';

  return (
    <GameBackdrop backgroundUrl="/backgrounds/ludo-bg.webp">
      <GameHud
        title="Sokoban"
        levelLabel={`Fase ${((level - 1) % totalInDiff) + 1}/${totalInDiff} • ${levelDef.name}`}
        difficulty={difficulty}
        difficultyLabelOverride={DIFFICULTY_LABELS[difficulty]}
        paused={pauseOverlay !== 'none'}
        onBack={onBack}
        onPause={() => setPauseOverlay((m) => (m === 'none' ? 'paused' : 'none'))}
        onSurrender={() => setPauseOverlay('confirm_surrender')}
        onRestart={() => startLevel(level)}
      />

      <main className="mx-auto flex min-h-0 w-full max-w-md flex-1 flex-col items-center justify-between gap-2 overflow-x-hidden px-3 py-2.5 pb-safe">
        {/* Métricas */}
        <section className="flex w-full min-w-0 flex-col gap-1.5">
          <div className="grid grid-cols-3 gap-2">
            <div className="milkfed-card rounded-2xl border px-2 py-1.5 text-center shadow-xs">
              <div className="milkfed-text-secondary flex items-center justify-center gap-1 text-[13px] font-extrabold uppercase">
                <Target className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
                <span>Alvos</span>
              </div>
              <div className="milkfed-text-primary font-mono text-base font-black">
                {onGoals}/{state.boxes.length}
              </div>
            </div>

            <div className="milkfed-card rounded-2xl border px-2 py-1.5 text-center shadow-xs">
              <div className="milkfed-text-secondary flex items-center justify-center gap-1 text-[13px] font-extrabold uppercase">
                <Footprints className="h-3.5 w-3.5 shrink-0" />
                <span>Passos</span>
              </div>
              <div className="milkfed-text-primary font-mono text-base font-black">
                {state.moves}
              </div>
            </div>

            <div className="milkfed-card rounded-2xl border px-2 py-1.5 text-center shadow-xs">
              <div className="milkfed-text-secondary flex items-center justify-center gap-1 text-[13px] font-extrabold uppercase">
                <Box className="h-3.5 w-3.5 shrink-0 text-amber-500" />
                <span>Empurros</span>
              </div>
              <div className="milkfed-text-primary font-mono text-base font-black">
                {state.pushes}
              </div>
            </div>
          </div>

          {deadlocked && (
            <div className="flex items-center justify-center gap-1.5 rounded-xl border border-amber-400/60 bg-amber-100/95 px-3 py-1.5 text-[13px] leading-snug font-extrabold text-amber-950 dark:border-amber-500/50 dark:bg-amber-950/80 dark:text-amber-200">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>Uma caixa está travada no canto — use Desfazer ou Reiniciar</span>
            </div>
          )}
        </section>

        {/* Grade Sokoban */}
        <section className="flex min-h-0 w-full flex-1 items-center justify-center">
          <div
            onPointerDown={handlePointerDown}
            onPointerUp={handlePointerUp}
            className="arcade-card-shadow flex aspect-square w-full max-w-[356px] touch-none items-center justify-center rounded-3xl border-2 border-stone-700/80 bg-stone-900/90 p-2.5 shadow-2xl select-none"
          >
            <div
              className="grid h-full w-full gap-[2px]"
              style={{
                gridTemplateColumns: `repeat(${state.cols}, minmax(0, 1fr))`,
                gridTemplateRows: `repeat(${state.rows}, minmax(0, 1fr))`,
              }}
            >
              {Array.from({ length: state.rows * state.cols }, (_, idx) => {
                const r = Math.floor(idx / state.cols);
                const c = idx % state.cols;
                const isWall = state.walls[r][c];
                const isGoal = state.goals[r][c];
                const hasBox = boxMap.has(`${r},${c}`);
                const isPlayer = state.player.row === r && state.player.col === c;
                const isStuck = hasBox && !isGoal && isCornerDeadlock(state, r, c);

                if (isWall) {
                  return (
                    <div
                      key={idx}
                      className="rounded-md border border-stone-500/60 bg-gradient-to-br from-stone-600 to-stone-800 shadow-inner"
                    />
                  );
                }

                return (
                  <div
                    key={idx}
                    className={`relative flex items-center justify-center rounded-md ${
                      isGoal ? 'bg-emerald-950/70' : 'bg-stone-800/70'
                    }`}
                  >
                    {isGoal && !hasBox && (
                      <div className="h-3.5 w-3.5 rounded-full border-2 border-emerald-400 bg-emerald-500/40 shadow-xs shadow-emerald-400/50" />
                    )}

                    {hasBox && (
                      <div
                        className={`flex h-[84%] w-[84%] items-center justify-center rounded-lg border-2 border-b-4 shadow-md transition-colors ${
                          isGoal
                            ? 'border-emerald-200 border-b-emerald-800 bg-gradient-to-br from-emerald-400 to-teal-600'
                            : isStuck
                              ? 'border-rose-200 border-b-rose-800 bg-gradient-to-br from-rose-500 to-red-700'
                              : 'border-amber-200 border-b-amber-900 bg-gradient-to-br from-amber-400 to-orange-600'
                        }`}
                      >
                        <div className="h-1/2 w-1/2 rounded-sm border border-white/50 bg-white/15" />
                      </div>
                    )}

                    {isPlayer && (
                      <div className="absolute flex h-[78%] w-[78%] items-center justify-center rounded-full border-2 border-white bg-gradient-to-br from-sky-400 to-indigo-600 shadow-lg">
                        <div className="h-2 w-2 rounded-full bg-white" />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Controles D-Pad >= 48px + Desfazer / Reiniciar */}
        <section className="flex w-full max-w-[356px] items-center justify-between gap-2">
          <button
            type="button"
            disabled={history.length === 0}
            aria-label="Desfazer movimento"
            onClick={handleUndo}
            className="milkfed-elevated milkfed-text-primary flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-2xl border border-b-2 px-3 py-2 text-[13px] font-black shadow-xs disabled:opacity-40"
          >
            <Undo2 className="h-5 w-5" />
            <span>Desfazer</span>
          </button>

          <div className="grid grid-cols-3 grid-rows-3 gap-1.5">
            <div />
            <button
              type="button"
              aria-label="Mover para cima"
              onClick={() => handleMove('U')}
              className={dpadBtnClass}
            >
              <ArrowUp className="h-6 w-6" />
            </button>
            <div />
            <button
              type="button"
              aria-label="Mover para esquerda"
              onClick={() => handleMove('L')}
              className={dpadBtnClass}
            >
              <ArrowLeft className="h-6 w-6" />
            </button>
            <button
              type="button"
              aria-label="Mover para baixo"
              onClick={() => handleMove('D')}
              className={dpadBtnClass}
            >
              <ArrowDown className="h-6 w-6" />
            </button>
            <button
              type="button"
              aria-label="Mover para direita"
              onClick={() => handleMove('R')}
              className={dpadBtnClass}
            >
              <ArrowRight className="h-6 w-6" />
            </button>
          </div>

          <button
            type="button"
            aria-label="Reiniciar fase"
            onClick={() => startLevel(level)}
            className="milkfed-elevated milkfed-text-primary flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-2xl border border-b-2 px-3 py-2 text-[13px] font-black shadow-xs"
          >
            <RotateCcw className="h-5 w-5" />
            <span>Reiniciar</span>
          </button>
        </section>
      </main>

      <GamePauseModal
        mode={pauseOverlay}
        gameTitle="Sokoban"
        onResume={() => setPauseOverlay('none')}
        onRestart={() => startLevel(level)}
        onRequestSurrender={() => setPauseOverlay('confirm_surrender')}
        onConfirmSurrender={handleSurrender}
      />

      <GameResultModal
        open={Boolean(result)}
        won={Boolean(result?.won)}
        title="Armazém Organizado!"
        subtitle={result?.subtitle ?? ''}
        stars={result?.stars ?? 0}
        stats={[
          { label: 'Passos', value: state.moves },
          { label: 'Empurrões', value: state.pushes },
          { label: 'Par Ótimo', value: levelDef.solutionMoves.length },
          { label: 'Fase', value: levelDef.name },
        ]}
        onNextLevel={result?.won ? () => startLevel(level + 1) : undefined}
        onRetry={() => startLevel(level)}
        onBackToMenu={onBack}
      />
    </GameBackdrop>
  );
}
