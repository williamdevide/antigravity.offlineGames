import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  hideNativeSplash,
  initNativeShell,
  isNativePlatform,
  syncNativeStatusBar,
  triggerNativeImpact,
} from '../nativeBridge';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const FRONTEND_DIR = path.resolve(__dirname, '../../..');

describe('nativeBridge (Capacitor Android)', () => {
  const originalWindow = (globalThis as { window?: unknown }).window;

  afterEach(() => {
    if (originalWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      (globalThis as { window?: unknown }).window = originalWindow;
    }
    vi.restoreAllMocks();
  });

  it('usa imports estáticos sem @vite-ignore e launchAutoHide: true no capacitor.config.ts', () => {
    const bridgeSrc = fs.readFileSync(
      path.join(FRONTEND_DIR, 'src/services/nativeBridge.ts'),
      'utf8',
    );
    const capCfgSrc = fs.readFileSync(
      path.join(FRONTEND_DIR, 'capacitor.config.ts'),
      'utf8',
    );

    expect(bridgeSrc).not.toContain('@vite-ignore');
    expect(bridgeSrc).toContain("import('@capacitor/splash-screen')");
    expect(bridgeSrc).toContain("import('@capacitor/status-bar')");
    expect(bridgeSrc).toContain("import('@capacitor/app')");
    expect(bridgeSrc).toContain("import('@capacitor/haptics')");
    expect(capCfgSrc).toContain('launchAutoHide: true');
  });

  it('aciona SplashScreen, StatusBar, Haptics e App via Capacitor.Plugins no ambiente nativo', async () => {
    const hideSpy = vi.fn().mockResolvedValue(undefined);
    const overlaysSpy = vi.fn().mockResolvedValue(undefined);
    const bgSpy = vi.fn().mockResolvedValue(undefined);
    const styleSpy = vi.fn().mockResolvedValue(undefined);
    const impactSpy = vi.fn().mockResolvedValue(undefined);
    const removeSpy = vi.fn().mockResolvedValue(undefined);
    const addListenerSpy = vi.fn().mockResolvedValue({ remove: removeSpy });

    (globalThis as { window?: unknown }).window = {
      history: { length: 1, back: vi.fn() },
      Capacitor: {
        isNativePlatform: () => true,
        Plugins: {
          SplashScreen: { hide: hideSpy },
          StatusBar: {
            setOverlaysWebView: overlaysSpy,
            setBackgroundColor: bgSpy,
            setStyle: styleSpy,
          },
          Haptics: { impact: impactSpy },
          App: { addListener: addListenerSpy, exitApp: vi.fn() },
        },
      },
    };

    expect(isNativePlatform()).toBe(true);
    expect(await hideNativeSplash()).toBe(true);
    expect(hideSpy).toHaveBeenCalledTimes(1);

    expect(await syncNativeStatusBar('dark')).toBe(true);
    expect(overlaysSpy).toHaveBeenCalledWith({ overlay: false });
    expect(bgSpy).toHaveBeenCalledWith({ color: '#0F1117' });
    expect(styleSpy).toHaveBeenCalledWith({ style: 'LIGHT' });

    expect(await triggerNativeImpact('medium')).toBe(true);
    expect(impactSpy).toHaveBeenCalledWith({ style: 'MEDIUM' });

    const dispose = await initNativeShell({
      theme: 'bege',
      onBackButton: () => true,
    });
    expect(addListenerSpy).toHaveBeenCalledWith('backButton', expect.any(Function));
    dispose();
    expect(removeSpy).toHaveBeenCalledTimes(1);
  });
});
