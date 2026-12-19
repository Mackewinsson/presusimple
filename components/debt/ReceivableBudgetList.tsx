"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DebtProgressRow } from "@/components/debt/DebtProgressRow";
import { useAdjustDebt, useDebts } from "@/lib/hooks/useDebtQueries";
import { useDebtFeatureEnabled } from "@/lib/hooks/useDebtFeatureEnabled";
import { useTranslation } from "@/lib/i18n";
import { toMoneyAmount } from "@/lib/debt/progress";

export function ReceivableBudgetList() {
  const { t } = useTranslation();
  const debtEnabled = useDebtFeatureEnabled();
  const { data: debts = [] } = useDebts(debtEnabled);
  const adjustDebt = useAdjustDebt();
  const [amount, setAmount] = useState<Record<string, string>>({});
  const receivables = debts.filter((debt) => debt.viewerRole === "collaborator");

  if (!debtEnabled || receivables.length === 0) return null;

  return (
    <Card className="glass-card hover-card">
      <CardHeader className="px-3.5 pt-3.5 pb-2.5 sm:p-6">
        <CardTitle className="text-lg sm:text-2xl font-semibold">
          {t("receivableBadge")}
        </CardTitle>
      </CardHeader>
      <CardContent className="px-3.5 pb-3.5 pt-0 sm:p-6 sm:pt-0 space-y-3">
        {receivables.map((debt) => (
          <div key={debt._id} className="space-y-2">
            <DebtProgressRow
              name={debt.name}
              paidAmount={debt.paidAmount}
              originalAmount={debt.originalAmount}
              remainingAmount={debt.remainingAmount}
              badge={t("receivableBadge")}
              positive
            />
            <div className="flex flex-col sm:flex-row gap-2">
              <Input
                type="number"
                min="1"
                step="1"
                value={amount[debt._id] || ""}
                onChange={(e) =>
                  setAmount((prev) => ({ ...prev, [debt._id]: e.target.value }))
                }
                placeholder={t("debtPaymentPlaceholder")}
                className="h-9 sm:h-8"
              />
              <Button
                size="sm"
                onClick={() =>
                  adjustDebt.mutate({
                    id: debt._id,
                    delta: -toMoneyAmount(amount[debt._id]),
                  })
                }
              >
                {t("debtRecordPayment")}
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  adjustDebt.mutate({
                    id: debt._id,
                    delta: toMoneyAmount(amount[debt._id]),
                  })
                }
              >
                {t("debtAddAmount")}
              </Button>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
