/**
 * Safe bridge for optional Capacitor native plugins.
 * Works identically in Node/Vitest, desktop/mobile browsers, and Android WebView
 * without static imports of `@capacitor/*`.
 */

export type NativeHapticStyle = 'light' | 'medium' | 'heavy';

export interface NativeShellOptions {
  /** Return true when the app handled the Android hardware back button. */
  onBackButton?: () => boolean;
  /** Initial Milkfed theme ID to sync with the Android status bar. */
  theme?: string;
}

export interface NativeStatusBarTheme {
  backgroundColor: string;
  /** Capacitor StatusBar style: 'DARK' = dark icons (light bg), 'LIGHT' = light icons (dark bg). */
  style: 'DARK' | 'LIGHT';
}

interface CapacitorGlobal {
  isNativePlatform?: () => boolean;
  getPlatform?: () => string;
}

interface PluginListenerHandle {
  remove: () => Promise<void>;
}

interface AppPluginShape {
  addListener?: (
    eventName: 'backButton',
    listenerFunc: (data: { canGoBack: boolean }) => void,
  ) => Promise<PluginListenerHandle> | PluginListenerHandle;
  exitApp?: () => Promise<void>;
}

interface StatusBarPluginShape {
  setBackgroundColor?: (options: { color: string }) => Promise<void>;
  setStyle?: (options: { style: 'DARK' | 'LIGHT' }) => Promise<void>;
  setOverlaysWebView?: (options: { overlay: boolean }) => Promise<void>;
}

interface SplashScreenPluginShape {
  hide?: (options?: { fadeOutDuration?: number }) => Promise<void>;
}

interface HapticsPluginShape {
  impact?: (options: { style: 'LIGHT' | 'MEDIUM' | 'HEAVY' }) => Promise<void>;
}

const DEFAULT_STATUS_BAR_THEME: NativeStatusBarTheme = {
  backgroundColor: '#F5EFEB',
  style: 'DARK',
};

/**
 * Status bar colors mapped for both the new Milkfed theme names and current
 * ThemeMode IDs in `src/types/game.ts`.
 */
export const STATUS_BAR_THEME_MAP: Readonly<Record<string, NativeStatusBarTheme>> = {
  // Milkfed semantic theme names
  'paper-light': { backgroundColor: '#F5EFEB', style: 'DARK' },
  'paper-dark': { backgroundColor: '#0F1117', style: 'LIGHT' },
  'cobalt-arcade': { backgroundColor: '#1E3A8A', style: 'LIGHT' },
  'garden-mint': { backgroundColor: '#ECFDF5', style: 'DARK' },
  // Existing app ThemeMode aliases
  bege: { backgroundColor: '#F5EFEB', style: 'DARK' },
  light: { backgroundColor: '#F4F6F9', style: 'DARK' },
  dark: { backgroundColor: '#0F1117', style: 'LIGHT' },
  graphite: { backgroundColor: '#1E232B', style: 'LIGHT' },
};

export function getNativeStatusBarTheme(theme: string): NativeStatusBarTheme {
  return STATUS_BAR_THEME_MAP[theme] ?? DEFAULT_STATUS_BAR_THEME;
}

export function isNativePlatform(): boolean {
  if (typeof window === 'undefined') {
    return false;
  }
  try {
    const cap = (window as { Capacitor?: CapacitorGlobal }).Capacitor;
    return typeof cap?.isNativePlatform === 'function' && cap.isNativePlatform() === true;
  } catch {
    return false;
  }
}

export async function importOptionalNativeModule<T>(specifier: string): Promise<T | null> {
  try {
    return (await import(/* @vite-ignore */ specifier)) as T;
  } catch {
    return null;
  }
}

export async function syncNativeStatusBar(theme: string): Promise<boolean> {
  if (!isNativePlatform()) {
    return false;
  }
  const mod = await importOptionalNativeModule<{ StatusBar?: StatusBarPluginShape }>(
    '@capacitor/status-bar',
  );
  const statusBar = mod?.StatusBar;
  if (!statusBar) {
    return false;
  }

  const target = getNativeStatusBarTheme(theme);
  try {
    if (typeof statusBar.setOverlaysWebView === 'function') {
      await statusBar.setOverlaysWebView({ overlay: false });
    }
    if (typeof statusBar.setBackgroundColor === 'function') {
      await statusBar.setBackgroundColor({ color: target.backgroundColor });
    }
    if (typeof statusBar.setStyle === 'function') {
      await statusBar.setStyle({ style: target.style });
    }
    return true;
  } catch {
    return false;
  }
}

export async function hideNativeSplash(): Promise<boolean> {
  if (!isNativePlatform()) {
    return false;
  }
  const mod = await importOptionalNativeModule<{ SplashScreen?: SplashScreenPluginShape }>(
    '@capacitor/splash-screen',
  );
  const splash = mod?.SplashScreen;
  if (!splash || typeof splash.hide !== 'function') {
    return false;
  }

  try {
    await splash.hide({ fadeOutDuration: 180 });
    return true;
  } catch {
    return false;
  }
}

const IMPACT_STYLE_MAP: Record<NativeHapticStyle, 'LIGHT' | 'MEDIUM' | 'HEAVY'> = {
  light: 'LIGHT',
  medium: 'MEDIUM',
  heavy: 'HEAVY',
};

export async function triggerNativeImpact(style: NativeHapticStyle = 'light'): Promise<boolean> {
  if (!isNativePlatform()) {
    return false;
  }
  const mod = await importOptionalNativeModule<{ Haptics?: HapticsPluginShape }>(
    '@capacitor/haptics',
  );
  const haptics = mod?.Haptics;
  if (!haptics || typeof haptics.impact !== 'function') {
    return false;
  }

  try {
    await haptics.impact({ style: IMPACT_STYLE_MAP[style] });
    return true;
  } catch {
    return false;
  }
}

export async function initNativeShell(options?: NativeShellOptions): Promise<() => void> {
  if (!isNativePlatform()) {
    return () => {};
  }

  if (options?.theme) {
    void syncNativeStatusBar(options.theme);
  }

  void hideNativeSplash();

  let backButtonHandle: PluginListenerHandle | null = null;
  if (typeof options?.onBackButton === 'function') {
    const mod = await importOptionalNativeModule<{ App?: AppPluginShape }>('@capacitor/app');
    const appPlugin = mod?.App;
    if (appPlugin && typeof appPlugin.addListener === 'function') {
      try {
        backButtonHandle = await appPlugin.addListener('backButton', ({ canGoBack }) => {
          const handled = options.onBackButton?.() ?? false;
          if (handled) return;
          if (canGoBack && typeof window !== 'undefined' && window.history.length > 1) {
            window.history.back();
          } else {
            void appPlugin.exitApp?.();
          }
        });
      } catch {
        backButtonHandle = null;
      }
    }
  }

  let disposed = false;
  return () => {
    if (disposed) return;
    disposed = true;
    if (backButtonHandle) {
      void backButtonHandle.remove().catch(() => {});
      backButtonHandle = null;
    }
  };
}
