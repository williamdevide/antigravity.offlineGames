import { useCallback, useEffect, useMemo, useState } from 'react';
import { Eraser, Lightbulb, Pencil, RotateCcw } from 'lucide-react';
import { type Difficulty } from '../../types/game';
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
  createEmptyKakuroBoard,
  generateKakuroPuzzle,
  getKakuroCellKey,
  getKakuroConflicts,
  getKakuroHint,
  isKakuroSolved,
  type KakuroPuzzle,
} from './engine';

interface KakuroGameProps {
  difficulty: Difficulty;
  onBack: () => void;
}

interface KakuroSavedSession {
  level: number;
  puzzle: KakuroPuzzle;
  board: number[][];
  notes: number[][][];
  hintsUsed: number;
  elapsedSec: number;
}

const MAX_HINTS = 3;

function createEmptyNotes(size: number): number[][][] {
  return Array.from({ length: size }, () =>
    Array.from({ length: size }, () => []),
  );
}

function cloneBoard(board: number[][]): number[][] {
  return board.map((r) => [...r]);
}

function cloneNotes(notes: number[][][]): number[][][] {
  return notes.map((row) => row.map((cell) => [...cell]));
}

export function KakuroGame({ difficulty, onBack }: KakuroGameProps) {
  const { progress, completeLevel, recordDefeat } = useGameStore();
  const initialLevel =
    (progress as unknown as Record<string, typeof progress.arrows | undefined>).kakuro?.[difficulty]
      ?.level ?? 1;
  const sessionKey = buildSessionKey('kakuro' as never, difficulty);

  const [boot] = useState<KakuroSavedSession>(() => {
    const saved = loadGameSession<KakuroSavedSession>(sessionKey);
    if (
      saved &&
      saved.puzzle &&
      Array.isArray(saved.board) &&
      saved.board.length === saved.puzzle.size &&
      !isKakuroSolved(saved.board, saved.puzzle)
    ) {
      return {
        ...saved,
        notes:
          Array.isArray(saved.notes) && saved.notes.length === saved.puzzle.size
            ? saved.notes
            : createEmptyNotes(saved.puzzle.size),
      };
    }
    const generated = generateKakuroPuzzle(difficulty, initialLevel);
    return {
      level: initialLevel,
      puzzle: generated,
      board: createEmptyKakuroBoard(generated.size),
      notes: createEmptyNotes(generated.size),
      hintsUsed: 0,
      elapsedSec: 0,
    };
  });

  const [level, setLevel] = useState(boot.level);
  const [puzzle, setPuzzle] = useState<KakuroPuzzle>(boot.puzzle);
  const [board, setBoard] = useState<number[][]>(boot.board);
  const [notes, setNotes] = useState<number[][][]>(boot.notes);
  const [undoStack, setUndoStack] = useState<Array<{ board: number[][]; notes: number[][][] }>>([]);
  const [selected, setSelected] = useState<{ row: number; col: number } | null>(null);
  const [pencilMode, setPencilMode] = useState(false);
  const [hintsUsed, setHintsUsed] = useState(boot.hintsUsed);
  const [elapsedSec, setElapsedSec] = useState(boot.elapsedSec);
  const [pauseOverlay, setPauseOverlay] = useState<PauseOverlayMode>('none');
  const [result, setResult] = useState<{
    won: boolean;
    stars: number;
    subtitle: string;
  } | null>(null);

  const hintsLeft = Math.max(0, MAX_HINTS - hintsUsed);
  const conflicts = useMemo(() => getKakuroConflicts(board, puzzle), [board, puzzle]);

  const filledCount = useMemo(() => {
    let count = 0;
    for (let r = 0; r < puzzle.size; r += 1) {
      for (let c = 0; c < puzzle.size; c += 1) {
        if (puzzle.grid[r][c].kind === 'white' && board[r]?.[c] > 0) count += 1;
      }
    }
    return count;
  }, [board, puzzle]);

  const activeAcrossRunId = selected
    ? puzzle.grid[selected.row]?.[selected.col]?.acrossRunId
    : undefined;
  const activeDownRunId = selected
    ? puzzle.grid[selected.row]?.[selected.col]?.downRunId
    : undefined;

  useEffect(() => {
    if (pauseOverlay !== 'none' || result) return;
    const timer = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => window.clearInterval(timer);
  }, [pauseOverlay, result]);

  useEffect(() => {
    if (result || isKakuroSolved(board, puzzle)) {
      clearGameSession(sessionKey);
    } else {
      saveGameSession<KakuroSavedSession>(sessionKey, {
        level,
        puzzle,
        board,
        notes,
        hintsUsed,
        elapsedSec,
      });
    }
  }, [board, elapsedSec, hintsUsed, level, notes, puzzle, result, sessionKey]);

  const startLevel = useCallback(
    (nextLevel: number) => {
      clearGameSession(sessionKey);
      const gen = generateKakuroPuzzle(difficulty, nextLevel);
      setLevel(nextLevel);
      setPuzzle(gen);
      setBoard(createEmptyKakuroBoard(gen.size));
      setNotes(createEmptyNotes(gen.size));
      setUndoStack([]);
      setSelected(null);
      setPencilMode(false);
      setHintsUsed(0);
      setElapsedSec(0);
      setPauseOverlay('none');
      setResult(null);
    },
    [difficulty, sessionKey],
  );

  const checkAndTriggerVictory = useCallback(
    (nextBoard: number[][], usedHints: number) => {
      if (!isKakuroSolved(nextBoard, puzzle)) return false;
      const stars = usedHints === 0 ? 3 : usedHints === 1 ? 2 : 1;
      const score = Math.max(300, puzzle.whiteCount * 40 - usedHints * 60 - elapsedSec);
      completeLevel('kakuro' as never, difficulty, stars, score);
      playFeel('victory');
      setResult({
        won: true,
        stars,
        subtitle:
          usedHints === 0
            ? 'Todas as somas cruzadas resolvidas sem dicas!'
            : 'Grade completa com precisão matemática!',
      });
      return true;
    },
    [completeLevel, difficulty, elapsedSec, puzzle],
  );

  const applyDigit = useCallback(
    (digit: number) => {
      if (!selected || result || pauseOverlay !== 'none') return;
      const cell = puzzle.grid[selected.row]?.[selected.col];
      if (!cell || cell.kind !== 'white') return;

      setUndoStack((prev) => [
        ...prev.slice(-39),
        { board: cloneBoard(board), notes: cloneNotes(notes) },
      ]);

      if (pencilMode) {
        audioEngine.playTap();
        setNotes((prev) => {
          const next = cloneNotes(prev);
          const list = next[selected.row][selected.col];
          next[selected.row][selected.col] = list.includes(digit)
            ? list.filter((d) => d !== digit)
            : [...list, digit].sort((a, b) => a - b);
          return next;
        });
        return;
      }

      const nextBoard = cloneBoard(board);
      nextBoard[selected.row][selected.col] = nextBoard[selected.row][selected.col] === digit ? 0 : digit;
      setBoard(nextBoard);
      setNotes((prev) => {
        const next = cloneNotes(prev);
        next[selected.row][selected.col] = [];
        return next;
      });

      const nextConflicts = getKakuroConflicts(nextBoard, puzzle);
      const k = getKakuroCellKey(selected.row, selected.col);
      if (nextConflicts.duplicateCells.has(k) || nextConflicts.badSumCells.has(k)) {
        playFeel('error');
      } else {
        playFeel('tap');
      }

      checkAndTriggerVictory(nextBoard, hintsUsed);
    },
    [board, checkAndTriggerVictory, hintsUsed, notes, pauseOverlay, pencilMode, puzzle, result, selected],
  );

  const handleErase = useCallback(() => {
    if (!selected || result || pauseOverlay !== 'none') return;
    const cell = puzzle.grid[selected.row]?.[selected.col];
    if (!cell || cell.kind !== 'white') return;
    if (board[selected.row][selected.col] === 0 && notes[selected.row][selected.col].length === 0) {
      return;
    }

    setUndoStack((prev) => [
      ...prev.slice(-39),
      { board: cloneBoard(board), notes: cloneNotes(notes) },
    ]);
    const nextBoard = cloneBoard(board);
    nextBoard[selected.row][selected.col] = 0;
    setBoard(nextBoard);
    setNotes((prev) => {
      const next = cloneNotes(prev);
      next[selected.row][selected.col] = [];
      return next;
    });
    audioEngine.playTap();
  }, [board, notes, pauseOverlay, puzzle, result, selected]);

  const handleUndo = () => {
    if (undoStack.length === 0 || result || pauseOverlay !== 'none') return;
    const prev = undoStack[undoStack.length - 1];
    setUndoStack((s) => s.slice(0, -1));
    setBoard(prev.board);
    setNotes(prev.notes);
    audioEngine.playTap();
  };

  const handleHint = () => {
    if (hintsLeft <= 0 || result || pauseOverlay !== 'none') return;
    const hint = getKakuroHint(board, puzzle);
    if (!hint) return;

    setUndoStack((prev) => [
      ...prev.slice(-39),
      { board: cloneBoard(board), notes: cloneNotes(notes) },
    ]);
    const nextBoard = cloneBoard(board);
    nextBoard[hint.row][hint.col] = hint.value;
    const nextHintsUsed = hintsUsed + 1;

    setBoard(nextBoard);
    setNotes((prev) => {
      const next = cloneNotes(prev);
      next[hint.row][hint.col] = [];
      return next;
    });
    setSelected({ row: hint.row, col: hint.col });
    setHintsUsed(nextHintsUsed);
    playFeel('combo');
    checkAndTriggerVictory(nextBoard, nextHintsUsed);
  };

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (pauseOverlay !== 'none' || result) return;
      if (event.key >= '1' && event.key <= '9') {
        event.preventDefault();
        applyDigit(Number(event.key));
      } else if (event.key === 'Backspace' || event.key === 'Delete' || event.key === '0') {
        event.preventDefault();
        handleErase();
      } else if (event.key === 'n' || event.key === 'N') {
        setPencilMode((p) => !p);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [applyDigit, handleErase, pauseOverlay, result]);

  const handleConfirmSurrender = () => {
    clearGameSession(sessionKey);
    recordDefeat();
    setPauseOverlay('none');
    setResult({
      won: false,
      stars: 0,
      subtitle: 'Partida encerrada. Tente novamente quando quiser!',
    });
  };

  const min = Math.floor(elapsedSec / 60);
  const sec = elapsedSec % 60;
  const maxBoardPx = puzzle.size <= 5 ? 360 : puzzle.size === 6 ? 380 : 410;

  return (
    <GameBackdrop backgroundUrl="/backgrounds/sudoku-bg.webp">
      <div className="flex min-h-0 flex-1 flex-col overflow-x-hidden">
        <GameHud
          title="Kakuro"
          levelLabel={`Nível ${level} • ${puzzle.size}×${puzzle.size} • ${filledCount}/${puzzle.whiteCount}`}
          difficulty={difficulty}
          paused={pauseOverlay === 'paused'}
          onBack={onBack}
          onPause={() => setPauseOverlay((m) => (m === 'paused' ? 'none' : 'paused'))}
          onSurrender={() => setPauseOverlay('confirm_surrender')}
          onRestart={() => startLevel(level)}
        />

        {/* Barra de status e ações rápidas */}
        <div className="mx-auto flex w-full max-w-md shrink-0 items-center justify-between gap-2 px-3 py-1.5">
          <div className="milkfed-card flex items-center gap-2 rounded-2xl border px-3 py-1.5 text-[13px] font-black">
            <span className="milkfed-text-secondary">Tempo</span>
            <span className="milkfed-text-primary font-mono text-sm">
              {String(min).padStart(2, '0')}:{String(sec).padStart(2, '0')}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              aria-label="Desfazer jogada"
              onClick={handleUndo}
              disabled={undoStack.length === 0}
              className="milkfed-elevated milkfed-text-primary flex min-h-[44px] min-w-[44px] items-center justify-center gap-1 rounded-xl border px-2.5 text-[13px] font-extrabold active:scale-95 disabled:opacity-40"
            >
              <RotateCcw className="h-4 w-4" />
              <span className="hidden sm:inline">Desfazer</span>
            </button>

            <button
              type="button"
              aria-label="Alternar modo notas"
              onClick={() => {
                audioEngine.playTap();
                setPencilMode((p) => !p);
              }}
              className={`flex min-h-[44px] min-w-[44px] items-center justify-center gap-1 rounded-xl border px-2.5 text-[13px] font-extrabold active:scale-95 ${
                pencilMode
                  ? 'border-indigo-600 bg-indigo-600 text-white'
                  : 'milkfed-elevated milkfed-text-primary'
              }`}
            >
              <Pencil className="h-4 w-4" />
              <span className="hidden sm:inline">Notas</span>
            </button>

            <button
              type="button"
              aria-label="Apagar célula"
              onClick={handleErase}
              className="milkfed-elevated milkfed-text-primary flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border px-2.5 text-[13px] font-extrabold active:scale-95"
            >
              <Eraser className="h-4 w-4" />
            </button>

            <button
              type="button"
              aria-label="Usar dica"
              onClick={handleHint}
              disabled={hintsLeft <= 0}
              className="flex min-h-[44px] min-w-[44px] items-center justify-center gap-1 rounded-xl bg-amber-400 px-2.5 text-[13px] font-black text-slate-950 active:scale-95 disabled:opacity-40"
            >
              <Lightbulb className="h-4 w-4" />
              <span>{hintsLeft}</span>
            </button>
          </div>
        </div>

        {/* Faixa de leitura ampliada da célula selecionada */}
        {(() => {
          const acrossRun = activeAcrossRunId
            ? puzzle.runs.find((run) => run.id === activeAcrossRunId)
            : undefined;
          const downRun = activeDownRunId
            ? puzzle.runs.find((run) => run.id === activeDownRunId)
            : undefined;
          return (
            <div
              data-kakuro-active-clue="true"
              className="milkfed-card mx-auto mb-1 w-[calc(100%-1.5rem)] max-w-md shrink-0 rounded-xl border border-l-4 border-l-[#FF6B00] px-3 py-2 shadow-xs"
            >
              <p className="milkfed-text-primary text-[15px] leading-snug font-extrabold">
                {selected && (acrossRun || downRun) ? (
                  <>
                    {acrossRun && (
                      <span>
                        Horizontal: soma {acrossRun.target} ({acrossRun.cells.length} casas)
                      </span>
                    )}
                    {acrossRun && downRun && <span className="milkfed-text-secondary mx-1.5">•</span>}
                    {downRun && (
                      <span>
                        Vertical: soma {downRun.target} ({downRun.cells.length} casas)
                      </span>
                    )}
                  </>
                ) : (
                  <span className="milkfed-text-secondary">
                    Toque em uma casa branca para ver suas somas.
                  </span>
                )}
              </p>
            </div>
          );
        })()}

        {/* Grade Kakuro */}
        <main className="mx-auto flex min-h-0 w-full max-w-lg flex-1 items-center justify-center px-2 py-1">
          <div
            data-kakuro-board="true"
            style={{
              gridTemplateColumns: `repeat(${puzzle.size}, minmax(0, 1fr))`,
              gridTemplateRows: `repeat(${puzzle.size}, minmax(0, 1fr))`,
              maxWidth: `${maxBoardPx}px`,
            }}
            className="arcade-card-shadow grid aspect-square w-full overflow-hidden rounded-2xl border-2 border-slate-800 bg-slate-800 dark:border-slate-500 dark:bg-slate-600"
          >
            {puzzle.grid.map((rowArr, r) =>
              rowArr.map((cell, c) => {
                const k = getKakuroCellKey(r, c);
                if (cell.kind === 'solid') {
                  return (
                    <div
                      key={k}
                      className="border-[0.5px] border-slate-700/70 bg-slate-900 dark:bg-slate-950"
                    />
                  );
                }

                if (cell.kind === 'clue') {
                  const acrossDone = cell.across !== undefined && conflicts.completedRuns.has(`a-${r}-${c}`);
                  const acrossBad = cell.across !== undefined && conflicts.badSumRuns.has(`a-${r}-${c}`);
                  const downDone = cell.down !== undefined && conflicts.completedRuns.has(`d-${r}-${c}`);
                  const downBad = cell.down !== undefined && conflicts.badSumRuns.has(`d-${r}-${c}`);

                  return (
                    <div
                      key={k}
                      className="relative overflow-hidden border-[0.5px] border-slate-600 bg-slate-800 text-white select-none dark:bg-slate-900"
                    >
                      <svg
                        viewBox="0 0 100 100"
                        preserveAspectRatio="none"
                        className="pointer-events-none absolute inset-0 h-full w-full"
                        aria-hidden="true"
                      >
                        <line x1="0" y1="0" x2="100" y2="100" stroke="rgba(148,163,184,0.65)" strokeWidth="2.5" />
                      </svg>
                      {cell.across !== undefined && (
                        <span
                          className={`absolute top-0.5 right-1 text-[11px] leading-none font-black sm:text-xs ${
                            acrossBad
                              ? 'text-rose-400'
                              : acrossDone
                                ? 'text-emerald-300'
                                : 'text-amber-300'
                          }`}
                        >
                          {cell.across}
                        </span>
                      )}
                      {cell.down !== undefined && (
                        <span
                          className={`absolute bottom-0.5 left-1 text-[11px] leading-none font-black sm:text-xs ${
                            downBad
                              ? 'text-rose-400'
                              : downDone
                                ? 'text-emerald-300'
                                : 'text-sky-300'
                          }`}
                        >
                          {cell.down}
                        </span>
                      )}
                    </div>
                  );
                }

                const val = board[r]?.[c] ?? 0;
                const cellNotes = notes[r]?.[c] ?? [];
                const isSelected = selected?.row === r && selected?.col === c;
                const isPeer =
                  !isSelected &&
                  ((activeAcrossRunId !== undefined && cell.acrossRunId === activeAcrossRunId) ||
                    (activeDownRunId !== undefined && cell.downRunId === activeDownRunId));
                const isConflict =
                  conflicts.duplicateCells.has(k) || conflicts.badSumCells.has(k);

                let bg = 'bg-white dark:bg-slate-800';
                if (isPeer) bg = 'bg-sky-50 dark:bg-slate-700/80';
                if (isConflict) bg = 'bg-rose-50 dark:bg-rose-950/60';
                if (isSelected) bg = 'bg-indigo-100 ring-2 ring-inset ring-indigo-500 dark:bg-indigo-900/70';

                return (
                  <button
                    key={k}
                    type="button"
                    data-kakuro-cell={k}
                    aria-label={`Linha ${r + 1}, coluna ${c + 1}${val > 0 ? `, valor ${val}` : ', vazia'}`}
                    onClick={() => {
                      audioEngine.playTap();
                      setSelected({ row: r, col: c });
                    }}
                    className={`flex min-h-[36px] min-w-[36px] items-center justify-center border-[0.5px] border-slate-300 transition-colors dark:border-slate-600 ${bg}`}
                  >
                    {val > 0 ? (
                      <span
                        className={`text-base font-black sm:text-xl ${
                          isConflict
                            ? 'text-rose-600 dark:text-rose-300'
                            : 'text-slate-900 dark:text-white'
                        }`}
                      >
                        {val}
                      </span>
                    ) : cellNotes.length > 0 ? (
                      <div className="grid h-full w-full grid-cols-3 grid-rows-3 p-0.5 text-[8px] font-bold text-slate-600 sm:text-[9px] dark:text-slate-300">
                        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => (
                          <span key={d} className="flex items-center justify-center leading-none">
                            {cellNotes.includes(d) ? d : ''}
                          </span>
                        ))}
                      </div>
                    ) : null}
                  </button>
                );
              }),
            )}
          </div>
        </main>

        {/* Teclado numérico 1–9 */}
        <footer className="pb-safe mx-auto grid w-full max-w-md shrink-0 grid-cols-9 gap-1 px-2 pt-1 sm:gap-1.5 sm:px-3">
          {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((digit) => (
            <button
              key={digit}
              type="button"
              data-kakuro-num={digit}
              onClick={() => applyDigit(digit)}
              className="milkfed-elevated milkfed-text-primary flex min-h-[48px] min-w-0 items-center justify-center rounded-2xl border border-b-2 text-base font-black shadow-xs transition-transform active:translate-y-0.5 active:scale-95 sm:text-lg"
            >
              {digit}
            </button>
          ))}
        </footer>
      </div>

      <GamePauseModal
        mode={pauseOverlay}
        gameTitle="Kakuro"
        onResume={() => setPauseOverlay('none')}
        onRestart={() => startLevel(level)}
        onRequestSurrender={() => setPauseOverlay('confirm_surrender')}
        onConfirmSurrender={handleConfirmSurrender}
      />

      <GameResultModal
        open={Boolean(result)}
        won={Boolean(result?.won)}
        title={result?.won ? 'Kakuro Resolvido!' : 'Partida Encerrada'}
        subtitle={result?.subtitle ?? ''}
        stars={result?.stars ?? 0}
        stats={[
          { label: 'Tempo', value: `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}` },
          { label: 'Dicas', value: `${hintsUsed}/${MAX_HINTS}` },
        ]}
        onNextLevel={result?.won ? () => startLevel(level + 1) : undefined}
        onRetry={() => startLevel(level)}
        onBackToMenu={onBack}
      />
    </GameBackdrop>
  );
}
