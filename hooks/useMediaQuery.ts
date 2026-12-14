'use client';

import { useEffect, useState } from 'react';

/**
 * Subscribe to a CSS media query.
 * Returns `null` until mounted (avoids SSR/hydration mismatch), then boolean.
 */
export function useMediaQuery(query: string): boolean | null {
  const [matches, setMatches] = useState<boolean | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const mediaQuery = window.matchMedia(query);
    const update = () => setMatches(mediaQuery.matches);

    update();
    mediaQuery.addEventListener('change', update);
    return () => mediaQuery.removeEventListener('change', update);
  }, [query]);

  return matches;
}

/**
 * Matches Tailwind `sm:` and Dialog desktop breakpoint (640px).
 * `null` until client mount — callers should wait before rendering overlays.
 */
export function useIsDesktopOverlay(): boolean | null {
  return useMediaQuery('(min-width: 640px)');
}

/**
 * Matches mobile chrome (`MobileBottomTab` / `MobileHeader`): below `md` (768px).
 * Use this to gate PWA-only UX so desktop layouts stay unchanged.
 */
export function useIsMobileChrome(): boolean | null {
  return useMediaQuery('(max-width: 767px)');
}
