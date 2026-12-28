import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Code2,
  FileText,
  Heart,
  Home,
  Play,
  Settings,
  ShoppingBag,
  Star,
  Trophy,
} from 'lucide-react';
import {
  GAMES_CATALOG,
  sortGamesWithFavorites,
  type GameCategoryFilter,
  type GameId,
} from '../types/game';
import { getAvailableStars, useGameStore } from '../store/useGameStore';
import { audioEngine } from '../utils/audio';
import { triggerHaptic } from '../utils/haptics';
import { hasAnySessionForGame, subscribeSessionsChange } from '../utils/sessionStorage';
import { getCosmeticById } from '../data/cosmetics';
import { AvatarCharacter, HomeSceneBackdrop, PetCompanion } from './AvatarCanvas';
import { APP_VERSION } from '../version';

interface HubScreenProps {
  onSelectGame: (gameId: GameId) => void;
  onOpenHouse: (tab: 'house' | 'shop') => void;
  onOpenDeveloper: () => void;
  onOpenTerms: () => void;
  onOpenSettings: () => void;
}

const FILTER_TABS: { id: GameCategoryFilter; label: string }[] = [
  { id: 'all', label: 'Todos (10)' },
  { id: 'board', label: 'Tabuleiro' },
  { id: 'puzzle', label: 'Puzzle' },
  { id: 'action_cards', label: 'Ação & Cartas' },
];

export function HubScreen({
  onSelectGame,
  onOpenHouse,
  onOpenDeveloper,
  onOpenTerms,
  onOpenSettings,
}: HubScreenProps) {
  const {
    progress,
    bonusStars,
    spentStars,
    lostStars,
    favoriteGames,
    toggleFavoriteGame,
    equippedAvatarId,
    equippedOutfitId,
    equippedPetId,
    houseAvatarPos,
    housePetPos,
    houseRoomTheme,
  } = useGameStore();

  const [filter, setFilter] = useState<GameCategoryFilter>('all');
  const [, setSessionsVersion] = useState(0);

  useEffect(() => {
    return subscribeSessionsChange(() => {
      setSessionsVersion((v) => v + 1);
    });
  }, []);

  const availableStars = getAvailableStars(progress, spentStars, lostStars, bonusStars);
  const avatarItem = getCosmeticById(equippedAvatarId);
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

  const visibleGames = useMemo(() => {
    const filtered =
      filter === 'all'
        ? GAMES_CATALOG
        : GAMES_CATALOG.filter((g) => g.filterGroup === filter);
    return sortGamesWithFavorites(filtered, favoriteGames);
  }, [favoriteGames, filter]);

  return (
    <div className="milkfed-bg flex h-[100dvh] w-full flex-col overflow-hidden">
      {/* Top Bar fixa estilo Pocket Hub (Foto 2) */}
      <header className="milkfed-card z-20 shrink-0 border-b px-3 py-2.5 shadow-2xs">
        <div className="mx-auto flex w-full max-w-md items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              data-hub-settings-btn="true"
              aria-label="Configurações"
              onClick={() => {
                audioEngine.playTap();
                onOpenSettings();
              }}
              className="milkfed-elevated flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border shadow-xs active:scale-95"
            >
              <Settings className="h-5 w-5 text-[#2C2420] dark:text-slate-100" />
            </button>

            <div className="milkfed-muted flex h-11 items-center gap-2 rounded-2xl border px-3 shadow-inner">
              <Star className="h-5 w-5 fill-amber-400 text-amber-500" />
              <span className="font-mono text-base font-black">{availableStars}</span>
              <span className="hidden h-4 w-px bg-[#D4C5B6] sm:inline-block dark:bg-[#2E3445]" />
              <span className="hidden items-center gap-1 text-xs font-extrabold text-[#5F524C] sm:inline-flex dark:text-slate-300">
                <Trophy className="h-3.5 w-3.5 text-[#C2410C] dark:text-[#FFE600]" />
                {totalWins}
              </span>
            </div>
          </div>

          <button
            type="button"
            data-hub-banner-shop-btn="true"
            onClick={() => {
              audioEngine.playTap();
              onOpenHouse('shop');
            }}
            className="flex h-11 shrink-0 items-center gap-1.5 rounded-2xl bg-violet-600 px-3.5 text-sm font-black text-white shadow-md active:scale-95 dark:bg-[#FF6B00] dark:text-slate-950"
          >
            <ShoppingBag className="h-4.5 w-4.5" />
            <span>LOJA ⭐</span>
          </button>
        </div>
      </header>

      {/* Conteúdo rolável: Minha Casa + Filtros + Grade 2 colunas de 10 jogos */}
      <div className="pb-safe min-h-0 flex-1 overflow-y-auto px-3 pt-3">
        <div className="mx-auto flex w-full max-w-md flex-col gap-3 pb-4">
          {/* Card Panorâmico Minha Casa */}
          <motion.div
            role="button"
            tabIndex={0}
            data-hub-house-card="true"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            whileTap={{ scale: 0.985 }}
            onClick={() => {
              audioEngine.playTap();
              onOpenHouse('house');
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                audioEngine.playTap();
                onOpenHouse('house');
              }
            }}
            className="arcade-card-shadow relative flex h-28 cursor-pointer items-center justify-between gap-2 overflow-hidden rounded-3xl border border-indigo-400/50 bg-slate-900 px-3 py-2 text-left ring-1 ring-indigo-300/30"
          >
            <HomeSceneBackdrop compact roomTheme={houseRoomTheme} className="absolute inset-0" />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-slate-950/20 via-slate-950/45 to-slate-950/90" />

            <div className="relative z-10 h-full w-22 shrink-0 sm:w-28">
              <div
                style={{
                  left: `${20 + ((houseAvatarPos.x - 12) / 76) * 56}%`,
                  top: `${82 + ((houseAvatarPos.y - 54) / 38) * 14}%`,
                  zIndex: Math.round(houseAvatarPos.y),
                }}
                className="absolute -translate-x-1/2 -translate-y-full"
              >
                <AvatarCharacter
                  avatarId={equippedAvatarId}
                  outfitId={equippedOutfitId}
                  mood="idle"
                  flipX={houseAvatarPos.flipX}
                  size={50}
                />
              </div>

              {equippedPetId && (
                <div
                  style={{
                    left: `${24 + ((housePetPos.x - 12) / 76) * 56}%`,
                    top: `${84 + ((housePetPos.y - 54) / 38) * 14}%`,
                    zIndex: Math.round(housePetPos.y),
                  }}
                  className="absolute -translate-x-1/2 -translate-y-full"
                >
                  <PetCompanion
                    petId={equippedPetId}
                    mood="idle"
                    flipX={housePetPos.flipX}
                    size={34}
                  />
                </div>
              )}
            </div>

            <div className="relative z-20 min-w-0 flex-1 pr-1">
              <div className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-indigo-600/95 px-2 py-0.5 text-[10px] font-black text-white uppercase shadow-xs sm:px-2.5 sm:text-xs">
                <Home className="h-3 w-3 shrink-0 sm:h-3.5 sm:w-3.5" />
                <span>Minha Casa</span>
              </div>
              <p className="mt-1 truncate text-sm font-black text-white drop-shadow-xs sm:text-base">
                {avatarItem?.name ?? 'Haruto Shonen'}
                {petItem ? ` & ${petItem.name}` : ''}
              </p>
              <p className="truncate text-[11px] font-semibold leading-tight text-indigo-100 sm:text-xs">
                Decorar sala &amp; vestir
              </p>
            </div>

            <button
              type="button"
              data-hub-shop-btn="true"
              onClick={(e) => {
                e.stopPropagation();
                audioEngine.playTap();
                onOpenHouse('shop');
              }}
              className="relative z-10 flex min-h-[44px] shrink-0 flex-col items-center justify-center rounded-2xl bg-amber-400 px-3 py-1.5 text-slate-950 shadow-md active:scale-95"
            >
              <ShoppingBag className="h-4 w-4" />
              <span className="mt-0.5 text-xs font-black leading-none">Brindes</span>
            </button>
          </motion.div>

          {/* Pílulas rápidas de filtro */}
          <nav
            aria-label="Filtrar jogos por categoria"
            className="grid grid-cols-4 gap-1.5"
          >
            {FILTER_TABS.map((tab) => {
              const active = filter === tab.id;
              const shortLabel =
                tab.id === 'all'
                  ? 'Todos'
                  : tab.id === 'action_cards'
                    ? 'Ação'
                    : tab.label;
              return (
                <button
                  key={tab.id}
                  type="button"
                  data-hub-filter={tab.id}
                  onClick={() => {
                    audioEngine.playTap();
                    setFilter(tab.id);
                  }}
                  className={`min-h-[40px] truncate rounded-2xl border px-1.5 py-1.5 text-center text-xs font-extrabold transition-all active:scale-95 ${
                    active
                      ? 'border-transparent bg-[#2C2420] text-white shadow-xs dark:bg-[#FFE600] dark:text-slate-950'
                      : 'milkfed-elevated text-[#5F524C] dark:text-slate-300'
                  }`}
                >
                  {shortLabel}
                </button>
              );
            })}
          </nav>

          {/* Grade 2 colunas inspirada na Foto 2, mantendo capas .webp originais */}
          <main className="grid grid-cols-2 gap-2.5">
            {visibleGames.map((game, index) => {
              const gameProgress = progress[game.id];
              const maxLevel = Math.max(
                gameProgress.easy.level,
                gameProgress.normal.level,
                gameProgress.hard.level,
                gameProgress.extraHard?.level ?? 1,
              );
              const gameStars =
                gameProgress.easy.stars +
                gameProgress.normal.stars +
                gameProgress.hard.stars +
                (gameProgress.extraHard?.stars ?? 0);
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
                  transition={{ delay: Math.min(index, 6) * 0.035, duration: 0.2 }}
                  whileTap={{ scale: 0.96 }}
                  onClick={() => {
                    audioEngine.playTap();
                    onSelectGame(game.id);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      audioEngine.playTap();
                      onSelectGame(game.id);
                    }
                  }}
                  className="arcade-card-shadow group relative flex aspect-[4/5] w-full cursor-pointer flex-col justify-between overflow-hidden rounded-3xl border-2 border-white/80 bg-slate-900 p-3 text-left dark:border-slate-700/80"
                >
                  {/* Capa WebP preservada */}
                  <img
                    src={game.coverUrl}
                    alt={`Capa do jogo ${game.title}`}
                    loading={index < 4 ? 'eager' : 'lazy'}
                    className="absolute inset-0 h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />

                  <div className="pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-slate-950/75 via-slate-950/25 to-transparent" />
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[56%] bg-gradient-to-t from-slate-950/95 via-slate-950/70 to-transparent" />

                  {/* Topo: Selo de status + Botão Favoritar */}
                  <div className="relative z-10 flex items-start justify-between gap-1">
                    {hasSavedMatch ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500 px-2.5 py-0.5 text-xs font-black text-slate-950 shadow-sm">
                        <Play className="h-3 w-3 fill-slate-950" />
                        <span>Ativo</span>
                      </span>
                    ) : game.isNew ? (
                      <span className="rounded-full bg-[#FF6B00] px-2.5 py-0.5 text-xs font-black text-white shadow-sm">
                        NOVO!
                      </span>
                    ) : game.isPopular ? (
                      <span className="rounded-full bg-sky-500 px-2.5 py-0.5 text-xs font-black text-white shadow-sm">
                        POPULAR
                      </span>
                    ) : (
                      <span className="rounded-full bg-slate-950/70 px-2.5 py-0.5 text-xs font-bold text-white/95 backdrop-blur-xs">
                        {game.subtitle.split(' ')[0]}
                      </span>
                    )}

                    <button
                      type="button"
                      data-hub-favorite-btn={game.id}
                      aria-label={isFavorite ? `Remover ${game.title} dos favoritos` : `Favoritar ${game.title}`}
                      aria-pressed={isFavorite}
                      onClick={(e) => {
                        e.stopPropagation();
                        audioEngine.playTap();
                        triggerHaptic(12);
                        toggleFavoriteGame(game.id);
                      }}
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border backdrop-blur-xs transition-all active:scale-90 ${
                        isFavorite
                          ? 'border-rose-400 bg-rose-500 text-white shadow-md'
                          : 'border-white/30 bg-slate-950/65 text-white/85 hover:bg-slate-900/85'
                      }`}
                    >
                      <Heart className={`h-4 w-4 ${isFavorite ? 'fill-white' : ''}`} />
                    </button>
                  </div>

                  {/* Base: Título legível, Nível + Estrelas e CTA */}
                  <div className="relative z-10">
                    <h2 className="text-base font-black leading-tight text-white uppercase drop-shadow-xs sm:text-lg">
                      {game.title}
                    </h2>
                    <div className="mt-2 flex items-center justify-between gap-1">
                      <div className="flex items-center gap-1.5 text-xs font-extrabold text-white/95">
                        <span>Nível {maxLevel}</span>
                        <span className="inline-flex items-center gap-0.5 text-amber-300">
                          <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                          {gameStars}
                        </span>
                      </div>
                      <span
                        className={`rounded-xl px-3 py-1 text-xs font-black shadow-sm ${
                          hasSavedMatch
                            ? 'bg-emerald-400 text-slate-950'
                            : 'bg-white text-slate-900'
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

          {/* Rodapé institucional Milkfed */}
          <footer className="milkfed-card mt-1 flex items-center justify-between rounded-2xl border px-3.5 py-2.5">
            <div className="flex items-center gap-2">
              <img
                src="/brand/logo.webp"
                alt="Milkfed"
                className="h-8 w-8 rounded-xl object-cover"
              />
              <div>
                <p className="text-xs font-black">Milkfed Devs</p>
                <p className="font-mono text-xs font-semibold text-[#5F524C] dark:text-slate-400">
                  v{APP_VERSION} • 100% Offline
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                data-hub-dev-btn="true"
                aria-label="Dados do desenvolvedor"
                onClick={() => {
                  audioEngine.playTap();
                  onOpenDeveloper();
                }}
                className="milkfed-elevated flex h-10 w-10 items-center justify-center rounded-xl border text-indigo-600 active:scale-95 dark:text-indigo-400"
              >
                <Code2 className="h-4.5 w-4.5" />
              </button>
              <button
                type="button"
                data-hub-terms-btn="true"
                aria-label="Termos de uso"
                onClick={() => {
                  audioEngine.playTap();
                  onOpenTerms();
                }}
                className="milkfed-elevated flex h-10 w-10 items-center justify-center rounded-xl border text-[#C2410C] active:scale-95 dark:text-amber-400"
              >
                <FileText className="h-4.5 w-4.5" />
              </button>
            </div>
          </footer>
        </div>
      </div>
    </div>
  );
}
