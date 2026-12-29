import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  CalendarCheck,
  ChevronRight,
  Dices,
  Heart,
  Play,
  Search,
  Settings,
  Sparkles,
  Star,
  Trophy,
  X,
  Zap,
} from 'lucide-react';
import {
  GAMES_CATALOG,
  getDifficultyLabelForGame,
  sortGamesWithFavorites,
  type GameCategoryFilter,
  type GameId,
} from '../types/game';
import {
  MAX_ENERGY,
  getDailyChallengeForDate,
  getLocalDateKey,
} from '../data/retention';
import { getAvailableStars, useGameStore } from '../store/useGameStore';
import { audioEngine } from '../utils/audio';
import { triggerHaptic } from '../utils/haptics';
import { hasAnySessionForGame, subscribeSessionsChange } from '../utils/sessionStorage';

interface HubScreenProps {
  onSelectGame: (gameId: GameId) => void;
  onOpenShop: () => void;
  onOpenSettings: () => void;
  onOpenEnergy: () => void;
  onOpenDaily: () => void;
  dailyBadgeCount?: number;
}

const FILTER_TABS: readonly { id: GameCategoryFilter; label: string }[] = [
  { id: 'all', label: 'Todos' },
  { id: 'favorites', label: 'Favoritos' },
  { id: 'multiplayer', label: '2 Jogadores' },
  { id: 'cards', label: 'Cartas' },
  { id: 'puzzle', label: 'Puzzles' },
  { id: 'words', label: 'Palavras' },
  { id: 'board', label: 'Tabuleiros' },
  { id: 'action', label: 'Ação' },
] as const;

function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function HubScreen({
  onSelectGame,
  onOpenShop,
  onOpenSettings,
  onOpenEnergy,
  onOpenDaily,
  dailyBadgeCount = 0,
}: HubScreenProps) {
  const {
    progress,
    bonusStars,
    spentStars,
    lostStars,
    energy,
    entitlements,
    dailyProgress,
    favoriteGames,
    toggleFavoriteGame,
  } = useGameStore();

  const [filter, setFilter] = useState<GameCategoryFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sessionsVersion, setSessionsVersion] = useState(0);
  const lastRandomGameIdRef = useRef<GameId | null>(null);

  useEffect(() => {
    return subscribeSessionsChange(() => {
      setSessionsVersion((v) => v + 1);
    });
  }, []);

  const availableStars = getAvailableStars(progress, spentStars, lostStars, bonusStars);
  const todayKey = getLocalDateKey();
  const dailyChallenge = useMemo(() => getDailyChallengeForDate(todayKey), [todayKey]);
  const dailyChallengeGame = useMemo(
    () => GAMES_CATALOG.find((g) => g.id === dailyChallenge.gameId) ?? GAMES_CATALOG[0],
    [dailyChallenge.gameId],
  );

  const totalWins = Object.values(progress).reduce(
    (sum, gameDiffs) =>
      sum +
      gameDiffs.easy.wins +
      gameDiffs.normal.wins +
      gameDiffs.hard.wins +
      (gameDiffs.extraHard?.wins ?? 0),
    0,
  );

  const normalizedQuery = normalizeText(searchQuery);

  const activeSessionGames = useMemo(() => {
    void sessionsVersion;
    return GAMES_CATALOG.filter((g) => hasAnySessionForGame(g.id));
  }, [sessionsVersion]);

  const visibleGames = useMemo(() => {
    const byCategory = GAMES_CATALOG.filter((game) => {
      if (filter === 'all') return true;
      if (filter === 'favorites') return favoriteGames.includes(game.id);
      if (filter === 'multiplayer') return Boolean(game.supportsLocal2P);
      return game.filterGroup === filter;
    });

    const bySearch = normalizedQuery
      ? byCategory.filter((game) => {
          const haystack = normalizeText(
            `${game.title} ${game.subtitle} ${game.category} ${game.description}`,
          );
          return haystack.includes(normalizedQuery);
        })
      : byCategory;

    return sortGamesWithFavorites(bySearch, favoriteGames);
  }, [favoriteGames, filter, normalizedQuery]);

  const handleSurpriseMe = () => {
    if (GAMES_CATALOG.length === 0) return;
    const pool =
      GAMES_CATALOG.length > 1 && lastRandomGameIdRef.current
        ? GAMES_CATALOG.filter((g) => g.id !== lastRandomGameIdRef.current)
        : GAMES_CATALOG;
    const picked = pool[Math.floor(Math.random() * pool.length)];
    lastRandomGameIdRef.current = picked.id;
    audioEngine.playTap();
    triggerHaptic(14);
    onSelectGame(picked.id);
  };

  return (
    <div className="milkfed-bg flex h-full w-full flex-col overflow-hidden">
      {/* Header compacto de App Nativo */}
      <header className="milkfed-card pt-safe z-20 shrink-0 border-b px-3.5 pb-2.5 shadow-2xs">
        <div className="mx-auto flex w-full max-w-md items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <img
              src="/brand/logo.webp"
              alt="Milkfed Offline Arcade"
              className="h-9 w-9 shrink-0 rounded-2xl object-cover shadow-xs"
            />
            <div className="min-w-0">
              <h1 className="truncate text-base leading-tight font-black tracking-tight">
                Offline Arcade
              </h1>
              <p className="milkfed-text-secondary truncate text-[13px] font-bold">
                <span className="hidden sm:inline">100% </span>Offline • {GAMES_CATALOG.length} jogos
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              data-hub-energy-btn="true"
              aria-label={
                entitlements.unlimitedEnergy
                  ? 'Energia ilimitada — abrir painel de energia'
                  : `Energia ${energy} de ${MAX_ENERGY} — abrir painel de energia`
              }
              onClick={() => {
                audioEngine.playTap();
                triggerHaptic(8);
                onOpenEnergy();
              }}
              className="milkfed-muted flex h-10 items-center gap-1 rounded-2xl border px-2.5 shadow-inner transition-transform active:scale-95"
            >
              <Zap className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
              <span className="font-mono text-[13px] font-black sm:text-sm">
                {entitlements.unlimitedEnergy ? '∞' : `${energy}/${MAX_ENERGY}`}
              </span>
            </button>

            <button
              type="button"
              data-hub-banner-shop-btn="true"
              aria-label={`Saldo de ${availableStars} estrelas — abrir Loja`}
              onClick={() => {
                audioEngine.playTap();
                triggerHaptic(8);
                onOpenShop();
              }}
              className="milkfed-muted flex h-10 items-center gap-1.5 rounded-2xl border px-2.5 shadow-inner transition-transform active:scale-95"
            >
              <Star className="h-4 w-4 fill-amber-400 text-amber-500" />
              <span className="font-mono text-[13px] font-black sm:text-sm">{availableStars}</span>
              <span className="hidden h-3.5 w-px bg-[var(--border-subtle)] sm:inline-block" />
              <span className="milkfed-text-secondary hidden items-center gap-1 font-mono text-[13px] font-extrabold sm:inline-flex">
                <Trophy className="h-3.5 w-3.5 text-[var(--accent-strong)]" />
                {totalWins}
              </span>
            </button>

            <button
              type="button"
              data-hub-settings-btn="true"
              aria-label="Configurações"
              onClick={() => {
                audioEngine.playTap();
                triggerHaptic(8);
                onOpenSettings();
              }}
              className="milkfed-elevated flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border shadow-xs transition-transform active:scale-95"
            >
              <Settings className="milkfed-text-primary h-5 w-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Área rolável principal com folga inferior acima da BottomNavBar */}
      <div className="min-h-0 flex-1 overflow-y-auto px-3.5 pt-3 pb-8">
        <div className="mx-auto flex w-full max-w-md flex-col gap-3.5">
          {/* Busca Instantânea + Botão Tátil Surpreenda-me */}
          <div className="flex items-center gap-2">
            <div className="relative min-w-0 flex-1">
              <Search className="milkfed-text-secondary pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2" />
              <input
                type="search"
                data-hub-search-input="true"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar jogo..."
                aria-label="Buscar jogo"
                className="milkfed-elevated milkfed-text-primary h-11 w-full rounded-2xl border pr-9 pl-9 text-sm font-semibold shadow-2xs transition-colors placeholder:text-[var(--text-secondary)] focus:border-[var(--accent-primary)] focus:outline-none"
              />
              {searchQuery.length > 0 && (
                <button
                  type="button"
                  aria-label="Limpar busca"
                  onClick={() => {
                    audioEngine.playTap();
                    setSearchQuery('');
                  }}
                  className="milkfed-text-secondary absolute top-1/2 right-2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full active:scale-90"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            <button
              type="button"
              data-hub-random-btn="true"
              onClick={handleSurpriseMe}
              className="arcade-btn-3d flex h-11 shrink-0 items-center gap-1.5 rounded-2xl border-b-[#C2410C] bg-[#FF6B00] px-3.5 text-[13px] font-black whitespace-nowrap text-white shadow-sm"
            >
              <Dices className="h-4 w-4 shrink-0" />
              <span>Surpreenda-me</span>
            </button>
          </div>

          {/* Card Compacto de Atalho: Desafio do Dia & Missões */}
          <button
            type="button"
            data-hub-daily-banner="true"
            onClick={() => {
              audioEngine.playTap();
              triggerHaptic(8);
              onOpenDaily();
            }}
            className="milkfed-card arcade-card-shadow flex w-full items-center justify-between gap-2.5 rounded-2xl border px-3 py-2.5 text-left transition-transform active:scale-[0.98]"
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="relative h-11 w-11 shrink-0 overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-slate-900">
                <img
                  src={dailyChallengeGame.coverUrl}
                  alt=""
                  className="h-full w-full object-cover"
                />
                <span className="absolute right-0.5 bottom-0.5 flex h-4 w-4 items-center justify-center rounded-md bg-[#FF6B00] text-white shadow-xs">
                  <CalendarCheck className="h-2.5 w-2.5" />
                </span>
              </div>

              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[13px] font-black tracking-wider text-[var(--accent-strong)] uppercase">
                    Desafio do Dia
                  </span>
                  <span
                    className={`rounded-full px-2 py-px text-[13px] font-black ${
                      dailyProgress.dailyChallengeCompleted
                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                        : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                    }`}
                  >
                    {dailyProgress.dailyChallengeCompleted ? 'Concluído ✓' : 'Pendente'}
                  </span>
                </div>
                <p className="truncate text-[15px] font-black">
                  {dailyChallengeGame.title} •{' '}
                  {getDifficultyLabelForGame(
                    dailyChallenge.gameId,
                    dailyChallenge.difficulty,
                  )}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              {dailyBadgeCount > 0 && (
                <span
                  data-hub-daily-badge="true"
                  className="inline-flex items-center gap-1 rounded-full bg-rose-500 px-2 py-0.5 font-mono text-[13px] font-black text-white shadow-xs"
                >
                  <Sparkles className="h-2.5 w-2.5" />
                  {dailyBadgeCount}
                </span>
              )}
              <ChevronRight className="milkfed-text-secondary h-4 w-4" />
            </div>
          </button>

          {/* Trilho Horizontal "Continuar Jogando" */}
          {activeSessionGames.length > 0 && normalizedQuery === '' && (
            <section
              aria-label="Continuar jogando"
              data-hub-continue-rail="true"
              className="flex flex-col gap-2"
            >
              <div className="flex items-center justify-between px-0.5">
                <h2 className="text-[13px] font-black tracking-wider uppercase">
                  Continuar Jogando
                </h2>
                <span className="milkfed-muted rounded-full border px-2 py-0.5 font-mono text-[13px] font-black">
                  {activeSessionGames.length}
                </span>
              </div>

              <div className="no-scrollbar -mx-3.5 flex snap-x snap-mandatory gap-2.5 overflow-x-auto px-3.5 pb-1">
                {activeSessionGames.map((game) => (
                  <motion.button
                    key={game.id}
                    type="button"
                    data-hub-continue-card={game.id}
                    whileTap={{ scale: 0.96 }}
                    onClick={() => {
                      audioEngine.playTap();
                      triggerHaptic(10);
                      onSelectGame(game.id);
                    }}
                    className="arcade-card-shadow relative flex h-24 w-44 shrink-0 snap-start flex-col justify-between overflow-hidden rounded-2xl border border-emerald-400/50 bg-slate-900 p-2.5 text-left"
                  >
                    <img
                      src={game.coverUrl}
                      alt=""
                      className="absolute inset-0 h-full w-full object-cover"
                    />
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/95 via-slate-950/55 to-slate-950/25" />

                    <span className="relative z-10 inline-flex w-fit items-center gap-1 rounded-full bg-emerald-400 px-2 py-0.5 text-[13px] font-black text-slate-950 shadow-xs">
                      <Play className="h-2.5 w-2.5 fill-slate-950" />
                      <span>Em andamento</span>
                    </span>

                    <div className="relative z-10">
                      <p className="truncate text-sm leading-tight font-black text-white uppercase drop-shadow-xs">
                        {game.title}
                      </p>
                      <p className="truncate text-[13px] font-semibold text-white/90">
                        Toque para retomar
                      </p>
                    </div>
                  </motion.button>
                ))}
              </div>
            </section>
          )}

          {/* Pílulas Deslizáveis de Categoria */}
          <div className="relative -mx-3.5 md:mx-0">
          <nav
            aria-label="Filtrar jogos por categoria"
            className="no-scrollbar flex gap-1.5 overflow-x-auto px-3.5 py-0.5 md:flex-wrap md:overflow-visible md:px-0"
          >
            {FILTER_TABS.map((tab) => {
              const active = filter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  data-hub-filter={tab.id}
                  aria-pressed={active}
                  onClick={() => {
                    audioEngine.playTap();
                    triggerHaptic(6);
                    setFilter(tab.id);
                  }}
                  className={`min-h-[40px] shrink-0 rounded-2xl border px-3.5 py-1.5 text-[13px] font-extrabold whitespace-nowrap transition-all active:scale-95 ${
                    active
                      ? 'border-transparent bg-[var(--text-primary)] text-[var(--surface-bg)] shadow-xs'
                      : 'milkfed-elevated milkfed-text-secondary'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>
          <div
            data-hub-filter-fade="true"
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-0 w-7 bg-gradient-to-l from-[var(--surface-bg)] to-transparent md:hidden"
          />
          </div>

          {/* Grade 2 colunas ou Estado Vazio */}
          {visibleGames.length === 0 ? (
            <div
              data-hub-empty-state="true"
              className="milkfed-card flex flex-col items-center justify-center rounded-3xl border px-5 py-10 text-center"
            >
              <div className="milkfed-muted mb-3 flex h-14 w-14 items-center justify-center rounded-2xl border">
                {filter === 'favorites' && normalizedQuery === '' ? (
                  <Heart className="h-6 w-6 text-rose-500" />
                ) : (
                  <Search className="milkfed-text-secondary h-6 w-6" />
                )}
              </div>
              <p className="text-base font-black">
                {filter === 'favorites' && normalizedQuery === ''
                  ? 'Nenhum favorito ainda'
                  : 'Nenhum jogo encontrado'}
              </p>
              <p className="milkfed-text-secondary mt-1 max-w-xs text-[15px] leading-snug font-semibold">
                {filter === 'favorites' && normalizedQuery === ''
                  ? 'Toque no coração em qualquer capa para fixar seus jogos preferidos no topo.'
                  : 'Tente outro termo na busca ou explore todas as categorias do arcade.'}
              </p>
              <button
                type="button"
                data-hub-reset-filters-btn="true"
                onClick={() => {
                  audioEngine.playTap();
                  triggerHaptic(8);
                  setSearchQuery('');
                  setFilter('all');
                }}
                className="arcade-btn-3d mt-4 min-h-[44px] rounded-2xl border-b-[#C2410C] bg-[#FF6B00] px-5 py-2 text-sm font-black text-white shadow-sm"
              >
                Ver todos os jogos
              </button>
            </div>
          ) : (
            <main className="grid grid-cols-2 gap-2.5">
              {visibleGames.map((game, index) => {
                const gameProgress = progress[game.id];
                const maxLevel = gameProgress
                  ? Math.max(
                      gameProgress.easy.level,
                      gameProgress.normal.level,
                      gameProgress.hard.level,
                      gameProgress.extraHard?.level ?? 1,
                    )
                  : 1;
                const gameStars = gameProgress
                  ? gameProgress.easy.stars +
                    gameProgress.normal.stars +
                    gameProgress.hard.stars +
                    (gameProgress.extraHard?.stars ?? 0)
                  : 0;
                const hasSavedMatch = hasAnySessionForGame(game.id);
                const isFavorite = favoriteGames.includes(game.id);

                return (
                  <motion.div
                    key={game.id}
                    layout
                    role="button"
                    tabIndex={0}
                    data-hub-game-card={game.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: Math.min(index, 6) * 0.03, duration: 0.2 }}
                    whileTap={{ scale: 0.96 }}
                    onClick={() => {
                      audioEngine.playTap();
                      triggerHaptic(10);
                      onSelectGame(game.id);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        audioEngine.playTap();
                        onSelectGame(game.id);
                      }
                    }}
                    className="arcade-card-shadow group relative flex aspect-[4/5] w-full cursor-pointer flex-col justify-between overflow-hidden rounded-3xl border-2 border-[var(--border-subtle)] bg-slate-900 p-3 text-left"
                  >
                    {/* Capa WebP preservada */}
                    <img
                      src={game.coverUrl}
                      alt={`Capa do jogo ${game.title}`}
                      loading={index < 4 ? 'eager' : 'lazy'}
                      className="absolute inset-0 h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />

                    <div className="pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-slate-950/75 via-slate-950/25 to-transparent" />
                    <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[58%] bg-gradient-to-t from-slate-950/95 via-slate-950/75 to-transparent" />

                    {/* Topo: Selo de status + Botão Favoritar */}
                    <div className="relative z-10 flex items-start justify-between gap-1">
                      {hasSavedMatch ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-400 px-2.5 py-0.5 text-[13px] font-black text-slate-950 shadow-sm">
                          <Play className="h-3 w-3 fill-slate-950" />
                          <span>Ativo</span>
                        </span>
                      ) : game.isNew ? (
                        <span className="rounded-full bg-[#FF6B00] px-2.5 py-0.5 text-[13px] font-black text-white shadow-sm">
                          NOVO!
                        </span>
                      ) : game.isPopular ? (
                        <span className="rounded-full bg-sky-500 px-2.5 py-0.5 text-[13px] font-black text-white shadow-sm">
                          POPULAR
                        </span>
                      ) : (
                        <span className="rounded-full bg-slate-950/70 px-2.5 py-0.5 text-[13px] font-bold text-white/95 backdrop-blur-xs">
                          {game.subtitle.split(' ')[0]}
                        </span>
                      )}

                      <button
                        type="button"
                        data-hub-favorite-btn={game.id}
                        aria-label={
                          isFavorite
                            ? `Remover ${game.title} dos favoritos`
                            : `Favoritar ${game.title}`
                        }
                        aria-pressed={isFavorite}
                        onClick={(e) => {
                          e.stopPropagation();
                          audioEngine.playTap();
                          triggerHaptic(12);
                          toggleFavoriteGame(game.id);
                        }}
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border backdrop-blur-xs transition-all active:scale-90 ${
                          isFavorite
                            ? 'border-rose-400 bg-rose-500 text-white shadow-md'
                            : 'border-white/30 bg-slate-950/65 text-white/85 hover:bg-slate-900/85'
                        }`}
                      >
                        <Heart className={`h-4 w-4 ${isFavorite ? 'fill-white' : ''}`} />
                      </button>
                    </div>

                    {/* Base: Título legível, Nível + Estrelas e CTA tátil 3D */}
                    <div className="relative z-10">
                      <h2 className="text-base leading-tight font-black text-white uppercase drop-shadow-xs sm:text-lg">
                        {game.title}
                      </h2>
                      <div className="mt-2 flex items-center justify-between gap-1">
                        <div className="flex items-center gap-1.5 text-[13px] font-extrabold text-white/95">
                          <span className="font-mono">Nv.{maxLevel}</span>
                          <span className="inline-flex items-center gap-0.5 font-mono text-amber-300">
                            <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                            {gameStars}
                          </span>
                        </div>
                        <span
                          className={`arcade-btn-3d rounded-xl px-2.5 py-1 text-[13px] font-black shadow-sm ${
                            hasSavedMatch
                              ? 'border-b-emerald-700 bg-emerald-400 text-slate-950'
                              : 'border-b-slate-300 bg-white text-slate-950'
                          }`}
                        >
                          {hasSavedMatch ? 'Continuar' : 'Jogar'}
                        </span>
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </main>
          )}
        </div>
      </div>
    </div>
  );
}
