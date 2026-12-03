"use client";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useFormatMoney } from "@/lib/hooks/useFormatMoney";
import { useCurrentCurrency, useCurrentDecimalSeparator } from "@/lib/hooks";
import { useTranslation } from "@/lib/i18n";
import { BudgetChartsPanel } from "@/components/budget/BudgetChartsPanel";
import { Button } from "./ui/button";
import { FileSpreadsheet } from "lucide-react";
import { utils, writeFile } from "xlsx";
import { toast } from "sonner";
import { format, parseISO } from "date-fns";
import { cn } from "@/lib/utils";
import type { Budget } from "@/lib/api";

const EXCEL_SHEET_NAME_MAX_LENGTH = 31;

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

interface SummaryProps {
  budget: Budget;
  categories: Category[];
  expenses: Expense[];
}

const Summary: React.FC<SummaryProps> = ({ budget, categories, expenses }) => {
  const { t } = useTranslation();
  const { formatAmount, isPrivateMode } = useFormatMoney();
  const currentCurrency = useCurrentCurrency();
  const decimalSeparator = useCurrentDecimalSeparator();
  // Calculate total spent from expenses
  const totalSpent = expenses.reduce((sum, expense) => {
    return (
      sum + (expense.type === "expense" ? expense.amount : -expense.amount)
    );
  }, 0);

  // Calculate total budgeted from categories (this should match database totalBudgeted)
  const calculatedTotalBudgeted = categories.reduce(
    (sum, cat) => sum + cat.budgeted,
    0
  );

  // Calculate spent for each category from expenses
  const categoriesWithSpent = categories.map((category) => {
    const spent = expenses
      .filter((exp) => exp.categoryId === (category._id || category.id))
      .reduce((sum, exp) => {
        if (exp.type === "expense") return sum + exp.amount;
        if (exp.type === "income") return sum - exp.amount;
        return sum;
      }, 0);
    return { ...category, spent };
  });

  // Get top spending categories for chart
  const chartExpenseInputs = expenses.map((e) => ({
    amount: e.amount,
    date: e.date,
    type: e.type,
  }));

  const handleExportToExcel = () => {
    try {
      const wb = utils.book_new();

      // Excel number format: dot e.g. #,##0.00, comma e.g. #.##0,00; prefix with currency symbol
      const numFmt =
        decimalSeparator === "comma"
          ? `"${currentCurrency.symbol}"#.##0,00`
          : `"${currentCurrency.symbol}"#,##0.00`;

      const maskedValue = isPrivateMode ? formatAmount(0) : undefined;
      const amountCell = (value: number) => (isPrivateMode ? maskedValue! : value);

      // --- Budget Summary sheet ---
      const summaryData = [
        [t('budgetSummary'), ""],
        [t('totalBudgeted'), amountCell(budget.totalBudgeted)],
        [t('totalSpent'), amountCell(totalSpent)],
        [t('remaining'), amountCell(budget.totalBudgeted - totalSpent)],
        [],
        [t('category'), t('budgeted'), t('totalSpent'), t('remaining')],
      ];

      categoriesWithSpent.forEach((category) => {
        summaryData.push([
          category.name,
          amountCell(category.budgeted),
          amountCell(category.spent),
          amountCell(category.budgeted - category.spent),
        ]);
      });

      const summaryWs = utils.aoa_to_sheet(summaryData);

      // Column widths (Summary: 2 cols for key-value, 4 for table)
      summaryWs["!cols"] = [{ wch: 22 }, { wch: 14 }, { wch: 14 }, { wch: 14 }];

      // Number format for totals (B2, B3, B4) and category table (B7:D7, B8:D8, ...)
      ["B2", "B3", "B4"].forEach((ref) => {
        if (summaryWs[ref]) summaryWs[ref].z = numFmt;
      });
      const summaryTableStartRow = 7;
      categoriesWithSpent.forEach((_, i) => {
        const r = summaryTableStartRow + i;
        ["B", "C", "D"].forEach((col) => {
          const ref = `${col}${r}`;
          if (summaryWs[ref]) summaryWs[ref].z = numFmt;
        });
      });

      // --- Expenses sheet (5 columns: date, category, description, amount, type) ---
      const expensesData: (string | number)[][] = [
        [t('transactionHistory'), "", "", "", ""],
        [t('date'), t('category'), t('description'), t('amount'), t('type')],
      ];

      expenses.forEach((expense) => {
        const category = categories.find(
          (c) => c._id === expense.categoryId || c.id === expense.categoryId
        );
        const signedAmount =
          expense.type === "income" ? -expense.amount : expense.amount;
        expensesData.push([
          format(parseISO(expense.date), "yyyy-MM-dd"),
          category?.name || t('unknown'),
          expense.description || "-",
          isPrivateMode ? maskedValue! : signedAmount,
          expense.type,
        ]);
      });

      const expensesWs = utils.aoa_to_sheet(expensesData);

      // Column widths (Expenses: date, category, description, amount, type)
      expensesWs["!cols"] = [
        { wch: 12 },
        { wch: 18 },
        { wch: 30 },
        { wch: 12 },
        { wch: 10 },
      ];

      // Number format for amount column (D3, D4, ...)
      expenses.forEach((_, i) => {
        const ref = `D${i + 3}`;
        if (expensesWs[ref]) expensesWs[ref].z = numFmt;
      });

      // Sheet names: Excel limit 31 chars
      const summarySheetName = t('budgetSummary').slice(0, EXCEL_SHEET_NAME_MAX_LENGTH);
      const expensesSheetName = t('transactionHistory').slice(0, EXCEL_SHEET_NAME_MAX_LENGTH);

      utils.book_append_sheet(wb, summaryWs, summarySheetName);
      utils.book_append_sheet(wb, expensesWs, expensesSheetName);

      const filename = `budget-report-${format(new Date(), "yyyy-MM-dd")}.xlsx`;
      writeFile(wb, filename);
      toast.success(t('excelExportSuccess'));
    } catch (error) {
      console.error("Excel export failed:", error);
      toast.error(t('excelExportFailed'));
    }
  };

  return (
    <Card className="glass-card hover-card">
      <CardHeader className="px-3.5 pt-3.5 pb-2.5 sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <CardTitle className="text-lg sm:text-2xl font-semibold text-foreground truncate">
              {t('budgetSummary')}
            </CardTitle>
            <CardDescription className="hidden sm:block text-sm sm:text-base">
              {t('overviewBudgetCategories')}
            </CardDescription>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Button
              variant="outline"
              size="sm"
              onClick={handleExportToExcel}
              className="btn-compact flex items-center gap-1.5 sm:gap-2 h-8 px-2.5 text-xs sm:h-9 sm:px-3 sm:text-sm"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              <span className="hidden sm:inline">{t('excel')}</span>
              <span className="sm:hidden">XLS</span>
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="px-3.5 pb-3.5 pt-0 sm:p-6 sm:pt-0">
        <div className="grid grid-cols-3 gap-2 sm:gap-4 mb-4 sm:mb-8">
          <div className="p-2.5 sm:p-4 rounded-xl bg-secondary/50 backdrop-blur text-center">
            <div className="text-[11px] sm:text-sm text-muted-foreground mb-0.5 sm:mb-1 truncate">
              {t('totalBudgeted')}
            </div>
            <div className="text-sm sm:text-xl md:text-2xl font-semibold tabular-nums truncate">
                              <span className={cn(isPrivateMode && "sensitive-amount")}>
                                {formatAmount(calculatedTotalBudgeted, currentCurrency, decimalSeparator)}
                              </span>
            </div>
          </div>

          <div className="p-2.5 sm:p-4 rounded-xl bg-primary/5 backdrop-blur text-center">
            <div className="text-[11px] sm:text-sm text-muted-foreground mb-0.5 sm:mb-1 truncate">
              {t('totalSpent')}
            </div>
            <div className="text-sm sm:text-xl md:text-2xl font-semibold tabular-nums truncate">
                              <span className={cn(isPrivateMode && "sensitive-amount")}>
                                {formatAmount(totalSpent, currentCurrency, decimalSeparator)}
                              </span>
            </div>
          </div>

          <div className={`p-2.5 sm:p-4 rounded-xl backdrop-blur text-center ${
            calculatedTotalBudgeted - totalSpent < 0 ? "bg-destructive/10" : "bg-accent/10"
          }`}>
            <div className="text-[11px] sm:text-sm text-muted-foreground mb-0.5 sm:mb-1 truncate">
              {t('remaining')}
            </div>
            <div
              className={`text-sm sm:text-xl md:text-2xl font-semibold tabular-nums truncate ${
                calculatedTotalBudgeted - totalSpent < 0
                  ? "text-destructive"
                  : "text-success"
              }`}
            >
                              <span className={cn(isPrivateMode && "sensitive-amount")}>
                                {formatAmount(calculatedTotalBudgeted - totalSpent, currentCurrency, decimalSeparator)}
                              </span>
            </div>
          </div>
        </div>

        {categories.length > 0 ? (
          <div className="mt-6 sm:mt-8" data-testid="summary-chart">
            <BudgetChartsPanel
              categories={categoriesWithSpent}
              expenses={chartExpenseInputs}
              totalBudgeted={calculatedTotalBudgeted}
              showTimelineCharts={true}
              showTrendTab={false}
              showBurndownTab={false}
              showCashFlowTab={true}
            />
          </div>
        ) : (
          <div className="text-center py-8 sm:py-12 px-4 rounded-lg bg-muted/30">
            <p className="text-sm sm:text-base text-muted-foreground">
              {t('addBudgetCategoriesToSee')}
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default Summary;
