import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { Difficulty, GameId } from './types/game';
import { useGameStore } from './store/useGameStore';
import { audioEngine } from './utils/audio';
import { setHapticsEnabled } from './utils/haptics';
import { SplashScreen } from './components/SplashScreen';
import { HubScreen } from './components/HubScreen';
import { DifficultyModal } from './components/DifficultyModal';
import { SettingsModal } from './components/SettingsModal';
import { DeveloperModal } from './components/DeveloperModal';
import { TermsModal } from './components/TermsModal';
import { HouseShopModal } from './components/HouseShopModal';
import { ArrowsGame } from './games/arrows/ArrowsGame';
import { BattleshipGame } from './games/battleship/BattleshipGame';
import { SpiderGame } from './games/spider/SpiderGame';
import { SoccerGame } from './games/soccer/SoccerGame';

type ActiveRoute =
  | { screen: 'hub' }
  | { screen: 'game'; gameId: GameId; difficulty: Difficulty; soccerMode: '1p' | '2p' };

export function App() {
  const { theme, soundEnabled, sfxVolume, musicVolume, hapticsEnabled } = useGameStore();
  const [route, setRoute] = useState<ActiveRoute>({ screen: 'hub' });
  const [modalGameId, setModalGameId] = useState<GameId | null>(null);
  const [showSplash, setShowSplash] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [developerOpen, setDeveloperOpen] = useState(false);
  const [termsOpen, setTermsOpen] = useState(false);
  const [houseModal, setHouseModal] = useState<{ open: boolean; tab: 'house' | 'shop' }>({
    open: false,
    tab: 'house',
  });

  // Sincroniza configurações persistidas de áudio, música e vibração
  useEffect(() => {
    audioEngine.syncSettings(soundEnabled, sfxVolume, musicVolume);
    setHapticsEnabled(hapticsEnabled);
  }, [soundEnabled, sfxVolume, musicVolume, hapticsEnabled]);

  // Alterna automaticamente a trilha retrô 8-bit/16-bit de acordo com o jogo/tela ativa
  useEffect(() => {
    if (route.screen === 'game') {
      audioEngine.setTrack(route.gameId);
    } else if (houseModal.open) {
      audioEngine.setTrack('house');
    } else {
      audioEngine.setTrack('hub');
    }
  }, [route, houseModal.open]);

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

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', theme === 'dark' ? '#020617' : '#F8FAFC');
    }
  }, [theme]);

  const handleStartGame = (
    gameId: GameId,
    difficulty: Difficulty,
    mode: '1p' | '2p' = '1p',
  ) => {
    setModalGameId(null);
    setRoute({ screen: 'game', gameId, difficulty, soccerMode: mode });
  };

  return (
    <div className="h-[100dvh] w-full overflow-hidden bg-slate-50 dark:bg-slate-950">
      <AnimatePresence mode="wait">
        {route.screen === 'hub' ? (
          <motion.div
            key="hub"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="h-full w-full"
          >
            <HubScreen
              onSelectGame={(id) => setModalGameId(id)}
              onOpenHouse={(tab) => setHouseModal({ open: true, tab })}
              onOpenDeveloper={() => setDeveloperOpen(true)}
              onOpenTerms={() => setTermsOpen(true)}
              onOpenSettings={() => setSettingsOpen(true)}
            />
          </motion.div>
        ) : (
          <motion.div
            key={`${route.gameId}-${route.difficulty}-${route.soccerMode}`}
            initial={{ opacity: 0, x: 18 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -18 }}
            transition={{ duration: 0.2 }}
            className="h-full w-full"
          >
            {route.gameId === 'arrows' && (
              <ArrowsGame
                difficulty={route.difficulty}
                onBack={() => setRoute({ screen: 'hub' })}
              />
            )}
            {route.gameId === 'battleship' && (
              <BattleshipGame
                difficulty={route.difficulty}
                onBack={() => setRoute({ screen: 'hub' })}
              />
            )}
            {route.gameId === 'spider' && (
              <SpiderGame
                difficulty={route.difficulty}
                onBack={() => setRoute({ screen: 'hub' })}
              />
            )}
            {route.gameId === 'soccer' && (
              <SoccerGame
                difficulty={route.difficulty}
                mode={route.soccerMode}
                onBack={() => setRoute({ screen: 'hub' })}
              />
            )}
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

      <HouseShopModal
        open={houseModal.open}
        initialTab={houseModal.tab}
        onClose={() => setHouseModal((prev) => ({ ...prev, open: false }))}
      />

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        onOpenDeveloper={() => setDeveloperOpen(true)}
        onOpenTerms={() => setTermsOpen(true)}
      />

      <DeveloperModal
        open={developerOpen}
        onClose={() => setDeveloperOpen(false)}
        onOpenTerms={() => setTermsOpen(true)}
      />

      <TermsModal open={termsOpen} onClose={() => setTermsOpen(false)} />
    </div>
  );
}
