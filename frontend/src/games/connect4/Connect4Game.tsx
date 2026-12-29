import { useCallback, useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { ChevronDown } from 'lucide-react';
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
  chooseConnect4AiMove,
  CONNECT4_COLS,
  CONNECT4_ROWS,
  createInitialConnect4State,
  dropConnect4Piece,
  getCellIndex,
  getValidColumns,
  type Connect4State,
} from './engine';

interface Connect4GameProps {
  difficulty: Difficulty;
  mode: '1p' | '2p';
  onBack: () => void;
}

interface Connect4Session {
  state: Connect4State;
}

export function Connect4Game({ difficulty, mode, onBack }: Connect4GameProps) {
  const { progress, completeLevel, recordDefeat } = useGameStore();
  const initialLevel =
    (progress as Record<string, typeof progress.arrows | undefined>).connect4?.[difficulty]
      ?.level ?? 1;
  const sessionKey = buildSessionKey('connect4' as never, mode === '2p' ? '2p' : difficulty);

  const [gameState, setGameState] = useState<Connect4State>(() => {
    const saved = loadGameSession<Connect4Session>(sessionKey);
    if (
      saved?.state &&
      Array.isArray(saved.state.board) &&
      saved.state.board.length === CONNECT4_COLS * CONNECT4_ROWS &&
      saved.state.status === 'playing'
    ) {
      return saved.state;
    }
    return createInitialConnect4State();
  });

  const [hoverCol, setHoverCol] = useState<number | null>(null);
  const [pauseOverlay, setPauseOverlay] = useState<PauseOverlayMode>('none');
  const [aiThinking, setAiThinking] = useState(false);
  const [result, setResult] = useState<{
    won: boolean;
    stars: number;
    title: string;
    subtitle: string;
    stats: { label: string; value: string | number }[];
  } | null>(null);

  const validCols = useMemo(() => new Set(getValidColumns(gameState)), [gameState]);
  const winningSet = useMemo(() => new Set(gameState.winningCells), [gameState.winningCells]);

  useEffect(() => {
    if (result || gameState.status !== 'playing') {
      clearGameSession(sessionKey);
    } else {
      saveGameSession<Connect4Session>(sessionKey, { state: gameState });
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
        subtitle: 'A grade encheu sem 4 em linha.',
        stats,
      });
      return;
    }

    const winner = gameState.winner ?? 1;
    if (mode === '1p') {
      if (winner === 1) {
        const stars = gameState.moveCount <= 22 ? 3 : 2;
        completeLevel('connect4' as never, difficulty, stars, Math.max(100, 460 - gameState.moveCount * 8));
        playFeel('victory');
        setResult({
          won: true,
          stars,
          title: 'Vitória no Ligue 4!',
          subtitle: 'Você alinhou 4 fichas seguidas!',
          stats,
        });
      } else {
        recordDefeat(0);
        audioEngine.playDefeat();
        setResult({
          won: false,
          stars: 0,
          title: 'Derrota!',
          subtitle: 'O Bot completou 4 fichas antes.',
          stats,
        });
      }
    } else {
      playFeel('victory');
      setResult({
        won: true,
        stars: 3,
        title: winner === 1 ? 'Vermelho (J1) venceu!' : 'Amarelo (J2) venceu!',
        subtitle: 'Quatro fichas alinhadas com maestria!',
        stats,
      });
    }
  }, [completeLevel, difficulty, gameState.moveCount, gameState.status, gameState.winner, mode, recordDefeat, result]);

  useEffect(() => {
    if (mode !== '1p' || gameState.turn !== 2 || gameState.status !== 'playing') return;
    if (pauseOverlay !== 'none' || result) return;

    setAiThinking(true);
    const timer = window.setTimeout(() => {
      const col = chooseConnect4AiMove(gameState, difficulty);
      setAiThinking(false);
      if (col >= 0) {
        playFeel('drop');
        setGameState((prev) => dropConnect4Piece(prev, col));
      }
    }, 320);

    return () => window.clearTimeout(timer);
  }, [difficulty, gameState, mode, pauseOverlay, result]);

  const handleDrop = useCallback(
    (col: number) => {
      if (result || pauseOverlay !== 'none' || aiThinking) return;
      if (gameState.status !== 'playing') return;
      if (mode === '1p' && gameState.turn !== 1) return;
      if (!validCols.has(col)) {
        playFeel('error');
        return;
      }
      playFeel('drop');
      setGameState((prev) => dropConnect4Piece(prev, col));
    },
    [aiThinking, gameState.status, gameState.turn, mode, pauseOverlay, result, validCols],
  );

  const handleRestart = useCallback(() => {
    clearGameSession(sessionKey);
    setGameState(createInitialConnect4State());
    setPauseOverlay('none');
    setResult(null);
    setHoverCol(null);
  }, [sessionKey]);

  const isJ1Turn = gameState.turn === 1;

  return (
    <GameBackdrop backgroundUrl="/backgrounds/ludo-bg.webp">
      <GameHud
        title="Ligue 4"
        levelLabel={
          mode === '2p'
            ? `2 Jogadores • Vez: ${isJ1Turn ? 'Vermelho' : 'Amarelo'}`
            : `Nível ${initialLevel} • Jogadas: ${gameState.moveCount}`
        }
        difficulty={mode === '1p' ? difficulty : undefined}
        difficultyLabelOverride={getDifficultyLabelForGame('connect4' as never, difficulty)}
        paused={pauseOverlay !== 'none'}
        onBack={onBack}
        onPause={() => setPauseOverlay((p) => (p === 'paused' ? 'none' : 'paused'))}
        onSurrender={() => setPauseOverlay('confirm_surrender')}
        onRestart={handleRestart}
      />

      <main className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 overflow-x-hidden overflow-y-auto px-3 py-3">
        {/* Indicador de turno */}
        <div className="milkfed-card flex w-full max-w-[440px] items-center justify-between gap-2 rounded-2xl border px-3 py-2">
          <div
            className={`flex items-center gap-2 rounded-xl px-2.5 py-1.5 text-sm font-black transition-opacity ${
              isJ1Turn
                ? 'bg-rose-100 text-rose-800 ring-2 ring-rose-400/70 dark:bg-rose-950/70 dark:text-rose-200'
                : 'milkfed-text-secondary opacity-65'
            }`}
          >
            <span className="h-3.5 w-3.5 rounded-full bg-rose-500 ring-2 ring-rose-300" />
            <span>{mode === '1p' ? 'Você' : 'J1'}</span>
          </div>

          <span className="milkfed-text-secondary text-[13px] font-extrabold">
            {aiThinking
              ? 'Bot pensando...'
              : gameState.status === 'playing'
                ? 'Toque na coluna'
                : 'Fim de jogo'}
          </span>

          <div
            className={`flex items-center gap-2 rounded-xl px-2.5 py-1.5 text-sm font-black transition-opacity ${
              !isJ1Turn
                ? 'bg-amber-100 text-amber-900 ring-2 ring-amber-400/70 dark:bg-amber-950/70 dark:text-amber-200'
                : 'milkfed-text-secondary opacity-65'
            }`}
          >
            <span className="h-3.5 w-3.5 rounded-full bg-amber-400 ring-2 ring-amber-200" />
            <span>{mode === '1p' ? 'Bot' : 'J2'}</span>
          </div>
        </div>

        {/* Tabuleiro 7x6 responsivo com queda animada */}
        <div className="w-full max-w-[440px]">
          <div className="mb-1 grid grid-cols-7 gap-1 px-2">
            {Array.from({ length: CONNECT4_COLS }, (_, col) => {
              const active =
                gameState.status === 'playing' &&
                !aiThinking &&
                validCols.has(col) &&
                (mode === '2p' || gameState.turn === 1);
              return (
                <button
                  key={col}
                  type="button"
                  aria-label={`Soltar ficha na coluna ${col + 1}`}
                  disabled={!active}
                  onMouseEnter={() => setHoverCol(col)}
                  onMouseLeave={() => setHoverCol(null)}
                  onClick={() => handleDrop(col)}
                  className="flex h-11 items-center justify-center rounded-xl transition-transform active:scale-90 disabled:opacity-30"
                >
                  <div
                    className={`flex h-7 w-7 items-center justify-center rounded-full transition-opacity ${
                      hoverCol === col && active
                        ? isJ1Turn
                          ? 'bg-rose-500 text-white opacity-100 shadow-sm'
                          : 'bg-amber-400 text-slate-950 opacity-100 shadow-sm'
                        : 'bg-slate-200/60 text-slate-600 opacity-70 dark:bg-slate-800/80 dark:text-slate-300'
                    }`}
                  >
                    <ChevronDown className="h-4 w-4" />
                  </div>
                </button>
              );
            })}
          </div>

          <div className="rounded-3xl border-4 border-indigo-800 bg-gradient-to-b from-indigo-600 to-indigo-800 p-2 shadow-xl dark:border-indigo-950 dark:from-indigo-700 dark:to-indigo-950">
            <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
              {Array.from({ length: CONNECT4_ROWS }, (_, row) =>
                Array.from({ length: CONNECT4_COLS }, (_, col) => {
                  const idx = getCellIndex(row, col);
                  const cell = gameState.board[idx];
                  const isWin = winningSet.has(idx);
                  const isLast = gameState.lastMove?.index === idx;

                  return (
                    <button
                      key={idx}
                      type="button"
                      aria-label={`Linha ${row + 1}, Coluna ${col + 1}`}
                      onMouseEnter={() => setHoverCol(col)}
                      onMouseLeave={() => setHoverCol(null)}
                      onClick={() => handleDrop(col)}
                      className={`relative flex aspect-square min-h-[44px] w-full items-center justify-center overflow-hidden rounded-full bg-slate-900/65 shadow-inner transition-colors ${
                        hoverCol === col && validCols.has(col) ? 'ring-2 ring-white/40' : ''
                      }`}
                    >
                      {cell !== 0 && (
                        <motion.span
                          initial={{ y: -(row + 1) * 52, opacity: 0.9 }}
                          animate={{ y: 0, opacity: 1 }}
                          transition={{
                            type: 'spring',
                            stiffness: 340,
                            damping: 22,
                            mass: 0.8,
                          }}
                          className={`relative flex h-[90%] w-[90%] items-center justify-center rounded-full shadow-md ${
                            cell === 1
                              ? 'bg-gradient-to-br from-rose-400 via-rose-500 to-rose-700'
                              : 'bg-gradient-to-br from-amber-200 via-amber-400 to-amber-600'
                          } ${isWin ? 'ring-4 ring-white' : ''}`}
                        >
                          <span className="h-[68%] w-[68%] rounded-full border border-white/25" />
                          {(isLast || isWin) && (
                            <span
                              className={`absolute h-2.5 w-2.5 rounded-full ${
                                isWin ? 'bg-white' : 'bg-white/90'
                              }`}
                            />
                          )}
                        </motion.span>
                      )}
                    </button>
                  );
                }),
              )}
            </div>
          </div>
        </div>
      </main>

      <GamePauseModal
        mode={pauseOverlay}
        gameTitle="Ligue 4"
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
