import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Home, RotateCcw, Sparkles, Star, Trophy, XCircle } from 'lucide-react';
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
  lostStars = 0,
  stats = [],
  onNextLevel,
  onRetry,
  onBackToMenu,
}: GameResultModalProps) {
  const { equippedAvatarId, equippedOutfitId, equippedPetId } = useGameStore();

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs"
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
            className={`pb-safe relative max-h-[92dvh] w-full max-w-sm overflow-y-auto rounded-3xl border p-5 text-center shadow-2xl ${
              won
                ? 'border-amber-300/80 bg-white dark:border-amber-500/40 dark:bg-slate-900'
                : 'border-rose-200 bg-white dark:border-rose-900/60 dark:bg-slate-900'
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
              className={`relative mx-auto flex h-28 w-full items-end justify-center overflow-hidden rounded-2xl pb-2 ${
                won
                  ? 'bg-gradient-to-br from-amber-100 via-yellow-50 to-emerald-100 dark:from-amber-950/60 dark:via-slate-800 dark:to-emerald-950/60'
                  : 'bg-gradient-to-br from-rose-100/90 via-slate-100 to-slate-200 dark:from-rose-950/50 dark:via-slate-800 dark:to-slate-900'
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
                  won
                    ? 'bg-emerald-500 text-white'
                    : 'bg-rose-500 text-white'
                }`}
              >
                {won ? <Trophy className="h-5 w-5" /> : <XCircle className="h-5 w-5" />}
              </motion.div>
            </div>

            <h2 className="mt-3 text-2xl font-black text-slate-900 dark:text-white">
              {title}
            </h2>
            <p className="mt-1 text-sm font-semibold leading-snug text-slate-600 dark:text-slate-300">
              {subtitle}
            </p>

            {won && stars > 0 && (
              <div className="mt-3 flex flex-col items-center gap-1.5">
                <div className={`flex flex-wrap items-center justify-center ${stars > 3 ? 'gap-1.5' : 'gap-2'}`}>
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
                            : 'text-slate-200 dark:text-slate-700'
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
                  className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3.5 py-1 text-xs font-black text-amber-900 sm:text-sm dark:bg-amber-950/70 dark:text-amber-300"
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
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-black sm:text-sm ${
                    lostStars > 0
                      ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300'
                      : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  <Star className="h-3.5 w-3.5 fill-current" />
                  <span>
                    {lostStars > 0
                      ? `-${lostStars} Estrela perdida no saldo`
                      : 'Saldo mantido em 0 ⭐'}
                  </span>
                </div>
              </div>
            )}

            {stats.length > 0 && (
              <div className="mt-3.5 grid grid-cols-2 gap-2">
                {stats.map((st) => (
                  <div
                    key={st.label}
                    className="rounded-2xl bg-slate-50 p-2.5 dark:bg-slate-800/70"
                  >
                    <div className="text-xs font-bold text-slate-500 dark:text-slate-400">
                      {st.label}
                    </div>
                    <div className="mt-0.5 text-base font-black text-slate-900 dark:text-white">
                      {st.value}
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="mt-4 flex flex-col gap-2.5">
              {won && onNextLevel && (
                <button
                  type="button"
                  data-result-next-btn="true"
                  onClick={() => {
                    audioEngine.playTap();
                    onNextLevel();
                  }}
                  className="flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl bg-[#FF6B00] px-5 py-3.5 text-base font-black tracking-wide text-white shadow-lg active:scale-[0.98]"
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
                    className="flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl bg-[#FF6B00] px-5 py-3.5 text-base font-black tracking-wide text-white shadow-lg active:scale-[0.98]"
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
                    className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-base font-black text-slate-800 active:scale-[0.98] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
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
                    className="flex min-h-[50px] items-center justify-center gap-1.5 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-base font-black text-slate-800 active:scale-[0.98] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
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
                    className="flex min-h-[50px] items-center justify-center gap-1.5 rounded-2xl bg-slate-900 px-4 py-3 text-base font-black text-white active:scale-[0.98] dark:bg-slate-100 dark:text-slate-900"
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
