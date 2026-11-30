import { AnimatePresence, motion } from 'framer-motion';
import {
  Code2,
  FileText,
  Moon,
  Music,
  Sliders,
  Sun,
  Vibrate,
  Volume2,
  X,
} from 'lucide-react';
import { useGameStore } from '../store/useGameStore';
import { audioEngine } from '../utils/audio';
import { triggerHaptic } from '../utils/haptics';
import { APP_VERSION } from '../version';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  onOpenDeveloper: () => void;
  onOpenTerms: () => void;
}

/**
 * Modal de configurações globais da plataforma Offline Arcade Games:
 * volume dos efeitos, volume da música ambiente, tema preferido e vibração.
 */
export function SettingsModal({
  open,
  onClose,
  onOpenDeveloper,
  onOpenTerms,
}: SettingsModalProps) {
  const {
    theme,
    setTheme,
    sfxVolume,
    setSfxVolume,
    musicVolume,
    setMusicVolume,
    hapticsEnabled,
    setHapticsEnabledPref,
  } = useGameStore();

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-3 backdrop-blur-xs sm:items-center"
        >
          <motion.div
            data-settings-modal="true"
            initial={{ y: 36, opacity: 0, scale: 0.96 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 24, opacity: 0, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[88dvh] w-full max-w-md overflow-y-auto rounded-3xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-indigo-100 text-indigo-700 dark:bg-indigo-950/80 dark:text-indigo-300">
                  <Sliders className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base font-black text-slate-900 dark:text-white">
                    Configurações
                  </h2>
                  <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Preferências salvas localmente no dispositivo
                  </p>
                </div>
              </div>

              <button
                type="button"
                aria-label="Fechar configurações"
                onClick={() => {
                  audioEngine.playTap();
                  onClose();
                }}
                className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-100 text-slate-600 active:scale-95 dark:bg-slate-800 dark:text-slate-300"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 flex flex-col gap-3.5">
              {/* Volume dos Efeitos */}
              <div className="rounded-2xl border border-slate-200/80 bg-slate-50/80 p-3.5 dark:border-slate-800 dark:bg-slate-950/60">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="sfx-volume-range"
                    className="flex items-center gap-2 text-xs font-extrabold text-slate-800 dark:text-slate-100"
                  >
                    <Volume2 className="h-4 w-4 text-sky-500" />
                    <span>Volume dos Efeitos</span>
                  </label>
                  <span className="rounded-md bg-sky-100 px-2 py-0.5 text-[11px] font-black text-sky-700 dark:bg-sky-950/70 dark:text-sky-300">
                    {Math.round(sfxVolume * 100)}%
                  </span>
                </div>
                <input
                  id="sfx-volume-range"
                  data-sfx-slider="true"
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={Math.round(sfxVolume * 100)}
                  onChange={(e) => {
                    const next = Number(e.target.value) / 100;
                    setSfxVolume(next);
                  }}
                  onPointerUp={() => audioEngine.playTap()}
                  className="mt-2.5 h-2 w-full cursor-pointer accent-sky-600"
                />
              </div>

              {/* Volume da Música */}
              <div className="rounded-2xl border border-slate-200/80 bg-slate-50/80 p-3.5 dark:border-slate-800 dark:bg-slate-950/60">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="music-volume-range"
                    className="flex items-center gap-2 text-xs font-extrabold text-slate-800 dark:text-slate-100"
                  >
                    <Music className="h-4 w-4 text-emerald-500" />
                    <span>Música Retrô (Trilha 8-bit)</span>
                  </label>
                  <span className="rounded-md bg-emerald-100 px-2 py-0.5 text-[11px] font-black text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300">
                    {Math.round(musicVolume * 100)}%
                  </span>
                </div>
                <input
                  id="music-volume-range"
                  data-music-slider="true"
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={Math.round(musicVolume * 100)}
                  onChange={(e) => {
                    const next = Number(e.target.value) / 100;
                    setMusicVolume(next);
                  }}
                  className="mt-2.5 h-2 w-full cursor-pointer accent-emerald-600"
                />
              </div>

              {/* Tema Preferido */}
              <div className="rounded-2xl border border-slate-200/80 bg-slate-50/80 p-3.5 dark:border-slate-800 dark:bg-slate-950/60">
                <p className="text-xs font-extrabold text-slate-800 dark:text-slate-100">
                  Tema Preferido
                </p>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    data-theme-option="light"
                    onClick={() => {
                      audioEngine.playTap();
                      setTheme('light');
                    }}
                    className={`flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-extrabold transition-all active:scale-95 ${
                      theme === 'light'
                        ? 'border-amber-400 bg-amber-50 text-amber-800 ring-2 ring-amber-300/60'
                        : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                    }`}
                  >
                    <Sun className="h-4 w-4" />
                    <span>Claro</span>
                  </button>

                  <button
                    type="button"
                    data-theme-option="dark"
                    onClick={() => {
                      audioEngine.playTap();
                      setTheme('dark');
                    }}
                    className={`flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-extrabold transition-all active:scale-95 ${
                      theme === 'dark'
                        ? 'border-indigo-400 bg-indigo-950 text-indigo-200 ring-2 ring-indigo-500/50'
                        : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                    }`}
                  >
                    <Moon className="h-4 w-4" />
                    <span>Escuro</span>
                  </button>
                </div>
              </div>

              {/* Vibração */}
              <div className="flex items-center justify-between rounded-2xl border border-slate-200/80 bg-slate-50/80 p-3.5 dark:border-slate-800 dark:bg-slate-950/60">
                <div className="flex items-center gap-2.5">
                  <Vibrate className="h-4.5 w-4.5 text-violet-500" />
                  <div>
                    <p className="text-xs font-extrabold text-slate-800 dark:text-slate-100">
                      Vibração (Háptica)
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Resposta tátil ao tocar e pontuar
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  data-haptics-toggle="true"
                  onClick={() => {
                    const next = !hapticsEnabled;
                    setHapticsEnabledPref(next);
                    audioEngine.playTap();
                    if (next) triggerHaptic(18);
                  }}
                  className={`rounded-xl px-3 py-1.5 text-xs font-extrabold transition-all active:scale-95 ${
                    hapticsEnabled
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                  }`}
                >
                  {hapticsEnabled ? 'Ativada' : 'Desativada'}
                </button>
              </div>
            </div>

            {/* Atalhos institucionais */}
            <div className="mt-4 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  audioEngine.playTap();
                  onClose();
                  onOpenDeveloper();
                }}
                className="flex items-center justify-center gap-1.5 rounded-2xl border border-slate-200 bg-slate-50 py-2.5 text-xs font-extrabold text-slate-700 active:scale-95 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <Code2 className="h-4 w-4 text-indigo-500" />
                <span>Milkfed Devs</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  audioEngine.playTap();
                  onClose();
                  onOpenTerms();
                }}
                className="flex items-center justify-center gap-1.5 rounded-2xl border border-slate-200 bg-slate-50 py-2.5 text-xs font-extrabold text-slate-700 active:scale-95 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <FileText className="h-4 w-4 text-amber-500" />
                <span>Termos de Uso</span>
              </button>
            </div>

            <p className="mt-3 text-center text-[11px] font-semibold text-slate-400">
              Offline Arcade Games • v{APP_VERSION} • Milkfed Devs
            </p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
