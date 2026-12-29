import { useCallback, useEffect, useMemo, useState } from 'react';
import { Eraser, Heart, Lightbulb, Pencil, RotateCcw } from 'lucide-react';
import { getDifficultyLabelForGame, type Difficulty } from '../../types/game';
import { useGameStore } from '../../store/useGameStore';
import { GameBackdrop } from '../../components/GameBackdrop';
import { GameHud } from '../../components/GameHud';
import { GamePauseModal, type PauseOverlayMode } from '../../components/GamePauseModal';
import { GameResultModal } from '../../components/GameResultModal';
import { audioEngine } from '../../utils/audio';
import { triggerHaptic } from '../../utils/haptics';
import {
  buildSessionKey,
  clearGameSession,
  loadGameSession,
  saveGameSession,
} from '../../utils/sessionStorage';
import {
  generateSudokuPuzzle,
  getSudokuConflicts,
  isSudokuSolved,
  type SudokuPuzzle,
} from './engine';

interface SudokuGameProps {
  difficulty: Difficulty;
  onBack: () => void;
}

interface SudokuSavedSession {
  level: number;
  puzzleData: SudokuPuzzle;
  board: number[];
  notes: number[][];
  mistakes: number;
  hintsLeft: number;
  elapsedSec: number;
}

const MAX_MISTAKES = 3;
const MAX_HINTS = 3;

export function SudokuGame({ difficulty, onBack }: SudokuGameProps) {
  const { progress, completeLevel, recordDefeat } = useGameStore();
  const initialLevel = progress.sudoku[difficulty].level;
  const sessionKey = buildSessionKey('sudoku', difficulty);

  const [initialBoot] = useState<SudokuSavedSession>(() => {
    const saved = loadGameSession<SudokuSavedSession>(sessionKey);
    if (
      saved &&
      saved.puzzleData &&
      Array.isArray(saved.board) &&
      saved.board.length === 81 &&
      saved.mistakes < MAX_MISTAKES &&
      !isSudokuSolved(saved.board, saved.puzzleData.solution)
    ) {
      return saved;
    }
    const generated = generateSudokuPuzzle(difficulty, initialLevel);
    return {
      level: initialLevel,
      puzzleData: generated,
      board: [...generated.puzzle],
      notes: Array.from({ length: 81 }, () => []),
      mistakes: 0,
      hintsLeft: MAX_HINTS,
      elapsedSec: 0,
    };
  });

  const [level, setLevel] = useState(initialBoot.level);
  const [puzzleData, setPuzzleData] = useState<SudokuPuzzle>(initialBoot.puzzleData);
  const [board, setBoard] = useState<number[]>(initialBoot.board);
  const [notes, setNotes] = useState<number[][]>(initialBoot.notes);
  const [undoStack, setUndoStack] = useState<{ board: number[]; notes: number[][] }[]>([]);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [pencilMode, setPencilMode] = useState(false);
  const [mistakes, setMistakes] = useState(initialBoot.mistakes);
  const [hintsLeft, setHintsLeft] = useState(initialBoot.hintsLeft);
  const [elapsedSec, setElapsedSec] = useState(initialBoot.elapsedSec);
  const [pauseOverlay, setPauseOverlay] = useState<PauseOverlayMode>('none');
  const [result, setResult] = useState<{
    won: boolean;
    stars: number;
    lostStars?: number;
    subtitle: string;
  } | null>(null);

  const conflicts = useMemo(() => getSudokuConflicts(board), [board]);

  const digitCounts = useMemo(() => {
    const counts = Array(10).fill(0);
    for (const v of board) {
      if (v >= 1 && v <= 9) counts[v] += 1;
    }
    return counts;
  }, [board]);

  useEffect(() => {
    if (pauseOverlay !== 'none' || result) return;
    const timer = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => window.clearInterval(timer);
  }, [pauseOverlay, result]);

  useEffect(() => {
    if (result || mistakes >= MAX_MISTAKES || isSudokuSolved(board, puzzleData.solution)) {
      clearGameSession(sessionKey);
    } else {
      saveGameSession<SudokuSavedSession>(sessionKey, {
        level,
        puzzleData,
        board,
        notes,
        mistakes,
        hintsLeft,
        elapsedSec,
      });
    }
  }, [board, elapsedSec, hintsLeft, level, mistakes, notes, puzzleData, result, sessionKey]);

  const startLevel = useCallback(
    (nextLevel: number) => {
      clearGameSession(sessionKey);
      const gen = generateSudokuPuzzle(difficulty, nextLevel);
      setLevel(nextLevel);
      setPuzzleData(gen);
      setBoard([...gen.puzzle]);
      setNotes(Array.from({ length: 81 }, () => []));
      setUndoStack([]);
      setSelectedIdx(null);
      setMistakes(0);
      setHintsLeft(MAX_HINTS);
      setElapsedSec(0);
      setPauseOverlay('none');
      setResult(null);
    },
    [difficulty, sessionKey],
  );

  const handleDigitInput = (digit: number) => {
    if (selectedIdx === null || result || pauseOverlay !== 'none') return;
    if (puzzleData.givens[selectedIdx]) return;

    setUndoStack((prev) => [
      ...prev.slice(-29),
      { board: [...board], notes: notes.map((n) => [...n]) },
    ]);

    if (pencilMode) {
      audioEngine.playTap();
      setNotes((prev) => {
        const next = prev.map((arr) => [...arr]);
        const curr = next[selectedIdx];
        next[selectedIdx] = curr.includes(digit)
          ? curr.filter((x) => x !== digit)
          : [...curr, digit].sort((a, b) => a - b);
        return next;
      });
      return;
    }

    const nextBoard = [...board];
    nextBoard[selectedIdx] = digit;
    setBoard(nextBoard);
    setNotes((prev) => {
      const next = prev.map((arr) => [...arr]);
      next[selectedIdx] = [];
      return next;
    });

    if (puzzleData.solution[selectedIdx] !== digit) {
      audioEngine.playError();
      triggerHaptic([35, 30, 35]);
      const nextMistakes = mistakes + 1;
      setMistakes(nextMistakes);
      if (nextMistakes >= MAX_MISTAKES) {
        const lost = recordDefeat(1);
        audioEngine.playDefeat();
        setResult({
          won: false,
          stars: 0,
          lostStars: lost,
          subtitle: 'Você atingiu o limite de 3 erros nesta grade.',
        });
      }
      return;
    }

    audioEngine.playCardPlace();
    triggerHaptic(12);

    if (isSudokuSolved(nextBoard, puzzleData.solution)) {
      const stars = mistakes === 0 ? 3 : mistakes === 1 ? 2 : 1;
      completeLevel('sudoku', difficulty, stars, Math.max(200, 1500 - elapsedSec * 2));
      audioEngine.playVictory();
      triggerHaptic([20, 40, 25]);
      setResult({
        won: true,
        stars,
        subtitle: `Grade 9×9 resolvida no nível ${level}!`,
      });
    }
  };

  const handleErase = () => {
    if (selectedIdx === null || puzzleData.givens[selectedIdx] || result) return;
    audioEngine.playTap();
    setUndoStack((prev) => [
      ...prev.slice(-29),
      { board: [...board], notes: notes.map((n) => [...n]) },
    ]);
    const nextBoard = [...board];
    nextBoard[selectedIdx] = 0;
    setBoard(nextBoard);
    setNotes((prev) => {
      const next = prev.map((arr) => [...arr]);
      next[selectedIdx] = [];
      return next;
    });
  };

  const handleUndo = () => {
    if (undoStack.length === 0 || result) return;
    audioEngine.playTap();
    const last = undoStack[undoStack.length - 1];
    setBoard(last.board);
    setNotes(last.notes);
    setUndoStack((prev) => prev.slice(0, -1));
  };

  const handleHint = () => {
    if (hintsLeft <= 0 || result) return;
    const candidates: number[] = [];
    for (let i = 0; i < 81; i += 1) {
      if (board[i] !== puzzleData.solution[i]) candidates.push(i);
    }
    if (candidates.length === 0) return;
    const target =
      selectedIdx !== null && board[selectedIdx] !== puzzleData.solution[selectedIdx]
        ? selectedIdx
        : candidates[0];
    audioEngine.playHint();
    setHintsLeft((h) => h - 1);
    const nextBoard = [...board];
    nextBoard[target] = puzzleData.solution[target];
    setBoard(nextBoard);
    setSelectedIdx(target);

    if (isSudokuSolved(nextBoard, puzzleData.solution)) {
      const stars = mistakes === 0 ? 3 : 2;
      completeLevel('sudoku', difficulty, stars, Math.max(200, 1500 - elapsedSec * 2));
      audioEngine.playVictory();
      setResult({
        won: true,
        stars,
        subtitle: `Grade 9×9 resolvida no nível ${level}!`,
      });
    }
  };

  const handleConfirmSurrender = () => {
    setPauseOverlay('none');
    clearGameSession(sessionKey);
    const lost = recordDefeat(1);
    audioEngine.playDefeat();
    setResult({
      won: false,
      stars: 0,
      lostStars: lost,
      subtitle: 'Você abandonou a partida — contou como derrota.',
    });
  };

  const selectedVal = selectedIdx !== null ? board[selectedIdx] : 0;
  const selRow = selectedIdx !== null ? Math.floor(selectedIdx / 9) : -1;
  const selCol = selectedIdx !== null ? selectedIdx % 9 : -1;
  const selBox = selectedIdx !== null ? Math.floor(selRow / 3) * 3 + Math.floor(selCol / 3) : -1;

  const min = Math.floor(elapsedSec / 60);
  const sec = elapsedSec % 60;

  return (
    <GameBackdrop
      backgroundUrl="/backgrounds/sudoku-bg.webp"
      overlayClassName="bg-[#F5EFEB]/55 dark:bg-slate-950/70"
    >
      <GameHud
        title="Sudoku"
        levelLabel={`Nível ${level} • ${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}`}
        difficulty={difficulty}
        difficultyLabelOverride={getDifficultyLabelForGame('sudoku', difficulty)}
        paused={pauseOverlay !== 'none'}
        onBack={onBack}
        onPause={!result ? () => setPauseOverlay((m) => (m === 'paused' ? 'none' : 'paused')) : undefined}
        onSurrender={!result ? () => setPauseOverlay('confirm_surrender') : undefined}
        onRestart={() => startLevel(level)}
      />

      {/* Barra de vidas e ações */}
      <div className="mx-auto flex w-full max-w-md shrink-0 items-center justify-between gap-1.5 px-2.5 pt-1.5 sm:px-3">
        <div className="flex items-center gap-0.5 sm:gap-1" aria-label={`Erros: ${mistakes} de ${MAX_MISTAKES}`}>
          {Array.from({ length: MAX_MISTAKES }).map((_, i) => (
            <Heart
              key={i}
              className={`h-5 w-5 ${
                i < MAX_MISTAKES - mistakes
                  ? 'fill-rose-500 text-rose-500'
                  : 'text-slate-300 dark:text-slate-700'
              }`}
            />
          ))}
          <span className="ml-1 hidden text-[13px] font-extrabold text-[#5F524C] sm:inline dark:text-slate-300">
            Vidas
          </span>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={handleUndo}
            disabled={undoStack.length === 0}
            className="milkfed-elevated flex min-h-[44px] min-w-[44px] items-center justify-center gap-1 rounded-xl border px-2 py-1 text-[13px] font-extrabold disabled:opacity-40"
          >
            <RotateCcw className="h-4 w-4" />
            <span>Desfazer</span>
          </button>
          <button
            type="button"
            onClick={() => {
              audioEngine.playTap();
              setPencilMode((p) => !p);
            }}
            className={`flex min-h-[44px] min-w-[44px] items-center justify-center gap-1 rounded-xl border px-2 py-1 text-[13px] font-extrabold ${
              pencilMode
                ? 'border-violet-600 bg-violet-600 text-white'
                : 'milkfed-elevated'
            }`}
          >
            <Pencil className="h-4 w-4" />
            <span>Notas</span>
          </button>
          <button
            type="button"
            aria-label="Apagar célula"
            onClick={handleErase}
            className="milkfed-elevated flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border px-2 py-1 text-[13px] font-extrabold"
          >
            <Eraser className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label="Usar dica"
            onClick={handleHint}
            disabled={hintsLeft <= 0}
            className="flex min-h-[44px] min-w-[44px] items-center justify-center gap-1 rounded-xl bg-amber-400 px-2.5 py-1 text-[13px] font-black text-slate-950 disabled:opacity-40"
          >
            <Lightbulb className="h-4 w-4" />
            <span>{hintsLeft}</span>
          </button>
        </div>
      </div>

      {/* Grade 9×9 */}
      <main className="mx-auto flex min-h-0 w-full max-w-md flex-1 items-center justify-center px-3 py-1.5">
        <div
          data-sudoku-board="true"
          className="arcade-card-shadow grid aspect-square w-full max-w-[380px] grid-cols-9 grid-rows-9 overflow-hidden rounded-2xl border-2 border-[#2C2420] bg-white dark:border-slate-500 dark:bg-slate-900"
        >
          {board.map((val, idx) => {
            const row = Math.floor(idx / 9);
            const col = idx % 9;
            const box = Math.floor(row / 3) * 3 + Math.floor(col / 3);
            const isGiven = puzzleData.givens[idx];
            const isSelected = selectedIdx === idx;
            const isPeer =
              selectedIdx !== null && (row === selRow || col === selCol || box === selBox);
            const isSameVal = selectedVal > 0 && val === selectedVal;
            const isWrong =
              val > 0 && !isGiven && (val !== puzzleData.solution[idx] || conflicts.has(idx));

            let bg = 'bg-white dark:bg-slate-900';
            if (isPeer) bg = 'bg-sky-50 dark:bg-slate-800/80';
            if (isSameVal) bg = 'bg-sky-200/80 dark:bg-sky-900/60';
            if (isSelected) bg = 'bg-violet-200 dark:bg-violet-800/80';

            const borderRight = col === 2 || col === 5 ? 'border-r-2 border-r-[#2C2420] dark:border-r-slate-400' : 'border-r border-r-slate-200 dark:border-r-slate-800';
            const borderBottom = row === 2 || row === 5 ? 'border-b-2 border-b-[#2C2420] dark:border-b-slate-400' : 'border-b border-b-slate-200 dark:border-b-slate-800';

            return (
              <button
                key={idx}
                type="button"
                data-sudoku-cell={idx}
                onClick={() => {
                  audioEngine.playTap();
                  setSelectedIdx(idx);
                }}
                className={`flex items-center justify-center ${bg} ${borderRight} ${borderBottom}`}
              >
                {val > 0 ? (
                  <span
                    className={`text-lg font-black sm:text-xl ${
                      isWrong
                        ? 'text-rose-600 dark:text-rose-400'
                        : isGiven
                          ? 'text-[#2C2420] dark:text-white'
                          : 'text-violet-700 dark:text-sky-300'
                    }`}
                  >
                    {val}
                  </span>
                ) : notes[idx].length > 0 ? (
                  <div className="grid h-full w-full grid-cols-3 grid-rows-3 p-0.5 text-[9px] font-bold text-[#5F524C] sm:text-[10px] dark:text-slate-400">
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => (
                      <span key={d} className="flex items-center justify-center leading-none">
                        {notes[idx].includes(d) ? d : ''}
                      </span>
                    ))}
                  </div>
                ) : null}
              </button>
            );
          })}
        </div>
      </main>

      {/* Teclado numérico 1..9 */}
      <footer className="pb-safe mx-auto grid w-full max-w-md shrink-0 grid-cols-9 gap-1 px-3">
        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((digit) => {
          const done = digitCounts[digit] >= 9;
          return (
            <button
              key={digit}
              type="button"
              data-sudoku-num={digit}
              disabled={done}
              onClick={() => handleDigitInput(digit)}
              className="milkfed-elevated flex min-h-[50px] flex-col items-center justify-center rounded-2xl border py-1 shadow-xs active:scale-95 disabled:opacity-30"
            >
              <span className="text-lg font-black leading-none">{digit}</span>
              <span className="mt-0.5 text-xs leading-none font-extrabold text-[#5F524C] dark:text-slate-400">
                {Math.max(0, 9 - digitCounts[digit])}
              </span>
            </button>
          );
        })}
      </footer>

      <GamePauseModal
        mode={pauseOverlay}
        gameTitle="Sudoku"
        onResume={() => setPauseOverlay('none')}
        onRestart={() => startLevel(level)}
        onRequestSurrender={() => setPauseOverlay('confirm_surrender')}
        onConfirmSurrender={handleConfirmSurrender}
      />

      <GameResultModal
        open={Boolean(result)}
        won={Boolean(result?.won)}
        title={result?.won ? 'Sudoku Completo!' : 'Fim de Jogo'}
        subtitle={result?.subtitle ?? ''}
        stars={result?.stars ?? 0}
        lostStars={result?.lostStars ?? 0}
        stats={[
          { label: 'Tempo', value: `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}` },
          { label: 'Erros', value: `${mistakes}/${MAX_MISTAKES}` },
        ]}
        onNextLevel={result?.won ? () => startLevel(level + 1) : undefined}
        onRetry={() => startLevel(level)}
        onBackToMenu={onBack}
      />
    </GameBackdrop>
  );
}
