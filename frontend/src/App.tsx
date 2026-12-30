import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  getThemeColor,
  isDarkTheme,
  type Difficulty,
  type GameId,
} from './types/game';
import {
  getAvailableStars,
  getUnclaimedDailyAndAchievementCount,
  useGameStore,
} from './store/useGameStore';
import { ENERGY_COST_NEW_MATCH } from './data/retention';
import { initNativeShell, isNativePlatform, syncNativeStatusBar } from './services/nativeBridge';
import { isStoreFreeMode, rewardProvider } from './services/rewardProvider';
import { audioEngine } from './utils/audio';
import { setHapticsEnabled } from './utils/haptics';
import {
  buildSessionKey,
  hasGameSession,
  hydrateGameSessions,
} from './utils/sessionStorage';
import { getGamePlugin } from './games/registry';
import { CoachMarkOverlay } from './games/shared/CoachMarkOverlay';
import { SplashScreen } from './components/SplashScreen';
import { HubScreen } from './components/HubScreen';
import { DailyScreen } from './components/DailyScreen';
import { ProfileScreen } from './components/ProfileScreen';
import { BottomNavBar, type AppTab } from './components/BottomNavBar';
import { DifficultyModal } from './components/DifficultyModal';
import { EnergyModal } from './components/EnergyModal';
import { SettingsModal } from './components/SettingsModal';
import { DeveloperModal } from './components/DeveloperModal';
import { TermsModal } from './components/TermsModal';
import { ConsentModal } from './components/ConsentModal';
import { BackupVaultModal } from './components/BackupVaultModal';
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
  const storeState = useGameStore();
  const {
    theme,
    soundEnabled,
    sfxVolume,
    musicVolume,
    hapticsEnabled,
    gridFormatMode,
    ludoHumans,
    ludoBots,
    ludoQuickMode,
    gamePrefs,
    progress,
    bonusStars,
    spentStars,
    lostStars,
    syncEnergy,
    consumeEnergyForNewMatch,
    ensureDailyProgressFresh,
    privacyConsent,
    setPrivacyConsent,
    claimVipDailyHints,
  } = storeState;

  const [route, setRoute] = useState<ActiveRoute>({ screen: 'hub' });
  const [activeTab, setActiveTab] = useState<AppTab>('games');
  const [modalGameId, setModalGameId] = useState<GameId | null>(null);
  const [showSplash, setShowSplash] = useState(() => !isNativePlatform());
  const [consentOpen, setConsentOpen] = useState(false);
  const [backupModalOpen, setBackupModalOpen] = useState(false);
  const [energyModalOpen, setEnergyModalOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [developerOpen, setDeveloperOpen] = useState(false);
  const [termsOpen, setTermsOpen] = useState(false);

  const isHandlingPopStateRef = useRef(false);
  const navStateRef = useRef({
    backupModalOpen: false,
    consentOpen: false,
    energyModalOpen: false,
    termsOpen: false,
    developerOpen: false,
    settingsOpen: false,
    modalGameId: null as GameId | null,
    routeScreen: 'hub' as ActiveRoute['screen'],
    activeTab: 'games' as AppTab,
  });

  navStateRef.current = {
    backupModalOpen,
    consentOpen,
    energyModalOpen,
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

  const handleBackNavigation = useCallback((): boolean => {
    const current = navStateRef.current;
    if (current.backupModalOpen) {
      setBackupModalOpen(false);
      return true;
    }
    if (current.consentOpen) {
      setConsentOpen(false);
      return true;
    }
    if (current.energyModalOpen) {
      setEnergyModalOpen(false);
      return true;
    }
    if (current.termsOpen) {
      setTermsOpen(false);
      return true;
    }
    if (current.developerOpen) {
      setDeveloperOpen(false);
      return true;
    }
    if (current.settingsOpen) {
      setSettingsOpen(false);
      return true;
    }
    if (current.modalGameId !== null) {
      setModalGameId(null);
      return true;
    }
    if (current.routeScreen === 'game') {
      setRoute({ screen: 'hub' });
      return true;
    }
    if (current.activeTab !== 'games') {
      setActiveTab('games');
      return true;
    }
    return false;
  }, []);

  // Botão Voltar do Android via History API (popstate) com ordem estrita de prioridade
  useEffect(() => {
    const handlePopState = () => {
      isHandlingPopStateRef.current = true;
      try {
        handleBackNavigation();
      } finally {
        window.setTimeout(() => {
          isHandlingPopStateRef.current = false;
        }, 0);
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [handleBackNavigation]);

  // Shell nativo Capacitor (StatusBar, SplashScreen e botão voltar de hardware no Android)
  useEffect(() => {
    let cleanup = () => {};
    let cancelled = false;
    void initNativeShell({
      onBackButton: handleBackNavigation,
      theme: useGameStore.getState().theme,
    }).then((dispose) => {
      if (cancelled) {
        dispose();
      } else {
        cleanup = dispose;
      }
    });
    return () => {
      cancelled = true;
      cleanup();
    };
  }, [handleBackNavigation]);

  // Hidrata sessões salvas do IndexedDB (com migração silenciosa do localStorage legado)
  useEffect(() => {
    void hydrateGameSessions();
  }, []);

  // Sincroniza regeneração de energia, dicas diárias VIP e loop diário no boot, a cada 30s e ao voltar ao app
  useEffect(() => {
    const refreshRetention = () => {
      syncEnergy();
      ensureDailyProgressFresh();
      claimVipDailyHints();
      const consentChoice = useGameStore.getState().privacyConsent.choice;
      if (!isStoreFreeMode() && consentChoice !== 'unset') {
        try {
          void rewardProvider.initializeAds({ consent: consentChoice });
        } catch {
          // Offline-safe: ignore AdMob init errors
        }
      }
    };
    refreshRetention();
    const intervalId = window.setInterval(refreshRetention, 30_000);
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        refreshRetention();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [syncEnergy, ensureDailyProgressFresh, claimVipDailyHints]);

  // Inicializa anúncios assim que houver consentimento salvo (exceto modo store_free)
  useEffect(() => {
    if (isStoreFreeMode() || privacyConsent.choice === 'unset') return;
    try {
      void rewardProvider.initializeAds({ consent: privacyConsent.choice });
    } catch {
      // Offline-safe
    }
  }, [privacyConsent.choice]);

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
    void syncNativeStatusBar(theme);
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
      if (navStateRef.current.routeScreen !== 'hub') return;
      pushAppHistory(`modal:${gameId}`);
      setModalGameId(gameId);
    },
    [pushAppHistory],
  );

  const handleOpenSettings = useCallback(() => {
    pushAppHistory('overlay:settings');
    setSettingsOpen(true);
  }, [pushAppHistory]);

  const handleOpenEnergy = useCallback(() => {
    syncEnergy();
    pushAppHistory('overlay:energy');
    setEnergyModalOpen(true);
  }, [pushAppHistory, syncEnergy]);

  const handleOpenDeveloper = useCallback(() => {
    pushAppHistory('overlay:developer');
    setDeveloperOpen(true);
  }, [pushAppHistory]);

  const handleOpenTerms = useCallback(() => {
    pushAppHistory('overlay:terms');
    setTermsOpen(true);
  }, [pushAppHistory]);

  const handleOpenConsent = useCallback(() => {
    if (isStoreFreeMode()) return;
    setSettingsOpen(false);
    pushAppHistory('overlay:consent');
    setConsentOpen(true);
  }, [pushAppHistory]);

  const handleOpenBackup = useCallback(() => {
    setSettingsOpen(false);
    pushAppHistory('overlay:backup');
    setBackupModalOpen(true);
  }, [pushAppHistory]);

  const handleSplashFinish = useCallback(() => {
    setShowSplash(false);
    if (!isStoreFreeMode() && useGameStore.getState().privacyConsent.choice === 'unset') {
      pushAppHistory('overlay:consent');
      setConsentOpen(true);
    }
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
    const plugin = getGamePlugin(gameId);
    const sessionVariant =
      mode === '2p' && !plugin.metadata.supportsMultiLocal
        ? '2p'
        : plugin.getSessionVariant(difficulty, {
            gridFormatMode,
            ludoHumans: ludoConfig.humans,
            ludoBots: ludoConfig.bots,
            ludoQuickMode: ludoConfig.quickMode,
            gamePrefs,
          });
    const hasSavedSession = hasGameSession(buildSessionKey(gameId, sessionVariant));

    if (!hasSavedSession) {
      const energyResult = consumeEnergyForNewMatch(ENERGY_COST_NEW_MATCH);
      if (!energyResult.ok) {
        pushAppHistory('overlay:energy');
        setEnergyModalOpen(true);
        return;
      }
    }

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

  const handleStartDailyChallenge = (gameId: GameId, difficulty: Difficulty) => {
    const ludoCfg =
      gameId === 'ludo' && ludoBots === 0
        ? { humans: 1 as const, bots: 3 as const, quickMode: ludoQuickMode }
        : { humans: ludoHumans, bots: ludoBots, quickMode: ludoQuickMode };
    handleStartGame(gameId, difficulty, '1p', ludoCfg);
  };

  const availableStars = getAvailableStars(progress, spentStars, lostStars, bonusStars);
  const dailyBadgeCount = getUnclaimedDailyAndAchievementCount(storeState);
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
                  onOpenEnergy={handleOpenEnergy}
                  onOpenDaily={() => handleSelectTab('daily')}
                  dailyBadgeCount={dailyBadgeCount}
                />
              )}

              {activeTab === 'daily' && (
                <DailyScreen
                  onStartDailyChallenge={handleStartDailyChallenge}
                  onOpenEnergy={handleOpenEnergy}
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
                  onOpenDaily={() => handleSelectTab('daily')}
                  onOpenEnergy={handleOpenEnergy}
                  onOpenSettings={handleOpenSettings}
                  onOpenBackup={handleOpenBackup}
                  onOpenDeveloper={handleOpenDeveloper}
                  onOpenTerms={handleOpenTerms}
                  dailyBadgeCount={dailyBadgeCount}
                />
              )}
            </div>

            <BottomNavBar
              activeTab={activeTab}
              onChangeTab={handleSelectTab}
              availableStars={availableStars}
              dailyBadgeCount={dailyBadgeCount}
            />
          </motion.div>
        ) : (
          <motion.div
            key={`${route.gameId}-${route.difficulty}-${route.mode}-${route.ludoHumans}-${route.ludoBots}-${route.ludoQuickMode ? 'q' : 'c'}`}
            initial={{ opacity: 0, x: 18 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -18 }}
            transition={{ duration: 0.2 }}
            className="relative h-full w-full"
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
            <CoachMarkOverlay gameId={route.gameId} />
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showSplash && <SplashScreen onFinish={handleSplashFinish} />}
      </AnimatePresence>

      <DifficultyModal
        gameId={modalGameId}
        onClose={() => setModalGameId(null)}
        onStart={handleStartGame}
      />

      <EnergyModal
        open={energyModalOpen}
        onClose={() => setEnergyModalOpen(false)}
      />

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        onOpenDeveloper={handleOpenDeveloper}
        onOpenTerms={handleOpenTerms}
        onOpenConsent={handleOpenConsent}
        onOpenBackup={handleOpenBackup}
      />

      <DeveloperModal
        open={developerOpen}
        onClose={() => setDeveloperOpen(false)}
        onOpenTerms={handleOpenTerms}
      />

      <TermsModal open={termsOpen} onClose={() => setTermsOpen(false)} />

      <ConsentModal
        open={consentOpen}
        currentChoice={privacyConsent.choice}
        onSelect={(choice) => {
          setPrivacyConsent(choice);
          setConsentOpen(false);
        }}
        onClose={() => setConsentOpen(false)}
      />

      <BackupVaultModal
        open={backupModalOpen}
        onClose={() => setBackupModalOpen(false)}
      />
    </div>
  );
}
