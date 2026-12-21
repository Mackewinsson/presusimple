"use client";

import { cn } from "@/lib/utils";
import { useFormatMoney } from "@/lib/hooks/useFormatMoney";
import { useCurrentCurrency } from "@/lib/hooks/useCurrencyQueries";
import { useCurrentDecimalSeparator } from "@/lib/hooks/useDecimalSeparatorQueries";
import { useTranslation } from "@/lib/i18n";
import {
  getDebtProgressPercent,
  isDebtPaidOff,
} from "@/lib/debt/progress";
import { getCategoryProgressBarClass } from "@/lib/budget/category-progress-color";

interface DebtProgressRowProps {
  name: string;
  paidAmount: number;
  originalAmount: number;
  remainingAmount: number;
  badge?: string;
  positive?: boolean;
}

export function DebtProgressRow({
  name,
  paidAmount,
  originalAmount,
  remainingAmount,
  badge,
  positive = false,
}: DebtProgressRowProps) {
  const { t } = useTranslation();
  const { formatAmount, isPrivateMode } = useFormatMoney();
  const currency = useCurrentCurrency();
  const decimalSeparator = useCurrentDecimalSeparator();
  const percentage = getDebtProgressPercent({
    originalAmount,
    remainingAmount,
  });
  const done = isDebtPaidOff({ originalAmount, remainingAmount });
  const progressBarClass = getCategoryProgressBarClass({
    percentage,
    isSavings: true,
  });

  return (
    <div className="px-3.5 py-2.5 transition-colors hover:bg-muted/20 sm:rounded-xl sm:border sm:bg-card/50 sm:p-4 sm:hover-card">
      <div className="space-y-1.5 sm:space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 flex-1 items-center gap-1.5 sm:gap-2">
            <span className="truncate text-sm font-medium text-foreground sm:text-base">
              {name}
            </span>
            {badge && (
              <span className="shrink-0 rounded-full bg-accent px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-accent-foreground">
                {badge}
              </span>
            )}
          </div>
          <span
            className={cn(
              "shrink-0 text-xs font-medium tabular-nums text-muted-foreground sm:text-sm",
              isPrivateMode && "sensitive-amount"
            )}
          >
            {positive ? "+" : ""}
            {formatAmount(paidAmount, currency, decimalSeparator)} of{" "}
            {formatAmount(originalAmount, currency, decimalSeparator)}
          </span>
        </div>
        <div className="flex items-center gap-2.5">
          <div className="budget-progress flex-1">
            <div
              className={`budget-progress-bar ${progressBarClass}`}
              style={{
                width: `${Math.min(100, Math.max(0, percentage))}%`,
              }}
            />
          </div>
          <span className="shrink-0 text-[11px] font-medium tabular-nums text-muted-foreground sm:text-xs">
            {done ? t("savingsGoalDone") : `${percentage.toFixed(0)}%`}
          </span>
        </div>
      </div>
    </div>
  );
}
