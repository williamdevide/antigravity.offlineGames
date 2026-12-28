export type EntitlementTier = 'free' | 'vip';

export interface Entitlements {
  tier: EntitlementTier;
  unlimitedEnergy: boolean;
  adFree: boolean;
}

export interface VipPlanPreview {
  id: string;
  name: string;
  tagline: string;
  priceLabel: string;
  perks: readonly string[];
  availableNow: boolean;
}

export interface IRewardProvider {
  readonly mode: 'offline' | 'play-billing';
  getVipPlans(): readonly VipPlanPreview[];
  canOfferFreeDailyRefill(lastDate: string | null, today: string): boolean;
}

export const DEFAULT_ENTITLEMENTS: Entitlements = {
  tier: 'free',
  unlimitedEnergy: false,
  adFree: false,
};

const OFFLINE_VIP_PLANS: readonly VipPlanPreview[] = [
  {
    id: 'vip-unlimited-energy',
    name: 'Passe Energia Ilimitada',
    tagline: 'Jogue novas partidas sem espera e apoie jogos 100% offline.',
    priceLabel: 'Em breve na Google Play',
    perks: [
      'Energia ilimitada para todas as novas partidas',
      'Experiência limpa, sem anúncios invasivos',
      'Retomar partidas salvas continua grátis para todos',
      'Progresso salvo localmente e 100% offline',
    ],
    availableNow: false,
  },
] as const;

export const rewardProvider: IRewardProvider = {
  mode: 'offline',
  getVipPlans: () => OFFLINE_VIP_PLANS,
  canOfferFreeDailyRefill: (lastDate, today) => lastDate !== today,
};
