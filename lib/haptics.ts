/**
 * Light haptic feedback for mobile / PWA (no-op when unsupported).
 */

export type HapticPattern = 'light' | 'medium' | 'success' | 'warning' | 'error';

const PATTERNS: Record<HapticPattern, number | number[]> = {
  light: 10,
  medium: 20,
  success: [10, 40, 10],
  warning: [20, 30, 20],
  error: [30, 50, 30],
};

export function triggerHaptic(pattern: HapticPattern = 'light'): void {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return;
  if (typeof navigator.vibrate !== 'function') return;

  try {
    navigator.vibrate(PATTERNS[pattern]);
  } catch {
    // Ignore Vibration API failures (permissions / unsupported).
  }
}
