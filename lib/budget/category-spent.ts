import {
  isDebtCategory,
  isLinkedMoneyCategory,
  isReceivableCategory,
} from "@/lib/constants/category-types";

export type SpentCategory = {
  _id?: string;
  id?: string;
  type?: string | null;
  spent?: number;
};

export type SpentExpense = {
  categoryId: string;
  amount: number;
  type: string;
};

export function getExpenseCategorySpent(
  categoryId: string,
  expenses: SpentExpense[]
): number {
  return expenses
    .filter((expense) => expense.categoryId === categoryId)
    .reduce((sum, expense) => {
      if (expense.type === "expense") return sum + expense.amount;
      if (expense.type === "income") return sum - expense.amount;
      return sum;
    }, 0);
}

export function getCategorySpent(params: {
  category: SpentCategory;
  expenses: SpentExpense[];
}): number {
  if (
    isDebtCategory(params.category.type) ||
    isReceivableCategory(params.category.type)
  ) {
    return Math.max(0, Number(params.category.spent) || 0);
  }
  const categoryId = params.category._id || params.category.id || "";
  return getExpenseCategorySpent(categoryId, params.expenses);
}

export function getBudgetTotalSpent(params: {
  categories: SpentCategory[];
  expenses: SpentExpense[];
}): number {
  const expenseSpent = params.expenses.reduce((sum, expense) => {
    if (expense.type === "expense") return sum + expense.amount;
    if (expense.type === "income") return sum - expense.amount;
    return sum;
  }, 0);
  const debtSpent = params.categories
    .filter((category) => isDebtCategory(category.type))
    .reduce((sum, category) => sum + Math.max(0, Number(category.spent) || 0), 0);
  return expenseSpent + debtSpent;
}

export function isSpendableExpenseCategory(type: unknown): boolean {
  return !isLinkedMoneyCategory(type);
}
