"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Trash2 } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { toast } from "sonner";
import { format } from "date-fns";
import { useUserId, useResetBudget, useSaveMonthlyBudget, useMonthlyBudgets } from "@/lib/hooks";
import { LoadingButton } from "@/components/ui/loading-skeleton";
import type { Budget } from "@/lib/api";
import { useTranslation } from "@/lib/i18n";
import { hasDuplicateName } from "@/lib/utils/normalizeName";
import { triggerHaptic } from "@/lib/haptics";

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

interface ResetButtonProps {
  budget: Budget | null;
  categories: Category[];
  expenses: Expense[];
}

const ResetButton: React.FC<ResetButtonProps> = ({
  budget,
  categories,
  expenses,
}) => {
  const { t } = useTranslation();
  const { data: userId } = useUserId();
  const { data: savedBudgets = [] } = useMonthlyBudgets(userId || "");
  const resetBudgetMutation = useResetBudget();
  const saveMonthlyBudgetMutation = useSaveMonthlyBudget();

  const [monthName, setMonthName] = useState(() =>
    format(new Date(), "MMMM yyyy")
  );
  const [isOpen, setIsOpen] = useState(false);

  const handleReset = async () => {
    if (!budget || !userId) {
      triggerHaptic("error");
      toast.error(t('noBudgetFoundToReset'));
      return;
    }

    const trimmedMonthName = monthName.trim();
    if (!trimmedMonthName) {
      triggerHaptic("warning");
      toast.error(t('enterNameForMonth'));
      return;
    }

    if (
      hasDuplicateName(
        trimmedMonthName,
        savedBudgets.map((savedBudget) => savedBudget.name)
      )
    ) {
      triggerHaptic("warning");
      toast.error(t('monthlyBudgetNameAlreadyExists'));
      return;
    }

    try {
      triggerHaptic("medium");
      // Calculate total spent from expenses
      const totalSpent = expenses.reduce((sum, expense) => {
        return (
          sum + (expense.type === "expense" ? expense.amount : -expense.amount)
        );
      }, 0);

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

      // Convert month number to month name
      const monthNames = [
        "January",
        "February",
        "March",
        "April",
        "May",
        "June",
        "July",
        "August",
        "September",
        "October",
        "November",
        "December",
      ];
      const monthNameFromNumber = monthNames[budget.month - 1] || "Unknown";

      // First, save the current month's data with calculated spent amounts
      await saveMonthlyBudgetMutation.mutateAsync({
        name: trimmedMonthName,
        month: monthNameFromNumber,
        year: budget.year,
        categories: categoriesWithSpent.map((cat) => ({
          name: cat.name,
          budgeted: cat.budgeted,
          spent: cat.spent,
        })),
        totalBudgeted: budget.totalBudgeted,
        totalSpent: totalSpent,
        expensesCount: expenses.length,
        expenses: expenses.map((exp) => {
          const category = categories.find(
            (c) => c._id === exp.categoryId || c.id === exp.categoryId
          );
          return {
            amount: exp.amount,
            date: exp.date,
            type: exp.type,
            categoryName: category?.name || "Unknown",
          };
        }),
        userId,
      });

      // Then reset the budget (clear expenses and reset spent amounts)
      await resetBudgetMutation.mutateAsync(userId);

      triggerHaptic("success");
      toast.success(t('currentMonthSavedAndReset'));
      setIsOpen(false); // Close the modal after successful reset
    } catch (error) {
      console.error("Error during reset:", error);
      triggerHaptic("error");
      if (
        error instanceof Error &&
        error.message.toLowerCase().includes("already exists")
      ) {
        toast.error(t('monthlyBudgetNameAlreadyExists'));
        return;
      }
      toast.error(t('failedToResetBudget'));
    }
  };

  return (
    <AlertDialog open={isOpen} onOpenChange={setIsOpen}>
      <AlertDialogTrigger asChild>
        <Button
          variant="outline"
          className="w-full flex items-center justify-center text-destructive border-destructive/30 hover:bg-destructive/10 text-sm sm:text-base"
          disabled={!budget}
        >
          <Trash2 className="h-4 w-4 mr-2" />
          {t('resetMonth')}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent className="sm:max-w-md">
        <AlertDialogHeader>
          <AlertDialogTitle className="text-lg sm:text-xl">
            {t('saveAndResetMonthlyBudget')}
          </AlertDialogTitle>
          <AlertDialogDescription className="text-sm sm:text-base">
            {t('saveAndResetDescription')}
          </AlertDialogDescription>
        </AlertDialogHeader>

        <div className="space-y-2 py-4">
          <Label htmlFor="monthName" className="text-sm sm:text-base">
            {t('monthName')}
          </Label>
          <Input
            id="monthName"
            value={monthName}
            onChange={(e) => setMonthName(e.target.value)}
            placeholder={t('enterNameForMonth')}
            className="text-sm sm:text-base"
          />
        </div>

        <AlertDialogFooter>
          <AlertDialogCancel className="text-sm sm:text-base">
            {t('cancel')}
          </AlertDialogCancel>
          <LoadingButton
            onClick={handleReset}
            className="w-full text-sm sm:w-auto sm:text-base"
            loading={
              resetBudgetMutation.isPending ||
              saveMonthlyBudgetMutation.isPending
            }
          >
            {t('saveAndReset')}
          </LoadingButton>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};

export default ResetButton;
