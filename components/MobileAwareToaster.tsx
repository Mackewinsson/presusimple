'use client';

import { Toaster } from 'sonner';

import { useIsMobileChrome } from '@/hooks/useMediaQuery';

const MOBILE_TAB_OFFSET = 'calc(5.5rem + env(safe-area-inset-bottom, 0px))';

/**
 * Sonner toaster: mobile/PWA sits above the bottom tab bar;
 * desktop keeps the default top-right placement (unchanged).
 */
export function MobileAwareToaster() {
  const isMobileChrome = useIsMobileChrome();

  if (isMobileChrome) {
    return (
      <Toaster
        richColors
        position="bottom-center"
        offset={MOBILE_TAB_OFFSET}
      />
    );
  }

  // Desktop (and SSR/pre-mount): original default placement
  return <Toaster richColors />;
}
