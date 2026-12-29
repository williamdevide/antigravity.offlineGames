import { useCallback, useEffect, useRef, useState } from 'react';
import { Bomb, Clock, Flag, Pickaxe } from 'lucide-react';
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
  createMinesweeperBoard,
  revealCell,
  toggleFlag,
  type MinesweeperState,
} from './engine';

interface MinesweeperGameProps {
  difficulty: Difficulty;
  onBack: () => void;
}

interface SavedMinesweeperSession {
  level: number;
  state: MinesweeperState;
  elapsedSec: number;
}

type ToolMode = 'dig' | 'flag';

const NUMBER_COLORS: Record<number, string> = {
  1: 'text-blue-600 dark:text-sky-400',
  2: 'text-emerald-600 dark:text-emerald-400',
  3: 'text-rose-600 dark:text-rose-400',
  4: 'text-indigo-700 dark:text-indigo-400',
  5: 'text-amber-700 dark:text-amber-400',
  6: 'text-cyan-700 dark:text-cyan-300',
  7: 'text-purple-700 dark:text-purple-300',
  8: 'text-slate-700 dark:text-slate-200',
};

function formatClock(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function MinesweeperGame({ difficulty, onBack }: MinesweeperGameProps) {
  const { progress, completeLevel, recordDefeat } = useGameStore();
  const initialLevel = progress.minesweeper[difficulty].level;
  const sessionKey = buildSessionKey('minesweeper', difficulty);

  const [initialBoot] = useState<SavedMinesweeperSession>(() => {
    const saved = loadGameSession<SavedMinesweeperSession>(sessionKey);
    if (
      saved &&
      saved.state &&
      saved.state.status === 'playing' &&
      Array.isArray(saved.state.cells) &&
      saved.state.cells.length > 0
    ) {
      return saved;
    }
    return {
      level: initialLevel,
      state: createMinesweeperBoard(difficulty, initialLevel),
      elapsedSec: 0,
    };
  });

  const [level, setLevel] = useState(initialBoot.level);
  const [boardState, setBoardState] = useState<MinesweeperState>(initialBoot.state);
  const [elapsedSec, setElapsedSec] = useState(initialBoot.elapsedSec);
  const [toolMode, setToolMode] = useState<ToolMode>('dig');
  const [pauseOverlay, setPauseOverlay] = useState<PauseOverlayMode>('none');
  const [result, setResult] = useState<{
    won: boolean;
    stars: number;
    subtitle: string;
  } | null>(null);

  const saltRef = useRef(0);

  useEffect(() => {
    if (pauseOverlay !== 'none' || result || boardState.status !== 'playing' || !boardState.minesPlaced) {
      return;
    }
    const id = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [boardState.minesPlaced, boardState.status, pauseOverlay, result]);

  useEffect(() => {
    if (result || boardState.status !== 'playing') {
      clearGameSession(sessionKey);
    } else {
      saveGameSession<SavedMinesweeperSession>(sessionKey, {
        level,
        state: boardState,
        elapsedSec,
      });
    }
  }, [boardState, elapsedSec, level, result, sessionKey]);

  const startLevel = useCallback(
    (nextLevel: number, bumpSalt = false) => {
      clearGameSession(sessionKey);
      if (bumpSalt) saltRef.current += 1;
      setLevel(nextLevel);
      setBoardState(createMinesweeperBoard(difficulty, nextLevel, saltRef.current));
      setElapsedSec(0);
      setToolMode('dig');
      setPauseOverlay('none');
      setResult(null);
    },
    [difficulty, sessionKey],
  );

  const applyRevealOutcome = useCallback(
    (outcome: { state: MinesweeperState; revealedCount: number; hitMine: boolean }) => {
      setBoardState(outcome.state);

      if (outcome.hitMine) {
        audioEngine.playExplosion();
        playFeel('error');
        recordDefeat(0);
        setResult({
          won: false,
          stars: 0,
          subtitle: 'Bum! Você detonou uma mina oculta.',
        });
        return;
      }

      if (outcome.state.status === 'won') {
        const speedBonus = Math.max(150, 1200 - elapsedSec * 4);
        const stars = elapsedSec <= 90 ? 3 : elapsedSec <= 180 ? 2 : 1;
        completeLevel('minesweeper', difficulty, stars, speedBonus);
        playFeel('victory');
        setResult({
          won: true,
          stars,
          subtitle: `Campo limpo com segurança em ${formatClock(elapsedSec)}!`,
        });
        return;
      }

      if (outcome.revealedCount >= 5) {
        playFeel('combo');
      } else if (outcome.revealedCount > 0) {
        playFeel('tap');
      }
    },
    [completeLevel, difficulty, elapsedSec, recordDefeat],
  );

  const handleCellClick = (row: number, col: number) => {
    if (result || pauseOverlay !== 'none' || boardState.status !== 'playing') return;
    const cell = boardState.cells[row][col];

    if (cell.isRevealed) {
      // Chording direto em células numéricas já abertas
      const outcome = revealCell(boardState, row, col);
      if (outcome.revealedCount > 0 || outcome.hitMine) {
        applyRevealOutcome(outcome);
      }
      return;
    }

    if (toolMode === 'flag') {
      playFeel('select');
      setBoardState(toggleFlag(boardState, row, col));
      return;
    }

    if (cell.isFlagged) {
      playFeel('tap');
      return;
    }

    applyRevealOutcome(revealCell(boardState, row, col));
  };

  const handleCellRightClick = (e: React.MouseEvent, row: number, col: number) => {
    e.preventDefault();
    if (result || pauseOverlay !== 'none' || boardState.status !== 'playing') return;
    if (boardState.cells[row][col].isRevealed) return;
    playFeel('select');
    setBoardState(toggleFlag(boardState, row, col));
  };

  const handleSurrender = () => {
    setPauseOverlay('none');
    clearGameSession(sessionKey);
    recordDefeat(0);
    onBack();
  };

  const minesRemaining = boardState.mines - boardState.flagCount;
  const totalSafe = boardState.rows * boardState.cols - boardState.mines;
  const cellFontClass =
    boardState.cols >= 11
      ? 'text-xs sm:text-sm'
      : boardState.cols >= 10
        ? 'text-sm sm:text-base'
        : 'text-base sm:text-lg';

  return (
    <div className="milkfed-bg relative flex h-[100dvh] w-full flex-col overflow-hidden">
      <GameHud
        title="Campo Minado"
        levelLabel={`Nível ${level} • ${boardState.cols}×${boardState.rows}`}
        difficulty={difficulty}
        difficultyLabelOverride={getDifficultyLabelForGame('minesweeper', difficulty)}
        paused={pauseOverlay !== 'none'}
        onBack={onBack}
        onPause={() => setPauseOverlay((m) => (m === 'none' ? 'paused' : 'none'))}
        onSurrender={() => setPauseOverlay('confirm_surrender')}
        onRestart={() => startLevel(level, true)}
      />

      <main className="mx-auto flex min-h-0 w-full max-w-md flex-1 flex-col items-center justify-between gap-2 px-2.5 py-2.5 pb-safe">
        {/* Status bar: Minas restantes + Progresso + Cronômetro */}
        <section className="grid w-full grid-cols-3 gap-2">
          <div className="milkfed-card flex items-center justify-center gap-1.5 rounded-2xl border px-2.5 py-2 shadow-xs">
            <Bomb className="h-4 w-4 text-rose-500" />
            <span className="milkfed-text-primary font-mono text-base font-black">
              {minesRemaining}
            </span>
          </div>

          <div className="milkfed-card flex flex-col items-center justify-center rounded-2xl border px-2 py-1.5 shadow-xs">
            <span className="milkfed-text-secondary text-[13px] leading-none font-extrabold uppercase">
              Abertas
            </span>
            <span className="milkfed-text-primary mt-0.5 font-mono text-sm font-black">
              {boardState.revealedSafeCount}/{totalSafe}
            </span>
          </div>

          <div className="milkfed-card flex items-center justify-center gap-1.5 rounded-2xl border px-2.5 py-2 shadow-xs">
            <Clock className="h-4 w-4 text-sky-500" />
            <span className="milkfed-text-primary font-mono text-base font-black">
              {formatClock(elapsedSec)}
            </span>
          </div>
        </section>

        {/* Grade responsiva central */}
        <div className="flex min-h-0 w-full flex-1 items-center justify-center">
          <div
            className="milkfed-card arcade-card-shadow w-full rounded-2xl border-2 p-1.5 sm:p-2"
            style={{
              maxWidth: boardState.cols <= 8 ? 356 : boardState.cols <= 9 ? 364 : 382,
            }}
          >
            <div
              className="grid w-full gap-[2px] sm:gap-1"
              style={{
                gridTemplateColumns: `repeat(${boardState.cols}, minmax(0, 1fr))`,
              }}
            >
              {boardState.cells.map((row) =>
                row.map((cell) => {
                  const key = `${cell.row}-${cell.col}`;
                  const wrongFlag =
                    boardState.status === 'lost' && cell.isFlagged && !cell.isMine;

                  return (
                    <button
                      key={key}
                      type="button"
                      aria-label={`Linha ${cell.row + 1} Coluna ${cell.col + 1}`}
                      onClick={() => handleCellClick(cell.row, cell.col)}
                      onContextMenu={(e) => handleCellRightClick(e, cell.row, cell.col)}
                      className={`relative flex aspect-square w-full items-center justify-center rounded-md font-mono font-black transition-transform select-none active:scale-95 ${cellFontClass} ${
                        cell.isRevealed
                          ? cell.exploded
                            ? 'border border-rose-700 bg-rose-500 text-white'
                            : cell.isMine
                              ? 'border border-rose-300 bg-rose-100 text-rose-700 dark:border-rose-800 dark:bg-rose-950/70 dark:text-rose-300'
                              : 'border border-[var(--border-subtle)] bg-[var(--surface-muted)]/75'
                          : wrongFlag
                            ? 'border border-rose-400 bg-rose-200 text-rose-700 dark:bg-rose-900/60'
                            : 'border border-b-2 border-slate-300 border-b-slate-400 bg-gradient-to-b from-slate-100 to-slate-200 shadow-2xs hover:brightness-105 dark:border-slate-600 dark:border-b-slate-900 dark:from-slate-700 dark:to-slate-800'
                      }`}
                    >
                      {cell.isRevealed ? (
                        cell.isMine ? (
                          <Bomb className="h-[62%] w-[62%]" />
                        ) : cell.adjacentMines > 0 ? (
                          <span className={NUMBER_COLORS[cell.adjacentMines] ?? ''}>
                            {cell.adjacentMines}
                          </span>
                        ) : null
                      ) : cell.isFlagged ? (
                        <Flag className="h-[58%] w-[58%] fill-rose-500 text-rose-600 dark:text-rose-400" />
                      ) : null}
                    </button>
                  );
                }),
              )}
            </div>
          </div>
        </div>

        {/* Alternador grande tátil Cavar / Bandeira */}
        <section className="flex w-full flex-col gap-1.5">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                playFeel('tap');
                setToolMode('dig');
              }}
              className={`arcade-btn-3d flex min-h-[52px] items-center justify-center gap-2 rounded-2xl border px-4 py-2.5 text-sm font-black sm:text-base ${
                toolMode === 'dig'
                  ? 'border-b-emerald-800 bg-emerald-600 text-white shadow-md'
                  : 'milkfed-elevated milkfed-text-primary border-b-[var(--border-subtle)]'
              }`}
            >
              <Pickaxe className="h-5 w-5" />
              <span>Cavar</span>
            </button>

            <button
              type="button"
              onClick={() => {
                playFeel('tap');
                setToolMode('flag');
              }}
              className={`arcade-btn-3d flex min-h-[52px] items-center justify-center gap-2 rounded-2xl border px-4 py-2.5 text-sm font-black sm:text-base ${
                toolMode === 'flag'
                  ? 'border-b-rose-800 bg-rose-600 text-white shadow-md'
                  : 'milkfed-elevated milkfed-text-primary border-b-[var(--border-subtle)]'
              }`}
            >
              <Flag className="h-5 w-5" />
              <span>Bandeira</span>
            </button>
          </div>
          <p className="milkfed-text-secondary text-center text-[13px] leading-snug font-semibold">
            1º toque é 100% seguro • Toque num número completo para abrir vizinhos (chording)
          </p>
        </section>
      </main>

      <GamePauseModal
        mode={pauseOverlay}
        gameTitle="Campo Minado"
        onResume={() => setPauseOverlay('none')}
        onRestart={() => startLevel(level, true)}
        onRequestSurrender={() => setPauseOverlay('confirm_surrender')}
        onConfirmSurrender={handleSurrender}
      />

      <GameResultModal
        open={Boolean(result)}
        won={Boolean(result?.won)}
        title={result?.won ? 'Campo Desarmado!' : 'Mina Detonada!'}
        subtitle={result?.subtitle ?? ''}
        stars={result?.stars ?? 0}
        stats={[
          { label: 'Tempo', value: formatClock(elapsedSec) },
          { label: 'Minas', value: boardState.mines },
          { label: 'Bandeiras', value: boardState.flagCount },
          { label: 'Grade', value: `${boardState.cols}×${boardState.rows}` },
        ]}
        onNextLevel={result?.won ? () => startLevel(level + 1) : undefined}
        onRetry={() => startLevel(level, true)}
        onBackToMenu={onBack}
      />
    </div>
  );
}
