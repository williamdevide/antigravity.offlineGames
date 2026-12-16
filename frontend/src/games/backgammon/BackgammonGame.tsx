import { useCallback, useEffect, useMemo, useState } from 'react';
import { Dices, RotateCcw } from 'lucide-react';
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
  applyBackgammonMove,
  createInitialBackgammonState,
  getAllLegalBackgammonMoves,
  getPipCount,
  rollBackgammonDice,
  type BackgammonMove,
  type BackgammonState,
} from './engine';
import { chooseBackgammonAiMove } from './ai';

interface BackgammonGameProps {
  difficulty: Difficulty;
  mode: '1p' | '2p';
  onBack: () => void;
}

// Ordem visual clássica: linha superior 12..23 (esquerda p/ direita), linha inferior 11..0 (esquerda p/ direita)
const TOP_POINTS = [12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23];
const BOTTOM_POINTS = [11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0];

export function BackgammonGame({ difficulty, mode, onBack }: BackgammonGameProps) {
  const { progress, completeLevel, recordDefeat } = useGameStore();
  const initialLevel = progress.backgammon[difficulty].level;
  const sessionKey = buildSessionKey('backgammon', mode === '2p' ? '2p' : difficulty);

  const [initialBoot] = useState<BackgammonState>(() => {
    const saved = loadGameSession<BackgammonState>(sessionKey);
    if (saved && Array.isArray(saved.points) && saved.points.length === 24 && saved.phase !== 'finished') {
      return saved;
    }
    return createInitialBackgammonState();
  });

  const [gameState, setGameState] = useState<BackgammonState>(initialBoot);
  const [turnHistory, setTurnHistory] = useState<BackgammonState[]>([]);
  const [selectedSource, setSelectedSource] = useState<number | 'bar' | null>(null);
  const [rollingAnim, setRollingAnim] = useState(false);
  const [pauseOverlay, setPauseOverlay] = useState<PauseOverlayMode>('none');
  const [result, setResult] = useState<{
    won: boolean;
    stars: number;
    lostStars?: number;
    subtitle: string;
  } | null>(null);

  const legalMoves = useMemo(() => getAllLegalBackgammonMoves(gameState), [gameState]);
  const movesFromSelected = useMemo(
    () => (selectedSource !== null ? legalMoves.filter((m) => m.from === selectedSource) : []),
    [legalMoves, selectedSource],
  );
  const movableSources = useMemo(
    () => new Set(legalMoves.map((m) => m.from)),
    [legalMoves],
  );

  useEffect(() => {
    if (result || gameState.phase === 'finished') {
      clearGameSession(sessionKey);
    } else {
      saveGameSession<BackgammonState>(sessionKey, gameState);
    }
  }, [gameState, result, sessionKey]);

  useEffect(() => {
    if (result || gameState.phase !== 'finished' || !gameState.winner) return;
    if (mode === '1p') {
      if (gameState.winner === 'w') {
        const isGammon = gameState.off.b === 0;
        const stars = isGammon || difficulty === 'hard' || difficulty === 'extraHard' ? 3 : 2;
        completeLevel('backgammon', difficulty, stars, 600);
        audioEngine.playVictory();
        triggerHaptic([20, 40, 25]);
        setResult({
          won: true,
          stars,
          subtitle: isGammon
            ? 'Gamão perfeito! Você retirou todas as 15 pedras antes da IA!'
            : 'Todas as suas 15 pedras saíram do tabuleiro primeiro!',
        });
      } else {
        const lost = recordDefeat(1);
        audioEngine.playDefeat();
        setResult({
          won: false,
          stars: 0,
          lostStars: lost,
          subtitle: 'A IA retirou todas as pedras antes.',
        });
      }
    } else {
      audioEngine.playVictory();
      setResult({
        won: true,
        stars: 3,
        subtitle: gameState.winner === 'w' ? 'Pedras Claras (J1) venceram!' : 'Pedras Escuras (J2) venceram!',
      });
    }
  }, [completeLevel, difficulty, gameState.off.b, gameState.phase, gameState.winner, mode, recordDefeat, result]);

  const handleRollDice = useCallback(() => {
    if (gameState.phase !== 'roll' || rollingAnim || pauseOverlay !== 'none' || result) return;
    audioEngine.playDice();
    triggerHaptic(15);
    setRollingAnim(true);
    window.setTimeout(() => {
      const d1 = Math.floor(Math.random() * 6) + 1;
      const d2 = Math.floor(Math.random() * 6) + 1;
      setRollingAnim(false);
      setTurnHistory([]);
      setSelectedSource(null);
      setGameState((prev) => rollBackgammonDice(prev, d1, d2));
    }, 220);
  }, [gameState.phase, pauseOverlay, result, rollingAnim]);

  const executeMove = useCallback(
    (move: BackgammonMove) => {
      const { state: next, hitOpponent } = applyBackgammonMove(gameState, move);
      if (hitOpponent) audioEngine.playCapture();
      else audioEngine.playCardPlace();
      triggerHaptic(hitOpponent ? 24 : 12);
      setTurnHistory((prev) => (next.turn === gameState.turn ? [...prev, gameState] : []));
      setGameState(next);
      setSelectedSource(null);
    },
    [gameState],
  );

  // IA automática para Pretas no 1P
  const isAiTurn = mode === '1p' && gameState.turn === 'b';
  useEffect(() => {
    if (!isAiTurn || gameState.phase === 'finished' || pauseOverlay !== 'none' || result) return;
    if (gameState.phase === 'roll' && !rollingAnim) {
      const t = window.setTimeout(() => handleRollDice(), 360);
      return () => window.clearTimeout(t);
    }
    if (gameState.phase === 'move') {
      const t = window.setTimeout(() => {
        const move = chooseBackgammonAiMove(gameState, difficulty);
        if (move) executeMove(move);
      }, 420);
      return () => window.clearTimeout(t);
    }
  }, [difficulty, executeMove, gameState, handleRollDice, isAiTurn, pauseOverlay, result, rollingAnim]);

  const handlePointTap = (pointIdx: number) => {
    if (isAiTurn || gameState.phase !== 'move' || pauseOverlay !== 'none' || result) return;

    const matchingMove = movesFromSelected.find((m) => m.to === pointIdx);
    if (matchingMove) {
      executeMove(matchingMove);
      return;
    }

    if (movableSources.has(pointIdx)) {
      audioEngine.playTap();
      setSelectedSource(selectedSource === pointIdx ? null : pointIdx);
      return;
    }
    setSelectedSource(null);
  };

  const handleBarTap = () => {
    if (isAiTurn || gameState.phase !== 'move' || !movableSources.has('bar')) return;
    audioEngine.playTap();
    setSelectedSource(selectedSource === 'bar' ? null : 'bar');
  };

  const handleBearOffTap = () => {
    if (isAiTurn || gameState.phase !== 'move') return;
    const offMove = movesFromSelected.find((m) => m.to === 'off');
    if (offMove) executeMove(offMove);
  };

  const handleUndo = () => {
    if (turnHistory.length === 0 || isAiTurn || result) return;
    audioEngine.playTap();
    setGameState(turnHistory[turnHistory.length - 1]);
    setTurnHistory((prev) => prev.slice(0, -1));
    setSelectedSource(null);
  };

  const restartMatch = useCallback(() => {
    clearGameSession(sessionKey);
    setGameState(createInitialBackgammonState());
    setTurnHistory([]);
    setSelectedSource(null);
    setPauseOverlay('none');
    setResult(null);
  }, [sessionKey]);

  const handleConfirmSurrender = () => {
    setPauseOverlay('none');
    clearGameSession(sessionKey);
    const lost = mode === '1p' ? recordDefeat(1) : 0;
    audioEngine.playDefeat();
    setResult({
      won: false,
      stars: 0,
      lostStars: lost,
      subtitle: 'Você abandonou o Gamão — contou como derrota.',
    });
  };

  const renderPoint = (idx: number, isTop: boolean) => {
    const val = gameState.points[idx];
    const owner = val > 0 ? 'w' : val < 0 ? 'b' : null;
    const count = Math.abs(val);
    const isSelected = selectedSource === idx;
    const isTarget = movesFromSelected.some((m) => m.to === idx);
    const canPick = !isAiTurn && movableSources.has(idx);
    const isDarkTri = idx % 2 === 0;

    return (
      <button
        key={idx}
        type="button"
        data-backgammon-point={idx}
        onClick={() => handlePointTap(idx)}
        className={`relative flex h-full flex-1 flex-col items-center ${
          isTop ? 'justify-start pt-1' : 'justify-end pb-1'
        } ${isSelected ? 'bg-sky-500/25' : isTarget ? 'bg-emerald-500/25' : ''}`}
      >
        {/* Triângulo de fundo */}
        <svg
          viewBox="0 0 20 80"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 h-full w-full"
        >
          <polygon
            points={isTop ? '0,0 20,0 10,74' : '0,80 20,80 10,6'}
            fill={isDarkTri ? '#9A3412' : '#E7D8C9'}
            opacity={0.92}
          />
        </svg>

        {/* Pedras empilhadas (até 5 visíveis + contador) */}
        <div
          className={`relative z-10 flex flex-col items-center gap-0.5 ${
            isTop ? '' : 'flex-col-reverse'
          }`}
        >
          {Array.from({ length: Math.min(5, count) }).map((_, k) => (
            <span
              key={k}
              className={`flex h-5 w-5 items-center justify-center rounded-full border-2 text-[9px] font-black shadow-sm sm:h-6 sm:w-6 ${
                owner === 'w'
                  ? 'border-amber-700 bg-[#FFFDF8] text-[#2C2420]'
                  : 'border-slate-950 bg-[#1E293B] text-white'
              } ${canPick && k === Math.min(5, count) - 1 ? 'ring-2 ring-[#FFE600]' : ''}`}
            >
              {count > 5 && k === 4 ? count : ''}
            </span>
          ))}
        </div>

        {isTarget && (
          <span
            className={`relative z-20 h-3 w-3 rounded-full bg-emerald-400 ring-2 ring-white ${
              isTop ? 'mt-1' : 'mb-1'
            }`}
          />
        )}
      </button>
    );
  };

  const wPips = getPipCount(gameState, 'w');
  const bPips = getPipCount(gameState, 'b');
  const canBearOffNow = movesFromSelected.some((m) => m.to === 'off');

  return (
    <GameBackdrop
      backgroundUrl="/backgrounds/backgammon-bg.webp"
      overlayClassName="bg-slate-950/35 dark:bg-slate-950/65"
    >
      <GameHud
        title="Gamão"
        levelLabel={mode === '2p' ? '2P Local' : `Nível ${initialLevel} • Clássico`}
        difficulty={mode === '2p' ? undefined : difficulty}
        difficultyLabelOverride={mode === '2p' ? undefined : getDifficultyLabelForGame('backgammon', difficulty)}
        paused={pauseOverlay !== 'none'}
        onBack={onBack}
        onPause={!result ? () => setPauseOverlay((m) => (m === 'paused' ? 'none' : 'paused')) : undefined}
        onSurrender={!result ? () => setPauseOverlay('confirm_surrender') : undefined}
        onRestart={restartMatch}
      />

      {/* Placar Pip-count e Saídas */}
      <div className="mx-auto flex w-full max-w-md shrink-0 items-center justify-between gap-2 px-3 pt-1.5">
        <div
          className={`flex items-center gap-2 rounded-2xl border px-3 py-1.5 text-xs font-black ${
            gameState.turn === 'w'
              ? 'border-[#FF6B00] bg-white text-[#2C2420]'
              : 'border-slate-300 bg-white/80 text-slate-600'
          }`}
        >
          <span className="h-3 w-3 rounded-full border border-amber-700 bg-[#FFFDF8]" />
          <span>Claras: {gameState.off.w}/15</span>
          <span className="opacity-70">({wPips}p)</span>
        </div>

        <div
          className={`flex items-center gap-2 rounded-2xl border px-3 py-1.5 text-xs font-black ${
            gameState.turn === 'b'
              ? 'border-[#FF6B00] bg-slate-900 text-white'
              : 'border-slate-700 bg-slate-900/75 text-slate-300'
          }`}
        >
          <span className="h-3 w-3 rounded-full border border-slate-500 bg-[#1E293B]" />
          <span>Escuras: {gameState.off.b}/15</span>
          <span className="opacity-70">({bPips}p)</span>
        </div>
      </div>

      {/* Tabuleiro de Gamão */}
      <main className="mx-auto flex min-h-0 w-full max-w-md flex-1 flex-col justify-center gap-2 px-2.5 py-1.5">
        <div
          data-backgammon-board="true"
          className="arcade-card-shadow flex h-[360px] w-full flex-col overflow-hidden rounded-3xl border-4 border-[#451A03] bg-[#5C2D12] p-1.5 sm:h-[400px]"
        >
          {/* Metade superior (12..17 | Barra | 18..23) */}
          <div className="flex min-h-0 flex-1 overflow-hidden rounded-t-2xl bg-[#F5EBE0]">
            <div className="flex flex-1">{TOP_POINTS.slice(0, 6).map((idx) => renderPoint(idx, true))}</div>
            <button
              type="button"
              onClick={handleBarTap}
              aria-label="Barra central"
              className="flex w-7 shrink-0 flex-col items-center justify-center gap-1 border-x-2 border-[#451A03] bg-[#78350F] text-[10px] font-black text-amber-200"
            >
              {gameState.bar.w > 0 && (
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white text-[#2C2420] ring-2 ring-[#FFE600]">
                  {gameState.bar.w}
                </span>
              )}
              {gameState.bar.b > 0 && (
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-slate-900 text-white ring-1 ring-slate-400">
                  {gameState.bar.b}
                </span>
              )}
            </button>
            <div className="flex flex-1">{TOP_POINTS.slice(6).map((idx) => renderPoint(idx, true))}</div>
          </div>

          {/* Faixa central com dados ativos + Bear-off */}
          <div className="flex h-10 shrink-0 items-center justify-between bg-[#451A03] px-3 text-xs font-black text-amber-100">
            <span className="truncate">{gameState.statusText}</span>
            <div className="flex items-center gap-1.5">
              {gameState.dice.map((d, i) => (
                <span
                  key={i}
                  className="flex h-6 w-6 items-center justify-center rounded-md bg-white text-xs font-black text-slate-900 shadow-xs"
                >
                  {d}
                </span>
              ))}
              {canBearOffNow && (
                <button
                  type="button"
                  data-backgammon-bearoff-btn="true"
                  onClick={handleBearOffTap}
                  className="rounded-lg bg-emerald-500 px-2.5 py-1 text-xs font-black text-slate-950 shadow-sm active:scale-95"
                >
                  Retirar
                </button>
              )}
            </div>
          </div>

          {/* Metade inferior (11..6 | Barra | 5..0) */}
          <div className="flex min-h-0 flex-1 overflow-hidden rounded-b-2xl bg-[#F5EBE0]">
            <div className="flex flex-1">{BOTTOM_POINTS.slice(0, 6).map((idx) => renderPoint(idx, false))}</div>
            <div className="w-7 shrink-0 border-x-2 border-[#451A03] bg-[#78350F]" />
            <div className="flex flex-1">{BOTTOM_POINTS.slice(6).map((idx) => renderPoint(idx, false))}</div>
          </div>
        </div>
      </main>

      {/* Controles inferiores */}
      <footer className="pb-safe mx-auto flex w-full max-w-md shrink-0 gap-2.5 px-3">
        <button
          type="button"
          onClick={handleUndo}
          disabled={turnHistory.length === 0 || isAiTurn}
          className="milkfed-elevated flex min-h-[50px] flex-1 items-center justify-center gap-2 rounded-2xl border px-3 py-2 text-sm font-extrabold shadow-xs active:scale-95 disabled:opacity-40"
        >
          <RotateCcw className="h-4.5 w-4.5" />
          <span>Desfazer Turno</span>
        </button>

        <button
          type="button"
          data-backgammon-roll-btn="true"
          disabled={isAiTurn || gameState.phase !== 'roll' || rollingAnim}
          onClick={handleRollDice}
          className="flex min-h-[50px] flex-[1.4] items-center justify-center gap-2 rounded-2xl bg-[#FF6B00] px-4 py-2 text-base font-black text-white shadow-lg active:scale-95 disabled:opacity-45"
        >
          <Dices className={`h-5 w-5 ${rollingAnim ? 'animate-spin' : ''}`} />
          <span>{gameState.phase === 'roll' ? 'Rolar Dados' : 'Mova suas pedras'}</span>
        </button>
      </footer>

      <GamePauseModal
        mode={pauseOverlay}
        gameTitle="Gamão"
        onResume={() => setPauseOverlay('none')}
        onRestart={restartMatch}
        onRequestSurrender={() => setPauseOverlay('confirm_surrender')}
        onConfirmSurrender={handleConfirmSurrender}
      />

      <GameResultModal
        open={Boolean(result)}
        won={Boolean(result?.won)}
        title={result?.won ? 'Vitória no Gamão!' : 'Derrota!'}
        subtitle={result?.subtitle ?? ''}
        stars={result?.stars ?? 0}
        lostStars={result?.lostStars ?? 0}
        stats={[
          { label: 'Retiradas', value: `${gameState.off.w} × ${gameState.off.b}` },
        ]}
        onNextLevel={mode === '1p' && result?.won ? restartMatch : undefined}
        onRetry={restartMatch}
        onBackToMenu={onBack}
      />
    </GameBackdrop>
  );
}
