import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Hand,
  Play,
  Plus,
  Split,
  TrendingUp,
} from 'lucide-react';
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
  BLACKJACK_RISK_OPTIONS,
  canDoubleDown,
  canSplitHand,
  createBlackjackGame,
  doubleDownBlackjack,
  evaluateBlackjackHand,
  finishBlackjackEarlyWithTarget,
  hitBlackjack,
  prepareNextBlackjackRound,
  selectRoundRisk,
  splitBlackjackHand,
  standBlackjack,
  startBlackjackRound,
  type BlackjackState,
} from './engine';

interface BlackjackGameProps {
  difficulty: Difficulty;
  onBack: () => void;
}

const BLACKJACK_GAME_ID = 'blackjack' as never;

function BlackjackCard({ card }: { card: PlayingCardData }) {
  const [imgFailed, setImgFailed] = useState(false);

  if (!card.faceUp) {
    return (
      <div className="flex h-[96px] w-[68px] shrink-0 items-center justify-center overflow-hidden rounded-xl border-2 border-amber-300/70 bg-gradient-to-br from-[#1E3A8A] via-[#172554] to-[#0F172A] shadow-lg select-none sm:h-[116px] sm:w-[82px]">
        <div className="h-[82%] w-[80%] rounded-lg border border-amber-200/45 bg-[radial-gradient(circle_at_center,rgba(251,191,36,0.22),transparent_72%)]" />
      </div>
    );
  }

  const red = isRedSuit(card.suit);
  const rank = getRankLabel(card.rank);
  const suit = getSuitSymbol(card.suit);

  return (
    <div className="relative h-[96px] w-[68px] shrink-0 overflow-hidden rounded-xl border-2 border-slate-200 bg-white shadow-lg select-none sm:h-[116px] sm:w-[82px]">
      <div
        className={`flex h-full w-full flex-col justify-between p-1.5 leading-none ${
          red ? 'text-rose-600' : 'text-slate-900'
        }`}
      >
        <div className="flex items-center justify-between text-[13px] font-black">
          <span>{rank}</span>
          <span>{suit}</span>
        </div>
        <div className="self-center text-xl font-black">{suit}</div>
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
}

function outcomeBadge(outcome: string | null): { text: string; className: string } | null {
  switch (outcome) {
    case 'blackjack':
      return { text: 'Blackjack 1.5x', className: 'bg-amber-400 text-slate-950' };
    case 'win':
      return { text: 'Vitória', className: 'bg-emerald-500 text-white' };
    case 'push':
      return { text: 'Empate', className: 'bg-sky-500 text-white' };
    case 'bust':
      return { text: 'Estourou', className: 'bg-rose-600 text-white' };
    case 'lose':
      return { text: 'Derrota', className: 'bg-rose-500 text-white' };
    default:
      return null;
  }
}

export function BlackjackGame({ difficulty, onBack }: BlackjackGameProps) {
  const { progress, completeLevel, recordDefeat } = useGameStore();
  const currentLevel =
    (progress as Partial<Record<string, Record<Difficulty, { level: number }>>>)['blackjack']?.[
      difficulty
    ]?.level ?? 1;
  const sessionKey = buildSessionKey(BLACKJACK_GAME_ID, difficulty);

  const [state, setState] = useState<BlackjackState>(() => {
    const saved = loadGameSession<BlackjackState>(sessionKey);
    if (saved && saved.phase !== 'match_over' && Array.isArray(saved.shoe)) {
      return saved;
    }
    return createBlackjackGame(difficulty, currentLevel);
  });
  const [pauseOverlay, setPauseOverlay] = useState<PauseOverlayMode>('none');
  const [result, setResult] = useState<{ won: boolean; stars: number } | null>(null);
  const recordedEndRef = useRef(false);

  const isPaused = pauseOverlay !== 'none';

  useEffect(() => {
    audioEngine.setPaused(isPaused);
    return () => audioEngine.setPaused(false);
  }, [isPaused]);

  useEffect(() => {
    if (state.phase === 'match_over' || result) {
      clearGameSession(sessionKey);
      return;
    }
    saveGameSession<BlackjackState>(sessionKey, state);
  }, [state, result, sessionKey]);

  useEffect(() => {
    if (state.phase !== 'match_over' || recordedEndRef.current) return;
    recordedEndRef.current = true;

    if (state.matchWon) {
      const surplus = state.points - state.targetPoints;
      const stars = surplus >= 80 || state.blackjacks >= 2 ? 3 : surplus >= 30 ? 2 : 1;
      completeLevel(BLACKJACK_GAME_ID, difficulty, stars, state.points);
      playFeel('victory');
      setResult({ won: true, stars });
    } else {
      recordDefeat();
      audioEngine.playDefeat();
      setResult({ won: false, stars: 0 });
    }
  }, [
    state.phase,
    state.matchWon,
    state.points,
    state.targetPoints,
    state.blackjacks,
    completeLevel,
    recordDefeat,
    difficulty,
  ]);

  const startNewMatch = useCallback(
    (levelOverride?: number) => {
      recordedEndRef.current = false;
      clearGameSession(sessionKey);
      setResult(null);
      setPauseOverlay('none');
      const lvl =
        levelOverride ??
        (progress as Partial<Record<string, Record<Difficulty, { level: number }>>>)['blackjack']?.[
          difficulty
        ]?.level ??
        1;
      const salt = Math.floor(Math.random() * 1_000_000);
      setState(createBlackjackGame(difficulty, lvl, (lvl * 4219 + salt) >>> 0));
    },
    [difficulty, progress, sessionKey],
  );

  const handleDeal = useCallback(() => {
    if (isPaused || state.phase !== 'choose_risk') return;
    playFeel('drop');
    setState((prev) => startBlackjackRound(prev));
  }, [isPaused, state.phase]);

  const handleHit = useCallback(() => {
    if (isPaused || state.phase !== 'player_turn') return;
    playFeel('drop');
    setState((prev) => hitBlackjack(prev));
  }, [isPaused, state.phase]);

  const handleStand = useCallback(() => {
    if (isPaused || state.phase !== 'player_turn') return;
    playFeel('select');
    setState((prev) => standBlackjack(prev));
  }, [isPaused, state.phase]);

  const handleDouble = useCallback(() => {
    if (isPaused || !canDoubleDown(state)) return;
    playFeel('combo');
    setState((prev) => doubleDownBlackjack(prev));
  }, [isPaused, state]);

  const handleSplit = useCallback(() => {
    if (isPaused || !canSplitHand(state)) return;
    playFeel('combo');
    setState((prev) => splitBlackjackHand(prev));
  }, [isPaused, state]);

  const handleNextRound = useCallback(() => {
    if (isPaused || state.phase !== 'round_over') return;
    playFeel('tap');
    setState((prev) => prepareNextBlackjackRound(prev));
  }, [isPaused, state.phase]);

  const handleFinishEarly = useCallback(() => {
    if (isPaused || state.points < state.targetPoints) return;
    playFeel('victory');
    setState((prev) => finishBlackjackEarlyWithTarget(prev));
  }, [isPaused, state.points, state.targetPoints]);

  const handleConfirmSurrender = useCallback(() => {
    setPauseOverlay('none');
    clearGameSession(sessionKey);
    recordDefeat();
    onBack();
  }, [onBack, recordDefeat, sessionKey]);

  const visibleDealerCards = state.dealerRevealed
    ? state.dealerCards
    : state.dealerCards.filter((c) => c.faceUp);
  const dealerEval = evaluateBlackjackHand(visibleDealerCards);
  const targetPct = Math.min(100, Math.round((state.points / state.targetPoints) * 100));
  const doubleAllowed = canDoubleDown(state);
  const splitAllowed = canSplitHand(state);
  const reachedTargetEarly =
    state.points >= state.targetPoints &&
    (state.phase === 'round_over' || state.phase === 'choose_risk');

  return (
    <GameBackdrop
      backgroundUrl="/backgrounds/spider-bg.webp"
      overlayClassName="bg-slate-950/60"
    >
      <GameHud
        title="Blackjack 21"
        levelLabel={`Rodada ${Math.min(state.roundsPlayed + (state.phase === 'round_over' ? 0 : 1), state.maxRounds)}/${state.maxRounds} • Meta ${state.targetPoints} pts`}
        difficulty={difficulty}
        difficultyLabelOverride={getDifficultyLabelForGame(BLACKJACK_GAME_ID, difficulty)}
        paused={isPaused}
        onBack={onBack}
        onPause={() => setPauseOverlay((m) => (m === 'paused' ? 'none' : 'paused'))}
        onSurrender={() => setPauseOverlay('confirm_surrender')}
        onRestart={() => startNewMatch()}
      />

      <main className="flex min-h-0 flex-1 flex-col items-center overflow-x-hidden overflow-y-auto px-2.5 py-2.5 sm:px-4 sm:py-4">
        <div className="flex w-full max-w-xl min-w-0 flex-1 flex-col justify-between gap-3 rounded-3xl border-[5px] border-[#5c3219] bg-[radial-gradient(ellipse_at_center,#176b43_0%,#0e4c2e_60%,#072b19_100%)] p-3 shadow-[inset_0_0_40px_rgba(0,0,0,0.55),0_12px_28px_rgba(0,0,0,0.5)] sm:p-5">
          {/* Painel de Pontos de Mesa e Meta */}
          <div className="flex min-w-0 flex-col gap-2 rounded-2xl border border-white/15 bg-black/35 p-3 text-white">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-[13px] font-extrabold tracking-wide text-emerald-200 uppercase">
                  Pontos de Mesa
                </div>
                <div className="font-mono text-2xl leading-tight font-black text-amber-300">
                  {state.points} pts
                </div>
              </div>
              <div className="text-right">
                <div className="text-[13px] font-extrabold tracking-wide text-emerald-200 uppercase">
                  Meta de Pontos
                </div>
                <div className="font-mono text-xl leading-tight font-black text-white">
                  {state.targetPoints} pts
                </div>
              </div>
            </div>

            <div className="h-2.5 w-full overflow-hidden rounded-full bg-black/45">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  state.points >= state.targetPoints
                    ? 'bg-emerald-400'
                    : 'bg-amber-400'
                }`}
                style={{ width: `${targetPct}%` }}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[13px] font-bold text-emerald-100">
              <span>
                Vitórias: {state.wins} • Empates: {state.pushes} • Derrotas: {state.losses}
              </span>
              <span>
                Dealer {state.dealerHitsSoft17 ? 'compra no 17 suave' : 'para no 17'}
              </span>
            </div>
          </div>

          {/* Mesa do Dealer */}
          <div className="flex min-w-0 flex-col items-center gap-2 rounded-2xl border border-white/15 bg-black/20 px-3 py-3">
            <div className="flex items-center gap-2">
              <span className="text-[13px] font-black tracking-wider text-emerald-100 uppercase">
                Dealer
              </span>
              {state.dealerCards.length > 0 && (
                <span className="rounded-full bg-black/50 px-2.5 py-0.5 font-mono text-[13px] font-black text-amber-300">
                  {state.dealerRevealed
                    ? `${dealerEval.value}${dealerEval.isSoft ? ' (suave)' : ''}`
                    : `${dealerEval.value}+`}
                </span>
              )}
            </div>
            <div className="flex min-h-[96px] flex-wrap items-center justify-center gap-2 sm:min-h-[116px]">
              {state.dealerCards.length === 0 ? (
                <span className="text-[13px] font-semibold text-emerald-100/85">
                  Aguardando início da rodada
                </span>
              ) : (
                state.dealerCards.map((card) => (
                  <BlackjackCard key={card.id} card={card} />
                ))
              )}
            </div>
          </div>

          {/* Banner de status */}
          <div className="rounded-xl border border-amber-300/30 bg-black/40 px-3 py-2 text-center text-sm font-extrabold text-amber-100 sm:text-[15px]">
            {state.statusMessage}
          </div>

          {/* Mãos do Jogador */}
          <div className="flex min-w-0 flex-col items-center gap-2">
            {state.playerHands.length === 0 ? (
              <div className="flex min-h-[96px] w-full items-center justify-center rounded-2xl border border-dashed border-white/25 bg-black/15 px-3 text-center text-[13px] font-semibold text-emerald-100/85">
                Selecione o risco da rodada abaixo para receber suas cartas.
              </div>
            ) : (
              <div
                className={`grid w-full min-w-0 gap-2 ${
                  state.playerHands.length > 1 ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'
                }`}
              >
                {state.playerHands.map((hand, idx) => {
                  const ev = evaluateBlackjackHand(hand.cards, { fromSplit: hand.fromSplit });
                  const isActive =
                    state.phase === 'player_turn' && idx === state.activeHandIndex;
                  const badge = outcomeBadge(hand.outcome);

                  return (
                    <div
                      key={hand.id}
                      className={`flex min-w-0 flex-col items-center gap-2 rounded-2xl border p-2.5 ${
                        isActive
                          ? 'border-amber-300 bg-amber-400/15 ring-2 ring-amber-300/70'
                          : 'border-white/15 bg-black/25'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-center gap-1.5">
                        <span className="text-[13px] font-black text-white uppercase">
                          {state.playerHands.length > 1 ? `Mão ${idx + 1}` : 'Sua Mão'}
                        </span>
                        <span className="rounded-full bg-black/50 px-2 py-0.5 font-mono text-[13px] font-black text-amber-300">
                          {ev.value}
                          {ev.isSoft ? ' (suave)' : ''}
                        </span>
                        <span className="rounded-full bg-white/15 px-2 py-0.5 text-[13px] font-black text-emerald-100">
                          Risco: {hand.risk} pts
                        </span>
                        {badge && (
                          <span
                            className={`rounded-full px-2 py-0.5 text-[13px] font-black ${badge.className}`}
                          >
                            {badge.text}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center justify-center gap-1.5">
                        {hand.cards.map((card) => (
                          <BlackjackCard key={card.id} card={card} />
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Controles da Rodada */}
          <div className="flex min-w-0 flex-col gap-2">
            {state.phase === 'choose_risk' && (
              <>
                <div className="text-center text-[13px] font-black tracking-wider text-emerald-100 uppercase">
                  Risco da Rodada
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {BLACKJACK_RISK_OPTIONS.map((risk) => {
                    const affordable = state.points >= risk;
                    const active = state.selectedRisk === risk;
                    return (
                      <button
                        key={risk}
                        type="button"
                        disabled={!affordable}
                        onClick={() => {
                          playFeel('select');
                          setState((prev) => selectRoundRisk(prev, risk));
                        }}
                        className={`min-h-[46px] rounded-xl border-2 px-3 py-2 font-mono text-sm font-black transition-all active:scale-95 disabled:opacity-40 ${
                          active
                            ? 'border-amber-300 bg-amber-400 text-slate-950 shadow-md'
                            : 'border-white/25 bg-black/35 text-white hover:bg-white/10'
                        }`}
                      >
                        {risk} pts
                      </button>
                    );
                  })}
                </div>
                <button
                  type="button"
                  disabled={state.points < state.selectedRisk}
                  onClick={handleDeal}
                  className="arcade-btn-3d flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl border-b-emerald-900 bg-emerald-500 px-4 py-3 text-base font-black text-white shadow-lg disabled:opacity-45"
                >
                  <Play className="h-5 w-5 fill-current" />
                  <span>Distribuir Cartas ({state.selectedRisk} pts)</span>
                </button>
              </>
            )}

            {state.phase === 'player_turn' && (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <button
                  type="button"
                  onClick={handleHit}
                  className="flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl border border-b-2 border-emerald-300 border-b-emerald-800 bg-emerald-500 px-3 py-2 text-sm font-black text-white active:scale-95"
                >
                  <Plus className="h-4 w-4 shrink-0" />
                  <span>Pedir</span>
                </button>
                <button
                  type="button"
                  onClick={handleStand}
                  className="flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl border border-b-2 border-amber-200 border-b-amber-600 bg-amber-400 px-3 py-2 text-sm font-black text-slate-950 active:scale-95"
                >
                  <Hand className="h-4 w-4 shrink-0" />
                  <span>Parar</span>
                </button>
                <button
                  type="button"
                  disabled={!doubleAllowed}
                  onClick={handleDouble}
                  className="flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl border border-b-2 border-sky-300 border-b-sky-800 bg-sky-500 px-3 py-2 text-sm font-black text-white disabled:opacity-40 active:scale-95"
                >
                  <TrendingUp className="h-4 w-4 shrink-0" />
                  <span>Dobrar</span>
                </button>
                <button
                  type="button"
                  disabled={!splitAllowed}
                  onClick={handleSplit}
                  className="flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl border border-b-2 border-indigo-300 border-b-indigo-800 bg-indigo-500 px-3 py-2 text-sm font-black text-white disabled:opacity-40 active:scale-95"
                >
                  <Split className="h-4 w-4 shrink-0" />
                  <span>Dividir</span>
                </button>
              </div>
            )}

            {state.phase === 'round_over' && (
              <button
                type="button"
                onClick={handleNextRound}
                className="arcade-btn-3d flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl border-b-amber-700 bg-amber-400 px-4 py-3 text-base font-black text-slate-950 shadow-lg"
              >
                <span>Próxima Rodada</span>
                <ArrowRight className="h-5 w-5" />
              </button>
            )}

            {reachedTargetEarly && (
              <button
                type="button"
                onClick={handleFinishEarly}
                className="flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-600/90 px-4 py-2 text-sm font-black text-white active:scale-95"
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>Encerrar com Meta Atingida</span>
              </button>
            )}
          </div>
        </div>
      </main>

      <GamePauseModal
        mode={pauseOverlay}
        gameTitle="Blackjack 21"
        onResume={() => setPauseOverlay('none')}
        onRestart={() => startNewMatch()}
        onRequestSurrender={() => setPauseOverlay('confirm_surrender')}
        onConfirmSurrender={handleConfirmSurrender}
      />

      <GameResultModal
        open={Boolean(result)}
        won={Boolean(result?.won)}
        title={result?.won ? 'Meta Alcançada!' : 'Fim das Rodadas'}
        subtitle={state.statusMessage}
        stars={result?.stars ?? 0}
        stats={[
          { label: 'Pontos de Mesa', value: state.points },
          { label: 'Meta de Pontos', value: state.targetPoints },
          { label: 'Blackjacks', value: state.blackjacks },
          { label: 'Melhor Marca', value: state.bestPoints },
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
