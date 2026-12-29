import { useCallback, useEffect, useMemo, useState } from 'react';
import { RotateCcw, Star } from 'lucide-react';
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
  applyPegMove,
  clonePegGrid,
  createInitialPegGrid,
  evaluatePegStatus,
  getPegVariant,
  getValidPegMovesFrom,
  type PegCell,
  type PegCoord,
  type PegMove,
} from './engine';

interface PegSolitaireGameProps {
  difficulty: Difficulty;
  onBack: () => void;
}

interface PegSavedSession {
  level: number;
  grid: PegCell[][];
  history: PegCell[][][];
  moves: number;
  elapsedSec: number;
}

export function PegSolitaireGame({ difficulty, onBack }: PegSolitaireGameProps) {
  const { progress, completeLevel, recordDefeat } = useGameStore();
  const initialLevel =
    (progress as unknown as Record<string, typeof progress.arrows | undefined>).pegsolitaire?.[
      difficulty
    ]?.level ?? 1;
  const sessionKey = buildSessionKey('pegsolitaire' as never, difficulty);
  const variant = useMemo(() => getPegVariant(difficulty), [difficulty]);

  const [boot] = useState<PegSavedSession>(() => {
    const saved = loadGameSession<PegSavedSession>(sessionKey);
    if (
      saved &&
      Array.isArray(saved.grid) &&
      saved.grid.length === variant.rows &&
      saved.grid[0]?.length === variant.cols
    ) {
      const st = evaluatePegStatus(saved.grid, variant);
      if (!st.won && !st.lost) return saved;
    }
    return {
      level: initialLevel,
      grid: createInitialPegGrid(difficulty),
      history: [],
      moves: 0,
      elapsedSec: 0,
    };
  });

  const [level, setLevel] = useState(boot.level);
  const [grid, setGrid] = useState<PegCell[][]>(boot.grid);
  const [history, setHistory] = useState<PegCell[][][]>(boot.history);
  const [moves, setMoves] = useState(boot.moves);
  const [selected, setSelected] = useState<PegCoord | null>(null);
  const [elapsedSec, setElapsedSec] = useState(boot.elapsedSec);
  const [pauseOverlay, setPauseOverlay] = useState<PauseOverlayMode>('none');
  const [result, setResult] = useState<{
    won: boolean;
    stars: number;
    subtitle: string;
  } | null>(null);

  const status = useMemo(() => evaluatePegStatus(grid, variant), [grid, variant]);

  const validTargets = useMemo(() => {
    if (!selected) return new Map<string, PegMove>();
    const map = new Map<string, PegMove>();
    for (const move of getValidPegMovesFrom(grid, selected.row, selected.col)) {
      map.set(`${move.to.row},${move.to.col}`, move);
    }
    return map;
  }, [grid, selected]);

  useEffect(() => {
    if (pauseOverlay !== 'none' || result) return;
    const timer = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => window.clearInterval(timer);
  }, [pauseOverlay, result]);

  useEffect(() => {
    if (result || status.won || status.lost) {
      clearGameSession(sessionKey);
    } else {
      saveGameSession<PegSavedSession>(sessionKey, {
        level,
        grid,
        history,
        moves,
        elapsedSec,
      });
    }
  }, [elapsedSec, grid, history, level, moves, result, sessionKey, status.lost, status.won]);

  const restartGame = useCallback(
    (nextLevel: number) => {
      clearGameSession(sessionKey);
      setLevel(nextLevel);
      setGrid(createInitialPegGrid(difficulty));
      setHistory([]);
      setMoves(0);
      setSelected(null);
      setElapsedSec(0);
      setPauseOverlay('none');
      setResult(null);
    },
    [difficulty, sessionKey],
  );

  const handleCellClick = (row: number, col: number) => {
    if (result || pauseOverlay !== 'none') return;
    const cell = grid[row]?.[col];
    if (cell === undefined || cell === -1) return;

    const targetMove = validTargets.get(`${row},${col}`);
    if (targetMove) {
      const next = applyPegMove(grid, targetMove);
      if (!next) return;

      setHistory((h) => [...h, clonePegGrid(grid)]);
      setGrid(next);
      setMoves((m) => m + 1);
      setSelected(null);

      const nextStatus = evaluatePegStatus(next, variant);
      if (nextStatus.won) {
        const stars = nextStatus.wonInCenter ? 3 : 2;
        const score = Math.max(
          500,
          variant.totalHoles * 30 + (nextStatus.wonInCenter ? 250 : 0) - elapsedSec,
        );
        completeLevel('pegsolitaire' as never, difficulty, stars, score);
        playFeel('victory');
        setResult({
          won: true,
          stars,
          subtitle: nextStatus.wonInCenter
            ? 'Restou apenas 1 pino na casa alvo — pontuação máxima!'
            : 'Você venceu deixando apenas 1 pino no tabuleiro!',
        });
      } else if (nextStatus.lost) {
        recordDefeat();
        playFeel('error');
        setResult({
          won: false,
          stars: 0,
          subtitle: `Sem saltos disponíveis. Restaram ${nextStatus.pegsLeft} pinos.`,
        });
      } else {
        playFeel('drop');
      }
      return;
    }

    if (cell === 1) {
      if (selected?.row === row && selected?.col === col) {
        audioEngine.playTap();
        setSelected(null);
        return;
      }
      const movesFromCell = getValidPegMovesFrom(grid, row, col);
      if (movesFromCell.length > 0) {
        audioEngine.playTap();
        setSelected({ row, col });
      } else {
        playFeel('error');
      }
    }
  };

  const handleUndo = () => {
    if (history.length === 0 || result || pauseOverlay !== 'none') return;
    const prev = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    setGrid(prev);
    setMoves((m) => Math.max(0, m - 1));
    setSelected(null);
    audioEngine.playTap();
  };

  const handleConfirmSurrender = () => {
    clearGameSession(sessionKey);
    recordDefeat();
    setPauseOverlay('none');
    setResult({
      won: false,
      stars: 0,
      subtitle: 'Partida encerrada. Tente deixar apenas 1 pino!',
    });
  };

  const min = Math.floor(elapsedSec / 60);
  const sec = elapsedSec % 60;
  const maxBoardPx = variant.cols >= 9 ? 410 : 370;

  return (
    <GameBackdrop backgroundUrl="/backgrounds/checkers-bg.webp">
      <div className="flex min-h-0 flex-1 flex-col overflow-x-hidden">
        <GameHud
          title="Resta Um"
          levelLabel={`${variant.name} • ${status.pegsLeft} pinos • ${status.validMovesCount} saltos`}
          difficulty={difficulty}
          paused={pauseOverlay === 'paused'}
          onBack={onBack}
          onPause={() => setPauseOverlay((m) => (m === 'paused' ? 'none' : 'paused'))}
          onSurrender={() => setPauseOverlay('confirm_surrender')}
          onRestart={() => restartGame(level)}
        />

        {/* Painel compacto */}
        <div className="mx-auto flex w-full max-w-md shrink-0 items-center justify-between gap-2 px-3 py-2">
          <div className="flex items-center gap-2">
            <div className="milkfed-card flex items-center gap-1.5 rounded-2xl border px-3 py-1.5 text-[13px] font-black">
              <span className="milkfed-text-secondary">Pinos</span>
              <span className="milkfed-text-primary font-mono text-sm">{status.pegsLeft}</span>
            </div>
            <div className="milkfed-card flex items-center gap-1.5 rounded-2xl border px-3 py-1.5 text-[13px] font-black">
              <span className="milkfed-text-secondary">Saltos</span>
              <span className="milkfed-text-primary font-mono text-sm">{moves}</span>
            </div>
          </div>

          <button
            type="button"
            aria-label="Desfazer último salto"
            onClick={handleUndo}
            disabled={history.length === 0}
            className="milkfed-elevated milkfed-text-primary flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-3 text-[13px] font-black active:scale-95 disabled:opacity-40"
          >
            <RotateCcw className="h-4 w-4" />
            <span>Desfazer</span>
          </button>
        </div>

        <p className="milkfed-card milkfed-text-secondary mx-auto mb-1 shrink-0 rounded-full border px-3.5 py-1 text-center text-[13px] font-bold">
          {variant.subtitle}
        </p>

        {/* Tabuleiro de madeira/cerâmica */}
        <main className="mx-auto flex min-h-0 w-full max-w-lg flex-1 items-center justify-center px-3 py-2">
          <div
            data-peg-board="true"
            style={{
              gridTemplateColumns: `repeat(${variant.cols}, minmax(0, 1fr))`,
              gridTemplateRows: `repeat(${variant.rows}, minmax(0, 1fr))`,
              maxWidth: `${maxBoardPx}px`,
            }}
            className="arcade-card-shadow grid aspect-square w-full gap-1 rounded-[28px] border-4 border-amber-900/70 bg-gradient-to-br from-amber-200 via-amber-100 to-amber-300/90 p-3 shadow-xl dark:border-amber-700/80 dark:from-stone-800 dark:via-stone-900 dark:to-stone-800"
          >
            {grid.map((rowArr, r) =>
              rowArr.map((cell, c) => {
                const key = `${r},${c}`;
                if (cell === -1) {
                  return <div key={key} aria-hidden="true" />;
                }

                const isSelected = selected?.row === r && selected?.col === c;
                const isTarget = validTargets.has(key);
                const isGoal = variant.bonusGoal.row === r && variant.bonusGoal.col === c;

                return (
                  <button
                    key={key}
                    type="button"
                    data-peg-cell={key}
                    data-peg-state={cell === 1 ? 'peg' : 'empty'}
                    data-peg-target={isTarget ? 'true' : 'false'}
                    aria-label={`Casa ${r + 1},${c + 1}${cell === 1 ? ', com pino' : isTarget ? ', destino válido' : ', vazia'}`}
                    onClick={() => handleCellClick(r, c)}
                    className={`relative flex aspect-square min-h-[28px] min-w-[28px] items-center justify-center rounded-full transition-all ${
                      isTarget
                        ? 'bg-emerald-500/25 ring-2 ring-emerald-500 active:scale-95'
                        : 'bg-amber-950/20 shadow-inner dark:bg-black/45'
                    }`}
                  >
                    {cell === 1 ? (
                      <span
                        className={`block h-[78%] w-[78%] rounded-full border transition-transform ${
                          isSelected
                            ? 'scale-110 border-amber-200 bg-gradient-to-br from-amber-300 via-orange-500 to-red-700 ring-2 ring-white shadow-lg'
                            : 'border-indigo-950/40 bg-gradient-to-br from-indigo-300 via-indigo-600 to-indigo-950 shadow-[0_3px_5px_rgba(0,0,0,0.45)]'
                        }`}
                      >
                        <span className="mt-[18%] ml-[22%] block h-[24%] w-[28%] rounded-full bg-white/55" />
                      </span>
                    ) : isTarget ? (
                      <span className="h-[40%] w-[40%] rounded-full bg-emerald-500 shadow-xs" />
                    ) : isGoal ? (
                      <Star className="h-[42%] w-[42%] text-amber-700/60 dark:text-amber-400/60" />
                    ) : null}
                  </button>
                );
              }),
            )}
          </div>
        </main>
      </div>

      <GamePauseModal
        mode={pauseOverlay}
        gameTitle="Resta Um"
        onResume={() => setPauseOverlay('none')}
        onRestart={() => restartGame(level)}
        onRequestSurrender={() => setPauseOverlay('confirm_surrender')}
        onConfirmSurrender={handleConfirmSurrender}
      />

      <GameResultModal
        open={Boolean(result)}
        won={Boolean(result?.won)}
        title={result?.won ? 'Mestre do Resta Um!' : 'Fim de Jogo'}
        subtitle={result?.subtitle ?? ''}
        stars={result?.stars ?? 0}
        stats={[
          { label: 'Pinos Restantes', value: status.pegsLeft },
          { label: 'Tempo', value: `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}` },
        ]}
        onNextLevel={result?.won ? () => restartGame(level + 1) : undefined}
        onRetry={() => restartGame(level)}
        onBackToMenu={onBack}
      />
    </GameBackdrop>
  );
}
