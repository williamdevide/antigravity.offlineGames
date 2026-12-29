import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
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
  applyReversiMove,
  chooseReversiAiMove,
  countReversiDiscs,
  createInitialReversiState,
  getValidReversiMoves,
  REVERSI_SIZE,
  type ReversiState,
} from './engine';

interface ReversiGameProps {
  difficulty: Difficulty;
  mode: '1p' | '2p';
  onBack: () => void;
}

interface ReversiSession {
  state: ReversiState;
}

export function ReversiGame({ difficulty, mode, onBack }: ReversiGameProps) {
  const { progress, completeLevel, recordDefeat } = useGameStore();
  const initialLevel =
    (progress as Record<string, typeof progress.arrows | undefined>).reversi?.[difficulty]?.level ??
    1;
  const sessionKey = buildSessionKey('reversi' as never, mode === '2p' ? '2p' : difficulty);

  const [gameState, setGameState] = useState<ReversiState>(() => {
    const saved = loadGameSession<ReversiSession>(sessionKey);
    if (
      saved?.state &&
      Array.isArray(saved.state.board) &&
      saved.state.board.length === REVERSI_SIZE * REVERSI_SIZE &&
      saved.state.status === 'playing'
    ) {
      return saved.state;
    }
    return createInitialReversiState();
  });

  const [pauseOverlay, setPauseOverlay] = useState<PauseOverlayMode>('none');
  const [aiThinking, setAiThinking] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [result, setResult] = useState<{
    won: boolean;
    stars: number;
    title: string;
    subtitle: string;
    stats: { label: string; value: string | number }[];
  } | null>(null);

  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2200);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const counts = useMemo(() => countReversiDiscs(gameState.board), [gameState.board]);
  const validMovesMap = useMemo(() => {
    const map = new Map<number, number>();
    if (gameState.status !== 'playing') return map;
    for (const move of getValidReversiMoves(gameState.board, gameState.turn)) {
      map.set(move.index, move.flips.length);
    }
    return map;
  }, [gameState.board, gameState.status, gameState.turn]);
  const flippedSet = useMemo(
    () => new Set(gameState.lastMove?.flipped ?? []),
    [gameState.lastMove],
  );

  useEffect(() => {
    if (result || gameState.status !== 'playing') {
      clearGameSession(sessionKey);
    } else {
      saveGameSession<ReversiSession>(sessionKey, { state: gameState });
    }
  }, [gameState, result, sessionKey]);

  // Aviso quando um jogador perde a vez automaticamente por não ter jogadas.
  useEffect(() => {
    if (gameState.lastPassPlayer === null || gameState.status !== 'playing') return;
    const passedLabel =
      mode === '1p'
        ? gameState.lastPassPlayer === 1
          ? 'Você'
          : 'O Bot'
        : gameState.lastPassPlayer === 1
          ? 'Pretas (J1)'
          : 'Brancas (J2)';
    showToast(`${passedLabel} não tem jogadas e passou a vez`);
    audioEngine.playHint();
  }, [gameState.lastPassPlayer, gameState.moveCount, gameState.status, mode, showToast]);

  useEffect(() => {
    if (result || gameState.status === 'playing') return;

    const stats = [
      { label: mode === '1p' ? 'Pretas (Você)' : 'Pretas (J1)', value: counts.black },
      { label: mode === '1p' ? 'Brancas (Bot)' : 'Brancas (J2)', value: counts.white },
    ];

    if (gameState.status === 'draw') {
      audioEngine.playHint();
      setResult({
        won: true,
        stars: 1,
        title: 'Empate!',
        subtitle: `Placar igualado em ${counts.black} × ${counts.white}.`,
        stats,
      });
      return;
    }

    const winner = gameState.winner ?? 1;
    if (mode === '1p') {
      if (winner === 1) {
        const diff = counts.black - counts.white;
        const stars = diff >= 16 ? 3 : 2;
        completeLevel('reversi' as never, difficulty, stars, counts.black * 15);
        playFeel('victory');
        setResult({
          won: true,
          stars,
          title: 'Vitória no Reversi!',
          subtitle: `Você dominou o tabuleiro por ${counts.black} × ${counts.white}!`,
          stats,
        });
      } else {
        recordDefeat(0);
        audioEngine.playDefeat();
        setResult({
          won: false,
          stars: 0,
          title: 'Derrota!',
          subtitle: `O Bot venceu por ${counts.white} × ${counts.black}.`,
          stats,
        });
      }
    } else {
      playFeel('victory');
      setResult({
        won: true,
        stars: 3,
        title: winner === 1 ? 'Pretas (J1) venceram!' : 'Brancas (J2) venceram!',
        subtitle: `Placar final: ${counts.black} × ${counts.white}.`,
        stats,
      });
    }
  }, [completeLevel, counts.black, counts.white, difficulty, gameState.status, gameState.winner, mode, recordDefeat, result]);

  useEffect(() => {
    if (mode !== '1p' || gameState.turn !== 2 || gameState.status !== 'playing') return;
    if (pauseOverlay !== 'none' || result) return;

    setAiThinking(true);
    const timer = window.setTimeout(() => {
      const moveIdx = chooseReversiAiMove(gameState, difficulty);
      setAiThinking(false);
      if (moveIdx >= 0) {
        audioEngine.playCardFlip();
        setGameState((prev) => applyReversiMove(prev, moveIdx));
      }
    }, 360);

    return () => window.clearTimeout(timer);
  }, [difficulty, gameState, mode, pauseOverlay, result]);

  const handleCellTap = (index: number) => {
    if (result || pauseOverlay !== 'none' || aiThinking) return;
    if (gameState.status !== 'playing') return;
    if (mode === '1p' && gameState.turn !== 1) return;
    if (!validMovesMap.has(index)) {
      playFeel('error');
      return;
    }
    audioEngine.playCardFlip();
    playFeel('tap');
    setGameState((prev) => applyReversiMove(prev, index));
  };

  const handleRestart = useCallback(() => {
    clearGameSession(sessionKey);
    setGameState(createInitialReversiState());
    setPauseOverlay('none');
    setResult(null);
    setToast(null);
  }, [sessionKey]);

  const isBlackTurn = gameState.turn === 1;

  return (
    <GameBackdrop backgroundUrl="/backgrounds/checkers-bg.webp">
      <GameHud
        title="Reversi / Othello"
        levelLabel={
          mode === '2p'
            ? `2 Jogadores • Vez: ${isBlackTurn ? 'Pretas' : 'Brancas'}`
            : `Nível ${initialLevel} • Jogadas: ${gameState.moveCount}`
        }
        difficulty={mode === '1p' ? difficulty : undefined}
        difficultyLabelOverride={getDifficultyLabelForGame('reversi' as never, difficulty)}
        paused={pauseOverlay !== 'none'}
        onBack={onBack}
        onPause={() => setPauseOverlay((p) => (p === 'paused' ? 'none' : 'paused'))}
        onSurrender={() => setPauseOverlay('confirm_surrender')}
        onRestart={handleRestart}
      />

      <main className="flex min-h-0 flex-1 flex-col items-center justify-center gap-2.5 overflow-x-hidden overflow-y-auto px-2.5 py-2.5 sm:gap-3">
        {/* Placar de discos */}
        <div className="milkfed-card flex w-full max-w-[440px] items-center justify-between gap-1.5 rounded-2xl border px-2.5 py-2">
          <div
            className={`flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-sm font-black ${
              isBlackTurn
                ? 'bg-slate-900 text-white dark:bg-amber-400 dark:text-slate-950'
                : 'milkfed-text-secondary opacity-70'
            }`}
          >
            <span className="h-4 w-4 shrink-0 rounded-full border border-slate-500 bg-slate-950" />
            <span>{mode === '1p' ? 'Você' : 'J1'}: <span className="font-mono tabular-nums">{counts.black}</span></span>
          </div>

          <span className="milkfed-text-secondary text-[13px] font-extrabold">
            {aiThinking ? 'Bot pensando...' : `${validMovesMap.size} opções`}
          </span>

          <div
            className={`flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-sm font-black ${
              !isBlackTurn
                ? 'bg-slate-200 text-slate-950 ring-2 ring-slate-400'
                : 'milkfed-text-secondary opacity-70'
            }`}
          >
            <span className="h-4 w-4 shrink-0 rounded-full border border-slate-400 bg-white" />
            <span>{mode === '1p' ? 'Bot' : 'J2'}: <span className="font-mono tabular-nums">{counts.white}</span></span>
          </div>
        </div>

        <AnimatePresence>
          {toast && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="rounded-full bg-slate-900/90 px-4 py-1.5 text-sm font-extrabold text-white shadow-md dark:bg-amber-400 dark:text-slate-950"
            >
              {toast}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Tabuleiro 8x8 em feltro verde */}
        <div className="w-full max-w-[440px] rounded-3xl border-4 border-emerald-950 bg-emerald-950 p-1.5 shadow-xl">
          <div className="grid aspect-square w-full grid-cols-8 gap-0.5 sm:gap-1">
            {gameState.board.map((cell, idx) => {
              const flipCount = validMovesMap.get(idx);
              const canPlayHere =
                flipCount !== undefined &&
                !aiThinking &&
                (mode === '2p' || gameState.turn === 1);
              const isLast = gameState.lastMove?.index === idx;
              const wasFlipped = flippedSet.has(idx);

              return (
                <button
                  key={idx}
                  type="button"
                  aria-label={`Casa ${Math.floor(idx / REVERSI_SIZE) + 1}-${(idx % REVERSI_SIZE) + 1}`}
                  onClick={() => handleCellTap(idx)}
                  className={`relative flex aspect-square min-h-[40px] w-full items-center justify-center rounded-sm bg-emerald-700 transition-colors sm:rounded-md ${
                    canPlayHere ? 'cursor-pointer hover:bg-emerald-600' : ''
                  } ${isLast ? 'ring-2 ring-amber-300 ring-inset' : ''}`}
                >
                  {cell !== 0 && (
                    <motion.span
                      key={`${idx}-${cell}`}
                      initial={wasFlipped || isLast ? { scaleX: 0.15, opacity: 0.7 } : false}
                      animate={{ scaleX: 1, opacity: 1 }}
                      transition={{ duration: 0.24, ease: 'easeOut' }}
                      className={`h-[82%] w-[82%] rounded-full shadow-md ${
                        cell === 1
                          ? 'border border-slate-700 bg-gradient-to-br from-slate-700 via-slate-900 to-black'
                          : 'border border-slate-300 bg-gradient-to-br from-white via-slate-100 to-slate-300'
                      }`}
                    />
                  )}

                  {cell === 0 && canPlayHere && (
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-amber-300/90 font-mono text-xs font-black text-slate-950 tabular-nums shadow-xs sm:h-6 sm:w-6">
                      {flipCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </main>

      <GamePauseModal
        mode={pauseOverlay}
        gameTitle="Reversi / Othello"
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
