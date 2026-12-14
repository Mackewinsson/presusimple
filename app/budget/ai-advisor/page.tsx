"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { ArrowLeft, RefreshCw, Sparkles } from "lucide-react";
import { MobileAppShell } from "@/components/MobileAppShell";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { UpgradeToProCTA } from "@/components/UpgradeToProCTA";
import { AIAdvisorApplyDialog } from "@/components/budget/AIAdvisorApplyDialog";
import { AppLoadingSkeleton } from "@/components/ui/loading-skeleton";
import { useTranslation, useLocale } from "@/lib/i18n";
import { useFormatMoney } from "@/lib/hooks/useFormatMoney";
import {
  useAIAdvisor,
  useGenerateAIAdvice,
  useApplyAIAdvice,
} from "@/lib/hooks/useAIAdvisorQueries";
import { useFeatureFlags as usePlanFeatureFlags } from "@/lib/hooks/useFeatureFlags";
import { useFeatureFlags as useRemoteFeatureFlags } from "@/hooks/useFeatureFlags";
import { AI_ADVISOR_REMOTE_FLAG_KEY } from "@/lib/constants/ai-advisor";
import { getBudgetBasePath } from "@/lib/budget-routes";

export default function AIAdvisorPage() {
  const { t } = useTranslation();
  const locale = useLocale();
  const pathname = usePathname() || "/budget/ai-advisor";
  const router = useRouter();
  const { data: session, status } = useSession();
  const { formatAmount } = useFormatMoney();
  const { hasFeatureAccess, isLoading: planLoading } = usePlanFeatureFlags();
  const remoteFlags = useRemoteFeatureFlags();
  const flagOn = remoteFlags.isFeatureEnabled(AI_ADVISOR_REMOTE_FLAG_KEY);
  const hasPro = hasFeatureAccess("aiAdvisor");
  const gatesReady = !planLoading && !remoteFlags.isLoading;
  const canUse = flagOn && hasPro;

  const { data, isLoading, isError, error, refetch } = useAIAdvisor({
    locale,
    enabled: status === "authenticated" && canUse && gatesReady,
  });
  const generateMutation = useGenerateAIAdvice();
  const applyMutation = useApplyAIAdvice();
  const [confirmOpen, setConfirmOpen] = useState(false);

  if (status === "loading") {
    return <AppLoadingSkeleton />;
  }

  if (!session) {
    router.replace("/auth/login");
    return <AppLoadingSkeleton />;
  }

  if (!gatesReady) {
    return <AppLoadingSkeleton />;
  }

  if (!flagOn) {
    return (
      <MobileAppShell>
        <div className="container mx-auto max-w-2xl px-4 py-8">
          <BackLink pathname={pathname} label={t("aiAdvisorBackToBudget")} />
          <p className="mt-6 text-muted-foreground">{t("aiAdvisorEmpty")}</p>
        </div>
      </MobileAppShell>
    );
  }

  if (!hasPro) {
    return (
      <MobileAppShell>
        <div className="container mx-auto max-w-2xl px-4 py-8 space-y-6">
          <BackLink pathname={pathname} label={t("aiAdvisorBackToBudget")} />
          <UpgradeToProCTA feature="aiAdvisor" />
        </div>
      </MobileAppShell>
    );
  }

  const busy = isLoading || generateMutation.isPending || applyMutation.isPending;

  return (
    <MobileAppShell>
      <div className="min-h-screen gradient-bg-dark">
        <div className="container mx-auto max-w-2xl px-4 py-6 pb-28 space-y-6">
          <div className="flex items-center justify-between gap-3">
            <BackLink pathname={pathname} label={t("aiAdvisorBackToBudget")} />
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={busy || (data?.generationsRemaining ?? 0) <= 0}
              onClick={() => generateMutation.mutate(locale)}
            >
              <RefreshCw className="mr-2 h-4 w-4" />
              {t("aiAdvisorRefresh")}
            </Button>
          </div>

          <header className="space-y-2">
            <div className="flex items-center gap-2">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-accent text-accent-foreground">
                <Sparkles className="h-5 w-5" />
              </div>
              <h1 className="text-2xl font-bold text-foreground">
                {t("aiAdvisorTitle")}
              </h1>
            </div>
            {data && (
              <p className="text-sm text-muted-foreground">
                {t("aiAdvisorGenerationsLeft")}: {data.generationsRemaining}
              </p>
            )}
          </header>

          {data?.stale && (
            <Alert>
              <AlertDescription>{t("aiAdvisorStaleWarning")}</AlertDescription>
            </Alert>
          )}

          {busy && !data && (
            <p className="text-muted-foreground">{t("aiAdvisorLoading")}</p>
          )}

          {isError && (
            <Alert>
              <AlertDescription>
                {(error as Error)?.message || t("aiAdvisorEmpty")}
                <Button
                  variant="link"
                  className="ml-2 h-auto p-0"
                  onClick={() => refetch()}
                >
                  {t("aiAdvisorRefresh")}
                </Button>
              </AlertDescription>
            </Alert>
          )}

          {data?.advice && (
            <div className="space-y-6">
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
                    <span className="text-right">{t("aiAdvisorBefore")}</span>
                    <span className="text-right">{t("aiAdvisorAfter")}</span>
                  </div>
                  {data.advice.reallocations.map(
                    (row: { categoryId: string; newBudgeted: number }) => {
                    const current = data.snapshot.categories.find(
                      (c: { id: string; name: string; budgeted: number }) =>
                        c.id === row.categoryId
                    );
                    if (!current || current.budgeted === row.newBudgeted) {
                      return null;
                    }
                    return (
                      <div
                        key={row.categoryId}
                        className="grid grid-cols-[1fr_auto_auto] gap-2 border-b border-border/50 py-2 text-sm"
                      >
                        <span className="truncate text-foreground">
                          {current.name}
                        </span>
                        <span className="text-right text-muted-foreground">
                          {formatAmount(current.budgeted)}
                        </span>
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

              {data.isOwner && data.advice.reallocations.length > 0 && (
                <Button
                  className="w-full font-semibold"
                  disabled={busy || data.stale || !!data.advice.appliedAt}
                  onClick={() => setConfirmOpen(true)}
                >
                  {data.advice.appliedAt
                    ? t("aiAdvisorApplied")
                    : t("aiAdvisorApply")}
                </Button>
              )}

              {data.advice.reallocations.length === 0 && (
                <p className="text-sm text-muted-foreground">
                  {t("aiAdvisorNoReallocations")}
                </p>
              )}

              <p className="text-xs text-muted-foreground">
                {t("aiAdvisorDisclaimer")}
              </p>

              <AIAdvisorApplyDialog
                open={confirmOpen}
                onOpenChange={setConfirmOpen}
                data={data}
                isApplying={applyMutation.isPending}
                onConfirm={async () => {
                  try {
                    await applyMutation.mutateAsync(data.advice._id);
                    setConfirmOpen(false);
                    router.push(getBudgetBasePath(pathname));
                  } catch {
                    // toast handled in hook
                  }
                }}
              />
            </div>
          )}
        </div>
      </div>
    </MobileAppShell>
  );
}

function BackLink({ pathname, label }: { pathname: string; label: string }) {
  return (
    <Link
      href={getBudgetBasePath(pathname)}
      className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
    >
      <ArrowLeft className="h-4 w-4" />
      {label}
    </Link>
  );
}
