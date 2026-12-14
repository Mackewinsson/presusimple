'use client';

import * as React from 'react';

import { cn } from '@/lib/utils';
import { useViewportHeight } from '@/hooks/useViewport';

interface KeyboardAwareStickyProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
}

/**
 * Sticky / fixed footers that lift above the on-screen keyboard on mobile.
 * Uses visualViewport via useViewportHeight.
 */
export function KeyboardAwareSticky({
  children,
  className,
  style,
  ...props
}: KeyboardAwareStickyProps) {
  const { isKeyboardOpen, keyboardHeight } = useViewportHeight();

  return (
    <div
      className={cn(className)}
      style={{
        ...style,
        paddingBottom: isKeyboardOpen
          ? `max(0.75rem, ${keyboardHeight}px)`
          : style?.paddingBottom,
        transition: 'padding-bottom 120ms ease-out',
      }}
      {...props}
    >
      {children}
    </div>
  );
}
