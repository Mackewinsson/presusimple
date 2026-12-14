"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useViewport } from "@/hooks/useViewport";
import { useTranslation } from "@/lib/i18n";
import { ArrowLeft, Home } from "lucide-react";
import { cn } from "@/lib/utils";
import { StreakWidget } from "@/components/streak/StreakWidget";
import PrivateModeToggle from "@/components/PrivateModeToggle";
import { AppIcon } from "@/components/ui/app-icon";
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

export default function MobileHeader({ 
  title, 
  showBackButton = true, 
  backHref,
  className 
}: MobileHeaderProps) {
  const { isMobile } = useViewport();
  const pathname = usePathname();
  const { t } = useTranslation();

  // Only render on mobile devices
  if (!isMobile) {
    return null;
  }

  // Don't render on auth pages, landing page, or welcome page
  if (pathname.startsWith('/auth/') || pathname === '/' || pathname.startsWith('/welcome')) {
    return null;
  }

  const budgetBase = getBudgetBasePath(pathname);
  const historyBase = getHistoryBasePath(pathname);

  // Determine back href if not provided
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

  // Determine if back button should be shown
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

  // Determine title if not provided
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

  return (
    <header className={cn(
      "sticky top-0 z-40 bg-background/95 backdrop-blur-xl border-b border-border",
      "pt-[env(safe-area-inset-top)]",
      className
    )}>
      <div className="flex items-center justify-between gap-2 px-3 py-2.5 sm:px-4 sm:py-3">
        <div className="flex min-w-0 items-center gap-2.5">
          {shouldShowBackButton() && (
            <Link
              href={getBackHref()}
              className="flex h-10 w-10 shrink-0 touch-manipulation items-center justify-center rounded-full bg-muted transition-all active:scale-95 hover:bg-muted/80"
            >
              <ArrowLeft className="h-4 w-4 text-foreground" />
            </Link>
          )}
          {shouldShowBackButton() && (
            <h1 className="truncate text-base font-semibold text-foreground sm:text-lg">
              {getTitle()}
            </h1>
          )}
        </div>
        
        {/* Brand logo + title for main budget page */}
        {!shouldShowBackButton() && (
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <AppIcon size={24} className="h-6 w-6 shrink-0" />
            <h1 className="truncate text-base font-semibold text-foreground sm:text-lg">
              {getTitle()}
            </h1>
          </div>
        )}
        
        <div className="flex shrink-0 items-center gap-1.5">
          {pathname === budgetBase && <StreakWidget />}
          <PrivateModeToggle />
          {/* Home button for quick access to main budget page */}
          {pathname !== budgetBase && !pathname.startsWith(budgetBase + "/") && (
            <Link
              href={budgetBase}
              className="flex h-10 w-10 shrink-0 touch-manipulation items-center justify-center rounded-full bg-muted transition-all active:scale-95 hover:bg-muted/80"
            >
              <Home className="h-4 w-4 text-foreground" />
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
