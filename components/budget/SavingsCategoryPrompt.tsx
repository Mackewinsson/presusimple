"use client";

import { useEffect, useState } from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/lib/i18n";
import { useFormatMoney } from "@/lib/hooks/useFormatMoney";
import { PiggyBank } from "lucide-react";
import {
  clampSavingsAmount,
  savingsAmountFromPercent,
} from "@/lib/budget/savings-amount";

interface SavingsCategoryPromptProps {
  open: boolean;
  /** Remaining available-to-budget (must cover the chosen amount). */
  totalAvailable: number;
  /** Full monthly envelope (budgeted + available) used for % drag — budget currency only. */
  totalBudget: number;
  isCreating?: boolean;
  onDismiss: () => void;
  onConfirmCreate: (payload: {
    budgeted: number;
    savingsPercent: number;
  }) => void | Promise<void>;
}

/**
 * Two-step prompt (single-user budgets only):
 * 1) Ask whether to create Savings / Ahorros
 * 2) Drag a % of total budget; amount snaps to whole currency units
 */
export function SavingsCategoryPrompt({
  open,
  totalAvailable,
  totalBudget,
  isCreating = false,
  onDismiss,
  onConfirmCreate,
}: SavingsCategoryPromptProps) {
  const { t } = useTranslation();
  const { formatAmount } = useFormatMoney();
  const [step, setStep] = useState<"ask" | "amount" | "no-room">("ask");
  const [percent, setPercent] = useState(20);

  useEffect(() => {
    if (!open) {
      setStep("ask");
      setPercent(20);
    }
  }, [open]);

  const envelope = Math.max(0, totalBudget);
  const rawTarget = savingsAmountFromPercent(envelope, percent);
  const otherBudgeted = Math.max(0, envelope - Math.max(0, totalAvailable));
  const savingsAmount = clampSavingsAmount({
    target: rawTarget,
    spent: 0,
    envelopeTotal: envelope,
    otherCategoriesBudgeted: otherBudgeted,
  });
  const hasRoom = totalAvailable >= 1;
  const capped = savingsAmount < rawTarget && totalAvailable > 0;

  const handleWantSavings = () => {
    if (!hasRoom) {
      setStep("no-room");
      return;
    }
    setStep("amount");
  };

  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (!next) onDismiss();
      }}
    >
      <AlertDialogContent className="sm:max-w-md">
        {step === "ask" && (
          <>
            <AlertDialogHeader>
              <div className="mb-2 flex justify-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-accent text-accent-foreground">
                  <PiggyBank className="h-6 w-6" />
                </div>
              </div>
              <AlertDialogTitle className="text-center">
                {t("savingsPromptTitle")}
              </AlertDialogTitle>
              <AlertDialogDescription className="space-y-2 text-center">
                <span className="block">{t("savingsPromptBodyEn")}</span>
                <span className="block">{t("savingsPromptBodyEs")}</span>
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel onClick={onDismiss}>
                {t("savingsPromptSkip")}
              </AlertDialogCancel>
              <AlertDialogAction
                onClick={(e) => {
                  e.preventDefault();
                  handleWantSavings();
                }}
              >
                {t("savingsPromptYes")}
              </AlertDialogAction>
            </AlertDialogFooter>
          </>
        )}

        {step === "no-room" && (
          <>
            <AlertDialogHeader>
              <AlertDialogTitle>{t("savingsNoRoomTitle")}</AlertDialogTitle>
              <AlertDialogDescription className="space-y-2">
                <span className="block">{t("savingsNoRoomBodyEn")}</span>
                <span className="block">{t("savingsNoRoomBodyEs")}</span>
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogAction onClick={onDismiss}>
                {t("savingsNoRoomOk")}
              </AlertDialogAction>
            </AlertDialogFooter>
          </>
        )}

        {step === "amount" && (
          <>
            <AlertDialogHeader>
              <AlertDialogTitle>{t("savingsAmountTitle")}</AlertDialogTitle>
              <AlertDialogDescription>
                {t("savingsAmountDescTotal")}
              </AlertDialogDescription>
            </AlertDialogHeader>

            <div className="space-y-4 py-2">
              <div className="text-center">
                <p className="text-3xl font-bold tabular-nums text-foreground">
                  {percent}%
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {formatAmount(savingsAmount)}{" "}
                  <span className="text-xs">
                    ({t("savingsOfTotal")} {formatAmount(envelope)})
                  </span>
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {t("savingsWholeUnitsHint")}
                </p>
                {capped && (
                  <p className="mt-2 text-xs text-destructive">
                    {t("savingsCappedToAvailable")} ({formatAmount(totalAvailable)})
                  </p>
                )}
              </div>

              <input
                type="range"
                min={1}
                max={100}
                step={1}
                value={percent}
                onChange={(e) => setPercent(Number(e.target.value))}
                className="w-full accent-foreground"
                aria-label={t("savingsAmountTitle")}
              />

              <div className="flex justify-between gap-2">
                {[10, 20, 30].map((snap) => (
                  <Button
                    key={snap}
                    type="button"
                    size="sm"
                    variant={percent === snap ? "default" : "outline"}
                    onClick={() => setPercent(snap)}
                    className="flex-1"
                  >
                    {snap}%
                  </Button>
                ))}
              </div>
            </div>

            <AlertDialogFooter>
              <AlertDialogCancel disabled={isCreating} onClick={onDismiss}>
                {t("cancel")}
              </AlertDialogCancel>
              <Button
                disabled={isCreating || savingsAmount <= 0}
                onClick={() =>
                  onConfirmCreate({
                    budgeted: savingsAmount,
                    savingsPercent: percent,
                  })
                }
              >
                {t("savingsConfirmAmount")}
              </Button>
            </AlertDialogFooter>
          </>
        )}
      </AlertDialogContent>
    </AlertDialog>
  );
}
