import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.rajesh.jetfire',
  appName: 'Jet Fire',
  webDir: 'dist',
  backgroundColor: '#0b1018',
  server: {
    // Serve bundled web assets over HTTPS origin inside Android WebView so
    // modern WebGL2, Web Audio, localStorage, and HTTPS API calls work securely.
    androidScheme: 'https',
    cleartext: false,
  },
  android: {
    backgroundColor: '#0b1018',
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false,
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1200,
      launchAutoHide: true,
      launchFadeOutDuration: 350,
      backgroundColor: '#0b1018',
      androidSplashResourceName: 'splash',
      androidScaleType: 'CENTER_CROP',
      showSpinner: false,
      splashFullScreen: true,
      splashImmersive: true,
    },
    StatusBar: {
      overlaysWebView: true,
      style: 'DARK',
      backgroundColor: '#0b1018',
    },
  },
};

export default config;
