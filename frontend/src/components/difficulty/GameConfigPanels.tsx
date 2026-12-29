import {
  Bike,
  Car,
  Flame,
  Grid2x2,
  Grid3x3,
  Infinity as InfinityIcon,
  LayoutGrid,
  Maximize2,
  Orbit,
  Plane,
  Shield,
  Smartphone,
  User,
} from 'lucide-react';
import type { CheckersVariant } from '../../types/game';
import type { LudoPieceStyle } from '../../games/ludo/engine';
import type { TicTacToeVariant } from '../../games/tictactoe/engine';
import type { SnakeArenaMode } from '../../games/snake/engine';
import { useGameStore } from '../../store/useGameStore';
import { audioEngine } from '../../utils/audio';

function FlagMini({ variant }: { variant: CheckersVariant }) {
  if (variant === 'br') {
    return (
      <svg viewBox="0 0 28 20" className="h-5 w-7 shrink-0 rounded-sm shadow-2xs" aria-hidden="true">
        <rect width="28" height="20" rx="3" fill="#009C3B" />
        <polygon points="14,2 25,10 14,18 3,10" fill="#FFDF00" />
        <circle cx="14" cy="10" r="4" fill="#002776" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 28 20" className="h-5 w-7 shrink-0 rounded-sm shadow-2xs" aria-hidden="true">
      <rect width="28" height="20" rx="3" fill="#FFFFFF" />
      <rect y="0" width="28" height="3" fill="#B22234" />
      <rect y="6" width="28" height="3" fill="#B22234" />
      <rect y="12" width="28" height="3" fill="#B22234" />
      <rect y="17" width="28" height="3" fill="#B22234" />
      <rect width="12" height="11" rx="1" fill="#3C3B6E" />
    </svg>
  );
}

export function GridFormatConfigPanel() {
  const { gridFormatMode, setGridFormatMode } = useGameStore();

  return (
    <div className="milkfed-card rounded-3xl border p-3.5">
      <p className="mb-2 text-sm font-black uppercase text-[#5F524C] dark:text-slate-300">
        Formato da Grade
      </p>
      <div data-grid-format-picker="true" className="grid grid-cols-2 gap-2">
        <button
          type="button"
          data-grid-format="portrait"
          onClick={() => {
            audioEngine.playTap();
            setGridFormatMode('portrait');
          }}
          className={`flex min-h-[44px] items-center justify-center gap-2 rounded-2xl border px-3 py-2 text-base font-extrabold transition-all active:scale-95 ${
            gridFormatMode === 'portrait'
              ? 'border-violet-600 bg-violet-50 text-violet-800 dark:border-[#FFE600] dark:bg-[#1E222D] dark:text-[#FFE600]'
              : 'milkfed-elevated text-[#5F524C] dark:text-slate-300'
          }`}
        >
          <Smartphone className="h-4 w-4 shrink-0" />
          <span>Retrato</span>
        </button>
        <button
          type="button"
          data-grid-format="square"
          onClick={() => {
            audioEngine.playTap();
            setGridFormatMode('square');
          }}
          className={`flex min-h-[44px] items-center justify-center gap-2 rounded-2xl border px-3 py-2 text-base font-extrabold transition-all active:scale-95 ${
            gridFormatMode === 'square'
              ? 'border-violet-600 bg-violet-50 text-violet-800 dark:border-[#FFE600] dark:bg-[#1E222D] dark:text-[#FFE600]'
              : 'milkfed-elevated text-[#5F524C] dark:text-slate-300'
          }`}
        >
          <Maximize2 className="h-4 w-4 shrink-0" />
          <span>Quadrada</span>
        </button>
      </div>
    </div>
  );
}

export function CheckersConfigPanel() {
  const { checkersVariant, setCheckersVariant } = useGameStore();

  return (
    <div className="milkfed-card rounded-3xl border p-3.5">
      <p className="mb-2 text-sm font-black uppercase text-[#5F524C] dark:text-slate-300">
        Regra das Damas (salva automaticamente)
      </p>
      <div data-checkers-variant-picker="true" className="grid grid-cols-2 gap-2">
        <button
          type="button"
          data-checkers-variant="br"
          onClick={() => {
            audioEngine.playTap();
            setCheckersVariant('br');
          }}
          className={`flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border px-3 py-2 text-base font-extrabold transition-all active:scale-95 ${
            checkersVariant === 'br'
              ? 'border-emerald-600 bg-emerald-50 text-emerald-900 ring-2 ring-emerald-400/40 dark:border-emerald-400 dark:bg-emerald-950/70 dark:text-emerald-200'
              : 'milkfed-elevated text-[#5F524C] dark:text-slate-300'
          }`}
        >
          <FlagMini variant="br" />
          <span>Brasileiras</span>
        </button>
        <button
          type="button"
          data-checkers-variant="us"
          onClick={() => {
            audioEngine.playTap();
            setCheckersVariant('us');
          }}
          className={`flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border px-3 py-2 text-base font-extrabold transition-all active:scale-95 ${
            checkersVariant === 'us'
              ? 'border-sky-600 bg-sky-50 text-sky-900 ring-2 ring-sky-400/40 dark:border-sky-400 dark:bg-sky-950/70 dark:text-sky-200'
              : 'milkfed-elevated text-[#5F524C] dark:text-slate-300'
          }`}
        >
          <FlagMini variant="us" />
          <span>Americanas</span>
        </button>
      </div>
    </div>
  );
}

export function LudoConfigPanel() {
  const {
    ludoPieceStyle,
    setLudoPieceStyle,
    ludoHumans,
    ludoBots,
    setLudoMatchCounts,
    ludoQuickMode,
    setLudoQuickMode,
  } = useGameStore();

  return (
    <div className="flex flex-col gap-3">
      {/* Tipo de Peça (vale para todos na partida) */}
      <div className="milkfed-card rounded-3xl border p-3.5">
        <p className="mb-2 text-sm font-black uppercase text-[#5F524C] dark:text-slate-300">
          Estilo das Peças
        </p>
        <div className="grid grid-cols-4 gap-1.5">
          {(
            [
              { id: 'human', label: 'Humano', Icon: User },
              { id: 'car', label: 'Carro', Icon: Car },
              { id: 'plane', label: 'Avião', Icon: Plane },
              { id: 'bike', label: 'Bicicleta', Icon: Bike },
            ] as { id: LudoPieceStyle; label: string; Icon: typeof User }[]
          ).map(({ id, label, Icon }) => {
            const active = ludoPieceStyle === id;
            return (
              <button
                key={id}
                type="button"
                data-ludo-piece-style={id}
                onClick={() => {
                  audioEngine.playTap();
                  setLudoPieceStyle(id);
                }}
                className={`flex min-h-[54px] flex-col items-center justify-center gap-1 rounded-2xl border px-1 py-1.5 text-[13px] leading-tight font-extrabold transition-all active:scale-95 ${
                  active
                    ? 'border-[#FF6B00] bg-amber-50 text-[#2C2420] ring-2 ring-[#FF6B00]/40 dark:border-[#FFE600] dark:bg-[#1E222D] dark:text-[#FFE600]'
                    : 'milkfed-elevated text-[#5F524C] dark:text-slate-300'
                }`}
              >
                <Icon className="h-4.5 w-4.5" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Mesa: Você sempre Vermelho + Amigos + Robôs (total 2..4) */}
      <div className="milkfed-card flex flex-col gap-2.5 rounded-3xl border p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <p className="text-sm font-black uppercase text-[#5F524C] dark:text-slate-300">
            Mesa do Ludo ({ludoHumans + ludoBots}/4 jogadores)
          </p>
          <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-0.5 text-[13px] font-black text-rose-700 dark:bg-rose-950/70 dark:text-rose-300">
            <span className="h-2 w-2 rounded-full bg-rose-500" />
            Você: Vermelho (inf. esq.)
          </span>
        </div>

        <div>
          <p className="mb-1 text-[13px] font-bold text-[#5F524C] dark:text-slate-300">
            Amigos adicionais
          </p>
          <div className="grid grid-cols-4 gap-1.5">
            {([0, 1, 2, 3] as const).map((friends) => {
              const active = ludoHumans - 1 === friends;
              return (
                <button
                  key={friends}
                  type="button"
                  data-ludo-friends-btn={friends}
                  onClick={() => {
                    audioEngine.playTap();
                    const nextHumans = friends + 1;
                    const maxBots = Math.min(3, 4 - nextHumans);
                    const minBots = nextHumans === 1 ? 1 : 0;
                    const clampedBots = Math.max(minBots, Math.min(maxBots, ludoBots));
                    setLudoMatchCounts(nextHumans, clampedBots);
                  }}
                  className={`min-h-[40px] rounded-2xl border text-sm font-extrabold transition-all active:scale-95 ${
                    active
                      ? 'border-violet-600 bg-violet-50 text-violet-800 dark:border-[#FFE600] dark:bg-[#1E222D] dark:text-[#FFE600]'
                      : 'milkfed-elevated text-[#5F524C] dark:text-slate-300'
                  }`}
                >
                  {friends === 0 ? 'Só você' : `+${friends} ${friends === 1 ? 'Amigo' : 'Amigos'}`}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <p className="mb-1 text-[13px] font-bold text-[#5F524C] dark:text-slate-300">
            Robôs (IA)
          </p>
          <div className="grid grid-cols-4 gap-1.5">
            {([0, 1, 2, 3] as const).map((botsCount) => {
              const maxBotsForHumans = 4 - ludoHumans;
              const minBotsForHumans = ludoHumans === 1 ? 1 : 0;
              const allowed = botsCount >= minBotsForHumans && botsCount <= maxBotsForHumans;
              const active = ludoBots === botsCount;
              return (
                <button
                  key={botsCount}
                  type="button"
                  data-ludo-bots-btn={botsCount}
                  onClick={() => {
                    audioEngine.playTap();
                    let nextHumans = ludoHumans;
                    if (nextHumans + botsCount > 4) {
                      nextHumans = Math.max(1, 4 - botsCount) as 1 | 2 | 3 | 4;
                    }
                    if (nextHumans + botsCount < 2) {
                      nextHumans = 2;
                    }
                    setLudoMatchCounts(nextHumans, botsCount);
                  }}
                  className={`min-h-[40px] rounded-2xl border text-sm font-extrabold transition-all active:scale-95 ${
                    active
                      ? 'border-[#FF6B00] bg-amber-50 text-[#C2410C] dark:border-[#FF6B00] dark:bg-[#1E222D] dark:text-[#FFE600]'
                      : allowed
                        ? 'milkfed-elevated text-[#5F524C] dark:text-slate-300'
                        : 'milkfed-elevated text-[#5F524C]/55 opacity-70 dark:text-slate-500'
                  }`}
                >
                  {botsCount === 0 ? '0 Robô' : `${botsCount} ${botsCount === 1 ? 'Robô' : 'Robôs'}`}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <p className="mb-1 text-[13px] font-bold text-[#5F524C] dark:text-slate-300">
            Ritmo de Partida
          </p>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              data-ludo-mode-btn="classic"
              onClick={() => {
                audioEngine.playTap();
                setLudoQuickMode(false);
              }}
              className={`min-h-[42px] rounded-2xl border px-2 text-sm font-extrabold transition-all active:scale-95 ${
                !ludoQuickMode
                  ? 'border-emerald-600 bg-emerald-50 text-emerald-800 dark:border-[#FFE600] dark:bg-[#1E222D] dark:text-[#FFE600]'
                  : 'milkfed-elevated text-[#5F524C] dark:text-slate-300'
              }`}
            >
              Clássico (no castelo)
            </button>
            <button
              type="button"
              data-ludo-mode-btn="quick"
              onClick={() => {
                audioEngine.playTap();
                setLudoQuickMode(true);
              }}
              className={`min-h-[42px] rounded-2xl border px-2 text-sm font-extrabold transition-all active:scale-95 ${
                ludoQuickMode
                  ? 'border-amber-600 bg-amber-50 text-amber-800 dark:border-[#FFE600] dark:bg-[#1E222D] dark:text-[#FFE600]'
                  : 'milkfed-elevated text-[#5F524C] dark:text-slate-300'
              }`}
            >
              Rápido (1 peça fora)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function SoccerConfigPanel() {
  const { soccerExtraTurnOnHit, toggleSoccerExtraTurn } = useGameStore();

  return (
    <label className="milkfed-card flex min-h-[48px] cursor-pointer items-center justify-between rounded-2xl border px-4 py-2.5 text-base font-bold">
      <span>Tacada extra ao acertar a bola</span>
      <input
        type="checkbox"
        checked={soccerExtraTurnOnHit}
        onChange={toggleSoccerExtraTurn}
        className="h-5 w-5 accent-emerald-600"
      />
    </label>
  );
}

const TICTACTOE_VARIANT_OPTIONS: readonly {
  id: TicTacToeVariant;
  label: string;
  Icon: typeof Grid3x3;
}[] = [
  { id: 'classic3', label: '3×3 Clássico', Icon: Grid3x3 },
  { id: 'infinite3', label: '3×3 Infinito', Icon: InfinityIcon },
  { id: 'grid4', label: '4×4', Icon: Grid2x2 },
  { id: 'grid5', label: '5×5', Icon: LayoutGrid },
];

export function TicTacToeConfigPanel() {
  const { getGamePref, setGamePref } = useGameStore();
  const variant = getGamePref<TicTacToeVariant>('tictactoe', 'variant', 'classic3');

  return (
    <div className="milkfed-card rounded-3xl border p-3.5">
      <p className="mb-2 text-sm font-black uppercase text-[#5F524C] dark:text-slate-300">
        Variante do Tabuleiro
      </p>
      <div data-tictactoe-variant-picker="true" className="grid grid-cols-2 gap-2">
        {TICTACTOE_VARIANT_OPTIONS.map(({ id, label, Icon }) => {
          const active = variant === id;
          return (
            <button
              key={id}
              type="button"
              data-tictactoe-variant={id}
              aria-pressed={active}
              onClick={() => {
                audioEngine.playTap();
                setGamePref('tictactoe', 'variant', id);
              }}
              className={`flex min-h-[44px] items-center justify-center gap-2 rounded-2xl border px-3 py-2 text-sm font-extrabold transition-all active:scale-95 ${
                active
                  ? 'border-sky-600 bg-sky-50 text-sky-900 ring-2 ring-sky-400/40 dark:border-[#FFE600] dark:bg-[#1E222D] dark:text-[#FFE600]'
                  : 'milkfed-elevated text-[#5F524C] dark:text-slate-300'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

const SNAKE_ARENA_OPTIONS: readonly {
  id: SnakeArenaMode;
  label: string;
  Icon: typeof Shield;
}[] = [
  { id: 'classic', label: 'Clássico', Icon: Shield },
  { id: 'portal', label: 'Sem Paredes', Icon: Orbit },
  { id: 'turbo', label: 'Turbo', Icon: Flame },
];

export function SnakeConfigPanel() {
  const { getGamePref, setGamePref } = useGameStore();
  const arena = getGamePref<SnakeArenaMode>('snake', 'arena', 'classic');

  return (
    <div className="milkfed-card rounded-3xl border p-3.5">
      <p className="mb-2 text-sm font-black uppercase text-[#5F524C] dark:text-slate-300">
        Arena da Cobrinha
      </p>
      <div data-snake-arena-picker="true" className="grid grid-cols-3 gap-2">
        {SNAKE_ARENA_OPTIONS.map(({ id, label, Icon }) => {
          const active = arena === id;
          return (
            <button
              key={id}
              type="button"
              data-snake-arena={id}
              aria-pressed={active}
              onClick={() => {
                audioEngine.playTap();
                setGamePref('snake', 'arena', id);
              }}
              className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl border px-2 py-2 text-[13px] font-extrabold transition-all active:scale-95 ${
                active
                  ? 'border-emerald-600 bg-emerald-50 text-emerald-900 ring-2 ring-emerald-400/40 dark:border-[#FFE600] dark:bg-[#1E222D] dark:text-[#FFE600]'
                  : 'milkfed-elevated text-[#5F524C] dark:text-slate-300'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
