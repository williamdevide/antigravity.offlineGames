import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Check,
  Clock,
  Crown,
  Gift,
  Infinity as InfinityIcon,
  Info,
  Sparkles,
  Star,
  X,
  Zap,
} from 'lucide-react';
import {
  ENERGY_COST_NEW_MATCH,
  ENERGY_FREE_REFILL_AMOUNT,
  ENERGY_STAR_EXCHANGE_AMOUNT,
  ENERGY_STAR_EXCHANGE_COST,
  MAX_ENERGY,
  formatEnergyCountdown,
  getLocalDateKey,
  getMsUntilNextEnergy,
} from '../data/retention';
import { rewardProvider } from '../services/rewardProvider';
import { getAvailableStars, useGameStore } from '../store/useGameStore';
import { audioEngine } from '../utils/audio';
import { triggerHaptic } from '../utils/haptics';

interface EnergyModalProps {
  open: boolean;
  onClose: () => void;
}

interface FeedbackState {
  tone: 'success' | 'warning';
  message: string;
}

export function EnergyModal({ open, onClose }: EnergyModalProps) {
  const {
    energy,
    energyUpdatedAt,
    entitlements,
    lastFreeRefillDate,
    progress,
    bonusStars,
    spentStars,
    lostStars,
    syncEnergy,
    claimDailyFreeRefill,
    exchangeStarsForEnergy,
  } = useGameStore();

  const [nowMs, setNowMs] = useState(() => Date.now());
  const [feedback, setFeedback] = useState<FeedbackState | null>(null);
  // Mantém referência estável de onClose para evitar re-disparo do useEffect quando o pai passa callback inline
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) {
      setFeedback(null);
      return;
    }

    syncEnergy();
    setNowMs(Date.now());

    const timer = window.setInterval(() => {
      const current = Date.now();
      setNowMs(current);
      syncEnergy(current);
    }, 1000);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        audioEngine.playTap();
        onCloseRef.current();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, syncEnergy]);

  const availableStars = getAvailableStars(progress, spentStars, lostStars, bonusStars);
  const todayKey = getLocalDateKey();
  const isUnlimited = entitlements.unlimitedEnergy;
  const msUntilNext = isUnlimited
    ? 0
    : getMsUntilNextEnergy(energy, energyUpdatedAt, nowMs);
  const energyPercent = isUnlimited
    ? 100
    : Math.max(0, Math.min(100, Math.round((energy / MAX_ENERGY) * 100)));
  const canClaimFreeToday = rewardProvider.canOfferFreeDailyRefill(
    lastFreeRefillDate,
    todayKey,
  );
  const vipPlans = rewardProvider.getVipPlans();

  const handleFreeRefill = () => {
    audioEngine.playTap();
    triggerHaptic(12);
    const res = claimDailyFreeRefill();
    if (res.ok) {
      audioEngine.playPurchase();
      triggerHaptic([12, 35, 16]);
      setFeedback({
        tone: 'success',
        message: `+${ENERGY_FREE_REFILL_AMOUNT} ⚡ recebidas na recarga gratuita de hoje!`,
      });
    } else {
      setFeedback({
        tone: 'warning',
        message: 'Você já resgatou sua recarga gratuita hoje. Volte amanhã!',
      });
    }
  };

  const handleStarExchange = () => {
    audioEngine.playTap();
    triggerHaptic(12);
    const res = exchangeStarsForEnergy();
    if (res.ok) {
      audioEngine.playPurchase();
      triggerHaptic([12, 35, 16]);
      setFeedback({
        tone: 'success',
        message: `Troca concluída! +${ENERGY_STAR_EXCHANGE_AMOUNT} ⚡ adicionadas à sua barra.`,
      });
    } else if (res.reason === 'already_full') {
      setFeedback({
        tone: 'warning',
        message: `Sua energia já está cheia (${energy}/${MAX_ENERGY} ⚡)!`,
      });
    } else {
      setFeedback({
        tone: 'warning',
        message: `Saldo insuficiente: você tem ${availableStars} ⭐ e precisa de ${ENERGY_STAR_EXCHANGE_COST} ⭐.`,
      });
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => {
            audioEngine.playTap();
            onClose();
          }}
          className="fixed inset-0 z-[60] flex items-end justify-center bg-black/65 backdrop-blur-xs sm:items-center sm:p-4"
        >
          <motion.section
            role="dialog"
            aria-modal="true"
            aria-label="Energia Arcade"
            data-energy-modal="true"
            initial={{ y: '100%', opacity: 0.9 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: '100%', opacity: 0.9 }}
            transition={{ type: 'spring', stiffness: 360, damping: 32 }}
            onClick={(e) => e.stopPropagation()}
            className="milkfed-card arcade-card-shadow pb-safe flex max-h-[90dvh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl border-t sm:rounded-3xl sm:border"
          >
            {/* Alça superior do Bottom Sheet */}
            <div className="flex shrink-0 flex-col items-center px-4 pt-2.5 pb-2">
              <span
                aria-hidden="true"
                className="h-1.5 w-12 rounded-full bg-[var(--border-subtle)]"
              />

              <div className="mt-2.5 flex w-full items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-500">
                    <Zap className="h-5 w-5 fill-amber-400 text-amber-500" />
                  </span>
                  <div>
                    <h2 className="text-lg leading-tight font-black tracking-tight">
                      Energia Arcade
                    </h2>
                    <p className="milkfed-text-secondary text-[13px] font-semibold">
                      Recarrega automaticamente mesmo offline
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  data-energy-close-btn="true"
                  aria-label="Fechar painel de energia"
                  onClick={() => {
                    audioEngine.playTap();
                    onClose();
                  }}
                  className="milkfed-elevated milkfed-text-primary flex h-10 w-10 items-center justify-center rounded-2xl border shadow-2xs active:scale-95"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {/* Corpo rolável */}
            <div className="min-h-0 flex-1 overflow-y-auto px-4 pt-2 pb-4">
              <div className="flex flex-col gap-3.5">
                {/* Medidor Visual de Energia + Cronômetro ao vivo */}
                <div className="milkfed-elevated rounded-3xl border p-4 shadow-2xs">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <Zap className="h-5 w-5 fill-amber-400 text-amber-500" />
                      {isUnlimited ? (
                        <span className="inline-flex items-center gap-1 font-mono text-xl font-black text-emerald-600 dark:text-emerald-400">
                          <InfinityIcon className="h-5 w-5" />
                          Ilimitada
                        </span>
                      ) : (
                        <span
                          data-energy-value="true"
                          className="font-mono text-2xl font-black tracking-tight"
                        >
                          {energy}{' '}
                          <span className="milkfed-text-secondary text-base font-extrabold">
                            / {MAX_ENERGY} ⚡
                          </span>
                        </span>
                      )}
                    </div>

                    {!isUnlimited && energy < MAX_ENERGY ? (
                      <span
                        data-energy-countdown="true"
                        className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-1 font-mono text-[13px] font-black text-amber-700 dark:text-amber-300"
                      >
                        <Clock className="h-3.5 w-3.5" />
                        +1 ⚡ em {formatEnergyCountdown(msUntilNext)}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-1 text-[13px] font-black text-emerald-700 dark:text-emerald-300">
                        <Check className="h-3.5 w-3.5 stroke-[3]" />
                        {isUnlimited ? 'Passe Ativo' : energy > MAX_ENERGY ? 'Com Bônus!' : 'Cheia!'}
                      </span>
                    )}
                  </div>

                  {/* Barra de progresso */}
                  <div className="milkfed-muted mt-3 h-4 w-full overflow-hidden rounded-full border p-0.5">
                    <motion.div
                      initial={false}
                      animate={{ width: `${energyPercent}%` }}
                      transition={{ type: 'spring', stiffness: 260, damping: 28 }}
                      className={`h-full rounded-full ${
                        isUnlimited || energy >= ENERGY_COST_NEW_MATCH
                          ? 'bg-gradient-to-r from-amber-400 via-[#FF6B00] to-orange-500'
                          : 'bg-gradient-to-r from-rose-500 to-amber-500'
                      }`}
                    />
                  </div>

                  <p className="milkfed-text-secondary mt-2.5 flex items-start gap-1.5 text-[13px] leading-snug font-bold">
                    <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent-strong)]" />
                    <span>
                      Cada nova partida usa {ENERGY_COST_NEW_MATCH} ⚡ • Retomar partidas salvas é
                      grátis!
                    </span>
                  </p>
                </div>

                {/* Feedback imediato das ações */}
                <AnimatePresence mode="wait">
                  {feedback && (
                    <motion.div
                      key={feedback.message}
                      data-energy-feedback="true"
                      initial={{ opacity: 0, y: -6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      className={`rounded-2xl border px-3.5 py-2.5 text-[13px] font-extrabold ${
                        feedback.tone === 'success'
                          ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-900/70 dark:bg-emerald-950/50 dark:text-emerald-300'
                          : 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-900/70 dark:bg-amber-950/50 dark:text-amber-300'
                      }`}
                    >
                      {feedback.message}
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Ação 1: Recarga Gratuita do Dia */}
                <div className="milkfed-elevated flex items-center justify-between gap-3 rounded-3xl border p-3.5 shadow-2xs">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                      <Gift className="h-5 w-5" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-[15px] font-black">Recarga Gratuita do Dia</p>
                      <p className="milkfed-text-secondary text-[13px] font-semibold">
                        +{ENERGY_FREE_REFILL_AMOUNT} ⚡ de presente • 1× por dia
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    data-energy-free-refill-btn="true"
                    disabled={!canClaimFreeToday}
                    onClick={handleFreeRefill}
                    className={`min-h-[44px] shrink-0 rounded-2xl px-3.5 py-2 text-[13px] font-black transition-transform active:scale-95 ${
                      canClaimFreeToday
                        ? 'arcade-btn-3d border-b-emerald-700 bg-emerald-500 text-white shadow-sm'
                        : 'milkfed-muted milkfed-text-secondary cursor-not-allowed border opacity-75'
                    }`}
                  >
                    {canClaimFreeToday ? `+${ENERGY_FREE_REFILL_AMOUNT} ⚡ Grátis` : 'Usada ✓'}
                  </button>
                </div>

                {/* Ação 2: Trocar Estrelas por Energia */}
                <div className="milkfed-elevated flex items-center justify-between gap-3 rounded-3xl border p-3.5 shadow-2xs">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-500">
                      <Star className="h-5 w-5 fill-amber-400 text-amber-500" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[15px] leading-tight font-black">
                        Trocar {ENERGY_STAR_EXCHANGE_COST} ⭐ por +{ENERGY_STAR_EXCHANGE_AMOUNT} ⚡
                      </p>
                      <p className="milkfed-text-secondary text-[13px] font-semibold">
                        Seu saldo atual:{' '}
                        <span className="font-mono font-black text-[var(--text-primary)]">
                          {availableStars} ⭐
                        </span>
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    data-energy-star-refill-btn="true"
                    onClick={handleStarExchange}
                    className={`arcade-btn-3d min-h-[44px] shrink-0 rounded-2xl px-3.5 py-2 text-[13px] font-black shadow-sm ${
                      availableStars >= ENERGY_STAR_EXCHANGE_COST && energy < MAX_ENERGY
                        ? 'border-b-[#C2410C] bg-[#FF6B00] text-white'
                        : 'milkfed-muted milkfed-text-secondary border border-b-2'
                    }`}
                  >
                    Trocar {ENERGY_STAR_EXCHANGE_COST} ⭐
                  </button>
                </div>

                {/* Prévia Ética do Futuro Passe Energia Ilimitada */}
                {vipPlans.length > 0 && (
                  <div
                    data-energy-vip-preview="true"
                    className="milkfed-muted rounded-3xl border p-3.5"
                  >
                    {vipPlans.map((plan) => (
                      <div key={plan.id} className="flex flex-col gap-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-violet-500/15 text-[var(--accent-violet)]">
                              <Crown className="h-5 w-5" />
                            </span>
                            <div>
                              <h3 className="text-[15px] leading-tight font-black">{plan.name}</h3>
                              <p className="milkfed-text-secondary text-[13px] font-semibold">
                                {plan.tagline}
                              </p>
                            </div>
                          </div>

                          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-violet-600/15 px-2.5 py-1 text-[13px] font-black text-[var(--accent-violet)]">
                            <Sparkles className="h-3.5 w-3.5" />
                            Em breve
                          </span>
                        </div>

                        <ul className="space-y-1.5 pl-1">
                          {plan.perks.map((perk) => (
                            <li
                              key={perk}
                              className="milkfed-text-secondary flex items-center gap-2 text-[13px] font-semibold"
                            >
                              <Check className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                              <span>{perk}</span>
                            </li>
                          ))}
                        </ul>

                        <p className="milkfed-text-secondary border-t border-[var(--border-subtle)] pt-2 text-[13px] font-bold">
                          {plan.priceLabel} • Nenhuma cobrança ativa nesta versão offline.
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </motion.section>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
