"use client";

import { useEffect } from "react";
import { Eye, EyeOff, PiggyBank } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { usePrivateMode } from "@/components/PrivateModeProvider";
import { useFormatMoney } from "@/lib/hooks/useFormatMoney";
import { useCurrentCurrency, useCurrentDecimalSeparator } from "@/lib/hooks";
import { useTranslation } from "@/lib/i18n";
import { PRIVATE_MODE_STORAGE_KEY } from "@/lib/constants/private-mode";
import { cn } from "@/lib/utils";

/** One-shot: apply private-mode lock the first time this card is shown. */
export const LIFETIME_SAVINGS_DEFAULT_LOCK_KEY =
  "lifetimeSavingsPrivacyDefaultApplied";

interface LifetimeSavingsCardProps {
  total: number;
  className?: string;
}

/**
 * Lifetime savings — last card on the budget screen.
 * Entire card blurs via the shared private-mode (eye) mechanism so the
 * cumulative total stays hidden by default and is less tempting to spend.
 */
export function LifetimeSavingsCard({
  total,
  className,
}: LifetimeSavingsCardProps) {
  const { t } = useTranslation();
  const { isPrivateMode, togglePrivateMode, setPrivateMode } = usePrivateMode();
  const { formatAmount } = useFormatMoney();
  const currentCurrency = useCurrentCurrency();
  const decimalSeparator = useCurrentDecimalSeparator();
  const amount = Math.max(0, Math.floor(Number(total) || 0));

  // Lock via shared private-mode after provider hydrates. PrivateModeProvider
  // may write "false" on first paint when unset; defer so our default lock wins
  // once, then the user's eye toggle preference sticks.
  // (No ref guard — React Strict Mode cleans up the first timer; key prevents re-lock.)
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (localStorage.getItem(LIFETIME_SAVINGS_DEFAULT_LOCK_KEY) === "1") {
      return;
    }
    const timer = window.setTimeout(() => {
      localStorage.setItem(LIFETIME_SAVINGS_DEFAULT_LOCK_KEY, "1");
      setPrivateMode(true);
      localStorage.setItem(PRIVATE_MODE_STORAGE_KEY, "true");
    }, 0);
    return () => window.clearTimeout(timer);
  }, [setPrivateMode]);

  return (
    <Card
      className={cn(
        "glass-card hover-card border-border/60 bg-card shadow-md ring-1 ring-border/40",
        className
      )}
    >
      <CardHeader className="px-3.5 pt-3.5 pb-2.5 sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent text-accent-foreground">
              <PiggyBank className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <CardTitle className="text-lg sm:text-2xl font-semibold text-foreground truncate">
                {t("lifetimeSavings")}
              </CardTitle>
              <CardDescription className="text-sm sm:text-base">
                {t("lifetimeSavingsHint")}
              </CardDescription>
            </div>
          </div>
          <button
            type="button"
            onClick={togglePrivateMode}
            className={cn(
              "shrink-0 p-2 rounded-lg border border-border bg-card text-foreground transition-all duration-200 hover:bg-muted",
              isPrivateMode && "ring-1 ring-accent/40 bg-accent/10"
            )}
            aria-label={
              isPrivateMode ? t("privateModeActive") : t("privateModeOff")
            }
            aria-pressed={isPrivateMode}
            title={
              isPrivateMode ? t("privateModeActive") : t("privateModeOff")
            }
          >
            {isPrivateMode ? (
              <EyeOff className="h-5 w-5 text-accent-foreground" />
            ) : (
              <Eye className="h-5 w-5" />
            )}
          </button>
        </div>
      </CardHeader>
      <CardContent className="px-3.5 pb-3.5 pt-0 sm:p-6 sm:pt-0">
        <div
          className={cn(
            "rounded-xl bg-secondary/50 backdrop-blur p-4 sm:p-6 text-center transition-[filter] duration-200",
            isPrivateMode && "sensitive-amount"
          )}
        >
          <p className="text-xs sm:text-sm text-muted-foreground mb-1">
            {t("lifetimeSavingsTotal")}
          </p>
          <p className="text-2xl sm:text-4xl font-semibold tabular-nums text-foreground">
            {formatAmount(amount, currentCurrency, decimalSeparator)}
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
