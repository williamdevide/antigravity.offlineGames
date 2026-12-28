import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeftRight,
  Check,
  Home,
  Palette,
  RotateCcw,
  Shirt,
  ShoppingBag,
  Sparkles,
  Star,
  User,
  X,
} from 'lucide-react';
import {
  AVATAR_ITEMS,
  HOUSE_ROOM_THEMES,
  OUTFIT_ITEMS,
  PET_ITEMS,
  getCosmeticById,
  type CosmeticCategory,
  type CosmeticItem,
  type CosmeticRarity,
} from '../data/cosmetics';
import { getAvailableStars, useGameStore } from '../store/useGameStore';
import { audioEngine } from '../utils/audio';
import { triggerHaptic } from '../utils/haptics';
import { AvatarCharacter, HomeSceneBackdrop, PetCompanion } from './AvatarCanvas';

interface HouseShopModalProps {
  open: boolean;
  initialTab: 'house' | 'shop';
  onClose: () => void;
  embedded?: boolean;
  onTabChange?: (tab: 'house' | 'shop') => void;
}

const CATEGORY_TABS: readonly {
  id: CosmeticCategory;
  label: string;
  items: readonly CosmeticItem[];
}[] = [
  { id: 'avatar', label: 'Avatares', items: AVATAR_ITEMS },
  { id: 'outfit', label: 'Equipar', items: OUTFIT_ITEMS },
  { id: 'pet', label: 'Pets', items: PET_ITEMS },
];

const RARITY_BADGE: Record<CosmeticRarity, { label: string; cls: string }> = {
  comum: { label: 'Comum', cls: 'bg-slate-200 text-slate-900 dark:bg-slate-700 dark:text-slate-100' },
  raro: { label: 'Raro', cls: 'bg-sky-100 text-sky-900 dark:bg-sky-900/80 dark:text-sky-100' },
  epico: { label: 'Épico', cls: 'bg-violet-100 text-violet-900 dark:bg-violet-900/80 dark:text-violet-100' },
  lendario: { label: 'Lendário', cls: 'bg-amber-200 text-amber-950 dark:bg-amber-500/35 dark:text-amber-100' },
};

/**
 * Tela/Modal de personalização "Minha Casa" (palco anime com 4 cenários + guarda-roupa visual)
 * e "Loja de Brindes" por estrelas. Suporta modo `embedded` para as abas nativas Casa/Loja.
 */
export function HouseShopModal({
  open,
  initialTab,
  onClose,
  embedded = false,
  onTabChange,
}: HouseShopModalProps) {
  const {
    progress,
    bonusStars,
    spentStars,
    lostStars,
    unlockedItems,
    equippedAvatarId,
    equippedOutfitId,
    equippedPetId,
    houseAvatarPos,
    housePetPos,
    houseRoomTheme,
    buyCosmetic,
    equipCosmetic,
    setHouseAvatarPos,
    setHousePetPos,
    setHouseRoomTheme,
    resetHousePositions,
  } = useGameStore();

  const [activeTab, setActiveTab] = useState<'house' | 'shop'>(initialTab);
  const [shopCategory, setShopCategory] = useState<CosmeticCategory>('avatar');
  const [selectedActor, setSelectedActor] = useState<'avatar' | 'pet'>('avatar');
  const [stageHappy, setStageHappy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [avatarWalk, setAvatarWalk] = useState<{ active: boolean; duration: number }>({
    active: false,
    duration: 0.55,
  });
  const [petWalk, setPetWalk] = useState<{ active: boolean; duration: number }>({
    active: false,
    duration: 0.55,
  });
  const [isDraggingActor, setIsDraggingActor] = useState(false);
  const [waypoint, setWaypoint] = useState<{
    id: number;
    x: number;
    y: number;
    actor: 'avatar' | 'pet';
  } | null>(null);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const avatarWalkTimerRef = useRef<number | null>(null);
  const petWalkTimerRef = useRef<number | null>(null);
  const waypointTimerRef = useRef<number | null>(null);
  const waypointSeqRef = useRef(0);
  const dragActorRef = useRef<{
    actor: 'avatar' | 'pet';
    startClientX: number;
    startClientY: number;
    hasMoved: boolean;
  } | null>(null);
  const suppressStageClickRef = useRef(0);

  const clearMotionTimers = () => {
    if (avatarWalkTimerRef.current !== null) {
      window.clearTimeout(avatarWalkTimerRef.current);
      avatarWalkTimerRef.current = null;
    }
    if (petWalkTimerRef.current !== null) {
      window.clearTimeout(petWalkTimerRef.current);
      petWalkTimerRef.current = null;
    }
    if (waypointTimerRef.current !== null) {
      window.clearTimeout(waypointTimerRef.current);
      waypointTimerRef.current = null;
    }
  };

  useEffect(() => () => clearMotionTimers(), []);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (open) {
      setActiveTab(initialTab);
      setFeedback(null);
    } else {
      clearMotionTimers();
      setAvatarWalk((w) => ({ ...w, active: false }));
      setPetWalk((w) => ({ ...w, active: false }));
      setWaypoint(null);
      setIsDraggingActor(false);
    }
  }, [open, initialTab]);

  useEffect(() => {
    if (!feedback) return;
    const t = window.setTimeout(() => setFeedback(null), 2200);
    return () => window.clearTimeout(t);
  }, [feedback]);

  useEffect(() => {
    if (!stageHappy) return;
    const t = window.setTimeout(() => setStageHappy(false), 1300);
    return () => window.clearTimeout(t);
  }, [stageHappy]);

  useEffect(() => {
    if (selectedActor === 'pet' && !equippedPetId) {
      setSelectedActor('avatar');
    }
  }, [equippedPetId, selectedActor]);

  const handleTabSwitch = (nextTab: 'house' | 'shop') => {
    setActiveTab(nextTab);
    onTabChange?.(nextTab);
  };

  const toStageCoords = (clientX: number, clientY: number) => {
    const el = stageRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const xPct = ((clientX - rect.left) / rect.width) * 100;
    const yPct = ((clientY - rect.top) / rect.height) * 100;
    return {
      x: Math.max(12, Math.min(88, Math.round(xPct * 10) / 10)),
      y: Math.max(54, Math.min(92, Math.round(yPct * 10) / 10)),
    };
  };

  const moveActorTo = (actor: 'avatar' | 'pet', x: number, y: number, flipX?: boolean) => {
    if (actor === 'avatar') {
      setHouseAvatarPos(flipX === undefined ? { x, y } : { x, y, flipX });
    } else if (equippedPetId) {
      setHousePetPos(flipX === undefined ? { x, y } : { x, y, flipX });
    }
  };

  const handleStageClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (performance.now() < suppressStageClickRef.current) return;
    const coords = toStageCoords(e.clientX, e.clientY);
    if (!coords) return;

    const activeTarget: 'avatar' | 'pet' =
      selectedActor === 'pet' && equippedPetId ? 'pet' : 'avatar';
    const currentPos = activeTarget === 'avatar' ? houseAvatarPos : housePetPos;
    const dx = coords.x - currentPos.x;
    const dy = coords.y - currentPos.y;
    const dist = Math.hypot(dx, dy);
    const durationSec = Math.max(0.38, Math.min(1.35, dist / 38));
    const nextFlip = Math.abs(dx) > 2.5 ? dx < 0 : currentPos.flipX;

    waypointSeqRef.current += 1;
    setWaypoint({
      id: waypointSeqRef.current,
      x: coords.x,
      y: coords.y,
      actor: activeTarget,
    });
    if (waypointTimerRef.current !== null) window.clearTimeout(waypointTimerRef.current);
    waypointTimerRef.current = window.setTimeout(() => {
      waypointTimerRef.current = null;
      setWaypoint(null);
    }, Math.round(durationSec * 1000) + 180);

    if (activeTarget === 'avatar') {
      if (avatarWalkTimerRef.current !== null) window.clearTimeout(avatarWalkTimerRef.current);
      setAvatarWalk({ active: dist >= 1.5, duration: durationSec });
      avatarWalkTimerRef.current = window.setTimeout(() => {
        avatarWalkTimerRef.current = null;
        setAvatarWalk((prev) => ({ ...prev, active: false }));
        setStageHappy(true);
      }, Math.round(durationSec * 1000));
    } else {
      if (petWalkTimerRef.current !== null) window.clearTimeout(petWalkTimerRef.current);
      setPetWalk({ active: dist >= 1.5, duration: durationSec });
      petWalkTimerRef.current = window.setTimeout(() => {
        petWalkTimerRef.current = null;
        setPetWalk((prev) => ({ ...prev, active: false }));
        setStageHappy(true);
      }, Math.round(durationSec * 1000));
    }

    moveActorTo(activeTarget, coords.x, coords.y, nextFlip);
    audioEngine.playSlide();
    triggerHaptic(12);
  };

  const handleActorPointerDown = (
    e: React.PointerEvent<HTMLDivElement>,
    actor: 'avatar' | 'pet',
  ) => {
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    setSelectedActor(actor);
    dragActorRef.current = {
      actor,
      startClientX: e.clientX,
      startClientY: e.clientY,
      hasMoved: false,
    };
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragActorRef.current;
    if (!drag) return;
    const dist = Math.hypot(e.clientX - drag.startClientX, e.clientY - drag.startClientY);
    if (!drag.hasMoved && dist < 6) return;
    drag.hasMoved = true;
    setIsDraggingActor(true);

    const coords = toStageCoords(e.clientX, e.clientY);
    if (!coords) return;
    const dxClient = e.clientX - drag.startClientX;
    const nextFlip = Math.abs(dxClient) > 10 ? dxClient < 0 : undefined;
    moveActorTo(drag.actor, coords.x, coords.y, nextFlip);
  };

  const handleStagePointerUp = () => {
    const drag = dragActorRef.current;
    dragActorRef.current = null;
    setIsDraggingActor(false);
    if (!drag) return;
    suppressStageClickRef.current = performance.now() + 140;
    if (drag.hasMoved) {
      audioEngine.playCardPlace();
      triggerHaptic(10);
      setStageHappy(true);
    } else {
      audioEngine.playTap();
      setStageHappy(true);
      setFeedback(
        drag.actor === 'pet'
          ? 'Pet selecionado — toque em um ponto da casa!'
          : 'Avatar selecionado — toque em um ponto da casa!',
      );
    }
  };

  const availableStars = getAvailableStars(progress, spentStars, lostStars, bonusStars);
  const avatarItem = getCosmeticById(equippedAvatarId);
  const outfitItem = getCosmeticById(equippedOutfitId);
  const petItem = getCosmeticById(equippedPetId);

  const unlockedAvatars = AVATAR_ITEMS.filter((i) => unlockedItems.includes(i.id));
  const unlockedOutfits = OUTFIT_ITEMS.filter((i) => unlockedItems.includes(i.id));
  const unlockedPets = PET_ITEMS.filter((i) => unlockedItems.includes(i.id));

  const activeShopItems =
    CATEGORY_TABS.find((tab) => tab.id === shopCategory)?.items ?? AVATAR_ITEMS;

  const isEquipped = (item: CosmeticItem): boolean => {
    if (item.category === 'avatar') return equippedAvatarId === item.id;
    if (item.category === 'outfit') return equippedOutfitId === item.id;
    return equippedPetId === item.id;
  };

  const handleBuy = (item: CosmeticItem) => {
    const res = buyCosmetic(item.id);
    if (res.ok) {
      audioEngine.playPurchase();
      triggerHaptic([20, 30, 40]);
      setStageHappy(true);
      setFeedback(`${item.name} desbloqueado e equipado!`);
    } else if (res.reason === 'insufficient_stars') {
      audioEngine.playError();
      triggerHaptic(20);
      setFeedback(`Faltam ${item.cost - availableStars} estrelas para ${item.name}.`);
    }
  };

  const handleEquip = (category: CosmeticCategory, itemId: string | null, label: string) => {
    equipCosmetic(category, itemId);
    audioEngine.playEquip();
    triggerHaptic(12);
    setStageHappy(true);
    setFeedback(`${label} na Minha Casa!`);
  };

  const innerContent = (
    <>
      {/* Cabeçalho */}
      <div
        className={`milkfed-card shrink-0 border-b px-4 ${
          embedded ? 'pt-safe pb-2.5' : 'py-3'
        }`}
      >
        <div
          className={`flex items-center justify-between gap-2 ${
            embedded ? 'mx-auto w-full max-w-md' : ''
          }`}
        >
          <div className="min-w-0">
            <h2 className="milkfed-text-primary text-lg leading-tight font-black uppercase">
              {embedded
                ? activeTab === 'house'
                  ? 'Minha Casa'
                  : 'Loja Anime'
                : 'Minha Casa & Loja'}
            </h2>
            <p className="milkfed-text-secondary text-xs font-semibold">
              {embedded && activeTab === 'shop'
                ? 'Troque suas estrelas por brindes exclusivos'
                : 'Personagens anime, equipamentos e cenários'}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div
              data-shop-balance="true"
              className="milkfed-muted flex items-center gap-1 rounded-full border px-3 py-1 font-mono text-xs font-black"
            >
              <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
              <span>{availableStars}</span>
            </div>

            {!embedded && (
              <button
                type="button"
                aria-label="Fechar minha casa e loja"
                onClick={() => {
                  audioEngine.playTap();
                  onClose();
                }}
                className="milkfed-elevated flex h-9 w-9 items-center justify-center rounded-xl border active:scale-95"
              >
                <X className="h-4.5 w-4.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Abas internas (no modal ou alternância rápida no modo embedded) */}
      <div className="milkfed-muted shrink-0 border-b p-1.5">
        <div
          className={`grid grid-cols-2 gap-1.5 ${
            embedded ? 'mx-auto w-full max-w-md' : ''
          }`}
        >
          <button
            type="button"
            data-tab-house="true"
            onClick={() => {
              audioEngine.playTap();
              triggerHaptic(6);
              handleTabSwitch('house');
            }}
            className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-2xl py-2 text-sm font-black transition-all ${
              activeTab === 'house'
                ? 'bg-[var(--text-primary)] text-[var(--surface-bg)] shadow-xs'
                : 'milkfed-text-secondary'
            }`}
          >
            <Home className="h-4 w-4" />
            <span>Minha Casa</span>
          </button>

          <button
            type="button"
            data-tab-shop="true"
            onClick={() => {
              audioEngine.playTap();
              triggerHaptic(6);
              handleTabSwitch('shop');
            }}
            className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-2xl py-2 text-sm font-black transition-all ${
              activeTab === 'shop'
                ? 'bg-[var(--text-primary)] text-[var(--surface-bg)] shadow-xs'
                : 'milkfed-text-secondary'
            }`}
          >
            <ShoppingBag className="h-4 w-4" />
            <span>Loja Anime</span>
          </button>
        </div>
      </div>

      {/* Banner discreto de feedback */}
      {feedback && (
        <div className={`shrink-0 px-3.5 pt-2.5 ${embedded ? 'mx-auto w-full max-w-md' : ''}`}>
          <div className="milkfed-elevated rounded-xl border border-[var(--accent-primary)]/40 px-3 py-1.5 text-center text-xs font-extrabold text-[var(--accent-strong)] shadow-2xs">
            {feedback}
          </div>
        </div>
      )}

      {/* Conteúdo rolável */}
      <div className={`min-h-0 flex-1 overflow-y-auto p-3.5 ${embedded ? 'pb-8' : ''}`}>
        <div className={embedded ? 'mx-auto w-full max-w-md' : ''}>
          {activeTab === 'house' ? (
            <div className="flex flex-col gap-3">
              {/* Palco interativo emoldurado com textura real de madeira Polyhaven CC0 */}
              <div
                style={{ backgroundImage: 'url(/textures/wood-frame.webp)', backgroundSize: '180px' }}
                className="rounded-3xl p-1.5 shadow-lg"
              >
                <div
                  ref={stageRef}
                  data-house-stage="true"
                  onClick={handleStageClick}
                  onPointerMove={handleStagePointerMove}
                  onPointerUp={handleStagePointerUp}
                  onPointerCancel={handleStagePointerUp}
                  className="relative h-64 w-full touch-none overflow-hidden rounded-[1.25rem] border border-white/25 bg-slate-900 select-none sm:h-72"
                >
                  <HomeSceneBackdrop roomTheme={houseRoomTheme} />

                  <div className="pointer-events-none absolute top-2.5 left-2.5 z-20 inline-flex items-center gap-1 rounded-full bg-slate-950/75 px-2.5 py-1 text-[11px] font-extrabold text-amber-300 backdrop-blur-xs">
                    <Sparkles className="h-3 w-3 shrink-0" />
                    <span>
                      {selectedActor === 'pet' && equippedPetId
                        ? 'Pet ativo • toque no chão para andar'
                        : 'Avatar ativo • toque no chão para andar'}
                    </span>
                  </div>

                  {/* Marcador animado no chão indicando o ponto de destino */}
                  {waypoint && (
                    <motion.div
                      key={waypoint.id}
                      data-house-waypoint="true"
                      style={{ left: `${waypoint.x}%`, top: `${waypoint.y}%` }}
                      initial={{ scale: 0.4, opacity: 0.95 }}
                      animate={{ scale: [0.6, 1.35, 1.05], opacity: [0.95, 0.85, 0] }}
                      transition={{ duration: 0.65, ease: 'easeOut' }}
                      className={`pointer-events-none absolute z-15 h-7 w-11 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 ${
                        waypoint.actor === 'pet'
                          ? 'border-sky-300 bg-sky-400/25'
                          : 'border-amber-300 bg-amber-400/25'
                      }`}
                    />
                  )}

                  {/* Avatar de corpo inteiro com caminhada fluida */}
                  <motion.div
                    data-house-actor="avatar"
                    animate={{
                      left: `${houseAvatarPos.x}%`,
                      top: `${houseAvatarPos.y}%`,
                      scale: 0.86 + ((houseAvatarPos.y - 54) / 38) * 0.18,
                    }}
                    transition={
                      isDraggingActor
                        ? { duration: 0.05 }
                        : {
                            type: 'tween',
                            duration: avatarWalk.duration,
                            ease: [0.22, 1, 0.36, 1],
                          }
                    }
                    style={{ zIndex: Math.round(houseAvatarPos.y) }}
                    onPointerDown={(e) => handleActorPointerDown(e, 'avatar')}
                    className="absolute -translate-x-1/2 -translate-y-full cursor-pointer active:cursor-grabbing"
                  >
                    {selectedActor === 'avatar' && (
                      <span className="pointer-events-none absolute -bottom-1 left-1/2 h-3.5 w-14 -translate-x-1/2 rounded-full border-2 border-[#FFE600] bg-amber-400/20 shadow-[0_0_10px_rgba(255,230,0,0.85)]" />
                    )}
                    <AvatarCharacter
                      avatarId={equippedAvatarId}
                      outfitId={equippedOutfitId}
                      mood={stageHappy ? 'happy' : 'idle'}
                      flipX={houseAvatarPos.flipX}
                      walking={avatarWalk.active}
                      size={84}
                    />
                  </motion.div>

                  {/* Pet posicionável com caminhada/trote fluido */}
                  {equippedPetId ? (
                    <motion.div
                      data-house-actor="pet"
                      animate={{
                        left: `${housePetPos.x}%`,
                        top: `${housePetPos.y}%`,
                        scale: 0.84 + ((housePetPos.y - 54) / 38) * 0.18,
                      }}
                      transition={
                        isDraggingActor
                          ? { duration: 0.05 }
                          : {
                              type: 'tween',
                              duration: petWalk.duration,
                              ease: [0.22, 1, 0.36, 1],
                            }
                      }
                      style={{ zIndex: Math.round(housePetPos.y) }}
                      onPointerDown={(e) => handleActorPointerDown(e, 'pet')}
                      className="absolute -translate-x-1/2 -translate-y-full cursor-pointer active:cursor-grabbing"
                    >
                      {selectedActor === 'pet' && (
                        <span className="pointer-events-none absolute -bottom-1 left-1/2 h-3 w-11 -translate-x-1/2 rounded-full border-2 border-sky-300 bg-sky-400/20 shadow-[0_0_10px_rgba(56,189,248,0.85)]" />
                      )}
                      <PetCompanion
                        petId={equippedPetId}
                        mood={stageHappy ? 'happy' : 'idle'}
                        flipX={housePetPos.flipX}
                        walking={petWalk.active}
                        size={58}
                      />
                    </motion.div>
                  ) : (
                    <div className="pointer-events-none absolute right-2.5 bottom-2.5 z-20 rounded-2xl border border-dashed border-amber-300/70 bg-slate-950/70 px-2.5 py-1 text-xs font-bold text-amber-200 backdrop-blur-xs">
                      + Adote um pet na Loja!
                    </div>
                  )}
                </div>
              </div>

              {/* Seletor de 4 Cenários da Casa */}
              <div className="milkfed-card rounded-2xl border p-2.5">
                <p className="milkfed-text-secondary mb-1.5 flex items-center gap-1.5 text-xs font-black uppercase">
                  <Palette className="h-3.5 w-3.5 text-[var(--accent-strong)]" />
                  <span>Ambiente da Casa</span>
                </p>
                <div data-house-theme-picker="true" className="grid grid-cols-4 gap-1.5">
                  {HOUSE_ROOM_THEMES.map((rt) => {
                    const active = houseRoomTheme === rt.id;
                    return (
                      <button
                        key={rt.id}
                        type="button"
                        data-house-theme={rt.id}
                        onClick={() => {
                          audioEngine.playTap();
                          setHouseRoomTheme(rt.id);
                        }}
                        className={`overflow-hidden rounded-xl border text-center transition-all active:scale-95 ${
                          active
                            ? 'border-[var(--accent-primary)] ring-2 ring-[var(--accent-primary)]/40'
                            : 'milkfed-elevated opacity-85'
                        }`}
                      >
                        <img
                          src={rt.bgUrl}
                          alt={rt.name}
                          className="h-9 w-full object-cover"
                        />
                        <span className="milkfed-text-primary block px-0.5 py-1 text-[10px] leading-tight font-extrabold sm:text-[11px]">
                          {rt.name}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Controles de seleção, girar lado e centralizar na sala */}
              <div className="flex items-center justify-between gap-1.5">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      audioEngine.playTap();
                      setSelectedActor('avatar');
                    }}
                    className={`min-h-[38px] rounded-xl border px-3 py-1.5 text-xs font-extrabold transition-all ${
                      selectedActor === 'avatar'
                        ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/16 text-[var(--accent-strong)]'
                        : 'milkfed-elevated milkfed-text-secondary'
                    }`}
                  >
                    Avatar
                  </button>

                  {equippedPetId && (
                    <button
                      type="button"
                      onClick={() => {
                        audioEngine.playTap();
                        setSelectedActor('pet');
                      }}
                      className={`min-h-[38px] rounded-xl border px-3 py-1.5 text-xs font-extrabold transition-all ${
                        selectedActor === 'pet'
                          ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/16 text-[var(--accent-strong)]'
                          : 'milkfed-elevated milkfed-text-secondary'
                      }`}
                    >
                      Pet
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    data-house-flip-btn="true"
                    onClick={() => {
                      audioEngine.playTap();
                      if (selectedActor === 'pet' && equippedPetId) {
                        setHousePetPos({ flipX: !housePetPos.flipX });
                      } else {
                        setHouseAvatarPos({ flipX: !houseAvatarPos.flipX });
                      }
                    }}
                    className="milkfed-elevated milkfed-text-primary flex min-h-[38px] items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-bold active:scale-95"
                  >
                    <ArrowLeftRight className="h-3.5 w-3.5" />
                    <span>Virar</span>
                  </button>

                  <button
                    type="button"
                    data-house-reset-pos-btn="true"
                    onClick={() => {
                      audioEngine.playTap();
                      resetHousePositions();
                      setFeedback('Posições restauradas na sala!');
                    }}
                    className="milkfed-elevated milkfed-text-primary flex min-h-[38px] items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-bold active:scale-95"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Centro</span>
                  </button>
                </div>
              </div>

              {/* Resumo atual */}
              <div className="milkfed-muted grid grid-cols-3 gap-1.5 rounded-2xl border px-2 py-2 text-center">
                <div>
                  <div className="milkfed-text-secondary text-[10px] font-bold sm:text-[11px]">
                    Personagem
                  </div>
                  <div className="milkfed-text-primary text-[11px] leading-tight font-black sm:text-xs">
                    {avatarItem?.name ?? 'Haruto'}
                  </div>
                </div>
                <div>
                  <div className="milkfed-text-secondary text-[10px] font-bold sm:text-[11px]">
                    Aura/Item
                  </div>
                  <div className="milkfed-text-primary text-[11px] leading-tight font-black sm:text-xs">
                    {outfitItem?.name ?? 'Mochila'}
                  </div>
                </div>
                <div>
                  <div className="milkfed-text-secondary text-[10px] font-bold sm:text-[11px]">
                    Pet
                  </div>
                  <div className="milkfed-text-primary text-[11px] leading-tight font-black sm:text-xs">
                    {petItem?.name ?? 'Nenhum'}
                  </div>
                </div>
              </div>

              {/* Guarda-Roupa visual com miniaturas reais */}
              <div className="flex flex-col gap-3">
                <div>
                  <p className="milkfed-text-secondary mb-1.5 flex items-center gap-1.5 text-xs font-black uppercase">
                    <User className="h-3.5 w-3.5" />
                    <span>Meus Personagens ({unlockedAvatars.length})</span>
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {unlockedAvatars.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleEquip('avatar', item.id, item.name)}
                        className={`flex items-center gap-2 rounded-2xl border px-2.5 py-1.5 text-xs font-extrabold transition-all active:scale-95 ${
                          equippedAvatarId === item.id
                            ? 'milkfed-elevated border-[var(--accent-primary)] text-[var(--accent-strong)] ring-2 ring-[var(--accent-primary)]/35'
                            : 'milkfed-elevated milkfed-text-primary'
                        }`}
                      >
                        <img
                          src={item.imageUrl}
                          alt=""
                          className="h-7 w-7 rounded-lg bg-slate-900/80 object-contain"
                        />
                        <span>{item.name}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="milkfed-text-secondary mb-1.5 flex items-center gap-1.5 text-xs font-black uppercase">
                    <Shirt className="h-3.5 w-3.5" />
                    <span>Minhas Auras &amp; Itens ({unlockedOutfits.length})</span>
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {unlockedOutfits.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleEquip('outfit', item.id, item.name)}
                        className={`flex items-center gap-2 rounded-2xl border px-2.5 py-1.5 text-xs font-extrabold transition-all active:scale-95 ${
                          equippedOutfitId === item.id
                            ? 'milkfed-elevated border-[var(--accent-primary)] text-[var(--accent-strong)] ring-2 ring-[var(--accent-primary)]/35'
                            : 'milkfed-elevated milkfed-text-primary'
                        }`}
                      >
                        <img
                          src={item.imageUrl}
                          alt=""
                          className="h-7 w-7 rounded-lg bg-slate-900/80 object-contain p-0.5"
                        />
                        <span>{item.name}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="milkfed-text-secondary mb-1.5 flex items-center gap-1.5 text-xs font-black uppercase">
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>Meus Pets ({unlockedPets.length})</span>
                  </p>
                  {unlockedPets.length === 0 ? (
                    <button
                      type="button"
                      onClick={() => {
                        audioEngine.playTap();
                        setShopCategory('pet');
                        handleTabSwitch('shop');
                      }}
                      className="milkfed-card w-full rounded-2xl border border-dashed border-[var(--accent-primary)]/60 py-3 text-xs font-extrabold text-[var(--accent-strong)] active:scale-[0.99]"
                    >
                      Nenhum pet ainda — visitar Loja ⭐
                    </button>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => handleEquip('pet', null, 'Sem Pet')}
                        className={`rounded-2xl border px-3 py-2 text-xs font-extrabold ${
                          equippedPetId === null
                            ? 'border-transparent bg-[var(--text-primary)] text-[var(--surface-bg)]'
                            : 'milkfed-elevated milkfed-text-primary'
                        }`}
                      >
                        Sem Pet
                      </button>
                      {unlockedPets.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handleEquip('pet', item.id, item.name)}
                          className={`flex items-center gap-2 rounded-2xl border px-2.5 py-1.5 text-xs font-extrabold transition-all active:scale-95 ${
                            equippedPetId === item.id
                              ? 'milkfed-elevated border-[var(--accent-primary)] text-[var(--accent-strong)] ring-2 ring-[var(--accent-primary)]/35'
                              : 'milkfed-elevated milkfed-text-primary'
                          }`}
                        >
                          <img
                            src={item.imageUrl}
                            alt=""
                            className="h-7 w-7 rounded-lg bg-slate-900/80 object-contain"
                          />
                          <span>{item.name}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {/* Filtros da Loja */}
              <div className="grid grid-cols-3 gap-1.5">
                {CATEGORY_TABS.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    data-shop-cat={cat.id}
                    onClick={() => {
                      audioEngine.playTap();
                      setShopCategory(cat.id);
                    }}
                    className={`min-h-[40px] rounded-xl border py-2 text-xs font-black transition-all ${
                      shopCategory === cat.id
                        ? 'border-transparent bg-[var(--text-primary)] text-[var(--surface-bg)] shadow-xs'
                        : 'milkfed-elevated milkfed-text-secondary'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>

              {/* Grade de brindes */}
              <div className="grid grid-cols-2 gap-2.5">
                {activeShopItems.map((item) => {
                  const owned = unlockedItems.includes(item.id);
                  const equipped = isEquipped(item);
                  const canAfford = availableStars >= item.cost;
                  const rarity = RARITY_BADGE[item.rarity];

                  return (
                    <div
                      key={item.id}
                      data-shop-item={item.id}
                      className={`flex flex-col justify-between rounded-2xl border p-2.5 transition-all ${
                        equipped
                          ? 'milkfed-elevated border-[var(--accent-primary)] ring-2 ring-[var(--accent-primary)]/30'
                          : 'milkfed-card'
                      }`}
                    >
                      <div className="flex flex-col items-center text-center">
                        <div
                          style={{
                            background: `radial-gradient(circle at 50% 62%, ${item.accent}44, #0F172A 82%)`,
                          }}
                          className="relative flex h-32 w-full items-center justify-center overflow-hidden rounded-xl px-1.5 pt-6 pb-1.5"
                        >
                          <span
                            className={`absolute top-1.5 left-1.5 z-10 rounded-md px-1.5 py-0.5 text-[10px] font-black uppercase shadow-xs ${rarity.cls}`}
                          >
                            {rarity.label}
                          </span>
                          <img
                            src={item.imageUrl}
                            alt={item.name}
                            className="h-22 w-22 object-contain drop-shadow-[0_4px_8px_rgba(0,0,0,0.5)]"
                          />
                        </div>

                        <h3 className="milkfed-text-primary mt-2 text-sm leading-tight font-black">
                          {item.name}
                        </h3>
                        <p className="milkfed-text-secondary mt-0.5 line-clamp-2 text-xs leading-snug font-medium">
                          {item.description}
                        </p>
                      </div>

                      <div className="mt-2.5">
                        {owned ? (
                          <button
                            type="button"
                            disabled={equipped}
                            onClick={() => handleEquip(item.category, item.id, item.name)}
                            className={`flex min-h-[40px] w-full items-center justify-center gap-1 rounded-xl py-2 text-xs font-black transition-all ${
                              equipped
                                ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                                : 'arcade-btn-3d border-b-violet-800 bg-violet-600 text-white'
                            }`}
                          >
                            {equipped ? (
                              <>
                                <Check className="h-3.5 w-3.5" />
                                <span>Equipado</span>
                              </>
                            ) : (
                              <span>Equipar</span>
                            )}
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleBuy(item)}
                            className={`flex min-h-[40px] w-full items-center justify-center gap-1 rounded-xl py-2 text-xs font-black transition-all ${
                              canAfford
                                ? 'arcade-btn-3d border-b-amber-600 bg-amber-400 text-slate-950 shadow-xs'
                                : 'milkfed-elevated milkfed-text-secondary border active:scale-95'
                            }`}
                          >
                            <Star className="h-3.5 w-3.5 fill-current" />
                            <span>
                              {canAfford
                                ? `Trocar ⭐ ${item.cost}`
                                : `Faltam ${item.cost - availableStars} ⭐`}
                            </span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  );

  if (embedded) {
    if (!open) return null;
    return (
      <div
        data-house-shop-modal="true"
        data-house-embedded="true"
        className="milkfed-bg flex h-full w-full flex-col overflow-hidden"
      >
        {innerContent}
      </div>
    );
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/70 p-2.5 backdrop-blur-xs sm:items-center sm:p-4"
        >
          <motion.div
            data-house-shop-modal="true"
            initial={{ y: 36, opacity: 0, scale: 0.96 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 24, opacity: 0, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
            className="milkfed-bg pb-safe flex max-h-[94dvh] w-full max-w-md flex-col overflow-hidden rounded-3xl border border-[var(--border-subtle)] shadow-2xl"
          >
            {innerContent}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
