"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DebtAdjustSheet } from "@/components/debt/DebtAdjustSheet";
import { DebtProgressRow } from "@/components/debt/DebtProgressRow";
import { useDebts } from "@/lib/hooks/useDebtQueries";
import { useDebtFeatureEnabled } from "@/lib/hooks/useDebtFeatureEnabled";
import { useTranslation } from "@/lib/i18n";

export function ReceivableBudgetList() {
  const { t } = useTranslation();
  const debtEnabled = useDebtFeatureEnabled();
  const { data: debts = [] } = useDebts(debtEnabled);
  const [adjustOpen, setAdjustOpen] = useState(false);
  const receivables = debts.filter((debt) => debt.viewerRole === "collaborator");

  if (!debtEnabled || receivables.length === 0) return null;

  return (
    <Card className="glass-card hover-card">
      <CardHeader className="px-3.5 pt-3.5 pb-2.5 sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <CardTitle className="text-lg sm:text-2xl font-semibold">
            {t("receivableBadge")}
          </CardTitle>
          <Button type="button" size="sm" onClick={() => setAdjustOpen(true)}>
            {t("debtAdjustOpen")}
          </Button>
        </div>
      </CardHeader>
      <CardContent className="px-3.5 pb-3.5 pt-0 sm:p-6 sm:pt-0 space-y-3">
        {receivables.map((debt) => (
          <DebtProgressRow
            key={debt._id}
            name={debt.name}
            paidAmount={debt.paidAmount}
            originalAmount={debt.originalAmount}
            remainingAmount={debt.remainingAmount}
            badge={t("receivableBadge")}
            positive
          />
        ))}
      </CardContent>
      <DebtAdjustSheet
        open={adjustOpen}
        onOpenChange={setAdjustOpen}
        debts={receivables}
      />
    </Card>
  );
}
