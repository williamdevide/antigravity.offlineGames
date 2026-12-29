import { useCallback, useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Circle, Grid3x3, Infinity as InfinityIcon, RotateCcw, Sparkles, X } from 'lucide-react';
import { getDifficultyLabelForGame, type Difficulty } from '../../types/game';
import { useGameStore } from '../../store/useGameStore';
import { GameBackdrop } from '../../components/GameBackdrop';
import { GameHud } from '../../components/GameHud';
import { GamePauseModal, type PauseOverlayMode } from '../../components/GamePauseModal';
import { GameResultModal } from '../../components/GameResultModal';
import { playFeel } from '../shared/gameFeel';
import { audioEngine } from '../../utils/audio';
import {
  buildSessionKey,
  clearGameSession,
  loadGameSession,
  saveGameSession,
} from '../../utils/sessionStorage';
import {
  applyTicTacToeMove,
  chooseTicTacToeAiMove,
  createInitialTicTacToeState,
  getExpiringIndex,
  getVariantConfig,
  isTicTacToeStateValid,
  TICTACTOE_VARIANTS,
  type TicTacToeMark,
  type TicTacToeState,
  type TicTacToeVariant,
} from './engine';

interface TicTacToeGameProps {
  difficulty: Difficulty;
  mode: '1p' | '2p';
  onBack: () => void;
}

interface SessionScore {
  x: number;
  o: number;
  draws: number;
}

interface TicTacToeSavedSession {
  state: TicTacToeState;
  score: SessionScore;
}

const DEFAULT_SCORE: SessionScore = { x: 0, o: 0, draws: 0 };

export function TicTacToeGame({ difficulty, mode, onBack }: TicTacToeGameProps) {
  const { progress, completeLevel, recordDefeat, getGamePref, setGamePref } = useGameStore();
  const variant = getGamePref<TicTacToeVariant>('tictactoe' as never, 'variant', 'classic3');
  const progressMap = progress as unknown as Record<string, typeof progress.arrows | undefined>;
  const currentLevel = progressMap.tictactoe?.[difficulty]?.level ?? 1;

  const sessionKey = buildSessionKey(
    'tictactoe' as never,
    mode === '2p' ? `2p-${variant}` : `${difficulty}-${variant}`,
  );

  const loadForKey = useCallback(
    (key: string, v: TicTacToeVariant): TicTacToeSavedSession => {
      const saved = loadGameSession<TicTacToeSavedSession>(key);
      if (saved && isTicTacToeStateValid(saved.state) && saved.state.variant === v) {
        return {
          state: saved.state,
          score: saved.score ?? DEFAULT_SCORE,
        };
      }
      return {
        state: createInitialTicTacToeState(v, 'X'),
        score: DEFAULT_SCORE,
      };
    },
    [],
  );

  const [gameState, setGameState] = useState<TicTacToeState>(
    () => loadForKey(sessionKey, variant).state,
  );
  const [score, setScore] = useState<SessionScore>(() => loadForKey(sessionKey, variant).score);
  const [pauseOverlay, setPauseOverlay] = useState<PauseOverlayMode>('none');
  const [aiThinking, setAiThinking] = useState(false);
  const [result, setResult] = useState<{
    won: boolean;
    stars: number;
    title: string;
    subtitle: string;
  } | null>(null);

  const variantConfig = useMemo(() => getVariantConfig(variant), [variant]);
  const expiringIndex = useMemo(() => getExpiringIndex(gameState), [gameState]);
  const winningSet = useMemo(() => new Set(gameState.winningLine), [gameState.winningLine]);

  // Recarrega sessão limpa sempre que a variante for alterada no painel ou no cabeçalho
  useEffect(() => {
    const boot = loadForKey(sessionKey, variant);
    setGameState(boot.state);
    setScore(boot.score);
    setResult(null);
    setPauseOverlay('none');
    setAiThinking(false);
  }, [loadForKey, sessionKey, variant]);

  useEffect(() => {
    if (result || gameState.winner || gameState.isDraw) {
      clearGameSession(sessionKey);
    } else {
      saveGameSession<TicTacToeSavedSession>(sessionKey, { state: gameState, score });
    }
  }, [gameState, result, score, sessionKey]);

  // Resolve vitória, derrota ou empate
  useEffect(() => {
    if (result || (!gameState.winner && !gameState.isDraw)) return;

    if (gameState.isDraw) {
      setScore((prev) => ({ ...prev, draws: prev.draws + 1 }));
      audioEngine.playHint();
      setResult({
        won: true,
        stars: 1,
        title: 'Empate!',
        subtitle:
          variant === 'classic3'
            ? 'Equilíbrio total no 3×3. Que tal testar o modo Infinito sem empates?'
            : 'Tabuleiro completo sem vencedor desta vez.',
      });
      return;
    }

    const winner = gameState.winner as TicTacToeMark;
    setScore((prev) => ({
      ...prev,
      x: prev.x + (winner === 'X' ? 1 : 0),
      o: prev.o + (winner === 'O' ? 1 : 0),
    }));

    if (mode === '2p') {
      playFeel('victory');
      setResult({
        won: true,
        stars: 3,
        title: winner === 'X' ? 'Vitória do Jogador 1 (X)!' : 'Vitória do Jogador 2 (O)!',
        subtitle: `${variantConfig.label} concluído em ${gameState.movesCount} jogadas.`,
      });
      return;
    }

    if (winner === 'X') {
      const stars =
        difficulty === 'extraHard' ? 3 : difficulty === 'hard' ? 3 : gameState.movesCount <= 7 ? 3 : 2;
      completeLevel('tictactoe' as never, difficulty, stars, Math.max(100, 420 - gameState.movesCount * 15));
      playFeel('victory');
      setResult({
        won: true,
        stars,
        title: 'Vitória!',
        subtitle: `Você venceu a IA no ${variantConfig.label}!`,
      });
    } else {
      recordDefeat(1);
      audioEngine.playDefeat();
      setResult({
        won: false,
        stars: 0,
        title: 'Derrota!',
        subtitle: `A IA fechou a linha no ${variantConfig.label}. Tente novamente!`,
      });
    }
  }, [
    completeLevel,
    difficulty,
    gameState.isDraw,
    gameState.movesCount,
    gameState.winner,
    mode,
    recordDefeat,
    result,
    variant,
    variantConfig.label,
  ]);

  // Turno da IA em modo 1P
  useEffect(() => {
    if (
      mode !== '1p' ||
      gameState.turn !== 'O' ||
      gameState.winner ||
      gameState.isDraw ||
      pauseOverlay !== 'none' ||
      result
    ) {
      return;
    }
    setAiThinking(true);
    const timer = window.setTimeout(() => {
      const move = chooseTicTacToeAiMove(gameState, difficulty);
      setAiThinking(false);
      if (move === null) return;
      const next = applyTicTacToeMove(gameState, move);
      if (!next) return;
      if (next.removedIndex !== null) audioEngine.playCardFlip();
      else playFeel('drop');
      setGameState(next);
    }, 280);
    return () => window.clearTimeout(timer);
  }, [difficulty, gameState, mode, pauseOverlay, result]);

  const handleCellTap = (index: number) => {
    if (pauseOverlay !== 'none' || result || aiThinking) return;
    if (gameState.winner || gameState.isDraw) return;
    if (mode === '1p' && gameState.turn === 'O') return;
    if (gameState.board[index] !== null) return;

    const next = applyTicTacToeMove(gameState, index);
    if (!next) return;
    if (next.removedIndex !== null) {
      audioEngine.playCardFlip();
    } else {
      playFeel('tap');
    }
    setGameState(next);
  };

  const handleRestart = useCallback(() => {
    clearGameSession(sessionKey);
    setGameState(createInitialTicTacToeState(variant, 'X'));
    setPauseOverlay('none');
    setResult(null);
    setAiThinking(false);
  }, [sessionKey, variant]);

  const handleSwitchVariant = (nextVariant: TicTacToeVariant) => {
    if (nextVariant === variant) return;
    playFeel('select');
    setGamePref('tictactoe' as never, 'variant', nextVariant);
  };

  const gridColsClass =
    gameState.size === 3 ? 'grid-cols-3' : gameState.size === 4 ? 'grid-cols-4' : 'grid-cols-5';
  const cellGapClass =
    gameState.size === 3 ? 'gap-2.5 sm:gap-3' : gameState.size === 4 ? 'gap-2' : 'gap-1.5';
  const maxBoardClass =
    gameState.size === 3
      ? 'max-w-[340px] sm:max-w-[380px]'
      : gameState.size === 4
        ? 'max-w-[356px] sm:max-w-[404px]'
        : 'max-w-[366px] sm:max-w-[420px]';

  const levelLabel =
    mode === '2p'
      ? `2 Jogadores • ${variantConfig.label}`
      : `Nível ${currentLevel} • ${variantConfig.label}`;

  return (
    <GameBackdrop
      backgroundUrl="/backgrounds/sudoku-bg.webp"
      overlayClassName="bg-stone-100/80 dark:bg-slate-950/78"
    >
      <GameHud
        title="Jogo da Velha Turbo"
        levelLabel={levelLabel}
        difficulty={mode === '1p' ? difficulty : undefined}
        difficultyLabelOverride={getDifficultyLabelForGame('tictactoe' as never, difficulty)}
        paused={pauseOverlay === 'paused'}
        onBack={onBack}
        onPause={() => setPauseOverlay((p) => (p === 'paused' ? 'none' : 'paused'))}
        onSurrender={() => setPauseOverlay('confirm_surrender')}
        onRestart={handleRestart}
      />

      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center gap-3 overflow-x-hidden overflow-y-auto px-3 py-3 sm:gap-4 sm:py-4">
        {/* Seletor rápido de variante */}
        <div
          className="milkfed-card flex w-full max-w-md items-center gap-1 rounded-2xl border p-1 shadow-xs"
          role="tablist"
          aria-label="Variantes do Jogo da Velha"
        >
          {TICTACTOE_VARIANTS.map((item) => {
            const active = item.id === variant;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => handleSwitchVariant(item.id)}
                className={`flex min-h-[44px] min-w-0 flex-1 items-center justify-center gap-1 rounded-xl px-1.5 text-[13px] font-black transition-all active:scale-95 sm:text-sm ${
                  active
                    ? 'bg-orange-500 text-white shadow-sm'
                    : 'milkfed-text-secondary hover:bg-black/5 dark:hover:bg-white/5'
                }`}
              >
                {item.id === 'infinite3' ? (
                  <InfinityIcon className="h-3.5 w-3.5 shrink-0" />
                ) : (
                  <Grid3x3 className="h-3.5 w-3.5 shrink-0" />
                )}
                <span className="truncate">{item.shortLabel}</span>
              </button>
            );
          })}
        </div>

        {/* Placar e indicador de vez */}
        <div className="grid w-full max-w-md grid-cols-3 gap-2">
          <div
            className={`milkfed-card flex flex-col items-center rounded-2xl border px-2 py-2 transition-all ${
              !gameState.winner && !gameState.isDraw && gameState.turn === 'X'
                ? 'ring-2 ring-sky-500 shadow-sm'
                : 'opacity-85'
            }`}
          >
            <div className="flex items-center gap-1 text-[13px] font-extrabold text-sky-600 dark:text-sky-400">
              <X className="h-3.5 w-3.5 stroke-[3]" />
              <span>{mode === '1p' ? 'Você' : 'J1'}</span>
            </div>
            <span className="milkfed-text-primary font-mono text-xl font-black tabular-nums">{score.x}</span>
          </div>

          <div className="milkfed-card flex flex-col items-center justify-center rounded-2xl border px-2 py-2">
            <span className="milkfed-text-secondary text-[13px] font-bold">Empates</span>
            <span className="milkfed-text-primary font-mono text-xl font-black tabular-nums">{score.draws}</span>
          </div>

          <div
            className={`milkfed-card flex flex-col items-center rounded-2xl border px-2 py-2 transition-all ${
              !gameState.winner && !gameState.isDraw && gameState.turn === 'O'
                ? 'ring-2 ring-orange-500 shadow-sm'
                : 'opacity-85'
            }`}
          >
            <div className="flex items-center gap-1 text-[13px] font-extrabold text-orange-600 dark:text-orange-400">
              <Circle className="h-3.5 w-3.5 stroke-[3]" />
              <span>{mode === '1p' ? 'IA' : 'J2'}</span>
            </div>
            <span className="milkfed-text-primary font-mono text-xl font-black tabular-nums">{score.o}</span>
          </div>
        </div>

        {/* Faixa de status da partida */}
        <div
          className={`milkfed-elevated flex min-h-[42px] w-full max-w-md items-center justify-center gap-2 rounded-2xl border px-3.5 py-2 text-center shadow-xs ${
            !gameState.winner && !gameState.isDraw
              ? gameState.turn === 'X'
                ? 'border-sky-400/70'
                : 'border-orange-400/70'
              : ''
          }`}
        >
          {variant === 'infinite3' && expiringIndex !== null ? (
            <InfinityIcon className="h-4 w-4 shrink-0 text-amber-500" />
          ) : (
            <Sparkles className="h-4 w-4 shrink-0 text-orange-500" />
          )}
          <span
            className={`text-sm font-black sm:text-[15px] ${
              !gameState.winner && !gameState.isDraw && !aiThinking
                ? gameState.turn === 'X'
                  ? 'text-sky-700 dark:text-sky-300'
                  : 'text-orange-700 dark:text-orange-300'
                : 'milkfed-text-primary'
            }`}
          >
            {aiThinking
              ? 'IA analisando o tabuleiro...'
              : gameState.winner
                ? `Vencedor: ${gameState.winner}`
                : gameState.isDraw
                  ? 'Empate!'
                  : expiringIndex !== null
                    ? `Vez de ${gameState.turn} — a peça pulsando vai sumir!`
                    : `Vez de ${gameState.turn === 'X' ? (mode === '1p' ? 'Você (X)' : 'Jogador 1 (X)') : mode === '1p' ? 'IA (O)' : 'Jogador 2 (O)'} • ${variantConfig.winLength} em linha`}
          </span>
        </div>

        {/* Tabuleiro */}
        <div
          className={`milkfed-card aspect-square w-full ${maxBoardClass} rounded-3xl border p-3 shadow-xl sm:p-4`}
        >
          <div className={`grid h-full w-full ${gridColsClass} ${cellGapClass}`}>
            {gameState.board.map((cell, idx) => {
              const isWinning = winningSet.has(idx);
              const isExpiring = idx === expiringIndex;
              const isLast = idx === gameState.lastMove && !isWinning;

              return (
                <button
                  key={idx}
                  type="button"
                  aria-label={`Casa ${idx + 1}${cell ? ` ocupada por ${cell}` : ' vazia'}`}
                  onClick={() => handleCellTap(idx)}
                  disabled={cell !== null || aiThinking || Boolean(gameState.winner) || gameState.isDraw}
                  className={`relative flex min-h-[44px] min-w-[44px] items-center justify-center rounded-2xl border border-b-4 transition-all active:translate-y-0.5 active:scale-[0.97] ${
                    isWinning
                      ? 'border-emerald-500 border-b-emerald-700 bg-emerald-100 dark:bg-emerald-950/80'
                      : isLast
                        ? 'milkfed-elevated border-amber-400 border-b-amber-600'
                        : 'milkfed-elevated hover:border-orange-400/70'
                  } ${isExpiring ? 'ring-2 ring-amber-400 ring-offset-1 dark:ring-offset-slate-900' : ''}`}
                >
                  {cell === 'X' && (
                    <motion.div
                      key={`x-${idx}-${gameState.movesCount}`}
                      initial={{ scale: 0.45, opacity: 0, rotate: -15 }}
                      animate={
                        isExpiring
                          ? { scale: [0.92, 0.8, 0.92], opacity: [0.5, 0.25, 0.5], rotate: 0 }
                          : { scale: 1, opacity: 1, rotate: 0 }
                      }
                      transition={
                        isExpiring
                          ? { duration: 1.15, repeat: Infinity, ease: 'easeInOut' }
                          : { type: 'spring', stiffness: 420, damping: 24 }
                      }
                      className="flex h-full w-full items-center justify-center p-2"
                    >
                      <svg viewBox="0 0 64 64" className="h-full w-full max-h-14 max-w-14" aria-hidden="true">
                        <path
                          d="M16 16 L48 48 M48 16 L16 48"
                          stroke={isWinning ? '#059669' : '#0284C7'}
                          strokeWidth="10"
                          strokeLinecap="round"
                        />
                      </svg>
                    </motion.div>
                  )}

                  {cell === 'O' && (
                    <motion.div
                      key={`o-${idx}-${gameState.movesCount}`}
                      initial={{ scale: 0.45, opacity: 0 }}
                      animate={
                        isExpiring
                          ? { scale: [0.92, 0.8, 0.92], opacity: [0.5, 0.25, 0.5] }
                          : { scale: 1, opacity: 1 }
                      }
                      transition={
                        isExpiring
                          ? { duration: 1.15, repeat: Infinity, ease: 'easeInOut' }
                          : { type: 'spring', stiffness: 420, damping: 24 }
                      }
                      className="flex h-full w-full items-center justify-center p-2"
                    >
                      <svg viewBox="0 0 64 64" className="h-full w-full max-h-14 max-w-14" aria-hidden="true">
                        <circle
                          cx="32"
                          cy="32"
                          r="19"
                          fill="none"
                          stroke={isWinning ? '#059669' : '#EA580C'}
                          strokeWidth="9.5"
                        />
                      </svg>
                    </motion.div>
                  )}

                  {isExpiring && (
                    <span className="absolute right-1 bottom-1 rounded bg-amber-500 px-1.5 py-0.5 text-xs font-black leading-none text-white shadow-xs">
                      SAI
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Rodapé compacto de controle */}
        <div className="flex w-full max-w-md items-center justify-between gap-2 px-1">
          <p className="milkfed-text-secondary text-[13px] font-semibold">{variantConfig.description}</p>
          <button
            type="button"
            onClick={handleRestart}
            className="milkfed-elevated milkfed-text-primary flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-2xl border border-b-2 px-3.5 text-sm font-black shadow-xs transition-transform active:translate-y-0.5 active:scale-95"
          >
            <RotateCcw className="h-4 w-4" />
            <span>Limpar</span>
          </button>
        </div>
      </main>

      <GamePauseModal
        mode={pauseOverlay}
        gameTitle="Jogo da Velha Turbo"
        onResume={() => setPauseOverlay('none')}
        onRestart={handleRestart}
        onRequestSurrender={() => setPauseOverlay('confirm_surrender')}
        onConfirmSurrender={() => {
          recordDefeat(0);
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
        stats={[
          { label: 'Variante', value: variantConfig.shortLabel },
          { label: 'Jogadas', value: gameState.movesCount },
          { label: 'Vitórias X', value: score.x },
          { label: 'Vitórias O', value: score.o },
        ]}
        onNextLevel={mode === '1p' && result?.won ? handleRestart : undefined}
        onRetry={handleRestart}
        onBackToMenu={onBack}
      />
    </GameBackdrop>
  );
}
