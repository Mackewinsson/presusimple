'use client';

import * as React from 'react';

import { cn } from '@/lib/utils';
import { useViewportHeight } from '@/hooks/useViewport';
import { useIsMobileChrome } from '@/hooks/useMediaQuery';
import { KEYBOARD_INSET_CSS_VAR } from '@/lib/constants/keyboard';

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
  const { isKeyboardOpen, keyboardInset } = useViewportHeight();

  const mobileActive = Boolean(isMobileChrome);
  const liftForKeyboard = mobileActive && isKeyboardOpen;
  const pinSticky = stickyOnMobile && mobileActive;

  const mobileStyle: React.CSSProperties | undefined = liftForKeyboard
    ? {
        ...style,
        paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom, 0px))',
        // In-flow footers need margin; sticky ones lift via `bottom`.
        ...(pinSticky
          ? {}
          : {
              marginBottom: `var(${KEYBOARD_INSET_CSS_VAR}, ${keyboardInset}px)`,
              transition: 'margin-bottom 120ms ease-out',
            }),
      }
    : style;

  return (
    <div
      className={cn(
        pinSticky && 'sticky z-10 md:static md:z-auto',
        pinSticky &&
          (liftForKeyboard
            ? 'bottom-[var(--keyboard-inset,0px)]'
            : 'bottom-0'),
        className
      )}
      style={mobileStyle}
      {...props}
    >
      {children}
    </div>
  );
}
