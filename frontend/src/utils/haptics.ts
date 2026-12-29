import { isNativePlatform, triggerNativeImpact, type NativeHapticStyle } from '../services/nativeBridge';

/**
 * Wrapper seguro para feedback háptico (vibração) em dispositivos móveis.
 */

let hapticsAllowed = true;

function patternToImpactStyle(pattern: number | number[]): NativeHapticStyle {
  const duration = Array.isArray(pattern) ? Math.max(0, ...pattern) : pattern;
  if (duration >= 30) return 'heavy';
  if (duration >= 15) return 'medium';
  return 'light';
}

export function setHapticsEnabled(enabled: boolean): void {
  hapticsAllowed = enabled;
}

export function triggerHaptic(pattern: number | number[]): void {
  if (!hapticsAllowed) {
    return;
  }

  if (isNativePlatform()) {
    void triggerNativeImpact(patternToImpactStyle(pattern));
  }

  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') {
    return;
  }
  try {
    navigator.vibrate(pattern);
  } catch {
    // Silencioso em navegadores sem suporte ativo
  }
}
