"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useViewport } from "@/hooks/useViewport";
import { useTranslation } from "@/lib/i18n";
import { ArrowLeft, History, Home, Settings, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import { StreakWidget } from "@/components/streak/StreakWidget";
import PrivateModeToggle from "@/components/PrivateModeToggle";
import { AppIcon } from "@/components/ui/app-icon";
import { AdminNavLink } from "@/components/admin/AdminNavLink";
import { useFeatureFlags as useRemoteFeatureFlags } from "@/hooks/useFeatureFlags";
import { AI_ADVISOR_REMOTE_FLAG_KEY } from "@/lib/constants/ai-advisor";
import {
  getBudgetBasePath,
  getBudgetAiAdvisorPath,
  getHistoryBasePath,
  isBudgetAddPath,
  isBudgetAiAdvisorDetailPath,
  isBudgetAiAdvisorListPath,
  isBudgetAiAdvisorPath,
  isHistoryListPath,
  isHistorySubPath,
} from "@/lib/budget-routes";

interface MobileHeaderProps {
  title?: string;
  showBackButton?: boolean;
  backHref?: string;
  className?: string;
}

const HEADER_ICON_CLASS =
  "flex h-10 w-10 shrink-0 touch-manipulation items-center justify-center rounded-full bg-muted transition-all active:scale-95 hover:bg-muted/80";

export default function MobileHeader({
  title,
  showBackButton = true,
  backHref,
  className,
}: MobileHeaderProps) {
  const { isMobile } = useViewport();
  const pathname = usePathname();
  const { t } = useTranslation();
  const remoteFlags = useRemoteFeatureFlags();
  const includeAdvisor = remoteFlags.isFeatureEnabled(AI_ADVISOR_REMOTE_FLAG_KEY);

  // Desktop must stay unchanged — never mount mobile chrome above md
  if (!isMobile) {
    return null;
  }

  // Auth / marketing surfaces keep their own chrome
  if (pathname.startsWith("/auth/") || pathname === "/" || pathname.startsWith("/welcome")) {
    return null;
  }

  const budgetBase = getBudgetBasePath(pathname);
  const historyBase = getHistoryBasePath(pathname);
  const advisorBase = getBudgetAiAdvisorPath(pathname);
  const isBudgetHome = pathname === budgetBase;

  const getBackHref = () => {
    if (backHref) return backHref;
    if (isBudgetAddPath(pathname)) return budgetBase;
    if (pathname.startsWith(budgetBase + "/settings")) return budgetBase;
    if (isBudgetAiAdvisorDetailPath(pathname)) {
      return getBudgetAiAdvisorPath(pathname);
    }
    if (isBudgetAiAdvisorListPath(pathname)) return budgetBase;
    if (isHistorySubPath(pathname)) return historyBase;
    if (isHistoryListPath(pathname)) return budgetBase;
    return budgetBase;
  };

  const shouldShowBackButton = () => {
    if (!showBackButton) return false;
    if (pathname === budgetBase) return false;
    if (isBudgetAiAdvisorListPath(pathname)) return false;
    return (
      isBudgetAddPath(pathname) ||
      pathname.startsWith(budgetBase + "/settings") ||
      isBudgetAiAdvisorDetailPath(pathname) ||
      isHistoryListPath(pathname) ||
      isHistorySubPath(pathname)
    );
  };

  const getTitle = () => {
    if (title) return title;
    if (isBudgetAddPath(pathname)) return t("addTransaction");
    if (pathname.startsWith(budgetBase + "/settings")) return t("settings");
    if (isBudgetAiAdvisorDetailPath(pathname)) return t("aiAdvisorPlan");
    if (isBudgetAiAdvisorPath(pathname)) return t("aiAdvisorTitle");
    if (pathname.startsWith("/history") || pathname.startsWith("/es/history")) {
      if (isHistorySubPath(pathname) && pathname.includes("/insights")) {
        return t("viewInsights");
      }
      if (isHistorySubPath(pathname)) return t("budgetDetails");
      return t("budgetHistory");
    }
    if (pathname === budgetBase) return t("appName");
    return t("appName");
  };

  const showPrimaryNav = isBudgetHome || isBudgetAiAdvisorListPath(pathname);

  return (
    <header
      className={cn(
        "safe-area-top sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur-xl",
        className
      )}
    >
      <div className="flex items-center justify-between gap-2 px-3 py-2.5">
        <div className="flex min-w-0 items-center gap-2.5">
          {shouldShowBackButton() && (
            <Link href={getBackHref()} className={HEADER_ICON_CLASS}>
              <ArrowLeft className="h-4 w-4 text-foreground" />
            </Link>
          )}
          {shouldShowBackButton() && (
            <h1 className="truncate text-base font-semibold text-foreground">
              {getTitle()}
            </h1>
          )}
        </div>

        {!shouldShowBackButton() && (
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <AppIcon size={24} className="h-6 w-6 shrink-0" />
            <h1 className="truncate text-base font-semibold text-foreground">
              {getTitle()}
            </h1>
          </div>
        )}

        <div className="flex shrink-0 items-center gap-1.5">
          {pathname === budgetBase && <StreakWidget />}
          <PrivateModeToggle />
          {showPrimaryNav && (
            <>
              {includeAdvisor && (
                <Link
                  href={advisorBase}
                  className={HEADER_ICON_CLASS}
                  aria-label={t("aiAdvisorTab")}
                >
                  <Sparkles className="h-4 w-4 text-foreground" />
                </Link>
              )}
              <Link
                href={historyBase}
                className={HEADER_ICON_CLASS}
                aria-label={t("history")}
              >
                <History className="h-4 w-4 text-foreground" />
              </Link>
              <Link
                href={`${budgetBase}/settings`}
                className={HEADER_ICON_CLASS}
                aria-label={t("settings")}
              >
                <Settings className="h-4 w-4 text-foreground" />
              </Link>
              <AdminNavLink
                variant="icon"
                className="h-10 w-10 shadow-none sm:h-10 sm:w-10"
              />
            </>
          )}
          {pathname !== budgetBase &&
            !pathname.startsWith(budgetBase + "/") &&
            !isBudgetAiAdvisorPath(pathname) && (
              <Link href={budgetBase} className={HEADER_ICON_CLASS} aria-label={t("budget")}>
                <Home className="h-4 w-4 text-foreground" />
              </Link>
            )}
        </div>
      </div>
    </header>
  );
}
