import { AnimatePresence, motion } from 'framer-motion';
import { Code2, Cpu, FileText, ShieldCheck, Smartphone, WifiOff, X } from 'lucide-react';
import { audioEngine } from '../utils/audio';
import { APP_VERSION } from '../version';

interface DeveloperModalProps {
  open: boolean;
  onClose: () => void;
  onOpenTerms: () => void;
}

/**
 * Tela institucional com dados do desenvolvedor — Milkfed Devs.
 */
export function DeveloperModal({ open, onClose, onOpenTerms }: DeveloperModalProps) {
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
            data-developer-modal="true"
            initial={{ y: 36, opacity: 0, scale: 0.96 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 24, opacity: 0, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[88dvh] w-full max-w-md overflow-hidden overflow-y-auto rounded-3xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900"
          >
            {/* Cabeçalho visual Milkfed Devs */}
            <div className="relative bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 p-5 text-white">
              <button
                type="button"
                aria-label="Fechar dados do desenvolvedor"
                onClick={() => {
                  audioEngine.playTap();
                  onClose();
                }}
                className="absolute top-3.5 right-3.5 flex h-8 w-8 items-center justify-center rounded-xl bg-white/15 text-white backdrop-blur-xs active:scale-95"
              >
                <X className="h-4 w-4" />
              </button>

              <div className="flex items-center gap-3.5">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-cyan-300/35 bg-gradient-to-br from-cyan-500 to-indigo-600 shadow-lg">
                  <Code2 className="h-7 w-7 text-white" />
                </div>
                <div>
                  <span className="inline-block rounded-full bg-[#FF6B00]/25 px-2.5 py-0.5 text-xs font-extrabold tracking-wide text-[#FFE600] uppercase">
                    Estúdio Criador
                  </span>
                  <h2 className="mt-0.5 text-xl font-black tracking-tight">
                    Milkfed Devs && Reqs Lords
                  </h2>
                  <p className="text-xs font-semibold text-slate-300">
                    Por Prof. William Devidé Komel • PWAs Offline
                  </p>
                </div>
              </div>
            </div>

            <div className="p-5">
              <p className="text-sm leading-relaxed text-[#2C2420] dark:text-slate-300">
                A <strong>Milkfed Devs && Reqs Lords</strong> desenvolve experiências casuais leves,
                responsivas e sem anúncios invasivos, pensadas para rodar em 60fps mesmo sem
                conexão com a internet.
              </p>

              {/* Pilares */}
              <div className="mt-4 grid grid-cols-2 gap-2">
                <div className="rounded-2xl border border-slate-200/80 bg-slate-50/80 p-3 dark:border-slate-800 dark:bg-slate-950/60">
                  <WifiOff className="h-4 w-4 text-emerald-500" />
                  <p className="mt-1.5 text-xs font-extrabold text-slate-800 dark:text-white">
                    100% Offline-First
                  </p>
                  <p className="mt-0.5 text-[10px] text-slate-500 dark:text-slate-400">
                    Progresso salvo localmente via PWA.
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200/80 bg-slate-50/80 p-3 dark:border-slate-800 dark:bg-slate-950/60">
                  <Cpu className="h-4 w-4 text-sky-500" />
                  <p className="mt-1.5 text-xs font-extrabold text-slate-800 dark:text-white">
                    Motores Próprios
                  </p>
                  <p className="mt-0.5 text-[10px] text-slate-500 dark:text-slate-400">
                    Física 2D, IA adaptativa e áudio procedural.
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200/80 bg-slate-50/80 p-3 dark:border-slate-800 dark:bg-slate-950/60">
                  <Smartphone className="h-4 w-4 text-indigo-500" />
                  <p className="mt-1.5 text-xs font-extrabold text-slate-800 dark:text-white">
                    Mobile-First
                  </p>
                  <p className="mt-0.5 text-[10px] text-slate-500 dark:text-slate-400">
                    Interface otimizada para jogar com uma mão.
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200/80 bg-slate-50/80 p-3 dark:border-slate-800 dark:bg-slate-950/60">
                  <ShieldCheck className="h-4 w-4 text-amber-500" />
                  <p className="mt-1.5 text-xs font-extrabold text-slate-800 dark:text-white">
                    Privacidade Total
                  </p>
                  <p className="mt-0.5 text-[10px] text-slate-500 dark:text-slate-400">
                    Zero rastreamento ou coleta de dados.
                  </p>
                </div>
              </div>

              {/* Créditos de Arte Aberta (CC0 / CC-BY 3.0) */}
              <div className="mt-3 rounded-2xl border border-slate-200 bg-slate-50/90 p-3 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-300">
                <p className="font-black text-slate-800 dark:text-slate-100">
                  Arte Aberta &amp; Texturas (CC0 / CC-BY 3.0)
                </p>
                <p className="mt-1 leading-relaxed">
                  Avatares &amp; Pets animados por <strong>pzuh / GameArt2D</strong> (CC0) •
                  Cenários VN por <strong>Spiral Atlas</strong> • Ícones RPG por{' '}
                  <strong>Ravenmore</strong> • Pets extras (OGA / Bucci.O) • Texturas CC0 por{' '}
                  <strong>Polyhaven</strong>.
                </p>
              </div>

              {/* Ficha Técnica */}
              <div className="mt-4 flex items-center justify-between rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs dark:border-slate-800 dark:bg-slate-950/70">
                <span className="font-semibold text-slate-500 dark:text-slate-400">
                  Offline Arcade Games
                </span>
                <span className="rounded-lg bg-indigo-100 px-2 py-0.5 font-black text-indigo-700 dark:bg-indigo-950/80 dark:text-indigo-300">
                  Versão {APP_VERSION}
                </span>
              </div>

              <div className="mt-4 flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    audioEngine.playTap();
                    onClose();
                    onOpenTerms();
                  }}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-2xl border border-slate-200 bg-slate-50 py-2.5 text-xs font-extrabold text-slate-700 active:scale-95 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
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
                  className="flex-1 rounded-2xl bg-indigo-600 py-2.5 text-xs font-extrabold text-white shadow-sm active:scale-95"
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
