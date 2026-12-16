import { AnimatePresence, motion } from 'framer-motion';
import {
  Check,
  ChevronLeft,
  Code2,
  FileText,
  Moon,
  Music,
  ShieldCheck,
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

interface PillToggleProps {
  checked: boolean;
  onToggle: () => void;
  ariaLabel: string;
  dataAttr?: Record<string, string>;
}

function PillToggle({ checked, onToggle, ariaLabel, dataAttr }: PillToggleProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      {...dataAttr}
      onClick={onToggle}
      className={`relative flex h-11 w-20 shrink-0 items-center rounded-full p-1 transition-colors active:scale-95 ${
        checked
          ? 'bg-violet-600 dark:bg-[#FF6B00]'
          : 'bg-[#CBD5E1] dark:bg-[#2E3445]'
      }`}
    >
      <span
        className={`flex h-9 w-9 items-center justify-center rounded-full bg-white text-slate-900 shadow-md transition-transform ${
          checked ? 'translate-x-9' : 'translate-x-0'
        }`}
      >
        {checked ? (
          <Check className="h-5 w-5 stroke-[3] text-violet-700 dark:text-[#C2410C]" />
        ) : (
          <X className="h-5 w-5 stroke-[3] text-slate-500" />
        )}
      </span>
    </button>
  );
}

/**
 * Tela de Configurações em tela cheia inspirada no layout pocket arcade:
 * cabeçalho com voltar, sliders grossos, toggles táteis com ✓/×,
 * widget animado de 60 FPS e atalhos grandes no rodapé.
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
          data-settings-modal="true"
          initial={{ opacity: 0, x: 24 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: 24 }}
          transition={{ duration: 0.2 }}
          className="milkfed-bg pb-safe fixed inset-0 z-50 flex flex-col overflow-hidden"
        >
          {/* Cabeçalho */}
          <header className="milkfed-card flex h-16 shrink-0 items-center gap-3 border-b px-4">
            <button
              type="button"
              aria-label="Fechar configurações"
              onClick={() => {
                audioEngine.playTap();
                onClose();
              }}
              className="milkfed-elevated flex h-11 w-11 items-center justify-center rounded-2xl border shadow-xs active:scale-95"
            >
              <ChevronLeft className="h-6 w-6" />
            </button>
            <div className="min-w-0 flex-1">
              <h2 className="text-xl font-black tracking-tight text-[#C2410C] uppercase dark:text-[#FFE600]">
                Configurações
              </h2>
              <p className="text-xs font-bold text-[#5F524C] dark:text-slate-400">
                Salvo localmente no seu aparelho
              </p>
            </div>
          </header>

          {/* Conteúdo rolável */}
          <div className="mx-auto flex w-full max-w-md flex-1 flex-col gap-4 overflow-y-auto px-4 py-5">
            {/* Volume dos Efeitos */}
            <div className="milkfed-card rounded-3xl border p-4 shadow-xs">
              <div className="mb-3 flex items-center justify-between">
                <label
                  htmlFor="sfx-volume-range"
                  className="flex items-center gap-2.5 text-base font-extrabold"
                >
                  <Volume2 className="h-5 w-5 text-violet-600 dark:text-[#FFE600]" />
                  <span>Volume dos Efeitos</span>
                </label>
                <span className="rounded-xl bg-violet-100 px-3 py-1 font-mono text-sm font-black text-violet-800 dark:bg-violet-950/70 dark:text-violet-200">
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
                onChange={(e) => setSfxVolume(Number(e.target.value) / 100)}
                onPointerUp={() => audioEngine.playTap()}
                style={{
                  background: `linear-gradient(90deg, #8B5CF6 ${Math.round(sfxVolume * 100)}%, #D4C5B6 ${Math.round(sfxVolume * 100)}%)`,
                }}
                className="arcade-slider w-full cursor-pointer"
              />
            </div>

            {/* Volume da Música */}
            <div className="milkfed-card rounded-3xl border p-4 shadow-xs">
              <div className="mb-3 flex items-center justify-between">
                <label
                  htmlFor="music-volume-range"
                  className="flex items-center gap-2.5 text-base font-extrabold"
                >
                  <Music className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                  <span>Música Retrô (8-bit)</span>
                </label>
                <span className="rounded-xl bg-emerald-100 px-3 py-1 font-mono text-sm font-black text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-200">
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
                onChange={(e) => setMusicVolume(Number(e.target.value) / 100)}
                style={{
                  background: `linear-gradient(90deg, #10B981 ${Math.round(musicVolume * 100)}%, #D4C5B6 ${Math.round(musicVolume * 100)}%)`,
                }}
                className="arcade-slider w-full cursor-pointer"
              />
            </div>

            {/* Bloco de Toggles + Widget 60 FPS lado a lado (inspirado na Foto 1) */}
            <div className="grid grid-cols-[1fr_110px] gap-3">
              <div className="flex flex-col gap-3">
                {/* Música */}
                <div className="milkfed-card flex items-center justify-between gap-2 rounded-3xl border px-4 py-3 shadow-xs">
                  <div className="flex items-center gap-2.5">
                    <Music className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                    <div>
                      <p className="text-sm font-extrabold">Música</p>
                      <p className="text-xs font-semibold text-[#5F524C] dark:text-slate-400">
                        {musicVolume > 0 ? 'Trilha ativa' : 'Silenciada'}
                      </p>
                    </div>
                  </div>
                  <PillToggle
                    checked={musicVolume > 0}
                    ariaLabel="Alternar música"
                    dataAttr={{ 'data-music-toggle': 'true' }}
                    onToggle={() => {
                      audioEngine.playTap();
                      setMusicVolume(musicVolume > 0 ? 0 : 0.35);
                    }}
                  />
                </div>

                {/* Modo Escuro */}
                <div className="milkfed-card flex items-center justify-between gap-2 rounded-3xl border px-4 py-3 shadow-xs">
                  <div className="flex items-center gap-2.5">
                    <Moon className="h-5 w-5 shrink-0 text-indigo-600 dark:text-amber-300" />
                    <div>
                      <p className="text-sm font-extrabold">Modo Escuro</p>
                      <p className="text-xs font-semibold text-[#5F524C] dark:text-slate-400">
                        {theme === 'dark' ? 'Dark Milkfed' : 'Bege Conforto'}
                      </p>
                    </div>
                  </div>
                  <PillToggle
                    checked={theme === 'dark'}
                    ariaLabel="Alternar modo escuro"
                    dataAttr={{ 'data-theme-toggle': 'true' }}
                    onToggle={() => {
                      audioEngine.playTap();
                      setTheme(theme === 'dark' ? 'light' : 'dark');
                    }}
                  />
                </div>

                {/* Vibração */}
                <div className="milkfed-card flex items-center justify-between gap-2 rounded-3xl border px-4 py-3 shadow-xs">
                  <div className="flex items-center gap-2.5">
                    <Vibrate className="h-5 w-5 shrink-0 text-rose-600 dark:text-rose-400" />
                    <div>
                      <p className="text-sm font-extrabold">Vibração</p>
                      <p className="text-xs font-semibold text-[#5F524C] dark:text-slate-400">
                        Toque tátil
                      </p>
                    </div>
                  </div>
                  <PillToggle
                    checked={hapticsEnabled}
                    ariaLabel="Alternar vibração háptica"
                    dataAttr={{ 'data-haptics-toggle': 'true' }}
                    onToggle={() => {
                      const next = !hapticsEnabled;
                      setHapticsEnabledPref(next);
                      audioEngine.playTap();
                      if (next) triggerHaptic(18);
                    }}
                  />
                </div>
              </div>

              {/* Card Preview 60 FPS inspirado na Foto 1 */}
              <div className="milkfed-muted flex flex-col items-center justify-between rounded-3xl border p-3 text-center shadow-inner">
                <div>
                  <span className="block font-mono text-2xl font-black text-[#C2410C] dark:text-[#FFE600]">
                    60
                  </span>
                  <span className="block text-xs font-black tracking-wider uppercase text-[#5F524C] dark:text-slate-300">
                    FPS
                  </span>
                </div>

                <div className="relative flex h-16 w-full items-center justify-center overflow-hidden">
                  <motion.div
                    animate={{ y: [-14, 14, -14] }}
                    transition={{ duration: 1.5, repeat: Infinity, ease: 'easeInOut' }}
                    className="h-9 w-9 rounded-full bg-[#FF6B00] shadow-md ring-2 ring-[#C2410C]/40 dark:bg-[#FFE600] dark:ring-amber-300/40"
                  />
                </div>

                <div className="flex items-center gap-1 text-xs font-extrabold text-emerald-700 dark:text-emerald-400">
                  <ShieldCheck className="h-4 w-4" />
                  <span>PWA</span>
                </div>
              </div>
            </div>

            {/* Botões explícitos de tema para compatibilidade rápida e acessibilidade */}
            <div className="milkfed-card grid grid-cols-2 gap-2.5 rounded-3xl border p-3 shadow-xs">
              <button
                type="button"
                data-theme-option="light"
                onClick={() => {
                  audioEngine.playTap();
                  setTheme('light');
                }}
                className={`min-h-[44px] rounded-2xl border px-3 py-2 text-sm font-extrabold transition-all active:scale-95 ${
                  theme === 'light'
                    ? 'border-[#C2410C] bg-[#EDE4DC] text-[#2C2420] ring-2 ring-[#FF6B00]/40'
                    : 'border-transparent bg-transparent text-[#5F524C] dark:text-slate-400'
                }`}
              >
                Bege Conforto (Claro)
              </button>
              <button
                type="button"
                data-theme-option="dark"
                onClick={() => {
                  audioEngine.playTap();
                  setTheme('dark');
                }}
                className={`min-h-[44px] rounded-2xl border px-3 py-2 text-sm font-extrabold transition-all active:scale-95 ${
                  theme === 'dark'
                    ? 'border-[#FF6B00] bg-[#1E222D] text-[#F0F4F8] ring-2 ring-[#FF6B00]/40'
                    : 'border-transparent bg-transparent text-[#5F524C] dark:text-slate-400'
                }`}
              >
                Dark Milkfed
              </button>
            </div>

            {/* Atalhos institucionais grandes */}
            <div className="mt-auto flex flex-col gap-2.5 pt-2">
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => {
                    audioEngine.playTap();
                    onClose();
                    onOpenDeveloper();
                  }}
                  className="milkfed-elevated flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border px-3 py-2.5 text-sm font-extrabold shadow-xs active:scale-95"
                >
                  <Code2 className="h-4.5 w-4.5 text-violet-600 dark:text-[#FFE600]" />
                  <span>Milkfed Devs</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    audioEngine.playTap();
                    onClose();
                    onOpenTerms();
                  }}
                  className="milkfed-elevated flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border px-3 py-2.5 text-sm font-extrabold shadow-xs active:scale-95"
                >
                  <FileText className="h-4.5 w-4.5 text-[#C2410C] dark:text-[#FF6B00]" />
                  <span>Termos e Uso</span>
                </button>
              </div>

              <p className="text-center font-mono text-xs font-bold text-[#5F524C] dark:text-slate-400">
                Offline Arcade Games • v{APP_VERSION} • Milkfed Devs && Reqs Lords
              </p>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
