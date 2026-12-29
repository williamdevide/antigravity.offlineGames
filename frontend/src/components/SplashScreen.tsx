import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { WifiOff } from 'lucide-react';
import { APP_VERSION } from '../version';

interface SplashScreenProps {
  onFinish: () => void;
}

const SEEN_SPLASH_KEY = 'offline-arcade-seen-splash';

function readSeenSplash(): boolean {
  try {
    return Boolean(window.localStorage.getItem(SEEN_SPLASH_KEY));
  } catch {
    return false;
  }
}

function markSeenSplash(): void {
  try {
    window.localStorage.setItem(SEEN_SPLASH_KEY, '1');
  } catch {
    // Ignore restricted storage environments
  }
}

/**
 * Tela de abertura limpa e tátil da plataforma Offline Arcade Games (Milkfed Devs).
 * 1ª visita (~1200ms) com animação suave; visitas recorrentes (~420ms) quase instantâneas.
 */
export function SplashScreen({ onFinish }: SplashScreenProps) {
  const [isReturningVisit] = useState<boolean>(() => readSeenSplash());
  const [percent, setPercent] = useState<number>(() => (isReturningVisit ? 45 : 14));

  useEffect(() => {
    markSeenSplash();

    const totalMs = isReturningVisit ? 420 : 1200;
    const progressDuration = isReturningVisit ? 320 : 1000;
    const startPercent = isReturningVisit ? 45 : 14;
    const start = performance.now();
    let raf = 0;

    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / progressDuration);
      const eased = 1 - Math.pow(1 - t, 2.2);
      setPercent(Math.min(100, Math.round(startPercent + eased * (100 - startPercent))));
      if (t < 1) {
        raf = window.requestAnimationFrame(tick);
      }
    };
    raf = window.requestAnimationFrame(tick);

    const timer = window.setTimeout(onFinish, totalMs);
    return () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(timer);
    };
  }, [isReturningVisit, onFinish]);

  return (
    <motion.div
      data-splash-screen="true"
      initial={{ opacity: 1 }}
      exit={{ opacity: 0, scale: 1.02 }}
      transition={{ duration: isReturningVisit ? 0.18 : 0.26 }}
      onClick={onFinish}
      role="button"
      tabIndex={0}
      aria-label="Tela de abertura Offline Arcade Games — toque para entrar"
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') onFinish();
      }}
      className="milkfed-bg pt-safe pb-safe fixed inset-0 z-50 flex cursor-pointer flex-col items-center justify-between overflow-hidden px-6 py-8 select-none"
    >
      {/* Brilhos ambientes sutis sem poluir o centro */}
      <div className="pointer-events-none absolute -top-24 -left-24 h-64 w-64 rounded-full bg-[#FF6B00]/12 blur-3xl dark:bg-[#FF6B00]/18" />
      <div className="pointer-events-none absolute -right-24 -bottom-24 h-64 w-64 rounded-full bg-violet-500/12 blur-3xl dark:bg-violet-500/18" />

      {/* Pill superior */}
      <div className="milkfed-elevated relative z-10 inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-[13px] font-extrabold tracking-wide shadow-xs">
        <WifiOff className="h-4 w-4 text-[var(--accent-strong)]" />
        <span>100% OFFLINE • MILKFED DEVS</span>
      </div>

      {/* Marca central */}
      <motion.div
        initial={{ scale: isReturningVisit ? 0.96 : 0.9, opacity: 0, y: 10 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 320, damping: 24 }}
        className="relative z-10 flex w-full max-w-xs flex-col items-center text-center"
      >
        <div className="milkfed-elevated mb-5 flex h-28 w-28 items-center justify-center rounded-[2rem] border-2 p-2 shadow-xl">
          <img
            src="/brand/logo.webp"
            alt="Logo Offline Arcade Games"
            className="h-full w-full rounded-[1.4rem] object-cover"
          />
        </div>

        <h1 className="text-3xl font-black tracking-tight uppercase">
          Offline Games
        </h1>

        {/* Barra arco-íris arcade */}
        <div className="mt-2.5 h-2 w-60 rounded-full bg-gradient-to-r from-sky-500 via-emerald-500 via-amber-400 to-violet-600 shadow-xs" />

        <p className="milkfed-text-secondary mt-2.5 text-sm font-extrabold tracking-widest uppercase">
          No WiFi • Pocket Arcade
        </p>
      </motion.div>

      {/* Progresso na base */}
      <div className="relative z-10 flex w-full max-w-xs flex-col items-center gap-2.5">
        <p className="milkfed-text-secondary text-sm font-bold">
          {isReturningVisit ? 'Abrindo seu arcade...' : 'Preparando seu arcade offline...'}
        </p>

        <div className="milkfed-muted relative h-7 w-full overflow-hidden rounded-full border shadow-inner">
          <div
            style={{ width: `${percent}%` }}
            className="h-full rounded-full bg-gradient-to-r from-violet-600 via-fuchsia-600 to-[#FF6B00] transition-[width] duration-75"
          />
          <span className="absolute inset-0 flex items-center justify-center font-mono text-[13px] font-black text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)]">
            {percent}%
          </span>
        </div>

        <div className="milkfed-text-secondary flex w-full items-center justify-between gap-2 text-[13px] font-bold">
          <span className="font-mono">Milkfed Devs • v{APP_VERSION}</span>
          <span className="font-extrabold text-[var(--accent-strong)]">
            Toque para entrar →
          </span>
        </div>
      </div>
    </motion.div>
  );
}
