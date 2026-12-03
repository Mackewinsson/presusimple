"use client";

import { useState } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useFormatMoney } from "@/lib/hooks/useFormatMoney";
import { useCurrentDecimalSeparator } from "@/lib/hooks";
import { cn } from "@/lib/utils";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { ChevronDown, ChevronUp, Sparkles, Plus, History } from "lucide-react";
import NewExpenseForm from "./NewExpenseForm";
import ExpenseList from "./ExpenseList";
import { AITransactionInput } from "./AITransactionInput";
import { useFeatureFlags } from "@/lib/hooks/useFeatureFlags";
import type { Budget } from "@/lib/api";
import { useTranslation } from "@/lib/i18n";

interface Category {
  _id?: string;
  id?: string;
  name: string;
  budgeted: number;
  spent: number;
  budgetId: string;
}

interface Expense {
  _id: string;
  categoryId: string;
  amount: number;
  description: string;
  date: string;
  type: "expense" | "income";
}

interface DailySpendingTrackerProps {
  budget: Budget;
  categories: Category[];
  expenses: Expense[];
}

const DailySpendingTracker: React.FC<DailySpendingTrackerProps> = ({
  budget,
  categories,
  expenses,
}) => {
  const { t } = useTranslation();
  const { formatAmount, isPrivateMode } = useFormatMoney();
  const decimalSeparator = useCurrentDecimalSeparator();
  const { hasFeatureAccess, isLoading: isLoadingPlan } = useFeatureFlags();
  const canUseAIInput = hasFeatureAccess("transactionTextInput");

  const totalSpent = expenses.reduce((sum, expense) => {
    return (
      sum + (expense.type === "expense" ? expense.amount : -expense.amount)
    );
  }, 0);

  const totalBudgeted = categories.reduce((sum, cat) => sum + cat.budgeted, 0);
  const remaining = totalBudgeted - totalSpent;
  const [isExpanded, setIsExpanded] = useState(false);

  return (
    <Card className="border-border/60 bg-card shadow-md ring-1 ring-border/40">
      <CardHeader className="px-3.5 pt-3 pb-2.5 sm:p-6 sm:pb-4">
        {/* Mobile: single compact available-to-spend strip */}
        <div className="flex items-center justify-between gap-2 sm:hidden">
          <span className="text-xs font-medium text-muted-foreground">
            {t("availableToSpend")}
          </span>
          <span
            className={cn(
              "text-base font-bold tabular-nums",
              remaining < 0 ? "text-destructive" : "text-success",
              isPrivateMode && "sensitive-amount"
            )}
          >
            {formatAmount(remaining, undefined, decimalSeparator)}
          </span>
        </div>

        {/* Desktop: full header */}
        <div className="hidden sm:flex sm:flex-row sm:items-center sm:justify-between sm:gap-4">
          <div className="space-y-1">
            <CardTitle className="text-2xl font-semibold">
              {t("dailySpending")}
            </CardTitle>
            <CardDescription className="text-base">
              {t("trackDailyExpenses")}
            </CardDescription>
          </div>

          <div className="flex flex-col items-end gap-0.5 rounded-lg border border-border/50 bg-muted/30 px-4 py-2.5">
            <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              {t("availableToSpend")}
            </span>
            <span
              className={cn(
                "text-2xl font-semibold tabular-nums",
                remaining < 0 ? "text-destructive" : "text-success",
                isPrivateMode && "sensitive-amount"
              )}
            >
              {formatAmount(remaining, undefined, decimalSeparator)}
            </span>
          </div>
        </div>
      </CardHeader>

      <CardContent className="px-3.5 pb-3.5 pt-0 sm:p-6 sm:pt-0">
        <Tabs
          key={isLoadingPlan ? "loading" : canUseAIInput ? "with-ai" : "without-ai"}
          defaultValue={canUseAIInput ? "ai" : "add"}
          className="w-full"
        >
          <TabsList
            className={`mb-3 grid h-10 w-full gap-1 rounded-xl bg-muted/50 p-1 sm:mb-6 sm:h-11 ${
              canUseAIInput ? "grid-cols-3" : "grid-cols-2"
            }`}
          >
            {canUseAIInput && (
              <TabsTrigger
                value="ai"
                variant="accent"
                className="btn-compact h-8 touch-manipulation gap-1.5 rounded-lg text-xs font-medium transition-all data-[state=active]:shadow-sm sm:h-9 sm:text-sm"
              >
                <Sparkles className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" />
                <span className="hidden sm:inline truncate">{t("aiQuickInput")}</span>
                <span className="sm:hidden">{t("aiShort")}</span>
              </TabsTrigger>
            )}
            <TabsTrigger
              value="add"
              variant="accent"
              className="btn-compact h-8 touch-manipulation gap-1.5 rounded-lg text-xs font-medium transition-all data-[state=active]:shadow-sm sm:h-9 sm:text-sm"
            >
              <Plus className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0 hidden sm:block" />
              <span className="hidden sm:inline truncate">{t("addTransaction")}</span>
              <span className="sm:hidden">{t("addShort")}</span>
            </TabsTrigger>
            <TabsTrigger
              value="history"
              variant="accent"
              className="btn-compact h-8 touch-manipulation gap-1.5 rounded-lg text-xs font-medium transition-all data-[state=active]:shadow-sm sm:h-9 sm:text-sm"
            >
              <History className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0 hidden sm:block" />
              <span className="hidden sm:inline truncate">{t("transactionHistory")}</span>
              <span className="sm:hidden">{t("historyShort")}</span>
            </TabsTrigger>
          </TabsList>

          {canUseAIInput && (
            <TabsContent value="ai" className="mt-0 space-y-4">
              <AITransactionInput budgetId={budget._id} />
            </TabsContent>
          )}

          <TabsContent value="add" className="mt-0 space-y-4">
            <NewExpenseForm
              budget={budget}
              categories={categories}
              expenses={expenses}
            />
          </TabsContent>

          <TabsContent value="history" className="mt-0 space-y-3">
            <div className="flex justify-end">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setIsExpanded(!isExpanded)}
                className="h-8 gap-1.5 text-muted-foreground hover:text-foreground"
                aria-expanded={isExpanded}
                title={isExpanded ? "Collapse history" : "Expand history"}
              >
                {isExpanded ? (
                  <>
                    <ChevronUp className="h-4 w-4" />
                    <span className="text-xs">Collapse</span>
                  </>
                ) : (
                  <>
                    <ChevronDown className="h-4 w-4" />
                    <span className="text-xs">Expand</span>
                  </>
                )}
              </Button>
            </div>

            <div
              className={`overflow-hidden rounded-lg border border-border/40 transition-all duration-300 ease-in-out ${
                isExpanded ? "h-[500px] sm:h-[600px]" : "h-[300px] sm:h-[400px]"
              }`}
            >
              <div className="scrollbar-thin h-full overflow-y-auto p-1 pr-2">
                <ExpenseList categories={categories} expenses={expenses} />
              </div>
            </div>
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
};

export default DailySpendingTracker;
