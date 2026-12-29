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
  createEmptyKenKenBoard,
  formatCageClue,
  generateKenKenPuzzle,
  getKenKenCellKey,
  getKenKenConflicts,
  getKenKenHint,
  isKenKenSolved,
  type KenKenPuzzle,
} from './engine';

interface KenKenGameProps {
  difficulty: Difficulty;
  onBack: () => void;
}

interface KenKenSavedSession {
  level: number;
  puzzle: KenKenPuzzle;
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

export function KenKenGame({ difficulty, onBack }: KenKenGameProps) {
  const { progress, completeLevel, recordDefeat } = useGameStore();
  const initialLevel =
    (progress as unknown as Record<string, typeof progress.arrows | undefined>).kenken?.[difficulty]
      ?.level ?? 1;
  const sessionKey = buildSessionKey('kenken' as never, difficulty);

  const [boot] = useState<KenKenSavedSession>(() => {
    const saved = loadGameSession<KenKenSavedSession>(sessionKey);
    if (
      saved &&
      saved.puzzle &&
      Array.isArray(saved.board) &&
      saved.board.length === saved.puzzle.size &&
      !isKenKenSolved(saved.board, saved.puzzle)
    ) {
      return {
        ...saved,
        notes:
          Array.isArray(saved.notes) && saved.notes.length === saved.puzzle.size
            ? saved.notes
            : createEmptyNotes(saved.puzzle.size),
      };
    }
    const generated = generateKenKenPuzzle(difficulty, initialLevel);
    return {
      level: initialLevel,
      puzzle: generated,
      board: createEmptyKenKenBoard(generated.size),
      notes: createEmptyNotes(generated.size),
      hintsUsed: 0,
      elapsedSec: 0,
    };
  });

  const [level, setLevel] = useState(boot.level);
  const [puzzle, setPuzzle] = useState<KenKenPuzzle>(boot.puzzle);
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
  const conflicts = useMemo(() => getKenKenConflicts(board, puzzle), [board, puzzle]);

  const anchorLabelMap = useMemo(() => {
    const map = new Map<string, { label: string; cageId: number }>();
    for (const cage of puzzle.cages) {
      map.set(getKenKenCellKey(cage.anchor.row, cage.anchor.col), {
        label: formatCageClue(cage),
        cageId: cage.id,
      });
    }
    return map;
  }, [puzzle]);

  const digits = useMemo(
    () => Array.from({ length: puzzle.size }, (_, i) => i + 1),
    [puzzle.size],
  );

  useEffect(() => {
    if (pauseOverlay !== 'none' || result) return;
    const timer = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => window.clearInterval(timer);
  }, [pauseOverlay, result]);

  useEffect(() => {
    if (result || isKenKenSolved(board, puzzle)) {
      clearGameSession(sessionKey);
    } else {
      saveGameSession<KenKenSavedSession>(sessionKey, {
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
      const gen = generateKenKenPuzzle(difficulty, nextLevel);
      setLevel(nextLevel);
      setPuzzle(gen);
      setBoard(createEmptyKenKenBoard(gen.size));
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
      if (!isKenKenSolved(nextBoard, puzzle)) return false;
      const stars = usedHints === 0 ? 3 : usedHints === 1 ? 2 : 1;
      const score = Math.max(250, puzzle.size * puzzle.size * 35 - usedHints * 60 - elapsedSec);
      completeLevel('kenken' as never, difficulty, stars, score);
      playFeel('victory');
      setResult({
        won: true,
        stars,
        subtitle:
          usedHints === 0
            ? 'Todas as gaiolas resolvidas sem usar dicas!'
            : 'Quadrado latino e operações corretos!',
      });
      return true;
    },
    [completeLevel, difficulty, elapsedSec, puzzle],
  );

  const applyDigit = useCallback(
    (digit: number) => {
      if (!selected || result || pauseOverlay !== 'none') return;
      if (digit < 1 || digit > puzzle.size) return;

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

      const nextConflicts = getKenKenConflicts(nextBoard, puzzle);
      const k = getKenKenCellKey(selected.row, selected.col);
      if (nextConflicts.duplicateCells.has(k) || nextConflicts.badCageCells.has(k)) {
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
  }, [board, notes, pauseOverlay, result, selected]);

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
    const hint = getKenKenHint(board, puzzle);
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
      const num = Number(event.key);
      if (Number.isInteger(num) && num >= 1 && num <= puzzle.size) {
        event.preventDefault();
        applyDigit(num);
      } else if (event.key === 'Backspace' || event.key === 'Delete' || event.key === '0') {
        event.preventDefault();
        handleErase();
      } else if (event.key === 'n' || event.key === 'N') {
        setPencilMode((p) => !p);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [applyDigit, handleErase, pauseOverlay, puzzle.size, result]);

  const handleConfirmSurrender = () => {
    clearGameSession(sessionKey);
    recordDefeat();
    setPauseOverlay('none');
    setResult({
      won: false,
      stars: 0,
      subtitle: 'Partida encerrada. Volte quando quiser calcular!',
    });
  };

  const min = Math.floor(elapsedSec / 60);
  const sec = elapsedSec % 60;
  const selectedCageId = selected ? puzzle.cageByCell[selected.row]?.[selected.col] : -1;

  return (
    <GameBackdrop backgroundUrl="/backgrounds/sudoku-bg.webp">
      <div className="flex min-h-0 flex-1 flex-col overflow-x-hidden">
        <GameHud
          title="KenKen"
          levelLabel={`Nível ${level} • ${puzzle.size}×${puzzle.size} • ${conflicts.solvedCageIds.size}/${puzzle.cages.length} gaiolas`}
          difficulty={difficulty}
          paused={pauseOverlay === 'paused'}
          onBack={onBack}
          onPause={() => setPauseOverlay((m) => (m === 'paused' ? 'none' : 'paused'))}
          onSurrender={() => setPauseOverlay('confirm_surrender')}
          onRestart={() => startLevel(level)}
        />

        {/* Barra de status e ações */}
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

        {/* Faixa de leitura ampliada da gaiola ativa */}
        {(() => {
          const activeCage =
            selectedCageId >= 0
              ? puzzle.cages.find((cage) => cage.id === selectedCageId)
              : undefined;
          return (
            <div
              data-kenken-active-cage="true"
              className="milkfed-card mx-auto mb-1 w-[calc(100%-1.5rem)] max-w-md shrink-0 rounded-xl border border-l-4 border-l-[#FF6B00] px-3 py-2 shadow-xs"
            >
              <p className="milkfed-text-primary text-[15px] leading-snug font-extrabold">
                {activeCage ? (
                  activeCage.op === '' ? (
                    <span>Gaiola: valor fixo {activeCage.target} (1 casa)</span>
                  ) : (
                    <span>
                      Gaiola: alvo {formatCageClue(activeCage)} ({activeCage.cells.length}{' '}
                      {activeCage.cells.length === 1 ? 'casa' : 'casas'})
                    </span>
                  )
                ) : (
                  <span className="milkfed-text-secondary">
                    Toque em uma casa para ver o alvo da gaiola.
                  </span>
                )}
              </p>
            </div>
          );
        })()}

        {/* Grade KenKen com gaiolas de borda grossa */}
        <main className="mx-auto flex min-h-0 w-full max-w-md flex-1 items-center justify-center px-3 py-1">
          <div
            data-kenken-board="true"
            style={{
              gridTemplateColumns: `repeat(${puzzle.size}, minmax(0, 1fr))`,
              gridTemplateRows: `repeat(${puzzle.size}, minmax(0, 1fr))`,
            }}
            className="arcade-card-shadow grid aspect-square w-full max-w-[390px] overflow-hidden rounded-2xl border-[3px] border-slate-900 bg-white dark:border-slate-300 dark:bg-slate-900"
          >
            {Array.from({ length: puzzle.size }, (_, r) =>
              Array.from({ length: puzzle.size }, (_, c) => {
                const k = getKenKenCellKey(r, c);
                const cageId = puzzle.cageByCell[r][c];
                const anchorInfo = anchorLabelMap.get(k);
                const val = board[r][c];
                const cellNotes = notes[r]?.[c] ?? [];

                const topDiff = r === 0 || puzzle.cageByCell[r - 1][c] !== cageId;
                const bottomDiff = r === puzzle.size - 1 || puzzle.cageByCell[r + 1][c] !== cageId;
                const leftDiff = c === 0 || puzzle.cageByCell[r][c - 1] !== cageId;
                const rightDiff = c === puzzle.size - 1 || puzzle.cageByCell[r][c + 1] !== cageId;

                const isSelected = selected?.row === r && selected?.col === c;
                const isSameCage = !isSelected && selectedCageId === cageId;
                const isPeer =
                  !isSelected &&
                  selected !== null &&
                  (selected.row === r || selected.col === c);
                const isConflict =
                  conflicts.duplicateCells.has(k) || conflicts.badCageCells.has(k);
                const isCageSolved = conflicts.solvedCageIds.has(cageId);

                let bg = 'bg-white dark:bg-slate-800';
                if (isCageSolved) bg = 'bg-emerald-50/70 dark:bg-emerald-950/35';
                if (isPeer) bg = 'bg-sky-50/80 dark:bg-slate-700/75';
                if (isSameCage) bg = 'bg-amber-50/90 dark:bg-indigo-950/55';
                if (isConflict) bg = 'bg-rose-50 dark:bg-rose-950/65';
                if (isSelected) bg = 'bg-indigo-100 dark:bg-indigo-900/80';

                const borderTop = topDiff
                  ? 'border-t-[2.5px] border-t-slate-900 dark:border-t-slate-200'
                  : 'border-t border-t-slate-300/70 dark:border-t-slate-600/70';
                const borderBottom = bottomDiff
                  ? 'border-b-[2.5px] border-b-slate-900 dark:border-b-slate-200'
                  : 'border-b border-b-slate-300/70 dark:border-b-slate-600/70';
                const borderLeft = leftDiff
                  ? 'border-l-[2.5px] border-l-slate-900 dark:border-l-slate-200'
                  : 'border-l border-l-slate-300/70 dark:border-l-slate-600/70';
                const borderRight = rightDiff
                  ? 'border-r-[2.5px] border-r-slate-900 dark:border-r-slate-200'
                  : 'border-r border-r-slate-300/70 dark:border-r-slate-600/70';

                return (
                  <button
                    key={k}
                    type="button"
                    data-kenken-cell={k}
                    aria-label={`Linha ${r + 1}, coluna ${c + 1}${anchorInfo ? `, gaiola ${anchorInfo.label}` : ''}${val > 0 ? `, valor ${val}` : ', vazia'}`}
                    onClick={() => {
                      audioEngine.playTap();
                      setSelected({ row: r, col: c });
                    }}
                    className={`relative flex min-h-[44px] min-w-[44px] items-center justify-center pt-2.5 transition-colors ${bg} ${borderTop} ${borderBottom} ${borderLeft} ${borderRight}`}
                  >
                    {anchorInfo && (
                      <span
                        className={`pointer-events-none absolute top-0.5 left-1 text-[11px] leading-none font-black sm:text-xs ${
                          conflicts.badCageIds.has(anchorInfo.cageId)
                            ? 'text-rose-600 dark:text-rose-300'
                            : conflicts.solvedCageIds.has(anchorInfo.cageId)
                              ? 'text-emerald-700 dark:text-emerald-300'
                              : 'text-slate-900 dark:text-amber-300'
                        }`}
                      >
                        {anchorInfo.label}
                      </span>
                    )}

                    {val > 0 ? (
                      <span
                        className={`text-xl font-black sm:text-2xl ${
                          isConflict
                            ? 'text-rose-600 dark:text-rose-300'
                            : 'text-slate-900 dark:text-white'
                        }`}
                      >
                        {val}
                      </span>
                    ) : cellNotes.length > 0 ? (
                      <div className="grid h-full w-full grid-cols-3 p-0.5 text-[9px] font-bold text-slate-600 sm:text-[10px] dark:text-slate-300">
                        {digits.map((d) => (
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

        {/* Teclado 1..N */}
        <footer
          style={{ gridTemplateColumns: `repeat(${puzzle.size}, minmax(0, 1fr))` }}
          className="pb-safe mx-auto grid w-full max-w-md shrink-0 gap-2 px-3 pt-1"
        >
          {digits.map((digit) => (
            <button
              key={digit}
              type="button"
              data-kenken-num={digit}
              onClick={() => applyDigit(digit)}
              className="milkfed-elevated milkfed-text-primary flex min-h-[50px] min-w-[44px] items-center justify-center rounded-2xl border border-b-2 text-lg font-black shadow-xs transition-transform active:translate-y-0.5 active:scale-95"
            >
              {digit}
            </button>
          ))}
        </footer>
      </div>

      <GamePauseModal
        mode={pauseOverlay}
        gameTitle="KenKen"
        onResume={() => setPauseOverlay('none')}
        onRestart={() => startLevel(level)}
        onRequestSurrender={() => setPauseOverlay('confirm_surrender')}
        onConfirmSurrender={handleConfirmSurrender}
      />

      <GameResultModal
        open={Boolean(result)}
        won={Boolean(result?.won)}
        title={result?.won ? 'KenKen Completo!' : 'Partida Encerrada'}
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
