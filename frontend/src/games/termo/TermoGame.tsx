import { useCallback, useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Calendar, Check, Delete, CornerDownLeft, Lightbulb, Sparkles } from 'lucide-react';
import { getDifficultyLabelForGame, type Difficulty } from '../../types/game';
import { useGameStore } from '../../store/useGameStore';
import { GameHud } from '../../components/GameHud';
import { GamePauseModal, type PauseOverlayMode } from '../../components/GamePauseModal';
import { GameResultModal } from '../../components/GameResultModal';
import { audioEngine } from '../../utils/audio';
import {
  buildSessionKey,
  clearGameSession,
  loadGameSession,
  saveGameSession,
} from '../../utils/sessionStorage';
import { playFeel } from '../shared/gameFeel';
import { normalizePtBr } from '../shared/gridEngine';
import {
  computeKeyboardStates,
  evaluateGuess,
  getDailyDateKey,
  getTermoConfig,
  getTermoHint,
  isTermoWon,
  pickTermoWord,
  TERMO_WORD_LENGTH,
  validateTermoGuess,
  type LetterState,
  type TermoGuessEntry,
} from './engine';

interface TermoGameProps {
  difficulty: Difficulty;
  onBack: () => void;
}

interface TermoSavedSession {
  level: number;
  dailyMode: boolean;
  dateKey: string;
  targetWord: string;
  guesses: TermoGuessEntry[];
  currentInput: string;
  hintsLeft: number;
  revealedHints: { index: number; letter: string }[];
  elapsedSec: number;
}

const KEYBOARD_ROWS: readonly (readonly string[])[] = [
  ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
  ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', 'BACK'],
  ['Z', 'X', 'C', 'V', 'B', 'N', 'M', 'ENTER'],
];

function getTileClasses(state: LetterState, isActive: boolean, isHintGhost: boolean): string {
  if (state === 'correct') {
    return 'border-emerald-600 bg-emerald-500 text-white shadow-sm dark:border-emerald-500 dark:bg-emerald-600';
  }
  if (state === 'present') {
    return 'border-amber-500 bg-amber-400 text-slate-950 shadow-sm dark:border-amber-400 dark:bg-amber-500 dark:text-slate-950';
  }
  if (state === 'absent') {
    return 'border-slate-500 bg-slate-500 text-white dark:border-slate-700 dark:bg-slate-700 dark:text-slate-200';
  }
  if (isActive) {
    return 'milkfed-elevated milkfed-text-primary border-2 border-indigo-500 ring-2 ring-indigo-400/35';
  }
  if (isHintGhost) {
    return 'milkfed-elevated border-2 border-dashed border-amber-400/90 text-amber-600/75 dark:text-amber-300/75';
  }
  return 'milkfed-elevated milkfed-text-primary border-2';
}

function getKeyClasses(state: LetterState | undefined): string {
  if (state === 'correct') {
    return 'border-emerald-700 bg-emerald-500 text-white';
  }
  if (state === 'present') {
    return 'border-amber-600 bg-amber-400 text-slate-950';
  }
  if (state === 'absent') {
    return 'border-slate-400 bg-slate-400/70 text-white opacity-70 dark:border-slate-800 dark:bg-slate-800 dark:text-slate-400';
  }
  return 'milkfed-elevated milkfed-text-primary';
}

function formatDatePtBr(dateKey: string): string {
  const parts = dateKey.split('-');
  if (parts.length !== 3) return dateKey;
  return `${parts[2]}/${parts[1]}`;
}

export function TermoGame({ difficulty, onBack }: TermoGameProps) {
  const { progress, completeLevel, recordDefeat } = useGameStore();
  const initialLevel = progress.termo?.[difficulty]?.level ?? 1;
  const todayKey = useMemo(() => getDailyDateKey(), []);
  const config = useMemo(() => getTermoConfig(difficulty), [difficulty]);

  const makeSessionKey = useCallback(
    (isDaily: boolean) =>
      buildSessionKey('termo', isDaily ? `daily:${todayKey}` : difficulty),
    [difficulty, todayKey],
  );

  const loadOrCreateSession = useCallback(
    (isDaily: boolean, targetLevel: number): TermoSavedSession => {
      const key = makeSessionKey(isDaily);
      const saved = loadGameSession<TermoSavedSession>(key);
      if (
        saved &&
        saved.targetWord &&
        Array.isArray(saved.guesses) &&
        saved.dailyMode === isDaily &&
        (!isDaily || saved.dateKey === todayKey) &&
        !isTermoWon(saved.guesses) &&
        saved.guesses.length < config.maxAttempts
      ) {
        return saved;
      }
      return {
        level: targetLevel,
        dailyMode: isDaily,
        dateKey: todayKey,
        targetWord: pickTermoWord(difficulty, targetLevel, isDaily, todayKey),
        guesses: [],
        currentInput: '',
        hintsLeft: config.hints,
        revealedHints: [],
        elapsedSec: 0,
      };
    },
    [config.hints, config.maxAttempts, difficulty, makeSessionKey, todayKey],
  );

  const [boot] = useState<TermoSavedSession>(() => loadOrCreateSession(false, initialLevel));
  const [dailyMode, setDailyMode] = useState(boot.dailyMode);
  const [level, setLevel] = useState(boot.level);
  const [targetWord, setTargetWord] = useState(boot.targetWord);
  const [guesses, setGuesses] = useState<TermoGuessEntry[]>(boot.guesses);
  const [currentInput, setCurrentInput] = useState(boot.currentInput);
  const [hintsLeft, setHintsLeft] = useState(boot.hintsLeft);
  const [revealedHints, setRevealedHints] = useState<{ index: number; letter: string }[]>(
    boot.revealedHints,
  );
  const [elapsedSec, setElapsedSec] = useState(boot.elapsedSec);
  const [toast, setToast] = useState<string | null>(null);
  const [shakeRow, setShakeRow] = useState(false);
  const [pauseOverlay, setPauseOverlay] = useState<PauseOverlayMode>('none');
  const [result, setResult] = useState<{
    won: boolean;
    stars: number;
    lostStars?: number;
    subtitle: string;
  } | null>(null);

  const sessionKey = makeSessionKey(dailyMode);
  const keyboardStates = useMemo(() => computeKeyboardStates(guesses), [guesses]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 2000);
  }, []);

  useEffect(() => {
    if (pauseOverlay !== 'none' || result) return;
    const timer = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => window.clearInterval(timer);
  }, [pauseOverlay, result]);

  useEffect(() => {
    const finished =
      Boolean(result) || isTermoWon(guesses) || guesses.length >= config.maxAttempts;
    if (finished) {
      clearGameSession(sessionKey);
    } else {
      saveGameSession<TermoSavedSession>(sessionKey, {
        level,
        dailyMode,
        dateKey: todayKey,
        targetWord,
        guesses,
        currentInput,
        hintsLeft,
        revealedHints,
        elapsedSec,
      });
    }
  }, [
    config.maxAttempts,
    currentInput,
    dailyMode,
    elapsedSec,
    guesses,
    hintsLeft,
    level,
    result,
    revealedHints,
    sessionKey,
    targetWord,
    todayKey,
  ]);

  const startFresh = useCallback(
    (nextLevel: number, nextDaily: boolean) => {
      const key = makeSessionKey(nextDaily);
      clearGameSession(key);
      const nextWord = pickTermoWord(difficulty, nextLevel, nextDaily, todayKey);
      setDailyMode(nextDaily);
      setLevel(nextLevel);
      setTargetWord(nextWord);
      setGuesses([]);
      setCurrentInput('');
      setHintsLeft(config.hints);
      setRevealedHints([]);
      setElapsedSec(0);
      setToast(null);
      setPauseOverlay('none');
      setResult(null);
    },
    [config.hints, difficulty, makeSessionKey, todayKey],
  );

  const handleToggleDaily = () => {
    const nextDaily = !dailyMode;
    playFeel('tap');
    const restored = loadOrCreateSession(nextDaily, level);
    setDailyMode(nextDaily);
    setLevel(restored.level);
    setTargetWord(restored.targetWord);
    setGuesses(restored.guesses);
    setCurrentInput(restored.currentInput);
    setHintsLeft(restored.hintsLeft);
    setRevealedHints(restored.revealedHints);
    setElapsedSec(restored.elapsedSec);
    setResult(null);
    setPauseOverlay('none');
    showToast(nextDaily ? `Palavra do Dia (${formatDatePtBr(todayKey)})` : `Modo Nível ${restored.level}`);
  };

  const triggerRowShake = () => {
    setShakeRow(true);
    window.setTimeout(() => setShakeRow(false), 420);
  };

  const handleSubmit = useCallback(() => {
    if (result || pauseOverlay !== 'none') return;
    const validation = validateTermoGuess(currentInput);
    if (!validation.ok) {
      playFeel('error');
      triggerRowShake();
      showToast(validation.reason ?? 'Palavra inválida.');
      return;
    }

    const states = evaluateGuess(validation.normalized, targetWord);
    const display =
      validation.normalized === normalizePtBr(targetWord) ? targetWord : validation.display;
    const nextEntry: TermoGuessEntry = {
      guess: validation.normalized,
      display,
      states,
    };
    const nextGuesses = [...guesses, nextEntry];
    setGuesses(nextGuesses);
    setCurrentInput('');

    const won = states.every((st) => st === 'correct');
    if (won) {
      const used = nextGuesses.length;
      const stars = used <= 3 ? 3 : used <= Math.max(4, config.maxAttempts - 1) ? 2 : 1;
      const score = Math.max(200, (config.maxAttempts - used + 1) * 250 - elapsedSec);
      completeLevel('termo', difficulty, stars, score);
      playFeel('victory');
      setResult({
        won: true,
        stars,
        subtitle: dailyMode
          ? `Você acertou a Palavra do Dia "${targetWord}" em ${used} ${used === 1 ? 'tentativa' : 'tentativas'}!`
          : `Palavra "${targetWord}" descoberta em ${used}/${config.maxAttempts} tentativas!`,
      });
      return;
    }

    if (nextGuesses.length >= config.maxAttempts) {
      const lost = recordDefeat(1);
      audioEngine.playDefeat();
      setResult({
        won: false,
        stars: 0,
        lostStars: lost,
        subtitle: `A palavra era "${targetWord}". Tente novamente!`,
      });
      return;
    }

    const hits = states.filter((st) => st === 'correct' || st === 'present').length;
    playFeel(hits >= 3 ? 'combo' : 'drop');
  }, [
    completeLevel,
    config.maxAttempts,
    currentInput,
    dailyMode,
    difficulty,
    elapsedSec,
    guesses,
    pauseOverlay,
    recordDefeat,
    result,
    showToast,
    targetWord,
  ]);

  const handleKeyPress = useCallback(
    (key: string) => {
      if (result || pauseOverlay !== 'none') return;
      if (key === 'ENTER') {
        handleSubmit();
        return;
      }
      if (key === 'BACK') {
        if (currentInput.length > 0) {
          playFeel('tap');
          setCurrentInput((prev) => prev.slice(0, -1));
        }
        return;
      }
      if (currentInput.length >= TERMO_WORD_LENGTH) return;
      const norm = normalizePtBr(key);
      if (/^[A-Z]$/.test(norm)) {
        playFeel('tap');
        setCurrentInput((prev) => prev + norm);
      }
    },
    [currentInput.length, handleSubmit, pauseOverlay, result],
  );

  // Suporte a teclado físico completo (incluindo acentos PT-BR normalizados)
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (result || pauseOverlay !== 'none') return;
      if (event.key === 'Enter') {
        event.preventDefault();
        handleKeyPress('ENTER');
        return;
      }
      if (event.key === 'Backspace') {
        event.preventDefault();
        handleKeyPress('BACK');
        return;
      }
      if (event.key.length === 1) {
        const norm = normalizePtBr(event.key);
        if (/^[A-Z]$/.test(norm)) {
          event.preventDefault();
          handleKeyPress(norm);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleKeyPress, pauseOverlay, result]);

  const handleHint = () => {
    if (hintsLeft <= 0 || result || pauseOverlay !== 'none') return;
    const hint = getTermoHint(
      targetWord,
      guesses,
      revealedHints.map((h) => h.index),
    );
    if (!hint) {
      showToast('Todas as posições já foram reveladas!');
      return;
    }
    audioEngine.playHint();
    setHintsLeft((h) => h - 1);
    setRevealedHints((prev) => [...prev, { index: hint.index, letter: hint.letter }]);
    showToast(`Dica: ${hint.index + 1}ª letra é "${hint.letter}"`);
  };

  const handleConfirmSurrender = () => {
    setPauseOverlay('none');
    clearGameSession(sessionKey);
    const lost = recordDefeat(1);
    audioEngine.playDefeat();
    setResult({
      won: false,
      stars: 0,
      lostStars: lost,
      subtitle: `Você saiu da partida. A palavra era "${targetWord}".`,
    });
  };

  const hintByIndex = useMemo(() => {
    const map = new Map<number, string>();
    for (const h of revealedHints) map.set(h.index, h.letter);
    return map;
  }, [revealedHints]);

  const min = Math.floor(elapsedSec / 60);
  const sec = elapsedSec % 60;
  const activeRowIndex = guesses.length;

  return (
    <div className="milkfed-bg relative flex h-[100dvh] w-full flex-col overflow-hidden overflow-x-hidden">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,_rgba(99,102,241,0.12),_transparent_55%)] dark:bg-[radial-gradient(circle_at_top,_rgba(16,185,129,0.12),_transparent_55%)]" />

      <div className="relative z-10 flex min-h-0 flex-1 flex-col">
        <GameHud
          title="Termo PT-BR"
          levelLabel={
            dailyMode
              ? `Palavra do Dia • ${formatDatePtBr(todayKey)}`
              : `Nível ${level} • ${guesses.length}/${config.maxAttempts} tentativas`
          }
          difficulty={difficulty}
          difficultyLabelOverride={getDifficultyLabelForGame('termo', difficulty)}
          paused={pauseOverlay !== 'none'}
          onBack={onBack}
          onPause={
            !result ? () => setPauseOverlay((m) => (m === 'paused' ? 'none' : 'paused')) : undefined
          }
          onSurrender={!result ? () => setPauseOverlay('confirm_surrender') : undefined}
          onRestart={() => startFresh(level, dailyMode)}
        />

        {/* Barra de modo Palavra do Dia + Dica */}
        <div className="mx-auto flex w-full max-w-md min-w-0 shrink-0 flex-wrap items-center justify-between gap-2 px-3 pt-2">
          <button
            type="button"
            data-termo-daily-toggle="true"
            onClick={handleToggleDaily}
            className={`flex min-h-[44px] items-center gap-1.5 rounded-2xl border px-3.5 py-2 text-sm font-black transition-all active:scale-95 ${
              dailyMode
                ? 'border-indigo-500 bg-indigo-600 text-white shadow-sm'
                : 'milkfed-elevated milkfed-text-primary'
            }`}
          >
            <Calendar className="h-4 w-4 shrink-0" />
            <span>Palavra do Dia</span>
            {dailyMode && <Check className="h-4 w-4 shrink-0" />}
          </button>

          <div className="flex items-center gap-1.5">
            {revealedHints.length > 0 && (
              <span className="inline-flex items-center gap-1 rounded-xl bg-amber-100 px-2.5 py-1.5 text-[13px] font-black text-amber-950 dark:bg-amber-950/70 dark:text-amber-200">
                <Sparkles className="h-3.5 w-3.5 shrink-0" />
                {revealedHints.map((h) => `${h.index + 1}:${h.letter}`).join(' ')}
              </span>
            )}
            <button
              type="button"
              data-termo-hint-btn="true"
              onClick={handleHint}
              disabled={hintsLeft <= 0 || Boolean(result)}
              className="flex min-h-[44px] items-center gap-1.5 rounded-2xl bg-amber-400 px-3.5 py-2 text-sm font-black text-slate-950 shadow-xs active:scale-95 disabled:opacity-40"
            >
              <Lightbulb className="h-4 w-4 shrink-0" />
              <span>Dica ({hintsLeft})</span>
            </button>
          </div>
        </div>

        {/* Toast flutuante */}
        <div className="flex min-h-[34px] shrink-0 items-center justify-center px-3 py-0.5">
          {toast && (
            <motion.div
              initial={{ opacity: 0, y: -4, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              className="rounded-full bg-slate-900 px-3.5 py-1.5 text-sm font-black text-white shadow-md dark:bg-white dark:text-slate-950"
            >
              {toast}
            </motion.div>
          )}
        </div>

        {/* Grade de tentativas */}
        <main className="mx-auto flex min-h-0 w-full max-w-sm flex-1 items-center justify-center px-3 py-1">
          <div
            data-termo-grid="true"
            className="flex w-full flex-col items-center gap-1.5 sm:gap-2"
          >
            {Array.from({ length: config.maxAttempts }).map((_, rowIdx) => {
              const submitted = guesses[rowIdx];
              const isCurrent = rowIdx === activeRowIndex && !result;
              const displayChars = submitted ? Array.from(submitted.display) : null;

              return (
                <motion.div
                  key={rowIdx}
                  animate={isCurrent && shakeRow ? { x: [0, -8, 8, -6, 6, -3, 0] } : { x: 0 }}
                  transition={{ duration: 0.35 }}
                  className="grid w-full max-w-[310px] grid-cols-5 gap-1.5 sm:gap-2"
                >
                  {Array.from({ length: TERMO_WORD_LENGTH }).map((__, colIdx) => {
                    const state: LetterState = submitted ? submitted.states[colIdx] : 'empty';
                    const typedChar = isCurrent ? currentInput[colIdx] ?? '' : '';
                    const ghostHint =
                      isCurrent && !typedChar ? hintByIndex.get(colIdx) ?? '' : '';
                    const charToShow = submitted
                      ? displayChars?.[colIdx] ?? submitted.guess[colIdx]
                      : typedChar || ghostHint;
                    const isCursor = isCurrent && colIdx === currentInput.length;

                    return (
                      <motion.div
                        key={`${rowIdx}-${colIdx}-${Boolean(submitted)}`}
                        initial={
                          submitted
                            ? { rotateX: -90, opacity: 0.6 }
                            : typedChar
                              ? { scale: 1.12 }
                              : false
                        }
                        animate={
                          submitted
                            ? { rotateX: 0, opacity: 1 }
                            : { scale: 1, opacity: 1 }
                        }
                        transition={
                          submitted
                            ? { duration: 0.38, delay: colIdx * 0.08, ease: 'easeOut' }
                            : { duration: 0.1 }
                        }
                        data-termo-cell={`${rowIdx}-${colIdx}`}
                        data-letter-state={state}
                        className={`flex aspect-square items-center justify-center rounded-xl text-xl font-black uppercase select-none sm:rounded-2xl sm:text-2xl ${getTileClasses(
                          state,
                          isCursor,
                          Boolean(ghostHint),
                        )}`}
                      >
                        {charToShow}
                      </motion.div>
                    );
                  })}
                </motion.div>
              );
            })}
          </div>
        </main>

        {/* Teclado QWERTY PT-BR */}
        <footer
          data-termo-keyboard="true"
          className="pb-safe mx-auto flex w-full max-w-md shrink-0 flex-col gap-1.5 px-2 pt-1"
        >
          {KEYBOARD_ROWS.map((row, rIdx) => (
            <div key={rIdx} className="flex w-full justify-center gap-1">
              {row.map((key) => {
                const isAction = key === 'ENTER' || key === 'BACK';
                const state = isAction ? undefined : keyboardStates[key];
                return (
                  <button
                    key={key}
                    type="button"
                    data-termo-key={key}
                    onClick={() => handleKeyPress(key)}
                    aria-label={
                      key === 'BACK'
                        ? 'Apagar letra'
                        : key === 'ENTER'
                          ? 'Enviar palavra'
                          : `Letra ${key}`
                    }
                    className={`flex min-h-[46px] items-center justify-center rounded-xl border border-b-2 font-black shadow-xs transition-transform active:translate-y-0.5 active:scale-95 ${
                      key === 'ENTER'
                        ? 'flex-[1.6] border-b-indigo-800 bg-indigo-600 px-2 text-[13px] text-white sm:text-sm'
                        : key === 'BACK'
                          ? 'flex-[1.35] border-rose-300 border-b-rose-400 bg-rose-50 px-2 text-rose-700 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-300'
                          : `flex-1 text-[15px] sm:text-base ${getKeyClasses(state)}`
                    }`}
                  >
                    {key === 'BACK' ? (
                      <Delete className="h-4.5 w-4.5" />
                    ) : key === 'ENTER' ? (
                      <span className="flex items-center gap-1">
                        <CornerDownLeft className="h-4 w-4" />
                        <span>OK</span>
                      </span>
                    ) : (
                      key
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </footer>
      </div>

      <GamePauseModal
        mode={pauseOverlay}
        gameTitle="Termo PT-BR"
        onResume={() => setPauseOverlay('none')}
        onRestart={() => startFresh(level, dailyMode)}
        onRequestSurrender={() => setPauseOverlay('confirm_surrender')}
        onConfirmSurrender={handleConfirmSurrender}
      />

      <GameResultModal
        open={Boolean(result)}
        won={Boolean(result?.won)}
        title={result?.won ? 'Palavra Descoberta!' : 'Fim das Tentativas'}
        subtitle={result?.subtitle ?? ''}
        stars={result?.stars ?? 0}
        lostStars={result?.lostStars ?? 0}
        stats={[
          { label: 'Palavra', value: targetWord },
          { label: 'Tentativas', value: `${guesses.length}/${config.maxAttempts}` },
          {
            label: 'Tempo',
            value: `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}`,
          },
          { label: 'Modo', value: dailyMode ? 'Diário' : `Nível ${level}` },
        ]}
        onNextLevel={
          result?.won && !dailyMode ? () => startFresh(level + 1, false) : undefined
        }
        onRetry={() => startFresh(level, dailyMode)}
        onBackToMenu={onBack}
      />
    </div>
  );
}
