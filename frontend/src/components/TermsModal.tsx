import { AnimatePresence, motion } from 'framer-motion';
import { Check, FileText, X } from 'lucide-react';
import { audioEngine } from '../utils/audio';
import { APP_VERSION } from '../version';

interface TermsModalProps {
  open: boolean;
  onClose: () => void;
}

/**
 * Modal com Termos de Uso e Política de Privacidade Offline da Milkfed Devs.
 */
export function TermsModal({ open, onClose }: TermsModalProps) {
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
            data-terms-modal="true"
            initial={{ y: 36, opacity: 0, scale: 0.96 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 24, opacity: 0, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[86dvh] w-full max-w-md flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="flex shrink-0 items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-amber-100 text-amber-700 dark:bg-amber-950/80 dark:text-amber-300">
                  <FileText className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base font-black text-slate-900 dark:text-white">
                    Termos de Uso & Privacidade
                  </h2>
                  <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Offline Arcade Games • Milkfed Devs • v{APP_VERSION}
                  </p>
                </div>
              </div>

              <button
                type="button"
                aria-label="Fechar termos de uso"
                onClick={() => {
                  audioEngine.playTap();
                  onClose();
                }}
                className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-100 text-slate-600 active:scale-95 dark:bg-slate-800 dark:text-slate-300"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 flex-1 space-y-3 overflow-y-auto pr-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              <section>
                <h3 className="font-extrabold text-slate-900 dark:text-white">
                  1. Aceitação e Finalidade
                </h3>
                <p className="mt-1">
                  O aplicativo <strong>Offline Arcade Games</strong>, desenvolvido pela{' '}
                  <strong>Milkfed Devs</strong>, destina-se exclusivamente ao entretenimento casual
                  gratuito em modo offline (PWA) ou online.
                </p>
              </section>

              <section>
                <h3 className="font-extrabold text-slate-900 dark:text-white">
                  2. Privacidade e Armazenamento Local
                </h3>
                <p className="mt-1">
                  Não coletamos dados pessoais, localização ou telemetria externa. Todas as
                  preferências (volumes, tema, vibração) e progressos das partidas são gravados
                  unicamente no armazenamento local (<code>localStorage</code>) do seu aparelho.
                </p>
              </section>

              <section>
                <h3 className="font-extrabold text-slate-900 dark:text-white">
                  3. Direitos de Uso
                </h3>
                <p className="mt-1">
                  Os motores de jogo, interfaces e composições visuais pertencem à suíte{' '}
                  <strong>Offline Arcade Games / Milkfed Devs</strong>. Nomes históricos de craques
                  e seleções são referências homenageadas de futebol em caráter puramente recreativo.
                </p>
              </section>

              <section>
                <h3 className="font-extrabold text-slate-900 dark:text-white">
                  4. Atualizações Offline (PWA)
                </h3>
                <p className="mt-1">
                  Ao reconectar-se à internet, o Service Worker pode atualizar os recursos em cache
                  para entregar correções, novos jogos e melhorias visuais sem perda do progresso
                  salvo.
                </p>
              </section>
            </div>

            <button
              type="button"
              onClick={() => {
                audioEngine.playTap();
                onClose();
              }}
              className="mt-4 flex w-full shrink-0 items-center justify-center gap-1.5 rounded-2xl bg-slate-900 py-3 text-xs font-extrabold text-white active:scale-[0.98] dark:bg-white dark:text-slate-900"
            >
              <Check className="h-4 w-4" />
              <span>Entendi e Concordo</span>
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
