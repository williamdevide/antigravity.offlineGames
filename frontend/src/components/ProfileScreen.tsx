import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Award,
  CalendarCheck,
  Check,
  ChevronRight,
  Cloud,
  Code2,
  Crown,
  FileText,
  Flame,
  Gamepad2,
  Home,
  Lightbulb,
  Palette,
  RotateCcw,
  Settings,
  Star,
  Trophy,
  Volume2,
  Zap,
} from 'lucide-react';
import { ALL_GAME_IDS, GAMES_CATALOG, THEME_OPTIONS } from '../types/game';
import { ACHIEVEMENTS_CATALOG, MAX_ENERGY, getLocalDateKey } from '../data/retention';
import {
  getVipDailyHintsBonus,
  getWeeklyShieldAllowance,
  isStoreFreeMode,
  rewardProvider,
} from '../services/rewardProvider';
import { getAvailableStars, useGameStore } from '../store/useGameStore';
import { getCosmeticById } from '../data/cosmetics';
import { audioEngine } from '../utils/audio';
import { triggerHaptic } from '../utils/haptics';
import { hasAnySessionForGame, subscribeSessionsChange } from '../utils/sessionStorage';
import { AvatarCharacter, HomeSceneBackdrop, PetCompanion } from './AvatarCanvas';
import { APP_VERSION } from '../version';

interface ProfileScreenProps {
  onOpenHouse: () => void;
  onOpenDaily: () => void;
  onOpenEnergy: () => void;
  onOpenSettings: () => void;
  onOpenDeveloper: () => void;
  onOpenTerms: () => void;
  onOpenBackup?: () => void;
  dailyBadgeCount?: number;
}

export function ProfileScreen({
  onOpenHouse,
  onOpenDaily,
  onOpenEnergy,
  onOpenSettings,
  onOpenDeveloper,
  onOpenTerms,
  onOpenBackup,
  dailyBadgeCount = 0,
}: ProfileScreenProps) {
  const {
    theme,
    setTheme,
    progress,
    bonusStars,
    spentStars,
    lostStars,
    energy,
    entitlements,
    vipPlanId,
    ownedProductIds,
    cloudVaultCode,
    lastVipDailyHintsDate,
    dailyStreak,
    claimedAchievementIds,
    equippedAvatarId,
    equippedOutfitId,
    equippedPetId,
    houseRoomTheme,
    applyRestoredPurchases,
    claimVipDailyHints,
  } = useGameStore();

  const [, setSessionsVersion] = useState(0);
  const [restoring, setRestoring] = useState(false);
  const [restoreFeedback, setRestoreFeedback] = useState<string | null>(null);

  const storeFree = isStoreFreeMode();
  const isVip = entitlements.tier === 'vip';
  const todayKey = getLocalDateKey();
  const vipHintsClaimedToday = isVip && lastVipDailyHintsDate === todayKey;
  const hasAnnualVip =
    vipPlanId === 'vip_annual' || ownedProductIds.includes('vip_annual');
  const hasLifetimeVip =
    vipPlanId === 'vip_lifetime' || ownedProductIds.includes('vip_lifetime');
  const effectiveHintsPlanId = hasAnnualVip
    ? 'vip_annual'
    : hasLifetimeVip
      ? 'vip_lifetime'
      : (vipPlanId ?? entitlements.activePlanId ?? 'vip_monthly');
  const vipDailyHintsCount = getVipDailyHintsBonus(effectiveHintsPlanId) || 3;
  const vipWeeklyShields = getWeeklyShieldAllowance(effectiveHintsPlanId);

  const vipBadgeMeta =
    ownedProductIds.includes('vip_annual') && ownedProductIds.includes('vip_lifetime')
      ? {
          label: 'VIP Vitalício + Clube',
          detail: `+${vipDailyHintsCount} dicas diárias • ${vipWeeklyShields} Escudos/sem`,
          badgeCls: 'bg-gradient-to-r from-amber-400 to-emerald-400 text-slate-950',
        }
      : vipPlanId === 'vip_lifetime'
        ? {
            label: 'VIP Vitalício',
            detail: `Coroa Dourada • +${vipDailyHintsCount} dicas diárias`,
            badgeCls: 'bg-amber-400 text-slate-950',
          }
        : hasAnnualVip
          ? {
              label: 'Clube VIP Anual',
              detail: `+${vipDailyHintsCount} dicas diárias • ${vipWeeklyShields} Escudos/sem`,
              badgeCls: 'bg-emerald-400 text-slate-950',
            }
          : {
              label: 'VIP Mensal',
              detail: `+${vipDailyHintsCount} dicas diárias VIP`,
              badgeCls: 'bg-sky-400 text-slate-950',
            };

  const handleRestorePurchases = async () => {
    if (restoring) return;
    audioEngine.playTap();
    triggerHaptic(8);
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

  useEffect(() => {
    return subscribeSessionsChange(() => {
      setSessionsVersion((v) => v + 1);
    });
  }, []);

  const availableStars = getAvailableStars(progress, spentStars, lostStars, bonusStars);
  const avatarItem = getCosmeticById(equippedAvatarId);
  const outfitItem = getCosmeticById(equippedOutfitId);
  const petItem = getCosmeticById(equippedPetId);

  const totalWins = Object.values(progress).reduce(
    (sum, gameDiffs) =>
      sum +
      gameDiffs.easy.wins +
      gameDiffs.normal.wins +
      gameDiffs.hard.wins +
      (gameDiffs.extraHard?.wins ?? 0),
    0,
  );

  const playedGamesCount = GAMES_CATALOG.filter((game) => {
    const p = progress[game.id];
    const hasProgress = Boolean(
      p &&
        (p.easy.wins > 0 ||
          p.normal.wins > 0 ||
          p.hard.wins > 0 ||
          (p.extraHard?.wins ?? 0) > 0 ||
          p.easy.level > 1 ||
          p.normal.level > 1 ||
          p.hard.level > 1 ||
          (p.extraHard?.level ?? 1) > 1 ||
          p.easy.stars > 0 ||
          p.normal.stars > 0 ||
          p.hard.stars > 0 ||
          (p.extraHard?.stars ?? 0) > 0),
    );
    return hasProgress || hasAnySessionForGame(game.id);
  }).length;

  return (
    <div
      data-profile-screen="true"
      className="milkfed-bg flex h-full w-full flex-col overflow-hidden"
    >
      {/* Top Bar compacta estilo App Nativo */}
      <header className="milkfed-card pt-safe z-20 shrink-0 border-b px-3.5 pb-2.5 shadow-2xs">
        <div className="mx-auto flex w-full max-w-md items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <img
              src="/brand/logo.webp"
              alt="Milkfed"
              className="h-9 w-9 shrink-0 rounded-2xl object-cover shadow-xs"
            />
            <div className="min-w-0">
              <h1 className="truncate text-base leading-tight font-black tracking-tight">
                Meu Perfil
              </h1>
              <p className="milkfed-text-secondary font-mono text-[13px] font-bold">
                v{APP_VERSION} • 100% Offline
              </p>
            </div>
          </div>

          <button
            type="button"
            data-profile-top-settings-btn="true"
            aria-label="Configurações"
            onClick={() => {
              audioEngine.playTap();
              triggerHaptic(8);
              onOpenSettings();
            }}
            className="milkfed-elevated flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border shadow-xs transition-transform active:scale-95"
          >
            <Settings className="milkfed-text-primary h-5 w-5" />
          </button>
        </div>
      </header>

      {/* Conteúdo rolável com folga inferior para a BottomNavBar */}
      <div className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto px-3.5 pt-3.5 pb-8">
        <div className="mx-auto flex w-full max-w-md flex-col gap-4">
          {/* Card Hero do Jogador */}
          <motion.section
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2 }}
            className="milkfed-card arcade-card-shadow overflow-hidden rounded-3xl border"
          >
            {/* Palco compacto com Avatar + Pet */}
            <div className="relative flex items-center gap-3.5 overflow-hidden px-4 py-4">
              <HomeSceneBackdrop
                compact
                roomTheme={houseRoomTheme}
                className="pointer-events-none absolute inset-0"
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-slate-950/35 via-slate-950/65 to-slate-950/90" />

              <div className="relative z-10 flex h-24 w-28 shrink-0 items-end justify-center">
                <AvatarCharacter
                  avatarId={equippedAvatarId}
                  outfitId={equippedOutfitId}
                  mood="happy"
                  size={68}
                />
                {equippedPetId && (
                  <div className="-ml-3 mb-0.5">
                    <PetCompanion petId={equippedPetId} mood="happy" size={44} />
                  </div>
                )}
              </div>

              <div className="relative z-10 min-w-0 flex-1 text-white">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 text-[13px] font-black tracking-wider text-amber-200 uppercase backdrop-blur-xs">
                    Jogador Arcade
                  </span>
                  {isVip && (
                    <span
                      data-profile-vip-badge="true"
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[13px] font-black shadow-xs ${vipBadgeMeta.badgeCls}`}
                    >
                      <Crown className="h-3.5 w-3.5 shrink-0" />
                      <span>{vipBadgeMeta.label}</span>
                    </span>
                  )}
                </div>
                <h2 className="mt-1 truncate text-lg leading-tight font-black drop-shadow-xs">
                  {avatarItem?.name ?? 'Haruto Shonen'}
                </h2>
                <p className="truncate text-[13px] font-semibold text-white/90">
                  {petItem
                    ? `Pet: ${petItem.name}`
                    : outfitItem
                      ? `Equipado: ${outfitItem.name}`
                      : 'Sem pet equipado'}
                </p>

                {isVip && (
                  <button
                    type="button"
                    disabled={vipHintsClaimedToday}
                    onClick={() => {
                      const added = claimVipDailyHints();
                      if (added > 0) {
                        audioEngine.playPurchase();
                        triggerHaptic(12);
                      }
                    }}
                    className="mt-2 inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-emerald-500/25 px-3 py-1.5 text-[13px] font-extrabold text-emerald-100 backdrop-blur-xs"
                  >
                    <Lightbulb className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                    <span>
                      {vipHintsClaimedToday
                        ? `+${vipDailyHintsCount} dicas VIP resgatadas hoje`
                        : `Resgatar +${vipDailyHintsCount} dicas diárias VIP`}
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  data-profile-customize-house-btn="true"
                  onClick={() => {
                    audioEngine.playTap();
                    triggerHaptic(10);
                    onOpenHouse();
                  }}
                  className="arcade-btn-3d mt-2.5 inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border-b-[#C2410C] bg-[#FF6B00] px-3 py-1.5 text-[13px] font-black text-white shadow-sm"
                >
                  <Home className="h-3.5 w-3.5" />
                  <span>Personalizar Casa</span>
                </button>
              </div>
            </div>

            {/* Grade de 6 Estatísticas do Jogador */}
            <div className="grid grid-cols-3 gap-2 p-3">
              <div className="milkfed-muted flex flex-col items-center justify-center rounded-2xl border px-1.5 py-2.5 text-center">
                <Star className="h-4 w-4 fill-amber-400 text-amber-500" />
                <span className="mt-1 font-mono text-sm leading-none font-black">
                  {availableStars}
                </span>
                <span className="milkfed-text-secondary mt-1 text-[13px] font-bold">
                  Estrelas
                </span>
              </div>

              <div className="milkfed-muted flex flex-col items-center justify-center rounded-2xl border px-1.5 py-2.5 text-center">
                <Trophy className="h-4 w-4 text-[var(--accent-strong)]" />
                <span className="mt-1 font-mono text-sm leading-none font-black">
                  {totalWins}
                </span>
                <span className="milkfed-text-secondary mt-1 text-[13px] font-bold">
                  Vitórias
                </span>
              </div>

              <div className="milkfed-muted flex flex-col items-center justify-center rounded-2xl border px-1.5 py-2.5 text-center">
                <Flame className="h-4 w-4 fill-orange-500 text-orange-500" />
                <span className="mt-1 font-mono text-sm leading-none font-black">
                  {dailyStreak}d
                </span>
                <span className="milkfed-text-secondary mt-1 text-[13px] font-bold">
                  Ofensiva
                </span>
              </div>

              <button
                type="button"
                data-profile-energy-btn="true"
                onClick={() => {
                  audioEngine.playTap();
                  triggerHaptic(8);
                  onOpenEnergy();
                }}
                className="milkfed-muted flex flex-col items-center justify-center rounded-2xl border px-1.5 py-2.5 text-center transition-transform active:scale-95"
              >
                <Zap className="h-4 w-4 fill-amber-400 text-amber-500" />
                <span className="mt-1 font-mono text-sm leading-none font-black">
                  {entitlements.unlimitedEnergy ? '∞' : `${energy}/${MAX_ENERGY}`}
                </span>
                <span className="milkfed-text-secondary mt-1 text-[13px] font-bold">
                  Energia
                </span>
              </button>

              <button
                type="button"
                data-profile-achievements-stat-btn="true"
                onClick={() => {
                  audioEngine.playTap();
                  triggerHaptic(8);
                  onOpenDaily();
                }}
                className="milkfed-muted flex flex-col items-center justify-center rounded-2xl border px-1.5 py-2.5 text-center transition-transform active:scale-95"
              >
                <Award className="h-4 w-4 text-[var(--accent-violet)]" />
                <span className="mt-1 font-mono text-sm leading-none font-black">
                  {claimedAchievementIds.length}/{ACHIEVEMENTS_CATALOG.length}
                </span>
                <span className="milkfed-text-secondary mt-1 text-[13px] font-bold">
                  Conquistas
                </span>
              </button>

              <div className="milkfed-muted flex flex-col items-center justify-center rounded-2xl border px-1.5 py-2.5 text-center">
                <Gamepad2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                <span className="mt-1 font-mono text-sm leading-none font-black">
                  {playedGamesCount}/{ALL_GAME_IDS.length}
                </span>
                <span className="milkfed-text-secondary mt-1 text-[13px] font-bold">
                  Jogados
                </span>
              </div>
            </div>
          </motion.section>

          {/* Seletor Visual dos 4 Temas Milkfed */}
          <section className="milkfed-card rounded-3xl border p-3.5">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Palette className="h-4 w-4 text-[var(--accent-strong)]" />
                <h2 className="text-sm font-black tracking-wide uppercase">
                  Tema Visual
                </h2>
              </div>
              <span className="milkfed-text-secondary text-[13px] font-bold">
                4 estilos Milkfed
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {THEME_OPTIONS.map((opt) => {
                const active = theme === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    data-theme-option={opt.id}
                    aria-pressed={active}
                    onClick={() => {
                      audioEngine.playTap();
                      triggerHaptic(10);
                      setTheme(opt.id);
                    }}
                    className={`group relative flex flex-col rounded-2xl border-2 p-2.5 text-left transition-all active:scale-[0.98] ${
                      active
                        ? 'border-[var(--accent-primary)] bg-[var(--surface-elevated)] shadow-md ring-2 ring-[var(--accent-primary)]/25'
                        : 'milkfed-elevated hover:border-[var(--accent-primary)]/50'
                    }`}
                  >
                    {/* Mini-preview real das cores do tema */}
                    <div
                      style={{ backgroundColor: opt.preview.bg }}
                      className="relative flex h-14 w-full flex-col justify-between overflow-hidden rounded-xl border border-black/10 p-2"
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <span
                          style={{ backgroundColor: opt.preview.text }}
                          className="h-1.5 w-10 rounded-full opacity-80"
                        />
                        <span
                          style={{ backgroundColor: opt.preview.accent }}
                          className="h-2.5 w-5 rounded-full"
                        />
                      </div>

                      <div
                        style={{ backgroundColor: opt.preview.card }}
                        className="flex items-center justify-between rounded-lg border border-black/8 px-2 py-1.5 shadow-2xs"
                      >
                        <div className="flex flex-col gap-1">
                          <span
                            style={{ backgroundColor: opt.preview.text }}
                            className="h-1.5 w-12 rounded-full opacity-85"
                          />
                          <span
                            style={{ backgroundColor: opt.preview.text }}
                            className="h-1 w-8 rounded-full opacity-45"
                          />
                        </div>
                        <span
                          style={{ backgroundColor: opt.preview.accent }}
                          className="h-3.5 w-3.5 rounded-full"
                        />
                      </div>
                    </div>

                    <div className="mt-2 flex items-start justify-between gap-1.5">
                      <div className="min-w-0">
                        <p className="truncate text-[13px] font-black">{opt.label}</p>
                        <p className="milkfed-text-secondary truncate text-[13px] font-semibold">
                          {opt.description}
                        </p>
                      </div>

                      {active && (
                        <span
                          style={{
                            backgroundColor: opt.preview.accent,
                            color: opt.id === 'graphite' ? '#0F172A' : '#FFFFFF',
                          }}
                          className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full shadow-xs"
                        >
                          <Check className="h-3.5 w-3.5 stroke-[3]" />
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Lista de Atalhos estilo App Settings */}
          <section className="milkfed-card overflow-hidden rounded-3xl border">
            <button
              type="button"
              data-profile-daily-btn="true"
              onClick={() => {
                audioEngine.playTap();
                triggerHaptic(8);
                onOpenDaily();
              }}
              className="flex min-h-[56px] w-full items-center justify-between gap-3 border-b border-[var(--border-subtle)] px-4 py-3 text-left transition-colors active:bg-[var(--surface-muted)]"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span className="milkfed-muted flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border text-[var(--accent-primary)]">
                  <CalendarCheck className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-[15px] font-black">Diário &amp; Conquistas</p>
                  <p className="milkfed-text-secondary truncate text-[13px] font-semibold">
                    Desafio do Dia, 3 missões, baú e 30 medalhas
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                {dailyBadgeCount > 0 && (
                  <span className="inline-flex min-w-[22px] items-center justify-center rounded-full bg-rose-500 px-1.5 py-0.5 font-mono text-[13px] font-black text-white">
                    {dailyBadgeCount}
                  </span>
                )}
                <ChevronRight className="milkfed-text-secondary h-5 w-5 shrink-0" />
              </div>
            </button>

            <button
              type="button"
              data-profile-settings-btn="true"
              onClick={() => {
                audioEngine.playTap();
                triggerHaptic(8);
                onOpenSettings();
              }}
              className="flex min-h-[56px] w-full items-center justify-between gap-3 border-b border-[var(--border-subtle)] px-4 py-3 text-left transition-colors active:bg-[var(--surface-muted)]"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span className="milkfed-muted flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border text-[var(--accent-strong)]">
                  <Volume2 className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-[15px] font-black">
                    Configurações de Áudio &amp; Vibração
                  </p>
                  <p className="milkfed-text-secondary truncate text-[13px] font-semibold">
                    SFX, música chiptune, hápticos e temas
                  </p>
                </div>
              </div>
              <ChevronRight className="milkfed-text-secondary h-5 w-5 shrink-0" />
            </button>

            <button
              type="button"
              data-profile-dev-btn="true"
              onClick={() => {
                audioEngine.playTap();
                triggerHaptic(8);
                onOpenDeveloper();
              }}
              className="flex min-h-[56px] w-full items-center justify-between gap-3 border-b border-[var(--border-subtle)] px-4 py-3 text-left transition-colors active:bg-[var(--surface-muted)]"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span className="milkfed-muted flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border text-[var(--accent-violet)]">
                  <Code2 className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-[15px] font-black">
                    Sobre Milkfed Devs &amp;&amp; Reqs Lords
                  </p>
                  <p className="milkfed-text-secondary truncate text-[13px] font-semibold">
                    Créditos, arquitetura offline e versão
                  </p>
                </div>
              </div>
              <ChevronRight className="milkfed-text-secondary h-5 w-5 shrink-0" />
            </button>

            <button
              type="button"
              data-profile-energy-vip-btn="true"
              onClick={() => {
                audioEngine.playTap();
                triggerHaptic(8);
                onOpenEnergy();
              }}
              className="flex min-h-[56px] w-full items-center justify-between gap-3 border-b border-[var(--border-subtle)] px-4 py-3 text-left transition-colors active:bg-[var(--surface-muted)]"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span className="milkfed-muted flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border text-amber-500">
                  <Crown className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-[15px] font-black">
                    {storeFree
                      ? 'Energia Arcade'
                      : isVip
                        ? 'Gerenciar VIP & Energia'
                        : 'Energia & Planos VIP'}
                  </p>
                  <p className="milkfed-text-secondary truncate text-[13px] font-semibold">
                    {storeFree
                      ? 'Recarga automática, bônus diário e troca por estrelas'
                      : isVip
                        ? `${vipBadgeMeta.label} • ${vipBadgeMeta.detail}`
                        : 'Recarga grátis, anúncio opcional e planos VIP'}
                  </p>
                </div>
              </div>
              <ChevronRight className="milkfed-text-secondary h-5 w-5 shrink-0" />
            </button>

            <button
              type="button"
              data-profile-backup-btn="true"
              onClick={() => {
                audioEngine.playTap();
                triggerHaptic(8);
                onOpenBackup?.();
              }}
              className="flex min-h-[56px] w-full items-center justify-between gap-3 border-b border-[var(--border-subtle)] px-4 py-3 text-left transition-colors active:bg-[var(--surface-muted)]"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span className="milkfed-muted flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border text-sky-600 dark:text-sky-400">
                  <Cloud className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-[15px] font-black">
                    Backup &amp; Troca de Celular
                  </p>
                  <p className="milkfed-text-secondary truncate text-[13px] font-semibold">
                    {cloudVaultCode ? (
                      <span className="font-mono font-bold text-[var(--text-primary)]">
                        {cloudVaultCode}
                      </span>
                    ) : (
                      'Proteja seu progresso e conquistas'
                    )}
                  </p>
                </div>
              </div>
              <ChevronRight className="milkfed-text-secondary h-5 w-5 shrink-0" />
            </button>

            {!storeFree && (
              <button
                type="button"
                data-profile-restore-btn="true"
                disabled={restoring}
                onClick={() => void handleRestorePurchases()}
                className="flex min-h-[56px] w-full items-center justify-between gap-3 border-b border-[var(--border-subtle)] px-4 py-3 text-left transition-colors active:bg-[var(--surface-muted)] disabled:opacity-60"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="milkfed-muted flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border text-emerald-600 dark:text-emerald-400">
                    <RotateCcw className={`h-5 w-5 ${restoring ? 'animate-spin' : ''}`} />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-[15px] font-black">
                      {restoring ? 'Restaurando compras...' : 'Restaurar compras'}
                    </p>
                    <p className="milkfed-text-secondary truncate text-[13px] font-semibold">
                      {restoreFeedback ?? 'Recupera VIP e Kit Fundador vinculados'}
                    </p>
                  </div>
                </div>
                <ChevronRight className="milkfed-text-secondary h-5 w-5 shrink-0" />
              </button>
            )}

            <button
              type="button"
              data-profile-terms-btn="true"
              onClick={() => {
                audioEngine.playTap();
                triggerHaptic(8);
                onOpenTerms();
              }}
              className="flex min-h-[56px] w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors active:bg-[var(--surface-muted)]"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span className="milkfed-muted flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border text-[var(--accent-strong)]">
                  <FileText className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-[15px] font-black">
                    Termos de Uso &amp; Privacidade
                  </p>
                  <p className="milkfed-text-secondary truncate text-[13px] font-semibold">
                    Zero rastreamento, 100% no seu dispositivo
                  </p>
                </div>
              </div>
              <ChevronRight className="milkfed-text-secondary h-5 w-5 shrink-0" />
            </button>
          </section>
        </div>
      </div>
    </div>
  );
}
