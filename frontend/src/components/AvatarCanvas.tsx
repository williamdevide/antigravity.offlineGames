import { motion } from 'framer-motion';
import { Sparkles } from 'lucide-react';
import {
  getCosmeticById,
  getHouseRoomTheme,
  type HouseRoomThemeId,
} from '../data/cosmetics';
import type { HousePose } from '../utils/housePhysics';

export type CharacterMood = 'idle' | 'happy' | 'sad';

interface AvatarCharacterProps {
  avatarId: string;
  outfitId: string;
  mood?: CharacterMood;
  flipX?: boolean;
  walking?: boolean;
  pose?: HousePose;
  landingBounceKey?: number;
  heldPropEmoji?: string | null;
  reactionEmoji?: string | null;
  size?: number;
  className?: string;
}

interface PetCompanionProps {
  petId: string;
  mood?: CharacterMood;
  flipX?: boolean;
  walking?: boolean;
  pose?: HousePose;
  landingBounceKey?: number;
  heldPropEmoji?: string | null;
  reactionEmoji?: string | null;
  size?: number;
  className?: string;
}

interface HomeSceneBackdropProps {
  compact?: boolean;
  roomTheme?: HouseRoomThemeId;
  lampLit?: boolean;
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
 * Personagem de corpo inteiro com animação contínua de respiração, reação,
 * poses Toca World (em pé, sentado, erguido no ar) e spritesheet de caminhada.
 */
export function AvatarCharacter({
  avatarId,
  outfitId,
  mood = 'idle',
  flipX = false,
  walking = false,
  pose = 'standing',
  landingBounceKey = 0,
  heldPropEmoji = null,
  reactionEmoji = null,
  size = 84,
  className = '',
}: AvatarCharacterProps) {
  const avatar = getCosmeticById(avatarId);
  const outfit = getCosmeticById(outfitId);
  const aura = OUTFIT_AURA[outfitId] ?? OUTFIT_AURA['out-casual'];
  const height = Math.round(size * (400 / 320));
  const badgeSize = Math.max(18, Math.round(size * 0.28));

  const isPickedUp = pose === 'pickedUp';
  const isSitting = pose === 'sitting';

  const bodyMotion = isPickedUp
    ? { rotate: [-4, 4, -4], scaleY: 1.06, scaleX: 0.94, y: 0 }
    : isSitting
      ? { y: [4, 5.5, 4], scaleY: [0.92, 0.935, 0.92], scaleX: 1.03, rotate: 0 }
      : walking
        ? { y: [0, -3.5, 0], scaleY: [0.98, 1.03, 0.98], scaleX: 1, rotate: 0 }
        : mood === 'happy'
          ? { y: [0, -7, 0], rotate: [0, -2.5, 2.5, 0], scaleY: 1, scaleX: 1 }
          : mood === 'sad'
            ? { y: [0, 2, 1], scaleY: [1, 0.98, 1], scaleX: 1, rotate: 0 }
            : { y: [0, -1.5, 0], scaleY: [1, 1.022, 1], scaleX: 1, rotate: 0 };

  const bodyTransition = isPickedUp
    ? { duration: 0.55, repeat: Infinity, ease: 'easeInOut' as const }
    : isSitting
      ? { duration: 2.8, repeat: Infinity, ease: 'easeInOut' as const }
      : walking
        ? { duration: 0.34, repeat: Infinity, ease: 'easeInOut' as const }
        : mood === 'happy'
          ? { duration: 0.78, repeat: Infinity, ease: 'easeInOut' as const }
          : mood === 'sad'
            ? { duration: 1.8, repeat: Infinity, repeatType: 'reverse' as const }
            : { duration: 2.4, repeat: Infinity, ease: 'easeInOut' as const };

  return (
    <motion.div
      data-house-walking={walking ? 'true' : undefined}
      data-house-pose={pose}
      animate={bodyMotion}
      transition={bodyTransition}
      style={{ width: size, height, transformOrigin: isPickedUp ? '50% 15%' : '50% 100%' }}
      className={`relative inline-flex shrink-0 items-end justify-center select-none ${className}`}
    >
      {/* Sombra elíptica dinâmica no piso (oculta quando erguido — sombra projetada fica no chão!) */}
      {!isPickedUp && (
        <motion.div
          animate={walking ? { scaleX: [0.85, 1.05, 0.85], opacity: [0.4, 0.55, 0.4] } : undefined}
          transition={walking ? { duration: 0.34, repeat: Infinity } : undefined}
          className={`pointer-events-none absolute bottom-0 left-1/2 h-2.5 -translate-x-1/2 rounded-full bg-slate-950/45 blur-[2px] ${
            isSitting ? 'w-[76%] opacity-35' : 'w-[68%]'
          }`}
        />
      )}

      {/* Aura discreta do equipamento equipado */}
      <div
        style={{
          background: `radial-gradient(circle, ${aura.glow} 0%, transparent 72%)`,
        }}
        className="pointer-events-none absolute inset-1 rounded-full"
      />

      {/* Poeira sutil nos passos durante a caminhada */}
      {walking && !isPickedUp && (
        <motion.span
          animate={{ opacity: [0.7, 0], scale: [0.6, 1.5], x: flipX ? [4, 16] : [-4, -16] }}
          transition={{ duration: 0.36, repeat: Infinity, ease: 'easeOut' }}
          className="pointer-events-none absolute bottom-1 h-2.5 w-2.5 rounded-full bg-amber-100/75 blur-[1px]"
        />
      )}

      {/* Camada de squash & stretch ao aterrissar */}
      <motion.div
        key={`av-land-${landingBounceKey}`}
        initial={
          landingBounceKey > 0
            ? { scaleX: 1.18, scaleY: 0.82 }
            : false
        }
        animate={{ scaleX: 1, scaleY: 1 }}
        transition={{ type: 'spring', stiffness: 460, damping: 18 }}
        style={{ transformOrigin: '50% 100%' }}
        className="relative z-10 h-full w-full"
      >
        {/* Sprite RGBA de corpo inteiro (estático ou spritesheet 4 quadros em movimento) */}
        <div
          style={{
            transform: flipX ? 'scaleX(-1)' : undefined,
            filter: `drop-shadow(0 4px 8px rgba(15, 23, 42, 0.42)) drop-shadow(0 0 6px ${aura.glow})`,
          }}
          className="relative h-full w-full overflow-hidden"
        >
          {walking && !isPickedUp && !isSitting && avatar?.walkImageUrl ? (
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
      </motion.div>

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

      {/* Objeto segurado na mão (controle/bola/petisco) */}
      {heldPropEmoji && (
        <motion.div
          data-house-held-prop="avatar"
          initial={{ scale: 0.4, opacity: 0 }}
          animate={{ scale: [1, 1.12, 1], rotate: [-8, 8, -8], opacity: 1 }}
          transition={{ duration: 1.4, repeat: Infinity, ease: 'easeInOut' }}
          className={`pointer-events-none absolute top-[46%] z-30 flex h-7 w-7 items-center justify-center rounded-full border border-white/80 bg-white/90 text-base shadow-md ${
            flipX ? '-left-3' : '-right-3'
          }`}
        >
          <span role="img" aria-label="Item segurado">
            {heldPropEmoji}
          </span>
        </motion.div>
      )}

      {/* Balão estilo Toca World com emoção/reação acima da cabeça */}
      {reactionEmoji ? (
        <motion.div
          key={`av-react-${reactionEmoji}`}
          data-house-reaction="avatar"
          initial={{ opacity: 0, scale: 0.4, y: 8 }}
          animate={{ opacity: 1, scale: [1.12, 1], y: -6 }}
          transition={{ type: 'spring', stiffness: 420, damping: 20 }}
          className="pointer-events-none absolute -top-7 left-1/2 z-40 flex h-8 min-w-8 -translate-x-1/2 items-center justify-center rounded-2xl border-2 border-amber-300 bg-white px-2 text-sm shadow-lg"
        >
          <span>{reactionEmoji}</span>
          <span className="absolute -bottom-1.5 left-1/2 h-2.5 w-2.5 -translate-x-1/2 rotate-45 border-r-2 border-b-2 border-amber-300 bg-white" />
        </motion.div>
      ) : (
        mood === 'happy' &&
        !walking &&
        !isPickedUp && (
          <motion.div
            initial={{ opacity: 0, scale: 0.6, y: 4 }}
            animate={{ opacity: 1, scale: 1, y: -4 }}
            className="absolute -top-2 right-0 z-30 flex h-6 w-6 items-center justify-center rounded-full bg-amber-400 text-slate-950 shadow-md ring-2 ring-white"
          >
            <Sparkles className="h-3.5 w-3.5" />
          </motion.div>
        )
      )}
    </motion.div>
  );
}

/**
 * Mascote / Pet ilustrado em alta definição com caminhada por spritesheet (gato/cão),
 * poses Toca World e reações fofas.
 */
export function PetCompanion({
  petId,
  mood = 'idle',
  flipX = false,
  walking = false,
  pose = 'standing',
  landingBounceKey = 0,
  heldPropEmoji = null,
  reactionEmoji = null,
  size = 56,
  className = '',
}: PetCompanionProps) {
  const pet = getCosmeticById(petId);
  const hasWalkSheet = Boolean(pet?.walkImageUrl);
  const isPickedUp = pose === 'pickedUp';
  const isSitting = pose === 'sitting';

  const petMotion = isPickedUp
    ? { rotate: [-4, 4, -4], scaleY: 1.06, scaleX: 0.94, y: 0 }
    : isSitting
      ? { y: [4, 5, 4], scaleY: [0.92, 0.94, 0.92], scaleX: 1.04, rotate: 0 }
      : walking
        ? hasWalkSheet
          ? { y: [0, -3, 0], rotate: 0, scaleY: 1, scaleX: 1 }
          : { y: [0, -7, 0], rotate: [-4, 4, -4], scaleY: [0.95, 1.05, 0.95], scaleX: 1 }
        : mood === 'happy'
          ? { y: [0, -7, 0], rotate: [0, 5, -5, 0], scaleY: 1, scaleX: 1 }
          : mood === 'sad'
            ? { y: [0, 2, 1], rotate: 0, scaleY: 1, scaleX: 1 }
            : { y: [0, -2, 0], scaleY: [1, 1.025, 1], scaleX: 1, rotate: 0 };

  const petTransition = isPickedUp
    ? { duration: 0.5, repeat: Infinity, ease: 'easeInOut' as const }
    : isSitting
      ? { duration: 2.6, repeat: Infinity, ease: 'easeInOut' as const }
      : walking
        ? { duration: 0.34, repeat: Infinity, ease: 'easeInOut' as const }
        : { duration: mood === 'happy' ? 0.78 : 2.1, repeat: Infinity, ease: 'easeInOut' as const };

  return (
    <motion.div
      data-house-pet-walking={walking ? 'true' : undefined}
      data-house-pose={pose}
      animate={petMotion}
      transition={petTransition}
      style={{ width: size, height: size, transformOrigin: isPickedUp ? '50% 15%' : '50% 100%' }}
      className={`relative inline-flex shrink-0 items-end justify-center select-none ${className}`}
    >
      {!isPickedUp && (
        <div
          className={`pointer-events-none absolute bottom-0 left-1/2 h-2 -translate-x-1/2 rounded-full bg-slate-950/40 blur-[1.5px] ${
            isSitting ? 'w-[76%] opacity-35' : 'w-[68%]'
          }`}
        />
      )}
      {walking && !isPickedUp && (
        <motion.span
          animate={{ opacity: [0.65, 0], scale: [0.5, 1.4], x: flipX ? [4, 13] : [-4, -13] }}
          transition={{ duration: 0.36, repeat: Infinity, ease: 'easeOut' }}
          className="pointer-events-none absolute bottom-0.5 h-2 w-2 rounded-full bg-amber-100/75 blur-[1px]"
        />
      )}

      <motion.div
        key={`pet-land-${landingBounceKey}`}
        initial={
          landingBounceKey > 0
            ? { scaleX: 1.2, scaleY: 0.8 }
            : false
        }
        animate={{ scaleX: 1, scaleY: 1 }}
        transition={{ type: 'spring', stiffness: 460, damping: 18 }}
        style={{ transformOrigin: '50% 100%' }}
        className="relative z-10 h-full w-full"
      >
        <div
          style={{
            transform: flipX ? 'scaleX(-1)' : undefined,
            filter: 'drop-shadow(0 3px 6px rgba(15, 23, 42, 0.4))',
          }}
          className="relative h-full w-full overflow-hidden"
        >
          {walking && !isPickedUp && !isSitting && pet?.walkImageUrl ? (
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

      {/* Item segurado na boca/pata */}
      {heldPropEmoji && (
        <motion.div
          data-house-held-prop="pet"
          initial={{ scale: 0.4, opacity: 0 }}
          animate={{ scale: [1, 1.15, 1], rotate: [-10, 10, -10], opacity: 1 }}
          transition={{ duration: 1.2, repeat: Infinity, ease: 'easeInOut' }}
          className={`pointer-events-none absolute top-[44%] z-30 flex h-6 w-6 items-center justify-center rounded-full border border-white/80 bg-white/90 text-sm shadow-md ${
            flipX ? '-left-2.5' : '-right-2.5'
          }`}
        >
          <span role="img" aria-label="Item do Pet">
            {heldPropEmoji}
          </span>
        </motion.div>
      )}

      {/* Balão de reação estilo Toca World */}
      {reactionEmoji && (
        <motion.div
          key={`pet-react-${reactionEmoji}`}
          data-house-reaction="pet"
          initial={{ opacity: 0, scale: 0.4, y: 8 }}
          animate={{ opacity: 1, scale: [1.14, 1], y: -6 }}
          transition={{ type: 'spring', stiffness: 420, damping: 20 }}
          className="pointer-events-none absolute -top-7 left-1/2 z-40 flex h-7 min-w-7 -translate-x-1/2 items-center justify-center rounded-2xl border-2 border-sky-300 bg-white px-1.5 text-xs shadow-lg"
        >
          <span>{reactionEmoji}</span>
          <span className="absolute -bottom-1.5 left-1/2 h-2 w-2 -translate-x-1/2 rotate-45 border-r-2 border-b-2 border-sky-300 bg-white" />
        </motion.div>
      )}
    </motion.div>
  );
}

interface RoomSurfacePalette {
  wallBg: string;
  wallPattern: string;
  windowFrame: string;
  windowSill: string;
  baseboardTop: string;
  baseboardBody: string;
  floorBg: string;
  floorPattern: string;
  floorGridSize: string;
}

const ROOM_SURFACE_PALETTES: Record<HouseRoomThemeId, RoomSurfacePalette> = {
  day: {
    wallBg: 'linear-gradient(180deg, #FFF7E6 0%, #FDECC8 100%)',
    wallPattern:
      'repeating-linear-gradient(90deg, rgba(245, 158, 11, 0.08) 0px, rgba(245, 158, 11, 0.08) 16px, transparent 16px, transparent 36px)',
    windowFrame: '#C2813C',
    windowSill: '#9A5F24',
    baseboardTop: '#FFFBF2',
    baseboardBody: '#D6B084',
    floorBg: 'linear-gradient(180deg, #D99B58 0%, #B87639 55%, #9B5E29 100%)',
    floorPattern:
      'repeating-linear-gradient(180deg, rgba(92,46,14,0.22) 0px, rgba(92,46,14,0.22) 1.5px, transparent 1.5px, transparent 14px), repeating-linear-gradient(90deg, rgba(92,46,14,0.14) 0px, rgba(92,46,14,0.14) 1px, transparent 1px, transparent 52px)',
    floorGridSize: '52px 14px',
  },
  night: {
    wallBg: 'linear-gradient(180deg, #1E1B4B 0%, #2E2866 65%, #312E81 100%)',
    wallPattern:
      'radial-gradient(rgba(199, 210, 254, 0.16) 1.2px, transparent 1.2px)',
    windowFrame: '#475569',
    windowSill: '#334155',
    baseboardTop: '#64748B',
    baseboardBody: '#1E293B',
    floorBg: 'linear-gradient(180deg, #4B3832 0%, #362622 60%, #261A17 100%)',
    floorPattern:
      'repeating-linear-gradient(180deg, rgba(15,10,8,0.34) 0px, rgba(15,10,8,0.34) 1.5px, transparent 1.5px, transparent 14px), repeating-linear-gradient(90deg, rgba(15,10,8,0.2) 0px, rgba(15,10,8,0.2) 1px, transparent 1px, transparent 48px)',
    floorGridSize: '48px 14px',
  },
  kitchen: {
    wallBg: 'linear-gradient(180deg, #FFF5EB 0%, #FED7AA 100%)',
    wallPattern:
      'repeating-linear-gradient(0deg, rgba(234, 88, 12, 0.08) 0px, rgba(234, 88, 12, 0.08) 1px, transparent 1px, transparent 18px), repeating-linear-gradient(90deg, rgba(234, 88, 12, 0.08) 0px, rgba(234, 88, 12, 0.08) 1px, transparent 1px, transparent 24px)',
    windowFrame: '#B45309',
    windowSill: '#92400E',
    baseboardTop: '#FFFBEB',
    baseboardBody: '#CBD5E1',
    floorBg: 'linear-gradient(180deg, #F8FAFC 0%, #E2E8F0 100%)',
    floorPattern:
      'repeating-conic-gradient(rgba(234, 88, 12, 0.22) 0% 25%, rgba(255, 251, 235, 0.78) 0% 50%)',
    floorGridSize: '28px 18px',
  },
  garden: {
    wallBg: 'linear-gradient(180deg, #DCFCE7 0%, #BBF7D0 60%, #A7F3D0 100%)',
    wallPattern:
      'repeating-linear-gradient(90deg, rgba(16, 185, 129, 0.1) 0px, rgba(16, 185, 129, 0.1) 18px, transparent 18px, transparent 36px)',
    windowFrame: '#15803D',
    windowSill: '#166534',
    baseboardTop: '#ECFCCB',
    baseboardBody: '#86EFAC',
    floorBg: 'linear-gradient(180deg, #4ADE80 0%, #22C55E 52%, #16A34A 100%)',
    floorPattern:
      'repeating-linear-gradient(180deg, rgba(21, 128, 61, 0.2) 0px, rgba(21, 128, 61, 0.2) 2px, transparent 2px, transparent 13px), radial-gradient(rgba(254, 240, 138, 0.35) 1.5px, transparent 1.5px)',
    floorGridSize: '34px 14px',
  },
};

/**
 * Cenário 2.5D estilo Toca World:
 * - Parede superior (0%–65%) com papel de parede temático e janela panorâmica emoldurada
 * - Rodapé nítido (65%–68%)
 * - Piso plano texturizado (68%–100%) onde móveis e personagens realmente pisam
 */
export function HomeSceneBackdrop({
  compact = false,
  roomTheme = 'day',
  lampLit = true,
  className = '',
}: HomeSceneBackdropProps) {
  const themeMeta = getHouseRoomTheme(roomTheme);
  const palette = ROOM_SURFACE_PALETTES[roomTheme] ?? ROOM_SURFACE_PALETTES.day;
  const positionClass = /\b(absolute|fixed|sticky)\b/.test(className) ? '' : 'relative';

  if (compact) {
    return (
      <div className={`pointer-events-none ${positionClass} h-full w-full overflow-hidden ${className}`}>
        <img
          src={themeMeta.bgUrl}
          alt={`Cenário ${themeMeta.name}`}
          className="h-full w-full object-cover object-center"
        />
        <div
          className={`absolute inset-0 ${
            themeMeta.isNight
              ? 'bg-gradient-to-t from-slate-950/50 via-transparent to-indigo-950/25'
              : 'bg-gradient-to-br from-amber-100/20 via-transparent to-slate-950/25'
          }`}
        />
      </div>
    );
  }

  return (
    <div
      data-house-backdrop-25d="true"
      data-house-lamp-lit={lampLit ? 'true' : 'false'}
      className={`pointer-events-none ${positionClass} h-full w-full overflow-hidden ${className}`}
    >
      {/* 1. Parede superior (0% – 65%) */}
      <div
        style={{
          backgroundImage: `${palette.wallPattern}, ${palette.wallBg}`,
          backgroundSize: roomTheme === 'night' ? '18px 18px, 100% 100%' : 'auto, 100% 100%',
        }}
        className="absolute inset-x-0 top-0 h-[65%]"
      >
        {/* Sombra sutil do teto */}
        <div className="absolute inset-x-0 top-0 h-5 bg-gradient-to-b from-slate-950/20 to-transparent" />

        {/* Janela panorâmica emoldurada exibindo a vista .webp do tema escolhido */}
        <div
          style={{ borderColor: palette.windowFrame }}
          className="absolute top-[13%] left-1/2 h-[66%] w-[44%] -translate-x-1/2 overflow-hidden rounded-xl border-[5px] bg-slate-900 shadow-[inset_0_3px_10px_rgba(15,23,42,0.45),0_4px_10px_rgba(15,23,42,0.22)]"
        >
          <img
            src={themeMeta.bgUrl}
            alt={`Vista ${themeMeta.name}`}
            draggable={false}
            className="h-full w-full scale-105 object-cover object-center"
          />
          {/* Travessa central da janela + reflexo de vidro */}
          <div
            style={{ backgroundColor: palette.windowFrame }}
            className="absolute inset-y-0 left-1/2 w-1 -translate-x-1/2 opacity-90"
          />
          <div
            style={{ backgroundColor: palette.windowFrame }}
            className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 opacity-85"
          />
          <div className="absolute inset-0 bg-gradient-to-br from-white/22 via-transparent to-slate-950/18" />
        </div>

        {/* Peitoril da janela com profundidade */}
        <div
          style={{ backgroundColor: palette.windowSill }}
          className="absolute top-[78%] left-1/2 h-2 w-[48%] -translate-x-1/2 rounded-full shadow-sm"
        />
      </div>

      {/* 2. Rodapé nítido (65% – 68%) */}
      <div
        style={{ backgroundColor: palette.baseboardBody }}
        className="absolute inset-x-0 top-[65%] h-[3.2%] shadow-[0_2px_4px_rgba(15,23,42,0.28)]"
      >
        <div
          style={{ backgroundColor: palette.baseboardTop }}
          className="h-[35%] w-full opacity-90"
        />
      </div>

      {/* 3. Piso plano texturizado (68% – 100%) */}
      <div
        data-house-floor="true"
        style={{
          backgroundImage: `${palette.floorPattern}, ${palette.floorBg}`,
          backgroundSize: `${palette.floorGridSize}, 100% 100%`,
        }}
        className="absolute inset-x-0 top-[68%] bottom-0"
      >
        {/* Sombra de contato junto ao rodapé para leitura 2.5D imediata */}
        <div className="absolute inset-x-0 top-0 h-3 bg-gradient-to-b from-slate-950/28 to-transparent" />
        {/* Vinheta suave na borda frontal do piso */}
        <div className="absolute inset-x-0 bottom-0 h-4 bg-gradient-to-t from-slate-950/22 to-transparent" />
      </div>

      {/* Partículas mágicas no tema Noite */}
      {themeMeta.isNight && (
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

      {/* Camada de iluminação ambiente vinculada à luminária */}
      {lampLit ? (
        <div
          style={{
            background: themeMeta.isNight
              ? 'radial-gradient(ellipse 68% 62% at 68% 22%, rgba(253, 224, 71, 0.24) 0%, rgba(251, 191, 36, 0.08) 48%, rgba(15, 23, 42, 0.16) 100%)'
              : 'radial-gradient(ellipse 65% 58% at 68% 20%, rgba(254, 243, 199, 0.22) 0%, transparent 65%)',
          }}
          className="absolute inset-0 transition-opacity duration-300"
        />
      ) : (
        <div
          className={`absolute inset-0 transition-opacity duration-300 ${
            themeMeta.isNight
              ? 'bg-indigo-950/55'
              : 'bg-slate-900/24'
          }`}
        />
      )}
    </div>
  );
}
