import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Award,
  CalendarDays,
  Check,
  Flame,
  Gift,
  Lightbulb,
  Play,
  Shield,
  Sparkles,
  Star,
  Trophy,
  Zap,
} from 'lucide-react';
import {
  ACHIEVEMENTS_CATALOG,
  DAILY_CHEST_REWARD,
  MAX_ENERGY,
  buildAchievementContext,
  getDailyChallengeForDate,
  getDailyMissionsForDate,
  getIsoWeekKey,
  getLocalDateKey,
  getPreviousDateKey,
  type AchievementCategory,
} from '../data/retention';
import { useGameStore } from '../store/useGameStore';
import {
  GAMES_CATALOG,
  getDifficultyLabelForGame,
  type Difficulty,
  type GameId,
} from '../types/game';
import { audioEngine } from '../utils/audio';
import { triggerHaptic } from '../utils/haptics';

interface DailyScreenProps {
  onStartDailyChallenge: (gameId: GameId, difficulty: Difficulty) => void;
  onOpenEnergy: () => void;
}

type AchievementFilter = 'all' | 'ready' | 'claimed';

const WEEKDAY_SHORT_PT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'] as const;

const CATEGORY_LABELS: Record<AchievementCategory, string> = {
  wins: 'Vitórias',
  streak: 'Sequência',
  variety: 'Variedade',
  mastery: 'Maestria',
  collection: 'Coleção',
  daily: 'Diário',
};

function parseDateKeyLocal(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map((n) => Number(n));
  return new Date(y, (m || 1) - 1, d || 1);
}

export function DailyScreen({
  onStartDailyChallenge,
  onOpenEnergy,
}: DailyScreenProps) {
  const store = useGameStore();
  const {
    energy,
    entitlements,
    hintTokens,
    dailyStreak,
    bestDailyStreak,
    streakHistoryDates,
    weeklyShieldWeekKey,
    dailyProgress,
    claimedAchievementIds,
    syncEnergy,
    ensureDailyProgressFresh,
    claimDailyMission,
    claimDailyChest,
    claimAchievement,
  } = store;

  const [achievementFilter, setAchievementFilter] = useState<AchievementFilter>('all');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    syncEnergy();
    ensureDailyProgressFresh();
  }, [syncEnergy, ensureDailyProgressFresh]);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 2800);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  const todayKey = getLocalDateKey();
  const currentWeekKey = getIsoWeekKey(todayKey);
  const shieldUsedThisWeek = weeklyShieldWeekKey === currentWeekKey;

  const challenge = useMemo(() => getDailyChallengeForDate(todayKey), [todayKey]);
  const challengeGame = useMemo(
    () => GAMES_CATALOG.find((g) => g.id === challenge.gameId) ?? GAMES_CATALOG[0],
    [challenge.gameId],
  );

  const missions = useMemo(() => getDailyMissionsForDate(todayKey), [todayKey]);

  const streakSet = useMemo(() => new Set(streakHistoryDates), [streakHistoryDates]);

  const last7Days = useMemo(() => {
    return [6, 5, 4, 3, 2, 1, 0].map((daysAgo) => {
      const key = getPreviousDateKey(todayKey, daysAgo);
      const dt = parseDateKeyLocal(key);
      return {
        key,
        weekday: WEEKDAY_SHORT_PT[dt.getDay()] ?? '',
        dayNum: dt.getDate(),
        isToday: daysAgo === 0,
        active: streakSet.has(key),
      };
    });
  }, [todayKey, streakSet]);

  const completedMissionsCount = useMemo(
    () => missions.filter((m) => m.getProgress(dailyProgress) >= m.target).length,
    [missions, dailyProgress],
  );

  const canClaimChest =
    completedMissionsCount >= missions.length && !dailyProgress.chestClaimed;

  const achievementContext = useMemo(() => buildAchievementContext(store), [store]);

  const achievementItems = useMemo(() => {
    const claimedSet = new Set(claimedAchievementIds);
    return ACHIEVEMENTS_CATALOG.map((spec) => {
      const current = Math.max(0, spec.getProgress(achievementContext));
      const clamped = Math.min(spec.target, current);
      const claimed = claimedSet.has(spec.id);
      const ready = current >= spec.target && !claimed;
      return {
        spec,
        current: clamped,
        claimed,
        ready,
      };
    });
  }, [achievementContext, claimedAchievementIds]);

  const readyAchievementsCount = useMemo(
    () => achievementItems.filter((item) => item.ready).length,
    [achievementItems],
  );

  const claimedAchievementsCount = useMemo(
    () => achievementItems.filter((item) => item.claimed).length,
    [achievementItems],
  );

  const filteredAchievements = useMemo(() => {
    const base = achievementItems.filter((item) => {
      if (achievementFilter === 'ready') return item.ready;
      if (achievementFilter === 'claimed') return item.claimed;
      return true;
    });
    // Prontas para resgate sempre aparecem primeiro na aba "Todas"
    if (achievementFilter === 'all') {
      return [...base].sort((a, b) => {
        if (a.ready !== b.ready) return a.ready ? -1 : 1;
        if (a.claimed !== b.claimed) return a.claimed ? 1 : -1;
        return 0;
      });
    }
    return base;
  }, [achievementItems, achievementFilter]);

  const handleClaimMission = (missionId: string) => {
    const res = claimDailyMission(missionId);
    if (res.ok) {
      audioEngine.playPurchase();
      triggerHaptic([12, 30, 14]);
      setToastMessage(`Missão resgatada! +${res.stars} ⭐ +${res.energy} ⚡`);
    } else {
      audioEngine.playTap();
    }
  };

  const handleClaimChest = () => {
    const res = claimDailyChest();
    if (res.ok) {
      audioEngine.playVictory();
      triggerHaptic([16, 40, 20]);
      setToastMessage(
        `Baú Diário aberto! +${res.stars} ⭐ +${res.energy} ⚡ +${res.hints} 💡`,
      );
    } else {
      audioEngine.playTap();
    }
  };

  const handleClaimAchievement = (achievementId: string) => {
    const res = claimAchievement(achievementId);
    if (res.ok) {
      audioEngine.playPurchase();
      triggerHaptic([14, 30, 14]);
      const energyPart = res.energy > 0 ? ` +${res.energy} ⚡` : '';
      setToastMessage(`Conquista resgatada! +${res.stars} ⭐${energyPart}`);
    } else {
      audioEngine.playTap();
    }
  };

  return (
    <div
      data-daily-screen="true"
      className="milkfed-bg flex h-full w-full flex-col overflow-hidden"
    >
      {/* Header compacto com Ofensiva + Escudo Semanal + Energia */}
      <header className="milkfed-card pt-safe z-20 shrink-0 border-b px-3.5 pb-2.5 shadow-2xs">
        <div className="mx-auto flex w-full max-w-md flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h1 className="truncate text-lg leading-tight font-black tracking-tight">
                Diário
              </h1>
              <p className="milkfed-text-secondary truncate text-[13px] font-bold">
                Desafio, missões e medalhas
              </p>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              <span
                data-daily-streak-pill="true"
                className="inline-flex h-9 items-center gap-1 rounded-2xl border border-orange-300/70 bg-orange-500/15 px-2.5 font-mono text-[13px] font-black text-orange-700 dark:border-orange-500/40 dark:text-orange-300"
              >
                <Flame className="h-3.5 w-3.5 fill-orange-500 text-orange-500" />
                {dailyStreak}d
              </span>

              <button
                type="button"
                data-daily-energy-btn="true"
                aria-label="Abrir painel de energia"
                onClick={() => {
                  audioEngine.playTap();
                  triggerHaptic(8);
                  onOpenEnergy();
                }}
                className="milkfed-muted inline-flex h-9 items-center gap-1 rounded-2xl border px-2.5 font-mono text-[13px] font-black shadow-inner transition-transform active:scale-95"
              >
                <Zap className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                <span>{entitlements.unlimitedEnergy ? '∞' : `${energy}/${MAX_ENERGY}`}</span>
              </button>
            </div>
          </div>

          {/* Linha de status: Escudo Semanal + Fichas de Dica */}
          <div className="flex items-center justify-between gap-2">
            <span
              data-weekly-shield-badge="true"
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[13px] font-black ${
                shieldUsedThisWeek
                  ? 'milkfed-muted milkfed-text-secondary'
                  : 'border-emerald-300/80 bg-emerald-500/15 text-emerald-700 dark:border-emerald-500/40 dark:text-emerald-300'
              }`}
            >
              <Shield className="h-3.5 w-3.5 shrink-0" />
              <span>
                {shieldUsedThisWeek
                  ? 'Usado esta semana'
                  : 'Protegido (Escudo Semanal)'}
              </span>
            </span>

            <span className="milkfed-muted inline-flex items-center gap-1 rounded-full border px-2.5 py-1 font-mono text-[13px] font-black">
              <Lightbulb className="h-3.5 w-3.5 text-amber-500" />
              {hintTokens}
            </span>
          </div>
        </div>
      </header>

      {/* Toast flutuante de recompensa */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            data-daily-toast="true"
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            className="pointer-events-none fixed inset-x-0 top-20 z-40 flex justify-center px-4"
          >
            <div className="inline-flex items-center gap-2 rounded-2xl border border-emerald-400/50 bg-emerald-600 px-4 py-2 text-sm font-black text-white shadow-lg">
              <Sparkles className="h-4 w-4 shrink-0" />
              <span>{toastMessage}</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Conteúdo rolável com espaço inferior para BottomNavBar */}
      <div className="min-h-0 flex-1 overflow-y-auto px-3.5 pt-3.5 pb-10">
        <div className="mx-auto flex w-full max-w-md flex-col gap-4">
          {/* 1. Card Destaque — Desafio do Dia */}
          <motion.section
            data-daily-challenge-card="true"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2 }}
            className="arcade-card-shadow relative overflow-hidden rounded-3xl border-2 border-[var(--accent-primary)]/50 bg-slate-900 text-white"
          >
            <img
              src={challengeGame.coverUrl}
              alt={`Capa de ${challengeGame.title}`}
              className="absolute inset-0 h-full w-full object-cover opacity-50"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/75 to-slate-950/40" />

            <div className="relative z-10 flex flex-col gap-3 p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#FF6B00] px-2.5 py-0.5 text-[13px] font-black tracking-wider text-white uppercase shadow-xs">
                    <Sparkles className="h-3 w-3" />
                    Desafio do Dia
                  </span>
                  <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[13px] font-extrabold text-white backdrop-blur-xs">
                    {getDifficultyLabelForGame(challenge.gameId, challenge.difficulty)}
                  </span>
                </div>

                {dailyProgress.dailyChallengeCompleted && (
                  <span
                    data-daily-challenge-done-badge="true"
                    className="inline-flex items-center gap-1 rounded-full bg-emerald-400 px-2.5 py-0.5 text-[13px] font-black text-slate-950 shadow-xs"
                  >
                    <Check className="h-3.5 w-3.5 stroke-[3]" />
                    Concluído ✓
                  </span>
                )}
              </div>

              <div className="flex items-end justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="truncate text-xl leading-tight font-black uppercase drop-shadow-xs">
                    {challengeGame.title}
                  </h2>
                  <p className="mt-0.5 text-[15px] leading-snug font-semibold text-white/90">
                    {challenge.title}
                  </p>
                </div>
              </div>

              {/* Recompensas do Desafio */}
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center gap-1 rounded-xl bg-slate-950/70 px-2.5 py-1 font-mono text-[13px] font-black text-amber-300 backdrop-blur-xs">
                  +{challenge.rewardStars} ⭐
                </span>
                <span className="inline-flex items-center gap-1 rounded-xl bg-slate-950/70 px-2.5 py-1 font-mono text-[13px] font-black text-orange-300 backdrop-blur-xs">
                  +{challenge.rewardEnergy} ⚡
                </span>
                <span className="inline-flex items-center gap-1 rounded-xl bg-slate-950/70 px-2.5 py-1 font-mono text-[13px] font-black text-sky-300 backdrop-blur-xs">
                  +{challenge.rewardHints} 💡
                </span>
              </div>

              {dailyProgress.dailyChallengeCompleted ? (
                <div className="flex items-center justify-between gap-2 rounded-2xl border border-emerald-400/40 bg-emerald-500/20 px-3.5 py-2.5 text-[13px] font-extrabold text-emerald-100 backdrop-blur-xs">
                  <span>Recompensas do desafio de hoje já creditadas!</span>
                  <span className="shrink-0 font-black text-emerald-300">Concluído ✓</span>
                </div>
              ) : (
                <button
                  type="button"
                  data-daily-challenge-play-btn="true"
                  onClick={() => {
                    audioEngine.playTap();
                    triggerHaptic(12);
                    onStartDailyChallenge(challenge.gameId, challenge.difficulty);
                  }}
                  className="arcade-btn-3d flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border-b-[#C2410C] bg-[#FF6B00] px-4 py-2.5 text-sm font-black tracking-wide text-white uppercase shadow-md"
                >
                  <Play className="h-4 w-4 fill-white" />
                  <span>Jogar Desafio</span>
                </button>
              )}
            </div>
          </motion.section>

          {/* 2. Calendário de Ofensiva (últimos 7 dias) */}
          <section
            data-daily-streak-calendar="true"
            className="milkfed-card rounded-3xl border p-3.5 shadow-2xs"
          >
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CalendarDays className="h-4 w-4 text-[var(--accent-strong)]" />
                <h2 className="text-sm font-black tracking-wide uppercase">
                  Ofensiva de 7 Dias
                </h2>
              </div>
              <span className="milkfed-text-secondary font-mono text-[13px] font-extrabold">
                Recorde: {bestDailyStreak}d
              </span>
            </div>

            <div className="grid grid-cols-7 gap-1">
              {last7Days.map((day) => (
                <div
                  key={day.key}
                  data-streak-day={day.key}
                  data-streak-active={day.active ? 'true' : 'false'}
                  className={`flex flex-col items-center justify-center rounded-2xl border px-0.5 py-2 text-center transition-colors ${
                    day.active
                      ? 'border-orange-400/60 bg-orange-500/15 text-orange-700 dark:text-orange-300'
                      : 'milkfed-muted milkfed-text-secondary'
                  } ${day.isToday ? 'ring-2 ring-[var(--accent-primary)] ring-offset-1 ring-offset-[var(--surface-card)]' : ''}`}
                >
                  <span className="text-[13px] font-extrabold uppercase">{day.weekday}</span>
                  <div
                    className={`mt-1 flex h-7 w-7 items-center justify-center rounded-full font-mono text-[13px] font-black ${
                      day.active
                        ? 'bg-[#FF6B00] text-white shadow-xs'
                        : 'bg-[var(--surface-elevated)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {day.active ? <Flame className="h-3.5 w-3.5 fill-white" /> : day.dayNum}
                  </div>
                </div>
              ))}
            </div>

            <p className="milkfed-text-secondary mt-2.5 text-[13px] leading-snug font-semibold">
              Vença 1 partida por dia para manter a chama acesa. Seu Escudo Semanal salva 1 falta
              por semana automaticamente.
            </p>
          </section>

          {/* 3. Missões Diárias + Baú Diário */}
          <section
            data-daily-missions-section="true"
            className="milkfed-card flex flex-col gap-3 rounded-3xl border p-3.5 shadow-2xs"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Trophy className="h-4 w-4 text-[var(--accent-strong)]" />
                <h2 className="text-sm font-black tracking-wide uppercase">
                  Missões Diárias
                </h2>
              </div>
              <span className="milkfed-muted rounded-full border px-2.5 py-0.5 font-mono text-[13px] font-black">
                {completedMissionsCount}/{missions.length}
              </span>
            </div>

            <div className="flex flex-col gap-2.5">
              {missions.map((mission) => {
                const rawProg = mission.getProgress(dailyProgress);
                const clampedProg = Math.min(mission.target, Math.max(0, rawProg));
                const percent = Math.round((clampedProg / Math.max(1, mission.target)) * 100);
                const isClaimed = dailyProgress.claimedMissionIds.includes(mission.id);
                const isReady = rawProg >= mission.target && !isClaimed;

                return (
                  <div
                    key={mission.id}
                    data-mission-card={mission.id}
                    className="milkfed-elevated flex flex-col gap-2 rounded-2xl border p-3"
                  >
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="min-w-0 flex-1">
                        <p className="text-[15px] leading-tight font-black">{mission.title}</p>
                        <p className="milkfed-text-secondary mt-0.5 text-[13px] leading-snug font-semibold">
                          {mission.description}
                        </p>
                        <div className="mt-1.5 flex items-center gap-2 font-mono text-[13px] font-black">
                          <span className="text-amber-600 dark:text-amber-400">
                            +{mission.rewardStars} ⭐
                          </span>
                          <span className="text-orange-600 dark:text-orange-400">
                            +{mission.rewardEnergy} ⚡
                          </span>
                        </div>
                      </div>

                      {isClaimed ? (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-emerald-500/15 px-2.5 py-1.5 text-[13px] font-black text-emerald-700 dark:text-emerald-300">
                          <Check className="h-3.5 w-3.5 stroke-[3]" />
                          Resgatada
                        </span>
                      ) : isReady ? (
                        <button
                          type="button"
                          data-claim-mission-btn={mission.id}
                          onClick={() => handleClaimMission(mission.id)}
                          className="arcade-btn-3d min-h-[40px] shrink-0 rounded-xl border-b-emerald-700 bg-emerald-500 px-3.5 py-1.5 text-[13px] font-black text-white shadow-sm"
                        >
                          Resgatar
                        </button>
                      ) : (
                        <span className="milkfed-muted shrink-0 rounded-xl border px-2.5 py-1 font-mono text-[13px] font-black">
                          {clampedProg}/{mission.target}
                        </span>
                      )}
                    </div>

                    <div className="milkfed-muted h-2 w-full overflow-hidden rounded-full">
                      <div
                        style={{ width: `${percent}%` }}
                        className={`h-full rounded-full transition-all duration-300 ${
                          isClaimed || isReady
                            ? 'bg-emerald-500'
                            : 'bg-[var(--accent-primary)]'
                        }`}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Baú Diário */}
            <div
              data-daily-chest-card="true"
              className={`flex items-center justify-between gap-3 rounded-2xl border-2 p-3.5 transition-colors ${
                canClaimChest
                  ? 'border-amber-400 bg-amber-500/15'
                  : dailyProgress.chestClaimed
                    ? 'border-emerald-400/50 bg-emerald-500/10'
                    : 'milkfed-muted'
              }`}
            >
              <div className="flex min-w-0 items-center gap-3">
                <span
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${
                    canClaimChest
                      ? 'bg-amber-400 text-slate-950 shadow-sm'
                      : dailyProgress.chestClaimed
                        ? 'bg-emerald-500 text-white'
                        : 'milkfed-elevated text-[var(--accent-strong)]'
                  }`}
                >
                  <Gift className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <p className="text-[15px] leading-tight font-black">
                    Baú Diário ({completedMissionsCount}/3 missões)
                  </p>
                  <p className="milkfed-text-secondary mt-0.5 font-mono text-[13px] font-bold">
                    +{DAILY_CHEST_REWARD.stars} ⭐ • +{DAILY_CHEST_REWARD.energy} ⚡ • +
                    {DAILY_CHEST_REWARD.hints} 💡
                  </p>
                </div>
              </div>

              <button
                type="button"
                data-claim-chest-btn="true"
                disabled={!canClaimChest}
                onClick={handleClaimChest}
                className={`min-h-[44px] shrink-0 rounded-2xl px-3.5 py-2 text-[13px] font-black transition-transform active:scale-95 ${
                  canClaimChest
                    ? 'arcade-btn-3d border-b-amber-700 bg-amber-400 text-slate-950 shadow-sm'
                    : dailyProgress.chestClaimed
                      ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                      : 'milkfed-elevated milkfed-text-secondary cursor-not-allowed border opacity-75'
                }`}
              >
                {dailyProgress.chestClaimed
                  ? 'Aberto ✓'
                  : canClaimChest
                    ? 'Abrir Baú'
                    : `${completedMissionsCount}/3`}
              </button>
            </div>
          </section>

          {/* 4. Conquistas & Medalhas (30 conquistas) */}
          <section
            data-daily-achievements-section="true"
            className="milkfed-card flex flex-col gap-3 rounded-3xl border p-3.5 shadow-2xs"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Award className="h-4 w-4 text-[var(--accent-violet)]" />
                <h2 className="text-sm font-black tracking-wide uppercase">
                  Conquistas &amp; Medalhas
                </h2>
              </div>
              <span
                data-achievements-counter="true"
                className="milkfed-muted rounded-full border px-2.5 py-0.5 font-mono text-[13px] font-black"
              >
                {claimedAchievementsCount} / {ACHIEVEMENTS_CATALOG.length}
              </span>
            </div>

            {/* Barra geral das 30 conquistas */}
            <div className="milkfed-muted h-2.5 w-full overflow-hidden rounded-full">
              <div
                style={{
                  width: `${Math.round(
                    (claimedAchievementsCount / Math.max(1, ACHIEVEMENTS_CATALOG.length)) * 100,
                  )}%`,
                }}
                className="h-full rounded-full bg-gradient-to-r from-[var(--accent-violet)] to-[var(--accent-primary)] transition-all duration-300"
              />
            </div>

            {/* Filtros rápidos: Todas, Prontas, Desbloqueadas */}
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'all', label: `Todas (${ACHIEVEMENTS_CATALOG.length})` },
                  {
                    id: 'ready',
                    label:
                      readyAchievementsCount > 0
                        ? `Prontas (${readyAchievementsCount})`
                        : 'Prontas',
                  },
                  {
                    id: 'claimed',
                    label: `Desbloqueadas (${claimedAchievementsCount})`,
                  },
                ] as const
              ).map((tab) => {
                const active = achievementFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    data-achievement-filter={tab.id}
                    aria-pressed={active}
                    onClick={() => {
                      audioEngine.playTap();
                      triggerHaptic(6);
                      setAchievementFilter(tab.id);
                    }}
                    className={`min-h-[40px] flex-1 rounded-xl border px-2.5 py-1.5 text-[13px] font-black whitespace-nowrap transition-all active:scale-95 ${
                      active
                        ? 'border-transparent bg-[var(--text-primary)] text-[var(--surface-bg)] shadow-xs'
                        : 'milkfed-elevated milkfed-text-secondary'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {/* Lista de conquistas */}
            {filteredAchievements.length === 0 ? (
              <div className="milkfed-muted rounded-2xl border px-4 py-6 text-center">
                <p className="text-[15px] font-black">
                  {achievementFilter === 'ready'
                    ? 'Nenhuma conquista pronta para resgatar agora'
                    : 'Nenhuma conquista desbloqueada ainda'}
                </p>
                <p className="milkfed-text-secondary mt-1 text-[13px] font-semibold">
                  Jogue partidas offline para progredir e coletar estrelas extras!
                </p>
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                {filteredAchievements.map(({ spec, current, claimed, ready }) => {
                  const pct = Math.round((current / Math.max(1, spec.target)) * 100);
                  return (
                    <div
                      key={spec.id}
                      data-achievement-card={spec.id}
                      className={`milkfed-elevated flex flex-col gap-2 rounded-2xl border p-3 ${
                        ready ? 'border-emerald-400/70 ring-1 ring-emerald-400/40' : ''
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2.5">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="milkfed-muted rounded-md px-2 py-0.5 text-[13px] font-black tracking-wide uppercase">
                              {CATEGORY_LABELS[spec.category]}
                            </span>
                            <h3 className="text-[15px] leading-tight font-black">
                              {spec.title}
                            </h3>
                          </div>
                          <p className="milkfed-text-secondary mt-1 text-[13px] leading-snug font-semibold">
                            {spec.description}
                          </p>
                        </div>

                        {claimed ? (
                          <span className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-emerald-500/15 px-2.5 py-1.5 text-[13px] font-black text-emerald-700 dark:text-emerald-300">
                            <Check className="h-3.5 w-3.5 stroke-[3]" />
                            Feita
                          </span>
                        ) : ready ? (
                          <button
                            type="button"
                            data-claim-achievement-btn={spec.id}
                            onClick={() => handleClaimAchievement(spec.id)}
                            className="arcade-btn-3d min-h-[40px] shrink-0 rounded-xl border-b-[#C2410C] bg-[#FF6B00] px-3 py-1.5 text-[13px] font-black whitespace-nowrap text-white shadow-sm"
                          >
                            Resgatar +{spec.rewardStars} ⭐
                          </button>
                        ) : (
                          <div className="flex shrink-0 flex-col items-end">
                            <span className="inline-flex items-center gap-0.5 font-mono text-[13px] font-black text-amber-600 dark:text-amber-400">
                              <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />+
                              {spec.rewardStars}
                            </span>
                            <span className="milkfed-text-secondary font-mono text-[13px] font-bold">
                              {current}/{spec.target}
                            </span>
                          </div>
                        )}
                      </div>

                      <div className="milkfed-muted h-1.5 w-full overflow-hidden rounded-full">
                        <div
                          style={{ width: `${pct}%` }}
                          className={`h-full rounded-full transition-all duration-300 ${
                            claimed || ready
                              ? 'bg-emerald-500'
                              : 'bg-[var(--accent-violet)]'
                          }`}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
