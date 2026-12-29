import { useCallback, useEffect, useMemo, useState } from 'react';
import { ZoomIn, ZoomOut } from 'lucide-react';
import { getDifficultyLabelForGame, type Difficulty } from '../../types/game';
import { useGameStore } from '../../store/useGameStore';
import { GameBackdrop } from '../../components/GameBackdrop';
import { GameHud } from '../../components/GameHud';
import { GamePauseModal, type PauseOverlayMode } from '../../components/GamePauseModal';
import { GameResultModal } from '../../components/GameResultModal';
import { audioEngine } from '../../utils/audio';
import { playFeel } from '../shared/gameFeel';
import {
  buildSessionKey,
  clearGameSession,
  loadGameSession,
  saveGameSession,
} from '../../utils/sessionStorage';
import {
  chooseGomokuAiMove,
  createInitialGomokuState,
  GOMOKU_SIZE,
  gomokuIndex,
  placeGomokuStone,
  type GomokuState,
} from './engine';

interface GomokuGameProps {
  difficulty: Difficulty;
  mode: '1p' | '2p';
  onBack: () => void;
}

interface GomokuSession {
  state: GomokuState;
}

const HOSHI_POINTS = new Set([
  gomokuIndex(3, 3),
  gomokuIndex(3, 11),
  gomokuIndex(7, 7),
  gomokuIndex(11, 3),
  gomokuIndex(11, 11),
]);

export function GomokuGame({ difficulty, mode, onBack }: GomokuGameProps) {
  const { progress, completeLevel, recordDefeat } = useGameStore();
  const initialLevel =
    (progress as Record<string, typeof progress.arrows | undefined>).gomoku?.[difficulty]?.level ??
    1;
  const sessionKey = buildSessionKey('gomoku' as never, mode === '2p' ? '2p' : difficulty);

  const [gameState, setGameState] = useState<GomokuState>(() => {
    const saved = loadGameSession<GomokuSession>(sessionKey);
    if (
      saved?.state &&
      Array.isArray(saved.state.board) &&
      saved.state.board.length === GOMOKU_SIZE * GOMOKU_SIZE &&
      saved.state.status === 'playing'
    ) {
      return saved.state;
    }
    return createInitialGomokuState();
  });

  const [zoomed, setZoomed] = useState(false);
  const [pauseOverlay, setPauseOverlay] = useState<PauseOverlayMode>('none');
  const [aiThinking, setAiThinking] = useState(false);
  const [result, setResult] = useState<{
    won: boolean;
    stars: number;
    title: string;
    subtitle: string;
    stats: { label: string; value: string | number }[];
  } | null>(null);

  const winningSet = useMemo(() => new Set(gameState.winningCells), [gameState.winningCells]);

  useEffect(() => {
    if (result || gameState.status !== 'playing') {
      clearGameSession(sessionKey);
    } else {
      saveGameSession<GomokuSession>(sessionKey, { state: gameState });
    }
  }, [gameState, result, sessionKey]);

  useEffect(() => {
    if (result || gameState.status === 'playing') return;

    const stats = [{ label: 'Jogadas', value: gameState.moveCount }];

    if (gameState.status === 'draw') {
      audioEngine.playHint();
      setResult({
        won: true,
        stars: 1,
        title: 'Empate!',
        subtitle: 'Tabuleiro 15×15 completo sem 5 em linha.',
        stats,
      });
      return;
    }

    const winner = gameState.winner ?? 1;
    if (mode === '1p') {
      if (winner === 1) {
        const stars = gameState.moveCount <= 30 ? 3 : 2;
        completeLevel('gomoku' as never, difficulty, stars, Math.max(120, 600 - gameState.moveCount * 6));
        playFeel('victory');
        setResult({
          won: true,
          stars,
          title: 'Vitória no Gomoku!',
          subtitle: 'Você alinhou 5 pedras em linha!',
          stats,
        });
      } else {
        recordDefeat(0);
        audioEngine.playDefeat();
        setResult({
          won: false,
          stars: 0,
          title: 'Derrota!',
          subtitle: 'O Bot formou 5 em linha antes.',
          stats,
        });
      }
    } else {
      playFeel('victory');
      setResult({
        won: true,
        stars: 3,
        title: winner === 1 ? 'Pretas (J1) venceram!' : 'Brancas (J2) venceram!',
        subtitle: 'Cinco pedras alinhadas com perfeição!',
        stats,
      });
    }
  }, [completeLevel, difficulty, gameState.moveCount, gameState.status, gameState.winner, mode, recordDefeat, result]);

  useEffect(() => {
    if (mode !== '1p' || gameState.turn !== 2 || gameState.status !== 'playing') return;
    if (pauseOverlay !== 'none' || result) return;

    setAiThinking(true);
    const timer = window.setTimeout(() => {
      const moveIdx = chooseGomokuAiMove(gameState, difficulty);
      setAiThinking(false);
      if (moveIdx >= 0) {
        playFeel('drop');
        setGameState((prev) => placeGomokuStone(prev, moveIdx));
      }
    }, 240);

    return () => window.clearTimeout(timer);
  }, [difficulty, gameState, mode, pauseOverlay, result]);

  const handleCellTap = (index: number) => {
    if (result || pauseOverlay !== 'none' || aiThinking) return;
    if (gameState.status !== 'playing') return;
    if (mode === '1p' && gameState.turn !== 1) return;
    if (gameState.board[index] !== 0) {
      playFeel('error');
      return;
    }
    playFeel('drop');
    setGameState((prev) => placeGomokuStone(prev, index));
  };

  const handleRestart = useCallback(() => {
    clearGameSession(sessionKey);
    setGameState(createInitialGomokuState());
    setPauseOverlay('none');
    setResult(null);
  }, [sessionKey]);

  const isBlackTurn = gameState.turn === 1;

  return (
    <GameBackdrop backgroundUrl="/backgrounds/chess-bg.webp">
      <GameHud
        title="Gomoku"
        levelLabel={
          mode === '2p'
            ? `2 Jogadores • Vez: ${isBlackTurn ? 'Pretas' : 'Brancas'}`
            : `Nível ${initialLevel} • 5 em Linha`
        }
        difficulty={mode === '1p' ? difficulty : undefined}
        difficultyLabelOverride={getDifficultyLabelForGame('gomoku' as never, difficulty)}
        paused={pauseOverlay !== 'none'}
        onBack={onBack}
        onPause={() => setPauseOverlay((p) => (p === 'paused' ? 'none' : 'paused'))}
        onSurrender={() => setPauseOverlay('confirm_surrender')}
        onRestart={handleRestart}
        extraRight={
          <button
            type="button"
            aria-label={zoomed ? 'Reduzir zoom do tabuleiro' : 'Aumentar zoom do tabuleiro'}
            onClick={() => {
              audioEngine.playTap();
              setZoomed((z) => !z);
            }}
            className="milkfed-elevated milkfed-text-primary flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl border border-b-2 shadow-xs transition-transform active:translate-y-0.5 active:scale-95 sm:h-10 sm:w-10"
          >
            {zoomed ? <ZoomOut className="h-4 w-4" /> : <ZoomIn className="h-4 w-4" />}
          </button>
        }
      />

      <main className="flex min-h-0 flex-1 flex-col items-center justify-center gap-2.5 overflow-x-hidden overflow-y-auto px-2 py-2.5 sm:px-4">
        {/* Indicador de turno */}
        <div className="milkfed-card flex w-full max-w-[520px] items-center justify-between gap-2 rounded-2xl border px-3 py-2">
          <div
            className={`flex items-center gap-2 rounded-xl px-2.5 py-1.5 text-sm font-black ${
              isBlackTurn
                ? 'bg-slate-900 text-white dark:bg-amber-400 dark:text-slate-950'
                : 'milkfed-text-secondary opacity-65'
            }`}
          >
            <span className="h-3.5 w-3.5 rounded-full border border-slate-500 bg-slate-950" />
            <span>{mode === '1p' ? 'Você' : 'J1'}</span>
          </div>

          <span className="milkfed-text-secondary font-mono text-[13px] font-extrabold tabular-nums">
            {aiThinking ? 'Bot pensando...' : `Jogada #${gameState.moveCount + 1}`}
          </span>

          <div
            className={`flex items-center gap-2 rounded-xl px-2.5 py-1.5 text-sm font-black ${
              !isBlackTurn
                ? 'bg-slate-200 text-slate-950 ring-2 ring-slate-400'
                : 'milkfed-text-secondary opacity-65'
            }`}
          >
            <span className="h-3.5 w-3.5 rounded-full border border-slate-400 bg-white" />
            <span>{mode === '1p' ? 'Bot' : 'J2'}</span>
          </div>
        </div>

        {/* Grade 15x15 em madeira clara com opção de zoom contido */}
        <div className="milkfed-card max-h-[72dvh] w-full max-w-[520px] overflow-auto rounded-3xl border p-2">
          <div
            className={`mx-auto rounded-2xl border-2 border-amber-900/70 bg-[#E6C089] p-1.5 shadow-inner ${
              zoomed ? 'w-[600px]' : 'w-full'
            }`}
          >
            <div className="grid aspect-square w-full grid-cols-15">
              {gameState.board.map((cell, idx) => {
                const row = Math.floor(idx / GOMOKU_SIZE);
                const col = idx % GOMOKU_SIZE;
                const isLast = gameState.lastMove?.index === idx;
                const isWin = winningSet.has(idx);
                const isHoshi = HOSHI_POINTS.has(idx);

                return (
                  <button
                    key={idx}
                    type="button"
                    aria-label={`Interseção ${row + 1}-${col + 1}`}
                    onClick={() => handleCellTap(idx)}
                    className="relative flex aspect-square w-full items-center justify-center focus:outline-none"
                  >
                    {/* Linhas de interseção horizontal e vertical */}
                    <span
                      aria-hidden="true"
                      className={`pointer-events-none absolute top-1/2 h-[1px] -translate-y-1/2 bg-amber-950/65 ${
                        col === 0
                          ? 'left-1/2 right-0'
                          : col === GOMOKU_SIZE - 1
                            ? 'left-0 right-1/2'
                            : 'inset-x-0'
                      }`}
                    />
                    <span
                      aria-hidden="true"
                      className={`pointer-events-none absolute left-1/2 w-[1px] -translate-x-1/2 bg-amber-950/65 ${
                        row === 0
                          ? 'top-1/2 bottom-0'
                          : row === GOMOKU_SIZE - 1
                            ? 'top-0 bottom-1/2'
                            : 'inset-y-0'
                      }`}
                    />

                    {isHoshi && cell === 0 && (
                      <span
                        aria-hidden="true"
                        className="pointer-events-none relative z-0 h-1.5 w-1.5 rounded-full bg-amber-950/75"
                      />
                    )}

                    {cell !== 0 && (
                      <span
                        className={`relative z-10 flex h-[84%] w-[84%] items-center justify-center rounded-full shadow-md ${
                          cell === 1
                            ? 'bg-gradient-to-br from-slate-600 via-slate-900 to-black'
                            : 'border border-slate-400 bg-gradient-to-br from-white via-slate-100 to-slate-300'
                        } ${isWin ? 'ring-2 ring-emerald-400' : ''}`}
                      >
                        {(isLast || isWin) && (
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              isWin
                                ? 'bg-emerald-400'
                                : cell === 1
                                  ? 'bg-amber-300'
                                  : 'bg-rose-500'
                            }`}
                          />
                        )}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </main>

      <GamePauseModal
        mode={pauseOverlay}
        gameTitle="Gomoku"
        onResume={() => setPauseOverlay('none')}
        onRestart={handleRestart}
        onRequestSurrender={() => setPauseOverlay('confirm_surrender')}
        onConfirmSurrender={() => {
          clearGameSession(sessionKey);
          onBack();
        }}
      />

      <GameResultModal
        open={Boolean(result)}
        won={result?.won ?? false}
        title={result?.title ?? ''}
        subtitle={result?.subtitle ?? ''}
        stars={result?.stars ?? 0}
        stats={result?.stats ?? []}
        onRetry={handleRestart}
        onBackToMenu={onBack}
      />
    </GameBackdrop>
  );
}
