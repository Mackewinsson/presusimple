"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useBudgetPageData } from "@/lib/hooks";
import { getBudgetBasePath } from "@/lib/budget-routes";
import { useViewport } from "@/hooks/useViewport";
import { MobileAppShell } from "@/components/MobileAppShell";
import DailySpendingTracker from "@/components/expenses/DailySpendingTracker";
import { AppLoadingSkeleton } from "@/components/ui/loading-skeleton";

export default function BudgetAddPage() {
  const pathname = usePathname();
  const router = useRouter();
  const { isMobile, width } = useViewport();
  const {
    session,
    status,
    budget,
    categories,
    expenses,
    accessControl,
    isLoading,
  } = useBudgetPageData();

  // Desktop: redirect to budget; this tab is mobile-only
  // Only redirect after viewport is measured (width > 0) to avoid redirecting on initial mobile render
  const isDesktop = width > 0 && !isMobile;
  useEffect(() => {
    if (isDesktop) {
      router.replace(getBudgetBasePath(pathname));
    }
  }, [isDesktop, pathname, router]);

  if (status === "loading" || !session || isLoading) {
    return <AppLoadingSkeleton />;
  }

  // Still on desktop during redirect
  if (isDesktop) {
    return <AppLoadingSkeleton />;
  }

  return (
    <MobileAppShell>
      <div className="flex min-h-screen flex-col gradient-bg-dark">
        <main className="container mx-auto flex-1 px-4 py-4 pb-28 sm:px-6 sm:py-6 md:pb-8">
          {budget && accessControl.canAccessExpenses ? (
            <DailySpendingTracker
              budget={budget}
              categories={categories}
              expenses={expenses}
            />
          ) : null}
        </main>
      </div>
    </MobileAppShell>
  );
}
