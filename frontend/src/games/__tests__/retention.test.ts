import { beforeEach, describe, expect, it } from 'vitest';
import { ALL_GAME_IDS } from '../../types/game';
import {
  DEFAULT_EQUIPPED_FURNITURE,
  DEFAULT_UNLOCKED_FURNITURE_IDS,
  FURNITURE_ITEMS,
  FURNITURE_SLOTS,
  getFurnitureById,
} from '../../data/furniture';
import {
  ACHIEVEMENTS_CATALOG,
  buildAchievementContext,
  computeRegeneratedEnergy,
  DAILY_CHEST_REWARD,
  ENERGY_COST_NEW_MATCH,
  ENERGY_FREE_REFILL_AMOUNT,
  ENERGY_REGEN_INTERVAL_MS,
  ENERGY_STAR_EXCHANGE_AMOUNT,
  ENERGY_STAR_EXCHANGE_COST,
  formatEnergyCountdown,
  getDailyChallengeForDate,
  getDailyMissionsForDate,
  getIsoWeekKey,
  getLocalDateKey,
  getMsUntilNextEnergy,
  getPreviousDateKey,
  MAX_ENERGY,
} from '../../data/retention';
import { rewardProvider } from '../../services/rewardProvider';
import {
  getAvailableStars,
  getUnclaimedDailyAndAchievementCount,
  useGameStore,
} from '../../store/useGameStore';

describe('Fase 3 — Energia, Retenção, Ofensiva, Conquistas e Minha Casa 2.0', () => {
  beforeEach(() => {
    useGameStore.getState().resetProgress();
  });

  it('regenera energia por timestamp sem ultrapassar MAX_ENERGY e preserva overflow', () => {
    const t0 = 1_700_000_000_000;
    const after9Min = computeRegeneratedEnergy(20, t0, t0 + 3 * ENERGY_REGEN_INTERVAL_MS + 30_000);
    expect(after9Min.energy).toBe(23);
    expect(after9Min.updatedAt).toBe(t0 + 3 * ENERGY_REGEN_INTERVAL_MS);

    // Cap em MAX_ENERGY
    const capped = computeRegeneratedEnergy(48, t0, t0 + 10 * ENERGY_REGEN_INTERVAL_MS);
    expect(capped.energy).toBe(MAX_ENERGY);

    // Preserva overflow vindo de baú/bônus
    const overflow = computeRegeneratedEnergy(65, t0, t0 + 5 * ENERGY_REGEN_INTERVAL_MS);
    expect(overflow.energy).toBe(65);

    // Contagem regressiva e formatação MM:SS
    const msLeft = getMsUntilNextEnergy(20, t0, t0 + 15_000);
    expect(msLeft).toBe(ENERGY_REGEN_INTERVAL_MS - 15_000);
    expect(formatEnergyCountdown(msLeft)).toBe('02:45');
    expect(getMsUntilNextEnergy(MAX_ENERGY, t0, t0 + 10_000)).toBe(0);
    expect(formatEnergyCountdown(0)).toBe('00:00');
  });

  it('consome -5 energia em nova partida, troca 5 estrelas por +15 energia e recarga grátis diária', () => {
    const store = useGameStore.getState();
    expect(store.energy).toBe(MAX_ENERGY);

    const firstMatch = store.consumeEnergyForNewMatch(ENERGY_COST_NEW_MATCH);
    expect(firstMatch).toEqual({ ok: true, remaining: MAX_ENERGY - ENERGY_COST_NEW_MATCH });

    // Recarga grátis 1x por dia (+15 ⚡, preservando overflow se passar de 50)
    const free1 = useGameStore.getState().claimDailyFreeRefill();
    expect(free1).toEqual({ ok: true });
    expect(useGameStore.getState().energy).toBe(
      MAX_ENERGY - ENERGY_COST_NEW_MATCH + ENERGY_FREE_REFILL_AMOUNT,
    );
    expect(rewardProvider.canOfferFreeDailyRefill(useGameStore.getState().lastFreeRefillDate, getLocalDateKey())).toBe(
      false,
    );

    const free2 = useGameStore.getState().claimDailyFreeRefill();
    expect(free2).toEqual({ ok: false, reason: 'already_claimed_today' });

    // Troca com energia cheia deve recusar
    expect(useGameStore.getState().exchangeStarsForEnergy()).toEqual({
      ok: false,
      reason: 'already_full',
    });

    // Reduz energia abaixo do teto para testar troca com saldo insuficiente e suficiente
    useGameStore.setState({ energy: 10, energyUpdatedAt: Date.now() });
    expect(useGameStore.getState().exchangeStarsForEnergy()).toEqual({
      ok: false,
      reason: 'insufficient_stars',
    });

    useGameStore.getState().awardBonusStars(ENERGY_STAR_EXCHANGE_COST);
    expect(useGameStore.getState().exchangeStarsForEnergy()).toEqual({ ok: true });
    expect(useGameStore.getState().energy).toBe(10 + ENERGY_STAR_EXCHANGE_AMOUNT);
    expect(useGameStore.getState().spentStars).toBe(ENERGY_STAR_EXCHANGE_COST);

    // Sem energia suficiente para nova partida
    useGameStore.setState({ energy: 3, energyUpdatedAt: Date.now() });
    expect(useGameStore.getState().consumeEnergyForNewMatch()).toEqual({ ok: false, remaining: 3 });

    // VIP possui energia ilimitada
    useGameStore.setState({
      entitlements: { tier: 'vip', unlimitedEnergy: true, adFree: true },
    });
    expect(useGameStore.getState().consumeEnergyForNewMatch()).toEqual({
      ok: true,
      remaining: MAX_ENERGY,
    });
    expect(rewardProvider.getVipPlans().length).toBeGreaterThan(0);
  });

  it('gera Desafio Diário determinístico e 3 Missões + Baú Diário coerentes', () => {
    const d1 = getDailyChallengeForDate('2026-06-15');
    const d1Again = getDailyChallengeForDate('2026-06-15');
    const d2 = getDailyChallengeForDate('2026-06-16');

    expect(d1).toEqual(d1Again);
    expect(d1.gameId).not.toBe(d2.gameId);
    expect(d1.rewardStars).toBe(5);
    expect(d1.rewardEnergy).toBe(10);
    expect(d1.rewardHints).toBe(1);

    const today = getLocalDateKey();
    const todayChallenge = getDailyChallengeForDate(today);
    const missions = getDailyMissionsForDate(today);
    expect(missions).toHaveLength(3);

    // Completa o jogo do Desafio Diário + 2 vitórias variadas + 1 vitória difícil
    const otherGame = todayChallenge.gameId === 'arrows' ? 'sudoku' : 'arrows';
    const initialHints = useGameStore.getState().hintTokens;
    useGameStore.getState().completeLevel(todayChallenge.gameId, 'hard', 3, 500);
    useGameStore.getState().completeLevel(otherGame, 'normal', 2, 300);
    useGameStore.getState().completeLevel(otherGame, 'hard', 3, 400);

    const stateAfterWins = useGameStore.getState();
    expect(stateAfterWins.dailyProgress.dailyChallengeCompleted).toBe(true);
    expect(stateAfterWins.dailyChallengesCompletedTotal).toBe(1);
    expect(stateAfterWins.hintTokens).toBe(initialHints + 1);
    expect(stateAfterWins.bonusStars).toBeGreaterThanOrEqual(5);

    // Resgata as 3 missões e o Baú Diário
    for (const mission of missions) {
      const claim = useGameStore.getState().claimDailyMission(mission.id);
      expect(claim.ok).toBe(true);
      expect(claim.stars).toBe(mission.rewardStars);
      expect(claim.energy).toBe(mission.rewardEnergy);
      // Não permite resgate duplicado
      expect(useGameStore.getState().claimDailyMission(mission.id).ok).toBe(false);
    }

    const chest = useGameStore.getState().claimDailyChest();
    expect(chest).toEqual({
      ok: true,
      stars: DAILY_CHEST_REWARD.stars,
      energy: DAILY_CHEST_REWARD.energy,
      hints: DAILY_CHEST_REWARD.hints,
    });
    expect(useGameStore.getState().claimDailyChest().ok).toBe(false);
  });

  it('cobre 100% dos jogos distintos em ALL_GAME_IDS.length dias consecutivos do Desafio Diário', () => {
    const start = new Date(2026, 0, 1);
    const seen = new Set<string>();
    for (let offset = 0; offset < ALL_GAME_IDS.length; offset += 1) {
      const d = new Date(start);
      d.setDate(start.getDate() + offset);
      const spec = getDailyChallengeForDate(getLocalDateKey(d));
      seen.add(spec.gameId);
    }
    expect(seen.size).toBe(ALL_GAME_IDS.length);
  });

  it('protege ofensiva automaticamente com Escudo Semanal ao pular 1 dia', () => {
    const today = getLocalDateKey();
    const twoDaysAgo = getPreviousDateKey(today, 2);

    useGameStore.setState({
      dailyStreak: 4,
      bestDailyStreak: 4,
      lastActiveDate: twoDaysAgo,
      streakHistoryDates: [twoDaysAgo],
      weeklyShieldWeekKey: null,
    });

    useGameStore.getState().completeLevel('arrows', 'easy', 2, 100);

    const afterShield = useGameStore.getState();
    expect(afterShield.dailyStreak).toBe(5);
    expect(afterShield.bestDailyStreak).toBe(5);
    expect(afterShield.weeklyShieldWeekKey).toBe(getIsoWeekKey(today));
    expect(afterShield.streakHistoryDates).toContain(today);

    // Se o escudo já foi usado nesta semana e pular 1 dia novamente, ofensiva reinicia em 1
    useGameStore.setState({
      dailyStreak: 5,
      lastActiveDate: twoDaysAgo,
      weeklyShieldWeekKey: getIsoWeekKey(today),
    });
    useGameStore.getState().completeLevel('sudoku', 'easy', 2, 100);
    expect(useGameStore.getState().dailyStreak).toBe(1);
  });

  it('possui exatamente 30 conquistas únicas, resgatáveis e contabilizadas no badge', () => {
    expect(ACHIEVEMENTS_CATALOG).toHaveLength(30);
    const uniqueIds = new Set(ACHIEVEMENTS_CATALOG.map((a) => a.id));
    expect(uniqueIds.size).toBe(30);

    expect(getUnclaimedDailyAndAchievementCount(useGameStore.getState())).toBe(0);

    useGameStore.getState().completeLevel('chess', 'easy', 3, 200);
    const ctx = buildAchievementContext(useGameStore.getState());
    expect(ctx.totalWins).toBe(1);
    expect(getUnclaimedDailyAndAchievementCount(useGameStore.getState())).toBeGreaterThanOrEqual(1);

    const claimed = useGameStore.getState().claimAchievement('ach-wins-1');
    expect(claimed.ok).toBe(true);
    expect(claimed.stars).toBe(2);
    expect(useGameStore.getState().claimAchievement('ach-wins-1').ok).toBe(false);
  });

  it('catálogo de móveis possui 30 itens nos 5 slots com compra e equipamento na Minha Casa 2.0', () => {
    expect(FURNITURE_SLOTS).toHaveLength(5);
    expect(FURNITURE_ITEMS).toHaveLength(30);

    const uniqueIds = new Set(FURNITURE_ITEMS.map((item) => item.id));
    expect(uniqueIds.size).toBe(30);
    for (const slot of FURNITURE_SLOTS) {
      expect(FURNITURE_ITEMS.some((item) => item.slot === slot.id)).toBe(true);
    }

    const store = useGameStore.getState();
    expect(store.unlockedFurniture).toEqual([...DEFAULT_UNLOCKED_FURNITURE_IDS]);
    expect(store.equippedFurniture).toEqual(DEFAULT_EQUIPPED_FURNITURE);

    // Compra negada sem estrelas
    expect(store.buyFurniture('furn-sofa-puff')).toEqual({
      ok: false,
      reason: 'insufficient_stars',
    });

    // Concede estrelas e compra sofá
    const puff = getFurnitureById('furn-sofa-puff')!;
    store.awardBonusStars(puff.cost + 4);
    expect(useGameStore.getState().buyFurniture(puff.id)).toEqual({ ok: true });

    const afterBuy = useGameStore.getState();
    expect(afterBuy.unlockedFurniture).toContain(puff.id);
    expect(afterBuy.equippedFurniture.sofa).toBe(puff.id);
    expect(
      getAvailableStars(
        afterBuy.progress,
        afterBuy.spentStars,
        afterBuy.lostStars,
        afterBuy.bonusStars,
      ),
    ).toBe(4);

    // Recompra bloqueada e desequipar funciona
    expect(afterBuy.buyFurniture(puff.id)).toEqual({ ok: false, reason: 'already_owned' });
    afterBuy.equipFurniture('sofa', null);
    expect(useGameStore.getState().equippedFurniture.sofa).toBeNull();
    useGameStore.getState().equipFurniture('sofa', puff.id);
    expect(useGameStore.getState().equippedFurniture.sofa).toBe(puff.id);
  });

  it('Fase 8: compras sandbox, VIP rank/dicas diárias, anúncios premiados e preservação em resetProgress', () => {
    // Limpa estado VIP/consentimento residual de testes anteriores
    useGameStore.setState({
      privacyConsent: { choice: 'unset', updatedAt: null },
      entitlements: { tier: 'free', unlimitedEnergy: false, adFree: false },
      vipPlanId: null,
      ownedProductIds: [],
      lastVipDailyHintsDate: null,
    });

    useGameStore.getState().setPrivacyConsent('non_personalized');
    expect(useGameStore.getState().privacyConsent.choice).toBe('non_personalized');
    expect(useGameStore.getState().privacyConsent.updatedAt).toBeTruthy();

    // Anúncios premiados: energy, hints e double_stars
    useGameStore.setState({ energy: 10, hintTokens: 2, bonusStars: 0 });
    const eRes = useGameStore.getState().claimRewardedAdBonus('energy');
    expect(eRes.added).toBe(15);
    expect(useGameStore.getState().energy).toBe(25);
    expect(useGameStore.getState().rewardedAdsLog.energyCount).toBe(1);

    const hRes = useGameStore.getState().claimRewardedAdBonus('hints');
    expect(hRes.added).toBe(2);
    expect(useGameStore.getState().hintTokens).toBe(4);
    expect(useGameStore.getState().rewardedAdsLog.hintsCount).toBe(1);

    const sRes = useGameStore.getState().claimRewardedAdBonus('double_stars', 6);
    expect(sRes.added).toBe(6);
    expect(useGameStore.getState().bonusStars).toBe(6);

    // Kit Fundador não duplica
    const fk1 = useGameStore.getState().applyPurchasedProduct('pack_founder_kit');
    expect(fk1).toEqual({ ok: true });
    expect(useGameStore.getState().bonusStars).toBe(156);
    expect(useGameStore.getState().hintTokens).toBe(9);
    const fk2 = useGameStore.getState().applyPurchasedProduct('pack_founder_kit');
    expect(fk2).toEqual({ ok: true, alreadyOwned: true });
    expect(useGameStore.getState().bonusStars).toBe(156);

    // Consumível pode comprar novamente
    useGameStore.getState().applyPurchasedProduct('pack_stars_100');
    expect(useGameStore.getState().bonusStars).toBe(256);

    // VIP mensal -> vitalício mantém maior nível e concede +3 dicas diárias uma única vez/dia
    const hintsBeforeVip = useGameStore.getState().hintTokens;
    useGameStore.getState().applyPurchasedProduct('vip_monthly');
    expect(useGameStore.getState().vipPlanId).toBe('vip_monthly');
    expect(useGameStore.getState().entitlements.tier).toBe('vip');
    expect(useGameStore.getState().entitlements.adFree).toBe(true);
    expect(useGameStore.getState().entitlements.unlimitedEnergy).toBe(true);
    expect(useGameStore.getState().hintTokens).toBe(hintsBeforeVip + 3);
    expect(useGameStore.getState().claimVipDailyHints()).toBe(0);

    // Restaurar mantendo maior nível (vip_lifetime > vip_monthly)
    useGameStore.getState().applyRestoredPurchases(['vip_lifetime', 'vip_monthly']);
    expect(useGameStore.getState().vipPlanId).toBe('vip_lifetime');
    expect(useGameStore.getState().entitlements.activePlanId).toBe('vip_lifetime');

    // resetProgress preserva compras, VIP e consentimento
    useGameStore.getState().resetProgress();
    const afterReset = useGameStore.getState();
    expect(afterReset.privacyConsent.choice).toBe('non_personalized');
    expect(afterReset.entitlements.tier).toBe('vip');
    expect(afterReset.vipPlanId).toBe('vip_lifetime');
    expect(afterReset.ownedProductIds).toContain('pack_founder_kit');
    expect(afterReset.ownedProductIds).toContain('vip_lifetime');
    expect(afterReset.bonusStars).toBe(0);
  });

  it('v5.1.0: Clube VIP Anual concede +5 dicas/dia, 2 escudos, +200 estrelas 1x/ano e 3 exclusivos', () => {
    useGameStore.setState({
      privacyConsent: { choice: 'unset', updatedAt: null },
      entitlements: { tier: 'free', unlimitedEnergy: false, adFree: false },
      vipPlanId: null,
      ownedProductIds: [],
      lastVipDailyHintsDate: null,
      lastAnnualVipStarsYear: null,
      streakShields: 1,
      weeklyShieldWeekKey: null,
      hintTokens: 2,
      bonusStars: 0,
      unlockedItems: ['av-astro', 'out-casual'],
      unlockedFurniture: [...DEFAULT_UNLOCKED_FURNITURE_IDS],
    });

    const currentYear = new Date().getFullYear();
    const res1 = useGameStore.getState().applyPurchasedProduct('vip_annual');
    expect(res1).toEqual({ ok: true });

    const s1 = useGameStore.getState();
    expect(s1.vipPlanId).toBe('vip_annual');
    expect(s1.hintTokens).toBe(7); // 2 + 5
    expect(s1.streakShields).toBe(2);
    expect(s1.bonusStars).toBe(200);
    expect(s1.lastAnnualVipStarsYear).toBe(currentYear);
    expect(s1.unlockedItems).toContain('av-club-cyber');
    expect(s1.unlockedItems).toContain('pet-phoenix');
    expect(s1.unlockedFurniture).toContain('furn-sofa-club-lounge');

    // Chamar de novo no mesmo ano NÃO duplica +200 estrelas nem dicas diárias
    const res2 = useGameStore.getState().applyPurchasedProduct('vip_annual');
    expect(res2).toEqual({ ok: true, alreadyOwned: true });
    expect(useGameStore.getState().bonusStars).toBe(200);
    expect(useGameStore.getState().claimVipDailyHints()).toBe(0);

    // Virada de semana em refreshRetention concede 2 escudos para VIP Anual
    useGameStore.setState({ streakShields: 0, weeklyShieldWeekKey: '2025-W01' });
    useGameStore.getState().refreshRetention();
    expect(useGameStore.getState().streakShields).toBe(2);

    // resetProgress mantém exclusivos, lastAnnualVipStarsYear e metadados do Cofre
    useGameStore.getState().setCloudVaultMeta('ARC-TEST-2345', '2026-12-29T20:00:00.000Z');
    useGameStore.getState().resetProgress();
    const afterReset = useGameStore.getState();
    expect(afterReset.unlockedItems).toContain('av-club-cyber');
    expect(afterReset.unlockedItems).toContain('pet-phoenix');
    expect(afterReset.unlockedFurniture).toContain('furn-sofa-club-lounge');
    expect(afterReset.lastAnnualVipStarsYear).toBe(currentYear);
    expect(afterReset.cloudVaultCode).toBe('ARC-TEST-2345');
    expect(afterReset.lastCloudBackupAt).toBe('2026-12-29T20:00:00.000Z');
    expect(afterReset.streakShields).toBe(2);
  });

  it('v5.1.0: VIP Vitalício concede +3 dicas/dia, 3 exclusivos e bloqueia compra direta de exclusivos', () => {
    useGameStore.setState({
      privacyConsent: { choice: 'unset', updatedAt: null },
      entitlements: { tier: 'free', unlimitedEnergy: false, adFree: false },
      vipPlanId: null,
      ownedProductIds: [],
      lastVipDailyHintsDate: null,
      lastAnnualVipStarsYear: null,
      streakShields: 1,
      weeklyShieldWeekKey: null,
      hintTokens: 3,
      bonusStars: 100,
      unlockedItems: ['av-astro', 'out-casual'],
      unlockedFurniture: [...DEFAULT_UNLOCKED_FURNITURE_IDS],
    });

    useGameStore.getState().applyPurchasedProduct('vip_lifetime');
    const state = useGameStore.getState();
    expect(state.vipPlanId).toBe('vip_lifetime');
    expect(state.hintTokens).toBe(6); // 3 + 3
    expect(state.unlockedItems).toContain('av-eternal-sovereign');
    expect(state.unlockedItems).toContain('pet-slime-crown');
    expect(state.unlockedFurniture).toContain('furn-rug-royal-crest');

    // Exclusivos do Clube Anual NÃO podem ser comprados com estrelas
    expect(useGameStore.getState().buyCosmetic('av-club-cyber')).toEqual({
      ok: false,
      reason: 'exclusive_required',
    });
    expect(useGameStore.getState().buyFurniture('furn-sofa-club-lounge')).toEqual({
      ok: false,
      reason: 'exclusive_required',
    });

    // Virada de semana concede 1 escudo para Vitalício (sem Anual)
    useGameStore.setState({ streakShields: 0, weeklyShieldWeekKey: '2025-W01' });
    useGameStore.getState().refreshRetention();
    expect(useGameStore.getState().streakShields).toBe(1);
  });

  it('v5.1.0: combo VIP Anual + Vitalício desbloqueia todos os 6 exclusivos e mantém +5 dicas/dia', () => {
    useGameStore.setState({
      privacyConsent: { choice: 'unset', updatedAt: null },
      entitlements: { tier: 'free', unlimitedEnergy: false, adFree: false },
      vipPlanId: null,
      ownedProductIds: [],
      lastVipDailyHintsDate: null,
      lastAnnualVipStarsYear: null,
      streakShields: 1,
      weeklyShieldWeekKey: null,
      hintTokens: 0,
      bonusStars: 0,
      unlockedItems: ['av-astro', 'out-casual'],
      unlockedFurniture: [...DEFAULT_UNLOCKED_FURNITURE_IDS],
    });

    useGameStore.getState().applyPurchasedProduct('vip_annual');
    useGameStore.getState().applyPurchasedProduct('vip_lifetime');

    const combo = useGameStore.getState();
    expect(combo.vipPlanId).toBe('vip_lifetime');
    expect(combo.ownedProductIds).toContain('vip_annual');
    expect(combo.ownedProductIds).toContain('vip_lifetime');
    expect(combo.unlockedItems).toContain('av-club-cyber');
    expect(combo.unlockedItems).toContain('pet-phoenix');
    expect(combo.unlockedItems).toContain('av-eternal-sovereign');
    expect(combo.unlockedItems).toContain('pet-slime-crown');
    expect(combo.unlockedFurniture).toContain('furn-sofa-club-lounge');
    expect(combo.unlockedFurniture).toContain('furn-rug-royal-crest');

    // Novo dia: +5 dicas/dia graças ao Clube Anual presente em ownedProductIds
    useGameStore.setState({ lastVipDailyHintsDate: '2025-01-01', hintTokens: 10 });
    expect(useGameStore.getState().claimVipDailyHints()).toBe(5);
    expect(useGameStore.getState().hintTokens).toBe(15);

    // applyRestoredPurchases também desbloqueia exclusivos e não duplica bônus anual no mesmo ano
    const starsBeforeRestore = useGameStore.getState().bonusStars;
    useGameStore.getState().applyRestoredPurchases(['vip_annual', 'vip_lifetime']);
    expect(useGameStore.getState().bonusStars).toBe(starsBeforeRestore);
  });

  it('v5.1.0: exportBackupSnapshot -> resetProgress -> importBackupSnapshot(merge) restaura estado completo', () => {
    useGameStore.setState({
      privacyConsent: { choice: 'personalized', updatedAt: '2026-12-29T12:00:00.000Z' },
      entitlements: { tier: 'free', unlimitedEnergy: false, adFree: false },
      vipPlanId: null,
      ownedProductIds: [],
      lastVipDailyHintsDate: null,
      lastAnnualVipStarsYear: null,
      streakShields: 1,
      weeklyShieldWeekKey: null,
      hintTokens: 3,
      bonusStars: 0,
      spentStars: 0,
      unlockedItems: ['av-astro', 'out-casual'],
      unlockedFurniture: [...DEFAULT_UNLOCKED_FURNITURE_IDS],
      cloudVaultCode: null,
      lastCloudBackupAt: null,
      favoriteGames: [],
    });

    const store = useGameStore.getState();
    store.completeLevel('chess', 'hard', 3, 1200);
    store.awardBonusStars(30);
    store.buyCosmetic('pet-cat');
    store.buyFurniture('furn-sofa-puff');
    store.toggleFavoriteGame('chess');
    store.applyPurchasedProduct('pack_founder_kit');
    store.applyPurchasedProduct('vip_annual');

    const snapshot = useGameStore.getState().exportBackupSnapshot();
    expect(snapshot.schemaVersion).toBe(2);
    expect(snapshot.unlockedItems).toContain('pet-cat');
    expect(snapshot.unlockedItems).toContain('av-club-cyber');
    expect(snapshot.unlockedFurniture).toContain('furn-sofa-puff');
    expect(snapshot.unlockedFurniture).toContain('furn-sofa-club-lounge');
    expect(snapshot.ownedProductIds).toContain('pack_founder_kit');
    expect(snapshot.ownedProductIds).toContain('vip_annual');
    expect(snapshot.favoriteGames).toContain('chess');

    // Simula perda local total (incluindo estado livre de VIP)
    useGameStore.getState().resetProgress();
    useGameStore.setState({
      entitlements: { tier: 'free', unlimitedEnergy: false, adFree: false },
      vipPlanId: null,
      ownedProductIds: [],
      lastAnnualVipStarsYear: null,
      unlockedItems: ['av-astro', 'out-casual'],
      unlockedFurniture: [...DEFAULT_UNLOCKED_FURNITURE_IDS],
      favoriteGames: [],
    });

    const importRes = useGameStore.getState().importBackupSnapshot(snapshot, 'merge');
    expect(importRes.ok).toBe(true);
    expect(importRes.restoredCosmetics).toBeGreaterThanOrEqual(3);
    expect(importRes.restoredFurniture).toBeGreaterThanOrEqual(2);
    expect(importRes.restoredProducts).toBe(2);

    const restored = useGameStore.getState();
    expect(restored.progress.chess.hard.wins).toBe(1);
    expect(restored.progress.chess.hard.bestScore).toBe(1200);
    expect(restored.bonusStars).toBe(snapshot.bonusStars);
    expect(restored.unlockedItems).toContain('pet-cat');
    expect(restored.unlockedItems).toContain('av-club-cyber');
    expect(restored.unlockedFurniture).toContain('furn-sofa-puff');
    expect(restored.unlockedFurniture).toContain('furn-sofa-club-lounge');
    expect(restored.ownedProductIds).toContain('pack_founder_kit');
    expect(restored.ownedProductIds).toContain('vip_annual');
    expect(restored.vipPlanId).toBe('vip_annual');
    expect(restored.favoriteGames).toContain('chess');
    expect(restored.privacyConsent.choice).toBe('personalized');
  });
});
