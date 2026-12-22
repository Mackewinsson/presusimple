"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AppBottomSheet,
  AppBottomSheetDescription,
  AppBottomSheetFooter,
  AppBottomSheetHeader,
  AppBottomSheetTitle,
} from "@/components/ui/app-bottom-sheet";
import { useTranslation } from "@/lib/i18n";
import { useAdjustDebt } from "@/lib/hooks/useDebtQueries";
import type { Debt } from "@/lib/debt/client-types";
import { toMoneyAmount } from "@/lib/debt/progress";

type AdjustMode = "subtract" | "add";

interface DebtAdjustSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  debts: Debt[];
  initialDebtId?: string;
}

export function DebtAdjustSheet({
  open,
  onOpenChange,
  debts,
  initialDebtId,
}: DebtAdjustSheetProps) {
  const { t } = useTranslation();
  const adjustDebt = useAdjustDebt();
  const [debtId, setDebtId] = useState(initialDebtId || debts[0]?._id || "");
  const [amount, setAmount] = useState("");
  const [mode, setMode] = useState<AdjustMode>("subtract");

  useEffect(() => {
    if (!open) return;
    setDebtId(initialDebtId || debts[0]?._id || "");
    setAmount("");
    setMode("subtract");
  }, [open, initialDebtId, debts]);

  const wholeAmount = toMoneyAmount(amount);
  const canSubmit = !!debtId && wholeAmount > 0 && !adjustDebt.isPending;

  const handleSubmit = async () => {
    if (!canSubmit) return;
    await adjustDebt.mutateAsync({
      id: debtId,
      delta: mode === "subtract" ? -wholeAmount : wholeAmount,
    });
    onOpenChange(false);
  };

  return (
    <AppBottomSheet open={open} onOpenChange={onOpenChange}>
      <AppBottomSheetHeader className="space-y-1.5 text-left">
        <AppBottomSheetTitle>{t("debtAdjustTitle")}</AppBottomSheetTitle>
        <AppBottomSheetDescription>
          {t("debtAdjustDescription")}
        </AppBottomSheetDescription>
      </AppBottomSheetHeader>

      <div className="space-y-3 px-4 py-3 sm:px-0">
        <div className="space-y-1.5">
          <Label htmlFor="debt-adjust-debt">{t("debtAdjustDebtLabel")}</Label>
          <Select value={debtId} onValueChange={setDebtId}>
            <SelectTrigger id="debt-adjust-debt" className="h-9 sm:h-8 text-sm">
              <SelectValue placeholder={t("debtAdjustDebtLabel")} />
            </SelectTrigger>
            <SelectContent>
              {debts.map((debt) => (
                <SelectItem key={debt._id} value={debt._id}>
                  {debt.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="debt-adjust-amount">{t("debtPaymentPlaceholder")}</Label>
          <Input
            id="debt-adjust-amount"
            type="number"
            inputMode="numeric"
            min="1"
            step="1"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder={t("debtPaymentPlaceholder")}
            className="h-9 sm:h-8 text-sm sm:text-base"
          />
        </div>

        <div className="grid grid-cols-2 gap-2">
          <Button
            type="button"
            variant={mode === "subtract" ? "default" : "outline"}
            onClick={() => setMode("subtract")}
          >
            {t("debtRecordPayment")}
          </Button>
          <Button
            type="button"
            variant={mode === "add" ? "default" : "outline"}
            onClick={() => setMode("add")}
          >
            {t("debtAddAmount")}
          </Button>
        </div>
      </div>

      <AppBottomSheetFooter className="px-4 pb-4 sm:px-0 sm:pb-0">
        <Button
          type="button"
          variant="ghost"
          onClick={() => onOpenChange(false)}
        >
          {t("cancel")}
        </Button>
        <Button type="button" disabled={!canSubmit} onClick={handleSubmit}>
          {mode === "subtract" ? t("debtRecordPayment") : t("debtAddAmount")}
        </Button>
      </AppBottomSheetFooter>
    </AppBottomSheet>
  );
}
