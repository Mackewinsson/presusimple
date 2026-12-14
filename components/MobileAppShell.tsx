'use client';

import type { ReactNode } from 'react';

import MobileHeader from '@/components/MobileHeader';

interface MobileAppShellProps {
  children: ReactNode;
  title?: string;
  showBackButton?: boolean;
  backHref?: string;
  headerClassName?: string;
}

/**
 * Shared authenticated mobile chrome: sticky MobileHeader + page content.
 * Desktop is unchanged (`MobileHeader` returns null when `!isMobile`).
 * Primary nav (history / settings / advisor) lives in the header; transaction
 * add/history stay in the budget DailySpendingTracker — no bottom tab bar.
 */
export function MobileAppShell({
  children,
  title,
  showBackButton,
  backHref,
  headerClassName,
}: MobileAppShellProps) {
  return (
    <>
      <MobileHeader
        title={title}
        showBackButton={showBackButton}
        backHref={backHref}
        className={headerClassName}
      />
      {children}
    </>
  );
}
