import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  CheckCircle2,
  ExternalLink,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  WifiOff,
  X,
} from 'lucide-react';
import { isStoreFreeMode } from '../services/rewardProvider';
import { audioEngine } from '../utils/audio';

export interface ConsentModalProps {
  open: boolean;
  currentChoice: 'unset' | 'non_personalized' | 'personalized';
  onSelect: (choice: 'non_personalized' | 'personalized') => void;
  onClose?: () => void;
}

/**
 * Bottom Sheet ético de consentimento LGPD/UMP para anúncios premiados opcionais.
 * Os dois botões possuem peso visual equivalente (zero dark patterns).
 */
export function ConsentModal({
  open,
  currentChoice,
  onSelect,
  onClose,
}: ConsentModalProps) {
  const storeFree = isStoreFreeMode();

  useEffect(() => {
    if (storeFree || !open || !onClose) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        audioEngine.playTap();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [storeFree, open, onClose]);

  if (storeFree) {
    return null;
  }

  const isNonPersonalized = currentChoice === 'non_personalized';
  const isPersonalized = currentChoice === 'personalized';

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => {
            if (!onClose) return;
            audioEngine.playTap();
            onClose();
          }}
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 p-0 backdrop-blur-xs sm:items-center sm:p-4"
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="consent-modal-title"
            data-consent-modal="true"
            initial={{ y: 48, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 36, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
            className="milkfed-card arcade-card-shadow pb-safe flex max-h-[90dvh] w-full max-w-md flex-col overflow-x-hidden overflow-y-auto rounded-t-[2rem] border-x border-t px-5 pt-3 sm:rounded-3xl sm:border"
          >
            {/* Alça superior do Bottom Sheet */}
            <div
              className="mx-auto mb-3 h-1.5 w-12 shrink-0 rounded-full bg-[var(--border-subtle)]"
              aria-hidden="true"
            />

            <div className="flex min-w-0 shrink-0 items-start justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700 dark:bg-emerald-950/80 dark:text-emerald-300">
                  <ShieldCheck className="h-6 w-6" />
                </div>
                <div className="min-w-0">
                  <h2
                    id="consent-modal-title"
                    className="milkfed-text-primary text-lg font-black leading-tight sm:text-xl"
                  >
                    Privacidade e Anúncios
                  </h2>
                  <p className="milkfed-text-secondary text-[13px] font-semibold">
                    Sua escolha LGPD &bull; Offline Arcade
                  </p>
                </div>
              </div>

              {onClose && (
                <button
                  type="button"
                  aria-label="Fechar preferências de privacidade"
                  onClick={() => {
                    audioEngine.playTap();
                    onClose();
                  }}
                  className="milkfed-elevated milkfed-text-primary flex h-11 w-11 min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl border border-b-2 shadow-xs transition-transform active:translate-y-0.5 active:scale-95"
                >
                  <X className="h-5 w-5" />
                </button>
              )}
            </div>

            <div className="mt-4 min-w-0 space-y-3">
              <div className="milkfed-muted rounded-2xl border p-3.5">
                <div className="flex min-w-0 items-start gap-2.5">
                  <WifiOff className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <p className="milkfed-text-primary min-w-0 text-[15px] leading-relaxed font-semibold">
                    Todos os <strong>50 jogos funcionam 100% offline</strong> sem aceitar anúncios
                    personalizados e sem criar conta.
                  </p>
                </div>
                <p className="milkfed-text-secondary mt-2 text-[15px] leading-relaxed">
                  Quando você estiver online e decidir assistir a um anúncio premiado opcional
                  (Google AdMob), escolha como prefere que ele seja exibido. Você pode mudar esta
                  opção quando quiser em <strong>Perfil &rarr; Configurações</strong>.
                </p>
              </div>

              {/* Opções com mesmo peso visual (sem dark patterns) */}
              <div className="grid grid-cols-1 gap-2.5 pt-1">
                <button
                  type="button"
                  data-consent-non-personalized-btn="true"
                  aria-pressed={isNonPersonalized}
                  onClick={() => {
                    audioEngine.playTap();
                    onSelect('non_personalized');
                  }}
                  className={`milkfed-elevated milkfed-text-primary flex min-h-[64px] w-full min-w-0 items-center justify-between gap-3 rounded-2xl border-2 px-4 py-3 text-left shadow-xs transition-transform active:translate-y-0.5 active:scale-[0.99] ${
                    isNonPersonalized
                      ? 'border-emerald-600 dark:border-emerald-400'
                      : 'border-[var(--border-subtle)]'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="milkfed-muted flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border">
                      <SlidersHorizontal className="h-5 w-5" />
                    </span>
                    <div className="min-w-0">
                      <span className="block text-sm font-black leading-snug">
                        Anúncios não personalizados
                      </span>
                      <span className="milkfed-text-secondary block text-[13px] font-semibold leading-snug">
                        Sem perfil comportamental ou histórico de uso.
                      </span>
                    </div>
                  </div>
                  {isNonPersonalized && (
                    <CheckCircle2
                      className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400"
                      aria-hidden="true"
                    />
                  )}
                </button>

                <button
                  type="button"
                  data-consent-personalized-btn="true"
                  aria-pressed={isPersonalized}
                  onClick={() => {
                    audioEngine.playTap();
                    onSelect('personalized');
                  }}
                  className={`milkfed-elevated milkfed-text-primary flex min-h-[64px] w-full min-w-0 items-center justify-between gap-3 rounded-2xl border-2 px-4 py-3 text-left shadow-xs transition-transform active:translate-y-0.5 active:scale-[0.99] ${
                    isPersonalized
                      ? 'border-emerald-600 dark:border-emerald-400'
                      : 'border-[var(--border-subtle)]'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="milkfed-muted flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border">
                      <Sparkles className="h-5 w-5" />
                    </span>
                    <div className="min-w-0">
                      <span className="block text-sm font-black leading-snug">
                        Anúncios personalizados
                      </span>
                      <span className="milkfed-text-secondary block text-[13px] font-semibold leading-snug">
                        Permite recomendações mais relevantes pelo AdMob.
                      </span>
                    </div>
                  </div>
                  {isPersonalized && (
                    <CheckCircle2
                      className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400"
                      aria-hidden="true"
                    />
                  )}
                </button>
              </div>

              <a
                href="/privacy.html"
                target="_blank"
                rel="noopener noreferrer"
                className="milkfed-muted milkfed-text-primary mt-1 flex min-h-[44px] w-full min-w-0 items-center justify-center gap-2 rounded-2xl border px-4 py-2.5 text-[13px] font-extrabold transition-opacity hover:opacity-90"
              >
                <span>Ler Política de Privacidade completa</span>
                <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
              </a>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
