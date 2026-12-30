import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_SUPPORT_EMAIL,
  StoreFreeRewardProvider,
  WebSandboxRewardProvider,
  createRewardProvider,
  getMonetizationMode,
  getSupportEmail,
  isMonetizationUiEnabled,
  isStoreFreeMode,
} from '../rewardProvider';

describe('rewardProvider: store_free compliance mode', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    delete process.env.VITE_MONETIZATION_MODE;
    delete process.env.VITE_SUPPORT_EMAIL;
  });

  it('defaults to sandbox when VITE_MONETIZATION_MODE is unset', () => {
    delete process.env.VITE_MONETIZATION_MODE;
    expect(getMonetizationMode()).toBe('sandbox');
    expect(isStoreFreeMode()).toBe(false);
    expect(isMonetizationUiEnabled()).toBe(true);

    const provider = createRewardProvider();
    expect(provider).toBeInstanceOf(WebSandboxRewardProvider);
    expect(provider.mode).toBe('sandbox');
    expect(provider.isSandboxMode()).toBe(true);
  });

  it('activates store_free helpers and StoreFreeRewardProvider when VITE_MONETIZATION_MODE=store_free', async () => {
    vi.stubEnv('VITE_MONETIZATION_MODE', 'store_free');

    expect(getMonetizationMode()).toBe('store_free');
    expect(isStoreFreeMode()).toBe(true);
    expect(isMonetizationUiEnabled()).toBe(false);

    const provider = createRewardProvider();
    expect(provider).toBeInstanceOf(StoreFreeRewardProvider);
    expect(provider.mode).toBe('store_free');
    expect(provider.isSandboxMode()).toBe(false);
    expect(provider.getVipPlans()).toEqual([]);
    expect(provider.getProducts()).toEqual([]);
    expect(provider.getProductById('vip_monthly')).toBeUndefined();
    expect(provider.canOfferFreeDailyRefill(null, '2026-12-30')).toBe(true);
    expect(provider.canOfferFreeDailyRefill('2026-12-30', '2026-12-30')).toBe(false);

    const initRes = await provider.initializeAds({ consent: 'non_personalized' });
    expect(initRes).toEqual({
      ok: true,
      consent: 'non_personalized',
      adUnitId: '',
      simulated: false,
    });

    const adRes = await provider.watchRewardedAd('energy');
    expect(adRes).toMatchObject({
      ok: false,
      placement: 'energy',
      simulated: false,
      rewardAmount: 0,
      reason: 'unavailable',
    });

    const purchaseRes = await provider.purchaseProduct('vip_annual');
    expect(purchaseRes).toMatchObject({
      ok: false,
      productId: 'vip_annual',
      simulated: false,
      reason: 'unavailable',
    });

    const restoreRes = await provider.restorePurchases(['vip_lifetime']);
    expect(restoreRes).toMatchObject({
      ok: true,
      restoredProductIds: [],
      simulated: false,
    });
  });

  it('exposes the official developer support email by default', () => {
    expect(DEFAULT_SUPPORT_EMAIL).toBe('williamdevide@gmail.com');
    expect(getSupportEmail()).toBe('williamdevide@gmail.com');
  });
});
