"use client";

import Link from "next/link";
import { useParams, usePathname, useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { ArrowLeft, Sparkles } from "lucide-react";
import { MobileAppShell } from "@/components/MobileAppShell";
import { UpgradeToProCTA } from "@/components/UpgradeToProCTA";
import { AIAdvisorDetailView } from "@/components/budget/AIAdvisorDetailView";
import { AppLoadingSkeleton } from "@/components/ui/loading-skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useTranslation } from "@/lib/i18n";
import { useAIAdvisorDetail } from "@/lib/hooks/useAIAdvisorQueries";
import { useFeatureFlags as usePlanFeatureFlags } from "@/lib/hooks/useFeatureFlags";
import { useFeatureFlags as useRemoteFeatureFlags } from "@/hooks/useFeatureFlags";
import { AI_ADVISOR_REMOTE_FLAG_KEY } from "@/lib/constants/ai-advisor";
import { getBudgetAiAdvisorPath } from "@/lib/budget-routes";

export default function AIAdvisorDetailPage() {
  const { t } = useTranslation();
  const params = useParams();
  const adviceId = String(params?.id || "");
  const pathname = usePathname() || "/budget/ai-advisor";
  const router = useRouter();
  const { data: session, status } = useSession();
  const { hasFeatureAccess, isLoading: planLoading } = usePlanFeatureFlags();
  const remoteFlags = useRemoteFeatureFlags();
  const flagOn = remoteFlags.isFeatureEnabled(AI_ADVISOR_REMOTE_FLAG_KEY);
  const hasPro = hasFeatureAccess("aiAdvisor");
  const gatesReady = !planLoading && !remoteFlags.isLoading;
  const canUse = flagOn && hasPro;

  const { data, isLoading, isError, error } = useAIAdvisorDetail({
    adviceId,
    enabled: status === "authenticated" && canUse && gatesReady && !!adviceId,
  });

  if (status === "loading" || !gatesReady) {
    return <AppLoadingSkeleton />;
  }

  if (!session) {
    router.replace("/auth/login");
    return <AppLoadingSkeleton />;
  }

  const listPath = getBudgetAiAdvisorPath(pathname);

  if (!flagOn) {
    return (
      <MobileAppShell>
        <div className="container mx-auto max-w-2xl px-4 py-8">
          <BackToList href={listPath} label={t("aiAdvisorBackToList")} />
          <p className="mt-6 text-muted-foreground">{t("aiAdvisorEmpty")}</p>
        </div>
      </MobileAppShell>
    );
  }

  if (!hasPro) {
    return (
      <MobileAppShell>
        <div className="container mx-auto max-w-2xl px-4 py-8 space-y-6">
          <BackToList href={listPath} label={t("aiAdvisorBackToList")} />
          <UpgradeToProCTA feature="aiAdvisor" />
        </div>
      </MobileAppShell>
    );
  }

  return (
    <MobileAppShell>
      <div className="min-h-screen gradient-bg-dark">
        <div className="container mx-auto max-w-2xl px-4 py-6 pb-28 space-y-6">
          <BackToList href={listPath} label={t("aiAdvisorBackToList")} />

          <header className="flex items-center gap-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-accent text-accent-foreground">
              <Sparkles className="h-5 w-5" />
            </div>
            <h1 className="text-2xl font-bold text-foreground">
              {t("aiAdvisorPlan")}
            </h1>
          </header>

          {isLoading && (
            <p className="text-muted-foreground">{t("aiAdvisorLoading")}</p>
          )}

          {isError && (
            <Alert>
              <AlertDescription>
                {(error as Error)?.message || t("aiAdvisorEmpty")}
              </AlertDescription>
            </Alert>
          )}

          {data && <AIAdvisorDetailView data={data} />}
        </div>
      </div>
    </MobileAppShell>
  );
}

function BackToList({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
    >
      <ArrowLeft className="h-4 w-4" />
      {label}
    </Link>
  );
}
