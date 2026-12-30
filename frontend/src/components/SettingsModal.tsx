import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Check,
  ChevronLeft,
  Code2,
  ExternalLink,
  FileText,
  HardDrive,
  Music,
  Palette,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Vibrate,
  Volume2,
  X,
} from 'lucide-react';
import { isStoreFreeMode, rewardProvider } from '../services/rewardProvider';
import { useGameStore } from '../store/useGameStore';
import { THEME_OPTIONS } from '../types/game';
import { audioEngine } from '../utils/audio';
import { triggerHaptic } from '../utils/haptics';
import { APP_VERSION } from '../version';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  onOpenDeveloper: () => void;
  onOpenTerms: () => void;
  onOpenConsent?: () => void;
  onOpenBackup?: () => void;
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
      className={`relative flex h-11 w-20 shrink-0 items-center rounded-full border p-1 transition-colors active:scale-95 ${
        checked
          ? 'border-transparent bg-violet-600 dark:bg-[#FF6B00]'
          : 'milkfed-muted'
      }`}
    >
      <span
        className={`flex h-9 w-9 items-center justify-center rounded-full bg-[#FFFFFF] text-[#111827] shadow-md transition-transform ${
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
 * cabeçalho com safe-area, sliders táteis, seletor visual dos 4 temas Milkfed,
 * toggles com ✓/×, widget 60 FPS e atalhos grandes no rodapé.
 */
export function SettingsModal({
  open,
  onClose,
  onOpenDeveloper,
  onOpenTerms,
  onOpenConsent,
  onOpenBackup,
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
    privacyConsent,
    ownedProductIds,
    applyRestoredPurchases,
  } = useGameStore();

  const [restoring, setRestoring] = useState(false);
  const [restoreFeedback, setRestoreFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setRestoreFeedback(null);
      setRestoring(false);
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        audioEngine.playTap();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  const storeFree = isStoreFreeMode();
  const sfxPercent = Math.round(sfxVolume * 100);
  const musicPercent = Math.round(musicVolume * 100);
  const consentLabel =
    privacyConsent.choice === 'non_personalized'
      ? 'Não personalizados'
      : privacyConsent.choice === 'personalized'
        ? 'Personalizados'
        : 'Pendente';

  const handleRestorePurchases = async () => {
    if (restoring) return;
    audioEngine.playTap();
    triggerHaptic(10);
    setRestoring(true);
    setRestoreFeedback(null);
    try {
      const res = await rewardProvider.restorePurchases(ownedProductIds);
      if (res.ok) {
        const restored = applyRestoredPurchases(res.restoredProductIds);
        if (restored.length > 0) {
          audioEngine.playPurchase();
          setRestoreFeedback(`${restored.length} compra(s) restaurada(s).`);
        } else {
          setRestoreFeedback(res.message ?? 'Nenhuma compra anterior encontrada.');
        }
      } else {
        setRestoreFeedback(res.message ?? 'Restauração indisponível agora.');
      }
    } finally {
      setRestoring(false);
    }
  };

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
          <header className="milkfed-card pt-safe flex min-h-16 shrink-0 items-center gap-3 border-b px-4 pb-3">
            <button
              type="button"
              aria-label="Fechar configurações"
              onClick={() => {
                audioEngine.playTap();
                onClose();
              }}
              className="milkfed-elevated milkfed-text-primary flex min-h-[44px] min-w-[44px] items-center justify-center rounded-2xl border border-b-2 shadow-xs transition-transform active:translate-y-0.5 active:scale-95"
            >
              <ChevronLeft className="h-6 w-6" />
            </button>
            <div className="min-w-0 flex-1">
              <h2 className="text-xl font-black tracking-tight text-[var(--accent-strong)] uppercase">
                Configurações
              </h2>
              <p className="milkfed-text-secondary text-[13px] font-bold">
                Salvo localmente no seu aparelho
              </p>
            </div>
          </header>

          {/* Conteúdo rolável */}
          <div className="mx-auto flex w-full max-w-md flex-1 flex-col gap-4 overflow-y-auto px-4 py-5">
            {/* Seletor visual dos 4 Temas Milkfed */}
            <section className="milkfed-card rounded-3xl border p-4 shadow-xs">
              <div className="mb-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <Palette className="h-5 w-5 text-[var(--accent-primary)]" />
                  <div>
                    <h3 className="milkfed-text-primary text-base font-extrabold leading-tight">
                      Aparência &amp; Temas
                    </h3>
                    <p className="milkfed-text-secondary text-[13px] font-semibold">
                      4 paletas Milkfed de alto contraste
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                {THEME_OPTIONS.map((opt) => {
                  const selected = theme === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      data-settings-theme={opt.id}
                      aria-pressed={selected}
                      onClick={() => {
                        audioEngine.playTap();
                        setTheme(opt.id);
                      }}
                      className={`milkfed-elevated relative flex min-h-[82px] flex-col justify-between rounded-2xl border border-b-2 p-2.5 text-left transition-all active:translate-y-0.5 active:scale-[0.98] ${
                        selected
                          ? 'ring-2 ring-[var(--accent-primary)] shadow-sm'
                          : 'shadow-xs'
                      }`}
                    >
                      {/* Mini-preview de cores do tema */}
                      <div className="flex items-center justify-between gap-2">
                        <div
                          className="flex h-7 w-16 items-center gap-1 rounded-xl border border-black/10 p-1 shadow-inner"
                          style={{ backgroundColor: opt.preview.bg }}
                        >
                          <span
                            className="h-full flex-1 rounded-md border border-black/10"
                            style={{ backgroundColor: opt.preview.card }}
                          />
                          <span
                            className="h-4 w-4 shrink-0 rounded-full shadow-xs"
                            style={{ backgroundColor: opt.preview.accent }}
                          />
                          <span
                            className="h-3.5 w-1.5 shrink-0 rounded-full"
                            style={{ backgroundColor: opt.preview.text }}
                          />
                        </div>

                        {selected && (
                          <span
                            style={{
                              backgroundColor: opt.preview.accent,
                              color: opt.id === 'graphite' ? '#111827' : '#FFFFFF',
                            }}
                            className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full shadow-xs"
                          >
                            <Check className="h-3.5 w-3.5 stroke-[3]" />
                          </span>
                        )}
                      </div>

                      <div className="mt-2">
                        <p className="milkfed-text-primary truncate text-[13px] font-black">
                          {opt.label}
                        </p>
                        <p className="milkfed-text-secondary truncate text-[13px] font-semibold">
                          {opt.description}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Volume dos Efeitos */}
            <div className="milkfed-card rounded-3xl border p-4 shadow-xs">
              <div className="mb-3 flex items-center justify-between">
                <label
                  htmlFor="sfx-volume-range"
                  className="milkfed-text-primary flex items-center gap-2.5 text-base font-extrabold"
                >
                  <Volume2 className="h-5 w-5 text-violet-600 dark:text-[#FFE600]" />
                  <span>Volume dos Efeitos</span>
                </label>
                <span className="rounded-xl bg-violet-100 px-3 py-1 font-mono text-sm font-black text-violet-800 dark:bg-violet-950/70 dark:text-violet-200">
                  {sfxPercent}%
                </span>
              </div>
              <input
                id="sfx-volume-range"
                data-sfx-slider="true"
                type="range"
                min={0}
                max={100}
                step={5}
                value={sfxPercent}
                onChange={(e) => setSfxVolume(Number(e.target.value) / 100)}
                onPointerUp={() => audioEngine.playTap()}
                style={{
                  background: `linear-gradient(90deg, #8B5CF6 ${sfxPercent}%, var(--border-subtle) ${sfxPercent}%)`,
                }}
                className="arcade-slider w-full cursor-pointer"
              />
            </div>

            {/* Volume da Música */}
            <div className="milkfed-card rounded-3xl border p-4 shadow-xs">
              <div className="mb-3 flex items-center justify-between">
                <label
                  htmlFor="music-volume-range"
                  className="milkfed-text-primary flex items-center gap-2.5 text-base font-extrabold"
                >
                  <Music className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                  <span>Música Retrô (8-bit)</span>
                </label>
                <span className="rounded-xl bg-emerald-100 px-3 py-1 font-mono text-sm font-black text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-200">
                  {musicPercent}%
                </span>
              </div>
              <input
                id="music-volume-range"
                data-music-slider="true"
                type="range"
                min={0}
                max={100}
                step={5}
                value={musicPercent}
                onChange={(e) => setMusicVolume(Number(e.target.value) / 100)}
                style={{
                  background: `linear-gradient(90deg, #10B981 ${musicPercent}%, var(--border-subtle) ${musicPercent}%)`,
                }}
                className="arcade-slider w-full cursor-pointer"
              />
            </div>

            {/* Bloco de Toggles + Widget 60 FPS lado a lado */}
            <div className="grid grid-cols-[1fr_110px] gap-3">
              <div className="flex flex-col gap-3">
                {/* Música */}
                <div className="milkfed-card flex items-center justify-between gap-2 rounded-3xl border px-4 py-3 shadow-xs">
                  <div className="flex items-center gap-2.5">
                    <Music className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                    <div>
                      <p className="milkfed-text-primary text-[15px] font-extrabold">Música</p>
                      <p className="milkfed-text-secondary text-[13px] font-semibold">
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

                {/* Vibração */}
                <div className="milkfed-card flex items-center justify-between gap-2 rounded-3xl border px-4 py-3 shadow-xs">
                  <div className="flex items-center gap-2.5">
                    <Vibrate className="h-5 w-5 shrink-0 text-rose-600 dark:text-rose-400" />
                    <div>
                      <p className="milkfed-text-primary text-[15px] font-extrabold">Vibração</p>
                      <p className="milkfed-text-secondary text-[13px] font-semibold">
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

              {/* Card Preview 60 FPS */}
              <div className="milkfed-muted flex flex-col items-center justify-between rounded-3xl border p-3 text-center shadow-inner">
                <div>
                  <span className="block font-mono text-2xl font-black text-[var(--accent-strong)]">
                    60
                  </span>
                  <span className="milkfed-text-secondary block text-[13px] font-black tracking-wider uppercase">
                    FPS
                  </span>
                </div>

                <div className="relative flex h-14 w-full items-center justify-center overflow-hidden">
                  <motion.div
                    animate={{ y: [-12, 12, -12] }}
                    transition={{ duration: 1.5, repeat: Infinity, ease: 'easeInOut' }}
                    className="h-8 w-8 rounded-full bg-[var(--accent-primary)] shadow-md ring-2 ring-[var(--accent-strong)]/40"
                  />
                </div>

                <div className="flex items-center gap-1 text-[13px] font-extrabold text-emerald-700 dark:text-emerald-400">
                  <ShieldCheck className="h-4 w-4" />
                  <span>PWA</span>
                </div>
              </div>
            </div>

            {/* Privacidade e LGPD */}
            <section className="milkfed-card flex min-w-0 flex-col gap-3 rounded-3xl border p-4 shadow-xs">
              <div className="flex items-start justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2.5">
                  <ShieldCheck className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <div className="min-w-0">
                    <h3 className="milkfed-text-primary text-base font-extrabold leading-tight">
                      Privacidade e LGPD
                    </h3>
                    <p className="milkfed-text-secondary text-[13px] font-semibold">
                      {storeFree ? (
                        'Versão 100% gratuita • Sem anúncios e sem rastreamento'
                      ) : (
                        <>
                          Anúncios opcionais:{' '}
                          <strong className="milkfed-text-primary">{consentLabel}</strong>
                        </>
                      )}
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2">
                {!storeFree && (
                  <button
                    type="button"
                    data-settings-privacy-btn="true"
                    onClick={() => {
                      audioEngine.playTap();
                      onOpenConsent?.();
                    }}
                    className="milkfed-elevated milkfed-text-primary flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl border border-b-2 px-4 py-2 text-sm font-extrabold shadow-xs transition-transform active:scale-95"
                  >
                    <SlidersHorizontal className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                    <span>Gerenciar consentimento</span>
                  </button>
                )}

                {!storeFree && (
                  <button
                    type="button"
                    data-settings-restore-btn="true"
                    disabled={restoring}
                    onClick={() => void handleRestorePurchases()}
                    className="milkfed-elevated milkfed-text-primary flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl border border-b-2 px-4 py-2 text-sm font-extrabold shadow-xs transition-transform active:scale-95 disabled:opacity-60"
                  >
                    <RotateCcw className={`h-4 w-4 shrink-0 ${restoring ? 'animate-spin' : ''}`} />
                    <span>{restoring ? 'Restaurando...' : 'Restaurar compras'}</span>
                  </button>
                )}

                <button
                  type="button"
                  data-settings-backup-btn="true"
                  onClick={() => {
                    audioEngine.playTap();
                    onOpenBackup?.();
                  }}
                  className="milkfed-elevated milkfed-text-primary flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl border border-b-2 px-4 py-2 text-sm font-extrabold shadow-xs transition-transform active:scale-95"
                >
                  <HardDrive className="h-4 w-4 shrink-0 text-[var(--accent-primary)]" />
                  <span>Backup e troca de celular</span>
                </button>
              </div>

              {restoreFeedback && (
                <p className="milkfed-muted milkfed-text-primary rounded-xl border px-3 py-2 text-[13px] font-bold">
                  {restoreFeedback}
                </p>
              )}

              <div className="grid grid-cols-2 gap-2">
                <a
                  href="/privacy.html"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="milkfed-muted milkfed-text-primary flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-[13px] font-extrabold transition-opacity hover:opacity-90"
                >
                  <span>Privacidade</span>
                  <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                </a>
                <a
                  href="/terms.html"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="milkfed-muted milkfed-text-primary flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-[13px] font-extrabold transition-opacity hover:opacity-90"
                >
                  <span>Termos</span>
                  <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                </a>
              </div>
            </section>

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
                  className="milkfed-elevated milkfed-text-primary flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border border-b-2 px-3 py-2.5 text-sm font-extrabold shadow-xs transition-transform active:translate-y-0.5 active:scale-95"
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
                  className="milkfed-elevated milkfed-text-primary flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border border-b-2 px-3 py-2.5 text-sm font-extrabold shadow-xs transition-transform active:translate-y-0.5 active:scale-95"
                >
                  <FileText className="h-4.5 w-4.5 text-[var(--accent-strong)]" />
                  <span>Termos e Uso</span>
                </button>
              </div>

              <p className="milkfed-text-secondary text-center font-mono text-[13px] font-bold">
                Offline Arcade Games • v{APP_VERSION} • Milkfed Devs && Reqs Lords
              </p>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
