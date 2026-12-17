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

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs"
        >
          {mode === 'paused' ? (
            <motion.div
              data-pause-modal="true"
              initial={{ scale: 0.92, y: 16, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.92, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 360, damping: 28 }}
              className="w-full max-w-xs rounded-3xl border border-slate-200 bg-white p-5 text-center shadow-2xl dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-100 text-indigo-600 dark:bg-indigo-950/70 dark:text-indigo-300">
                <Pause className="h-7 w-7" />
              </div>

              <h2 className="mt-3 text-2xl font-black text-slate-900 dark:text-white">
                Jogo Pausado
              </h2>
              <p className="mt-1 text-sm font-semibold text-slate-500 dark:text-slate-400">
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
                  className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-indigo-600 px-4 py-3 text-base font-black text-white shadow-md active:scale-[0.98]"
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
                  className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-black text-slate-800 active:scale-[0.98] sm:text-base dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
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
                  className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-black text-rose-700 active:scale-[0.98] sm:text-base dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300"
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
              className="w-full max-w-xs rounded-3xl border border-rose-200 bg-white p-5 text-center shadow-2xl dark:border-rose-900/60 dark:bg-slate-900"
            >
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-100 text-rose-600 dark:bg-rose-950/70 dark:text-rose-300">
                <AlertTriangle className="h-7 w-7" />
              </div>

              <h2 className="mt-3 text-2xl font-black text-slate-900 dark:text-white">
                Sair da Partida?
              </h2>
              <p className="mt-1.5 text-sm font-medium leading-relaxed text-slate-600 dark:text-slate-300">
                Abandonar a partida agora conta como <strong>derrota</strong> e desconta{' '}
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
                  className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-slate-900 px-4 py-3 text-base font-black text-white active:scale-[0.98] dark:bg-slate-100 dark:text-slate-900"
                >
                  <Play className="h-5 w-5" />
                  <span>Continuar Jogando</span>
                </button>

                <button
                  type="button"
                  data-surrender-confirm="true"
                  onClick={() => {
                    audioEngine.playTap();
                    onConfirmSurrender();
                  }}
                  className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-rose-600 px-4 py-3 text-sm font-black text-white shadow-sm active:scale-[0.98] sm:text-base"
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
