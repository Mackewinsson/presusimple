"use client";

import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { AIAdvisorApplyDialog } from "@/components/budget/AIAdvisorApplyDialog";
import { useTranslation } from "@/lib/i18n";
import { useFormatMoney } from "@/lib/hooks/useFormatMoney";
import { useApplyAIAdvice } from "@/lib/hooks/useAIAdvisorQueries";
import type { AdvisorResponse } from "@/lib/api";
import { getBudgetAiAdvisorPath } from "@/lib/budget-routes";

interface AIAdvisorDetailViewProps {
  data: AdvisorResponse;
}

export function AIAdvisorDetailView({ data }: AIAdvisorDetailViewProps) {
  const { t } = useTranslation();
  const pathname = usePathname() || "/budget/ai-advisor";
  const router = useRouter();
  const { formatAmount } = useFormatMoney();
  const applyMutation = useApplyAIAdvice();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const snapshot = data.snapshot;

  return (
    <div className="space-y-6">
      {data.stale && (
        <Alert>
          <AlertDescription>{t("aiAdvisorStaleWarning")}</AlertDescription>
        </Alert>
      )}

      <section className="rounded-xl border border-border bg-card/70 p-5 backdrop-blur-sm">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          {t("aiAdvisorTeaserTitle")}
        </h2>
        <p className="mt-2 text-lg font-medium text-foreground">
          {data.advice.teaser}
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-foreground">
          {t("aiAdvisorPlan")}
        </h2>
        <p className="whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">
          {data.advice.summary}
        </p>
      </section>

      {data.advice.actions?.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-foreground">
            {t("aiAdvisorActions")}
          </h2>
          <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
            {data.advice.actions.map((action: string, index: number) => (
              <li key={`${index}-${action.slice(0, 24)}`}>{action}</li>
            ))}
          </ul>
        </section>
      )}

      {data.advice.reallocations?.length > 0 && (
        <section className="space-y-3 rounded-xl border border-border bg-card/50 p-4">
          <div className="grid grid-cols-[1fr_auto_auto] gap-2 text-xs font-medium text-muted-foreground">
            <span>{t("category")}</span>
            {snapshot ? (
              <>
                <span className="text-right">{t("aiAdvisorBefore")}</span>
                <span className="text-right">{t("aiAdvisorAfter")}</span>
              </>
            ) : (
              <>
                <span />
                <span className="text-right">{t("aiAdvisorAfter")}</span>
              </>
            )}
          </div>
          {data.advice.reallocations.map(
            (row: { categoryId: string; newBudgeted: number }) => {
              const current = snapshot?.categories.find(
                (c) => c.id === row.categoryId
              );
              if (snapshot && current && current.budgeted === row.newBudgeted) {
                return null;
              }
              return (
                <div
                  key={row.categoryId}
                  className="grid grid-cols-[1fr_auto_auto] gap-2 border-b border-border/50 py-2 text-sm"
                >
                  <span className="truncate text-foreground">
                    {current?.name || row.categoryId.slice(-6)}
                  </span>
                  {snapshot ? (
                    <span className="text-right text-muted-foreground">
                      {formatAmount(current?.budgeted ?? 0)}
                    </span>
                  ) : (
                    <span />
                  )}
                  <span className="text-right font-medium text-foreground">
                    {formatAmount(row.newBudgeted)}
                  </span>
                </div>
              );
            }
          )}
        </section>
      )}

      {!data.isOwner && (
        <p className="text-sm text-muted-foreground">
          {t("aiAdvisorOwnerOnlyApply")}
        </p>
      )}

      {data.isOwner && data.advice.reallocations.length > 0 && snapshot && (
        <Button
          className="w-full font-semibold"
          disabled={
            applyMutation.isPending || data.stale || !!data.advice.appliedAt
          }
          onClick={() => setConfirmOpen(true)}
        >
          {data.advice.appliedAt ? t("aiAdvisorApplied") : t("aiAdvisorApply")}
        </Button>
      )}

      {data.advice.reallocations.length === 0 && (
        <p className="text-sm text-muted-foreground">
          {t("aiAdvisorNoReallocations")}
        </p>
      )}

      <p className="text-xs text-muted-foreground">{t("aiAdvisorDisclaimer")}</p>

      {snapshot && (
        <AIAdvisorApplyDialog
          open={confirmOpen}
          onOpenChange={setConfirmOpen}
          data={data}
          isApplying={applyMutation.isPending}
          onConfirm={async () => {
            try {
              await applyMutation.mutateAsync(data.advice._id);
              setConfirmOpen(false);
              router.push(getBudgetAiAdvisorPath(pathname));
            } catch {
              // toast handled in hook
            }
          }}
        />
      )}
    </div>
  );
}
