import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  getNativeStatusBarTheme,
  hideNativeSplash,
  initNativeShell,
  isNativePlatform,
  STATUS_BAR_THEME_MAP,
  syncNativeStatusBar,
  triggerNativeImpact,
} from '../../services/nativeBridge';
import {
  ADMOB_REWARDED_AD_UNIT_ID,
  canOfferFreeDailyRefill,
  canWatchRewardedAd,
  createEmptyRewardedAdLog,
  DEFAULT_ENTITLEMENTS,
  DEFAULT_REWARDED_AD_LOG,
  DEFAULT_WEEKLY_SHIELDS,
  getProductById,
  getRewardedAdCooldownRemaining,
  getRewardedAdRemainingToday,
  getShopProducts,
  getVipDailyHintsBonus,
  getVipPlans,
  getWeeklyShieldAllowance,
  GOOGLE_ADMOB_TEST_REWARDED_ID_ANDROID,
  PRODUCT_CATALOG,
  REWARDED_AD_COOLDOWN_MS,
  REWARDED_AD_MAX_ENERGY_PER_DAY,
  REWARDED_AD_MAX_HINTS_PER_DAY,
  REWARDED_ENERGY_BONUS,
  REWARDED_HINTS_BONUS,
  rewardProvider,
  VIP_ANNUAL_DAILY_HINTS_BONUS,
  VIP_ANNUAL_STARS_BONUS,
  VIP_ANNUAL_WEEKLY_SHIELDS,
  VIP_DAILY_HINTS_BONUS,
  VIP_LIFETIME_DAILY_HINTS_BONUS,
  VIP_MONTHLY_DAILY_HINTS_BONUS,
  WebSandboxRewardProvider,
  type Entitlements,
  type IRewardProvider,
  type PrivacyConsentChoice,
  type ProductId,
  type RewardedAdLog,
  type VipPlanPreview,
} from '../../services/rewardProvider';

describe('monetization-core: catalog & retrocompatibility', () => {
  it('preserves retrocompatible exports and shapes', () => {
    const defaults: Entitlements = DEFAULT_ENTITLEMENTS;
    expect(defaults).toEqual({
      tier: 'free',
      unlimitedEnergy: false,
      adFree: false,
    });

    const provider: IRewardProvider = rewardProvider;
    expect(provider.mode).toBe('sandbox');
    expect(provider.isSandboxMode()).toBe(true);

    const plans: readonly VipPlanPreview[] = getVipPlans();
    expect(plans).toHaveLength(3);
    expect(provider.getVipPlans()).toEqual(plans);
    expect(plans.every((p) => p.availableNow)).toBe(true);

    expect(canOfferFreeDailyRefill(null, '2026-12-29')).toBe(true);
    expect(canOfferFreeDailyRefill('2026-12-28', '2026-12-29')).toBe(true);
    expect(canOfferFreeDailyRefill('2026-12-29', '2026-12-29')).toBe(false);
    expect(provider.canOfferFreeDailyRefill('2026-12-29', '2026-12-29')).toBe(false);
  });

  it('defines all 6 ethical SKUs with expected pricing and non-P2W flags', () => {
    const expectedIds: ProductId[] = [
      'vip_monthly',
      'vip_annual',
      'vip_lifetime',
      'pack_founder_kit',
      'pack_stars_100',
      'pack_stars_300',
    ];
    expect(PRODUCT_CATALOG).toHaveLength(6);
    expect(PRODUCT_CATALOG.map((p) => p.id)).toEqual(expectedIds);

    const monthly = getProductById('vip_monthly');
    const annual = getProductById('vip_annual');
    const lifetime = getProductById('vip_lifetime');

    expect(monthly).toMatchObject({
      category: 'vip',
      name: 'VIP Mensal',
      priceLabel: 'R$ 9,90/mês',
      priceBrl: 9.9,
      grantsVip: true,
      consumable: false,
      dailyHintsBonus: 3,
      weeklyShields: 1,
    });
    expect(annual).toMatchObject({
      category: 'vip',
      name: 'Clube VIP Anual',
      priceLabel: 'R$ 49,90/ano',
      priceBrl: 49.9,
      badge: 'Mais completo • 58% OFF',
      grantsVip: true,
      consumable: false,
      dailyHintsBonus: 5,
      weeklyShields: 2,
      annualStarsBonus: 200,
      exclusiveCosmeticIds: ['av-club-cyber', 'pet-phoenix'],
      exclusiveFurnitureIds: ['furn-sofa-club-lounge'],
    });
    expect(lifetime).toMatchObject({
      category: 'vip',
      name: 'VIP Fundador Vitalício',
      priceLabel: 'R$ 99,90',
      priceBrl: 99.9,
      badge: 'Para sempre',
      grantsVip: true,
      consumable: false,
      dailyHintsBonus: 3,
      weeklyShields: 1,
      exclusiveCosmeticIds: ['av-eternal-sovereign', 'pet-slime-crown'],
      exclusiveFurnitureIds: ['furn-rug-royal-crest'],
    });
    expect(annual!.priceBrl).toBeLessThan(lifetime!.priceBrl);
    expect(getProductById('pack_founder_kit')).toMatchObject({
      category: 'bundle',
      priceLabel: 'R$ 14,90',
      priceBrl: 14.9,
      starsBonus: 150,
      hintsBonus: 5,
      grantsFounderKit: true,
      consumable: false,
      nonPayToWin: true,
    });
    expect(getProductById('pack_stars_100')).toMatchObject({
      category: 'stars',
      priceLabel: 'R$ 4,90',
      starsBonus: 100,
      consumable: true,
    });
    expect(getProductById('pack_stars_300')).toMatchObject({
      category: 'stars',
      priceLabel: 'R$ 11,90',
      starsBonus: 300,
      consumable: true,
    });

    expect(getShopProducts('vip')).toHaveLength(3);
    expect(getShopProducts('bundle')).toHaveLength(1);
    expect(getShopProducts('stars')).toHaveLength(2);
    expect(getShopProducts()).toHaveLength(6);
    expect(getProductById('missing_sku')).toBeUndefined();
  });

  it('differentiates VIP annual vs lifetime helpers, exclusives, and plan previews', () => {
    expect(getVipDailyHintsBonus('vip_annual')).toBe(5);
    expect(getVipDailyHintsBonus('vip_monthly')).toBe(3);
    expect(getVipDailyHintsBonus('vip_lifetime')).toBe(3);
    expect(getVipDailyHintsBonus(null)).toBe(0);
    expect(getVipDailyHintsBonus(undefined)).toBe(0);

    expect(getWeeklyShieldAllowance('vip_annual')).toBe(2);
    expect(getWeeklyShieldAllowance('vip_monthly')).toBe(1);
    expect(getWeeklyShieldAllowance('vip_lifetime')).toBe(1);
    expect(getWeeklyShieldAllowance(null)).toBe(1);
    expect(getWeeklyShieldAllowance(undefined)).toBe(1);

    const annual = getProductById('vip_annual')!;
    const lifetime = getProductById('vip_lifetime')!;
    expect(annual.annualStarsBonus).toBe(200);
    expect(
      (annual.exclusiveCosmeticIds?.length ?? 0) + (annual.exclusiveFurnitureIds?.length ?? 0),
    ).toBe(3);
    expect(annual.exclusiveCosmeticIds).toEqual(['av-club-cyber', 'pet-phoenix']);
    expect(annual.exclusiveFurnitureIds).toEqual(['furn-sofa-club-lounge']);

    expect(
      (lifetime.exclusiveCosmeticIds?.length ?? 0) +
        (lifetime.exclusiveFurnitureIds?.length ?? 0),
    ).toBe(3);
    expect(lifetime.exclusiveCosmeticIds).toEqual(['av-eternal-sovereign', 'pet-slime-crown']);
    expect(lifetime.exclusiveFurnitureIds).toEqual(['furn-rug-royal-crest']);

    const plans = getVipPlans();
    expect(plans.find((p) => p.id === 'vip_monthly')).toMatchObject({
      dailyHintsBonus: 3,
      weeklyShields: 1,
      exclusiveItemCount: 0,
    });
    expect(plans.find((p) => p.id === 'vip_annual')).toMatchObject({
      dailyHintsBonus: 5,
      weeklyShields: 2,
      annualStarsBonus: 200,
      exclusiveItemCount: 3,
    });
    expect(plans.find((p) => p.id === 'vip_lifetime')).toMatchObject({
      dailyHintsBonus: 3,
      weeklyShields: 1,
      exclusiveItemCount: 3,
    });
  });

  it('exports the expected economy constants and official AdMob test ID fallback', () => {
    expect(REWARDED_AD_COOLDOWN_MS).toBe(120_000);
    expect(REWARDED_AD_MAX_ENERGY_PER_DAY).toBe(6);
    expect(REWARDED_AD_MAX_HINTS_PER_DAY).toBe(5);
    expect(REWARDED_ENERGY_BONUS).toBe(15);
    expect(REWARDED_HINTS_BONUS).toBe(2);
    expect(VIP_DAILY_HINTS_BONUS).toBe(3);
    expect(VIP_MONTHLY_DAILY_HINTS_BONUS).toBe(3);
    expect(VIP_ANNUAL_DAILY_HINTS_BONUS).toBe(5);
    expect(VIP_LIFETIME_DAILY_HINTS_BONUS).toBe(3);
    expect(VIP_ANNUAL_STARS_BONUS).toBe(200);
    expect(VIP_ANNUAL_WEEKLY_SHIELDS).toBe(2);
    expect(DEFAULT_WEEKLY_SHIELDS).toBe(1);
    expect(GOOGLE_ADMOB_TEST_REWARDED_ID_ANDROID).toBe(
      'ca-app-pub-3940256099942544/5224354917',
    );
    expect(ADMOB_REWARDED_AD_UNIT_ID).toBe(GOOGLE_ADMOB_TEST_REWARDED_ID_ANDROID);
    expect(DEFAULT_REWARDED_AD_LOG).toEqual({
      date: '',
      energyCount: 0,
      hintsCount: 0,
      lastAdAt: 0,
    });
  });
});

describe('monetization-core: rewarded ads rules & sandbox provider', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('computes cooldown, daily caps, date rollover, and offline blocking', () => {
    const today = '2026-12-29';
    const baseNow = 1_700_000_000_000;
    const emptyLog = createEmptyRewardedAdLog(today);

    expect(getRewardedAdRemainingToday(emptyLog, 'energy', today)).toBe(6);
    expect(getRewardedAdRemainingToday(emptyLog, 'hints', today)).toBe(5);
    expect(getRewardedAdRemainingToday(emptyLog, 'double_stars', today)).toBe(
      Number.POSITIVE_INFINITY,
    );
    expect(getRewardedAdCooldownRemaining(emptyLog, baseNow)).toBe(0);

    const recentLog: RewardedAdLog = {
      date: today,
      energyCount: 2,
      hintsCount: 5,
      lastAdAt: baseNow - 45_000,
    };

    expect(getRewardedAdCooldownRemaining(recentLog, baseNow)).toBe(75_000);
    expect(
      canWatchRewardedAd('energy', { log: recentLog, now: baseNow, today, isOnline: true }),
    ).toMatchObject({
      allowed: false,
      reason: 'cooldown',
      cooldownRemainingMs: 75_000,
      remainingToday: 4,
    });

    // Hints exhausted for the day
    expect(
      canWatchRewardedAd('hints', {
        log: recentLog,
        now: baseNow + 120_000,
        today,
        isOnline: true,
      }),
    ).toMatchObject({
      allowed: false,
      reason: 'daily_limit',
      remainingToday: 0,
    });

    // Rollover to next day resets daily cap
    expect(
      canWatchRewardedAd('hints', {
        log: recentLog,
        now: baseNow + 120_000,
        today: '2026-12-30',
        isOnline: true,
      }),
    ).toMatchObject({
      allowed: true,
      remainingToday: 5,
      cooldownRemainingMs: 0,
    });

    // double_stars ignores daily cap but still respects cooldown & offline
    expect(
      canWatchRewardedAd('double_stars', {
        log: recentLog,
        now: baseNow,
        today,
        isOnline: true,
      }),
    ).toMatchObject({
      allowed: false,
      reason: 'cooldown',
    });
    expect(
      canWatchRewardedAd('double_stars', {
        log: recentLog,
        now: baseNow + 120_000,
        today,
        isOnline: true,
      }),
    ).toMatchObject({
      allowed: true,
    });

    // Offline blocks ads
    expect(
      canWatchRewardedAd('energy', {
        log: emptyLog,
        now: baseNow,
        today,
        isOnline: false,
      }),
    ).toMatchObject({
      allowed: false,
      reason: 'offline',
    });
  });

  it('initializes ads with consent and runs rewarded ads in sandbox mode', async () => {
    const provider = new WebSandboxRewardProvider();
    const consent: PrivacyConsentChoice = 'non_personalized';
    const initRes = await provider.initializeAds({ consent });
    expect(initRes).toEqual({
      ok: true,
      consent: 'non_personalized',
      adUnitId: GOOGLE_ADMOB_TEST_REWARDED_ID_ANDROID,
      simulated: true,
    });

    const today = '2026-12-29';
    const now = 1_700_000_500_000;

    const energyRes = await provider.watchRewardedAd('energy', {
      log: createEmptyRewardedAdLog(today),
      now,
      today,
      isOnline: true,
      delayMs: 0,
    });
    expect(energyRes.ok).toBe(true);
    expect(energyRes.simulated).toBe(true);
    expect(energyRes.rewardAmount).toBe(REWARDED_ENERGY_BONUS);
    expect(energyRes.updatedLog).toEqual({
      date: today,
      energyCount: 1,
      hintsCount: 0,
      lastAdAt: now,
    });

    // Cooldown prevents immediate second ad
    const blockedRes = await provider.watchRewardedAd('hints', {
      log: energyRes.updatedLog,
      now: now + 30_000,
      today,
      isOnline: true,
      delayMs: 0,
    });
    expect(blockedRes.ok).toBe(false);
    expect(blockedRes.reason).toBe('cooldown');

    // double_stars after cooldown does not increment energyCount or hintsCount
    const doubleRes = await provider.watchRewardedAd('double_stars', {
      log: energyRes.updatedLog,
      now: now + REWARDED_AD_COOLDOWN_MS,
      today,
      isOnline: true,
      delayMs: 0,
    });
    expect(doubleRes.ok).toBe(true);
    expect(doubleRes.rewardAmount).toBe(2);
    expect(doubleRes.updatedLog).toEqual({
      date: today,
      energyCount: 1,
      hintsCount: 0,
      lastAdAt: now + REWARDED_AD_COOLDOWN_MS,
    });

    // Offline fails gracefully
    const offlineRes = await provider.watchRewardedAd('energy', {
      log: createEmptyRewardedAdLog(today),
      now,
      today,
      isOnline: false,
      delayMs: 0,
    });
    expect(offlineRes.ok).toBe(false);
    expect(offlineRes.reason).toBe('offline');
  });

  it('respects fake timers for default sandbox ad delay', async () => {
    vi.useFakeTimers();
    const provider = new WebSandboxRewardProvider();
    let settled = false;

    const promise = provider
      .watchRewardedAd('hints', {
        log: createEmptyRewardedAdLog('2026-12-29'),
        now: 1_700_000_000_000,
        today: '2026-12-29',
        isOnline: true,
      })
      .then((res) => {
        settled = true;
        return res;
      });

    await vi.advanceTimersByTimeAsync(500);
    expect(settled).toBe(false);

    await vi.advanceTimersByTimeAsync(450);
    const result = await promise;
    expect(settled).toBe(true);
    expect(result.ok).toBe(true);
    expect(result.rewardAmount).toBe(REWARDED_HINTS_BONUS);
  });

  it('handles sandbox purchases and restorePurchases cleanly', async () => {
    const provider = new WebSandboxRewardProvider();

    const emptyRestore = await provider.restorePurchases();
    expect(emptyRestore).toMatchObject({
      ok: true,
      restoredProductIds: [],
      simulated: true,
    });

    const buyVip = await provider.purchaseProduct('vip_lifetime');
    expect(buyVip.ok).toBe(true);
    expect(buyVip.simulated).toBe(true);
    expect(buyVip.product?.id).toBe('vip_lifetime');
    expect(buyVip.transactionId).toMatch(/^sandbox_vip_lifetime_/);

    const buyStars = await provider.purchaseProduct('pack_stars_100');
    expect(buyStars.ok).toBe(true);

    // Consumable stars are NOT restored, only non-consumables
    const restoredAfterBuy = await provider.restorePurchases();
    expect(restoredAfterBuy.restoredProductIds).toEqual(['vip_lifetime']);

    // Explicit list override deduplicates and filters out consumables
    const explicitRestore = await provider.restorePurchases([
      'pack_founder_kit',
      'pack_founder_kit',
      'pack_stars_300',
    ]);
    expect(explicitRestore.restoredProductIds).toEqual(['pack_founder_kit']);

    const unknownRes = await provider.purchaseProduct('invalid' as ProductId);
    expect(unknownRes.ok).toBe(false);
    expect(unknownRes.reason).toBe('unknown_product');
  });
});

describe('monetization-core: headless safety of nativeBridge', () => {
  it('safely no-ops in non-native Node/Vitest environment', async () => {
    expect(isNativePlatform()).toBe(false);
    expect(await syncNativeStatusBar('paper-light')).toBe(false);
    expect(await hideNativeSplash()).toBe(false);
    expect(await triggerNativeImpact('medium')).toBe(false);

    const cleanup = await initNativeShell({
      theme: 'paper-dark',
      onBackButton: () => true,
    });
    expect(typeof cleanup).toBe('function');
    expect(() => cleanup()).not.toThrow();
  });

  it('maps all 4 Milkfed themes and existing theme aliases to status bar styles', () => {
    expect(STATUS_BAR_THEME_MAP['paper-light']).toEqual({
      backgroundColor: '#F5EFEB',
      style: 'DARK',
    });
    expect(STATUS_BAR_THEME_MAP['paper-dark']).toEqual({
      backgroundColor: '#0F1117',
      style: 'LIGHT',
    });
    expect(STATUS_BAR_THEME_MAP['cobalt-arcade']).toEqual({
      backgroundColor: '#1E3A8A',
      style: 'LIGHT',
    });
    expect(STATUS_BAR_THEME_MAP['garden-mint']).toEqual({
      backgroundColor: '#ECFDF5',
      style: 'DARK',
    });
    expect(getNativeStatusBarTheme('bege').style).toBe('DARK');
    expect(getNativeStatusBarTheme('dark').style).toBe('LIGHT');
    expect(getNativeStatusBarTheme('unknown-theme')).toEqual(
      STATUS_BAR_THEME_MAP['paper-light'],
    );
  });
});
