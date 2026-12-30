import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Armchair,
  ArrowLeftRight,
  Check,
  ChevronDown,
  ChevronUp,
  Crown,
  Home,
  Infinity as InfinityIcon,
  Lightbulb,
  Palette,
  PlayCircle,
  RotateCcw,
  Shirt,
  ShoppingBag,
  Sparkles,
  Star,
  Trash2,
  Trophy,
  User,
  WifiOff,
  X,
  Zap,
} from 'lucide-react';
import {
  AVATAR_ITEMS,
  HOUSE_ROOM_THEMES,
  OUTFIT_ITEMS,
  PET_ITEMS,
  getCosmeticById,
  type CosmeticCategory,
  type CosmeticExclusiveSource,
  type CosmeticItem,
  type CosmeticRarity,
} from '../data/cosmetics';
import {
  FURNITURE_ITEMS,
  FURNITURE_SLOTS,
  getFurnitureById,
  type FurnitureItem,
  type FurnitureSlot,
} from '../data/furniture';
import {
  ENERGY_STAR_EXCHANGE_AMOUNT,
  ENERGY_STAR_EXCHANGE_COST,
  MAX_ENERGY,
  getLocalDateKey,
} from '../data/retention';
import {
  REWARDED_AD_MAX_HINTS_PER_DAY,
  REWARDED_HINTS_BONUS,
  canWatchRewardedAd,
  getShopProducts,
  isStoreFreeMode,
  rewardProvider,
  type ProductDefinition,
  type ProductId,
} from '../services/rewardProvider';
import { getAvailableStars, useGameStore } from '../store/useGameStore';
import { audioEngine } from '../utils/audio';
import { triggerHaptic } from '../utils/haptics';
import { AvatarCharacter, HomeSceneBackdrop, PetCompanion } from './AvatarCanvas';
import { AvatarVectorArt, PetVectorArt } from './CosmeticArt';
import {
  FurnitureSvgPreview,
  HouseDecorLayer,
  HousePropSvg,
  getTrophySummary,
  type TrophyTier,
} from './HouseDecorLayer';
import {
  AIR_SHADOW_Y,
  HOUSE_BOUNDS,
  HOUSE_PROPS,
  clampAirDragPos,
  clampFloorPos,
  computeDepthZIndex,
  computePerspectiveScale,
  findPropRecipient,
  getHousePropDef,
  getPropInteraction,
  resolveDropTarget,
  resolveWalkTarget,
  type HouseActorId,
  type HousePose,
  type HousePropId,
  type Point,
} from '../utils/housePhysics';

interface HouseShopModalProps {
  open: boolean;
  initialTab: 'house' | 'shop';
  onClose: () => void;
  embedded?: boolean;
  onTabChange?: (tab: 'house' | 'shop') => void;
}

type ShopCategory = CosmeticCategory | 'furniture' | 'support';

const COSMETIC_TABS: readonly {
  id: CosmeticCategory;
  label: string;
  items: readonly CosmeticItem[];
}[] = [
  { id: 'avatar', label: 'Avatares', items: AVATAR_ITEMS },
  { id: 'outfit', label: 'Equipar', items: OUTFIT_ITEMS },
  { id: 'pet', label: 'Pets', items: PET_ITEMS },
];

const SHOP_CATEGORY_TABS: readonly {
  id: ShopCategory;
  label: string;
}[] = [
  { id: 'avatar', label: 'Avatares' },
  { id: 'outfit', label: 'Equipar' },
  { id: 'pet', label: 'Pets' },
  { id: 'furniture', label: 'Móveis' },
  { id: 'support', label: 'Apoio' },
];

const SLOT_LABELS: Record<FurnitureSlot, string> = {
  rug: 'Tapete',
  sofa: 'Sofá',
  lamp: 'Luminária',
  poster: 'Quadro',
  corner: 'Cantinho',
};

const TROPHY_TIER_META: Record<
  TrophyTier,
  { label: string; cls: string }
> = {
  gold: {
    label: 'Ouro',
    cls: 'bg-amber-200 text-amber-950 dark:bg-amber-500/35 dark:text-amber-100',
  },
  silver: {
    label: 'Prata',
    cls: 'bg-slate-200 text-slate-900 dark:bg-slate-600/80 dark:text-slate-100',
  },
  bronze: {
    label: 'Bronze',
    cls: 'bg-orange-200 text-orange-950 dark:bg-orange-900/70 dark:text-orange-100',
  },
  none: {
    label: 'Vazio',
    cls: 'milkfed-muted milkfed-text-secondary',
  },
};

const RARITY_BADGE: Record<CosmeticRarity, { label: string; cls: string }> = {
  comum: { label: 'Comum', cls: 'bg-slate-200 text-slate-900 dark:bg-slate-700 dark:text-slate-100' },
  raro: { label: 'Raro', cls: 'bg-sky-100 text-sky-900 dark:bg-sky-900/80 dark:text-sky-100' },
  epico: { label: 'Épico', cls: 'bg-violet-100 text-violet-900 dark:bg-violet-900/80 dark:text-violet-100' },
  lendario: { label: 'Lendário', cls: 'bg-amber-200 text-amber-950 dark:bg-amber-500/35 dark:text-amber-100' },
};

const RARITY_CARD_STYLE: Record<CosmeticRarity, string> = {
  comum: 'border-[var(--border-subtle)]',
  raro: 'border-sky-400/55 shadow-[0_0_0_1px_rgba(56,189,248,0.16),0_6px_18px_-10px_rgba(14,165,233,0.45)]',
  epico: 'border-violet-400/60 shadow-[0_0_0_1px_rgba(167,139,250,0.22),0_8px_22px_-10px_rgba(139,92,246,0.5)]',
  lendario: 'border-amber-400/80 shadow-[0_0_0_1px_rgba(251,191,36,0.3),0_10px_26px_-10px_rgba(245,158,11,0.58)]',
};

const EXCLUSIVE_META: Record<
  CosmeticExclusiveSource,
  { label: string; badgeCls: string; unlockHint: string; btnCls: string }
> = {
  vip_annual: {
    label: 'Clube Anual',
    badgeCls:
      'border border-emerald-400/60 bg-emerald-500/15 text-emerald-800 dark:text-emerald-200',
    unlockHint: 'Exclusivo do Clube VIP Anual — ative em Energia / VIP.',
    btnCls: 'arcade-btn-3d border-b-emerald-800 bg-emerald-600 text-white shadow-xs',
  },
  vip_lifetime: {
    label: 'VIP Vitalício',
    badgeCls:
      'border border-amber-400/70 bg-amber-500/20 text-amber-900 dark:text-amber-200',
    unlockHint: 'Exclusivo do VIP Fundador Vitalício — ative em Energia / VIP.',
    btnCls: 'arcade-btn-3d border-b-amber-700 bg-amber-400 text-slate-950 shadow-xs',
  },
  founder_kit: {
    label: 'Kit Fundador',
    badgeCls: 'border border-sky-400/60 bg-sky-500/15 text-sky-800 dark:text-sky-200',
    unlockHint: 'Exclusivo do Kit Fundador — disponível em Apoio & Kits.',
    btnCls: 'arcade-btn-3d border-b-sky-800 bg-sky-600 text-white shadow-xs',
  },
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
    energy,
    hintTokens,
    entitlements,
    ownedProductIds,
    rewardedAdsLog,
    unlockedItems,
    unlockedFurniture,
    equippedAvatarId,
    equippedOutfitId,
    equippedPetId,
    equippedFurniture,
    houseAvatarPos,
    housePetPos,
    houseRoomTheme,
    buyCosmetic,
    equipCosmetic,
    buyFurniture,
    equipFurniture,
    exchangeStarsForEnergy,
    claimRewardedAdBonus,
    applyPurchasedProduct,
    applyRestoredPurchases,
    setHouseAvatarPos,
    setHousePetPos,
    setHouseRoomTheme,
    resetHousePositions,
  } = useGameStore();

  const [nowMs, setNowMs] = useState(() => Date.now());
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine,
  );
  const [hintAdLoading, setHintAdLoading] = useState(false);
  const [buyingProductId, setBuyingProductId] = useState<ProductId | null>(null);
  const [restoringPurchases, setRestoringPurchases] = useState(false);

  const [activeTab, setActiveTab] = useState<'house' | 'shop'>(initialTab);
  const [shopCategory, setShopCategory] = useState<ShopCategory>('avatar');
  const [activeDecorSlot, setActiveDecorSlot] = useState<FurnitureSlot>('rug');
  const [shopFurnitureSlot, setShopFurnitureSlot] = useState<FurnitureSlot | 'all'>('all');
  const [trophyPanelOpen, setTrophyPanelOpen] = useState(false);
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
  const [lampLit, setLampLit] = useState(true);
  const [avatarPose, setAvatarPose] = useState<Exclude<HousePose, 'pickedUp'>>('standing');
  const [petPose, setPetPose] = useState<Exclude<HousePose, 'pickedUp'>>('standing');
  const [avatarLandingKey, setAvatarLandingKey] = useState(0);
  const [petLandingKey, setPetLandingKey] = useState(0);
  const [avatarDropSpring, setAvatarDropSpring] = useState(false);
  const [petDropSpring, setPetDropSpring] = useState(false);
  const [avatarHeldProp, setAvatarHeldProp] = useState<HousePropId | null>(null);
  const [petHeldProp, setPetHeldProp] = useState<HousePropId | null>(null);
  const [avatarReaction, setAvatarReaction] = useState<string | null>(null);
  const [petReaction, setPetReaction] = useState<string | null>(null);
  const [loadedThemeThumbs, setLoadedThemeThumbs] = useState<Record<string, boolean>>({});
  const [propPositions, setPropPositions] = useState<Record<HousePropId, Point>>(() => ({
    gamepad: { ...HOUSE_PROPS[0].initial },
    ball: { ...HOUSE_PROPS[1].initial },
    treat: { ...HOUSE_PROPS[2].initial },
  }));
  const [airDrag, setAirDrag] = useState<
    | {
        kind: 'actor';
        actor: HouseActorId;
        x: number;
        y: number;
        airHeight: number;
        flipX: boolean;
      }
    | {
        kind: 'prop';
        propId: HousePropId;
        x: number;
        y: number;
        airHeight: number;
      }
    | null
  >(null);
  const [waypoint, setWaypoint] = useState<{
    id: number;
    x: number;
    y: number;
    actor: HouseActorId;
  } | null>(null);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const avatarWalkTimerRef = useRef<number | null>(null);
  const petWalkTimerRef = useRef<number | null>(null);
  const waypointTimerRef = useRef<number | null>(null);
  const avatarReactTimerRef = useRef<number | null>(null);
  const petReactTimerRef = useRef<number | null>(null);
  const petTreatTimerRef = useRef<number | null>(null);
  const waypointSeqRef = useRef(0);
  const dragSessionRef = useRef<
    | {
        kind: 'actor';
        actor: HouseActorId;
        startClientX: number;
        startClientY: number;
        hasMoved: boolean;
        lastX: number;
        lastY: number;
        flipX: boolean;
      }
    | {
        kind: 'prop';
        propId: HousePropId;
        startClientX: number;
        startClientY: number;
        hasMoved: boolean;
        lastX: number;
        lastY: number;
      }
    | null
  >(null);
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
    if (avatarReactTimerRef.current !== null) {
      window.clearTimeout(avatarReactTimerRef.current);
      avatarReactTimerRef.current = null;
    }
    if (petReactTimerRef.current !== null) {
      window.clearTimeout(petReactTimerRef.current);
      petReactTimerRef.current = null;
    }
    if (petTreatTimerRef.current !== null) {
      window.clearTimeout(petTreatTimerRef.current);
      petTreatTimerRef.current = null;
    }
  };

  useEffect(() => () => clearMotionTimers(), []);

  useEffect(() => {
    const syncOnline = () => setIsOnline(navigator.onLine);
    window.addEventListener('online', syncOnline);
    window.addEventListener('offline', syncOnline);
    const tick = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => {
      window.removeEventListener('online', syncOnline);
      window.removeEventListener('offline', syncOnline);
      window.clearInterval(tick);
    };
  }, []);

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
      setAirDrag(null);
      dragSessionRef.current = null;
    }
  }, [open, initialTab]);

  useEffect(() => {
    if (!equippedFurniture.sofa) {
      setAvatarPose((p) => (p === 'sitting' ? 'standing' : p));
      setPetPose((p) => (p === 'sitting' ? 'standing' : p));
    }
  }, [equippedFurniture.sofa]);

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

  const showReaction = (actor: HouseActorId, emoji: string, durationMs = 2100) => {
    if (actor === 'avatar') {
      if (avatarReactTimerRef.current !== null) window.clearTimeout(avatarReactTimerRef.current);
      setAvatarReaction(emoji);
      avatarReactTimerRef.current = window.setTimeout(() => {
        avatarReactTimerRef.current = null;
        setAvatarReaction(null);
      }, durationMs);
    } else {
      if (petReactTimerRef.current !== null) window.clearTimeout(petReactTimerRef.current);
      setPetReaction(emoji);
      petReactTimerRef.current = window.setTimeout(() => {
        petReactTimerRef.current = null;
        setPetReaction(null);
      }, durationMs);
    }
  };

  const handleTabSwitch = (nextTab: 'house' | 'shop') => {
    setActiveTab(nextTab);
    onTabChange?.(nextTab);
  };

  const toRawStagePercent = (clientX: number, clientY: number): Point | null => {
    const el = stageRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    return {
      x: ((clientX - rect.left) / rect.width) * 100,
      y: ((clientY - rect.top) / rect.height) * 100,
    };
  };

  const moveActorTo = (actor: HouseActorId, x: number, y: number, flipX?: boolean) => {
    if (actor === 'avatar') {
      setHouseAvatarPos(flipX === undefined ? { x, y } : { x, y, flipX });
    } else if (equippedPetId) {
      setHousePetPos(flipX === undefined ? { x, y } : { x, y, flipX });
    }
  };

  const handleToggleLamp = () => {
    setLampLit((prev) => {
      const next = !prev;
      setFeedback(next ? 'Luminária acesa!' : 'Luz aconchegante desligada!');
      return next;
    });
    audioEngine.playTap();
    triggerHaptic(10);
  };

  const handleCornerInteract = () => {
    const activeTarget: HouseActorId =
      selectedActor === 'pet' && equippedPetId ? 'pet' : 'avatar';
    audioEngine.playEquip();
    triggerHaptic(12);
    setStageHappy(true);
    showReaction(activeTarget, '✨');
    setFeedback('Cantinho interativo ativado!');
  };

  const handleStageClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (performance.now() < suppressStageClickRef.current) return;
    const raw = toRawStagePercent(e.clientX, e.clientY);
    if (!raw) return;

    const activeTarget: HouseActorId =
      selectedActor === 'pet' && equippedPetId ? 'pet' : 'avatar';
    const currentPos = activeTarget === 'avatar' ? houseAvatarPos : housePetPos;
    const otherPos =
      activeTarget === 'avatar'
        ? equippedPetId
          ? housePetPos
          : null
        : houseAvatarPos;

    // Parede projeta na linha do rodapé (y = 71) — pés nunca sobem na parede
    const target = resolveWalkTarget(raw, otherPos);
    const dx = target.x - currentPos.x;
    const dy = target.y - currentPos.y;
    const dist = Math.hypot(dx, dy);
    const durationSec = Math.max(0.38, Math.min(1.35, dist / 38));
    const nextFlip = Math.abs(dx) > 2.5 ? dx < 0 : currentPos.flipX;

    waypointSeqRef.current += 1;
    setWaypoint({
      id: waypointSeqRef.current,
      x: target.x,
      y: target.y,
      actor: activeTarget,
    });
    if (waypointTimerRef.current !== null) window.clearTimeout(waypointTimerRef.current);
    waypointTimerRef.current = window.setTimeout(() => {
      waypointTimerRef.current = null;
      setWaypoint(null);
    }, Math.round(durationSec * 1000) + 180);

    if (activeTarget === 'avatar') {
      setAvatarPose('standing');
      setAvatarDropSpring(false);
      if (avatarWalkTimerRef.current !== null) window.clearTimeout(avatarWalkTimerRef.current);
      setAvatarWalk({ active: dist >= 1.5, duration: durationSec });
      avatarWalkTimerRef.current = window.setTimeout(() => {
        avatarWalkTimerRef.current = null;
        setAvatarWalk((prev) => ({ ...prev, active: false }));
        setStageHappy(true);
      }, Math.round(durationSec * 1000));
    } else {
      setPetPose('standing');
      setPetDropSpring(false);
      if (petWalkTimerRef.current !== null) window.clearTimeout(petWalkTimerRef.current);
      setPetWalk({ active: dist >= 1.5, duration: durationSec });
      petWalkTimerRef.current = window.setTimeout(() => {
        petWalkTimerRef.current = null;
        setPetWalk((prev) => ({ ...prev, active: false }));
        setStageHappy(true);
      }, Math.round(durationSec * 1000));
    }

    moveActorTo(activeTarget, target.x, target.y, nextFlip);
    audioEngine.playSlide();
    triggerHaptic(12);
  };

  const handleActorPointerDown = (
    e: React.PointerEvent<HTMLDivElement>,
    actor: HouseActorId,
  ) => {
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    setSelectedActor(actor);
    const pos = actor === 'avatar' ? houseAvatarPos : housePetPos;
    dragSessionRef.current = {
      kind: 'actor',
      actor,
      startClientX: e.clientX,
      startClientY: e.clientY,
      hasMoved: false,
      lastX: pos.x,
      lastY: pos.y,
      flipX: pos.flipX,
    };
  };

  const handlePropPointerDown = (
    e: React.PointerEvent<HTMLDivElement>,
    propId: HousePropId,
  ) => {
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    const pos = propPositions[propId];
    dragSessionRef.current = {
      kind: 'prop',
      propId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      hasMoved: false,
      lastX: pos.x,
      lastY: pos.y,
    };
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragSessionRef.current;
    if (!drag) return;
    const dist = Math.hypot(e.clientX - drag.startClientX, e.clientY - drag.startClientY);
    if (!drag.hasMoved && dist < 6) return;

    const raw = toRawStagePercent(e.clientX, e.clientY);
    if (!raw) return;

    drag.hasMoved = true;
    const air = clampAirDragPos(raw.x, raw.y);
    drag.lastX = air.x;
    drag.lastY = air.y;

    if (drag.kind === 'actor') {
      setIsDraggingActor(true);
      const dxClient = e.clientX - drag.startClientX;
      if (Math.abs(dxClient) > 10) {
        drag.flipX = dxClient < 0;
      }
      setAirDrag({
        kind: 'actor',
        actor: drag.actor,
        x: air.x,
        y: air.y,
        airHeight: air.airHeight,
        flipX: drag.flipX,
      });
    } else {
      setIsDraggingActor(true);
      setAirDrag({
        kind: 'prop',
        propId: drag.propId,
        x: air.x,
        y: air.y,
        airHeight: air.airHeight,
      });
    }
  };

  const handleStagePointerUp = () => {
    const drag = dragSessionRef.current;
    dragSessionRef.current = null;
    setIsDraggingActor(false);
    setAirDrag(null);
    if (!drag) return;
    suppressStageClickRef.current = performance.now() + 140;

    if (drag.kind === 'actor') {
      if (drag.hasMoved) {
        const otherPos =
          drag.actor === 'avatar'
            ? equippedPetId
              ? housePetPos
              : null
            : houseAvatarPos;

        const target = resolveDropTarget({
          dropX: drag.lastX,
          dropY: drag.lastY,
          hasSofa: Boolean(equippedFurniture.sofa),
          otherActorPos: otherPos,
        });

        moveActorTo(drag.actor, target.x, target.y, drag.flipX);

        if (drag.actor === 'avatar') {
          setAvatarPose(target.pose === 'sitting' ? 'sitting' : 'standing');
          setAvatarDropSpring(true);
          setAvatarLandingKey((k) => k + 1);
        } else {
          setPetPose(target.pose === 'sitting' ? 'sitting' : 'standing');
          setPetDropSpring(true);
          setPetLandingKey((k) => k + 1);
        }

        if (target.interacted === 'sofa') {
          audioEngine.playCardPlace();
          triggerHaptic(12);
          showReaction(drag.actor, '😌');
          setFeedback(
            drag.actor === 'pet'
              ? 'O Pet se aconchegou no sofá!'
              : 'Relaxando no sofá!',
          );
        } else if (target.interacted === 'corner') {
          audioEngine.playEquip();
          triggerHaptic(12);
          showReaction(drag.actor, '✨');
          setFeedback('Curtindo o cantinho especial!');
        } else if (target.fellFromHeight > 2) {
          audioEngine.playBallBounce(0.65);
          triggerHaptic(14);
          setStageHappy(true);
        } else {
          audioEngine.playCardPlace();
          triggerHaptic(10);
          setStageHappy(true);
        }
      } else {
        audioEngine.playTap();
        setStageHappy(true);
        if (drag.actor === 'avatar' && avatarHeldProp) {
          setAvatarHeldProp(null);
          showReaction('avatar', '😄');
          setFeedback('Avatar guardou o objeto!');
        } else if (drag.actor === 'pet' && petHeldProp) {
          setPetHeldProp(null);
          showReaction('pet', '🐾');
          setFeedback('Pet soltou o brinquedo!');
        } else {
          setFeedback(
            drag.actor === 'pet'
              ? 'Pet selecionado — arraste ou toque no chão!'
              : 'Avatar selecionado — arraste ou toque no chão!',
          );
        }
      }
      return;
    }

    // Soltou um objeto interativo (gamepad / ball / treat)
    const propDef = getHousePropDef(drag.propId);
    if (!drag.hasMoved) {
      audioEngine.playTap();
      setFeedback(`Arraste ${propDef.label} até o Avatar ou o Pet!`);
      return;
    }

    const recipient = findPropRecipient(
      { x: drag.lastX, y: drag.lastY },
      houseAvatarPos,
      equippedPetId ? housePetPos : null,
    );

    if (recipient) {
      const interaction = getPropInteraction(drag.propId, recipient);
      if (drag.propId === 'treat' && recipient === 'pet') {
        audioEngine.playUnlockSpecial();
      } else {
        audioEngine.playEquip();
      }
      triggerHaptic(16);
      setStageHappy(true);
      showReaction(recipient, interaction.reactionEmoji, 2400);
      setFeedback(interaction.message);

      if (recipient === 'avatar') {
        setAvatarHeldProp(drag.propId);
      } else {
        setPetHeldProp(drag.propId);
        if (interaction.consume) {
          if (petTreatTimerRef.current !== null) window.clearTimeout(petTreatTimerRef.current);
          petTreatTimerRef.current = window.setTimeout(() => {
            petTreatTimerRef.current = null;
            setPetHeldProp((cur) => (cur === 'treat' ? null : cur));
          }, 2200);
        }
      }

      // Reposiciona suavemente o objeto no piso inicial para continuar jogável
      setPropPositions((prev) => ({
        ...prev,
        [drag.propId]: { ...propDef.initial },
      }));
    } else {
      const landed = clampFloorPos({
        x: drag.lastX,
        y: Math.max(HOUSE_BOUNDS.floorMinY, drag.lastY),
      });
      setPropPositions((prev) => ({ ...prev, [drag.propId]: landed }));
      audioEngine.playBallBounce(0.45);
      triggerHaptic(8);
    }
  };

  const availableStars = getAvailableStars(progress, spentStars, lostStars, bonusStars);
  const avatarItem = getCosmeticById(equippedAvatarId);
  const outfitItem = getCosmeticById(equippedOutfitId);
  const petItem = getCosmeticById(equippedPetId);

  const unlockedAvatars = AVATAR_ITEMS.filter((i) => unlockedItems.includes(i.id));
  const unlockedOutfits = OUTFIT_ITEMS.filter((i) => unlockedItems.includes(i.id));
  const unlockedPets = PET_ITEMS.filter((i) => unlockedItems.includes(i.id));

  const storeFree = isStoreFreeMode();
  const visibleShopTabs = storeFree
    ? SHOP_CATEGORY_TABS.filter((tab) => tab.id !== 'support')
    : SHOP_CATEGORY_TABS;
  const effectiveShopCategory: ShopCategory =
    storeFree && shopCategory === 'support' ? 'avatar' : shopCategory;

  const trophySummary = getTrophySummary(progress);
  const equippedFurnitureCount = FURNITURE_SLOTS.filter(
    (s) => Boolean(equippedFurniture[s.id]),
  ).length;
  const unlockedForActiveSlot = FURNITURE_ITEMS.filter(
    (item) => item.slot === activeDecorSlot && unlockedFurniture.includes(item.id),
  );
  const visibleFurnitureCatalog = storeFree
    ? FURNITURE_ITEMS.filter(
        (item) => !item.exclusiveTo || unlockedFurniture.includes(item.id),
      )
    : FURNITURE_ITEMS;
  const filteredShopFurniture =
    shopFurnitureSlot === 'all'
      ? visibleFurnitureCatalog
      : visibleFurnitureCatalog.filter((item) => item.slot === shopFurnitureSlot);

  const rawShopItems =
    COSMETIC_TABS.find((tab) => tab.id === effectiveShopCategory)?.items ?? AVATAR_ITEMS;
  const activeShopItems = storeFree
    ? rawShopItems.filter((item) => !item.exclusiveTo || unlockedItems.includes(item.id))
    : rawShopItems;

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
    } else if (res.reason === 'exclusive_required') {
      audioEngine.playTap();
      triggerHaptic(12);
      setFeedback(
        item.exclusiveTo
          ? EXCLUSIVE_META[item.exclusiveTo].unlockHint
          : 'Este item é exclusivo de um plano VIP — ative em Energia / VIP.',
      );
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

  const handleBuyFurniture = (item: FurnitureItem) => {
    const res = buyFurniture(item.id);
    if (res.ok) {
      audioEngine.playPurchase();
      triggerHaptic([20, 30, 40]);
      setStageHappy(true);
      setFeedback(`${item.name} comprado e colocado em ${SLOT_LABELS[item.slot]}!`);
    } else if (res.reason === 'exclusive_required') {
      audioEngine.playTap();
      triggerHaptic(12);
      setFeedback(
        item.exclusiveTo
          ? EXCLUSIVE_META[item.exclusiveTo].unlockHint
          : 'Este móvel é exclusivo de um plano VIP — ative em Energia / VIP.',
      );
    } else if (res.reason === 'insufficient_stars') {
      audioEngine.playError();
      triggerHaptic(20);
      setFeedback(`Faltam ${item.cost - availableStars} estrelas para ${item.name}.`);
    }
  };

  const handleExclusiveLockedClick = (source: CosmeticExclusiveSource) => {
    audioEngine.playTap();
    triggerHaptic(10);
    setFeedback(EXCLUSIVE_META[source].unlockHint);
  };

  const handleEquipFurniture = (slot: FurnitureSlot, itemId: string | null) => {
    equipFurniture(slot, itemId);
    audioEngine.playEquip();
    triggerHaptic(12);
    setStageHappy(true);
    if (itemId === null) {
      setFeedback(`Móvel removido de ${SLOT_LABELS[slot]}.`);
    } else {
      const item = getFurnitureById(itemId);
      setFeedback(`${item?.name ?? 'Móvel'} colocado em ${SLOT_LABELS[slot]}!`);
    }
  };

  const handleExchangeStarsForEnergy = () => {
    const res = exchangeStarsForEnergy();
    if (res.ok) {
      audioEngine.playPurchase();
      triggerHaptic([16, 24]);
      setFeedback(`+${ENERGY_STAR_EXCHANGE_AMOUNT} ⚡ recarregados por ${ENERGY_STAR_EXCHANGE_COST} ⭐!`);
    } else if (res.reason === 'already_full') {
      audioEngine.playTap();
      setFeedback(`Energia já está cheia (${energy}/${MAX_ENERGY} ⚡)!`);
    } else {
      audioEngine.playError();
      triggerHaptic(20);
      const missing = Math.max(0, ENERGY_STAR_EXCHANGE_COST - availableStars);
      setFeedback(`Faltam ${missing} ⭐ para recarregar energia.`);
    }
  };

  const todayKey = getLocalDateKey();
  const isSandbox = rewardProvider.isSandboxMode();
  const hintAdCheck = canWatchRewardedAd('hints', {
    log: rewardedAdsLog,
    now: nowMs,
    today: todayKey,
    isOnline,
  });
  const hintCooldownSec = Math.ceil(hintAdCheck.cooldownRemainingMs / 1000);
  const supportProducts: ProductDefinition[] = [
    ...getShopProducts('bundle'),
    ...getShopProducts('stars'),
  ];

  const handleWatchHintAd = async () => {
    if (hintAdLoading) return;
    audioEngine.playTap();
    triggerHaptic(10);
    setHintAdLoading(true);
    try {
      const res = await rewardProvider.watchRewardedAd('hints', {
        log: rewardedAdsLog,
        now: Date.now(),
        today: getLocalDateKey(),
        isOnline,
        isVip: entitlements.tier === 'vip',
      });
      if (res.ok) {
        const claimed = claimRewardedAdBonus('hints', res.rewardAmount || REWARDED_HINTS_BONUS);
        audioEngine.playPurchase();
        triggerHaptic([14, 28]);
        setFeedback(
          `+${claimed.added} dicas adicionadas${res.simulated ? ' (Modo teste).' : '!'}`,
        );
      } else {
        setFeedback(res.message ?? 'Anúncio premiado indisponível agora.');
      }
    } finally {
      setHintAdLoading(false);
    }
  };

  const handleBuySupportProduct = async (product: ProductDefinition) => {
    if (buyingProductId) return;
    audioEngine.playTap();
    triggerHaptic(12);
    setBuyingProductId(product.id);
    try {
      const res = await rewardProvider.purchaseProduct(product.id);
      if (res.ok) {
        const applied = applyPurchasedProduct(product.id);
        audioEngine.playPurchase();
        triggerHaptic([16, 32]);
        setFeedback(
          applied.alreadyOwned
            ? `${product.name} já está na sua conta!`
            : `${product.name} aplicado com sucesso${res.simulated ? ' (Modo teste).' : '!'}`,
        );
      } else {
        setFeedback(res.message ?? 'Não foi possível concluir a compra agora.');
      }
    } finally {
      setBuyingProductId(null);
    }
  };

  const handleRestoreShopPurchases = async () => {
    if (restoringPurchases) return;
    audioEngine.playTap();
    triggerHaptic(10);
    setRestoringPurchases(true);
    try {
      const res = await rewardProvider.restorePurchases(ownedProductIds);
      if (res.ok) {
        const restored = applyRestoredPurchases(res.restoredProductIds);
        if (restored.length > 0) {
          audioEngine.playPurchase();
          setFeedback(`${restored.length} compra(s) restaurada(s).`);
        } else {
          setFeedback(res.message ?? 'Nenhuma compra anterior encontrada.');
        }
      } else {
        setFeedback(res.message ?? 'Restauração indisponível agora.');
      }
    } finally {
      setRestoringPurchases(false);
    }
  };

  const supportSection = (
    <section
      data-shop-support-section="true"
      className="milkfed-muted flex min-w-0 flex-col gap-2.5 rounded-2xl border p-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-500/20 text-amber-600 dark:text-amber-300">
            <Crown className="h-4.5 w-4.5" />
          </span>
          <div className="min-w-0">
            <h3 className="milkfed-text-primary text-[15px] leading-tight font-black">
              Apoio &amp; Kits
            </h3>
            <p className="milkfed-text-secondary text-[13px] font-semibold">
              100% opcionais e não-P2W
            </p>
          </div>
        </div>
        {isSandbox && (
          <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[13px] font-black text-amber-800 dark:text-amber-300">
            Modo teste
          </span>
        )}
      </div>

      {/* Card de anúncio premiado opcional (+2 dicas) */}
      <div className="milkfed-elevated flex min-w-0 flex-col gap-2 rounded-2xl border p-3">
        <div className="flex min-w-0 items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-500/15 text-sky-600 dark:text-sky-400">
              <Lightbulb className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="milkfed-text-primary text-[14px] leading-tight font-black">
                +{REWARDED_HINTS_BONUS} dicas grátis (opcional)
              </p>
              <p className="milkfed-text-secondary text-[13px] font-semibold">
                Saldo: {hintTokens} dicas • {hintAdCheck.remainingToday}/{REWARDED_AD_MAX_HINTS_PER_DAY} hoje
              </p>
            </div>
          </div>
        </div>

        {!isOnline && (
          <p className="flex items-center gap-1.5 rounded-xl bg-amber-500/10 px-2.5 py-1.5 text-[13px] font-bold text-amber-800 dark:text-amber-300">
            <WifiOff className="h-4 w-4 shrink-0" />
            <span>Disponível quando você estiver online.</span>
          </p>
        )}

        <button
          type="button"
          data-shop-rewarded-hint-btn="true"
          disabled={!hintAdCheck.allowed || hintAdLoading}
          onClick={() => void handleWatchHintAd()}
          className={`flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl px-3.5 py-2 text-sm font-black transition-transform active:scale-95 ${
            hintAdCheck.allowed && !hintAdLoading
              ? 'arcade-btn-3d border-b-sky-800 bg-sky-600 text-white shadow-xs'
              : 'milkfed-muted milkfed-text-secondary cursor-not-allowed border opacity-80'
          }`}
        >
          <PlayCircle className="h-4.5 w-4.5 shrink-0" />
          <span>
            {hintAdLoading
              ? 'Carregando anúncio...'
              : !isOnline
                ? 'Disponível online'
                : hintAdCheck.reason === 'daily_limit'
                  ? 'Limite diário atingido'
                  : hintAdCheck.reason === 'cooldown'
                    ? `Aguarde ${hintCooldownSec}s`
                    : `Assistir anúncio (+${REWARDED_HINTS_BONUS} dicas)`}
          </span>
        </button>
      </div>

      {/* 3 Kits não-P2W */}
      <div className="flex flex-col gap-2">
        {supportProducts.map((product) => {
          const isOwned =
            !product.consumable &&
            (ownedProductIds.includes(product.id) ||
              (product.grantsFounderKit && entitlements.founderKitOwned));
          const isBuying = buyingProductId === product.id;

          return (
            <div
              key={product.id}
              data-shop-product={product.id}
              className="milkfed-elevated flex min-w-0 flex-col gap-2 rounded-2xl border p-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <h4 className="milkfed-text-primary text-[15px] leading-tight font-black">
                      {product.name}
                    </h4>
                    {product.badge && (
                      <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[13px] font-black text-emerald-700 dark:text-emerald-300">
                        {product.badge}
                      </span>
                    )}
                  </div>
                  <p className="milkfed-text-secondary mt-0.5 text-[13px] leading-snug font-medium">
                    {product.tagline}
                  </p>
                </div>
                <span className="shrink-0 font-mono text-sm font-black text-[var(--accent-strong)]">
                  {product.priceLabel}
                </span>
              </div>

              <button
                type="button"
                data-shop-buy-product-btn={product.id}
                disabled={Boolean(isOwned) || isBuying}
                onClick={() => void handleBuySupportProduct(product)}
                className={`flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl px-3.5 py-2 text-sm font-black transition-transform active:scale-95 ${
                  isOwned
                    ? 'milkfed-muted cursor-default border text-emerald-700 dark:text-emerald-300'
                    : 'arcade-btn-3d border-b-amber-700 bg-amber-400 text-slate-950 shadow-xs'
                }`}
              >
                {isOwned ? (
                  <>
                    <Check className="h-4 w-4 stroke-[3]" />
                    <span>Adquirido</span>
                  </>
                ) : (
                  <>
                    <Star className="h-4 w-4 shrink-0 fill-current" />
                    <span>
                      {isBuying ? 'Processando...' : `Apoiar (${product.priceLabel})`}
                    </span>
                  </>
                )}
              </button>
            </div>
          );
        })}
      </div>

      <button
        type="button"
        data-shop-restore-purchases-btn="true"
        disabled={restoringPurchases}
        onClick={() => void handleRestoreShopPurchases()}
        className="milkfed-elevated milkfed-text-primary flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-b-2 px-3.5 py-2 text-sm font-black shadow-2xs transition-transform active:scale-95 disabled:opacity-60"
      >
        <RotateCcw className={`h-4 w-4 shrink-0 ${restoringPurchases ? 'animate-spin' : ''}`} />
        <span>{restoringPurchases ? 'Restaurando...' : 'Restaurar compras'}</span>
      </button>
    </section>
  );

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
            <p className="milkfed-text-secondary text-[13px] font-semibold">
              {embedded && activeTab === 'shop'
                ? 'Troque suas estrelas por brindes exclusivos'
                : 'Personagens anime, equipamentos e cenários'}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div
              data-shop-balance="true"
              className="milkfed-muted flex items-center gap-1 rounded-full border px-3 py-1 font-mono text-[13px] font-black"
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
          <div className="milkfed-elevated rounded-xl border border-[var(--accent-primary)]/40 px-3 py-1.5 text-center text-[13px] font-extrabold text-[var(--accent-strong)] shadow-2xs">
            {feedback}
          </div>
        </div>
      )}

      {/* Conteúdo rolável */}
      <div className={`min-h-0 flex-1 overflow-x-hidden overflow-y-auto p-3.5 ${embedded ? 'pb-8' : ''}`}>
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
                  data-house-toca-stage="true"
                  onClick={handleStageClick}
                  onPointerMove={handleStagePointerMove}
                  onPointerUp={handleStagePointerUp}
                  onPointerCancel={handleStagePointerUp}
                  className={`relative h-64 w-full touch-none overflow-hidden rounded-[1.25rem] border border-white/25 bg-slate-900 select-none sm:h-72 ${
                    isDraggingActor ? 'cursor-grabbing' : ''
                  }`}
                >
                  <HomeSceneBackdrop roomTheme={houseRoomTheme} lampLit={lampLit} />

                  {/* Camada de móveis 2.5D com Y-sorting real + Luminária e Cantinho clicáveis */}
                  <HouseDecorLayer
                    equippedFurniture={equippedFurniture}
                    progress={progress}
                    lampLit={lampLit}
                    onToggleLamp={handleToggleLamp}
                    onCornerClick={handleCornerInteract}
                  />

                  <div
                    style={{ zIndex: 990 }}
                    className="pointer-events-none absolute top-2.5 left-2.5 inline-flex items-center gap-1 rounded-full bg-slate-950/75 px-2.5 py-1 text-[13px] font-extrabold text-amber-300 backdrop-blur-xs"
                  >
                    <Sparkles className="h-3 w-3 shrink-0" />
                    <span>
                      {selectedActor === 'pet' && equippedPetId
                        ? 'Pet ativo • arraste ou toque no chão'
                        : 'Avatar ativo • arraste ou toque no chão'}
                    </span>
                  </div>

                  {/* Marcador animado no chão indicando o ponto de destino */}
                  {waypoint && (
                    <motion.div
                      key={waypoint.id}
                      data-house-waypoint="true"
                      style={{
                        left: `${waypoint.x}%`,
                        top: `${waypoint.y}%`,
                        zIndex: 695,
                      }}
                      initial={{ scale: 0.4, opacity: 0.95 }}
                      animate={{ scale: [0.6, 1.35, 1.05], opacity: [0.95, 0.85, 0] }}
                      transition={{ duration: 0.65, ease: 'easeOut' }}
                      className={`pointer-events-none absolute h-7 w-11 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 ${
                        waypoint.actor === 'pet'
                          ? 'border-sky-300 bg-sky-400/25'
                          : 'border-amber-300 bg-amber-400/25'
                      }`}
                    />
                  )}

                  {/* Sombra projetada no chão enquanto um personagem ou objeto está erguido no ar */}
                  {airDrag && airDrag.airHeight > 0 && (
                    <div
                      data-house-air-shadow="true"
                      style={{
                        left: `${airDrag.x}%`,
                        top: `${AIR_SHADOW_Y}%`,
                        zIndex: 696,
                        transform: `translate(-50%, -50%) scale(${Math.max(
                          0.45,
                          1 - airDrag.airHeight / 85,
                        ).toFixed(2)})`,
                        opacity: Math.max(0.24, 0.52 - airDrag.airHeight / 140),
                      }}
                      className={`pointer-events-none absolute rounded-full bg-slate-950 blur-[2.5px] ${
                        airDrag.kind === 'prop' ? 'h-2.5 w-9' : 'h-3.5 w-16'
                      }`}
                    />
                  )}

                  {/* 3 Objetos Interativos Toca World (Controle, Bola, Petisco) */}
                  {HOUSE_PROPS.map((prop) => {
                    const isDragged =
                      airDrag?.kind === 'prop' && airDrag.propId === prop.id;
                    const pos = isDragged
                      ? { x: airDrag.x, y: airDrag.y }
                      : propPositions[prop.id];
                    const scale = computePerspectiveScale(pos.y) * (isDragged ? 1.14 : 1);
                    const zIdx = isDragged ? 985 : computeDepthZIndex(pos.y, 2);

                    return (
                      <motion.div
                        key={prop.id}
                        data-house-prop={prop.id}
                        aria-label={`${prop.label} — arraste até o Avatar ou Pet`}
                        animate={{
                          left: `${pos.x}%`,
                          top: `${pos.y}%`,
                          scale,
                          rotate: isDragged ? -8 : 0,
                        }}
                        transition={
                          isDragged
                            ? { duration: 0.04 }
                            : { type: 'spring', stiffness: 360, damping: 24 }
                        }
                        style={{ zIndex: zIdx }}
                        onPointerDown={(e) => handlePropPointerDown(e, prop.id)}
                        className="absolute flex h-9 w-11 -translate-x-1/2 -translate-y-full cursor-grab items-end justify-center active:cursor-grabbing"
                      >
                        <HousePropSvg
                          propId={prop.id}
                          className="h-full w-full drop-shadow-[0_3px_4px_rgba(15,23,42,0.4)]"
                        />
                      </motion.div>
                    );
                  })}

                  {/* Avatar de corpo inteiro com física 2.5D, Y-sorting e poses Toca World */}
                  {(() => {
                    const isDragged =
                      airDrag?.kind === 'actor' && airDrag.actor === 'avatar';
                    const renderX = isDragged ? airDrag.x : houseAvatarPos.x;
                    const renderY = isDragged ? airDrag.y : houseAvatarPos.y;
                    const renderFlipX = isDragged ? airDrag.flipX : houseAvatarPos.flipX;
                    const renderPose: HousePose = isDragged ? 'pickedUp' : avatarPose;
                    const zIdx = isDragged
                      ? 980
                      : avatarPose === 'sitting'
                        ? 745
                        : computeDepthZIndex(renderY);

                    return (
                      <motion.div
                        data-house-actor="avatar"
                        animate={{
                          left: `${renderX}%`,
                          top: `${renderY}%`,
                          scale: computePerspectiveScale(renderY),
                        }}
                        transition={
                          isDragged
                            ? { duration: 0.04 }
                            : avatarDropSpring
                              ? { type: 'spring', stiffness: 360, damping: 24 }
                              : {
                                  type: 'tween',
                                  duration: avatarWalk.duration,
                                  ease: [0.22, 1, 0.36, 1],
                                }
                        }
                        style={{ zIndex: zIdx }}
                        onPointerDown={(e) => handleActorPointerDown(e, 'avatar')}
                        className="absolute -translate-x-1/2 -translate-y-full cursor-grab active:cursor-grabbing"
                      >
                        {selectedActor === 'avatar' && !isDragged && (
                          <span className="pointer-events-none absolute -bottom-1 left-1/2 h-3.5 w-14 -translate-x-1/2 rounded-full border-2 border-[#FFE600] bg-amber-400/20 shadow-[0_0_10px_rgba(255,230,0,0.85)]" />
                        )}
                        <AvatarCharacter
                          avatarId={equippedAvatarId}
                          outfitId={equippedOutfitId}
                          mood={stageHappy ? 'happy' : 'idle'}
                          flipX={renderFlipX}
                          walking={avatarWalk.active && !isDragged}
                          pose={renderPose}
                          landingBounceKey={avatarLandingKey}
                          heldPropEmoji={
                            avatarHeldProp ? getHousePropDef(avatarHeldProp).emoji : null
                          }
                          reactionEmoji={avatarReaction}
                          size={84}
                        />
                      </motion.div>
                    );
                  })()}

                  {/* Pet posicionável com física 2.5D, Y-sorting e poses Toca World */}
                  {equippedPetId ? (
                    (() => {
                      const isDragged =
                        airDrag?.kind === 'actor' && airDrag.actor === 'pet';
                      const renderX = isDragged ? airDrag.x : housePetPos.x;
                      const renderY = isDragged ? airDrag.y : housePetPos.y;
                      const renderFlipX = isDragged ? airDrag.flipX : housePetPos.flipX;
                      const renderPose: HousePose = isDragged ? 'pickedUp' : petPose;
                      const zIdx = isDragged
                        ? 980
                        : petPose === 'sitting'
                          ? 745
                          : computeDepthZIndex(renderY);

                      return (
                        <motion.div
                          data-house-actor="pet"
                          animate={{
                            left: `${renderX}%`,
                            top: `${renderY}%`,
                            scale: computePerspectiveScale(renderY),
                          }}
                          transition={
                            isDragged
                              ? { duration: 0.04 }
                              : petDropSpring
                                ? { type: 'spring', stiffness: 360, damping: 24 }
                                : {
                                    type: 'tween',
                                    duration: petWalk.duration,
                                    ease: [0.22, 1, 0.36, 1],
                                  }
                          }
                          style={{ zIndex: zIdx }}
                          onPointerDown={(e) => handleActorPointerDown(e, 'pet')}
                          className="absolute -translate-x-1/2 -translate-y-full cursor-grab active:cursor-grabbing"
                        >
                          {selectedActor === 'pet' && !isDragged && (
                            <span className="pointer-events-none absolute -bottom-1 left-1/2 h-3 w-11 -translate-x-1/2 rounded-full border-2 border-sky-300 bg-sky-400/20 shadow-[0_0_10px_rgba(56,189,248,0.85)]" />
                          )}
                          <PetCompanion
                            petId={equippedPetId}
                            mood={stageHappy ? 'happy' : 'idle'}
                            flipX={renderFlipX}
                            walking={petWalk.active && !isDragged}
                            pose={renderPose}
                            landingBounceKey={petLandingKey}
                            heldPropEmoji={
                              petHeldProp ? getHousePropDef(petHeldProp).emoji : null
                            }
                            reactionEmoji={petReaction}
                            size={58}
                          />
                        </motion.div>
                      );
                    })()
                  ) : (
                    <div
                      style={{ zIndex: 960 }}
                      className="pointer-events-none absolute right-2.5 bottom-2.5 rounded-2xl border border-dashed border-amber-300/70 bg-slate-950/70 px-2.5 py-1 text-[13px] font-bold text-amber-200 backdrop-blur-xs"
                    >
                      + Adote um pet na Loja!
                    </div>
                  )}
                </div>
              </div>

              {/* Seletor de 4 Cenários da Casa */}
              <div className="milkfed-card rounded-2xl border p-2.5">
                <p className="milkfed-text-secondary mb-1.5 flex items-center gap-1.5 text-[13px] font-black uppercase">
                  <Palette className="h-3.5 w-3.5 text-[var(--accent-strong)]" />
                  <span>Ambiente da Casa</span>
                </p>
                <div data-house-theme-picker="true" className="grid grid-cols-4 gap-1.5">
                  {HOUSE_ROOM_THEMES.map((rt) => {
                    const active = houseRoomTheme === rt.id;
                    const loaded = Boolean(loadedThemeThumbs[rt.id]);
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
                        <div className="relative h-9 w-full overflow-hidden bg-[var(--surface-muted)]">
                          {!loaded && (
                            <span
                              aria-hidden="true"
                              className="absolute inset-0 animate-pulse bg-[var(--surface-muted)]"
                            />
                          )}
                          <img
                            src={rt.bgUrl}
                            alt={rt.name}
                            onLoad={() =>
                              setLoadedThemeThumbs((prev) =>
                                prev[rt.id] ? prev : { ...prev, [rt.id]: true },
                              )
                            }
                            className="relative z-10 h-9 w-full object-cover"
                          />
                        </div>
                        <span className="milkfed-text-primary block truncate px-0.5 py-1 text-[13px] leading-tight font-extrabold">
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
                    className={`min-h-[40px] rounded-xl border px-3 py-1.5 text-[13px] font-extrabold transition-all ${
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
                      className={`min-h-[40px] rounded-xl border px-3 py-1.5 text-[13px] font-extrabold transition-all ${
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
                    className="milkfed-elevated milkfed-text-primary flex min-h-[40px] items-center gap-1 rounded-xl border px-3 py-1.5 text-[13px] font-bold active:scale-95"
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
                      setAvatarPose('standing');
                      setPetPose('standing');
                      setAvatarHeldProp(null);
                      setPetHeldProp(null);
                      setPropPositions({
                        gamepad: { ...HOUSE_PROPS[0].initial },
                        ball: { ...HOUSE_PROPS[1].initial },
                        treat: { ...HOUSE_PROPS[2].initial },
                      });
                      setFeedback('Posições restauradas na sala!');
                    }}
                    className="milkfed-elevated milkfed-text-primary flex min-h-[40px] items-center gap-1 rounded-xl border px-3 py-1.5 text-[13px] font-bold active:scale-95"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Centro</span>
                  </button>
                </div>
              </div>

              {/* Painel Decorar Sala (5 Slots de Móveis) */}
              <div
                data-house-decor-panel="true"
                className="milkfed-card rounded-2xl border p-2.5"
              >
                <div className="mb-2 flex items-center justify-between gap-2">
                  <p className="milkfed-text-secondary flex items-center gap-1.5 text-[13px] font-black uppercase">
                    <Armchair className="h-3.5 w-3.5 text-[var(--accent-strong)]" />
                    <span>Decorar Sala (5 Slots)</span>
                  </p>
                  <span className="milkfed-muted milkfed-text-primary rounded-full border px-2 py-0.5 font-mono text-[13px] font-black">
                    {equippedFurnitureCount}/5
                  </span>
                </div>

                {/* Seletor dos 5 slots */}
                <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5 sm:grid sm:grid-cols-5 sm:gap-1 sm:overflow-visible">
                  {FURNITURE_SLOTS.map((slot) => {
                    const active = activeDecorSlot === slot.id;
                    const hasItem = Boolean(equippedFurniture[slot.id]);
                    return (
                      <button
                        key={slot.id}
                        type="button"
                        data-decor-slot-tab={slot.id}
                        onClick={() => {
                          audioEngine.playTap();
                          setActiveDecorSlot(slot.id);
                        }}
                        className={`relative flex min-h-[40px] shrink-0 flex-col items-center justify-center rounded-xl border px-2.5 py-1 text-[13px] font-extrabold whitespace-nowrap transition-all active:scale-95 sm:px-1 ${
                          active
                            ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/16 text-[var(--accent-strong)]'
                            : 'milkfed-elevated milkfed-text-secondary'
                        }`}
                      >
                        <span className="truncate">{slot.label}</span>
                        {hasItem && (
                          <span className="mt-0.5 h-1.5 w-1.5 rounded-full bg-emerald-500" />
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Móveis desbloqueados no slot selecionado */}
                <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                  {equippedFurniture[activeDecorSlot] && (
                    <button
                      type="button"
                      data-decor-remove-btn={activeDecorSlot}
                      onClick={() => handleEquipFurniture(activeDecorSlot, null)}
                      className="milkfed-elevated milkfed-text-secondary flex min-h-[40px] items-center gap-1 rounded-xl border px-2.5 py-1.5 text-[13px] font-extrabold active:scale-95"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Remover</span>
                    </button>
                  )}

                  {unlockedForActiveSlot.map((item) => {
                    const isCurrent = equippedFurniture[activeDecorSlot] === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        data-decor-equip-btn={item.id}
                        onClick={() =>
                          handleEquipFurniture(activeDecorSlot, isCurrent ? null : item.id)
                        }
                        className={`flex min-h-[40px] items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-[13px] font-extrabold transition-all active:scale-95 ${
                          isCurrent
                            ? 'milkfed-elevated border-[var(--accent-primary)] text-[var(--accent-strong)] ring-2 ring-[var(--accent-primary)]/35'
                            : 'milkfed-elevated milkfed-text-primary'
                        }`}
                      >
                        <span className="flex h-6 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-900/85 p-0.5">
                          <FurnitureSvgPreview itemId={item.id} className="h-full w-full" />
                        </span>
                        <span>{item.name}</span>
                        {isCurrent && <Check className="h-3.5 w-3.5 text-emerald-500" />}
                      </button>
                    );
                  })}

                  <button
                    type="button"
                    data-decor-open-shop-btn="true"
                    onClick={() => {
                      audioEngine.playTap();
                      setShopFurnitureSlot(activeDecorSlot);
                      setShopCategory('furniture');
                      handleTabSwitch('shop');
                    }}
                    className="milkfed-muted flex min-h-[44px] items-center gap-1 rounded-xl border border-dashed border-[var(--accent-primary)]/60 px-2.5 py-1.5 text-[13px] font-extrabold text-[var(--accent-strong)] active:scale-95"
                  >
                    <ShoppingBag className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      {unlockedForActiveSlot.length === 0
                        ? `Comprar ${SLOT_LABELS[activeDecorSlot]}`
                        : 'Mais móveis'}
                    </span>
                  </button>
                </div>
              </div>

              {/* Resumo compacto/expansível da Estante de Troféus */}
              <div className="milkfed-card rounded-2xl border p-2.5">
                <button
                  type="button"
                  data-house-trophy-toggle="true"
                  onClick={() => {
                    audioEngine.playTap();
                    setTrophyPanelOpen((prev) => !prev);
                  }}
                  className="flex w-full items-center justify-between gap-2 text-left"
                >
                  <div className="flex items-center gap-2">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-400/20 text-amber-600 dark:text-amber-300">
                      <Trophy className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="milkfed-text-primary text-[13px] font-black uppercase">
                        Estante de Troféus ({trophySummary.unlockedCount}/{trophySummary.totalCount})
                      </p>
                      <p className="milkfed-text-secondary text-[13px] font-semibold">
                        🥇 {trophySummary.goldCount} Ouro • 🥈 {trophySummary.silverCount} Prata • 🥉{' '}
                        {trophySummary.bronzeCount} Bronze
                      </p>
                    </div>
                  </div>
                  <span className="milkfed-text-secondary flex h-7 w-7 items-center justify-center rounded-lg">
                    {trophyPanelOpen ? (
                      <ChevronUp className="h-4 w-4" />
                    ) : (
                      <ChevronDown className="h-4 w-4" />
                    )}
                  </span>
                </button>

                {trophyPanelOpen && (
                  <div className="mt-2.5 grid grid-cols-2 gap-1.5 border-t border-[var(--border-subtle)] pt-2.5">
                    {trophySummary.entries.map((entry) => {
                      const tierMeta = TROPHY_TIER_META[entry.tier];
                      return (
                        <div
                          key={entry.gameId}
                          className="milkfed-elevated flex items-center justify-between gap-1.5 rounded-xl border px-2 py-1.5"
                        >
                          <div className="min-w-0">
                            <p className="milkfed-text-primary truncate text-[13px] font-extrabold">
                              {entry.title}
                            </p>
                            <p className="milkfed-text-secondary font-mono text-[13px] font-bold">
                              {entry.wins} {entry.wins === 1 ? 'vitória' : 'vitórias'}
                            </p>
                          </div>
                          <span
                            className={`shrink-0 rounded-md px-1.5 py-0.5 text-[13px] font-black uppercase ${tierMeta.cls}`}
                          >
                            {tierMeta.label}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Resumo atual */}
              <div className="milkfed-muted grid grid-cols-3 gap-1.5 rounded-2xl border px-2 py-2 text-center">
                <div>
                  <div className="milkfed-text-secondary text-[13px] font-bold">
                    Personagem
                  </div>
                  <div className="milkfed-text-primary text-[13px] leading-tight font-black">
                    {avatarItem?.name ?? 'Haruto'}
                  </div>
                </div>
                <div>
                  <div className="milkfed-text-secondary text-[13px] font-bold">
                    Aura/Item
                  </div>
                  <div className="milkfed-text-primary text-[13px] leading-tight font-black">
                    {outfitItem?.name ?? 'Mochila'}
                  </div>
                </div>
                <div>
                  <div className="milkfed-text-secondary text-[13px] font-bold">
                    Pet
                  </div>
                  <div className="milkfed-text-primary text-[13px] leading-tight font-black">
                    {petItem?.name ?? 'Nenhum'}
                  </div>
                </div>
              </div>

              {/* Guarda-Roupa visual com miniaturas reais */}
              <div className="flex flex-col gap-3">
                <div>
                  <p className="milkfed-text-secondary mb-1.5 flex items-center gap-1.5 text-[13px] font-black uppercase">
                    <User className="h-3.5 w-3.5" />
                    <span>Meus Personagens ({unlockedAvatars.length})</span>
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {unlockedAvatars.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleEquip('avatar', item.id, item.name)}
                        className={`flex items-center gap-2 rounded-2xl border px-2.5 py-1.5 text-[13px] font-extrabold transition-all active:scale-95 ${
                          equippedAvatarId === item.id
                            ? 'milkfed-elevated border-[var(--accent-primary)] text-[var(--accent-strong)] ring-2 ring-[var(--accent-primary)]/35'
                            : 'milkfed-elevated milkfed-text-primary'
                        }`}
                      >
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-slate-900/85 p-0.5">
                          <AvatarVectorArt
                            avatarId={item.id}
                            mood="idle"
                            className="h-full w-full"
                          />
                        </span>
                        <span>{item.name}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="milkfed-text-secondary mb-1.5 flex items-center gap-1.5 text-[13px] font-black uppercase">
                    <Shirt className="h-3.5 w-3.5" />
                    <span>Minhas Auras &amp; Itens ({unlockedOutfits.length})</span>
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {unlockedOutfits.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleEquip('outfit', item.id, item.name)}
                        className={`flex min-h-[44px] items-center gap-2 rounded-2xl border px-2.5 py-1.5 text-[13px] font-extrabold transition-all active:scale-95 ${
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
                  <p className="milkfed-text-secondary mb-1.5 flex items-center gap-1.5 text-[13px] font-black uppercase">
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
                      className="milkfed-card flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-2xl border border-dashed border-[var(--accent-primary)]/60 py-3 text-[13px] font-extrabold text-[var(--accent-strong)] active:scale-[0.99]"
                    >
                      <Star className="h-4 w-4 shrink-0 fill-current" />
                      <span>Nenhum pet ainda — visitar Loja</span>
                    </button>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => handleEquip('pet', null, 'Sem Pet')}
                        className={`min-h-[44px] rounded-2xl border px-3 py-2 text-[13px] font-extrabold ${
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
                          className={`flex min-h-[44px] items-center gap-2 rounded-2xl border px-2.5 py-1.5 text-[13px] font-extrabold transition-all active:scale-95 ${
                            equippedPetId === item.id
                              ? 'milkfed-elevated border-[var(--accent-primary)] text-[var(--accent-strong)] ring-2 ring-[var(--accent-primary)]/35'
                              : 'milkfed-elevated milkfed-text-primary'
                          }`}
                        >
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-slate-900/85 p-0.5">
                            <PetVectorArt
                              petId={item.id}
                              mood="idle"
                              className="h-full w-full"
                            />
                          </span>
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
              {/* Card compacto de Recarga Rápida de Energia */}
              <div
                data-shop-energy-refill="true"
                className={`milkfed-card flex items-center justify-between gap-2.5 rounded-2xl border p-2.5 ${
                  entitlements.unlimitedEnergy
                    ? 'border-emerald-500/50 bg-gradient-to-r from-emerald-500/10 via-[var(--surface-card)] to-amber-500/10'
                    : ''
                }`}
              >
                <div className="flex min-w-0 items-center gap-2">
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                      entitlements.unlimitedEnergy
                        ? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-300'
                        : 'bg-amber-400/20 text-amber-600 dark:text-amber-300'
                    }`}
                  >
                    {entitlements.unlimitedEnergy ? (
                      <Crown className="h-4.5 w-4.5" />
                    ) : (
                      <Zap className="h-4.5 w-4.5 fill-current" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="milkfed-text-primary text-[13px] leading-tight font-black">
                      Recarga Rápida de Energia
                    </p>
                    {entitlements.unlimitedEnergy ? (
                      <p
                        data-shop-energy-unlimited="true"
                        className="mt-0.5 flex items-center gap-1 text-[13px] font-extrabold text-emerald-700 dark:text-emerald-300"
                      >
                        <InfinityIcon className="h-4 w-4 shrink-0" />
                        <span className="truncate">Energia Ilimitada (VIP ativo)</span>
                      </p>
                    ) : (
                      <p className="milkfed-text-secondary flex items-center gap-1 font-mono text-[13px] font-bold">
                        <Zap className="h-3.5 w-3.5 shrink-0 fill-amber-400 text-amber-500" />
                        <span>
                          Atual: {energy}/{MAX_ENERGY}
                        </span>
                      </p>
                    )}
                  </div>
                </div>

                {entitlements.unlimitedEnergy ? (
                  <span className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-[13px] font-black text-emerald-700 dark:text-emerald-300">
                    <Check className="h-4 w-4 shrink-0 stroke-[3]" />
                    <span>Ativo</span>
                  </span>
                ) : (
                  <button
                    type="button"
                    data-shop-energy-refill-btn="true"
                    onClick={handleExchangeStarsForEnergy}
                    className={`flex min-h-[44px] shrink-0 items-center gap-1 rounded-xl px-3 py-1.5 text-[13px] font-black transition-all ${
                      availableStars >= ENERGY_STAR_EXCHANGE_COST && energy < MAX_ENERGY
                        ? 'arcade-btn-3d border-b-amber-600 bg-amber-400 text-slate-950 shadow-xs'
                        : 'milkfed-elevated milkfed-text-secondary border active:scale-95'
                    }`}
                  >
                    <Zap className="h-3.5 w-3.5 shrink-0 fill-current" />
                    <span>+{ENERGY_STAR_EXCHANGE_AMOUNT} por {ENERGY_STAR_EXCHANGE_COST}</span>
                    <Star className="h-3.5 w-3.5 shrink-0 fill-current" />
                  </button>
                )}
              </div>

              {/* Filtros da Loja (sem aba Apoio no modo store_free) */}
              <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
                {visibleShopTabs.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    data-shop-cat={cat.id}
                    data-shop-category={cat.id}
                    onClick={() => {
                      audioEngine.playTap();
                      setShopCategory(cat.id);
                    }}
                    className={`flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-[13px] font-black whitespace-nowrap transition-all ${
                      effectiveShopCategory === cat.id
                        ? 'border-transparent bg-[var(--text-primary)] text-[var(--surface-bg)] shadow-xs'
                        : 'milkfed-elevated milkfed-text-secondary'
                    }`}
                  >
                    {cat.id === 'furniture' && <Armchair className="h-3.5 w-3.5 shrink-0" />}
                    {cat.id === 'support' && <Crown className="h-3.5 w-3.5 shrink-0" />}
                    <span>{cat.label}</span>
                  </button>
                ))}
              </div>

              {!storeFree && effectiveShopCategory === 'support' ? (
                supportSection
              ) : effectiveShopCategory === 'furniture' ? (
                <>
                  {/* Filtro por slot de móvel */}
                  <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        audioEngine.playTap();
                        setShopFurnitureSlot('all');
                      }}
                      className={`shrink-0 rounded-full border px-2.5 py-1 text-[13px] font-extrabold transition-all ${
                        shopFurnitureSlot === 'all'
                          ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/16 text-[var(--accent-strong)]'
                          : 'milkfed-elevated milkfed-text-secondary'
                      }`}
                    >
                      Todos ({visibleFurnitureCatalog.length})
                    </button>
                    {FURNITURE_SLOTS.map((slot) => (
                      <button
                        key={slot.id}
                        type="button"
                        onClick={() => {
                          audioEngine.playTap();
                          setShopFurnitureSlot(slot.id);
                        }}
                        className={`shrink-0 rounded-full border px-2.5 py-1 text-[13px] font-extrabold transition-all ${
                          shopFurnitureSlot === slot.id
                            ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/16 text-[var(--accent-strong)]'
                            : 'milkfed-elevated milkfed-text-secondary'
                        }`}
                      >
                        {slot.label}
                      </button>
                    ))}
                  </div>

                  {/* Grade dos 30 Móveis SVG */}
                  <div className="grid grid-cols-2 gap-2.5">
                    {filteredShopFurniture.map((item) => {
                      const owned = unlockedFurniture.includes(item.id);
                      const equipped = equippedFurniture[item.slot] === item.id;
                      const canAfford = availableStars >= item.cost;
                      const rarity = RARITY_BADGE[item.rarity];
                      const exclusiveMeta = item.exclusiveTo
                        ? EXCLUSIVE_META[item.exclusiveTo]
                        : null;

                      return (
                        <div
                          key={item.id}
                          data-shop-item={item.id}
                          className={`flex min-w-0 flex-col justify-between rounded-2xl border p-2.5 transition-all ${
                            equipped
                              ? 'milkfed-elevated border-[var(--accent-primary)] ring-2 ring-[var(--accent-primary)]/30'
                              : `milkfed-card ${RARITY_CARD_STYLE[item.rarity]}`
                          }`}
                        >
                          <div className="flex flex-col items-center text-center">
                            <div
                              style={{
                                background: `radial-gradient(circle at 50% 60%, ${item.accent}55 0%, ${item.accent}1F 42%, #0F172A 88%)`,
                              }}
                              className="relative flex h-28 w-full items-center justify-center overflow-hidden rounded-xl border border-white/10 px-2 pt-8 pb-2"
                            >
                              <div className="absolute inset-x-1.5 top-1.5 z-10 flex items-center justify-between gap-1">
                                <span
                                  className={`rounded-md px-1.5 py-0.5 text-[13px] leading-none font-black uppercase shadow-xs ${rarity.cls}`}
                                >
                                  {rarity.label}
                                </span>
                                <span className="truncate rounded-md bg-slate-950/75 px-1.5 py-0.5 text-[13px] leading-none font-extrabold text-slate-200 uppercase">
                                  {SLOT_LABELS[item.slot]}
                                </span>
                              </div>
                              <FurnitureSvgPreview
                                itemId={item.id}
                                className="h-18 w-24 object-contain drop-shadow-[0_6px_10px_rgba(0,0,0,0.5)]"
                              />
                            </div>

                            {exclusiveMeta && (
                              <span
                                className={`mt-2 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[13px] font-black ${exclusiveMeta.badgeCls}`}
                              >
                                <Crown className="h-3.5 w-3.5 shrink-0" />
                                <span>{exclusiveMeta.label}</span>
                              </span>
                            )}

                            <h3 className="milkfed-text-primary mt-1.5 text-[15px] leading-tight font-black">
                              {item.name}
                            </h3>
                            <p className="milkfed-text-secondary mt-0.5 line-clamp-2 text-[13px] leading-snug font-medium">
                              {item.description}
                            </p>
                          </div>

                          <div className="mt-2.5">
                            {owned ? (
                              <button
                                type="button"
                                onClick={() =>
                                  handleEquipFurniture(item.slot, equipped ? null : item.id)
                                }
                                className={`flex min-h-[44px] w-full items-center justify-center gap-1 rounded-xl px-2 py-2 text-[13px] font-black transition-all ${
                                  equipped
                                    ? 'arcade-btn-3d border-b-emerald-700 bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                                    : 'arcade-btn-3d border-b-orange-800 bg-orange-600 text-white'
                                }`}
                              >
                                {equipped ? (
                                  <>
                                    <Check className="h-4 w-4 shrink-0" />
                                    <span>Equipado</span>
                                  </>
                                ) : (
                                  <span>Equipar</span>
                                )}
                              </button>
                            ) : exclusiveMeta && item.exclusiveTo ? (
                              <button
                                type="button"
                                data-shop-exclusive-btn={item.id}
                                onClick={() => handleExclusiveLockedClick(item.exclusiveTo!)}
                                className={`flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl px-2 py-2 text-[13px] leading-tight font-black transition-transform active:scale-95 ${exclusiveMeta.btnCls}`}
                              >
                                <Crown className="h-4 w-4 shrink-0" />
                                <span>Desbloquear no VIP</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleBuyFurniture(item)}
                                className={`flex min-h-[44px] w-full items-center justify-center gap-1 rounded-xl px-2 py-2 text-[13px] font-black transition-all ${
                                  canAfford
                                    ? 'arcade-btn-3d border-b-amber-600 bg-amber-400 text-slate-950 shadow-xs'
                                    : 'milkfed-elevated milkfed-text-secondary border active:scale-95'
                                }`}
                              >
                                <Star className="h-3.5 w-3.5 shrink-0 fill-current" />
                                <span>
                                  {canAfford
                                    ? `Trocar ${item.cost}`
                                    : `Faltam ${item.cost - availableStars}`}
                                </span>
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              ) : (
                /* Grade de cosméticos (Avatares 12, Equipar 8, Pets 12) */
                <div className="grid grid-cols-2 gap-2.5">
                  {activeShopItems.map((item) => {
                    const owned = unlockedItems.includes(item.id);
                    const equipped = isEquipped(item);
                    const canAfford = availableStars >= item.cost;
                    const rarity = RARITY_BADGE[item.rarity];
                    const exclusiveMeta = item.exclusiveTo
                      ? EXCLUSIVE_META[item.exclusiveTo]
                      : null;

                    return (
                      <div
                        key={item.id}
                        data-shop-item={item.id}
                        className={`flex min-w-0 flex-col justify-between rounded-2xl border p-2.5 transition-all ${
                          equipped
                            ? 'milkfed-elevated border-[var(--accent-primary)] ring-2 ring-[var(--accent-primary)]/30'
                            : `milkfed-card ${RARITY_CARD_STYLE[item.rarity]}`
                        }`}
                      >
                        <div className="flex flex-col items-center text-center">
                          <div
                            style={{
                              background: `radial-gradient(circle at 50% 60%, ${item.accent}55 0%, ${item.accent}1F 42%, #0F172A 88%)`,
                            }}
                            className="relative flex h-34 w-full items-center justify-center overflow-hidden rounded-xl border border-white/10 px-1.5 pt-8 pb-1.5"
                          >
                            <span
                              className={`absolute top-1.5 left-1.5 z-10 rounded-md px-1.5 py-0.5 text-[13px] leading-none font-black uppercase shadow-xs ${rarity.cls}`}
                            >
                              {rarity.label}
                            </span>
                            {item.category === 'avatar' ? (
                              <div className="h-24 w-24 drop-shadow-[0_6px_12px_rgba(0,0,0,0.52)]">
                                <AvatarVectorArt
                                  avatarId={item.id}
                                  mood="idle"
                                  className="h-full w-full"
                                />
                              </div>
                            ) : item.category === 'pet' ? (
                              <div className="h-24 w-24 drop-shadow-[0_6px_12px_rgba(0,0,0,0.52)]">
                                <PetVectorArt
                                  petId={item.id}
                                  mood="idle"
                                  className="h-full w-full"
                                />
                              </div>
                            ) : (
                              <img
                                src={item.imageUrl}
                                alt={item.name}
                                className="h-22 w-22 object-contain drop-shadow-[0_4px_8px_rgba(0,0,0,0.5)]"
                              />
                            )}
                          </div>

                          {exclusiveMeta && (
                            <span
                              className={`mt-2 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[13px] font-black ${exclusiveMeta.badgeCls}`}
                            >
                              <Crown className="h-3.5 w-3.5 shrink-0" />
                              <span>{exclusiveMeta.label}</span>
                            </span>
                          )}

                          <h3 className="milkfed-text-primary mt-1.5 text-[15px] leading-tight font-black">
                            {item.name}
                          </h3>
                          <p className="milkfed-text-secondary mt-0.5 line-clamp-2 text-[13px] leading-snug font-medium">
                            {item.description}
                          </p>
                        </div>

                        <div className="mt-2.5">
                          {owned ? (
                            <button
                              type="button"
                              disabled={equipped}
                              onClick={() => handleEquip(item.category, item.id, item.name)}
                              className={`flex min-h-[44px] w-full items-center justify-center gap-1 rounded-xl px-2 py-2 text-[13px] font-black transition-all ${
                                equipped
                                  ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                                  : 'arcade-btn-3d border-b-violet-800 bg-violet-600 text-white'
                              }`}
                            >
                              {equipped ? (
                                <>
                                  <Check className="h-4 w-4 shrink-0" />
                                  <span>Equipado</span>
                                </>
                              ) : (
                                <span>Equipar</span>
                              )}
                            </button>
                          ) : exclusiveMeta && item.exclusiveTo ? (
                            <button
                              type="button"
                              data-shop-exclusive-btn={item.id}
                              onClick={() => handleExclusiveLockedClick(item.exclusiveTo!)}
                              className={`flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl px-2 py-2 text-[13px] leading-tight font-black transition-transform active:scale-95 ${exclusiveMeta.btnCls}`}
                            >
                              <Crown className="h-4 w-4 shrink-0" />
                              <span>Desbloquear no VIP</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleBuy(item)}
                              className={`flex min-h-[44px] w-full items-center justify-center gap-1 rounded-xl px-2 py-2 text-[13px] font-black transition-all ${
                                canAfford
                                  ? 'arcade-btn-3d border-b-amber-600 bg-amber-400 text-slate-950 shadow-xs'
                                  : 'milkfed-elevated milkfed-text-secondary border active:scale-95'
                              }`}
                            >
                              <Star className="h-3.5 w-3.5 shrink-0 fill-current" />
                              <span>
                                {canAfford
                                  ? `Trocar ${item.cost}`
                                  : `Faltam ${item.cost - availableStars}`}
                              </span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {!storeFree && effectiveShopCategory !== 'support' && supportSection}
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
