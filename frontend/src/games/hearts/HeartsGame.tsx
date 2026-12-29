import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Send, Sparkles } from 'lucide-react';
import { getDifficultyLabelForGame, type Difficulty } from '../../types/game';
import { useGameStore } from '../../store/useGameStore';
import { GameBackdrop } from '../../components/GameBackdrop';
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
  getCardImageUrl,
  getRankLabel,
  getSuitSymbol,
  isRedSuit,
  type PlayingCardData,
} from '../shared/cardEngine';
import {
  applyHeartsPass,
  chooseBotHeartsCard,
  createHeartsGame,
  getLegalHeartsCards,
  getPassDirectionLabel,
  HEARTS_SEAT_NAMES,
  isQueenOfSpades,
  playHeartsCard,
  startNextHeartsRound,
  type HeartsState,
  type SeatIndex,
} from './engine';

interface HeartsGameProps {
  difficulty: Difficulty;
  onBack: () => void;
}

const HEARTS_GAME_ID = 'hearts' as never;

function HeartsCard({
  card,
  selected = false,
  legal = true,
  received = false,
  compact = false,
  onClick,
}: {
  card: PlayingCardData;
  selected?: boolean;
  legal?: boolean;
  received?: boolean;
  compact?: boolean;
  onClick?: () => void;
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const red = isRedSuit(card.suit);
  const rank = getRankLabel(card.rank);
  const suit = getSuitSymbol(card.suit);
  const penaltyQueen = isQueenOfSpades(card);

  const sizeClass = compact
    ? 'h-[70px] w-[50px] sm:h-[84px] sm:w-[60px]'
    : 'h-[82px] w-[56px] sm:h-[98px] sm:w-[68px]';

  const body = (
    <div
      className={`relative overflow-hidden rounded-lg border-2 bg-white shadow-md transition-transform select-none ${sizeClass} ${
        selected
          ? '-translate-y-2 border-amber-400 shadow-[0_8px_18px_rgba(251,191,36,0.55)] ring-2 ring-amber-400'
          : received
            ? 'border-sky-400 ring-2 ring-sky-300'
            : penaltyQueen
              ? 'border-violet-400'
              : 'border-slate-300/95'
      } ${!legal && onClick ? 'opacity-45' : ''}`}
    >
      <div
        className={`flex h-full w-full flex-col justify-between p-1 leading-none ${
          red ? 'text-rose-600' : 'text-slate-900'
        }`}
      >
        <span className="text-[11px] font-black">{rank}</span>
        <span className="self-center text-sm font-black">{suit}</span>
      </div>
      {!imgFailed && (
        <img
          src={getCardImageUrl(card.suit, card.rank)}
          alt={`${rank}${suit}`}
          draggable={false}
          onError={() => setImgFailed(true)}
          className="pointer-events-none absolute inset-0 h-full w-full object-fill"
        />
      )}
    </div>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-label={`${rank}${suit}`}
        aria-pressed={selected}
        className="shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
      >
        {body}
      </button>
    );
  }
  return <div className="shrink-0">{body}</div>;
}

function SeatBadge({
  seat,
  score,
  roundPoints,
  cardCount,
  isTurn,
}: {
  seat: SeatIndex;
  score: number;
  roundPoints: number;
  cardCount: number;
  isTurn: boolean;
}) {
  return (
    <div
      className={`flex min-w-0 flex-col items-center rounded-xl border px-2.5 py-1.5 text-center transition-all ${
        isTurn
          ? 'border-amber-300 bg-amber-400/20 ring-2 ring-amber-300/75'
          : 'border-white/15 bg-black/35'
      }`}
    >
      <span className="text-[11px] font-black text-white">
        {HEARTS_SEAT_NAMES[seat]}
      </span>
      <span className="font-mono text-xs font-black text-amber-300">
        {score} pts{roundPoints > 0 ? ` (+${roundPoints})` : ''}
      </span>
      <span className="text-[10px] font-semibold text-emerald-100/80">
        {cardCount} cartas
      </span>
    </div>
  );
}

export function HeartsGame({ difficulty, onBack }: HeartsGameProps) {
  const { progress, completeLevel, recordDefeat } = useGameStore();
  const currentLevel =
    (progress as Partial<Record<string, Record<Difficulty, { level: number }>>>)['hearts']?.[
      difficulty
    ]?.level ?? 1;
  const sessionKey = buildSessionKey(HEARTS_GAME_ID, difficulty);

  const [state, setState] = useState<HeartsState>(() => {
    const saved = loadGameSession<HeartsState>(sessionKey);
    if (saved && saved.phase !== 'match_over' && Array.isArray(saved.hands)) {
      return saved;
    }
    return createHeartsGame(difficulty, currentLevel);
  });
  const [selectedPassIds, setSelectedPassIds] = useState<string[]>([]);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [pauseOverlay, setPauseOverlay] = useState<PauseOverlayMode>('none');
  const [result, setResult] = useState<{ won: boolean; stars: number } | null>(null);
  const recordedEndRef = useRef(false);
  const botTimerRef = useRef<number | null>(null);
  const feedbackTimerRef = useRef<number | null>(null);

  const isPaused = pauseOverlay !== 'none';

  const showFeedback = useCallback((msg: string) => {
    setFeedback(msg);
    if (feedbackTimerRef.current !== null) {
      window.clearTimeout(feedbackTimerRef.current);
    }
    feedbackTimerRef.current = window.setTimeout(() => {
      setFeedback(null);
      feedbackTimerRef.current = null;
    }, 2400);
  }, []);

  useEffect(() => {
    audioEngine.setPaused(isPaused);
    return () => audioEngine.setPaused(false);
  }, [isPaused]);

  useEffect(() => {
    return () => {
      if (botTimerRef.current !== null) window.clearTimeout(botTimerRef.current);
      if (feedbackTimerRef.current !== null) window.clearTimeout(feedbackTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (state.phase === 'match_over' || result) {
      clearGameSession(sessionKey);
      return;
    }
    saveGameSession<HeartsState>(sessionKey, state);
  }, [state, result, sessionKey]);

  useEffect(() => {
    if (state.phase !== 'match_over' || recordedEndRef.current) return;
    recordedEndRef.current = true;

    const minScore = Math.min(...state.totalScores);
    const won = state.totalScores[0] === minScore;
    if (won) {
      const others = state.totalScores.slice(1);
      const bestOther = Math.min(...others);
      const lead = bestOther - state.totalScores[0];
      const stars = lead >= 25 || state.totalScores[0] <= 10 ? 3 : lead >= 10 ? 2 : 1;
      const scoreValue = Math.max(100, (state.targetScore - state.totalScores[0]) * 10 + 100);
      completeLevel(HEARTS_GAME_ID, difficulty, stars, scoreValue);
      playFeel('victory');
      setResult({ won: true, stars });
    } else {
      recordDefeat();
      audioEngine.playDefeat();
      setResult({ won: false, stars: 0 });
    }
  }, [state.phase, state.totalScores, state.targetScore, completeLevel, recordDefeat, difficulty]);

  // Jogada automática dos 3 bots
  useEffect(() => {
    if (isPaused || state.phase !== 'playing' || state.turn === 0) {
      return;
    }
    const delay = state.currentTrick.length === 0 && state.lastTrick.length > 0 ? 750 : 480;
    botTimerRef.current = window.setTimeout(() => {
      setState((prev) => {
        if (prev.phase !== 'playing' || prev.turn === 0) return prev;
        const card = chooseBotHeartsCard(prev, prev.turn);
        playFeel('drop');
        return playHeartsCard(prev, prev.turn, card.id).state;
      });
      botTimerRef.current = null;
    }, delay);

    return () => {
      if (botTimerRef.current !== null) {
        window.clearTimeout(botTimerRef.current);
        botTimerRef.current = null;
      }
    };
  }, [state.phase, state.turn, state.currentTrick.length, state.trickNumber, state.lastTrick.length, isPaused]);

  const legalPlayerIds = useMemo(() => {
    if (state.phase !== 'playing' || state.turn !== 0) return new Set<string>();
    return new Set(getLegalHeartsCards(state, 0).map((c) => c.id));
  }, [state]);

  const startNewMatch = useCallback(
    (levelOverride?: number) => {
      recordedEndRef.current = false;
      clearGameSession(sessionKey);
      setResult(null);
      setPauseOverlay('none');
      setSelectedPassIds([]);
      setFeedback(null);
      const lvl =
        levelOverride ??
        (progress as Partial<Record<string, Record<Difficulty, { level: number }>>>)['hearts']?.[
          difficulty
        ]?.level ??
        1;
      const salt = Math.floor(Math.random() * 1_000_000);
      setState(createHeartsGame(difficulty, lvl, (lvl * 5381 + salt) >>> 0));
    },
    [difficulty, progress, sessionKey],
  );

  const handleCardClick = useCallback(
    (card: PlayingCardData) => {
      if (isPaused) return;
      if (state.phase === 'passing') {
        playFeel('select');
        setSelectedPassIds((prev) => {
          if (prev.includes(card.id)) return prev.filter((id) => id !== card.id);
          if (prev.length >= 3) return prev;
          return [...prev, card.id];
        });
        return;
      }

      if (state.phase === 'playing' && state.turn === 0) {
        const res = playHeartsCard(state, 0, card.id);
        if (res.ok) {
          playFeel(isQueenOfSpades(card) ? 'combo' : 'drop');
          setState(res.state);
        } else {
          playFeel('error');
          showFeedback(res.message ?? 'Carta inválida.');
        }
      }
    },
    [isPaused, state, showFeedback],
  );

  const handleConfirmPass = useCallback(() => {
    if (isPaused || state.phase !== 'passing') return;
    const res = applyHeartsPass(state, selectedPassIds);
    if (res.ok) {
      playFeel('combo');
      setSelectedPassIds([]);
      setState(res.state);
    } else {
      playFeel('error');
      showFeedback(res.message ?? 'Selecione 3 cartas.');
    }
  }, [isPaused, state, selectedPassIds, showFeedback]);

  const handleNextRound = useCallback(() => {
    if (isPaused || state.phase !== 'round_over') return;
    playFeel('tap');
    setSelectedPassIds([]);
    setState((prev) => startNextHeartsRound(prev));
  }, [isPaused, state.phase]);

  const handleConfirmSurrender = useCallback(() => {
    setPauseOverlay('none');
    clearGameSession(sessionKey);
    recordDefeat();
    onBack();
  }, [onBack, recordDefeat, sessionKey]);

  const displayTrick =
    state.currentTrick.length > 0 ? state.currentTrick : state.lastTrick;

  const trickCardBySeat = (seat: SeatIndex): PlayingCardData | null =>
    displayTrick.find((p) => p.seat === seat)?.card ?? null;

  return (
    <GameBackdrop
      backgroundUrl="/backgrounds/spider-bg.webp"
      overlayClassName="bg-slate-950/60"
    >
      <GameHud
        title="Copas"
        levelLabel={`Rodada ${state.roundNumber} • Limite ${state.targetScore} pts`}
        difficulty={difficulty}
        difficultyLabelOverride={getDifficultyLabelForGame(HEARTS_GAME_ID, difficulty)}
        paused={isPaused}
        onBack={onBack}
        onPause={() => setPauseOverlay((m) => (m === 'paused' ? 'none' : 'paused'))}
        onSurrender={() => setPauseOverlay('confirm_surrender')}
        onRestart={() => startNewMatch()}
      />

      <main className="flex min-h-0 flex-1 flex-col items-center overflow-x-hidden overflow-y-auto px-2 py-2 sm:px-4">
        <div className="flex w-full max-w-2xl min-w-0 flex-1 flex-col justify-between gap-2 rounded-3xl border-[5px] border-[#5c3219] bg-[radial-gradient(ellipse_at_center,#176b43_0%,#0e4c2e_60%,#072b19_100%)] p-2.5 shadow-[inset_0_0_40px_rgba(0,0,0,0.55),0_12px_28px_rgba(0,0,0,0.5)] sm:gap-3 sm:p-4">
          {/* Topo: Norte */}
          <div className="flex justify-center">
            <SeatBadge
              seat={2}
              score={state.totalScores[2]}
              roundPoints={state.roundPoints[2]}
              cardCount={state.hands[2].length}
              isTurn={state.phase === 'playing' && state.turn === 2}
            />
          </div>

          {/* Meio: Oeste + Mesa Central (vaza) + Leste */}
          <div className="grid min-w-0 grid-cols-[minmax(76px,1fr)_minmax(0,2fr)_minmax(76px,1fr)] items-center gap-2">
            <SeatBadge
              seat={1}
              score={state.totalScores[1]}
              roundPoints={state.roundPoints[1]}
              cardCount={state.hands[1].length}
              isTurn={state.phase === 'playing' && state.turn === 1}
            />

            {/* Cruz da Vaza */}
            <div className="flex min-h-[190px] min-w-0 flex-col items-center justify-between rounded-2xl border border-white/15 bg-black/25 p-2 sm:min-h-[220px]">
              <div className="flex h-[70px] items-center justify-center sm:h-[84px]">
                {trickCardBySeat(2) && (
                  <HeartsCard card={trickCardBySeat(2)!} compact />
                )}
              </div>

              <div className="flex w-full items-center justify-around gap-1">
                <div className="flex h-[70px] w-[50px] items-center justify-center sm:h-[84px] sm:w-[60px]">
                  {trickCardBySeat(1) && (
                    <HeartsCard card={trickCardBySeat(1)!} compact />
                  )}
                </div>

                <div className="flex flex-col items-center gap-1 text-center">
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-black ${
                      state.heartsBroken
                        ? 'bg-rose-500/85 text-white'
                        : 'bg-white/15 text-emerald-100'
                    }`}
                  >
                    {state.heartsBroken ? 'Copas quebradas' : 'Copas fechadas'}
                  </span>
                </div>

                <div className="flex h-[70px] w-[50px] items-center justify-center sm:h-[84px] sm:w-[60px]">
                  {trickCardBySeat(3) && (
                    <HeartsCard card={trickCardBySeat(3)!} compact />
                  )}
                </div>
              </div>

              <div className="flex h-[70px] items-center justify-center sm:h-[84px]">
                {trickCardBySeat(0) && (
                  <HeartsCard card={trickCardBySeat(0)!} compact />
                )}
              </div>
            </div>

            <SeatBadge
              seat={3}
              score={state.totalScores[3]}
              roundPoints={state.roundPoints[3]}
              cardCount={state.hands[3].length}
              isTurn={state.phase === 'playing' && state.turn === 3}
            />
          </div>

          {/* Status & Ações de Passagem / Fim de Rodada */}
          <div className="flex min-w-0 flex-col items-center gap-2 rounded-xl border border-amber-300/30 bg-black/40 px-3 py-2 text-center">
            <div className="flex flex-wrap items-center justify-center gap-2 text-xs font-black text-amber-100">
              <span>{feedback ?? state.statusMessage}</span>
              {state.lastRoundSummary?.shotTheMoonBy !== null &&
                state.phase === 'round_over' && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-400 px-2.5 py-0.5 text-[10px] font-black text-slate-950">
                    <Sparkles className="h-3 w-3" />
                    <span>Atirou na Lua!</span>
                  </span>
                )}
            </div>

            {state.phase === 'passing' && (
              <button
                type="button"
                disabled={selectedPassIds.length !== 3}
                onClick={handleConfirmPass}
                className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-b-2 border-amber-200 border-b-amber-600 bg-amber-400 px-4 py-2 text-xs font-black text-slate-950 disabled:opacity-45 active:scale-95"
              >
                <Send className="h-4 w-4" />
                <span>
                  Passar 3 Cartas ({selectedPassIds.length}/3) —{' '}
                  {getPassDirectionLabel(state.passDirection)}
                </span>
              </button>
            )}

            {state.phase === 'round_over' && (
              <button
                type="button"
                onClick={handleNextRound}
                className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-b-2 border-emerald-300 border-b-emerald-800 bg-emerald-500 px-5 py-2 text-xs font-black text-white active:scale-95"
              >
                <span>Próxima Rodada</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            )}
          </div>

          {/* Seu Placar e Mão */}
          <div className="flex min-w-0 flex-col gap-1.5 rounded-2xl border border-white/15 bg-black/35 p-2">
            <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs font-black">
              <span className="text-white">
                Você • {state.totalScores[0]} pts
                {state.roundPoints[0] > 0 ? ` (+${state.roundPoints[0]} nesta rodada)` : ''}
              </span>
              <span className="text-amber-300">
                {state.phase === 'passing'
                  ? `Selecione 3 cartas (${selectedPassIds.length}/3)`
                  : state.phase === 'playing' && state.turn === 0
                    ? 'Sua vez'
                    : 'Menor pontuação vence'}
              </span>
            </div>

            <div className="flex max-w-full flex-wrap justify-center gap-1 pt-1 sm:gap-1.5">
              {state.hands[0].map((card) => {
                const isSelected = selectedPassIds.includes(card.id);
                const isLegal =
                  state.phase === 'passing' ||
                  (state.phase === 'playing' &&
                    state.turn === 0 &&
                    legalPlayerIds.has(card.id));
                return (
                  <HeartsCard
                    key={card.id}
                    card={card}
                    selected={isSelected}
                    legal={isLegal}
                    received={
                      state.phase === 'playing' &&
                      state.trickNumber === 1 &&
                      state.receivedCardsIds.includes(card.id)
                    }
                    onClick={() => handleCardClick(card)}
                  />
                );
              })}
            </div>
          </div>
        </div>
      </main>

      <GamePauseModal
        mode={pauseOverlay}
        gameTitle="Copas"
        onResume={() => setPauseOverlay('none')}
        onRestart={() => startNewMatch()}
        onRequestSurrender={() => setPauseOverlay('confirm_surrender')}
        onConfirmSurrender={handleConfirmSurrender}
      />

      <GameResultModal
        open={Boolean(result)}
        won={Boolean(result?.won)}
        title={result?.won ? 'Vitória no Copas!' : 'Fim de Partida'}
        subtitle={state.statusMessage}
        stars={result?.stars ?? 0}
        stats={[
          { label: 'Você', value: `${state.totalScores[0]} pts` },
          { label: 'Oeste', value: `${state.totalScores[1]} pts` },
          { label: 'Norte', value: `${state.totalScores[2]} pts` },
          { label: 'Leste', value: `${state.totalScores[3]} pts` },
        ]}
        onNextLevel={
          result?.won ? () => startNewMatch(currentLevel + 1) : undefined
        }
        onRetry={() => startNewMatch()}
        onBackToMenu={onBack}
      />
    </GameBackdrop>
  );
}
