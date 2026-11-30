import { motion } from 'framer-motion';
import {
  Code2,
  FileText,
  Home,
  Play,
  Settings,
  ShoppingBag,
  Star,
} from 'lucide-react';
import { GAMES_CATALOG, type GameId } from '../types/game';
import { getAvailableStars, useGameStore } from '../store/useGameStore';
import { audioEngine } from '../utils/audio';
import { hasAnySessionForGame } from '../utils/sessionStorage';
import { getCosmeticById } from '../data/cosmetics';
import { AvatarCharacter, HomeSceneBackdrop, PetCompanion } from './AvatarCanvas';

interface HubScreenProps {
  onSelectGame: (gameId: GameId) => void;
  onOpenHouse: (tab: 'house' | 'shop') => void;
  onOpenDeveloper: () => void;
  onOpenTerms: () => void;
  onOpenSettings: () => void;
}

export function HubScreen({
  onSelectGame,
  onOpenHouse,
  onOpenDeveloper,
  onOpenTerms,
  onOpenSettings,
}: HubScreenProps) {
  const {
    progress,
    spentStars,
    lostStars,
    equippedAvatarId,
    equippedOutfitId,
    equippedPetId,
    houseAvatarPos,
    housePetPos,
  } = useGameStore();

  const availableStars = getAvailableStars(progress, spentStars, lostStars);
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

  return (
    <div className="pb-safe flex h-[100dvh] w-full flex-col bg-slate-50 px-2.5 pt-2 text-slate-900 dark:bg-slate-950 dark:text-slate-100 sm:px-3.5 sm:pt-2.5">
      {/* Header do Hub */}
      <header className="mx-auto flex w-full max-w-md shrink-0 items-center justify-between py-0.5 sm:py-1">
        <div className="flex min-w-0 items-center gap-2.5">
          <img
            src="/brand/logo.webp"
            alt="Logo Offline Arcade Games"
            className="h-10 w-10 shrink-0 rounded-2xl border border-slate-200/80 object-cover shadow-md dark:border-slate-700"
          />
          <div className="min-w-0">
            <h1 className="truncate text-base font-extrabold tracking-tight leading-none sm:text-lg">
              Offline Arcade Games
            </h1>
            <p className="mt-0.5 truncate text-xs font-medium text-slate-500 dark:text-slate-400">
              Milkfed Devs • 100% Offline
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            data-hub-dev-btn="true"
            aria-label="Dados do desenvolvedor"
            onClick={() => {
              audioEngine.playTap();
              onOpenDeveloper();
            }}
            className="flex h-9.5 w-9.5 items-center justify-center rounded-xl border border-slate-200 bg-white text-indigo-600 shadow-xs active:scale-95 dark:border-slate-800 dark:bg-slate-900 dark:text-indigo-400"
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
            className="flex h-9.5 w-9.5 items-center justify-center rounded-xl border border-slate-200 bg-white text-amber-600 shadow-xs active:scale-95 dark:border-slate-800 dark:bg-slate-900 dark:text-amber-400"
          >
            <FileText className="h-4.5 w-4.5" />
          </button>

          <button
            type="button"
            data-hub-settings-btn="true"
            aria-label="Configurações"
            onClick={() => {
              audioEngine.playTap();
              onOpenSettings();
            }}
            className="flex h-9.5 w-9.5 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 shadow-xs active:scale-95 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
          >
            <Settings className="h-4.5 w-4.5" />
          </button>
        </div>
      </header>

      {/* Banner de Saldo de Estrelas e Atalho para Loja */}
      <div className="mx-auto mt-1.5 flex w-full max-w-md shrink-0 items-center justify-between rounded-2xl border border-slate-200/80 bg-white px-3.5 py-2 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-1.5">
          <Star className="h-4.5 w-4.5 fill-amber-400 text-amber-400" />
          <span className="text-xs font-extrabold text-slate-800 dark:text-slate-100 sm:text-sm">
            {availableStars} Estrelas
          </span>
        </div>
        <div className="h-4 w-px bg-slate-200 dark:bg-slate-800" />
        <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 sm:text-sm">
          <span className="font-bold text-slate-800 dark:text-slate-100">{totalWins}</span> Vitórias
        </div>
        <div className="h-4 w-px bg-slate-200 dark:bg-slate-800" />
        <button
          type="button"
          data-hub-banner-shop-btn="true"
          onClick={() => {
            audioEngine.playTap();
            onOpenHouse('shop');
          }}
          className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-3 py-1 text-xs font-black text-amber-800 active:scale-95 dark:bg-amber-950/70 dark:text-amber-300"
        >
          <ShoppingBag className="h-3.5 w-3.5" />
          <span>Loja ⭐</span>
        </button>
      </div>

      {/* Grade principal: Card Panorâmico "Minha Casa" (2x largura, ~0.5x altura) + Grid 2x2 Jogos */}
      <main className="mx-auto mt-2 grid min-h-0 w-full max-w-md flex-1 grid-cols-2 grid-rows-[0.52fr_1fr_1fr] gap-2">
        {/* Card "Minha Casa" com dobro da largura e metade da altura de um card de jogo */}
        <motion.div
          role="button"
          tabIndex={0}
          data-hub-house-card="true"
          initial={{ opacity: 0, y: 10 }}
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
          className="arcade-card-shadow relative col-span-2 flex min-h-0 cursor-pointer items-center justify-between overflow-hidden rounded-3xl border border-indigo-400/50 bg-slate-900 px-3 py-1.5 text-left ring-1 ring-indigo-300/30"
        >
          <HomeSceneBackdrop compact className="absolute inset-0" />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-slate-950/20 via-slate-950/35 to-slate-950/85" />

          {/* Esquerda/Centro: Avatar & Pet espelhando posição salva na Minha Casa */}
          <div className="relative z-10 h-full w-32 shrink-0 sm:w-36">
            <div
              style={{
                left: `${18 + ((houseAvatarPos.x - 12) / 76) * 56}%`,
                top: `${76 + ((houseAvatarPos.y - 54) / 38) * 20}%`,
                zIndex: Math.round(houseAvatarPos.y),
              }}
              className="absolute -translate-x-1/2 -translate-y-full"
            >
              <AvatarCharacter
                avatarId={equippedAvatarId}
                outfitId={equippedOutfitId}
                mood="idle"
                flipX={houseAvatarPos.flipX}
                size={58}
              />
            </div>

            {equippedPetId && (
              <div
                style={{
                  left: `${22 + ((housePetPos.x - 12) / 76) * 58}%`,
                  top: `${78 + ((housePetPos.y - 54) / 38) * 19}%`,
                  zIndex: Math.round(housePetPos.y),
                }}
                className="absolute -translate-x-1/2 -translate-y-full"
              >
                <PetCompanion
                  petId={equippedPetId}
                  mood="idle"
                  flipX={housePetPos.flipX}
                  size={38}
                />
              </div>
            )}
          </div>

          {/* Centro: Título e estado do avatar/pet */}
          <div className="relative z-20 min-w-0 flex-1 pr-2">
            <div className="inline-flex items-center gap-1 rounded-full bg-indigo-500/85 px-2.5 py-0.5 text-[10px] font-black text-white uppercase backdrop-blur-xs">
              <Home className="h-3 w-3" />
              <span>Minha Casa</span>
            </div>
            <p className="mt-0.5 truncate text-base font-black text-white drop-shadow-xs">
              {avatarItem?.name ?? 'Léo Arcade'}
              {petItem ? ` & ${petItem.name}` : ''}
            </p>
            <p className="truncate text-[11px] font-semibold text-indigo-100/95">
              Toque para vestir ou trocar estrelas
            </p>
          </div>

          {/* Direita: Atalho direto para Loja de Brindes */}
          <button
            type="button"
            data-hub-shop-btn="true"
            onClick={(e) => {
              e.stopPropagation();
              audioEngine.playTap();
              onOpenHouse('shop');
            }}
            className="relative z-10 flex shrink-0 flex-col items-center justify-center rounded-2xl bg-amber-400 px-3 py-2 text-slate-950 shadow-md active:scale-95"
          >
            <ShoppingBag className="h-4 w-4" />
            <span className="mt-0.5 text-[11px] font-black leading-none">Brindes ⭐</span>
          </button>
        </motion.div>

        {/* 4 Poster Cards dos Jogos */}
        {GAMES_CATALOG.map((game, index) => {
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

          return (
            <motion.button
              key={game.id}
              type="button"
              data-hub-game-card={game.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.05, duration: 0.22 }}
              whileTap={{ scale: 0.96 }}
              onClick={() => {
                audioEngine.playTap();
                onSelectGame(game.id);
              }}
              className="arcade-card-shadow group relative flex min-h-0 flex-col justify-between overflow-hidden rounded-3xl border border-white/60 bg-slate-900 p-3 text-left ring-1 ring-slate-200/80 dark:border-slate-700/60 dark:ring-slate-800"
            >
              {/* Capa ocupando 100% do card */}
              <img
                src={game.coverUrl}
                alt={`Capa do jogo ${game.title}`}
                className="absolute inset-0 h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
              />

              {/* Gradiente superior discreto + gradiente inferior rico para legibilidade */}
              <div className="pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-slate-950/55 via-slate-950/15 to-transparent" />
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[50%] bg-gradient-to-t from-slate-950/95 via-slate-950/65 to-transparent" />

              {/* Topo: Subtítulo ou Status "Em andamento" + Estrelas em Glassmorphism */}
              <div className="relative z-10 flex items-start justify-between gap-1.5">
                {hasSavedMatch ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/90 px-2.5 py-0.5 text-[11px] font-extrabold text-white shadow-sm backdrop-blur-xs">
                    <Play className="h-2.5 w-2.5 fill-white" />
                    <span>Em andamento</span>
                  </span>
                ) : (
                  <span className="rounded-full bg-slate-950/60 px-2.5 py-0.5 text-[11px] font-bold text-white/95 backdrop-blur-xs">
                    {game.subtitle}
                  </span>
                )}

                <div className="flex shrink-0 items-center gap-1 rounded-full bg-slate-950/65 px-2.5 py-0.5 text-xs font-bold text-white backdrop-blur-xs">
                  <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                  <span>{gameStars}</span>
                </div>
              </div>

              {/* Base: Título branco nítido, Nível e CTA */}
              <div className="relative z-10">
                <h2 className="text-base font-extrabold leading-tight text-white drop-shadow-xs sm:text-lg">
                  {game.title}
                </h2>
                <div className="mt-1.5 flex items-center justify-between gap-1">
                  <span className="text-xs font-bold text-white/90">
                    Nível {maxLevel}
                  </span>
                  <span
                    className={`rounded-full px-3 py-1 text-[11px] font-extrabold shadow-xs ${
                      hasSavedMatch
                        ? 'bg-emerald-400 text-slate-950'
                        : 'bg-white/95 text-slate-900'
                    }`}
                  >
                    {hasSavedMatch ? 'Continuar →' : 'Jogar →'}
                  </span>
                </div>
              </div>
            </motion.button>
          );
        })}
      </main>
    </div>
  );
}
