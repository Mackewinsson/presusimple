"use client";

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
import { useTranslation } from "@/lib/i18n";
import { useFormatMoney } from "@/lib/hooks/useFormatMoney";
import type { AdvisorResponse } from "@/lib/api";

interface AIAdvisorApplyDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  data: AdvisorResponse;
  isApplying: boolean;
  onConfirm: () => void;
}

export function AIAdvisorApplyDialog({
  open,
  onOpenChange,
  data,
  isApplying,
  onConfirm,
}: AIAdvisorApplyDialogProps) {
  const { t } = useTranslation();
  const { formatAmount } = useFormatMoney();
  const snapshot = data.snapshot;

  const categoryById = new Map(
    (snapshot?.categories ?? []).map((c) => [c.id, c])
  );

  const rows = data.advice.reallocations
    .map((r) => {
      const current = categoryById.get(r.categoryId);
      if (!current) return null;
      if (current.budgeted === r.newBudgeted) return null;
      return {
        id: r.categoryId,
        name: current.name,
        before: current.budgeted,
        after: r.newBudgeted,
      };
    })
    .filter(Boolean) as Array<{
    id: string;
    name: string;
    before: number;
    after: number;
  }>;

  const nextBudgeted = data.advice.reallocations.reduce(
    (sum, r) => sum + r.newBudgeted,
    0
  );
  const nextAvailable = snapshot
    ? snapshot.envelopeTotal - nextBudgeted
    : null;

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
        <AlertDialogHeader>
          <AlertDialogTitle>{t("aiAdvisorApplyConfirmTitle")}</AlertDialogTitle>
          <AlertDialogDescription>
            {t("aiAdvisorApplyConfirmDesc")}
          </AlertDialogDescription>
        </AlertDialogHeader>

        <div className="space-y-3 py-2">
          {!snapshot || rows.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {t("aiAdvisorNoReallocations")}
            </p>
          ) : (
            <div className="space-y-2">
              <div className="grid grid-cols-[1fr_auto_auto] gap-2 text-xs font-medium text-muted-foreground">
                <span>{t("category")}</span>
                <span className="text-right">{t("aiAdvisorBefore")}</span>
                <span className="text-right">{t("aiAdvisorAfter")}</span>
              </div>
              {rows.map((row) => (
                <div
                  key={row.id}
                  className="grid grid-cols-[1fr_auto_auto] gap-2 border-b border-border/60 py-2 text-sm"
                >
                  <span className="truncate text-foreground">{row.name}</span>
                  <span className="text-right text-muted-foreground">
                    {formatAmount(row.before)}
                  </span>
                  <span className="text-right font-medium text-foreground">
                    {formatAmount(row.after)}
                  </span>
                </div>
              ))}
              {nextAvailable !== null && (
                <div className="grid grid-cols-[1fr_auto_auto] gap-2 pt-2 text-sm">
                  <span className="text-foreground">{t("aiAdvisorAvailable")}</span>
                  <span className="text-right text-muted-foreground">
                    {formatAmount(snapshot.totalAvailable)}
                  </span>
                  <span className="text-right font-medium text-foreground">
                    {formatAmount(nextAvailable)}
                  </span>
                </div>
              )}
            </div>
          )}
          <p className="text-xs text-muted-foreground">{t("aiAdvisorDisclaimer")}</p>
        </div>

        <AlertDialogFooter>
          <AlertDialogCancel disabled={isApplying}>{t("cancel")}</AlertDialogCancel>
          <AlertDialogAction
            disabled={isApplying || rows.length === 0 || !snapshot}
            onClick={(e) => {
              e.preventDefault();
              onConfirm();
            }}
          >
            {t("aiAdvisorConfirmApply")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
