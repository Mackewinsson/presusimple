'use client';

import { useEffect } from 'react';

import {
  PWA_SPLASH_ELEMENT_ID,
  PWA_SPLASH_FADE_MS,
  PWA_SPLASH_MIN_MS,
  PWA_SPLASH_SESSION_KEY,
} from '@/lib/constants/pwa-splash';
import { isStandaloneMode } from '@/lib/pwa-utils';

/**
 * Dismisses the early-paint PWA splash (injected in root layout) after a
 * short native-like hold. Desktop / browser tabs are unaffected.
 */
export default function PWASplashScreen() {
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!isStandaloneMode()) return;

    const splash = document.getElementById(PWA_SPLASH_ELEMENT_ID);
    if (!splash) return;

    let fadeTimer: number | undefined;
    const holdTimer = window.setTimeout(() => {
      splash.classList.add('pwa-splash--hide');
      fadeTimer = window.setTimeout(() => {
        splash.remove();
        try {
          sessionStorage.setItem(PWA_SPLASH_SESSION_KEY, '1');
        } catch {
          // ignore quota / private mode
        }
      }, PWA_SPLASH_FADE_MS);
    }, PWA_SPLASH_MIN_MS);

    return () => {
      window.clearTimeout(holdTimer);
      if (fadeTimer) window.clearTimeout(fadeTimer);
    };
  }, []);

  return null;
}
