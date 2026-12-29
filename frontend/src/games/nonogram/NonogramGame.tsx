import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Heart, Lightbulb, Square, X } from 'lucide-react';
import { getDifficultyLabelForGame, type Difficulty } from '../../types/game';
import { useGameStore } from '../../store/useGameStore';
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
  autoMarkCompletedLines,
  createEmptyNonogramBoard,
  generateNonogramPuzzle,
  getNonogramConfig,
  getNonogramHint,
  isColSatisfied,
  isNonogramSolved,
  isRowSatisfied,
  type NonogramCellMark,
  type NonogramPuzzle,
} from './engine';

interface NonogramGameProps {
  difficulty: Difficulty;
  onBack: () => void;
}

type ToolMode = 'fill' | 'cross';

interface NonogramSavedSession {
  level: number;
  puzzle: NonogramPuzzle;
  board: NonogramCellMark[][];
  lives: number;
  hintsLeft: number;
  elapsedSec: number;
}

export function NonogramGame({ difficulty, onBack }: NonogramGameProps) {
  const { progress, completeLevel, recordDefeat } = useGameStore();
  const initialLevel = progress.nonogram?.[difficulty]?.level ?? 1;
  const sessionKey = buildSessionKey('nonogram', difficulty);
  const config = useMemo(() => getNonogramConfig(difficulty), [difficulty]);

  const [boot] = useState<NonogramSavedSession>(() => {
    const saved = loadGameSession<NonogramSavedSession>(sessionKey);
    if (
      saved &&
      saved.puzzle &&
      Array.isArray(saved.board) &&
      saved.board.length === saved.puzzle.size &&
      saved.lives > 0 &&
      !isNonogramSolved(saved.board, saved.puzzle)
    ) {
      return saved;
    }
    const generated = generateNonogramPuzzle(difficulty, initialLevel);
    return {
      level: initialLevel,
      puzzle: generated,
      board: createEmptyNonogramBoard(generated.size),
      lives: config.maxLives,
      hintsLeft: config.hints,
      elapsedSec: 0,
    };
  });

  const [level, setLevel] = useState(boot.level);
  const [puzzle, setPuzzle] = useState<NonogramPuzzle>(boot.puzzle);
  const [board, setBoard] = useState<NonogramCellMark[][]>(boot.board);
  const [lives, setLives] = useState(boot.lives);
  const [hintsLeft, setHintsLeft] = useState(boot.hintsLeft);
  const [tool, setTool] = useState<ToolMode>('fill');
  const [focusedCell, setFocusedCell] = useState<{ row: number; col: number } | null>(null);
  const [errorCell, setErrorCell] = useState<string | null>(null);
  const [elapsedSec, setElapsedSec] = useState(boot.elapsedSec);
  const [pauseOverlay, setPauseOverlay] = useState<PauseOverlayMode>('none');
  const [result, setResult] = useState<{
    won: boolean;
    stars: number;
    lostStars?: number;
    subtitle: string;
  } | null>(null);

  const isPaintingRef = useRef(false);
  const paintCrossTargetRef = useRef<NonogramCellMark>('cross');

  const rowDone = useMemo(
    () => puzzle.rowHints.map((_, r) => isRowSatisfied(board, puzzle.rowHints, r)),
    [board, puzzle.rowHints],
  );
  const colDone = useMemo(
    () => puzzle.colHints.map((_, c) => isColSatisfied(board, puzzle.colHints, c)),
    [board, puzzle.colHints],
  );

  const filledCount = useMemo(() => {
    let count = 0;
    for (const row of board) {
      for (const cell of row) {
        if (cell === 'filled') count += 1;
      }
    }
    return count;
  }, [board]);

  useEffect(() => {
    if (pauseOverlay !== 'none' || result) return;
    const timer = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => window.clearInterval(timer);
  }, [pauseOverlay, result]);

  useEffect(() => {
    if (result || lives <= 0 || isNonogramSolved(board, puzzle)) {
      clearGameSession(sessionKey);
    } else {
      saveGameSession<NonogramSavedSession>(sessionKey, {
        level,
        puzzle,
        board,
        lives,
        hintsLeft,
        elapsedSec,
      });
    }
  }, [board, elapsedSec, hintsLeft, level, lives, puzzle, result, sessionKey]);

  const startLevel = useCallback(
    (nextLevel: number) => {
      clearGameSession(sessionKey);
      const gen = generateNonogramPuzzle(difficulty, nextLevel);
      setLevel(nextLevel);
      setPuzzle(gen);
      setBoard(createEmptyNonogramBoard(gen.size));
      setLives(config.maxLives);
      setHintsLeft(config.hints);
      setFocusedCell(null);
      setErrorCell(null);
      setElapsedSec(0);
      setPauseOverlay('none');
      setResult(null);
    },
    [config.hints, config.maxLives, difficulty, sessionKey],
  );

  const checkVictory = useCallback(
    (nextBoard: NonogramCellMark[][], currentLives: number) => {
      if (!isNonogramSolved(nextBoard, puzzle)) return false;
      const mistakes = config.maxLives - currentLives;
      const stars = mistakes === 0 ? 3 : mistakes === 1 ? 2 : 1;
      const score = Math.max(250, puzzle.size * puzzle.size * 20 - elapsedSec * 2);
      completeLevel('nonogram', difficulty, stars, score);
      playFeel('victory');
      setResult({
        won: true,
        stars,
        subtitle: `Pixel art revelada: ${puzzle.emoji} ${puzzle.title}!`,
      });
      return true;
    },
    [completeLevel, config.maxLives, difficulty, elapsedSec, puzzle],
  );

  const applyCellAction = useCallback(
    (row: number, col: number, actionMode: ToolMode, isDragMove = false) => {
      if (result || pauseOverlay !== 'none') return;
      const current = board[row][col];

      if (actionMode === 'cross') {
        if (current === 'filled') return;
        const targetMark: NonogramCellMark = isDragMove
          ? paintCrossTargetRef.current
          : current === 'cross'
            ? 'empty'
            : 'cross';
        if (current === targetMark) return;
        const next = board.map((r) => [...r]);
        next[row][col] = targetMark;
        setBoard(next);
        playFeel('tap');
        return;
      }

      // Modo Preencher (■)
      if (current === 'filled' || current === 'cross') return;

      if (puzzle.solution[row][col]) {
        const rawNext = board.map((r) => [...r]);
        rawNext[row][col] = 'filled';
        const next = autoMarkCompletedLines(rawNext, puzzle);
        setBoard(next);

        const justDoneRow = !rowDone[row] && isRowSatisfied(next, puzzle.rowHints, row);
        const justDoneCol = !colDone[col] && isColSatisfied(next, puzzle.colHints, col);

        if (!checkVictory(next, lives)) {
          playFeel(justDoneRow || justDoneCol ? 'combo' : 'drop');
        }
      } else {
        // Erro: casa era vazia -> consome 1 vida e marca X automaticamente
        isPaintingRef.current = false;
        playFeel('error');
        const cellKey = `${row}-${col}`;
        setErrorCell(cellKey);
        window.setTimeout(() => {
          setErrorCell((curr) => (curr === cellKey ? null : curr));
        }, 450);

        const next = board.map((r) => [...r]);
        next[row][col] = 'cross';
        setBoard(next);

        const nextLives = Math.max(0, lives - 1);
        setLives(nextLives);
        if (nextLives <= 0) {
          const lost = recordDefeat(1);
          audioEngine.playDefeat();
          setResult({
            won: false,
            stars: 0,
            lostStars: lost,
            subtitle: 'Suas 3 vidas acabaram nesta grade de Nonogram.',
          });
        }
      }
    },
    [board, checkVictory, colDone, lives, pauseOverlay, puzzle, recordDefeat, result, rowDone],
  );

  const handleHint = () => {
    if (hintsLeft <= 0 || result || pauseOverlay !== 'none') return;
    const target = getNonogramHint(board, puzzle);
    if (!target) return;
    audioEngine.playHint();
    setHintsLeft((h) => h - 1);

    const rawNext = board.map((r) => [...r]);
    rawNext[target.row][target.col] = 'filled';
    const next = autoMarkCompletedLines(rawNext, puzzle);
    setBoard(next);
    checkVictory(next, lives);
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
      subtitle: 'Você saiu da partida de Nonogram.',
    });
  };

  const min = Math.floor(elapsedSec / 60);
  const sec = elapsedSec % 60;
  const maxRowHintLen = Math.max(...puzzle.rowHints.map((h) => h.length), 1);
  const maxColHintLen = Math.max(...puzzle.colHints.map((h) => h.length), 1);

  const clueTextSize =
    puzzle.size >= 10
      ? 'text-[10px] sm:text-[11px]'
      : puzzle.size >= 8
        ? 'text-[11px] sm:text-xs'
        : 'text-xs sm:text-sm';

  return (
    <div
      className="milkfed-bg relative flex h-[100dvh] w-full flex-col overflow-hidden"
      onPointerUp={() => {
        isPaintingRef.current = false;
      }}
      onPointerCancel={() => {
        isPaintingRef.current = false;
      }}
    >
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,_rgba(139,92,246,0.12),_transparent_55%)] dark:bg-[radial-gradient(circle_at_top,_rgba(245,158,11,0.10),_transparent_55%)]" />

      <div className="relative z-10 flex min-h-0 flex-1 flex-col">
        <GameHud
          title="Nonogram"
          levelLabel={`Nível ${level} • Grade ${puzzle.size}×${puzzle.size} • ${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}`}
          difficulty={difficulty}
          difficultyLabelOverride={getDifficultyLabelForGame('nonogram', difficulty)}
          paused={pauseOverlay !== 'none'}
          onBack={onBack}
          onPause={
            !result ? () => setPauseOverlay((m) => (m === 'paused' ? 'none' : 'paused')) : undefined
          }
          onSurrender={!result ? () => setPauseOverlay('confirm_surrender') : undefined}
          onRestart={() => startLevel(level)}
        />

        {/* Barra de Vidas, Progresso e Dica */}
        <div className="mx-auto flex w-full max-w-md shrink-0 items-center justify-between gap-2 px-3 pt-1.5">
          <div className="flex items-center gap-1" aria-label={`Vidas: ${lives} de ${config.maxLives}`}>
            {Array.from({ length: config.maxLives }).map((_, i) => (
              <Heart
                key={i}
                className={`h-5 w-5 transition-transform ${
                  i < lives
                    ? 'scale-100 fill-rose-500 text-rose-500'
                    : 'scale-90 text-slate-300 dark:text-slate-700'
                }`}
              />
            ))}
            <span className="milkfed-text-secondary ml-1 text-[13px] font-extrabold">
              {filledCount}/{puzzle.totalFilled}
            </span>
          </div>

          <button
            type="button"
            data-nonogram-hint-btn="true"
            onClick={handleHint}
            disabled={hintsLeft <= 0 || Boolean(result)}
            className="flex min-h-[44px] items-center gap-1.5 rounded-2xl bg-amber-400 px-3.5 py-1.5 text-[13px] font-black text-slate-950 shadow-xs active:scale-95 disabled:opacity-40"
          >
            <Lightbulb className="h-4 w-4" />
            <span>Dica ({hintsLeft})</span>
          </button>
        </div>

        {/* Faixa de leitura ampliada da linha/coluna focada */}
        <div
          data-nonogram-active-clue="true"
          className="milkfed-card mx-auto mt-1.5 w-[calc(100%-1.5rem)] max-w-md shrink-0 rounded-xl border border-l-4 border-l-[#FF6B00] px-3 py-2 shadow-xs"
        >
          <p className="milkfed-text-primary text-[15px] leading-snug font-extrabold">
            {focusedCell ? (
              <>
                <span>
                  Linha {focusedCell.row + 1}:{' '}
                  {puzzle.rowHints[focusedCell.row]?.join(' · ') ?? '0'}
                </span>
                <span className="milkfed-text-secondary mx-2">|</span>
                <span>
                  Coluna {focusedCell.col + 1}:{' '}
                  {puzzle.colHints[focusedCell.col]?.join(' · ') ?? '0'}
                </span>
              </>
            ) : (
              <span className="milkfed-text-secondary">
                Toque na grade para ampliar as pistas da linha e coluna.
              </span>
            )}
          </p>
        </div>

        {/* Grade Nonogram com pistas fixas no topo e à esquerda */}
        <main className="mx-auto flex min-h-0 w-full max-w-md flex-1 items-center justify-center px-2.5 py-2">
          <div
            data-nonogram-board="true"
            className="milkfed-card arcade-card-shadow w-full max-w-[390px] rounded-2xl border-2 p-2 select-none"
          >
            <div
              className="grid items-stretch"
              style={{
                gridTemplateColumns: `${Math.max(42, maxRowHintLen * 17 + 10)}px 1fr`,
                gridTemplateRows: `${Math.max(44, maxColHintLen * 16 + 10)}px 1fr`,
                gap: '4px',
              }}
            >
              {/* Canto superior esquerdo */}
              <div className="milkfed-muted flex items-center justify-center rounded-xl border text-xs font-black">
                {puzzle.size}×{puzzle.size}
              </div>

              {/* Pistas das colunas (topo) */}
              <div
                className="grid gap-0.5"
                style={{ gridTemplateColumns: `repeat(${puzzle.size}, minmax(0, 1fr))` }}
              >
                {puzzle.colHints.map((hints, c) => (
                  <div
                    key={c}
                    data-nonogram-col-hint={c}
                    className={`flex flex-col items-center justify-end rounded-lg border px-0.5 py-1 font-mono leading-tight font-black transition-colors ${clueTextSize} ${
                      colDone[c]
                        ? 'border-emerald-300 bg-emerald-100/80 text-emerald-700 opacity-65 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300'
                        : focusedCell?.col === c
                          ? 'border-[#FF6B00] bg-orange-500/15 milkfed-text-primary'
                          : 'milkfed-muted milkfed-text-primary'
                    }`}
                  >
                    {hints.map((n, idx) => (
                      <span key={idx}>{n}</span>
                    ))}
                  </div>
                ))}
              </div>

              {/* Pistas das linhas (esquerda) */}
              <div
                className="grid gap-0.5"
                style={{ gridTemplateRows: `repeat(${puzzle.size}, minmax(0, 1fr))` }}
              >
                {puzzle.rowHints.map((hints, r) => (
                  <div
                    key={r}
                    data-nonogram-row-hint={r}
                    className={`flex items-center justify-end gap-1 rounded-lg border px-1.5 font-mono font-black transition-colors ${clueTextSize} ${
                      rowDone[r]
                        ? 'border-emerald-300 bg-emerald-100/80 text-emerald-700 opacity-65 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300'
                        : focusedCell?.row === r
                          ? 'border-[#FF6B00] bg-orange-500/15 milkfed-text-primary'
                          : 'milkfed-muted milkfed-text-primary'
                    }`}
                  >
                    {hints.map((n, idx) => (
                      <span key={idx}>{n}</span>
                    ))}
                  </div>
                ))}
              </div>

              {/* Células clicáveis da grade */}
              <div
                className="grid aspect-square overflow-hidden rounded-xl border-2 border-[#2C2420] bg-white dark:border-slate-500 dark:bg-slate-900"
                style={{
                  gridTemplateColumns: `repeat(${puzzle.size}, minmax(0, 1fr))`,
                  gridTemplateRows: `repeat(${puzzle.size}, minmax(0, 1fr))`,
                  touchAction: 'none',
                }}
              >
                {board.map((rowArr, r) =>
                  rowArr.map((mark, c) => {
                    const cellKey = `${r}-${c}`;
                    const isError = errorCell === cellKey;
                    const thickRight =
                      puzzle.size >= 8 && c === 4
                        ? 'border-r-2 border-r-slate-500 dark:border-r-slate-400'
                        : 'border-r border-r-slate-200 dark:border-r-slate-700';
                    const thickBottom =
                      puzzle.size >= 8 && r === 4
                        ? 'border-b-2 border-b-slate-500 dark:border-b-slate-400'
                        : 'border-b border-b-slate-200 dark:border-b-slate-700';

                    return (
                      <button
                        key={cellKey}
                        type="button"
                        data-nonogram-cell={cellKey}
                        data-nonogram-mark={mark}
                        onContextMenu={(e) => {
                          e.preventDefault();
                          setFocusedCell({ row: r, col: c });
                          applyCellAction(r, c, 'cross', false);
                        }}
                        onPointerDown={(e) => {
                          if (e.button === 2) return;
                          setFocusedCell({ row: r, col: c });
                          isPaintingRef.current = true;
                          paintCrossTargetRef.current = mark === 'cross' ? 'empty' : 'cross';
                          applyCellAction(r, c, tool, false);
                        }}
                        onPointerEnter={() => {
                          if (isPaintingRef.current) {
                            setFocusedCell({ row: r, col: c });
                            applyCellAction(r, c, tool, true);
                          }
                        }}
                        className={`relative flex items-center justify-center transition-colors ${thickRight} ${thickBottom} ${
                          isError
                            ? 'bg-rose-400/70'
                            : mark === 'filled'
                              ? 'bg-indigo-600 dark:bg-indigo-500'
                              : 'bg-white hover:bg-slate-100/80 dark:bg-slate-900 dark:hover:bg-slate-800/80'
                        }`}
                      >
                        {mark === 'filled' && (
                          <motion.span
                            initial={{ scale: 0.45, opacity: 0.5 }}
                            animate={{ scale: 1, opacity: 1 }}
                            transition={{ duration: 0.14 }}
                            className="h-[78%] w-[78%] rounded-[3px] bg-indigo-700/85 shadow-inner dark:bg-indigo-300/90"
                          />
                        )}
                        {mark === 'cross' && (
                          <X
                            className={`h-[62%] w-[62%] stroke-[2.8] ${
                              isError
                                ? 'text-rose-700 dark:text-rose-200'
                                : 'text-slate-400 dark:text-slate-500'
                            }`}
                          />
                        )}
                      </button>
                    );
                  }),
                )}
              </div>
            </div>
          </div>
        </main>

        {/* Alternador tátil grande: Preencher (■) / Marcar X (×) */}
        <footer className="pb-safe mx-auto w-full max-w-md shrink-0 px-3 pt-1">
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              data-nonogram-tool="fill"
              onClick={() => {
                playFeel('select');
                setTool('fill');
              }}
              className={`arcade-btn-3d flex min-h-[54px] items-center justify-center gap-2 rounded-2xl border text-sm font-black sm:text-base ${
                tool === 'fill'
                  ? 'border-indigo-700 border-b-indigo-900 bg-indigo-600 text-white shadow-md'
                  : 'milkfed-elevated milkfed-text-primary border-b-[var(--border-subtle)]'
              }`}
            >
              <Square className="h-5 w-5 fill-current" />
              <span>Preencher (■)</span>
            </button>

            <button
              type="button"
              data-nonogram-tool="cross"
              onClick={() => {
                playFeel('select');
                setTool('cross');
              }}
              className={`arcade-btn-3d flex min-h-[54px] items-center justify-center gap-2 rounded-2xl border text-sm font-black sm:text-base ${
                tool === 'cross'
                  ? 'border-slate-700 border-b-slate-950 bg-slate-700 text-white shadow-md dark:border-amber-500 dark:border-b-amber-700 dark:bg-amber-400 dark:text-slate-950'
                  : 'milkfed-elevated milkfed-text-primary border-b-[var(--border-subtle)]'
              }`}
            >
              <X className="h-5 w-5 stroke-[3]" />
              <span>Marcar X (×)</span>
            </button>
          </div>
        </footer>
      </div>

      <GamePauseModal
        mode={pauseOverlay}
        gameTitle="Nonogram"
        onResume={() => setPauseOverlay('none')}
        onRestart={() => startLevel(level)}
        onRequestSurrender={() => setPauseOverlay('confirm_surrender')}
        onConfirmSurrender={handleConfirmSurrender}
      />

      <GameResultModal
        open={Boolean(result)}
        won={Boolean(result?.won)}
        title={result?.won ? `${puzzle.emoji} ${puzzle.title}!` : 'Fim de Jogo'}
        subtitle={result?.subtitle ?? ''}
        stars={result?.stars ?? 0}
        lostStars={result?.lostStars ?? 0}
        stats={[
          { label: 'Desenho', value: `${puzzle.emoji} ${puzzle.title}` },
          { label: 'Grade', value: `${puzzle.size}×${puzzle.size}` },
          {
            label: 'Tempo',
            value: `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}`,
          },
          { label: 'Vidas', value: `${lives}/${config.maxLives}` },
        ]}
        onNextLevel={result?.won ? () => startLevel(level + 1) : undefined}
        onRetry={() => startLevel(level)}
        onBackToMenu={onBack}
      />
    </div>
  );
}
