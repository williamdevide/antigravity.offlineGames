/**
 * Wrapper seguro para feedback háptico (vibração) em dispositivos móveis.
 */

let hapticsAllowed = true;

export function setHapticsEnabled(enabled: boolean): void {
  hapticsAllowed = enabled;
}

export function triggerHaptic(pattern: number | number[]): void {
  if (!hapticsAllowed || typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') {
    return;
  }
  try {
    navigator.vibrate(pattern);
  } catch {
    // Silencioso em navegadores sem suporte ativo
  }
}
