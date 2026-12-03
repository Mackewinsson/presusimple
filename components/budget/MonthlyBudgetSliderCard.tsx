"use client";

import React, { useState, useMemo } from "react";
import { Slider } from "@/components/ui/slider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LoadingButton } from "@/components/ui/loading-skeleton";
import { useTranslation } from "@/lib/i18n";
import { useFormatMoney } from "@/lib/hooks/useFormatMoney";
import { parseDecimalInput } from "@/lib/utils/formatMoney";
import { type Currency } from "@/lib/hooks";
import { cn } from "@/lib/utils";
import { Check, X, Pencil } from "lucide-react";

interface MonthlyBudgetSliderCardProps {
  currentTotal: number;
  minBudgeted: number;
  currency: Currency;
  decimalSeparator: "dot" | "comma";
  isLoading?: boolean;
  onSave: (newTotal: number) => Promise<void> | void;
  onCancel: () => void;
}

function computeSliderBounds(
  currentTotal: number,
  draftValue: number,
  minBudgeted: number
): { min: number; max: number; step: number } {
  const min = Math.max(0, Math.floor(minBudgeted));
  const peak = Math.max(currentTotal, draftValue, min);

  if (peak >= 50000) {
    const max = Math.max(100000, Math.ceil((peak * 1.5) / 10000) * 10000);
    return { min, max, step: 1000 };
  }

  const max = Math.max(10000, Math.ceil((peak * 1.5) / 500) * 500);
  const step = max >= 20000 ? 100 : 50;
  return { min, max, step };
}

export function MonthlyBudgetSliderCard({
  currentTotal,
  minBudgeted,
  currency,
  decimalSeparator,
  isLoading = false,
  onSave,
  onCancel,
}: MonthlyBudgetSliderCardProps) {
  const { t } = useTranslation();
  const { formatAmount, isPrivateMode } = useFormatMoney();

  const [draftValue, setDraftValue] = useState<number>(currentTotal);
  const [isTyping, setIsTyping] = useState(false);
  const [typedText, setTypedText] = useState<string>(currentTotal.toString());

  const { min, max, step } = useMemo(
    () => computeSliderBounds(currentTotal, draftValue, minBudgeted),
    [currentTotal, draftValue, minBudgeted]
  );

  const handleSliderChange = (values: number[]) => {
    const next = values[0] ?? min;
    setDraftValue(next);
    setTypedText(next.toString());
  };

  const handleStartTyping = () => {
    setTypedText(draftValue.toString());
    setIsTyping(true);
  };

  const handleCommitTyped = () => {
    const parsed = parseDecimalInput(typedText);
    if (!isNaN(parsed) && parsed >= min) {
      setDraftValue(parsed);
    }
    setIsTyping(false);
  };

  const handleSaveClick = async () => {
    const valueToSave = isTyping ? parseDecimalInput(typedText) : draftValue;
    await onSave(isNaN(valueToSave) ? draftValue : valueToSave);
  };

  return (
    <div className="rounded-2xl border border-border/70 bg-card/95 p-4 shadow-sm sm:p-5">
      <div className="text-center space-y-2">
        <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
          {t("monthlyBudget")}
        </p>

        {isTyping ? (
          <div className="mx-auto flex max-w-[220px] items-center justify-center gap-1.5">
            <Input
              type="number"
              inputMode="decimal"
              value={typedText}
              onChange={(e) => setTypedText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleCommitTyped();
                } else if (e.key === "Escape") {
                  setIsTyping(false);
                }
              }}
              onBlur={handleCommitTyped}
              min={min}
              step="0.01"
              autoFocus
              aria-label={t("monthlyBudget")}
              className="h-11 text-center text-2xl font-bold tabular-nums"
            />
          </div>
        ) : (
          <button
            type="button"
            onClick={handleStartTyping}
            className="btn-compact group inline-flex items-center justify-center gap-2 rounded-xl px-3 py-1 transition-colors hover:bg-muted/60"
            title={t("tapToTypeAmount")}
          >
            <span
              className={cn(
                "text-3xl font-bold tracking-tight tabular-nums text-foreground sm:text-4xl",
                isPrivateMode && "sensitive-amount"
              )}
            >
              {formatAmount(draftValue, currency, decimalSeparator)}
            </span>
            <Pencil className="h-3.5 w-3.5 text-muted-foreground opacity-60 transition-opacity group-hover:opacity-100" />
          </button>
        )}

        <p className="text-[11px] text-muted-foreground">{t("tapToTypeAmount")}</p>
      </div>

      <div className="mt-5 space-y-2.5">
        <Slider
          value={[Math.min(max, Math.max(min, draftValue))]}
          min={min}
          max={max}
          step={step}
          onValueChange={handleSliderChange}
          aria-label={t("monthlyBudget")}
          className="py-1"
        />

        <div className="flex items-center justify-between text-xs text-muted-foreground tabular-nums">
          <span>
            {formatAmount(min, currency, decimalSeparator)}
            {min > 0 ? ` (${t("minBudgetAllocated")})` : ""}
          </span>
          <span>{formatAmount(max, currency, decimalSeparator)}</span>
        </div>
      </div>

      <div className="mt-4 flex items-center justify-end gap-2">
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={onCancel}
          className="btn-compact h-9 px-3"
        >
          <X className="mr-1 h-4 w-4" />
          {t("cancel")}
        </Button>
        <LoadingButton
          type="button"
          size="sm"
          onClick={handleSaveClick}
          loading={isLoading}
          disabled={draftValue < min}
          className="btn-compact accent-fill h-9 px-4 font-semibold"
        >
          <Check className="mr-1 h-4 w-4" />
          {t("saveBudget")}
        </LoadingButton>
      </div>
    </div>
  );
}
