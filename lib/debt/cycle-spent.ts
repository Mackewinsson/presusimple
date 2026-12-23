import Category from "@/models/Category";
import {
  getDebtCycleExpenseAmount,
  getDebtCycleReversalAmount,
} from "@/lib/debt/cycle-allocation";

export async function applyDebtCycleSpent(params: {
  linkedCategoryId?: string | null;
  delta: number;
}): Promise<void> {
  if (!params.linkedCategoryId || !params.delta) return;

  const category = await Category.findById(params.linkedCategoryId);
  if (!category) return;

  const amount = getDebtCycleExpenseAmount(params.delta);
  if (amount <= 0) return;

  const currentSpent = Math.max(0, Number(category.spent) || 0);
  if (params.delta < 0) {
    category.spent = currentSpent + amount;
  } else {
    const reversalAmount = getDebtCycleReversalAmount({
      reversal: amount,
      cycleSpent: currentSpent,
    });
    category.spent = Math.max(0, currentSpent - reversalAmount);
  }
  category.cycleSpentTracked = true;
  await category.save();
}
