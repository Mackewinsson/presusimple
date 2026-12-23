"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useTranslation } from "@/lib/i18n";
import { useCreateDebt } from "@/lib/hooks/useDebtQueries";
import { useFeatureFlags } from "@/lib/hooks/useFeatureFlags";
import {
  DEBT_TYPE_CREDIT_CARD,
  DEBT_TYPE_LOAN,
  DEBT_TYPE_OTHER,
  type DebtType,
} from "@/lib/constants/debt";
import { toMoneyAmount } from "@/lib/debt/progress";
import { UpgradeToProCTA } from "@/components/UpgradeToProCTA";

export function DebtCreateForm({ disabled }: { disabled?: boolean }) {
  const { t } = useTranslation();
  const createDebt = useCreateDebt();
  const { hasFeatureAccess } = useFeatureFlags();
  const canShare = hasFeatureAccess("sharedBudgets");
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [cyclePayment, setCyclePayment] = useState("");
  const [debtType, setDebtType] = useState<DebtType>(DEBT_TYPE_CREDIT_CARD);
  const [share, setShare] = useState(false);
  const [shareEmail, setShareEmail] = useState("");

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    await createDebt.mutateAsync({
      name: name.trim(),
      originalAmount: toMoneyAmount(amount),
      cyclePayment: cyclePayment ? toMoneyAmount(cyclePayment) : 0,
      debtType,
      shareEmail: share ? shareEmail.trim() : undefined,
    });
    setName("");
    setAmount("");
    setCyclePayment("");
    setShare(false);
    setShareEmail("");
  };

  return (
    <Card className="w-full p-3 border">
      <form onSubmit={handleSubmit} className="space-y-3">
        <div className="space-y-1.5">
          <Label htmlFor="debt-type" className="text-xs text-muted-foreground">
            {t("debtTypeLabel")}
          </Label>
          <Select
            value={debtType}
            onValueChange={(value) => setDebtType(value as DebtType)}
          >
            <SelectTrigger id="debt-type" className="h-9 sm:h-8 text-sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={DEBT_TYPE_CREDIT_CARD}>
                {t("debtTypeCreditCard")}
              </SelectItem>
              <SelectItem value={DEBT_TYPE_LOAN}>{t("debtTypeLoan")}</SelectItem>
              <SelectItem value={DEBT_TYPE_OTHER}>{t("debtTypeOther")}</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <Input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={t("debtNamePlaceholder")}
          className="w-full h-9 sm:h-8 text-sm sm:text-base"
        />
        <Input
          type="number"
          inputMode="numeric"
          min="1"
          step="1"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          placeholder={t("debtAmountPlaceholder")}
          className="w-full h-9 sm:h-8 text-sm sm:text-base"
        />
        <Input
          type="number"
          inputMode="numeric"
          min="0"
          step="1"
          value={cyclePayment}
          onChange={(e) => setCyclePayment(e.target.value)}
          placeholder={t("debtMonthlyPaymentOptional")}
          className="w-full h-9 sm:h-8 text-sm sm:text-base"
        />
        <p className="text-xs text-muted-foreground">{t("debtAllocationHint")}</p>
        <p className="text-xs text-muted-foreground">{t("savingsWholeUnitsHint")}</p>
        <div className="flex items-center justify-between gap-3">
          <Label htmlFor="debt-share">{t("debtShareToggle")}</Label>
          <Switch
            id="debt-share"
            checked={share}
            onCheckedChange={setShare}
            disabled={!canShare}
          />
        </div>
        {share && !canShare && <UpgradeToProCTA feature="sharedBudgets" />}
        {share && canShare && (
          <Input
            type="email"
            value={shareEmail}
            onChange={(e) => setShareEmail(e.target.value)}
            placeholder={t("debtShareEmailPlaceholder")}
            className="w-full h-9 sm:h-8 text-sm sm:text-base"
          />
        )}
        <div className="flex justify-end">
          <Button
            type="submit"
            size="sm"
            disabled={
              disabled ||
              createDebt.isPending ||
              !name.trim() ||
              toMoneyAmount(amount) <= 0 ||
              toMoneyAmount(cyclePayment) <= 0 ||
              (share && canShare && !shareEmail.trim())
            }
            className="h-9 sm:h-8 text-sm sm:text-base"
          >
            {t("addDebt")}
          </Button>
        </div>
      </form>
    </Card>
  );
}
