import { motion } from 'framer-motion';
import { Sparkles } from 'lucide-react';
import {
  getCosmeticById,
  getHouseRoomTheme,
  type HouseRoomThemeId,
} from '../data/cosmetics';

export type CharacterMood = 'idle' | 'happy' | 'sad';

interface AvatarCharacterProps {
  avatarId: string;
  outfitId: string;
  mood?: CharacterMood;
  flipX?: boolean;
  walking?: boolean;
  size?: number;
  className?: string;
}

interface PetCompanionProps {
  petId: string;
  mood?: CharacterMood;
  flipX?: boolean;
  walking?: boolean;
  size?: number;
  className?: string;
}

interface HomeSceneBackdropProps {
  compact?: boolean;
  roomTheme?: HouseRoomThemeId;
  className?: string;
}

const OUTFIT_AURA: Record<string, { glow: string; ring: string }> = {
  'out-casual': { glow: 'rgba(59,130,246,0.32)', ring: '#60A5FA' },
  'out-jersey': { glow: 'rgba(34,197,94,0.38)', ring: '#4ADE80' },
  'out-sailor': { glow: 'rgba(14,165,233,0.38)', ring: '#38BDF8' },
  'out-tuxedo': { glow: 'rgba(220,38,38,0.38)', ring: '#F87171' },
  'out-hoodie': { glow: 'rgba(147,51,234,0.42)', ring: '#C084FC' },
  'out-space': { glow: 'rgba(6,182,212,0.48)', ring: '#22D3EE' },
  'out-samurai': { glow: 'rgba(234,88,12,0.46)', ring: '#FB923C' },
  'out-royal': { glow: 'rgba(245,158,11,0.5)', ring: '#FACC15' },
};

/**
 * Personagem de corpo inteiro com animação contínua de respiração, reação
 * e spritesheet de 4 quadros quando caminhando pela casa.
 */
export function AvatarCharacter({
  avatarId,
  outfitId,
  mood = 'idle',
  flipX = false,
  walking = false,
  size = 84,
  className = '',
}: AvatarCharacterProps) {
  const avatar = getCosmeticById(avatarId);
  const outfit = getCosmeticById(outfitId);
  const aura = OUTFIT_AURA[outfitId] ?? OUTFIT_AURA['out-casual'];
  const height = Math.round(size * (400 / 320));
  const badgeSize = Math.max(18, Math.round(size * 0.28));

  const bodyMotion = walking
    ? { y: [0, -3.5, 0], scaleY: [0.98, 1.03, 0.98] }
    : mood === 'happy'
      ? { y: [0, -7, 0], rotate: [0, -2.5, 2.5, 0] }
      : mood === 'sad'
        ? { y: [0, 2, 1], scaleY: [1, 0.98, 1] }
        : { y: [0, -1.5, 0], scaleY: [1, 1.022, 1] };

  const bodyTransition = walking
    ? { duration: 0.34, repeat: Infinity, ease: 'easeInOut' as const }
    : mood === 'happy'
      ? { duration: 0.78, repeat: Infinity, ease: 'easeInOut' as const }
      : mood === 'sad'
        ? { duration: 1.8, repeat: Infinity, repeatType: 'reverse' as const }
        : { duration: 2.4, repeat: Infinity, ease: 'easeInOut' as const };

  return (
    <motion.div
      data-house-walking={walking ? 'true' : undefined}
      animate={bodyMotion}
      transition={bodyTransition}
      style={{ width: size, height }}
      className={`relative inline-flex shrink-0 items-end justify-center select-none ${className}`}
    >
      {/* Sombra elíptica dinâmica no piso */}
      <motion.div
        animate={walking ? { scaleX: [0.85, 1.05, 0.85], opacity: [0.4, 0.55, 0.4] } : undefined}
        transition={walking ? { duration: 0.34, repeat: Infinity } : undefined}
        className="pointer-events-none absolute bottom-0 left-1/2 h-2.5 w-[68%] -translate-x-1/2 rounded-full bg-slate-950/45 blur-[2px]"
      />

      {/* Aura discreta do equipamento equipado */}
      <div
        style={{
          background: `radial-gradient(circle, ${aura.glow} 0%, transparent 72%)`,
        }}
        className="pointer-events-none absolute inset-1 rounded-full"
      />

      {/* Poeira sutil nos passos durante a caminhada */}
      {walking && (
        <motion.span
          animate={{ opacity: [0.7, 0], scale: [0.6, 1.5], x: flipX ? [4, 16] : [-4, -16] }}
          transition={{ duration: 0.36, repeat: Infinity, ease: 'easeOut' }}
          className="pointer-events-none absolute bottom-1 h-2.5 w-2.5 rounded-full bg-amber-100/75 blur-[1px]"
        />
      )}

      {/* Sprite RGBA de corpo inteiro (estático ou spritesheet 4 quadros em movimento) */}
      <div
        style={{
          transform: flipX ? 'scaleX(-1)' : undefined,
          filter: `drop-shadow(0 4px 8px rgba(15, 23, 42, 0.42)) drop-shadow(0 0 6px ${aura.glow})`,
        }}
        className="relative z-10 h-full w-full overflow-hidden"
      >
        {walking && avatar?.walkImageUrl ? (
          <img
            src={avatar.walkImageUrl}
            alt={avatar.name}
            draggable={false}
            style={{ width: '400%', maxWidth: 'none' }}
            className="animate-sprite-walk-4 h-full object-contain object-left-bottom"
          />
        ) : (
          <img
            src={avatar?.imageUrl ?? '/cosmetics/avatars/av-astro.webp'}
            alt={avatar?.name ?? 'Avatar Anime'}
            draggable={false}
            className="h-full w-full object-contain object-bottom"
          />
        )}
      </div>

      {/* Insígnia do equipamento equipado posicionada no canto inferior sem cobrir o rosto/pés */}
      {outfit && (
        <div
          style={{
            width: badgeSize,
            height: badgeSize,
            borderColor: aura.ring,
          }}
          className="absolute -right-1 bottom-2 z-20 flex items-center justify-center rounded-full border-2 bg-slate-950/90 p-0.5 shadow-md"
        >
          <img
            src={outfit.imageUrl}
            alt={outfit.name}
            draggable={false}
            className="h-full w-full object-contain"
          />
        </div>
      )}

      {/* Balão anime ao reagir */}
      {mood === 'happy' && !walking && (
        <motion.div
          initial={{ opacity: 0, scale: 0.6, y: 4 }}
          animate={{ opacity: 1, scale: 1, y: -4 }}
          className="absolute -top-2 right-0 z-30 flex h-6 w-6 items-center justify-center rounded-full bg-amber-400 text-slate-950 shadow-md ring-2 ring-white"
        >
          <Sparkles className="h-3.5 w-3.5" />
        </motion.div>
      )}
    </motion.div>
  );
}

/**
 * Mascote / Pet ilustrado em alta definição com caminhada por spritesheet (gato/cão)
 * ou trote fluido para os demais companheiros.
 */
export function PetCompanion({
  petId,
  mood = 'idle',
  flipX = false,
  walking = false,
  size = 56,
  className = '',
}: PetCompanionProps) {
  const pet = getCosmeticById(petId);
  const hasWalkSheet = Boolean(pet?.walkImageUrl);

  const petMotion = walking
    ? hasWalkSheet
      ? { y: [0, -3, 0] }
      : { y: [0, -7, 0], rotate: [-4, 4, -4], scaleY: [0.95, 1.05, 0.95] }
    : mood === 'happy'
      ? { y: [0, -7, 0], rotate: [0, 5, -5, 0] }
      : mood === 'sad'
        ? { y: [0, 2, 1] }
        : { y: [0, -2, 0], scaleY: [1, 1.025, 1] };

  const petTransition = walking
    ? { duration: 0.34, repeat: Infinity, ease: 'easeInOut' as const }
    : { duration: mood === 'happy' ? 0.78 : 2.1, repeat: Infinity, ease: 'easeInOut' as const };

  return (
    <motion.div
      data-house-pet-walking={walking ? 'true' : undefined}
      animate={petMotion}
      transition={petTransition}
      style={{ width: size, height: size }}
      className={`relative inline-flex shrink-0 items-end justify-center select-none ${className}`}
    >
      <div className="pointer-events-none absolute bottom-0 left-1/2 h-2 w-[68%] -translate-x-1/2 rounded-full bg-slate-950/40 blur-[1.5px]" />
      {walking && (
        <motion.span
          animate={{ opacity: [0.65, 0], scale: [0.5, 1.4], x: flipX ? [4, 13] : [-4, -13] }}
          transition={{ duration: 0.36, repeat: Infinity, ease: 'easeOut' }}
          className="pointer-events-none absolute bottom-0.5 h-2 w-2 rounded-full bg-amber-100/75 blur-[1px]"
        />
      )}

      <div
        style={{
          transform: flipX ? 'scaleX(-1)' : undefined,
          filter: 'drop-shadow(0 3px 6px rgba(15, 23, 42, 0.4))',
        }}
        className="relative z-10 h-full w-full overflow-hidden"
      >
        {walking && pet?.walkImageUrl ? (
          <img
            src={pet.walkImageUrl}
            alt={pet.name}
            draggable={false}
            style={{ width: '400%', maxWidth: 'none' }}
            className="animate-sprite-walk-4 h-full object-contain object-left-bottom"
          />
        ) : (
          <img
            src={pet?.imageUrl ?? '/cosmetics/pets/pet-cat.webp'}
            alt={pet?.name ?? 'Pet'}
            draggable={false}
            className="h-full w-full object-contain object-bottom"
          />
        )}
      </div>
    </motion.div>
  );
}

/**
 * Cenário pintado estilo Visual Novel / Anime para a "Minha Casa"
 * com iluminação atmosférica sutil e partículas ambientais.
 */
export function HomeSceneBackdrop({
  compact = false,
  roomTheme = 'day',
  className = '',
}: HomeSceneBackdropProps) {
  const themeMeta = getHouseRoomTheme(roomTheme);
  // Evita conflito de especificidade/ordem no Tailwind quando quem chama passa `absolute inset-0`
  const positionClass = /\b(absolute|fixed|sticky)\b/.test(className) ? '' : 'relative';

  return (
    <div className={`pointer-events-none ${positionClass} h-full w-full overflow-hidden ${className}`}>
      <img
        src={themeMeta.bgUrl}
        alt={`Cenário ${themeMeta.name}`}
        className="h-full w-full object-cover object-center"
      />

      {/* Camada de iluminação atmosférica estilo anime */}
      {themeMeta.isNight ? (
        <>
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/50 via-transparent to-indigo-950/25" />
          {!compact && (
            <>
              <motion.span
                animate={{ opacity: [0.35, 0.9, 0.35], y: [0, -8, 0] }}
                transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut' }}
                className="absolute top-12 left-16 h-2 w-2 rounded-full bg-amber-300 blur-[1px]"
              />
              <motion.span
                animate={{ opacity: [0.25, 0.85, 0.25], y: [0, -10, 0] }}
                transition={{ duration: 4.1, repeat: Infinity, ease: 'easeInOut', delay: 0.8 }}
                className="absolute top-20 right-24 h-1.5 w-1.5 rounded-full bg-cyan-300 blur-[1px]"
              />
            </>
          )}
        </>
      ) : (
        <div className="absolute inset-0 bg-gradient-to-br from-amber-100/20 via-transparent to-slate-950/25" />
      )}
    </div>
  );
}
