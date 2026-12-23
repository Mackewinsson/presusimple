"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { MobileAppShell } from "@/components/MobileAppShell";
import { AppLoadingSkeleton } from "@/components/ui/loading-skeleton";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DebtAdjustSheet } from "@/components/debt/DebtAdjustSheet";
import { DebtCreateForm } from "@/components/debt/DebtCreateForm";
import { DebtInvitePrompt } from "@/components/debt/DebtInvitePrompt";
import { DebtProgressRow } from "@/components/debt/DebtProgressRow";
import { LifetimeDebtCard } from "@/components/budget/LifetimeDebtCard";
import { useDebtFeatureEnabled } from "@/lib/hooks/useDebtFeatureEnabled";
import {
  useDebts,
  useDeleteDebt,
  useUpdateDebt,
} from "@/lib/hooks/useDebtQueries";
import { useBudgetPageData } from "@/lib/hooks";
import { sumViewerDebtRemaining } from "@/lib/debt/progress";
import { getBudgetBasePath } from "@/lib/budget-routes";
import { useTranslation } from "@/lib/i18n";

export default function DebtPage() {
  const { t } = useTranslation();
  const router = useRouter();
  const pathname = usePathname() || "/budget/debt";
  const budgetBase = getBudgetBasePath(pathname);
  const { status } = useSession();
  const debtEnabled = useDebtFeatureEnabled();
  const { budget, isLoading } = useBudgetPageData();
  const { data: debts = [], isLoading: debtsLoading } = useDebts(
    debtEnabled && status === "authenticated"
  );
  const deleteDebt = useDeleteDebt();
  const updateDebt = useUpdateDebt();
  const [adjustOpen, setAdjustOpen] = useState(false);
  const [isEditingDebts, setIsEditingDebts] = useState(false);

  const ownedDebts = useMemo(
    () => debts.filter((debt) => debt.viewerRole === "owner"),
    [debts]
  );
  const totalRemaining = sumViewerDebtRemaining(
    debts.map((debt) => ({
      remainingAmount: debt.remainingAmount,
      direction: debt.direction,
      viewerRole: debt.viewerRole,
      collaboratorStatus: debt.collaborator?.status,
    }))
  );

  if (status === "loading" || isLoading) return <AppLoadingSkeleton />;
  if (!debtEnabled) {
    router.replace(budgetBase);
    return <AppLoadingSkeleton />;
  }

  return (
    <MobileAppShell>
      <DebtInvitePrompt />
      <div className="min-h-screen gradient-bg-dark">
        <main className="page-enter container mx-auto px-3.5 sm:px-6 pt-2.5 pb-28 sm:py-6 md:py-8 space-y-4">
          <div className="hidden md:flex items-center justify-between">
            <h1 className="text-xl sm:text-2xl font-bold">{t("debtTab")}</h1>
            <Link href={budgetBase} className="text-sm text-muted-foreground">
              {t("budget")}
            </Link>
          </div>

          <LifetimeDebtCard total={totalRemaining} />

          {!budget ? (
            <Card className="glass-card hover-card">
              <CardHeader>
                <CardTitle>{t("debtNeedsBudget")}</CardTitle>
              </CardHeader>
              <CardContent>
                <Button asChild>
                  <Link href={budgetBase}>{t("budget")}</Link>
                </Button>
              </CardContent>
            </Card>
          ) : (
            <DebtCreateForm />
          )}

          {ownedDebts.length > 0 && (
            <Button
              type="button"
              className="w-full sm:w-auto"
              onClick={() => setAdjustOpen(true)}
            >
              {t("debtAdjustOpen")}
            </Button>
          )}

          {ownedDebts.length > 0 && (
            <div className="flex items-center justify-between px-1 sm:hidden">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                {t("debtTab")}
              </span>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setIsEditingDebts((prev) => !prev)}
                className="btn-compact h-7 px-2.5 text-xs font-medium text-muted-foreground hover:text-foreground"
              >
                {isEditingDebts ? t("doneEditing") : t("editCategories")}
              </Button>
            </div>
          )}

          <div className="rounded-2xl border border-border/60 bg-card/60 divide-y divide-border/50 overflow-hidden sm:rounded-none sm:border-0 sm:bg-transparent sm:divide-y-0 sm:space-y-4 sm:overflow-visible">
            {debtsLoading ? (
              <p className="p-4 text-sm text-muted-foreground">{t("debtLoading")}</p>
            ) : ownedDebts.length === 0 ? (
              <p className="p-4 text-sm text-muted-foreground">{t("debtEmpty")}</p>
            ) : (
              ownedDebts.map((debt) => (
                <DebtProgressRow
                  key={debt._id}
                  name={debt.name}
                  paidAmount={debt.paidAmount}
                  originalAmount={debt.originalAmount}
                  remainingAmount={debt.remainingAmount}
                  cyclePayment={debt.cyclePayment}
                  badge={
                    debt.collaborator?.status === "accepted"
                      ? t("debtSharedBadge")
                      : debt.collaborator?.status === "pending"
                        ? t("debtPendingBadge")
                        : t("debtBadge")
                  }
                  isEditMode={isEditingDebts}
                  canManage
                  onUpdate={async (name, originalAmount, cyclePayment) => {
                    await updateDebt.mutateAsync({
                      id: debt._id,
                      updates: { name, originalAmount, cyclePayment },
                    });
                  }}
                  onDelete={async () => {
                    await deleteDebt.mutateAsync(debt._id);
                  }}
                />
              ))
            )}
          </div>

          <DebtAdjustSheet
            open={adjustOpen}
            onOpenChange={setAdjustOpen}
            debts={ownedDebts}
          />
        </main>
      </div>
    </MobileAppShell>
  );
}
