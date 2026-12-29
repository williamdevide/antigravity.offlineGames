import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, RotateCcw, Sparkles } from 'lucide-react';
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
  applyMancalaMove,
  chooseMancalaAiMove,
  createInitialMancalaState,
  getLegalMancalaMoves,
  isMancalaStateValid,
  P1_PITS,
  P1_STORE,
  P2_PITS,
  P2_STORE,
  type MancalaMoveOutcome,
  type MancalaPlayer,
  type MancalaState,
} from './engine';

interface MancalaGameProps {
  difficulty: Difficulty;
  mode: '1p' | '2p';
  onBack: () => void;
}

const SEED_COLORS = [
  '#38BDF8',
  '#F59E0B',
  '#34D399',
  '#FB7185',
  '#A78BFA',
  '#FACC15',
] as const;

const SOW_STEP_MS = 140;

/** Renderiza sementes posicionadas deterministicamente dentro de cada cova. */
function SeedCluster({ count, pitIndex, maxVisible = 14 }: { count: number; pitIndex: number; maxVisible?: number }) {
  const visible = Math.min(count, maxVisible);
  if (visible === 0) return null;

  return (
    <div className="pointer-events-none flex flex-wrap items-center justify-center gap-0.5 px-1" aria-hidden="true">
      {Array.from({ length: visible }, (_, i) => {
        const color = SEED_COLORS[(pitIndex * 3 + i) % SEED_COLORS.length];
        return (
          <span
            key={i}
            style={{ backgroundColor: color }}
            className="h-2 w-2 rounded-full shadow-[inset_0_-1px_1px_rgba(0,0,0,0.35),0_1px_2px_rgba(0,0,0,0.3)] sm:h-2.5 sm:w-2.5"
          />
        );
      })}
    </div>
  );
}

export function MancalaGame({ difficulty, mode, onBack }: MancalaGameProps) {
  const { progress, completeLevel, recordDefeat } = useGameStore();
  const progressMap = progress as unknown as Record<string, typeof progress.arrows | undefined>;
  const currentLevel = progressMap.mancala?.[difficulty]?.level ?? 1;

  const sessionKey = buildSessionKey(
    'mancala' as never,
    mode === '2p' ? '2p' : difficulty,
  );

  const [gameState, setGameState] = useState<MancalaState>(() => {
    const saved = loadGameSession<MancalaState>(sessionKey);
    return isMancalaStateValid(saved) ? saved : createInitialMancalaState(0);
  });

  const [displayPits, setDisplayPits] = useState<number[]>(gameState.pits);
  const [animating, setAnimating] = useState(false);
  const [activeSowPit, setActiveSowPit] = useState<number | null>(null);
  const [banner, setBanner] = useState<string | null>(null);
  const [pauseOverlay, setPauseOverlay] = useState<PauseOverlayMode>('none');
  const [result, setResult] = useState<{
    won: boolean;
    stars: number;
    title: string;
    subtitle: string;
  } | null>(null);

  const timersRef = useRef<number[]>([]);
  const mountedRef = useRef(true);

  const clearTimers = useCallback(() => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      clearTimers();
    };
  }, [clearTimers]);

  // Sincroniza armazenamento da sessão quando o tabuleiro não está em animação
  useEffect(() => {
    if (result || gameState.finished) {
      clearGameSession(sessionKey);
    } else if (!animating) {
      saveGameSession<MancalaState>(sessionKey, gameState);
    }
  }, [animating, gameState, result, sessionKey]);

  const legalMoves = useMemo(
    () => (animating ? [] : getLegalMancalaMoves(gameState)),
    [animating, gameState],
  );
  const legalSet = useMemo(() => new Set(legalMoves), [legalMoves]);

  // Finalização de partida
  useEffect(() => {
    if (!gameState.finished || animating || result) return;

    const p1 = gameState.pits[P1_STORE];
    const p2 = gameState.pits[P2_STORE];

    if (gameState.winner === 'draw') {
      audioEngine.playHint();
      setResult({
        won: true,
        stars: 2,
        title: 'Empate!',
        subtitle: `Placar final equilibrado: ${p1} a ${p2}.`,
      });
      return;
    }

    if (mode === '2p') {
      playFeel('victory');
      setResult({
        won: true,
        stars: 3,
        title: gameState.winner === 0 ? 'Vitória do Jogador 1!' : 'Vitória do Jogador 2!',
        subtitle: `Placar final: ${p1} × ${p2} sementes.`,
      });
      return;
    }

    if (gameState.winner === 0) {
      const stars = p1 >= 30 ? 3 : p1 >= 26 ? 2 : 1;
      completeLevel('mancala' as never, difficulty, stars, p1 * 20);
      playFeel('victory');
      setResult({
        won: true,
        stars,
        title: 'Vitória na Mancala!',
        subtitle: `Você coletou ${p1} sementes contra ${p2} da IA.`,
      });
    } else {
      recordDefeat(1);
      audioEngine.playDefeat();
      setResult({
        won: false,
        stars: 0,
        title: 'Derrota!',
        subtitle: `A IA coletou ${p2} sementes contra suas ${p1}.`,
      });
    }
  }, [animating, completeLevel, difficulty, gameState, mode, recordDefeat, result]);

  const performMoveAnimated = useCallback(
    (sourceState: MancalaState, pitIndex: number) => {
      const outcome: MancalaMoveOutcome | null = applyMancalaMove(sourceState, pitIndex);
      if (!outcome) return;

      clearTimers();
      setAnimating(true);
      setActiveSowPit(pitIndex);
      setBanner(null);

      // Copia inicial esvaziando a cova de origem para animar semente a semente
      const rolling = [...sourceState.pits];
      rolling[pitIndex] = 0;
      setDisplayPits([...rolling]);
      playFeel('tap');

      outcome.path.forEach((targetPit, idx) => {
        const t = window.setTimeout(() => {
          if (!mountedRef.current) return;
          rolling[targetPit] += 1;
          setDisplayPits([...rolling]);
          setActiveSowPit(targetPit);
          audioEngine.playCardPlace();
        }, (idx + 1) * SOW_STEP_MS);
        timersRef.current.push(t);
      });

      const doneDelay = (outcome.path.length + 1) * SOW_STEP_MS + 140;
      const doneTimer = window.setTimeout(() => {
        if (!mountedRef.current) return;
        setDisplayPits(outcome.state.pits);
        setGameState(outcome.state);
        setActiveSowPit(outcome.landingPit);
        setAnimating(false);

        if (outcome.captured > 0) {
          audioEngine.playCapture();
          setBanner(`Captura! +${outcome.captured} sementes!`);
        } else if (outcome.extraTurn) {
          playFeel('combo');
          setBanner('Turno extra! Caiu no próprio depósito.');
        } else if (outcome.endedByEmpty) {
          setBanner('Lado vazio: sementes restantes coletadas!');
        } else {
          setBanner(null);
        }
      }, doneDelay);
      timersRef.current.push(doneTimer);
    },
    [clearTimers],
  );

  // Turno do Bot em 1P
  useEffect(() => {
    if (
      mode !== '1p' ||
      gameState.turn !== 1 ||
      gameState.finished ||
      animating ||
      pauseOverlay !== 'none' ||
      result
    ) {
      return;
    }

    const t = window.setTimeout(() => {
      const move = chooseMancalaAiMove(gameState, difficulty);
      if (move !== null) {
        performMoveAnimated(gameState, move);
      }
    }, 420);
    return () => window.clearTimeout(t);
  }, [animating, difficulty, gameState, mode, pauseOverlay, performMoveAnimated, result]);

  const handlePitClick = (pitIndex: number) => {
    if (animating || pauseOverlay !== 'none' || result || gameState.finished) return;
    if (mode === '1p' && gameState.turn === 1) return;
    if (!legalSet.has(pitIndex)) return;
    performMoveAnimated(gameState, pitIndex);
  };

  const handleRestart = useCallback(() => {
    clearTimers();
    clearGameSession(sessionKey);
    const fresh = createInitialMancalaState(0);
    setGameState(fresh);
    setDisplayPits(fresh.pits);
    setAnimating(false);
    setActiveSowPit(null);
    setBanner(null);
    setPauseOverlay('none');
    setResult(null);
  }, [clearTimers, sessionKey]);

  const isPlayerTurn = (p: MancalaPlayer) =>
    !gameState.finished && gameState.turn === p && (mode === '2p' || p === 0);

  const renderPitButton = (pitIdx: number, owner: MancalaPlayer, sizeClass: string) => {
    const seeds = displayPits[pitIdx];
    const playable = !animating && isPlayerTurn(owner) && legalSet.has(pitIdx);
    const isSowActive = activeSowPit === pitIdx;
    const isP1 = owner === 0;

    return (
      <button
        key={pitIdx}
        type="button"
        disabled={!playable}
        onClick={() => handlePitClick(pitIdx)}
        aria-label={`Cova ${pitIdx + 1} com ${seeds} sementes`}
        className={`relative flex ${sizeClass} flex-col items-center justify-between rounded-2xl border-2 p-1.5 transition-all ${
          isSowActive
            ? 'scale-105 border-amber-300 bg-amber-900/85 ring-2 ring-amber-300'
            : playable
              ? isP1
                ? 'cursor-pointer border-sky-400/80 bg-amber-950/75 hover:bg-amber-900/85 active:scale-95'
                : 'cursor-pointer border-orange-400/80 bg-amber-950/75 hover:bg-amber-900/85 active:scale-95'
              : 'border-amber-800/70 bg-amber-950/60 opacity-90'
        } shadow-[inset_0_4px_10px_rgba(0,0,0,0.55)]`}
      >
        <span
          className={`rounded-md px-1.5 py-0.5 font-mono text-[13px] font-black leading-none tabular-nums ${
            isP1 ? 'bg-sky-500/90 text-white' : 'bg-orange-500/90 text-white'
          }`}
        >
          {seeds}
        </span>
        <div className="flex flex-1 items-center justify-center">
          <SeedCluster count={seeds} pitIndex={pitIdx} maxVisible={10} />
        </div>
      </button>
    );
  };

  // No tabuleiro horizontal, linha superior é P2 (12..7) e inferior é P1 (0..5)
  const topRowPits = [...P2_PITS].reverse();
  const bottomRowPits = [...P1_PITS];

  // No tabuleiro vertical mobile, coluna esquerda é P2 (7..12 descendo) e direita é P1 (5..0 descendo)
  const mobilePairs = [
    { left: 12, right: 0 },
    { left: 11, right: 1 },
    { left: 10, right: 2 },
    { left: 9, right: 3 },
    { left: 8, right: 4 },
    { left: 7, right: 5 },
  ];

  const levelLabel = mode === '2p' ? '2 Jogadores • Kalah Clássico' : `Nível ${currentLevel} • Kalah`;

  return (
    <GameBackdrop
      backgroundUrl="/backgrounds/backgammon-bg.webp"
      overlayClassName="bg-stone-100/72 dark:bg-slate-950/76"
    >
      <GameHud
        title="Mancala"
        levelLabel={levelLabel}
        difficulty={mode === '1p' ? difficulty : undefined}
        difficultyLabelOverride={getDifficultyLabelForGame('mancala' as never, difficulty)}
        paused={pauseOverlay === 'paused'}
        onBack={onBack}
        onPause={() => setPauseOverlay((p) => (p === 'paused' ? 'none' : 'paused'))}
        onSurrender={() => setPauseOverlay('confirm_surrender')}
        onRestart={handleRestart}
      />

      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col items-center justify-center gap-3 overflow-x-hidden overflow-y-auto px-3 py-2.5 sm:gap-4 sm:py-4">
        {/* Placar e status de turno */}
        <div className="flex w-full max-w-xl items-center justify-between gap-2">
          <div
            className={`milkfed-card flex flex-1 items-center justify-between rounded-2xl border px-3 py-2 ${
              !gameState.finished && gameState.turn === 0 ? 'ring-2 ring-sky-500' : 'opacity-85'
            }`}
          >
            <span className="text-sm font-black text-sky-600 dark:text-sky-400">
              {mode === '1p' ? 'Você' : 'J1'}
            </span>
            <span className="milkfed-text-primary font-mono text-xl font-black tabular-nums">
              {displayPits[P1_STORE]}
            </span>
          </div>

          <div
            className={`milkfed-card flex flex-1 items-center justify-between rounded-2xl border px-3 py-2 ${
              !gameState.finished && gameState.turn === 1 ? 'ring-2 ring-orange-500' : 'opacity-85'
            }`}
          >
            <span className="text-sm font-black text-orange-600 dark:text-orange-400">
              {mode === '1p' ? 'IA' : 'J2'}
            </span>
            <span className="milkfed-text-primary font-mono text-xl font-black tabular-nums">
              {displayPits[P2_STORE]}
            </span>
          </div>
        </div>

        {/* Faixa de aviso (Turno extra / Captura / Vez) */}
        <div
          className={`milkfed-elevated flex min-h-[42px] w-full max-w-xl items-center justify-center gap-2 rounded-2xl border px-3.5 py-2 text-center shadow-xs ${
            !gameState.finished && !banner && !animating
              ? gameState.turn === 0
                ? 'border-sky-400/70'
                : 'border-orange-400/70'
              : ''
          }`}
        >
          <Sparkles className="h-4 w-4 shrink-0 text-amber-500" />
          <span
            className={`text-sm font-black sm:text-[15px] ${
              !gameState.finished && !banner && !animating
                ? gameState.turn === 0
                  ? 'text-sky-700 dark:text-sky-300'
                  : 'text-orange-700 dark:text-orange-300'
                : 'milkfed-text-primary'
            }`}
          >
            {banner
              ? banner
              : animating
                ? 'Semeando em sentido anti-horário...'
                : gameState.turn === 0
                  ? `${mode === '1p' ? 'Sua vez' : 'Vez do J1'} — escolha uma cova azul`
                  : mode === '1p'
                    ? 'IA escolhendo jogada...'
                    : 'Vez do J2 — escolha uma cova laranja'}
          </span>
        </div>

        {/* Tabuleiro vertical para celular (< sm): alvos amplos >= 56px sem esmagar */}
        <div className="w-full max-w-[332px] rounded-3xl border-4 border-amber-900 bg-gradient-to-b from-amber-700 via-amber-800 to-amber-900 p-3 shadow-2xl sm:hidden">
          {/* Depósito do Jogador 2 / IA (Topo) */}
          <div
            className={`mb-2.5 flex min-h-[58px] items-center justify-between rounded-2xl border-2 px-3 py-2 ${
              activeSowPit === P2_STORE
                ? 'border-amber-300 bg-amber-900 ring-2 ring-amber-300'
                : 'border-orange-400/70 bg-amber-950/70'
            } shadow-[inset_0_4px_12px_rgba(0,0,0,0.6)]`}
          >
            <span className="text-[13px] font-black text-orange-200">
              {mode === '1p' ? 'Kalah IA' : 'Kalah J2'}
            </span>
            <SeedCluster count={displayPits[P2_STORE]} pitIndex={P2_STORE} maxVisible={12} />
            <span className="rounded-lg bg-orange-500 px-2 py-0.5 font-mono text-base font-black text-white tabular-nums">
              {displayPits[P2_STORE]}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex flex-col items-center gap-1 text-orange-200/80" aria-hidden="true">
              <ArrowUp className="h-4 w-4" />
            </div>

            <div className="grid flex-1 grid-cols-2 gap-2.5">
              {mobilePairs.map((pair) => (
                <div key={`${pair.left}-${pair.right}`} className="contents">
                  {renderPitButton(pair.left, 1, 'min-h-[60px] w-full')}
                  {renderPitButton(pair.right, 0, 'min-h-[60px] w-full')}
                </div>
              ))}
            </div>

            <div className="flex flex-col items-center gap-1 text-sky-200/80" aria-hidden="true">
              <ArrowDown className="h-4 w-4" />
            </div>
          </div>

          {/* Depósito do Jogador 1 / Você (Base) */}
          <div
            className={`mt-2.5 flex min-h-[58px] items-center justify-between rounded-2xl border-2 px-3 py-2 ${
              activeSowPit === P1_STORE
                ? 'border-amber-300 bg-amber-900 ring-2 ring-amber-300'
                : 'border-sky-400/70 bg-amber-950/70'
            } shadow-[inset_0_4px_12px_rgba(0,0,0,0.6)]`}
          >
            <span className="text-[13px] font-black text-sky-200">
              {mode === '1p' ? 'Seu Kalah' : 'Kalah J1'}
            </span>
            <SeedCluster count={displayPits[P1_STORE]} pitIndex={P1_STORE} maxVisible={12} />
            <span className="rounded-lg bg-sky-500 px-2 py-0.5 font-mono text-base font-black text-white tabular-nums">
              {displayPits[P1_STORE]}
            </span>
          </div>
        </div>

        {/* Tabuleiro horizontal clássico para tablet/desktop (>= sm) */}
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="hidden w-full max-w-3xl rounded-3xl border-4 border-amber-900 bg-gradient-to-br from-amber-700 via-amber-800 to-amber-950 p-4 shadow-2xl sm:block"
        >
          <div className="mb-1.5 flex items-center justify-center gap-2 text-[13px] font-bold text-orange-200/95">
            <ArrowLeft className="h-4 w-4" />
            <span>{mode === '1p' ? 'Lado da IA (sentido anti-horário)' : 'Lado do Jogador 2'}</span>
          </div>

          <div className="grid grid-cols-[88px_1fr_88px] items-stretch gap-3">
            {/* Depósito J2 / IA (Esquerda) */}
            <div
              className={`flex flex-col items-center justify-between rounded-3xl border-2 p-2.5 ${
                activeSowPit === P2_STORE
                  ? 'border-amber-300 bg-amber-900 ring-2 ring-amber-300'
                  : 'border-orange-400/75 bg-amber-950/75'
              } shadow-[inset_0_5px_14px_rgba(0,0,0,0.6)]`}
            >
              <span className="text-[13px] font-black text-orange-200">
                {mode === '1p' ? 'IA' : 'J2'}
              </span>
              <SeedCluster count={displayPits[P2_STORE]} pitIndex={P2_STORE} maxVisible={20} />
              <span className="rounded-xl bg-orange-500 px-2.5 py-1 font-mono text-xl font-black text-white tabular-nums">
                {displayPits[P2_STORE]}
              </span>
            </div>

            {/* 2 linhas × 6 covas */}
            <div className="flex flex-col justify-between gap-3">
              <div className="grid grid-cols-6 gap-2.5">
                {topRowPits.map((pitIdx) => renderPitButton(pitIdx, 1, 'min-h-[88px] w-full'))}
              </div>
              <div className="grid grid-cols-6 gap-2.5">
                {bottomRowPits.map((pitIdx) => renderPitButton(pitIdx, 0, 'min-h-[88px] w-full'))}
              </div>
            </div>

            {/* Depósito J1 / Você (Direita) */}
            <div
              className={`flex flex-col items-center justify-between rounded-3xl border-2 p-2.5 ${
                activeSowPit === P1_STORE
                  ? 'border-amber-300 bg-amber-900 ring-2 ring-amber-300'
                  : 'border-sky-400/75 bg-amber-950/75'
              } shadow-[inset_0_5px_14px_rgba(0,0,0,0.6)]`}
            >
              <span className="text-[13px] font-black text-sky-200">
                {mode === '1p' ? 'Você' : 'J1'}
              </span>
              <SeedCluster count={displayPits[P1_STORE]} pitIndex={P1_STORE} maxVisible={20} />
              <span className="rounded-xl bg-sky-500 px-2.5 py-1 font-mono text-xl font-black text-white tabular-nums">
                {displayPits[P1_STORE]}
              </span>
            </div>
          </div>

          <div className="mt-1.5 flex items-center justify-center gap-2 text-[13px] font-bold text-sky-200/95">
            <span>{mode === '1p' ? 'Seu lado' : 'Lado do Jogador 1'}</span>
            <ArrowRight className="h-4 w-4" />
          </div>
        </motion.div>

        {/* Dica curta e botão de reinício */}
        <div className="flex w-full max-w-xl items-center justify-between gap-2 px-1">
          <p className="milkfed-text-secondary text-[13px] font-semibold">
            Última semente no seu depósito = turno extra. Cova própria vazia captura o lado oposto.
          </p>
          <button
            type="button"
            onClick={handleRestart}
            className="milkfed-elevated milkfed-text-primary flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-2xl border border-b-2 px-3.5 text-sm font-black shadow-xs transition-transform active:translate-y-0.5 active:scale-95"
          >
            <RotateCcw className="h-4 w-4" />
            <span>Nova</span>
          </button>
        </div>
      </main>

      <GamePauseModal
        mode={pauseOverlay}
        gameTitle="Mancala"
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
          { label: mode === '1p' ? 'Suas Sementes' : 'J1', value: gameState.pits[P1_STORE] },
          { label: mode === '1p' ? 'IA' : 'J2', value: gameState.pits[P2_STORE] },
          { label: 'Jogadas', value: gameState.movesCount },
          { label: 'Total', value: 48 },
        ]}
        onNextLevel={mode === '1p' && result?.won ? handleRestart : undefined}
        onRetry={handleRestart}
        onBackToMenu={onBack}
      />
    </GameBackdrop>
  );
}
