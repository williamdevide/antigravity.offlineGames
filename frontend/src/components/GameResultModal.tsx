import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Home, RotateCcw, Star, Trophy, XCircle } from 'lucide-react';
import { audioEngine } from '../utils/audio';

interface GameResultModalProps {
  open: boolean;
  won: boolean;
  title: string;
  subtitle: string;
  stars?: number;
  stats?: { label: string; value: string | number }[];
  onNextLevel?: () => void;
  onRetry: () => void;
  onBackToMenu: () => void;
}

export function GameResultModal({
  open,
  won,
  title,
  subtitle,
  stars = 0,
  stats = [],
  onNextLevel,
  onRetry,
  onBackToMenu,
}: GameResultModalProps) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
        >
          <motion.div
            initial={{ scale: 0.9, y: 20, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            exit={{ scale: 0.92, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 360, damping: 26 }}
            className="w-full max-w-sm rounded-3xl border border-slate-200 bg-white p-6 text-center shadow-2xl dark:border-slate-800 dark:bg-slate-900"
          >
            <div
              className={`mx-auto flex h-16 w-16 items-center justify-center rounded-2xl ${
                won
                  ? 'bg-emerald-100 text-emerald-600 dark:bg-emerald-950/70 dark:text-emerald-400'
                  : 'bg-rose-100 text-rose-600 dark:bg-rose-950/70 dark:text-rose-400'
              }`}
            >
              {won ? <Trophy className="h-8 w-8" /> : <XCircle className="h-8 w-8" />}
            </div>

            <h2 className="mt-3 text-2xl font-extrabold text-slate-900 dark:text-white">
              {title}
            </h2>
            <p className="mt-1 text-xs font-medium text-slate-500 dark:text-slate-400">
              {subtitle}
            </p>

            {won && stars > 0 && (
              <div className="mt-4 flex items-center justify-center gap-2">
                {[1, 2, 3].map((idx) => (
                  <motion.div
                    key={idx}
                    initial={{ scale: 0, rotate: -30 }}
                    animate={{ scale: 1, rotate: 0 }}
                    transition={{ delay: idx * 0.1, type: 'spring' }}
                  >
                    <Star
                      className={`h-8 w-8 ${
                        idx <= stars
                          ? 'fill-amber-400 text-amber-400 drop-shadow-xs'
                          : 'text-slate-200 dark:text-slate-700'
                      }`}
                    />
                  </motion.div>
                ))}
              </div>
            )}

            {stats.length > 0 && (
              <div className="mt-4 grid grid-cols-2 gap-2">
                {stats.map((st) => (
                  <div
                    key={st.label}
                    className="rounded-2xl bg-slate-50 p-2.5 dark:bg-slate-800/70"
                  >
                    <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      {st.label}
                    </div>
                    <div className="mt-0.5 text-sm font-extrabold text-slate-900 dark:text-white">
                      {st.value}
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="mt-5 flex flex-col gap-2.5">
              {won && onNextLevel && (
                <button
                  type="button"
                  onClick={() => {
                    audioEngine.playTap();
                    onNextLevel();
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-indigo-500 to-violet-600 py-3.5 text-sm font-extrabold text-white shadow-md active:scale-[0.98]"
                >
                  <span>Próximo Nível</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              )}

              <div className="flex gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    audioEngine.playTap();
                    onBackToMenu();
                  }}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-2xl border border-slate-200 bg-slate-50 py-3 text-xs font-bold text-slate-700 active:scale-[0.98] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <Home className="h-4 w-4" />
                  <span>Menu</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    audioEngine.playTap();
                    onRetry();
                  }}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-2xl bg-slate-900 py-3 text-xs font-bold text-white active:scale-[0.98] dark:bg-slate-100 dark:text-slate-900"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>{won ? 'Rejogar' : 'Tentar Novamente'}</span>
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
