import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeftRight,
  Check,
  Home,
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
  OUTFIT_ITEMS,
  PET_ITEMS,
  getCosmeticById,
  type CosmeticCategory,
  type CosmeticItem,
} from '../data/cosmetics';
import { getAvailableStars, useGameStore } from '../store/useGameStore';
import { audioEngine } from '../utils/audio';
import { triggerHaptic } from '../utils/haptics';
import { AvatarCharacter, HomeSceneBackdrop, PetCompanion } from './AvatarCanvas';

interface HouseShopModalProps {
  open: boolean;
  initialTab: 'house' | 'shop';
  onClose: () => void;
}

const CATEGORY_TABS: readonly {
  id: CosmeticCategory;
  label: string;
  items: readonly CosmeticItem[];
}[] = [
  { id: 'avatar', label: 'Avatares', items: AVATAR_ITEMS },
  { id: 'outfit', label: 'Roupas', items: OUTFIT_ITEMS },
  { id: 'pet', label: 'Pets', items: PET_ITEMS },
];

/**
 * Modal de personalização "Minha Casa" (palco + guarda-roupa) e "Loja de Brindes" por estrelas.
 */
export function HouseShopModal({ open, initialTab, onClose }: HouseShopModalProps) {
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
    buyCosmetic,
    equipCosmetic,
    setHouseAvatarPos,
    setHousePetPos,
    resetHousePositions,
  } = useGameStore();

  const [activeTab, setActiveTab] = useState<'house' | 'shop'>(initialTab);
  const [shopCategory, setShopCategory] = useState<CosmeticCategory>('avatar');
  const [selectedActor, setSelectedActor] = useState<'avatar' | 'pet'>('avatar');
  const [stageHappy, setStageHappy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const dragActorRef = useRef<{
    actor: 'avatar' | 'pet';
    startClientX: number;
    startClientY: number;
    hasMoved: boolean;
  } | null>(null);
  const suppressStageClickRef = useRef(0);

  useEffect(() => {
    if (open) {
      setActiveTab(initialTab);
      setFeedback(null);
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
    const nextFlip = Math.abs(dx) > 4 ? dx < 0 : currentPos.flipX;
    moveActorTo(activeTarget, coords.x, coords.y, nextFlip);
    audioEngine.playEquip();
    triggerHaptic(12);
    setStageHappy(true);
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

    const coords = toStageCoords(e.clientX, e.clientY);
    if (!coords) return;
    const dxClient = e.clientX - drag.startClientX;
    const nextFlip = Math.abs(dxClient) > 10 ? dxClient < 0 : undefined;
    moveActorTo(drag.actor, coords.x, coords.y, nextFlip);
  };

  const handleStagePointerUp = () => {
    const drag = dragActorRef.current;
    dragActorRef.current = null;
    if (!drag) return;
    suppressStageClickRef.current = performance.now() + 140;
    if (drag.hasMoved) {
      audioEngine.playCardPlace();
      triggerHaptic(10);
      setStageHappy(true);
    } else {
      audioEngine.playTap();
      setStageHappy(true);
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

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/65 p-3 backdrop-blur-xs sm:items-center"
        >
          <motion.div
            data-house-shop-modal="true"
            initial={{ y: 36, opacity: 0, scale: 0.96 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 24, opacity: 0, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
            className="pb-safe flex max-h-[92dvh] w-full max-w-md flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900"
          >
            {/* Cabeçalho */}
            <div className="flex shrink-0 items-center justify-between border-b border-slate-100 px-4 py-3 dark:border-slate-800">
              <div className="min-w-0">
                <h2 className="text-lg font-black text-slate-900 dark:text-white">
                  Minha Casa &amp; Brindes
                </h2>
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Troque estrelas das fases por visuais e pets
                </p>
              </div>

              <div className="flex items-center gap-2">
                <div
                  data-shop-balance="true"
                  className="flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-black text-amber-700 dark:border-amber-700/60 dark:bg-amber-950/60 dark:text-amber-300"
                >
                  <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                  <span>{availableStars}</span>
                </div>

                <button
                  type="button"
                  aria-label="Fechar minha casa e loja"
                  onClick={() => {
                    audioEngine.playTap();
                    onClose();
                  }}
                  className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-100 text-slate-600 active:scale-95 dark:bg-slate-800 dark:text-slate-300"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Abas principais */}
            <div className="grid shrink-0 grid-cols-2 gap-1.5 bg-slate-100/80 p-1.5 dark:bg-slate-950/60">
              <button
                type="button"
                data-tab-house="true"
                onClick={() => {
                  audioEngine.playTap();
                  setActiveTab('house');
                }}
                className={`flex items-center justify-center gap-1.5 rounded-2xl py-2 text-xs font-extrabold transition-all ${
                  activeTab === 'house'
                    ? 'bg-white text-indigo-600 shadow-xs dark:bg-slate-800 dark:text-indigo-300'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                <Home className="h-3.5 w-3.5" />
                <span>Minha Casa</span>
              </button>

              <button
                type="button"
                data-tab-shop="true"
                onClick={() => {
                  audioEngine.playTap();
                  setActiveTab('shop');
                }}
                className={`flex items-center justify-center gap-1.5 rounded-2xl py-2 text-xs font-extrabold transition-all ${
                  activeTab === 'shop'
                    ? 'bg-white text-amber-600 shadow-xs dark:bg-slate-800 dark:text-amber-300'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                <ShoppingBag className="h-3.5 w-3.5" />
                <span>Loja de Brindes</span>
              </button>
            </div>

            {/* Banner discreto de feedback */}
            {feedback && (
              <div className="mx-4 mt-2.5 shrink-0 rounded-xl bg-indigo-50 px-3 py-1.5 text-center text-[11px] font-bold text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300">
                {feedback}
              </div>
            )}

            {/* Conteúdo rolável */}
            <div className="min-h-0 flex-1 overflow-y-auto p-4">
              {activeTab === 'house' ? (
                <div className="flex flex-col gap-3">
                  {/* Palco interativo da Minha Casa: clique para selecionar/mover ou arraste livremente */}
                  <div
                    ref={stageRef}
                    data-house-stage="true"
                    onClick={handleStageClick}
                    onPointerMove={handleStagePointerMove}
                    onPointerUp={handleStagePointerUp}
                    onPointerCancel={handleStagePointerUp}
                    className="relative h-56 w-full touch-none overflow-hidden rounded-3xl border border-indigo-400/50 bg-slate-900 shadow-md select-none sm:h-60"
                  >
                    <HomeSceneBackdrop />

                    <div className="pointer-events-none absolute top-2.5 left-3 z-20 inline-flex items-center gap-1 rounded-full bg-slate-950/65 px-2.5 py-0.5 text-[11px] font-extrabold text-amber-300 backdrop-blur-xs">
                      <Sparkles className="h-3 w-3" />
                      <span>Arraste ou toque para mover</span>
                    </div>

                    {/* Avatar Chibi posicionável */}
                    <motion.div
                      data-house-actor="avatar"
                      animate={{
                        left: `${houseAvatarPos.x}%`,
                        top: `${houseAvatarPos.y}%`,
                        scale: 0.88 + ((houseAvatarPos.y - 54) / 38) * 0.16,
                      }}
                      transition={{ type: 'spring', stiffness: 280, damping: 24 }}
                      style={{ zIndex: Math.round(houseAvatarPos.y) }}
                      onPointerDown={(e) => handleActorPointerDown(e, 'avatar')}
                      className={`absolute -translate-x-1/2 -translate-y-full cursor-grab active:cursor-grabbing ${
                        selectedActor === 'avatar'
                          ? 'drop-shadow-[0_0_10px_rgba(250,204,21,0.75)]'
                          : ''
                      }`}
                    >
                      <AvatarCharacter
                        avatarId={equippedAvatarId}
                        outfitId={equippedOutfitId}
                        mood={stageHappy ? 'happy' : 'idle'}
                        flipX={houseAvatarPos.flipX}
                        size={86}
                      />
                    </motion.div>

                    {/* Pet Chibi posicionável */}
                    {equippedPetId ? (
                      <motion.div
                        data-house-actor="pet"
                        animate={{
                          left: `${housePetPos.x}%`,
                          top: `${housePetPos.y}%`,
                          scale: 0.86 + ((housePetPos.y - 54) / 38) * 0.16,
                        }}
                        transition={{ type: 'spring', stiffness: 280, damping: 24 }}
                        style={{ zIndex: Math.round(housePetPos.y) }}
                        onPointerDown={(e) => handleActorPointerDown(e, 'pet')}
                        className={`absolute -translate-x-1/2 -translate-y-full cursor-grab active:cursor-grabbing ${
                          selectedActor === 'pet'
                            ? 'drop-shadow-[0_0_10px_rgba(56,189,248,0.85)]'
                            : ''
                        }`}
                      >
                        <PetCompanion
                          petId={equippedPetId}
                          mood={stageHappy ? 'happy' : 'idle'}
                          flipX={housePetPos.flipX}
                          size={58}
                        />
                      </motion.div>
                    ) : (
                      <div className="pointer-events-none absolute right-3 bottom-3 z-20 rounded-2xl border border-dashed border-amber-300/60 bg-slate-950/60 px-2.5 py-1 text-[11px] font-bold text-amber-200 backdrop-blur-xs">
                        + Adote um pet na Loja!
                      </div>
                    )}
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
                        className={`rounded-xl border px-2.5 py-1.5 text-xs font-extrabold transition-all ${
                          selectedActor === 'avatar'
                            ? 'border-amber-400 bg-amber-50 text-amber-800 dark:border-amber-500/60 dark:bg-amber-950/60 dark:text-amber-200'
                            : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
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
                          className={`rounded-xl border px-2.5 py-1.5 text-xs font-extrabold transition-all ${
                            selectedActor === 'pet'
                              ? 'border-sky-400 bg-sky-50 text-sky-800 dark:border-sky-500/60 dark:bg-sky-950/60 dark:text-sky-200'
                              : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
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
                        className="flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-bold text-slate-700 active:scale-95 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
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
                        className="flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-bold text-slate-700 active:scale-95 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>Centro</span>
                      </button>
                    </div>
                  </div>

                  {/* Resumo atual */}
                  <div className="grid grid-cols-3 gap-2 rounded-2xl bg-slate-50 p-2.5 text-center dark:bg-slate-800/60">
                    <div>
                      <div className="text-[10px] font-bold text-slate-400">Avatar</div>
                      <div className="truncate text-xs font-extrabold text-slate-800 dark:text-slate-100">
                        {avatarItem?.name ?? 'Léo'}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] font-bold text-slate-400">Roupa</div>
                      <div className="truncate text-xs font-extrabold text-slate-800 dark:text-slate-100">
                        {outfitItem?.name ?? 'Arcade'}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] font-bold text-slate-400">Pet</div>
                      <div className="truncate text-xs font-extrabold text-slate-800 dark:text-slate-100">
                        {petItem?.name ?? 'Nenhum'}
                      </div>
                    </div>
                  </div>

                  {/* Guarda-Roupa desbloqueado */}
                  <div className="flex flex-col gap-3">
                    <div>
                      <p className="mb-1.5 flex items-center gap-1.5 text-[11px] font-black text-slate-500 uppercase">
                        <User className="h-3.5 w-3.5" />
                        <span>Meus Avatares ({unlockedAvatars.length})</span>
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {unlockedAvatars.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => handleEquip('avatar', item.id, item.name)}
                            className={`rounded-xl border px-2.5 py-1.5 text-xs font-bold transition-all active:scale-95 ${
                              equippedAvatarId === item.id
                                ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-200'
                                : 'border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                            }`}
                          >
                            {item.name}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <p className="mb-1.5 flex items-center gap-1.5 text-[11px] font-black text-slate-500 uppercase">
                        <Shirt className="h-3.5 w-3.5" />
                        <span>Minhas Roupas ({unlockedOutfits.length})</span>
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {unlockedOutfits.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => handleEquip('outfit', item.id, item.name)}
                            className={`rounded-xl border px-2.5 py-1.5 text-xs font-bold transition-all active:scale-95 ${
                              equippedOutfitId === item.id
                                ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-200'
                                : 'border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                            }`}
                          >
                            {item.name}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <p className="mb-1.5 flex items-center gap-1.5 text-[11px] font-black text-slate-500 uppercase">
                        <Sparkles className="h-3.5 w-3.5" />
                        <span>Meus Pets ({unlockedPets.length})</span>
                      </p>
                      {unlockedPets.length === 0 ? (
                        <button
                          type="button"
                          onClick={() => {
                            audioEngine.playTap();
                            setShopCategory('pet');
                            setActiveTab('shop');
                          }}
                          className="w-full rounded-2xl border border-dashed border-amber-300 bg-amber-50/70 py-2.5 text-xs font-extrabold text-amber-700 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-300"
                        >
                          Nenhum pet ainda — visitar Loja ⭐
                        </button>
                      ) : (
                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleEquip('pet', null, 'Sem Pet')}
                            className={`rounded-xl border px-2.5 py-1.5 text-xs font-bold ${
                              equippedPetId === null
                                ? 'border-slate-600 bg-slate-100 text-slate-900 dark:bg-slate-700 dark:text-white'
                                : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                            }`}
                          >
                            Sem Pet
                          </button>
                          {unlockedPets.map((item) => (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => handleEquip('pet', item.id, item.name)}
                              className={`rounded-xl border px-2.5 py-1.5 text-xs font-bold transition-all active:scale-95 ${
                                equippedPetId === item.id
                                  ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-200'
                                  : 'border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                              }`}
                            >
                              {item.name}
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
                        className={`rounded-xl border py-2 text-xs font-extrabold transition-all ${
                          shopCategory === cat.id
                            ? 'border-amber-400 bg-amber-50 text-amber-800 shadow-xs dark:border-amber-500/60 dark:bg-amber-950/60 dark:text-amber-200'
                            : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-950/50 dark:text-slate-400'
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

                      return (
                        <div
                          key={item.id}
                          data-shop-item={item.id}
                          className={`flex flex-col justify-between rounded-2xl border p-2.5 transition-all ${
                            equipped
                              ? 'border-indigo-400 bg-indigo-50/70 dark:border-indigo-500/60 dark:bg-indigo-950/40'
                              : 'border-slate-200 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-950/50'
                          }`}
                        >
                          <div className="flex flex-col items-center text-center">
                            <div className="flex h-20 w-full items-center justify-center rounded-xl bg-slate-900/90 p-1">
                              {item.category === 'avatar' && (
                                <AvatarCharacter
                                  avatarId={item.id}
                                  outfitId={equippedOutfitId}
                                  size={58}
                                />
                              )}
                              {item.category === 'outfit' && (
                                <AvatarCharacter
                                  avatarId={equippedAvatarId}
                                  outfitId={item.id}
                                  size={58}
                                />
                              )}
                              {item.category === 'pet' && <PetCompanion petId={item.id} size={56} />}
                            </div>

                            <h3 className="mt-2 text-xs font-black text-slate-900 dark:text-white">
                              {item.name}
                            </h3>
                            <p className="mt-0.5 line-clamp-2 text-xs leading-tight font-medium text-slate-500 dark:text-slate-400">
                              {item.description}
                            </p>
                          </div>

                          <div className="mt-2.5">
                            {owned ? (
                              <button
                                type="button"
                                disabled={equipped}
                                onClick={() => handleEquip(item.category, item.id, item.name)}
                                className={`flex w-full items-center justify-center gap-1 rounded-xl py-2 text-xs font-extrabold transition-all ${
                                  equipped
                                    ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                                    : 'bg-indigo-600 text-white active:scale-95'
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
                                className={`flex w-full items-center justify-center gap-1 rounded-xl py-2 text-xs font-extrabold transition-all active:scale-95 ${
                                  canAfford
                                    ? 'bg-amber-500 text-slate-950 shadow-xs'
                                    : 'border border-slate-200 bg-white text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400'
                                }`}
                              >
                                <Star className="h-3 w-3 fill-current" />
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
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
