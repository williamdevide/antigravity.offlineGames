import { useCallback, useEffect, useMemo, useState } from 'react';
import { RotateCcw, Sparkles } from 'lucide-react';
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
  applyDotsEdge,
  chooseDotsAiMove,
  createInitialDotsState,
  edgeKey,
  getDotsGridSizeForDifficulty,
  hEdgeIndex,
  isDotsStateValid,
  vEdgeIndex,
  type DotsAndBoxesState,
  type DotsEdge,
} from './engine';

interface DotsAndBoxesGameProps {
  difficulty: Difficulty;
  mode: '1p' | '2p';
  onBack: () => void;
}

const CELL_SIZE = 68;
const BOARD_PAD = 28;
const HIT_STROKE = 42;

function playerLineColor(owner: number): string {
  if (owner === 1) return '#0284C7';
  if (owner === 2) return '#EA580C';
  return 'transparent';
}

function playerBoxFill(owner: number): string {
  if (owner === 1) return 'rgba(14, 165, 233, 0.28)';
  if (owner === 2) return 'rgba(249, 115, 22, 0.28)';
  return 'transparent';
}

export function DotsAndBoxesGame({ difficulty, mode, onBack }: DotsAndBoxesGameProps) {
  const { progress, completeLevel, recordDefeat } = useGameStore();
  const progressMap = progress as unknown as Record<string, typeof progress.arrows | undefined>;
  const currentLevel = progressMap.dotsandboxes?.[difficulty]?.level ?? 1;

  const gridSize = useMemo(() => getDotsGridSizeForDifficulty(difficulty), [difficulty]);
  const sessionKey = buildSessionKey(
    'dotsandboxes' as never,
    mode === '2p' ? `2p-${gridSize.rows}x${gridSize.cols}` : difficulty,
  );

  const [gameState, setGameState] = useState<DotsAndBoxesState>(() => {
    const saved = loadGameSession<DotsAndBoxesState>(sessionKey);
    if (
      isDotsStateValid(saved) &&
      saved.rows === gridSize.rows &&
      saved.cols === gridSize.cols
    ) {
      return saved;
    }
    return createInitialDotsState(gridSize.rows, gridSize.cols, 1);
  });

  const [hoveredKey, setHoveredKey] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);
  const [pauseOverlay, setPauseOverlay] = useState<PauseOverlayMode>('none');
  const [aiThinking, setAiThinking] = useState(false);
  const [result, setResult] = useState<{
    won: boolean;
    stars: number;
    title: string;
    subtitle: string;
  } | null>(null);

  useEffect(() => {
    if (result || gameState.finished) {
      clearGameSession(sessionKey);
    } else {
      saveGameSession<DotsAndBoxesState>(sessionKey, gameState);
    }
  }, [gameState, result, sessionKey]);

  // Finalização da partida
  useEffect(() => {
    if (!gameState.finished || result) return;
    const { p1, p2 } = gameState.scores;

    if (gameState.winner === 'draw') {
      audioEngine.playHint();
      setResult({
        won: true,
        stars: 2,
        title: 'Empate!',
        subtitle: `As caixas terminaram divididas: ${p1} a ${p2}.`,
      });
      return;
    }

    if (mode === '2p') {
      playFeel('victory');
      setResult({
        won: true,
        stars: 3,
        title: gameState.winner === 1 ? 'Vitória do Jogador 1!' : 'Vitória do Jogador 2!',
        subtitle: `Placar final: ${p1} × ${p2} caixas.`,
      });
      return;
    }

    if (gameState.winner === 1) {
      const margin = p1 - p2;
      const stars = margin >= 4 ? 3 : margin >= 2 ? 2 : 1;
      completeLevel('dotsandboxes' as never, difficulty, stars, p1 * 40 + margin * 15);
      playFeel('victory');
      setResult({
        won: true,
        stars,
        title: 'Vitória no Timbiriche!',
        subtitle: `Você fechou ${p1} caixas contra ${p2} da IA.`,
      });
    } else {
      recordDefeat(1);
      audioEngine.playDefeat();
      setResult({
        won: false,
        stars: 0,
        title: 'Derrota!',
        subtitle: `A IA fechou ${p2} caixas contra suas ${p1}.`,
      });
    }
  }, [completeLevel, difficulty, gameState, mode, recordDefeat, result]);

  // Turno da IA em modo 1P
  useEffect(() => {
    if (
      mode !== '1p' ||
      gameState.turn !== 2 ||
      gameState.finished ||
      pauseOverlay !== 'none' ||
      result
    ) {
      return;
    }

    setAiThinking(true);
    const timer = window.setTimeout(() => {
      const edge = chooseDotsAiMove(gameState, difficulty);
      setAiThinking(false);
      if (!edge) return;
      const outcome = applyDotsEdge(gameState, edge);
      if (!outcome) return;

      if (outcome.completedBoxes.length > 0) {
        playFeel('combo');
        setBanner(
          outcome.completedBoxes.length === 2
            ? 'IA fechou 2 caixas! Turno extra da IA.'
            : 'IA fechou 1 caixa! Turno extra da IA.',
        );
      } else {
        audioEngine.playCardPlace();
        setBanner(null);
      }
      setGameState(outcome.state);
    }, 320);

    return () => window.clearTimeout(timer);
  }, [difficulty, gameState, mode, pauseOverlay, result]);

  const handleEdgeTap = (edge: DotsEdge) => {
    if (pauseOverlay !== 'none' || result || aiThinking || gameState.finished) return;
    if (mode === '1p' && gameState.turn === 2) return;

    const outcome = applyDotsEdge(gameState, edge);
    if (!outcome) return;

    if (outcome.completedBoxes.length > 0) {
      playFeel('combo');
      setBanner(
        outcome.completedBoxes.length === 2
          ? 'Caixa dupla fechada! Jogue novamente.'
          : 'Caixa fechada! Turno extra.',
      );
    } else {
      playFeel('tap');
      setBanner(null);
    }
    setGameState(outcome.state);
  };

  const handleRestart = useCallback(() => {
    clearGameSession(sessionKey);
    setGameState(createInitialDotsState(gridSize.rows, gridSize.cols, 1));
    setHoveredKey(null);
    setBanner(null);
    setPauseOverlay('none');
    setAiThinking(false);
    setResult(null);
  }, [gridSize.cols, gridSize.rows, sessionKey]);

  const viewWidth = BOARD_PAD * 2 + gameState.cols * CELL_SIZE;
  const viewHeight = BOARD_PAD * 2 + gameState.rows * CELL_SIZE;
  const lastEdgeKey = gameState.lastEdge ? edgeKey(gameState.lastEdge) : null;
  const lastBoxSet = useMemo(
    () => new Set(gameState.lastCompletedBoxes),
    [gameState.lastCompletedBoxes],
  );
  const totalBoxes = gameState.rows * gameState.cols;

  const levelLabel =
    mode === '2p'
      ? `2 Jogadores • Grade ${gameState.rows}×${gameState.cols}`
      : `Nível ${currentLevel} • Grade ${gameState.rows}×${gameState.cols}`;

  return (
    <GameBackdrop
      backgroundUrl="/backgrounds/arrows-bg.webp"
      overlayClassName="bg-stone-100/80 dark:bg-slate-950/78"
    >
      <GameHud
        title="Pontos e Caixas"
        levelLabel={levelLabel}
        difficulty={mode === '1p' ? difficulty : undefined}
        difficultyLabelOverride={getDifficultyLabelForGame('dotsandboxes' as never, difficulty)}
        paused={pauseOverlay === 'paused'}
        onBack={onBack}
        onPause={() => setPauseOverlay((p) => (p === 'paused' ? 'none' : 'paused'))}
        onSurrender={() => setPauseOverlay('confirm_surrender')}
        onRestart={handleRestart}
      />

      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center gap-3 overflow-x-hidden overflow-y-auto px-3 py-3 sm:gap-4 sm:py-4">
        {/* Placar */}
        <div className="grid w-full max-w-md grid-cols-3 gap-2">
          <div
            className={`milkfed-card flex flex-col items-center rounded-2xl border px-2 py-2 ${
              !gameState.finished && gameState.turn === 1 ? 'ring-2 ring-sky-500 shadow-sm' : 'opacity-85'
            }`}
          >
            <span className="text-[13px] font-extrabold text-sky-600 dark:text-sky-400">
              {mode === '1p' ? 'Você' : 'J1'}
            </span>
            <span className="milkfed-text-primary font-mono text-xl font-black tabular-nums">
              {gameState.scores.p1}
            </span>
          </div>

          <div className="milkfed-card flex flex-col items-center justify-center rounded-2xl border px-2 py-2">
            <span className="milkfed-text-secondary text-[13px] font-bold">Restantes</span>
            <span className="milkfed-text-primary font-mono text-xl font-black tabular-nums">
              {totalBoxes - gameState.scores.p1 - gameState.scores.p2}
            </span>
          </div>

          <div
            className={`milkfed-card flex flex-col items-center rounded-2xl border px-2 py-2 ${
              !gameState.finished && gameState.turn === 2 ? 'ring-2 ring-orange-500 shadow-sm' : 'opacity-85'
            }`}
          >
            <span className="text-[13px] font-extrabold text-orange-600 dark:text-orange-400">
              {mode === '1p' ? 'IA' : 'J2'}
            </span>
            <span className="milkfed-text-primary font-mono text-xl font-black tabular-nums">
              {gameState.scores.p2}
            </span>
          </div>
        </div>

        {/* Status / aviso */}
        <div
          className={`milkfed-elevated flex min-h-[42px] w-full max-w-md items-center justify-center gap-2 rounded-2xl border px-3.5 py-2 text-center shadow-xs ${
            !gameState.finished && !banner
              ? gameState.turn === 1
                ? 'border-sky-400/70'
                : 'border-orange-400/70'
              : ''
          }`}
        >
          <Sparkles className="h-4 w-4 shrink-0 text-sky-500" />
          <span
            className={`text-sm font-black sm:text-[15px] ${
              !gameState.finished && !banner && !aiThinking
                ? gameState.turn === 1
                  ? 'text-sky-700 dark:text-sky-300'
                  : 'text-orange-700 dark:text-orange-300'
                : 'milkfed-text-primary'
            }`}
          >
            {banner
              ? banner
              : aiThinking
                ? 'IA analisando cadeias...'
                : gameState.turn === 1
                  ? `${mode === '1p' ? 'Sua vez' : 'Vez do J1'} — toque em um segmento`
                  : mode === '1p'
                    ? 'Vez da IA'
                    : 'Vez do J2 — toque em um segmento'}
          </span>
        </div>

        {/* Tabuleiro SVG responsivo com áreas de toque generosas */}
        <div className="milkfed-card flex w-full max-w-[440px] items-center justify-center rounded-3xl border p-2.5 shadow-xl sm:p-4">
          <svg
            viewBox={`0 0 ${viewWidth} ${viewHeight}`}
            className="h-auto w-full select-none touch-manipulation"
            role="img"
            aria-label={`Grade Pontos e Caixas ${gameState.rows} por ${gameState.cols}`}
          >
            {/* Caixas preenchidas */}
            {Array.from({ length: gameState.rows }, (_, r) =>
              Array.from({ length: gameState.cols }, (_, c) => {
                const idx = r * gameState.cols + c;
                const owner = gameState.boxes[idx];
                if (owner === 0) return null;
                const x = BOARD_PAD + c * CELL_SIZE;
                const y = BOARD_PAD + r * CELL_SIZE;
                const label = owner === 1 ? (mode === '1p' ? 'EU' : 'J1') : mode === '1p' ? 'IA' : 'J2';
                return (
                  <g key={`box-${idx}`}>
                    <rect
                      x={x + 5}
                      y={y + 5}
                      width={CELL_SIZE - 10}
                      height={CELL_SIZE - 10}
                      rx={10}
                      fill={playerBoxFill(owner)}
                      stroke={lastBoxSet.has(idx) ? playerLineColor(owner) : 'none'}
                      strokeWidth={lastBoxSet.has(idx) ? 2.5 : 0}
                    />
                    <text
                      x={x + CELL_SIZE / 2}
                      y={y + CELL_SIZE / 2 + 1}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fontSize="16"
                      fontWeight="900"
                      fill={playerLineColor(owner)}
                    >
                      {label}
                    </text>
                  </g>
                );
              }),
            )}

            {/* Guias sutis das arestas abertas + arestas traçadas */}
            {Array.from({ length: gameState.rows + 1 }, (_, r) =>
              Array.from({ length: gameState.cols }, (_, c) => {
                const edge: DotsEdge = { kind: 'h', row: r, col: c };
                const k = edgeKey(edge);
                const owner = gameState.hEdges[hEdgeIndex(r, c, gameState.cols)];
                const isLast = k === lastEdgeKey;
                const isHover = k === hoveredKey && owner === 0;
                const x1 = BOARD_PAD + c * CELL_SIZE;
                const x2 = x1 + CELL_SIZE;
                const y = BOARD_PAD + r * CELL_SIZE;

                return (
                  <g key={k}>
                    {/* Linha guia tracejada ou preenchida */}
                    <line
                      x1={x1 + 6}
                      y1={y}
                      x2={x2 - 6}
                      y2={y}
                      stroke={
                        owner !== 0
                          ? playerLineColor(owner)
                          : isHover
                            ? gameState.turn === 1
                              ? '#0284C7'
                              : '#EA580C'
                            : 'rgba(148, 163, 184, 0.45)'
                      }
                      strokeWidth={owner !== 0 ? (isLast ? 10 : 8) : isHover ? 7 : 3}
                      strokeDasharray={owner === 0 && !isHover ? '5 7' : undefined}
                      strokeLinecap="round"
                      opacity={isHover ? 0.6 : 1}
                    />
                    {/* Hitbox invisível ampla para toque confortável no mobile */}
                    <line
                      x1={x1 + 6}
                      y1={y}
                      x2={x2 - 6}
                      y2={y}
                      stroke="transparent"
                      strokeWidth={HIT_STROKE}
                      className={owner === 0 && !aiThinking && !gameState.finished ? 'cursor-pointer' : ''}
                      onPointerEnter={(e) => {
                        if (e.pointerType !== 'touch' && owner === 0) setHoveredKey(k);
                      }}
                      onPointerLeave={() => setHoveredKey(null)}
                      onClick={() => handleEdgeTap(edge)}
                    />
                  </g>
                );
              }),
            )}

            {Array.from({ length: gameState.rows }, (_, r) =>
              Array.from({ length: gameState.cols + 1 }, (_, c) => {
                const edge: DotsEdge = { kind: 'v', row: r, col: c };
                const k = edgeKey(edge);
                const owner = gameState.vEdges[vEdgeIndex(r, c, gameState.cols)];
                const isLast = k === lastEdgeKey;
                const isHover = k === hoveredKey && owner === 0;
                const x = BOARD_PAD + c * CELL_SIZE;
                const y1 = BOARD_PAD + r * CELL_SIZE;
                const y2 = y1 + CELL_SIZE;

                return (
                  <g key={k}>
                    <line
                      x1={x}
                      y1={y1 + 6}
                      x2={x}
                      y2={y2 - 6}
                      stroke={
                        owner !== 0
                          ? playerLineColor(owner)
                          : isHover
                            ? gameState.turn === 1
                              ? '#0284C7'
                              : '#EA580C'
                            : 'rgba(148, 163, 184, 0.45)'
                      }
                      strokeWidth={owner !== 0 ? (isLast ? 10 : 8) : isHover ? 7 : 3}
                      strokeDasharray={owner === 0 && !isHover ? '5 7' : undefined}
                      strokeLinecap="round"
                      opacity={isHover ? 0.6 : 1}
                    />
                    <line
                      x1={x}
                      y1={y1 + 6}
                      x2={x}
                      y2={y2 - 6}
                      stroke="transparent"
                      strokeWidth={HIT_STROKE}
                      className={owner === 0 && !aiThinking && !gameState.finished ? 'cursor-pointer' : ''}
                      onPointerEnter={(e) => {
                        if (e.pointerType !== 'touch' && owner === 0) setHoveredKey(k);
                      }}
                      onPointerLeave={() => setHoveredKey(null)}
                      onClick={() => handleEdgeTap(edge)}
                    />
                  </g>
                );
              }),
            )}

            {/* Pontos (vértices) por cima das arestas sem interceptar toques */}
            {Array.from({ length: gameState.rows + 1 }, (_, r) =>
              Array.from({ length: gameState.cols + 1 }, (_, c) => (
                <circle
                  key={`dot-${r}-${c}`}
                  cx={BOARD_PAD + c * CELL_SIZE}
                  cy={BOARD_PAD + r * CELL_SIZE}
                  r={7.5}
                  fill="#1E293B"
                  stroke="#F8FAFC"
                  strokeWidth={2.5}
                  className="pointer-events-none"
                />
              )),
            )}
          </svg>
        </div>

        {/* Rodapé */}
        <div className="flex w-full max-w-md items-center justify-between gap-2 px-1">
          <p className="milkfed-text-secondary text-[13px] font-semibold">
            Feche o 4º lado de uma caixa para pontuar e jogar outra vez.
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
        gameTitle="Pontos e Caixas"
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
          { label: mode === '1p' ? 'Suas Caixas' : 'J1', value: gameState.scores.p1 },
          { label: mode === '1p' ? 'IA' : 'J2', value: gameState.scores.p2 },
          { label: 'Grade', value: `${gameState.rows}×${gameState.cols}` },
          { label: 'Arestas', value: gameState.movesCount },
        ]}
        onNextLevel={mode === '1p' && result?.won ? handleRestart : undefined}
        onRetry={handleRestart}
        onBackToMenu={onBack}
      />
    </GameBackdrop>
  );
}
