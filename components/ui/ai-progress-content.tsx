'use client';

import type { LucideIcon } from 'lucide-react';
import { CheckCircle, Sparkles } from 'lucide-react';

import { cn } from '@/lib/utils';

export interface AIProgressStep {
  key: string;
  label: string;
  icon: LucideIcon;
}

interface AIProgressContentProps {
  title: string;
  subtitle: string;
  steps: AIProgressStep[];
  currentStepIndex: number;
  centerIcon: LucideIcon;
  className?: string;
}

/**
 * Shared AI processing progress UI for bottom-sheet / dialog surfaces.
 */
export function AIProgressContent({
  title,
  subtitle,
  steps,
  currentStepIndex,
  centerIcon: CenterIcon,
  className,
}: AIProgressContentProps) {
  const progressPercent = Math.min(
    100,
    ((Math.max(0, currentStepIndex) + 1) / Math.max(1, steps.length)) * 100
  );

  return (
    <div className={cn('px-4 pb-2 pt-1', className)}>
      <div className="mb-5 text-center">
        <div className="relative mb-4 inline-flex h-16 w-16 items-center justify-center">
          <Sparkles className="absolute -top-1 -left-1 h-5 w-5 animate-pulse text-success" />
          <Sparkles
            className="absolute -bottom-1 -right-1 h-4 w-4 animate-pulse text-success/80"
            style={{ animationDelay: '0.5s' }}
          />
          <div className="relative z-10 flex h-14 w-14 items-center justify-center rounded-full bg-accent text-accent-foreground shadow-lg">
            <CenterIcon className="h-7 w-7 animate-pulse" />
          </div>
        </div>
        <h3 className="mb-1.5 text-lg font-semibold text-foreground sm:text-xl">
          {title}
        </h3>
        <p className="text-sm text-muted-foreground">{subtitle}</p>
      </div>

      <div className="space-y-3">
        {steps.map((step, index) => {
          const StepIcon = step.icon;
          const isActive = index === currentStepIndex;
          const isCompleted = index < currentStepIndex;

          return (
            <div
              key={step.key}
              className={cn(
                'flex items-center gap-3 rounded-xl border p-3 transition-all duration-300',
                isActive && 'border-accent/50 bg-accent/10',
                isCompleted && 'border-success/30 bg-success/10',
                !isActive && !isCompleted && 'border-border/50 bg-muted/30'
              )}
            >
              <div
                className={cn(
                  'flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-all duration-300',
                  isActive && 'animate-pulse bg-accent text-accent-foreground',
                  isCompleted && 'bg-success text-success-foreground',
                  !isActive && !isCompleted && 'bg-muted text-muted-foreground'
                )}
              >
                {isCompleted ? (
                  <CheckCircle className="h-4 w-4" />
                ) : (
                  <StepIcon className="h-4 w-4" />
                )}
              </div>
              <p
                className={cn(
                  'flex-1 text-sm font-medium transition-colors duration-300',
                  isActive && 'text-foreground',
                  isCompleted && 'text-success',
                  !isActive && !isCompleted && 'text-muted-foreground'
                )}
              >
                {step.label}
              </p>
            </div>
          );
        })}
      </div>

      <div className="mt-5">
        <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
          <div
            className="h-2 rounded-full bg-accent transition-all duration-500 ease-out"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </div>
    </div>
  );
}
