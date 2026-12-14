"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTranslation, useLocale } from "@/lib/i18n";
import { useAIAdvisor } from "@/lib/hooks/useAIAdvisorQueries";
import {
  getBudgetAiAdvisorDetailPath,
  getBudgetAiAdvisorPath,
} from "@/lib/budget-routes";
import {
  AI_ADVISOR_REMOTE_FLAG_KEY,
  AI_ADVISOR_TEASER_DISMISSED_PREFIX,
} from "@/lib/constants/ai-advisor";
import { useFeatureFlags as useRemoteFeatureFlags } from "@/hooks/useFeatureFlags";
import { useFeatureFlags as usePlanFeatureFlags } from "@/lib/hooks/useFeatureFlags";
import { getIsoWeekKey } from "@/lib/budget/week-key";

function dismissKey(): string {
  return `${AI_ADVISOR_TEASER_DISMISSED_PREFIX}${getIsoWeekKey()}`;
}

interface AIAdvisorTeaserProps {
  hasBudget: boolean;
}

export function AIAdvisorTeaser({ hasBudget }: AIAdvisorTeaserProps) {
  const { t } = useTranslation();
  const locale = useLocale();
  const pathname = usePathname() || "/budget";
  const remoteFlags = useRemoteFeatureFlags();
  const { hasFeatureAccess } = usePlanFeatureFlags();
  const flagOn = remoteFlags.isFeatureEnabled(AI_ADVISOR_REMOTE_FLAG_KEY);
  const hasPro = hasFeatureAccess("aiAdvisor");
  const enabled = flagOn && hasPro && hasBudget && !remoteFlags.isLoading;

  const [dismissed, setDismissed] = useState(true);

  useEffect(() => {
    if (typeof sessionStorage === "undefined") return;
    setDismissed(sessionStorage.getItem(dismissKey()) === "true");
  }, []);

  const { data, isLoading, isError } = useAIAdvisor({
    locale,
    enabled: enabled && !dismissed,
  });

  if (!enabled || dismissed) {
    return null;
  }

  if (isLoading && !data) {
    return (
      <div className="rounded-xl border border-border bg-card/60 p-4 backdrop-blur-sm">
        <p className="text-sm text-muted-foreground">{t("aiAdvisorLoading")}</p>
      </div>
    );
  }

  if (isError || !data?.advice) {
    return null;
  }

  const detailPath = data.advice?._id
    ? getBudgetAiAdvisorDetailPath(pathname, data.advice._id)
    : getBudgetAiAdvisorPath(pathname);

  const handleDismiss = () => {
    if (typeof sessionStorage !== "undefined") {
      sessionStorage.setItem(dismissKey(), "true");
    }
    setDismissed(true);
  };

  return (
    <div className="relative overflow-hidden rounded-xl border border-border bg-card/80 p-4 backdrop-blur-sm">
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-accent/15 via-transparent to-transparent" />
      <div className="relative flex items-start gap-3">
        <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent text-accent-foreground">
          <Sparkles className="h-4 w-4" />
        </div>
        <div className="min-w-0 flex-1 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-sm font-semibold text-foreground">
                {t("aiAdvisorTeaserTitle")}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                {data.advice.teaser}
              </p>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-8 w-8 shrink-0 text-muted-foreground"
              onClick={handleDismiss}
              aria-label={t("aiAdvisorDismiss")}
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button asChild size="sm" className="font-semibold">
              <Link href={detailPath}>{t("aiAdvisorViewPlan")}</Link>
            </Button>
            <Button asChild size="sm" variant="outline">
              <Link href={getBudgetAiAdvisorPath(pathname)}>
                {t("aiAdvisorCardCta")}
              </Link>
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
