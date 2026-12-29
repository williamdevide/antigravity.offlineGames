import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDownToLine,
  ArrowUpDown,
  Layers,
  Plus,
  Send,
  X,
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
  addCardsToMeld,
  createBuracoGame,
  discardCardFromHand,
  drawFromStock,
  evaluateBuracoMeld,
  meldCardsFromHand,
  runBotTurn,
  takeDiscardPile,
  toggleBuracoSortMode,
  type BuracoMeld,
  type BuracoState,
} from './engine';

interface BuracoGameProps {
  difficulty: Difficulty;
  onBack: () => void;
}

const BURACO_GAME_ID = 'buraco' as never;

function BuracoCard({
  card,
  selected = false,
  compact = false,
  isWild = false,
  onClick,
}: {
  card: PlayingCardData;
  selected?: boolean;
  compact?: boolean;
  isWild?: boolean;
  onClick?: () => void;
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const red = isRedSuit(card.suit);
  const rank = getRankLabel(card.rank);
  const suit = getSuitSymbol(card.suit);

  const sizeClass = compact
    ? 'h-[62px] w-[44px] sm:h-[74px] sm:w-[52px]'
    : 'h-[78px] w-[54px] sm:h-[92px] sm:w-[64px]';

  const inner = (
    <div
      className={`relative overflow-hidden rounded-lg border-2 bg-white shadow-md transition-transform select-none ${sizeClass} ${
        selected
          ? '-translate-y-2 border-amber-400 shadow-[0_8px_18px_rgba(251,191,36,0.5)] ring-2 ring-amber-400'
          : isWild
            ? 'border-sky-400 ring-1 ring-sky-300'
            : 'border-slate-300/95'
      }`}
    >
      <div
        className={`flex h-full w-full flex-col justify-between p-1 leading-none ${
          red ? 'text-rose-600' : 'text-slate-900'
        }`}
      >
        <span className="text-xs font-black">{rank}</span>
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
      {isWild && (
        <span className="pointer-events-none absolute right-0.5 bottom-0.5 rounded bg-sky-600 px-1 text-xs leading-none font-black text-white">
          C
        </span>
      )}
    </div>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-label={`${rank}${suit}${card.rank === 2 ? ' (coringa)' : ''}`}
        aria-pressed={selected}
        className="shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
      >
        {inner}
      </button>
    );
  }
  return <div className="shrink-0">{inner}</div>;
}

function BuracoCardBack({ compact = false }: { compact?: boolean }) {
  return (
    <div
      className={`flex shrink-0 items-center justify-center overflow-hidden rounded-lg border-2 border-amber-300/70 bg-gradient-to-br from-[#1E3A8A] via-[#172554] to-[#0F172A] shadow-md select-none ${
        compact
          ? 'h-[52px] w-[36px] sm:h-[62px] sm:w-[44px]'
          : 'h-[78px] w-[54px] sm:h-[90px] sm:w-[64px]'
      }`}
    >
      <div className="h-[82%] w-[80%] rounded border border-amber-200/45 bg-[radial-gradient(circle_at_center,rgba(251,191,36,0.22),transparent_72%)]" />
    </div>
  );
}

function MeldRow({
  meld,
  canAcceptSelection,
  onClick,
}: {
  meld: BuracoMeld;
  canAcceptSelection?: boolean;
  onClick?: () => void;
}) {
  const badgeClass =
    meld.canastraType === 'clean'
      ? 'bg-emerald-500 text-white'
      : meld.canastraType === 'dirty'
        ? 'bg-amber-400 text-slate-950'
        : 'bg-black/50 text-emerald-100';

  const badgeText =
    meld.canastraType === 'clean'
      ? 'LIMPA +200'
      : meld.canastraType === 'dirty'
        ? 'SUJA +100'
        : `${meld.cards.length}/7`;

  const content = (
    <div
      className={`flex min-w-0 flex-col gap-1 rounded-xl border p-1.5 transition-all ${
        canAcceptSelection
          ? 'border-amber-300 bg-amber-400/20 ring-2 ring-amber-300/80'
          : 'border-white/15 bg-black/25'
      }`}
    >
      <div className="flex items-center justify-between gap-2 px-1">
        <span className="text-sm font-black text-white">
          {getSuitSymbol(meld.suit)}
        </span>
        <span className={`rounded-full px-2 py-0.5 text-[13px] leading-tight font-black ${badgeClass}`}>
          {badgeText}
        </span>
      </div>
      <div className="flex max-w-full items-center overflow-x-auto pb-0.5">
        <div className="flex -space-x-6 sm:-space-x-7">
          {meld.cards.map((card) => (
            <BuracoCard
              key={card.id}
              card={card}
              compact
              isWild={card.id === meld.wildcardCardId}
            />
          ))}
        </div>
      </div>
    </div>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="min-w-0 cursor-pointer text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
      >
        {content}
      </button>
    );
  }
  return content;
}

export function BuracoGame({ difficulty, onBack }: BuracoGameProps) {
  const { progress, completeLevel, recordDefeat } = useGameStore();
  const currentLevel =
    (progress as Partial<Record<string, Record<Difficulty, { level: number }>>>)['buraco']?.[
      difficulty
    ]?.level ?? 1;
  const sessionKey = buildSessionKey(BURACO_GAME_ID, difficulty);

  const [state, setState] = useState<BuracoState>(() => {
    const saved = loadGameSession<BuracoState>(sessionKey);
    if (saved && saved.phase !== 'game_over' && Array.isArray(saved.playerHand)) {
      return saved;
    }
    return createBuracoGame(difficulty, currentLevel);
  });
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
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
    if (state.phase === 'game_over' || result) {
      clearGameSession(sessionKey);
      return;
    }
    saveGameSession<BuracoState>(sessionKey, state);
  }, [state, result, sessionKey]);

  useEffect(() => {
    if (state.phase !== 'game_over' || recordedEndRef.current) return;
    recordedEndRef.current = true;

    if (state.winner === 'player') {
      const margin = state.playerScore.total - state.botScore.total;
      const cleanCount = state.playerScore.cleanCanastras;
      const stars = margin >= 250 || cleanCount >= 2 ? 3 : margin >= 100 || cleanCount >= 1 ? 2 : 1;
      const finalScore = Math.max(100, state.playerScore.total);
      completeLevel(BURACO_GAME_ID, difficulty, stars, finalScore);
      playFeel('victory');
      setResult({ won: true, stars });
    } else {
      recordDefeat();
      audioEngine.playDefeat();
      setResult({ won: false, stars: 0 });
    }
  }, [
    state.phase,
    state.winner,
    state.playerScore.total,
    state.playerScore.cleanCanastras,
    state.botScore.total,
    completeLevel,
    recordDefeat,
    difficulty,
  ]);

  // Turno automático do Bot
  useEffect(() => {
    if (isPaused || state.phase === 'game_over' || state.turn !== 'bot') {
      return;
    }
    botTimerRef.current = window.setTimeout(() => {
      setState((prev) => {
        if (prev.phase === 'game_over' || prev.turn !== 'bot') return prev;
        playFeel('drop');
        return runBotTurn(prev);
      });
      botTimerRef.current = null;
    }, 850);
    return () => {
      if (botTimerRef.current !== null) {
        window.clearTimeout(botTimerRef.current);
        botTimerRef.current = null;
      }
    };
  }, [state.turn, state.phase, state.turnNumber, isPaused]);

  const selectedCards = useMemo(
    () => state.playerHand.filter((c) => selectedIds.includes(c.id)),
    [state.playerHand, selectedIds],
  );

  const selectedMeldEval = useMemo(
    () => (selectedCards.length >= 3 ? evaluateBuracoMeld(selectedCards) : null),
    [selectedCards],
  );

  const compatibleMeldIds = useMemo(() => {
    if (state.phase !== 'play' || state.turn !== 'player' || selectedCards.length === 0) {
      return new Set<string>();
    }
    const set = new Set<string>();
    for (const meld of state.playerMelds) {
      if (evaluateBuracoMeld([...meld.cards, ...selectedCards]).valid) {
        set.add(meld.id);
      }
    }
    return set;
  }, [state.phase, state.turn, state.playerMelds, selectedCards]);

  const startNewMatch = useCallback(
    (levelOverride?: number) => {
      recordedEndRef.current = false;
      clearGameSession(sessionKey);
      setResult(null);
      setPauseOverlay('none');
      setSelectedIds([]);
      setFeedback(null);
      const lvl =
        levelOverride ??
        (progress as Partial<Record<string, Record<Difficulty, { level: number }>>>)['buraco']?.[
          difficulty
        ]?.level ??
        1;
      const salt = Math.floor(Math.random() * 1_000_000);
      setState(createBuracoGame(difficulty, lvl, (lvl * 6173 + salt) >>> 0));
    },
    [difficulty, progress, sessionKey],
  );

  const handleToggleSelect = useCallback(
    (cardId: string) => {
      if (isPaused || state.phase === 'game_over') return;
      playFeel('select');
      setSelectedIds((prev) =>
        prev.includes(cardId) ? prev.filter((id) => id !== cardId) : [...prev, cardId],
      );
    },
    [isPaused, state.phase],
  );

  const handleDrawStock = useCallback(() => {
    if (isPaused || state.phase !== 'draw' || state.turn !== 'player') return;
    const res = drawFromStock(state, 'player');
    if (res.ok) {
      playFeel('drop');
      setState(res.state);
    } else if (res.message) {
      playFeel('error');
      showFeedback(res.message);
    }
  }, [isPaused, state, showFeedback]);

  const handleTakeDiscard = useCallback(() => {
    if (isPaused || state.phase !== 'draw' || state.turn !== 'player') return;
    const res = takeDiscardPile(state, 'player');
    if (res.ok) {
      playFeel('combo');
      setState(res.state);
    } else if (res.message) {
      playFeel('error');
      showFeedback(res.message);
    }
  }, [isPaused, state, showFeedback]);

  const handleMeldSelected = useCallback(() => {
    if (isPaused || state.phase !== 'play' || state.turn !== 'player') return;
    const res = meldCardsFromHand(state, 'player', selectedIds);
    if (res.ok) {
      playFeel('combo');
      setState(res.state);
      setSelectedIds([]);
    } else {
      playFeel('error');
      showFeedback(res.message ?? 'Sequência inválida.');
    }
  }, [isPaused, state, selectedIds, showFeedback]);

  const handleAddToMeld = useCallback(
    (meldId: string) => {
      if (isPaused || state.phase !== 'play' || state.turn !== 'player') return;
      if (selectedIds.length === 0) {
        showFeedback('Selecione 1 ou mais cartas da mão para encaixar.');
        return;
      }
      const res = addCardsToMeld(state, 'player', meldId, selectedIds);
      if (res.ok) {
        playFeel('combo');
        setState(res.state);
        setSelectedIds([]);
      } else {
        playFeel('error');
        showFeedback(res.message ?? 'Não encaixa nesse jogo.');
      }
    },
    [isPaused, state, selectedIds, showFeedback],
  );

  const handleDiscardSelected = useCallback(() => {
    if (isPaused || state.phase !== 'play' || state.turn !== 'player') return;
    if (selectedIds.length !== 1) {
      playFeel('error');
      showFeedback('Selecione exatamente 1 carta para descartar.');
      return;
    }
    const res = discardCardFromHand(state, 'player', selectedIds[0]);
    if (res.ok) {
      playFeel('drop');
      setState(res.state);
      setSelectedIds([]);
    } else {
      playFeel('error');
      showFeedback(res.message ?? 'Não foi possível descartar.');
    }
  }, [isPaused, state, selectedIds, showFeedback]);

  const handleConfirmSurrender = useCallback(() => {
    setPauseOverlay('none');
    clearGameSession(sessionKey);
    recordDefeat();
    onBack();
  }, [onBack, recordDefeat, sessionKey]);

  const isPlayerDraw = state.phase === 'draw' && state.turn === 'player';
  const isPlayerPlay = state.phase === 'play' && state.turn === 'player';
  const topDiscard = state.discard[state.discard.length - 1] ?? null;

  return (
    <GameBackdrop
      backgroundUrl="/backgrounds/spider-bg.webp"
      overlayClassName="bg-slate-950/60"
    >
      <GameHud
        title="Buraco Aberto"
        levelLabel={`Turno #${state.turnNumber} • Monte ${state.stock.length}`}
        difficulty={difficulty}
        difficultyLabelOverride={getDifficultyLabelForGame(BURACO_GAME_ID, difficulty)}
        paused={isPaused}
        onBack={onBack}
        onPause={() => setPauseOverlay((m) => (m === 'paused' ? 'none' : 'paused'))}
        onSurrender={() => setPauseOverlay('confirm_surrender')}
        onRestart={() => startNewMatch()}
      />

      <main className="flex min-h-0 flex-1 flex-col items-center overflow-x-hidden overflow-y-auto px-2 py-2 sm:px-4">
        <div className="flex w-full max-w-3xl min-w-0 flex-1 flex-col gap-2 rounded-3xl border-[5px] border-[#5c3219] bg-[radial-gradient(ellipse_at_center,#176b43_0%,#0e4c2e_60%,#072b19_100%)] p-2.5 shadow-[inset_0_0_40px_rgba(0,0,0,0.55),0_12px_28px_rgba(0,0,0,0.5)] sm:gap-2.5 sm:p-4">
          {/* Topo: Resumo do Bot */}
          <div className="flex min-w-0 flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/15 bg-black/35 px-3 py-2 text-white">
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <span className="rounded-lg bg-rose-500/30 px-2 py-0.5 text-[13px] font-black text-rose-100 ring-1 ring-rose-300/40">
                Bot
              </span>
              <span className="text-[13px] font-bold text-emerald-100">
                {state.botHand.length} cartas
              </span>
              <span className="rounded-full bg-white/10 px-2 py-0.5 text-[13px] font-black text-amber-200">
                {state.botTookMorto ? 'Morto pego' : 'Morto: 11'}
              </span>
            </div>
            <div className="font-mono text-sm font-black text-amber-300">
              {state.botScore.total} pts
            </div>
          </div>

          {/* Jogos do Bot */}
          {state.botMelds.length > 0 && (
            <div className="grid min-w-0 grid-cols-1 gap-1.5 sm:grid-cols-2">
              {state.botMelds.map((meld) => (
                <MeldRow key={meld.id} meld={meld} />
              ))}
            </div>
          )}

          {/* Centro: Monte + Lixo + Mensagem de Turno */}
          <div className="flex min-w-0 flex-col items-center gap-2 rounded-2xl border border-white/15 bg-black/25 p-2.5 sm:flex-row sm:justify-between sm:px-4">
            <div className="flex items-center gap-3">
              {/* Monte de compra */}
              <button
                type="button"
                disabled={!isPlayerDraw}
                onClick={handleDrawStock}
                aria-label="Comprar do monte"
                className={`flex min-h-[44px] flex-col items-center gap-1 rounded-xl p-1 transition-transform focus:outline-none ${
                  isPlayerDraw
                    ? 'cursor-pointer ring-2 ring-amber-300/80 hover:scale-105 active:scale-95'
                    : 'cursor-default opacity-80'
                }`}
              >
                <BuracoCardBack compact />
                <span className="rounded-full bg-black/50 px-2 py-0.5 text-[13px] font-black text-white">
                  Monte ({state.stock.length})
                </span>
              </button>

              {/* Lixo aberto */}
              <button
                type="button"
                disabled={!isPlayerDraw || state.discard.length === 0}
                onClick={handleTakeDiscard}
                aria-label="Pegar todo o lixo"
                className={`flex min-h-[44px] flex-col items-center gap-1 rounded-xl p-1 transition-transform focus:outline-none ${
                  isPlayerDraw && state.discard.length > 0
                    ? 'cursor-pointer ring-2 ring-sky-300/80 hover:scale-105 active:scale-95'
                    : 'cursor-default opacity-85'
                }`}
              >
                {topDiscard ? (
                  <BuracoCard card={topDiscard} compact />
                ) : (
                  <div className="flex h-[62px] w-[44px] items-center justify-center rounded-lg border-2 border-dashed border-white/35 text-xs font-bold text-white/60 sm:h-[74px] sm:w-[52px]">
                    Vazio
                  </div>
                )}
                <span className="rounded-full bg-black/50 px-2 py-0.5 text-[13px] font-black text-sky-200">
                  Lixo ({state.discard.length})
                </span>
              </button>
            </div>

            <div className="flex min-w-0 flex-1 flex-col items-center gap-1 text-center sm:items-end sm:text-right">
              <div
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-extrabold ${
                  state.turn === 'player'
                    ? 'bg-emerald-400 text-slate-950'
                    : 'bg-rose-500/80 text-white'
                }`}
              >
                <span>
                  {state.phase === 'game_over'
                    ? 'Partida Encerrada'
                    : state.turn === 'bot'
                      ? 'Vez do Bot'
                      : isPlayerDraw
                        ? 'Sua Vez: Comprar'
                        : 'Sua Vez: Baixar ou Descartar'}
                </span>
              </div>
              <p className="text-sm font-extrabold text-emerald-50">
                {feedback ?? state.lastAction}
              </p>
              <div className="flex flex-wrap justify-center gap-1.5 text-[13px] font-black text-amber-200 sm:justify-end">
                <span className="rounded bg-black/40 px-2 py-0.5">
                  Seu placar: {state.playerScore.total} pts
                </span>
                <span className="rounded bg-black/40 px-2 py-0.5">
                  {state.playerTookMorto ? 'Morto pego' : 'Seu morto: 11'}
                </span>
                <span className="rounded bg-black/40 px-2 py-0.5">
                  Canastras: {state.playerScore.cleanCanastras + state.playerScore.dirtyCanastras}
                </span>
              </div>
            </div>
          </div>

          {/* Seus jogos na mesa */}
          <div className="flex min-w-0 flex-col gap-1.5">
            <div className="flex flex-wrap items-center justify-between gap-1 px-1">
              <span className="text-[13px] font-black tracking-wide text-emerald-100 uppercase">
                Seus Jogos ({state.playerMelds.length})
              </span>
              {compatibleMeldIds.size > 0 && (
                <span className="text-[13px] font-black text-amber-300">
                  Toque em um jogo destacado para encaixar
                </span>
              )}
            </div>
            {state.playerMelds.length === 0 ? (
              <div className="rounded-xl border border-dashed border-white/25 bg-black/15 px-3 py-2.5 text-center text-[13px] font-bold text-emerald-100/85">
                Baixe sequências de 3+ cartas do mesmo naipe (carta 2 é coringa).
              </div>
            ) : (
              <div className="grid min-w-0 grid-cols-1 gap-1.5 sm:grid-cols-2">
                {state.playerMelds.map((meld) => {
                  const accepts = compatibleMeldIds.has(meld.id);
                  return (
                    <MeldRow
                      key={meld.id}
                      meld={meld}
                      canAcceptSelection={accepts}
                      onClick={isPlayerPlay ? () => handleAddToMeld(meld.id) : undefined}
                    />
                  );
                })}
              </div>
            )}
          </div>

          {/* Barra de ações táteis (>= 44px, zero emojis) */}
          <div className="grid min-w-0 grid-cols-2 gap-1.5 sm:grid-cols-4">
            {isPlayerDraw ? (
              <>
                <button
                  type="button"
                  onClick={handleDrawStock}
                  className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-b-2 border-amber-300 border-b-amber-600 bg-amber-400 px-3 py-2 text-[13px] font-black text-slate-950 active:scale-95 sm:text-sm"
                >
                  <Layers className="h-4 w-4 shrink-0" />
                  <span>Comprar</span>
                </button>
                <button
                  type="button"
                  disabled={state.discard.length === 0}
                  onClick={handleTakeDiscard}
                  className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-b-2 border-sky-300 border-b-sky-700 bg-sky-500 px-3 py-2 text-[13px] font-black text-white disabled:opacity-45 active:scale-95 sm:text-sm"
                >
                  <ArrowDownToLine className="h-4 w-4 shrink-0" />
                  <span>Pegar Lixo</span>
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  disabled={!isPlayerPlay || !selectedMeldEval?.valid}
                  onClick={handleMeldSelected}
                  className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-b-2 border-emerald-300 border-b-emerald-800 bg-emerald-500 px-3 py-2 text-[13px] font-black text-white disabled:opacity-45 active:scale-95 sm:text-sm"
                >
                  <Plus className="h-4 w-4 shrink-0" />
                  <span>Baixar Jogo</span>
                </button>
                <button
                  type="button"
                  disabled={!isPlayerPlay || selectedIds.length !== 1}
                  onClick={handleDiscardSelected}
                  className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-b-2 border-rose-300 border-b-rose-800 bg-rose-500 px-3 py-2 text-[13px] font-black text-white disabled:opacity-45 active:scale-95 sm:text-sm"
                >
                  <Send className="h-4 w-4 shrink-0" />
                  <span>Descartar</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => {
                playFeel('tap');
                setState((prev) => toggleBuracoSortMode(prev));
              }}
              className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-white/25 bg-white/15 px-3 py-2 text-[13px] font-black text-white active:scale-95 sm:text-sm"
            >
              <ArrowUpDown className="h-4 w-4 shrink-0" />
              <span>Ordenar: {state.sortMode === 'suit' ? 'Naipe' : 'Valor'}</span>
            </button>

            <button
              type="button"
              disabled={selectedIds.length === 0}
              onClick={() => {
                playFeel('tap');
                setSelectedIds([]);
              }}
              className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-white/25 bg-white/15 px-3 py-2 text-[13px] font-black text-white disabled:opacity-40 active:scale-95 sm:text-sm"
            >
              <X className="h-4 w-4 shrink-0" />
              <span>Limpar ({selectedIds.length})</span>
            </button>
          </div>

          {/* Sua Mão */}
          <div className="mt-auto flex min-w-0 flex-col gap-1.5 rounded-2xl border border-white/15 bg-black/30 p-2">
            <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 px-1 text-[13px] font-black text-emerald-100">
              <span>Sua Mão ({state.playerHand.length} cartas)</span>
              <span className="text-amber-300">
                {selectedMeldEval?.valid
                  ? selectedMeldEval.isCanastra
                    ? `Canastra ${selectedMeldEval.canastraType === 'clean' ? 'Limpa' : 'Suja'} pronta!`
                    : 'Sequência válida!'
                  : `${selectedIds.length} selecionada${selectedIds.length === 1 ? '' : 's'}`}
              </span>
            </div>
            <div className="flex max-w-full flex-wrap justify-center gap-1 pt-1 sm:gap-1.5">
              {state.playerHand.map((card) => (
                <BuracoCard
                  key={card.id}
                  card={card}
                  selected={selectedIds.includes(card.id)}
                  onClick={() => handleToggleSelect(card.id)}
                />
              ))}
            </div>
          </div>
        </div>
      </main>

      <GamePauseModal
        mode={pauseOverlay}
        gameTitle="Buraco Aberto"
        onResume={() => setPauseOverlay('none')}
        onRestart={() => startNewMatch()}
        onRequestSurrender={() => setPauseOverlay('confirm_surrender')}
        onConfirmSurrender={handleConfirmSurrender}
      />

      <GameResultModal
        open={Boolean(result)}
        won={Boolean(result?.won)}
        title={
          state.winner === 'player'
            ? 'Vitória no Buraco!'
            : state.winner === 'draw'
              ? 'Empate!'
              : 'Derrota no Buraco'
        }
        subtitle={state.lastAction}
        stars={result?.stars ?? 0}
        stats={[
          { label: 'Seus pontos', value: state.playerScore.total },
          { label: 'Pontos do Bot', value: state.botScore.total },
          {
            label: 'Canastras Limpas',
            value: state.playerScore.cleanCanastras,
          },
          {
            label: 'Canastras Sujas',
            value: state.playerScore.dirtyCanastras,
          },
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
