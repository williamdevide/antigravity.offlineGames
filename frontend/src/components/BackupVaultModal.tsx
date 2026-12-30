import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Check,
  Cloud,
  Copy,
  Download,
  FileJson,
  KeyRound,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Upload,
  WifiOff,
  X,
} from 'lucide-react';
import {
  downloadBackupFile,
  parseAndVerifyBackup,
  serializePortableBackup,
} from '../services/backupService';
import {
  generateRecoveryCode,
  getCloudSyncBaseUrl,
  isValidRecoveryCode,
  isValidVaultPin,
  normalizeRecoveryCode,
  restoreSnapshotFromCloudVault,
  saveSnapshotToCloudVault,
} from '../services/cloudVaultService';
import { isStoreFreeMode, rewardProvider } from '../services/rewardProvider';
import { useGameStore } from '../store/useGameStore';
import { audioEngine } from '../utils/audio';
import { triggerHaptic } from '../utils/haptics';

export interface BackupVaultModalProps {
  open: boolean;
  onClose: () => void;
}

interface FeedbackState {
  tone: 'success' | 'warning';
  message: string;
}

function formatBackupDate(iso: string | null): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  try {
    return date.toLocaleString('pt-BR', {
      dateStyle: 'short',
      timeStyle: 'short',
    });
  } catch {
    return date.toISOString();
  }
}

export function BackupVaultModal({ open, onClose }: BackupVaultModalProps) {
  const storeFree = isStoreFreeMode();
  const {
    ownedProductIds,
    cloudVaultCode,
    lastCloudBackupAt,
    applyRestoredPurchases,
    exportBackupSnapshot,
    importBackupSnapshot,
    setCloudVaultMeta,
  } = useGameStore();

  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine,
  );

  // Layer 1 state
  const [restoringPurchases, setRestoringPurchases] = useState(false);
  const [purchaseFeedback, setPurchaseFeedback] = useState<FeedbackState | null>(null);

  // Layer 2 state
  const [downloading, setDownloading] = useState(false);
  const [copyingCode, setCopyingCode] = useState(false);
  const [copiedRecently, setCopiedRecently] = useState(false);
  const [exportedCode, setExportedCode] = useState('');
  const [importInput, setImportInput] = useState('');
  const [loadedFileName, setLoadedFileName] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const [portableFeedback, setPortableFeedback] = useState<FeedbackState | null>(null);

  // Layer 3 state
  const [vaultCode, setVaultCode] = useState('');
  const [vaultPin, setVaultPin] = useState('');
  const [vaultSaving, setVaultSaving] = useState(false);
  const [vaultRestoring, setVaultRestoring] = useState(false);
  const [vaultFeedback, setVaultFeedback] = useState<FeedbackState | null>(null);

  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const copyTimerRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const cloudSyncUrl = getCloudSyncBaseUrl();
  const cloudAvailable = Boolean(cloudSyncUrl) && isOnline;
  const formattedLastBackup = formatBackupDate(lastCloudBackupAt);

  useEffect(() => {
    const syncOnline = () => setIsOnline(navigator.onLine);
    window.addEventListener('online', syncOnline);
    window.addEventListener('offline', syncOnline);
    return () => {
      window.removeEventListener('online', syncOnline);
      window.removeEventListener('offline', syncOnline);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!open) {
      setPurchaseFeedback(null);
      setPortableFeedback(null);
      setVaultFeedback(null);
      setRestoringPurchases(false);
      setDownloading(false);
      setCopyingCode(false);
      setCopiedRecently(false);
      setImporting(false);
      setVaultSaving(false);
      setVaultRestoring(false);
      setVaultPin('');
      return;
    }

    setVaultCode(cloudVaultCode ?? '');
    setIsOnline(typeof navigator === 'undefined' ? true : navigator.onLine);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        audioEngine.playTap();
        onCloseRef.current();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, cloudVaultCode]);

  const handleRestorePurchases = async () => {
    if (restoringPurchases) return;
    audioEngine.playTap();
    triggerHaptic(10);
    setRestoringPurchases(true);
    setPurchaseFeedback(null);
    try {
      const res = await rewardProvider.restorePurchases(ownedProductIds);
      if (res.ok) {
        const restored = applyRestoredPurchases(res.restoredProductIds);
        if (restored.length > 0) {
          audioEngine.playPurchase();
          setPurchaseFeedback({
            tone: 'success',
            message: `${restored.length} compra(s) restaurada(s) com sucesso.`,
          });
        } else {
          setPurchaseFeedback({
            tone: 'warning',
            message: res.message ?? 'Nenhuma compra anterior encontrada para restaurar.',
          });
        }
      } else {
        setPurchaseFeedback({
          tone: 'warning',
          message: res.message ?? 'Restauração indisponível no momento.',
        });
      }
    } finally {
      setRestoringPurchases(false);
    }
  };

  const handleDownloadBackup = async () => {
    if (downloading) return;
    audioEngine.playTap();
    triggerHaptic(10);
    setDownloading(true);
    setPortableFeedback(null);
    try {
      const snapshot = exportBackupSnapshot();
      const { code, fileJson } = await serializePortableBackup(snapshot);
      setExportedCode(code);
      downloadBackupFile(fileJson);
      audioEngine.playPurchase();
      setPortableFeedback({
        tone: 'success',
        message: 'Arquivo de backup gerado com assinatura SHA-256 e enviado para download.',
      });
    } catch {
      setPortableFeedback({
        tone: 'warning',
        message: 'Não foi possível gerar o arquivo de backup agora.',
      });
    } finally {
      setDownloading(false);
    }
  };

  const handleCopyBackupCode = async () => {
    if (copyingCode) return;
    audioEngine.playTap();
    triggerHaptic(10);
    setCopyingCode(true);
    setPortableFeedback(null);
    try {
      const snapshot = exportBackupSnapshot();
      const { code } = await serializePortableBackup(snapshot);
      setExportedCode(code);

      let copied = false;
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        try {
          await navigator.clipboard.writeText(code);
          copied = true;
        } catch {
          copied = false;
        }
      }

      if (copied) {
        setCopiedRecently(true);
        if (copyTimerRef.current !== null) {
          window.clearTimeout(copyTimerRef.current);
        }
        copyTimerRef.current = window.setTimeout(() => {
          setCopiedRecently(false);
        }, 2500);
        audioEngine.playPurchase();
        setPortableFeedback({
          tone: 'success',
          message: 'Código ARC1 copiado! Guarde em local seguro fora do aparelho.',
        });
      } else {
        setPortableFeedback({
          tone: 'warning',
          message: 'Código ARC1 gerado abaixo. Selecione e copie manualmente.',
        });
      }
    } catch {
      setPortableFeedback({
        tone: 'warning',
        message: 'Não foi possível gerar o código de backup agora.',
      });
    } finally {
      setCopyingCode(false);
    }
  };

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setPortableFeedback(null);
    try {
      const text = await file.text();
      setImportInput(text);
      setLoadedFileName(file.name);
      audioEngine.playTap();
      setPortableFeedback({
        tone: 'success',
        message: `Arquivo "${file.name}" carregado. Toque em "Restaurar backup" para validar.`,
      });
    } catch {
      setPortableFeedback({
        tone: 'warning',
        message: 'Não foi possível ler o arquivo selecionado.',
      });
    }
  };

  const handleImportBackup = async () => {
    if (importing) return;
    audioEngine.playTap();
    triggerHaptic(10);
    setImporting(true);
    setPortableFeedback(null);
    try {
      const parsed = await parseAndVerifyBackup(importInput);
      if (!parsed.ok) {
        setPortableFeedback({
          tone: 'warning',
          message: parsed.message,
        });
        return;
      }

      const result = importBackupSnapshot(parsed.snapshot, 'merge');
      audioEngine.playPurchase();
      setPortableFeedback({
        tone: 'success',
        message: `Backup restaurado! ${result.restoredCosmetics} cosméticos, ${result.restoredFurniture} móveis e ${result.restoredProducts} compras protegidos.`,
      });
    } finally {
      setImporting(false);
    }
  };

  const handleGenerateVaultCode = () => {
    audioEngine.playTap();
    triggerHaptic(8);
    const nextCode = generateRecoveryCode();
    setVaultCode(nextCode);
    setCloudVaultMeta(nextCode);
    setVaultFeedback({
      tone: 'success',
      message: 'Novo código gerado. Anote o código e escolha um PIN de 4 a 8 dígitos.',
    });
  };

  const handleSaveToVault = async () => {
    if (vaultSaving) return;
    audioEngine.playTap();
    triggerHaptic(10);
    setVaultFeedback(null);

    if (!cloudSyncUrl) {
      setVaultFeedback({
        tone: 'warning',
        message: 'Cofre na nuvem não configurado neste ambiente. Use o Backup Portátil Offline acima.',
      });
      return;
    }
    if (!isOnline) {
      setVaultFeedback({
        tone: 'warning',
        message: 'Sem internet no momento. Use o Backup Portátil Offline acima.',
      });
      return;
    }

    const normalizedCode = normalizeRecoveryCode(vaultCode);
    if (!isValidRecoveryCode(normalizedCode)) {
      setVaultFeedback({
        tone: 'warning',
        message: 'Use um código válido no formato ARC-XXXX-XXXX (sem 0, O, 1 ou I).',
      });
      return;
    }
    if (!isValidVaultPin(vaultPin)) {
      setVaultFeedback({
        tone: 'warning',
        message: 'Informe um PIN numérico de 4 a 8 dígitos.',
      });
      return;
    }

    setVaultSaving(true);
    try {
      const snapshot = exportBackupSnapshot();
      const res = await saveSnapshotToCloudVault({
        recoveryCode: normalizedCode,
        pin: vaultPin,
        snapshot,
      });

      if (!res.ok) {
        setVaultFeedback({ tone: 'warning', message: res.message });
        return;
      }

      setVaultCode(res.recoveryCode);
      setCloudVaultMeta(res.recoveryCode, res.updatedAt);
      audioEngine.playPurchase();
      setVaultFeedback({
        tone: 'success',
        message: `Cofre salvo com sucesso! Guarde o código ${res.recoveryCode} e o seu PIN.`,
      });
    } finally {
      setVaultSaving(false);
    }
  };

  const handleRestoreFromVault = async () => {
    if (vaultRestoring) return;
    audioEngine.playTap();
    triggerHaptic(10);
    setVaultFeedback(null);

    if (!cloudSyncUrl) {
      setVaultFeedback({
        tone: 'warning',
        message: 'Cofre na nuvem não configurado neste ambiente. Use o Backup Portátil Offline acima.',
      });
      return;
    }
    if (!isOnline) {
      setVaultFeedback({
        tone: 'warning',
        message: 'Sem internet no momento. Use o Backup Portátil Offline acima.',
      });
      return;
    }

    const normalizedCode = normalizeRecoveryCode(vaultCode);
    if (!isValidRecoveryCode(normalizedCode)) {
      setVaultFeedback({
        tone: 'warning',
        message: 'Use um código válido no formato ARC-XXXX-XXXX (sem 0, O, 1 ou I).',
      });
      return;
    }
    if (!isValidVaultPin(vaultPin)) {
      setVaultFeedback({
        tone: 'warning',
        message: 'Informe um PIN numérico de 4 a 8 dígitos.',
      });
      return;
    }

    setVaultRestoring(true);
    try {
      const res = await restoreSnapshotFromCloudVault({
        recoveryCode: normalizedCode,
        pin: vaultPin,
      });

      if (!res.ok) {
        setVaultFeedback({ tone: 'warning', message: res.message });
        return;
      }

      const merged = importBackupSnapshot(res.snapshot, 'merge');
      setVaultCode(res.recoveryCode);
      setCloudVaultMeta(res.recoveryCode, res.updatedAt);
      audioEngine.playPurchase();
      setVaultFeedback({
        tone: 'success',
        message: `Backup restaurado! ${merged.restoredCosmetics} cosméticos, ${merged.restoredFurniture} móveis e ${merged.restoredProducts} compras protegidos.`,
      });
    } finally {
      setVaultRestoring(false);
    }
  };

  const renderFeedback = (feedback: FeedbackState | null) => {
    if (!feedback) return null;
    const isSuccess = feedback.tone === 'success';
    return (
      <p
        role="status"
        className={`rounded-2xl border px-3 py-2 text-[13px] font-bold leading-snug ${
          isSuccess
            ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200'
            : 'border-amber-500/40 bg-amber-500/10 text-amber-900 dark:text-amber-200'
        }`}
      >
        {feedback.message}
      </p>
    );
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => {
            audioEngine.playTap();
            onClose();
          }}
          className="fixed inset-0 z-[70] flex items-end justify-center bg-black/65 p-0 backdrop-blur-xs sm:items-center sm:p-4"
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="backup-vault-modal-title"
            data-backup-modal="true"
            initial={{ y: 48, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 36, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
            className="milkfed-card arcade-card-shadow pb-safe flex max-h-[90dvh] w-full max-w-md flex-col overflow-x-hidden overflow-y-auto rounded-t-[2rem] border-x border-t px-4 pt-3 sm:rounded-3xl sm:border sm:px-5"
          >
            {/* Alça superior do Bottom Sheet */}
            <div
              className="mx-auto mb-3 h-1.5 w-12 shrink-0 rounded-full bg-[var(--border-subtle)]"
              aria-hidden="true"
            />

            {/* Cabeçalho */}
            <header className="mb-4 flex min-w-0 shrink-0 items-start justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700 dark:bg-emerald-950/80 dark:text-emerald-300">
                  <ShieldCheck className="h-6 w-6" />
                </div>
                <div className="min-w-0">
                  <h2
                    id="backup-vault-modal-title"
                    className="milkfed-text-primary text-lg font-black leading-tight sm:text-xl"
                  >
                    Proteção na Troca de Celular
                  </h2>
                  <p className="milkfed-text-secondary text-[13px] font-semibold">
                    {storeFree
                      ? '3 camadas para proteger seu progresso'
                      : '3 camadas para compras e progresso'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                aria-label="Fechar backup e cofre"
                onClick={() => {
                  audioEngine.playTap();
                  onClose();
                }}
                className="milkfed-elevated milkfed-text-primary flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-2xl border border-b-2 shadow-xs transition-transform active:translate-y-0.5 active:scale-95"
              >
                <X className="h-5 w-5" />
              </button>
            </header>

            <div className="flex min-w-0 flex-col gap-3.5 pb-4">
              {/* Camada 1: Google Play & Auto Backup Android */}
              <section className="milkfed-elevated flex min-w-0 flex-col gap-3 rounded-3xl border p-4 shadow-xs">
                <div className="flex min-w-0 items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-sky-100 text-sky-700 dark:bg-sky-950/80 dark:text-sky-300">
                    <RotateCcw className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <span className="milkfed-text-secondary block text-[13px] font-black uppercase tracking-wide">
                      Camada 1
                    </span>
                    <h3 className="milkfed-text-primary text-[15px] font-black leading-snug sm:text-base">
                      {storeFree
                        ? 'Auto Backup Android'
                        : 'Google Play & Auto Backup Android'}
                    </h3>
                    <p className="milkfed-text-secondary mt-1 text-[13px] font-semibold leading-relaxed">
                      {storeFree
                        ? 'No Android, o Auto Backup nativo da sua conta Google salva automaticamente seu progresso local quando ativado nas configurações do sistema.'
                        : 'Suas compras VIP e pacotes ficam vinculados à sua conta Google. No Android, o Auto Backup nativo também salva seu progresso automaticamente.'}
                    </p>
                  </div>
                </div>

                {!storeFree && (
                  <button
                    type="button"
                    data-backup-restore-purchases-btn="true"
                    disabled={restoringPurchases}
                    onClick={() => void handleRestorePurchases()}
                    className="milkfed-card milkfed-text-primary flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl border border-b-2 px-4 py-2.5 text-sm font-extrabold shadow-xs transition-transform active:scale-95 disabled:opacity-60"
                  >
                    <RotateCcw
                      className={`h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400 ${
                        restoringPurchases ? 'animate-spin' : ''
                      }`}
                    />
                    <span>{restoringPurchases ? 'Restaurando...' : 'Restaurar compras'}</span>
                  </button>
                )}

                {renderFeedback(purchaseFeedback)}
              </section>

              {/* Camada 2: Backup Portátil Offline */}
              <section className="milkfed-elevated flex min-w-0 flex-col gap-3 rounded-3xl border p-4 shadow-xs">
                <div className="flex min-w-0 items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-violet-100 text-violet-700 dark:bg-violet-950/80 dark:text-violet-300">
                    <FileJson className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <span className="milkfed-text-secondary block text-[13px] font-black uppercase tracking-wide">
                      Camada 2
                    </span>
                    <h3 className="milkfed-text-primary text-[15px] font-black leading-snug sm:text-base">
                      Backup Portátil Offline (sem conta)
                    </h3>
                    <p className="milkfed-text-secondary mt-1 text-[13px] font-semibold leading-relaxed">
                      Exporte um arquivo JSON ou um código ARC1 com verificação SHA-256 para guardar onde preferir e restaurar sem internet.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2">
                  <button
                    type="button"
                    data-backup-download-btn="true"
                    disabled={downloading}
                    onClick={() => void handleDownloadBackup()}
                    className="milkfed-card milkfed-text-primary flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl border border-b-2 px-4 py-2.5 text-sm font-extrabold shadow-xs transition-transform active:scale-95 disabled:opacity-60"
                  >
                    <Download className="h-4 w-4 shrink-0 text-violet-600 dark:text-violet-400" />
                    <span>{downloading ? 'Gerando arquivo...' : 'Baixar arquivo de backup'}</span>
                  </button>

                  <button
                    type="button"
                    data-backup-copy-code-btn="true"
                    disabled={copyingCode}
                    onClick={() => void handleCopyBackupCode()}
                    className="milkfed-card milkfed-text-primary flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl border border-b-2 px-4 py-2.5 text-sm font-extrabold shadow-xs transition-transform active:scale-95 disabled:opacity-60"
                  >
                    {copiedRecently ? (
                      <Check className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                    ) : (
                      <Copy className="h-4 w-4 shrink-0 text-violet-600 dark:text-violet-400" />
                    )}
                    <span>
                      {copiedRecently
                        ? 'Código copiado'
                        : copyingCode
                          ? 'Gerando código...'
                          : 'Copiar código de backup'}
                    </span>
                  </button>
                </div>

                {exportedCode && (
                  <div className="flex min-w-0 flex-col gap-1.5">
                    <label
                      htmlFor="backup-exported-code"
                      className="milkfed-text-secondary text-[13px] font-bold"
                    >
                      Código gerado (selecione para copiar manualmente)
                    </label>
                    <textarea
                      id="backup-exported-code"
                      data-backup-exported-code="true"
                      readOnly
                      rows={3}
                      value={exportedCode}
                      onFocus={(e) => e.currentTarget.select()}
                      className="milkfed-muted milkfed-text-primary w-full min-w-0 resize-none break-all rounded-2xl border p-3 font-mono text-[13px] font-semibold focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]"
                    />
                  </div>
                )}

                <div className="h-px w-full bg-[var(--border-subtle)]" aria-hidden="true" />

                <div className="flex min-w-0 flex-col gap-2">
                  <label className="milkfed-muted milkfed-text-primary flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-2xl border border-dashed px-4 py-2.5 text-sm font-extrabold transition-opacity hover:opacity-90">
                    <FileJson className="h-4 w-4 shrink-0 text-[var(--accent-primary)]" />
                    <span className="truncate">
                      {loadedFileName ? `Arquivo: ${loadedFileName}` : 'Carregar arquivo (.json ou .txt)'}
                    </span>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".json,.txt"
                      onChange={(e) => void handleFileChange(e)}
                      className="sr-only"
                    />
                  </label>

                  <label
                    htmlFor="backup-code-input"
                    className="milkfed-text-secondary text-[13px] font-bold"
                  >
                    Ou cole seu código ARC1 ou conteúdo JSON
                  </label>
                  <textarea
                    id="backup-code-input"
                    data-backup-code-input="true"
                    rows={3}
                    value={importInput}
                    onChange={(e) => setImportInput(e.target.value)}
                    placeholder="ARC1...."
                    className="milkfed-card milkfed-text-primary w-full min-w-0 resize-y rounded-2xl border p-3 font-mono text-[13px] font-semibold placeholder:opacity-50 focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]"
                  />

                  <button
                    type="button"
                    data-backup-import-btn="true"
                    disabled={importing}
                    onClick={() => void handleImportBackup()}
                    className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl border border-transparent bg-violet-700 px-4 py-2.5 text-sm font-black text-white shadow-xs transition-transform active:scale-95 disabled:opacity-60"
                  >
                    <Upload className="h-4 w-4 shrink-0" />
                    <span>{importing ? 'Validando...' : 'Restaurar backup'}</span>
                  </button>
                </div>

                {renderFeedback(portableFeedback)}
              </section>

              {/* Camada 3: Cofre na Nuvem Opcional */}
              <section className="milkfed-elevated flex min-w-0 flex-col gap-3 rounded-3xl border p-4 shadow-xs">
                <div className="flex min-w-0 items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700 dark:bg-emerald-950/80 dark:text-emerald-300">
                    <Cloud className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <span className="milkfed-text-secondary block text-[13px] font-black uppercase tracking-wide">
                      Camada 3 (opcional)
                    </span>
                    <h3 className="milkfed-text-primary text-[15px] font-black leading-snug sm:text-base">
                      Cofre na Nuvem (Código + PIN)
                    </h3>
                    <p className="milkfed-text-secondary mt-1 text-[13px] font-semibold leading-relaxed">
                      Sem login obrigatório. Salve seu progresso protegido por código único e PIN numérico para recuperar em outro celular.
                    </p>
                  </div>
                </div>

                {formattedLastBackup && (
                  <p className="milkfed-muted milkfed-text-primary rounded-2xl border px-3 py-2 text-[13px] font-bold">
                    Último envio na nuvem: {formattedLastBackup}
                  </p>
                )}

                {!cloudAvailable && (
                  <div className="flex min-w-0 items-start gap-2.5 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-3 text-amber-900 dark:text-amber-200">
                    <WifiOff className="mt-0.5 h-5 w-5 shrink-0" />
                    <p className="min-w-0 text-[13px] font-bold leading-snug">
                      {!cloudSyncUrl
                        ? 'O cofre na nuvem requer um servidor configurado (VITE_CLOUD_SYNC_URL) e conexão com a internet. Enquanto isso, recomendamos o Backup Portátil Offline acima.'
                        : 'Você está sem conexão com a internet. Conecte-se para usar o cofre na nuvem ou use o Backup Portátil Offline acima.'}
                    </p>
                  </div>
                )}

                <div className="flex min-w-0 flex-col gap-2">
                  <label
                    htmlFor="vault-recovery-code"
                    className="milkfed-text-secondary text-[13px] font-bold"
                  >
                    Código de recuperação
                  </label>
                  <div className="flex min-w-0 flex-col gap-2 sm:flex-row">
                    <input
                      id="vault-recovery-code"
                      type="text"
                      value={vaultCode}
                      onChange={(e) => setVaultCode(e.target.value.toUpperCase())}
                      placeholder="ARC-XXXX-XXXX"
                      autoCapitalize="characters"
                      autoCorrect="off"
                      spellCheck={false}
                      className="milkfed-card milkfed-text-primary min-h-[44px] min-w-0 flex-1 rounded-2xl border px-3 font-mono text-[15px] font-bold tracking-wider uppercase placeholder:opacity-50 focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]"
                    />
                    <button
                      type="button"
                      data-vault-generate-btn="true"
                      onClick={handleGenerateVaultCode}
                      className="milkfed-card milkfed-text-primary flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-2xl border border-b-2 px-3.5 text-sm font-extrabold shadow-xs transition-transform active:scale-95"
                    >
                      <RefreshCw className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                      <span>Gerar código</span>
                    </button>
                  </div>
                </div>

                <div className="flex min-w-0 flex-col gap-1.5">
                  <label
                    htmlFor="vault-pin-input"
                    className="milkfed-text-secondary flex items-center gap-1.5 text-[13px] font-bold"
                  >
                    <KeyRound className="h-4 w-4 shrink-0" />
                    <span>PIN numérico (4 a 8 dígitos)</span>
                  </label>
                  <input
                    id="vault-pin-input"
                    type="password"
                    inputMode="numeric"
                    maxLength={8}
                    autoComplete="off"
                    value={vaultPin}
                    onChange={(e) => setVaultPin(e.target.value.replace(/\D/g, '').slice(0, 8))}
                    placeholder="••••"
                    className="milkfed-card milkfed-text-primary min-h-[44px] w-full min-w-0 rounded-2xl border px-3 font-mono text-base font-bold tracking-[0.25em] placeholder:tracking-normal placeholder:opacity-50 focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]"
                  />
                </div>

                <div className="grid grid-cols-1 gap-2">
                  <button
                    type="button"
                    data-vault-save-btn="true"
                    disabled={vaultSaving || vaultRestoring || !cloudAvailable}
                    onClick={() => void handleSaveToVault()}
                    className="milkfed-card milkfed-text-primary flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl border border-b-2 px-4 py-2.5 text-sm font-extrabold shadow-xs transition-transform active:scale-95 disabled:opacity-55"
                  >
                    <Cloud className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                    <span>{vaultSaving ? 'Salvando na nuvem...' : 'Salvar na nuvem'}</span>
                  </button>

                  <button
                    type="button"
                    data-vault-restore-btn="true"
                    disabled={vaultSaving || vaultRestoring || !cloudAvailable}
                    onClick={() => void handleRestoreFromVault()}
                    className="milkfed-card milkfed-text-primary flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl border border-b-2 px-4 py-2.5 text-sm font-extrabold shadow-xs transition-transform active:scale-95 disabled:opacity-55"
                  >
                    <KeyRound className="h-4 w-4 shrink-0 text-[var(--accent-primary)]" />
                    <span>
                      {vaultRestoring ? 'Restaurando...' : 'Restaurar de outro celular'}
                    </span>
                  </button>
                </div>

                {renderFeedback(vaultFeedback)}
              </section>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
