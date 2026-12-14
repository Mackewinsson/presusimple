'use client';

import { Toaster } from 'sonner';

import { useIsMobileChrome } from '@/hooks/useMediaQuery';

const MOBILE_SAFE_OFFSET = 'calc(1rem + env(safe-area-inset-bottom, 0px))';

/**
 * Sonner toaster: mobile/PWA uses bottom-center above the home indicator;
 * desktop keeps the default top-right placement (unchanged).
 */
export function MobileAwareToaster() {
  const isMobileChrome = useIsMobileChrome();

  if (isMobileChrome) {
    return (
      <Toaster
        richColors
        position="bottom-center"
        offset={MOBILE_SAFE_OFFSET}
      />
    );
  }

  // Desktop (and SSR/pre-mount): original default placement
  return <Toaster richColors />;
}
