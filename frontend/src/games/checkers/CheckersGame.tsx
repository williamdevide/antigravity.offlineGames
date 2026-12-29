import { useCallback, useEffect, useMemo, useState } from 'react';
import { Crown, RotateCcw } from 'lucide-react';
import {
  getDifficultyLabelForGame,
  type CheckersVariant,
  type Difficulty,
} from '../../types/game';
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
  applyCheckersMove,
  countCheckersPieces,
  createInitialCheckersState,
  getCheckersStatus,
  getLegalCheckersMoves,
  isPlayableDarkSquare,
  type CheckersMove,
  type CheckersState,
} from './engine';
import { chooseCheckersAiMove } from './ai';

interface CheckersGameProps {
  difficulty: Difficulty;
  mode: '1p' | '2p';
  onBack: () => void;
}

interface CheckersSavedSession {
  state: CheckersState;
  history: CheckersState[];
}

function VariantFlag({ variant }: { variant: CheckersVariant }) {
  if (variant === 'br') {
    return (
      <svg viewBox="0 0 24 16" className="h-4 w-6 rounded-xs shadow-2xs" aria-hidden="true">
        <rect width="24" height="16" rx="2" fill="#009C3B" />
        <polygon points="12,1.5 21.5,8 12,14.5 2.5,8" fill="#FFDF00" />
        <circle cx="12" cy="8" r="3.2" fill="#002776" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 16" className="h-4 w-6 rounded-xs shadow-2xs" aria-hidden="true">
      <rect width="24" height="16" rx="2" fill="#FFFFFF" />
      <rect y="0" width="24" height="2.4" fill="#B22234" />
      <rect y="4.8" width="24" height="2.4" fill="#B22234" />
      <rect y="9.6" width="24" height="2.4" fill="#B22234" />
      <rect y="13.6" width="24" height="2.4" fill="#B22234" />
      <rect width="10" height="9" rx="1" fill="#3C3B6E" />
    </svg>
  );
}

export function CheckersGame({ difficulty, mode, onBack }: CheckersGameProps) {
  const { progress, completeLevel, recordDefeat, checkersVariant, setCheckersVariant } =
    useGameStore();
  const initialLevel = progress.checkers[difficulty].level;
  const sessionKey = buildSessionKey('checkers', mode === '2p' ? '2p' : difficulty);

  const [initialBoot] = useState<CheckersSavedSession>(() => {
    const saved = loadGameSession<CheckersSavedSession>(sessionKey);
    if (
      saved &&
      saved.state &&
      Array.isArray(saved.state.board) &&
      saved.state.board.length === 64 &&
      saved.state.variant === checkersVariant &&
      getCheckersStatus(saved.state).state === 'playing'
    ) {
      return saved;
    }
    return { state: createInitialCheckersState(checkersVariant), history: [] };
  });

  const [gameState, setGameState] = useState<CheckersState>(initialBoot.state);
  const [history, setHistory] = useState<CheckersState[]>(initialBoot.history);
  const [selectedSq, setSelectedSq] = useState<number | null>(initialBoot.state.chainSquare);
  const [pauseOverlay, setPauseOverlay] = useState<PauseOverlayMode>('none');
  const [aiThinking, setAiThinking] = useState(false);
  const [result, setResult] = useState<{
    won: boolean;
    stars: number;
    lostStars?: number;
    title: string;
    subtitle: string;
  } | null>(null);

  const status = useMemo(() => getCheckersStatus(gameState), [gameState]);
  const legalMoves = useMemo(() => getLegalCheckersMoves(gameState), [gameState]);
  const counts = useMemo(() => countCheckersPieces(gameState.board), [gameState.board]);

  const legalFromSelected = useMemo(
    () => (selectedSq !== null ? legalMoves.filter((m) => m.from === selectedSq) : []),
    [legalMoves, selectedSq],
  );
  const movableSources = useMemo(
    () => new Set(legalMoves.map((m) => m.from)),
    [legalMoves],
  );

  useEffect(() => {
    if (result || status.state !== 'playing') {
      clearGameSession(sessionKey);
    } else {
      saveGameSession<CheckersSavedSession>(sessionKey, {
        state: gameState,
        history: history.slice(-30),
      });
    }
  }, [gameState, history, result, sessionKey, status.state]);

  useEffect(() => {
    if (result || status.state === 'playing') return;
    if (status.state === 'won') {
      if (mode === '1p') {
        if (status.winner === 'r') {
          const stars = counts.r >= 5 ? 3 : 2;
          completeLevel('checkers', difficulty, stars, counts.r * 120);
          audioEngine.playVictory();
          triggerHaptic([20, 40, 25]);
          setResult({
            won: true,
            stars,
            title: 'Vitória nas Damas!',
            subtitle: `Você dominou o tabuleiro (${gameState.variant === 'br' ? 'Regras BR' : 'Regras US'})!`,
          });
        } else {
          const lost = recordDefeat(1);
          audioEngine.playDefeat();
          setResult({
            won: false,
            stars: 0,
            lostStars: lost,
            title: 'Derrota!',
            subtitle: 'A IA eliminou ou bloqueou suas peças.',
          });
        }
      } else {
        audioEngine.playVictory();
        setResult({
          won: true,
          stars: 3,
          title: 'Fim de Jogo!',
          subtitle: status.winner === 'r' ? 'Vermelhas (J1) venceram!' : 'Pretas (J2) venceram!',
        });
      }
    } else {
      audioEngine.playHint();
      setResult({
        won: true,
        stars: 1,
        title: 'Empate!',
        subtitle: 'Partida empatada por limite de lances sem captura.',
      });
    }
  }, [completeLevel, counts.r, difficulty, gameState.variant, mode, recordDefeat, result, status]);

  useEffect(() => {
    if (mode !== '1p' || gameState.turn !== 'b' || status.state !== 'playing' || pauseOverlay !== 'none' || result) {
      return;
    }
    setAiThinking(true);
    const timer = window.setTimeout(() => {
      const move = chooseCheckersAiMove(gameState, difficulty);
      setAiThinking(false);
      if (!move) return;
      if (move.captures.length > 0) audioEngine.playCapture();
      else audioEngine.playCardPlace();
      triggerHaptic(12);
      const next = applyCheckersMove(gameState, move);
      setHistory((prev) => [...prev, gameState]);
      setGameState(next);
      setSelectedSq(next.chainSquare);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [difficulty, gameState, mode, pauseOverlay, result, status.state]);

  const executeMove = useCallback(
    (move: CheckersMove) => {
      if (move.captures.length > 0) audioEngine.playCapture();
      else audioEngine.playCardPlace();
      triggerHaptic(14);
      const next = applyCheckersMove(gameState, move);
      setHistory((prev) => [...prev, gameState]);
      setGameState(next);
      setSelectedSq(next.chainSquare);
    },
    [gameState],
  );

  const handleSquareTap = (sq: number) => {
    if (result || pauseOverlay !== 'none' || aiThinking) return;
    if (mode === '1p' && gameState.turn === 'b') return;

    const targetMove = legalFromSelected.find((m) => m.to === sq);
    if (targetMove) {
      executeMove(targetMove);
      return;
    }

    if (gameState.chainSquare !== null) {
      setSelectedSq(gameState.chainSquare);
      return;
    }

    if (movableSources.has(sq)) {
      audioEngine.playTap();
      setSelectedSq(sq === selectedSq ? null : sq);
      return;
    }
    setSelectedSq(null);
  };

  const restartWithVariant = useCallback(
    (variant: CheckersVariant) => {
      clearGameSession(sessionKey);
      setGameState(createInitialCheckersState(variant));
      setHistory([]);
      setSelectedSq(null);
      setPauseOverlay('none');
      setResult(null);
    },
    [sessionKey],
  );

  const handleToggleVariant = (variant: CheckersVariant) => {
    if (variant === gameState.variant) return;
    audioEngine.playTap();
    setCheckersVariant(variant);
    restartWithVariant(variant);
  };

  const handleUndo = () => {
    if (history.length === 0 || aiThinking || result) return;
    audioEngine.playTap();
    let idx = history.length - 1;
    if (mode === '1p') {
      while (idx > 0 && history[idx].turn !== 'r') idx -= 1;
    }
    setGameState(history[idx]);
    setHistory(history.slice(0, idx));
    setSelectedSq(history[idx].chainSquare);
  };

  const handleConfirmSurrender = () => {
    setPauseOverlay('none');
    clearGameSession(sessionKey);
    const lost = mode === '1p' ? recordDefeat(1) : 0;
    audioEngine.playDefeat();
    setResult({
      won: false,
      stars: 0,
      lostStars: lost,
      title: 'Partida Encerrada',
      subtitle: 'Você abandonou o jogo.',
    });
  };

  const captureMandatory = legalMoves.some((m) => m.captures.length > 0);

  return (
    <GameBackdrop
      backgroundUrl="/backgrounds/checkers-bg.webp"
      overlayClassName="bg-[#F5EFEB]/45 dark:bg-slate-950/65"
    >
      <GameHud
        title="Damas"
        levelLabel={
          mode === '2p'
            ? `2P Local • ${gameState.variant === 'br' ? 'Brasileiras' : 'Americanas'}`
            : `Nível ${initialLevel} • ${gameState.variant === 'br' ? 'Brasileiras' : 'Americanas'}`
        }
        difficulty={mode === '2p' ? undefined : difficulty}
        difficultyLabelOverride={mode === '2p' ? undefined : getDifficultyLabelForGame('checkers', difficulty)}
        paused={pauseOverlay !== 'none'}
        onBack={onBack}
        onPause={!result ? () => setPauseOverlay((m) => (m === 'paused' ? 'none' : 'paused')) : undefined}
        onSurrender={!result ? () => setPauseOverlay('confirm_surrender') : undefined}
        onRestart={() => restartWithVariant(gameState.variant)}
      />

      {/* Seletor rápido de Variante BR/US com bandeira + Placar */}
      <div className="mx-auto flex w-full max-w-md shrink-0 items-center justify-between gap-2 px-3 pt-2">
        <div className="milkfed-card flex items-center gap-1 rounded-2xl border p-1 shadow-xs">
          <button
            type="button"
            data-checkers-ingame-variant="br"
            onClick={() => handleToggleVariant('br')}
            className={`flex min-h-[38px] items-center gap-1.5 rounded-xl px-2.5 py-1 text-[13px] font-black transition-all ${
              gameState.variant === 'br'
                ? 'bg-emerald-600 text-white'
                : 'text-[#5F524C] dark:text-slate-300'
            }`}
          >
            <VariantFlag variant="br" />
            <span>BR</span>
          </button>
          <button
            type="button"
            data-checkers-ingame-variant="us"
            onClick={() => handleToggleVariant('us')}
            className={`flex min-h-[38px] items-center gap-1.5 rounded-xl px-2.5 py-1 text-[13px] font-black transition-all ${
              gameState.variant === 'us'
                ? 'bg-sky-600 text-white'
                : 'text-[#5F524C] dark:text-slate-300'
            }`}
          >
            <VariantFlag variant="us" />
            <span>US</span>
          </button>
        </div>

        <div className="milkfed-card flex items-center gap-2.5 rounded-2xl border px-3 py-1.5 font-mono text-base font-black tabular-nums shadow-xs">
          <span className={gameState.turn === 'r' ? 'text-rose-600 dark:text-rose-400' : 'opacity-65'}>
            ● {counts.r}
          </span>
          <span className="font-sans text-sm text-[#5F524C] dark:text-slate-400">×</span>
          <span className={gameState.turn === 'b' ? 'text-slate-900 dark:text-white' : 'opacity-65'}>
            ● {counts.b}
          </span>
        </div>
      </div>

      {captureMandatory && (
        <div className="mx-auto mt-1 shrink-0 px-3">
          <span className="rounded-full bg-amber-500 px-3 py-1 text-[13px] font-black text-slate-950 shadow-xs">
            Captura obrigatória disponível!
          </span>
        </div>
      )}

      {/* Tabuleiro 8×8 */}
      <main className="mx-auto flex min-h-0 w-full max-w-md flex-1 items-center justify-center px-3 py-2">
        <div
          data-checkers-board="true"
          className="arcade-card-shadow grid aspect-square w-full max-w-[390px] grid-cols-8 grid-rows-8 overflow-hidden rounded-2xl border-4 border-[#5C3A21] bg-[#5C3A21]"
        >
          {gameState.board.map((piece, sq) => {
            const row = Math.floor(sq / 8);
            const col = sq % 8;
            const dark = isPlayableDarkSquare(row, col);
            const isSelected = selectedSq === sq;
            const isTarget = legalFromSelected.some((m) => m.to === sq);
            const canMove = movableSources.has(sq);

            let bg = dark ? 'bg-[#784B2A]' : 'bg-[#F5E6D3]';
            if (isSelected) bg = 'bg-sky-500';
            else if (isTarget) bg = 'bg-emerald-500/80';

            return (
              <button
                key={sq}
                type="button"
                data-checkers-sq={sq}
                onClick={() => handleSquareTap(sq)}
                className={`relative flex items-center justify-center ${bg} transition-colors`}
              >
                {piece && (
                  <div
                    className={`flex h-[78%] w-[78%] items-center justify-center rounded-full border-2 shadow-md transition-transform ${
                      piece.color === 'r'
                        ? 'border-rose-900 bg-gradient-to-b from-rose-500 to-rose-700 text-amber-200'
                        : 'border-slate-950 bg-gradient-to-b from-slate-700 to-slate-950 text-amber-300'
                    } ${canMove && gameState.turn === piece.color ? 'ring-2 ring-amber-300/85' : ''}`}
                  >
                    {piece.king && <Crown className="h-4.5 w-4.5 fill-current" />}
                  </div>
                )}
                {isTarget && !piece && (
                  <span className="h-4 w-4 rounded-full bg-white/85 shadow-sm" />
                )}
              </button>
            );
          })}
        </div>
      </main>

      <footer className="pb-safe mx-auto flex w-full max-w-md shrink-0 items-center justify-between gap-2.5 px-3">
        <button
          type="button"
          onClick={handleUndo}
          disabled={history.length === 0 || aiThinking}
          className="milkfed-elevated flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-2xl border px-4 py-2 text-sm font-extrabold shadow-xs active:scale-95 disabled:opacity-40"
        >
          <RotateCcw className="h-4.5 w-4.5" />
          <span>Desfazer</span>
        </button>

        <div
          className={`milkfed-card flex min-h-[46px] flex-1 items-center justify-center rounded-2xl border px-3 text-sm font-black sm:text-[15px] ${
            !aiThinking && gameState.turn === 'r'
              ? 'border-rose-400/70 text-rose-700 dark:text-rose-300'
              : 'milkfed-text-primary'
          }`}
        >
          {aiThinking
            ? 'IA pensando…'
            : gameState.turn === 'r'
              ? 'Vez: Vermelhas'
              : mode === '2p'
                ? 'Vez: Pretas'
                : 'Vez: IA'}
        </div>
      </footer>

      <GamePauseModal
        mode={pauseOverlay}
        gameTitle="Damas"
        onResume={() => setPauseOverlay('none')}
        onRestart={() => restartWithVariant(gameState.variant)}
        onRequestSurrender={() => setPauseOverlay('confirm_surrender')}
        onConfirmSurrender={handleConfirmSurrender}
      />

      <GameResultModal
        open={Boolean(result)}
        won={Boolean(result?.won)}
        title={result?.title ?? ''}
        subtitle={result?.subtitle ?? ''}
        stars={result?.stars ?? 0}
        lostStars={result?.lostStars ?? 0}
        stats={[
          { label: 'Variante', value: gameState.variant === 'br' ? 'Brasileiras' : 'Americanas' },
          { label: 'Peças Restantes', value: `${counts.r} × ${counts.b}` },
        ]}
        onNextLevel={mode === '1p' && result?.won ? () => restartWithVariant(gameState.variant) : undefined}
        onRetry={() => restartWithVariant(gameState.variant)}
        onBackToMenu={onBack}
      />
    </GameBackdrop>
  );
}
