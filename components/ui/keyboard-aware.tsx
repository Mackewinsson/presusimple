'use client';

import * as React from 'react';

import { cn } from '@/lib/utils';
import { useViewportHeight } from '@/hooks/useViewport';
import { useIsMobileChrome } from '@/hooks/useMediaQuery';

interface KeyboardAwareStickyProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  /**
   * On mobile chrome, pin the footer to the bottom of the scrollport so the
   * primary CTA stays visible while typing. Desktop is never sticky.
   */
  stickyOnMobile?: boolean;
}

/**
 * Sticky footers that lift above the on-screen keyboard — mobile/PWA only.
 * Desktop renders an unmodified wrapper (no keyboard padding / sticky).
 */
export function KeyboardAwareSticky({
  children,
  className,
  style,
  stickyOnMobile = false,
  ...props
}: KeyboardAwareStickyProps) {
  const isMobileChrome = useIsMobileChrome();
  const { isKeyboardOpen, keyboardHeight } = useViewportHeight();

  const mobileActive = Boolean(isMobileChrome);
  const liftForKeyboard = mobileActive && isKeyboardOpen;

  const mobileStyle: React.CSSProperties | undefined = liftForKeyboard
    ? {
        ...style,
        paddingBottom: `max(0.75rem, ${Math.max(keyboardHeight * 0.15, 12)}px)`,
        transition: 'padding-bottom 120ms ease-out',
      }
    : style;

  return (
    <div
      className={cn(
        stickyOnMobile &&
          mobileActive &&
          'sticky bottom-0 z-10 md:static md:z-auto',
        className
      )}
      style={mobileStyle}
      {...props}
    >
      {children}
    </div>
  );
}
