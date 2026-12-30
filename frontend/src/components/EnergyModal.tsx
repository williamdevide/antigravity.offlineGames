import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Check,
  Clock,
  Crown,
  Gift,
  Infinity as InfinityIcon,
  Info,
  Lightbulb,
  PlayCircle,
  RotateCcw,
  Shield,
  Sparkles,
  Star,
  WifiOff,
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
import {
  REWARDED_AD_MAX_ENERGY_PER_DAY,
  REWARDED_ENERGY_BONUS,
  VIP_ANNUAL_STARS_BONUS,
  canWatchRewardedAd,
  getVipPlans,
  isStoreFreeMode,
  rewardProvider,
  type ProductId,
} from '../services/rewardProvider';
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
    vipPlanId,
    ownedProductIds,
    rewardedAdsLog,
    lastFreeRefillDate,
    progress,
    bonusStars,
    spentStars,
    lostStars,
    syncEnergy,
    claimDailyFreeRefill,
    exchangeStarsForEnergy,
    claimRewardedAdBonus,
    applyPurchasedProduct,
    applyRestoredPurchases,
  } = useGameStore();

  const [nowMs, setNowMs] = useState(() => Date.now());
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine,
  );
  const [feedback, setFeedback] = useState<FeedbackState | null>(null);
  const [adLoading, setAdLoading] = useState(false);
  const [buyingPlanId, setBuyingPlanId] = useState<ProductId | null>(null);
  const [restoring, setRestoring] = useState(false);
  // Mantém referência estável de onClose para evitar re-disparo do useEffect quando o pai passa callback inline
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const syncOnline = () => setIsOnline(navigator.onLine);
    window.addEventListener('online', syncOnline);
    window.addEventListener('offline', syncOnline);
    return () => {
      window.removeEventListener('online', syncOnline);
      window.removeEventListener('offline', syncOnline);
    };
  }, []);

  useEffect(() => {
    if (!open) {
      setFeedback(null);
      setAdLoading(false);
      setBuyingPlanId(null);
      setRestoring(false);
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
  const vipPlans = getVipPlans();
  const storeFree = isStoreFreeMode();
  const isSandbox = rewardProvider.isSandboxMode();
  const adCheck = canWatchRewardedAd('energy', {
    log: rewardedAdsLog,
    now: nowMs,
    today: todayKey,
    isOnline,
  });
  const activeVipPlanId = vipPlanId ?? entitlements.activePlanId ?? null;
  const cooldownSeconds = Math.ceil(adCheck.cooldownRemainingMs / 1000);

  const handleRewardedEnergyAd = async () => {
    if (adLoading) return;
    audioEngine.playTap();
    triggerHaptic(12);
    setAdLoading(true);
    try {
      const result = await rewardProvider.watchRewardedAd('energy', {
        log: rewardedAdsLog,
        now: Date.now(),
        today: getLocalDateKey(),
        isOnline,
        isVip: isUnlimited,
      });
      if (result.ok) {
        const claimed = claimRewardedAdBonus('energy', result.rewardAmount || REWARDED_ENERGY_BONUS);
        audioEngine.playPurchase();
        triggerHaptic([12, 35, 16]);
        setFeedback({
          tone: 'success',
          message:
            claimed.added > 0
              ? `+${claimed.added} de energia adicionadas pelo anúncio opcional${result.simulated ? ' (Modo teste).' : '!'}`
              : 'Anúncio concluído! Sua energia já está no limite máximo de bônus.',
        });
      } else {
        setFeedback({
          tone: 'warning',
          message: result.message ?? 'Anúncio premiado indisponível no momento.',
        });
      }
    } finally {
      setAdLoading(false);
    }
  };

  const handleBuyVipPlan = async (planId: ProductId, planName: string) => {
    if (buyingPlanId) return;
    audioEngine.playTap();
    triggerHaptic(12);
    setBuyingPlanId(planId);
    try {
      const res = await rewardProvider.purchaseProduct(planId);
      if (res.ok) {
        const applied = applyPurchasedProduct(planId);
        audioEngine.playPurchase();
        triggerHaptic([16, 35, 16]);
        setFeedback({
          tone: 'success',
          message: applied.alreadyOwned
            ? `${planName} já está ativo na sua conta!`
            : planId === 'vip_annual'
              ? `${planName} ativado! +${VIP_ANNUAL_STARS_BONUS} estrelas anuais e os 3 itens exclusivos (Nova Clube, Fênix Solar e sofá Lounge Clube Anual) foram desbloqueados${res.simulated ? ' (Modo teste, sem cobrança real).' : '!'}`
              : planId === 'vip_lifetime'
                ? `${planName} ativado! Selo Coroa Dourada e os 3 itens exclusivos (Soberano Eterno, Slime Coroa e tapete Brasão Real Vitalício) foram desbloqueados${res.simulated ? ' (Modo teste, sem cobrança real).' : '!'}`
                : `${planName} ativado com sucesso${res.simulated ? ' (Modo teste, sem cobrança real).' : '!'}`,
        });
      } else {
        setFeedback({
          tone: 'warning',
          message: res.message ?? 'Não foi possível concluir a assinatura agora.',
        });
      }
    } finally {
      setBuyingPlanId(null);
    }
  };

  const handleRestorePurchases = async () => {
    if (restoring) return;
    audioEngine.playTap();
    triggerHaptic(10);
    setRestoring(true);
    try {
      const res = await rewardProvider.restorePurchases(ownedProductIds);
      if (res.ok) {
        const restored = applyRestoredPurchases(res.restoredProductIds);
        if (restored.length > 0) {
          audioEngine.playPurchase();
          setFeedback({
            tone: 'success',
            message: `${restored.length} compra(s) restaurada(s) com sucesso${res.simulated ? ' (Modo teste).' : '.'}`,
          });
        } else {
          setFeedback({
            tone: 'warning',
            message: res.message ?? 'Nenhuma compra anterior encontrada para restaurar.',
          });
        }
      } else {
        setFeedback({
          tone: 'warning',
          message: res.message ?? 'Não foi possível restaurar compras agora.',
        });
      }
    } finally {
      setRestoring(false);
    }
  };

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
            <div className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto px-4 pt-2 pb-4">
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
                    className={`flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-2xl px-3.5 py-2 text-[13px] font-black transition-transform active:scale-95 ${
                      canClaimFreeToday
                        ? 'arcade-btn-3d border-b-emerald-700 bg-emerald-500 text-white shadow-sm'
                        : 'milkfed-muted milkfed-text-secondary cursor-not-allowed border opacity-75'
                    }`}
                  >
                    {canClaimFreeToday ? (
                      <>
                        <Zap className="h-4 w-4 shrink-0 fill-current" />
                        <span>+{ENERGY_FREE_REFILL_AMOUNT} Grátis</span>
                      </>
                    ) : (
                      <>
                        <Check className="h-4 w-4 shrink-0 stroke-[3]" />
                        <span>Usada</span>
                      </>
                    )}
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
                    className={`arcade-btn-3d flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-2xl px-3.5 py-2 text-[13px] font-black shadow-sm ${
                      availableStars >= ENERGY_STAR_EXCHANGE_COST && energy < MAX_ENERGY
                        ? 'border-b-[#C2410C] bg-[#FF6B00] text-white'
                        : 'milkfed-muted milkfed-text-secondary border border-b-2'
                    }`}
                  >
                    <Star className="h-4 w-4 shrink-0 fill-current" />
                    <span>Trocar {ENERGY_STAR_EXCHANGE_COST}</span>
                  </button>
                </div>

                {/* Ação 3: Anúncio Premiado Opcional (+15 energia) */}
                {!storeFree && !isUnlimited && (
                  <div className="milkfed-elevated flex flex-col gap-2.5 rounded-3xl border p-3.5 shadow-2xs">
                    <div className="flex min-w-0 items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-sky-500/15 text-sky-600 dark:text-sky-400">
                          <PlayCircle className="h-5 w-5" />
                        </span>
                        <div className="min-w-0">
                          <p className="text-[15px] leading-tight font-black">
                            Anúncio opcional (+{REWARDED_ENERGY_BONUS} energia)
                          </p>
                          <p className="milkfed-text-secondary text-[13px] font-semibold">
                            {adCheck.remainingToday}/{REWARDED_AD_MAX_ENERGY_PER_DAY} restantes hoje
                            {isSandbox ? ' • Modo teste' : ''}
                          </p>
                        </div>
                      </div>
                    </div>

                    {!isOnline && (
                      <p className="flex items-center gap-1.5 rounded-xl bg-amber-500/10 px-2.5 py-1.5 text-[13px] font-bold text-amber-800 dark:text-amber-300">
                        <WifiOff className="h-4 w-4 shrink-0" />
                        <span>Conecte-se à internet para assistir a anúncios opcionais.</span>
                      </p>
                    )}

                    <button
                      type="button"
                      data-energy-rewarded-ad-btn="true"
                      disabled={!adCheck.allowed || adLoading}
                      onClick={() => void handleRewardedEnergyAd()}
                      className={`flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-black transition-transform active:scale-95 ${
                        adCheck.allowed && !adLoading
                          ? 'arcade-btn-3d border-b-sky-800 bg-sky-600 text-white shadow-sm'
                          : 'milkfed-muted milkfed-text-secondary cursor-not-allowed border opacity-80'
                      }`}
                    >
                      <PlayCircle className="h-4.5 w-4.5 shrink-0" />
                      <span>
                        {adLoading
                          ? 'Carregando anúncio...'
                          : !isOnline
                            ? 'Disponível online'
                            : adCheck.reason === 'daily_limit'
                              ? 'Limite diário atingido'
                              : adCheck.reason === 'cooldown'
                                ? `Aguarde ${cooldownSeconds}s`
                                : `Assistir anúncio (+${REWARDED_ENERGY_BONUS} energia)`}
                      </span>
                    </button>
                  </div>
                )}

                {/* Planos VIP: 3 opções éticas */}
                {!storeFree && vipPlans.length > 0 && (
                  <div
                    data-energy-vip-preview="true"
                    className="milkfed-muted flex min-w-0 flex-col gap-3 rounded-3xl border p-3.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-500/20 text-amber-600 dark:text-amber-300">
                          <Crown className="h-5 w-5" />
                        </span>
                        <div className="min-w-0">
                          <h3 className="text-[15px] leading-tight font-black">
                            Planos VIP Apoio Ético
                          </h3>
                          <p className="milkfed-text-secondary text-[13px] font-semibold">
                            Compare os planos e apoie sem pay-to-win
                          </p>
                        </div>
                      </div>
                      {isSandbox && (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-1 text-[13px] font-black text-amber-800 dark:text-amber-300">
                          <Sparkles className="h-3.5 w-3.5" />
                          Modo teste
                        </span>
                      )}
                    </div>

                    <div className="flex flex-col gap-3">
                      {vipPlans.map((plan) => {
                        const planId = plan.id as ProductId;
                        const isOwned =
                          ownedProductIds.includes(planId) || activeVipPlanId === planId;
                        const isActivePlan = activeVipPlanId === planId;
                        const isBuying = buyingPlanId === planId;
                        const isAnnual = plan.id === 'vip_annual';
                        const isLifetime = plan.id === 'vip_lifetime';

                        const cardStyle = isActivePlan
                          ? 'border-emerald-500 ring-2 ring-emerald-500/30 bg-[var(--surface-elevated)]'
                          : isAnnual
                            ? 'border-emerald-500/75 bg-gradient-to-br from-emerald-500/14 via-[var(--surface-elevated)] to-amber-500/10 shadow-sm'
                            : isLifetime
                              ? 'border-amber-500/80 bg-gradient-to-br from-amber-500/16 via-[var(--surface-elevated)] to-yellow-500/8 shadow-sm'
                              : 'milkfed-elevated border-[var(--border-subtle)]';

                        const badgeStyle = isAnnual
                          ? 'bg-emerald-500 text-white shadow-2xs'
                          : isLifetime
                            ? 'bg-amber-400 text-slate-950 shadow-2xs'
                            : 'bg-sky-500/15 text-sky-700 dark:text-sky-300';

                        const buttonStyle = isActivePlan
                          ? 'milkfed-muted cursor-default border text-emerald-700 dark:text-emerald-300'
                          : isOwned
                            ? 'milkfed-elevated milkfed-text-primary border border-b-2'
                            : isAnnual
                              ? 'arcade-btn-3d border-b-emerald-800 bg-emerald-600 text-white shadow-sm'
                              : isLifetime
                                ? 'arcade-btn-3d border-b-amber-700 bg-amber-400 text-slate-950 shadow-sm'
                                : 'arcade-btn-3d border-b-[#C2410C] bg-[#FF6B00] text-white shadow-xs';

                        return (
                          <div
                            key={plan.id}
                            data-vip-plan-card={plan.id}
                            className={`flex min-w-0 flex-col gap-2.5 rounded-2xl border-2 p-3.5 transition-all ${cardStyle}`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  {(isAnnual || isLifetime) && (
                                    <span
                                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg ${
                                        isAnnual
                                          ? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-300'
                                          : 'bg-amber-400/25 text-amber-600 dark:text-amber-300'
                                      }`}
                                    >
                                      {isAnnual ? (
                                        <Sparkles className="h-3.5 w-3.5" />
                                      ) : (
                                        <Crown className="h-3.5 w-3.5" />
                                      )}
                                    </span>
                                  )}
                                  <h4 className="text-[15px] leading-tight font-black">
                                    {plan.name}
                                  </h4>
                                  {plan.badge && !isActivePlan && (
                                    <span
                                      className={`rounded-full px-2 py-0.5 text-[13px] font-black ${badgeStyle}`}
                                    >
                                      {plan.badge}
                                    </span>
                                  )}
                                  {isActivePlan && (
                                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2 py-0.5 text-[13px] font-black text-emerald-700 dark:text-emerald-300">
                                      <Check className="h-3.5 w-3.5 stroke-[3]" />
                                      Ativo
                                    </span>
                                  )}
                                  {isOwned && !isActivePlan && (
                                    <span className="inline-flex items-center gap-1 rounded-full bg-slate-500/20 px-2 py-0.5 text-[13px] font-black text-[var(--text-primary)]">
                                      <Check className="h-3.5 w-3.5 stroke-[3]" />
                                      Adquirido
                                    </span>
                                  )}
                                </div>
                                <p className="milkfed-text-secondary mt-1 text-[13px] leading-snug font-semibold">
                                  {plan.tagline}
                                </p>
                              </div>
                              <span
                                className={`shrink-0 font-mono text-sm font-black ${
                                  isAnnual
                                    ? 'text-emerald-700 dark:text-emerald-300'
                                    : isLifetime
                                      ? 'text-amber-700 dark:text-amber-300'
                                      : 'text-[var(--accent-strong)]'
                                }`}
                              >
                                {plan.priceLabel}
                              </span>
                            </div>

                            {/* Chips comparativos vindos de getVipPlans() */}
                            <div className="flex flex-wrap gap-1.5">
                              {typeof plan.dailyHintsBonus === 'number' && plan.dailyHintsBonus > 0 && (
                                <span className="milkfed-muted inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[13px] font-extrabold text-[var(--text-primary)]">
                                  <Lightbulb className="h-3.5 w-3.5 shrink-0 text-amber-500" />
                                  +{plan.dailyHintsBonus} dicas/dia
                                </span>
                              )}
                              {typeof plan.weeklyShields === 'number' && plan.weeklyShields > 0 && (
                                <span className="milkfed-muted inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[13px] font-extrabold text-[var(--text-primary)]">
                                  <Shield className="h-3.5 w-3.5 shrink-0 text-sky-500" />
                                  {plan.weeklyShields} {plan.weeklyShields === 1 ? 'Escudo' : 'Escudos'}/sem
                                </span>
                              )}
                              {typeof plan.annualStarsBonus === 'number' && plan.annualStarsBonus > 0 && (
                                <span className="inline-flex items-center gap-1 rounded-lg border border-amber-400/50 bg-amber-400/15 px-2 py-0.5 text-[13px] font-extrabold text-amber-800 dark:text-amber-200">
                                  <Star className="h-3.5 w-3.5 shrink-0 fill-amber-400 text-amber-500" />
                                  +{plan.annualStarsBonus} estrelas/ano
                                </span>
                              )}
                              {typeof plan.exclusiveItemCount === 'number' && plan.exclusiveItemCount > 0 && (
                                <span
                                  className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[13px] font-extrabold ${
                                    isAnnual
                                      ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-800 dark:text-emerald-200'
                                      : 'border-amber-400/60 bg-amber-500/15 text-amber-800 dark:text-amber-200'
                                  }`}
                                >
                                  <Sparkles className="h-3.5 w-3.5 shrink-0" />
                                  {plan.exclusiveItemCount} itens exclusivos
                                </span>
                              )}
                            </div>

                            {/* Lista de benefícios vinda de getVipPlans() */}
                            {plan.perks.length > 0 && (
                              <ul className="flex flex-col gap-1 border-t border-[var(--border-subtle)] pt-2">
                                {plan.perks.map((perk) => (
                                  <li
                                    key={perk}
                                    className="milkfed-text-secondary flex items-start gap-1.5 text-[13px] leading-snug font-semibold"
                                  >
                                    <Check
                                      className={`mt-0.5 h-3.5 w-3.5 shrink-0 stroke-[3] ${
                                        isAnnual
                                          ? 'text-emerald-500'
                                          : isLifetime
                                            ? 'text-amber-500'
                                            : 'text-sky-500'
                                      }`}
                                    />
                                    <span className="min-w-0">{perk}</span>
                                  </li>
                                ))}
                              </ul>
                            )}

                            <button
                              type="button"
                              data-vip-plan-btn={plan.id}
                              disabled={isActivePlan || isBuying}
                              onClick={() => void handleBuyVipPlan(planId, plan.name)}
                              className={`flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl px-3.5 py-2 text-sm font-black transition-transform active:scale-95 ${buttonStyle}`}
                            >
                              {isActivePlan ? (
                                <>
                                  <Check className="h-4 w-4 stroke-[3]" />
                                  <span>Ativo</span>
                                </>
                              ) : (
                                <>
                                  <Crown className="h-4 w-4 shrink-0" />
                                  <span>
                                    {isBuying
                                      ? 'Processando...'
                                      : isOwned
                                        ? 'Plano adquirido'
                                        : `Assinar ${plan.name} (${plan.priceLabel})`}
                                  </span>
                                </>
                              )}
                            </button>
                          </div>
                        );
                      })}
                    </div>

                    <button
                      type="button"
                      data-restore-purchases-btn="true"
                      disabled={restoring}
                      onClick={() => void handleRestorePurchases()}
                      className="milkfed-elevated milkfed-text-primary flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl border border-b-2 px-4 py-2 text-sm font-black shadow-2xs transition-transform active:scale-95 disabled:opacity-60"
                    >
                      <RotateCcw className={`h-4 w-4 shrink-0 ${restoring ? 'animate-spin' : ''}`} />
                      <span>{restoring ? 'Restaurando...' : 'Restaurar compras'}</span>
                    </button>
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
