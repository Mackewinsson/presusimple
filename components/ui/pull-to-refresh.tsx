'use client';

import * as React from 'react';
import { Loader2 } from 'lucide-react';

import { cn } from '@/lib/utils';
import { triggerHaptic } from '@/lib/haptics';

const PULL_THRESHOLD_PX = 72;

interface PullToRefreshProps {
  onRefresh: () => Promise<void> | void;
  children: React.ReactNode;
  className?: string;
  disabled?: boolean;
}

/**
 * Simple touch pull-to-refresh for scrollable mobile lists.
 */
export function PullToRefresh({
  onRefresh,
  children,
  className,
  disabled = false,
}: PullToRefreshProps) {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const startYRef = React.useRef(0);
  const pullingRef = React.useRef(false);
  const [pullDistance, setPullDistance] = React.useState(0);
  const [isRefreshing, setIsRefreshing] = React.useState(false);

  const reset = React.useCallback(() => {
    pullingRef.current = false;
    setPullDistance(0);
  }, []);

  const handleTouchStart = (event: React.TouchEvent) => {
    if (disabled || isRefreshing) return;
    const container = containerRef.current;
    if (!container) return;

    const scrollTop =
      container.scrollTop ||
      document.documentElement.scrollTop ||
      window.scrollY ||
      0;

    if (scrollTop <= 0) {
      startYRef.current = event.touches[0].clientY;
      pullingRef.current = true;
    }
  };

  const handleTouchMove = (event: React.TouchEvent) => {
    if (!pullingRef.current || disabled || isRefreshing) return;

    const delta = event.touches[0].clientY - startYRef.current;
    if (delta <= 0) {
      setPullDistance(0);
      return;
    }

    // Resistive pull
    setPullDistance(Math.min(delta * 0.45, PULL_THRESHOLD_PX * 1.4));
  };

  const handleTouchEnd = async () => {
    if (!pullingRef.current || disabled) {
      reset();
      return;
    }

    if (pullDistance >= PULL_THRESHOLD_PX && !isRefreshing) {
      setIsRefreshing(true);
      setPullDistance(PULL_THRESHOLD_PX * 0.6);
      triggerHaptic('medium');
      try {
        await onRefresh();
        triggerHaptic('success');
      } finally {
        setIsRefreshing(false);
        reset();
      }
      return;
    }

    reset();
  };

  const showIndicator = pullDistance > 8 || isRefreshing;

  return (
    <div
      ref={containerRef}
      className={cn('relative', className)}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={reset}
    >
      <div
        className={cn(
          'pointer-events-none flex items-center justify-center overflow-hidden text-muted-foreground transition-[height] duration-150',
          showIndicator ? 'opacity-100' : 'opacity-0'
        )}
        style={{ height: showIndicator ? Math.max(pullDistance, isRefreshing ? 40 : 0) : 0 }}
        aria-hidden={!showIndicator}
      >
        <Loader2
          className={cn(
            'h-5 w-5',
            (isRefreshing || pullDistance >= PULL_THRESHOLD_PX) && 'animate-spin'
          )}
        />
      </div>
      {children}
    </div>
  );
}
