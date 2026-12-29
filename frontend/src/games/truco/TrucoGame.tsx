import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Crown, Flame, ShieldAlert, Sparkles, Trophy, Zap } from 'lucide-react';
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
import type { PlayingCardData } from '../shared/cardEngine';
import {
  canRaiseStake,
  createTrucoGame,
  dealNextHand,
  decideBotBetResponse,
  decideBotMaoDe11,
  decideBotTurnAction,
  getCardImageUrl,
  getManilhaSuitLabel,
  getNextStake,
  getRankLabel,
  getStakeCallLabel,
  getSuitSymbol,
  isManilha,
  playTrucoCard,
  requestTrucoRaise,
  resolveMaoDe11,
  respondToTrucoBet,
  TRUCO_TARGET_SCORE,
  type TrucoRoundWinner,
  type TrucoState,
} from './engine';

interface TrucoGameProps {
  difficulty: Difficulty;
  onBack: () => void;
}

function TrucoCardBack({
  compact = false,
  blindLabel = false,
}: {
  compact?: boolean;
  blindLabel?: boolean;
}) {
  return (
    <div
      className={`relative overflow-hidden rounded-xl border border-amber-300/70 bg-gradient-to-br from-[#1E3A8A] via-[#172554] to-[#0F172A] p-1 shadow-lg select-none ${
        compact ? 'h-16 w-11 sm:h-20 sm:w-14' : 'h-28 w-20 sm:h-32 sm:w-24'
      }`}
    >
      <div className="flex h-full w-full flex-col items-center justify-center rounded-lg border border-amber-200/50 bg-[radial-gradient(circle_at_center,rgba(251,191,36,0.22),transparent_70%)]">
        <span className="text-amber-300/90 text-sm sm:text-lg font-black">♦♣</span>
        {blindLabel && (
          <span className="mt-1 rounded bg-amber-400/95 px-1.5 py-0.5 text-xs leading-none font-black text-slate-950">
            CEGAS
          </span>
        )}
      </div>
    </div>
  );
}

function TrucoCardFace({
  card,
  manilha,
  size = 'md',
  selectable = false,
  onClick,
}: {
  card: PlayingCardData;
  manilha: boolean;
  size?: 'sm' | 'md' | 'lg';
  selectable?: boolean;
  onClick?: () => void;
}) {
  const sizeClass =
    size === 'sm'
      ? 'h-20 w-14 sm:h-24 sm:w-[68px]'
      : size === 'lg'
        ? 'h-30 w-[86px] sm:h-36 sm:w-[104px]'
        : 'h-26 w-[74px] sm:h-32 sm:w-[92px]';

  const content = (
    <div className="relative select-none">
      <div
        className={`relative overflow-hidden rounded-xl border-2 bg-white shadow-xl transition-all select-none ${sizeClass} ${
          manilha
            ? 'border-amber-400 ring-2 ring-amber-300/80 shadow-[0_0_20px_rgba(251,191,36,0.55)]'
            : 'border-slate-200/95'
        } ${
          selectable
            ? 'cursor-pointer hover:-translate-y-2 hover:shadow-2xl active:scale-95'
            : ''
        }`}
      >
        <img
          src={getCardImageUrl(card.suit, card.rank)}
          alt={`${getRankLabel(card.rank)}${getSuitSymbol(card.suit)}`}
          draggable={false}
          className="pointer-events-none h-full w-full object-fill"
        />
      </div>
      {manilha && (
        <div className="pointer-events-none absolute inset-x-0 -top-2.5 z-10 flex items-center justify-center">
          <span className="rounded-full bg-amber-400 px-2 py-0.5 text-xs leading-none font-black tracking-tight whitespace-nowrap text-slate-950 shadow-sm ring-1 ring-amber-200">
            {getManilhaSuitLabel(card.suit)}
          </span>
        </div>
      )}
    </div>
  );

  if (onClick) {
    return (
      <motion.button
        type="button"
        whileHover={selectable ? { y: -8, scale: 1.04 } : undefined}
        whileTap={selectable ? { scale: 0.94 } : undefined}
        onClick={onClick}
        className="relative focus:outline-none"
      >
        {content}
      </motion.button>
    );
  }
  return content;
}

function RoundDot({ winner, index }: { winner?: TrucoRoundWinner; index: number }) {
  const base = 'flex h-7 w-7 items-center justify-center rounded-full border text-[13px] leading-none font-black';
  if (winner === 'player') {
    return (
      <span className={`${base} border-emerald-300 bg-emerald-500 text-white shadow-xs`} title={`Rodada ${index + 1}: Você`}>
        ✓
      </span>
    );
  }
  if (winner === 'bot') {
    return (
      <span className={`${base} border-rose-300 bg-rose-500 text-white shadow-xs`} title={`Rodada ${index + 1}: Bot`}>
        ✕
      </span>
    );
  }
  if (winner === 'tie') {
    return (
      <span className={`${base} border-amber-300 bg-amber-400 text-slate-950 shadow-xs`} title={`Rodada ${index + 1}: Empache`}>
        =
      </span>
    );
  }
  return (
    <span className={`${base} border-white/25 bg-black/25 text-white/50`} title={`Rodada ${index + 1}`}>
      {index + 1}
    </span>
  );
}

export function TrucoGame({ difficulty, onBack }: TrucoGameProps) {
  const { progress, completeLevel, recordDefeat } = useGameStore();
  const currentLevel = progress.truco[difficulty].level;
  const sessionKey = buildSessionKey('truco', difficulty);

  const [state, setState] = useState<TrucoState>(() => {
    const saved = loadGameSession<TrucoState>(sessionKey);
    if (saved && !saved.matchWinner && Array.isArray(saved.playerHand)) {
      return saved;
    }
    return createTrucoGame(difficulty, currentLevel);
  });
  const [pauseOverlay, setPauseOverlay] = useState<PauseOverlayMode>('none');
  const [result, setResult] = useState<{ won: boolean; stars: number } | null>(null);
  const recordedMatchEndRef = useRef(false);

  const isPaused = pauseOverlay !== 'none';

  useEffect(() => {
    audioEngine.setPaused(isPaused);
    return () => audioEngine.setPaused(false);
  }, [isPaused]);

  // Persistência automática
  useEffect(() => {
    if (state.matchWinner || result) {
      clearGameSession(sessionKey);
      return;
    }
    saveGameSession<TrucoState>(sessionKey, state);
  }, [state, result, sessionKey]);

  // Registra vitória/derrota quando a partida fecha em 12 pontos
  useEffect(() => {
    if (!state.matchWinner || recordedMatchEndRef.current) return;
    recordedMatchEndRef.current = true;

    if (state.matchWinner === 'player') {
      const margin = state.playerScore - state.botScore;
      const stars = margin >= 7 ? 3 : margin >= 4 ? 2 : 1;
      const score = state.playerScore * 100 + margin * 40 + state.trucosWon * 75;
      completeLevel('truco', difficulty, stars, score);
      playFeel('victory');
      setResult({ won: true, stars });
    } else {
      recordDefeat();
      audioEngine.playDefeat();
      setResult({ won: false, stars: 0 });
    }
  }, [
    state.matchWinner,
    state.playerScore,
    state.botScore,
    state.trucosWon,
    completeLevel,
    recordDefeat,
    difficulty,
  ]);

  // Turno automático do Bot (jogar carta, pedir Truco, responder aposta ou decidir Mão de 11)
  useEffect(() => {
    if (isPaused || state.matchWinner) return;

    // 1. Mão de 11 do Bot
    if (state.phase === 'mao_de_11_decision' && state.specialHand === 'mao_de_11_bot') {
      const timer = window.setTimeout(() => {
        setState((prev) => {
          if (prev.phase !== 'mao_de_11_decision' || prev.specialHand !== 'mao_de_11_bot') {
            return prev;
          }
          const accept = decideBotMaoDe11(prev);
          playFeel(accept ? 'combo' : 'tap');
          return resolveMaoDe11(prev, accept);
        });
      }, 1250);
      return () => window.clearTimeout(timer);
    }

    // 2. Bot respondendo a um pedido de Truco/Seis/Nove/Doze do Jogador
    if (state.phase === 'awaiting_bet_response' && state.pendingBet?.by === 'player') {
      const timer = window.setTimeout(() => {
        setState((prev) => {
          if (prev.phase !== 'awaiting_bet_response' || prev.pendingBet?.by !== 'player') {
            return prev;
          }
          const decision = decideBotBetResponse(prev);
          if (decision === 'raise') playFeel('combo');
          else if (decision === 'accept') playFeel('select');
          else playFeel('tap');
          return respondToTrucoBet(prev, decision);
        });
      }, 950);
      return () => window.clearTimeout(timer);
    }

    // 3. Turno do Bot de jogar carta (ou gritar Truco!)
    if (state.phase === 'playing' && state.turn === 'bot') {
      const timer = window.setTimeout(() => {
        setState((prev) => {
          if (prev.phase !== 'playing' || prev.turn !== 'bot') return prev;
          const action = decideBotTurnAction(prev);
          if (action.type === 'raise') {
            playFeel('combo');
            return requestTrucoRaise(prev, 'bot');
          }
          const played = prev.botHand.find((c) => c.id === action.cardId);
          if (played && isManilha(played, prev.vira.rank)) {
            playFeel('combo');
          } else {
            playFeel('drop');
          }
          return playTrucoCard(prev, 'bot', action.cardId);
        });
      }, 850);
      return () => window.clearTimeout(timer);
    }

    // 4. Transição suave após fim de mão (se jogador não clicar antes)
    if (state.phase === 'hand_over') {
      const timer = window.setTimeout(() => {
        setState((prev) => (prev.phase === 'hand_over' ? dealNextHand(prev) : prev));
      }, 2200);
      return () => window.clearTimeout(timer);
    }

    return undefined;
  }, [state, isPaused]);

  const startNewMatch = useCallback(
    (levelOverride?: number) => {
      recordedMatchEndRef.current = false;
      clearGameSession(sessionKey);
      setResult(null);
      setPauseOverlay('none');
      const lvl = levelOverride ?? progress.truco[difficulty].level;
      const randomSalt = Math.floor(Math.random() * 1_000_000);
      setState(createTrucoGame(difficulty, lvl, (lvl * 7919 + randomSalt) >>> 0));
    },
    [difficulty, progress.truco, sessionKey],
  );

  const handlePlayerCardClick = useCallback(
    (card: PlayingCardData) => {
      if (isPaused || state.phase !== 'playing' || state.turn !== 'player') return;
      if (isManilha(card, state.vira.rank)) {
        playFeel('combo');
      } else {
        playFeel('drop');
      }
      setState((prev) => playTrucoCard(prev, 'player', card.id));
    },
    [isPaused, state.phase, state.turn, state.vira.rank],
  );

  const handlePlayerRaise = useCallback(() => {
    if (isPaused || !canRaiseStake(state, 'player')) return;
    playFeel('combo');
    setState((prev) => requestTrucoRaise(prev, 'player'));
  }, [isPaused, state]);

  const handlePlayerBetResponse = useCallback(
    (decision: 'accept' | 'fold' | 'raise') => {
      if (isPaused || state.phase !== 'awaiting_bet_response' || state.pendingBet?.by !== 'bot') {
        return;
      }
      playFeel(decision === 'fold' ? 'error' : 'combo');
      setState((prev) => respondToTrucoBet(prev, decision));
    },
    [isPaused, state.phase, state.pendingBet?.by],
  );

  const handlePlayerMaoDe11 = useCallback(
    (accept: boolean) => {
      if (isPaused || state.phase !== 'mao_de_11_decision' || state.specialHand !== 'mao_de_11_player') {
        return;
      }
      playFeel(accept ? 'combo' : 'tap');
      setState((prev) => resolveMaoDe11(prev, accept));
    },
    [isPaused, state.phase, state.specialHand],
  );

  const handleConfirmSurrender = useCallback(() => {
    setPauseOverlay('none');
    clearGameSession(sessionKey);
    recordDefeat();
    onBack();
  }, [onBack, recordDefeat, sessionKey]);

  const nextStakeForPlayer =
    state.phase === 'awaiting_bet_response' && state.pendingBet?.by === 'bot'
      ? getNextStake(state.pendingBet.toStake)
      : getNextStake(state.stake);
  const playerCanRaiseNow = canRaiseStake(state, 'player');
  const isPlayerTurnToPlay = state.phase === 'playing' && state.turn === 'player';
  const isMaoDeFerro = state.specialHand === 'mao_de_ferro';
  const latestTrickToShow =
    state.currentTrick.playerCard || state.currentTrick.botCard
      ? state.currentTrick
      : state.completedTricks[state.completedTricks.length - 1] ?? state.currentTrick;

  return (
    <div className="relative flex h-[100dvh] w-full flex-col overflow-hidden bg-[#1e120b]">
      <GameHud
        title="Truco Paulista"
        levelLabel={`Mão #${state.handNumber} • Alvo ${TRUCO_TARGET_SCORE} pts`}
        difficulty={difficulty}
        difficultyLabelOverride={getDifficultyLabelForGame('truco', difficulty)}
        paused={isPaused}
        onBack={onBack}
        onPause={() => setPauseOverlay((m) => (m === 'paused' ? 'none' : 'paused'))}
        onSurrender={() => setPauseOverlay('confirm_surrender')}
        onRestart={() => startNewMatch()}
      />

      {/* Mesa de Feltro & Madeira de Boteco */}
      <main className="relative flex min-h-0 flex-1 flex-col items-center justify-between overflow-hidden px-2.5 py-2 sm:px-4 sm:py-3">
        <div
          className="relative flex h-full w-full max-w-2xl flex-col justify-between overflow-hidden rounded-3xl border-[6px] border-[#5c3219] bg-[radial-gradient(ellipse_at_center,#176b43_0%,#0e4c2e_58%,#082e1c_100%)] p-2.5 shadow-[inset_0_0_45px_rgba(0,0,0,0.6),0_12px_32px_rgba(0,0,0,0.6)] sm:p-4"
        >
          {/* Moldura interna dourada sutil do feltro */}
          <div className="pointer-events-none absolute inset-2 rounded-2xl border border-amber-200/15" />

          {/* Placar 0–12 + Vale Pontos + Rodadas */}
          <div className="relative z-10 flex items-center justify-between gap-2 rounded-2xl border border-white/15 bg-black/35 px-3 py-2 backdrop-blur-xs">
            <div className="flex items-center gap-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/25 text-base font-black text-emerald-200 ring-1 ring-emerald-400/40">
                😎
              </div>
              <div>
                <div className="text-[13px] leading-tight font-extrabold tracking-wide text-emerald-200/90 uppercase">
                  Você
                </div>
                <div className="font-mono text-xl leading-none font-black text-white">
                  {state.playerScore}
                  <span className="text-[13px] font-bold text-white/60">/{TRUCO_TARGET_SCORE}</span>
                </div>
              </div>
            </div>

            <div className="flex flex-col items-center gap-1">
              <div
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[13px] font-black tracking-wide whitespace-nowrap shadow-xs ${
                  state.stake >= 3
                    ? 'bg-amber-400 text-slate-950 ring-2 ring-amber-200/80'
                    : 'bg-white/15 text-amber-100'
                }`}
              >
                <Flame className="h-3.5 w-3.5 shrink-0" />
                <span>
                  Vale {state.stake} pt{state.stake > 1 ? 's' : ''}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                {[0, 1, 2].map((idx) => (
                  <RoundDot key={idx} index={idx} winner={state.roundWinners[idx]} />
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2 text-right">
              <div>
                <div className="text-[13px] leading-tight font-extrabold tracking-wide text-rose-200/90 uppercase">
                  Bot
                </div>
                <div className="font-mono text-xl leading-none font-black text-white">
                  {state.botScore}
                  <span className="text-[13px] font-bold text-white/60">/{TRUCO_TARGET_SCORE}</span>
                </div>
              </div>
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-500/25 text-base font-black text-rose-200 ring-1 ring-rose-400/40">
                🤖
              </div>
            </div>
          </div>

          {/* Mão do Bot + Balão de Status */}
          <div className="relative z-10 flex flex-col items-center gap-1.5 pt-1">
            <div className="flex items-center justify-center -space-x-3">
              {state.botHand.map((card, idx) => (
                <motion.div
                  key={card.id}
                  initial={{ y: -12, opacity: 0 }}
                  animate={{ y: 0, opacity: 1, rotate: (idx - 1) * 5 }}
                >
                  <TrucoCardBack compact />
                </motion.div>
              ))}
              {state.botHand.length === 0 && (
                <span className="py-4 text-[13px] font-bold text-white/55">Sem cartas na mão</span>
              )}
            </div>
            <div className="min-h-6 text-center text-sm font-extrabold text-emerald-50">
              {state.phase === 'mao_de_11_decision' && state.specialHand === 'mao_de_11_bot'
                ? '🤖 Bot está avaliando as cartas da Mão de 11...'
                : state.phase === 'awaiting_bet_response' && state.pendingBet?.by === 'player'
                  ? `🤖 Bot pensando no ${getStakeCallLabel(state.pendingBet.toStake)}...`
                  : state.phase === 'playing' && state.turn === 'bot'
                    ? '🤖 Vez do Bot...'
                    : state.phase === 'playing' && state.turn === 'player'
                      ? isMaoDeFerro
                        ? '⚡ Mão de Ferro! Jogue uma carta às cegas!'
                        : '👉 Sua vez! Escolha uma carta ou peça Truco.'
                      : state.lastHandReason}
            </div>
          </div>

          {/* Centro da Mesa: Vira/Manilha + Cartas da Vaza + Banners */}
          <div className="relative z-10 my-auto flex w-full items-center justify-around gap-2 py-2">
            {/* Baralho + Vira */}
            <div className="flex flex-col items-center gap-1.5">
              <div className="relative flex items-center justify-center">
                <div className="absolute -left-2 top-1 opacity-75">
                  <TrucoCardBack compact />
                </div>
                <motion.div
                  key={state.vira.id}
                  initial={{ rotate: -14, scale: 0.85, opacity: 0 }}
                  animate={{ rotate: -8, scale: 1, opacity: 1 }}
                  className="relative z-10"
                >
                  <TrucoCardFace card={state.vira} manilha={false} size="sm" />
                </motion.div>
              </div>
              <div className="rounded-xl border border-amber-300/45 bg-black/50 px-2.5 py-1.5 text-center backdrop-blur-xs">
                <div className="text-[13px] leading-tight font-extrabold tracking-wide whitespace-nowrap text-amber-100 uppercase">
                  Vira {getRankLabel(state.vira.rank)}
                  {getSuitSymbol(state.vira.suit)}
                </div>
                <div className="flex items-center justify-center gap-1 text-sm font-extrabold whitespace-nowrap text-amber-300">
                  <Crown className="h-3.5 w-3.5 shrink-0" />
                  <span>Manilha {getRankLabel(state.manilhaRank)}</span>
                </div>
                <div className="text-[13px] leading-tight font-bold whitespace-nowrap text-white/85">♦ &lt; ♠ &lt; ♥ &lt; ♣</div>
              </div>
            </div>

            {/* Arena da Vaza Atual */}
            <div className="flex flex-col items-center gap-2">
              <div className="flex min-h-[120px] items-center justify-center gap-3 sm:min-h-[140px] sm:gap-5">
                {/* Carta do Bot na mesa */}
                <div className="flex flex-col items-center gap-1.5">
                  <span className="text-[13px] font-extrabold tracking-wider text-rose-200 uppercase">
                    Bot
                  </span>
                  {latestTrickToShow.botCard ? (
                    <motion.div
                      key={latestTrickToShow.botCard.id}
                      initial={{ y: -32, scale: 0.85, opacity: 0 }}
                      animate={{ y: 0, scale: 1, opacity: 1 }}
                      transition={{ type: 'spring', stiffness: 360, damping: 24 }}
                    >
                      <TrucoCardFace
                        card={latestTrickToShow.botCard}
                        manilha={isManilha(latestTrickToShow.botCard, state.vira.rank)}
                        size="md"
                      />
                    </motion.div>
                  ) : (
                    <div className="flex h-26 w-[74px] items-center justify-center rounded-xl border-2 border-dashed border-white/25 bg-black/15 text-[13px] font-bold text-white/40 sm:h-32 sm:w-[92px]">
                      —
                    </div>
                  )}
                </div>

                {/* Carta do Jogador na mesa */}
                <div className="flex flex-col items-center gap-1.5">
                  <span className="text-[13px] font-extrabold tracking-wider text-emerald-200 uppercase">
                    Você
                  </span>
                  {latestTrickToShow.playerCard ? (
                    <motion.div
                      key={latestTrickToShow.playerCard.id}
                      initial={{ y: 32, scale: 0.85, opacity: 0 }}
                      animate={{ y: 0, scale: 1, opacity: 1 }}
                      transition={{ type: 'spring', stiffness: 360, damping: 24 }}
                    >
                      <TrucoCardFace
                        card={latestTrickToShow.playerCard}
                        manilha={isManilha(latestTrickToShow.playerCard, state.vira.rank)}
                        size="md"
                      />
                    </motion.div>
                  ) : (
                    <div className="flex h-26 w-[74px] items-center justify-center rounded-xl border-2 border-dashed border-emerald-300/40 bg-emerald-950/25 px-1 text-center text-[13px] font-bold text-emerald-200/60 sm:h-32 sm:w-[92px]">
                      Sua carta
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Banner Animado Central (TRUCO!, ZAPE!, MÃO DE 11!, EMPACHADO!) */}
          <AnimatePresence mode="wait">
            {state.bannerText && (
              <motion.div
                key={`${state.handNumber}-${state.roundWinners.length}-${state.bannerText}`}
                initial={{ scale: 0.72, opacity: 0, y: 10 }}
                animate={{ scale: 1, opacity: 1, y: 0 }}
                exit={{ scale: 0.85, opacity: 0 }}
                transition={{ type: 'spring', stiffness: 420, damping: 24 }}
                className="relative z-20 mx-auto mb-1 inline-flex items-center gap-1.5 rounded-full border border-amber-200/80 bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 px-4 py-1.5 text-[15px] font-extrabold tracking-wide text-white shadow-lg sm:text-base"
              >
                <Sparkles className="h-4 w-4 shrink-0" />
                <span>{state.bannerText}</span>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Painel Contextual: Mão de 11 / Resposta a Truco do Bot / Próxima Mão */}
          <div className="relative z-20 mb-2 flex min-h-12 items-center justify-center">
            {state.phase === 'mao_de_11_decision' && state.specialHand === 'mao_de_11_player' ? (
              <div className="flex w-full flex-col items-center gap-2 rounded-2xl border border-amber-300/60 bg-black/55 p-2.5 text-center backdrop-blur-xs">
                <div className="flex items-center gap-1.5 text-sm font-extrabold text-amber-300">
                  <ShieldAlert className="h-4 w-4 shrink-0" />
                  <span>MÃO DE 11! Veja suas cartas abaixo e decida:</span>
                </div>
                <div className="flex w-full gap-2">
                  <button
                    type="button"
                    onClick={() => handlePlayerMaoDe11(true)}
                    className="arcade-btn-3d min-h-[44px] flex-1 rounded-2xl border-b-emerald-800 bg-emerald-500 px-3 py-2.5 text-[13px] font-black text-white shadow-md sm:text-sm"
                  >
                    Jogar valendo 3!
                  </button>
                  <button
                    type="button"
                    onClick={() => handlePlayerMaoDe11(false)}
                    className="arcade-btn-3d min-h-[44px] flex-1 rounded-2xl border-b-rose-800 bg-rose-600 px-3 py-2.5 text-[13px] font-black text-white shadow-md sm:text-sm"
                  >
                    Correr (Bot +1)
                  </button>
                </div>
              </div>
            ) : state.phase === 'awaiting_bet_response' && state.pendingBet?.by === 'bot' ? (
              <div className="flex w-full flex-col items-center gap-2 rounded-2xl border border-amber-300/70 bg-black/60 p-2.5 text-center backdrop-blur-xs">
                <div className="text-sm font-extrabold text-amber-300 sm:text-[15px]">
                  🔥 Bot gritou {getStakeCallLabel(state.pendingBet.toStake)} (vale{' '}
                  {state.pendingBet.toStake} pts)!
                </div>
                <div className="flex w-full flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => handlePlayerBetResponse('accept')}
                    className="arcade-btn-3d min-h-[44px] flex-1 rounded-2xl border-b-emerald-800 bg-emerald-500 px-3 py-2.5 text-[13px] font-black text-white shadow-md sm:text-sm"
                  >
                    ACEITAR ({state.pendingBet.toStake})
                  </button>
                  {nextStakeForPlayer && (
                    <button
                      type="button"
                      onClick={() => handlePlayerBetResponse('raise')}
                      className="arcade-btn-3d min-h-[44px] flex-1 rounded-2xl border-b-amber-700 bg-amber-400 px-3 py-2.5 text-[13px] font-black text-slate-950 shadow-md sm:text-sm"
                    >
                      {getStakeCallLabel(nextStakeForPlayer)} ({nextStakeForPlayer})
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handlePlayerBetResponse('fold')}
                    className="arcade-btn-3d min-h-[44px] flex-1 rounded-2xl border-b-rose-800 bg-rose-600 px-3 py-2.5 text-[13px] font-black text-white shadow-md sm:text-sm"
                  >
                    CORRER (+{state.pendingBet.fromStake})
                  </button>
                </div>
              </div>
            ) : state.phase === 'hand_over' ? (
              <button
                type="button"
                onClick={() => {
                  playFeel('tap');
                  setState((prev) => dealNextHand(prev));
                }}
                className="arcade-btn-3d inline-flex min-h-[44px] items-center gap-2 rounded-2xl border-b-amber-700 bg-amber-400 px-5 py-2.5 text-sm font-black text-slate-950 shadow-lg"
              >
                <Trophy className="h-4 w-4" />
                <span>Próxima Mão</span>
              </button>
            ) : (
              <div className="flex items-center gap-2">
                {playerCanRaiseNow && nextStakeForPlayer && (
                  <button
                    type="button"
                    onClick={handlePlayerRaise}
                    className="arcade-btn-3d inline-flex min-h-[44px] items-center gap-2 rounded-2xl border-b-[#B91C1C] bg-gradient-to-r from-amber-500 via-orange-500 to-rose-600 px-6 py-2.5 text-sm font-black tracking-wide text-white shadow-lg sm:text-base"
                  >
                    <Zap className="h-4 w-4 fill-current" />
                    <span>
                      {getStakeCallLabel(nextStakeForPlayer)} ({nextStakeForPlayer} pts)
                    </span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Mão do Jogador */}
          <div className="pb-safe relative z-10 flex items-end justify-center gap-2.5 pt-1 sm:gap-4">
            {state.playerHand.map((card, idx) => {
              const cardIsManilha = isManilha(card, state.vira.rank);
              return (
                <motion.div
                  key={card.id}
                  initial={{ y: 24, opacity: 0 }}
                  animate={{
                    y: isPlayerTurnToPlay ? 0 : 4,
                    opacity: isPlayerTurnToPlay || state.phase === 'mao_de_11_decision' ? 1 : 0.78,
                    rotate: (idx - (state.playerHand.length - 1) / 2) * 4,
                  }}
                  transition={{ type: 'spring', stiffness: 320, damping: 24 }}
                >
                  {isMaoDeFerro ? (
                    <button
                      type="button"
                      disabled={!isPlayerTurnToPlay}
                      onClick={() => handlePlayerCardClick(card)}
                      className={`transition-transform ${
                        isPlayerTurnToPlay ? 'cursor-pointer hover:-translate-y-2 active:scale-95' : ''
                      }`}
                    >
                      <TrucoCardBack blindLabel />
                    </button>
                  ) : (
                    <TrucoCardFace
                      card={card}
                      manilha={cardIsManilha}
                      size="lg"
                      selectable={isPlayerTurnToPlay}
                      onClick={() => handlePlayerCardClick(card)}
                    />
                  )}
                </motion.div>
              );
            })}
          </div>
        </div>
      </main>

      <GamePauseModal
        mode={pauseOverlay}
        gameTitle="Truco Paulista"
        onResume={() => setPauseOverlay('none')}
        onRestart={() => startNewMatch()}
        onRequestSurrender={() => setPauseOverlay('confirm_surrender')}
        onConfirmSurrender={handleConfirmSurrender}
      />

      <GameResultModal
        open={Boolean(result)}
        won={Boolean(result?.won)}
        title={result?.won ? 'Campeão da Mesa!' : 'Bot Levou a Queda!'}
        subtitle={
          result?.won
            ? `Você fechou o Truco Paulista em ${state.playerScore}×${state.botScore}!`
            : `O Bot alcançou 12 pontos (${state.playerScore}×${state.botScore}). Bora revanche!`
        }
        stars={result?.stars ?? 0}
        stats={[
          { label: 'Placar Final', value: `${state.playerScore} × ${state.botScore}` },
          { label: 'Mãos Jogadas', value: state.handNumber },
          { label: 'Mãos Vencidas', value: state.handsWonByPlayer },
          { label: 'Trucos Ganhos', value: state.trucosWon },
        ]}
        onNextLevel={result?.won ? () => startNewMatch(progress.truco[difficulty].level) : undefined}
        onRetry={() => startNewMatch()}
        onBackToMenu={onBack}
      />
    </div>
  );
}
