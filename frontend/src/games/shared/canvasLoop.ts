/**
 * Utilitário compartilhado de loop 60fps para jogos em Canvas 2D.
 * Seguro para execução em Node/SSR (sem acesso direto ao DOM quando ausente).
 */

export interface CanvasLoopOptions {
  onUpdate: (dtSec: number) => void;
  onRender: () => void;
  maxDtSec?: number;
}

export interface CanvasLoopController {
  start: () => void;
  stop: () => void;
  setPaused: (paused: boolean) => void;
  isRunning: () => boolean;
}

/** Limita `dt` entre `0` e `maxDtSec` para evitar saltos físicos após troca de aba. */
export function clampDt(dtSec: number, maxDtSec = 0.05): number {
  if (!Number.isFinite(dtSec) || dtSec <= 0) return 0;
  const limit = Number.isFinite(maxDtSec) && maxDtSec > 0 ? maxDtSec : 0.05;
  return dtSec > limit ? limit : dtSec;
}

/** Sincroniza resolução lógica e física do canvas respeitando `maxDpr`. */
export function syncCanvasDpr(
  canvas: HTMLCanvasElement,
  width: number,
  height: number,
  maxDpr = 2,
): { width: number; height: number; dpr: number } {
  const safeWidth = Math.max(1, Math.floor(Number.isFinite(width) ? width : 1));
  const safeHeight = Math.max(1, Math.floor(Number.isFinite(height) ? height : 1));
  const rawDpr =
    typeof window !== 'undefined' && Number.isFinite(window.devicePixelRatio)
      ? window.devicePixelRatio
      : 1;
  const dpr = Math.max(1, Math.min(maxDpr, rawDpr));

  const targetW = Math.round(safeWidth * dpr);
  const targetH = Math.round(safeHeight * dpr);

  if (canvas.width !== targetW) canvas.width = targetW;
  if (canvas.height !== targetH) canvas.height = targetH;

  canvas.style.width = `${safeWidth}px`;
  canvas.style.height = `${safeHeight}px`;

  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  return { width: safeWidth, height: safeHeight, dpr };
}

/** Cria um loop controlado via `requestAnimationFrame` com cleanup automático. */
export function createCanvasLoop({
  onUpdate,
  onRender,
  maxDtSec = 0.05,
}: CanvasLoopOptions): CanvasLoopController {
  let rafId: number | null = null;
  let running = false;
  let paused = false;
  let lastTs: number | null = null;

  const canAnimate = () =>
    typeof requestAnimationFrame === 'function' &&
    typeof cancelAnimationFrame === 'function';

  const tick = (timestamp: number) => {
    if (!running) return;
    if (lastTs === null) {
      lastTs = timestamp;
    }
    const rawDt = (timestamp - lastTs) / 1000;
    lastTs = timestamp;

    if (!paused) {
      onUpdate(clampDt(rawDt, maxDtSec));
    }
    onRender();

    rafId = requestAnimationFrame(tick);
  };

  return {
    start() {
      if (running || !canAnimate()) return;
      running = true;
      lastTs = null;
      rafId = requestAnimationFrame(tick);
    },
    stop() {
      running = false;
      lastTs = null;
      if (rafId !== null && typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    },
    setPaused(nextPaused: boolean) {
      paused = nextPaused;
      if (!nextPaused) {
        // Descarta tempo acumulado enquanto esteve pausado
        lastTs = null;
      }
    },
    isRunning() {
      return running;
    },
  };
}
