import Expense from "@/models/Expense";
import Category from "@/models/Category";
import {
  getDebtCycleExpenseAmount,
  getDebtCycleReversalAmount,
} from "@/lib/debt/cycle-allocation";

function netCategorySpent(
  expenses: Array<{ amount?: number; type?: string }>
): number {
  return expenses.reduce((sum, expense) => {
    const amount = Number(expense.amount) || 0;
    if (expense.type === "income") return sum - amount;
    if (expense.type === "expense") return sum + amount;
    return sum;
  }, 0);
}

export async function recordDebtCycleAdjustment(params: {
  ownerId: string;
  debtName: string;
  linkedCategoryId?: string | null;
  delta: number;
}): Promise<void> {
  if (!params.linkedCategoryId || !params.delta) return;

  const category = await Category.findById(params.linkedCategoryId);
  if (!category) return;

  const amount = getDebtCycleExpenseAmount(params.delta);
  if (amount <= 0) return;

  if (params.delta < 0) {
    await Expense.create({
      user: params.ownerId,
      budget: category.budgetId,
      categoryId: String(category._id),
      amount,
      description: params.debtName,
      date: new Date(),
      type: "expense",
    });
    return;
  }

  const existing = (await Expense.find({
    categoryId: String(category._id),
    budget: category.budgetId,
  })
    .select("amount type")
    .lean()) as Array<{ amount?: number; type?: string }>;
  const reversalAmount = getDebtCycleReversalAmount({
    reversal: amount,
    cycleSpent: netCategorySpent(existing),
  });
  if (reversalAmount <= 0) return;

  await Expense.create({
    user: params.ownerId,
    budget: category.budgetId,
    categoryId: String(category._id),
    amount: reversalAmount,
    description: params.debtName,
    date: new Date(),
    type: "income",
  });
}
