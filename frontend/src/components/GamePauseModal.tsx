import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, Flag, Pause, Play, RotateCcw, Star } from 'lucide-react';
import { audioEngine } from '../utils/audio';

export type PauseOverlayMode = 'none' | 'paused' | 'confirm_surrender';

interface GamePauseModalProps {
  mode: PauseOverlayMode;
  gameTitle: string;
  onResume: () => void;
  onRestart: () => void;
  onRequestSurrender: () => void;
  onConfirmSurrender: () => void;
}

/**
 * Overlay compartilhado de Pausa e Confirmação de Saída (desistência = derrota -1 estrela).
 */
export function GamePauseModal({
  mode,
  gameTitle,
  onResume,
  onRestart,
  onRequestSurrender,
  onConfirmSurrender,
}: GamePauseModalProps) {
  const open = mode !== 'none';

  useEffect(() => {
    if (mode !== 'paused') return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        audioEngine.playTap();
        onResume();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mode, onResume]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs"
        >
          {mode === 'paused' ? (
            <motion.div
              data-pause-modal="true"
              initial={{ scale: 0.92, y: 16, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.92, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 360, damping: 28 }}
              className="milkfed-card arcade-card-shadow w-full max-w-xs rounded-3xl border p-5 text-center"
            >
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-100 text-indigo-600 dark:bg-indigo-950/70 dark:text-indigo-300">
                <Pause className="h-7 w-7" />
              </div>

              <h2 className="milkfed-text-primary mt-3 text-2xl font-black">
                Jogo Pausado
              </h2>
              <p className="milkfed-text-secondary mt-1 text-sm font-semibold">
                {gameTitle} • Tempo e ações congelados
              </p>

              <div className="mt-5 flex flex-col gap-2.5">
                <button
                  type="button"
                  data-pause-resume="true"
                  onClick={() => {
                    audioEngine.playTap();
                    onResume();
                  }}
                  className="arcade-btn-3d flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl border-b-indigo-800 bg-indigo-600 px-4 py-3 text-base font-black text-white shadow-md"
                >
                  <Play className="h-5 w-5 fill-white" />
                  <span>Continuar Partida</span>
                </button>

                <button
                  type="button"
                  data-pause-restart="true"
                  onClick={() => {
                    audioEngine.playTap();
                    onRestart();
                  }}
                  className="milkfed-elevated milkfed-text-primary flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border border-b-2 px-4 py-3 text-sm font-black shadow-xs transition-transform active:translate-y-0.5 active:scale-[0.98] sm:text-base"
                >
                  <RotateCcw className="h-4.5 w-4.5" />
                  <span>Reiniciar Partida</span>
                </button>

                <button
                  type="button"
                  data-pause-surrender="true"
                  onClick={() => {
                    audioEngine.playTap();
                    onRequestSurrender();
                  }}
                  className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border border-rose-300 border-b-2 border-b-rose-400 bg-rose-50 px-4 py-3 text-sm font-black text-rose-700 transition-transform active:translate-y-0.5 active:scale-[0.98] sm:text-base dark:border-rose-900/60 dark:border-b-rose-950 dark:bg-rose-950/50 dark:text-rose-300"
                >
                  <Flag className="h-4.5 w-4.5" />
                  <span>Sair da Partida (Derrota)</span>
                </button>
              </div>
            </motion.div>
          ) : (
            <motion.div
              data-surrender-modal="true"
              initial={{ scale: 0.92, y: 16, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.92, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 360, damping: 28 }}
              className="milkfed-card arcade-card-shadow w-full max-w-xs rounded-3xl border p-5 text-center ring-1 ring-rose-300/70 dark:ring-rose-900/60"
            >
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-100 text-rose-600 dark:bg-rose-950/70 dark:text-rose-300">
                <AlertTriangle className="h-7 w-7" />
              </div>

              <h2 className="milkfed-text-primary mt-3 text-2xl font-black">
                Sair da Partida?
              </h2>
              <p className="milkfed-text-secondary mt-1.5 text-sm font-medium leading-relaxed">
                Abandonar a partida agora conta como{' '}
                <strong className="milkfed-text-primary">derrota</strong> e desconta{' '}
                <strong className="text-rose-600 dark:text-rose-400">1 estrela</strong> do seu
                saldo para brindes.
              </p>

              <div className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-3.5 py-1 text-xs font-black text-rose-700 sm:text-sm dark:bg-rose-950/60 dark:text-rose-300">
                <Star className="h-4 w-4 fill-rose-500 text-rose-500" />
                <span>Penalidade: -1 Estrela no saldo</span>
              </div>

              <div className="mt-5 flex flex-col gap-2.5">
                <button
                  type="button"
                  data-surrender-cancel="true"
                  onClick={() => {
                    audioEngine.playTap();
                    onResume();
                  }}
                  className="arcade-btn-3d flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl border-b-indigo-800 bg-indigo-600 px-4 py-3 text-base font-black text-white shadow-md"
                >
                  <Play className="h-5 w-5 fill-white" />
                  <span>Continuar Jogando</span>
                </button>

                <button
                  type="button"
                  data-surrender-confirm="true"
                  onClick={() => {
                    audioEngine.playTap();
                    onConfirmSurrender();
                  }}
                  className="arcade-btn-3d flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border-b-rose-800 bg-rose-600 px-4 py-3 text-sm font-black text-white shadow-sm sm:text-base"
                >
                  <Flag className="h-4.5 w-4.5" />
                  <span>Confirmar Derrota (-1 ⭐)</span>
                </button>
              </div>
            </motion.div>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
