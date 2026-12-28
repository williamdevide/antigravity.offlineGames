import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  getThemeColor,
  isDarkTheme,
  type Difficulty,
  type GameId,
} from './types/game';
import { getAvailableStars, useGameStore } from './store/useGameStore';
import { audioEngine } from './utils/audio';
import { setHapticsEnabled } from './utils/haptics';
import { hydrateGameSessions } from './utils/sessionStorage';
import { getGamePlugin } from './games/registry';
import { SplashScreen } from './components/SplashScreen';
import { HubScreen } from './components/HubScreen';
import { ProfileScreen } from './components/ProfileScreen';
import { BottomNavBar, type AppTab } from './components/BottomNavBar';
import { DifficultyModal } from './components/DifficultyModal';
import { SettingsModal } from './components/SettingsModal';
import { DeveloperModal } from './components/DeveloperModal';
import { TermsModal } from './components/TermsModal';
import { HouseShopModal } from './components/HouseShopModal';

type ActiveRoute =
  | { screen: 'hub' }
  | {
      screen: 'game';
      gameId: GameId;
      difficulty: Difficulty;
      mode: '1p' | '2p';
      ludoHumans: 1 | 2 | 3 | 4;
      ludoBots: 0 | 1 | 2 | 3;
      ludoQuickMode: boolean;
    };

function GameLoadingFallback() {
  return (
    <div
      data-game-loading-fallback="true"
      className="milkfed-bg flex h-full w-full items-center justify-center p-6"
    >
      <div className="milkfed-card flex flex-col items-center gap-3 rounded-3xl border px-7 py-6 text-center shadow-sm">
        <div className="h-9 w-9 animate-spin rounded-full border-4 border-[var(--accent-primary)]/25 border-t-[var(--accent-primary)]" />
        <p className="text-sm font-black tracking-wide uppercase">Carregando jogo...</p>
      </div>
    </div>
  );
}

export function App() {
  const {
    theme,
    soundEnabled,
    sfxVolume,
    musicVolume,
    hapticsEnabled,
    progress,
    bonusStars,
    spentStars,
    lostStars,
  } = useGameStore();

  const [route, setRoute] = useState<ActiveRoute>({ screen: 'hub' });
  const [activeTab, setActiveTab] = useState<AppTab>('games');
  const [modalGameId, setModalGameId] = useState<GameId | null>(null);
  const [showSplash, setShowSplash] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [developerOpen, setDeveloperOpen] = useState(false);
  const [termsOpen, setTermsOpen] = useState(false);

  const isHandlingPopStateRef = useRef(false);
  const navStateRef = useRef({
    termsOpen: false,
    developerOpen: false,
    settingsOpen: false,
    modalGameId: null as GameId | null,
    routeScreen: 'hub' as ActiveRoute['screen'],
    activeTab: 'games' as AppTab,
  });

  navStateRef.current = {
    termsOpen,
    developerOpen,
    settingsOpen,
    modalGameId,
    routeScreen: route.screen,
    activeTab,
  };

  const pushAppHistory = useCallback((kind: string) => {
    if (isHandlingPopStateRef.current) return;
    try {
      window.history.pushState({ milkfedApp: true, kind }, '');
    } catch {
      // Ignore history API errors in restricted WebViews
    }
  }, []);

  // Botão Voltar do Android via History API (popstate) com ordem estrita de prioridade
  useEffect(() => {
    const handlePopState = () => {
      const current = navStateRef.current;
      isHandlingPopStateRef.current = true;
      try {
        if (current.termsOpen) {
          setTermsOpen(false);
        } else if (current.developerOpen) {
          setDeveloperOpen(false);
        } else if (current.settingsOpen) {
          setSettingsOpen(false);
        } else if (current.modalGameId !== null) {
          setModalGameId(null);
        } else if (current.routeScreen === 'game') {
          setRoute({ screen: 'hub' });
        } else if (current.activeTab !== 'games') {
          setActiveTab('games');
        }
      } finally {
        window.setTimeout(() => {
          isHandlingPopStateRef.current = false;
        }, 0);
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Hidrata sessões salvas do IndexedDB (com migração silenciosa do localStorage legado)
  useEffect(() => {
    void hydrateGameSessions();
  }, []);

  // Sincroniza configurações persistidas de áudio, música e vibração
  useEffect(() => {
    audioEngine.syncSettings(soundEnabled, sfxVolume, musicVolume);
    setHapticsEnabled(hapticsEnabled);
  }, [soundEnabled, sfxVolume, musicVolume, hapticsEnabled]);

  // Alterna automaticamente a trilha retrô 8-bit/16-bit de acordo com o jogo/aba ativa
  useEffect(() => {
    if (route.screen === 'game') {
      audioEngine.setTrack(route.gameId);
    } else if (activeTab === 'house' || activeTab === 'shop') {
      audioEngine.setTrack('house');
    } else {
      audioEngine.setTrack('hub');
    }
  }, [route, activeTab]);

  // Libera Web Audio API e inicia música retrô no primeiro gesto do usuário
  useEffect(() => {
    const unlock = () => {
      audioEngine.unlockAndStartMusic();
    };
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  // Aplica os 4 temas Milkfed (data-theme, classe .dark e theme-color nativa)
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-theme', theme);
    root.classList.toggle('dark', isDarkTheme(theme));
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', getThemeColor(theme));
    }
  }, [theme]);

  const handleSelectTab = useCallback(
    (nextTab: AppTab) => {
      if (nextTab !== 'games' && navStateRef.current.activeTab !== nextTab) {
        pushAppHistory(`tab:${nextTab}`);
      }
      setActiveTab(nextTab);
    },
    [pushAppHistory],
  );

  const handleOpenGameModal = useCallback(
    (gameId: GameId) => {
      pushAppHistory(`modal:${gameId}`);
      setModalGameId(gameId);
    },
    [pushAppHistory],
  );

  const handleOpenSettings = useCallback(() => {
    pushAppHistory('overlay:settings');
    setSettingsOpen(true);
  }, [pushAppHistory]);

  const handleOpenDeveloper = useCallback(() => {
    pushAppHistory('overlay:developer');
    setDeveloperOpen(true);
  }, [pushAppHistory]);

  const handleOpenTerms = useCallback(() => {
    pushAppHistory('overlay:terms');
    setTermsOpen(true);
  }, [pushAppHistory]);

  const handleStartGame = (
    gameId: GameId,
    difficulty: Difficulty,
    mode: '1p' | '2p' = '1p',
    ludoConfig: { humans: 1 | 2 | 3 | 4; bots: 0 | 1 | 2 | 3; quickMode: boolean } = {
      humans: 1,
      bots: 3,
      quickMode: false,
    },
  ) => {
    setModalGameId(null);
    pushAppHistory(`game:${gameId}`);
    setRoute({
      screen: 'game',
      gameId,
      difficulty,
      mode,
      ludoHumans: ludoConfig.humans,
      ludoBots: ludoConfig.bots,
      ludoQuickMode: ludoConfig.quickMode,
    });
  };

  const availableStars = getAvailableStars(progress, spentStars, lostStars, bonusStars);
  const ActiveGame = route.screen === 'game' ? getGamePlugin(route.gameId).Component : null;

  return (
    <div className="milkfed-bg h-[100dvh] w-full overflow-hidden">
      <AnimatePresence mode="wait">
        {route.screen === 'hub' ? (
          <motion.div
            key="hub-shell"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="flex h-[100dvh] w-full flex-col overflow-hidden"
          >
            <div className="min-h-0 flex-1 overflow-hidden">
              {activeTab === 'games' && (
                <HubScreen
                  onSelectGame={handleOpenGameModal}
                  onOpenShop={() => handleSelectTab('shop')}
                  onOpenSettings={handleOpenSettings}
                />
              )}

              {(activeTab === 'house' || activeTab === 'shop') && (
                <HouseShopModal
                  open
                  embedded
                  initialTab={activeTab}
                  onTabChange={(tab) => handleSelectTab(tab)}
                  onClose={() => handleSelectTab('games')}
                />
              )}

              {activeTab === 'profile' && (
                <ProfileScreen
                  onOpenHouse={() => handleSelectTab('house')}
                  onOpenSettings={handleOpenSettings}
                  onOpenDeveloper={handleOpenDeveloper}
                  onOpenTerms={handleOpenTerms}
                />
              )}
            </div>

            <BottomNavBar
              activeTab={activeTab}
              onChangeTab={handleSelectTab}
              availableStars={availableStars}
            />
          </motion.div>
        ) : (
          <motion.div
            key={`${route.gameId}-${route.difficulty}-${route.mode}-${route.ludoHumans}-${route.ludoBots}-${route.ludoQuickMode ? 'q' : 'c'}`}
            initial={{ opacity: 0, x: 18 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -18 }}
            transition={{ duration: 0.2 }}
            className="h-full w-full"
          >
            <Suspense fallback={<GameLoadingFallback />}>
              {ActiveGame && (
                <ActiveGame
                  difficulty={route.difficulty}
                  mode={route.mode}
                  ludoHumans={route.ludoHumans}
                  ludoBots={route.ludoBots}
                  ludoQuickMode={route.ludoQuickMode}
                  onBack={() => setRoute({ screen: 'hub' })}
                />
              )}
            </Suspense>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showSplash && <SplashScreen onFinish={() => setShowSplash(false)} />}
      </AnimatePresence>

      <DifficultyModal
        gameId={modalGameId}
        onClose={() => setModalGameId(null)}
        onStart={handleStartGame}
      />

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        onOpenDeveloper={handleOpenDeveloper}
        onOpenTerms={handleOpenTerms}
      />

      <DeveloperModal
        open={developerOpen}
        onClose={() => setDeveloperOpen(false)}
        onOpenTerms={handleOpenTerms}
      />

      <TermsModal open={termsOpen} onClose={() => setTermsOpen(false)} />
    </div>
  );
}
