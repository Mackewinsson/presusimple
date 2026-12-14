'use client';

import * as React from 'react';

import { cn } from '@/lib/utils';
import { useViewportHeight } from '@/hooks/useViewport';
import { useIsMobileChrome } from '@/hooks/useMediaQuery';

interface KeyboardAwareStickyProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
}

/**
 * Sticky footers that lift above the on-screen keyboard — mobile/PWA only.
 * Desktop renders an unmodified wrapper (no keyboard padding).
 */
export function KeyboardAwareSticky({
  children,
  className,
  style,
  ...props
}: KeyboardAwareStickyProps) {
  const isMobileChrome = useIsMobileChrome();
  const { isKeyboardOpen, keyboardHeight } = useViewportHeight();

  const mobileStyle =
    isMobileChrome && isKeyboardOpen
      ? {
          ...style,
          paddingBottom: `max(0.75rem, ${keyboardHeight}px)`,
          transition: 'padding-bottom 120ms ease-out',
        }
      : style;

  return (
    <div className={cn(className)} style={mobileStyle} {...props}>
      {children}
    </div>
  );
}
