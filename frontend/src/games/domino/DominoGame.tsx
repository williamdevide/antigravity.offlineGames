import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, Eye, Layers, SkipForward } from 'lucide-react';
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
  chooseDominoAiMove,
  createInitialDominoState,
  drawDominoTile,
  getHandPipSum,
  getLegalDominoMoves,
  getPlayableSides,
  passDominoTurn,
  playDominoMove,
  type DominoPlayer,
  type DominoSide,
  type DominoState,
  type DominoTile,
} from './engine';

interface DominoGameProps {
  difficulty: Difficulty;
  mode: '1p' | '2p';
  onBack: () => void;
}

interface DominoSession {
  state: DominoState;
}

const PIP_LAYOUTS: Record<number, readonly [number, number][]> = {
  0: [],
  1: [[50, 50]],
  2: [
    [25, 25],
    [75, 75],
  ],
  3: [
    [25, 25],
    [50, 50],
    [75, 75],
  ],
  4: [
    [25, 25],
    [75, 25],
    [25, 75],
    [75, 75],
  ],
  5: [
    [25, 25],
    [75, 25],
    [50, 50],
    [25, 75],
    [75, 75],
  ],
  6: [
    [25, 22],
    [75, 22],
    [25, 50],
    [75, 50],
    [25, 78],
    [75, 78],
  ],
};

function PipFace({ value, className }: { value: number; className?: string }) {
  const pips = PIP_LAYOUTS[value] ?? [];
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      {pips.map(([cx, cy], idx) => (
        <circle key={idx} cx={cx} cy={cy} r={10.5} fill="currentColor" />
      ))}
    </svg>
  );
}

function DominoTileSvg({
  a,
  b,
  horizontal = false,
  sizeClass,
}: {
  a: number;
  b: number;
  horizontal?: boolean;
  sizeClass: string;
}) {
  return (
    <div
      className={`flex ${horizontal ? 'flex-row' : 'flex-col'} items-center justify-center rounded-lg border-2 border-slate-300 bg-[#FFFDF8] text-slate-900 shadow-sm dark:border-slate-400 dark:bg-[#F7F3EA] ${sizeClass}`}
    >
      <div className="flex flex-1 items-center justify-center p-0.5">
        <PipFace value={a} className="h-full w-full" />
      </div>
      <div
        className={`${
          horizontal ? 'h-[72%] w-[2px]' : 'h-[2px] w-[72%]'
        } shrink-0 rounded-full bg-slate-400`}
      />
      <div className="flex flex-1 items-center justify-center p-0.5">
        <PipFace value={b} className="h-full w-full" />
      </div>
    </div>
  );
}

export function DominoGame({ difficulty, mode, onBack }: DominoGameProps) {
  const { progress, completeLevel, recordDefeat } = useGameStore();
  const initialLevel =
    (progress as Record<string, typeof progress.arrows | undefined>).domino?.[difficulty]?.level ??
    1;
  const sessionKey = buildSessionKey('domino' as never, mode === '2p' ? '2p' : difficulty);

  const [gameState, setGameState] = useState<DominoState>(() => {
    const saved = loadGameSession<DominoSession>(sessionKey);
    if (saved?.state && Array.isArray(saved.state.hands) && saved.state.status === 'playing') {
      return saved.state;
    }
    return createInitialDominoState();
  });

  const [selectedTileId, setSelectedTileId] = useState<string | null>(null);
  const [pauseOverlay, setPauseOverlay] = useState<PauseOverlayMode>('none');
  const [toast, setToast] = useState<string | null>(null);
  const [handoffReady, setHandoffReady] = useState(true);
  const [aiThinking, setAiThinking] = useState(false);
  const [result, setResult] = useState<{
    won: boolean;
    stars: number;
    title: string;
    subtitle: string;
    stats: { label: string; value: string | number }[];
  } | null>(null);

  const toastTimerRef = useRef<number | null>(null);
  const prevTurnRef = useRef<DominoPlayer>(gameState.turn);
  const chainScrollRef = useRef<HTMLDivElement | null>(null);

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

  useEffect(() => {
    if (result || gameState.status !== 'playing') {
      clearGameSession(sessionKey);
    } else {
      saveGameSession<DominoSession>(sessionKey, { state: gameState });
    }
  }, [gameState, result, sessionKey]);

  // Em 2P, oculta a mão do próximo jogador até confirmar a troca de aparelho.
  useEffect(() => {
    if (mode !== '2p' || gameState.status !== 'playing') {
      prevTurnRef.current = gameState.turn;
      return;
    }
    if (gameState.turn !== prevTurnRef.current && gameState.moveCount > 0) {
      setHandoffReady(false);
      setSelectedTileId(null);
    }
    prevTurnRef.current = gameState.turn;
  }, [gameState.moveCount, gameState.status, gameState.turn, mode]);

  const legalMoves = useMemo(
    () => getLegalDominoMoves(gameState, gameState.turn),
    [gameState],
  );
  const playableTileIds = useMemo(
    () => new Set(legalMoves.map((m) => m.tileId)),
    [legalMoves],
  );

  const activePlayer: DominoPlayer = mode === '1p' ? 0 : gameState.turn;
  const activeHand = gameState.hands[activePlayer];
  const opponentPlayer: DominoPlayer = activePlayer === 0 ? 1 : 0;
  const opponentCount = gameState.hands[opponentPlayer].length;

  const selectedTile = useMemo<DominoTile | null>(
    () => activeHand.find((t) => t.id === selectedTileId) ?? null,
    [activeHand, selectedTileId],
  );
  const selectedSides = useMemo(
    () => (selectedTile ? getPlayableSides(gameState, selectedTile) : []),
    [gameState, selectedTile],
  );

  // Encerramento de partida e recompensas.
  useEffect(() => {
    if (result || gameState.status === 'playing') return;

    const p0Pips = getHandPipSum(gameState.hands[0]);
    const p1Pips = getHandPipSum(gameState.hands[1]);
    const stats = [
      { label: 'Jogadas', value: gameState.moveCount },
      { label: mode === '1p' ? 'Seus pontos' : 'Pontos J1', value: p0Pips },
      { label: mode === '1p' ? 'Pontos Bot' : 'Pontos J2', value: p1Pips },
    ];

    if (gameState.status === 'draw') {
      audioEngine.playHint();
      setResult({
        won: true,
        stars: 1,
        title: 'Jogo Travado — Empate!',
        subtitle: `Ambos encerraram com ${p0Pips} pontos na mão.`,
        stats,
      });
      return;
    }

    const winner = gameState.winner ?? 0;
    const reasonText =
      gameState.winReason === 'emptied' ? 'bateu todas as peças' : 'venceu na contagem de pontos';

    if (mode === '1p') {
      if (winner === 0) {
        const stars = gameState.winReason === 'emptied' && p1Pips >= 20 ? 3 : 2;
        completeLevel('domino' as never, difficulty, stars, Math.max(120, p1Pips * 15));
        playFeel('victory');
        setResult({
          won: true,
          stars,
          title: 'Vitória no Dominó!',
          subtitle: `Você ${reasonText}!`,
          stats,
        });
      } else {
        recordDefeat(0);
        audioEngine.playDefeat();
        setResult({
          won: false,
          stars: 0,
          title: 'Derrota!',
          subtitle: `O Bot ${reasonText}.`,
          stats,
        });
      }
    } else {
      playFeel('victory');
      setResult({
        won: true,
        stars: 3,
        title: `Jogador ${winner + 1} venceu!`,
        subtitle: `Jogador ${winner + 1} ${reasonText}!`,
        stats,
      });
    }
  }, [completeLevel, difficulty, gameState, mode, recordDefeat, result]);

  // Passe automático quando o jogador atual não tem jogada e o monte está vazio.
  useEffect(() => {
    if (result || pauseOverlay !== 'none' || gameState.status !== 'playing') return;
    if (mode === '1p' && gameState.turn === 1) return;
    if (mode === '2p' && !handoffReady) return;
    if (legalMoves.length > 0 || gameState.boneyard.length > 0) return;

    const timer = window.setTimeout(() => {
      const playerLabel = mode === '1p' ? 'Você' : `Jogador ${gameState.turn + 1}`;
      showToast(`${playerLabel} passou a vez (sem peças)`);
      audioEngine.playHint();
      setSelectedTileId(null);
      setGameState((prev) => passDominoTurn(prev));
    }, 650);
    return () => window.clearTimeout(timer);
  }, [gameState.boneyard.length, gameState.status, gameState.turn, handoffReady, legalMoves.length, mode, pauseOverlay, result, showToast]);

  // Turno do Bot em 1P.
  useEffect(() => {
    if (mode !== '1p' || gameState.turn !== 1 || gameState.status !== 'playing') return;
    if (pauseOverlay !== 'none' || result) return;

    setAiThinking(true);
    const timer = window.setTimeout(() => {
      setGameState((prev) => {
        if (prev.status !== 'playing' || prev.turn !== 1) return prev;
        const decision = chooseDominoAiMove(prev, difficulty);
        if (decision.type === 'play') {
          playFeel('drop');
          return playDominoMove(prev, decision.tileId, decision.side);
        }
        if (decision.type === 'draw') {
          audioEngine.playCardFlip();
          showToast('Bot comprou uma peça do monte');
          return drawDominoTile(prev);
        }
        audioEngine.playHint();
        showToast('Bot passou a vez');
        return passDominoTurn(prev);
      });
      setAiThinking(false);
    }, 480);

    return () => window.clearTimeout(timer);
  }, [difficulty, gameState, mode, pauseOverlay, result, showToast]);

  const handlePlayTile = (tileId: string, side: DominoSide) => {
    if (result || pauseOverlay !== 'none' || aiThinking) return;
    if (mode === '1p' && gameState.turn !== 0) return;
    playFeel('drop');
    setSelectedTileId(null);
    setGameState((prev) => playDominoMove(prev, tileId, side));
  };

  const handleTileTap = (tile: DominoTile) => {
    if (result || pauseOverlay !== 'none' || aiThinking) return;
    if (mode === '1p' && gameState.turn !== 0) return;

    const sides = getPlayableSides(gameState, tile);
    if (sides.length === 0) {
      playFeel('error');
      showToast('Essa peça não encaixa nas pontas');
      return;
    }

    if (sides.length === 1) {
      handlePlayTile(tile.id, sides[0]);
      return;
    }

    // Encaixa nas duas pontas: seleciona para o jogador escolher esquerda/direita.
    audioEngine.playTap();
    setSelectedTileId((prev) => (prev === tile.id ? null : tile.id));
  };

  const handleDraw = () => {
    if (result || pauseOverlay !== 'none' || aiThinking) return;
    if (mode === '1p' && gameState.turn !== 0) return;
    if (legalMoves.length > 0 || gameState.boneyard.length === 0) return;
    audioEngine.playCardFlip();
    setGameState((prev) => drawDominoTile(prev));
  };

  const handleRestart = useCallback(() => {
    clearGameSession(sessionKey);
    const fresh = createInitialDominoState();
    setGameState(fresh);
    setSelectedTileId(null);
    setPauseOverlay('none');
    setResult(null);
    setHandoffReady(true);
    setToast(null);
    prevTurnRef.current = fresh.turn;
  }, [sessionKey]);

  const isHumanTurn =
    gameState.status === 'playing' && (mode === '2p' ? handoffReady : gameState.turn === 0);
  const mustDraw = isHumanTurn && legalMoves.length === 0 && gameState.boneyard.length > 0;
  const mustPass = isHumanTurn && legalMoves.length === 0 && gameState.boneyard.length === 0;

  return (
    <GameBackdrop backgroundUrl="/backgrounds/backgammon-bg.webp">
      <GameHud
        title="Dominó Clássico"
        levelLabel={
          mode === '2p'
            ? `2 Jogadores • Vez do J${gameState.turn + 1}`
            : `Nível ${initialLevel} • Monte: ${gameState.boneyard.length}`
        }
        difficulty={mode === '1p' ? difficulty : undefined}
        difficultyLabelOverride={getDifficultyLabelForGame('domino' as never, difficulty)}
        paused={pauseOverlay !== 'none'}
        onBack={onBack}
        onPause={() => setPauseOverlay((p) => (p === 'paused' ? 'none' : 'paused'))}
        onSurrender={() => setPauseOverlay('confirm_surrender')}
        onRestart={handleRestart}
      />

      <main className="flex min-h-0 flex-1 flex-col gap-2 overflow-x-hidden overflow-y-auto px-2 py-2 sm:mx-auto sm:w-full sm:max-w-4xl sm:gap-3 sm:px-4">
        {/* Barra superior de placar e pontas abertas */}
        <div className="milkfed-card flex min-w-0 items-center justify-between gap-1.5 rounded-2xl border px-2.5 py-2 sm:gap-2 sm:px-3">
          <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
            <span className="milkfed-elevated milkfed-text-primary flex items-center gap-1 rounded-xl border px-2 py-1 text-[13px] font-black sm:px-2.5 sm:text-sm">
              <Layers className="h-3.5 w-3.5 shrink-0 text-amber-500" />
              <span>{mode === '1p' ? 'Bot' : `J${opponentPlayer + 1}`}: <span className="font-mono tabular-nums">{opponentCount}</span></span>
            </span>
            <span className="milkfed-elevated milkfed-text-secondary hidden rounded-xl border px-2.5 py-1 text-[13px] font-bold sm:inline-flex">
              Monte: <span className="ml-1 font-mono tabular-nums">{gameState.boneyard.length}</span>
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-1 text-[13px] font-black sm:gap-1.5">
            <span className="milkfed-text-secondary hidden sm:inline">Pontas:</span>
            {gameState.leftEnd !== null && gameState.rightEnd !== null ? (
              <>
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-500 font-mono text-sm font-black text-slate-950 tabular-nums shadow-xs">
                  {gameState.leftEnd}
                </span>
                <span className="milkfed-text-secondary">/</span>
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-sky-500 font-mono text-sm font-black text-white tabular-nums shadow-xs">
                  {gameState.rightEnd}
                </span>
              </>
            ) : (
              <span className="milkfed-text-secondary rounded-lg bg-slate-200/70 px-2 py-1 text-[13px] font-bold dark:bg-slate-800/70">
                Livre
              </span>
            )}
          </div>

          <span
            className={`shrink-0 rounded-xl px-2.5 py-1 text-[13px] font-black sm:text-sm ${
              isHumanTurn
                ? 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950/70 dark:text-emerald-300'
                : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
            }`}
          >
            {aiThinking
              ? 'Bot pensando...'
              : mode === '1p'
                ? gameState.turn === 0
                  ? 'Sua vez'
                  : 'Vez do Bot'
                : `Vez do J${gameState.turn + 1}`}
          </span>
        </div>

        {/* Toast de aviso rápido */}
        <AnimatePresence>
          {toast && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="mx-auto rounded-full bg-slate-900/90 px-4 py-1.5 text-sm font-extrabold text-white shadow-md dark:bg-amber-400 dark:text-slate-950"
            >
              {toast}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Mesa central com a cadeia de peças */}
        <section className="milkfed-card relative flex min-h-[180px] flex-1 flex-col items-center justify-center overflow-hidden rounded-3xl border p-3">
          <div
            ref={chainScrollRef}
            className="flex max-h-full w-full flex-wrap items-center justify-center gap-1.5 overflow-y-auto rounded-2xl bg-emerald-900/90 p-3 shadow-inner ring-1 ring-emerald-700/60"
          >
            {gameState.chain.length === 0 ? (
              <p className="py-10 text-center text-sm font-bold text-emerald-100/90">
                Toque em uma peça da sua mão para abrir a mesa
              </p>
            ) : (
              gameState.chain.map((placed, idx) => {
                const isFirst = idx === 0;
                const isLast = idx === gameState.chain.length - 1;
                const isRecent = gameState.lastMove?.tileId === placed.tile.id;
                return (
                  <motion.div
                    key={placed.tile.id}
                    layout
                    initial={{ scale: 0.78, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ type: 'spring', stiffness: 360, damping: 24 }}
                    className={`relative rounded-lg ${
                      isRecent
                        ? 'ring-2 ring-amber-300'
                        : isFirst
                          ? 'ring-2 ring-amber-400/75'
                          : isLast
                            ? 'ring-2 ring-sky-400/75'
                            : ''
                    }`}
                  >
                    <DominoTileSvg
                      a={placed.left}
                      b={placed.right}
                      horizontal={!placed.isDouble}
                      sizeClass={
                        placed.isDouble
                          ? 'h-12 w-7 sm:h-14 sm:w-8'
                          : 'h-7 w-14 sm:h-8 sm:w-16'
                      }
                    />
                  </motion.div>
                );
              })
            )}
          </div>

          {/* Tela de passagem de aparelho em modo 2P */}
          {mode === '2p' && !handoffReady && gameState.status === 'playing' && (
            <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 rounded-3xl bg-slate-950/92 p-5 text-center backdrop-blur-xs">
              <Eye className="h-9 w-9 text-amber-400" />
              <h2 className="text-xl font-black text-white sm:text-2xl">
                Passe o aparelho para o Jogador {gameState.turn + 1}
              </h2>
              <p className="max-w-xs text-sm font-semibold text-slate-200 sm:text-[15px]">
                A mão anterior foi ocultada para manter o jogo justo.
              </p>
              <button
                type="button"
                onClick={() => {
                  audioEngine.playTap();
                  setHandoffReady(true);
                }}
                className="flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-amber-500 px-6 py-3 text-sm font-black text-slate-950 shadow-md transition-transform active:scale-95 sm:text-[15px]"
              >
                <Eye className="h-4 w-4" />
                <span>Ver mão do Jogador {gameState.turn + 1}</span>
              </button>
            </div>
          )}
        </section>

        {/* Escolha explícita de ponta quando a peça encaixa em ambos os lados */}
        <AnimatePresence>
          {selectedTile && selectedSides.length === 2 && isHumanTurn && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              className="milkfed-card flex items-center justify-center gap-2 rounded-2xl border p-2"
            >
              <button
                type="button"
                onClick={() => handlePlayTile(selectedTile.id, 'left')}
                className="flex min-h-[46px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-amber-500 px-3 text-sm font-black text-slate-950 shadow-xs transition-transform active:scale-95"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Ponta {gameState.leftEnd}</span>
              </button>
              <button
                type="button"
                onClick={() => handlePlayTile(selectedTile.id, 'right')}
                className="flex min-h-[46px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-sky-500 px-3 text-sm font-black text-white shadow-xs transition-transform active:scale-95"
              >
                <span>Ponta {gameState.rightEnd}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Área da mão do jogador */}
        <section className="milkfed-card rounded-3xl border p-2.5 sm:p-3">
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="milkfed-text-primary text-sm font-black">
              {mode === '1p' ? 'Sua mão' : `Mão do Jogador ${activePlayer + 1}`} (<span className="font-mono tabular-nums">{activeHand.length}</span>)
            </span>

            <div className="flex items-center gap-2">
              {mustDraw && (
                <button
                  type="button"
                  onClick={handleDraw}
                  className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 text-sm font-black text-white shadow-xs transition-transform active:scale-95"
                >
                  <Layers className="h-4 w-4" />
                  <span>Comprar (<span className="font-mono tabular-nums">{gameState.boneyard.length}</span>)</span>
                </button>
              )}
              {mustPass && (
                <span className="flex min-h-[38px] items-center gap-1.5 rounded-xl bg-rose-100 px-3 text-[13px] font-black text-rose-700 dark:bg-rose-950/70 dark:text-rose-300">
                  <SkipForward className="h-3.5 w-3.5" />
                  <span>Passando...</span>
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2">
            {mode === '2p' && !handoffReady ? (
              <p className="milkfed-text-secondary py-6 text-sm font-bold">
                Mão protegida até o Jogador {gameState.turn + 1} confirmar
              </p>
            ) : (
              activeHand.map((tile) => {
                const playable = isHumanTurn && playableTileIds.has(tile.id);
                const selected = selectedTileId === tile.id;
                return (
                  <button
                    key={tile.id}
                    type="button"
                    aria-label={`Peça ${tile.a} e ${tile.b}`}
                    onClick={() => handleTileTap(tile)}
                    disabled={!isHumanTurn}
                    className={`flex min-h-[72px] min-w-[44px] items-center justify-center rounded-xl p-1 transition-all active:scale-95 ${
                      selected
                        ? '-translate-y-1.5 ring-3 ring-amber-400'
                        : playable
                          ? 'ring-2 ring-emerald-400/90 hover:-translate-y-1'
                          : 'opacity-55'
                    }`}
                  >
                    <DominoTileSvg
                      a={tile.a}
                      b={tile.b}
                      horizontal={false}
                      sizeClass="h-16 w-9 sm:h-[72px] sm:w-10"
                    />
                  </button>
                );
              })
            )}
          </div>
        </section>
      </main>

      <GamePauseModal
        mode={pauseOverlay}
        gameTitle="Dominó Clássico"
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
