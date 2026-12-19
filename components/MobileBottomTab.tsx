"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useViewport, useViewportHeight } from "@/hooks/useViewport";
import { useTranslation } from "@/lib/i18n";
import { Wallet, History, Settings, Shield, Sparkles, CreditCard } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  getBudgetBasePath,
  getBudgetAiAdvisorPath,
  getBudgetDebtPath,
  getHistoryBasePath,
  isBudgetAiAdvisorPath,
  isBudgetDebtPath,
} from "@/lib/budget-routes";
import { useDebtFeatureEnabled } from "@/lib/hooks/useDebtFeatureEnabled";
import { useIsAdmin } from "@/lib/hooks";
import { useFeatureFlags as useRemoteFeatureFlags } from "@/hooks/useFeatureFlags";
import { useFeatureFlags as usePlanFeatureFlags } from "@/lib/hooks/useFeatureFlags";
import { AI_ADVISOR_REMOTE_FLAG_KEY } from "@/lib/constants/ai-advisor";

interface TabItem {
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  translationKey: string;
  isActive?: (pathname: string) => boolean;
}

/**
 * Mobile bottom chrome: Budget, optional Advisor, History, Settings (+ Admin).
 * Add is intentionally omitted — transaction add lives in DailySpendingTracker.
 */
function buildTabItems(
  pathname: string,
  includeAdmin: boolean,
  includeAdvisor: boolean,
  includeDebt: boolean
): TabItem[] {
  const budgetBase = getBudgetBasePath(pathname);
  const historyBase = getHistoryBasePath(pathname);
  const advisorBase = getBudgetAiAdvisorPath(pathname);
  const debtBase = getBudgetDebtPath(pathname);
  const items: TabItem[] = [
    {
      href: budgetBase,
      icon: Wallet,
      label: "Budget",
      translationKey: "budget",
      isActive: (p) =>
        p === budgetBase ||
        (p.startsWith(budgetBase + "/") &&
          p !== budgetBase + "/settings" &&
          p !== budgetBase + "/add" &&
          !isBudgetAiAdvisorPath(p) &&
          !isBudgetDebtPath(p)),
    },
  ];

  if (includeDebt) {
    items.push({
      href: debtBase,
      icon: CreditCard,
      label: "Debt",
      translationKey: "debtTab",
      isActive: isBudgetDebtPath,
    });
  }

  if (includeAdvisor) {
    items.push({
      href: advisorBase,
      icon: Sparkles,
      label: "Advisor",
      translationKey: "aiAdvisorTab",
      isActive: isBudgetAiAdvisorPath,
    });
  }

  items.push(
    {
      href: historyBase,
      icon: History,
      label: "History",
      translationKey: "history",
      isActive: (p) => p === historyBase || p.startsWith(historyBase + "/"),
    },
    {
      href: `${budgetBase}/settings`,
      icon: Settings,
      label: "Settings",
      translationKey: "settings",
      isActive: (p) => p === budgetBase + "/settings",
    }
  );

  if (includeAdmin) {
    items.push({
      href: "/admin",
      icon: Shield,
      label: "Admin",
      translationKey: "admin",
      isActive: (p) => p === "/admin" || p.startsWith("/admin/"),
    });
  }

  return items;
}

export default function MobileBottomTab() {
  const { isMobile } = useViewport();
  const { isKeyboardOpen } = useViewportHeight();
  const pathname = usePathname();
  const { t } = useTranslation();
  const isAdmin = useIsAdmin();
  const remoteFlags = useRemoteFeatureFlags();
  const { hasFeatureAccess } = usePlanFeatureFlags();
  // Dual gate: Pro aiAdvisor + remote ai-advisor
  const includeAdvisor =
    remoteFlags.isFeatureEnabled(AI_ADVISOR_REMOTE_FLAG_KEY) &&
    hasFeatureAccess("aiAdvisor");
  const includeDebt = useDebtFeatureEnabled();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Only render on mobile devices
  if (!isMobile) {
    return null;
  }

  // Don't render on auth pages
  if (pathname.startsWith('/auth/') || pathname === '/' || pathname.startsWith('/welcome')) {
    return null;
  }

  // Use transform: translateZ(0) to force GPU compositing - fixes iOS Safari fixed
  // position bug where the tab bar drifts to the middle of the screen when scrolling.
  // When the keyboard is open, slide the tab bar away (native pattern) so it never
  // sits mid-screen above the keypad.
  const navContent = (
    <nav
      className={cn(
        "fixed left-0 right-0 bottom-0 z-[100] bg-background/95 backdrop-blur-xl border-t border-border pb-[env(safe-area-inset-bottom)] transition-transform duration-200 ease-out",
        isKeyboardOpen && "pointer-events-none translate-y-full"
      )}
      style={{
        willChange: "transform",
      }}
      aria-hidden={isKeyboardOpen}
    >
      <div className="flex items-center justify-around px-2 pt-0 pb-2">
        {buildTabItems(pathname, isAdmin, includeAdvisor, includeDebt).map((item) => {
          const Icon = item.icon;
          const isActive = item.isActive ? item.isActive(pathname) : pathname === item.href;

          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "relative flex flex-col items-center justify-center min-w-0 flex-1 pt-2 pb-1 px-1 rounded-b-lg transition-all duration-200",
                "hover:bg-muted/50",
                "active:scale-95 active:bg-muted",
              )}
            >
              {/* Active indicator line */}
              <span
                className={cn(
                  "absolute top-0 left-1/2 -translate-x-1/2 h-[2.5px] rounded-full transition-all duration-200",
                  isActive ? "w-8 bg-accent" : "w-0 bg-transparent"
                )}
              />
              <Icon 
                className={cn(
                  "h-5 w-5 mb-1 transition-colors",
                  isActive ? "text-foreground" : "text-muted-foreground"
                )} 
              />
              <span 
                className={cn(
                  "text-xs font-medium truncate max-w-full transition-colors",
                  isActive
                    ? "text-foreground"
                    : "text-muted-foreground"
                )}
              >
                {t(item.translationKey as any)}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );

  // Portal to document.body ensures no ancestor (overflow, transform, etc.) can
  // create a containing block that breaks fixed positioning on mobile scroll.
  if (mounted && typeof document !== "undefined") {
    return createPortal(navContent, document.body);
  }

  return null;
}
