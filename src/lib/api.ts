import { Capacitor } from '@capacitor/core';

/**
 * Resolves backend API URLs safely across Web (same-origin Express server)
 * and Capacitor Android (remote HTTPS Express backend via VITE_API_BASE_URL).
 *
 * Security: API keys are NEVER bundled in the client or APK. The mobile app
 * only calls your deployed Express server, which holds GEMINI_API_KEY in server env.
 */
export function getApiUrl(endpoint: string): string {
  const path = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  const rawBase = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim() ?? '';

  if (!rawBase) {
    if (Capacitor.isNativePlatform()) {
      throw new Error(
        'Backend URL is not configured for this Android build. Set VITE_API_BASE_URL to your HTTPS Express server URL and rebuild.',
      );
    }
    return path;
  }

  let parsed: URL;
  try {
    parsed = new URL(rawBase);
  } catch {
    throw new Error('VITE_API_BASE_URL is invalid. Expected an HTTPS URL like https://api.example.com.');
  }

  const isLocalDevHost =
    parsed.hostname === 'localhost' ||
    parsed.hostname === '127.0.0.1' ||
    parsed.hostname === '10.0.2.2';

  if (parsed.protocol !== 'https:' && !(import.meta.env.DEV && isLocalDevHost && parsed.protocol === 'http:')) {
    throw new Error('Insecure backend URL blocked. Android production builds require HTTPS.');
  }

  const cleanBase = parsed.origin + parsed.pathname.replace(/\/+$/, '');
  return `${cleanBase}${path}`;
}

export function isNativeAndroid(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
}
