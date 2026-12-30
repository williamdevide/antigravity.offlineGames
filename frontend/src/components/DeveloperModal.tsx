import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Code2, Cpu, FileText, Mail, ShieldCheck, Smartphone, WifiOff, X } from 'lucide-react';
import { getSupportEmail } from '../services/rewardProvider';
import { audioEngine } from '../utils/audio';
import { APP_VERSION } from '../version';

interface DeveloperModalProps {
  open: boolean;
  onClose: () => void;
  onOpenTerms: () => void;
}

/**
 * Bottom Sheet institucional com dados do desenvolvedor — Milkfed Devs.
 */
export function DeveloperModal({ open, onClose, onOpenTerms }: DeveloperModalProps) {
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
            data-developer-modal="true"
            initial={{ y: 48, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 36, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
            className="milkfed-card arcade-card-shadow pb-safe max-h-[90dvh] w-full max-w-md overflow-hidden overflow-y-auto rounded-t-[2rem] border-x border-t sm:rounded-3xl sm:border"
          >
            {/* Alça superior do Bottom Sheet */}
            <div className="flex justify-center pt-3 pb-2">
              <div
                className="h-1.5 w-12 rounded-full bg-[var(--border-subtle)]"
                aria-hidden="true"
              />
            </div>

            {/* Cabeçalho visual Milkfed Devs */}
            <div className="mx-4 rounded-2xl bg-gradient-to-br from-indigo-950 via-violet-950 to-zinc-900 p-4 text-white shadow-md">
              <div className="relative flex items-center gap-3.5 pr-9">
                <button
                  type="button"
                  aria-label="Fechar dados do desenvolvedor"
                  onClick={() => {
                    audioEngine.playTap();
                    onClose();
                  }}
                  className="absolute top-0 right-0 flex h-8 w-8 items-center justify-center rounded-xl bg-white/15 text-white backdrop-blur-xs active:scale-95"
                >
                  <X className="h-4 w-4" />
                </button>

                <div className="flex h-13 w-13 shrink-0 items-center justify-center rounded-2xl border border-cyan-300/35 bg-gradient-to-br from-cyan-500 to-indigo-600 shadow-lg">
                  <Code2 className="h-7 w-7 text-white" />
                </div>
                <div className="min-w-0">
                  <span className="inline-block rounded-full bg-[#FF6B00]/25 px-2.5 py-0.5 text-[13px] font-extrabold tracking-wide text-[#FFE600] uppercase">
                    Estúdio Criador
                  </span>
                  <h2 className="mt-0.5 text-lg font-black tracking-tight sm:text-xl">
                    Milkfed Devs && Reqs Lords
                  </h2>
                  <p className="text-[13px] font-semibold text-zinc-200">
                    Por Prof. William Devidé Komel • PWAs Offline
                  </p>
                </div>
              </div>
            </div>

            <div className="p-5">
              <p className="milkfed-text-primary text-[15px] leading-relaxed font-medium">
                A <strong>Milkfed Devs && Reqs Lords</strong> desenvolve experiências casuais leves,
                responsivas e sem anúncios invasivos, pensadas para rodar em 60fps mesmo sem
                conexão com a internet.
              </p>

              {/* Pilares */}
              <div className="mt-4 grid grid-cols-2 gap-2.5">
                <div className="milkfed-muted rounded-2xl border p-3">
                  <WifiOff className="h-4 w-4 text-emerald-500" />
                  <p className="milkfed-text-primary mt-1.5 text-sm font-extrabold">
                    100% Offline-First
                  </p>
                  <p className="milkfed-text-secondary mt-0.5 text-[13px] leading-snug font-semibold">
                    Progresso salvo localmente via PWA.
                  </p>
                </div>

                <div className="milkfed-muted rounded-2xl border p-3">
                  <Cpu className="h-4 w-4 text-sky-500" />
                  <p className="milkfed-text-primary mt-1.5 text-sm font-extrabold">
                    Motores Próprios
                  </p>
                  <p className="milkfed-text-secondary mt-0.5 text-[13px] leading-snug font-semibold">
                    Física 2D, IA adaptativa e áudio procedural.
                  </p>
                </div>

                <div className="milkfed-muted rounded-2xl border p-3">
                  <Smartphone className="h-4 w-4 text-indigo-500" />
                  <p className="milkfed-text-primary mt-1.5 text-sm font-extrabold">
                    Mobile-First
                  </p>
                  <p className="milkfed-text-secondary mt-0.5 text-[13px] leading-snug font-semibold">
                    Interface otimizada para jogar com uma mão.
                  </p>
                </div>

                <div className="milkfed-muted rounded-2xl border p-3">
                  <ShieldCheck className="h-4 w-4 text-amber-500" />
                  <p className="milkfed-text-primary mt-1.5 text-sm font-extrabold">
                    Privacidade Total
                  </p>
                  <p className="milkfed-text-secondary mt-0.5 text-[13px] leading-snug font-semibold">
                    Zero rastreamento ou coleta de dados.
                  </p>
                </div>
              </div>

              {/* Créditos de Arte Aberta (CC0 / CC-BY 3.0) */}
              <div className="milkfed-muted milkfed-text-secondary mt-3 rounded-2xl border p-3 text-[13px] font-medium">
                <p className="milkfed-text-primary text-sm font-black">
                  Arte Aberta &amp; Texturas (CC0 / CC-BY 3.0)
                </p>
                <p className="mt-1 leading-relaxed">
                  Avatares &amp; Pets animados por <strong>pzuh / GameArt2D</strong> (CC0) •
                  Cenários VN por <strong>Spiral Atlas</strong> • Ícones RPG por{' '}
                  <strong>Ravenmore</strong> • Pets extras (OGA / Bucci.O) • Texturas CC0 por{' '}
                  <strong>Polyhaven</strong>.
                </p>
              </div>

              {/* Ficha Técnica e Suporte */}
              <div className="milkfed-elevated mt-3.5 flex flex-col gap-2 rounded-2xl border px-3.5 py-2.5 text-[13px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="milkfed-text-secondary font-semibold">
                    Offline Arcade Games
                  </span>
                  <span className="rounded-lg bg-indigo-100 px-2 py-0.5 font-mono font-black text-indigo-700 dark:bg-indigo-950/80 dark:text-indigo-300">
                    Versão {APP_VERSION}
                  </span>
                </div>
                <a
                  href={`mailto:${supportEmail}`}
                  className="milkfed-text-primary flex items-center gap-2 border-t border-[var(--border-subtle)] pt-2 font-bold underline-offset-2 hover:underline"
                >
                  <Mail className="h-4 w-4 shrink-0 text-[var(--accent-strong)]" />
                  <span className="truncate">{supportEmail}</span>
                </a>
              </div>

              <div className="mt-4 flex gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    audioEngine.playTap();
                    onClose();
                    onOpenTerms();
                  }}
                  className="milkfed-elevated milkfed-text-primary flex min-h-[48px] flex-1 items-center justify-center gap-1.5 rounded-2xl border border-b-2 text-[13px] font-extrabold shadow-xs transition-transform active:translate-y-0.5 active:scale-95"
                >
                  <FileText className="h-4 w-4 text-amber-500" />
                  <span>Ver Termos de Uso</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    audioEngine.playTap();
                    onClose();
                  }}
                  className="arcade-btn-3d flex min-h-[48px] flex-1 items-center justify-center rounded-2xl border-b-indigo-800 bg-indigo-600 text-[13px] font-black text-white shadow-md"
                >
                  Voltar ao Hub
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
