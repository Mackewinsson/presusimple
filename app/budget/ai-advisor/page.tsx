"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { format, parseISO } from "date-fns";
import { ChevronRight, RefreshCw, Sparkles } from "lucide-react";
import { MobileAppShell } from "@/components/MobileAppShell";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { UpgradeToProCTA } from "@/components/UpgradeToProCTA";
import { AppLoadingSkeleton } from "@/components/ui/loading-skeleton";
import { useTranslation, useLocale, type TranslationKey } from "@/lib/i18n";
import {
  useAIAdvisorHistory,
  useGenerateAIAdvice,
} from "@/lib/hooks/useAIAdvisorQueries";
import { useFeatureFlags as usePlanFeatureFlags } from "@/lib/hooks/useFeatureFlags";
import { useFeatureFlags as useRemoteFeatureFlags } from "@/hooks/useFeatureFlags";
import { AI_ADVISOR_REMOTE_FLAG_KEY } from "@/lib/constants/ai-advisor";
import {
  AI_ADVISOR_LAST_SUBJECT_STORAGE_KEY,
  AI_ADVISOR_SUBJECTS,
  aiAdvisorSubjectLabelKey,
  isAiAdvisorSubject,
  type AiAdvisorSubject,
} from "@/lib/constants/ai-advisor-subjects";
import { getBudgetAiAdvisorDetailPath } from "@/lib/budget-routes";
import { PullToRefresh } from "@/components/ui/pull-to-refresh";
import { useQueryClient } from "@tanstack/react-query";
import { advisorKeys } from "@/lib/hooks/useAIAdvisorQueries";
import type { BudgetAdvice } from "@/lib/api";

export default function AIAdvisorListPage() {
  const { t } = useTranslation();
  const locale = useLocale();
  const pathname = usePathname() || "/budget/ai-advisor";
  const router = useRouter();
  const { data: session, status } = useSession();
  const queryClient = useQueryClient();
  const { hasFeatureAccess, isLoading: planLoading } = usePlanFeatureFlags();
  const remoteFlags = useRemoteFeatureFlags();
  const flagOn = remoteFlags.isFeatureEnabled(AI_ADVISOR_REMOTE_FLAG_KEY);
  const hasPro = hasFeatureAccess("aiAdvisor");
  const gatesReady = !planLoading && !remoteFlags.isLoading;
  const canUse = flagOn && hasPro;

  const { data, isLoading, isError, error } = useAIAdvisorHistory({
    enabled: status === "authenticated" && canUse && gatesReady,
  });
  const generateMutation = useGenerateAIAdvice();

  const [subject, setSubject] = useState<AiAdvisorSubject | "">("");

  useEffect(() => {
    if (typeof window === "undefined") return;
    const saved = window.localStorage.getItem(
      AI_ADVISOR_LAST_SUBJECT_STORAGE_KEY
    );
    if (saved && isAiAdvisorSubject(saved)) {
      setSubject(saved);
    } else {
      setSubject(AI_ADVISOR_SUBJECTS[0]);
    }
  }, []);

  if (status === "loading" || !gatesReady) {
    return <AppLoadingSkeleton />;
  }

  if (!session) {
    router.replace("/auth/login");
    return <AppLoadingSkeleton />;
  }

  if (!flagOn) {
    return (
      <MobileAppShell>
        <div className="container mx-auto max-w-2xl px-4 py-8">
          <p className="text-muted-foreground">{t("aiAdvisorEmpty")}</p>
        </div>
      </MobileAppShell>
    );
  }

  if (!hasPro) {
    return (
      <MobileAppShell>
        <div className="container mx-auto max-w-2xl px-4 py-8 space-y-6">
          <ListHeader />
          <UpgradeToProCTA feature="aiAdvisor" />
        </div>
      </MobileAppShell>
    );
  }

  const items = data?.items ?? [];
  const busy = isLoading || generateMutation.isPending;
  const generalLeft = data?.generationsRemaining ?? 0;
  const onDemandLeft = data?.onDemandRemaining ?? 0;

  const handleGeneralGenerate = async () => {
    try {
      const result = await generateMutation.mutateAsync({ locale });
      router.push(getBudgetAiAdvisorDetailPath(pathname, result.advice._id));
    } catch {
      // toast in hook
    }
  };

  const handleOnDemandGenerate = async () => {
    if (!subject || !isAiAdvisorSubject(subject)) return;
    try {
      if (typeof window !== "undefined") {
        window.localStorage.setItem(
          AI_ADVISOR_LAST_SUBJECT_STORAGE_KEY,
          subject
        );
      }
      const result = await generateMutation.mutateAsync({
        locale,
        subject,
      });
      router.push(getBudgetAiAdvisorDetailPath(pathname, result.advice._id));
    } catch {
      // toast in hook
    }
  };

  return (
    <MobileAppShell>
      <div className="min-h-screen gradient-bg-dark">
        <PullToRefresh
          onRefresh={async () => {
            await queryClient.invalidateQueries({
              queryKey: advisorKeys.history(),
            });
          }}
        >
          <div className="container mx-auto max-w-2xl px-4 py-6 pb-28 space-y-6">
            <div className="flex items-start justify-between gap-3">
              <ListHeader />
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={busy || generalLeft <= 0}
                onClick={handleGeneralGenerate}
              >
                <RefreshCw className="mr-2 h-4 w-4" />
                {t("aiAdvisorRefresh")}
              </Button>
            </div>

            <div className="rounded-xl border border-border bg-card/50 p-4 space-y-3">
              <div className="space-y-2">
                <Label htmlFor="advisor-subject">
                  {t("aiAdvisorSubjectLabel")}
                </Label>
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                  <Select
                    value={subject || undefined}
                    onValueChange={(value) => {
                      if (isAiAdvisorSubject(value)) setSubject(value);
                    }}
                  >
                    <SelectTrigger id="advisor-subject" className="sm:flex-1">
                      <SelectValue
                        placeholder={t("aiAdvisorSubjectPlaceholder")}
                      />
                    </SelectTrigger>
                    <SelectContent>
                      {AI_ADVISOR_SUBJECTS.map((key) => (
                        <SelectItem key={key} value={key}>
                          {t(aiAdvisorSubjectLabelKey(key) as TranslationKey)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button
                    type="button"
                    className="font-semibold shrink-0"
                    disabled={busy || !subject || onDemandLeft <= 0}
                    onClick={handleOnDemandGenerate}
                  >
                    <Sparkles className="mr-2 h-4 w-4" />
                    {t("aiAdvisorRequestAdvice")}
                  </Button>
                </div>
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
                <span>
                  {t("aiAdvisorGenerationsLeft")}: {generalLeft}
                </span>
                <span>
                  {t("aiAdvisorOnDemandLeft")}: {onDemandLeft}
                </span>
              </div>
            </div>

            {busy && items.length === 0 && (
              <p className="text-muted-foreground">{t("aiAdvisorLoading")}</p>
            )}

            {isError && (
              <Alert>
                <AlertDescription>
                  {(error as Error)?.message || t("aiAdvisorEmpty")}
                </AlertDescription>
              </Alert>
            )}

            {!busy && !isError && items.length === 0 && (
              <div className="rounded-xl border border-dashed border-border bg-card/40 p-6 text-center space-y-4">
                <p className="text-sm text-muted-foreground">
                  {data?.hasBudget
                    ? t("aiAdvisorListEmpty")
                    : t("aiAdvisorEmpty")}
                </p>
                {data?.hasBudget && (
                  <Button
                    onClick={handleGeneralGenerate}
                    disabled={busy || generalLeft <= 0}
                    className="font-semibold"
                  >
                    <Sparkles className="mr-2 h-4 w-4" />
                    {t("aiAdvisorGetFirst")}
                  </Button>
                )}
              </div>
            )}

            {items.length > 0 && (
              <ul className="space-y-3">
                {items.map((item: BudgetAdvice) => (
                  <AdviceListItem
                    key={item._id}
                    item={item}
                    href={getBudgetAiAdvisorDetailPath(pathname, item._id)}
                  />
                ))}
              </ul>
            )}

            <div className="space-y-1 text-xs text-muted-foreground">
              <p>{t("aiAdvisorDisclaimer")}</p>
              {subject === "spare_to_invest" && (
                <p>{t("aiAdvisorInvestDisclaimer")}</p>
              )}
            </div>
          </div>
        </PullToRefresh>
      </div>
    </MobileAppShell>
  );
}

function ListHeader() {
  const { t } = useTranslation();
  return (
    <header className="space-y-2 min-w-0">
      <div className="flex items-center gap-2">
        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-accent text-accent-foreground">
          <Sparkles className="h-5 w-5" />
        </div>
        <h1 className="text-2xl font-bold text-foreground">
          {t("aiAdvisorTitle")}
        </h1>
      </div>
      <p className="text-sm text-muted-foreground">
        {t("aiAdvisorListSubtitle")}
      </p>
    </header>
  );
}

function AdviceListItem({
  item,
  href,
}: {
  item: BudgetAdvice;
  href: string;
}) {
  const { t } = useTranslation();
  const created = item.createdAt
    ? format(parseISO(item.createdAt), "MMM d, yyyy")
    : item.weekKey;

  const subjectLabel =
    item.subject && isAiAdvisorSubject(item.subject)
      ? t(aiAdvisorSubjectLabelKey(item.subject) as TranslationKey)
      : t("aiAdvisorGeneralBadge");

  return (
    <li>
      <Link
        href={href}
        className="flex items-start gap-3 rounded-xl border border-border bg-card/70 p-4 transition-colors hover:bg-card"
      >
        <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent/20 text-foreground">
          <Sparkles className="h-4 w-4" />
        </div>
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <span>{created}</span>
            <span>·</span>
            <span>{item.weekKey}</span>
            <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-foreground">
              {subjectLabel}
            </span>
            {item.appliedAt && (
              <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-foreground">
                {t("aiAdvisorApplied")}
              </span>
            )}
          </div>
          <p className="text-sm font-medium text-foreground line-clamp-2">
            {item.teaser}
          </p>
        </div>
        <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-muted-foreground" />
      </Link>
    </li>
  );
}
