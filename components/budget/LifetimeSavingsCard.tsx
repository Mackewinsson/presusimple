"use client";

import { useEffect, useState } from "react";
import { Eye, EyeOff, PiggyBank } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { usePrivateMode } from "@/components/PrivateModeProvider";
import { useCurrentCurrency, useCurrentDecimalSeparator } from "@/lib/hooks";
import { useTranslation } from "@/lib/i18n";
import {
  LIFETIME_SAVINGS_CARD_HIDDEN_DEFAULT,
  LIFETIME_SAVINGS_CARD_HIDDEN_KEY,
} from "@/lib/constants/lifetime-savings-privacy";
import { formatMoney, maskMoney } from "@/lib/utils/formatMoney";
import { cn } from "@/lib/utils";

interface LifetimeSavingsCardProps {
  total: number;
  className?: string;
}

/**
 * Lifetime savings — last card on the budget screen.
 *
 * Privacy:
 * - Card eye toggles ONLY this card (independent local preference).
 * - Main app private-mode eye still controls ALL amounts, including this card.
 * - Hidden when either the card lock OR global private mode is on.
 */
export function LifetimeSavingsCard({
  total,
  className,
}: LifetimeSavingsCardProps) {
  const { t } = useTranslation();
  const { isPrivateMode } = usePrivateMode();
  const currentCurrency = useCurrentCurrency();
  const decimalSeparator = useCurrentDecimalSeparator();
  const amount = Math.max(0, Math.floor(Number(total) || 0));

  const [cardHidden, setCardHidden] = useState(
    LIFETIME_SAVINGS_CARD_HIDDEN_DEFAULT
  );
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem(LIFETIME_SAVINGS_CARD_HIDDEN_KEY);
    if (saved === "true") setCardHidden(true);
    else if (saved === "false") setCardHidden(false);
    // else keep default (hidden)
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    localStorage.setItem(
      LIFETIME_SAVINGS_CARD_HIDDEN_KEY,
      String(cardHidden)
    );
  }, [cardHidden, hydrated]);

  const isHidden = isPrivateMode || cardHidden;
  // Card eye reflects the independent lock (not global private mode).
  const eyePressed = cardHidden;

  const displayAmount = isHidden
    ? maskMoney(currentCurrency, decimalSeparator)
    : formatMoney(amount, currentCurrency, decimalSeparator);

  const toggleCardHidden = () => {
    setCardHidden((prev) => !prev);
  };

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
            onClick={toggleCardHidden}
            className={cn(
              "shrink-0 p-2 rounded-lg border border-border bg-card text-foreground transition-all duration-200 hover:bg-muted",
              eyePressed && "ring-1 ring-accent/40 bg-accent/10"
            )}
            aria-label={
              eyePressed
                ? t("lifetimeSavingsCardHidden")
                : t("lifetimeSavingsCardVisible")
            }
            aria-pressed={eyePressed}
            title={
              eyePressed
                ? t("lifetimeSavingsCardHidden")
                : t("lifetimeSavingsCardVisible")
            }
          >
            {eyePressed ? (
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
            isHidden && "lifetime-savings-amount-hidden"
          )}
        >
          <p className="text-xs sm:text-sm text-muted-foreground mb-1">
            {t("lifetimeSavingsTotal")}
          </p>
          <p className="text-2xl sm:text-4xl font-semibold tabular-nums text-foreground">
            {displayAmount}
          </p>
          {isPrivateMode && !cardHidden && (
            <p className="mt-2 text-xs text-muted-foreground">
              {t("lifetimeSavingsHiddenByGlobalPrivate")}
            </p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
