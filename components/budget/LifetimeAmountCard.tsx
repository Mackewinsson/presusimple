"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Eye, EyeOff } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { usePrivateMode } from "@/components/PrivateModeProvider";
import { useCurrentCurrency } from "@/lib/hooks/useCurrencyQueries";
import { useCurrentDecimalSeparator } from "@/lib/hooks/useDecimalSeparatorQueries";
import { useTranslation } from "@/lib/i18n";
import { formatMoney, maskMoney } from "@/lib/utils/formatMoney";
import { cn } from "@/lib/utils";

interface LifetimeAmountCardProps {
  title: string;
  hint: string;
  totalLabel: string;
  hiddenLabel: string;
  visibleLabel: string;
  hiddenByGlobalLabel: string;
  storageKey: string;
  hiddenDefault: boolean;
  total: number;
  icon: ReactNode;
  className?: string;
  onOpen?: () => void;
}

export function LifetimeAmountCard({
  title,
  hint,
  totalLabel,
  hiddenLabel,
  visibleLabel,
  hiddenByGlobalLabel,
  storageKey,
  hiddenDefault,
  total,
  icon,
  className,
  onOpen,
}: LifetimeAmountCardProps) {
  const { t } = useTranslation();
  const { isPrivateMode } = usePrivateMode();
  const currentCurrency = useCurrentCurrency();
  const decimalSeparator = useCurrentDecimalSeparator();
  const amount = Math.max(0, Math.floor(Number(total) || 0));

  const [cardHidden, setCardHidden] = useState(hiddenDefault);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem(storageKey);
    if (saved === "true") setCardHidden(true);
    else if (saved === "false") setCardHidden(false);
    setHydrated(true);
  }, [storageKey]);

  useEffect(() => {
    if (!hydrated) return;
    localStorage.setItem(storageKey, String(cardHidden));
  }, [cardHidden, hydrated, storageKey]);

  const isHidden = isPrivateMode || cardHidden;
  const displayAmount = isHidden
    ? maskMoney(currentCurrency, decimalSeparator)
    : formatMoney(amount, currentCurrency, decimalSeparator);

  return (
    <Card
      className={cn(
        "glass-card hover-card border-border/60 bg-card shadow-md ring-1 ring-border/40",
        onOpen && "cursor-pointer",
        className
      )}
      onClick={onOpen}
    >
      <CardHeader className="px-3.5 pt-3.5 pb-2.5 sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent text-accent-foreground">
              {icon}
            </div>
            <div className="min-w-0">
              <CardTitle className="text-lg sm:text-2xl font-semibold text-foreground truncate">
                {title}
              </CardTitle>
              <CardDescription className="text-sm sm:text-base">
                {hint}
              </CardDescription>
            </div>
          </div>
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              setCardHidden((prev) => !prev);
            }}
            className={cn(
              "shrink-0 p-2 rounded-lg border border-border bg-card text-foreground transition-all duration-200 hover:bg-muted",
              cardHidden && "ring-1 ring-accent/40 bg-accent/10"
            )}
            aria-label={cardHidden ? hiddenLabel : visibleLabel}
            aria-pressed={cardHidden}
            title={cardHidden ? hiddenLabel : visibleLabel}
          >
            {cardHidden ? (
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
            {totalLabel}
          </p>
          <p className="text-2xl sm:text-4xl font-semibold tabular-nums text-foreground">
            {displayAmount}
          </p>
          {isPrivateMode && !cardHidden && (
            <p className="mt-2 text-xs text-muted-foreground">
              {hiddenByGlobalLabel || t("lifetimeSavingsHiddenByGlobalPrivate")}
            </p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
