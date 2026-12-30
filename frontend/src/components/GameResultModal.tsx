import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  Check,
  Home,
  PlayCircle,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Star,
  Trophy,
  XCircle,
} from 'lucide-react';
import { getLocalDateKey } from '../data/retention';
import {
  canWatchRewardedAd,
  isStoreFreeMode,
  rewardProvider,
} from '../services/rewardProvider';
import { useGameStore } from '../store/useGameStore';
import { audioEngine } from '../utils/audio';
import { AvatarCharacter, PetCompanion } from './AvatarCanvas';

interface GameResultModalProps {
  open: boolean;
  won: boolean;
  title: string;
  subtitle: string;
  stars?: number;
  lostStars?: number;
  stats?: { label: string; value: string | number }[];
  onNextLevel?: () => void;
  onRetry: () => void;
  onBackToMenu: () => void;
}

const VICTORY_CONFETTI = [
  { x: -135, y: -120, rotate: -140, color: '#FACC15', delay: 0.02 },
  { x: -95, y: -145, rotate: 110, color: '#38BDF8', delay: 0.06 },
  { x: -45, y: -155, rotate: -90, color: '#4ADE80', delay: 0.04 },
  { x: 0, y: -160, rotate: 160, color: '#F472B6', delay: 0.08 },
  { x: 48, y: -150, rotate: -120, color: '#A78BFA', delay: 0.03 },
  { x: 95, y: -140, rotate: 95, color: '#FB923C', delay: 0.07 },
  { x: 138, y: -115, rotate: 180, color: '#FACC15', delay: 0.05 },
  { x: -120, y: -55, rotate: -70, color: '#22D3EE', delay: 0.1 },
  { x: 125, y: -60, rotate: 85, color: '#34D399', delay: 0.11 },
  { x: -75, y: -95, rotate: 130, color: '#F43F5E', delay: 0.12 },
  { x: 75, y: -95, rotate: -130, color: '#FDE047', delay: 0.09 },
  { x: -25, y: -110, rotate: 75, color: '#60A5FA', delay: 0.13 },
  { x: 25, y: -115, rotate: -65, color: '#C084FC', delay: 0.14 },
  { x: -145, y: -25, rotate: 95, color: '#FB7185', delay: 0.15 },
  { x: 145, y: -25, rotate: -95, color: '#4ADE80', delay: 0.16 },
] as const;

const DEFEAT_RAINDROPS = [-115, -72, -32, 10, 52, 92, 128] as const;

export function GameResultModal({
  open,
  won,
  title,
  subtitle,
  stars = 0,
  lostStars: _lostStars = 0,
  stats = [],
  onNextLevel,
  onRetry,
  onBackToMenu,
}: GameResultModalProps) {
  const {
    equippedAvatarId,
    equippedOutfitId,
    equippedPetId,
    entitlements,
    rewardedAdsLog,
    claimRewardedAdBonus,
  } = useGameStore();

  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine,
  );
  const [starsDoubled, setStarsDoubled] = useState(false);
  const [adLoading, setAdLoading] = useState(false);
  const [adFeedback, setAdFeedback] = useState<string | null>(null);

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
    setStarsDoubled(false);
    setAdLoading(false);
    setAdFeedback(null);
  }, [open, won, title, stars]);

  const isVip = entitlements.tier === 'vip';
  const showDoubleStarsButton = !isStoreFreeMode() && won && stars > 0 && isOnline && !isVip;
  const doubleStarsCheck = canWatchRewardedAd('double_stars', {
    log: rewardedAdsLog,
    today: getLocalDateKey(),
    isOnline,
  });

  const handleDoubleStars = async () => {
    if (starsDoubled || adLoading) return;
    audioEngine.playTap();
    setAdLoading(true);
    setAdFeedback(null);
    try {
      const res = await rewardProvider.watchRewardedAd('double_stars', {
        log: rewardedAdsLog,
        today: getLocalDateKey(),
        isOnline,
        isVip,
      });
      if (res.ok) {
        claimRewardedAdBonus('double_stars', stars);
        setStarsDoubled(true);
        audioEngine.playPurchase();
        setAdFeedback(
          res.simulated
            ? `+${stars} estrelas bônus adicionadas (Modo teste).`
            : `+${stars} estrelas bônus adicionadas!`,
        );
      } else {
        setAdFeedback(res.message ?? 'Não foi possível carregar o anúncio agora.');
      }
    } finally {
      setAdLoading(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs"
        >
          <motion.div
            data-victory-animation={won ? 'true' : undefined}
            data-defeat-animation={!won ? 'true' : undefined}
            initial={{ scale: 0.88, y: 20, opacity: 0 }}
            animate={
              won
                ? { scale: 1, y: 0, opacity: 1 }
                : { scale: 1, y: 0, opacity: 1, x: [0, -10, 10, -7, 7, -3, 0] }
            }
            exit={{ scale: 0.92, opacity: 0 }}
            transition={
              won
                ? { type: 'spring', stiffness: 360, damping: 24 }
                : {
                    opacity: { duration: 0.2 },
                    scale: { duration: 0.25 },
                    x: { duration: 0.5, ease: 'easeInOut' },
                  }
            }
            className={`milkfed-card arcade-card-shadow pb-safe relative max-h-[92dvh] w-full max-w-sm overflow-y-auto rounded-3xl border p-5 text-center ring-1 ${
              won
                ? 'ring-amber-400/65 dark:ring-amber-500/40'
                : 'ring-rose-300/70 dark:ring-rose-900/60'
            }`}
          >
            {/* Partículas de Vitória ou Chuva de Derrota */}
            {won ? (
              <div className="pointer-events-none absolute inset-x-0 top-24 flex justify-center overflow-visible">
                {VICTORY_CONFETTI.map((p, idx) => (
                  <motion.span
                    key={idx}
                    initial={{ x: 0, y: 0, scale: 0.2, opacity: 1, rotate: 0 }}
                    animate={{
                      x: p.x,
                      y: p.y,
                      scale: [0.2, 1.15, 0.85],
                      opacity: [1, 1, 0],
                      rotate: p.rotate,
                    }}
                    transition={{
                      duration: 1.05,
                      delay: p.delay,
                      ease: 'easeOut',
                    }}
                    style={{ backgroundColor: p.color }}
                    className="absolute h-2.5 w-2.5 rounded-sm shadow-xs"
                  />
                ))}
              </div>
            ) : (
              <div className="pointer-events-none absolute inset-x-0 top-0 h-32 overflow-hidden rounded-t-3xl">
                {DEFEAT_RAINDROPS.map((leftOffset, idx) => (
                  <motion.span
                    key={idx}
                    initial={{ y: -12, opacity: 0 }}
                    animate={{ y: [0, 108], opacity: [0, 0.7, 0] }}
                    transition={{
                      duration: 1.15,
                      repeat: Infinity,
                      delay: idx * 0.16,
                      ease: 'linear',
                    }}
                    style={{ left: `calc(50% + ${leftOffset}px)` }}
                    className="absolute top-0 h-3.5 w-0.5 rounded-full bg-sky-400/75"
                  />
                ))}
              </div>
            )}

            {/* Palco compacto com Avatar de corpo inteiro + Pet reagindo à Vitória/Derrota */}
            <div
              className={`relative mx-auto flex h-28 w-full items-end justify-center overflow-hidden rounded-2xl border border-[var(--border-subtle)] pb-2 ${
                won
                  ? 'bg-gradient-to-br from-amber-100 via-yellow-50 to-emerald-100 dark:from-amber-950/60 dark:via-zinc-800/80 dark:to-emerald-950/60'
                  : 'bg-gradient-to-br from-rose-100/90 via-stone-100 to-stone-200 dark:from-rose-950/50 dark:via-zinc-800/80 dark:to-zinc-900'
              }`}
            >
              <div className="relative z-10 flex items-end justify-center gap-1.5">
                <AvatarCharacter
                  avatarId={equippedAvatarId}
                  outfitId={equippedOutfitId}
                  mood={won ? 'happy' : 'sad'}
                  size={62}
                />
                {equippedPetId && (
                  <PetCompanion
                    petId={equippedPetId}
                    mood={won ? 'happy' : 'sad'}
                    size={42}
                    className="-ml-1"
                  />
                )}
              </div>

              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ delay: 0.12, type: 'spring', stiffness: 360 }}
                className={`absolute top-2 right-2 flex h-9 w-9 items-center justify-center rounded-xl shadow-xs ${
                  won ? 'bg-emerald-500 text-white' : 'bg-rose-500 text-white'
                }`}
              >
                {won ? <Trophy className="h-5 w-5" /> : <XCircle className="h-5 w-5" />}
              </motion.div>
            </div>

            <h2 className="milkfed-text-primary mt-3 text-2xl font-black">
              {title}
            </h2>
            <p className="milkfed-text-secondary mt-1 text-[15px] leading-snug font-semibold">
              {subtitle}
            </p>

            {won && stars > 0 && (
              <div className="mt-3 flex flex-col items-center gap-1.5">
                <div
                  className={`flex flex-wrap items-center justify-center ${stars > 3 ? 'gap-1.5' : 'gap-2'}`}
                >
                  {Array.from({ length: Math.max(3, stars) }, (_, i) => i + 1).map((idx) => (
                    <motion.div
                      key={idx}
                      initial={{ scale: 0, rotate: -30 }}
                      animate={{ scale: [0, 1.25, 1], rotate: 0 }}
                      transition={{ delay: idx * 0.08, type: 'spring' }}
                    >
                      <Star
                        className={`${stars > 3 ? 'h-6 w-6' : 'h-8 w-8'} ${
                          idx <= stars
                            ? 'fill-amber-400 text-amber-400 drop-shadow-xs'
                            : 'text-[var(--border-subtle)]'
                        }`}
                      />
                    </motion.div>
                  ))}
                </div>

                <motion.div
                  data-earned-stars-badge="true"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.35 }}
                  className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3.5 py-1 text-[13px] font-black text-amber-900 sm:text-sm dark:bg-amber-950/70 dark:text-amber-300"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>+{stars} Estrelas acumuladas para Brindes</span>
                </motion.div>
              </div>
            )}

            {!won && (
              <div className="mt-3 flex justify-center">
                <div
                  data-lost-stars-badge="true"
                  className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1 text-[13px] font-black text-emerald-700 sm:text-sm dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-300"
                >
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                  <span>Suas estrelas estão protegidas! ⭐</span>
                </div>
              </div>
            )}

            {stats.length > 0 && (
              <div className="mt-3.5 grid grid-cols-2 gap-2">
                {stats.map((st) => (
                  <div
                    key={st.label}
                    className="milkfed-muted rounded-2xl border p-2.5"
                  >
                    <div className="milkfed-text-secondary text-[13px] font-bold">
                      {st.label}
                    </div>
                    <div className="milkfed-text-primary mt-0.5 font-mono text-base font-black">
                      {st.value}
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="mt-4 flex flex-col gap-2.5">
              {showDoubleStarsButton && (
                <div className="flex flex-col gap-1.5">
                  <button
                    type="button"
                    data-result-double-stars-btn="true"
                    disabled={starsDoubled || adLoading || !doubleStarsCheck.allowed}
                    onClick={() => void handleDoubleStars()}
                    className={`flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border px-4 py-2.5 text-sm font-black transition-transform active:scale-95 ${
                      starsDoubled
                        ? 'border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-900/70 dark:bg-emerald-950/50 dark:text-emerald-300'
                        : doubleStarsCheck.allowed && !adLoading
                          ? 'arcade-btn-3d border-b-amber-700 bg-amber-400 text-slate-950 shadow-sm'
                          : 'milkfed-muted milkfed-text-secondary cursor-not-allowed opacity-80'
                    }`}
                  >
                    {starsDoubled ? (
                      <>
                        <Check className="h-4.5 w-4.5 stroke-[3]" />
                        <span>Estrelas dobradas</span>
                      </>
                    ) : (
                      <>
                        <PlayCircle className="h-4.5 w-4.5 shrink-0" />
                        <Star className="h-4 w-4 shrink-0 fill-current" />
                        <span>
                          {adLoading
                            ? 'Carregando anúncio...'
                            : doubleStarsCheck.reason === 'cooldown'
                              ? `Aguarde ${Math.ceil(doubleStarsCheck.cooldownRemainingMs / 1000)}s`
                              : `Dobrar estrelas (+${stars})`}
                        </span>
                      </>
                    )}
                  </button>
                  {adFeedback && (
                    <p className="milkfed-text-secondary text-[13px] font-bold">{adFeedback}</p>
                  )}
                </div>
              )}

              {won && onNextLevel && (
                <button
                  type="button"
                  data-result-next-btn="true"
                  onClick={() => {
                    audioEngine.playTap();
                    onNextLevel();
                  }}
                  className="arcade-btn-3d flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl border-b-[#C2410C] bg-[#FF6B00] px-5 py-3.5 text-base font-black tracking-wide text-white shadow-lg"
                >
                  <span>Próximo Nível</span>
                  <ArrowRight className="h-5 w-5" />
                </button>
              )}

              {!won ? (
                <>
                  <button
                    type="button"
                    data-result-retry-btn="true"
                    onClick={() => {
                      audioEngine.playTap();
                      onRetry();
                    }}
                    className="arcade-btn-3d flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl border-b-[#C2410C] bg-[#FF6B00] px-5 py-3.5 text-base font-black tracking-wide text-white shadow-lg"
                  >
                    <RotateCcw className="h-5 w-5" />
                    <span>Tentar Novamente</span>
                  </button>

                  <button
                    type="button"
                    data-result-menu-btn="true"
                    onClick={() => {
                      audioEngine.playTap();
                      onBackToMenu();
                    }}
                    className="milkfed-elevated milkfed-text-primary flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl border border-b-2 px-4 py-3 text-base font-black shadow-xs transition-transform active:translate-y-0.5 active:scale-[0.98]"
                  >
                    <Home className="h-5 w-5" />
                    <span>Voltar ao Menu</span>
                  </button>
                </>
              ) : (
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    data-result-menu-btn="true"
                    onClick={() => {
                      audioEngine.playTap();
                      onBackToMenu();
                    }}
                    className="milkfed-elevated milkfed-text-primary flex min-h-[50px] items-center justify-center gap-1.5 rounded-2xl border border-b-2 px-4 py-3 text-base font-black shadow-xs transition-transform active:translate-y-0.5 active:scale-[0.98]"
                  >
                    <Home className="h-5 w-5" />
                    <span>Menu</span>
                  </button>

                  <button
                    type="button"
                    data-result-retry-btn="true"
                    onClick={() => {
                      audioEngine.playTap();
                      onRetry();
                    }}
                    className="arcade-btn-3d flex min-h-[50px] items-center justify-center gap-1.5 rounded-2xl border-b-indigo-800 bg-indigo-600 px-4 py-3 text-base font-black text-white shadow-md"
                  >
                    <RotateCcw className="h-5 w-5" />
                    <span>Rejogar</span>
                  </button>
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
