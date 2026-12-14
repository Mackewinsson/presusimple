/** Session key so in-app navigation does not re-show the splash. */
export const PWA_SPLASH_SESSION_KEY = 'sinfuga-pwa-splash-shown';

/** DOM id for the early-paint splash injected before React hydrates. */
export const PWA_SPLASH_ELEMENT_ID = 'pwa-splash';

/** Minimum time the logo splash stays visible (ms). */
export const PWA_SPLASH_MIN_MS = 900;

/** Fade-out duration (ms) — keep in sync with CSS transition. */
export const PWA_SPLASH_FADE_MS = 320;
