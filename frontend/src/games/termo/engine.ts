import type { Difficulty } from '../../types/game';
import { createSeededRng, hashStringToSeed, normalizePtBr } from '../shared/gridEngine';
import {
  TERMO_COMMON_POOL,
  TERMO_DISPLAY_BY_NORM,
  TERMO_WORDS,
} from './wordsPtBr';

export type LetterState = 'correct' | 'present' | 'absent' | 'empty';

export interface TermoGuessEntry {
  guess: string; // 5 letras normalizadas (A-Z)
  display: string; // Forma acentuada se conhecida no banco PT-BR
  states: LetterState[];
}

export interface TermoDifficultyConfig {
  maxAttempts: number;
  hints: number;
  pool: readonly string[];
  label: string;
}

export const TERMO_WORD_LENGTH = 5;

export function getTermoConfig(difficulty: Difficulty): TermoDifficultyConfig {
  switch (difficulty) {
    case 'easy':
      return {
        maxAttempts: 7,
        hints: 2,
        pool: TERMO_COMMON_POOL,
        label: '7 tentativas',
      };
    case 'normal':
      return {
        maxAttempts: 6,
        hints: 2,
        pool: TERMO_COMMON_POOL,
        label: '6 tentativas',
      };
    case 'hard':
      return {
        maxAttempts: 6,
        hints: 1,
        pool: TERMO_WORDS,
        label: '6 tentativas • Vocabulário amplo',
      };
    case 'extraHard':
      return {
        maxAttempts: 5,
        hints: 1,
        pool: TERMO_WORDS,
        label: '5 tentativas • Vocabulário amplo',
      };
  }
}

export function getDailyDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function pickTermoWord(
  difficulty: Difficulty,
  level: number,
  dailyMode: boolean,
  dateKey: string = getDailyDateKey(),
): string {
  if (dailyMode) {
    const seed = hashStringToSeed(`termo-daily-${dateKey}`);
    const rng = createSeededRng(seed);
    const idx = Math.floor(rng() * TERMO_WORDS.length);
    return TERMO_WORDS[idx];
  }

  const { pool } = getTermoConfig(difficulty);
  const safeLevel = Math.max(1, Math.floor(level));
  const cycle = Math.floor((safeLevel - 1) / pool.length);
  const offset = (safeLevel - 1) % pool.length;

  // Permutação determinística por dificuldade e ciclo para evitar repetições consecutivas
  const indices = Array.from({ length: pool.length }, (_, i) => i);
  const rng = createSeededRng(hashStringToSeed(`termo-${difficulty}-cycle-${cycle}`));
  for (let i = indices.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = indices[i];
    indices[i] = indices[j];
    indices[j] = tmp;
  }

  return pool[indices[offset]];
}

/**
 * Algoritmo oficial de avaliação estilo Termo/Wordle com tratamento exato de letras repetidas:
 * 1ª passagem: marca acertos exatos (`correct`) e consome a contagem da palavra-alvo.
 * 2ª passagem: marca letras presentes em outra posição (`present`) respeitando a contagem restante.
 * Demais posições ficam como `absent`.
 */
export function evaluateGuess(guess: string, target: string): LetterState[] {
  const guessNorm = normalizePtBr(guess);
  const targetNorm = normalizePtBr(target);

  if (guessNorm.length !== TERMO_WORD_LENGTH || targetNorm.length !== TERMO_WORD_LENGTH) {
    throw new Error('Avaliação Termo exige palavras de exatamente 5 letras.');
  }

  const result: LetterState[] = Array(TERMO_WORD_LENGTH).fill('absent');
  const remaining: Record<string, number> = {};

  for (let i = 0; i < TERMO_WORD_LENGTH; i += 1) {
    const ch = targetNorm[i];
    remaining[ch] = (remaining[ch] ?? 0) + 1;
  }

  // 1ª passagem: verdes (posição exata)
  for (let i = 0; i < TERMO_WORD_LENGTH; i += 1) {
    if (guessNorm[i] === targetNorm[i]) {
      result[i] = 'correct';
      remaining[guessNorm[i]] -= 1;
    }
  }

  // 2ª passagem: amarelas (presente em outra posição, sem exceder repetições)
  for (let i = 0; i < TERMO_WORD_LENGTH; i += 1) {
    if (result[i] === 'correct') continue;
    const ch = guessNorm[i];
    if ((remaining[ch] ?? 0) > 0) {
      result[i] = 'present';
      remaining[ch] -= 1;
    }
  }

  return result;
}

export function validateTermoGuess(rawGuess: string): {
  ok: boolean;
  normalized: string;
  display: string;
  reason?: string;
} {
  const normalized = normalizePtBr(rawGuess.trim());
  if (normalized.length !== TERMO_WORD_LENGTH) {
    return {
      ok: false,
      normalized,
      display: normalized,
      reason: 'Digite uma palavra de 5 letras.',
    };
  }
  if (!/^[A-Z]{5}$/.test(normalized)) {
    return {
      ok: false,
      normalized,
      display: normalized,
      reason: 'Use apenas letras de A a Z.',
    };
  }
  if (!/[AEIOU]/.test(normalized) && !TERMO_DISPLAY_BY_NORM.has(normalized)) {
    return {
      ok: false,
      normalized,
      display: normalized,
      reason: 'Palavra inválida — precisa conter ao menos uma vogal.',
    };
  }
  // Evita spam de 4+ letras idênticas que não existem no idioma
  if (/(.)\1{3,}/.test(normalized)) {
    return {
      ok: false,
      normalized,
      display: normalized,
      reason: 'Tente uma palavra real em português.',
    };
  }

  const display = TERMO_DISPLAY_BY_NORM.get(normalized) ?? normalized;
  return { ok: true, normalized, display };
}

const STATE_PRIORITY: Record<LetterState, number> = {
  empty: 0,
  absent: 1,
  present: 2,
  correct: 3,
};

export function computeKeyboardStates(
  entries: readonly TermoGuessEntry[],
): Record<string, LetterState> {
  const map: Record<string, LetterState> = {};
  for (const entry of entries) {
    const norm = normalizePtBr(entry.guess);
    for (let i = 0; i < norm.length; i += 1) {
      const ch = norm[i];
      const next = entry.states[i] ?? 'absent';
      const prev = map[ch] ?? 'empty';
      if (STATE_PRIORITY[next] > STATE_PRIORITY[prev]) {
        map[ch] = next;
      }
    }
  }
  return map;
}

export function getTermoHint(
  targetWord: string,
  entries: readonly TermoGuessEntry[],
  alreadyRevealedIndices: readonly number[],
): { index: number; letter: string; normalizedLetter: string } | null {
  const discovered = new Set<number>(alreadyRevealedIndices);
  for (const entry of entries) {
    entry.states.forEach((st, idx) => {
      if (st === 'correct') discovered.add(idx);
    });
  }

  const targetChars = Array.from(targetWord);
  const targetNorm = normalizePtBr(targetWord);

  for (let i = 0; i < TERMO_WORD_LENGTH; i += 1) {
    if (!discovered.has(i)) {
      return {
        index: i,
        letter: targetChars[i] ?? targetNorm[i],
        normalizedLetter: targetNorm[i],
      };
    }
  }
  return null;
}

export function isTermoWon(entries: readonly TermoGuessEntry[]): boolean {
  const last = entries[entries.length - 1];
  return Boolean(last && last.states.every((st) => st === 'correct'));
}
