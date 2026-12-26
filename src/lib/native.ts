import { App as CapApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { ScreenOrientation } from '@capacitor/screen-orientation';
import { SplashScreen } from '@capacitor/splash-screen';
import { StatusBar, Style } from '@capacitor/status-bar';

/**
 * Configures native Android immersive landscape gameplay:
 * - Locks orientation to landscape
 * - Hides status bar & navigation bar (immersive full-screen)
 * - Hides the native splash screen cleanly once the WebGL canvas is ready
 * Safely no-ops when running in a standard desktop or mobile web browser.
 */
export async function initializeNativeShell(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;

  try {
    await StatusBar.setStyle({ style: Style.Dark });
    await StatusBar.setOverlaysWebView({ overlay: true });
    await StatusBar.setBackgroundColor({ color: '#0b1018' });
    await StatusBar.hide();
  } catch {
    // Ignore on platforms/versions where individual StatusBar methods are unsupported
  }

  try {
    await ScreenOrientation.lock({ orientation: 'landscape' });
  } catch {
    // Manifest sensorLandscape already locks orientation on Android
  }

  try {
    await SplashScreen.hide({ fadeOutDuration: 320 });
  } catch {
    // Ignore if splash is already auto-hidden
  }
}

/**
 * Subscribes to the Android hardware/gesture Back button so gameplay pauses
 * instead of abruptly terminating the app.
 */
export function registerAndroidBackHandler(onBack: () => boolean): () => void {
  if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== 'android') {
    return () => {};
  }

  let removed = false;
  let listenerHandle: { remove: () => Promise<void> } | null = null;

  CapApp.addListener('backButton', () => {
    const handled = onBack();
    if (!handled) {
      void CapApp.exitApp();
    }
  }).then((handle) => {
    if (removed) {
      void handle.remove();
    } else {
      listenerHandle = handle;
    }
  });

  return () => {
    removed = true;
    if (listenerHandle) {
      void listenerHandle.remove();
    }
  };
}
