import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { BellRing, Layers, RefreshCcw, RefreshCw, SkipForward, Sparkles } from 'lucide-react';
import { getDifficultyLabelForGame, type Difficulty } from '../../types/game';
import { useGameStore } from '../../store/useGameStore';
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
  BASE_COLORS,
  callLastCard,
  cancelWildColorSelection,
  canPlayColorCard,
  chooseBotColorMove,
  COLOR_LABELS_PT,
  createColorCardsGame,
  drawColorCard,
  getCardDisplaySymbol,
  getPlayableCardIds,
  getTopDiscardCard,
  passTurnAfterDraw,
  penalizeMissedLastCard,
  playColorCard,
  selectWildColor,
  type BaseCardColor,
  type CardColor,
  type ColorCard,
  type ColorCardsState,
} from './engine';

interface ColorCardsGameProps {
  difficulty: Difficulty;
  onBack: () => void;
}

const COLOR_STYLES: Record<
  CardColor,
  {
    bg: string;
    border: string;
    pill: string;
    glow: string;
    accentText: string;
  }
> = {
  red: {
    bg: 'bg-gradient-to-br from-[#EF4444] via-[#DC2626] to-[#991B1B]',
    border: 'border-rose-200',
    pill: 'bg-rose-600 text-white border-rose-300',
    glow: 'shadow-[0_0_24px_rgba(239,68,68,0.5)]',
    accentText: 'text-rose-600',
  },
  blue: {
    bg: 'bg-gradient-to-br from-[#3B82F6] via-[#2563EB] to-[#1E3A8A]',
    border: 'border-sky-200',
    pill: 'bg-blue-600 text-white border-sky-300',
    glow: 'shadow-[0_0_24px_rgba(59,130,246,0.5)]',
    accentText: 'text-blue-600',
  },
  green: {
    bg: 'bg-gradient-to-br from-[#22C55E] via-[#16A34A] to-[#14532D]',
    border: 'border-emerald-200',
    pill: 'bg-emerald-600 text-white border-emerald-300',
    glow: 'shadow-[0_0_24px_rgba(34,197,94,0.5)]',
    accentText: 'text-emerald-600',
  },
  yellow: {
    bg: 'bg-gradient-to-br from-[#FACC15] via-[#EAB308] to-[#A16207]',
    border: 'border-amber-100',
    pill: 'bg-amber-400 text-slate-950 border-amber-100',
    glow: 'shadow-[0_0_24px_rgba(250,204,21,0.55)]',
    accentText: 'text-amber-600',
  },
  wild: {
    bg: 'bg-gradient-to-br from-[#334155] via-[#0F172A] to-[#020617]',
    border: 'border-amber-200',
    pill: 'bg-slate-900 text-white border-white/40',
    glow: 'shadow-[0_0_24px_rgba(168,85,247,0.45)]',
    accentText: 'text-slate-900',
  },
};

function ColorCardTile({
  card,
  size = 'md',
  playable = false,
  dimmed = false,
  onClick,
}: {
  card: ColorCard;
  size?: 'md' | 'lg';
  playable?: boolean;
  dimmed?: boolean;
  onClick?: () => void;
}) {
  const style = COLOR_STYLES[card.color];
  const symbol = getCardDisplaySymbol(card.value);
  const isWild = card.color === 'wild';
  const sizeClass =
    size === 'lg'
      ? 'h-32 w-[88px] sm:h-36 sm:w-[100px] rounded-2xl p-1.5'
      : 'h-26 w-[70px] sm:h-30 sm:w-[82px] rounded-2xl p-1.5';

  const body = (
    <div
      className={`relative flex shrink-0 flex-col items-center justify-center border-[3px] border-white shadow-lg transition-all select-none ${sizeClass} ${style.bg} ${
        playable
          ? 'ring-2 ring-amber-300 shadow-[0_10px_22px_rgba(0,0,0,0.45)]'
          : ''
      } ${dimmed ? 'opacity-50 saturate-75' : 'opacity-100'}`}
    >
      {/* Brilho oval inclinado original */}
      <div className="pointer-events-none absolute inset-1.5 overflow-hidden rounded-xl border border-white/30">
        <div className="absolute -inset-2 rotate-[-24deg] rounded-[50%] bg-white/15" />
      </div>

      {/* Cantos */}
      <span className="pointer-events-none absolute top-1 left-1.5 text-[13px] leading-none font-black text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.75)] sm:text-sm">
        {symbol}
      </span>
      <span className="pointer-events-none absolute right-1.5 bottom-1 rotate-180 text-[13px] leading-none font-black text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.75)] sm:text-sm">
        {symbol}
      </span>

      {/* Centro */}
      {isWild ? (
        <div className="relative z-10 flex flex-col items-center justify-center">
          <div className="grid h-10 w-10 grid-cols-2 overflow-hidden rounded-full border-2 border-white shadow-md sm:h-11 sm:w-11">
            <span className="bg-rose-500" />
            <span className="bg-blue-500" />
            <span className="bg-amber-400" />
            <span className="bg-emerald-500" />
          </div>
          <span className="mt-0.5 rounded-full bg-black/75 px-1.5 py-0.5 text-[13px] leading-none font-black text-white">
            {card.value === 'wild4' ? '+4' : 'COR'}
          </span>
        </div>
      ) : (
        <span
          className={`relative z-10 font-black tracking-tight text-white drop-shadow-[0_3px_4px_rgba(0,0,0,0.55)] ${
            symbol.length > 1 ? 'text-2xl sm:text-3xl' : 'text-3xl sm:text-4xl'
          }`}
        >
          {symbol}
        </span>
      )}
    </div>
  );

  if (onClick) {
    return (
      <motion.button
        type="button"
        disabled={!playable}
        whileHover={playable ? { y: -12, scale: 1.06 } : undefined}
        whileTap={playable ? { scale: 0.94 } : undefined}
        animate={{ y: playable ? -8 : 0 }}
        transition={{ type: 'spring', stiffness: 380, damping: 24 }}
        onClick={onClick}
        className={`shrink-0 focus:outline-none ${playable ? 'cursor-pointer' : 'cursor-default'}`}
      >
        {body}
      </motion.button>
    );
  }
  return body;
}

export function ColorCardsGame({ difficulty, onBack }: ColorCardsGameProps) {
  const { progress, completeLevel, recordDefeat } = useGameStore();
  const currentLevel = progress.colorcards[difficulty].level;
  const sessionKey = buildSessionKey('colorcards', difficulty);

  const [state, setState] = useState<ColorCardsState>(() => {
    const saved = loadGameSession<ColorCardsState>(sessionKey);
    if (saved && saved.phase !== 'finished' && Array.isArray(saved.players) && saved.players.length >= 2) {
      return saved;
    }
    return createColorCardsGame(difficulty, currentLevel);
  });
  const [pauseOverlay, setPauseOverlay] = useState<PauseOverlayMode>('none');
  const [result, setResult] = useState<{ won: boolean; stars: number } | null>(null);
  const recordedEndRef = useRef(false);

  const isPaused = pauseOverlay !== 'none';

  useEffect(() => {
    audioEngine.setPaused(isPaused);
    return () => audioEngine.setPaused(false);
  }, [isPaused]);

  // Persistência automática
  useEffect(() => {
    if (state.phase === 'finished' || result) {
      clearGameSession(sessionKey);
      return;
    }
    saveGameSession<ColorCardsState>(sessionKey, state);
  }, [state, result, sessionKey]);

  // Registra vitória/derrota
  useEffect(() => {
    if (state.phase !== 'finished' || state.winnerIndex === null || recordedEndRef.current) return;
    recordedEndRef.current = true;

    const humanWon = state.players[state.winnerIndex]?.isHuman ?? false;
    if (humanWon) {
      const oppCards = state.players
        .filter((p) => !p.isHuman)
        .reduce((sum, p) => sum + p.hand.length, 0);
      const stars = oppCards >= 12 ? 3 : oppCards >= 6 ? 2 : 1;
      const score = 300 + oppCards * 25 + Math.max(0, 60 - state.turnsPlayed) * 5;
      completeLevel('colorcards', difficulty, stars, score);
      playFeel('victory');
      setResult({ won: true, stars });
    } else {
      recordDefeat();
      audioEngine.playDefeat();
      setResult({ won: false, stars: 0 });
    }
  }, [
    state.phase,
    state.winnerIndex,
    state.players,
    state.turnsPlayed,
    completeLevel,
    recordDefeat,
    difficulty,
  ]);

  // Turno automático dos Bots (também aplica penalidade se o humano esqueceu de gritar ÚLTIMA!)
  useEffect(() => {
    if (isPaused || state.phase !== 'playing') return;
    const activePlayer = state.players[state.currentTurn];
    if (!activePlayer || activePlayer.isHuman) return;

    // Dá um respiro extra se o humano estiver vulnerável para conseguir apertar ÚLTIMA!
    const delayMs = state.vulnerableLastCardIndex === 0 ? 1850 : 900;

    const timer = window.setTimeout(() => {
      setState((prev) => {
        if (prev.phase !== 'playing') return prev;
        let working = prev;

        // Se o humano esqueceu de gritar ÚLTIMA! antes de o bot jogar, leva +2!
        if (working.vulnerableLastCardIndex === 0) {
          playFeel('error');
          working = penalizeMissedLastCard(working, 0);
        }

        const currentBot = working.players[working.currentTurn];
        if (!currentBot || currentBot.isHuman) return working;

        const move = chooseBotColorMove(working);
        if (move.type === 'play') {
          if (move.shouldCallLastCard) {
            working = callLastCard(working, working.currentTurn);
          }
          playFeel('drop');
          return playColorCard(working, working.currentTurn, move.cardId, move.chosenColor);
        }

        // Bot compra carta; se for jogável, joga na sequência!
        const drawRes = drawColorCard(working, working.currentTurn);
        playFeel('tap');
        if (drawRes.drawnPlayable && drawRes.drawnCard) {
          const botState = drawRes.state;
          const postMove = chooseBotColorMove(botState);
          if (postMove.type === 'play') {
            let afterCall = botState;
            if (postMove.shouldCallLastCard) {
              afterCall = callLastCard(afterCall, afterCall.currentTurn);
            }
            return playColorCard(
              afterCall,
              afterCall.currentTurn,
              postMove.cardId,
              postMove.chosenColor,
            );
          }
          return passTurnAfterDraw(botState);
        }
        return drawRes.state;
      });
    }, delayMs);

    return () => window.clearTimeout(timer);
  }, [state, isPaused]);

  const startNewMatch = useCallback(
    (levelOverride?: number) => {
      recordedEndRef.current = false;
      clearGameSession(sessionKey);
      setResult(null);
      setPauseOverlay('none');
      const lvl = levelOverride ?? progress.colorcards[difficulty].level;
      const salt = Math.floor(Math.random() * 1_000_000);
      setState(createColorCardsGame(difficulty, lvl, (lvl * 6547 + salt) >>> 0));
    },
    [difficulty, progress.colorcards, sessionKey],
  );

  const human = state.players[0];
  const bots = state.players.slice(1);
  const topCard = getTopDiscardCard(state);
  const isHumanTurn = state.phase === 'playing' && state.currentTurn === 0;

  const playableIds = useMemo(() => {
    if (!isHumanTurn || !human) return new Set<string>();
    return new Set(getPlayableCardIds(human.hand, topCard, state.activeColor));
  }, [isHumanTurn, human, topCard, state.activeColor]);

  const humanHasPlayable = playableIds.size > 0;

  // Ordena mão visualmente por cor e valor para facilitar a leitura
  const sortedHumanHand = useMemo(() => {
    const colorOrder: Record<CardColor, number> = {
      red: 0,
      yellow: 1,
      green: 2,
      blue: 3,
      wild: 4,
    };
    return [...(human?.hand ?? [])].sort((a, b) => {
      const cDiff = colorOrder[a.color] - colorOrder[b.color];
      if (cDiff !== 0) return cDiff;
      return a.value.localeCompare(b.value);
    });
  }, [human?.hand]);

  const handlePlayHumanCard = useCallback(
    (card: ColorCard) => {
      if (isPaused || !isHumanTurn) return;
      if (!canPlayColorCard(card, topCard, state.activeColor)) return;
      playFeel(card.color === 'wild' || card.value === 'draw2' ? 'combo' : 'drop');
      setState((prev) => playColorCard(prev, 0, card.id));
    },
    [isPaused, isHumanTurn, topCard, state.activeColor],
  );

  const handleDrawClick = useCallback(() => {
    if (isPaused || !isHumanTurn || state.hasDrawnThisTurn) return;
    playFeel('tap');
    setState((prev) => drawColorCard(prev, 0).state);
  }, [isPaused, isHumanTurn, state.hasDrawnThisTurn]);

  const handlePassAfterDraw = useCallback(() => {
    if (isPaused || !isHumanTurn || !state.hasDrawnThisTurn) return;
    playFeel('tap');
    setState((prev) => passTurnAfterDraw(prev));
  }, [isPaused, isHumanTurn, state.hasDrawnThisTurn]);

  const handleSelectWildColor = useCallback(
    (color: BaseCardColor) => {
      if (isPaused || state.phase !== 'choosing_color') return;
      playFeel('combo');
      setState((prev) => selectWildColor(prev, color));
    },
    [isPaused, state.phase],
  );

  const handleCallLastCard = useCallback(() => {
    if (isPaused || !human) return;
    playFeel('combo');
    setState((prev) => callLastCard(prev, 0));
  }, [isPaused, human]);

  const handleCatchBot = useCallback(
    (botIndex: number) => {
      if (isPaused) return;
      playFeel('combo');
      setState((prev) => penalizeMissedLastCard(prev, botIndex));
    },
    [isPaused],
  );

  const handleConfirmSurrender = useCallback(() => {
    setPauseOverlay('none');
    clearGameSession(sessionKey);
    recordDefeat();
    onBack();
  }, [onBack, recordDefeat, sessionKey]);

  const showLastCardButton =
    state.phase !== 'finished' &&
    human &&
    ((human.hand.length === 2 && isHumanTurn && !human.calledLastCard) ||
      state.vulnerableLastCardIndex === 0);

  const activeColorStyle = COLOR_STYLES[state.activeColor];

  return (
    <div className="relative flex h-[100dvh] w-full flex-col overflow-hidden bg-slate-950">
      <GameHud
        title="Cores & Números"
        levelLabel={`${bots.length} Bot${bots.length > 1 ? 's' : ''} • Monte ${state.drawPile.length}`}
        difficulty={difficulty}
        difficultyLabelOverride={getDifficultyLabelForGame('colorcards', difficulty)}
        paused={isPaused}
        onBack={onBack}
        onPause={() => setPauseOverlay((m) => (m === 'paused' ? 'none' : 'paused'))}
        onSurrender={() => setPauseOverlay('confirm_surrender')}
        onRestart={() => startNewMatch()}
      />

      <main className="relative flex min-h-0 flex-1 flex-col items-center justify-between overflow-hidden bg-[radial-gradient(ellipse_at_top,#1e293b_0%,#0f172a_55%,#020617_100%)] px-2.5 py-2 sm:px-4 sm:py-3">
        <div className="relative flex h-full w-full max-w-2xl flex-col justify-between gap-2">
          {/* Bots no Topo */}
          <div className="flex items-stretch justify-center gap-2">
            {bots.map((bot, idx) => {
              const playerIdx = idx + 1;
              const isTurn = state.currentTurn === playerIdx && state.phase === 'playing';
              const isVulnerable = state.vulnerableLastCardIndex === playerIdx;
              return (
                <div
                  key={bot.id}
                  className={`relative flex min-w-0 flex-1 flex-col items-center rounded-2xl border px-2 py-2 transition-all ${
                    isTurn
                      ? 'border-amber-300 bg-slate-800/95 shadow-[0_0_18px_rgba(251,191,36,0.35)]'
                      : 'border-white/10 bg-slate-900/75'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-1.5">
                    <span className="text-lg">{bot.avatarEmoji}</span>
                    <span className="truncate text-[13px] font-black text-white sm:text-sm">{bot.name}</span>
                  </div>
                  <div className="mt-1 flex items-center gap-1">
                    <span
                      className={`rounded-full px-2 py-0.5 font-mono text-[13px] font-black ${
                        bot.hand.length === 1
                          ? 'bg-rose-500 text-white animate-pulse'
                          : 'bg-white/15 text-slate-100'
                      }`}
                    >
                      {bot.hand.length} carta{bot.hand.length !== 1 ? 's' : ''}
                    </span>
                  </div>
                  {bot.hand.length === 1 && bot.calledLastCard && (
                    <span className="mt-1 rounded-full bg-amber-400 px-2 py-0.5 text-[13px] font-black text-slate-950">
                      ÚLTIMA!
                    </span>
                  )}
                  {isVulnerable && (
                    <button
                      type="button"
                      onClick={() => handleCatchBot(playerIdx)}
                      className="mt-1 flex min-h-[44px] items-center justify-center rounded-full bg-rose-500 px-3 py-1 text-[13px] font-black text-white shadow-sm animate-bounce"
                    >
                      PEGAR! (+2)
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {/* Mesa Central: Direção + Monte + Descarte + Cor Ativa */}
          <div className="relative my-auto flex flex-col items-center justify-center gap-3 py-1">
            {/* Indicador de Direção e Cor Ativa */}
            <div className="flex flex-wrap items-center justify-center gap-2">
              <div className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-slate-900/80 px-3 py-1 text-[13px] font-extrabold text-slate-100">
                {state.direction === 1 ? (
                  <RefreshCw className="h-3.5 w-3.5 text-sky-400" />
                ) : (
                  <RefreshCcw className="h-3.5 w-3.5 text-amber-400" />
                )}
                <span>{state.direction === 1 ? 'Horário' : 'Anti-horário'}</span>
              </div>

              <div
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[13px] font-black shadow-xs ${activeColorStyle.pill}`}
              >
                <span>Cor ativa: {COLOR_LABELS_PT[state.activeColor]}</span>
              </div>
            </div>

            {/* Monte + Descarte */}
            <div className="flex items-center justify-center gap-6 sm:gap-10">
              {/* Monte de Compra */}
              <div className="flex flex-col items-center gap-1.5">
                <motion.button
                  type="button"
                  disabled={!isHumanTurn || state.hasDrawnThisTurn}
                  whileHover={isHumanTurn && !state.hasDrawnThisTurn ? { scale: 1.05 } : undefined}
                  whileTap={isHumanTurn && !state.hasDrawnThisTurn ? { scale: 0.94 } : undefined}
                  onClick={handleDrawClick}
                  className={`relative flex h-32 w-[88px] flex-col items-center justify-center rounded-2xl border-[3px] border-white bg-gradient-to-br from-slate-700 via-slate-900 to-black shadow-xl transition-all sm:h-36 sm:w-[100px] ${
                    isHumanTurn && !humanHasPlayable && !state.hasDrawnThisTurn
                      ? 'ring-4 ring-amber-400 animate-pulse cursor-pointer'
                      : isHumanTurn && !state.hasDrawnThisTurn
                        ? 'cursor-pointer hover:ring-2 hover:ring-sky-300'
                        : 'opacity-80 cursor-default'
                  }`}
                >
                  <div className="grid h-10 w-10 grid-cols-2 overflow-hidden rounded-full border-2 border-white/80">
                    <span className="bg-rose-500" />
                    <span className="bg-blue-500" />
                    <span className="bg-amber-400" />
                    <span className="bg-emerald-500" />
                  </div>
                  <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-white/15 px-2 py-0.5 text-[13px] font-black text-white">
                    <Layers className="h-3.5 w-3.5" />
                    {state.drawPile.length}
                  </span>
                </motion.button>
                <span className="text-[13px] font-extrabold text-slate-200">
                  {isHumanTurn && !humanHasPlayable && !state.hasDrawnThisTurn
                    ? 'Toque p/ Comprar!'
                    : 'Comprar'}
                </span>
              </div>

              {/* Pilha de Descarte */}
              <div className="flex flex-col items-center gap-1.5">
                <div className={`rounded-3xl p-1 ${activeColorStyle.glow}`}>
                  <AnimatePresence mode="popLayout">
                    <motion.div
                      key={topCard.id}
                      initial={{ scale: 0.72, rotate: -10, opacity: 0 }}
                      animate={{ scale: 1, rotate: 0, opacity: 1 }}
                      transition={{ type: 'spring', stiffness: 380, damping: 24 }}
                    >
                      <ColorCardTile card={topCard} size="lg" />
                    </motion.div>
                  </AnimatePresence>
                </div>
                <span className="text-[13px] font-extrabold text-slate-200">Mesa</span>
              </div>
            </div>

            {/* Banner + Feed de última jogada */}
            <div className="flex min-h-12 flex-col items-center justify-center gap-1 text-center">
              <AnimatePresence mode="wait">
                {state.bannerText && (
                  <motion.div
                    key={`${state.turnsPlayed}-${state.bannerText}`}
                    initial={{ scale: 0.75, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 px-3.5 py-1 text-[15px] font-extrabold text-white shadow-md"
                  >
                    <Sparkles className="h-4 w-4" />
                    <span>{state.bannerText}</span>
                  </motion.div>
                )}
              </AnimatePresence>
              <p className="max-w-md text-sm font-extrabold text-slate-100 sm:text-[15px]">
                {state.lastActionText}
              </p>
            </div>
          </div>

          {/* Botões Táteis: ÚLTIMA! e Passar Vez */}
          <div className="flex min-h-11 items-center justify-center gap-2.5">
            {showLastCardButton && (
              <motion.button
                type="button"
                initial={{ scale: 0.8 }}
                animate={{ scale: [1, 1.08, 1] }}
                transition={{ repeat: Infinity, duration: 0.9 }}
                onClick={handleCallLastCard}
                className="arcade-btn-3d inline-flex items-center gap-2 rounded-2xl border-b-rose-800 bg-gradient-to-r from-amber-400 via-orange-500 to-rose-600 px-5 py-2.5 text-sm font-black tracking-wide text-white shadow-lg"
              >
                <BellRing className="h-4 w-4" />
                <span>ÚLTIMA! (UNO)</span>
              </motion.button>
            )}

            {isHumanTurn && state.hasDrawnThisTurn && (
              <button
                type="button"
                onClick={handlePassAfterDraw}
                className="arcade-btn-3d inline-flex min-h-[44px] items-center gap-1.5 rounded-2xl border-b-slate-800 bg-slate-600 px-4 py-2 text-[13px] font-black text-white shadow-md sm:text-sm"
              >
                <SkipForward className="h-4 w-4" />
                <span>Passar Vez</span>
              </button>
            )}

            {!showLastCardButton && !(isHumanTurn && state.hasDrawnThisTurn) && (
              <div
                className={`rounded-full px-3.5 py-1 text-sm font-extrabold ${
                  isHumanTurn
                    ? 'bg-emerald-500/25 text-emerald-300 ring-1 ring-emerald-400/50'
                    : 'bg-white/10 text-slate-300'
                }`}
              >
                {isHumanTurn
                  ? humanHasPlayable
                    ? `Sua vez • ${playableIds.size} jogável${playableIds.size > 1 ? 'is' : ''}`
                    : 'Sem jogada — toque no Monte para comprar'
                  : `Vez de ${state.players[state.currentTurn]?.name ?? 'Bot'}...`}
              </div>
            )}
          </div>

          {/* Mão do Jogador */}
          <div className="pb-safe relative flex w-full flex-col rounded-3xl border border-white/10 bg-slate-900/75 px-2 pt-3 pb-2 backdrop-blur-xs">
            <div className="mb-1 flex flex-wrap items-center justify-between gap-1 px-2 text-[13px] font-extrabold text-slate-200">
              <span>Sua Mão ({human?.hand.length ?? 0})</span>
              {human?.calledLastCard && (
                <span className="rounded-full bg-amber-400 px-2 py-0.5 text-[13px] font-black text-slate-950">
                  ÚLTIMA AVISADA!
                </span>
              )}
            </div>

            <div className="no-scrollbar flex items-end gap-1.5 overflow-x-auto px-2 pt-3 pb-1 sm:justify-center sm:gap-2">
              {sortedHumanHand.map((card) => {
                const canPlay = isHumanTurn && playableIds.has(card.id);
                return (
                  <ColorCardTile
                    key={card.id}
                    card={card}
                    playable={canPlay}
                    dimmed={isHumanTurn && !canPlay}
                    onClick={() => handlePlayHumanCard(card)}
                  />
                );
              })}
            </div>
          </div>
        </div>

        {/* Seletor Tátil de Cor para Curinga / +4 */}
        <AnimatePresence>
          {state.phase === 'choosing_color' && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
            >
              <motion.div
                initial={{ scale: 0.88, y: 16 }}
                animate={{ scale: 1, y: 0 }}
                exit={{ scale: 0.9, opacity: 0 }}
                className="w-full max-w-xs rounded-3xl border border-white/20 bg-slate-900 p-5 text-center shadow-2xl"
              >
                <h2 className="text-xl font-black text-white">Escolha a Nova Cor</h2>
                <p className="mt-1 text-[13px] font-semibold text-slate-200">
                  Toque na cor que vai dominar a mesa
                </p>

                <div className="mt-4 grid grid-cols-2 gap-3">
                  {BASE_COLORS.map((color) => (
                    <button
                      key={color}
                      type="button"
                      onClick={() => handleSelectWildColor(color)}
                      className={`arcade-btn-3d flex h-20 flex-col items-center justify-center rounded-2xl border-2 border-white/60 text-sm font-black shadow-lg ${
                        COLOR_STYLES[color].bg
                      } ${color === 'yellow' ? 'text-slate-950' : 'text-white'}`}
                    >
                      <span>{COLOR_LABELS_PT[color]}</span>
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    playFeel('tap');
                    setState((prev) => cancelWildColorSelection(prev));
                  }}
                  className="mt-4 min-h-[44px] w-full rounded-2xl border border-white/15 bg-white/10 py-2.5 text-sm font-extrabold text-slate-100 hover:bg-white/15"
                >
                  Cancelar
                </button>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      <GamePauseModal
        mode={pauseOverlay}
        gameTitle="Cores & Números"
        onResume={() => setPauseOverlay('none')}
        onRestart={() => startNewMatch()}
        onRequestSurrender={() => setPauseOverlay('confirm_surrender')}
        onConfirmSurrender={handleConfirmSurrender}
      />

      <GameResultModal
        open={Boolean(result)}
        won={Boolean(result?.won)}
        title={result?.won ? 'Você Bateu!' : `${state.players[state.winnerIndex ?? 1]?.name ?? 'Bot'} Bateu!`}
        subtitle={
          result?.won
            ? 'Você zerou a mão com maestria e venceu a mesa!'
            : 'Um bot zerou as cartas antes. Tente novamente!'
        }
        stars={result?.stars ?? 0}
        stats={[
          { label: 'Turnos Jogados', value: state.turnsPlayed },
          { label: 'Bots na Mesa', value: bots.length },
          { label: 'Suas Cartas', value: human?.hand.length ?? 0 },
          { label: 'Monte Restante', value: state.drawPile.length },
        ]}
        onNextLevel={
          result?.won ? () => startNewMatch(progress.colorcards[difficulty].level) : undefined
        }
        onRetry={() => startNewMatch()}
        onBackToMenu={onBack}
      />
    </div>
  );
}
