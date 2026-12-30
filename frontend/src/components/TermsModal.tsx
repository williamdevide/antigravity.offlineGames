import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, ExternalLink, FileText, X } from 'lucide-react';
import { getSupportEmail, isStoreFreeMode } from '../services/rewardProvider';
import { audioEngine } from '../utils/audio';
import { APP_VERSION } from '../version';

interface TermsModalProps {
  open: boolean;
  onClose: () => void;
}

/**
 * Bottom Sheet com Termos de Uso e Política de Privacidade Offline da Milkfed Devs.
 */
export function TermsModal({ open, onClose }: TermsModalProps) {
  const storeFree = isStoreFreeMode();
  const supportEmail = getSupportEmail() || 'williamdevide@gmail.com';

  useEffect(() => {
    if (!open) return;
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

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 p-0 backdrop-blur-xs sm:items-center sm:p-4"
        >
          <motion.div
            data-terms-modal="true"
            initial={{ y: 48, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 36, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
            className="milkfed-card arcade-card-shadow pb-safe flex max-h-[88dvh] w-full max-w-md flex-col overflow-x-hidden overflow-y-hidden rounded-t-[2rem] border-x border-t px-5 pt-3 sm:rounded-3xl sm:border"
          >
            {/* Alça superior do Bottom Sheet */}
            <div
              className="mx-auto mb-3 h-1.5 w-12 shrink-0 rounded-full bg-[var(--border-subtle)]"
              aria-hidden="true"
            />

            <div className="flex min-w-0 shrink-0 items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-amber-100 text-amber-700 dark:bg-amber-950/80 dark:text-amber-300">
                  <FileText className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <h2 className="milkfed-text-primary text-base font-black">
                    Termos de Uso &amp; Privacidade
                  </h2>
                  <p className="milkfed-text-secondary font-mono text-[13px] font-semibold">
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
                className="milkfed-elevated milkfed-text-primary flex h-11 w-11 min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl border border-b-2 shadow-xs transition-transform active:translate-y-0.5 active:scale-95"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="milkfed-text-secondary mt-4 flex-1 space-y-3 overflow-y-auto pr-1 text-[15px] leading-relaxed">
              <section className="milkfed-muted rounded-2xl border p-3">
                <h3 className="milkfed-text-primary text-[15px] font-extrabold">
                  1. Aceitação e Finalidade
                </h3>
                <p className="mt-1">
                  O aplicativo <strong className="milkfed-text-primary">Offline Arcade Games</strong>, desenvolvido pela{' '}
                  <strong className="milkfed-text-primary">Milkfed Devs</strong>, destina-se exclusivamente ao entretenimento casual
                  gratuito em modo offline (PWA) ou online.
                </p>
              </section>

              <section className="milkfed-muted rounded-2xl border p-3">
                <h3 className="milkfed-text-primary text-[15px] font-extrabold">
                  2. Privacidade e Armazenamento Local
                </h3>
                <p className="mt-1">
                  Não coletamos dados pessoais, localização ou telemetria externa. Todas as
                  preferências (volumes, tema, vibração) e progressos das partidas são gravados
                  unicamente no armazenamento local (<code className="font-mono">localStorage</code>) do seu aparelho.
                </p>
              </section>

              <section className="milkfed-muted rounded-2xl border p-3">
                <h3 className="milkfed-text-primary text-[15px] font-extrabold">
                  3. Direitos de Uso
                </h3>
                <p className="mt-1">
                  Os motores de jogo, interfaces e composições visuais pertencem à suíte{' '}
                  <strong className="milkfed-text-primary">Offline Arcade Games / Milkfed Devs</strong>. Todos os personagens, avatares, pets e jogadores de futebol de botão são fictícios e originais da suíte, sem vínculo com entidades, federações, clubes ou marcas esportivas reais.
                </p>
              </section>

              <section className="milkfed-muted rounded-2xl border p-3">
                <h3 className="milkfed-text-primary text-[15px] font-extrabold">
                  4. Atualizações Offline (PWA)
                </h3>
                <p className="mt-1">
                  Ao reconectar-se à internet, o Service Worker pode atualizar os recursos em cache
                  para entregar correções, novos jogos e melhorias visuais sem perda do progresso
                  salvo.
                </p>
              </section>

              <section className="milkfed-muted rounded-2xl border p-3">
                <h3 className="milkfed-text-primary text-[15px] font-extrabold">
                  {storeFree
                    ? '5. Experiência 100% Gratuita e Sem Anúncios'
                    : '5. Anúncios Opcionais e Privacidade (LGPD/UMP)'}
                </h3>
                {storeFree ? (
                  <p className="mt-1">
                    Esta versão distribuída na Google Play é{' '}
                    <strong className="milkfed-text-primary">100% gratuita</strong>: não exibe
                    anúncios, não coleta Advertising ID (<code className="font-mono">AD_ID</code>)
                    e permite jogar todos os 50 jogos sem conexão com a internet.
                  </p>
                ) : (
                  <p className="mt-1">
                    Todos os 50 jogos funcionam offline sem anúncios obrigatórios. Quando online,
                    anúncios premiados via{' '}
                    <strong className="milkfed-text-primary">Google AdMob</strong> são 100%
                    opcionais e seguem sua escolha de consentimento (anúncios não personalizados ou
                    personalizados), alterável a qualquer momento em{' '}
                    <strong className="milkfed-text-primary">Perfil &rarr; Configurações</strong>.
                  </p>
                )}
              </section>

              <section className="milkfed-muted rounded-2xl border p-3">
                <h3 className="milkfed-text-primary text-[15px] font-extrabold">
                  {storeFree
                    ? '6. Sem Compras em Dinheiro Real e Backup em 3 Camadas'
                    : '6. Passe VIP, Compras na Play Store e Restauração'}
                </h3>
                {storeFree ? (
                  <p className="mt-1">
                    Não há apostas, caixas aleatórias nem compras em dinheiro real nesta versão.
                    Todas as estrelas, energia e cosméticos são conquistados jogando. Seu progresso
                    permanece local no aparelho, com backup opcional em 3 camadas (Android Auto
                    Backup, Backup Portátil <code className="font-mono">SHA-256</code> e Cofre na
                    Nuvem opcional desativado por padrão).
                  </p>
                ) : (
                  <p className="mt-1">
                    Não há apostas, dinheiro real ou caixas aleatórias pagas. O Passe VIP (
                    <code className="font-mono">vip_monthly</code>,{' '}
                    <code className="font-mono">vip_annual</code>,{' '}
                    <code className="font-mono">vip_lifetime</code>) e pacotes opcionais (
                    <code className="font-mono">pack_founder_kit</code>,{' '}
                    <code className="font-mono">pack_stars_100</code>,{' '}
                    <code className="font-mono">pack_stars_300</code>) são processados pela Google
                    Play Store, sem dados de cartão no app. Cancelamentos e reembolsos seguem a
                    política da Google Play, e você pode recuperar itens elegíveis pelo botão{' '}
                    <strong className="milkfed-text-primary">Restaurar Compras</strong>.
                  </p>
                )}
              </section>

              <section className="milkfed-muted rounded-2xl border p-3">
                <h3 className="milkfed-text-primary text-[15px] font-extrabold">
                  7. Contato e Suporte do Desenvolvedor
                </h3>
                <p className="mt-1">
                  Dúvidas ou solicitações de privacidade:{' '}
                  <a
                    href={`mailto:${supportEmail}`}
                    className="font-bold text-[var(--accent-strong)] underline underline-offset-2"
                  >
                    {supportEmail}
                  </a>
                  .
                </p>
              </section>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <a
                  href="/privacy.html"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="milkfed-elevated milkfed-text-primary flex min-h-[44px] min-w-0 items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-[13px] font-extrabold shadow-xs transition-opacity hover:opacity-90"
                >
                  <span className="truncate">Política de Privacidade</span>
                  <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
                </a>
                <a
                  href="/terms.html"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="milkfed-elevated milkfed-text-primary flex min-h-[44px] min-w-0 items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-[13px] font-extrabold shadow-xs transition-opacity hover:opacity-90"
                >
                  <span className="truncate">Termos completos</span>
                  <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
                </a>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                audioEngine.playTap();
                onClose();
              }}
              className="arcade-btn-3d mt-4 mb-1 flex min-h-[48px] w-full shrink-0 items-center justify-center gap-1.5 rounded-2xl border-b-[#C2410C] bg-[#FF6B00] py-3 text-sm font-black text-white shadow-md"
            >
              <Check className="h-4 w-4 stroke-[3]" />
              <span>Entendi e Concordo</span>
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
