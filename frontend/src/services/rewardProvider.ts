import { importOptionalNativeModule, isNativePlatform } from './nativeBridge.ts';

// ── Retrocompatible Entitlements & Plans ────────────────────────────────────

export type EntitlementTier = 'free' | 'vip';

export type VipPlanId = 'vip_monthly' | 'vip_annual' | 'vip_lifetime';

export type ProductId =
  | VipPlanId
  | 'pack_founder_kit'
  | 'pack_stars_100'
  | 'pack_stars_300';

export type ProductCategory = 'vip' | 'bundle' | 'stars';

export interface Entitlements {
  tier: EntitlementTier;
  unlimitedEnergy: boolean;
  adFree: boolean;
  activePlanId?: VipPlanId;
  founderKitOwned?: boolean;
}

export const DEFAULT_ENTITLEMENTS: Entitlements = {
  tier: 'free',
  unlimitedEnergy: false,
  adFree: false,
};

export interface VipPlanPreview {
  id: string;
  name: string;
  tagline: string;
  priceLabel: string;
  perks: readonly string[];
  availableNow: boolean;
  billingPeriod?: 'monthly' | 'annual' | 'lifetime';
  priceBrl?: number;
  badge?: string;
  dailyHintsBonus?: number;
  weeklyShields?: number;
  annualStarsBonus?: number;
  exclusiveItemCount?: number;
}

export interface ProductDefinition {
  id: ProductId;
  category: ProductCategory;
  name: string;
  tagline: string;
  priceLabel: string;
  priceBrl: number;
  billingPeriod: 'monthly' | 'annual' | 'lifetime' | 'one_time';
  badge?: string;
  perks: readonly string[];
  starsBonus: number;
  hintsBonus: number;
  grantsVip: boolean;
  grantsFounderKit: boolean;
  consumable: boolean;
  nonPayToWin: boolean;
  dailyHintsBonus?: number;
  weeklyShields?: number;
  annualStarsBonus?: number;
  exclusiveCosmeticIds?: readonly string[];
  exclusiveFurnitureIds?: readonly string[];
}

// ── Rewarded Ads & Economy Constants ────────────────────────────────────────

export const REWARDED_AD_COOLDOWN_MS = 120_000;
export const REWARDED_AD_MAX_ENERGY_PER_DAY = 6;
export const REWARDED_AD_MAX_HINTS_PER_DAY = 5;
export const REWARDED_ENERGY_BONUS = 15;
export const REWARDED_HINTS_BONUS = 2;
export const VIP_DAILY_HINTS_BONUS = 3;
export const VIP_MONTHLY_DAILY_HINTS_BONUS = 3;
export const VIP_ANNUAL_DAILY_HINTS_BONUS = 5;
export const VIP_LIFETIME_DAILY_HINTS_BONUS = 3;
export const VIP_ANNUAL_STARS_BONUS = 200;
export const VIP_ANNUAL_WEEKLY_SHIELDS = 2;
export const DEFAULT_WEEKLY_SHIELDS = 1;

export function getVipDailyHintsBonus(planId: VipPlanId | null | undefined): number {
  if (planId === 'vip_annual') return VIP_ANNUAL_DAILY_HINTS_BONUS;
  if (planId === 'vip_monthly' || planId === 'vip_lifetime') return VIP_DAILY_HINTS_BONUS;
  return 0;
}

export function getWeeklyShieldAllowance(planId: VipPlanId | null | undefined): number {
  return planId === 'vip_annual' ? VIP_ANNUAL_WEEKLY_SHIELDS : DEFAULT_WEEKLY_SHIELDS;
}

/** Official Google AdMob Android Rewarded Video Test Unit ID (safe fallback). */
export const GOOGLE_ADMOB_TEST_REWARDED_ID_ANDROID =
  'ca-app-pub-3940256099942544/5224354917';

export const DEFAULT_SUPPORT_EMAIL = 'williamdevide@gmail.com';

function readEnvVar(key: string): string | undefined {
  try {
    const meta = import.meta as unknown as { env?: Record<string, string | undefined> };
    const metaValue = meta.env?.[key];
    if (typeof metaValue === 'string' && metaValue.trim().length > 0) {
      return metaValue.trim();
    }
  } catch {
    // Ignore import.meta access errors outside Vite/ESM
  }
  try {
    const nodeProcess = (
      globalThis as { process?: { env?: Record<string, string | undefined> } }
    ).process;
    const procValue = nodeProcess?.env?.[key];
    if (typeof procValue === 'string' && procValue.trim().length > 0) {
      return procValue.trim();
    }
  } catch {
    // Ignore process access errors in restricted runtimes
  }
  return undefined;
}

export function getSupportEmail(): string {
  return readEnvVar('VITE_SUPPORT_EMAIL') ?? DEFAULT_SUPPORT_EMAIL;
}

export function getMonetizationMode(): RewardProviderMode {
  const envMode = readEnvVar('VITE_MONETIZATION_MODE');
  if (envMode === 'store_free') {
    return 'store_free';
  }
  if (envMode === 'native' && isNativePlatform()) {
    return 'native';
  }
  return 'sandbox';
}

export function isStoreFreeMode(): boolean {
  return readEnvVar('VITE_MONETIZATION_MODE') === 'store_free';
}

export function isMonetizationUiEnabled(): boolean {
  return !isStoreFreeMode();
}

export function getAdMobRewardedUnitId(): string {
  return (
    readEnvVar('VITE_ADMOB_REWARDED_ID_ANDROID') ?? GOOGLE_ADMOB_TEST_REWARDED_ID_ANDROID
  );
}

export const ADMOB_REWARDED_AD_UNIT_ID = getAdMobRewardedUnitId();

// ── Catalog (6 Ethical SKUs) ────────────────────────────────────────────────

export const PRODUCT_CATALOG: readonly ProductDefinition[] = [
  {
    id: 'vip_monthly',
    category: 'vip',
    name: 'VIP Mensal',
    tagline: 'Energia ilimitada e jogos livres de anúncios com renovação mensal.',
    priceLabel: 'R$ 9,90/mês',
    priceBrl: 9.9,
    billingPeriod: 'monthly',
    perks: [
      'Energia ilimitada em todos os 50 jogos offline',
      'Zero anúncios em qualquer modo',
      `+${VIP_MONTHLY_DAILY_HINTS_BONUS} dicas extras por dia`,
      `${DEFAULT_WEEKLY_SHIELDS} Escudo de Ofensiva por semana`,
      'Cancele quando quiser na Google Play',
    ],
    starsBonus: 0,
    hintsBonus: 0,
    grantsVip: true,
    grantsFounderKit: false,
    consumable: false,
    nonPayToWin: true,
    dailyHintsBonus: VIP_MONTHLY_DAILY_HINTS_BONUS,
    weeklyShields: DEFAULT_WEEKLY_SHIELDS,
  },
  {
    id: 'vip_annual',
    category: 'vip',
    name: 'Clube VIP Anual',
    tagline: 'O pacote mais completo com extras recorrentes e cosméticos exclusivos do Clube.',
    priceLabel: 'R$ 49,90/ano',
    priceBrl: 49.9,
    billingPeriod: 'annual',
    badge: 'Mais completo • 58% OFF',
    perks: [
      '~R$ 4,16/mês (58% OFF comparado ao plano mensal)',
      'Energia ilimitada e zero anúncios por 12 meses',
      `+${VIP_ANNUAL_DAILY_HINTS_BONUS} dicas extras por dia`,
      `${VIP_ANNUAL_WEEKLY_SHIELDS} Escudos de Ofensiva por semana`,
      `+${VIP_ANNUAL_STARS_BONUS} estrelas/ano (bônus anual)`,
      '3 itens exclusivos do Clube (avatar Nova Clube, pet Fênix Solar e sofá Lounge Clube Anual)',
    ],
    starsBonus: 0,
    hintsBonus: 0,
    grantsVip: true,
    grantsFounderKit: false,
    consumable: false,
    nonPayToWin: true,
    dailyHintsBonus: VIP_ANNUAL_DAILY_HINTS_BONUS,
    weeklyShields: VIP_ANNUAL_WEEKLY_SHIELDS,
    annualStarsBonus: VIP_ANNUAL_STARS_BONUS,
    exclusiveCosmeticIds: ['av-club-cyber', 'pet-phoenix'],
    exclusiveFurnitureIds: ['furn-sofa-club-lounge'],
  },
  {
    id: 'vip_lifetime',
    category: 'vip',
    name: 'VIP Fundador Vitalício',
    tagline: 'Compra única para apoiar o projeto independente para sempre.',
    priceLabel: 'R$ 99,90',
    priceBrl: 99.9,
    billingPeriod: 'lifetime',
    badge: 'Para sempre',
    perks: [
      'Compra única sem mensalidades',
      'Energia ilimitada e zero anúncios para sempre',
      `+${VIP_LIFETIME_DAILY_HINTS_BONUS} dicas extras por dia eternas`,
      'Selo Coroa Dourada Vitalícia',
      '3 itens exclusivos Vitalício (avatar Soberano Eterno, pet Slime Coroa e tapete Brasão Real Vitalício)',
      'Restaurável via Play Store e Cofre de Backup',
    ],
    starsBonus: 0,
    hintsBonus: 0,
    grantsVip: true,
    grantsFounderKit: false,
    consumable: false,
    nonPayToWin: true,
    dailyHintsBonus: VIP_LIFETIME_DAILY_HINTS_BONUS,
    weeklyShields: DEFAULT_WEEKLY_SHIELDS,
    exclusiveCosmeticIds: ['av-eternal-sovereign', 'pet-slime-crown'],
    exclusiveFurnitureIds: ['furn-rug-royal-crest'],
  },
  {
    id: 'pack_founder_kit',
    category: 'bundle',
    name: 'Kit Fundador',
    tagline: 'Apoie o Offline Arcade com cosméticos exclusivos e bônus justo.',
    priceLabel: 'R$ 14,90',
    priceBrl: 14.9,
    billingPeriod: 'one_time',
    badge: 'Não-P2W',
    perks: [
      'Selo e cosméticos exclusivos de Fundador',
      '+150 ⭐ estrelas para customização',
      '+5 💡 dicas para puzzles difíceis',
      '100% cosmético e de conveniência — zero vantagem injusta',
    ],
    starsBonus: 150,
    hintsBonus: 5,
    grantsVip: false,
    grantsFounderKit: true,
    consumable: false,
    nonPayToWin: true,
  },
  {
    id: 'pack_stars_100',
    category: 'stars',
    name: 'Pacote 100 Estrelas',
    tagline: 'Reforço rápido de estrelas para a loja cosmética e trocas de energia.',
    priceLabel: 'R$ 4,90',
    priceBrl: 4.9,
    billingPeriod: 'one_time',
    perks: [
      '+100 ⭐ adicionadas imediatamente ao saldo local',
      'Use em skins, temas, móveis e recargas de energia',
    ],
    starsBonus: 100,
    hintsBonus: 0,
    grantsVip: false,
    grantsFounderKit: false,
    consumable: true,
    nonPayToWin: true,
  },
  {
    id: 'pack_stars_300',
    category: 'stars',
    name: 'Pacote 300 Estrelas',
    tagline: 'Mais economia para desbloquear coleções cosméticas da sua casa arcade.',
    priceLabel: 'R$ 11,90',
    priceBrl: 11.9,
    billingPeriod: 'one_time',
    badge: 'Economia',
    perks: [
      '+300 ⭐ adicionadas imediatamente ao saldo local',
      'Melhor custo por estrela entre os pacotes avulsos',
    ],
    starsBonus: 300,
    hintsBonus: 0,
    grantsVip: false,
    grantsFounderKit: false,
    consumable: true,
    nonPayToWin: true,
  },
] as const;

export function getProductById(productId: string): ProductDefinition | undefined {
  return PRODUCT_CATALOG.find((item) => item.id === productId);
}

export function getShopProducts(category?: ProductCategory): readonly ProductDefinition[] {
  if (!category) return PRODUCT_CATALOG;
  return PRODUCT_CATALOG.filter((item) => item.category === category);
}

export function getVipPlans(): readonly VipPlanPreview[] {
  return PRODUCT_CATALOG.filter(
    (item): item is ProductDefinition & { billingPeriod: 'monthly' | 'annual' | 'lifetime' } =>
      item.category === 'vip',
  ).map((plan) => ({
    id: plan.id,
    name: plan.name,
    tagline: plan.tagline,
    priceLabel: plan.priceLabel,
    perks: plan.perks,
    availableNow: true,
    billingPeriod: plan.billingPeriod,
    priceBrl: plan.priceBrl,
    badge: plan.badge,
    dailyHintsBonus: plan.dailyHintsBonus,
    weeklyShields: plan.weeklyShields,
    annualStarsBonus: plan.annualStarsBonus,
    exclusiveItemCount:
      (plan.exclusiveCosmeticIds?.length ?? 0) + (plan.exclusiveFurnitureIds?.length ?? 0),
  }));
}

export function canOfferFreeDailyRefill(lastDate: string | null, today: string): boolean {
  return lastDate !== today;
}

// ── Consent & Rewarded Ad Log Helpers ───────────────────────────────────────

export type PrivacyConsentChoice = 'unset' | 'non_personalized' | 'personalized';

export type RewardedAdPlacement = 'energy' | 'hints' | 'double_stars';

export interface RewardedAdLog {
  date: string;
  energyCount: number;
  hintsCount: number;
  lastAdAt: number;
}

export const DEFAULT_REWARDED_AD_LOG: RewardedAdLog = {
  date: '',
  energyCount: 0,
  hintsCount: 0,
  lastAdAt: 0,
};

export function createEmptyRewardedAdLog(date: string): RewardedAdLog {
  return {
    date,
    energyCount: 0,
    hintsCount: 0,
    lastAdAt: 0,
  };
}

function getLocalDateKeyFromMs(nowMs: number): string {
  const date = new Date(nowMs);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function normalizeLogForDate(log: RewardedAdLog | undefined, today: string): RewardedAdLog {
  if (!log || log.date !== today) {
    return {
      date: today,
      energyCount: 0,
      hintsCount: 0,
      lastAdAt: log && Number.isFinite(log.lastAdAt) ? Math.max(0, log.lastAdAt) : 0,
    };
  }
  return {
    date: log.date,
    energyCount: Number.isFinite(log.energyCount) ? Math.max(0, Math.floor(log.energyCount)) : 0,
    hintsCount: Number.isFinite(log.hintsCount) ? Math.max(0, Math.floor(log.hintsCount)) : 0,
    lastAdAt: Number.isFinite(log.lastAdAt) ? Math.max(0, log.lastAdAt) : 0,
  };
}

export function getRewardedAdRemainingToday(
  log: RewardedAdLog | undefined,
  placement: RewardedAdPlacement,
  today: string,
): number {
  if (placement === 'double_stars') {
    return Number.POSITIVE_INFINITY;
  }
  const normalized = normalizeLogForDate(log, today);
  if (placement === 'energy') {
    return Math.max(0, REWARDED_AD_MAX_ENERGY_PER_DAY - normalized.energyCount);
  }
  return Math.max(0, REWARDED_AD_MAX_HINTS_PER_DAY - normalized.hintsCount);
}

export function getRewardedAdCooldownRemaining(
  log: RewardedAdLog | undefined,
  now: number = Date.now(),
  cooldownMs: number = REWARDED_AD_COOLDOWN_MS,
): number {
  const lastAdAt = log?.lastAdAt ?? 0;
  if (!Number.isFinite(lastAdAt) || lastAdAt <= 0) {
    return 0;
  }
  const safeCooldown = Number.isFinite(cooldownMs) ? Math.max(0, cooldownMs) : 0;
  const elapsed = now - lastAdAt;
  if (elapsed < 0) {
    return safeCooldown;
  }
  return Math.max(0, safeCooldown - elapsed);
}

export interface CanWatchRewardedAdOptions {
  log?: RewardedAdLog;
  now?: number;
  today?: string;
  isOnline?: boolean;
  cooldownMs?: number;
}

export interface CanWatchRewardedAdResult {
  allowed: boolean;
  reason?: 'offline' | 'cooldown' | 'daily_limit';
  cooldownRemainingMs: number;
  remainingToday: number;
}

function resolveIsOnline(override?: boolean): boolean {
  if (typeof override === 'boolean') {
    return override;
  }
  if (typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean') {
    return navigator.onLine;
  }
  return true;
}

export function canWatchRewardedAd(
  placement: RewardedAdPlacement,
  options?: CanWatchRewardedAdOptions,
): CanWatchRewardedAdResult {
  const now = options?.now ?? Date.now();
  const today = options?.today ?? getLocalDateKeyFromMs(now);
  const cooldownMs = options?.cooldownMs ?? REWARDED_AD_COOLDOWN_MS;
  const remainingToday = getRewardedAdRemainingToday(options?.log, placement, today);
  const cooldownRemainingMs = getRewardedAdCooldownRemaining(options?.log, now, cooldownMs);

  if (!resolveIsOnline(options?.isOnline)) {
    return {
      allowed: false,
      reason: 'offline',
      cooldownRemainingMs,
      remainingToday,
    };
  }

  if (placement !== 'double_stars' && remainingToday <= 0) {
    return {
      allowed: false,
      reason: 'daily_limit',
      cooldownRemainingMs,
      remainingToday: 0,
    };
  }

  if (cooldownRemainingMs > 0) {
    return {
      allowed: false,
      reason: 'cooldown',
      cooldownRemainingMs,
      remainingToday,
    };
  }

  return {
    allowed: true,
    cooldownRemainingMs: 0,
    remainingToday,
  };
}

function applyRewardedAdToLog(
  log: RewardedAdLog | undefined,
  placement: RewardedAdPlacement,
  today: string,
  now: number,
): RewardedAdLog {
  const current = normalizeLogForDate(log, today);
  return {
    date: today,
    energyCount: placement === 'energy' ? current.energyCount + 1 : current.energyCount,
    hintsCount: placement === 'hints' ? current.hintsCount + 1 : current.hintsCount,
    lastAdAt: now,
  };
}

function getRewardAmountForPlacement(placement: RewardedAdPlacement): number {
  if (placement === 'energy') return REWARDED_ENERGY_BONUS;
  if (placement === 'hints') return REWARDED_HINTS_BONUS;
  return 2;
}

function formatBlockMessage(check: CanWatchRewardedAdResult): string {
  if (check.reason === 'offline') {
    return 'Conecte-se à internet para assistir a um anúncio premiado opcional.';
  }
  if (check.reason === 'daily_limit') {
    return 'Limite diário de anúncios premiados atingido. Volte amanhã!';
  }
  const seconds = Math.ceil(check.cooldownRemainingMs / 1000);
  return `Aguarde ${seconds}s antes de assistir ao próximo anúncio premiado.`;
}

function delay(ms: number): Promise<void> {
  if (ms <= 0) return Promise.resolve();
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

// ── Provider Interface & Implementations ────────────────────────────────────

export type RewardProviderMode = 'sandbox' | 'native' | 'store_free';

export interface InitializeAdsOptions {
  consent: PrivacyConsentChoice;
}

export interface InitializeAdsResult {
  ok: boolean;
  consent: PrivacyConsentChoice;
  adUnitId: string;
  simulated: boolean;
}

export interface WatchRewardedAdContext {
  log?: RewardedAdLog;
  now?: number;
  today?: string;
  isOnline?: boolean;
  delayMs?: number;
  isVip?: boolean;
}

export type RewardedAdFailureReason =
  | 'offline'
  | 'cooldown'
  | 'daily_limit'
  | 'unavailable'
  | 'dismissed';

export interface RewardedAdResult {
  ok: boolean;
  placement: RewardedAdPlacement;
  simulated: boolean;
  rewardAmount: number;
  updatedLog?: RewardedAdLog;
  reason?: RewardedAdFailureReason;
  message?: string;
  adUnitId?: string;
}

export interface PurchaseResult {
  ok: boolean;
  productId: ProductId;
  product?: ProductDefinition;
  simulated: boolean;
  transactionId?: string;
  reason?: 'cancelled' | 'unavailable' | 'unknown_product' | 'error';
  message?: string;
}

export interface RestorePurchasesResult {
  ok: boolean;
  restoredProductIds: ProductId[];
  simulated: boolean;
  message?: string;
}

export interface IRewardProvider {
  readonly mode: RewardProviderMode;
  isSandboxMode(): boolean;
  getVipPlans(): readonly VipPlanPreview[];
  getProducts(category?: ProductCategory): readonly ProductDefinition[];
  getProductById(productId: string): ProductDefinition | undefined;
  canOfferFreeDailyRefill(lastDate: string | null, today: string): boolean;
  initializeAds(options?: InitializeAdsOptions): Promise<InitializeAdsResult>;
  watchRewardedAd(
    placement: RewardedAdPlacement,
    context?: WatchRewardedAdContext,
  ): Promise<RewardedAdResult>;
  purchaseProduct(productId: ProductId): Promise<PurchaseResult>;
  restorePurchases(knownOwnedProductIds?: readonly ProductId[]): Promise<RestorePurchasesResult>;
}

const DEFAULT_SANDBOX_AD_DELAY_MS = 900;

export class WebSandboxRewardProvider implements IRewardProvider {
  readonly mode: RewardProviderMode = 'sandbox';
  private consent: PrivacyConsentChoice = 'unset';
  private readonly ownedNonConsumables = new Set<ProductId>();
  private txCounter = 0;

  isSandboxMode(): boolean {
    return true;
  }

  getVipPlans(): readonly VipPlanPreview[] {
    return getVipPlans();
  }

  getProducts(category?: ProductCategory): readonly ProductDefinition[] {
    return getShopProducts(category);
  }

  getProductById(productId: string): ProductDefinition | undefined {
    return getProductById(productId);
  }

  canOfferFreeDailyRefill(lastDate: string | null, today: string): boolean {
    return canOfferFreeDailyRefill(lastDate, today);
  }

  async initializeAds(options?: InitializeAdsOptions): Promise<InitializeAdsResult> {
    this.consent = options?.consent ?? this.consent;
    return {
      ok: true,
      consent: this.consent,
      adUnitId: getAdMobRewardedUnitId(),
      simulated: true,
    };
  }

  async watchRewardedAd(
    placement: RewardedAdPlacement,
    context?: WatchRewardedAdContext,
  ): Promise<RewardedAdResult> {
    const now = context?.now ?? Date.now();
    const today = context?.today ?? getLocalDateKeyFromMs(now);
    const adUnitId = getAdMobRewardedUnitId();

    const check = canWatchRewardedAd(placement, {
      log: context?.log,
      now,
      today,
      isOnline: context?.isVip ? true : context?.isOnline,
    });

    if (!check.allowed) {
      return {
        ok: false,
        placement,
        simulated: true,
        rewardAmount: 0,
        reason: check.reason,
        message: formatBlockMessage(check),
        adUnitId,
      };
    }

    const waitMs = context?.isVip ? 0 : (context?.delayMs ?? DEFAULT_SANDBOX_AD_DELAY_MS);
    await delay(waitMs);

    const rewardAmount = getRewardAmountForPlacement(placement);
    const updatedLog = applyRewardedAdToLog(context?.log, placement, today, now);

    return {
      ok: true,
      placement,
      simulated: true,
      rewardAmount,
      updatedLog,
      adUnitId,
      message: context?.isVip
        ? 'Benefício VIP sem anúncio aplicado.'
        : 'Anúncio simulado (modo sandbox) concluído com sucesso.',
    };
  }

  async purchaseProduct(productId: ProductId): Promise<PurchaseResult> {
    const product = getProductById(productId);
    if (!product) {
      return {
        ok: false,
        productId,
        simulated: true,
        reason: 'unknown_product',
        message: 'Produto não encontrado no catálogo.',
      };
    }

    if (!product.consumable) {
      this.ownedNonConsumables.add(product.id);
    }

    this.txCounter += 1;
    return {
      ok: true,
      productId: product.id,
      product,
      simulated: true,
      transactionId: `sandbox_${product.id}_${this.txCounter}`,
      message: `Compra simulada (${product.name}) concluída sem cobrança real.`,
    };
  }

  async restorePurchases(
    knownOwnedProductIds?: readonly ProductId[],
  ): Promise<RestorePurchasesResult> {
    const source = knownOwnedProductIds ?? Array.from(this.ownedNonConsumables);
    const uniqueRestorable = Array.from(
      new Set(
        source.filter((id) => {
          const def = getProductById(id);
          return Boolean(def && !def.consumable);
        }),
      ),
    );

    for (const id of uniqueRestorable) {
      this.ownedNonConsumables.add(id);
    }

    return {
      ok: true,
      restoredProductIds: uniqueRestorable,
      simulated: true,
      message:
        uniqueRestorable.length > 0
          ? `${uniqueRestorable.length} compra(s) restaurada(s) no modo sandbox.`
          : 'Nenhuma compra anterior encontrada para restaurar.',
    };
  }
}

interface AdMobPluginShape {
  initialize?: (options?: {
    initializeForTesting?: boolean;
    testingDevices?: string[];
  }) => Promise<void>;
  prepareRewardVideoAd?: (options: {
    adId: string;
    isTesting?: boolean;
    npa?: boolean;
  }) => Promise<unknown>;
  showRewardVideoAd?: () => Promise<{ amount?: number; type?: string } | undefined>;
}

export class NativeRewardProvider implements IRewardProvider {
  readonly mode: RewardProviderMode = 'native';
  private consent: PrivacyConsentChoice = 'unset';
  private initialized = false;

  isSandboxMode(): boolean {
    return false;
  }

  getVipPlans(): readonly VipPlanPreview[] {
    return getVipPlans();
  }

  getProducts(category?: ProductCategory): readonly ProductDefinition[] {
    return getShopProducts(category);
  }

  getProductById(productId: string): ProductDefinition | undefined {
    return getProductById(productId);
  }

  canOfferFreeDailyRefill(lastDate: string | null, today: string): boolean {
    return canOfferFreeDailyRefill(lastDate, today);
  }

  async initializeAds(options?: InitializeAdsOptions): Promise<InitializeAdsResult> {
    this.consent = options?.consent ?? this.consent;
    const adUnitId = getAdMobRewardedUnitId();
    const isTesting = adUnitId === GOOGLE_ADMOB_TEST_REWARDED_ID_ANDROID;

    const mod = await importOptionalNativeModule<{ AdMob?: AdMobPluginShape }>(
      '@capacitor-community/admob',
    );
    const admob = mod?.AdMob;
    if (!admob || typeof admob.initialize !== 'function') {
      return {
        ok: false,
        consent: this.consent,
        adUnitId,
        simulated: false,
      };
    }

    try {
      await admob.initialize({ initializeForTesting: isTesting });
      this.initialized = true;
      return {
        ok: true,
        consent: this.consent,
        adUnitId,
        simulated: false,
      };
    } catch {
      return {
        ok: false,
        consent: this.consent,
        adUnitId,
        simulated: false,
      };
    }
  }

  async watchRewardedAd(
    placement: RewardedAdPlacement,
    context?: WatchRewardedAdContext,
  ): Promise<RewardedAdResult> {
    const now = context?.now ?? Date.now();
    const today = context?.today ?? getLocalDateKeyFromMs(now);
    const adUnitId = getAdMobRewardedUnitId();

    const check = canWatchRewardedAd(placement, {
      log: context?.log,
      now,
      today,
      isOnline: context?.isVip ? true : context?.isOnline,
    });

    if (!check.allowed) {
      return {
        ok: false,
        placement,
        simulated: false,
        rewardAmount: 0,
        reason: check.reason,
        message: formatBlockMessage(check),
        adUnitId,
      };
    }

    if (context?.isVip) {
      return {
        ok: true,
        placement,
        simulated: false,
        rewardAmount: getRewardAmountForPlacement(placement),
        updatedLog: applyRewardedAdToLog(context?.log, placement, today, now),
        adUnitId,
        message: 'Benefício VIP sem anúncio aplicado.',
      };
    }

    const mod = await importOptionalNativeModule<{ AdMob?: AdMobPluginShape }>(
      '@capacitor-community/admob',
    );
    const admob = mod?.AdMob;
    if (
      !admob ||
      typeof admob.prepareRewardVideoAd !== 'function' ||
      typeof admob.showRewardVideoAd !== 'function'
    ) {
      return {
        ok: false,
        placement,
        simulated: false,
        rewardAmount: 0,
        reason: 'unavailable',
        adUnitId,
        message: 'Serviço de anúncios indisponível neste dispositivo no momento.',
      };
    }

    try {
      if (!this.initialized) {
        await this.initializeAds({ consent: this.consent });
      }
      await admob.prepareRewardVideoAd({
        adId: adUnitId,
        isTesting: adUnitId === GOOGLE_ADMOB_TEST_REWARDED_ID_ANDROID,
        npa: this.consent !== 'personalized',
      });
      const reward = await admob.showRewardVideoAd();
      if (!reward) {
        return {
          ok: false,
          placement,
          simulated: false,
          rewardAmount: 0,
          reason: 'dismissed',
          adUnitId,
          message: 'Vídeo fechado antes da conclusão.',
        };
      }
      return {
        ok: true,
        placement,
        simulated: false,
        rewardAmount: getRewardAmountForPlacement(placement),
        updatedLog: applyRewardedAdToLog(context?.log, placement, today, now),
        adUnitId,
      };
    } catch {
      return {
        ok: false,
        placement,
        simulated: false,
        rewardAmount: 0,
        reason: 'unavailable',
        adUnitId,
        message: 'Não foi possível exibir o anúncio agora. Tente novamente mais tarde.',
      };
    }
  }

  async purchaseProduct(productId: ProductId): Promise<PurchaseResult> {
    const product = getProductById(productId);
    if (!product) {
      return {
        ok: false,
        productId,
        simulated: false,
        reason: 'unknown_product',
        message: 'Produto não encontrado no catálogo.',
      };
    }
    return {
      ok: false,
      productId: product.id,
      product,
      simulated: false,
      reason: 'unavailable',
      message: 'Google Play Billing ainda não foi habilitado neste build.',
    };
  }

  async restorePurchases(): Promise<RestorePurchasesResult> {
    return {
      ok: false,
      restoredProductIds: [],
      simulated: false,
      message: 'Restauração nativa disponível somente com Google Play Billing ativo.',
    };
  }
}

export class StoreFreeRewardProvider implements IRewardProvider {
  readonly mode: RewardProviderMode = 'store_free';

  isSandboxMode(): boolean {
    return false;
  }

  getVipPlans(): readonly VipPlanPreview[] {
    return [];
  }

  getProducts(): readonly ProductDefinition[] {
    return [];
  }

  getProductById(): ProductDefinition | undefined {
    return undefined;
  }

  canOfferFreeDailyRefill(lastDate: string | null, today: string): boolean {
    return canOfferFreeDailyRefill(lastDate, today);
  }

  async initializeAds(options?: InitializeAdsOptions): Promise<InitializeAdsResult> {
    return {
      ok: true,
      consent: options?.consent ?? 'non_personalized',
      adUnitId: '',
      simulated: false,
    };
  }

  async watchRewardedAd(placement: RewardedAdPlacement): Promise<RewardedAdResult> {
    return {
      ok: false,
      placement,
      simulated: false,
      rewardAmount: 0,
      reason: 'unavailable',
      message: 'Anúncios premiados desativados nesta versão 100% gratuita.',
    };
  }

  async purchaseProduct(productId: ProductId): Promise<PurchaseResult> {
    return {
      ok: false,
      productId,
      simulated: false,
      reason: 'unavailable',
      message: 'Compras no app desativadas nesta versão 100% gratuita.',
    };
  }

  async restorePurchases(): Promise<RestorePurchasesResult> {
    return {
      ok: true,
      restoredProductIds: [],
      simulated: false,
      message: 'Esta versão é 100% gratuita e não possui compras para restaurar.',
    };
  }
}

export function createRewardProvider(): IRewardProvider {
  const mode = getMonetizationMode();
  if (mode === 'store_free') {
    return new StoreFreeRewardProvider();
  }
  if (mode === 'native') {
    return new NativeRewardProvider();
  }
  return new WebSandboxRewardProvider();
}

export const rewardProvider: IRewardProvider = createRewardProvider();
