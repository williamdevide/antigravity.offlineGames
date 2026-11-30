import { useEffect } from 'react';
import { motion } from 'framer-motion';
import { Sparkles } from 'lucide-react';
import { APP_VERSION } from '../version';

interface SplashScreenProps {
  onFinish: () => void;
}

/**
 * Tela de abertura cinematográfica da plataforma Offline Arcade Games (Milkfed Devs).
 * Pode ser dispensada com um toque ou fecha automaticamente após ~2,2s.
 */
export function SplashScreen({ onFinish }: SplashScreenProps) {
  useEffect(() => {
    const timer = window.setTimeout(onFinish, 2200);
    return () => window.clearTimeout(timer);
  }, [onFinish]);

  return (
    <motion.div
      data-splash-screen="true"
      initial={{ opacity: 1 }}
      exit={{ opacity: 0, scale: 1.03 }}
      transition={{ duration: 0.32 }}
      onClick={onFinish}
      role="button"
      tabIndex={0}
      aria-label="Tela de abertura Offline Arcade Games — toque para entrar"
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') onFinish();
      }}
      className="fixed inset-0 z-50 flex cursor-pointer flex-col items-center justify-between overflow-hidden bg-slate-950 px-6 py-10 text-white select-none"
    >
      <img
        src="/brand/splash-bg.webp"
        alt="Arte surreal Offline Arcade Games"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover"
      />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-slate-950/60 via-slate-950/25 to-slate-950/90" />

      <div className="relative z-10 flex items-center gap-1.5 rounded-full border border-white/20 bg-slate-950/55 px-3 py-1 text-[11px] font-bold tracking-wide text-cyan-200 backdrop-blur-md">
        <Sparkles className="h-3.5 w-3.5 text-amber-300" />
        <span>100% OFFLINE • 60FPS</span>
      </div>

      <motion.div
        initial={{ scale: 0.84, opacity: 0, y: 14 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 260, damping: 22 }}
        className="relative z-10 flex flex-col items-center text-center"
      >
        <div className="relative mb-5 flex h-28 w-28 items-center justify-center rounded-[2rem] border border-white/30 bg-slate-900/75 p-2 shadow-[0_0_55px_rgba(34,211,238,0.45)] backdrop-blur-md">
          <img
            src="/brand/logo.webp"
            alt="Logo Offline Arcade Games"
            className="h-full w-full rounded-[1.45rem] object-cover"
          />
        </div>

        <h1 className="bg-gradient-to-r from-white via-cyan-100 to-amber-200 bg-clip-text text-3xl font-black tracking-tight text-transparent drop-shadow-md">
          Offline Arcade Games
        </h1>
        <p className="mt-1.5 text-xs font-semibold tracking-wider text-slate-200/90 uppercase">
          Quatro mundos de estratégia e precisão
        </p>
      </motion.div>

      <div className="relative z-10 flex w-full max-w-xs flex-col items-center gap-2.5">
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/20 backdrop-blur-xs">
          <motion.div
            initial={{ width: '0%' }}
            animate={{ width: '100%' }}
            transition={{ duration: 2.05, ease: 'easeInOut' }}
            className="h-full rounded-full bg-gradient-to-r from-cyan-400 via-emerald-400 to-amber-300"
          />
        </div>
        <div className="flex w-full items-center justify-between text-[11px] font-semibold text-slate-300">
          <span>Milkfed Devs • v{APP_VERSION}</span>
          <span className="text-cyan-200">Toque para entrar →</span>
        </div>
      </div>
    </motion.div>
  );
}
