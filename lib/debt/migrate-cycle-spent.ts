import Category from "@/models/Category";
import Expense from "@/models/Expense";
import { isLinkedMoneyCategory } from "@/lib/constants/category-types";
import { getExpenseCategorySpent } from "@/lib/budget/category-spent";

export async function migrateDebtCategoryCycleSpent(
  categories: Array<{
    _id: unknown;
    type?: string;
    spent?: number;
    cycleSpentTracked?: boolean;
    budgetId?: string;
  }>
): Promise<void> {
  for (const category of categories) {
    if (!isLinkedMoneyCategory(category.type) || category.cycleSpentTracked) {
      continue;
    }
    const expenses = (await Expense.find({
      categoryId: String(category._id),
      ...(category.budgetId ? { budget: category.budgetId } : {}),
    })
      .select("amount type categoryId")
      .lean()) as Array<{ amount?: number; type?: string; categoryId?: string }>;
    const spent = getExpenseCategorySpent(
      String(category._id),
      expenses.map((expense) => ({
        categoryId: String(expense.categoryId || category._id),
        amount: Number(expense.amount) || 0,
        type: String(expense.type || ""),
      }))
    );
    await Category.findByIdAndUpdate(category._id, {
      spent: Math.max(0, spent),
      cycleSpentTracked: true,
    });
    category.spent = Math.max(0, spent);
    category.cycleSpentTracked = true;
  }
}
