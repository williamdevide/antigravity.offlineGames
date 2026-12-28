import { motion } from 'framer-motion';
import { CalendarCheck, Gamepad2, Home, ShoppingBag, Star, User } from 'lucide-react';
import { audioEngine } from '../utils/audio';
import { triggerHaptic } from '../utils/haptics';

export type AppTab = 'games' | 'daily' | 'house' | 'shop' | 'profile';

interface BottomNavBarProps {
  activeTab: AppTab;
  onChangeTab: (tab: AppTab) => void;
  availableStars?: number;
  dailyBadgeCount?: number;
}

const NAV_ITEMS: readonly {
  id: AppTab;
  label: string;
  Icon: typeof Gamepad2;
}[] = [
  { id: 'games', label: 'Jogos', Icon: Gamepad2 },
  { id: 'daily', label: 'Diário', Icon: CalendarCheck },
  { id: 'house', label: 'Casa', Icon: Home },
  { id: 'shop', label: 'Loja', Icon: ShoppingBag },
  { id: 'profile', label: 'Perfil', Icon: User },
] as const;

export function BottomNavBar({
  activeTab,
  onChangeTab,
  availableStars = 0,
  dailyBadgeCount = 0,
}: BottomNavBarProps) {
  return (
    <nav
      aria-label="Navegação principal"
      data-bottom-nav="true"
      className="milkfed-card pb-safe relative z-30 shrink-0 border-t px-2 pt-1.5 shadow-[0_-8px_24px_-12px_rgba(0,0,0,0.2)]"
    >
      <div className="mx-auto grid w-full max-w-md grid-cols-5 gap-1">
        {NAV_ITEMS.map(({ id, label, Icon }) => {
          const isActive = activeTab === id;
          const showShopBadge = id === 'shop' && availableStars > 0;
          const showDailyBadge = id === 'daily' && dailyBadgeCount > 0;

          return (
            <button
              key={id}
              type="button"
              data-nav-tab={id}
              aria-current={isActive ? 'page' : undefined}
              onClick={() => {
                if (activeTab === id) return;
                audioEngine.playTap();
                triggerHaptic(8);
                onChangeTab(id);
              }}
              className={`relative flex min-h-[54px] flex-col items-center justify-center gap-0.5 rounded-2xl px-1 py-1.5 transition-colors active:scale-95 ${
                isActive ? 'text-[var(--accent-strong)]' : 'milkfed-text-secondary'
              }`}
            >
              {isActive && (
                <motion.span
                  layoutId="bottom-nav-pill"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="pointer-events-none absolute inset-0 rounded-2xl border border-[var(--accent-primary)]/35 bg-[var(--accent-primary)]/14"
                />
              )}

              <span className="relative z-10 flex items-center justify-center">
                <Icon
                  className={`h-5 w-5 transition-transform duration-150 ${
                    isActive ? 'scale-105 stroke-[2.5]' : 'stroke-[2]'
                  }`}
                />
                {showDailyBadge && (
                  <span
                    data-daily-badge="true"
                    aria-label={`${dailyBadgeCount} recompensas prontas no Diário`}
                    className="absolute -top-1.5 -right-2.5 inline-flex min-w-[18px] items-center justify-center rounded-full bg-rose-500 px-1 py-px font-mono text-[9px] leading-tight font-black text-white shadow-xs ring-2 ring-[var(--surface-card)]"
                  >
                    {dailyBadgeCount > 99 ? '99+' : dailyBadgeCount}
                  </span>
                )}
                {showShopBadge && (
                  <span
                    aria-label={`${availableStars} estrelas disponíveis`}
                    className="absolute -top-1.5 -right-3 inline-flex items-center gap-0.5 rounded-full bg-[#FF6B00] px-1 py-px font-mono text-[9px] leading-tight font-black text-white shadow-xs"
                  >
                    <Star className="h-2 w-2 fill-amber-200 text-amber-200" />
                    {availableStars > 99 ? '99+' : availableStars}
                  </span>
                )}
              </span>

              <span
                className={`relative z-10 text-[10px] leading-tight tracking-tight sm:text-[11px] ${
                  isActive ? 'font-black' : 'font-bold'
                }`}
              >
                {label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
