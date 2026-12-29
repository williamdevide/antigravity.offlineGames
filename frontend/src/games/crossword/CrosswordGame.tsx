import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Delete,
  Eye,
  Lightbulb,
} from 'lucide-react';
import { getDifficultyLabelForGame, type Difficulty } from '../../types/game';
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
  computeCrosswordStars,
  createCrosswordGame,
  eraseCrosswordCell,
  getActiveCrosswordWord,
  getCrosswordProgress,
  inputCrosswordLetter,
  moveCrosswordCursor,
  selectCrosswordCell,
  selectCrosswordWord,
  useCrosswordHint,
  type CrosswordState,
} from './engine';

interface CrosswordGameProps {
  difficulty: Difficulty;
  onBack: () => void;
}

const KEYBOARD_ROWS: readonly (readonly string[])[] = [
  ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
  ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L'],
  ['Z', 'X', 'C', 'V', 'B', 'N', 'M', 'BACK'],
];

function readSafeLevel(
  progress: ReturnType<typeof useGameStore.getState>['progress'],
  gameId: string,
  difficulty: Difficulty,
): number {
  const map = progress as unknown as Record<string, typeof progress.arrows | undefined>;
  return map[gameId]?.[difficulty]?.level ?? 1;
}

export function CrosswordGame({ difficulty, onBack }: CrosswordGameProps) {
  const { progress, completeLevel, recordDefeat } = useGameStore();
  const initialLevel = readSafeLevel(progress, 'crossword', difficulty);
  const sessionKey = useMemo(() => buildSessionKey('crossword' as never, difficulty), [difficulty]);

  const [state, setState] = useState<CrosswordState>(() => {
    const saved = loadGameSession<CrosswordState>(sessionKey);
    if (saved && saved.status === 'playing' && saved.puzzle && Array.isArray(saved.grid)) {
      return saved;
    }
    return createCrosswordGame(difficulty, initialLevel);
  });

  const [pauseOverlay, setPauseOverlay] = useState<PauseOverlayMode>('none');
  const [result, setResult] = useState<{
    won: boolean;
    stars: number;
    title: string;
    subtitle: string;
  } | null>(null);

  const concludedRef = useRef(false);
  const timersRef = useRef<number[]>([]);

  const clearTimers = useCallback(() => {
    for (const id of timersRef.current) window.clearTimeout(id);
    timersRef.current = [];
  }, []);

  const scheduleTimer = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timersRef.current.push(id);
  }, []);

  useEffect(() => () => clearTimers(), [clearTimers]);

  useEffect(() => {
    if (state.status === 'playing') {
      saveGameSession(sessionKey, state);
    } else {
      clearGameSession(sessionKey);
    }
  }, [sessionKey, state]);

  // Conclusão fora do updater
  useEffect(() => {
    if (concludedRef.current || state.status !== 'won') return;
    concludedRef.current = true;
    const stars = computeCrosswordStars(state);
    const score = 200 + stars * 100 - state.revealedCells.length * 25;
    completeLevel('crossword' as never, difficulty, stars, Math.max(100, score));
    playFeel('victory');
    scheduleTimer(() => {
      setResult({
        won: true,
        stars,
        title: 'Grade Completa!',
        subtitle: `Você resolveu "${state.puzzle.title}"!`,
      });
    }, 450);
  }, [completeLevel, difficulty, scheduleTimer, state]);

  const activeWord = getActiveCrosswordWord(state);
  const boardProgress = useMemo(() => getCrosswordProgress(state), [state]);
  const completedWordSet = useMemo(
    () => new Set(boardProgress.completedWordIds),
    [boardProgress.completedWordIds],
  );
  const revealedSet = useMemo(() => new Set(state.revealedCells), [state.revealedCells]);

  const activeCellsSet = useMemo(() => {
    const s = new Set<string>();
    if (activeWord) {
      for (const c of activeWord.cells) s.add(`${c.row},${c.col}`);
    }
    return s;
  }, [activeWord]);

  const completedCellsSet = useMemo(() => {
    const s = new Set<string>();
    for (const w of state.puzzle.words) {
      if (completedWordSet.has(w.id)) {
        for (const c of w.cells) s.add(`${c.row},${c.col}`);
      }
    }
    return s;
  }, [completedWordSet, state.puzzle.words]);

  const handleLetter = useCallback(
    (letter: string) => {
      if (pauseOverlay !== 'none' || result || state.status !== 'playing') return;
      playFeel('tap');
      setState((curr) => inputCrosswordLetter(curr, letter));
    },
    [pauseOverlay, result, state.status],
  );

  const handleBackspace = useCallback(() => {
    if (pauseOverlay !== 'none' || result || state.status !== 'playing') return;
    playFeel('tap');
    setState((curr) => eraseCrosswordCell(curr));
  }, [pauseOverlay, result, state.status]);

  const handleHint = useCallback(() => {
    if (pauseOverlay !== 'none' || result || state.status !== 'playing') return;
    const { state: next, revealed } = useCrosswordHint(state);
    if (!revealed) return;
    audioEngine.playHint();
    setState(next);
  }, [pauseOverlay, result, state]);

  const handleCycleClue = useCallback(
    (delta: number) => {
      const list = state.puzzle.words;
      if (list.length === 0) return;
      const idx = list.findIndex((w) => w.id === activeWord?.id);
      const nextIdx = ((idx < 0 ? 0 : idx) + delta + list.length) % list.length;
      playFeel('tap');
      setState((curr) => selectCrosswordWord(curr, list[nextIdx].id));
    },
    [activeWord?.id, state.puzzle.words],
  );

  const resetGame = useCallback(
    (nextLevel: number) => {
      clearTimers();
      concludedRef.current = false;
      clearGameSession(sessionKey);
      setResult(null);
      setPauseOverlay('none');
      setState(createCrosswordGame(difficulty, nextLevel));
    },
    [clearTimers, difficulty, sessionKey],
  );

  // Teclado físico
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (pauseOverlay !== 'none' || result || state.status !== 'playing') return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'Backspace') {
        e.preventDefault();
        handleBackspace();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setState((curr) => moveCrosswordCursor(curr, -1, 0));
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setState((curr) => moveCrosswordCursor(curr, 1, 0));
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setState((curr) => moveCrosswordCursor(curr, 0, -1));
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setState((curr) => moveCrosswordCursor(curr, 0, 1));
      } else if (e.key === 'Tab') {
        e.preventDefault();
        handleCycleClue(e.shiftKey ? -1 : 1);
      } else if (/^[a-zA-ZÀ-ÿ]$/.test(e.key)) {
        e.preventDefault();
        handleLetter(e.key);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleBackspace, handleCycleClue, handleLetter, pauseOverlay, result, state.status]);

  const progressPct = Math.round((boardProgress.filled / Math.max(1, boardProgress.total)) * 100);
  const gridCols = state.puzzle.cols;

  return (
    <GameBackdrop
      backgroundUrl="/backgrounds/sudoku-bg.webp"
      overlayClassName="bg-slate-950/35 dark:bg-slate-950/65"
    >
      <div className="flex h-full w-full flex-col overflow-x-hidden">
        <GameHud
          title="Palavras Cruzadas"
          levelLabel={`Nível ${state.level} • ${state.puzzle.title} (${state.puzzle.rows}×${state.puzzle.cols})`}
          difficulty={difficulty}
          difficultyLabelOverride={getDifficultyLabelForGame('crossword' as never, difficulty)}
          paused={pauseOverlay !== 'none'}
          onBack={onBack}
          onPause={() => setPauseOverlay((c) => (c === 'paused' ? 'none' : 'paused'))}
          onSurrender={() => setPauseOverlay('confirm_surrender')}
          onRestart={() => resetGame(state.level)}
        />

        <main className="mx-auto flex min-h-0 w-full max-w-lg min-w-0 flex-1 flex-col justify-between gap-2 overflow-x-hidden overflow-y-auto px-2.5 py-2">
          {/* Card editorial da pista ativa no topo */}
          <div className="milkfed-elevated flex items-center gap-2 rounded-2xl border border-l-4 border-l-[#FF6B00] p-2.5 shadow-sm">
            <button
              type="button"
              onClick={() => handleCycleClue(-1)}
              aria-label="Pista anterior"
              className="milkfed-muted milkfed-text-primary flex h-11 w-10 shrink-0 items-center justify-center rounded-xl border border-b-2 active:scale-95"
            >
              <ArrowLeft className="h-4.5 w-4.5" />
            </button>

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span
                  aria-label={`${activeWord?.number} ${activeWord?.direction === 'H' ? 'Horizontal' : 'Vertical'}`}
                  className="shrink-0 rounded-md bg-indigo-600 px-2 py-0.5 text-xs font-black text-white uppercase"
                >
                  {activeWord?.number}{activeWord?.direction}
                </span>
                <span className="milkfed-text-secondary truncate text-[13px] font-bold uppercase">
                  {state.puzzle.theme} • {progressPct}%
                </span>
              </div>
              <p className="milkfed-text-primary mt-1 line-clamp-3 text-[15px] leading-snug font-extrabold sm:text-base">
                {activeWord?.clue}
              </p>
            </div>

            <button
              type="button"
              onClick={() => handleCycleClue(1)}
              aria-label="Próxima pista"
              className="milkfed-muted milkfed-text-primary flex h-11 w-10 shrink-0 items-center justify-center rounded-xl border border-b-2 active:scale-95"
            >
              <ArrowRight className="h-4.5 w-4.5" />
            </button>
          </div>

          {/* Grade das palavras cruzadas */}
          <div className="flex min-h-0 flex-1 items-center justify-center py-0.5">
            <div
              className="milkfed-card grid w-full max-w-[370px] gap-[2px] rounded-2xl border-2 border-slate-800/80 bg-slate-900 p-1.5 shadow-xl dark:border-slate-600"
              style={{
                gridTemplateColumns: `repeat(${gridCols}, minmax(0, 1fr))`,
              }}
              aria-label="Tabuleiro de Palavras Cruzadas"
            >
              {state.puzzle.solution.map((row, r) =>
                row.map((target, c) => {
                  const key = `${r},${c}`;
                  if (target === null) {
                    return (
                      <div
                        key={key}
                        className="aspect-square rounded-[4px] bg-slate-950/90"
                        aria-hidden="true"
                      />
                    );
                  }

                  const val = state.grid[r][c];
                  const num = state.puzzle.cellNumbers[r][c];
                  const isSelected = state.selectedRow === r && state.selectedCol === c;
                  const isActiveWord = activeCellsSet.has(key);
                  const isCompleted = completedCellsSet.has(key);
                  const isRevealed = revealedSet.has(key);
                  const isWrong = state.showErrors && Boolean(val) && val !== target;

                  let cellClasses = 'bg-white text-slate-900 dark:bg-slate-100 dark:text-slate-950';
                  if (isSelected) {
                    cellClasses = 'bg-amber-300 text-slate-950 ring-2 ring-orange-500 z-10';
                  } else if (isWrong) {
                    cellClasses = 'bg-rose-200 text-rose-950';
                  } else if (isCompleted) {
                    cellClasses = 'bg-emerald-200 text-emerald-950';
                  } else if (isRevealed) {
                    cellClasses = 'bg-sky-200 text-sky-950';
                  } else if (isActiveWord) {
                    cellClasses = 'bg-indigo-100 text-slate-950';
                  }

                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => {
                        playFeel('tap');
                        setState((curr) => selectCrosswordCell(curr, r, c));
                      }}
                      aria-label={`Linha ${r + 1}, coluna ${c + 1}${val ? `, letra ${val}` : ''}`}
                      className={`relative flex aspect-square min-w-0 items-center justify-center rounded-[5px] font-mono font-black transition-colors focus:outline-none ${cellClasses} ${
                        gridCols >= 8 ? 'text-[15px] sm:text-base' : 'text-lg sm:text-xl'
                      }`}
                    >
                      {num !== null && (
                        <span className="pointer-events-none absolute top-[1px] left-[2px] font-sans text-xs leading-none font-black text-slate-700">
                          {num}
                        </span>
                      )}
                      <span className={num !== null ? 'translate-y-[3px]' : ''}>{val}</span>
                    </button>
                  );
                }),
              )}
            </div>
          </div>

          {/* Barra de utilidades */}
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                playFeel('tap');
                setState((curr) => ({ ...curr, showErrors: !curr.showErrors }));
              }}
              className={`flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-2xl border border-b-2 px-3 text-sm font-black shadow-xs active:scale-95 ${
                state.showErrors
                  ? 'border-rose-600 bg-rose-500 text-white'
                  : 'milkfed-elevated milkfed-text-primary'
              }`}
            >
              <Eye className="h-4 w-4" />
              <span>{state.showErrors ? 'Ocultar Erros' : 'Validar'}</span>
            </button>

            <div className="milkfed-card flex min-h-[44px] items-center gap-1.5 rounded-2xl border px-3 text-sm font-black">
              <CheckCircle2 className="h-4.5 w-4.5 text-emerald-500" />
              <span className="milkfed-text-primary font-mono">
                {boardProgress.completedWordIds.length}/{state.puzzle.words.length}
              </span>
            </div>

            <button
              type="button"
              onClick={handleHint}
              disabled={state.hintsLeft <= 0}
              className="milkfed-elevated milkfed-text-primary flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-2xl border border-b-2 px-3 text-sm font-black shadow-xs active:scale-95 disabled:opacity-45"
            >
              <Lightbulb className="h-4 w-4 text-amber-500" />
              <span>Dica ({state.hintsLeft})</span>
            </button>
          </div>

          {/* Teclado compacto PT-BR */}
          <div className="pb-safe flex w-full flex-col gap-1" aria-label="Teclado de letras">
            {KEYBOARD_ROWS.map((row, rIdx) => (
              <div
                key={rIdx}
                className={`flex w-full justify-center gap-1 ${rIdx === 1 ? 'px-2.5' : ''}`}
              >
                {row.map((key) => {
                  if (key === 'BACK') {
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={handleBackspace}
                        aria-label="Apagar letra"
                        className="milkfed-elevated milkfed-text-primary flex min-h-[46px] min-w-[48px] items-center justify-center rounded-xl border-b-2 border-slate-300 shadow-xs active:scale-95 dark:border-slate-600"
                      >
                        <Delete className="h-4.5 w-4.5" />
                      </button>
                    );
                  }
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => handleLetter(key)}
                      aria-label={`Digitar ${key}`}
                      className="milkfed-elevated milkfed-text-primary flex min-h-[46px] min-w-0 flex-1 items-center justify-center rounded-xl border-b-2 border-slate-300 font-mono text-[15px] font-black shadow-xs active:scale-95 sm:text-base dark:border-slate-600"
                    >
                      {key}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </main>
      </div>

      <GamePauseModal
        mode={pauseOverlay}
        gameTitle="Palavras Cruzadas"
        onResume={() => setPauseOverlay('none')}
        onRestart={() => resetGame(state.level)}
        onRequestSurrender={() => setPauseOverlay('confirm_surrender')}
        onConfirmSurrender={() => {
          clearTimers();
          concludedRef.current = true;
          clearGameSession(sessionKey);
          recordDefeat(1);
          audioEngine.playDefeat();
          setPauseOverlay('none');
          setResult({
            won: false,
            stars: 0,
            title: 'Partida Encerrada',
            subtitle: `Você concluiu ${boardProgress.completedWordIds.length} de ${state.puzzle.words.length} palavras.`,
          });
        }}
      />

      <GameResultModal
        open={Boolean(result)}
        won={Boolean(result?.won)}
        title={result?.title ?? ''}
        subtitle={result?.subtitle ?? ''}
        stars={result?.stars ?? 0}
        stats={[
          { label: 'Palavras', value: `${boardProgress.completedWordIds.length}/${state.puzzle.words.length}` },
          { label: 'Dicas usadas', value: state.revealedCells.length },
        ]}
        onNextLevel={result?.won ? () => resetGame(state.level + 1) : undefined}
        onRetry={() => resetGame(state.level)}
        onBackToMenu={onBack}
      />
    </GameBackdrop>
  );
}
