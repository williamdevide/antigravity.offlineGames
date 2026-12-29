import { beforeEach, describe, expect, it } from 'vitest';
import {
  ALL_COSMETICS,
  AVATAR_ITEMS,
  DEFAULT_UNLOCKED_IDS,
  HOUSE_ROOM_THEMES,
  OUTFIT_ITEMS,
  PET_ITEMS,
  VIP_ANNUAL_EXCLUSIVE_COSMETICS,
  VIP_LIFETIME_EXCLUSIVE_COSMETICS,
} from '../../data/cosmetics';
import {
  FURNITURE_ITEMS,
  FURNITURE_SLOTS,
  VIP_ANNUAL_EXCLUSIVE_FURNITURE,
  VIP_LIFETIME_EXCLUSIVE_FURNITURE,
} from '../../data/furniture';
import {
  DEFAULT_AVATAR_POS,
  DEFAULT_PET_POS,
  getAvailableStars,
  getTotalEarnedStars,
  useGameStore,
} from '../../store/useGameStore';
import { audioEngine, type MusicTrackId } from '../../utils/audio';

describe('Cosméticos, Carteira de Estrelas e Trilhas Retrô', () => {
  beforeEach(() => {
    useGameStore.getState().resetProgress();
  });

  it('catálogo contém 12 avatares, 8 roupas, 12 pets e 30 móveis com IDs únicos e exclusivos VIP', () => {
    expect(AVATAR_ITEMS).toHaveLength(12);
    expect(OUTFIT_ITEMS).toHaveLength(8);
    expect(PET_ITEMS).toHaveLength(12);
    expect(ALL_COSMETICS).toHaveLength(32);

    const uniqueIds = new Set(ALL_COSMETICS.map((item) => item.id));
    expect(uniqueIds.size).toBe(32);
    for (const item of ALL_COSMETICS) {
      expect(item.imageUrl.startsWith('/cosmetics/')).toBe(true);
      const serialized = `${item.name} ${item.description}`.toLowerCase();
      expect(serialized).not.toContain('cassino');
    }
    const legacyAvatars = ['av-astro', 'av-luna', 'av-robo', 'av-ninja', 'av-wizard', 'av-king'];
    for (const id of legacyAvatars) {
      expect(AVATAR_ITEMS.find((a) => a.id === id)?.walkImageUrl?.endsWith('-walk.webp')).toBe(true);
    }
    expect(PET_ITEMS.find((p) => p.id === 'pet-cat')?.walkImageUrl).toBe('/cosmetics/pets/pet-cat-walk.webp');
    expect(PET_ITEMS.find((p) => p.id === 'pet-dog')?.walkImageUrl).toBe('/cosmetics/pets/pet-dog-walk.webp');
    expect(HOUSE_ROOM_THEMES.length).toBe(4);

    // Móveis: 30 total, 6 por slot, IDs únicos e zero referência a cassino
    expect(FURNITURE_ITEMS).toHaveLength(30);
    const uniqueFurnIds = new Set(FURNITURE_ITEMS.map((item) => item.id));
    expect(uniqueFurnIds.size).toBe(30);
    for (const slot of FURNITURE_SLOTS) {
      expect(FURNITURE_ITEMS.filter((item) => item.slot === slot.id)).toHaveLength(6);
    }
    for (const furn of FURNITURE_ITEMS) {
      const serialized = `${furn.name} ${furn.description}`.toLowerCase();
      expect(serialized).not.toContain('cassino');
    }

    // Exclusivos Clube VIP Anual vs Vitalício
    expect(VIP_ANNUAL_EXCLUSIVE_COSMETICS).toEqual(['av-club-cyber', 'pet-phoenix']);
    expect(VIP_LIFETIME_EXCLUSIVE_COSMETICS).toEqual(['av-eternal-sovereign', 'pet-slime-crown']);
    expect(VIP_ANNUAL_EXCLUSIVE_FURNITURE).toEqual(['furn-sofa-club-lounge']);
    expect(VIP_LIFETIME_EXCLUSIVE_FURNITURE).toEqual(['furn-rug-royal-crest']);

    for (const id of VIP_ANNUAL_EXCLUSIVE_COSMETICS) {
      expect(ALL_COSMETICS.find((item) => item.id === id)?.exclusiveTo).toBe('vip_annual');
    }
    for (const id of VIP_LIFETIME_EXCLUSIVE_COSMETICS) {
      expect(ALL_COSMETICS.find((item) => item.id === id)?.exclusiveTo).toBe('vip_lifetime');
    }
    for (const id of VIP_ANNUAL_EXCLUSIVE_FURNITURE) {
      expect(FURNITURE_ITEMS.find((item) => item.id === id)?.exclusiveTo).toBe('vip_annual');
    }
    for (const id of VIP_LIFETIME_EXCLUSIVE_FURNITURE) {
      expect(FURNITURE_ITEMS.find((item) => item.id === id)?.exclusiveTo).toBe('vip_lifetime');
    }
  });

  it('desconta saldo gastável ao comprar brinde sem zerar estrelas ganhas nos jogos', () => {
    const store = useGameStore.getState();
    expect(store.unlockedItems).toEqual([...DEFAULT_UNLOCKED_IDS]);
    expect(store.equippedAvatarId).toBe('av-astro');
    expect(store.equippedOutfitId).toBe('out-casual');
    expect(store.equippedPetId).toBeNull();

    // Tenta comprar sem estrelas suficientes
    const denied = store.buyCosmetic('pet-cat');
    expect(denied).toEqual({ ok: false, reason: 'insufficient_stars' });

    // Acumula 9 estrelas vencendo fases
    store.completeLevel('arrows', 'easy', 3, 300);
    store.completeLevel('spider', 'normal', 3, 500);
    store.completeLevel('soccer', 'hard', 3, 600);

    let nextState = useGameStore.getState();
    expect(getTotalEarnedStars(nextState.progress)).toBe(9);
    expect(getAvailableStars(nextState.progress, nextState.spentStars)).toBe(9);

    // Compra Pet Miau Pixel (5 estrelas) e Camisa 10 Seleção (3 estrelas)
    const buyPet = nextState.buyCosmetic('pet-cat');
    expect(buyPet).toEqual({ ok: true });

    const buyOutfit = useGameStore.getState().buyCosmetic('out-jersey');
    expect(buyOutfit).toEqual({ ok: true });

    nextState = useGameStore.getState();
    expect(nextState.spentStars).toBe(8);
    expect(getAvailableStars(nextState.progress, nextState.spentStars)).toBe(1);
    // Estrelas históricas dos jogos permanecem intactas
    expect(getTotalEarnedStars(nextState.progress)).toBe(9);
    // Compra equipa automaticamente
    expect(nextState.equippedPetId).toBe('pet-cat');
    expect(nextState.equippedOutfitId).toBe('out-jersey');

    // Impede recompra de item já desbloqueado
    expect(nextState.buyCosmetic('pet-cat')).toEqual({
      ok: false,
      reason: 'already_owned',
    });

    // Equipar e desequipar pet na Minha Casa
    nextState.equipCosmetic('pet', null);
    expect(useGameStore.getState().equippedPetId).toBeNull();
    useGameStore.getState().equipCosmetic('pet', 'pet-cat');
    expect(useGameStore.getState().equippedPetId).toBe('pet-cat');

    // Derrota preserva estrelas (política livre de punição), zera sequência e registra derrota
    const availableBeforeDefeat = getAvailableStars(
      useGameStore.getState().progress,
      useGameStore.getState().spentStars,
      useGameStore.getState().lostStars,
      useGameStore.getState().bonusStars,
    );
    const lost = useGameStore.getState().recordDefeat(1);
    expect(lost).toBe(0);
    const afterDefeat = useGameStore.getState();
    expect(
      getAvailableStars(
        afterDefeat.progress,
        afterDefeat.spentStars,
        afterDefeat.lostStars,
        afterDefeat.bonusStars,
      ),
    ).toBe(availableBeforeDefeat);
    expect(afterDefeat.lostStars).toBe(0);
    expect(afterDefeat.totalDefeats).toBe(1);
    expect(afterDefeat.currentWinStreak).toBe(0);
    expect(getTotalEarnedStars(afterDefeat.progress)).toBe(9);
    expect(afterDefeat.unlockedItems).toContain('pet-cat');

    // Nova derrota continua preservando estrelas sem gerar dívida
    const lostAgain = useGameStore.getState().recordDefeat(2);
    expect(lostAgain).toBe(0);
    expect(useGameStore.getState().totalDefeats).toBe(2);
    useGameStore.getState().completeLevel('battleship', 'easy', 2, 500);
    const recovered = useGameStore.getState();
    const dailyBonusDelta = recovered.bonusStars - afterDefeat.bonusStars;
    expect(
      getAvailableStars(
        recovered.progress,
        recovered.spentStars,
        recovered.lostStars,
        recovered.bonusStars,
      ),
    ).toBe(availableBeforeDefeat + 2 + dailyBonusDelta);
  });

  it('alterna todas as 6 trilhas chiptune retrô sem erros em ambiente headless', () => {
    const tracks: MusicTrackId[] = [
      'hub',
      'house',
      'arrows',
      'battleship',
      'spider',
      'soccer',
    ];
    for (const track of tracks) {
      audioEngine.setTrack(track);
      expect(audioEngine.getTrack()).toBe(track);
    }
  });

  it('reposiciona e gira Avatar e Pet na Minha Casa respeitando limites da sala', () => {
    const store = useGameStore.getState();
    expect(store.houseAvatarPos).toEqual(DEFAULT_AVATAR_POS);
    expect(store.housePetPos).toEqual(DEFAULT_PET_POS);

    // Move e valida clamp automático
    store.setHouseAvatarPos({ x: 99, y: 12, flipX: true });
    store.setHousePetPos({ x: 2, y: 98, flipX: true });
    const updated = useGameStore.getState();
    expect(updated.houseAvatarPos).toEqual({ x: 90, y: 71, flipX: true });
    expect(updated.housePetPos).toEqual({ x: 10, y: 95, flipX: true });

    // Restaura posições centrais e valida troca de tema da casa
    updated.resetHousePositions();
    expect(useGameStore.getState().houseAvatarPos).toEqual(DEFAULT_AVATAR_POS);
    expect(useGameStore.getState().housePetPos).toEqual(DEFAULT_PET_POS);

    updated.setHouseRoomTheme('night');
    expect(useGameStore.getState().houseRoomTheme).toBe('night');
  });
});
